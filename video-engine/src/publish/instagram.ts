import * as fs from "fs";
import * as path from "path";
import { Readable } from "stream";
import { GRAPH_VERSION_DEFAULT, PublishConfig, readSecret, redact, writeSecret } from "./config.js";
import { Deps, AuthError, HttpError, NotSetUp, QuotaError, checkAbort, readBody, withRetry } from "./http.js";
import { PublishJson } from "./build.js";
import { ReceiptEntry, appendReceipt, latest, loadReceipt } from "./receipt.js";
import { fillPlaceholders, JobResult } from "./youtube.js";

/**
 * Instagram Reels through the Instagram API with Facebook Login (graph.facebook.com + rupload.facebook.com), plain
 * fetch: create a REELS container with upload_type=resumable, upload the local file, wait for FINISHED (once a minute,
 * up to 5 minutes), media_publish, then read the permalink back and confirm the product type is REELS.
 * Every step is appended to receipt.json. Before publishing on a resumed run the container's status is read first,
 * so a container that was already published is never published twice.
 */

const GRAPH = "https://graph.facebook.com";
const RUPLOAD = "https://rupload.facebook.com/ig-api-upload";

export function instagramSetup(cfg: PublishConfig, now = new Date()): { ok: boolean; problem?: string; token?: string; userId?: string; version: string; expiresSoon?: string } {
  const version = cfg.instagram?.graphVersion || GRAPH_VERSION_DEFAULT;
  const t = readSecret(cfg.instagram?.tokenFile || "instagram-token.json");
  if (!t.data?.access_token) return { ok: false, version, problem: `Instagram ${t.problem || "not set up: no access_token"} (docs/publishing-setup.md, step Instagram; then node bin/video-maker publish-auth instagram)` };
  if (!cfg.instagram?.userId) return { ok: false, version, problem: "Instagram not set up: instagram.userId missing in ~/.video-maker/publish.config.json" };
  let expiresSoon: string | undefined;
  if (t.data.expires_at) {
    const left = Date.parse(t.data.expires_at) - now.getTime();
    if (left <= 0) return { ok: false, version, problem: `Instagram token expired at ${t.data.expires_at}: make a new long-lived token (node bin/video-maker publish-auth instagram)` };
    if (left < 7 * 86400e3) expiresSoon = `the Instagram token expires at ${t.data.expires_at} (in ${(left / 86400e3).toFixed(1)} days): renew it with node bin/video-maker publish-auth instagram`;
  }
  return { ok: true, version, token: t.data.access_token, userId: String(cfg.instagram.userId), expiresSoon };
}

export class InstagramClient {
  readonly version: string;
  readonly userId: string;
  private token: string;
  constructor(cfg: PublishConfig, private deps: Deps) {
    const s = instagramSetup(cfg, deps.now());
    if (!s.ok) throw new NotSetUp(s.problem);
    this.version = s.version;
    this.userId = s.userId!;
    this.token = s.token!;
  }

  private fail(status: number, txt: string, what: string): never {
    let err: any = {};
    try {
      err = JSON.parse(txt).error || {};
    } catch {}
    const code = Number(err.code);
    const sub = Number(err.error_subcode);
    if (code === 190 || status === 401) throw new AuthError(`${what}: Instagram rejected the token (${err.message ? redact(err.message).slice(0, 120) : "HTTP " + status}): renew it with node bin/video-maker publish-auth instagram`);
    if ([4, 9, 17, 32, 613].includes(code) || sub === 2207042 || status === 429)
      throw new QuotaError(`${what}: Instagram rate or publishing limit (${redact(err.message || "code " + code).slice(0, 120)})`, new Date(this.deps.now().getTime() + 3600e3).toISOString());
    throw new HttpError(status, txt, what);
  }

  async graph(method: "GET" | "POST", p: string, params: Record<string, string | undefined> = {}, what = p): Promise<any> {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null) q.set(k, String(v));
    q.set("access_token", this.token);
    const url = `${GRAPH}/${this.version}/${p.replace(/^\//, "")}`;
    const r = method === "GET" ? await this.deps.fetch(`${url}?${q}`, { method }) : await this.deps.fetch(url, { method, headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: q.toString() });
    const txt = await readBody(r);
    if (!r.ok) this.fail(r.status, txt, what);
    try {
      return JSON.parse(txt);
    } catch {
      return {};
    }
  }

  /** the Instagram accounts this token manages (proves the token belongs to the configured account) */
  async accounts(): Promise<Array<{ id: string; username: string }>> {
    const j = await this.graph("GET", "me/accounts", { fields: "instagram_business_account{id,username}", limit: "100" }, "me/accounts");
    return ((j.data || []) as any[]).map((p) => p.instagram_business_account).filter(Boolean).map((a) => ({ id: String(a.id), username: String(a.username || "") }));
  }

  async publishingLimit(): Promise<{ used: number; total: number } | null> {
    const j = await this.graph("GET", `${this.userId}/content_publishing_limit`, { fields: "config,quota_usage" }, "content_publishing_limit");
    const d = (j.data || [])[0];
    return d ? { used: Number(d.quota_usage) || 0, total: Number(d.config?.quota_total) || 100 } : null;
  }

  async uploadFile(containerId: string, file: string): Promise<void> {
    const size = fs.statSync(file).size;
    const body: any = size < 32 * 1024 * 1024 ? fs.readFileSync(file) : Readable.toWeb(fs.createReadStream(file));
    const r = await this.deps.fetch(`${RUPLOAD}/${this.version}/${containerId}`, {
      method: "POST",
      headers: { Authorization: `OAuth ${this.token}`, offset: "0", file_size: String(size) },
      body,
      duplex: "half",
    });
    const txt = await readBody(r);
    if (!r.ok) this.fail(r.status, txt, "rupload");
    try {
      if (JSON.parse(txt).success === false) throw new HttpError(r.status, txt, "rupload");
    } catch (e) {
      if (e instanceof HttpError) throw e;
    }
  }
}

export async function publishInstagram(runDir: string, key: string, pj: PublishJson, client: InstagramClient, deps: Deps, opts: { approvedAt?: string; waitMin?: number } = {}): Promise<JobResult> {
  const dest = `instagram:${key}`;
  const o = (pj.outputs as any)[key];
  const ig = o.instagram;
  const file = path.join(runDir, o.file);
  const size = fs.statSync(file).size;
  const prev = latest(loadReceipt(runDir), dest);
  let steps: string[] = [...(prev?.steps || [])];
  let containerId: string | null = (prev?.extra?.containerId as string) || null;
  let mediaId: string | null = steps.includes("published") ? (prev?.platformId as string) || null : null;
  let url: string | null = null;
  let retries = prev?.retries || 0;
  const started = deps.now().toISOString();
  const caption = fillPlaceholders(ig.caption || "", runDir);
  const mark = (status: ReceiptEntry["status"], step?: string, extra: Partial<ReceiptEntry> = {}) =>
    appendReceipt(runDir, {
      destination: dest,
      status,
      step,
      steps: [...steps],
      platformId: mediaId || containerId,
      url,
      started,
      ended: status === "running" ? null : deps.now().toISOString(),
      bytesSent: steps.includes("uploaded") ? size : 0,
      retries,
      error: null,
      approvedAt: opts.approvedAt,
      extra: { containerId },
      ...extra,
    });
  const onRetry = () => retries++;
  const status = async () => (await withRetry(deps, `${dest} status`, () => client.graph("GET", containerId!, { fields: "status_code,status" }, "container status"), onRetry)) as { status_code?: string; status?: string };
  /** a container that is already PUBLISHED: find its media instead of publishing again */
  const recover = async (): Promise<string | null> => {
    const j = await client.graph("GET", `${client.userId}/media`, { fields: "id,caption,permalink,media_product_type,timestamp", limit: "10" }, "recent media");
    const head = caption.slice(0, 60);
    const m = ((j.data || []) as any[]).find((x) => String(x.caption || "").startsWith(head));
    return m ? String(m.id) : null;
  };

  // a run that stopped around media_publish: look at the container before doing anything
  if (containerId && !mediaId && steps.includes("uploaded")) {
    const s = await status();
    if (s.status_code === "PUBLISHED") {
      mediaId = await recover();
      if (!mediaId) {
        mark("warning", "published", { error: "the Reel was already published but its media id was not found: check the account and do not publish again" });
        return { status: "warning", error: "published, media id not found" };
      }
      steps.push("ready", "published");
    } else if (s.status_code === "EXPIRED" || s.status_code === "ERROR") {
      deps.log(`  ${dest}: the old container is ${s.status_code}; starting a new one`);
      containerId = null;
      steps = [];
    }
  }

  // 1. container
  if (!containerId) {
    const params: Record<string, string | undefined> = {
      media_type: "REELS",
      upload_type: "resumable",
      caption,
      share_to_feed: ig.shareToFeed === false ? "false" : "true",
    };
    if (ig.coverUrl) params.cover_url = ig.coverUrl;
    else if (ig.thumbOffsetMs != null) params.thumb_offset = String(ig.thumbOffsetMs);
    if ((ig.collaborators || []).length) params.collaborators = JSON.stringify(ig.collaborators);
    if (ig.trialReel) params.trial_params = JSON.stringify({ graduation_strategy: "MANUAL" });
    const j = await withRetry(deps, `${dest} container`, () => client.graph("POST", `${client.userId}/media`, params, "create Reel container"), onRetry);
    containerId = String(j.id);
    steps = ["container"];
    mark("running", "container");
  }

  // 2. upload the local file
  if (!steps.includes("uploaded")) {
    checkAbort(deps);
    deps.log(`  ${dest}: uploading ${(size / 1048576).toFixed(1)} MB`);
    await withRetry(deps, `${dest} upload`, () => client.uploadFile(containerId!, file), onRetry);
    steps.push("uploaded");
    mark("running", "uploaded");
  }

  // 3. wait for FINISHED
  if (!steps.includes("ready") && !mediaId) {
    const waitMin = opts.waitMin ?? 5;
    for (let i = 0; ; i++) {
      checkAbort(deps);
      const s = await status();
      if (s.status_code === "FINISHED") break;
      if (s.status_code === "PUBLISHED") {
        mediaId = await recover();
        if (!mediaId) {
          mark("warning", "published", { error: "the Reel was already published but its media id was not found: check the account and do not publish again" });
          return { status: "warning", error: "published, media id not found" };
        }
        break;
      }
      if (s.status_code === "ERROR" || s.status_code === "EXPIRED") {
        mark("failed", steps[steps.length - 1], { error: `Instagram container ${s.status_code}: ${redact(s.status || "").slice(0, 200)} (usually the file spec; nothing was deleted)` });
        return { status: "failed", error: s.status_code };
      }
      if (i >= waitMin) {
        const msg = `processing: the container is still ${s.status_code || "IN_PROGRESS"} after ${waitMin} min; run publish --resume within 24 h`;
        mark("warning", "uploaded", { error: msg });
        return { status: "warning", error: msg };
      }
      await deps.sleep(60_000);
    }
    steps.push("ready");
  }

  // 4. publish (exactly once)
  if (!mediaId) {
    checkAbort(deps);
    mark("running", "publishing");
    const j = await client.graph("POST", `${client.userId}/media_publish`, { creation_id: containerId! }, "media_publish");
    mediaId = String(j.id);
  }
  if (!steps.includes("published")) steps.push("published");
  mark("running", "published");

  // 5. read back
  const m = await withRetry(deps, `${dest} read back`, () => client.graph("GET", mediaId!, { fields: "permalink,media_product_type" }, "media read-back"), onRetry);
  url = m.permalink || null;
  if (m.media_product_type && m.media_product_type !== "REELS") {
    mark("warning", "published", { error: `published, but Instagram reports it as ${m.media_product_type}, not REELS` });
    return { status: "warning", error: "not REELS" };
  }
  mark("done", "published");
  deps.log(`  ${dest}: done ${url || mediaId}`);
  return { status: "done" };
}

/**
 * One-time token step (run by the owner): reads a token from stdin (never from the command line, so it is not in the
 * shell history), exchanges it for a long-lived one when ~/.video-maker/secrets/instagram-app.json has app_id and
 * app_secret, and stores it with its expiry in ~/.video-maker/secrets/instagram-token.json (chmod 600).
 */
export async function saveInstagramToken(cfg: PublishConfig, deps: Deps, token: string): Promise<string> {
  token = token.trim();
  if (!token) throw new NotSetUp("no token given");
  const version = cfg.instagram?.graphVersion || GRAPH_VERSION_DEFAULT;
  const app = readSecret(cfg.instagram?.appFile || "instagram-app.json").data;
  let expiresAt: string | null = null;
  if (app?.app_id && app?.app_secret) {
    const q = new URLSearchParams({ grant_type: "fb_exchange_token", client_id: String(app.app_id), client_secret: String(app.app_secret), fb_exchange_token: token });
    const r = await deps.fetch(`${GRAPH}/${version}/oauth/access_token?${q}`, { method: "GET" });
    const txt = await readBody(r);
    if (!r.ok) throw new AuthError(`long-lived token exchange failed: HTTP ${r.status} ${redact(txt).slice(0, 200)}`);
    const j = JSON.parse(txt);
    token = j.access_token;
    if (j.expires_in) expiresAt = new Date(deps.now().getTime() + Number(j.expires_in) * 1000).toISOString();
  }
  const file = writeSecret(cfg.instagram?.tokenFile || "instagram-token.json", { access_token: token, expires_at: expiresAt, saved: deps.now().toISOString() });
  return `Saved the Instagram token to ${file} (chmod 600)${expiresAt ? `; it expires ${expiresAt}` : "; expiry unknown (no instagram-app.json to exchange it for a long-lived token)"}.`;
}
