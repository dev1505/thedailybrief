import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { appendRunLog, markStage } from "../runstate.js";
import { approvedPath, bytesOf, loadConfig, manualOnly, publishJsonPath, readJson, sha256File, writeJsonAtomic, writeTextAtomic } from "./config.js";
import { PublishJson, destinationsOf, filesToUpload, loadPublish, reviewState } from "./build.js";
import { sayWhen } from "./when.js";
import { loadReceipt, latest } from "./receipt.js";

/**
 * The owner's per-run approval: publish/approved.json with the SHA-256 of publish.json and of every file that will
 * be uploaded, who approved, when, and the destinations. It expires after 48 hours; any change to a hashed file
 * cancels it (publish recomputes the hashes first and stops with the list of changed files).
 */

export const APPROVAL_HOURS = 48;

export interface Approval {
  run: string;
  approvedBy: string;
  approvedAt: string;
  expiresAt: string;
  publishJsonSha256: string;
  files: Record<string, string>;
  destinations: string[];
}

export class ApproveError extends Error {
  constructor(public reasons: string[]) {
    super(reasons.join("\n"));
  }
}

const mb = (n: number) => `${(n / 1048576).toFixed(1)} MB`;
const sizeOf = (f: string) => (fs.existsSync(f) ? fs.statSync(f).size : 0);

export function loadApproval(runDir: string): Approval | null {
  return readJson<Approval>(approvedPath(runDir));
}

/** why this run cannot be approved right now (empty = it can) */
export function approvalBlockers(runDir: string, pj: PublishJson | null): string[] {
  if (!pj) return [`no publish/publish.json: run video-maker review-publish ${runDir} first`];
  const st = reviewState(pj);
  const out: string[] = [];
  for (const f of st.fails) out.push(`FAIL (${f.source}): ${f.text}`);
  if (st.unticked.length) out.push(`${st.unticked.length} WARNING/REVIEW item(s) not ticked on the review page`);
  if (!destinationsOf(pj).length) out.push("every destination is switched off");
  for (const f of filesToUpload(pj)) if (!fs.existsSync(path.join(runDir, f))) out.push(`missing file: ${f}`);
  return out;
}

export function approve(runDir: string, opts: { typedSlug: string; by?: string; now?: Date }): Approval {
  const root = path.resolve(runDir);
  const slug = path.basename(root);
  const pj = loadPublish(root);
  const reasons = approvalBlockers(root, pj);
  if (String(opts.typedSlug || "").trim() !== slug) reasons.unshift(`the typed name "${String(opts.typedSlug || "").trim()}" is not the run's name "${slug}"`);
  if (reasons.length) throw new ApproveError(reasons);
  const now = opts.now || new Date();
  const files: Record<string, string> = {};
  for (const f of filesToUpload(pj!)) files[f] = sha256File(path.join(root, f))!;
  const a: Approval = {
    run: slug,
    approvedBy: opts.by || loadConfig().config.approvedBy || os.userInfo().username,
    approvedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + APPROVAL_HOURS * 3600e3).toISOString(),
    publishJsonSha256: sha256File(publishJsonPath(root))!,
    files,
    destinations: destinationsOf(pj!),
  };
  writeJsonAtomic(approvedPath(root), a);
  if (pj!.kind !== "folder") try {
    markStage(root, "review", "completed", { note: `approved by ${a.approvedBy}; expires ${a.expiresAt}` });
  } catch {}
  if (pj!.kind !== "folder") appendRunLog(root, `review: approved by ${a.approvedBy} for ${a.destinations.join(", ")} (expires ${a.expiresAt})`);
  writeReviewMarkdown(root);
  return a;
}

/** does the approval still hold? (exists, not expired, every hash the same, covers these destinations) */
export function verifyApproval(runDir: string, opts: { now?: Date; destinations?: string[] } = {}): { ok: boolean; problems: string[]; changed: string[]; approval: Approval | null } {
  const root = path.resolve(runDir);
  const a = loadApproval(root);
  if (!a) return { ok: false, problems: ["not approved: no publish/approved.json (approve on the review page or run video-maker approve RUN)"], changed: [], approval: null };
  const now = opts.now || new Date();
  const problems: string[] = [];
  const changed: string[] = [];
  if (a.run !== path.basename(root)) problems.push(`approved.json is for another run (${a.run})`);
  if (!(Date.parse(a.expiresAt) > now.getTime())) problems.push(`the approval expired at ${a.expiresAt} (approvals last ${APPROVAL_HOURS} h): approve again`);
  if (sha256File(publishJsonPath(root)) !== a.publishJsonSha256) changed.push("publish/publish.json");
  for (const [f, h] of Object.entries(a.files || {})) if (sha256File(path.join(root, f)) !== h) changed.push(f);
  const pj = loadPublish(root);
  if (pj) for (const f of filesToUpload(pj)) if (!(f in (a.files || {})) && !changed.includes(f)) changed.push(`${f} (not in the approval)`);
  if (changed.length) problems.push(`changed since the approval: ${changed.join(", ")}. Review and approve again.`);
  for (const d of opts.destinations || []) if (!a.destinations.includes(d)) problems.push(`${d} was not approved`);
  return { ok: !problems.length, problems, changed, approval: a };
}

/* ---------------- Markdown summaries (for the owner; never JSON) ---------------- */

export function approvalSummary(runDir: string): string {
  const root = path.resolve(runDir);
  const pj = loadPublish(root);
  if (!pj) return `No publish/publish.json yet. Run: node bin/video-maker review-publish ${root}`;
  const out: string[] = [`# Approve publishing: ${path.basename(root)}`, ""];
  out.push("| Destination | What goes out |", "|---|---|");
  for (const d of destinationsOf(pj)) {
    if (d === "drive") {
      out.push(`| Google Drive | the run folder → \`${pj.drive.remote}\` |`);
      continue;
    }
    const [plat, key] = d.split(":");
    const o = (pj.outputs as any)[key];
    const f = path.join(root, o.file);
    if (plat === "youtube")
      out.push(`| YouTube ${key} | "${o.youtube.title}" · ${o.youtube.publishAt ? `scheduled ${sayWhen(o.youtube.publishAt)}` : o.youtube.privacy} · ${o.file} (${mb(sizeOf(f))})${o.youtube.thumbnail ? ` · thumbnail ${o.youtube.thumbnail}` : ""} |`);
    else out.push(`| Instagram Reel ${key} | ${o.file} (${mb(sizeOf(f))}) · caption ${[...(o.instagram.caption || "")].length} chars · share to feed ${o.instagram.shareToFeed ? "on" : "off"}${o.instagram.trialReel ? " · trial reel" : ""} |`);
  }
  const blockers = approvalBlockers(root, pj);
  out.push("");
  if (blockers.length) out.push("**Cannot be approved yet:**", "", ...blockers.map((b) => `- ${b}`), "");
  else out.push(`Approving stores the SHA-256 of every file above and of publish.json. Any change cancels it; it expires after ${APPROVAL_HOURS} hours.`, "");
  return out.join("\n");
}

/** publish/REVIEW.md: what will go out, what is ticked, what is left to do by hand */
export function reviewMarkdown(runDir: string): string {
  const root = path.resolve(runDir);
  const pj = loadPublish(root);
  if (!pj) return "";
  const slug = path.basename(root);
  const st = reviewState(pj);
  const ver = verifyApproval(root);
  const rec = loadReceipt(root);
  const out: string[] = [
    `# Review: ${slug}`,
    "",
    pj.kind === "folder" ? "Written by the upload. The texts come from description.txt: change them there, not here." : `Rewritten by \`video-maker review-publish\`, \`approve\` and \`publish\`. Edit on the review page (\`node bin/video-maker review-publish ${root}\`), not here.`,
    "",
    `- Approval: ${ver.ok ? `**approved** by ${ver.approval!.approvedBy} at ${ver.approval!.approvedAt.slice(0, 16).replace("T", " ")} UTC (expires ${ver.approval!.expiresAt.slice(0, 16).replace("T", " ")} UTC)` : ver.approval ? `**not valid** — ${ver.problems.join(" ")}` : "**not approved yet**"}`,
    `- Blocking FAILs: ${st.fails.length} · unticked items: ${st.unticked.length}`,
    "",
    "## What will go out",
    "",
    "| Destination | Title / target | Visibility | File | State |",
    "|---|---|---|---|---|",
  ];
  for (const d of destinationsOf(pj)) {
    const l = latest(rec, d);
    const state = l ? `${l.status}${l.url ? ` ${l.url}` : ""}` : "not started";
    if (d === "drive") {
      out.push(`| Google Drive | \`${pj.drive.remote}\` | private | whole run folder | ${state} |`);
      continue;
    }
    const [plat, key] = d.split(":");
    const o = (pj.outputs as any)[key];
    if (plat === "youtube") out.push(`| YouTube ${key} | ${String(o.youtube.title).replace(/\|/g, "\\|")} | ${o.youtube.publishAt ? `scheduled ${sayWhen(o.youtube.publishAt)}` : o.youtube.privacy} | \`${o.file}\` (${mb(sizeOf(path.join(root, o.file)))}) | ${state} |`);
    else out.push(`| Instagram Reel ${key} | caption ${[...(o.instagram.caption || "")].length}/2200 chars | ${o.instagram.trialReel ? "trial reel" : "public"} | \`${o.file}\` | ${state} |`);
  }
  out.push("");
  for (const [key, o] of Object.entries(pj.outputs)) {
    if (!o || !o.youtube.enabled) continue;
    out.push(`### YouTube ${key}`, "", `- Title (${[...o.youtube.title].length}/100): ${o.youtube.title}`, `- Description: ${bytesOf(o.youtube.description)}/5000 bytes`, `- Tags: ${o.youtube.tags.join(", ")}`, `- Category ${o.youtube.categoryId} · language ${o.youtube.defaultLanguage} · made for kids: ${o.youtube.selfDeclaredMadeForKids ? "yes" : "no"} · altered/synthetic: ${o.youtube.containsSyntheticMedia ? "yes" : "no"}`, `- Thumbnail: ${o.youtube.thumbnail || "none (pick in the app)"} · captions file: ${o.youtube.captions || "none (YouTube auto captions)"}`, "");
    if (o.youtube.pinnedComment) out.push("Pinned comment (post and pin by hand):", "", "```text", o.youtube.pinnedComment, "```", "");
  }
  out.push("## Checks", "");
  if (!pj.review.items.length) out.push("Nothing to tick.", "");
  for (const i of pj.review.items) out.push(`- [${i.level !== "FAIL" && pj.review.ticks[i.id] ? "x" : " "}] **${i.level}** ${i.source}: ${i.text.replace(/\n/g, " ")}`);
  out.push("", "## By hand after publishing", "");
  const man = manualOnly();
  for (const [k, list] of Object.entries(man)) for (const m of list) out.push(`- [ ] ${k}: ${m}`);
  out.push("");
  return out.join("\n");
}

export function writeReviewMarkdown(runDir: string): string | null {
  const md = reviewMarkdown(runDir);
  if (!md) return null;
  const f = path.join(path.resolve(runDir), "publish", "REVIEW.md");
  writeTextAtomic(f, md);
  return f;
}
