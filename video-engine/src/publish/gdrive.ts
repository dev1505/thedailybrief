import * as crypto from "crypto";
import * as fs from "fs";
import * as path from "path";
import { PublishConfig, redact } from "./config.js";
import { Deps, HttpError, checkAbort, retryable, withRetry } from "./http.js";
import type { PublishJson } from "./build.js";
import { ReceiptEntry, appendReceipt, latest, loadReceipt, loadSessions, saveSession } from "./receipt.js";
import { JobResult, YouTubeClient, youtubeSetup } from "./youtube.js";

/**
 * Google Drive for finished folders, with the Drive API itself (no rclone): <parent>/<folder name>/ holds the videos,
 * description.txt, image-rights.txt and thumbnails/. Every file is compared by MD5 before and after, so a rerun sends
 * only what is missing or changed. The sign-in (drive.file) can only see files this tool made.
 */

const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3";
const FOLDER = "application/vnd.google-apps.folder";
const CHUNK = 8 * 1024 * 1024;
const TYPES: Record<string, string> = { ".mp4": "video/mp4", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".txt": "text/plain", ".md": "text/markdown", ".srt": "application/x-subrip", ".json": "application/json", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".m4a": "audio/mp4", ".mov": "video/quicktime", ".webp": "image/webp", ".pdf": "application/pdf" };

function md5(file: string): string {
  const h = crypto.createHash("md5");
  const fd = fs.openSync(file, "r");
  const buf = Buffer.allocUnsafe(4 << 20);
  try {
    for (let n; (n = fs.readSync(fd, buf, 0, buf.length, null)); ) h.update(buf.subarray(0, n));
  } finally {
    fs.closeSync(fd);
  }
  return h.digest("hex");
}

export class DriveClient {
  readonly g: YouTubeClient;
  constructor(cfg: PublishConfig, private deps: Deps) {
    this.g = new YouTubeClient(cfg, deps, "drive");
  }
  private async json(method: string, url: string, what: string, body?: unknown): Promise<any> {
    return withRetry(this.deps, `drive ${what}`, async () => (await this.g.call(method, url, { what: `Drive ${what}`, ...(body === undefined ? {} : { json: body }) })).json());
  }
  async free(): Promise<number | null> {
    const q = (await this.json("GET", `${API}/about?fields=storageQuota`, "free space")).storageQuota || {};
    return q.limit ? Number(q.limit) - Number(q.usage || 0) : null;
  }
  private async find(name: string, parent: string): Promise<any | null> {
    const q = `name = '${name.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}' and '${parent}' in parents and trashed = false`;
    const j = await this.json("GET", `${API}/files?${new URLSearchParams({ q, fields: "files(id,name,mimeType,md5Checksum,webViewLink)", orderBy: "createdTime", pageSize: "10" })}`, "look up");
    return (j.files || [])[0] || null;
  }
  async folder(p: string): Promise<{ id: string; url: string }> {
    let id = "root";
    for (const name of p.split("/").filter(Boolean)) {
      let f = await this.find(name, id);
      if (!f) {
        // not retried blindly: look again first, so a lost answer never makes a second folder
        const parent = id;
        f = await withRetry(this.deps, "drive create folder", async () => (await this.find(name, parent)) || (await (await this.g.call("POST", `${API}/files?fields=id`, { json: { name, mimeType: FOLDER, parents: [parent] }, what: "Drive create folder" })).json()));
      }
      id = f.id;
    }
    return { id, url: `https://drive.google.com/drive/folders/${id}` };
  }

  /** put one file into a folder; returns its id and whether anything had to be sent. state = where a half-sent file is remembered */
  async put(runDir: string, local: string, name: string, parent: string, state = runDir): Promise<{ id: string; sent: boolean }> {
    const abs = path.join(runDir, local);
    const sum = md5(abs);
    const old = await this.find(name, parent);
    if (old?.md5Checksum === sum) return { id: old.id, sent: false };
    const size = fs.statSync(abs).size;
    const type = TYPES[path.extname(abs).toLowerCase()] || "application/octet-stream";
    const skey = `drive:${local}`;
    const saved = loadSessions(state)[skey];
    let url: string | null = saved?.md5 === sum && saved?.parent === parent ? saved.url : null;
    let query = !!url;
    let offset = 0;
    let id: string | null = null;
    const fd = fs.openSync(abs, "r");
    try {
      while (!id) {
        checkAbort(this.deps);
        await withRetry(this.deps, `drive ${name}`, async () => {
          if (!url) {
            const r = await this.g.call(old ? "PATCH" : "POST", `${UPLOAD}/files${old ? `/${old.id}` : ""}?uploadType=resumable&fields=id`, { json: old ? {} : { name, parents: [parent] }, headers: { "X-Upload-Content-Type": type, "X-Upload-Content-Length": String(size) }, what: `Drive upload ${name}` });
            url = r.headers.get("location");
            if (!url) throw new HttpError(r.status, "no upload session URL", "Drive upload");
            offset = 0;
            saveSession(state, skey, { url, md5: sum, parent });
          }
          const ask = query;
          query = false;
          const end = Math.min(offset + CHUNK, size) - 1;
          const buf = ask || !size ? undefined : Buffer.allocUnsafe(end - offset + 1);
          if (buf) fs.readSync(fd, buf, 0, buf.length, offset);
          let r: Response;
          try {
            r = await this.g.call("PUT", url, { body: buf, headers: { "Content-Length": String(buf?.length || 0), "Content-Range": buf ? `bytes ${offset}-${end}/${size}` : `bytes */${size}` }, what: `Drive upload ${name}`, okStatus: [308, 404, 410] });
          } catch (e) {
            if (retryable(e)) query = true; // ask Drive how far it got before sending more
            throw e;
          }
          if (r.status === 404 || r.status === 410) url = null; // the session is gone: start this file again
          else if (r.status === 308) {
            const range = r.headers.get("range");
            offset = range ? Number(range.split("-")[1]) + 1 : 0;
          } else id = ((await r.json()) as any).id;
        });
      }
    } finally {
      fs.closeSync(fd);
    }
    saveSession(state, skey, null);
    const got = (await this.json("GET", `${API}/files/${id}?fields=md5Checksum`, "check")).md5Checksum;
    if (got !== sum) throw new Error(`Drive's copy of ${name} differs from the file here (checksum): run it again`);
    return { id: id!, sent: true };
  }

  /** a public link to one small picture while Instagram fetches it; undo() takes the sharing away again */
  async share(id: string): Promise<{ url: string; undo: () => Promise<void> }> {
    const p = await this.json("POST", `${API}/files/${id}/permissions?fields=id`, "share cover", { role: "reader", type: "anyone" });
    return { url: `https://lh3.googleusercontent.com/d/${id}`, undo: async () => void (await withRetry(this.deps, "drive unshare cover", () => this.g.call("DELETE", `${API}/files/${id}/permissions/${p.id}`, { what: "Drive unshare cover", okStatus: [204, 404] }))) };
  }
  async remove(id: string): Promise<void> {
    await this.g.call("DELETE", `${API}/files/${id}`, { what: "Drive delete", okStatus: [204, 404] });
  }
}

export async function gdriveCheck(runDir: string, pj: PublishJson, cfg: PublishConfig, deps: Deps, offline: boolean): Promise<{ status: "PASS" | "WARN" | "FAIL" | "SKIP"; detail: string }> {
  const s = youtubeSetup(cfg, "drive");
  if (!s.ok) return { status: "FAIL", detail: s.problem! };
  const need = (pj.drive.files || []).reduce((a, f) => a + (fs.existsSync(path.join(runDir, f.local)) ? fs.statSync(path.join(runDir, f.local)).size : 0), 0);
  if (offline) return { status: "SKIP", detail: "offline: not checked" };
  try {
    const free = await new DriveClient(cfg, deps).free();
    if (free === null) return { status: "PASS", detail: "signed in" };
    return { status: free < need ? "FAIL" : "PASS", detail: `${(need / 1048576).toFixed(0)} MB to copy, ${(free / 1073741824).toFixed(1)} GB free` };
  } catch (e) {
    return { status: "FAIL", detail: redact(e instanceof Error ? e.message : e) };
  }
}

export async function publishGoogleDrive(runDir: string, pj: PublishJson, cfg: PublishConfig, deps: Deps, opts: { approvedAt?: string } = {}): Promise<JobResult> {
  const files = pj.drive.files || [];
  const started = deps.now().toISOString();
  const steps: string[] = [];
  let bytes = 0;
  let where: { id: string; url: string } | null = null;
  const mark = (status: ReceiptEntry["status"], step: string) => appendReceipt(runDir, { destination: "drive", status, step, steps: [...steps], platformId: where?.id || null, url: where?.url || null, started, ended: status === "running" ? null : deps.now().toISOString(), bytesSent: bytes, error: null, approvedAt: opts.approvedAt });
  const c = new DriveClient(cfg, deps);
  where = await c.folder(pj.drive.remote);
  steps.push("folder");
  mark("running", "folder");
  const dirs = new Map<string, string>([["", where.id]]);
  for (const f of files) {
    checkAbort(deps);
    const d = path.posix.dirname(f.remote) === "." ? "" : path.posix.dirname(f.remote);
    if (!dirs.has(d)) dirs.set(d, (await c.folder(`${pj.drive.remote}/${d}`)).id);
    const size = fs.statSync(path.join(runDir, f.local)).size;
    deps.log(`  drive: ${f.remote} (${(size / 1048576).toFixed(1)} MB)`);
    const r = await c.put(runDir, f.local, path.posix.basename(f.remote), dirs.get(d)!);
    if (r.sent) bytes += size;
    else deps.log(`  drive: ${f.remote} is already there, unchanged`);
    steps.push(f.remote);
    mark("running", f.remote);
  }
  mark("done", "checked");
  deps.log(`  drive: done ${where.url} (${files.length} files, checksums match)`);
  return { status: "done" };
}

/** the Reel's cover needs a public address: lend Instagram the Drive copy for a few minutes. null = not possible */
export async function lendCover(runDir: string, pj: PublishJson, file: string, cfg: PublishConfig, deps: Deps): Promise<{ url: string; undo: () => Promise<void> } | null> {
  if (!youtubeSetup(cfg, "drive").ok) return null;
  const c = new DriveClient(cfg, deps);
  const dir = await c.folder(`${pj.drive.remote}/thumbnails`);
  const { id } = await c.put(runDir, file, path.basename(file), dir.id);
  const s = await c.share(id);
  // new sharing takes a moment to reach Google's image server; only hand over a link that really gives the picture
  for (let i = 0; i < 6; i++) {
    const r = await deps.fetch(s.url, { method: "GET" }).catch(() => null);
    if (r?.ok && /^image\/jpe?g/.test(r.headers.get("content-type") || "")) return s;
    await deps.sleep(5000);
  }
  await s.undo();
  return null;
}
