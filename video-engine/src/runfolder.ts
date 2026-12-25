import * as crypto from "crypto";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

/**
 * News plan §13: the run folder holds only what the owner uses.
 *
 *   ~/Videos/<run>/            index.md, video/, images/, youtube/, thumbnails/   (+ the owner's own inputs, untouched)
 *   ~/.cache/dailybrief/<run>/ everything else: briefs, edition pages, voice, timelines, qa, upload kits, run-state …
 *
 * The engine works in the cache folder ("work dir"): every command that gets a run folder opens it with openRun(),
 * which copies in what the owner folder has that the work dir lacks or has older (old runs migrate on read; the
 * owner's edits to script.md / index.md / images/ come in the same way; nothing in the run folder is deleted), and
 * exportRun() writes the five outputs back when the command ends.
 *
 * DAILYBRIEF_CACHE moves the cache root (tests, scratch runs).
 */

/** the only things the engine writes into a run folder */
export const OWNER_OUTPUTS = ["index.md", "video", "images", "youtube", "thumbnails", "pages"];
/** run-folder items the engine never copies into the work dir (its own exports) */
const EXPORT_ONLY = new Set(["video", "youtube", "thumbnails", "pages"]);
/** files the engine itself makes in a run folder (old runs): `tidy` may move these; anything else is the owner's */
const ENGINE_MADE = [
  /^brief(\.[\w-]+)*\.json$/,
  /^(status|run-state|needs|agents|research|fact-check|factcheck|angles|picks|sessions)\.json$/,
  /^\.translate-cache.*\.json$/,
  /^(run-log\.md|render.*\.log|render\.start|title\.txt|titles\.txt|tags\.txt|description\.txt)$/,
  /^(en|en-short|en-reel|hi|hi-short|hi-reel|qa|upload|preview|publish|voice|\.overrides)$/,
];

export const cacheRoot = () => path.resolve(process.env.DAILYBRIEF_CACHE || path.join(os.homedir(), ".cache", "dailybrief"));

const ORIGIN = ".origin";

export function isWorkDir(dir: string): boolean {
  const d = path.resolve(dir);
  return d.startsWith(cacheRoot() + path.sep) && fs.existsSync(path.join(d, ORIGIN));
}

/** the owner folder a work dir belongs to (null for a work dir made without one) */
export function ownerOf(work: string): string | null {
  const f = path.join(path.resolve(work), ORIGIN);
  return fs.existsSync(f) ? fs.readFileSync(f, "utf-8").trim() || null : null;
}

/** ~/.cache/dailybrief/<run name>; a second run folder with the same name gets <name>-<hash> */
export function workDirFor(run: string): string {
  const r = path.resolve(run);
  const plain = path.join(cacheRoot(), path.basename(r));
  const o = ownerOf(plain);
  if (!fs.existsSync(plain) || !o || o === r) return plain;
  return `${plain}-${crypto.createHash("sha1").update(r).digest("hex").slice(0, 8)}`;
}

/** a folder the engine treats as a run folder (an edition folder, a fixture page or a work dir is used as given) */
export function looksLikeRun(dir: string): boolean {
  const d = path.resolve(dir);
  if (!fs.existsSync(d) || !fs.statSync(d).isDirectory() || d.startsWith(cacheRoot() + path.sep) || d === cacheRoot()) return false;
  if (fs.existsSync(path.join(d, "data.js")) || fs.existsSync(path.join(d, "index.html"))) return false;
  // kids episodes keep their own folder layout (kids plan), they are not news runs
  if (fs.existsSync(path.join(d, "episode.json")) || fs.existsSync(path.join(path.dirname(d), "episode.json"))) return false;
  return ["script.md", "brief.json", "run-state.json", "status.json", "index.md", "facts.json", "topics.json", "video", "youtube"].some((f) => fs.existsSync(path.join(d, f)));
}

function copyFile(src: string, dst: string) {
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  const tmp = `${dst}.tmp-${process.pid}`;
  fs.copyFileSync(src, tmp, fs.constants.COPYFILE_FICLONE);
  const st = fs.statSync(src);
  fs.utimesSync(tmp, st.atime, st.mtime);
  fs.renameSync(tmp, dst);
}

const LINKED = new Set(["images", "sounds"]);

/** copy src → dst where dst is missing or more than 1 s older; returns the files copied */
function syncTree(src: string, dst: string, skipTop: (name: string) => boolean = () => false): number {
  let n = 0;
  const walk = (rel: string) => {
    const s = path.join(src, rel);
    for (const e of fs.readdirSync(s, { withFileTypes: true })) {
      if (!rel && skipTop(e.name)) continue;
      if (e.name.includes(".tmp-")) continue;
      const r = path.join(rel, e.name);
      // a second Short's folder links to its film's pictures, sounds and notes; big footage folders behind a link stay where they are
      const k = e.isSymbolicLink() ? fs.statSync(path.join(src, r), { throwIfNoEntry: false }) : e;
      if (k?.isDirectory() && (k === e || LINKED.has(r))) walk(r);
      else if (k?.isFile()) {
        const d = path.join(dst, r);
        const ss = fs.statSync(path.join(src, r));
        const ds = fs.existsSync(d) ? fs.statSync(d) : null;
        if (!ds || (ss.mtimeMs > ds.mtimeMs + 5 && (ss.size !== ds.size || ss.size > 1 << 22 || !fs.readFileSync(path.join(src, r)).equals(fs.readFileSync(d))))) {
          copyFile(path.join(src, r), d);
          n++;
        }
      }
    }
  };
  if (fs.existsSync(src)) walk("");
  return n;
}

/**
 * Open a run folder: returns the work dir the engine reads and writes. Copies in what the run folder has newer
 * (first time: the whole old run, so old runs keep working). The run folder itself is never changed here.
 */
export function openRun(run: string): { work: string; owner: string; copied: number } {
  const owner = path.resolve(run);
  const work = workDirFor(owner);
  fs.mkdirSync(work, { recursive: true });
  fs.writeFileSync(path.join(work, ORIGIN), owner + "\n");
  const copied = syncTree(owner, work, (n) => EXPORT_ONLY.has(n));
  // a clip the owner swapped for a still picture: the old clip's working copy would keep playing, so it goes
  const wi = path.join(work, "images"), oi = path.join(owner, "images");
  if (fs.existsSync(wi) && fs.existsSync(oi))
    for (const f of fs.readdirSync(wi)) {
      const still = /^\d+\.mp4$/.test(f) && path.join(oi, f.replace(/mp4$/, "jpg"));
      if (still && fs.existsSync(still) && !fs.existsSync(path.join(oi, f))) fs.rmSync(path.join(wi, f), { force: true });
    }
  // a clip's own sound the owner removed (music that isn't ours): the working copy would still be heard, so it goes too
  const ws = path.join(work, "sounds"), os = path.join(owner, "sounds");
  if (fs.existsSync(ws) && fs.existsSync(os))
    for (const f of fs.readdirSync(ws)) if (/^[ub]\d+\.wav$/.test(f) && !fs.existsSync(path.join(os, f))) fs.rmSync(path.join(ws, f), { force: true });
  return { work, owner, copied };
}

/** the folder a command should work in: a run folder maps to its work dir, anything else is used as given */
export function resolveRunDir(dir: string): { dir: string; owner: string | null } {
  const d = path.resolve(dir);
  if (isWorkDir(d)) return { dir: d, owner: ownerOf(d) };
  if (!looksLikeRun(d)) return { dir: d, owner: null };
  return { dir: openRun(d).work, owner: d };
}

/* ---------------- export: the five owner outputs ---------------- */

const KIT_OF: Record<string, string> = { en: "en-long", "en-short": "en-short", "en-reel": "en-reel", hi: "hi-long", "hi-short": "hi-short", "hi-reel": "hi-reel" };
const EDITIONS = Object.keys(KIT_OF);

/** pictures a built edition page uses (data.js images[*].src, relative to the edition) → paths relative to the run */
export function usedPictures(work: string): string[] {
  const out = new Set<string>();
  for (const ed of EDITIONS) {
    const f = path.join(work, ed, "data.js");
    if (!fs.existsSync(f)) continue;
    const src = fs.readFileSync(f, "utf-8");
    for (const m of src.matchAll(/"src"\s*:\s*"([^"]+)"/g)) {
      const rel = path.relative(work, path.resolve(work, ed, m[1].replace(/\\\//g, "/")));
      if (rel.startsWith("images" + path.sep) && !rel.includes("..")) out.add(rel);
    }
  }
  return [...out].sort();
}

/** thumbnail files of a long edition → thumbnails/<lang>-a|b|c.jpg */
export function thumbName(ed: string, file: string): string | null {
  // a Short / Reel has one 9:16 cover: thumbnails/en-short-cover.jpg
  if (/-(short|reel)$/.test(ed)) return path.basename(file) === "thumbnail.jpg" ? `${ed}-cover.jpg` : null;
  if (!["en", "hi"].includes(ed)) return null;
  const m = path.basename(file).match(/^thumbnail(?:-([abc]))?\.jpg$/);
  return m ? `${ed}-${m[1] || "a"}.jpg` : null;
}

function sameFile(a: string, b: string): boolean {
  if (!fs.existsSync(b)) return false;
  const sa = fs.statSync(a), sb = fs.statSync(b);
  return sa.size === sb.size && Math.abs(sa.mtimeMs - sb.mtimeMs) < 5;
}

function put(src: string, dst: string, done: string[]) {
  if (!fs.existsSync(src) || sameFile(src, dst)) return;
  copyFile(src, dst);
  done.push(dst);
}

/** the upload kit of one edition as Markdown (youtube/<kit>.md), file paths pointing into the run folder */
export function kitMarkdown(work: string, owner: string, kit: any, longOfLang?: any): string {
  const { kitSection } = require("./publishmd.js") as typeof import("./publishmd.js");
  const k = JSON.parse(JSON.stringify(kit));
  const ed = Object.keys(KIT_OF).find((e) => KIT_OF[e] === k.kit) || "";
  k.video = `video/${k.kit}.mp4`;
  const mapThumb = (f: string) => (f && thumbName(ed, f) ? `thumbnails/${thumbName(ed, f)}` : f);
  if (k.thumbnails) {
    if (k.thumbnails.recommended) k.thumbnails.recommended = mapThumb(k.thumbnails.recommended);
    for (const c of k.thumbnails.concepts || []) if (c.file) c.file = mapThumb(c.file);
  }
  const gate = (() => {
    try {
      return JSON.parse(fs.readFileSync(path.join(work, "qa", "gate.json"), "utf-8"));
    } catch {
      return null;
    }
  })();
  const head = [
    `# ${k.kit}: upload kit`,
    "",
    `Written by \`video-maker\` from the run's working files. Nothing here uploads. Copy each block into YouTube Studio by hand.`,
    gate ? `QA gate: **${gate.verdict}** (ready: ${gate.ready ? "yes" : "no"}). See \`index.md\` → QA.` : "QA gate: **not run** (`video-maker qa RUN`).",
    "",
  ];
  return [...head, ...kitSection(owner, k, longOfLang)].join("\n") + "\n";
}

/** write index.md, video/, images/ (used pictures only), youtube/*.md and thumbnails/ into the run folder */
export function exportRun(work: string, owner = ownerOf(work)): string[] {
  const done: string[] = [];
  if (!owner || !fs.existsSync(work)) return done;
  fs.mkdirSync(owner, { recursive: true });
  // index.md: the work copy wins when it is newer (the owner's newer edits came in through openRun)
  const wi = path.join(work, "index.md"), oi = path.join(owner, "index.md");
  if (fs.existsSync(wi) && (!fs.existsSync(oi) || (fs.statSync(wi).mtimeMs >= fs.statSync(oi).mtimeMs && !fs.readFileSync(wi).equals(fs.readFileSync(oi))))) {
    copyFile(wi, oi);
    done.push(oi);
  }
  for (const ed of EDITIONS) {
    const v = path.join(work, ed, "video.mp4");
    if (fs.existsSync(v)) put(v, path.join(owner, "video", `${KIT_OF[ed]}.mp4`), done);
    const edDir = path.join(work, ed);
    if (fs.existsSync(edDir))
      for (const f of fs.readdirSync(edDir)) {
        const t = thumbName(ed, f);
        if (t) put(path.join(edDir, f), path.join(owner, "thumbnails", t), done);
      }
  }
  // pages → the work dir, so the preview pages (pages/en/index.html, pages/en-short/index.html) open from the run folder;
  // a symlink, which syncTree never follows
  const pages = path.join(owner, "pages");
  try {
    if (fs.lstatSync(pages, { throwIfNoEntry: false })?.isSymbolicLink() && fs.readlinkSync(pages) !== work) fs.unlinkSync(pages);
    if (!fs.existsSync(pages)) {
      fs.symlinkSync(work, pages, "dir");
      done.push(pages);
    }
  } catch {
    /* a file or folder of the owner's named "pages" stays as it is */
  }
  for (const rel of usedPictures(work)) put(path.join(work, rel), path.join(owner, rel), done);
  const up = path.join(work, "upload");
  if (fs.existsSync(up)) {
    const kits = fs
      .readdirSync(up)
      .filter((f) => /^(en|hi)-(long|short|reel)\.json$/.test(f))
      .map((f) => {
        try {
          return JSON.parse(fs.readFileSync(path.join(up, f), "utf-8"));
        } catch {
          return null;
        }
      })
      .filter((k) => k && k.kit);
    for (const k of kits) {
      const longOf = k.format === "short" ? kits.find((x) => x.format === "long" && x.language === k.language) : undefined;
      const md = kitMarkdown(work, owner, k, longOf);
      const f = path.join(owner, "youtube", `${k.kit}.md`);
      if (fs.existsSync(f) && fs.readFileSync(f, "utf-8") === md) continue;
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(`${f}.tmp-${process.pid}`, md);
      fs.renameSync(`${f}.tmp-${process.pid}`, f);
      done.push(f);
    }
  }
  return done;
}

/** what in a run folder is not one of the five outputs: engine-made (tidy may move it) or the owner's own */
export function extras(owner: string): { engine: string[]; ownerFiles: string[] } {
  const engine: string[] = [], ownerFiles: string[] = [];
  for (const n of fs.existsSync(owner) ? fs.readdirSync(owner) : []) {
    if (OWNER_OUTPUTS.includes(n)) continue;
    (ENGINE_MADE.some((re) => re.test(n)) ? engine : ownerFiles).push(n);
  }
  return { engine, ownerFiles };
}

/**
 * `tidy RUN`: the engine's old working files leave the run folder for the work dir (copied first, then removed from
 * the run folder only when the work dir holds an identical or newer copy). The owner's own files are listed, never moved.
 */
export function tidy(run: string, apply: boolean): { moved: string[]; wouldMove: string[]; kept: string[]; work: string } {
  const { work, owner } = openRun(run);
  const { engine, ownerFiles } = extras(owner);
  const moved: string[] = [];
  if (apply)
    for (const n of engine) {
      const src = path.join(owner, n);
      syncTree(fs.statSync(src).isDirectory() ? src : owner, fs.statSync(src).isDirectory() ? path.join(work, n) : work, fs.statSync(src).isDirectory() ? () => false : (x) => x !== n);
      if (!coveredBy(src, path.join(work, n))) continue;
      fs.rmSync(src, { recursive: true, force: true });
      moved.push(n);
    }
  // inside images/: the engine's own side files and unused searched pictures (images/auto/*) leave too; a picture
  // the owner may have dropped in images/ is never moved
  const used = new Set(usedPictures(work));
  const imgDir = path.join(owner, "images");
  const imgEngine: string[] = [];
  const walk = (rel: string) => {
    for (const e of fs.readdirSync(path.join(owner, rel), { withFileTypes: true })) {
      const r = path.join(rel, e.name);
      if (e.isDirectory()) walk(r);
      else if (!used.has(r) && (/\.(meta|json)$/.test(e.name) || ["IMAGES.md", "README.txt"].includes(e.name) || r.startsWith(path.join("images", "auto") + path.sep))) imgEngine.push(r);
    }
  };
  if (fs.existsSync(imgDir)) walk("images");
  for (const r of imgEngine) {
    if (!apply) continue;
    const src = path.join(owner, r), dst = path.join(work, r);
    if (!fs.existsSync(dst) || fs.statSync(dst).mtimeMs + 1000 < fs.statSync(src).mtimeMs) copyFile(src, dst);
    if (!coveredBy(src, dst)) continue;
    fs.rmSync(src, { force: true });
    moved.push(r);
  }
  // folders left empty by the moves
  const prune = (d: string) => {
    if (!fs.existsSync(d) || !fs.statSync(d).isDirectory()) return;
    for (const n of fs.readdirSync(d)) prune(path.join(d, n));
    if (d !== imgDir && !fs.readdirSync(d).length) fs.rmdirSync(d);
  };
  if (apply) prune(imgDir);
  exportRun(work, owner);
  return { moved, wouldMove: apply ? [] : [...engine, ...imgEngine], kept: ownerFiles, work };
}

/** every file under a exists under b with the same size and an mtime not older */
function coveredBy(a: string, b: string): boolean {
  if (!fs.existsSync(b)) return false;
  const sa = fs.statSync(a);
  if (sa.isFile()) {
    const sb = fs.statSync(b);
    return sb.isFile() && (sb.size === sa.size || sb.mtimeMs >= sa.mtimeMs);
  }
  return fs.readdirSync(a).every((n) => n.includes(".tmp-") || coveredBy(path.join(a, n), path.join(b, n)));
}

/** sibling runs of a run (folders next to its owner folder), each as its work dir when it has one */
export function siblingRuns(root: string): string[] {
  const r = path.resolve(root);
  const owner = isWorkDir(r) ? ownerOf(r) || r : r;
  const parent = path.dirname(owner);
  if (!fs.existsSync(parent)) return [];
  return fs
    .readdirSync(parent)
    .filter((d) => !d.startsWith("_") && !d.startsWith("."))
    .map((d) => path.join(parent, d))
    .filter((d) => d !== owner && fs.statSync(d).isDirectory())
    .map((d) => {
      const w = path.join(cacheRoot(), path.basename(d));
      return ownerOf(w) === d ? w : d;
    });
}

const exporting = new Set<string>();
/** write the owner outputs back when this process ends (once per work dir) */
export function exportOnExit(work: string, owner: string | null) {
  if (!owner || exporting.has(work)) return;
  exporting.add(work);
  process.on("exit", () => {
    try {
      const done = exportRun(work, owner);
      if (done.length) console.log(`run folder: ${done.length} file(s) updated in ${owner} (index.md, video/, images/, youtube/, thumbnails/)`);
    } catch (e) {
      console.error(`run folder export failed: ${e instanceof Error ? e.message : e}`);
    }
  });
}

/** the pipeline's root: a run folder (even a new, empty one) → its work dir; a work dir stays. Exports on exit. */
export function enterRun(dir: string): string {
  const d = path.resolve(dir);
  if (isWorkDir(d)) {
    exportOnExit(d, ownerOf(d));
    return d;
  }
  if (d.startsWith(cacheRoot() + path.sep)) return d;
  const { work } = openRun(d);
  exportOnExit(work, d);
  return work;
}

/** put a block between <!-- id:start/end --> under `## QA` in RUN/index.md (news plan §13: QA results live there) */
export function upsertIndexQa(work: string, id: string, block: string): string {
  const f = path.join(work, "index.md");
  const md = fs.existsSync(f) ? fs.readFileSync(f, "utf-8") : `# ${path.basename(ownerOf(work) || work)}\n`;
  const S = `<!-- ${id}:start -->`, E = `<!-- ${id}:end -->`;
  const body = `${S}\n${block.trim()}\n${E}`;
  let out: string;
  if (md.includes(S) && md.includes(E)) out = md.slice(0, md.indexOf(S)) + body + md.slice(md.indexOf(E) + E.length);
  else {
    const m = /^## QA[^\n]*\n/m.exec(md);
    out = m ? md.slice(0, m.index + m[0].length) + "\n" + body + "\n" + md.slice(m.index + m[0].length) : (md.trimEnd() ? md.trimEnd() + "\n\n" : "") + "## QA\n\n" + body + "\n";
  }
  fs.writeFileSync(`${f}.tmp-${process.pid}`, out);
  fs.renameSync(`${f}.tmp-${process.pid}`, f);
  return f;
}
