import * as path from "path";
import * as RS from "../runstate.js";
import { releaseRenderLock, renderLockHolder, tryRenderLock } from "../runstate.js";
import { loadConfig, orderDestinations, redact } from "./config.js";
import { Deps, AbortRun, AuthError, NotSetUp, QuotaError } from "./http.js";
import { destinationsOf, loadPublish } from "./build.js";
import { loadApproval, writeReviewMarkdown } from "./approve.js";
import { preflight, preflightMarkdown } from "./preflight.js";
import { appendReceipt, latest, loadReceipt, receiptMarkdown } from "./receipt.js";
import { isFinishedFolder } from "./folder.js";
import { publishDrive } from "./drive.js";
import { lendCover, publishGoogleDrive } from "./gdrive.js";
import { postComments } from "./comment.js";
import { publishYouTube, YouTubeClient } from "./youtube.js";
import { publishInstagram, InstagramClient } from "./instagram.js";

/**
 * `video-maker publish RUN`: pre-flight, then the uploads one at a time in a fixed order (Drive, YouTube long,
 * YouTube Short, Instagram Reel). Takes the render lock, so it never runs while a render uses the CPU and disk.
 * A failure on one platform never blocks the others and never posts twice; every step is in receipt.json.
 * Nothing is deleted or edited once public: mistakes are fixed by hand in the apps.
 */

export interface PublishOptions {
  only?: string[]; // "drive", "youtube", "instagram", or exact destinations like "youtube:en-short"
  dryRun?: boolean;
  resume?: boolean;
  offline?: boolean;
  deps: Deps;
  /** tests: do not touch the real render lock */
  noLock?: boolean;
}

export function filterOnly(dests: string[], only?: string[]): string[] {
  if (!only?.length) return dests;
  return dests.filter((d) => only.some((o) => d === o || d.split(":")[0] === o));
}

export async function publishRun(runDir: string, opts: PublishOptions): Promise<{ ok: boolean; summary: string; file: string }> {
  const root = path.resolve(runDir);
  const deps = opts.deps;
  const log = deps.log;
  const pj = loadPublish(root);
  // a finished folder holds only what the owner uses: no run-state.json or run-log.md in it
  const folder = pj?.kind === "folder";
  const markStage: typeof RS.markStage = (...a) => (folder ? (undefined as any) : RS.markStage(...a));
  const appendRunLog: typeof RS.appendRunLog = (...a) => (folder ? undefined : RS.appendRunLog(...a));
  const rfile = path.join(root, "publish", "receipt.json");
  if (!pj) return { ok: false, file: rfile, summary: `no publish/publish.json: run node bin/video-maker review-publish ${root} first` };
  const all = filterOnly(destinationsOf(pj), opts.only);
  if (!all.length) return { ok: false, file: rfile, summary: `nothing to publish${opts.only?.length ? ` for --only ${opts.only.join(",")}` : ""} (every destination is switched off?)` };
  const rec = loadReceipt(root);
  const todo = all.filter((d) => latest(rec, d)?.status !== "done");
  if (!todo.length) return { ok: true, file: rfile, summary: `nothing to upload: every destination is already done\n\n${receiptMarkdown(rec, all)}` };
  if (!opts.resume && !opts.dryRun) {
    const started = todo.filter((d) => latest(rec, d));
    if (started.length) log(`note: ${started.join(", ")} started before; continuing from the receipt (same as --resume)`);
  }

  // the render lock: never while a render runs
  const holder = renderLockHolder();
  if (opts.dryRun) {
    if (holder && holder.pid !== process.pid) log(`note: a render holds the lock (pid ${holder.pid}); a real publish would wait for it`);
  } else if (!opts.noLock) {
    const l = tryRenderLock({ run: root, edition: "publish" });
    if (!l.ok) return { ok: false, file: rfile, summary: `a render holds the lock (pid ${l.holder?.pid ?? "?"}, ${path.basename(l.holder?.run || "?")} ${l.holder?.edition || ""}); not publishing while it runs. Try again when it is done.` };
  }
  const sigint = () => {
    if (deps.abort.requested) process.exit(130);
    deps.abort.requested = true;
    log("\nstopping at the next safe point (Ctrl-C again to quit now); the same command continues later");
  };
  if (!opts.dryRun) process.on("SIGINT", sigint);
  try {
    log(`pre-flight for ${todo.join(", ")}${opts.offline ? " (offline)" : ""}`);
    const pre = await preflight(root, { destinations: todo, deps, offline: opts.offline });
    const table = preflightMarkdown(pre.checks);
    if (opts.dryRun) {
      return { ok: pre.ok, file: rfile, summary: `## Pre-flight (dry run: nothing uploaded)\n\n${table}\n\n${pre.ok ? "All checks pass: `publish` would upload " + todo.join(", ") + "." : "Fix the FAIL rows first; `publish` would stop here and upload nothing."}` };
    }
    if (!pre.ok) {
      try {
        markStage(root, "publish", "failed", { error: "pre-flight failed: nothing uploaded", hashes: false });
      } catch {}
      appendRunLog(root, `publish: pre-flight failed, nothing uploaded`);
      return { ok: false, file: rfile, summary: `## Pre-flight failed: nothing was uploaded\n\n${table}` };
    }
    const approval = loadApproval(root)!;
    const { config } = loadConfig();
    markStage(root, "publish", "running", { hashes: false });
    appendRunLog(root, `publish: start ${todo.join(", ")}`);
    const stopped = new Map<string, string>(); // platform → reason (quota/auth)
    let yt: YouTubeClient | null = null;
    let ig: InstagramClient | null = null;
    const results: Record<string, string> = {};
    for (const d of orderDestinations(todo)) {
      const plat = d.split(":")[0];
      const key = d.split(":")[1];
      if (stopped.has(plat)) {
        appendReceipt(root, { destination: d, status: "skipped", started: deps.now().toISOString(), ended: deps.now().toISOString(), error: `not tried: ${stopped.get(plat)}` });
        results[d] = "skipped";
        continue;
      }
      // a Short that links to its full video waits for that video instead of going out without the link
      const waits = plat === "youtube" ? [...(pj.outputs[key]?.youtube.description || "").matchAll(/\{\{\s*([\w-]+)\.youtube\.url\s*\}\}/g)].map((m) => `youtube:${m[1]}`).find((x) => todo.includes(x) && latest(loadReceipt(root), x)?.status !== "done") : undefined;
      if (waits) {
        appendReceipt(root, { destination: d, status: "skipped", started: deps.now().toISOString(), ended: deps.now().toISOString(), error: `not tried: waits for ${waits}, whose link belongs in this description` });
        results[d] = "skipped";
        log(`${d}: waits for ${waits}`);
        continue;
      }
      log(`${d}:`);
      const t0 = deps.now().toISOString();
      try {
        let r;
        if (plat === "drive" && folder) r = await publishGoogleDrive(root, pj, config, deps, { approvedAt: approval.approvedAt });
        else if (plat === "drive") r = await publishDrive(root, pj, config, deps, { approvedAt: approval.approvedAt });
        else if (plat === "youtube") r = await publishYouTube(root, key, pj, (yt ||= new YouTubeClient(config, deps)), deps, { approvedAt: approval.approvedAt, processingWaitMin: config.youtube?.processingWaitMin ?? (folder ? 120 : undefined) });
        else r = await publishInstagram(root, key, pj, (ig ||= new InstagramClient(config, deps)), deps, { approvedAt: approval.approvedAt, cover: folder && pj.outputs[key]?.instagram.coverFile ? () => lendCover(root, pj, pj.outputs[key]!.instagram.coverFile!, config, deps) : undefined });
        results[d] = r.status;
      } catch (e) {
        if (e instanceof AbortRun) {
          appendRunLog(root, `publish: stopped by the user during ${d}`);
          try {
            markStage(root, "publish", "interrupted", { error: `stopped during ${d}; publish --resume continues`, hashes: false });
          } catch {}
          return { ok: false, file: rfile, summary: `stopped during ${d}. ${folder ? "Run the same command again to continue" : `Continue with: node bin/video-maker publish ${root} --resume`}\n\n${receiptMarkdown(loadReceipt(root), all)}` };
        }
        const msg = redact(e instanceof Error ? e.message : e);
        const prev = latest(loadReceipt(root), d);
        const kind = e instanceof QuotaError ? "quota" : e instanceof AuthError || e instanceof NotSetUp ? "auth" : "error";
        appendReceipt(root, {
          destination: d,
          status: "failed",
          step: prev?.step,
          steps: prev?.steps || [],
          platformId: prev?.platformId ?? null,
          url: null,
          started: t0,
          ended: deps.now().toISOString(),
          bytesSent: prev?.bytesSent,
          retries: prev?.retries,
          error: `${kind === "error" ? "" : kind + ": "}${msg}`,
          retryAfter: e instanceof QuotaError ? e.retryAfter : null,
          approvedAt: approval.approvedAt,
          extra: prev?.extra,
        });
        if (kind !== "error") stopped.set(plat, `${plat} ${kind} problem (${msg.slice(0, 120)})`);
        results[d] = "failed";
        log(`  ${d}: FAILED ${msg}`);
      }
    }
    if (folder && todo.some((d) => d.startsWith("youtube:"))) await postComments(root, pj, (yt ||= new YouTubeClient(config, deps)), deps);
    const vals = Object.values(results);
    const status = vals.every((v) => v === "done") ? "completed" : vals.some((v) => v === "done" || v === "warning") ? "warning" : "failed";
    try {
      markStage(root, "publish", status, status === "completed" ? {} : { error: Object.entries(results).filter(([, v]) => v !== "done").map(([k, v]) => `${k} ${v}`).join(", ") });
    } catch {}
    appendRunLog(root, `publish: ${Object.entries(results).map(([k, v]) => `${k} ${v}`).join(", ")}`);
    writeReviewMarkdown(root);
    return { ok: status === "completed", file: rfile, summary: publishStatus(root) };
  } finally {
    if (!opts.dryRun) process.removeListener("SIGINT", sigint);
    if (!opts.dryRun && !opts.noLock) releaseRenderLock();
  }
}

/** Markdown for `publish-status`: links, or what failed and why, plus what is left to do by hand */
export function publishStatus(runDir: string): string {
  const root = path.resolve(runDir);
  const pj = loadPublish(root);
  if (!pj) return `# Publish status: ${path.basename(root)}\n\n${isFinishedFolder(root) ? "Nothing uploaded from here yet." : `Not reviewed yet. Run: node bin/video-maker review-publish ${root}`}`;
  const rec = loadReceipt(root);
  const dests = destinationsOf(pj);
  const a = loadApproval(root);
  const out = [`# Publish status: ${path.basename(root)}`, "", a ? `Approved by ${a.approvedBy} at ${a.approvedAt.slice(0, 16).replace("T", " ")} UTC (expires ${a.expiresAt.slice(0, 16).replace("T", " ")} UTC).` : "Not approved.", "", receiptMarkdown(rec, dests), ""];
  const links = dests.map((d) => ({ d, l: latest(rec, d) })).filter((x) => x.l?.status === "done" && x.l.url);
  if (links.length) out.push("## Links", "", ...links.map((x) => `- ${x.d}: ${x.l!.url}`), "");
  const open = dests.filter((d) => latest(rec, d)?.status !== "done");
  if (open.length && rec.entries.length) out.push(`Not done: ${open.join(", ")}. ${pj.kind === "folder" ? "Run the same command again to continue." : `Continue with: \`node bin/video-maker publish ${root} --resume\``}`, "");
  if (links.length) {
    out.push("## By hand now", "");
    for (const [k, o] of Object.entries(pj.outputs)) if (o?.youtube?.enabled && o.youtube.pinnedComment && latest(rec, `youtube:${k}`)?.status === "done") out.push(`- [ ] Pin the comment on youtube:${k} (${latest(rec, `youtube:${k}`)!.url}):`, "", "```text", o.youtube.pinnedComment, "```", "");
    out.push("- [ ] The rest of the manual-only list in publish/REVIEW.md", "");
  }
  return out.join("\n");
}
