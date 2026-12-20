import * as fs from "fs";
import * as path from "path";
import { PublishConfig, redact } from "./config.js";
import { Deps, HttpError, NotSetUp, withRetry } from "./http.js";
import { PublishJson } from "./build.js";
import { ReceiptEntry, appendReceipt, latest, loadReceipt } from "./receipt.js";
import { JobResult } from "./youtube.js";

/**
 * Google Drive backup with rclone (free; resumes per file on a rerun): `rclone copy <run> <remote>` with the
 * exclusions from publish.json (scratch files, the upload-session file and anything secret-looking), then
 * `rclone check --one-way`. Done when the check reports 0 differences.
 */

/** files that change while publishing runs (they are copied, but not compared by the check) */
const VOLATILE = ["run-log.md", "run-state.json", "status.json", "publish/receipt.json", "publish/REVIEW.md", "publish/approved.json"];

export const rcloneBin = (cfg: PublishConfig) => cfg.drive?.rclone || "rclone";
const excludeArgs = (patterns: string[]) => patterns.flatMap((p) => ["--exclude", p]);

/** rclone-style glob → RegExp (for the size estimate only; rclone applies the real filters) */
function globRe(p: string): RegExp {
  const anchored = p.includes("/") && !p.startsWith("**/");
  const body = p
    .replace(/^\*\*\//, "")
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*/g, "\u0000")
    .replace(/\*/g, "[^/]*")
    .replace(/\?/g, "[^/]")
    .replace(/\u0000/g, ".*");
  return new RegExp(anchored ? `^${body}$` : `(^|/)${body}$`);
}

/** files that will be copied and their total size */
export function driveFiles(runDir: string, exclude: string[]): { files: string[]; bytes: number } {
  const res = exclude.map(globRe);
  const files: string[] = [];
  let bytes = 0;
  const walk = (d: string) => {
    for (const f of fs.readdirSync(d)) {
      const abs = path.join(d, f);
      const rel = path.relative(runDir, abs).split(path.sep).join("/");
      const st = fs.lstatSync(abs);
      if (st.isSymbolicLink()) continue;
      if (st.isDirectory()) {
        if (!res.some((r) => r.test(rel + "/x"))) walk(abs);
        continue;
      }
      if (res.some((r) => r.test(rel))) continue;
      files.push(rel);
      bytes += st.size;
    }
  };
  walk(runDir);
  return { files, bytes };
}

/** local-only: is rclone installed and the remote configured? (no network) */
export async function driveSetup(cfg: PublishConfig, deps: Deps, remote: string): Promise<{ ok: boolean; problem?: string }> {
  const name = remote.split(":")[0] + ":";
  const v = await deps.exec(rcloneBin(cfg), ["version"]);
  if (v.code !== 0) return { ok: false, problem: `Drive not set up: rclone is not installed (${rcloneBin(cfg)}); see docs/publishing-setup.md, step Drive` };
  const l = await deps.exec(rcloneBin(cfg), ["listremotes"]);
  if (l.code !== 0 || !l.stdout.split("\n").map((s) => s.trim()).includes(name)) return { ok: false, problem: `Drive not set up: no rclone remote "${name}" (run rclone config and add a Google Drive remote named ${name.slice(0, -1)})` };
  return { ok: true };
}

/** free space on the remote (network) */
export async function driveFree(cfg: PublishConfig, deps: Deps, remote: string): Promise<{ free: number | null; error?: string }> {
  const r = await deps.exec(rcloneBin(cfg), ["about", remote.split(":")[0] + ":", "--json"]);
  if (r.code !== 0) return { free: null, error: redact(r.stderr).slice(0, 200) || `rclone about exited ${r.code}` };
  try {
    const j = JSON.parse(r.stdout);
    return { free: j.free ?? (j.total != null && j.used != null ? j.total - j.used : null) };
  } catch {
    return { free: null, error: "cannot read rclone about output" };
  }
}

export async function publishDrive(runDir: string, pj: PublishJson, cfg: PublishConfig, deps: Deps, opts: { approvedAt?: string } = {}): Promise<JobResult> {
  const dest = "drive";
  const remote = pj.drive.remote;
  const exclude = pj.drive.exclude?.length ? pj.drive.exclude : [];
  const prev = latest(loadReceipt(runDir), dest);
  let retries = prev?.retries || 0;
  const started = deps.now().toISOString();
  const { bytes } = driveFiles(runDir, exclude);
  const mark = (status: ReceiptEntry["status"], step: string, extra: Partial<ReceiptEntry> = {}) =>
    appendReceipt(runDir, { destination: dest, status, step, steps: [step], platformId: null, url: null, started, ended: status === "running" ? null : deps.now().toISOString(), bytesSent: 0, retries, error: null, approvedAt: opts.approvedAt, extra: { remote }, ...extra });
  const run = async (what: string, args: string[]) =>
    withRetry(
      deps,
      `drive ${what}`,
      async () => {
        const r = await deps.exec(rcloneBin(cfg), args, { onLine: (l) => deps.log(`  rclone: ${l}`) });
        if (r.code === 127) throw new NotSetUp("rclone is not installed");
        // 1 = errors (often transient), 5 = temporary error, 6/8 = limits: worth another try; 2 = bad usage: not
        if (r.code !== 0) throw r.code === 2 ? new Error(`rclone ${what}: ${redact(r.stderr).slice(-300)}`) : new HttpError(503, redact(r.stderr).slice(-300), `rclone ${what} (exit ${r.code})`);
        return r;
      },
      () => retries++,
    );
  mark("running", "copy");
  deps.log(`  drive: copying the run folder (${(bytes / 1048576).toFixed(0)} MB) to ${remote}`);
  await run("copy", ["copy", runDir, remote, ...excludeArgs(exclude), "--transfers", "2", "--checkers", "4", "--stats", "60s", "--stats-one-line"]);
  const chk = await run("check", ["check", runDir, remote, "--one-way", ...excludeArgs([...exclude, ...VOLATILE])]);
  // the folder's Drive id gives a link (no sharing is changed)
  let url: string | null = null;
  let id: string | null = null;
  const parent = remote.replace(/\/[^/]+\/?$/, "");
  const name = remote.replace(/\/+$/, "").split("/").pop() || "";
  const ls = await deps.exec(rcloneBin(cfg), ["lsjson", parent.includes(":") ? parent : remote.split(":")[0] + ":", "--dirs-only"]);
  if (ls.code === 0) {
    try {
      const d = (JSON.parse(ls.stdout) as any[]).find((x) => x.Name === name);
      if (d?.ID) {
        id = String(d.ID);
        url = `https://drive.google.com/drive/folders/${id}`;
      }
    } catch {}
  }
  mark("done", "check", { platformId: id, url: url || remote, bytesSent: bytes, extra: { remote, check: (chk.stderr || chk.stdout).split("\n").filter((l) => /differences|matching/i.test(l)).slice(-2).join(" ") } });
  deps.log(`  drive: done (${url || remote}); rclone check found 0 differences`);
  return { status: "done" };
}
