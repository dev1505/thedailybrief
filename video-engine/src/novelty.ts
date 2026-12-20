import * as fs from "fs";
import * as path from "path";

/**
 * Novelty & knowledge-gap scorer (spec 2.2–2.5, 3.2–3.4; Phase 1).
 *
 * Reads RUN/topics.json (trend-scout) and, if present, RUN/knowledge-gap.json (knowledge-gap agent), weighs the
 * agents' 0–10 factor ratings with config/scoring.json, takes the saturation and repeat-topic penalties, applies the
 * hard rejection rules (data in the config) and writes RUN/angles.json: every angle ranked with its score breakdown,
 * a decision (produce / research / reject) and the reasons. Deterministic: it never invents a rating, a share or a
 * date; anything missing is reported as missing. Node built-ins only.
 */

const ENGINE_ROOT = path.resolve(__dirname, "..");
export const SCORING_CONFIG = path.join(ENGINE_ROOT, "config", "scoring.json");
const DAY = 86400000;

export type Decision = "produce" | "research" | "reject";

interface Cond {
  signal?: string;
  op?: string;
  value?: unknown;
  any?: Cond[];
  all?: Cond[];
}
interface Rule extends Cond {
  id: string;
  reason: string;
  enabled?: boolean;
}
interface ScoringConfig {
  version?: number;
  rating_scale?: { min?: number; max?: number };
  factors: Record<string, { weight: number; label?: string; aliases?: string[] }>;
  saturation?: { max_penalty?: number; min_sample_for_share?: number };
  timeliness?: { fresh_days?: number; stale_after_days?: number; stale_rating_cap?: number };
  velocity?: { rising_pct?: number; declining_pct?: number };
  memory?: {
    videos_dir?: string | null;
    skip_prefixes?: string[];
    subject_match?: number;
    angle_repeat?: number;
    min_angle_words?: number;
    recent_days?: number;
    repeat_penalty?: number;
    follow_up_penalty?: number;
    same_subject_recent_penalty?: number;
  };
  thresholds?: { produce?: number; research?: number; hold?: number; hold_decision?: string };
  produce_gates?: { require_all_factors?: boolean; min_rating?: Record<string, number>; min_evidence_urls?: number };
  hard_rejections?: Rule[];
  novelty_labels?: string[];
  categories?: Record<string, string>;
}

export interface FactorScore {
  label: string;
  weight: number;
  rating: number | null;
  points: number;
  why?: string;
  capped_from?: number;
}

export interface MemoryMatch {
  run: string;
  date: string | null;
  days_ago: number | null;
  topic: string;
  title: string;
  subject_similarity: number;
  angle_similarity: number;
  repeat: boolean;
  new_development_since: boolean;
}

export interface ScoredAngle {
  rank: number;
  id: string;
  angle: string;
  source: string[];
  category: string | null;
  event_date: string | null;
  event_age_days: number | null;
  novelty_label: string | null;
  novelty_basis: string | null;
  decision: Decision;
  band: "strong" | "possible" | "hold" | "reject" | "incomplete";
  score: {
    raw: number;
    saturation_penalty: number;
    memory_penalty: number;
    final: number;
    max_possible: number;
    complete: boolean;
    missing_factors: string[];
    factors: Record<string, FactorScore>;
  };
  saturation: { basis: "measured" | "rating" | "unknown"; share: number | null; covering: number | null; sample_size: number | null; rating: number | null };
  velocity: { trend: string; growth_pct: number | null; basis: string | null; recent_videos: number | null };
  hard_rejections: Array<{ id: string; reason: string; because: string[] }>;
  unchecked_rules: string[];
  memory: MemoryMatch[];
  evidence_urls: string[];
  reasons: string[];
  warnings: string[];
  scout_score?: unknown;
}

export interface AnglesFile {
  topic: string;
  scored_at: string;
  reference_date: string;
  config: { file: string; version: number | null };
  inputs: { topics: string; knowledge_gap: string | null };
  coverage_sample: { sampled_at: string | null; videos: number | null; articles: number | null; queries: string[] } | null;
  memory: { dir: string; previous_videos: Array<{ run: string; date: string | null; topic: string; title: string }> };
  chosen: string | null;
  counts: Record<Decision, number>;
  angles: ScoredAngle[];
  warnings: string[];
}

// ---------- small helpers ----------

function readJson(file: string): { data?: any; error?: string } {
  if (!fs.existsSync(file)) return {};
  try {
    return { data: JSON.parse(fs.readFileSync(file, "utf8")) };
  } catch (e: any) {
    return { error: `${path.basename(file)} is not valid JSON: ${e?.message || e}` };
  }
}

function readText(file: string): string {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return "";
  }
}

function writeJsonAtomic(file: string, data: unknown) {
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n");
  fs.renameSync(tmp, file);
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : undefined);
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);

function expandHome(p: string): string {
  return p.startsWith("~") ? path.join(process.env.HOME || "", p.slice(1)) : p;
}

function parseDate(v: unknown): number | undefined {
  const s = str(v);
  if (!s) return undefined;
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const t = iso ? Date.UTC(+iso[1], +iso[2] - 1, +iso[3]) : Date.parse(s);
  return Number.isFinite(t) ? t : undefined;
}
const isoDay = (t: number | undefined) => (t === undefined ? null : new Date(t).toISOString().slice(0, 10));

/** Every URL in a value: strings that look like URLs, `url` / `urls` fields, nested one level into arrays. */
function urlsOf(v: any, depth = 0): string[] {
  if (!v || depth > 3) return [];
  if (typeof v === "string") return /^https?:\/\//i.test(v.trim()) ? [v.trim()] : [];
  if (Array.isArray(v)) return v.flatMap((x) => urlsOf(x, depth + 1));
  if (typeof v === "object") return [...urlsOf(v.url, depth + 1), ...urlsOf(v.urls, depth + 1), ...urlsOf(v.source_url, depth + 1)];
  return [];
}
const uniq = <T>(a: T[]) => [...new Set(a)];

/** Strings inside a value (for titles / hooks / variants whose exact shape varies between engine versions). */
function stringsOf(v: any, depth = 0): string[] {
  if (v == null || depth > 3) return [];
  if (typeof v === "string") return [v];
  if (Array.isArray(v)) return v.flatMap((x) => stringsOf(x, depth + 1));
  if (typeof v === "object") return Object.values(v).flatMap((x) => stringsOf(x, depth + 1));
  return [];
}

// ---------- text similarity (repeat-topic memory) ----------

const STOP = new Set(
  ("a an the and or but nor of to in on at for with from by as into onto about after before over under than then " +
    "is are was were be been being am it its it's this that these those there here their they them you your we our us i me my " +
    "he she his her him has have had do does did done not no yes all any more most much many so if up out off just now new " +
    "what why how who whom when where which while will would can could should may might must shall also only even still " +
    "vs versus video videos full explained explain everything know need get gets got one two first last big biggest " +
    "s t ll ve re d m").split(/\s+/),
);
const SYN: Record<string, string> = { jr: "junior", sr: "senior", rs: "rupee", rupees: "rupee", crore: "crore", cr: "crore", bn: "billion", mn: "million" };

function stem(w: string): string {
  if (SYN[w]) return SYN[w];
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us")) return w.slice(0, -1);
  return w;
}

export function tokens(text: string): Set<string> {
  const out = new Set<string>();
  const clean = String(text || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\*\*|\[[^\]]*\]/g, " ")
    .replace(/['’]s\b/g, "")
    .replace(/[^a-z0-9\u0900-\u097f]+/g, " ");
  for (const raw of clean.split(/\s+/)) {
    if (!raw || STOP.has(raw)) continue;
    if (raw.length < 2 && !/^\d$/.test(raw)) continue;
    const w = stem(raw);
    if (!STOP.has(w)) out.add(w);
  }
  return out;
}
const minus = (a: Set<string>, b: Set<string>) => new Set([...a].filter((x) => !b.has(x)));
const inter = (a: Set<string>, b: Set<string>) => [...a].filter((x) => b.has(x)).length;
/** |A∩B| / min(|A|,|B|) — 1.0 when one set sits inside the other. */
function overlap(a: Set<string>, b: Set<string>): number {
  const m = Math.min(a.size, b.size);
  return m ? inter(a, b) / m : 0;
}
/** Share of A's words that appear in B. */
function containment(a: Set<string>, b: Set<string>): number {
  return a.size ? inter(a, b) / a.size : 0;
}

interface PrevVideo {
  run: string;
  dateMs?: number;
  topic: string;
  title: string;
  texts: string[]; // angle-level texts: titles, hooks, thumbnail words, "original:", chosen angle
}

function parseScriptMd(text: string): { front: Record<string, string>; hook: string[]; headings: string[] } {
  const front: Record<string, string> = {};
  const hook: string[] = [];
  const headings: string[] = [];
  let body = text;
  const fm = text.match(/^---\s*\n([\s\S]*?)\n---\s*(\n|$)/);
  if (fm) {
    body = text.slice(fm[0].length);
    for (const line of fm[1].split("\n")) {
      const m = line.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
      if (!m) continue;
      let v = m[2].replace(/\s{2,}#.*$/, "").trim();
      v = v.replace(/^["']|["']$/g, "");
      if (v) front[m[1].toLowerCase()] = v;
    }
  }
  let section = "";
  for (const line of body.split("\n")) {
    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      section = h[2].trim().toUpperCase();
      if (!/^[A-Z0-9 _-]+$/.test(h[2].trim())) headings.push(h[2].trim());
      continue;
    }
    if (section === "HOOK") {
      const l = line.match(/^\s*\d+[.)]\s+(.*)$/);
      if (l) hook.push(l[1]);
    }
  }
  return { front, hook, headings };
}

function folderDate(name: string): number | undefined {
  const m = name.match(/(\d{4}-\d{2}-\d{2})$/);
  return m ? parseDate(m[1]) : undefined;
}

/** Previous Daily Brief videos: sibling run folders that hold a script.md, a brief.json or a rendered title. */
function previousVideos(videosDir: string, selfDir: string, cfg: ScoringConfig): PrevVideo[] {
  const skip = cfg.memory?.skip_prefixes ?? ["_", "."];
  let names: string[] = [];
  try {
    names = fs.readdirSync(videosDir);
  } catch {
    return [];
  }
  const self = path.resolve(selfDir);
  const out: PrevVideo[] = [];
  for (const name of names) {
    if (skip.some((p) => name.startsWith(p))) continue;
    const dir = path.join(videosDir, name);
    if (path.resolve(dir) === self) continue;
    try {
      if (!fs.statSync(dir).isDirectory()) continue;
    } catch {
      continue;
    }
    const scriptFile = path.join(dir, "script.md");
    const briefFile = path.join(dir, "brief.json");
    const titleFile = path.join(dir, "en", "title.txt");
    const hasScript = fs.existsSync(scriptFile);
    const brief = readJson(briefFile).data;
    const renderedTitle = readText(titleFile).trim();
    if (!hasScript && !brief && !renderedTitle) continue;

    const texts: string[] = [];
    let topic = "";
    let title = "";
    let dateMs = folderDate(name);
    if (hasScript) {
      const s = parseScriptMd(readText(scriptFile));
      topic = s.front.topic || topic;
      title = s.front.title || title;
      for (const k of ["title", "title_b", "title_c", "short_title", "thumb", "thumb_b", "thumb_c", "short_thumb", "original", "question"]) if (s.front[k]) texts.push(s.front[k]);
      texts.push(...s.hook, ...s.headings);
      if (dateMs === undefined) dateMs = fs.statSync(scriptFile).mtimeMs;
    }
    if (brief && typeof brief === "object") {
      topic = topic || str(brief.topic);
      title = title || str(brief.title);
      texts.push(str(brief.title), ...stringsOf(brief.titleVariants), ...stringsOf(brief.thumbText));
      for (const h of arr(brief.hook)) texts.push(typeof h === "string" ? h : str(h?.text));
      if (dateMs === undefined) dateMs = parseDate(brief.date) ?? fs.statSync(briefFile).mtimeMs;
    }
    if (renderedTitle) {
      texts.push(renderedTitle);
      title = title || renderedTitle;
    }
    // The angle a previous run chose (angles.json written by this scorer).
    const prevAngles = readJson(path.join(dir, "angles.json")).data;
    if (prevAngles?.chosen) {
      const ch = arr(prevAngles.angles).find((a: any) => a?.id === prevAngles.chosen);
      if (ch?.angle) texts.push(str(ch.angle));
    }
    out.push({ run: name, dateMs, topic: topic || name, title, texts: texts.filter(Boolean) });
  }
  return out;
}

// ---------- rules as data ----------

function getSignal(sig: Record<string, any>, p: string): unknown {
  let cur: any = sig;
  for (const k of p.split(".")) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = cur[k];
  }
  return cur;
}

function cmp(op: string, v: unknown, want: unknown): boolean {
  const norm = (x: unknown) => (typeof x === "string" ? x.toUpperCase() : x);
  switch (op) {
    case "==":
      return norm(v) === norm(want);
    case "!=":
      return norm(v) !== norm(want);
    case "<":
      return typeof v === "number" && typeof want === "number" && v < want;
    case "<=":
      return typeof v === "number" && typeof want === "number" && v <= want;
    case ">":
      return typeof v === "number" && typeof want === "number" && v > want;
    case ">=":
      return typeof v === "number" && typeof want === "number" && v >= want;
    case "in":
      return Array.isArray(want) && want.map(norm).includes(norm(v));
    case "not_in":
      return Array.isArray(want) && !want.map(norm).includes(norm(v));
    default:
      return false;
  }
}

/** A missing signal never fires a rule (missing data is reported as unchecked, not as a rejection). */
function evalCond(c: Cond, sig: Record<string, any>): { hit: boolean; unknown: boolean; why: string[] } {
  const parts: Array<{ hit: boolean; unknown: boolean; why: string[] }> = [];
  let anyRes: { hit: boolean; unknown: boolean; why: string[] } | undefined;
  let allRes: { hit: boolean; unknown: boolean; why: string[] } | undefined;
  if (c.any) {
    const rs = c.any.map((x) => evalCond(x, sig));
    anyRes = { hit: rs.some((r) => r.hit), unknown: rs.every((r) => r.unknown), why: rs.filter((r) => r.hit).flatMap((r) => r.why) };
    parts.push(anyRes);
  }
  if (c.all) {
    const rs = c.all.map((x) => evalCond(x, sig));
    allRes = { hit: rs.every((r) => r.hit), unknown: rs.some((r) => r.unknown), why: rs.every((r) => r.hit) ? rs.flatMap((r) => r.why) : [] };
    parts.push(allRes);
  }
  if (c.signal) {
    const v = getSignal(sig, c.signal);
    if (v === undefined || v === null) return { hit: false, unknown: true, why: [] };
    const hit = cmp(c.op || "==", v, c.value);
    return { hit, unknown: false, why: hit ? [`${c.signal} ${c.op || "=="} ${JSON.stringify(c.value)} (is ${JSON.stringify(v)})`] : [] };
  }
  if (!parts.length) return { hit: false, unknown: true, why: [] };
  return { hit: parts.every((p) => p.hit), unknown: parts.some((p) => p.unknown && !p.hit), why: parts.flatMap((p) => p.why) };
}

// ---------- the scorer ----------

export function loadScoringConfig(file = SCORING_CONFIG): ScoringConfig {
  const { data, error } = readJson(file);
  if (error) throw new Error(error);
  if (!data) throw new Error(`scoring config not found: ${file}`);
  if (!data.factors || typeof data.factors !== "object") throw new Error(`${file}: "factors" missing`);
  return data as ScoringConfig;
}

const normText = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const normLabel = (v: unknown): string | undefined => {
  const s = str(v).toUpperCase().replace(/[^A-Z]/g, "");
  if (!s) return undefined;
  return s === "RUMOR" ? "RUMOUR" : s === "UNDERREPORT" || s === "UNDERREPORTED" ? "UNDERREPORTED" : s;
};
const labelOf = (x: any) => normLabel(x?.label ?? x?.status ?? x?.novelty_label);

interface Candidate {
  id: string;
  a: any; // merged angle record
  source: string[];
  index: number;
}

/** topics.json angles, each merged with its knowledge-gap.json entry (by id, else by identical text); new KG angles appended. */
function mergeCandidates(topics: any, kg: any): Candidate[] {
  const out: Candidate[] = [];
  arr(topics?.angles).forEach((a: any, i: number) => {
    if (!a || typeof a !== "object") return;
    const id = str(a.id) || str(a.angle_id) || `a${i + 1}`;
    out.push({ id, a: { ...a, id }, source: ["topics.json"], index: i });
  });
  arr(kg?.angles).forEach((k: any, i: number) => {
    if (!k || typeof k !== "object") return;
    const kid = str(k.angle_id) || str(k.id);
    const ktext = normText(str(k.angle));
    const hit = out.find((c) => (kid && c.id === kid) || (ktext && normText(str(c.a.angle)) === ktext));
    if (hit) {
      const merged: any = { ...hit.a };
      for (const [key, val] of Object.entries(k)) {
        if (val === undefined || val === null || key === "id" || key === "angle_id") continue;
        if (key === "ratings" && typeof val === "object" && typeof merged.ratings === "object") merged.ratings = { ...merged.ratings, ...(val as object) };
        else if (key === "evidence" && Array.isArray(val)) merged.evidence = [...arr(merged.evidence), ...val];
        else if (key === "angle" && merged.angle) continue;
        else merged[key] = val;
      }
      hit.a = merged;
      hit.source.push("knowledge-gap.json");
    } else {
      const id = kid || `kg${i + 1}`;
      out.push({ id, a: { ...k, id }, source: ["knowledge-gap.json"], index: 1000 + i });
    }
  });
  return out;
}

function resolveRatings(a: any, cfg: ScoringConfig, warnings: string[]): { ratings: Record<string, { v: number; why?: string }>; saturation?: { v: number; why?: string } } {
  const min = cfg.rating_scale?.min ?? 0;
  const max = cfg.rating_scale?.max ?? 10;
  const src: Record<string, unknown> = { ...(typeof a.ratings === "object" && a.ratings ? a.ratings : {}) };
  const lookup = new Map<string, string>();
  for (const [k, f] of Object.entries(cfg.factors)) {
    lookup.set(k, k);
    for (const al of f.aliases ?? []) lookup.set(al, k);
  }
  lookup.set("saturation", "saturation");
  const read = (key: string, v: unknown): { v: number; why?: string } | undefined => {
    const raw = typeof v === "object" && v ? (v as any).score ?? (v as any).rating ?? (v as any).value : v;
    const why = typeof v === "object" && v ? str((v as any).why) || str((v as any).justification) || str((v as any).reason) : "";
    const n = num(raw);
    if (n === undefined) {
      if (raw !== undefined && raw !== null) warnings.push(`rating "${key}" is not a number (${JSON.stringify(raw)}): ignored`);
      return undefined;
    }
    if (n < min || n > max) {
      warnings.push(`rating "${key}" = ${n} is outside ${min}-${max}: ignored (rate 0-10, do not rescale)`);
      return undefined;
    }
    if (!why) warnings.push(`rating "${key}" has no one-line why`);
    return { v: n, why: why || undefined };
  };
  const ratings: Record<string, { v: number; why?: string }> = {};
  let saturation: { v: number; why?: string } | undefined;
  for (const [k, v] of Object.entries(src)) {
    const key = lookup.get(k.toLowerCase());
    if (!key) {
      warnings.push(`unknown rating "${k}" ignored`);
      continue;
    }
    const r = read(k, v);
    if (!r) continue;
    if (key === "saturation") saturation = r;
    else ratings[key] = r;
  }
  if (!saturation && a.saturation !== undefined) saturation = read("saturation", a.saturation);
  return { ratings, saturation };
}

interface Computed {
  file: AnglesFile;
  errors: string[];
}

function computeAngles(runDir: string, cfg: ScoringConfig): Computed {
  const run = path.resolve(expandHome(runDir));
  const topicsFile = path.join(run, "topics.json");
  const kgFile = path.join(run, "knowledge-gap.json");
  const errors: string[] = [];
  const top = readJson(topicsFile);
  const kgr = readJson(kgFile);
  if (top.error) errors.push(top.error);
  if (kgr.error) errors.push(kgr.error);
  const topics = top.data;
  const kg = kgr.data;
  if (!topics && !kg) errors.push(`no topics.json (or knowledge-gap.json) in ${run}`);
  const globalWarnings: string[] = [];
  if (topics && !kg) globalWarnings.push("no knowledge-gap.json: novelty, saturation and payoff are unverified; run the knowledge-gap agent before producing");

  const topicName = str(topics?.topic) || str(kg?.topic) || path.basename(run);
  const refMs = parseDate(kg?.checked_at) ?? parseDate(topics?.checked_at) ?? Date.now();
  const factors = Object.entries(cfg.factors);
  const sumW = factors.reduce((s, [, f]) => s + (num(f.weight) ?? 0), 0) || 100;
  if (Math.abs(sumW - 100) > 0.01) globalWarnings.push(`factor weights add up to ${sumW}, not 100: points are scaled to 100`);
  const scaleMax = cfg.rating_scale?.max ?? 10;
  const labels = new Set((cfg.novelty_labels ?? []).map((l) => l.toUpperCase()));
  const cats = cfg.categories ?? {};
  const mem = cfg.memory ?? {};
  // a work dir (~/.cache/dailybrief/<run>, news plan §13) stands for its run folder in ~/Videos
  const RF = require("./runfolder.js") as typeof import("./runfolder.js");
  const ownerRun = (RF.isWorkDir(run) && RF.ownerOf(run)) || run;
  const videosDir = mem.videos_dir ? path.resolve(expandHome(mem.videos_dir)) : path.dirname(ownerRun);
  const prevs = previousVideos(videosDir, ownerRun, cfg);
  const topicTok = tokens(topicName);

  // Coverage sample summary (knowledge-gap.json).
  const cs = kg?.coverage_sample;
  const sampleVideos = cs ? num(cs?.sample_size?.videos) ?? (Array.isArray(cs.videos) ? cs.videos.length : undefined) : undefined;
  const sampleArticles = cs ? num(cs?.sample_size?.articles) ?? (Array.isArray(cs.articles) ? cs.articles.length : undefined) : undefined;
  if (kg && !cs) globalWarnings.push("knowledge-gap.json has no coverage_sample: KNOWN / UNDERREPORTED labels have no recorded basis");
  else if (cs && (sampleVideos ?? 0) + (sampleArticles ?? 0) < 8) globalWarnings.push(`coverage sample is small (${(sampleVideos ?? 0) + (sampleArticles ?? 0)} items): say "less prominent in the sample reviewed", never "not covered anywhere"`);

  const scored: ScoredAngle[] = [];
  for (const c of mergeCandidates(topics, kg)) {
    const a = c.a;
    const warnings: string[] = [];
    const reasons: string[] = [];
    const angleText = str(a.angle) || str(a.premise) || str(a.title);
    if (!angleText) warnings.push("angle has no text");

    // Novelty label + basis.
    const label = normLabel(a.novelty_label ?? a.label ?? a.novelty);
    if (label && labels.size && !labels.has(label)) warnings.push(`novelty label "${label}" is not one of ${[...labels].join(", ")}`);
    if (!label) warnings.push("no novelty label (NEW / UNDERREPORTED / CONTEXT / KNOWN / RUMOUR / CONTRADICTED / OUTDATED / OPINION)");
    const basis = str(a.novelty_basis) || null;
    if (label && (label === "UNDERREPORTED" || label === "KNOWN") && !basis) warnings.push(`${label} needs a novelty_basis naming the coverage sample used`);

    // Category.
    const category = str(a.category) || str(topics?.category) || null;
    if (!category) warnings.push("no category");
    else if (Object.keys(cats).length && !(category in cats)) warnings.push(`category "${category}" is not in scoring.json categories`);
    else if (category === "other") warnings.push('category "other": needs a strong audience-fit reason');

    // Dates.
    const eventMs = parseDate(a.event_date);
    const eventAge = eventMs === undefined ? undefined : Math.floor((refMs - eventMs) / DAY);
    if (!a.event_date) warnings.push("no event_date (the day the development first became public)");
    else if (eventMs === undefined) warnings.push(`event_date "${a.event_date}" is not a date`);

    // Evidence.
    const newInfo = Array.isArray(a.new_info) ? a.new_info : Array.isArray(a.new_information) ? a.new_information : undefined;
    const central = a.central_claim && typeof a.central_claim === "object" ? a.central_claim : typeof a.central_claim === "string" ? { claim: a.central_claim } : undefined;
    const evidenceUrls = uniq([...urlsOf(a.evidence), ...urlsOf(a.evidence_urls), ...urlsOf(central), ...urlsOf(newInfo)]);
    const demandUrls = uniq(urlsOf(a.demand));

    let hasNewInfo: boolean | undefined;
    if (newInfo) {
      const good = newInfo.filter((x: any) => ["NEW", "UNDERREPORTED"].includes(labelOf(x) || ""));
      const sourced = good.filter((x: any) => urlsOf(x).length > 0);
      if (good.length > sourced.length) warnings.push(`${good.length - sourced.length} NEW/UNDERREPORTED item(s) without a URL were not counted`);
      hasNewInfo = sourced.length > 0;
    } else if (label) {
      hasNewInfo = (label === "NEW" || label === "UNDERREPORTED") && evidenceUrls.length > 0;
      if ((label === "NEW" || label === "UNDERREPORTED") && !evidenceUrls.length) warnings.push(`labelled ${label} but no evidence URL`);
    }

    const cStatus = str(central?.status).toLowerCase();
    let rumourOnly: boolean | undefined;
    if (["rumour", "rumor", "speculation", "speculative"].includes(cStatus)) rumourOnly = true;
    else if (newInfo && newInfo.length && newInfo.every((x: any) => labelOf(x) === "RUMOUR")) rumourOnly = true;
    else if (cStatus || newInfo) rumourOnly = false;

    let verifiable: boolean | undefined;
    if (typeof central?.verifiable === "boolean") verifiable = central.verifiable;
    else if (["confirmed", "verified", "reported", "official"].includes(cStatus)) verifiable = urlsOf(central).length > 0 || evidenceUrls.length > 0;
    else if (["unverified", "unverifiable", "contradicted", "rumour", "rumor", "speculation", "speculative", "unknown"].includes(cStatus)) verifiable = false;

    const hasPayoff = typeof a.has_payoff === "boolean" ? a.has_payoff : "payoff" in a ? str(a.payoff).length > 0 : undefined;
    const fitsRuntime = typeof a.fits_runtime === "boolean" ? a.fits_runtime : undefined;

    // Ratings (agent-supplied, 0-10) and the timeliness cap for stale events.
    const { ratings, saturation: satRating } = resolveRatings(a, cfg, warnings);
    const stale = cfg.timeliness?.stale_after_days ?? 30;
    const cap = cfg.timeliness?.stale_rating_cap ?? 3;
    const factorOut: Record<string, FactorScore> = {};
    const missing: string[] = [];
    let raw = 0;
    let maxPossible = 0;
    for (const [k, f] of factors) {
      const w = num(f.weight) ?? 0;
      const r = ratings[k];
      const fs_: FactorScore = { label: f.label || k, weight: w, rating: r ? r.v : null, points: 0, why: r?.why };
      if (r && k === "timeliness" && eventAge !== undefined && eventAge > stale && hasNewInfo !== true && r.v > cap) {
        fs_.capped_from = r.v;
        fs_.rating = cap;
        reasons.push(`timeliness capped ${r.v}→${cap}: the event is ${eventAge} days old with no new information`);
      }
      if (fs_.rating === null) {
        missing.push(k);
        maxPossible += (w * 100) / sumW;
      } else {
        fs_.points = r1(((w * fs_.rating) / scaleMax) * (100 / sumW));
        raw += fs_.points;
        maxPossible += fs_.points;
      }
      factorOut[k] = fs_;
    }
    raw = r1(raw);
    if (missing.length) warnings.push(`no rating for: ${missing.join(", ")} (scored 0; not invented)`);

    // Saturation penalty.
    const maxPen = cfg.saturation?.max_penalty ?? 20;
    const minSample = cfg.saturation?.min_sample_for_share ?? 5;
    const cov = a.coverage && typeof a.coverage === "object" ? a.coverage : undefined;
    const covering = num(cov?.covering ?? cov?.seen_in ?? cov?.covered_in);
    const sampleSize = num(cov?.sample_size ?? cov?.of ?? cov?.sample);
    let share: number | undefined;
    if (covering !== undefined && sampleSize !== undefined && sampleSize > 0) {
      if (sampleSize >= minSample) share = Math.min(1, covering / sampleSize);
      else warnings.push(`coverage sample of ${sampleSize} is below ${minSample}: share not used`);
    }
    let satPenalty = 0;
    let satBasis: "measured" | "rating" | "unknown" = "unknown";
    if (share !== undefined) {
      satPenalty = r1(maxPen * share);
      satBasis = "measured";
      reasons.push(`saturation −${satPenalty}: ${covering} of ${sampleSize} sampled items already make this point`);
    } else if (satRating) {
      satPenalty = r1((maxPen * satRating.v) / scaleMax);
      satBasis = "rating";
      reasons.push(`saturation −${satPenalty}: rated ${satRating.v}/10${satRating.why ? ` (${satRating.why})` : ""}`);
    } else warnings.push("saturation unknown (no coverage share or saturation rating): no penalty taken");

    // Velocity (reported, not scored): growth only from two comparable observations.
    const vel = a.velocity && typeof a.velocity === "object" ? a.velocity : {};
    const now_ = num(vel.interest_now ?? vel.current);
    const prev_ = num(vel.interest_prev ?? vel.previous);
    let growth: number | null = null;
    let trend = str(vel.trend).toLowerCase();
    if (now_ !== undefined && prev_ !== undefined && prev_ > 0) {
      growth = Math.round(((now_ - prev_) / prev_) * 100);
      if (!trend) trend = growth >= (cfg.velocity?.rising_pct ?? 15) ? "rising" : growth <= (cfg.velocity?.declining_pct ?? -15) ? "declining" : "steady";
    }
    if (!["rising", "steady", "declining", "uncertain", "unknown"].includes(trend)) trend = "unknown";
    const velBasis = [str(vel.interest_source ?? vel.source), str(vel.interest_range ?? vel.range)].filter(Boolean).join(", ") || null;
    const recentVideos = num(vel.recent_videos) ?? null;
    if (trend === "declining" && (ratings.timeliness?.v ?? 0) >= 8) warnings.push("timeliness rated high while interest is declining");

    // Repeat-topic memory.
    const matches: MemoryMatch[] = [];
    const candTexts = [angleText, str(a.hook), str(a.viewer_question), str(central?.claim), str(a.proposed_title)].filter(Boolean);
    const candAll = tokens(candTexts.join(" "));
    for (const p of prevs) {
      const pTopic = tokens(p.topic);
      const subj = Math.max(overlap(topicTok, pTopic), containment(pTopic, candAll));
      if (subj < (mem.subject_match ?? 0.6)) continue;
      const excl = new Set([...topicTok, ...pTopic]);
      const P = minus(tokens(p.texts.join(" ")), excl);
      let angSim = 0;
      for (const t of candTexts) {
        const A = minus(tokens(t), excl);
        if (A.size < (mem.min_angle_words ?? 3)) continue;
        angSim = Math.max(angSim, containment(A, P));
      }
      const daysAgo = p.dateMs === undefined ? null : Math.floor((refMs - p.dateMs) / DAY);
      const newDev = hasNewInfo === true && eventMs !== undefined && p.dateMs !== undefined && eventMs > p.dateMs;
      matches.push({
        run: p.run,
        date: isoDay(p.dateMs),
        days_ago: daysAgo,
        topic: p.topic,
        title: p.title,
        subject_similarity: r2(subj),
        angle_similarity: r2(angSim),
        repeat: angSim >= (mem.angle_repeat ?? 0.5),
        new_development_since: newDev,
      });
    }
    matches.sort((x, y) => y.angle_similarity - x.angle_similarity || (x.days_ago ?? 1e9) - (y.days_ago ?? 1e9));
    let memPenalty = 0;
    let repeatNoNew: boolean | undefined = prevs.length || matches.length ? false : undefined;
    for (const m of matches) {
      if (m.repeat && !m.new_development_since) {
        repeatNoNew = true;
        memPenalty = Math.max(memPenalty, mem.repeat_penalty ?? 15);
        reasons.push(`repeats previous video ${m.run} (${m.date ?? "date unknown"}: "${m.title}"), angle overlap ${m.angle_similarity}, no new development since`);
      } else if (m.repeat) {
        memPenalty = Math.max(memPenalty, mem.follow_up_penalty ?? 5);
        reasons.push(`follow-up to ${m.run} ("${m.title}"): allowed, the development is newer than that video`);
      } else if (m.new_development_since) {
        reasons.push(`same subject as ${m.run} ("${m.title}"), but a different angle on a development newer than that video: no penalty`);
      } else if (m.days_ago !== null && m.days_ago <= (mem.recent_days ?? 45)) {
        memPenalty = Math.max(memPenalty, mem.same_subject_recent_penalty ?? 5);
        reasons.push(`same subject as ${m.run} ${m.days_ago} days ago ("${m.title}"), different angle (overlap ${m.angle_similarity}) but nothing newer than that video`);
      }
    }

    // Does the angle restate what the sampled videos already cover?
    for (const cov_ of arr(a.covered_by_others).map((x: any) => (typeof x === "string" ? x : str(x?.claim) || str(x?.title)))) {
      const A = minus(tokens(angleText), topicTok);
      if (A.size >= (mem.min_angle_words ?? 3) && containment(A, minus(tokens(cov_), topicTok)) >= (mem.angle_repeat ?? 0.5)) {
        warnings.push(`the angle resembles what others already cover: "${cov_}"`);
      }
    }

    // Hard rejection rules (data in scoring.json).
    const signals: Record<string, any> = {
      novelty_label: label,
      coverage_share: share,
      saturation_rating: satRating?.v,
      has_new_info: hasNewInfo,
      rumour_only: rumourOnly,
      central_claim_verifiable: verifiable,
      central_claim_status: cStatus || undefined,
      has_payoff: hasPayoff,
      fits_runtime: fitsRuntime,
      event_age_days: eventAge,
      category: category ?? undefined,
      evidence_urls: evidenceUrls.length,
      repeat_without_new_development: repeatNoNew,
      ratings: Object.fromEntries(Object.entries(factorOut).filter(([, f]) => f.rating !== null).map(([k, f]) => [k, f.rating])),
    };
    const rejections: Array<{ id: string; reason: string; because: string[] }> = [];
    const unchecked: string[] = [];
    for (const rule of cfg.hard_rejections ?? []) {
      if (rule.enabled === false) continue;
      const r = evalCond(rule, signals);
      if (r.hit) rejections.push({ id: rule.id, reason: rule.reason, because: r.why });
      else if (r.unknown) unchecked.push(rule.id);
    }

    const final = Math.max(0, r1(raw - satPenalty - memPenalty));
    const maxFinal = Math.max(0, r1(maxPossible - satPenalty - memPenalty));
    const th = cfg.thresholds ?? {};
    const tProduce = th.produce ?? 80;
    const tResearch = th.research ?? 65;
    const tHold = th.hold ?? 50;
    let band: ScoredAngle["band"] = final >= tProduce ? "strong" : final >= tResearch ? "possible" : final >= tHold ? "hold" : "reject";
    let decision: Decision;
    const head: string[] = [];
    const gates = cfg.produce_gates ?? {};
    if (rejections.length) {
      decision = "reject";
      head.push(...rejections.map((rj) => `REJECT ${rj.id}: ${rj.reason}${rj.because.length ? ` [${rj.because.join("; ")}]` : ""}`));
    } else if (missing.length && (gates.require_all_factors ?? true)) {
      band = "incomplete";
      if (maxFinal < tHold) {
        decision = "reject";
        head.push(`reject: even full marks on the unrated factors (${missing.join(", ")}) reach only ${maxFinal} (< ${tHold})`);
      } else {
        decision = "research";
        head.push(`research: ${missing.length} factor(s) unrated (${missing.join(", ")}); partial score ${final}, at most ${maxFinal}`);
      }
    } else if (band === "strong") {
      const fails: string[] = [];
      for (const [k, minR] of Object.entries(gates.min_rating ?? {})) {
        const got = factorOut[k]?.rating;
        if (got === null || got === undefined || got < minR) fails.push(`${k} ${got ?? "unrated"} < ${minR}`);
      }
      const minUrls = gates.min_evidence_urls ?? 2;
      if (evidenceUrls.length < minUrls) fails.push(`${evidenceUrls.length} evidence URL(s) < ${minUrls}`);
      if (!kg) fails.push("no knowledge-gap.json (novelty unverified)");
      if (hasNewInfo !== true) fails.push("no sourced NEW/UNDERREPORTED information recorded");
      if (fails.length) {
        decision = "research";
        head.push(`research: score ${final} is strong but produce gates fail (${fails.join("; ")})`);
      } else {
        decision = "produce";
        head.push(`produce: score ${final} ≥ ${tProduce} and the gates pass`);
      }
    } else if (band === "possible") {
      decision = "research";
      head.push(`research: score ${final} is ${tResearch}-${tProduce - 1}; investigate the angle further or propose a better one`);
    } else if (band === "hold") {
      decision = th.hold_decision === "research" ? "research" : "reject";
      head.push(`${decision}: score ${final} is in the hold band (${tHold}-${tResearch - 1}); only proceed if a distinctive evidence-backed angle emerges`);
    } else {
      decision = "reject";
      head.push(`reject: score ${final} < ${tHold}`);
    }
    reasons.unshift(...head, `score ${final} = raw ${raw} − saturation ${satPenalty} − repeat ${memPenalty}`);
    if (label) reasons.push(`novelty ${label}${basis ? `: ${basis}` : ""}`);
    if (trend !== "unknown" || growth !== null) reasons.push(`interest ${trend}${growth !== null ? ` (${growth > 0 ? "+" : ""}${growth}%${velBasis ? `, ${velBasis}` : ""})` : ""}`);

    scored.push({
      rank: 0,
      id: c.id,
      angle: angleText,
      source: c.source,
      category,
      event_date: str(a.event_date) || null,
      event_age_days: eventAge ?? null,
      novelty_label: label ?? null,
      novelty_basis: basis,
      decision,
      band,
      score: { raw, saturation_penalty: satPenalty, memory_penalty: memPenalty, final, max_possible: maxFinal, complete: missing.length === 0, missing_factors: missing, factors: factorOut },
      saturation: { basis: satBasis, share: share === undefined ? null : r2(share), covering: covering ?? null, sample_size: sampleSize ?? null, rating: satRating?.v ?? null },
      velocity: { trend, growth_pct: growth, basis: velBasis, recent_videos: recentVideos },
      hard_rejections: rejections,
      unchecked_rules: unchecked,
      memory: matches,
      evidence_urls: evidenceUrls.length ? evidenceUrls : demandUrls,
      reasons,
      warnings,
      ...(a.score !== undefined ? { scout_score: a.score } : {}),
      _index: c.index,
    } as ScoredAngle & { _index: number });
  }

  const order: Record<Decision, number> = { produce: 0, research: 1, reject: 2 };
  scored.sort((x: any, y: any) => order[x.decision as Decision] - order[y.decision as Decision] || y.score.final - x.score.final || y.score.raw - x.score.raw || x._index - y._index);
  scored.forEach((s: any, i) => {
    s.rank = i + 1;
    delete s._index;
  });
  const counts: Record<Decision, number> = { produce: 0, research: 0, reject: 0 };
  for (const s of scored) counts[s.decision]++;
  if (!scored.length && !errors.length) errors.push("no angles in topics.json / knowledge-gap.json");

  const file: AnglesFile = {
    topic: topicName,
    scored_at: new Date().toISOString(),
    reference_date: new Date(refMs).toISOString().slice(0, 10),
    config: { file: path.relative(path.dirname(ENGINE_ROOT), SCORING_CONFIG), version: cfg.version ?? null },
    inputs: { topics: topics ? "topics.json" : "(missing)", knowledge_gap: kg ? "knowledge-gap.json" : null },
    coverage_sample: cs
      ? { sampled_at: str(cs.sampled_at) || str(kg?.checked_at) || null, videos: sampleVideos ?? null, articles: sampleArticles ?? null, queries: arr(cs.queries).map(String) }
      : null,
    memory: { dir: videosDir, previous_videos: prevs.map((p) => ({ run: p.run, date: isoDay(p.dateMs), topic: p.topic, title: p.title })) },
    chosen: scored.find((s) => s.decision === "produce")?.id ?? null,
    counts,
    angles: scored,
    warnings: globalWarnings,
  };
  return { file, errors };
}

/**
 * Score RUN's angles and write RUN/angles.json (atomic). `ok` is the step-1c gate: true only when the file was
 * written and an angle reached "produce" (it is then `chosen`). The summary says why when it is false.
 */
export function scoreAngles(runDir: string): { ok: boolean; file: string; summary: string } {
  const run = path.resolve(expandHome(runDir));
  const out = path.join(run, "angles.json");
  let cfg: ScoringConfig;
  try {
    cfg = loadScoringConfig();
  } catch (e: any) {
    return { ok: false, file: out, summary: `score-angles: ${e?.message || e}` };
  }
  const { file, errors } = computeAngles(run, cfg);
  if (errors.length && !file.angles.length) return { ok: false, file: out, summary: `score-angles: ${errors.join("; ")}` };
  try {
    writeJsonAtomic(out, file);
  } catch (e: any) {
    return { ok: false, file: out, summary: `score-angles: could not write ${out}: ${e?.message || e}` };
  }
  const lines = [
    `score-angles ${path.basename(run)}: ${file.angles.length} angle(s) — ${file.counts.produce} produce, ${file.counts.research} research, ${file.counts.reject} reject`,
  ];
  for (const s of file.angles) {
    lines.push(
      `  ${s.rank}. [${s.decision.toUpperCase()}] ${s.id} ${s.score.final} (raw ${s.score.raw} − sat ${s.score.saturation_penalty} − repeat ${s.score.memory_penalty})${s.novelty_label ? ` ${s.novelty_label}` : ""}: ${s.angle.slice(0, 90)}`,
    );
    lines.push(`     ${s.reasons[0]}`);
  }
  for (const w of [...errors, ...file.warnings]) lines.push(`  ! ${w}`);
  lines.push(file.chosen ? `  chosen: ${file.chosen}` : "  no angle reached produce: research further or find a better angle before step 2");
  lines.push(`  → ${out}`);
  return { ok: !!file.chosen, file: out, summary: lines.join("\n") };
}

/**
 * Editorial desk: the best candidate angles across recent runs in videosDir (e.g. ~/Videos), as markdown.
 * Uses each run's angles.json when it is newer than its inputs, otherwise scores in memory (writes nothing).
 */
export function editorialDesk(videosDir: string): string {
  const dir = path.resolve(expandHome(videosDir));
  let cfg: ScoringConfig;
  try {
    cfg = loadScoringConfig();
  } catch (e: any) {
    return `# Editorial desk\n\nCannot load scoring config: ${e?.message || e}\n`;
  }
  const skip = cfg.memory?.skip_prefixes ?? ["_", "."];
  const recentDays = cfg.memory?.recent_days ?? 45;
  let names: string[] = [];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return `# Editorial desk\n\nNo such folder: ${dir}\n`;
  }
  const mtime = (f: string) => (fs.existsSync(f) ? fs.statSync(f).mtimeMs : 0);
  const runs = names
    .filter((n) => !skip.some((p) => n.startsWith(p)))
    .map((n) => path.join(dir, n))
    .filter((d) => {
      try {
        return fs.statSync(d).isDirectory() && (fs.existsSync(path.join(d, "topics.json")) || fs.existsSync(path.join(d, "knowledge-gap.json")) || fs.existsSync(path.join(d, "angles.json")));
      } catch {
        return false;
      }
    })
    .map((d) => ({ d, t: folderDate(path.basename(d)) ?? Math.max(mtime(path.join(d, "topics.json")), mtime(path.join(d, "angles.json"))) }))
    .filter((r) => Date.now() - r.t <= recentDays * DAY)
    .sort((x, y) => y.t - x.t);

  type Row = { run: string; s: ScoredAngle };
  const rows: Row[] = [];
  const notes: string[] = [];
  for (const { d } of runs) {
    const anglesFile = path.join(d, "angles.json");
    const inputsT = Math.max(mtime(path.join(d, "topics.json")), mtime(path.join(d, "knowledge-gap.json")));
    let data: AnglesFile | undefined;
    if (fs.existsSync(anglesFile) && mtime(anglesFile) >= inputsT) data = readJson(anglesFile).data;
    if (!data) {
      const { file, errors } = computeAngles(d, cfg);
      if (errors.length) notes.push(`${path.basename(d)}: ${errors.join("; ")}`);
      data = file;
    }
    for (const s of arr(data?.angles).slice(0, 3)) rows.push({ run: path.basename(d), s });
  }
  const esc = (t: string) => String(t || "").replace(/\|/g, "\\|").replace(/\n/g, " ");
  const table = (list: Row[]) =>
    list.length
      ? [
          "| Run | Angle | Final (raw − sat − repeat) | Label | Category | Why |",
          "| --- | --- | --- | --- | --- | --- |",
          ...list.map(
            ({ run, s }) =>
              `| ${esc(run)} | ${esc(s.angle.slice(0, 100))} | ${s.score.final} (${s.score.raw} − ${s.score.saturation_penalty} − ${s.score.memory_penalty}) | ${s.novelty_label ?? "—"} | ${s.category ?? "—"} | ${esc((s.reasons[0] || "").slice(0, 160))} |`,
          ),
        ].join("\n")
      : "_none_";
  const by = (d: Decision) => rows.filter((r) => r.s.decision === d).sort((x, y) => y.s.score.final - x.s.score.final);
  return [
    `# Editorial desk — ${new Date().toISOString().slice(0, 10)}`,
    "",
    `${runs.length} run(s) from the last ${recentDays} days in ${dir}; top 3 angles each. Scores are editorial heuristics (config/scoring.json), not predictions.`,
    "",
    "## Ready to produce",
    "",
    table(by("produce")),
    "",
    "## Worth more research",
    "",
    table(by("research")),
    "",
    "## Rejected",
    "",
    table(by("reject")),
    ...(notes.length ? ["", "## Notes", "", ...notes.map((n) => `- ${n}`)] : []),
    "",
  ].join("\n");
}
