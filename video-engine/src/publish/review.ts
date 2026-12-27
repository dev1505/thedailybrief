import * as fs from "fs";
import * as http from "http";
import * as path from "path";
import { appendRunLog } from "../runstate.js";
import { bytesOf, manualOnly, publishDir } from "./config.js";
import { PublishJson, buildPublish, destinationsOf, editablePaths, loadPublish, reviewState, saveEdits, videoInfo } from "./build.js";
import { ApproveError, approve, approvalBlockers, verifyApproval, writeReviewMarkdown } from "./approve.js";
import { driveFiles } from "./drive.js";
import { latest, loadReceipt } from "./receipt.js";

/**
 * The review gate: publish/review.html (one self-contained page, no CDN, works offline) served on
 * http://127.0.0.1:8765 so edits can be saved. Only 127.0.0.1 is bound; requests with another Host or Origin are
 * refused, and only the files that will be published can be fetched from the run folder.
 */

const TEMPLATE = path.resolve(__dirname, "..", "..", "template", "review");
export const REVIEW_PORT = 8765;

export function pageState(runDir: string) {
  const root = path.resolve(runDir);
  const pj = loadPublish(root) as PublishJson;
  const st = reviewState(pj);
  const ver = verifyApproval(root);
  const rec = loadReceipt(root);
  const outputs: Record<string, any> = {};
  for (const [k, o] of Object.entries(pj.outputs)) {
    if (!o) continue;
    const v = videoInfo(path.join(root, o.file));
    outputs[k] = { width: v.width, height: v.height, duration: v.duration, bytes: v.bytes, fps: v.fps, vcodec: v.vcodec, acodec: v.acodec };
  }
  const df = driveFiles(root, pj.drive.exclude || []);
  return {
    slug: path.basename(root),
    run: root,
    publish: pj,
    editable: editablePaths(pj),
    info: outputs,
    drive: { files: df.files.length, bytes: df.bytes, sample: df.files.filter((f) => !/^(qa|images)\//.test(f)).slice(0, 40) },
    fails: st.fails.map((f) => f.id),
    unticked: st.unticked.map((f) => f.id),
    blockers: approvalBlockers(root, pj),
    approval: ver.approval ? { valid: ver.ok, by: ver.approval.approvedBy, at: ver.approval.approvedAt, expires: ver.approval.expiresAt, problems: ver.problems } : null,
    destinations: destinationsOf(pj),
    receipt: Object.fromEntries(destinationsOf(pj).map((d) => [d, latest(rec, d)?.status || null])),
    manual: manualOnly(),
  };
}

/** the page with its CSS, JS and state inlined (opened from disk it is read-only; served, it can save) */
export function renderReviewHtml(runDir: string): string {
  const html = fs.readFileSync(path.join(TEMPLATE, "index.html"), "utf-8");
  const css = fs.readFileSync(path.join(TEMPLATE, "review.css"), "utf-8");
  const js = fs.readFileSync(path.join(TEMPLATE, "review.js"), "utf-8");
  const state = JSON.stringify(pageState(runDir)).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  return html
    .replace("/*__CSS__*/", () => css)
    .replace("/*__STATE__*/null", () => state)
    .replace("/*__JS__*/", () => js.replace(/<\/script/gi, "<\\/script"));
}

export function writeReviewFiles(runDir: string): { html: string; md: string | null } {
  const root = path.resolve(runDir);
  const html = path.join(publishDir(root), "review.html");
  const tmp = `${html}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, renderReviewHtml(root));
  fs.renameSync(tmp, html);
  return { html, md: writeReviewMarkdown(root) };
}

/** files the page may load: the videos, thumbnail options and captions of this run (nothing else) */
function allowedMedia(pj: PublishJson): Set<string> {
  const s = new Set<string>();
  for (const o of Object.values(pj.outputs)) {
    if (!o) continue;
    s.add(o.file);
    for (const t of o.youtube.thumbnailOptions || []) s.add(t);
    if (o.youtube.thumbnail) s.add(o.youtube.thumbnail);
    if (o.youtube.captions) s.add(o.youtube.captions);
  }
  return s;
}

const TYPES: Record<string, string> = { ".mp4": "video/mp4", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".srt": "text/plain; charset=utf-8", ".vtt": "text/vtt" };

export function sendFile(req: http.IncomingMessage, res: http.ServerResponse, file: string) {
  const size = fs.statSync(file).size;
  const type = TYPES[path.extname(file).toLowerCase()] || "application/octet-stream";
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ""));
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : size - Number(m[2]);
    let end = m[1] && m[2] ? Number(m[2]) : size - 1;
    start = Math.max(0, start);
    end = Math.min(end, size - 1);
    if (start > end) {
      res.writeHead(416, { "Content-Range": `bytes */${size}` }).end();
      return;
    }
    res.writeHead(206, { "Content-Type": type, "Content-Length": end - start + 1, "Content-Range": `bytes ${start}-${end}/${size}`, "Accept-Ranges": "bytes", "Cache-Control": "no-store" });
    fs.createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, { "Content-Type": type, "Content-Length": size, "Accept-Ranges": "bytes", "Cache-Control": "no-store" });
  fs.createReadStream(file).pipe(res);
}

export function readBody(req: http.IncomingMessage, max = 4 << 20): Promise<string> {
  return new Promise((resolve, reject) => {
    let n = 0;
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      n += c.length;
      if (n > max) {
        reject(new Error("request too large"));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf-8")));
    req.on("error", reject);
  });
}

export interface ReviewServer {
  url: string;
  port: number;
  close: () => Promise<void>;
}

export function serveReview(runDir: string, opts: { port?: number; by?: string; log?: (l: string) => void } = {}): Promise<ReviewServer> {
  const root = path.resolve(runDir);
  const port = opts.port ?? REVIEW_PORT;
  const log = opts.log || ((l: string) => console.log(l));
  const json = (res: http.ServerResponse, code: number, data: unknown) => {
    const b = JSON.stringify(data);
    res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Content-Length": bytesOf(b), "Cache-Control": "no-store" });
    res.end(b);
  };
  const server = http.createServer(async (req, res) => {
    try {
      const actual = (server.address() as any)?.port;
      const hostOk = new Set([`127.0.0.1:${actual}`, `localhost:${actual}`]);
      if (!hostOk.has(String(req.headers.host || ""))) {
        res.writeHead(403).end("wrong host");
        return;
      }
      const u = new URL(req.url || "/", `http://127.0.0.1:${actual}`);
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "no-referrer");
      if (req.method === "GET" && (u.pathname === "/" || u.pathname === "/review.html")) {
        const html = renderReviewHtml(root);
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Content-Security-Policy": "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; media-src 'self'; connect-src 'self'" });
        res.end(html);
        return;
      }
      if (req.method === "GET" && u.pathname === "/api/state") return json(res, 200, pageState(root));
      if (req.method === "GET" && u.pathname.startsWith("/media/")) {
        const rel = decodeURIComponent(u.pathname.slice(7));
        const pj = loadPublish(root);
        if (!pj || !allowedMedia(pj).has(rel) || rel.includes("..")) {
          res.writeHead(404).end("not found");
          return;
        }
        const abs = path.join(root, rel);
        if (!abs.startsWith(root + path.sep) || !fs.existsSync(abs)) {
          res.writeHead(404).end("not found");
          return;
        }
        sendFile(req, res, abs);
        return;
      }
      if (req.method === "POST" && (u.pathname === "/api/save" || u.pathname === "/api/approve")) {
        const origin = req.headers.origin;
        if (origin && !hostOk.has(origin.replace(/^http:\/\//, ""))) return json(res, 403, { error: "wrong origin" });
        if (!/^application\/json/.test(String(req.headers["content-type"] || ""))) return json(res, 415, { error: "JSON only" });
        const body = JSON.parse((await readBody(req)) || "{}");
        if (u.pathname === "/api/save") {
          let r;
          try {
            r = saveEdits(root, body.edits || {}, body.ticks || {});
          } catch (e) {
            return json(res, 400, { error: String((e as any)?.message || e) });
          }
          writeReviewFiles(root);
          if (r.changed.length) appendRunLog(root, `review: edited ${r.changed.join(", ")}`);
          return json(res, 200, { saved: r.changed, state: pageState(root) });
        }
        try {
          const a = approve(root, { typedSlug: String(body.slug || ""), by: opts.by });
          writeReviewFiles(root);
          log(`approved by ${a.approvedBy} on the review page; expires ${a.expiresAt}. Run: node bin/video-maker publish ${root}`);
          return json(res, 200, { approved: a, state: pageState(root) });
        } catch (e) {
          return json(res, 409, { error: e instanceof ApproveError ? e.reasons : [String((e as any)?.message || e)], state: pageState(root) });
        }
      }
      res.writeHead(404).end("not found");
    } catch (e) {
      json(res, 500, { error: String((e as any)?.message || e) });
    }
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      const p = (server.address() as any).port;
      resolve({ url: `http://127.0.0.1:${p}/`, port: p, close: () => new Promise<void>((r) => server.close(() => r())) });
    });
  });
}

/** `video-maker review-publish RUN`: build publish.json, write review.html + REVIEW.md, then serve the page */
export function prepareReview(runDir: string): { ok: boolean; summary: string; file: string } {
  const root = path.resolve(runDir);
  const b = buildPublish(root);
  if (b.problems.length) return { ok: false, file: b.file, summary: b.problems.join("\n") };
  const f = writeReviewFiles(root);
  const st = reviewState(b.publish);
  return {
    ok: true,
    file: f.html,
    summary: [
      `publish.json ${b.changed ? "written" : "unchanged"}: ${destinationsOf(b.publish).join(", ")}`,
      `FAIL: ${st.fails.length} · to tick: ${st.unticked.length}${st.fails.length ? " (Approve stays off until every FAIL is fixed)" : ""}`,
      `summary for you: ${f.md}`,
    ].join("\n"),
  };
}
