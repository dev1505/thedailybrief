/**
 * Pip's kids videos (docs/PLAN_KIDS_VIDEOS.md): config, folders, the daily input, the fact bank and the history.
 *
 * Run folder (plan §11, same shape as news §13): ~/Videos/kids-<theme>-<YYYY-MM-DD>/ holds only index.md, video/,
 * images/, youtube/, thumbnails/. Everything else lives in the work dir ~/.cache/dailybrief/kids-<theme>-<date>/
 * (DAILYBRIEF_CACHE moves the root). Fact bank ~/Videos/_kids_facts.md and history ~/Videos/_kids_history.md
 * (DAILYBRIEF_KIDS_FACTS / DAILYBRIEF_KIDS_HISTORY override; when only DAILYBRIEF_HISTORY is set, both sit next to it,
 * so a scratch run never writes into ~/Videos).
 */
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { ENGINE_ROOT } from "../util.js";
import { cacheRoot } from "../runfolder.js";

export const KIDS_CONFIG = path.join(ENGINE_ROOT, "config", "kids.json");
let CFG: any = null;
export function kidsConfig(): any {
  if (!CFG) CFG = JSON.parse(fs.readFileSync(KIDS_CONFIG, "utf-8"));
  return CFG;
}

const home = (p: string) => (p.startsWith("~") ? path.join(os.homedir(), p.slice(1)) : p);
export const videosRoot = () => path.resolve(home(process.env.DAILYBRIEF_VIDEOS || "~/Videos"));
function besideHistory(name: string): string | null {
  return process.env.DAILYBRIEF_HISTORY ? path.join(path.dirname(path.resolve(home(process.env.DAILYBRIEF_HISTORY))), name) : null;
}
export const kidsHistoryFile = () => path.resolve(home(process.env.DAILYBRIEF_KIDS_HISTORY || besideHistory("_kids_history.md") || path.join(videosRoot(), "_kids_history.md")));
export const kidsFactsFile = () => path.resolve(home(process.env.DAILYBRIEF_KIDS_FACTS || besideHistory("_kids_facts.md") || path.join(videosRoot(), "_kids_facts.md")));
/** the starter bank shipped with the repo (copied to the fact bank the first time) */
export const FACTS_SEED = path.join(ENGINE_ROOT, "kids", "facts-seed.md");

export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export function runFolderFor(theme: string, date: string, out?: string): string {
  return path.resolve(home(out || path.join(videosRoot(), `kids-${slug(theme)}-${date}`)));
}
/** the work dir in the cache, with .origin pointing back at the run folder */
export function kidsWorkDir(run: string): string {
  const w = path.join(cacheRoot(), path.basename(run));
  fs.mkdirSync(w, { recursive: true });
  fs.writeFileSync(path.join(w, ".origin"), path.resolve(run));
  return w;
}

/* ---------------- index.md sections ---------------- */
export function readIndex(run: string): string {
  const f = path.join(run, "index.md");
  return fs.existsSync(f) ? fs.readFileSync(f, "utf-8") : "";
}
/** replace (or append) the `## Heading` section; the heading line itself is part of `body` */
export function upsertMd(md: string, heading: string, body: string): string {
  const esc = heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`^${esc}[ \\t]*\\n[\\s\\S]*?(?=^## |(?![\\s\\S]))`, "m");
  const b = body.trimEnd() + "\n\n";
  if (re.test(md)) return md.replace(re, b);
  return (md.trimEnd() ? md.trimEnd() + "\n\n" : "") + b;
}
export function sectionOf(md: string, heading: string): string | null {
  const esc = heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = md.match(new RegExp(`^${esc}[ \\t]*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m"));
  return m ? m[1] : null;
}
export function writeIndexSection(run: string, heading: string, body: string) {
  fs.mkdirSync(run, { recursive: true });
  fs.writeFileSync(path.join(run, "index.md"), upsertMd(readIndex(run), heading, body));
}
/** one QA block inside `## QA`, between <!-- kids-<id>:start/end --> markers */
export function writeQa(run: string, id: string, block: string) {
  const md = readIndex(run);
  const cur = sectionOf(md, "## QA") ?? "";
  const s = `<!-- kids-${id}:start -->`, e = `<!-- kids-${id}:end -->`;
  const re = new RegExp(`${s}[\\s\\S]*?${e}`);
  const piece = `${s}\n${block.trimEnd()}\n${e}`;
  const next = re.test(cur) ? cur.replace(re, piece) : (cur.trim() ? cur.trimEnd() + "\n\n" : "\n") + piece + "\n";
  writeIndexSection(run, "## QA", "## QA\n" + next.replace(/^\n+/, "\n"));
}

/* ---------------- daily input (§13) ---------------- */
export interface KidsInput {
  theme: string;
  items: string[];
  format?: string;
  age: "2-5" | "5-7";
  formats: string[];
  next?: string;
}
export function parseInput(md: string): KidsInput {
  const get = (k: string) => {
    const m = md.match(new RegExp(`^${k}:\\s*(.*?)\\s*(?:#.*)?$`, "mi"));
    return m ? m[1].replace(/^\(optional\)\s*/i, "").trim() : "";
  };
  const theme = get("theme");
  if (!theme) throw new Error("kids input: `theme:` is missing (e.g. theme: farm animals)");
  const fmt = get("format");
  const formats = kidsConfig().formats as string[];
  if (fmt && !formats.includes(fmt)) throw new Error(`kids input: format must be one of ${formats.join(" | ")} (got "${fmt}")`);
  const age = get("age") === "5-7" ? "5-7" : "2-5";
  return {
    theme,
    items: get("items").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean),
    format: fmt || undefined,
    age,
    formats: (get("formats") || "long, short").split(",").map((x) => x.trim()).filter(Boolean),
    next: get("next") || undefined,
  };
}
export function inputMarkdown(i: KidsInput): string {
  return [
    "# Kids input",
    `theme: ${i.theme}`,
    `items: ${i.items.join(", ")}`,
    `format: ${i.format || ""}`,
    `age: ${i.age}`,
    `formats: ${i.formats.join(", ")}`,
    ...(i.next ? [`next: ${i.next}`] : []),
  ].join("\n");
}

/* ---------------- fact bank (§4.2) ---------------- */
export interface FactEntry {
  key: string;
  sound?: string;
  action: string[];
  baby?: string;
  home?: string;
  facts: string[];
  /** photo search words (default: the key) */
  query?: string;
  /** Fluent Emoji 3D folder name, e.g. "Cow" (icon support picture) */
  icon?: string;
  /** what the item is (animal / vehicle / fruit / thing): the reveal and the "says"/"goes" wording */
  kind?: string;
  /** themes the item belongs to */
  themes: string[];
  /** a Wikimedia Commons sound file title (real recording), when known */
  sound_file?: string;
  used: Array<{ date: string; format: string; facts: number[] }>;
  source?: string;
}
export function parseFacts(md: string): Record<string, FactEntry> {
  const out: Record<string, FactEntry> = {};
  for (const part of md.split(/^## /m).slice(1)) {
    const lines = part.split("\n");
    const key = lines[0].trim().toLowerCase();
    if (!key) continue;
    const e: FactEntry = { key, action: [], facts: [], themes: [], used: [] };
    let inFacts = false;
    for (const ln of lines.slice(1)) {
      const sub = ln.match(/^\s{2,}-\s+(.*)$/);
      if (inFacts && sub) {
        e.facts.push(sub[1].trim());
        continue;
      }
      const m = ln.match(/^-\s+([a-z_]+):\s*(.*)$/);
      if (!m) continue;
      inFacts = m[1] === "facts";
      const v = m[2].trim();
      if (m[1] === "sound") e.sound = v;
      else if (m[1] === "action") e.action = v.split(",").map((x) => x.trim()).filter(Boolean);
      else if (m[1] === "baby") e.baby = v;
      else if (m[1] === "home") e.home = v;
      else if (m[1] === "query") e.query = v;
      else if (m[1] === "icon") e.icon = v;
      else if (m[1] === "kind") e.kind = v;
      else if (m[1] === "source") e.source = v;
      else if (m[1] === "sound_file") e.sound_file = v;
      else if (m[1] === "themes") e.themes = v.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
      else if (m[1] === "used") {
        const u = v.match(/^(\d{4}-\d{2}-\d{2})\s*\(([^)]*)\)(?:\s*facts\s*([\d,\s]+))?/);
        if (u) e.used.push({ date: u[1], format: u[2].trim(), facts: (u[3] || "").split(",").map((x) => parseInt(x, 10)).filter((n) => !isNaN(n)) });
      }
    }
    out[key] = e;
  }
  return out;
}
export function factsMarkdown(bank: Record<string, FactEntry>): string {
  const head = "# Pip's kids fact bank\n\nOne entry per item (kids plan §4.2). Facts are short, true and friendly; `used:` lines are written by the pipeline.\n";
  const body = Object.values(bank)
    .map((e) =>
      [
        `## ${e.key}`,
        ...(e.kind ? [`- kind: ${e.kind}`] : []),
        ...(e.themes.length ? [`- themes: ${e.themes.join(", ")}`] : []),
        ...(e.sound ? [`- sound: ${e.sound}`] : []),
        `- action: ${e.action.join(", ")}`,
        ...(e.baby ? [`- baby: ${e.baby}`] : []),
        ...(e.home ? [`- home: ${e.home}`] : []),
        ...(e.query ? [`- query: ${e.query}`] : []),
        ...(e.icon ? [`- icon: ${e.icon}`] : []),
        ...(e.sound_file ? [`- sound_file: ${e.sound_file}`] : []),
        ...(e.source ? [`- source: ${e.source}`] : []),
        "- facts:",
        ...e.facts.map((f) => `  - ${f}`),
        ...e.used.map((u) => `- used: ${u.date} (${u.format})${u.facts.length ? ` facts ${u.facts.join(",")}` : ""}`),
      ].join("\n")
    )
    .join("\n\n");
  return head + "\n" + body + "\n";
}
export function loadFacts(): Record<string, FactEntry> {
  const f = kidsFactsFile();
  if (!fs.existsSync(f)) {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.copyFileSync(FACTS_SEED, f);
  }
  return parseFacts(fs.readFileSync(f, "utf-8"));
}
export function saveFacts(bank: Record<string, FactEntry>) {
  fs.writeFileSync(kidsFactsFile(), factsMarkdown(bank));
}
/** facts for this episode: rotate so no fact repeats from the item's last episode (§4.2) */
export function pickFacts(e: FactEntry, n: number): number[] {
  const last = e.used.length ? e.used[e.used.length - 1].facts : [];
  const order = [...e.facts.keys()].sort((a, b) => Number(last.includes(a)) - Number(last.includes(b)) || a - b);
  return order.slice(0, n);
}

/* ---------------- history (§2, §3.3) ---------------- */
export interface KidsHistoryRow {
  date: string;
  run: string;
  theme: string;
  format: string;
  items: string[];
}
export function readKidsHistory(file = kidsHistoryFile()): KidsHistoryRow[] {
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, "utf-8")
    .split("\n")
    .filter((l) => /^\|\s*\d{4}-/.test(l))
    .map((l) => l.split("|").slice(1, -1).map((c) => c.trim()))
    .map(([date, run, theme, format, items]) => ({ date, run, theme, format, items: (items || "").split(",").map((x) => x.trim()).filter(Boolean) }));
}
export function appendKidsHistory(row: KidsHistoryRow, file = kidsHistoryFile()) {
  const rows = readKidsHistory(file).filter((r) => r.run !== row.run);
  rows.push(row);
  const md = ["# Pip's kids videos: history", "", "| date | run | theme | format | items |", "|---|---|---|---|---|", ...rows.map((r) => `| ${r.date} | ${r.run} | ${r.theme} | ${r.format} | ${r.items.join(", ")} |`)].join("\n");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, md + "\n");
}
/** §2: never the same theme + format in the last 20 episodes; least recently used built format first */
export function pickFormat(theme: string, hist: KidsHistoryRow[], wanted?: string): { format: string; why: string } {
  const cfg = kidsConfig();
  const recent = hist.slice(-cfg.script.history_format_episodes);
  const t = slug(theme);
  if (wanted) {
    const clash = recent.some((r) => slug(r.theme) === t && r.format === wanted);
    return { format: wanted, why: clash ? `asked for; WARN same theme + format in the last ${cfg.script.history_format_episodes} episodes` : "asked for" };
  }
  const built: string[] = cfg.formats_built;
  const free = built.filter((f) => !recent.some((r) => slug(r.theme) === t && r.format === f));
  const lastUse = (f: string) => {
    for (let i = hist.length - 1; i >= 0; i--) if (hist[i].format === f) return i;
    return -1;
  };
  const pool = (free.length ? free : built).slice().sort((a, b) => lastUse(a) - lastUse(b));
  return { format: pool[0], why: free.length ? "not used with this theme in the last 20 episodes; least recently used format" : `every built format was used with this theme in the last 20: least recent` };
}
/** §3.3: no item repeated from the same theme in the last 5 episodes unless the format is different */
export function pickItems(theme: string, format: string, bank: Record<string, FactEntry>, hist: KidsHistoryRow[], want: string[], n: number): { items: string[]; skipped: string[]; missing: string[] } {
  const cfg = kidsConfig();
  const t = slug(theme);
  const recent = hist.filter((r) => slug(r.theme) === t).slice(-cfg.script.history_items_episodes);
  const blocked = new Set(recent.filter((r) => r.format === format).flatMap((r) => r.items));
  const themeItems = Object.values(bank).filter((e) => e.themes.map(slug).includes(t)).map((e) => e.key);
  const missing = want.filter((k) => !bank[k]);
  const skipped: string[] = [];
  const out: string[] = [];
  for (const k of [...want, ...themeItems]) {
    if (out.includes(k) || !bank[k]) continue;
    if (blocked.has(k)) {
      if (!skipped.includes(k)) skipped.push(k);
      continue;
    }
    // Who Says That? needs a sound for every item
    if (format === "who-says-that" && !bank[k].sound) continue;
    out.push(k);
    if (out.length >= n) break;
  }
  return { items: out, skipped, missing };
}
