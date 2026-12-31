import { LineSound, parseSound } from "./scenesound.js";
import { WowMark, parseWow } from "./wow.js";
import { PipMark, parsePip } from "./pip.js";
import { isSentenceMark, markOf } from "./gapplan.js";
import * as fs from "fs";
import * as path from "path";
import { spawnSync } from "child_process";
import { Brief, ImageSlot, Line, Section } from "./brief.js";
import { log, slugify } from "./util.js";

/**
 * Master script → briefs. One Markdown file (script.md) holds everything a video needs: the words (long video and
 * Short), the numbers on screen, the comparison pairs, and which picture shows on which line (scene numbers 1, 2, 3…
 * that map to images/1.jpg, images/2.jpg…). The pipeline turns it into brief.json / brief.short.json and runs
 * pictures → voice → check → audio → render from there. Format: docs/master-script.md.
 */

export interface SLine {
  text: string;
  imgs: string[];
  cue?: string; // "2" (2nd visual item), "twist", or "-" for none
  say?: string;
  vs?: string[];
  mood?: Line["mood"];
  pause?: number; // seconds of silence after the line
  pips?: PipMark[]; // "[pip gift @present]": what Pip turns into, see pip.ts
  wows?: WowMark[]; // "[wow assemble ~4 | 1,519 CLIPS]": a big designed effect after this line, see wow.ts
  sounds?: LineSound[]; // "[sound van-door @silver 0.7 +0.2]": a real recording from RUN/sounds/
}
export interface SSection {
  id: string;
  kind: Section["kind"];
  label: string;
  title: SLine | null;
  props: Record<string, string>;
  rows: string[][];
  lines: SLine[];
}
export interface Part {
  hook: SLine[];
  intro: SLine[];
  workspace: SLine[];
  prep: SLine[];
  board: SLine[];
  sections: SSection[];
  recap: SLine[];
  outro: SLine[];
  facts: string[][];
}
export interface SceneImage {
  n: string;
  desc: string;
  link?: string;
  query?: string;
  must?: string[];
  /** exact Wikimedia Commons file names (credit and licence are read from Commons) */
  files?: string[];
  prefer?: "wide" | "tall";
  /** a file from the owner's picture folder (~/Videos/_owner-pictures/<story>/): always wins, tier owner-supplied */
  owner?: string;
  /** poster | promo | hero | person | place | scene (news plan §7/§8) */
  role?: string;
  /** who is in the picture (pageviews ranking, A→B→A check) */
  person?: string;
  /** rights holder of an official promo/poster picture ("BCCI", "Marvel Studios") */
  credit?: string;
}
export interface ScriptDoc {
  meta: Record<string, string>;
  long: Part;
  short: Part | null;
  images: SceneImage[];
}

const KINDS = ["story", "trends", "market", "drivers", "watch", "coverage", "profile", "people", "numbers", "gallery", "twist"];
// each genre's templates in order of preference; a script without "template:" gets the first one its last few videos did not use
const GENRE_TEMPLATES: Record<string, string[]> = {
  movie: ["trailer", "fanpulse", "streamer", "comic", "cover", "premiere", "marquee", "keynote"],
  series: ["binge", "streamer", "trailer", "cover"],
  comparison: ["faceoff", "fanpulse", "comic", "trailer", "cover", "championship"],
  bollywood: ["firstday", "fanpulse", "faceoff", "trailer", "comic"],
};
const GENRE_ALIAS: Record<string, string> = { film: "movie", "web series": "series", show: "series", versus: "comparison", vs: "comparison", desi: "bollywood", "hindi film": "bollywood", "box office clash": "bollywood" };
const emptyPart = (): Part => ({ hook: [], intro: [], workspace: [], prep: [], board: [], sections: [], recap: [], outro: [], facts: [] });

/* ---------------- parsing ---------------- */

/** "[1, 2]" / "[img 3]" / "[cue 2]" / "[say: …]" / "[vs: A | B]" / "[pause 0.8]" / "[punch]" tags at the end of a line */
function parseLine(raw: string): SLine {
  let text = raw.trim();
  const l: SLine = { text: "", imgs: [] };
  if (/^🎯\s*/.test(text)) {
    l.mood = "punch";
    text = text.replace(/^🎯\s*/, "");
  }
  text = text.replace(/\[([^\]]*)\]/g, (m, inner: string) => {
    const s = inner.trim();
    let mm: RegExpMatchArray | null;
    if ((mm = s.match(/^(?:img|pic|pics|image|images)?\s*:?\s*(\d+(?:\s*[,&+ ]\s*\d+)*)$/i))) {
      l.imgs.push(...mm[1].split(/[^\d]+/).filter(Boolean));
      return "";
    }
    if ((mm = s.match(/^cue\s*:?\s*(.+)$/i))) return (l.cue = mm[1].trim()), "";
    if ((mm = s.match(/^say\s*:\s*(.+)$/i))) return (l.say = mm[1].trim()), "";
    if ((mm = s.match(/^vs\s*:\s*(.+)$/i))) return (l.vs = mm[1].split("|").map((x) => x.trim()).filter(Boolean)), "";
    if ((mm = s.match(/^pause\s*:?\s*([\d.]+)?\s*s?$/i))) return (l.pause = mm[1] ? Math.min(26, parseFloat(mm[1])) : 0.7), "";
    if ((mm = s.match(/^sound\s*:?\s+(.+)$/i))) return (l.sounds ||= []).push(parseSound(mm[1])), "";
    if ((mm = s.match(/^wow\s*:?\s+(.+)$/i))) return (l.wows ||= []).push(parseWow(mm[1])), "";
    if ((mm = s.match(/^pip\s*:?\s+(.+)$/i))) return (l.pips ||= []).push(parsePip(mm[1])), "";
    if ((mm = s.match(/^(punch|hook|twist|tease|cta|body)$/i))) return (l.mood = mm[1].toLowerCase() as Line["mood"]), "";
    return m; // not a tag: keep it in the text
  });
  l.text = text.replace(/\s{2,}/g, " ").trim();
  return l;
}

const LIST = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/;

function parseScript(src: string): ScriptDoc {
  const doc: ScriptDoc = { meta: {}, long: emptyPart(), short: null, images: [] };
  let body = src.replace(/\r/g, "");
  // front matter
  const fm = body.match(/^---\n([\s\S]*?)\n---\n?/);
  if (fm) {
    for (const ln of fm[1].split("\n")) {
      const m = ln.match(/^\s*([\w-]+)\s*:\s*(.*?)\s*(?:\s#(?:\s.*)?)?$/);
      if (m) doc.meta[m[1].toLowerCase().replace(/-/g, "_")] = m[2].replace(/^["']|["']$/g, "");
    }
    body = body.slice(fm[0].length);
  }
  body = body.replace(/<!--[\s\S]*?-->/g, "");
  let part: Part = doc.long;
  let block = "";
  let sec: SSection | null = null;
  const HEAD = /^#{1,3}\s+(short\s+)?(hook|intro|workspace|prep|board|section|recap|takeaways|outro|facts|images|notes)\b\s*:?\s*(.*)$/i;
  for (const raw of body.split("\n")) {
    const ln = raw.trimEnd();
    if (!ln.trim() || /^\s*\/\//.test(ln)) continue;
    const h = ln.match(HEAD);
    if (h) {
      part = h[1] ? (doc.short ||= emptyPart()) : doc.long;
      block = h[2].toLowerCase();
      if (block === "takeaways") block = "recap";
      sec = null;
      if (block === "section") {
        const bits = h[3].split("|").map((x) => x.trim());
        let [id, kind, label] = bits.length >= 3 ? bits : bits.length === 2 ? [slugify(bits[1]), bits[0], bits[1]] : [slugify(bits[0] || "part"), "profile", bits[0] || "Part"];
        kind = kind.toLowerCase();
        if (!KINDS.includes(kind)) kind = kind === "stats" || kind === "number" ? "numbers" : kind === "versus" || kind === "compare" ? "profile" : "profile";
        id = slugify(id) || `s${part.sections.length + 1}`;
        sec = { id, kind: kind as Section["kind"], label: label || id, title: null, props: {}, rows: [], lines: [] };
        part.sections.push(sec);
      }
      continue;
    }
    if (/^#{1,3}\s/.test(ln)) {
      // any other heading (e.g. "# LONG VIDEO", "## SHORT") switches the part when it says so, otherwise it is a comment
      if (/\bshort\b/i.test(ln)) part = doc.short ||= emptyPart();
      else if (/\blong\b/i.test(ln)) part = doc.long;
      block = "";
      sec = null;
      continue;
    }
    const list = ln.match(LIST);
    if (block === "images") {
      const m = ln.match(/^\s*(?:[-*•]\s*)?(\d+)\s*[.):-]?\s+(.*)$/);
      if (!m) continue;
      const parts = m[2].split(/\|(?![^()]*\))/).map((x) => x.trim()).filter(Boolean); // a bar inside (…) belongs to the label
      const im: SceneImage = { n: m[1], desc: parts.shift() || `picture ${m[1]}` };
      for (const p of parts) {
        let mm: RegExpMatchArray | null;
        if (/^https?:\/\//i.test(p)) im.link = p;
        else if ((mm = p.match(/^(?:q|query|search)\s*:\s*(.+)$/i))) im.query = mm[1];
        else if ((mm = p.match(/^must\s*:\s*(.+)$/i))) im.must = mm[1].split(",").map((x) => x.trim()).filter(Boolean);
        else if ((mm = p.match(/^(?:file|commons)\s*:\s*(?:File:)?(.+)$/i))) (im.files ||= []).push(decodeURIComponent(mm[1].trim()).replace(/_/g, " "));
        else if ((mm = p.match(/^owner\s*:\s*(.+)$/i))) im.owner = mm[1].trim();
        else if ((mm = p.match(/^role\s*:\s*(.+)$/i))) im.role = mm[1].trim().toLowerCase();
        else if ((mm = p.match(/^person\s*:\s*(.+)$/i))) im.person = mm[1].trim();
        else if ((mm = p.match(/^(?:credit|rights)\s*:\s*(.+)$/i))) im.credit = mm[1].trim().replace(/^©\s*/, "");
        else if (/^(wide|tall)$/i.test(p)) im.prefer = p.toLowerCase() as "wide" | "tall";
        else im.query = im.query || p;
      }
      doc.images.push(im);
      continue;
    }
    if (block === "facts") {
      if (list) part.facts.push(list[1].split("|").map((x) => x.trim()));
      continue;
    }
    if (sec) {
      const kv = ln.match(/^\s*(title|summary|meta|kicker|description|detail|image|big|small|tone)\s*:\s*(.+)$/i);
      if (kv) {
        const k = kv[1].toLowerCase();
        if (k === "title") sec.title = parseLine(kv[2]);
        else sec.props[k] = kv[2].trim();
        continue;
      }
      const row = ln.match(/^\s*>\s*(.+)$/);
      if (row) {
        sec.rows.push(row[1].split("|").map((x) => x.trim()));
        continue;
      }
      if (list) sec.lines.push(parseLine(list[1]));
      continue;
    }
    if (list && block && block in part) (part as any)[block].push(parseLine(list[1]));
  }
  return doc;
}

/* ---------------- spoken form ---------------- */

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
function words99(n: number): string {
  if (n < 20) return ONES[n];
  return TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : "");
}
/** "17.5" → "seventeen and a half"; other decimals stay digits (the voice reads them well) */
function half(num: string): string {
  const m = num.match(/^(\d+)\.5$/);
  if (m && +m[1] < 100) return `${words99(+m[1])} and a half`;
  return num;
}
const SCALE: Record<string, string> = { k: "thousand", m: "million", mn: "million", b: "billion", bn: "billion", t: "trillion", cr: "crore", l: "lakh" };

/** What the voice should say for a displayed line: "$270M" → "270 million dollars", "₹17.5 Cr" → "seventeen and a half
 *  crore rupees", "96%" → "96 percent", "C+" → "C plus", "65mm" → "65 millimetre", "~what~" → "what". Display keeps digits. */
export function spokenForm(text: string): string {
  let t = text.replace(/\*\*/g, "").replace(/~([^~\s]+)~/g, "$1");
  t = t.replace(/([$₹€£])\s?(\d[\d,]*(?:\.\d+)?)(?:\s?(k|m|mn|b|bn|t|cr|l|thousand|million|billion|trillion|crore|lakh)\b)?/gi, (_m, cur: string, num: string, sc?: string) => {
    const unit = sc ? SCALE[sc.toLowerCase()] || sc.toLowerCase() : "";
    const money = { $: "dollars", "₹": "rupees", "€": "euros", "£": "pounds" }[cur] || "";
    const n = unit ? half(num.replace(/,/g, "")) : num;
    return [n, unit, money].filter(Boolean).join(" ");
  });
  t = t.replace(/\b(\d+(?:\.\d+)?)\s?(cr|crore|lakh|million|billion)\b/gi, (_m, num: string, sc: string) => `${half(num)} ${SCALE[sc.toLowerCase()] || sc.toLowerCase()}`);
  t = t.replace(/(\d)\s?%/g, "$1 percent");
  t = t.replace(/\b([A-F])\+(?=\s|$|[.,!?])/g, "$1 plus");
  t = t.replace(/\b(\d+)\s?mm\b/g, "$1 millimetre");
  t = t.replace(/\b(\d+)\s?(?:hrs?)\b/g, "$1 hours");
  t = t.replace(/\bvs\.?\b/gi, "versus");
  return t.replace(/\s{2,}/g, " ").trim();
}

/** "~what~" in the script: the caption shows the stretched word ("whaaaat") and the voice draws it out (see voice.ts). */
function stretchDisplay(text: string): string {
  return text.replace(/~([^~\s]+)~/g, (_m, w: string) => {
    const v = w.match(/[aeiouy]+/i);
    if (!v || v.index === undefined) return w + "…";
    const at = v.index + v[0].length;
    return w.slice(0, at) + v[0].slice(-1).repeat(4) + w.slice(at);
  });
}

/* ---------------- building the briefs ---------------- */

/** A lone `~` between two sentences asks for a quick pickup (60–90 ms) instead of the full pause: at the start of a
 *  line it joins the line before, at the end the line after, between sentences the sentence before it (ordinal k =
 *  the k-th sentence end of the line). Removed from the text. */
export function pickupMarks(text: string): { text: string; pickups: number[]; start: boolean; end: boolean } {
  const ws = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  const pickups: number[] = [];
  let start = false;
  let end = false;
  let sent = 0;
  ws.forEach((w, i) => {
    if (w === "~") {
      if (!out.length) start = true;
      else if (i === ws.length - 1) end = true;
      else if (isSentenceMark(markOf(out[out.length - 1].replace(/\*\*/g, ""), ws[i + 1]))) pickups.push(sent - 1);
      return;
    }
    out.push(w);
    if (isSentenceMark(markOf(w.replace(/\*\*/g, ""), ws[i + 1] || ""))) sent++;
  });
  return { text: out.join(" "), pickups, start, end };
}

function toLine(id: string, s0: SLine, slotOf: (n: string) => string): Line & { pause?: number; stretch?: string[]; vs?: string[] } {
  const pk = pickupMarks(s0.text);
  const s: SLine = { ...s0, text: pk.text, say: s0.say ? pickupMarks(s0.say).text : s0.say };
  const stretched = [...s.text.matchAll(/~([^~\s]+)~/g)].map((m) => m[1]);
  const text = stretchDisplay(s.text);
  const out: Line & { pause?: number; stretch?: string[]; vs?: string[] } = { id, text };
  const spoken = spokenForm(s.text);
  if (s.say) out.say = spokenForm(s.say);
  else if (spoken !== text.replace(/\*\*/g, "")) out.say = spoken;
  if (s.mood) out.mood = s.mood;
  if (s.imgs.length) out.slot = s.imgs.length === 1 ? slotOf(s.imgs[0]) : s.imgs.map(slotOf);
  if (s.vs?.length) out.vs = s.vs;
  if (s.pause) out.pause = s.pause;
  if (s.sounds?.length) out.sounds = s.sounds;
  if (s.wows?.length) out.wows = s.wows;
  if (s.pips?.length) out.pips = s.pips;
  if (stretched.length) out.stretch = stretched;
  if (pk.pickups.length) (out as any).pickups = pk.pickups;
  if (pk.start) (out as any).pickupStart = true;
  if (pk.end) (out as any).pickupEnd = true;
  return out;
}

const tone = (x?: string): "up" | "down" | "flat" => (/^(up|down|flat)$/i.test(x || "") ? (x!.toLowerCase() as any) : "flat");
const CUE_PREFIX: Record<string, string> = { numbers: "stat", profile: "fact", people: "person", watch: "watch", gallery: "item" };

function buildSection(s: SSection, accent: string, slotOf: (n: string) => string, short: boolean, index: number): Section {
  const p = s.props;
  const r = s.rows;
  let visual: any = {};
  switch (s.kind) {
    case "numbers":
      visual = { stats: r.map((x) => ({ big: x[0], small: x[1] || "", tone: tone(x[2]) })) };
      break;
    case "people":
      visual = { people: r.map((x) => ({ name: x[0], role: x[1] || "", slot: x[2] ? slotOf(x[2].replace(/^img\s*/i, "")) : undefined })) };
      break;
    case "watch":
      visual = { items: r.map((x) => ({ title: x[0], body: x[1] || "", icon: x[2] || "bolt" })) };
      break;
    case "gallery":
      visual = { items: r.map((x) => ({ slot: slotOf(x[0].replace(/^img\s*/i, "")), title: x[1] || "", source: x[2] || "" })) };
      break;
    case "twist": {
      const x = r[0] || [p.big || "", p.small || "", p.tone || "flat"];
      visual = { kicker: p.kicker || s.label, big: x[0], small: x[1] || "", tone: tone(x[2]), detail: p.detail || x[3] || "" };
      if (p.image) visual.slot = slotOf(p.image);
      break;
    }
    default:
      // profile (and anything else): label | value rows, a description and one picture
      visual = { facts: r.map((x) => ({ label: x[0], value: x.slice(1).join(" · ") })), description: p.description || "" };
      if (p.image) visual.image = slotOf(p.image);
  }
  const lines: Line[] = [];
  let k = 0;
  let item = 0;
  let punch = 0;
  const nItems = (visual.stats || visual.people || visual.items || visual.facts || []).length;
  for (const sl of s.lines) {
    const isPunch = sl.mood === "punch";
    const id = isPunch ? `${s.id}-p${punch++ ? punch : ""}` : `${s.id}-${++k}`;
    const L = toLine(id, sl, slotOf);
    // the cursor / highlight follows the visual items in order unless the line names one ([cue 2], [cue -])
    if (sl.cue === "-") delete L.cue;
    else if (sl.cue && /^\d+$/.test(sl.cue) && CUE_PREFIX[s.kind]) L.cue = `${CUE_PREFIX[s.kind]}-${+sl.cue - 1}`;
    else if (sl.cue) L.cue = sl.cue;
    else if (s.kind === "twist" && !lines.some((x) => x.cue === "twist") && !isPunch) L.cue = "twist";
    else if (!isPunch && CUE_PREFIX[s.kind] && item < nItems) L.cue = `${CUE_PREFIX[s.kind]}-${item++}`;
    if (isPunch && !L.mood) L.mood = "punch";
    lines.push(L);
  }
  const title = s.title || { text: s.label, imgs: [] };
  // the voice never reads a chapter's number ("One: the crossover", "1. The price tag"): themes show it on screen
  const tl = toLine(`${s.id}-t`, { ...title, text: unnumbered(title.text), say: title.say && unnumbered(title.say) }, slotOf);
  void short;
  void index;
  return { id: s.id, kind: s.kind, label: s.label, color: accent, title: tl, summary: p.summary || s.label, meta: p.meta || "", lines, visual };
}

/** A chapter title without its number: "Two: the toy" and "2. The toy" both become "The toy". */
export function unnumbered(t: string): string {
  const m = t.match(/^\s*(?:\d{1,2}\s*[.):]|(?:part\s+)?(?:one|two|three|four|five|six|seven|eight|nine|ten)\s*[:.])\s+(?=\S)(.*)$/is);
  return m ? m[1].charAt(0).toUpperCase() + m[1].slice(1) : t;
}

function lines(prefix: string, arr: SLine[], slotOf: (n: string) => string, start = 1): Line[] {
  return arr.map((s, i) => toLine(`${prefix}-${i + start}`, s, slotOf));
}

/**
 * The script's explicit "template:", else the first template of its genre that none of the `recent` videos used
 * (so a channel never posts two movie videos in the same look in a row). `recent` = templates of the last runs.
 */
export function scriptTemplate(meta: Record<string, string>, recent: string[] = []): string | undefined {
  if (meta.template) return meta.template;
  // a film always names its own new theme (the studio gate insists on it); only a quick automatic video has none
  // BRIEF_ROTATE_TEMPLATES=1 brings back the per-genre rotation below.
  if (process.env.BRIEF_ROTATE_TEMPLATES !== "1") return "street";
  const g = (meta.genre || "").toLowerCase();
  const pool = GENRE_TEMPLATES[GENRE_ALIAS[g] || g];
  // news genres without a pool of their own (sports, business, tech, public, general…) get Pip's Street, whose
  // look is re-rolled per video (src/streettheme.ts) — never the same premiere template every time
  if (!pool) return "street";
  return pool.find((t) => !recent.includes(t)) || pool[0];
}

/** Apply one part of the script (long or short) onto a draft brief (research metadata, image slots, style). */
export function applyScript(doc: ScriptDoc, draft: Brief, which: "long" | "short"): Brief {
  const b: Brief = JSON.parse(JSON.stringify(draft));
  const m = doc.meta;
  const P = which === "short" ? doc.short! : doc.long;
  const slotOf = (n: string) => String(n).trim();
  const accent = /^#[0-9a-f]{6}$/i.test(m.accent || "") ? m.accent : b.theme?.accent || "#c8872e";
  b.lang = "en";
  b.format = which === "short" ? "short" : "long";
  if (m.topic) b.topic = m.topic;
  b.vars = { ...(b.vars || ({} as Brief["vars"])), name: m.name || m.topic || b.vars?.name || b.topic };
  const tpl = scriptTemplate(m);
  b.theme = { ...(b.theme || ({} as Brief["theme"])), template: tpl || b.theme?.template || "street", accent, accentInk: m.accent_ink || b.theme?.accentInk || accent, category: m.category || (m.genre ? "movie" : b.theme?.category || "general") };
  if (m.prompt) b.prompt = m.prompt.slice(0, 88);
  const titles = which === "short" ? [m.short_title, m.short_title_b, m.short_title_c] : [m.title, m.title_b, m.title_c];
  if (titles[0]) b.title = titles[0];
  b.titleVariants = titles.filter(Boolean) as string[];
  const thumbs = (which === "short" ? [m.short_thumb] : [m.thumb, m.thumb_b, m.thumb_c]).filter(Boolean) as string[];
  if (thumbs.length) b.thumbText = thumbs.map((t) => ({ big: t.split("|")[0].trim(), small: (t.split("|")[1] || "").trim() }));
  if (P.facts.length) b.facts = P.facts.map((f) => ({ big: f[0], small: f[1] || "", tone: tone(f[2]) }));
  else if (which === "short" && doc.long.facts.length) b.facts = doc.long.facts.map((f) => ({ big: f[0], small: f[1] || "", tone: tone(f[2]) }));
  b.hook = lines("hook", P.hook, slotOf);
  b.sections = P.sections.map((s, i) => buildSection(s, accent, slotOf, which === "short", i));
  b.outro = lines("outro", P.outro, slotOf, 0);
  if (which === "long") {
    if (+m.scene_air) b.air = +m.scene_air;
    b.intro = P.intro.length ? lines("intro", P.intro, slotOf) : [{ id: "intro-1", text: `Welcome to ${b.channel || "The Daily Brief"}. I'm ${b.host || "Pip"}, and I skip everything you already know.` }];
    b.workspace = P.workspace.length ? lines("ws", P.workspace, slotOf) : [{ id: "ws-1", text: "Let me pull up what's new, and what most people missed." }];
    b.prep = P.prep.length ? lines("prep", P.prep, slotOf) : [{ id: "prep-1", text: "Only the new stuff, checked and sourced." }];
    b.board = P.board.length ? lines("board", P.board, slotOf) : [{ id: "board-1", text: `${b.sections.length} things. The last one is my favourite.` }];
    b.takeaways = lines("tk", P.recap.slice(0, 5), slotOf).map((l, i) => ({ ...l, cue: l.cue || `tk-${i}` }));
  } else {
    b.intro = [];
    b.workspace = [];
    b.prep = [];
    b.board = [];
    b.takeaways = [];
    b.length = Math.max(15, Math.min(90, Number(m.short_length || m.length || 60)));
    b.scripted = true;
    if (which === "short" && m.short_ending === "open") b.ending = "open";
    if (which === "short" && m.short_full) b.full = m.short_full;
  }
  const q = m.question || P.outro.find((l) => /\?/.test(l.text))?.text.replace(/\*\*/g, "") || "";
  b.engage = { question: q, impact: b.engage?.impact || "", twist: b.engage?.twist || "" };
  const desc = which === "short" ? m.short_description : m.description;
  if (desc) b.description = desc.replace(/\\n/g, "\n");
  // no news sources in the description (owner's rule): sources: stays in the brief for the record, never in the text
  else if (doc.meta.sources) b.description = b.title;
  if (m.hero) b.hero = m.hero.trim();
  if (m.sources) b.sources = m.sources.split(",").map((x) => x.trim()).filter(Boolean);
  if (m.tags) b.tags = m.tags.split(",").map((x) => x.trim()).filter(Boolean);
  if (m.host) b.host = m.host;
  // only the script's numbered pictures are searched: the draft's own slots (story, person-N, gallery-N…) would cost
  // ~20 extra searches (and get the run rate-limited) while the cover/end card already reuse scene pictures and every
  // other screen falls back to them (K.anySlot). A script with no # IMAGES keeps the draft's slots.
  const scenes = doc.images.map((i) => i.n);
  b.images = scenes.length ? sceneSlots(doc) : { ...(b.images || {}) };
  // picture pools the theme draws from (backgrounds, hook cuts, montages) get the script's pictures
  b.gallery = scenes.length ? scenes : [...new Set([...(b.gallery || [])])];
  return b;
}

/** ImageSlot for every numbered picture of the script (own file images/<n>.jpg always wins) */
function sceneSlots(doc: ScriptDoc): Record<string, ImageSlot> {
  const out: Record<string, ImageSlot> = {};
  for (const im of doc.images) {
    out[im.n] = { label: `Scene ${im.n}: ${im.desc}`, queries: [im.query || im.desc], ...(im.must ? { must: im.must } : {}), ...(im.files ? { files: im.files } : {}), ...(im.prefer ? { prefer: im.prefer } : {}), ...(im.owner ? { owner: im.owner } : {}), ...(im.role ? { role: im.role } : {}), ...(im.person ? { person: im.person } : {}), ...(im.credit ? { credit: im.credit } : {}) };
  }
  return out;
}

/** Minimal draft when no research is available (offline / research: off). */
export function bareDraft(doc: ScriptDoc, channel: string, host: string): Brief {
  const m = doc.meta;
  const d = m.date ? new Date(m.date + "T12:00:00") : new Date();
  const topic = m.topic || "Today";
  return {
    lang: "en",
    vars: { name: m.name || topic, headlines: 0, outlets: 0, storyOutlets: 0, hasMarket: false, parts: [] },
    topic,
    channel,
    host: m.host || host,
    date: d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }),
    dateShort: d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }),
    title: m.title || topic,
    prompt: (m.prompt || `${topic}: what's new`).slice(0, 88),
    stats: { headlines: 0, outlets: 0, searches: 0 },
    hook: [],
    facts: [],
    theme: { template: scriptTemplate(m) || "premiere", accent: m.accent || "#c8872e", accentInk: m.accent_ink || m.accent || "#9a5f12", category: m.category || "movie" },
    images: {},
    ticker: [],
    topics: [],
    intro: [],
    workspace: [],
    prep: [],
    board: [],
    sections: [],
    takeaways: [],
    outro: [],
    prepFeed: [],
    sources: (m.sources || "").split(",").map((x) => x.trim()).filter(Boolean),
    searches: [],
    suggestions: [],
    description: "",
    tags: [],
    refs: [],
  };
}

/* ---------------- pictures by scene number ---------------- */

const IMG_EXT = [".jpg", ".jpeg", ".png", ".webp"];
const ownFile = (dir: string, n: string) => IMG_EXT.map((e) => path.join(dir, n + e)).find((f) => fs.existsSync(f));

/** Download the links the script gives (images/<n>.jpg), once. Your own file in images/ always wins. */
export function fetchSceneLinks(doc: ScriptDoc, root: string, py: string): void {
  const dir = path.join(root, "images");
  fs.mkdirSync(dir, { recursive: true });
  for (const im of doc.images) {
    if (!im.link || ownFile(dir, im.n)) continue;
    const tmp = path.join(dir, `.${im.n}.download`);
    const r = spawnSync("curl", ["-sSL", "--max-time", "40", "--max-filesize", "25000000", "-A", "Mozilla/5.0 (X11; Linux x86_64) video-maker", "-o", tmp, im.link], { encoding: "utf-8" });
    if (r.status !== 0 || !fs.existsSync(tmp) || fs.statSync(tmp).size < 2000) {
      log("IMAGES", `scene ${im.n}: could not download ${im.link.slice(0, 80)} (${(r.stderr || "").trim().slice(0, 80) || "too small"})`);
      fs.rmSync(tmp, { force: true });
      continue;
    }
    // re-encode to a plain JPEG (also rejects anything that isn't a picture)
    const out = path.join(dir, `${im.n}.jpg`);
    const c = spawnSync(py, ["-I", "-c", "import sys;from PIL import Image;im=Image.open(sys.argv[1]);im=im.convert('RGB');im.thumbnail((2400,2400));im.save(sys.argv[2],quality=92)", tmp, out], { encoding: "utf-8" });
    fs.rmSync(tmp, { force: true });
    if (c.status === 0) log("IMAGES", `scene ${im.n}: downloaded → images/${im.n}.jpg`);
    else log("IMAGES", `scene ${im.n}: the link is not a picture (${(c.stderr || "").trim().split("\n").pop()?.slice(0, 80)})`);
  }
}

/** images/IMAGES.md: what picture each number should be, where it shows, and whether it is there yet. */
export function writeImageSheet(doc: ScriptDoc, root: string, briefs: Brief[], resolved: Record<string, { license: string; credit: string }>): string {
  const dir = path.join(root, "images");
  const where: Record<string, string[]> = {};
  const note = (slot: any, id: string) => [].concat(slot || []).forEach((s: string) => (where[s] ||= []).includes(id) || where[s].push(id));
  for (const b of briefs) {
    const tag = b.format === "long" ? "" : "short:";
    for (const l of [...b.hook, ...b.outro, ...b.sections.flatMap((s) => [s.title, ...s.lines])]) note((l as Line).slot, tag + l.id);
    for (const s of b.sections) {
      const v = s.visual || {};
      [v.slot, v.image, ...(v.people || []).map((p: any) => p.slot), ...(v.items || []).map((i: any) => i.slot)].forEach((x) => note(x, `${tag}${s.id} card`));
    }
  }
  const rows = doc.images.map((im) => {
    const own = ownFile(dir, im.n);
    const r = resolved[im.n];
    const status = own ? `✅ your file (${path.basename(own)})` : r ? `🔎 found automatically (${r.license}: ${r.credit.slice(0, 60)})` : "❌ MISSING: drop the file in images/";
    return `| ${im.n} | ${im.desc.replace(/\|/g, "/")} | ${im.prefer || "any"} | ${(where[im.n] || ["not used yet"]).join(", ")} | ${status} |`;
  });
  const missing = doc.images.filter((im) => !ownFile(dir, im.n) && !resolved[im.n]).length;
  const md = [
    `# Pictures for "${doc.meta.topic || "this video"}"`,
    "",
    "Save each picture in this folder with its number as the name: `1.jpg`, `2.png`, `3.webp`… (your file always wins).",
    "Or put a link after the description in the script's `# IMAGES` list and re-run: it is downloaded as `<n>.jpg`.",
    "Re-run the same command afterwards; finished stages are skipped.",
    "",
    `**${doc.images.length - missing}/${doc.images.length} ready${missing ? `, ${missing} missing` : ""}.**`,
    "",
    "| # | Picture | Shape | Shown on | Status |",
    "|---|---------|-------|----------|--------|",
    ...rows,
    "",
  ].join("\n");
  fs.writeFileSync(path.join(dir, "IMAGES.md"), md);
  return md;
}

/** Read a script file (and a hash of it, for skipping work that is already done). */
export function loadScript(file: string): { doc: ScriptDoc; text: string } {
  const text = fs.readFileSync(file, "utf-8");
  return { doc: parseScript(text), text };
}
