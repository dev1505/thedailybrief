import * as fs from "fs";
import * as path from "path";
import { Brief } from "./brief.js";
import { youtubeMeta } from "./youtube.js";
import { writePublishMarkdown } from "./publishmd.js";
import { sourceNames, findSourceNames } from "./sourcenames.js";

/**
 * Upload packaging (spec §11, Phase 7): one kit per finished output in RUN/upload/
 * (en-long, en-short, hi-long, hi-short). Builds on what the engine already wrote (RUN/<edition>/youtube.json,
 * thumbnails, stills) and adds: five draft title directions, a chosen title under 60 characters, the description with
 * every picture credit (licence, author, source URL) in one closing Image credits block (no news sources), chapters, tags, pinned comment, three thumbnail concepts,
 * the packaging-promise check and the credit gate. Never uploads anything.
 *
 * The publisher agent refines a kit by writing a `final` block ({title, description, pinned_comment, thumbnail, tags})
 * into RUN/upload/<kit>.json; re-running `package` keeps that block, applies it and checks it again.
 */

export type Level = "PASS" | "WARN" | "FAIL";
export interface Check {
  check: string;
  status: Level;
  detail: string;
}
export interface Credit {
  slot: string;
  file: string; // relative to the run folder
  title: string;
  author: string;
  licence: string; // normalised: cc0 | pdm | by | by-sa | own | <other>
  licence_label: string;
  licence_url: string;
  source: string; // page the picture came from
  line: string; // the line that goes in the description
}

export const KITS = [
  { kit: "en-long", dir: "en", lang: "en", format: "long", briefs: ["brief.json"] },
  { kit: "en-short", dir: "en-short", lang: "en", format: "short", briefs: ["brief.short.json", "short/brief.short.json", "brief.json"] },
  { kit: "hi-long", dir: "hi", lang: "hi", format: "long", briefs: ["brief.hi.json"] },
  { kit: "hi-short", dir: "hi-short", lang: "hi", format: "short", briefs: ["brief.hi.short.json", "short/brief.hi.short.json", "brief.hi.json"] },
] as const;

const IMG_EXT = [".jpg", ".jpeg", ".png", ".webp"];
const OPEN = ["cc0", "pdm", "by", "by-sa", "own", "promo-official"];
const MAX_TITLE = 60; // chosen title must be shorter than this

/* ---------------- small helpers (shared with analytics.ts) ---------------- */

export function readJson<T = any>(file: string): T | undefined {
  try {
    return JSON.parse(fs.readFileSync(file, "utf-8")) as T;
  } catch {
    return undefined;
  }
}

/** Write via a temp file + rename, so a crash never leaves half a file. */
export function writeAtomic(file: string, data: string): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, file);
}

export const clean = (s: unknown) => String(s ?? "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim();

/** Title for matching: lowercase, no hashtags, no punctuation. */
export function normTitle(s: string): string {
  return clean(s)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/#[\p{L}\p{N}_]+/gu, " ")
    .replace(/[’‘`]/g, "'")
    .replace(/[^\p{L}\p{M}\p{N}$%.]+/gu, " ")
    .replace(/(?<!\d)\.|\.(?!\d)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** What kind of opening the hook uses (for learning which openings hold viewers): question, contradiction, comparison, number, curiosity, statement. */
export function hookType(b: Partial<Brief>): string {
  const lines = (b.hook || []).map((l) => String(l.text || ""));
  const first = clean(lines[0] || "");
  const all = clean(lines.join(" "));
  const boldsFirst = (lines[0] || "").match(/\*\*[^*]+\*\*/g) || [];
  if (/[?？]\s*$/.test(first) || /^(why|what|how|who|is|are|can|will|did|does|क्या|क्यों|कैसे)\b/i.test(first)) return "question";
  if (/\b(but|yet|although|though)\b|लेकिन|मगर/i.test(first)) return "contradiction";
  if (/\bvs\.?\b|\bversus\b|बनाम|same day|\bboth\b|एक ही दिन/i.test(first) || boldsFirst.filter((x) => !/\d/.test(x)).length >= 2) return "comparison";
  if (/\d/.test(first)) return "number";
  if (/twist|secret|missed|nobody|surpris|unexpected|ट्विस्ट|मिस/i.test(all)) return "curiosity";
  return "statement";
}

/** Voice engine used for an edition (provider.json from the voice step). */
export function voiceOf(edDir: string): { provider: string; voice: string; credit: string | null } {
  const p = readJson<any>(path.join(edDir, "voice", "provider.json")) || {};
  const provider = String(p.provider || readJson<any>(path.join(edDir, "voice", "cache.json"))?.provider || "unknown");
  const credit = provider === "pocket" ? "Voice: Kyutai Pocket TTS (CC BY 4.0)" : provider === "kokoro" ? "Voice: Kokoro-82M (Apache-2.0)" : null;
  return { provider, voice: String(p.voice || ""), credit };
}

/* ---------------- picture credits ---------------- */

function normLicence(x: unknown): string {
  const s = String(x || "").toLowerCase().replace(/creative\s*commons/g, "cc").replace(/[_\s]+/g, "-").trim();
  if (!s) return "";
  if (/^(own|original|self|ours)/.test(s)) return "own";
  if (/^promo-?official/.test(s)) return "promo-official"; // owner decision 2026-12-19: official posters / trailer frames, framed + credited
  if (/cc0|^cc-?zero/.test(s)) return "cc0";
  if (/^(pdm|pd|public-?domain)/.test(s) || s.includes("public-domain")) return "pdm";
  if (/(^|-)nc(-|$)|noncommercial|(^|-)nd(-|$)|noderiv/.test(s)) return s; // not allowed: kept as is so the check fails
  if (/by-?sa/.test(s)) return "by-sa";
  if (/(^|cc-?)by(-\d|$|-?\d)/.test(s) || s === "by" || s === "cc-by") return "by";
  return s;
}
const licLabel = (l: string, url: string) => {
  const v = (url.match(/\/(\d\.\d)\/?/) || [])[1];
  return l === "cc0" ? "CC0" : l === "pdm" ? "Public domain" : l === "by" ? `CC BY${v ? " " + v : ""}` : l === "by-sa" ? `CC BY-SA${v ? " " + v : ""}` : l === "own" ? "own work" : l === "promo-official" ? "official promotional material" : l || "no licence";
};

/** Every picture slot the edition's brief uses, with its licence record and the problems found. */
export function pictureCredits(runDir: string, b: Partial<Brief>): { credits: Credit[]; checks: Check[] } {
  const imgDir = path.join(runDir, "images");
  const auto = readJson<Record<string, any>>(path.join(imgDir, "auto", "licenses.json")) || {};
  const manifestRaw = readJson<any>(path.join(imgDir, "manifest.json"));
  const manifest: any[] = Array.isArray(manifestRaw) ? manifestRaw : manifestRaw && typeof manifestRaw === "object" ? Object.entries(manifestRaw).map(([k, v]: [string, any]) => ({ slot: k, ...v })) : [];
  const fromManifest = (slot: string, file: string) =>
    manifest.find((m) => String(m.slot ?? m.n ?? "") === slot || (m.file && path.basename(String(m.file)) === path.basename(file)));
  const credits: Credit[] = [];
  const checks: Check[] = [];
  const slots = [...new Set([...Object.keys(b.images || {}), ...((b.gallery as string[]) || [])])];
  for (const slot of slots) {
    const own = IMG_EXT.map((e) => path.join(imgDir, slot + e)).find((f) => fs.existsSync(f));
    const autoFile = path.join(imgDir, "auto", `${slot}.jpg`);
    const file = own || (fs.existsSync(autoFile) ? autoFile : "");
    if (!file) continue; // slot not filled: not in the video, nothing to credit
    const rel = path.relative(runDir, file);
    const m = fromManifest(slot, file);
    const a = own ? undefined : auto[slot];
    // an auto-downloaded file is described by the downloader's own record (licenses.json): the manifest says what was
    // asked for, which can be a picture that was later replaced (a stale manifest credited the wrong author)
    const fromAuto = a ? { title: a.title || slot, author: a.creator || "", licence: a.license || "", licence_url: a.license_url || "", source: a.page || a.url || "", attribution: a.attribution || "" } : undefined;
    const fromMan = m ? { title: m.subject || m.title || m.line || slot, author: m.author || m.creator || "", licence: m.licence || m.license || "", licence_url: m.licence_url || m.license_url || "", source: m.file_page || m.page || m.url || m.source || "", attribution: m.attribution || m.credit || "" } : undefined;
    const rec = fromAuto && fromAuto.licence ? fromAuto : fromMan || fromAuto;
    if (!rec) {
      checks.push({ check: "credits", status: "FAIL", detail: `${rel}: no licence or source recorded. If you made it, add {"n": "${slot}", "licence": "own", "author": "<who>"} to images/manifest.json; otherwise replace it with an openly licensed picture` });
      continue;
    }
    const lic = normLicence(rec.licence);
    const label = licLabel(lic, String(rec.licence_url));
    const problems: string[] = [];
    if (!lic) problems.push("no licence");
    else if (!OPEN.includes(lic)) problems.push(`licence "${rec.licence}" is not CC0 / CC BY / CC BY-SA / public domain`);
    if (!rec.source && lic !== "own") problems.push("no source URL");
    if ((lic === "by" || lic === "by-sa") && !clean(rec.author)) problems.push("no author (CC BY needs attribution)");
    if (lic === "promo-official" && !clean(rec.author) && !clean(rec.attribution)) problems.push("promo-official picture without a credit");
    if (lic === "own" && !clean(rec.author)) problems.push("own picture without an author");
    if (a && a.safe === false) problems.push("marked unsafe by the picture search");
    if (problems.length) checks.push({ check: "credits", status: "FAIL", detail: `${rel}: ${problems.join(", ")}` });
    const attribution = clean(rec.attribution) || `"${clean(rec.title)}"${clean(rec.author) ? ` by ${clean(rec.author)}` : ""}, ${label}`;
    credits.push({
      slot,
      file: rel,
      title: clean(rec.title),
      author: clean(rec.author),
      licence: lic,
      licence_label: label,
      licence_url: String(rec.licence_url || ""),
      source: String(rec.source || ""),
      line: lic === "own" ? "" : attribution,
    });
  }
  if (!checks.length) checks.push({ check: "credits", status: "PASS", detail: `${credits.length} pictures, each with a licence and a source` });
  return { credits, checks };
}

/* ---------------- credits already in a description ---------------- */

/** YouTube counts the description limit (5000) in bytes, not characters: ₹ or Devanagari take 3 bytes each */
export const YT_DESC_MAX_BYTES = 5000;
export const bytesOf = (s: string) => Buffer.byteLength(String(s ?? ""), "utf-8");

const fold = (s: unknown) =>
  String(s ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();
/** "https://commons.wikimedia.org/wiki/File:Robert_Downey,_Jr._(cropped).jpg" → "Robert Downey, Jr. (cropped)" */
export function commonsName(source: string): string {
  const m = /\/wiki\/File:([^?#]+)/.exec(String(source || ""));
  if (!m) return "";
  let n = m[1];
  try {
    n = decodeURIComponent(n);
  } catch {}
  return n.replace(/_/g, " ").replace(/\.[a-z0-9]{2,5}$/i, "").trim();
}
/**
 * Is this picture already credited in the text? Matches the author together with any name the picture goes by
 * (the script's title, the Commons file name, the source URL), so a hand-written credit list that names the Commons
 * file instead of the script's title is not credited a second time.
 */
export function creditPresent(text: string, c: Pick<Credit, "author" | "title" | "source" | "file">): boolean {
  const d = fold(text);
  if (c.source && /^https?:/.test(c.source) && d.includes(fold(c.source))) return true;
  const author = fold(c.author);
  if (author && !d.includes(author)) return false;
  const keys = [c.title, commonsName(c.source), path.basename(String(c.file || "")).replace(/\.[^.]+$/, "")]
    .map(fold)
    .filter((k) => k.length >= 4)
    .map((k) => k.slice(0, 30));
  return keys.some((k) => d.includes(k));
}

/* ---------------- titles ---------------- */

const STOP: Record<string, Set<string>> = {
  en: new Set(
    "a an the and or but of to in on at for with from by as is are was were be been being it its it's this that these those what whats what's why how who when where which you your we our they their he she his her i me my vs versus v here there now new just about into over after before than then so not no yes all every more most less very really can could will would should may might do does did has have had get gets got make makes made one first last big biggest best worst top explained explainer everything need know things thing way ways update news latest today daily brief shorts short full story part's s"
      .split(" ")
  ),
  hi: new Set("है हैं था थी थे और का की के में से यह ये वह वो एक पर को ने तो भी क्या क्यों कैसे कौन आप हम ही नहीं अब यहाँ यहां लिए साथ तक बाद पहले सब सबसे नया नई vs या कर करें करे करो होगा होगी जा सकता सकती गया गई रहा रही दिया".split(" ")),
};
const NUM: Record<string, string> = { "1": "one", "2": "two", "3": "three", "4": "four", "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine", "10": "ten", "11": "eleven", "12": "twelve" };
Object.entries({ ...NUM }).forEach(([k, v]) => (NUM[v] = k));
const words = (s: string) => (normTitle(s).match(/[\p{L}\p{M}\p{N}$%]+(?:[.,]\p{N}+)*/gu) || []).map((w) => w.replace(/^\$/, ""));

/** The packaging promise: the title's key words must be said in the hook. */
export function promiseCheck(title: string, hookText: string, lang: string): { ok: boolean; missing: string[] } {
  const stop = STOP[lang] || STOP.en;
  const hook = new Set(words(hookText));
  const has = (w: string) =>
    hook.has(w) || hook.has(w.replace(/'s$/, "")) || hook.has(w.replace(/e?s$/, "")) || hook.has(w + "s") || (NUM[w] !== undefined && hook.has(NUM[w])) || [...hook].some((h) => h.length > 4 && w.length > 4 && (h.startsWith(w) || w.startsWith(h)));
  const key = [...new Set(words(title.replace(/#\S+/g, "")).map((w) => w.replace(/'s$/, "")))].filter((w) => !stop.has(w) && (w.length > 2 || /\d/.test(w)));
  const missing = key.filter((w) => !has(w));
  return { ok: missing.length === 0, missing };
}

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const sentencesOf = (text: string) => clean(text).split(/(?<=[.!?।])\s+/).map((s) => s.trim()).filter(Boolean);
const stripLead = (s: string) => s.replace(/^(and|but|so|plus|also|now|and now|according to [^,]+,|और|लेकिन|पर|तो)\s+/i, "").replace(/[.।]+$/, "").trim();
const join = (name: string, s: string) => {
  const t = cap(stripLead(s));
  return normTitle(t).includes(normTitle(name)) ? t : `${name}: ${t}`;
};

/** Five title directions from the brief's own hook/twist/takeaways (templates for the publisher to refine, never final). */
export function titleCandidates(b: Partial<Brief>, lang: string): Array<{ style: string; title: string; draft: true }> {
  const hookRaw = (b.hook || []).map((l) => String(l.text || ""));
  const hook = sentencesOf(hookRaw.join(" "));
  const bolds = [...new Set(hookRaw.join(" ").match(/\*\*([^*]+)\*\*/g)?.map((x) => clean(x)) || [])];
  const entities = bolds.filter((x) => !/\d/.test(x));
  const hi = lang === "hi";
  // the name as the hook says it (a Hindi brief keeps vars.name in English but says "ड्यून: पार्ट थ्री")
  let name = clean(b.vars?.name || b.topic || b.title || "This story");
  if (hook.length && entities.length && !normTitle(hook.join(" ")).includes(normTitle(name))) name = entities[0];
  const sameScript = (s: string) => !hi || /[\u0900-\u097F]/.test(s);
  const pool = [...hook, ...sentencesOf((b.takeaways || []).map((l) => l.text).join(" ")), ...(b.sections || []).flatMap((s) => sentencesOf(s.summary || ""))].filter(sameScript);
  const twist = sentencesOf(b.engage?.twist || "").filter(sameScript)[0];
  const q = [...sentencesOf(b.engage?.question || ""), ...sentencesOf((b.outro || []).map((l) => l.text).join(" "))].filter(sameScript).find((s) => /[?？]$/.test(s));

  const curiosity =
    (twist && twist.length <= 45 ? join(name, twist) : "") ||
    (hook.find((s) => /twist|missed|nobody|surpris|unexpected|ट्विस्ट|मिस/i.test(s)) ? join(name, hook.find((s) => /twist|missed|nobody|surpris|unexpected|ट्विस्ट|मिस/i.test(s))!) : "") ||
    (hi ? `${name}: पूरी कहानी, आसान भाषा में` : `${name}: What Happens Next`);
  const numeric = hook.filter((s) => /\d/.test(s));
  const revelation =
    (numeric.length ? join(name, numeric.find((s) => /[$₹%]|billion|million|crore|lakh|करोड़|बिलियन|मिलियन/i.test(s)) || numeric[numeric.length - 1]) : "") ||
    (b.facts?.[0] ? `${name}: ${clean(b.facts[0].big)} ${clean(b.facts[0].small)}` : hi ? `${name}: असली आंकड़े` : `${name}: The Numbers That Matter`);
  const contra = pool.find((s) => /\b(but|yet|although|though|while)\b|लेकिन|मगर/i.test(s) && !/twist|ट्विस्ट/i.test(s));
  const contradiction = contra ? join(name, contra) : hi ? `${name}: अच्छी खबर और बुरी खबर` : `${name}: The Good News and the Bad News`;
  let comparison: string;
  if (entities.length >= 2) {
    const s = hook.find((x) => x.includes(entities[0]) && x.includes(entities[1])) || "";
    const rest = stripLead(s.split(entities[0]).join("").split(entities[1]).join("").replace(/^\s*(and|और)\s+/i, "").replace(/\s+/g, " "));
    comparison = `${entities[0]} vs ${entities[1]}${rest && rest.length < 40 ? ` — ${cap(rest)}` : ""}`;
  } else comparison = hi ? `${name}: पहले बनाम अब` : `${name}: Then vs Now`;
  const question = q ? join(name, q) : hook.find((s) => /[?？]$/.test(s)) ? join(name, hook.find((s) => /[?？]$/.test(s))!) : hi ? `${name} का आप पर क्या असर?` : `What Does ${name} Mean for You?`;
  const tidy = (t: string) => clean(t).replace(/\s+([,:?!])/g, "$1").replace(/[.।]+$/, "");
  return [
    { style: "curiosity", title: tidy(curiosity), draft: true },
    { style: "revelation", title: tidy(revelation), draft: true },
    { style: "contradiction", title: tidy(contradiction), draft: true },
    { style: "comparison", title: tidy(comparison), draft: true },
    { style: "question", title: tidy(question), draft: true },
  ];
}

/* ---------------- thumbnails ---------------- */

function thumbConcepts(runDir: string, edDir: string, b: Partial<Brief>, credits: Credit[], lang: string) {
  const rel = (f: string) => path.relative(runDir, f);
  const stills = fs.existsSync(path.join(edDir, "stills")) ? fs.readdirSync(path.join(edDir, "stills")).filter((f) => /\.(png|jpe?g)$/i.test(f)).sort() : [];
  const still = (...pats: RegExp[]) => {
    for (const p of pats) {
      const f = stills.find((s) => p.test(s));
      if (f) return rel(path.join(edDir, "stills", f));
    }
    return stills[0] ? rel(path.join(edDir, "stills", stills[0])) : null;
  };
  const thumb = (name: string) => (fs.existsSync(path.join(edDir, name)) ? rel(path.join(edDir, name)) : null);
  const pic = (...slots: string[]) => slots.map((s) => credits.find((c) => c.slot === s)?.file).filter(Boolean) as string[];
  const anyPics = credits.map((c) => c.file);
  const tt = b.thumbText || [];
  const bolds = [...new Set(((b.hook || []).map((l) => l.text).join(" ").match(/\*\*([^*]+)\*\*/g) || []).map((x) => clean(x)))].filter((x) => !/\d/.test(x));
  const qa = ["one main idea", "readable at phone size", "3–5 words at most", "strong contrast", "the face/subject is really in the story", "nothing important near the edges"];
  return [
    {
      style: "emotion",
      file: thumb("thumbnail.jpg"),
      still: still(/hook/, /host/, /story/),
      pictures: (pic("portrait", "person-0", "story").slice(0, 1).length ? pic("portrait", "person-0", "story") : anyPics).slice(0, 1),
      text: tt[0] || { big: clean(b.vars?.name || b.topic).toUpperCase(), small: "" },
      idea: lang === "hi" ? "एक चेहरा, बड़ा भाव, होस्ट Pip का रिएक्शन (!) और 2–3 बड़े शब्द" : "One face with a strong reaction, the host reacting (!) and 2–3 huge words",
      draft: true,
      qa,
    },
    {
      style: "comparison",
      file: thumb("thumbnail-b.jpg"),
      still: still(/people|cast|faceoff|profile|board/),
      pictures: (pic("person-0", "person-1").length >= 2 ? pic("person-0", "person-1") : pic("story", "topic").length >= 2 ? pic("story", "topic") : anyPics.slice(0, 2)),
      text: bolds.length >= 2 ? { big: "VS", small: `${bolds[0]} vs ${bolds[1]}`.toUpperCase().slice(0, 40) } : tt[1] || { big: "VS", small: clean(b.topic).toUpperCase() },
      idea: lang === "hi" ? "दो चेहरे/चीज़ें आमने-सामने, बीच में VS" : "Two faces or things side by side with a big VS between them",
      draft: true,
      qa,
    },
    {
      style: "mystery",
      file: thumb("thumbnail-c.jpg"),
      still: still(/twist/, /watch|next/, /recap/),
      pictures: (pic("topic", "gallery-1", "story").length ? pic("topic", "gallery-1", "story") : anyPics).slice(0, 1),
      text: tt[2] || { big: "?", small: clean(b.topic).toUpperCase() },
      idea: lang === "hi" ? "ट्विस्ट का इशारा: आधा छुपा विषय और बड़ा '?' (कोई झूठा इशारा नहीं)" : "Hint at the twist: the subject half hidden behind a big '?' (no false implication)",
      draft: true,
      qa,
    },
  ];
}

/* ---------------- one kit ---------------- */

function firstExisting(runDir: string, names: readonly string[]): string | undefined {
  return names.map((n) => path.join(runDir, n)).find((f) => fs.existsSync(f));
}

function buildKit(runDir: string, k: (typeof KITS)[number], edDir: string, longTitle: string | null) {
  const checks: Check[] = [];
  const briefFile = firstExisting(edDir.startsWith(path.join(runDir, "short")) ? path.join(runDir, "short") : runDir, k.briefs) || firstExisting(runDir, k.briefs);
  const b: Partial<Brief> = (briefFile && readJson<Brief>(briefFile)) || {};
  if (!briefFile) checks.push({ check: "brief", status: "WARN", detail: `no ${k.briefs[0]}: titles and credits are built from what the engine wrote` });
  const yt = readJson<any>(path.join(edDir, "youtube.json"));
  const tl = readJson<any>(path.join(edDir, "timeline.json"));
  const kitFile = path.join(runDir, "upload", `${k.kit}.json`);
  const prev = readJson<any>(kitFile);
  const legacy = readJson<any>(path.join(edDir, "upload.json"));
  const final: Record<string, any> = prev?.final || (legacy ? { title: legacy.title, description: legacy.description, pinned_comment: legacy.pinned_comment || legacy.pinnedComment, tags: legacy.tags, thumbnail: legacy.thumbnail } : {});
  Object.keys(final).forEach((x) => final[x] == null && delete final[x]);
  const lang = (b.lang || yt?.defaultLanguage || k.lang) as string;
  const isLong = k.format === "long";

  // credits
  const pc = pictureCredits(runDir, b);
  checks.push(...pc.checks);
  const voice = voiceOf(edDir);

  // titles
  const hookText = (b.hook || []).map((l) => clean(l.text)).join(" ");
  const strip = (t: string) => clean(t).replace(/\s*#shorts\b/gi, "").trim();
  const engineTitles = [...new Set([yt?.title, b.title, ...((yt?.titleVariants || b.titleVariants || []) as string[])].filter(Boolean).map((t) => strip(t)))];
  const drafts = titleCandidates(b, lang).map((c) => ({ ...c, chars: c.title.length, under_60: c.title.length < MAX_TITLE, promise: promiseCheck(c.title, hookText, lang) }));
  const okT = (t: string) => t.length < MAX_TITLE && t.length >= 10 && (lang !== "hi" || /[\u0900-\u097F]/.test(t));
  const pick =
    (final.title && { title: strip(final.title), source: "final (publisher)" }) ||
    engineTitles.filter(okT).filter((t) => promiseCheck(t, hookText, lang).ok).map((t) => ({ title: t, source: "engine" }))[0] ||
    drafts.filter((d) => okT(d.title) && d.promise.ok).map((d) => ({ title: d.title, source: `draft:${d.style} (refine it)` }))[0] ||
    engineTitles.filter(okT).map((t) => ({ title: t, source: "engine" }))[0] ||
    drafts.filter((d) => okT(d.title)).map((d) => ({ title: d.title, source: `draft:${d.style} (refine it)` }))[0] || {
      title: (engineTitles[0] || drafts[0].title).slice(0, MAX_TITLE - 2).replace(/\s+\S*$/, "") + "…",
      source: "engine, shortened",
    };
  const title = pick.title;
  if (title.length >= MAX_TITLE) checks.push({ check: "title length", status: "WARN", detail: `${title.length} chars; keep it under ${MAX_TITLE}` });
  else checks.push({ check: "title length", status: "PASS", detail: `${title.length} chars` });
  if (pick.source.startsWith("draft")) checks.push({ check: "title", status: "WARN", detail: `no engine title fits under ${MAX_TITLE} chars with its promise in the hook; using the ${pick.source.split(" ")[0]} template: the publisher should refine it` });
  const promise = promiseCheck(title, hookText, lang);
  if (!hookText) checks.push({ check: "packaging promise", status: "WARN", detail: "no hook in the brief: cannot check the title's promise" });
  else if (promise.ok) checks.push({ check: "packaging promise", status: "PASS", detail: "every key word of the title is said in the hook" });
  else checks.push({ check: "packaging promise", status: "WARN", detail: `title words not in the hook: ${promise.missing.join(", ")} (say them in the first 10 s or change the title)` });

  // chapters
  const genChapters = () => {
    try {
      return tl && b.sections ? youtubeMeta({ ...(b as Brief), tags: b.tags || [], format: "long" }, tl, [], null, null).chapters : [];
    } catch {
      return [];
    }
  };
  const chapters: Array<{ t: string; label: string }> = isLong ? (yt?.chapters?.length ? yt.chapters : genChapters()) : [];
  if (isLong) {
    const secs = chapters.map((c) => c.t.split(":").reduce((a: number, x: string) => a * 60 + Number(x), 0));
    const bad = !chapters.length ? "none" : secs[0] !== 0 ? "first chapter must start at 00:00" : chapters.length < 3 ? "YouTube needs at least 3" : secs.some((s, i) => i && s - secs[i - 1] < 10) ? "chapters must be at least 10 s apart" : "";
    checks.push(bad ? { check: "chapters", status: "WARN", detail: bad } : { check: "chapters", status: "PASS", detail: `${chapters.length} chapters` });
  }

  // description: the publisher's, else youtubeMeta with URL credit lines, else the engine's, else a plain one
  const withUrl = pc.credits.filter((c) => c.line).map((c) => `${c.slot}: ${/commons\.wikimedia\.org/.test(c.source) ? c.line.replace(/, via Wikimedia Commons$/, "") : c.line}${c.source ? ` — ${c.source}` : ""}`);
  const plain = pc.credits.filter((c) => c.line).map((c) => `${c.slot}: ${c.line}`);
  let description = "";
  let descSource = "";
  const lacksIn = (d: string, c: Credit) => !creditPresent(d, c);
  if (final.description) {
    description = String(final.description);
    descSource = "final (publisher)";
  } else if (tl && b.sections && b.tags) {
    try {
      const bb = { ...(b as Brief), format: (b.format || k.format) as any };
      // licence credits with their source links first; without the links if that is what fits under 5000 bytes
      for (const [lines, label] of [[withUrl, "generated (credits with source URLs)"], [plain, "generated (credit lines without URLs, to fit 5000 chars; URLs are in credits[])"]] as const) {
        const m = youtubeMeta(bb, tl, [...lines], voice.credit, longTitle);
        if (bytesOf(m.description) > YT_DESC_MAX_BYTES - 100 || pc.credits.some((c) => c.line && lacksIn(m.description, c))) continue;
        description = m.description;
        descSource = label;
        if (lines === plain) checks.push({ check: "description", status: "WARN", detail: "picture source URLs left out of the description to fit YouTube's 5000 characters; they are listed in credits[]" });
        break;
      }
    } catch {
      /* fall through */
    }
  }
  if (!description && yt?.description) {
    description = String(yt.description);
    descSource = "engine youtube.json";
  }
  if (!description) {
    description = [clean(b.description), "", "Image credits:", ...withUrl.map((l) => `• ${l.replace(/^[\w-]+: /, "")}`)].join("\n").trim();
    descSource = "plain";
  }
  // every credit must be in the description (append the ones a hand-written or older description dropped)
  const lacks = (c: Credit) => lacksIn(description, c);
  const missingCredits = pc.credits.filter((c) => c.line && lacks(c));
  if (missingCredits.length) {
    const head = /image credits|picture credits/i.test(description) ? "More image credits:" : "Image credits:";
    const add = (withLinks: boolean) => `${description.trimEnd()}\n\n${head}\n${missingCredits.map((c) => `• ${c.line}${withLinks && c.source ? ` — ${c.source}` : ""}`).join("\n")}`;
    const withLinks = add(true);
    // the links are nice to have; staying under YouTube's 5000 bytes is not optional
    description = bytesOf(withLinks) <= YT_DESC_MAX_BYTES - 20 ? withLinks : add(false);
    checks.push({ check: "description credits", status: "WARN", detail: `${missingCredits.length} picture credit(s) were missing from the ${descSource} description and were appended${description === withLinks ? "" : " without their links (to stay under 5000 bytes)"}: ${missingCredits.map((c) => c.file).join(", ")}` });
  }
  if (!isLong && !/#shorts/i.test(description) && k.format === "short") description = `${description.trimEnd()}\n#Shorts`;
  if (bytesOf(description) > YT_DESC_MAX_BYTES) checks.push({ check: "description length", status: "FAIL", detail: `${bytesOf(description)} bytes (${description.length} chars), over YouTube's 5000-byte limit (credits must stay: shorten the summary or use fewer pictures)` });
  // the owner's rule: news sources stay out of the description (picture licence credits are the only attribution).
  // A picture credit's own text (author, Commons title) may name a site, so credit lines are not searched.
  {
    const creditText = new Set(pc.credits.map((c) => c.line).filter(Boolean));
    const body = description.split("\n").filter((l) => ![...creditText].some((c) => l.includes(c))).join("\n");
    const named = findSourceNames(body, sourceNames(runDir));
    checks.push(named.length ? { check: "description sources", status: "FAIL", detail: `the description names news sources (${named.join(", ")}); remove them: only picture credits go in the description` } : { check: "description sources", status: "PASS", detail: "no news source named" });
  }
  const stillMissing = pc.credits.filter((c) => c.line && lacks(c));
  if (stillMissing.length) checks.push({ check: "description credits", status: "FAIL", detail: `credits not in the description: ${stillMissing.map((c) => c.file).join(", ")}` });
  else checks.push({ check: "description credits", status: "PASS", detail: `${pc.credits.filter((c) => c.line).length} credit lines in the description` });

  const tags: string[] = final.tags || yt?.tags || b.tags || [];
  const hashtags = [...new Set(description.match(/#[\p{L}\p{N}_]+/gu) || [])];
  const sameLang = (s: string) => lang !== "hi" || /[\u0900-\u097F]/.test(s);
  const engage = [b.engage?.question, ...(b.outro || []).map((l) => clean(l.text)).filter((s) => s.includes("?")), yt?.pinnedComment].filter((s): s is string => !!s && sameLang(s))[0] || "";
  const pinned =
    final.pinned_comment ||
    (isLong ? engage || (lang === "hi" ? "आपको इसमें सबसे ज़्यादा क्या चौंकाया? कमेंट में बताइए।" : "What surprised you most? Tell me in the comments.") : [engage, longTitle ? (lang === "hi" ? `पूरी कहानी: "${clean(longTitle)}" (चैनल पर)` : `Full story: "${clean(longTitle)}" on the channel`) : ""].filter(Boolean).join("\n"));

  const thumbs = thumbConcepts(runDir, edDir, b, pc.credits, lang);
  if (!thumbs.some((t) => t.file)) checks.push({ check: "thumbnails", status: "WARN", detail: "no thumbnail.jpg in the edition folder" });
  const needs = [
    ...((yt?.needs || []) as string[]),
    ...((readJson<any[]>(path.join(runDir, "needs.json")) || []).filter((n) => n.severity === "required" && (!n.lang || n.lang === lang)).map((n) => String(n.message))),
  ];
  const autoPicked = (readJson<any[]>(path.join(runDir, "needs.json")) || []).filter((n) => /^IMAGE CHECK/.test(String(n.message || ""))).length;
  if (autoPicked) needs.push(`${autoPicked} pictures were auto-picked: check each one shows what its line says (images/README.txt)`);

  const status: Level = checks.some((c) => c.status === "FAIL") ? "FAIL" : checks.some((c) => c.status === "WARN") ? "WARN" : "PASS";
  const duration = Number(tl?.duration) || null;
  const slug = path.basename(runDir);
  return {
    kit: k.kit,
    status,
    generated: new Date().toISOString(),
    never_upload: "Nothing here uploads, schedules or comments. Uploads happen only through `video-maker publish` after the owner approves this run (review-publish + approve).",
    video: path.relative(runDir, path.join(edDir, "video.mp4")),
    suggested_filename: `${slug}-${k.kit}.mp4`,
    format: k.format,
    language: lang,
    duration_s: duration,
    title,
    title_chars: title.length,
    title_source: pick.source,
    title_candidates: drafts,
    engine_titles: engineTitles,
    description,
    description_chars: description.length,
    description_bytes: bytesOf(description),
    description_source: descSource,
    hashtags,
    tags,
    chapters,
    pinned_comment: pinned,
    // Shorts point at the long video: set it as the Short's "Related video" (the description's "Full video" line gets its link at publish)
    ...(isLong ? {} : { related_video: { title: longTitle ? clean(longTitle) : null, set_in: "YouTube Studio → this Short → Related video", note: longTitle ? `pick the long video "${clean(longTitle)}"` : "pick this run's long video once it is uploaded" } }),
    thumbnails: { recommended: final.thumbnail || thumbs.find((t) => t.file)?.file || null, concepts: thumbs },
    sources: (b.refs || []).map((r) => ({ source: r.source, title: r.title, url: r.url })),
    credits: pc.credits,
    production: {
      run: slug,
      template: b.theme?.template || null,
      category: b.theme?.category || null,
      style: b.style ? `${(b.style as any).variant || ""}/${(b.style as any).layout || ""}` : null,
      voice: voice.voice ? `${voice.provider}:${voice.voice}` : voice.provider,
      hook_type: hookType(b),
      language: lang,
      format: k.format,
      duration_s: duration,
      scripted: !!b.scripted,
    },
    needs_attention: needs,
    checks,
    final,
  };
}

/** Write RUN/upload/<kit>.json for every edition with a video.mp4, plus RUN/upload/index.json. Never uploads. */
export function packageRun(runDir: string): { ok: boolean; file: string; summary: string } {
  const root = path.resolve(runDir);
  const outDir = path.join(root, "upload");
  const index = path.join(outDir, "index.json");
  if (!fs.existsSync(root)) return { ok: false, file: index, summary: `no run folder ${root}` };
  const found = KITS.map((k) => {
    const ed = [path.join(root, k.dir), path.join(root, "short", k.dir)].find((d) => fs.existsSync(path.join(d, "video.mp4")));
    return ed ? { k, ed } : null;
  }).filter(Boolean) as Array<{ k: (typeof KITS)[number]; ed: string }>;
  if (!found.length) return { ok: false, file: index, summary: `no video.mp4 in ${KITS.map((k) => k.dir + "/").join(", ")}: render first` };
  const titleOfLong = (lang: string) => {
    const done = found.find((f) => f.k.format === "long" && f.k.lang === lang) || found.find((f) => f.k.format === "long");
    return done ? clean(readJson<any>(path.join(done.ed, "youtube.json"))?.title || readJson<any>(path.join(root, "upload", `${done.k.kit}.json`))?.final?.title || "") || null : null;
  };
  const rows: Array<{ kit: string; file: string; status: Level; title: string; fails: string[]; warns: string[] }> = [];
  // long kits first, so shorts can point at the long title
  const longTitles: Record<string, string | null> = {};
  for (const f of [...found].sort((a, b) => (a.k.format === "long" ? 0 : 1) - (b.k.format === "long" ? 0 : 1))) {
    const longTitle = f.k.format === "long" ? null : longTitles[f.k.lang] ?? titleOfLong(f.k.lang);
    const kit = buildKit(root, f.k, f.ed, longTitle);
    if (f.k.format === "long") longTitles[f.k.lang] = kit.title;
    const file = path.join(outDir, `${f.k.kit}.json`);
    writeAtomic(file, JSON.stringify(kit, null, 2) + "\n");
    rows.push({ kit: f.k.kit, file: path.relative(root, file), status: kit.status, title: kit.title, fails: kit.checks.filter((c) => c.status === "FAIL").map((c) => c.detail), warns: kit.checks.filter((c) => c.status === "WARN").map((c) => `${c.check}: ${c.detail}`) });
  }
  const ok = rows.every((r) => r.status !== "FAIL");
  writeAtomic(index, JSON.stringify({ generated: new Date().toISOString(), ok, kits: rows, note: "Upload by hand. Fix every FAIL before publishing; WARNs need a look." }, null, 2) + "\n");
  const sheet = writePublishMarkdown(root);
  const summary = [
    `upload kits in ${outDir}: ${rows.map((r) => `${r.kit} ${r.status}`).join(", ")}`,
    ...(sheet ? [`copy-ready publish sheet: ${sheet}`] : []),
    ...rows.flatMap((r) => [...r.fails.map((x) => `  FAIL ${r.kit}: ${x}`), ...r.warns.map((x) => `  WARN ${r.kit}: ${x}`)]),
  ].join("\n");
  return { ok, file: index, summary };
}
