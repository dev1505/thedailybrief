import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import * as crypto from "crypto";

/**
 * Shared bits of the publish stage: where the owner's config and secrets live, the four outputs, hashing,
 * atomic writes and token redaction.
 *
 *   ~/.video-maker/publish.config.json   channel id, Instagram user id, Drive remote (no secrets)
 *   ~/.video-maker/secrets/              OAuth client, refresh token, Instagram token (chmod 600)
 *
 * Nothing here is ever written into the repo, the run folder, logs or the Drive copy.
 * VIDEO_MAKER_HOME moves the whole folder (tests use a temp folder).
 */

/** "en", "hi", "en-short", "hi-short" for upload kits; the file name ("en-long", "en-short-2") for a finished folder */
export type OutputKey = string;
export const OUTPUTS: Array<{ key: OutputKey; kit: string; format: "long" | "short"; lang: "en" | "hi" }> = [
  { key: "en", kit: "en-long", format: "long", lang: "en" },
  { key: "hi", kit: "hi-long", format: "long", lang: "hi" },
  { key: "en-short", kit: "en-short", format: "short", lang: "en" },
  { key: "hi-short", kit: "hi-short", format: "short", lang: "hi" },
];

/** upload order: backup first, long videos before the Shorts that link to them, Reels last */
export function orderDestinations(dests: string[]): string[] {
  const rank = (d: string) => (d === "drive" ? 0 : d.startsWith("instagram:") ? 3 : /short/.test(d) ? 2 : 1);
  return [...dests].sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0));
}

export interface PublishConfig {
  approvedBy?: string;
  /** the zone of posting times without one, and of every time shown; default Asia/Kolkata */
  timezone?: string;
  /** used in descriptions and captions of finished folders */
  channel?: { name?: string; instagramHandle?: string; youtubeUrl?: string; cta?: string; ctaHinglish?: string; ctaInstagram?: string };
  /** the starting choices for every new finished folder ("make this my default" on the page) */
  defaults?: { drive?: boolean; youtubeLong?: boolean; youtubeShorts?: boolean; instagram?: boolean; privacy?: "public" | "unlisted" | "private"; categoryId?: string; playlistId?: string; shortsPlaylistId?: string };
  youtube?: {
    channelId?: string;
    clientFile?: string; // in secrets/, default youtube-client.json (the "Desktop app" OAuth client JSON)
    tokenFile?: string; // in secrets/, default youtube-token.json (refresh token, written by publish-auth youtube)
    maxUploadsPerDay?: number;
    processingWaitMin?: number;
    /** written by `publish test`: false = Google keeps this API project's uploads private (project not audited yet) */
    publicAllowed?: boolean;
  };
  instagram?: {
    userId?: string;
    tokenFile?: string; // in secrets/, default instagram-token.json
    appFile?: string; // in secrets/, default instagram-app.json ({app_id, app_secret}) for the long-lived token exchange
    graphVersion?: string;
  };
  drive?: { remote?: string; folder?: string; rclone?: string; tokenFile?: string };
}

export function vmHome(): string {
  return process.env.VIDEO_MAKER_HOME || path.join(os.homedir(), ".video-maker");
}
export function secretsDir(): string {
  return path.join(vmHome(), "secrets");
}
export function configPath(): string {
  return path.join(vmHome(), "publish.config.json");
}

export function loadConfig(): { config: PublishConfig; exists: boolean; file: string; error?: string } {
  const file = configPath();
  if (!fs.existsSync(file)) return { config: {}, exists: false, file };
  try {
    return { config: JSON.parse(fs.readFileSync(file, "utf-8")) || {}, exists: true, file };
  } catch (e) {
    return { config: {}, exists: true, file, error: `cannot read ${file}: ${e instanceof Error ? e.message : e}` };
  }
}

/** merge settings into publish.config.json (the sign-in commands store ids here, never secrets) */
export function updateConfig(patch: Record<string, any>): PublishConfig {
  const { config, error } = loadConfig();
  if (error) throw new Error(error);
  const next: any = { ...config };
  for (const [k, v] of Object.entries(patch)) next[k] = v && typeof v === "object" && !Array.isArray(v) ? { ...(next[k] || {}), ...v } : v;
  writeJsonAtomic(configPath(), next);
  return next;
}

export const GRAPH_VERSION_DEFAULT = "v23.0";

/** a secret JSON file from ~/.video-maker/secrets; refuses one that others can read */
export function readSecret(name: string): { data: any | null; problem?: string; file: string } {
  const file = path.join(secretsDir(), path.basename(name));
  if (!fs.existsSync(file)) return { data: null, file, problem: `not set up (${file} is missing)` };
  try {
    const st = fs.statSync(file);
    if (process.platform !== "win32" && st.mode & 0o077) return { data: null, file, problem: `${file} can be read by other users: run chmod 600 "${file}"` };
    return { data: JSON.parse(fs.readFileSync(file, "utf-8")), file };
  } catch (e) {
    return { data: null, file, problem: `cannot read ${file}: ${e instanceof Error ? e.message : e}` };
  }
}

export function writeSecret(name: string, data: unknown): string {
  const dir = secretsDir();
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  try {
    fs.chmodSync(dir, 0o700);
  } catch {}
  const file = path.join(dir, path.basename(name));
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n", { mode: 0o600 });
  fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, file);
  return file;
}

/** never print a token: strip anything that looks like one from a message */
export function redact(s: unknown): string {
  return String(s ?? "")
    .replace(/(access_token|refresh_token|client_secret|fb_exchange_token|code)=([^&\s"']+)/gi, "$1=[hidden]")
    .replace(/("(?:access_token|refresh_token|client_secret|id_token)"\s*:\s*")[^"]*"/gi, '$1[hidden]"')
    .replace(/\b(Bearer|OAuth)\s+[A-Za-z0-9._\-~+/=]+/g, "$1 [hidden]")
    .replace(/\bya29\.[A-Za-z0-9._\-]+/g, "[hidden]")
    .replace(/\bEAA[A-Za-z0-9]{20,}/g, "[hidden]")
    .replace(/upload_id=[^&\s"']+/g, "upload_id=[hidden]");
}

/* ---------------- files ---------------- */

export function writeJsonAtomic(file: string, data: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  const fd = fs.openSync(tmp, "w");
  try {
    fs.writeSync(fd, JSON.stringify(data, null, 2) + "\n");
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmp, file);
}
export function writeTextAtomic(file: string, text: string) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}
export function readJson<T = any>(file: string): T | null {
  try {
    return JSON.parse(fs.readFileSync(file, "utf-8")) as T;
  } catch {
    return null;
  }
}

export function sha256File(file: string): string | null {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return null;
  const h = crypto.createHash("sha256");
  const fd = fs.openSync(file, "r");
  const buf = Buffer.allocUnsafe(4 << 20);
  try {
    for (;;) {
      const n = fs.readSync(fd, buf, 0, buf.length, null);
      if (!n) break;
      h.update(buf.subarray(0, n));
    }
  } finally {
    fs.closeSync(fd);
  }
  return h.digest("hex");
}

export const publishDir = (runDir: string) => path.join(runDir, "publish");
export const publishJsonPath = (runDir: string) => path.join(runDir, "publish", "publish.json");
export const approvedPath = (runDir: string) => path.join(runDir, "publish", "approved.json");
export const receiptPath = (runDir: string) => path.join(runDir, "publish", "receipt.json");
export const sessionsPath = (runDir: string) => path.join(runDir, "publish", ".sessions.json");

/** the manual-only list (settings no API offers), from video-engine/config/publish-manual.json so it can grow */
export function manualOnly(): Record<string, string[]> {
  const f = path.resolve(__dirname, "..", "..", "config", "publish-manual.json");
  const d = readJson<any>(f) || {};
  const out: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(d)) if (Array.isArray(v)) out[k] = v.map(String);
  return out;
}

/** "nvidia-earnings-2026-12-19" → "2026-12-19-nvidia-earnings" (the Drive folder name) */
export function datedSlug(slug: string): string {
  const m = /^(.*?)-(\d{4}-\d{2}-\d{2})$/.exec(slug);
  return m ? `${m[2]}-${m[1]}` : `${new Date().toISOString().slice(0, 10)}-${slug}`;
}

export const bytesOf = (s: string) => Buffer.byteLength(String(s ?? ""), "utf-8");
