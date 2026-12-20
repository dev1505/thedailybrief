import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { spawnSync } from "child_process";
import type { Brief } from "../brief.js";
import type { Timeline } from "../schedule.js";
import { readJson } from "../packaging.js";
import { writeJsonAtomic, writeTextAtomic } from "../runstate.js";
import { ENGINE_ROOT, FFMPEG } from "../util.js";
import { kidsHome, libraryCheck, loadBank as loadThemes, loadPhonics } from "./bank.js";
import type { BankItem, BankTheme, HistoryEntry, KidsMeta, PhonicsLetter } from "./types.js";

/**
 * Kids QA (plan: "New QA checks"): facts, variety, pace, kids quality, audio pauses, screen.
 * Every check returns a CheckResult; `runKidsChecks` runs them for every edition of a run and writes
 * qa/kids-qa.json + qa/kids-qa.md. The verdict is the worst level (FAIL > REVIEW > WARN > PASS; SKIPPED never wins).
 * Nothing here changes a file except the QA report and _history.json.
 */

export type KBrief = Partial<Brief> & { kids?: KidsMeta; [k: string]: any };
export type Level = "PASS" | "WARN" | "FAIL" | "REVIEW" | "SKIPPED";
export interface CheckResult {
  id: string;
  level: Level;
  message: string;
  details: string[];
  [k: string]: any;
}

const RANK: Record<Level, number> = { SKIPPED: -1, PASS: 0, WARN: 1, REVIEW: 2, FAIL: 3 };
export const worst = (levels: Level[]): Level => levels.reduce<Level>((a, b) => (RANK[b] > RANK[a] ? b : a), "PASS");

function result(id: string, details: Array<{ level: Level; text: string }>, okMessage: string): CheckResult {
  const level = worst(details.map((d) => d.level));
  return { id, level, message: details.length ? details.filter((d) => d.level === level).length + " " + level + " finding(s)" : okMessage, details: details.map((d) => `${d.level}: ${d.text}`) };
}

/* ---------------- history ---------------- */

export { kidsHome };
const historyFile = () => path.join(kidsHome(), "_history.json");

export function loadHistory(): HistoryEntry[] {
  const h = readJson<HistoryEntry[]>(historyFile());
  return Array.isArray(h) ? h : [];
}
/** Adds an entry; an entry with the same id is replaced (a rebuilt episode never counts against itself). */
export function appendHistory(e: HistoryEntry): void {
  const all = loadHistory().filter((x) => x.id !== e.id);
  all.push(e);
  writeJsonAtomic(historyFile(), all);
}

/* ---------------- brief helpers ---------------- */

export interface FlatLine {
  id: string;
  text: string;
  say?: string;
  cue?: string;
  pause?: number;
  part: "hook" | "section" | "outro";
}

export function flatLines(b: KBrief): FlatLine[] {
  const out: FlatLine[] = [];
  const add = (l: any, part: FlatLine["part"]) => l && out.push({ id: String(l.id), text: String(l.text ?? ""), say: l.say, cue: l.cue, pause: l.pause, part });
  (b.hook || []).forEach((l) => add(l, "hook"));
  (b.sections || []).forEach((s: any) => {
    add(s.title, "section");
    (s.lines || []).forEach((l: any) => add(l, "section"));
  });
  (b.outro || []).forEach((l) => add(l, "outro"));
  return out;
}

const stripMarkup = (s: string) => s.replace(/\*\*/g, "");
export const wordCount = (s: string) => stripMarkup(s).split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
export const normLine = (s: string) => stripMarkup(s).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
const norm = normLine;

/** The variety-QA record of a brief (English wording: pass the English brief). */
export function historyEntryFromBrief(b: KBrief, built = new Date().toISOString()): HistoryEntry {
  const k = b.kids!;
  return {
    id: k.episode,
    series: k.series,
    theme: k.theme,
    items: (k.items || []).map((i) => i.key),
    reveals: (k.items || []).map((i) => i.reveal || ""),
    joke: k.side?.joke || "",
    lines: flatLines(b).map((l) => norm(l.say || l.text)).filter(Boolean),
    built,
  };
}

/* ---------------- facts ---------------- */

const nset = (a?: string[]) => [...new Set((a || []).map((x) => norm(x)))].sort().join("|");

export function factCheck(brief: KBrief, bank: Record<string, BankTheme>, phonics: Record<string, PhonicsLetter>): CheckResult {
  const d: Array<{ level: Level; text: string }> = [];
  const k = brief.kids;
  if (!k) return { id: "facts", level: "FAIL", message: "no kids block in the brief", details: ["FAIL: brief.kids is missing"] };
  const hi = brief.lang === "hi";
  const themeBank = bank[k.theme];
  const find = (key: string): BankItem | undefined => themeBank?.items.find((i) => i.key === key) || Object.values(bank).flatMap((t) => t.items).find((i) => i.key === key);
  const hiUnchecked = new Set<string>();
  const letter = k.letter?.upper ? phonics[k.letter.upper] : undefined;
  k.items.forEach((it, n) => {
    const tag = `item ${n + 1} "${it.key}"`;
    const b = find(it.key);
    if (!b) {
      if (k.series !== "abc") d.push({ level: "FAIL", text: `${tag}: not in the curriculum bank` });
    } else {
      // ABC teaches the English word in both editions ("A से Apple"), so its Hindi word is the English one
      const word = hi && k.series !== "abc" ? b.hi : b.en;
      if (norm(it.word) !== norm(word)) d.push({ level: "FAIL", text: `${tag}: word "${it.word}" but the bank says "${word}"` });
      if (!hi && norm(it.wordEn) !== norm(b.en)) d.push({ level: "FAIL", text: `${tag}: wordEn "${it.wordEn}" but the bank says "${b.en}"` });
      const colors = hi ? b.colors_hi : b.colors_en;
      if (it.colors && nset(it.colors) !== nset(colors)) d.push({ level: "FAIL", text: `${tag}: colours [${it.colors.join(", ")}] but the bank says [${(colors || []).join(", ")}]` });
      const sound = hi ? b.sound_hi : b.sound_en;
      if (it.sound !== undefined && it.sound !== null && norm(it.sound) !== norm(sound || "")) d.push({ level: "FAIL", text: `${tag}: sound "${it.sound}" but the bank says "${sound ?? ""}"` });
      const facts = hi ? b.facts_hi : b.facts_en;
      if (it.fact && !(facts || []).some((f) => norm(f) === norm(it.fact!))) d.push({ level: "FAIL", text: `${tag}: fact "${it.fact}" is not one of the bank facts` });
      if (hi && b.hi_checked !== true) hiUnchecked.add(it.key);
    }
    if (k.series === "abc" && letter) {
      const w = norm(it.wordEn || it.word);
      if (!letter.words.some((x) => norm(x.word) === w)) d.push({ level: "FAIL", text: `${tag}: "${it.wordEn}" is not a ${k.letter!.upper} word in phonics.json` });
      const bad = letter.avoid.find((x) => norm(x.word) === w);
      if (bad) d.push({ level: "FAIL", text: `${tag}: "${bad.word}" is on the avoid list (${bad.why})` });
    }
  });
  if (k.series === "abc" && !letter) d.push({ level: "FAIL", text: `letter "${k.letter?.upper ?? "?"}" not found in phonics.json` });
  if (hiUnchecked.size) d.push({ level: "REVIEW", text: `owner checks Hindi before first use: ${[...hiUnchecked].join(", ")} (hi_checked is false)` });
  return result("facts", d, `${k.items.length} item(s) match the bank`);
}

/* ---------------- variety ---------------- */

export const VARIETY_LINE_SHARE = 0.4;
const MIN_WORDS_FOR_SHARE = 3; // greetings and bare item names ("Apple!") are ignored: they repeat on purpose

/**
 * FAIL if an earlier episode (other id) has: the same items in the same order (2+ items), the same reveal-style sequence
 * (3+ items), the same running joke text, or more than 40% of THIS episode's normalised lines (3+ words each) also in
 * that episode (containment, not Jaccard: a short episode copied inside a long one still counts).
 */
export function varietyCheck(entry: HistoryEntry, history: HistoryEntry[]): CheckResult {
  const d: Array<{ level: Level; text: string }> = [];
  const mine = [...new Set(entry.lines.filter((l) => l.split(" ").length >= MIN_WORDS_FOR_SHARE))];
  for (const h of history) {
    if (h.id === entry.id) continue;
    if (entry.items.length >= 2 && entry.items.join(",") === h.items.join(",")) d.push({ level: "FAIL", text: `same items in the same order as ${h.id}` });
    const rs = entry.reveals.filter(Boolean);
    if (rs.length >= 3 && rs.join(",") === h.reveals.filter(Boolean).join(",")) d.push({ level: "FAIL", text: `same reveal-style sequence as ${h.id} (${rs.join(" > ")})` });
    if (entry.joke && norm(entry.joke) === norm(h.joke || "")) d.push({ level: "FAIL", text: `the running joke is the same as in ${h.id}: "${entry.joke}"` });
    if (mine.length) {
      const theirs = new Set(h.lines);
      const share = mine.filter((l) => theirs.has(l)).length / mine.length;
      if (share > VARIETY_LINE_SHARE) d.push({ level: "FAIL", text: `${Math.round(share * 100)}% of the lines are also in ${h.id} (limit ${VARIETY_LINE_SHARE * 100}%)` });
    }
  }
  return result("variety", d, `new compared with ${history.filter((h) => h.id !== entry.id).length} earlier episode(s)`);
}

/* ---------------- pace ---------------- */

export const MAX_WORDS_PER_LINE = 12;
export const MAX_SECONDS_WITHOUT_PAUSE = 30;
export const MIN_ASK_PAUSE = 2;

const isInteraction = (l: FlatLine) => (l.pause ?? 0) >= 2 || (["ask", "say", "favourite"].includes(l.cue || "") && (l.pause ?? 0) > 0);

export function paceCheck(brief: KBrief, timeline?: Timeline | null): CheckResult {
  const d: Array<{ level: Level; text: string }> = [];
  const lines = flatLines(brief);
  const maxAge = Math.max(0, ...((brief.kids?.ageBand || "").match(/\d+/g) || []).map(Number));
  if (maxAge > 0 && maxAge <= 5) {
    for (const l of lines) {
      const n = wordCount(l.say || l.text);
      if (n > MAX_WORDS_PER_LINE) d.push({ level: "FAIL", text: `line ${l.id} has ${n} words (max ${MAX_WORDS_PER_LINE} for ages up to 5): "${stripMarkup(l.say || l.text).slice(0, 60)}…"` });
    }
  }
  for (const l of lines) if (l.cue === "ask" && (l.pause ?? 0) < MIN_ASK_PAUSE) d.push({ level: "FAIL", text: `ask line ${l.id} waits ${l.pause ?? 0} s (needs at least ${MIN_ASK_PAUSE} s)` });
  const pauses = lines.filter(isInteraction);
  if (!pauses.length) d.push({ level: "FAIL", text: "no interaction pause at all" });
  if (timeline) {
    const ends = new Map<string, number>();
    for (const b of Object.values(timeline.blocks)) for (const tl of b.lines) ends.set(tl.id, tl.end);
    const marks = pauses.map((p) => ends.get(p.id)).filter((x): x is number => typeof x === "number").sort((a, b) => a - b);
    const pts = [0, ...marks, timeline.duration];
    for (let i = 1; i < pts.length; i++) {
      const gap = pts[i] - pts[i - 1];
      if (gap > MAX_SECONDS_WITHOUT_PAUSE + 0.5) d.push({ level: "FAIL", text: `${gap.toFixed(0)} s without an interaction pause (${fmt(pts[i - 1])} to ${fmt(pts[i])}; max ${MAX_SECONDS_WITHOUT_PAUSE} s)` });
    }
  } else d.push({ level: "WARN", text: "no timeline.json: the 30-second pause rule was not measured" });
  return result("pace", d, `${pauses.length} interaction pause(s), no long lines`);
}
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/* ---------------- kids quality ---------------- */

/** One place to grow the lists. Matching is on whole words / phrases, case-insensitive. */
export const BLOCKLIST: Record<"brands" | "characters" | "scary" | "dangerous", string[]> = {
  brands: ["coca-cola", "coca cola", "coke", "pepsi", "mcdonald", "mcdonalds", "kfc", "burger king", "nike", "adidas", "disney", "barbie", "lego", "pokemon", "pokémon", "nintendo", "tiktok", "amazon", "google", "apple inc", "iphone", "nestle", "cadbury", "parle", "maggi", "kinder", "hot wheels", "fisher-price", "oreo", "starbucks"],
  characters: ["peppa", "elsa", "spiderman", "spider-man", "batman", "superman", "mickey", "minnie", "paw patrol", "cocomelon", "baby shark", "blippi", "bluey", "doraemon", "chhota bheem", "motu patlu", "pikachu", "mario", "sonic", "frozen", "winnie the pooh", "peppa pig", "ben 10", "tom and jerry", "dora", "ms rachel", "pinkfong", "shinchan"],
  scary: ["blood", "kill", "killed", "dead", "death", "die", "monster", "ghost", "scary", "gun", "knife", "weapon", "fight", "hit him", "hurt", "demon", "zombie", "skeleton", "nightmare", "bomb", "poison", "witch"],
  dangerous: ["lick the socket", "climb the stove", "eat the soap", "touch the fire", "play with matches", "put it in the socket", "drink the bleach", "run into the road", "cross the road alone", "play with the knife", "jump from the roof", "eat the medicine", "touch the stove"],
};

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const listRe = (words: string[]) => new RegExp(`(?<![\\p{L}\\p{N}])(${words.map(esc).join("|")})(?![\\p{L}\\p{N}])`, "iu");

export function qualityCheck(brief: KBrief): CheckResult {
  const d: Array<{ level: Level; text: string }> = [];
  const fields: Array<[string, string]> = [["title", String(brief.title || "")], ["description", String(brief.description || "")], ["tags", (brief.tags || []).join(", ")]];
  for (const l of flatLines(brief)) fields.push([`line ${l.id}`, `${l.text} ${l.say || ""}`]);
  const res = (Object.keys(BLOCKLIST) as Array<keyof typeof BLOCKLIST>).map((k) => [k, listRe(BLOCKLIST[k])] as const);
  const label = { brands: "brand name", characters: "famous kids' character", scary: "scary or violent word", dangerous: "dangerous imitation" };
  for (const [where, text] of fields) {
    const t = stripMarkup(text);
    for (const [kind, re] of res) {
      const m = t.match(re);
      if (m) d.push({ level: "FAIL", text: `${where}: ${label[kind]} "${m[1]}"` });
    }
  }
  const title = stripMarkup(String(brief.title || ""));
  if (title.split("|").length > 4) d.push({ level: "FAIL", text: `title has ${title.split("|").length} "|" parts (max 3): keyword stuffing` });
  const counts = new Map<string, number>();
  for (const w of title.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3)) counts.set(w, (counts.get(w) || 0) + 1);
  for (const [w, n] of counts) if (n > 2) d.push({ level: "FAIL", text: `title repeats "${w}" ${n} times: keyword stuffing` });
  return result("quality", d, "no brands, characters, scary words or stuffed title");
}

/* ---------------- audio pauses ---------------- */

export const SILENCE_NOISE = "-35dB"; // the voice is gone below this; a music bed ducked under it counts as silent
export const SILENCE_MIN = 1.5; // seconds

export interface PauseResult {
  line: string;
  from: number;
  to: number;
  gap: number;
  silent: boolean | null;
  level: Level;
  note: string;
}

export function detectSilences(media: string): Array<{ start: number; end: number }> {
  const r = spawnSync(FFMPEG, ["-hide_banner", "-nostats", "-i", media, "-vn", "-af", `silencedetect=noise=${SILENCE_NOISE}:d=${SILENCE_MIN}`, "-f", "null", "-"], { encoding: "utf-8", maxBuffer: 64 * 1024 * 1024 });
  const out: Array<{ start: number; end: number }> = [];
  let start: number | null = null;
  for (const ln of String(r.stderr || "").split("\n")) {
    const s = ln.match(/silence_start: (-?[\d.]+)/);
    if (s) start = Math.max(0, parseFloat(s[1]));
    const e = ln.match(/silence_end: ([\d.]+)/);
    if (e && start !== null) {
      out.push({ start, end: parseFloat(e[1]) });
      start = null;
    }
  }
  if (start !== null) out.push({ start, end: Infinity });
  return out;
}

/**
 * For every `ask` line: the gap between its end and the next line's start (from timeline.json) must be at least 2 s (FAIL
 * otherwise), and ffmpeg silencedetect (noise -35 dB, min 1.5 s) on video.mp4 / audio.m4a must report silence covering
 * the window (WARN if not confirmed: a music bed louder than -35 dB can hide a real pause). Missing media: SKIPPED.
 */
export function audioPauseCheck(edDir: string, brief?: KBrief): CheckResult & { pauses: PauseResult[] } {
  const base = { id: "audio-pauses", pauses: [] as PauseResult[] };
  const tl = readJson<Timeline>(path.join(edDir, "timeline.json"));
  if (!tl) return { ...base, level: "SKIPPED", message: "no timeline.json", details: [] };
  const b = brief || readJson<KBrief>(path.join(edDir, "..", "brief.json")) || undefined;
  const asks = new Set(b ? flatLines(b).filter((l) => l.cue === "ask").map((l) => l.id) : []);
  const timed = Object.values(tl.blocks).flatMap((x) => x.lines).sort((x, y) => x.start - y.start);
  const media = ["video.mp4", "audio.m4a"].map((f) => path.join(edDir, f)).find((f) => fs.existsSync(f));
  const silences = media ? detectSilences(media) : null;
  const pauses: PauseResult[] = [];
  timed.forEach((line, i) => {
    if (!asks.has(line.id)) return;
    const next = timed[i + 1];
    const to = next ? next.start : tl.duration;
    const gap = +(to - line.end).toFixed(2);
    let level: Level = "PASS";
    let silent: boolean | null = null;
    let note = `${gap} s pause`;
    if (gap < MIN_ASK_PAUSE) {
      level = "FAIL";
      note = `only ${gap} s of pause after the question (needs ${MIN_ASK_PAUSE} s)`;
    } else if (silences) {
      const lo = line.end + 0.2, hi = to - 0.2;
      silent = silences.some((s) => Math.min(s.end, hi) - Math.max(s.start, lo) >= Math.min(SILENCE_MIN, hi - lo) - 0.05);
      if (!silent) {
        level = "WARN";
        note = `${gap} s pause, but silencedetect (${SILENCE_NOISE}, ${SILENCE_MIN} s) did not find it silent: voice or loud music in the pause`;
      }
    } else note += " (audio not measured: no video.mp4 / audio.m4a)";
    pauses.push({ line: line.id, from: +line.end.toFixed(2), to: +to.toFixed(2), gap, silent, level, note });
  });
  const details = pauses.map((p) => `${p.level}: ${p.line} at ${fmt(p.from)}: ${p.note}`);
  const level: Level = !media && !pauses.length ? "SKIPPED" : worst(pauses.map((p) => p.level));
  return { ...base, pauses, level, message: !media ? "audio not measured (no video.mp4 or audio.m4a)" : `${pauses.length} ask pause(s) checked`, details };
}

/* ---------------- screen ---------------- */

export function screenCheck(edDir: string): CheckResult {
  const qa = readJson<any>(path.join(edDir, "qa.json"));
  const note = "Text must stay 10% in from every edge (TV-safe area; the kids template enforces it).";
  if (qa === undefined) return { id: "screen", level: "SKIPPED", message: "no qa.json (layout QA not run)", details: [note] };
  const d: string[] = [];
  for (const e of Array.isArray(qa) ? qa : []) {
    for (const i of e.issues || []) d.push(`WARN: ${e.still || "?"}${typeof e.t === "number" ? ` (t=${e.t}s)` : ""}: ${typeof i === "string" ? i : JSON.stringify(i)}`);
  }
  return { id: "screen", level: d.length ? "WARN" : "PASS", message: d.length ? `${d.length} layout issue(s) from the engine's layout QA` : "layout QA found nothing", details: [...d, note] };
}

/* ---------------- run ---------------- */

export interface Edition {
  name: string; // "en", "hi", "short s1 en"
  brief: string;
  edDir: string;
  lang: "en" | "hi";
  short: boolean;
}

export function findEditions(runDir: string): Edition[] {
  const out: Edition[] = [];
  const add = (name: string, brief: string, edDir: string, lang: "en" | "hi", short: boolean) => fs.existsSync(brief) && out.push({ name, brief, edDir, lang, short });
  add("en", path.join(runDir, "brief.json"), path.join(runDir, "en"), "en", false);
  add("hi", path.join(runDir, "brief.hi.json"), path.join(runDir, "hi"), "hi", false);
  const sh = path.join(runDir, "shorts");
  if (fs.existsSync(sh)) {
    for (const s of fs.readdirSync(sh).filter((x) => /^s\d+$/.test(x)).sort()) {
      add(`short ${s} en`, path.join(sh, s, "brief.json"), path.join(sh, s, "en-short"), "en", true);
      add(`short ${s} hi`, path.join(sh, s, "brief.hi.json"), path.join(sh, s, "hi-short"), "hi", true);
    }
  }
  return out;
}

/** Bank + phonics, from the same place the builder reads them (bank.ts: $KIDS_HOME/_bank wins over the repo). */
export function loadBank(): { bank: Record<string, BankTheme>; phonics: Record<string, PhonicsLetter> } {
  return { bank: loadThemes(), phonics: loadPhonics() };
}

export interface KidsQa {
  run: string;
  at: string;
  verdict: Level;
  checks: Array<CheckResult & { edition: string }>;
}

/** Pictures the owner has not approved yet (library credits.json approved:false) are REVIEW, a missing one FAIL. */
export function pictureCheck(b: KBrief): CheckResult {
  const lib = libraryCheck();
  const used = new Set((b.kids?.items || []).map((i) => i.asset));
  const d: Array<{ level: Level; text: string }> = [];
  for (const it of b.kids?.items || []) if (!it.svg) d.push({ level: "FAIL", text: `${it.asset}: no picture (kids/library)` });
  const un = lib.unapproved.filter((a) => used.has(a));
  if (un.length) d.push({ level: "REVIEW", text: `pictures not approved yet: ${un.join(", ")} (look at each, then set "approved": true in its credits.json)` });
  return result("pictures", d, `${used.size} picture(s), all approved`);
}

export function runKidsChecks(runDir: string): { verdict: Level; checks: KidsQa["checks"] } {
  const { bank, phonics } = loadBank();
  const history = loadHistory();
  const checks: KidsQa["checks"] = [];
  const push = (edition: string, c: CheckResult) => checks.push({ ...c, edition });
  const eds = findEditions(runDir);
  if (!eds.length) push("run", { id: "editions", level: "FAIL", message: "no brief.json found in the run folder", details: [] });
  for (const e of eds) {
    const b = readJson<KBrief>(e.brief);
    if (!b) {
      push(e.name, { id: "brief", level: "FAIL", message: `${path.basename(e.brief)} is not valid JSON`, details: [] });
      continue;
    }
    const tl = readJson<Timeline>(path.join(e.edDir, "timeline.json"));
    push(e.name, factCheck(b, bank, phonics));
    if (!e.short && b.kids) push(e.name, pictureCheck(b));
    if (e.lang === "en" && !e.short && b.kids) push(e.name, varietyCheck(historyEntryFromBrief(b), history));
    push(e.name, paceCheck(b, tl));
    push(e.name, qualityCheck(b));
    push(e.name, audioPauseCheck(e.edDir, b));
    push(e.name, screenCheck(e.edDir));
  }
  const verdict = worst(checks.map((c) => c.level));
  const qa: KidsQa = { run: runDir, at: new Date().toISOString(), verdict, checks };
  writeJsonAtomic(path.join(runDir, "qa", "kids-qa.json"), qa);
  writeTextAtomic(path.join(runDir, "qa", "kids-qa.md"), qaMarkdown(qa));
  return { verdict, checks };
}

const say: Record<Level, string> = { PASS: "passed", WARN: "needs a look", FAIL: "must be fixed", REVIEW: "you must check this", SKIPPED: "not run" };

export function qaMarkdown(qa: KidsQa): string {
  const md = [`# Kids QA: ${qa.verdict}`, "", `${path.basename(qa.run)} · ${qa.at}`, "", "PASS = fine, WARN = look at it, REVIEW = a human must check (e.g. Hindi), FAIL = fix before upload. SKIPPED = could not be measured (never counted as a pass).", ""];
  let ed = "";
  for (const c of qa.checks) {
    if (c.edition !== ed) {
      ed = c.edition;
      md.push(`## ${ed}`, "");
    }
    md.push(`- **${c.level}** ${c.id}: ${c.message} (${say[c.level]})`);
    for (const x of c.details) md.push(`  - ${x}`);
  }
  return md.join("\n") + "\n";
}
