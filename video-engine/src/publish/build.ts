import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";
import { spawnSync } from "child_process";
import { FFPROBE } from "../util.js";
import { reelCaption, suggestCategory } from "../publishmd.js";
import { isOverridden, recordOverride } from "../runstate.js";
import { freshFolder, folderItems } from "./folder.js";
import { isFinishedFolder } from "./folder.js";
import { parseWhen, sayWhen } from "./when.js";
import { isDone, loadReceipt } from "./receipt.js";
import {
  OUTPUTS,
  OutputKey,
  orderDestinations,
  bytesOf,
  datedSlug,
  loadConfig,
  publishJsonPath,
  readJson,
  writeJsonAtomic,
} from "./config.js";

/**
 * publish/publish.json: everything that will go out, built from the upload kits (upload/<kit>.json) and edited on
 * the review page. A rebuild (after `package` runs again) never overwrites a field the owner edited: those field
 * paths are listed in `edited` and kept, and the file is recorded in manual-overrides.json (spec 12.4).
 *
 * The file is deterministic (no timestamps outside ticks), so rebuilding an unchanged run does not change its hash
 * and does not cancel an approval.
 */

export interface YoutubeOut {
  enabled: boolean;
  title: string;
  titleOptions: string[];
  description: string;
  tags: string[];
  categoryId: string;
  defaultLanguage: string;
  defaultAudioLanguage: string;
  selfDeclaredMadeForKids: boolean;
  containsSyntheticMedia: boolean;
  privacy: "public" | "unlisted" | "private";
  publishAt: string | null;
  thumbnail: string | null;
  thumbnailOptions: string[];
  captions: string | null;
  playlistId: string | null;
  pinnedComment: string;
}
export interface InstagramOut {
  enabled: boolean;
  caption?: string;
  coverUrl?: string | null;
  thumbOffsetMs?: number | null;
  /** finished folders: a local JPEG, handed to Instagram through a short-lived Drive link */
  coverFile?: string | null;
  shareToFeed?: boolean;
  collaborators?: string[];
  trialReel?: boolean;
}
export interface OutputEntry {
  file: string;
  kit: string;
  format: "long" | "short";
  language: string;
  durationS: number | null;
  youtube: YoutubeOut;
  instagram: InstagramOut;
}
export interface ReviewItem {
  id: string;
  level: "FAIL" | "WARNING" | "REVIEW";
  source: string;
  text: string;
}
export interface PublishJson {
  version: 1;
  /** "folder" = a finished ~/Videos/<name>/ folder with description.txt; absent = a run with upload kits */
  kind?: "folder";
  run: string;
  outputs: Partial<Record<OutputKey, OutputEntry>>;
  drive: { enabled: boolean; remote: string; exclude: string[]; files?: Array<{ local: string; remote: string }> };
  review: { items: ReviewItem[]; ticks: Record<string, { at: string }> };
  edited: string[];
}

export const YT = { TITLE_MAX: 100, DESC_MAX_BYTES: 5000, TAGS_MAX: 500, THUMB_MAX: 50 * 1024 * 1024 };
export const IG = { CAPTION_MAX: 2200, HASHTAGS_MAX: 5, MENTIONS_MAX: 20, MAX_BYTES: 300 * 1024 * 1024, MIN_S: 3, MAX_S: 15 * 60 };
/** length of a filled-in {{en.youtube.url}} ("https://www.youtube.com/watch?v=" + 11) */
const URL_LEN = 43;
const CATEGORY_IDS: Record<string, string> = { "News & Politics": "25", Entertainment: "24", Sports: "17", "Science & Technology": "28", Gaming: "20", Education: "27", "People & Blogs": "22" };

/** never copied to Drive: scratch files, the resumable-upload session file and anything secret-looking */
export const DRIVE_EXCLUDE = [
  "frames/**",
  "chunks/**",
  "*.tmp",
  "*.tmp-*",
  ".overrides/**",
  "publish/.sessions.json",
  "**/secrets/**",
  "**/*token*.json",
  "**/client_secret*",
  "**/.env",
  "**/*.pem",
  "**/*.key",
];

const sha1 = (s: string) => crypto.createHash("sha1").update(s).digest("hex");
const clean = (s: unknown) => String(s ?? "").trim();

function kitFor(runDir: string, kit: string): any | null {
  const k = readJson<any>(path.join(runDir, "upload", `${kit}.json`));
  return k && k.kit ? k : null;
}

/** captions file if the run has one (the engine burns captions in; an SRT is optional) */
function findCaptions(runDir: string, key: string, lang: string): string | null {
  const cands = [`${key}/captions.srt`, `${key}/${lang}.srt`, `${key}/video.srt`, `voice/alignment/${lang}.srt`, `${key}/voice/alignment/${lang}.srt`, `captions/${key}.srt`];
  return cands.find((c) => fs.existsSync(path.join(runDir, c))) || null;
}

function fresh(runDir: string): PublishJson {
  const slug = path.basename(runDir);
  const { config } = loadConfig();
  const remote = `${config.drive?.remote || "gdrive"}:${(config.drive?.folder || "AiVideos").replace(/^\/+|\/+$/g, "")}/${datedSlug(slug)}`;
  const outputs: PublishJson["outputs"] = {};
  const longs: Partial<Record<string, boolean>> = {};
  for (const o of OUTPUTS) {
    const kit = kitFor(runDir, o.kit);
    if (!kit) continue;
    const file = clean(kit.video) || `${o.key}/video.mp4`;
    if (!fs.existsSync(path.join(runDir, file))) continue;
    if (o.format === "long") longs[o.lang] = true;
    const lang = clean(kit.language) || o.lang;
    const p = kit.production || {};
    const concepts: string[] = ((kit.thumbnails?.concepts || []) as any[]).map((c) => c.file).filter((f: any) => f && fs.existsSync(path.join(runDir, f)));
    const recommended = kit.thumbnails?.recommended && fs.existsSync(path.join(runDir, kit.thumbnails.recommended)) ? String(kit.thumbnails.recommended) : concepts[0] || null;
    const thumbOptions = [...new Set([recommended, ...concepts].filter(Boolean) as string[])];
    const isShort = o.format === "short";
    let description = String(kit.description || "");
    const longKey = lang === "hi" ? "hi" : "en";
    if (isShort && longs[lang] && !description.includes("{{")) description = `${lang === "hi" ? "पूरी कहानी" : "Full story"}: {{${longKey}.youtube.url}}\n\n${description}`;
    const titleOptions = [...new Set([...((kit.engine_titles || []) as string[]), ...((kit.title_candidates || []) as any[]).map((c) => c.title)].map(clean).filter((t) => t && t !== kit.title))];
    outputs[o.key] = {
      file,
      kit: `upload/${o.kit}.json`,
      format: o.format,
      language: lang,
      durationS: Number(kit.duration_s) || null,
      youtube: {
        enabled: true,
        title: clean(kit.title),
        titleOptions,
        description,
        tags: ((kit.tags || []) as string[]).map(clean).filter(Boolean),
        categoryId: CATEGORY_IDS[suggestCategory(p.category || null, p.template || null)] || "25",
        defaultLanguage: lang,
        defaultAudioLanguage: lang,
        selfDeclaredMadeForKids: false,
        containsSyntheticMedia: false,
        privacy: "public",
        publishAt: null,
        // YouTube mostly ignores custom thumbnails for Shorts: none by default (pick a frame in the app)
        thumbnail: isShort ? null : recommended,
        thumbnailOptions: thumbOptions,
        captions: findCaptions(runDir, o.key, lang),
        playlistId: null,
        pinnedComment: clean(kit.pinned_comment),
      },
      instagram: isShort
        ? { enabled: true, caption: reelCaption(kit).caption, coverUrl: null, thumbOffsetMs: 1000, shareToFeed: true, collaborators: [], trialReel: false }
        : { enabled: false },
    };
  }
  return { version: 1, run: slug, outputs, drive: { enabled: true, remote, exclude: DRIVE_EXCLUDE }, review: { items: [], ticks: {} }, edited: [] };
}

/* ---------------- edited fields survive a rebuild ---------------- */

function getPath(o: any, p: string): any {
  return p.split(".").reduce((a, k) => (a == null ? undefined : a[k]), o);
}
function setPath(o: any, p: string, v: any) {
  const ks = p.split(".");
  let a = o;
  for (const k of ks.slice(0, -1)) {
    if (a[k] == null || typeof a[k] !== "object") a[k] = {};
    a = a[k];
  }
  a[ks[ks.length - 1]] = v;
}
/** the editable fields (paths relative to the publish.json root) */
export function editablePaths(pj: PublishJson): string[] {
  const out: string[] = pj.kind === "folder" ? ["drive.enabled"] : ["drive.enabled", "drive.remote"];
  const yt = ["enabled", "title", "description", "tags", "categoryId", "defaultLanguage", "defaultAudioLanguage", "selfDeclaredMadeForKids", "containsSyntheticMedia", "privacy", "publishAt", "thumbnail", "captions", "playlistId", "pinnedComment"];
  const ig = ["enabled", "caption", "coverFile", "coverUrl", "thumbOffsetMs", "shareToFeed", "collaborators", "trialReel"];
  for (const [k, o] of Object.entries(pj.outputs)) {
    out.push(...yt.map((f) => `outputs.${k}.youtube.${f}`));
    if (o?.format === "short") out.push(...ig.map((f) => `outputs.${k}.instagram.${f}`));
  }
  return out;
}

export function loadPublish(runDir: string): PublishJson | null {
  return readJson<PublishJson>(publishJsonPath(runDir));
}

/** write publish.json only when its content changed (an unchanged rebuild keeps the approval valid) */
function writeIfChanged(runDir: string, pj: PublishJson): boolean {
  const file = publishJsonPath(runDir);
  const next = JSON.stringify(pj, null, 2) + "\n";
  if (fs.existsSync(file) && fs.readFileSync(file, "utf-8") === next) return false;
  writeJsonAtomic(file, pj);
  return true;
}

/** (re)build publish/publish.json from the kits, keeping edited fields and ticks */
/**
 * fromFile: description.txt decides everything; changes stored by the old review page no longer count.
 * adjust: the last word on which videos and platforms are on, before the checks run.
 */
export function buildPublish(runDir: string, opts: { fromFile?: boolean; adjust?: (pj: PublishJson) => void } = {}): { file: string; publish: PublishJson; changed: boolean; problems: string[] } {
  const root = path.resolve(runDir);
  const folder = !!opts.fromFile || isFinishedFolder(root);
  const prev = opts.fromFile ? null : loadPublish(root);
  const pj = folder ? freshFolder(root) : fresh(root);
  const problems: string[] = [];
  if (!Object.keys(pj.outputs).length) problems.push(folder ? `no videos found in ${root}: name them like en-long.mp4, en-short-1.mp4` : `no upload kits with a video in ${path.join(root, "upload")}: run video-maker package ${root} first`);
  if (prev) {
    for (const p of prev.edited || []) {
      const v = getPath(prev, p);
      if (v !== undefined && getPath(pj, p.split(".").slice(0, -1).join(".")) !== undefined) setPath(pj, p, v);
    }
    pj.edited = (prev.edited || []).filter((p) => getPath(pj, p) !== undefined);
    pj.review.ticks = prev.review?.ticks || {};
  }
  opts.adjust?.(pj);
  pj.review.items = computeItems(root, pj);
  // ticks for items that no longer exist are dropped (a new problem needs a new tick)
  const ids = new Set(pj.review.items.map((i) => i.id));
  pj.review.ticks = Object.fromEntries(Object.entries(pj.review.ticks).filter(([id]) => ids.has(id)));
  const changed = writeIfChanged(root, pj);
  if (!folder && changed && pj.edited.length && isOverridden(root, "publish/publish.json")) {
    try {
      recordOverride(root, "publish/publish.json", `edited on the review page: ${pj.edited.join(", ")}`);
    } catch {}
  }
  return { file: publishJsonPath(root), publish: pj, changed, problems };
}

/** apply the review page's edits (only editable fields), recompute the checks, save; returns the new state */
export function saveEdits(runDir: string, edits: Record<string, unknown>, ticks?: Record<string, boolean>): { publish: PublishJson; changed: string[] } {
  const root = path.resolve(runDir);
  const pj = loadPublish(root) || buildPublish(root).publish;
  const allowed = new Set(editablePaths(pj));
  const changed: string[] = [];
  for (const [p, v] of Object.entries(edits || {})) {
    if (!allowed.has(p)) throw new Error(`not an editable field: ${p}`);
    const cur = getPath(pj, p);
    const val = normaliseField(p, v);
    if (JSON.stringify(cur) === JSON.stringify(val)) continue;
    setPath(pj, p, val);
    changed.push(p);
    if (!pj.edited.includes(p)) pj.edited.push(p);
  }
  pj.review.items = computeItems(root, pj);
  const ids = new Map(pj.review.items.map((i) => [i.id, i]));
  for (const [id, on] of Object.entries(ticks || {})) {
    const it = ids.get(id);
    if (!it || it.level === "FAIL") continue; // a FAIL cannot be ticked away
    if (on && !pj.review.ticks[id]) pj.review.ticks[id] = { at: new Date().toISOString() };
    if (!on) delete pj.review.ticks[id];
  }
  pj.review.ticks = Object.fromEntries(Object.entries(pj.review.ticks).filter(([id]) => ids.has(id)));
  writeIfChanged(root, pj);
  if (changed.length && pj.kind !== "folder") {
    try {
      recordOverride(root, "publish/publish.json", `edited on the review page: ${pj.edited.join(", ")}`);
    } catch {}
  }
  return { publish: pj, changed };
}

function normaliseField(p: string, v: unknown): unknown {
  const f = p.split(".").pop()!;
  if (["enabled", "selfDeclaredMadeForKids", "containsSyntheticMedia", "shareToFeed", "trialReel"].includes(f)) return v === true || v === "true";
  if (f === "tags" || f === "collaborators") return (Array.isArray(v) ? v : String(v ?? "").split(",")).map((x) => String(x).trim().replace(/^@/, f === "collaborators" ? "" : "")).filter(Boolean);
  if (f === "thumbOffsetMs") return v === null || v === "" ? null : Math.max(0, Math.round(Number(v) || 0));
  if (["publishAt", "thumbnail", "captions", "playlistId", "coverUrl", "coverFile"].includes(f)) return v === null || String(v ?? "").trim() === "" ? null : String(v).trim();
  if (f === "privacy") return ["public", "unlisted", "private"].includes(String(v)) ? String(v) : "private";
  return String(v ?? "");
}

/* ---------------- what will go out ---------------- */

/** destinations this publish.json sends, in upload order */
export function destinationsOf(pj: PublishJson): string[] {
  const d: string[] = [];
  if (pj.drive?.enabled) d.push("drive");
  for (const [k, o] of Object.entries(pj.outputs)) {
    if (o?.youtube?.enabled) d.push(`youtube:${k}`);
    if (o?.format === "short" && o.instagram?.enabled) d.push(`instagram:${k}`);
  }
  return orderDestinations(d);
}

/** every file that will be uploaded to YouTube/Instagram (hashed by the approval), relative to the run folder */
export function filesToUpload(pj: PublishJson): string[] {
  const f = new Set<string>();
  for (const o of Object.values(pj.outputs)) {
    if (!o) continue;
    if (o.youtube?.enabled || (o.format === "short" && o.instagram?.enabled)) f.add(o.file);
    if (o.youtube?.enabled && o.youtube.thumbnail) f.add(o.youtube.thumbnail);
    if (o.youtube?.enabled && o.youtube.captions) f.add(o.youtube.captions);
    if (o.format === "short" && o.instagram?.enabled && o.instagram.coverFile) f.add(o.instagram.coverFile);
  }
  if (pj.kind === "folder" && pj.drive.enabled) for (const x of pj.drive.files || []) f.add(x.local);
  return [...f].sort();
}

/* ---------------- checks shown on the review page ---------------- */

const itemId = (level: string, source: string, text: string) => `${level[0].toLowerCase()}-${sha1(`${source}\u0000${text}`).slice(0, 12)}`;
const item = (level: ReviewItem["level"], source: string, text: string): ReviewItem => ({ id: itemId(level, source, text), level, source, text });

/** QA report lines: same reading as the QA gate (a FAIL/REVIEW/WARNING word, not "no FAIL") */
function reportItems(runDir: string): ReviewItem[] {
  const rp = path.join(runDir, "qa", "report.md");
  if (!fs.existsSync(rp)) return [];
  const out: ReviewItem[] = [];
  for (const raw of fs.readFileSync(rp, "utf-8").split("\n")) {
    const l = raw.trim();
    if (!l || /\b(no|0|zero|without)\s+(fail|review|warning)/i.test(l)) continue;
    const lvl = /\bFAIL(ED)?\b/.test(l) ? "FAIL" : /\bREVIEW\b/.test(l) ? "REVIEW" : /\bWARN(ING)?\b/.test(l) ? "WARNING" : null;
    if (lvl) out.push(item(lvl, "qa/report.md", l.replace(/\s+/g, " ").slice(0, 400)));
  }
  return out;
}

export function computeItems(runDir: string, pj: PublishJson): ReviewItem[] {
  if (pj.kind === "folder") {
    const f = folderItems(runDir, pj).map((i) => item(i.level, i.source, i.text));
    for (const c of fieldChecks(runDir, pj)) if (c.status !== "PASS") f.push(item(c.status === "FAIL" ? "FAIL" : "WARNING", c.dest, `${c.check}: ${c.detail}`));
    return f;
  }
  const items: ReviewItem[] = [];
  const gate = readJson<any>(path.join(runDir, "qa", "gate.json"));
  if (gate) {
    for (const c of (gate.checks || []) as any[]) {
      if (c.id === "review:report") continue; // read from qa/report.md directly below
      if (c.verdict === "FAIL") items.push(item("FAIL", `qa/gate.json ${c.id}`, String(c.message)));
      else if (c.verdict === "WARNING") items.push(item("WARNING", `qa/gate.json ${c.id}`, String(c.message)));
      else if (c.verdict === "REVIEW" && !c.accepted) items.push(item("REVIEW", `qa/gate.json ${c.id}`, String(c.message)));
    }
  } else items.push(item("REVIEW", "qa/gate.json", "The QA gate has not been run for this run (video-maker qa RUN). Tick only if you checked the videos yourself."));
  items.push(...reportItems(runDir));
  for (const [k, o] of Object.entries(pj.outputs)) {
    if (!o) continue;
    const kit = readJson<any>(path.join(runDir, o.kit)) || {};
    for (const c of (kit.checks || []) as any[]) {
      if (c.status === "PASS") continue;
      // the publish checks below re-check title and description on what will really be sent (edits included)
      if (["description length", "title length"].includes(c.check)) continue;
      items.push(item(c.status === "FAIL" ? "FAIL" : "WARNING", `${o.kit} (${k})`, `${c.check}: ${c.detail}`));
    }
    for (const n of (kit.needs_attention || []) as string[]) items.push(item("REVIEW", `${o.kit} (${k}) claims that need final human attention`, String(n)));
    if (o.youtube?.enabled)
      items.push(
        item(
          "REVIEW",
          `youtube:${k}`,
          `Audience "${o.youtube.selfDeclaredMadeForKids ? "made for kids" : "not made for kids"}" and altered/synthetic content "${o.youtube.containsSyntheticMedia ? "yes" : "no"}" (the narration is an AI voice) are the answers you want`,
        ),
      );
  }
  for (const c of fieldChecks(runDir, pj)) if (c.status !== "PASS") items.push(item(c.status === "FAIL" ? "FAIL" : "WARNING", c.dest, `${c.check}: ${c.detail}`));
  // one entry per id
  const seen = new Set<string>();
  return items.filter((i) => (seen.has(i.id) ? false : (seen.add(i.id), true)));
}

/** a finished folder has one Run button instead of ticks: its warnings are shown, only a FAIL blocks */
export function untickedItems(pj: PublishJson, items: ReviewItem[]): ReviewItem[] {
  return pj.kind === "folder" ? [] : items.filter((i) => i.level !== "FAIL" && !pj.review.ticks[i.id]);
}

export function reviewState(pj: PublishJson): { fails: ReviewItem[]; unticked: ReviewItem[]; ready: boolean } {
  const fails = pj.review.items.filter((i) => i.level === "FAIL");
  const unticked = untickedItems(pj, pj.review.items);
  return { fails, unticked, ready: !fails.length && !unticked.length && destinationsOf(pj).length > 0 };
}

/* ---------------- field checks (pure + local file reads; no network) ---------------- */

export interface FieldCheck {
  dest: string;
  check: string;
  status: "PASS" | "WARN" | "FAIL";
  detail: string;
}

/** width/height/type of a JPEG or PNG from its header */
export function imageInfo(file: string): { type: "jpeg" | "png" | null; width: number; height: number; bytes: number } {
  const bytes = fs.statSync(file).size;
  const fd = fs.openSync(file, "r");
  const buf = Buffer.alloc(Math.min(bytes, 256 * 1024));
  fs.readSync(fd, buf, 0, buf.length, 0);
  fs.closeSync(fd);
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) return { type: "png", width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bytes };
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) {
        i++;
        continue;
      }
      const m = buf[i + 1];
      if ((m >= 0xc0 && m <= 0xc3) || (m >= 0xc5 && m <= 0xc7) || (m >= 0xc9 && m <= 0xcb) || (m >= 0xcd && m <= 0xcf)) return { type: "jpeg", height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7), bytes };
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) {
        i += 2;
        continue;
      }
      i += 2 + buf.readUInt16BE(i + 2);
    }
    return { type: "jpeg", width: 0, height: 0, bytes };
  }
  return { type: null, width: 0, height: 0, bytes };
}

/** top-level MP4 boxes in order (to see whether moov comes before mdat: "fast start") */
export function mp4Boxes(file: string): string[] {
  const out: string[] = [];
  const size = fs.statSync(file).size;
  const fd = fs.openSync(file, "r");
  const h = Buffer.alloc(16);
  let pos = 0;
  try {
    while (pos + 8 <= size && out.length < 64) {
      fs.readSync(fd, h, 0, 16, pos);
      let len = h.readUInt32BE(0);
      const type = h.toString("latin1", 4, 8);
      if (len === 1) len = Number(h.readBigUInt64BE(8));
      else if (len === 0) len = size - pos;
      if (len < 8 || !/^[\x20-\x7e]{4}$/.test(type)) break;
      out.push(type);
      pos += len;
    }
  } finally {
    fs.closeSync(fd);
  }
  return out;
}

export interface VideoInfo {
  ok: boolean;
  width?: number;
  height?: number;
  duration?: number;
  fps?: number;
  vcodec?: string;
  acodec?: string;
  sampleRate?: number;
  bytes?: number;
  moovFirst?: boolean;
  error?: string;
}
const probeCache = new Map<string, { mtime: number; size: number; info: VideoInfo }>();
export function videoInfo(file: string): VideoInfo {
  if (!fs.existsSync(file)) return { ok: false, error: "missing" };
  const st = fs.statSync(file);
  const c = probeCache.get(file);
  if (c && c.mtime === st.mtimeMs && c.size === st.size) return c.info;
  const r = spawnSync(FFPROBE, ["-v", "error", "-show_streams", "-show_format", "-of", "json", file], { encoding: "utf-8", maxBuffer: 16 << 20 });
  let info: VideoInfo;
  if (r.status !== 0) info = { ok: false, error: String(r.stderr || r.error || "ffprobe failed").slice(0, 200) };
  else {
    const j = JSON.parse(r.stdout || "{}");
    const v = (j.streams || []).find((s: any) => s.codec_type === "video");
    const a = (j.streams || []).find((s: any) => s.codec_type === "audio");
    const [n, d] = String(v?.avg_frame_rate || v?.r_frame_rate || "0/1").split("/").map(Number);
    const boxes = mp4Boxes(file);
    info = {
      ok: true,
      width: v?.width,
      height: v?.height,
      duration: parseFloat(j.format?.duration),
      fps: d ? n / d : n,
      vcodec: v?.codec_name,
      acodec: a?.codec_name,
      sampleRate: a ? Number(a.sample_rate) : undefined,
      bytes: st.size,
      moovFirst: boxes.indexOf("moov") >= 0 && (boxes.indexOf("mdat") < 0 || boxes.indexOf("moov") < boxes.indexOf("mdat")),
    };
  }
  probeCache.set(file, { mtime: st.mtimeMs, size: st.size, info });
  return info;
}

/** what YouTube counts as the tag total: each tag, +2 for quotes around tags with spaces, +1 per comma */
export function tagChars(tags: string[]): number {
  return tags.reduce((a, t) => a + t.length + (/\s/.test(t) ? 2 : 0), 0) + Math.max(0, tags.length - 1);
}

export function fieldChecks(runDir: string, pj: PublishJson): FieldCheck[] {
  const out: FieldCheck[] = [];
  const add = (dest: string, check: string, problem: string | null, warn = false, ok = "ok") => out.push({ dest, check, status: problem ? (warn ? "WARN" : "FAIL") : "PASS", detail: problem || ok });
  for (const [k, o] of Object.entries(pj.outputs)) {
    if (!o) continue;
    const ig = o.format === "short" && o.instagram?.enabled;
    if (!o.youtube?.enabled && !ig) continue;
    const abs = path.join(runDir, o.file);
    const v = videoInfo(abs);
    if (!v.ok) {
      add(`${k}`, "video file", `${o.file}: ${v.error}`);
      continue;
    }
    const y = o.youtube;
    if (y?.enabled) {
      const d = `youtube:${k}`;
      const t = y.title || "";
      add(d, "title", !t.trim() ? "empty" : [...t].length > YT.TITLE_MAX ? `${[...t].length} characters, over ${YT.TITLE_MAX}` : /[<>]/.test(t) ? "contains < or >" : null, false, `${[...t].length} chars`);
      const desc = (y.description || "").replace(/\{\{[^}]+\}\}/g, "x".repeat(URL_LEN));
      const b = bytesOf(desc);
      add(d, "description", b > YT.DESC_MAX_BYTES ? `${b} bytes, over YouTube's ${YT.DESC_MAX_BYTES}` : /[<>]/.test(desc) ? "contains < or > (YouTube rejects them)" : null, false, `${b} bytes`);
      const tc = tagChars(y.tags || []);
      add(d, "tags", tc > YT.TAGS_MAX ? `${tc} characters, over ${YT.TAGS_MAX}` : (y.tags || []).some((x) => /[<>]/.test(x)) ? "a tag contains < or >" : null, false, `${tc} chars`);
      if (y.thumbnail) {
        const tf = path.join(runDir, y.thumbnail);
        if (!fs.existsSync(tf)) add(d, "thumbnail", `${y.thumbnail} is missing`);
        else {
          const im = imageInfo(tf);
          const ratio = o.format === "short" ? 9 / 16 : 16 / 9;
          const p = !im.type ? "not a JPEG or PNG" : im.bytes > YT.THUMB_MAX ? `${(im.bytes / 1048576).toFixed(1)} MB, over 50 MB` : Math.min(im.width, im.height) < 360 || Math.abs(im.width / Math.max(1, im.height) - ratio) > 0.02 ? `${im.width}x${im.height}: needs ${o.format === "short" ? "9:16" : "16:9, at least 640 wide"}` : null;
          add(d, "thumbnail", p, false, `${im.type} ${im.width}x${im.height}, ${(im.bytes / 1024).toFixed(0)} KB`);
          if (!p && o.format === "long" && im.width < 1280) add(d, "thumbnail size", `${im.width}x${im.height}; YouTube recommends 1280x720 (it will be scaled)`, true);
        }
      }
      if (y.captions && !fs.existsSync(path.join(runDir, y.captions))) add(d, "captions", `${y.captions} is missing`);
      // a video that is already up keeps its old time in the file: no reason to stop the others
      if (y.publishAt && !isDone(loadReceipt(runDir), d)) {
        const at = Date.parse(y.publishAt);
        add(d, "schedule", !/^\d{4}-\d\d-\d\dT/.test(y.publishAt) || isNaN(at) ? parseWhen(y.publishAt).problem || `"${y.publishAt}" is not a date` : at < Date.now() + 15 * 60000 ? `${sayWhen(y.publishAt)} is over or less than 15 minutes away: write a new PUBLISH AT time in description.txt, or NOW` : y.privacy !== "private" ? "a scheduled video must be uploaded as private (set visibility to private)" : null, false, `goes public ${sayWhen(y.publishAt)}`);
      }
      if (!/^\d+$/.test(y.categoryId || "")) add(d, "category", `category "${y.categoryId}" is not a YouTube category id`);
      if (o.format === "short") {
        const vertical = (v.height || 0) > (v.width || 0) && Math.abs((v.width || 0) / Math.max(1, v.height || 1) - 9 / 16) < 0.02;
        add(d, "Short shape", vertical ? null : `${v.width}x${v.height}, not 9:16`, false, `${v.width}x${v.height}`);
        const dur = v.duration || 0;
        add(d, "Short length", dur > 180 ? `${dur.toFixed(1)} s: over 3 minutes is not a Short` : dur > 60 ? `${dur.toFixed(1)} s: over the 60 s target (YouTube accepts Shorts up to 3 minutes)` : null, dur <= 180, `${dur.toFixed(1)} s`);
      }
    }
    if (ig) {
      const d = `instagram:${k}`;
      const i = o.instagram;
      const cap = i.caption || "";
      const chars = [...cap].length;
      const tags = (cap.match(/#[\p{L}\p{N}_]+/gu) || []).length;
      const ats = (cap.match(/(^|\s)@[\w.]+/g) || []).length;
      add(d, "caption", chars > IG.CAPTION_MAX ? `${chars} characters, over ${IG.CAPTION_MAX}` : tags > IG.HASHTAGS_MAX ? `${tags} hashtags, over ${IG.HASHTAGS_MAX}` : ats > IG.MENTIONS_MAX ? `${ats} @ tags, over ${IG.MENTIONS_MAX}` : null, false, `${chars} chars, ${tags} hashtags, ${ats} @`);
      const p: string[] = [];
      if (!/\.mp4$/i.test(o.file)) p.push("not an .mp4");
      if (!v.moovFirst) p.push("moov atom is not at the front (re-mux with ffmpeg -movflags +faststart)");
      if (v.vcodec !== "h264") p.push(`video codec ${v.vcodec}, needs H.264`);
      if (!v.fps || v.fps < 23 || v.fps > 60) p.push(`${v.fps?.toFixed(2)} fps, needs 23-60`);
      if (!v.duration || v.duration < IG.MIN_S || v.duration > IG.MAX_S) p.push(`${v.duration?.toFixed(1)} s, needs 3 s to 15 min`);
      if ((v.bytes || 0) > IG.MAX_BYTES) p.push(`${((v.bytes || 0) / 1048576).toFixed(0)} MB, over 300 MB`);
      if (v.acodec && v.acodec !== "aac") p.push(`audio ${v.acodec}, needs AAC`);
      if (v.sampleRate && v.sampleRate > 48000) p.push(`audio ${v.sampleRate} Hz, needs 48 kHz or lower`);
      add(d, "Reel file", p.length ? p.join("; ") : null, false, `${v.width}x${v.height} ${v.vcodec}/${v.acodec} ${v.fps?.toFixed(0)} fps ${v.duration?.toFixed(1)} s`);
      if (i.coverUrl) add(d, "cover", /^https:\/\/\S+\.(jpe?g)(\?\S*)?$/i.test(i.coverUrl) ? null : "cover URL must be a public https link to a JPEG", false, i.coverUrl);
      else if (i.coverFile) {
        const cf = path.join(runDir, i.coverFile);
        const im = fs.existsSync(cf) ? imageInfo(cf) : null;
        add(d, "cover", !im ? `${i.coverFile} is missing` : im.type !== "jpeg" ? "the cover must be a JPEG" : im.bytes > 8 * 1024 * 1024 ? "the cover is over 8 MB" : null, false, i.coverFile);
      } else add(d, "cover", i.thumbOffsetMs != null && i.thumbOffsetMs > (v.duration || 0) * 1000 ? `cover frame at ${i.thumbOffsetMs} ms is after the end of the video` : null, false, `frame at ${i.thumbOffsetMs ?? 0} ms`);
    }
  }
  if (pj.drive?.enabled) add("drive", "Drive folder", pj.kind === "folder" ? null : /^[\w.\- ]+:.+/.test(pj.drive.remote || "") ? null : `"${pj.drive.remote}" is not an rclone remote path like gdrive:AiVideos/<folder>`, false, pj.drive.remote);
  if (!destinationsOf(pj).length) add("publish", "destinations", "every destination is switched off");
  return out;
}
