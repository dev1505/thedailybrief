import { spawn } from "child_process";
import { redact } from "./config.js";

/**
 * What the uploaders need from the outside world, injectable so every platform call is mocked in tests:
 * fetch (HTTP), exec (rclone), sleep (retry waits) and log. `abort` is set by Ctrl-C: the uploader stops at the
 * next safe point and `publish --resume` continues from the receipt.
 */
export interface Deps {
  fetch: (url: string, init?: any) => Promise<Response>;
  exec: (cmd: string, args: string[], opts?: { onLine?: (l: string) => void }) => Promise<{ code: number; stdout: string; stderr: string }>;
  sleep: (ms: number) => Promise<void>;
  log: (line: string) => void;
  now: () => Date;
  abort: { requested: boolean };
}

export function realDeps(log: (l: string) => void = (l) => console.log(l)): Deps {
  return {
    fetch: (url, init) => fetch(url, init),
    exec: (cmd, args, opts) =>
      new Promise((resolve) => {
        let stdout = "";
        let stderr = "";
        let p;
        try {
          p = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
        } catch (e) {
          resolve({ code: 127, stdout: "", stderr: String(e) });
          return;
        }
        const line = (buf: string, chunk: Buffer) => {
          const s = chunk.toString();
          if (opts?.onLine) s.split("\n").filter(Boolean).forEach((l) => opts.onLine!(redact(l)));
          return buf.length < 1 << 20 ? buf + s : buf;
        };
        p.stdout.on("data", (c: Buffer) => (stdout = line(stdout, c)));
        p.stderr.on("data", (c: Buffer) => (stderr = line(stderr, c)));
        p.on("error", (e) => resolve({ code: 127, stdout, stderr: stderr + String(e) }));
        p.on("close", (code) => resolve({ code: code ?? 1, stdout, stderr }));
      }),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    log,
    now: () => new Date(),
    abort: { requested: false },
  };
}

/** the run was stopped on purpose (Ctrl-C): never retried, never marked failed; --resume continues */
export class AbortRun extends Error {
  constructor() {
    super("stopped by the user (Ctrl-C); run publish --resume to continue");
  }
}
/** platform not set up (no config / token): reported, no network used */
export class NotSetUp extends Error {}
/** token rejected and refresh failed */
export class AuthError extends Error {}
/** quota or rate limit: stop that platform, record when to retry */
export class QuotaError extends Error {
  constructor(msg: string, public retryAfter: string | null) {
    super(msg);
  }
}
export class HttpError extends Error {
  constructor(public status: number, public body: string, what: string) {
    super(`${what}: HTTP ${status} ${redact(body).slice(0, 300)}`);
  }
}

export function checkAbort(deps: Deps) {
  if (deps.abort.requested) throw new AbortRun();
}

/** network trouble or a server error worth retrying (not a 4xx, not auth, not quota) */
export function retryable(e: unknown): boolean {
  if (e instanceof AbortRun || e instanceof NotSetUp || e instanceof AuthError || e instanceof QuotaError) return false;
  if (e instanceof HttpError) return e.status >= 500 || e.status === 408;
  return e instanceof TypeError || /ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|socket|network|fetch failed|aborted/i.test(String((e as any)?.message || e));
}

/** 3 tries after the first, waiting 30 s, 2 min, 5 min (spec: Failures, retries and run-state) */
export const RETRY_WAITS = [30_000, 120_000, 300_000];
export async function withRetry<T>(deps: Deps, what: string, fn: () => Promise<T>, onRetry?: (n: number, e: unknown) => void): Promise<T> {
  for (let i = 0; ; i++) {
    checkAbort(deps);
    try {
      return await fn();
    } catch (e) {
      if (!retryable(e) || i >= RETRY_WAITS.length) throw e;
      deps.log(`  ${what}: ${redact((e as any)?.message || e).slice(0, 160)} — retry ${i + 1}/${RETRY_WAITS.length} in ${RETRY_WAITS[i] / 1000} s`);
      onRetry?.(i + 1, e);
      await deps.sleep(RETRY_WAITS[i]);
    }
  }
}

export async function readBody(r: Response): Promise<string> {
  try {
    return await r.text();
  } catch {
    return "";
  }
}
