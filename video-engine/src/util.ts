import * as fs from "fs";
import * as path from "path";
import { spawnSync } from "child_process";

const HOME = process.env.HOME || "";

export const ENGINE_ROOT = path.resolve(__dirname, "..");
export const TEMPLATE_DIR = path.join(ENGINE_ROOT, "template");
/** The looks made for one film each. The folder is the list: a new theme works as soon as it is there, and a used one is deleted by removing its folder. */
export const FILM_THEMES: string[] = (() => {
  const d = path.join(TEMPLATE_DIR, "classic", "themes");
  return fs.existsSync(d) ? fs.readdirSync(d).filter((n) => fs.existsSync(path.join(d, n, "theme.js"))).sort() : [];
})();
export const PYTHON_DIR = path.join(ENGINE_ROOT, "python");

function findBin(name: string): string {
  const local = path.join(HOME, "bin", name);
  if (fs.existsSync(local)) return local;
  return name;
}

export const FFMPEG = process.env.FFMPEG_BIN || findBin("ffmpeg");
export const FFPROBE = process.env.FFPROBE_BIN || findBin("ffprobe");
/** Chrome/Chromium: $CHROME_BIN, else the first browser found on PATH. */
export const CHROME =
  process.env.CHROME_BIN ||
  ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"].find((b) =>
    (process.env.PATH || "").split(":").some((d) => d && fs.existsSync(path.join(d, b)))
  ) ||
  "google-chrome";

export const PYTHON = fs.existsSync(path.join(ENGINE_ROOT, ".venv", "bin", "python"))
  ? path.join(ENGINE_ROOT, ".venv", "bin", "python")
  : "python3";

/** Run a helper script from python/ with a JSON payload on stdin; returns parsed JSON stdout. */
export function py<T = any>(script: string, payload: unknown, timeoutMs = 10 * 60 * 1000): T {
  const r = spawnSync(PYTHON, [path.join(PYTHON_DIR, script)], {
    input: JSON.stringify(payload),
    encoding: "utf-8",
    maxBuffer: 128 * 1024 * 1024,
    timeout: timeoutMs,
  });
  if (r.status !== 0) throw new Error(`${script} failed: ${(r.stderr || r.error?.message || "").slice(-1500)}`);
  // workers report a lost exact picture on stderr ("picture 10: the requested file …"); show those, drop the rest
  // and the picture search's time-limit WARNs ("WARN picture 3: search took over 75 s …")
  for (const ln of (r.stderr || "").split("\n")) if (/^picture \w+: /.test(ln)) log("WARN", ln);
    else if (/^WARN /.test(ln)) log("WARN", ln.slice(5));
  return JSON.parse(r.stdout) as T;
}

const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

export function sh(cmd: string, args: string[], opts: { input?: string } = {}): string {
  const r = spawnSync(cmd, args, { encoding: "utf-8", maxBuffer: 64 * 1024 * 1024, input: opts.input });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${path.basename(cmd)} failed (${r.status}): ${(r.stderr || "").slice(-2000)}`);
  return r.stdout || "";
}

export function mediaDuration(file: string): number {
  try {
    const out = sh(FFPROBE, ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", file]);
    return parseFloat(out.trim()) || 0;
  } catch {
    return 0;
  }
}

export function expandHome(p: string): string {
  return p.startsWith("~") ? path.join(HOME, p.slice(1)) : p;
}

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "brief";
}

export function log(stage: string, msg: string) {
  if (process.env.BRIEF_LOG === "json") {
    console.log(JSON.stringify({ t: new Date().toISOString(), stage, msg }));
    return;
  }
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`${ts} [${stage.padEnd(8)}] ${msg}`);
}

export async function getText(url: string, timeoutMs = 12000, headers: Record<string, string> = {}): Promise<string> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": url.includes("finance.yahoo.com") ? "Mozilla/5.0" : UA, "Accept-Language": "en-US,en;q=0.9", ...headers },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.text();
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 600));
    }
  }
  throw lastErr;
}

export async function getJson<T = any>(url: string, timeoutMs = 12000): Promise<T> {
  return JSON.parse(await getText(url, timeoutMs)) as T;
}

export function decodeEntities(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

export function stripTags(s: string): string {
  return decodeEntities(decodeEntities(s).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

export function rmrf(p: string) {
  fs.rmSync(p, { recursive: true, force: true });
}

function copyDir(src: string, dst: string) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}
