import * as fs from "fs";
import * as http from "http";
import * as path from "path";
import * as crypto from "crypto";
import { PublishConfig, readSecret, redact, writeSecret } from "./config.js";
import { Deps, AuthError, HttpError, NotSetUp, QuotaError, checkAbort, readBody, retryable, withRetry } from "./http.js";
import { PublishJson } from "./build.js";
import { ReceiptEntry, appendReceipt, latest, loadReceipt, loadSessions, saveSession, urlOf } from "./receipt.js";

/**
 * YouTube Data API v3 with plain fetch (no googleapis dependency): resumable upload as private, wait for processing,
 * thumbnail, captions, playlist, then go live (public / unlisted, or stay private with publishAt). Every finished step
 * is appended to receipt.json, so `publish --resume` continues from the next step and never inserts a second video:
 * an interrupted upload continues the same resumable session from the last byte YouTube has.
 */

const API = "https://www.googleapis.com/youtube/v3";
const UPLOAD = "https://www.googleapis.com/upload/youtube/v3";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
export const YT_SCOPES = ["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.force-ssl"];
const CHUNK = 8 * 1024 * 1024; // multiple of 256 KiB
const QUOTA_REASONS = /quotaExceeded|uploadLimitExceeded|rateLimitExceeded|dailyLimitExceeded|userRateLimitExceeded/;

/** local-only check (no network): is the OAuth client and refresh token there? */
export function youtubeSetup(cfg: PublishConfig): { ok: boolean; problem?: string; client?: { id: string; secret: string }; refreshToken?: string } {
  const c = readSecret(cfg.youtube?.clientFile || "youtube-client.json");
  if (!c.data) return { ok: false, problem: `YouTube not set up: OAuth client ${c.problem} (docs/publishing-setup.md, step YouTube)` };
  const inst = c.data.installed || c.data.web || c.data;
  if (!inst.client_id || !inst.client_secret) return { ok: false, problem: `YouTube not set up: ${c.file} has no client_id/client_secret (download the "Desktop app" OAuth client JSON)` };
  const t = readSecret(cfg.youtube?.tokenFile || "youtube-token.json");
  if (!t.data?.refresh_token) return { ok: false, problem: `YouTube not set up: no refresh token (${t.problem || "refresh_token missing"}); run: node bin/video-maker publish-auth youtube` };
  return { ok: true, client: { id: inst.client_id, secret: inst.client_secret }, refreshToken: t.data.refresh_token };
}

/** the next quota reset (midnight Pacific ≈ 08:00 UTC) */
function nextPacificMidnight(now: Date): string {
  const d = new Date(now);
  d.setUTCHours(8, 0, 0, 0);
  if (d <= now) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString();
}

export class YouTubeClient {
  private access: string | null = null;
  private refreshedAfter401 = false;
  constructor(private cfg: PublishConfig, private deps: Deps) {}

  async token(force = false): Promise<string> {
    if (this.access && !force) return this.access;
    const s = youtubeSetup(this.cfg);
    if (!s.ok) throw new NotSetUp(s.problem);
    const body = new URLSearchParams({ client_id: s.client!.id, client_secret: s.client!.secret, refresh_token: s.refreshToken!, grant_type: "refresh_token" });
    const r = await this.deps.fetch(TOKEN_URL, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: body.toString() });
    const txt = await readBody(r);
    if (!r.ok) {
      if (r.status === 400 || r.status === 401) throw new AuthError(`YouTube sign-in refresh failed (${/invalid_grant/.test(txt) ? "the refresh token expired or was revoked" : "HTTP " + r.status}): run node bin/video-maker publish-auth youtube`);
      throw new HttpError(r.status, txt, "YouTube token refresh");
    }
    this.access = JSON.parse(txt).access_token;
    if (!this.access) throw new AuthError("YouTube token refresh returned no access token");
    return this.access;
  }

  /** one API call with auth; refreshes the token once on 401; quota errors become QuotaError */
  async call(method: string, url: string, init: { json?: unknown; body?: any; headers?: Record<string, string>; what: string; okStatus?: number[] }): Promise<Response> {
    for (let attempt = 0; ; attempt++) {
      const headers: Record<string, string> = { Authorization: `Bearer ${await this.token()}`, ...(init.headers || {}) };
      let body = init.body;
      if (init.json !== undefined) {
        headers["Content-Type"] = "application/json; charset=UTF-8";
        body = JSON.stringify(init.json);
      }
      const r = await this.deps.fetch(url, { method, headers, body, redirect: "manual" });
      if ((init.okStatus || []).includes(r.status) || r.ok) return r;
      const txt = await readBody(r);
      if (r.status === 401 && attempt === 0 && !this.refreshedAfter401) {
        this.refreshedAfter401 = true;
        await this.token(true);
        continue;
      }
      if (r.status === 401) throw new AuthError(`${init.what}: YouTube rejected the sign-in (HTTP 401)`);
      if ((r.status === 403 || r.status === 429) && QUOTA_REASONS.test(txt)) throw new QuotaError(`${init.what}: YouTube quota or rate limit (${(QUOTA_REASONS.exec(txt) || [""])[0]})`, nextPacificMidnight(this.deps.now()));
      throw new HttpError(r.status, txt, init.what);
    }
  }

  async me(): Promise<{ id: string; title: string }> {
    const r = await this.call("GET", `${API}/channels?part=snippet&mine=true`, { what: "channels.list" });
    const j: any = await r.json();
    const c = (j.items || [])[0];
    if (!c) throw new AuthError("this Google account has no YouTube channel");
    return { id: c.id, title: c.snippet?.title || "" };
  }
}

export function youtubeUrl(id: string, short: boolean): string {
  return short ? `https://youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`;
}

/** fill {{en.youtube.url}} from the receipt; a line whose link is not there yet is dropped */
export function fillPlaceholders(text: string, runDir: string): string {
  const rec = loadReceipt(runDir);
  return text
    .split("\n")
    .map((line) => {
      let drop = false;
      const out = line.replace(/\{\{\s*([\w-]+)\.youtube\.url\s*\}\}/g, (_m, key) => {
        const u = urlOf(rec, `youtube:${key}`);
        if (!u) drop = true;
        return u || "";
      });
      return drop ? null : out;
    })
    .filter((l): l is string => l !== null)
    .join("\n")
    .replace(/^\s*\n/, "");
}

export interface JobResult {
  status: "done" | "failed" | "warning";
  error?: string;
}

/** upload one output to YouTube, continuing from what receipt.json says is done */
export async function publishYouTube(runDir: string, key: string, pj: PublishJson, client: YouTubeClient, deps: Deps, opts: { approvedAt?: string; processingWaitMin?: number } = {}): Promise<JobResult> {
  const dest = `youtube:${key}`;
  const o = (pj.outputs as any)[key];
  const y = o.youtube;
  const short = o.format === "short";
  const file = path.join(runDir, o.file);
  const size = fs.statSync(file).size;
  const prev = latest(loadReceipt(runDir), dest);
  const steps: string[] = [...(prev?.steps || [])];
  let videoId: string | null = (prev?.platformId as string) || null;
  let retries = prev?.retries || 0;
  let bytes = prev?.bytesSent || 0;
  const started = deps.now().toISOString();
  const mark = (status: ReceiptEntry["status"], step?: string, extra: Partial<ReceiptEntry> = {}) =>
    appendReceipt(runDir, {
      destination: dest,
      status,
      step,
      steps: [...steps],
      platformId: videoId,
      url: videoId ? youtubeUrl(videoId, short) : null,
      started,
      ended: status === "running" ? null : deps.now().toISOString(),
      bytesSent: bytes,
      retries,
      error: null,
      approvedAt: opts.approvedAt,
      ...extra,
    });
  const done = (s: string) => steps.includes(s);
  const onRetry = () => retries++;

  // 1. resumable upload, private
  if (!videoId || !done("uploaded")) {
    const sessions = loadSessions(runDir);
    let sess: { url: string; size: number } | null = sessions[dest] && sessions[dest].size === size ? sessions[dest] : null;
    let offset = 0;
    let needQuery = !!sess;
    const query = async (): Promise<{ done?: string; offset?: number; expired?: boolean }> => {
      const r = await client.call("PUT", sess!.url, { headers: { "Content-Range": `bytes */${size}`, "Content-Length": "0" }, what: "upload status", okStatus: [308, 404, 410] });
      if (r.status === 404 || r.status === 410) return { expired: true };
      if (r.status === 200 || r.status === 201) return { done: ((await r.json()) as any).id };
      const range = r.headers.get("range");
      return { offset: range ? Number(range.split("-")[1]) + 1 : 0 };
    };
    if (!sess) {
      const snippet: any = { title: y.title, description: fillPlaceholders(y.description, runDir), tags: y.tags, categoryId: y.categoryId, defaultLanguage: y.defaultLanguage, defaultAudioLanguage: y.defaultAudioLanguage };
      const status = { privacyStatus: "private", selfDeclaredMadeForKids: !!y.selfDeclaredMadeForKids, containsSyntheticMedia: !!y.containsSyntheticMedia };
      const url = await withRetry(
        deps,
        `${dest} start upload`,
        async () => {
          const r = await client.call("POST", `${UPLOAD}/videos?uploadType=resumable&part=snippet,status`, {
            json: { snippet, status },
            headers: { "X-Upload-Content-Length": String(size), "X-Upload-Content-Type": "video/mp4" },
            what: "videos.insert",
          });
          const loc = r.headers.get("location");
          if (!loc) throw new HttpError(r.status, "no upload session URL", "videos.insert");
          return loc;
        },
        onRetry,
      );
      sess = { url, size };
      saveSession(runDir, dest, sess);
      mark("running", "session");
    }
    deps.log(`  ${dest}: uploading ${(size / 1048576).toFixed(1)} MB (private first)`);
    const fd = fs.openSync(file, "r");
    try {
      while (!videoId) {
        checkAbort(deps);
        const res = await withRetry(
          deps,
          `${dest} upload`,
          async () => {
            if (needQuery) {
              const q = await query();
              needQuery = false;
              if (q.done) return { id: q.done };
              if (q.expired) throw new HttpError(410, "the upload session expired; a new upload would be needed", "upload session");
              offset = q.offset || 0;
            }
            const end = Math.min(offset + CHUNK, size) - 1;
            const buf = Buffer.allocUnsafe(end - offset + 1);
            fs.readSync(fd, buf, 0, buf.length, offset);
            try {
              const r = await client.call("PUT", sess!.url, { body: buf, headers: { "Content-Length": String(buf.length), "Content-Range": `bytes ${offset}-${end}/${size}`, "Content-Type": "video/mp4" }, what: "upload chunk", okStatus: [308] });
              if (r.status === 200 || r.status === 201) return { id: ((await r.json()) as any).id as string };
              const range = r.headers.get("range");
              return { next: range ? Number(range.split("-")[1]) + 1 : 0 };
            } catch (e) {
              if (retryable(e)) needQuery = true;
              throw e;
            }
          },
          onRetry,
        );
        if ("id" in res && res.id) videoId = res.id;
        else if ("next" in res) offset = bytes = res.next!;
      }
    } catch (e: any) {
      if (e instanceof HttpError && e.status === 410) saveSession(runDir, dest, null); // a fresh session on the next run
      throw e;
    } finally {
      fs.closeSync(fd);
    }
    bytes = size;
    steps.push("uploaded");
    saveSession(runDir, dest, null);
    mark("running", "uploaded");
    deps.log(`  ${dest}: uploaded as private, id ${videoId}`);
  }

  // 2. wait for processing
  if (!done("processed")) {
    const waitMin = opts.processingWaitMin ?? 30;
    const t0 = deps.now().getTime();
    for (;;) {
      checkAbort(deps);
      const r = await withRetry(deps, `${dest} processing`, () => client.call("GET", `${API}/videos?part=processingDetails,status&id=${videoId}`, { what: "videos.list" }), onRetry);
      const v: any = ((await r.json()) as any).items?.[0];
      const up = v?.status?.uploadStatus;
      const ps = v?.processingDetails?.processingStatus;
      if (up === "processed" || ps === "succeeded") break;
      if (up === "failed" || up === "rejected" || ps === "failed" || ps === "terminated") {
        const why = v?.status?.failureReason || v?.status?.rejectionReason || ps || up;
        mark("failed", "uploaded", { error: `YouTube could not process the video (${why}); it stays private` });
        return { status: "failed", error: String(why) };
      }
      if (deps.now().getTime() - t0 >= waitMin * 60000) {
        const msg = `processing: still processing after ${waitMin} min; the video stays private. Run publish --resume later to add the thumbnail, captions and go live`;
        mark("warning", "uploaded", { error: msg });
        return { status: "warning", error: msg };
      }
      await deps.sleep(30_000);
    }
    steps.push("processed");
    mark("running", "processed");
  }

  // 3. thumbnail
  if (y.thumbnail && !done("thumbnail")) {
    const tf = path.join(runDir, y.thumbnail);
    const type = /\.png$/i.test(tf) ? "image/png" : "image/jpeg";
    const data = fs.readFileSync(tf);
    await withRetry(deps, `${dest} thumbnail`, () => client.call("POST", `${UPLOAD}/thumbnails/set?videoId=${videoId}&uploadType=media`, { body: data, headers: { "Content-Type": type, "Content-Length": String(data.length) }, what: "thumbnails.set" }), onRetry);
    steps.push("thumbnail");
    mark("running", "thumbnail");
  }

  // 4. captions
  if (y.captions && !done("captions")) {
    const srt = fs.readFileSync(path.join(runDir, y.captions));
    const boundary = `vm${crypto.randomBytes(8).toString("hex")}`;
    const meta = JSON.stringify({ snippet: { videoId, language: y.defaultLanguage || o.language, name: "", isDraft: false } });
    const body = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n`),
      srt,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);
    await withRetry(deps, `${dest} captions`, () => client.call("POST", `${UPLOAD}/captions?part=snippet&uploadType=multipart`, { body, headers: { "Content-Type": `multipart/related; boundary=${boundary}` }, what: "captions.insert" }), onRetry);
    steps.push("captions");
    mark("running", "captions");
  }

  // 5. playlist
  if (y.playlistId && !done("playlist")) {
    await withRetry(deps, `${dest} playlist`, () => client.call("POST", `${API}/playlistItems?part=snippet`, { json: { snippet: { playlistId: y.playlistId, resourceId: { kind: "youtube#video", videoId } } }, what: "playlistItems.insert" }), onRetry);
    steps.push("playlist");
    mark("running", "playlist");
  }

  // 6. go live (or keep private with publishAt)
  if (!done("live")) {
    const status: any = { privacyStatus: y.publishAt ? "private" : y.privacy, selfDeclaredMadeForKids: !!y.selfDeclaredMadeForKids, containsSyntheticMedia: !!y.containsSyntheticMedia };
    if (y.publishAt) status.publishAt = new Date(y.publishAt).toISOString();
    if (status.privacyStatus !== "private" || status.publishAt)
      await withRetry(deps, `${dest} go live`, () => client.call("PUT", `${API}/videos?part=status`, { json: { id: videoId, status }, what: "videos.update" }), onRetry);
    steps.push("live");
  }
  mark("done", "live");
  deps.log(`  ${dest}: done ${youtubeUrl(videoId!, short)}${y.publishAt ? ` (goes public at ${y.publishAt})` : ` (${y.privacy})`}`);
  return { status: "done" };
}

/* ---------------- one-time sign-in (run by the owner, never by tests) ---------------- */

/**
 * Loopback OAuth for a "Desktop app" client: prints a Google sign-in link, waits on 127.0.0.1 for the redirect,
 * stores the refresh token in ~/.video-maker/secrets/youtube-token.json (chmod 600). Never prints the token.
 */
export async function authorizeYouTube(cfg: PublishConfig, deps: Deps): Promise<string> {
  const c = readSecret(cfg.youtube?.clientFile || "youtube-client.json");
  const inst = c.data?.installed || c.data?.web || c.data;
  if (!inst?.client_id || !inst?.client_secret) throw new NotSetUp(`put the Desktop-app OAuth client JSON at ${c.file} (chmod 600) first: ${c.problem || "no client_id"}`);
  const verifier = crypto.randomBytes(48).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  const state = crypto.randomBytes(16).toString("hex");
  const server = http.createServer();
  await new Promise<void>((res) => server.listen(0, "127.0.0.1", () => res()));
  const port = (server.address() as any).port;
  const redirect = `http://127.0.0.1:${port}`;
  const url = `${AUTH_URL}?${new URLSearchParams({ client_id: inst.client_id, redirect_uri: redirect, response_type: "code", scope: YT_SCOPES.join(" "), access_type: "offline", prompt: "consent", code_challenge: challenge, code_challenge_method: "S256", state })}`;
  deps.log(`Open this link in your browser and sign in with the channel's Google account:\n\n${url}\n\nWaiting for Google to send you back here (Ctrl-C to stop)…`);
  const code = await new Promise<string>((resolve, reject) => {
    server.on("request", (req, res) => {
      const u = new URL(req.url || "/", redirect);
      if (u.searchParams.get("state") !== state) {
        res.writeHead(400).end("wrong state");
        return;
      }
      const err = u.searchParams.get("error");
      res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" }).end(err ? `Sign-in failed: ${err}. You can close this tab.` : "Signed in. You can close this tab and go back to the terminal.");
      server.close();
      err ? reject(new AuthError(`Google sign-in failed: ${err}`)) : resolve(u.searchParams.get("code") || "");
    });
  });
  const r = await deps.fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: inst.client_id, client_secret: inst.client_secret, redirect_uri: redirect, grant_type: "authorization_code", code_verifier: verifier }).toString(),
  });
  const txt = await readBody(r);
  if (!r.ok) throw new AuthError(`token exchange failed: HTTP ${r.status} ${redact(txt).slice(0, 200)}`);
  const j = JSON.parse(txt);
  if (!j.refresh_token) throw new AuthError("Google returned no refresh token (remove the app's access at myaccount.google.com/permissions and try again)");
  const file = writeSecret(cfg.youtube?.tokenFile || "youtube-token.json", { refresh_token: j.refresh_token, scope: j.scope, created: new Date().toISOString() });
  const yt = new YouTubeClient(cfg, deps);
  let who = "";
  try {
    const me = await yt.me();
    who = `\nChannel: ${me.title} (${me.id}). Put this id in ~/.video-maker/publish.config.json as youtube.channelId.`;
  } catch {}
  return `Saved the YouTube sign-in to ${file} (chmod 600).${who}`;
}
