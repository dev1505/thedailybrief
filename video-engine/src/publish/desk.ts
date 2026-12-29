import * as fs from "fs";
import * as http from "http";
import * as os from "os";
import * as path from "path";
import { loadConfig, publishJsonPath, redact, sha256File, updateConfig } from "./config.js";
import { Deps, realDeps } from "./http.js";
import { PublishJson, buildPublish, destinationsOf, editablePaths, loadPublish, reviewState, saveEdits, videoInfo } from "./build.js";
import { ApproveError, approve } from "./approve.js";
import { appendReceipt, latest, loadReceipt } from "./receipt.js";
import { publishRun } from "./run.js";
import { postComments } from "./comment.js";
import { YouTubeClient, youtubeSetup } from "./youtube.js";
import { instagramSetup } from "./instagram.js";
import { isFinishedFolder } from "./folder.js";
import { deliveredTo } from "./deliver.js";
import { outputHints } from "./advice.js";
import { readBody, sendFile } from "./review.js";

/**
 * The publishing page for finished folders (bin/publish): choose a folder, edit, choose the platforms, then one
 * "Approve and upload" button. That button is the manual gate: it carries the hash of exactly what the page showed,
 * stores the approval (publish/approved.json) and starts the same publishRun() as the command line. Nothing is ever
 * uploaded without it. Bound to 127.0.0.1; other hosts and origins are refused.
 */

const TEMPLATE = path.resolve(__dirname, "..", "..", "template", "publish");
export const DESK_PORT = 8765;
export const videosRoot = () => path.resolve(process.env.DAILY_BRIEF_RUNS_DIR || path.join(os.homedir(), "Videos"));

export interface Finished { name: string; dir: string; changed: number }

/** finished folders in ~/Videos and ~/Videos/_deliver, plus those opened by path. A working folder makes way for its publishing folder */
export function finishedFolders(root = videosRoot(), also: string[] = []): Finished[] {
  const inside = (d: string) => (fs.existsSync(d) ? fs.readdirSync(d).filter((n) => !/^[._]/.test(n)).map((n) => path.join(d, n)) : []);
  const seen = new Set<string>();
  return [...also, ...inside(path.join(root, "_deliver")), ...inside(root)]
    .filter((d) => fs.statSync(d, { throwIfNoEntry: false })?.isDirectory() && isFinishedFolder(d) && (also.includes(d) || !deliveredTo(d)))
    .filter((d) => !seen.has(path.basename(d)) && seen.add(path.basename(d)))
    // the newest video decides, so opening an old folder does not move it to the top
    .map((d) => ({ name: path.basename(d), dir: d, changed: Math.max(...["", "video"].filter((x) => fs.existsSync(path.join(d, x))).flatMap((x) => fs.readdirSync(path.join(d, x)).filter((f) => f.endsWith(".mp4")).map((f) => fs.statSync(path.join(d, x, f)).mtimeMs)), 0) }))
    .sort((a, b) => b.changed - a.changed);
}

export function connections(now = new Date()) {
  const { config } = loadConfig();
  const yt = youtubeSetup(config);
  const gd = youtubeSetup(config, "drive");
  const ig = instagramSetup(config, now);
  const one = (s: { ok: boolean; problem?: string }) => ({ ok: s.ok, problem: s.problem || null });
  return { youtube: one(yt), drive: one(gd), instagram: one(ig) };
}

/** what one click would send now: chosen, connected and not done yet */
export function sendable(root: string, pj: PublishJson): string[] {
  const c: Record<string, { ok: boolean }> = connections();
  const rec = loadReceipt(root);
  return destinationsOf(pj).filter((d) => c[d.split(":")[0]].ok && latest(rec, d)?.status !== "done");
}

export function deskState(root: string) {
  const pj = loadPublish(root)!;
  const rec = loadReceipt(root);
  const st = reviewState(pj);
  const all = ["drive", ...Object.entries(pj.outputs).flatMap(([k, o]) => [`youtube:${k}`, `comment:${k}`, ...(o?.format === "short" ? [`instagram:${k}`] : [])])];
  const info: Record<string, any> = {};
  const hints: Record<string, any> = {};
  for (const [k, o] of Object.entries(pj.outputs)) {
    const v = videoInfo(path.join(root, o!.file));
    info[k] = { width: v.width, height: v.height, duration: v.duration, bytes: v.bytes };
    hints[k] = outputHints(pj, k, v.duration);
  }
  return {
    name: path.basename(root),
    publish: pj,
    sha: sha256File(publishJsonPath(root)),
    editable: editablePaths(pj),
    info,
    hints,
    fails: st.fails.length,
    connections: connections(),
    sendable: sendable(root, pj),
    receipt: Object.fromEntries(all.map((d) => [d, latest(rec, d)]).filter(([, l]) => l)),
    driveFiles: (pj.drive.files || []).map((f) => ({ name: f.remote, bytes: fs.statSync(path.join(root, f.local), { throwIfNoEntry: false })?.size ?? null })),
  };
}

/** a video the owner uploaded in the app: recorded as done, so it is never uploaded again and Shorts can link to it */
export function markByHand(root: string, dest: string, url: string): void {
  const pj = loadPublish(root);
  const [plat, key] = dest.split(":");
  if (!pj?.outputs[key] || !["youtube", "instagram"].includes(plat)) throw new Error(`no such video: ${dest}`);
  const id = plat === "youtube" ? /(?:youtu\.be\/|[?&]v=|\/shorts\/|\/video\/)([\w-]{11})(?![\w-])/.exec(url)?.[1] : /instagram\.com\/(?:[\w.]+\/)?(?:reels?|p)\/([\w-]+)/.exec(url)?.[1];
  if (!id) throw new Error(`that is not a ${plat === "youtube" ? "YouTube video" : "Instagram Reel"} link`);
  const at = new Date().toISOString();
  const clean = plat === "instagram" ? `https://www.instagram.com/reel/${id}/` : pj.outputs[key]!.format === "short" ? `https://youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`;
  appendReceipt(root, { destination: dest, status: "done", step: "by hand", steps: ["by hand"], platformId: id, url: clean, started: at, ended: at, error: null, extra: { byHand: true } });
}

export interface Job { folder: string; running: boolean; lines: string[]; ok: boolean | null; summary: string }

export function serveDesk(opts: { port?: number; root?: string; also?: string[]; deps?: Partial<Deps>; noLock?: boolean; log?: (l: string) => void } = {}): Promise<{ url: string; port: number; busy: () => boolean; close: () => Promise<void> }> {
  const base = opts.root || videosRoot();
  let job: Job | null = null;
  let abort: { requested: boolean } | null = null;
  const dirOf = (name: string): string => {
    const f = finishedFolders(base, opts.also).find((x) => x.name === name);
    if (!f) throw new Error(`no finished folder called "${name}" in ${base}`);
    return f.dir;
  };
  const json = (res: http.ServerResponse, code: number, data: unknown) => res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }).end(JSON.stringify(data));
  const fresh = (root: string) => {
    if (!(job?.running && job.folder === path.basename(root))) {
      const b = buildPublish(root);
      if (b.problems.length) throw new Error(b.problems.join("; "));
    }
    return deskState(root);
  };
  const start = (root: string, work: (deps: Deps) => Promise<{ ok: boolean; summary: string }>) => {
    const j: Job = { folder: path.basename(root), running: true, lines: [], ok: null, summary: "" };
    job = j;
    const log = (l: string) => {
      j.lines.push(redact(l));
      opts.log?.(redact(l));
    };
    const deps: Deps = { ...realDeps(log), ...opts.deps, log, abort: { requested: false } };
    abort = deps.abort;
    // the answer goes out first: hashing a big video would hold it back
    setImmediate(async () => {
      try {
        const r = await work(deps);
        j.ok = r.ok;
        j.summary = r.summary;
      } catch (e) {
        j.ok = false;
        j.summary = e instanceof ApproveError ? e.reasons.join("\n") : redact(e instanceof Error ? e.message : e);
      }
      j.running = false;
      log(j.ok ? "finished" : "stopped: see the summary");
    });
  };

  const server = http.createServer(async (req, res) => {
    try {
      const port = (server.address() as any)?.port;
      const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
      if (!hosts.has(String(req.headers.host || ""))) return void res.writeHead(403).end("wrong host");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'");
      const u = new URL(req.url || "/", `http://127.0.0.1:${port}`);
      if (req.method === "GET") {
        const page: Record<string, [string, string]> = { "/": ["index.html", "text/html"], "/desk.css": ["desk.css", "text/css"], "/desk.js": ["desk.js", "text/javascript"] };
        if (page[u.pathname]) return void res.writeHead(200, { "Content-Type": `${page[u.pathname][1]}; charset=utf-8`, "Cache-Control": "no-store" }).end(fs.readFileSync(path.join(TEMPLATE, page[u.pathname][0])));
        if (u.pathname === "/api/folders") return void json(res, 200, { folders: finishedFolders(base, opts.also), root: base });
        if (u.pathname === "/api/state") return void json(res, 200, fresh(dirOf(u.searchParams.get("folder") || "")));
        if (u.pathname === "/api/job") return void json(res, 200, job);
        if (u.pathname.startsWith("/media/")) {
          const [name, ...rest] = u.pathname.slice(7).split("/").map(decodeURIComponent);
          const root = dirOf(name);
          const rel = rest.join("/");
          const pj = loadPublish(root);
          // only the files this page shows
          if (!pj || !Object.values(pj.outputs).some((o) => o && (o.file === rel || o.youtube.thumbnailOptions.includes(rel)))) return void res.writeHead(404).end("not found");
          return sendFile(req, res, path.join(root, rel));
        }
        return void res.writeHead(404).end("not found");
      }
      if (req.method !== "POST") return void res.writeHead(405).end();
      if (req.headers.origin && !hosts.has(String(req.headers.origin).replace(/^http:\/\//, ""))) return json(res, 403, { error: "wrong origin" });
      if (!/^application\/json/.test(String(req.headers["content-type"] || ""))) return json(res, 415, { error: "JSON only" });
      const body = JSON.parse((await readBody(req)) || "{}");
      if (u.pathname === "/api/stop") {
        if (abort) abort.requested = true;
        return json(res, 200, { stopping: !!job?.running });
      }
      const root = dirOf(String(body.folder || ""));
      if (job?.running) return json(res, 409, { error: "an upload is running: wait for it, or press Stop" });
      switch (u.pathname) {
        case "/api/save": {
          saveEdits(root, body.edits || {});
          return json(res, 200, deskState(root));
        }
        case "/api/reset": {
          // back to description.txt for one field
          const pj = loadPublish(root)!;
          pj.edited = pj.edited.filter((p) => p !== body.path);
          fs.writeFileSync(publishJsonPath(root), JSON.stringify(pj, null, 2) + "\n");
          return json(res, 200, fresh(root));
        }
        case "/api/byhand": {
          markByHand(root, String(body.dest || ""), String(body.url || ""));
          return json(res, 200, fresh(root));
        }
        case "/api/defaults": {
          const o = Object.values(loadPublish(root)!.outputs);
          const pj = loadPublish(root)!;
          const long = o.find((x) => x?.format === "long");
          const shorts = o.filter((x) => x?.format === "short");
          const first = long || shorts[0];
          updateConfig({ defaults: { drive: pj.drive.enabled, ...(long ? { youtubeLong: long.youtube.enabled } : {}), ...(shorts.length ? { youtubeShorts: shorts.some((x) => x!.youtube.enabled), instagram: shorts.some((x) => x!.instagram.enabled) } : {}), ...(first && !first.youtube.publishAt ? { privacy: first.youtube.privacy } : {}), ...(first ? { categoryId: first.youtube.categoryId } : {}), playlistId: long?.youtube.playlistId || undefined, shortsPlaylistId: shorts[0]?.youtube.playlistId || undefined } });
          return json(res, 200, fresh(root));
        }
        case "/api/comments": {
          start(root, async (deps) => {
            const r = await postComments(root, loadPublish(root)!, new YouTubeClient(loadConfig().config, deps), deps);
            return { ok: !Object.values(r).includes("failed"), summary: Object.entries(r).map(([k, v]) => `${k}: ${v}`).join("\n") || "no comment left to post" };
          });
          return json(res, 202, job);
        }
        case "/api/approve": {
          // the gate: exactly what was on the screen, and nothing else
          if (body.sha !== sha256File(publishJsonPath(root))) return json(res, 409, { error: "something changed since this page was loaded: look again, then approve", state: fresh(root) });
          const want = sendable(root, loadPublish(root)!);
          const only = (Array.isArray(body.only) ? body.only.map(String) : []).filter((d: string) => want.includes(d));
          if (!only.length || only.length !== (body.only || []).length) return json(res, 409, { error: "the list of uploads changed: look again, then approve", state: fresh(root) });
          start(root, async (deps) => {
            deps.log("approved; taking the fingerprint of every file");
            await deps.sleep(50);
            approve(root, { typedSlug: path.basename(root) });
            return publishRun(root, { only, deps, noLock: opts.noLock });
          });
          return json(res, 202, job);
        }
      }
      res.writeHead(404).end("not found");
    } catch (e) {
      if (!res.headersSent) json(res, 400, { error: redact(e instanceof Error ? e.message : e) });
      else res.destroy();
    }
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(opts.port ?? DESK_PORT, "127.0.0.1", () => {
      const port = (server.address() as any).port;
      resolve({ url: `http://127.0.0.1:${port}/`, port, busy: () => !!job?.running, close: () => new Promise<void>((r) => (server.close(() => r()), server.closeAllConnections())) });
    });
  });
}

