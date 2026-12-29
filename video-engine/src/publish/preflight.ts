import * as fs from "fs";
import * as path from "path";
import { loadConfig, redact } from "./config.js";
import { Deps, NotSetUp } from "./http.js";
import { computeItems, fieldChecks, loadPublish, destinationsOf, untickedItems } from "./build.js";
import { verifyApproval } from "./approve.js";
import { LOCKED, youtubeSetup, YouTubeClient } from "./youtube.js";
import { instagramSetup, InstagramClient } from "./instagram.js";
import { driveSetup, driveFree, driveFiles } from "./drive.js";
import { gdriveCheck } from "./gdrive.js";
import { latest, loadReceipt } from "./receipt.js";

/**
 * Every check before the first byte leaves the PC. One FAIL stops the whole run and nothing is uploaded.
 * `--dry-run` runs only these. Token checks use the network only for a platform that is set up (config + secrets
 * present); a platform that is not set up is reported as such without any network call. `offline` skips the
 * network checks entirely.
 */

export interface PreCheck {
  check: string;
  applies: string;
  status: "PASS" | "WARN" | "FAIL" | "SKIP";
  detail: string;
}

/** YouTube uploads recorded as done in the last 24 h, across this run and its sibling runs (~/Videos/*) */
export function youtubeUploadsLast24h(runDir: string, now: Date): number {
  let n = 0;
  // this run and its siblings, each read from its work dir when it has one (news plan §13)
  const RF = require("../runfolder.js") as typeof import("../runfolder.js");
  const self = path.resolve(runDir);
  const dirs = [self, ...RF.siblingRuns(self)];
  for (const dir of dirs) {
    const f = path.join(dir, "publish", "receipt.json");
    if (!fs.existsSync(f)) continue;
    try {
      const r = JSON.parse(fs.readFileSync(f, "utf-8"));
      const seen = new Set<string>();
      for (const e of r.entries || [])
        if (String(e.destination).startsWith("youtube:") && e.steps?.includes("uploaded") && !seen.has(e.destination) && now.getTime() - Date.parse(e.ended || e.started) < 86400e3) {
          seen.add(e.destination);
          n++;
        }
    } catch {}
  }
  return n;
}

export async function preflight(runDir: string, opts: { destinations?: string[]; deps: Deps; offline?: boolean }): Promise<{ ok: boolean; checks: PreCheck[]; destinations: string[] }> {
  const root = path.resolve(runDir);
  const deps = opts.deps;
  const now = deps.now();
  const checks: PreCheck[] = [];
  const add = (check: string, applies: string, status: PreCheck["status"], detail: string) => checks.push({ check, applies, status, detail });
  const pj = loadPublish(root);
  if (!pj) {
    add("publish.json", "all", "FAIL", `no publish/publish.json: run node bin/video-maker review-publish ${root}`);
    return { ok: false, checks, destinations: [] };
  }
  const dests = opts.destinations || destinationsOf(pj);
  const rec = loadReceipt(root);
  const todo = dests.filter((d) => latest(rec, d)?.status !== "done");

  // approval
  const ver = verifyApproval(root, { now, destinations: dests });
  add("Approval", "all", ver.ok ? "PASS" : "FAIL", ver.ok ? `approved by ${ver.approval!.approvedBy} at ${ver.approval!.approvedAt}, expires ${ver.approval!.expiresAt}; every hash matches` : ver.problems.join(" "));

  // QA: what the review page showed, re-read now (a new QA FAIL after approval also stops)
  const items = computeItems(root, pj);
  const fails = items.filter((i) => i.level === "FAIL");
  const unticked = untickedItems(pj, items);
  add("QA", "all", fails.length || unticked.length ? "FAIL" : "PASS", fails.length || unticked.length ? [...fails.map((f) => `FAIL ${f.source}: ${f.text.slice(0, 200)}`), ...(unticked.length ? [`${unticked.length} WARNING/REVIEW item(s) not ticked: ${unticked.map((u) => u.source).slice(0, 4).join(", ")}`] : [])].join(" · ") : `no FAIL; ${items.length} item(s), all ticked`);

  // files and fields
  for (const c of fieldChecks(root, pj)) {
    const applies = c.dest;
    if (applies.includes(":") && !dests.includes(applies)) continue;
    if (!applies.includes(":") && applies !== "drive" && applies !== "publish" && !dests.some((d) => d.endsWith(`:${applies}`))) continue;
    if (applies === "drive" && !dests.includes("drive")) continue;
    add(c.check, applies, c.status === "PASS" ? "PASS" : c.status === "WARN" ? "WARN" : "FAIL", c.detail);
  }

  // platforms
  const { config, error: cfgErr } = loadConfig();
  if (cfgErr) add("Config", "all", "FAIL", cfgErr);
  const plats = new Set(todo.map((d) => d.split(":")[0]));
  const yt = todo.filter((d) => d.startsWith("youtube:"));
  const igs = todo.filter((d) => d.startsWith("instagram:"));

  if (plats.has("youtube")) {
    const s = youtubeSetup(config);
    if (!s.ok) add("Tokens", "YouTube", "FAIL", s.problem!);
    else if (!config.youtube?.channelId) add("Right account", "YouTube", "FAIL", "youtube.channelId is missing in ~/.video-maker/publish.config.json (so a wrong channel is refused)");
    else if (opts.offline) add("Tokens", "YouTube", "SKIP", "offline: token and channel not checked");
    else {
      try {
        const client = new YouTubeClient(config, deps);
        const me = await client.me();
        add("Tokens", "YouTube", "PASS", `signed in; channel "${me.title}"`);
        add("Right account", "YouTube", me.id === config.youtube.channelId ? "PASS" : "FAIL", me.id === config.youtube.channelId ? `channel id ${me.id} matches the config` : `signed in to channel ${me.id} ("${me.title}"), but the config says ${config.youtube.channelId}: nothing will be uploaded to the wrong channel`);
        // a video that went up by hand (or from another PC) is never uploaded a second time
        if (pj.kind === "folder") {
          const recent = await client.recentUploads(me.id);
          const known = new Set(rec.entries.map((e) => e.platformId).filter(Boolean));
          const norm = (t: string) => t.toLowerCase().replace(/#shorts?\b/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
          for (const d of yt) {
            const o = pj.outputs[d.split(":")[1]]!;
            const names = [o.youtube.title, ...o.youtube.titleOptions].map(norm);
            const hit = recent.find((r) => !known.has(r.id) && names.includes(norm(r.title)));
            if (hit) add("Already on the channel", d, "FAIL", `"${hit.title}" is already there (https://youtu.be/${hit.id}). If that is this video: bin/publish byhand "${root}" ${d} https://youtu.be/${hit.id}. Otherwise change the title`);
          }
        }
      } catch (e) {
        add("Tokens", "YouTube", "FAIL", redact(e instanceof Error ? e.message : e));
      }
    }
    // a locked project would leave a scheduled video private for good, without any error to see
    const later = yt.filter((d) => pj.outputs[d.split(":")[1]]!.youtube.publishAt);
    if (pj.kind === "folder" && later.length && config.youtube?.publicAllowed !== true)
      add("Schedule", "YouTube", "FAIL", config.youtube?.publicAllowed === false ? `scheduled videos would never go public: ${LOCKED}` : "run bin/publish test once first: it shows whether Google lets this project publish. Without that, a scheduled video could stay private without a word");
    const max = config.youtube?.maxUploadsPerDay ?? 100;
    const used = youtubeUploadsLast24h(root, now);
    add("Quota", "YouTube", used + yt.length > max ? "FAIL" : "PASS", `${used} upload(s) in the last 24 h + ${yt.length} now, limit ${max}/day (videos.insert upload bucket)`);
  }

  if (plats.has("instagram")) {
    const s = instagramSetup(config, now);
    if (!s.ok) add("Tokens", "Instagram", "FAIL", s.problem!);
    else {
      if (s.expiresSoon) add("Token expiry", "Instagram", "WARN", s.expiresSoon);
      if (opts.offline) add("Tokens", "Instagram", "SKIP", "offline: token and account not checked");
      else {
        try {
          const c = new InstagramClient(config, deps);
          const accts = await c.accounts();
          const me = accts.find((a) => a.id === s.userId);
          add("Tokens", "Instagram", "PASS", `token works; ${accts.length} Instagram account(s) reachable`);
          add("Right account", "Instagram", me ? "PASS" : "FAIL", me ? `Instagram user ${me.id} (@${me.username}) matches the config` : `the token does not manage Instagram user ${s.userId} (it reaches: ${accts.map((a) => `${a.id} @${a.username}`).join(", ") || "none"})`);
          const lim = await c.publishingLimit();
          if (lim) add("Quota", "Instagram", lim.used + igs.length > lim.total ? "FAIL" : "PASS", `${lim.used} of ${lim.total} API posts used in the last 24 h; ${igs.length} now`);
          else add("Quota", "Instagram", "WARN", "content_publishing_limit returned nothing");
        } catch (e) {
          add("Tokens", "Instagram", "FAIL", redact(e instanceof Error ? e.message : e));
        }
      }
    }
  }

  if (plats.has("drive") && pj.kind === "folder") {
    const g = await gdriveCheck(root, pj, config, deps, !!opts.offline);
    add("Google Drive", "Drive", g.status, g.detail);
  } else if (plats.has("drive")) {
    const s = await driveSetup(config, deps, pj.drive.remote);
    if (!s.ok) add("Tokens", "Drive", "FAIL", s.problem!);
    else if (opts.offline) add("Disk and network", "Drive", "SKIP", "offline: free space not checked");
    else {
      const need = driveFiles(root, pj.drive.exclude || []).bytes;
      const f = await driveFree(config, deps, pj.drive.remote);
      if (f.free == null) add("Disk and network", "Drive", f.error ? "FAIL" : "WARN", f.error ? `rclone about failed: ${f.error}` : "Drive did not report free space");
      else add("Disk and network", "Drive", f.free < need ? "FAIL" : "PASS", `${(need / 1048576).toFixed(0)} MB to copy, ${(f.free / 1073741824).toFixed(1)} GB free`);
    }
  }

  return { ok: !checks.some((c) => c.status === "FAIL"), checks, destinations: dests };
}

export function preflightMarkdown(checks: PreCheck[]): string {
  return ["| Result | Check | Applies to | Detail |", "|---|---|---|---|", ...checks.map((c) => `| ${c.status} | ${c.check} | ${c.applies} | ${c.detail.replace(/\|/g, "\\|").replace(/\n/g, " ")} |`)].join("\n");
}

export { NotSetUp };
