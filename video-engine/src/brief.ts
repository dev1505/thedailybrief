import { Article, Research } from "./research.js";
import { applyHype, CATEGORIES as EDITIONS, CATEGORY_TEMPLATES, coreTopic } from "./category.js";

/**
 * Turns raw research into a fixed, fully written brief: every line the host says,
 * every section, every visual dataset. Nothing is decided at render time.
 *
 * Narration markup: **phrase** marks words that get bold + underline when spoken.
 */

export interface Line {
  id: string;
  text: string; // with **emphasis** markup
  cue?: string; // visual item to point at while this line is spoken
  marks?: Array<{ phrase: string; key: string }>; // phrase in this line that triggers key (board cards)
  say?: string; // spoken form when it differs from the displayed text (same words, e.g. "NVDA" -> "N-V-D-A")
  mood?: "hook" | "body" | "punch" | "twist" | "tease" | "cta"; // delivery override (see director.ts)
  sounds?: Array<{ name: string; gain: number; at: number; word?: string; len?: number }>; // scene sounds, see scenesound.ts
  wows?: Array<{ name: string; args: string[]; build?: number; hold?: number; at: number }>; // big designed effects, see wow.ts
  slot?: string | string[]; // picture(s) to show while this line is spoken, e.g. the person it names
}

export interface SectionVisual {
  [k: string]: any;
}

export interface Section {
  id: string;
  kind: "story" | "trends" | "market" | "drivers" | "watch" | "coverage" | "profile" | "people" | "numbers" | "gallery" | "twist" | "reveal" | "word" | "letter" | "kid"; // last four: kids channel ("kid" = Pip's kids videos, kidsbook)
  label: string;
  color: string;
  title: Line; // spoken + shown as the section headline
  summary: string; // short text for the overview card
  meta: string; // card footer
  lines: Line[]; // spoken paragraph, shown with live highlight
  visual: SectionVisual;
}

export interface Brief {
  lang: string;
  vars: { name: string; headlines: number; outlets: number; storyOutlets: number; hasMarket: boolean; parts: string[] };
  topic: string;
  /** the title's subject, from script.md `hero: Name | 3, 7` (picture numbers optional); design-check requires it on screen */
  hero?: string;
  channel: string;
  host: string;
  date: string;
  dateShort: string;
  title: string;
  prompt: string;
  stats: { headlines: number; outlets: number; searches: number };
  hook: Line[];
  facts: Array<{ big: string; small: string; tone: "up" | "down" | "flat" }>;
  theme: { template: string; accent: string; accentInk: string; category: string; skin?: string; engine?: "classic" };
  images: Record<string, ImageSlot>;
  ticker: Array<{ label: string; value?: string; change?: number }>;
  topics: string[];
  intro: Line[];
  workspace: Line[];
  prep: Line[];
  board: Line[];
  sections: Section[];
  takeaways: Line[];
  outro: Line[];
  prepFeed: Array<{ title: string; source: string; ago: string; image?: string }>;
  sources: string[];
  searches: string[];
  suggestions: string[];
  description: string;
  tags: string[];
  refs: Array<{ source: string; title: string; url: string }>;
  /** category editions: who/what the topic is (Wikidata) */
  profile?: {
    type: string;
    label: string;
    description: string;
    facts: Array<{ key: string; label: string; value: string }>;
    numbers: Array<{ key: string; big: string; small: string }>;
    people: Array<{ name: string; role: string; slot: string }>;
    works: string[];
    url: string;
  };
  /** "long" (16:9, default), "short" (YouTube Short, 9:16) or "reel" (Instagram/Facebook Reel, 9:16) */
  format?: "long" | "short" | "reel";
  length?: number; // target seconds for short/reel (30, 45, 60, 90)
  /** sections were written by hand (master script): never drop one to fit `length`, only warn */
  scripted?: boolean;
  /** "open": a Short that ends on a question, with no like/subscribe buttons (script.md: short_ending: open) */
  ending?: "open";
  /** the button a Short ends on, "big words | small words" (script.md: short_full: Watch full video | on our channel) */
  full?: string;
  /** silent beats around scene changes of the long film, 0.35-1 of their usual length (script.md: scene_air) */
  air?: number;
  /** engagement: the comment question, the "why it matters to you" line and the twist, reused by Shorts */
  engage?: { question: string; impact: string; twist: string };
  titleVariants?: string[]; // A/B test titles (first = default)
  style?: import("./style.js").Style; // per-video look: layout family, mirror, emphasis, frames, transitions…
  thumbText?: Array<{ big: string; small: string }>; // 3–5 word thumbnail texts, one per thumbnail variant
  /** extra picture slots (gallery-0..7) templates may use for montages and backgrounds */
  gallery?: string[];
  /** The Daily Brief Kids: the episode the "kids" template draws (src/kids/types.ts, docs/kids/CONTRACT.md) */
  kids?: import("./kids/types.js").KidsMeta;
  /** false: the template animates the host itself (kit.js mascotDirector stays off) */
  director?: boolean;
}

export interface ImageSlot {
  label: string; // where it is shown
  queries: string[]; // picture search queries, most specific first
  must?: string[]; // a found picture's title/tags must mention one of these
  ctx?: string[]; // ...and one of these context words (keeps "Apple" the company away from apple the fruit)
  urls?: string[]; // direct candidates (the article's own picture)
  files?: string[]; // exact Wikimedia Commons file names (Wikidata pictures), tried first
  depicts?: string | string[]; // Wikidata item(s): Commons pictures that depict them
  trust?: string[]; // Wikidata people whose "depicts" pictures need no name match (their file names rarely repeat the topic)
  categories?: string[]; // Commons categories to pick from
  prefer?: "wide" | "tall";
  owner?: string; // file in the owner's picture folder (always wins, tier owner-supplied)
  role?: string; // poster | promo | hero | person | place | scene
  person?: string; // who is in it
  credit?: string; // rights holder of an official poster/promo picture
}

export const LEGACY_TEMPLATES = ["workspace", "newsroom", "magazine", "terminal", "canvas", "keynote", "atlas", "timeline", "deck", "aurora"];
// "vertical" is the shared 9:16 fallback for Shorts/Reels when a template has no vertical layout of its own
/** genre themes picked by the master script (theme.json extends a base theme): movie, web series, comparison */
export const GENRE_TEMPLATES = ["marquee", "binge", "faceoff", "firstday", "championship"];
/** The Daily Brief Kids channel (src/kids): never picked for a news video */
export const KIDS_TEMPLATES = ["kids", "kidsbook"];
export const TEMPLATES = [...new Set(["goldline", "twosides", "nightflight", "lightbeam", "meridian", "royalmint", "emberline", "citylights", "loudring", "bannerlane", "brushwall", "ticketbook", "pixel", "altitude", "liftoff", "cipher", "chain", "receipt", "grove", "snowpost", "knit", "kundli", "lifeline", "canopy", "porchlight", "gifttag", "windowseat", "sunbeam", "shoreline", "marigold", "kingsize", "fanlight", ...LEGACY_TEMPLATES, ...Object.values(CATEGORY_TEMPLATES).flat(), ...GENRE_TEMPLATES, "vertical", "street", ...KIDS_TEMPLATES])];
// Templates the automatic picker may choose (new ones join once they pass the layout check).
export const READY_TEMPLATES = (process.env.BRIEF_TEMPLATES || TEMPLATES.filter((t) => !KIDS_TEMPLATES.includes(t)).join(",")).split(",");

const BRAND: Record<string, string> = {
  nvidia: "#76b900", tesla: "#e31937", apple: "#0071e3", microsoft: "#00a4ef", amazon: "#ff9900", google: "#4285f4",
  alphabet: "#4285f4", meta: "#0866ff", netflix: "#e50914", amd: "#ed1c24", intel: "#0071c5", bitcoin: "#f7931a",
  ethereum: "#627eea", oracle: "#c74634", broadcom: "#cc092f", palantir: "#101113", spotify: "#1db954", uber: "#000000",
  disney: "#113ccf", boeing: "#0033a0", walmart: "#0071ce", coinbase: "#0052ff", samsung: "#1428a0", openai: "#10a37f",
  gold: "#c9a227", oil: "#3d3d3d", "s&p 500": "#2258e5", nasdaq: "#0090ba",
};
const FALLBACK_ACCENTS = ["#2258e5", "#008687", "#c2410c", "#7c3aed", "#d03275", "#0f766e", "#b45309", "#1d4ed8"];

function hexMix(hex: string, to: string, p: number): string {
  const a = parseInt(hex.slice(1), 16);
  const b = parseInt(to.slice(1), 16);
  const ch = (sh: number) => Math.round(((a >> sh) & 255) * (1 - p) + ((b >> sh) & 255) * p);
  return "#" + [16, 8, 0].map((sh) => ch(sh).toString(16).padStart(2, "0")).join("");
}
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const c = [16, 8, 0].map((sh) => {
    const v = ((n >> sh) & 255) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function strHash(s: string): number {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
  return x >>> 0;
}

/** Template + colour follow the topic: brand colour when known, layout picked from what suits the subject. */
function pickTheme(topic: string, hasMarket: boolean, text: string, override?: string, cat?: string) {
  const key = topic.toLowerCase().trim();
  let accent = BRAND[key] || Object.entries(BRAND).find(([k]) => key.includes(k))?.[1] || FALLBACK_ACCENTS[strHash(key) % FALLBACK_ACCENTS.length];
  if (accent === "#000000" || accent === "#101113" || accent === "#3d3d3d") accent = "#2258e5";
  // Text-safe variant: darken bright brand colours until they read on a light page.
  let accentInk = accent;
  for (let i = 0; i < 6 && luminance(accentInk) > 0.18; i++) accentInk = hexMix(accentInk, "#000000", 0.15);
  const category = cat && CATEGORY_TEMPLATES[cat]
    ? cat
    : hasMarket
    ? "markets"
    : /election|president|minister|war|court|congress|policy|government|tariff/i.test(text)
      ? "politics"
      : /launch|app|model|device|game|film|music|software|startup|robot|space/i.test(text)
        ? "tech"
        : "general";
  const pools: Record<string, string[]> = {
    ...CATEGORY_TEMPLATES,
    markets: ["street", "workspace", "terminal", "newsroom", "keynote", "timeline", "canvas", "magazine", "atlas"],
    politics: ["street", "newsroom", "magazine", "atlas", "timeline", "workspace", "canvas"],
    tech: ["street", "canvas", "keynote", "aurora", "deck", "workspace", "terminal", "magazine"],
    general: ["street", "magazine", "newsroom", "deck", "aurora", "timeline", "canvas", "workspace"],
  };
  let pool = pools[category].filter((t) => READY_TEMPLATES.includes(t));
  if (!pool.length) pool = pools.general.filter((t) => READY_TEMPLATES.includes(t));
  const day = Math.floor(Date.now() / 86400000);
  const template = override && TEMPLATES.includes(override) ? override : pool[(strHash(key) + day) % pool.length];
  return { template, accent, accentInk, category };
}

const COLORS = {
  story: "#265adf",
  trends: "#008687",
  market: "#c68206",
  drivers: "#d03275",
  watch: "#0083be",
  coverage: "#d86105",
};

const STOP = new Set(
  (
    "a an the and or but of to in on at for from by with as is are was were be been being it its this that these those " +
    "after before over under about into than then so if not no yes up down out new more most less very just also " +
    "says said say report reports reported reportedly sources source exclusive update watch analysis opinion " +
    "stock stocks share shares market markets company companies investors investor inc corp co ltd today week year " +
    "years month day what why how who where when will would could should can may might here there your you we our " +
    "his her their they he she them all any some one two three first last next top big biggest buy sell price " +
    "ai chip chips billion million trillion percent amid via per vs news live dec jan feb mar apr may jun jul aug sep oct nov " +
    "monday tuesday wednesday thursday friday saturday sunday get gets got make makes made take takes go goes now " +
    "has have had does did is was are were been being here's it's isn't aren't don't doesn't can't won't its " +
    "january february march april june july august september october november december rs inr usd crore lakh cr pm am"
  ).split(/\s+/)
);

const LOW_VALUE = /(\?|[a-z0-9%]\.\s+[A-Z]|prediction:|should you|is it time to|better .* stock|stocks? to buy|buy (now|right now)|motley|class action|securities fraud|law offices|lead plaintiff|how to pronounce|price prediction|forecast \d{4}|\bwatch\b:)/i;
const STRONG_OUTLETS = ["Reuters", "Bloomberg", "CNBC", "WSJ", "Financial Times", "AP", "Associated Press", "The New York Times", "Barron's", "MarketWatch", "Yahoo Finance", "Axios", "The Information"];

const CATEGORIES: Array<{ key: string; label: string; re: RegExp; lead: string }> = [
  { key: "policy", label: "Policy", re: /export|ban|tariff|sanction|regulat|antitrust|probe|government|congress|senate|white house|lutnick|trump|commerce|smuggl|scrutiny|license/i, lead: "On the policy side" },
  { key: "results", label: "Results", re: /earnings|revenue|guidance|quarter|profit|results|10-q|10-k|forecast|outlook|sales/i, lead: "On the numbers" },
  { key: "deals", label: "Deals", re: /deal|partner|acquir|invest|stake|contract|agreement|order|pay|leaseback|financing|ipo/i, lead: "On the deals side" },
  { key: "rivals", label: "Rivals", re: /rival|compet|versus|vs\.?|broadcom|amd|intel|huawei|qualcomm|google|tpu/i, lead: "From the competition" },
  { key: "market", label: "Market", re: /sell-?off|rally|slump|plunge|surge|lowest|highest|record high|erase|gains|losses|crash|stocks|shares (fall|rise|drop|jump)/i, lead: "In the market itself" },
  { key: "product", label: "Product", re: /launch|unveil|release|model|gpu|platform|product|upgrade|shield/i, lead: "On the product front" },
  { key: "macro", label: "Macro", re: /\bfed\b|rate (hike|cut)|interest rate|inflation|cpi|jobs report|treasury|yields?\b|recession|economy|central bank|rbi\b/i, lead: "On the macro side" },
  { key: "people", label: "People", re: /\bceo\b|\bcfo\b|executive|bonus|resign|appoint|\bhires?\b|absent/i, lead: "On the leadership side" },
];

const NEG = /halt|suspend|ban|probe|lawsuit|sue|fall|fell|drop|slump|cut|miss|warn|delay|crush|worr|scrutiny|smuggl|fraud|misery|down|lowest|erase|crash|sell-?off|strain|risk|reversal|absent|backs out|pullback|clouds|loss|plunge|tumble|slide/i;
const POS = /deal|partner|wins?\b|beat|surge|rise|rose|gain|record|launch|expand|invest|upgrade|growth|growing|rebound|rally|soar|jump|boost|cheer|selects|establish/i;

function words(s: string): string[] {
  return s.split(/\s+/).filter(Boolean);
}

function tokensOf(title: string, topicWords: Set<string>): string[] {
  return title
    .toLowerCase()
    .replace(/[’']s\b/g, "")
    .replace(/[^a-z0-9& -]/g, " ")
    .split(/\s+/)
    .map((w) => (w.length > 4 && w.endsWith("s") ? w.slice(0, -1) : w))
    .filter((w) => w.length > 2 && !STOP.has(w) && !topicWords.has(w));
}

export function cleanHeadline(t: string): string {
  return t
    .replace(/^\s*\[[^\]]+\]\s*/, "")
    .replace(/^(exclusive|breaking|update \d+)\s*[-:]?\s*/i, "")
    .replace(/,?\s+(sources say|source says|report says|reports say|people familiar say)$/i, "")
    .replace(/,?\s+[A-Z][A-Za-z ]{1,20} reports?$/, "")
    .replace(/\s+\((?:NASDAQ|NYSE)[^)]*\)|\s+\([A-Z.]+:(?:NASDAQ|NYSE)\)/g, "")
    .replace(/\s*[-–|]\s*report$/i, "")
    // feeds cut long titles mid-word ("…Domesticall..."): drop the broken last word
    .replace(/\s+\S+\s*(\.\.\.|…)$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

let LOWER_USE = new Map<string, number>();
const COMMON = new Set(
  ("a an the and or but of to in on at for from by with as is are its it up after over into than gives give offers offer " +
    "says said year years day days time pay paid halts halt stops stop shares stock stocks chips chip deal deals sale " +
    "plans plan new more report reports reportedly could would will may might can how why what who when where top " +
    "growing fastest customers customer rebound getting crushed history piled misery investors know drop rise falls " +
    "fall gains erase all since returned return backs out summit dinner absentee big one has have just only got cheap " +
    "right way down flat files delayed awards bonus retention million billion trillion team develop security systems " +
    "establish establishing new research group suspend suspends suspended exports export compliant approved sell sale " +
    "leaseback eyes ease spending strain move moves unusual flashes red warning light market markets").split(" ")
);
function isTitleCase(t: string): boolean {
  const ws = t.split(" ").filter((w) => /^[A-Za-z]/.test(w) && w.length > 3);
  return ws.length > 2 && ws.filter((w) => /^[A-Z]/.test(w)).length / ws.length > 0.75;
}
function sentenceCase(t: string): string {
  if (!isTitleCase(t)) return t;
  const parts = t.split(" ");
  return parts
    .map((w, i) => {
      if (i === 0 || /[.:!?]$/.test(parts[i - 1])) return w;
      if (!/^[A-Z][a-z’'-]+[,;]?$/.test(w)) return w; // acronyms, numbers, mixed case stay
      const low = w.toLowerCase().replace(/[,;]$/, "");
      if (NAMES.has(low)) return w;
      if (COMMON.has(low) || (LOWER_USE.get(low) || 0) >= 1 || dict().has(low)) return w.toLowerCase();
      return w;
    })
    .join(" ");
}

function shorten(t: string, max = 62): string {
  if (t.length <= max) return t;
  for (const sep of [" that ", " after ", " amid ", " as ", " while ", ", ", " to ease ", " in "]) {
    const i = t.indexOf(sep);
    if (i >= 24 && i <= max) return t.slice(0, i);
  }
  return t;
}

function asSentence(t: string): string {
  const s = t.trim().replace(/[.:;,\s]+$/, "");
  return /[.!?]$/.test(s) ? s : s + ".";
}

function cleanDesc(d: string | undefined): string {
  if (!d) return "";
  let s = d
    .replace(/^[A-Z][a-z]{2} \d{1,2} \([^)]+\)\s*[-–]\s*/, "")
    .replace(/^\([^)]+\)\s*[-–]\s*/, "")
    .replace(/\s*(\.\.\.|…)\s*$/, "…")
    .trim();
  if (s.endsWith("…")) {
    const body = s.slice(0, -1);
    const lastStop = body.lastIndexOf(". ");
    if (lastStop > 60) s = body.slice(0, lastStop + 1);
    else {
      const comma = body.lastIndexOf(",");
      s = comma > 60 ? body.slice(0, comma) + "." : "";
    }
  }
  const first = s.match(/^(.{40,260}?[.!?])(\s|$)/);
  if (first) s = first[1];
  if (/\bI\b|\bI'm\b|\bmy\b/.test(s)) return ""; // first-person opinion columns
  return s.length > 280 ? "" : s;
}

function ago(iso: string, now: number): string {
  const h = Math.max(0, (now - new Date(iso).getTime()) / 3600000);
  if (h < 1) return `${Math.max(1, Math.round(h * 60))}m ago`;
  if (h < 24) return `${Math.round(h)}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

function money(n: number, cur = "USD"): string {
  const sym = cur === "USD" ? "$" : cur === "EUR" ? "€" : cur === "GBP" ? "£" : cur === "INR" ? "₹" : "";
  return sym + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function pct(n: number, digits = 1): string {
  return `${Math.abs(n).toFixed(digits)}%`;
}

function listJoin(items: string[]): string {
  if (items.length <= 1) return items.join("");
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function shortName(topic: string, quoteName?: string): string {
  topic = coreTopic(topic);
  if (topic.length <= 28) return topic;
  return (quoteName || topic).replace(/,?\s+(Corporation|Corp\.?|Inc\.?|Ltd\.?|plc|Holdings|Group)$/i, "");
}

interface Cluster {
  items: Article[];
  tokens: Set<string>;
  sources: Set<string>;
  score: number;
  rep: Article;
  category: (typeof CATEGORIES)[number];
  tone: "pressure" | "support" | "watch";
  first: Article;
}

function cluster(articles: Article[], topicWords: Set<string>): Cluster[] {
  const groups: Array<{ items: Article[]; tokens: Set<string> }> = [];
  for (const a of articles) {
    const tk = new Set(tokensOf(a.title, topicWords));
    if (tk.size === 0) continue;
    let best: (typeof groups)[number] | null = null;
    let bestScore = 0;
    for (const g of groups) {
      let overlap = 0;
      tk.forEach((t) => g.tokens.has(t) && overlap++);
      const sim = overlap / Math.min(tk.size, 6);
      if (overlap >= 2 && sim >= 0.4 && sim > bestScore) {
        best = g;
        bestScore = sim;
      }
    }
    if (best) {
      best.items.push(a);
      if (best.tokens.size < 14) tk.forEach((t) => best!.tokens.add(t));
    } else groups.push({ items: [a], tokens: tk });
  }

  const now = Date.now();
  return groups
    .map((g) => {
      const sources = new Set(g.items.map((i) => i.source));
      const newest = Math.max(...g.items.map((i) => new Date(i.published).getTime()));
      const hours = (now - newest) / 3600000;
      const lowValue = g.items.every((i) => LOW_VALUE.test(i.title) || /motley fool/i.test(i.source));
      const score = (sources.size * 2 + g.items.length) * (hours < 12 ? 1.2 : 1) * (lowValue ? 0.15 : 1);
      const ranked = [...g.items].sort((a, b) => repScore(b) - repScore(a));
      const rep = ranked[0];
      const first = [...g.items].sort((a, b) => a.published.localeCompare(b.published))[0];
      const text = g.items.map((i) => i.title).join(" ");
      const category = CATEGORIES.find((c) => c.re.test(rep.title)) || CATEGORIES.find((c) => c.re.test(text)) || CATEGORIES[CATEGORIES.length - 1];
      const neg = (text.match(new RegExp(NEG.source, "gi")) || []).length;
      const pos = (text.match(new RegExp(POS.source, "gi")) || []).length;
      const tone: Cluster["tone"] = neg >= pos + 2 || (neg > 0 && pos === 0) ? "pressure" : pos >= neg + 2 || (pos > 0 && neg === 0) ? "support" : "watch";
      return { items: g.items, tokens: g.tokens, sources, score, rep, category, tone, first };
    })
    .sort((a, b) => b.score - a.score);
}

function repScore(a: Article): number {
  let s = 0;
  if (STRONG_OUTLETS.some((o) => a.source.toLowerCase().includes(o.toLowerCase()))) s += 3;
  if (cleanDesc(a.desc)) s += 2;
  if (LOW_VALUE.test(a.title)) s -= 5;
  const len = cleanHeadline(a.title).length;
  if (len > 110) s -= 2;
  if (len < 45) s -= 1;
  if (/^[A-Z][a-z]/.test(a.title) && a.title.split(" ").filter((w) => /^[a-z]/.test(w)).length > 2) s += 1; // sentence case
  return s;
}

let NAMES = new Set<string>();
let DICT: Set<string> | null = null;
function dict(): Set<string> {
  if (DICT) return DICT;
  DICT = new Set();
  try {
    const txt = require("fs").readFileSync("/usr/share/dict/words", "utf-8") as string;
    for (const w of txt.split("\n")) if (/^[a-z]+$/.test(w)) DICT.add(w);
  } catch {
    /* optional */
  }
  return DICT;
}

function learnCasing(articles: Article[]) {
  const capMid = new Map<string, number>();
  const lowMid = new Map<string, number>();
  for (const a of articles) {
    if (isTitleCase(a.title)) continue;
    const ws = a.title.replace(/[’']s\b/g, "").split(/\s+/);
    ws.forEach((w, i) => {
      const c = w.replace(/[^A-Za-z0-9&-]/g, "");
      if (!c || i === 0 || /[.:!?]$/.test(ws[i - 1])) return;
      const low = c.toLowerCase();
      if (/^[A-Z]/.test(c)) capMid.set(low, (capMid.get(low) || 0) + 1);
      else lowMid.set(low, (lowMid.get(low) || 0) + 1);
    });
  }
  LOWER_USE = lowMid;
  NAMES = new Set([...capMid.entries()].filter(([k, n]) => n > (lowMid.get(k) || 0) && (n >= 2 || !dict().has(k))).map(([k]) => k));
}

function themes(articles: Article[], topicWords: Set<string>): Array<{ term: string; count: number }> {
  const isCandidate = (w: string) => {
    const low = w.toLowerCase();
    if (low.length < 2 || STOP.has(low) || topicWords.has(low)) return false;
    if (/\d/.test(w) && /[A-Za-z]/.test(w)) return !/^\d+[KMB]$/i.test(w) && !/^Q\d$/i.test(w);
    if (/^[A-Z]{2,5}$/.test(w)) return low !== "ceo" && low !== "us" && low !== "uk";
    return /^[A-Z][a-z]/.test(w) && NAMES.has(low) && !/(s|ed|ing)$/.test(low) || (/^[A-Z][a-z]/.test(w) && NAMES.has(low) && !dict().has(low));
  };
  const counts = new Map<string, { n: number; forms: Map<string, number> }>();
  const pairs = new Map<string, number>();
  for (const a of articles) {
    const raw = a.title.replace(/[’']s\b/g, "").replace(/[^A-Za-z0-9& -]/g, " ").split(/\s+/).filter(Boolean);
    const seen = new Set<string>();
    raw.forEach((w, i) => {
      if (!isCandidate(w)) return;
      const low = w.toLowerCase();
      if (!seen.has(low)) {
        const c = counts.get(low) || { n: 0, forms: new Map() };
        c.n++;
        c.forms.set(w, (c.forms.get(w) || 0) + 1);
        counts.set(low, c);
        seen.add(low);
      }
      if (i > 0 && isCandidate(raw[i - 1])) {
        const k = `${raw[i - 1]} ${w}`;
        if (!seen.has(k)) pairs.set(k, (pairs.get(k) || 0) + 1);
        seen.add(k);
      }
    });
  }
  const list = [...counts.entries()]
    .filter(([low, c]) => c.n >= 2 && (c.n >= 4 || !dict().has(low)))
    .map(([low, c]) => ({ low, term: [...c.forms.entries()].sort((a, b) => b[1] - a[1])[0][0], count: c.n }));
  const byLow = new Map(list.map((x) => [x.low, x]));
  // Merge names that travel together ("Jensen" + "Huang" -> "Jensen Huang").
  for (const [pair, n] of pairs) {
    const [a, b] = pair.split(" ");
    const A = byLow.get(a.toLowerCase());
    const B = byLow.get(b.toLowerCase());
    if (!A || !B) continue;
    const lo = Math.min(A.count, B.count);
    const hi = Math.max(A.count, B.count);
    if (n >= 0.7 * lo && lo >= 0.3 * hi) {
      const keep = A.count >= B.count ? A : B;
      const drop = keep === A ? B : A;
      keep.term = pair;
      byLow.delete(drop.low);
    }
  }
  return [...byLow.values()]
    .map(({ term, count }) => ({ term, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
}

const TONE_LINE: Record<Cluster["tone"], string> = {
  pressure: "Read it as **pressure**.",
  support: "Read it as **support**.",
  watch: "No clear direction yet.",
};

const WHY: Record<string, string> = {
  policy: "Rules like these decide what the company can sell, and to whom, so the market reacts fast.",
  results: "Numbers like these reset what investors expect from the next quarter.",
  deals: "Deals of this size shape revenue for quarters, not days.",
  rivals: "When a rival gains ground, investors start asking who wins the next round of orders.",
  product: "New products matter when they change what customers buy next.",
  people: "Leadership headlines rarely change the numbers overnight, but they change the mood.",
  market: "Moves like this show how crowded the trade has become.",
  macro: "Big-picture moves like this hit everything at once, not just one name.",
};

export function writeBrief(r: Research, opts: { channel: string; host: string; template?: string; variant?: string }): Brief {
  const now = Date.now();
  const topic = r.topic.trim();
  const name = shortName(topic, r.quote?.name);
  const topicWords = new Set(
    [...tokensOf(topic, new Set()), ...topic.toLowerCase().split(/\s+/), ...(r.quote ? [r.quote.symbol.toLowerCase()] : [])].filter(Boolean)
  );
  const d = new Date(now);
  const date = d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  const dateShort = d.toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short" });

  // Only keep coverage that is actually about the topic.
  const relWords = [...topicWords].filter((w) => w.length > 2);
  const articles = r.articles.filter((a) => {
    const txt = `${a.title} ${a.desc || ""}`.toLowerCase();
    return relWords.length === 0 || relWords.some((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(txt));
  });
  if (articles.length < 5) throw new Error(`Only ${articles.length} relevant articles for "${topic}"`);
  learnCasing(articles);
  const outlets = [...new Set(articles.map((a) => a.source))];
  const outletRank = outlets
    .map((o) => ({ o, n: articles.filter((a) => a.source === o).length, strong: STRONG_OUTLETS.includes(o) }))
    .sort((a, b) => Number(b.strong) - Number(a.strong) || b.n - a.n)
    .map((x) => x.o);

  const clusters = cluster(articles, topicWords).filter((c) => !c.items.every((i) => LOW_VALUE.test(i.title)));
  if (clusters.length === 0) throw new Error(`No usable news found for "${topic}"`);
  const top = clusters[0];
  const others = clusters.slice(1).filter((c) => c.sources.size >= 1).slice(0, 6);
  const th = themes(articles, topicWords);
  const q = r.quote;
  const symShow = q ? q.symbol.replace(/\.(NS|BO)$/, "") : "";
  const noun = !q ? "stock" : q.type === "EQUITY" ? "stock" : q.type === "CRYPTOCURRENCY" ? "coin" : "price";

  /* ---------------- Section: top story ---------------- */
  const topTitle = sentenceCase(cleanHeadline(top.rep.title));
  const ranked = [...top.items].sort((a, b) => repScore(b) - repScore(a));
  const leadItem = ranked.find((i) => cleanDesc(i.desc)) || ranked.find((i) => cleanDesc(i.lead || ""));
  const rawDesc = leadItem ? cleanDesc(leadItem.desc) || cleanDesc(leadItem.lead || "") : "";
  const firstWord = rawDesc.split(" ")[0] || "";
  const lowerFirst = firstWord && !NAMES.has(firstWord.toLowerCase()) && !/^[A-Z]{2,}/.test(firstWord) && (COMMON.has(firstWord.toLowerCase()) || dict().has(firstWord.toLowerCase()));
  // the owner's rule: the voice never names an outlet ("reports say", not "According to <outlet>")
  const topDesc = rawDesc ? `Reports say ${lowerFirst ? firstWord.toLowerCase() + rawDesc.slice(firstWord.length) : rawDesc}` : "";
  const storyLines: Line[] = [];
  if (topDesc) storyLines.push({ id: "story-1", text: topDesc, cue: "lead" });
  if (top.sources.size >= 2) {
    storyLines.push({
      id: "story-2",
      text: top.sources.size >= 5 ? `Within hours, it was **everywhere**: ${top.sources.size} news sites ran it.` : `${top.sources.size} news sites ran it early.`,
      cue: "coverage",
    });
  } else {
    storyLines.push({ id: "story-2", text: `So far, **one report** carries it.`, cue: "coverage" });
  }
  storyLines.push({ id: "story-3", text: WHY[top.category.key] || WHY.market, cue: "why" });
  const story: Section = {
    id: "story",
    kind: "story",
    label: "Top story",
    color: COLORS.story,
    title: { id: "story-t", text: topTitle },
    summary: topTitle,
    meta: `${top.sources.size} outlets`,
    lines: storyLines,
    visual: {
      lead: { title: topTitle, source: top.rep.source, ago: ago(top.rep.published, now), desc: topDesc },
      related: top.items
        .filter((i) => i !== top.rep)
        .sort((a, b) => repScore(b) - repScore(a))
        .slice(0, 4)
        .map((i) => ({ title: cleanHeadline(i.title), source: i.source, ago: ago(i.published, now) })),
      outlets: top.sources.size,
      timeline: top.items.map((i) => Math.max(0, Math.min(1, (now - new Date(i.published).getTime()) / (72 * 3600000)))),
      category: top.category.label,
      categoryKey: top.category.label,
    },
  };

  /* ---------------- Section: trends ---------------- */
  const t3 = th.slice(0, 3);
  const trendLines: Line[] = [];
  if (t3.length) {
    trendLines.push({
      id: "trends-1",
      text: `A few names keep coming up again and again.`,
      cue: "bars",
    });
    trendLines.push({
      id: "trends-2",
      text: `**${t3[0].term}** above all${t3[1] ? `, then **${t3[1].term}**` : ""}${t3[2] ? ` and **${t3[2].term}**` : ""}.`,
      cue: "bar-0",
    });
  } else {
    trendLines.push({ id: "trends-1", text: `And people can't stop talking about it.`, cue: "bars" });
  }
  const searches = r.searches.slice(0, 5);
  if (searches.length >= 2) {
    trendLines.push({
      id: "trends-3",
      text: `On search, people are typing things like **"${searches[0]}"** and **"${searches[1]}"**.`,
      cue: "search",
    });
    trendLines.push({
      id: "trends-4",
      text: /price|stock|share/i.test(searches[0]) ? `That tells you where the interest is: the price first, the story second.` : `That's where the curiosity is right now.`,
      cue: "search",
    });
  }
  const trendTitle = t3.length >= 2 ? `${t3[0].term} and ${t3[1].term} lead the conversation` : `Where the attention is`;
  const trends: Section = {
    id: "trends",
    kind: "trends",
    label: "What's trending",
    color: COLORS.trends,
    title: { id: "trends-t", text: trendTitle },
    summary: t3.length ? `${listJoin(t3.map((t) => t.term))} dominate today's coverage` : `What people are reading and searching`,
    meta: `${articles.length} headlines · ${outlets.length} outlets`,
    lines: trendLines,
    visual: { themes: th.slice(0, 5), total: articles.length, searches },
  };

  /* ---------------- Section: market move ---------------- */
  let market: Section | null = null;
  if (q) {
    const dir = q.changePct >= 0 ? "rose" : "fell";
    const mTitle = `${name} ${dir} ${pct(q.changePct)} to ${money(q.price, q.currency)}`;
    const ml: Line[] = [];
    ml.push({
      id: "market-1",
      text: `It traded between **${money(q.dayLow, q.currency)}** and **${money(q.dayHigh, q.currency)}**, and closed ${money(Math.abs(q.change), q.currency)} ${q.change >= 0 ? "above" : "below"} the previous close.`,
      cue: "chart",
    });
    const nas = r.indices[0];
    const spx = r.indices[1];
    if (nas) {
      const diff = q.changePct - nas.changePct;
      const verdict =
        Math.abs(diff) < 0.6
          ? `so the ${noun} mostly moved with the market`
          : diff < 0
            ? "so this was more than a market-wide move"
            : "so it held up better than the market";
      ml.push({
        id: "market-2",
        text: `The ${nas.name} ${nas.changePct >= 0 ? "rose" : "fell"} **${pct(nas.changePct)}**${spx ? ` and the ${spx.name} ${spx.changePct >= 0 ? "rose" : "fell"} ${pct(spx.changePct)}` : ""}, ${verdict}.`,
        cue: "compare",
      });
    }
    if (q.low52 && q.high52) {
      const fromHigh = ((q.high52 - q.price) / q.high52) * 100;
      const nearLow = (q.price - q.low52) / q.low52 < 0.03;
      ml.push({
        id: "market-3",
        text: nearLow
          ? `That puts it right at the **bottom of its 52-week range**, near ${money(q.low52, q.currency)}.`
          : `It's now **${pct(fromHigh, 0)} below** its 52-week high of ${money(q.high52, q.currency)}.`,
        cue: "range",
      });
    } else if (q.series.length > 2) {
      const open = q.series[0].c;
      ml.push({
        id: "market-3",
        text: `It opened near ${money(open, q.currency)}, so most of the move came ${Math.abs(q.price - open) > Math.abs(q.prevClose - open) ? "during the session" : "before the bell"}.`,
        cue: "range",
      });
    }
    if (q.avgVolume && q.volume && q.type === "EQUITY") {
      const ratio = q.volume / q.avgVolume;
      ml.push({
        id: "market-4",
        text:
          q.type === "EQUITY"
            ? `Volume was ${Math.round(q.volume / 1e6)} million shares, **${ratio >= 1 ? `${ratio.toFixed(1)} times` : `below`}** the 30-day average.`
            : `Trading volume came in **${ratio >= 1 ? `${ratio.toFixed(1)} times` : `below`}** the 30-day average.`,
        cue: "volume",
      });
    }
    const qs = r.quarters;
    if (qs.length >= 5 && qs[qs.length - 1].revenue && qs[qs.length - 5].revenue) {
      const last = qs[qs.length - 1];
      const yoy = ((last.revenue! - qs[qs.length - 5].revenue!) / qs[qs.length - 5].revenue!) * 100;
      ml.push({
        id: "market-5",
        text: `Last quarter's revenue was **$${(last.revenue! / 1e9).toFixed(1)} billion**, ${yoy >= 0 ? "up" : "down"} ${pct(yoy, 0)} from a year earlier.`,
        cue: "income",
      });
    }
    market = {
      id: "market",
      kind: "market",
      label: "Market move",
      color: COLORS.market,
      title: { id: "market-t", text: mTitle },
      summary: `${symShow} ${q.changePct >= 0 ? "+" : "−"}${pct(q.changePct)} at ${money(q.price, q.currency)}`,
      meta: `${q.exchange} · ${q.intraday ? "today" : "last close"}`,
      lines: ml,
      visual: {
        symbol: q.symbol.replace(/\.(NS|BO)$/, ""),
        currency: q.currency,
        price: q.price,
        prevClose: q.prevClose,
        change: q.change,
        changePct: q.changePct,
        dayLow: q.dayLow,
        dayHigh: q.dayHigh,
        low52: q.low52,
        high52: q.high52,
        volume: q.volume,
        avgVolume: q.avgVolume,
        series: q.series.map((p) => p.c),
        seriesLabel: q.intraday ? "Today" : "3 months",
        indices: r.indices,
        quarters: r.quarters,
      },
    };
  }

  /* ---------------- Section: drivers ---------------- */
  const driverClusters = others.filter((c) => !LOW_VALUE.test(c.rep.title)).slice(0, 3);
  const dl: Line[] = [];
  driverClusters.forEach((c, i) => {
    const h = asSentence(sentenceCase(cleanHeadline(c.rep.title)));
    dl.push({ id: `drivers-${i + 1}a`, text: `${c.category.lead}: ${h}`, cue: `driver-${i}` });
    dl.push({ id: `drivers-${i + 1}b`, text: TONE_LINE[c.tone], cue: `driver-${i}` });
  });
  const tones = [top, ...driverClusters].map((c) => (c.tone === "pressure" ? -1 : c.tone === "support" ? 1 : 0) as number);
  const net = tones.reduce((a, b) => a + b, 0);
  const lean = net < 0 ? "negative" : net > 0 ? "positive" : "mixed";
  if (q) {
    const agrees = (net < 0 && q.changePct < 0) || (net > 0 && q.changePct > 0);
    dl.push({
      id: "drivers-sum",
      text: `Put together, today's news leans **${lean}**${lean === "mixed" ? "" : agrees ? `, which fits the ${q.changePct < 0 ? "drop" : "gain"} in the ${noun}` : `, even though the ${noun} ${q.changePct < 0 ? "fell" : "rose"}`}.`,
      cue: "meter",
    });
  } else {
    dl.push({ id: "drivers-sum", text: `Put together, today's news leans **${lean}**.`, cue: "meter" });
  }
  const drivers: Section = {
    id: "drivers",
    kind: "drivers",
    label: q ? "What's moving it" : "What's driving it",
    color: COLORS.drivers,
    title: { id: "drivers-t", text: q ? `What's pushing the ${noun} around` : `The stories behind the story` },
    summary: [...new Set(driverClusters.map((c) => c.category.label))].join(" · ") || "Other stories",
    meta: `${driverClusters.length} drivers · leans ${lean}`,
    lines: dl,
    visual: {
      drivers: driverClusters.map((c) => ({
        category: c.category.label,
        title: cleanHeadline(c.rep.title),
        source: c.rep.source,
        ago: ago(c.rep.published, now),
        outlets: c.sources.size,
        tone: c.tone,
      })),
      net,
      lean,
    },
  };

  /* ---------------- Section: watch ---------------- */
  const wl: Line[] = [];
  const watchItems: Array<{ title: string; body: string; icon: string }> = [];
  const unconfirmed = top.items.some((i) => /sources say|reportedly|report says|reports$|people familiar/i.test(i.title + " " + (i.desc || "")));
  const theme1 = th.find((t) => top.items.some((i) => i.title.includes(t.term)))?.term || th[0]?.term || top.category.label.toLowerCase();
  wl.push({
    id: "watch-1",
    text: unconfirmed
      ? `First, confirmation. The ${theme1} story is still based on sources, so watch for a **statement from ${name}** itself.`
      : `First, follow-ups on the ${theme1} story, since that's where **most of the coverage** is.`,
    cue: "watch-0",
  });
  watchItems.push({ title: unconfirmed ? "Official confirmation" : `More on ${theme1}`, body: topTitle, icon: "check" });
  if (q) {
    const level = q.low52 && (q.price - q.low52) / q.low52 < 0.05 ? q.low52 : q.dayLow;
    const what = level === q.low52 ? "its 52-week low" : "today's low";
    wl.push({
      id: "watch-2",
      text: `Second, the price. ${what === "its 52-week low" ? "A" : "A"} close below **${money(level, q.currency)}**, ${what}, would ${what === "its 52-week low" ? "be a new one-year low" : "extend the slide"}.`,
      cue: "watch-1",
    });
    watchItems.push({ title: `Key level: ${money(level, q.currency)}`, body: `${what[0].toUpperCase()}${what.slice(1)}`, icon: "chart" });
  }
  const d2 = driverClusters.find((c) => c.category.key !== "market") || driverClusters[0];
  if (d2) {
    wl.push({
      id: "watch-3",
      text: `${q ? "And third" : "Second"}, ${d2.category.label.toLowerCase()}. ${asSentence(sentenceCase(cleanHeadline(d2.rep.title)))} Any update there could move things again.`,
      cue: `watch-${watchItems.length}`,
    });
    watchItems.push({ title: d2.category.label, body: cleanHeadline(d2.rep.title), icon: "bolt" });
  }
  const watch: Section = {
    id: "watch",
    kind: "watch",
    label: "What to watch",
    color: COLORS.watch,
    title: { id: "watch-t", text: "What to watch next" },
    summary: watchItems.map((w) => w.title).join(" · "),
    meta: `${watchItems.length} things to track`,
    lines: wl,
    visual: { items: watchItems },
  };

  const sections = [story, trends, ...(market ? [market] : []), drivers, watch];

  /* ---------------- Host lines ---------------- */
  /* ---------------- Cold open: the three strongest facts, said fast ---------------- */
  const hook: Line[] = [{ id: "hook-1", text: asSentence(shorten(topTitle, 70)) }];
  const facts: Brief["facts"] = [{ big: shorten(topTitle, 70), small: dateShort, tone: top.tone === "pressure" ? "down" : top.tone === "support" ? "up" : "flat" }];
  if (q) {
    hook.push({ id: "hook-2", text: `The ${noun} ${q.changePct >= 0 ? "rose" : "fell"} **${pct(q.changePct)}**${Math.abs(q.changePct) >= 2 ? " in a single session" : " today"}.` });
    facts.push({ big: `${q.changePct >= 0 ? "+" : "−"}${pct(q.changePct)}`, small: `${symShow} · ${money(q.price, q.currency)}`, tone: q.changePct >= 0 ? "up" : "down" });
  } else {
    facts.push({ big: String(articles.length), small: "news stories in 3 days", tone: "flat" });
  }
  hook.push({ id: "hook-3", text: `But the part nobody's telling you? That's what matters.` });
  facts.push({ big: `${top.sources.size}`, small: "news sites on it", tone: "flat" });

  const intro: Line[] = [
    { id: "intro-1", text: `Hey, welcome to ${opts.channel}.` },
    { id: "intro-2", text: `Every day I take one name and go through the news, the trends, and the money, so you don't have to.` },
    { id: "intro-3", text: `Today, it's all about **${name}**.` },
  ];
  const workspace: Line[] = [{ id: "ws-1", text: `Let me pull up everything published in the last three days.` }];
  const prep: Line[] = [
    { id: "prep-1", text: `Skipping what you already know.` },
    { id: "prep-2", text: `Keeping only what's new${q ? ", plus the real numbers" : ""}.` },
  ];
  const parts: Array<{ phrase: string; key: string }> = [
    { phrase: "the top story", key: "story" },
    { phrase: "what's trending", key: "trends" },
    ...(market ? [{ phrase: "the market move", key: "market" }] : []),
    { phrase: q ? `what's moving the ${noun}` : "what's driving it", key: "drivers" },
    { phrase: "what to watch", key: "watch" },
  ];
  const partText = parts.map((p, i) => (i === parts.length - 1 ? `and ${p.phrase}` : p.phrase)).join(", ");
  const board: Line[] = [
    { id: "board-1", text: `Here's the whole picture in ${["zero", "one", "two", "three", "four", "five", "six"][parts.length]} parts: ${partText}.`, marks: parts },
    { id: "board-2", text: `Let's start with the big one.` },
  ];

  const tk: Line[] = [];
  tk.push({ id: "tk-1", text: asSentence(shorten(topTitle)), cue: "tk-0" });
  if (q) tk.push({ id: "tk-2", text: `${name} ${q.changePct >= 0 ? "rose" : "fell"} ${pct(q.changePct)}${r.indices[0] ? `, while the ${r.indices[0].name} ${r.indices[0].changePct >= 0 ? "rose" : "fell"} ${pct(r.indices[0].changePct)}` : ""}.`, cue: "tk-1" });
  if (t3[0]) tk.push({ id: "tk-3", text: `${t3[0].term} is the name to know in today's coverage.`, cue: `tk-${tk.length}` });
  const takeaways = tk;
  const outro: Line[] = [
    { id: "outro-1", text: `That's the brief for today.` },
    { id: "outro-2", text: `If it helped, subscribe, and I'll see you tomorrow.` },
  ];

  const prepFeed = articles
    .filter((a) => !LOW_VALUE.test(a.title))
    .slice(0, 24)
    .map((a) => ({ title: cleanHeadline(a.title), source: a.source, ago: ago(a.published, now) }));

  const pickImg = (c: Cluster) => c.items.map((i) => i.image).filter((x): x is string => !!x).slice(0, 3);
  // Openly licensed picture search works best with short entity names, not whole headlines.
  const entityOf = (title: string) => {
    const words = cleanHeadline(title).replace(/[’']s\b/g, "").split(/\s+/);
    const found: string[] = [];
    for (let i = 1; i < words.length; i++) {
      const w = words[i].replace(/[^A-Za-z0-9&-]/g, "");
      if (w && /^[A-Z]/.test(w) && NAMES.has(w.toLowerCase()) && !topicWords.has(w.toLowerCase())) found.push(w);
    }
    return found[0] || "";
  };
  const storyEntity = entityOf(top.rep.title);
  const isCrypto = q?.type === "CRYPTOCURRENCY";
  const isCompany = q?.type === "EQUITY" || (!q && /\b(inc|corp|company|ltd|group|industries)\b/i.test(r.articles.map((a) => a.title).join(" ")));
  const brandWords = th.slice(0, 6).map((t) => t.term.toLowerCase());
  const ctx = isCrypto
    ? ["crypto", "coin", "btc", "eth", "blockchain", "token", "mining", "bitcoin", "ethereum"]
    : isCompany
      ? ["inc", "corp", "company", "logo", "store", "headquarters", "hq", "office", "campus", "building", "factory", "plant", "ceo", "keynote", "conference", "event", "product", "launch", "shop", "showroom", "brand", "sign", ...brandWords]
      : [];
  const longName = (q?.name || "").replace(/[,.]/g, "").trim();
  const nameHead = name.split(/\s+/)[0];
  const images: Record<string, ImageSlot> = {
    story: {
      label: "Top story hero, cold open background, overview card",
      queries: [`${name} ${storyEntity}`.trim(), longName, `${name} headquarters`, `${name} store`, name].filter(Boolean),
      must: [name, nameHead],
      ctx,
      urls: pickImg(top),
    },
    topic: { label: "Topic picture: home screen, recap, end card", queries: [`${name} logo`, longName, `${name} headquarters`, `${name} store`, name].filter(Boolean), must: [name, nameHead], ctx },
    trends: {
      label: "What's trending backdrop",
      queries: [t3[0] ? `${name} ${t3[0].term}` : "", t3[0]?.term.includes(" ") ? t3[0].term : "", longName || name].filter(Boolean),
      must: [name, ...(t3[0]?.term.includes(" ") ? [t3[0].term] : [])],
      ctx,
    },
    market: { label: "Market move backdrop", queries: ["stock exchange", "stock market trading", "stock ticker"], must: ["stock", "exchange", "trading", "market", "ticker"] },
    ...Object.fromEntries(
      driverClusters.map((c, i) => {
        const ent = entityOf(c.rep.title);
        return [`driver-${i}`, { label: `What's moving it, card ${i + 1}`, queries: [`${name} ${ent}`.trim(), ent, longName || name].filter(Boolean), must: ent && ent.includes(" ") ? [ent, name] : [name], ctx: ent && ent.includes(" ") ? [] : ctx, urls: pickImg(c) }];
      })
    ),
  };

  const cat = r.category && EDITIONS.includes(r.category) ? r.category : undefined;
  const theme = pickTheme(topic, !!q, articles.map((a) => a.title).join(" "), opts.template, cat);
  const ticker: Brief["ticker"] = [];
  if (q) ticker.push({ label: symShow, value: money(q.price, q.currency), change: q.changePct });
  r.indices.forEach((ix) => ticker.push({ label: ix.name, change: ix.changePct }));
  const topics = [...t3.map((t) => t.term), ...th.slice(3).map((t) => t.term), ...searches.slice(0, 3)].slice(0, 8);

  // YouTube title: headline first (it already names the topic most of the time), price move as a tag, ≤ 100 chars.
  const suffix = q ? ` | ${symShow} ${q.changePct >= 0 ? "+" : "−"}${pct(q.changePct)}` : "";
  const startsWithName = topTitle.toLowerCase().startsWith(name.toLowerCase().split(" ")[0]);
  const head = startsWithName ? topTitle : `${name}: ${topTitle}`;
  const fit = (t: string, max: number) => (t.length <= max ? t : shorten(t, max).length <= max ? shorten(t, max) : t.slice(0, max).replace(/\s+\S*$/, ""));
  const title = fit(head, 100 - suffix.length) + suffix;
  const bestLink = (c: Cluster) => {
    const direct = [...c.items].sort((a, b) => repScore(b) - repScore(a)).find((i) => i.origin !== "gnews" && /^https?:/.test(i.url));
    return direct || c.rep;
  };
  const unwrap = (u: string) => {
    try {
      const x = new URL(u);
      if (/bing\.com$/.test(x.hostname) && x.searchParams.get("url")) return x.searchParams.get("url")!;
    } catch {
      /* keep */
    }
    return u;
  };
  const refs = [top, ...driverClusters].map((c) => {
    const a = bestLink(c);
    return { source: a.source, title: cleanHeadline(a.title), url: unwrap(a.url) };
  });
  const description = `${name}: ${shorten(topTitle, 90)}.${q ? ` ${symShow} ${q.changePct >= 0 ? "rose" : "fell"} ${pct(q.changePct)} to ${money(q.price, q.currency)}.` : ""} The news, the trends and what's moving it, ${date}.`;

  const brief: Brief = {
    lang: "en",
    vars: { name, headlines: articles.length, outlets: outlets.length, storyOutlets: top.sources.size, hasMarket: !!q, parts: parts.map((p) => p.key) },
    topic,
    channel: opts.channel,
    host: opts.host,
    date,
    dateShort,
    title,
    prompt: `${name}: latest news, trends & market impact`,
    hook,
    facts,
    theme,
    images,
    ticker,
    topics,
    stats: { headlines: articles.length, outlets: outlets.length, searches: r.searches.length },
    intro,
    workspace,
    prep,
    board,
    sections,
    takeaways,
    outro,
    prepFeed,
    sources: outletRank.slice(0, 14),
    searches,
    suggestions: searches.slice(0, 3),
    description,
    refs,
    tags: [name, q?.symbol || "", "stock market", "market news", ...t3.map((t) => t.term), "daily brief"].filter(Boolean),
  };
  // every edition gets the storytelling treatment; general topics keep the classic templates
  {
    applyHype(brief, {
      cat: cat || "general",
      r,
      name,
      q,
      top,
      rest: others.filter((c) => !driverClusters.includes(c) && !LOW_VALUE.test(c.rep.title)),
      articles,
      outlets,
      th,
      searches,
      topTitle,
      topDesc,
      now,
      symShow,
      imageCtx: ctx,
      variant: opts.variant,
      f: { clean: cleanHeadline, sentence: sentenceCase, shorten, asSentence, ago, money, pct, listJoin },
    });
  }
  return brief;
}

export function plain(text: string): string {
  return text.replace(/\*\*/g, "");
}

export function allLines(b: Brief): Line[] {
  return [
    ...b.hook,
    ...b.intro,
    ...b.workspace,
    ...b.prep,
    ...b.board,
    ...b.sections.flatMap((s) => [s.title, ...s.lines]),
    ...b.takeaways,
    ...b.outro,
  ];
}

export { words };
