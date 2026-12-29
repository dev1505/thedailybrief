import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { bytesOf, loadConfig, redact } from "./config.js";
import { Deps, realDeps } from "./http.js";
import { OutputEntry, PublishJson, buildPublish, videoInfo } from "./build.js";
import { ApproveError, approve } from "./approve.js";
import { preflight } from "./preflight.js";
import { latest, loadReceipt } from "./receipt.js";
import { publishRun } from "./run.js";
import { postComments } from "./comment.js";
import { YouTubeClient } from "./youtube.js";
import { finishedFolders } from "./finished.js";
import { deliveredTo } from "./deliver.js";
import { readTexts, videosOf } from "./folder.js";
import { sayWhen } from "./when.js";

/**
 * bin/youtube PATH: everything about a film's YouTube videos stands in its description.txt; this reads that file, shows
 * what it found, checks it and publishes. Reviewing the file and running the command is the approval. A video without
 * a PUBLISH AT line goes public now, one with a time is scheduled. One problem anywhere and nothing is uploaded.
 */

export const HELP = `bin/youtube PATH               publish the videos of that folder to YouTube, exactly as its description.txt says
bin/youtube PATH --check       show what would be published and every problem; uploads nothing
bin/youtube PATH --only long,short-1     only these videos

PATH is the film's folder (or its description.txt). No PUBLISH AT line = public right away.
"PUBLISH AT: 30 Dec 2026, 4:30 AM IST" = YouTube makes it public at that time, also when this PC is off.
Run it again at any time: it continues where it stopped, never uploads a video twice, and posts the comments
of scheduled videos once they are public.

The format to copy: docs/description-template.txt
One time only: bin/publish login youtube, then bin/publish test (docs/publishing-setup.md)`;

export interface YoutubeOptions {
  deps?: Deps;
  /** tests: do not touch the real render lock */
  noLock?: boolean;
  /** somebody is at the terminal */
  person?: boolean;
  out?: (l: string) => void;
}

/** the folder that is meant: a path, its description.txt, or a name from bin/publish list */
function folderOf(arg: string, out: (l: string) => void): string {
  let p = path.resolve(arg.replace(/^~(?=\/|$)/, os.homedir()));
  let st = fs.statSync(p, { throwIfNoEntry: false });
  if (!st && !/[\\/]/.test(arg)) {
    const hit = finishedFolders().find((f) => f.name === arg);
    if (hit) st = fs.statSync((p = hit.dir));
  }
  if (!st) throw new Error(`there is no ${p}`);
  if (st.isFile()) {
    if (path.basename(p) !== "description.txt") throw new Error(`give the film's folder, or its description.txt (not ${path.basename(p)})`);
    p = path.dirname(p);
  }
  const to = deliveredTo(p);
  if (to) {
    // one folder per film keeps the note of what is uploaded: publishing from two would upload twice
    out(`${path.basename(p)} is the working folder; using its publishing folder ${to}`);
    p = to;
  }
  if (!fs.existsSync(path.join(p, "description.txt"))) throw new Error(`${p} has no description.txt`);
  return p;
}

const nameOf = (o: { format: string; n: number }) => (o.format === "long" ? "long" : `short-${o.n}`);
const mmss = (s?: number) => (s ? `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}` : "?");
const CATEGORY_NAMES: Record<string, string> = { 1: "Film & Animation", 2: "Autos & Vehicles", 10: "Music", 15: "Pets & Animals", 17: "Sports", 19: "Travel & Events", 20: "Gaming", 22: "People & Blogs", 23: "Comedy", 24: "Entertainment", 25: "News & Politics", 26: "Howto & Style", 27: "Education", 28: "Science & Technology", 29: "Nonprofits & Activism" };

function describe(root: string, name: string, o: OutputEntry, full: boolean): string {
  const y = o.youtube;
  const v = videoInfo(path.join(root, o.file));
  const goes = y.publishAt ? (isNaN(Date.parse(y.publishAt)) ? `? "${y.publishAt}"` : `scheduled: public on ${sayWhen(y.publishAt)}`) : y.privacy === "public" ? "public right away" : `${y.privacy}, right away`;
  const rows: Array<[string, string]> = [
    ["Video", v.ok ? `${o.file}  (${mmss(v.duration)}, ${((v.bytes || 0) / 1048576).toFixed(0)} MB)` : `${o.file}  (${v.error})`],
    ["When", goes],
    ["Title", y.title || "(empty)"],
    ["Thumbnail", y.thumbnail || "none: YouTube picks a frame"],
    ["Description", `${bytesOf(y.description)} of 5000 bytes`],
    ["Tags", y.tags.join(", ") || "none"],
    ["Comment", y.pinnedComment ? (full ? y.pinnedComment : `${y.pinnedComment.split("\n")[0].slice(0, 90)}${y.pinnedComment.length > 90 ? "…" : ""}`) : "none"],
    ["Settings", [CATEGORY_NAMES[y.categoryId] || `category ${y.categoryId}`, y.selfDeclaredMadeForKids ? "MADE FOR KIDS" : "not made for kids", `altered or synthetic: ${y.containsSyntheticMedia ? "yes" : "no"}`, `language ${y.defaultLanguage}`, y.captions && `subtitles ${y.captions}`, y.playlistId && "added to a playlist"].filter(Boolean).join(" · ")],
  ];
  const lines = [`== ${name.toUpperCase()}`, ...rows.map(([k, x]) => `   ${k.padEnd(12)}${x.replace(/\n/g, `\n${" ".repeat(15)}`)}`)];
  if (full) lines.push("", ...y.description.split("\n").map((l) => `   | ${l}`));
  return lines.join("\n").replace(/\{\{[\w-]+\.youtube\.url\}\}/g, "(link to the full video, filled in when it is up)");
}

interface Plan { root: string; pj: PublishJson; names: Record<string, string>; now: string[]; problems: string[]; setup: string[]; notes: string[] }

/** read description.txt afresh, switch on only what this run is about, and collect every problem */
async function plan(root: string, only: string[] | null, deps: Deps): Promise<Plan> {
  const videos = videosOf(root, readTexts(root));
  const names = Object.fromEntries(videos.map((v) => [v.key, videos.some((x) => x !== v && nameOf(x) === nameOf(v)) ? v.key : nameOf(v)]));
  const notes: string[] = [];
  const asked = only?.map((x) => x.toLowerCase().replace(/^short[ _]?(\d+)$/, "short-$1").replace(/^short$/, "short-1"));
  for (const x of asked || []) if (!videos.some((v) => v.planned && [v.key.toLowerCase(), names[v.key]].includes(x))) throw new Error(`--only ${x}: description.txt has ${videos.filter((v) => v.planned).map((v) => names[v.key]).join(", ") || "no videos"}`);
  const rec = loadReceipt(root);
  const isDone = (k: string) => latest(rec, `youtube:${k}`)?.status === "done";
  const now: string[] = [];
  const b = buildPublish(root, {
    fromFile: true,
    adjust: (pj) => {
      pj.drive.enabled = false;
      for (const v of videos) {
        const o = pj.outputs[v.key]!;
        o.instagram = { ...o.instagram, enabled: false };
        const chosen = !asked || asked.includes(names[v.key]) || asked.includes(v.key.toLowerCase());
        o.youtube.enabled = v.planned && chosen && !isDone(v.key);
        if (o.youtube.enabled) now.push(v.key);
        else if (!v.planned) notes.push(`${v.file} has no block in description.txt, so it is left out`);
      }
    },
  });
  const pj = b.publish;
  const problems: string[] = [];
  const setup: string[] = [];
  const say = (list: string[], where: string, text: string) => {
    const k = where.replace(/^youtube:/, "");
    const line = `${names[k] ? `${names[k]}: ` : ""}${text}`;
    if (!list.includes(line)) list.push(line);
  };
  if (!videos.some((v) => v.planned)) problems.push("no video found: description.txt needs a block for each one (docs/description-template.txt)");
  if (now.length) {
    for (const i of pj.review.items) if (i.level === "FAIL") say(problems, i.source, i.text);
    for (const i of pj.review.items) if (i.level === "WARNING" && !/Instagram Reel/.test(i.text) && i.source !== "YouTube" && !/^(rights|schedule)$/.test(i.source)) say(notes, i.source, i.text);
    for (const k of now) {
      const o = pj.outputs[k]!.youtube;
      for (const [, x] of `${o.description}\n${o.pinnedComment}`.matchAll(/\{\{([\w-]+)\.youtube\.url\}\}/g))
        if (!now.includes(x) && !isDone(x)) say(problems, k, `links to the full video, which is not uploaded yet: publish ${names[x] || x} first or together with it. Uploaded by hand already? bin/publish byhand "${root}" youtube:${x} LINK`);
    }
    const pre = await preflight(root, { destinations: now.map((k) => `youtube:${k}`), deps });
    for (const c of pre.checks) {
      if (c.status !== "FAIL" || c.check === "Approval" || c.check === "QA") continue;
      const own = c.applies.startsWith("youtube:") || !!pj.outputs[c.applies];
      if (own) say(problems, c.applies, `${c.check}: ${c.detail}`);
      else say(setup, "", c.detail);
    }
    const allowed = loadConfig().config.youtube?.publicAllowed;
    const open = now.filter((k) => pj.outputs[k]!.youtube.privacy !== "private" || pj.outputs[k]!.youtube.publishAt);
    if (open.length && allowed !== true && !pre.checks.some((c) => c.check === "Schedule" && c.status === "FAIL"))
      setup.push(
        allowed === false
          ? "Google keeps this project's uploads private for good until its free audit is done (docs/publishing-setup.md, step 5). Until then upload in YouTube Studio by hand"
          : "run bin/publish test once first: it shows whether Google lets this project publish. Without that, your videos could stay private for good",
      );
  }
  return { root, pj, names, now, problems, setup, notes: [...new Set(notes)] };
}

export async function youtubeMain(argv: string[], opts: YoutubeOptions = {}): Promise<number> {
  const out = opts.out || ((l: string) => console.log(l));
  let only: string[] | null = null;
  let check = false;
  let yes = false;
  const paths: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--check") check = true;
    else if (a === "--yes" || a === "-y") yes = true;
    else if (a === "--only" || a.startsWith("--only=")) {
      only = (a === "--only" ? argv[++i] || "" : a.slice(7)).split(",").map((x) => x.trim()).filter(Boolean);
      if (!only.length) throw new Error("--only needs names, e.g. --only long,short-1");
    } else if (a === "--help" || a === "-h" || a === "help") return out(HELP), 0;
    // a mistyped --check must never publish
    else if (a.startsWith("-")) throw new Error(`I don't know ${a}\n\n${HELP}`);
    else paths.push(a);
  }
  if (!paths.length) return out(HELP), 1;
  if (paths.length > 1) throw new Error(`one folder at a time (got ${paths.join(", ")})`);
  const deps = opts.deps || realDeps();
  const { config, error } = loadConfig();
  if (error) throw new Error(error);
  const root = folderOf(paths[0], out);
  const notes = path.join(root, "publish");
  const before = fs.existsSync(notes);
  let uploading = false;
  try {
    const p = await plan(root, only, deps);
    out(`\n${root}\n`);
    for (const k of p.now) out(`${describe(root, p.names[k], p.pj.outputs[k]!, check)}\n`);
    for (const k of Object.keys(p.names)) {
      const l = latest(loadReceipt(root), `youtube:${k}`);
      if (l?.status === "done") out(`== ${p.names[k].toUpperCase()}\n   already on YouTube: ${l.url}\n`);
    }
    for (const n of p.notes) out(`note: ${n}`);
    if (p.problems.length || p.setup.length) {
      if (p.problems.length) out(`\nFix in the folder or its description.txt:\n${p.problems.map((x) => `- ${x}`).join("\n")}`);
      if (p.setup.length) out(`\nOn this PC, once:\n${p.setup.map((x) => `- ${x}`).join("\n")}`);
      out("\nNothing was uploaded.");
      return 1;
    }
    if (check) {
      out(p.now.length ? `\nAll checks pass, nothing was uploaded. To publish: bin/youtube "${root}"${only ? ` --only ${only.join(",")}` : ""}` : "\nEverything here is already on YouTube.");
      return 0;
    }
    if (!yes && !(opts.person ?? process.stdin.isTTY)) {
      out("\nNobody is at this terminal, so nothing was uploaded. Add --yes to publish from a script or timer.");
      return 1;
    }
    uploading = true;
    let ok = true;
    if (p.now.length) {
      const dests = p.now.map((k) => `youtube:${k}`);
      approve(root, { typedSlug: path.basename(root) });
      const r = await publishRun(root, { only: dests, deps, noLock: opts.noLock });
      ok = r.ok;
      if (!ok && !dests.some((d) => latest(loadReceipt(root), d))) out(redact(r.summary));
    } else if (Object.values(await postComments(root, p.pj, new YouTubeClient(config, deps), deps)).includes("failed")) ok = false;
    out("");
    const rec = loadReceipt(root);
    let waiting = false;
    for (const [k, o] of Object.entries(p.pj.outputs)) {
      const v = latest(rec, `youtube:${k}`);
      if (!v) continue;
      const later = o!.youtube.publishAt && Date.parse(o!.youtube.publishAt) > deps.now().getTime() ? ` (public on ${sayWhen(o!.youtube.publishAt)})` : "";
      out(`${p.names[k]}: ${v.status === "done" ? `${v.url}${later}` : `NOT finished: ${v.error || v.step}`}`);
      const c = latest(rec, `comment:${k}`);
      if (c?.status === "done") out(`   pin the comment, one click: ${c.url}`);
      else if (c) (waiting ||= c.status === "skipped"), c.status === "failed" && out(`   the comment was not posted: ${c.error}`);
    }
    if (waiting) out("The comments of scheduled videos are posted when you run this command again after they are public.");
    if (!ok) out("Run the same command again: it continues where it stopped, nothing goes up twice.");
    return ok ? 0 : 1;
  } finally {
    // only looking leaves nothing behind
    if (!uploading && !before) fs.rmSync(notes, { recursive: true, force: true });
  }
}

if (require.main === module)
  youtubeMain(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (e) => {
      console.error(e instanceof ApproveError ? e.reasons.join("\n") : redact(e instanceof Error ? e.message : e));
      process.exit(1);
    },
  );
