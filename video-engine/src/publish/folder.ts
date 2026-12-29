import * as fs from "fs";
import * as path from "path";
import { bytesOf, loadConfig, readJson, publishJsonPath, writeTextAtomic } from "./config.js";
import type { PublishJson, OutputEntry, ReviewItem } from "./build.js";
import { adviceItems } from "./advice.js";
import { parseWhen, sayWhen } from "./when.js";
import { latest, loadReceipt } from "./receipt.js";

/**
 * A finished video folder, as every production leaves it in ~/Videos/<name>/:
 *
 *   long.mp4  short-1.mp4  short-2.mp4 …               (or en-long.mp4, hinglish-short-1.mp4 …, also in video/)
 *   thumbnails/long.jpg  thumbnails/short-1.jpg        (or long-A.jpg …, or thumbnail-long.jpg beside the videos)
 *   image-rights.txt                                   (without it, it is written from the credits)
 *   description.txt                                    titles, descriptions, chapters, tags, comments, credits, posting times
 *
 * description.txt may have one block per video (=== lines around LONG VIDEO, SHORT 1, REEL 1, CREDITS) or be one flat
 * list with "TITLE (Short 1)"; both are read. A description between two "----" lines goes out word for word; only the
 * link to the full video is filled in. Without those lines the parts are put in order and the like/share/subscribe
 * lines and licence credits are added. The heading may name the files: "SHORT 1   file: a.mp4   cover: b.jpg".
 */

const VIDEO = /^(?:([a-z]+)-)?(long|short)(?:-(\d+))?\.mp4$/i;

function listVideos(root: string): string[] {
  const out: string[] = [];
  for (const d of ["", "video"]) {
    const abs = path.join(root, d);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) continue;
    for (const f of fs.readdirSync(abs).sort()) if (VIDEO.test(f) && !out.some((o) => path.basename(o) === f)) out.push(path.posix.join(d, f));
  }
  return out;
}

export function isFinishedFolder(root: string): boolean {
  if (readJson<any>(publishJsonPath(root))?.kind === "folder") return true;
  return fs.existsSync(path.join(root, "description.txt")) && listVideos(root).length > 0;
}

/* ---------------- description.txt ---------------- */

export interface Part {
  titles: string[];
  description: string;
  chapters: string;
  tags: string[];
  pinned: string;
  hashtags: string[];
  /** the posting time as written (PUBLISH AT) */
  publishAt: string;
  settings: string;
  /** the description or caption exactly as it stands between two "----" lines */
  exact: string;
  /** the files named in the heading */
  file: string;
  thumbnail: string;
  problems: string[];
}
export interface Texts {
  long: Part;
  shorts: Record<number, Part>;
  reels: Record<number, Part>;
  credits: string;
}

const emptyPart = (): Part => ({ titles: [], description: "", chapters: "", tags: [], pinned: "", hashtags: [], publishAt: "", settings: "", exact: "", file: "", thumbnail: "", problems: [] });
const FIELD = /^(TITLES?|OTHER TITLE IDEAS|OTHER TITLES|DESCRIPTION|CAPTION|CHAPTERS|TAGS|HASHTAGS|PINNED COMMENT|CREDITS|IMAGE RIGHTS|CLIPS, PICTURES AND SOUNDS|SETTINGS|PUBLISH AT)\s*(?:\(([^)]*)\))?\s*:?\s*$/;
/** blocks for the owner to post by hand: never part of an upload, and never credits */
const BY_HAND = /when to post|posting times?|facebook|threads/i;
const HASH_LINE = /^(#[\p{L}\p{M}\p{N}_]+[\s,]*)+$/u;
const HASH = /#[\p{L}\p{M}\p{N}_]+/gu;
export const hashtagsOf = (s: string): string[] => {
  const seen = new Set<string>();
  return (s.match(HASH) || []).filter((h) => !seen.has(h.toLowerCase()) && seen.add(h.toLowerCase()));
};

export function parseDescription(text: string): Texts {
  const t: Texts = { long: emptyPart(), shorts: {}, reels: {}, credits: "" };
  const lines = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
  const pick = (name: string): Part | "credits" | null => {
    const n = Number(/(\d+)/.exec(name)?.[1] || 1);
    if (/reel|instagram/i.test(name)) return (t.reels[n] ||= emptyPart());
    if (/short/i.test(name)) return (t.shorts[n] ||= emptyPart());
    if (/long|full video|main/i.test(name)) return t.long;
    if (/credit|rights|clips|pictures|sounds/i.test(name)) return "credits";
    return null;
  };
  const skipped = emptyPart();
  let block: Part | "credits" = t.long;
  let target: Part | "credits" = t.long;
  let field = "";
  let buf: string[] = [];
  /** inside a description between "----" lines */
  let fence: { part: Part; lines: string[] } | null = null;
  const flush = () => {
    const body = buf.join("\n").trim();
    buf = [];
    if (!body) return;
    if (target === skipped) return;
    if (field === "AFTER") {
      if (target !== "credits") target.problems.push(`there is text after the "----" line that ends the description: "${body.split("\n")[0].slice(0, 60)}". Only two "----" lines, one before and one after the whole text`);
      return;
    }
    if (field === "SETTINGS" || field === "PUBLISH AT") {
      // never part of a text
      if (target !== "credits") target[field === "SETTINGS" ? "settings" : "publishAt"] = body;
      return;
    }
    if (target === "credits" || /^(CREDITS|IMAGE RIGHTS|CLIPS)/.test(field)) {
      // hashtags under the credits belong to the video; a credit that several blocks repeat is kept once
      const have = new Set(t.credits.split("\n").map((l) => l.trim()));
      const keep: string[] = [];
      for (const l of body.split("\n")) {
        if (target !== "credits" && HASH_LINE.test(l.trim())) target.hashtags.push(...hashtagsOf(l));
        else if (!l.trim() || !have.has(l.trim())) keep.push(l);
      }
      const add = keep.join("\n").trim();
      if (add) t.credits += (t.credits ? "\n" : "") + add;
      return;
    }
    const p = target;
    if (/TITLE/.test(field) && !/OTHER/.test(field) && p.titles.length) p.problems.push("has two TITLE parts: does each Short's heading have its own number (SHORT 1, SHORT 2)?");
    if (/TITLE/.test(field)) p.titles.push(...body.split("\n").map((l) => l.replace(/^\s*(?:\d+[.)]|[-•*])\s+/, "").trim()).filter(Boolean));
    else if (/DESCRIPTION|CAPTION/.test(field)) {
      const keep: string[] = [];
      for (const l of body.split("\n")) (HASH_LINE.test(l.trim()) ? p.hashtags.push(...hashtagsOf(l)) : keep.push(l));
      p.description = keep.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    } else if (field === "HASHTAGS") p.hashtags.push(...hashtagsOf(body));
    else if (field === "CHAPTERS") p.chapters = body.split("\n").map((l) => l.trim()).filter((l) => /^\d+:\d\d/.test(l)).join("\n");
    else if (field === "TAGS") p.tags = body.replace(/\n/g, ",").split(",").map((x) => x.trim().replace(/^#/, "")).filter(Boolean);
    else if (field === "PINNED COMMENT") p.pinned = body;
  };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim();
    if (/^={5,}$/.test(l) && lines[i + 1]?.trim() && /^={5,}$/.test(lines[i + 2]?.trim() || "")) {
      flush();
      if (fence) fence.part.problems.push('the "----" line that ends the description is missing');
      fence = null;
      // "3. YOUTUBE SHORT 1   file: short-1.mp4   cover: thumbnails/short-1.jpg   (a note)"
      const [label, ...named] = lines[i + 1].trim().replace(/^\d+[.)]\s+/, "").split(/\s+(?=(?:file|video|thumbnail|cover)\s*:)/i);
      block = target = BY_HAND.test(label) ? skipped : pick(label) || "credits";
      if (block !== "credits" && block !== skipped)
        for (const x of named) {
          const [, what, value] = /^(\w+)\s*:\s*(.*?)(?:\s+\(.*)?$/.exec(x) || [];
          if (value) block[/file|video/i.test(what) ? "file" : "thumbnail"] = value.replace(/^["']|["']$/g, "").replace(/^\.\//, "");
        }
      field = target === "credits" ? "CREDITS" : "";
      i += 2;
      continue;
    }
    if (/^-{4,}$/.test(l)) {
      // the lines that show where a text to copy begins and ends
      if (fence) {
        flush();
        fence.part.exact = fence.lines.join("\n").trim();
        fence = null;
        target = block;
        field = "AFTER";
      } else if (/^(DESCRIPTION|CAPTION)$/.test(field) && target !== "credits" && target !== skipped && !buf.join("").trim()) fence = { part: target, lines: [] };
      continue;
    }
    if (fence) {
      fence.lines.push(lines[i].trimEnd());
      // chapters and credits inside are also read on their own; every other word there is just text
      if (!/^(CHAPTERS|CREDITS|IMAGE RIGHTS|CLIPS, PICTURES AND SOUNDS)\s*:?$/.test(l)) {
        buf.push(lines[i]);
        continue;
      }
    }
    // the time may stand on the same line: "PUBLISH AT: 30 Dec 2026, 4:30 AM IST"
    // also "Publish at: …" and "Scheduled for: …": a time that is overlooked would put the video online at once
    const w = /^PUBLISH AT\s*:?\s+(\S.*)$/.exec(l) || /^(?:publish(?:ing)?|schedule[d]?|post(?:ing)?)(?: (?:at|on|for|time))?\s*[:=-]\s*(\S.*)$/i.exec(l);
    if (w) {
      flush();
      if (block !== skipped && block !== "credits") block.publishAt = w[1];
      field = "";
      buf = [];
      continue;
    }
    const m = FIELD.exec(l) || /^(TITLE|TAGS|HASHTAGS|PINNED COMMENT)()\s*:\s*(\S.*)$/.exec(l);
    if (m) {
      flush();
      field = m[1];
      target = block === skipped ? skipped : (m[2] && pick(m[2])) || block;
      if (m[3]) buf.push(m[3]); // "TITLE: on the same line"
      continue;
    }
    buf.push(lines[i]);
  }
  flush();
  if (fence) (fence as { part: Part }).part.problems.push('the "----" line that ends the description is missing');
  for (const p of [t.long, ...Object.values(t.shorts), ...Object.values(t.reels)]) p.hashtags = hashtagsOf(p.hashtags.join(" "));
  return t;
}

/* ---------------- putting the texts together ---------------- */

/** where the link to the full video goes, also in the middle of a line */
const LINK = /\[[^\]\n]*(?:full (?:video|film)|youtube link)[^\]\n]*\]/gi;
/** a note to fill something in by hand that nobody filled in */
const UNFILLED = /\[[^\]\n]*\b(?:link|paste|insert|your|todo|tbd)\b[^\]\n]*\]|\bTODO\b/i;
const withLink = (text: string, longKey: string | null) => (longKey ? text.replace(LINK, `{{${longKey}.youtube.url}}`) : text);
const LINK_LINE = /^\s*\[[^\]]*(?:link|full video)[^\]]*\]\s*$/im;
const isHindi = (lang: string) => /^(hi|hindi|hinglish)$/i.test(lang);
/** credits a licence asks for (CC BY and friends, or somebody's rights); Mixkit, Pexels, public domain … need none */
const needsCredit = (l: string) => /CC[ -]BY|©|rights|open font|attribution/i.test(l) || !/mixkit|pexels|pixabay|coverr|unsplash|public domain|CC0|our own|made for this/i.test(l);

function cta(lang: string): string {
  const c = loadConfig().config.channel || {};
  const name = c.name || "The Daily Brief";
  if (isHindi(lang)) return c.ctaHinglish || `👍 Video pasand aaya? Like karo\n🔁 Us dost ke saath share karo jise ye pasand aayega\n🔔 ${name} ko subscribe aur follow karo, agli kahani ke liye`;
  return c.cta || `👍 Enjoyed it? Leave a like\n🔁 Share it with a friend who would love it\n🔔 Subscribe and follow ${name} for the next story`;
}

/** the owner's own one-line "like and subscribe" makes way for the full like/share/follow/subscribe lines */
function withCta(text: string, lang: string): string {
  if (["like", "share", "follow", "subscribe"].every((w) => new RegExp(`\\b${w}\\b`, "i").test(text))) return text;
  const lines = text.split("\n");
  const at = lines.findIndex((l) => l.length < 120 && /\blike\b/i.test(l) && /\bsubscribe\b/i.test(l));
  if (at >= 0) lines.splice(at, 1, cta(lang));
  return at >= 0 ? lines.join("\n") : `${text}\n\n${cta(lang)}`;
}

const join = (...p: Array<string | null | undefined | false>) => p.filter(Boolean).map((x) => String(x).trim()).filter(Boolean).join("\n\n");
/** the text already carries its own credits ("Credits: …"): nothing is added a second time */
const OWN_CREDITS = /^\s*credits?\s*:/im;
const angleSafe = (s: string) => s.replace(/</g, "‹").replace(/>/g, "›"); // YouTube refuses < and >

/** credits that fit: all of them, else only those a licence asks for */
function creditsFor(credits: string, usedBytes: number, max = 5000): string {
  const lines = credits.split("\n").map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return "";
  const all = `CREDITS\n${lines.join("\n")}`;
  return usedBytes + bytesOf(all) + 4 <= max ? all : `CREDITS\n${lines.filter(needsCredit).join("\n")}`;
}

function longDescription(p: Part, credits: string, lang: string): string {
  if (p.exact) return angleSafe(p.exact);
  const body = join(withCta(p.description, lang).replace(LINK_LINE, ""), p.chapters && `CHAPTERS\n${p.chapters}`);
  const tags = p.hashtags.slice(0, 15).join(" ");
  // the summary and chapters first (they show above "…more" and in search), credits, then hashtags
  return angleSafe(join(body, creditsFor(credits, bytesOf(body + tags) + 8), tags));
}

function shortDescription(p: Part, title: string, longKey: string | null, credits: string, lang: string, longTags: string[]): string {
  if (p.exact) return angleSafe(withLink(p.exact, longKey));
  const link = longKey ? `▶ ${isHindi(lang) ? "Poora video" : "Full video"}: {{${longKey}.youtube.url}}` : "";
  let body = p.description || (isHindi(lang) ? `${title}\n\nYe sirf ek pal hai. Poori kahani full video mein dekho.` : `${title}\n\nThis is only one moment of the story. See how it all fits together in the full video.`);
  body = LINK_LINE.test(body) ? body.replace(LINK_LINE, link) : /\{\{[\w-]+\.youtube\.url\}\}/.test(body) ? body : join(body, link);
  const tags = hashtagsOf(["#Shorts", ...(p.hashtags.length ? p.hashtags : longTags.slice(0, 4))].join(" ")).slice(0, 15).join(" ");
  body = withCta(body, lang);
  const req = OWN_CREDITS.test(body) ? "" : credits.split("\n").filter((l) => l.trim() && needsCredit(l)).join("\n");
  return angleSafe(join(body, req && creditsFor(req, bytesOf(body + tags) + 60), tags));
}

export function reelCaptionFor(reel: Part | undefined, short: Part, title: string, lang: string, hasLong: boolean, hasCredits: boolean, longTags: string[]): string {
  if (reel?.exact) return reel.exact;
  const c = loadConfig().config.channel || {};
  const name = c.name || "The Daily Brief";
  const hi = isHindi(lang);
  const own = reel?.description || "";
  const body = own || short.description.replace(LINK_LINE, "").replace(/[^.!?\n]*\b(watch|dekho|see)\b[^.!?\n]*full video[^.!?\n]*[.!?]?/gi, "").trim();
  const head = (reel?.titles[0] || title).replace(HASH, "").replace(/\s+/g, " ").trim();
  // Instagram takes 5 hashtags at most, and asks not to use general ones
  const from = reel?.hashtags.length ? reel.hashtags : short.hashtags.length ? short.hashtags : longTags;
  const tags = from.filter((h) => !/^#(shorts?|reels?|explore|viral|fyp|trending)$/i.test(h)).slice(0, 5).join(" ");
  const ask = c.ctaInstagram || (hi ? `Us dost ko bhejo jise ye dekhna chahiye. Like karo aur ${c.instagramHandle || name} ko follow karo.` : `Send this to a friend who needs to see it. Like, and follow ${c.instagramHandle || name} for the next one.`);
  return join(
    body.startsWith(head) ? "" : head,
    body,
    hasLong && !/youtube/i.test(own) && (hi ? `▶ Poora video YouTube par: ${name}` : `▶ Full video on YouTube: ${name}`),
    /follow|send this/i.test(own) ? "" : ask,
    hasCredits && !OWN_CREDITS.test(body) && (hi ? "Clips aur pictures ke credits: YouTube video ki description mein." : "Clip and picture credits: in the YouTube video's description."),
    tags,
  );
}

/* ---------------- publish.json for a finished folder ---------------- */

const CATEGORY: Array<[RegExp, string]> = [[/entertainment/i, "24"], [/news/i, "25"], [/people|blogs/i, "22"], [/education/i, "27"], [/science|tech/i, "28"], [/sport/i, "17"], [/film|animation/i, "1"], [/travel/i, "19"], [/music/i, "10"], [/gaming/i, "20"], [/comedy/i, "23"], [/how ?to|style/i, "26"], [/pets|animals/i, "15"], [/autos|vehicles/i, "2"], [/non-?profit|activism/i, "29"]];
/** what a SETTINGS part decides; everything else in it is a note for the owner. An answer that cannot be read is refused, never guessed */
export function settingsOf(p: Part): { category: string | null; visibility: "public" | "unlisted" | "private" | null; kids: boolean; synthetic: boolean; playlist: string | null; language: string | null; problems: string[] } {
  const problems: string[] = [];
  const get = (name: string) => new RegExp(`(?:^|[.\\n])[\\s"“]*${name}["”]?\\s*:[ \\t]*([^\\n]+)`, "i").exec(p.settings)?.[1].trim() || "";
  const yes = (name: string, what: string) => {
    const v = get(name);
    if (v && !/^(yes|no)\b/i.test(v)) problems.push(`SETTINGS "${what}: ${v.slice(0, 30)}": write Yes or No`);
    return /^yes\b/i.test(v);
  };
  const cat = get("category").split(".")[0];
  const category = CATEGORY.find(([re]) => re.test(cat))?.[1] || null;
  if (cat && !category) problems.push(`SETTINGS "Category: ${cat}" is not one of YouTube's: Entertainment, News, Education, People & Blogs, Science & Technology, Film & Animation, Sports, Music, Gaming, Comedy, Howto & Style, Travel, Pets, Autos, Nonprofits`);
  const vis = get("visibility").toLowerCase();
  const visibility = (/^(public|unlisted|private)\b/.exec(vis)?.[1] as "public") || null;
  if (vis && !visibility) problems.push(`SETTINGS "Visibility: ${vis}": write Public, Unlisted or Private`);
  if (visibility && visibility !== "public" && parseWhen(p.publishAt).iso) problems.push(`a scheduled video becomes public at its time: remove "Visibility: ${visibility}" or the PUBLISH AT time`);
  const list = get("playlist");
  const playlist = /(?:[?&]list=|^)((?:PL|UU|FL|OL)[\w-]{10,})/.exec(list)?.[1] || null;
  if (list && !playlist) problems.push(`SETTINGS "Playlist: ${list.slice(0, 40)}": paste the playlist's link`);
  const lang = get("language").split(".")[0];
  const language = /^(hi|hindi|hinglish)\b/i.test(lang) ? "hi" : /^(en|english)\b/i.test(lang) ? "en" : null;
  if (lang && !language) problems.push(`SETTINGS "Language: ${lang}": write English or Hindi`);
  const kids = yes("made for kids", "Made for kids") || /(?:^|[.\n])\s*made for kids\s*(?:\.|$)/im.test(p.settings);
  return { category, visibility, kids, synthetic: yes("(?:altered or )?synthetic(?: content)?", "Altered or synthetic content"), playlist, language, problems };
}

function thumbsFor(root: string, format: "long" | "short", n: number, onlyShort: boolean): string[] {
  const out: string[] = [];
  for (const d of ["thumbnails", ""]) {
    const abs = path.join(root, d);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) continue;
    for (const f of fs.readdirSync(abs).sort()) {
      if (!/\.(jpe?g|png)$/i.test(f) || (!d && !/^thumb/i.test(f))) continue;
      if (/^[a-z]+-short-cover\./i.test(f)) continue; // the plain cover the engine once made by itself: the owner never wants it
      const s = /short(?:[-_ ]?(\d+))?/i.exec(f);
      if (format === "long" ? !s && (/long/i.test(f) || /^thumbnail\.\w+$/i.test(f)) : s && (s[1] ? Number(s[1]) === n : n === 1 || onlyShort)) out.push(path.posix.join(d, f));
    }
  }
  return out;
}

export const RIGHTS_FILE = "publish/image-rights.txt";

export function readTexts(root: string): Texts {
  const f = path.join(root, "description.txt");
  return parseDescription(fs.existsSync(f) ? fs.readFileSync(f, "utf-8") : "");
}

export interface Video { file: string; key: string; lang: string; format: "long" | "short"; n: number; part: Part; /** description.txt has a block for it */ planned: boolean }

/** every video of the folder with its block of description.txt; a file named in a heading decides, the numbers only without one */
export function videosOf(root: string, t: Texts): Video[] {
  const blocks = [{ format: "long" as "long" | "short", n: 1, part: t.long }, ...Object.entries(t.shorts).map(([n, part]) => ({ format: "short" as "long" | "short", n: Number(n), part }))].filter((b) => b.part.file || b.part.titles.length || b.part.description || b.part.exact);
  const out: Video[] = [];
  const found = listVideos(root).map((file) => {
    const m = VIDEO.exec(path.basename(file))!;
    return { file, key: path.basename(file).replace(/\.mp4$/i, ""), lang: /^([a-z]{2}|hindi|hinglish)$/i.test(m[1] || "") ? m[1].toLowerCase() : "en", format: m[2].toLowerCase() as "long" | "short", n: Number(m[3] || 1) };
  });
  for (const v of found) {
    const b = blocks.find((x) => x.part.file && path.posix.normalize(x.part.file) === v.file) || blocks.find((x) => !x.part.file && x.format === v.format && x.n === v.n);
    out.push({ ...v, ...(b ? { format: b.format, n: b.n } : {}), part: b?.part || emptyPart(), planned: !!b });
  }
  // a block whose video has another name, or is not there at all: the checks say so
  for (const b of blocks) {
    if (out.some((v) => v.part === b.part)) continue;
    const name = b.format === "long" ? "long" : `short-${b.n}`;
    out.push({ file: b.part.file || `${name}.mp4`, key: out.some((v) => v.key === name) ? `${name}-block` : name, lang: "en", format: b.format, n: b.n, part: b.part, planned: true });
  }
  return out.sort((a, b) => (a.format === b.format ? 0 : a.format === "long" ? -1 : 1));
}
const outside = (root: string, f: string) => path.isAbsolute(f) || path.relative(root, path.join(root, f)).startsWith("..");

export function freshFolder(root: string): PublishJson {
  const slug = path.basename(root);
  const { config } = loadConfig();
  const def = config.defaults || {};
  const t = readTexts(root);
  const outputs: Record<string, OutputEntry> = {};
  const parsed = videosOf(root, t);
  const shortCount = parsed.filter((v) => v.format === "short").length;
  const captions = (v: { file: string; key: string }) => [`${v.file.replace(/\.mp4$/i, ".srt")}`, `captions/${v.key}.srt`].find((c) => fs.existsSync(path.join(root, c))) || null;
  const drive: Array<{ local: string; remote: string }> = [];
  const seenThumbs = new Set<string>();
  for (const v of parsed) {
    const isShort = v.format === "short";
    const long = parsed.find((x) => x.format === "long" && x.lang === v.lang) || null;
    const p = v.part;
    const set = settingsOf(p);
    const title = p.titles[0] || "";
    const lang = set.language || (isHindi(v.lang) ? "hi" : v.lang === "en" ? "en" : v.lang.slice(0, 2));
    const thumbs = p.thumbnail ? [p.thumbnail] : thumbsFor(root, v.format, v.n, shortCount === 1);
    thumbs.forEach((x) => seenThumbs.add(x));
    const when = parseWhen(p.publishAt);
    const reelWhen = parseWhen(t.reels[v.n]?.publishAt || "");
    // Instagram cannot be scheduled: a Reel planned for later stays switched off until its time has come
    const reelLater = !!reelWhen.problem || (!!reelWhen.iso && Date.parse(reelWhen.iso) > Date.now());
    const cover = thumbs.find((x) => /\.jpe?g$/i.test(x)) || null;
    if (fs.existsSync(path.join(root, v.file))) drive.push({ local: v.file, remote: path.basename(v.file) });
    outputs[v.key] = {
      file: v.file,
      kit: "description.txt",
      format: v.format,
      language: v.lang,
      durationS: null,
      youtube: {
        enabled: (isShort ? def.youtubeShorts : def.youtubeLong) !== false,
        title,
        titleOptions: p.titles,
        description: isShort ? shortDescription(p, title, long?.key || null, t.credits, v.lang, t.long.hashtags) : longDescription(p, t.credits, v.lang),
        tags: p.tags.length ? p.tags : t.long.tags,
        categoryId: set.category || def.categoryId || "24",
        defaultLanguage: lang,
        defaultAudioLanguage: lang,
        selfDeclaredMadeForKids: set.kids,
        containsSyntheticMedia: set.synthetic,
        // an unreadable time stays as written, and the checks refuse it: never public by mistake
        privacy: when.iso || when.problem ? "private" : set.visibility || def.privacy || "public",
        publishAt: when.iso || (when.problem ? p.publishAt.trim() : null),
        thumbnail: thumbs[0] || null,
        thumbnailOptions: thumbs,
        captions: captions(v),
        playlistId: set.playlist || (isShort ? def.shortsPlaylistId : def.playlistId) || null,
        pinnedComment: isShort ? withLink(p.pinned, long?.key || null) : p.pinned,
      },
      instagram: isShort
        ? { enabled: def.instagram !== false && !reelLater, caption: reelCaptionFor(t.reels[v.n], p, title, v.lang, !!long, !!t.credits, t.long.hashtags), coverFile: cover, coverUrl: null, thumbOffsetMs: 1000, shareToFeed: true, collaborators: [], trialReel: false }
        : { enabled: false },
    };
  }
  if (fs.existsSync(path.join(root, "description.txt"))) drive.push({ local: "description.txt", remote: "description.txt" });
  // the owner's own rights file wins; otherwise it is written from the credits
  const own = fs.readdirSync(root).find((f) => /^(image[-_ ]?rights|credits|licen[cs]es?)\.(txt|md)$/i.test(f));
  if (own) drive.push({ local: own, remote: own });
  else if (t.credits) {
    const text = `Image, clip and sound rights: ${slug}\n\n${t.credits}\n`;
    const f = path.join(root, RIGHTS_FILE);
    if (!fs.existsSync(f) || fs.readFileSync(f, "utf-8") !== text) writeTextAtomic(f, text);
    drive.push({ local: RIGHTS_FILE, remote: "image-rights.txt" });
  }
  for (const x of [...seenThumbs].filter((f) => fs.existsSync(path.join(root, f))).sort()) drive.push({ local: x, remote: `thumbnails/${path.basename(x)}` });
  const parent = (config.drive?.folder || "AiVideos").replace(/^\/+|\/+$/g, "");
  return { version: 1, kind: "folder", run: slug, outputs, drive: { enabled: def.drive !== false, remote: `${parent}/${slug}`, exclude: [], files: drive }, review: { items: [], ticks: {} }, edited: [] };
}

/* ---------------- what the checks say about it ---------------- */

export function folderItems(root: string, pj: PublishJson): Array<{ level: ReviewItem["level"]; source: string; text: string }> {
  const out: Array<{ level: ReviewItem["level"]; source: string; text: string }> = [];
  const t = readTexts(root);
  const videos = videosOf(root, t);
  const { config } = loadConfig();
  if (!fs.existsSync(path.join(root, "description.txt"))) out.push({ level: "WARNING", source: "description.txt", text: "is missing: titles and descriptions come from it" });
  for (const [k, o] of Object.entries(pj.outputs)) {
    if (!o) continue;
    const v = videos.find((x) => x.key === k);
    const n = v?.n || 1;
    if (v && o.youtube.enabled) {
      const bad = (text: string) => out.push({ level: "FAIL", source: k, text });
      [...v.part.problems, ...settingsOf(v.part).problems].forEach(bad);
      if (videos.some((x) => x !== v && x.file === v.file)) bad(`${v.file} is named in two blocks: each video needs its own`);
      for (const f of [v.file, v.part.thumbnail]) if (f && outside(root, f)) bad(`${f} is outside this folder: put the file inside it`);
      for (const [what, x] of [["title", o.youtube.title], ["description", o.youtube.description], ["pinned comment", o.youtube.pinnedComment]]) {
        const m = UNFILLED.exec(x || "");
        if (m) bad(`the ${what} still says "${m[0]}": fill it in or remove it`);
      }
    }
    if (o.format === "short" && o.youtube.enabled && !v?.part.description && !v?.part.exact && !pj.edited.includes(`outputs.${k}.youtube.description`)) out.push({ level: "WARNING", source: k, text: "description.txt has no text for this Short, so a plain one was filled in: write one or two lines that make people want the full video" });
    const reel = o.format === "short" ? t.reels[n]?.publishAt || "" : "";
    const rw = parseWhen(reel);
    if (reel && !o.instagram.enabled && latest(loadReceipt(root), `instagram:${k}`)?.status !== "done" && (rw.problem || (rw.iso && Date.parse(rw.iso) > Date.now())))
      out.push({ level: "WARNING", source: k, text: rw.problem || `the Instagram Reel is planned for ${sayWhen(rw.iso!)}. Instagram's API has no schedule, so the Reel is left out now: run this again at that time, or schedule it in the Instagram app` });
    const long = Object.entries(pj.outputs).find(([, x]) => x?.format === "long" && x.language === o.language)?.[1];
    if (o.format === "short" && o.youtube.enabled && long?.youtube.enabled && long.youtube.publishAt && Date.parse(o.youtube.publishAt || new Date().toISOString()) < Date.parse(long.youtube.publishAt))
      out.push({ level: "WARNING", source: k, text: `goes public before the full video (${sayWhen(long.youtube.publishAt)}): its link would not work until then` });
    if (o.youtube.enabled && !o.youtube.thumbnail) out.push({ level: "WARNING", source: k, text: "no thumbnail chosen: YouTube will pick a frame" });
    if (o.youtube.enabled && !o.youtube.pinnedComment) out.push({ level: "WARNING", source: k, text: "no comment to post and pin" });
  }
  const yt = Object.values(pj.outputs).some((o) => o?.youtube.enabled && (o.youtube.privacy !== "private" || o.youtube.publishAt));
  if (yt && config.youtube?.publicAllowed !== true)
    out.push({ level: "WARNING", source: "YouTube", text: config.youtube?.publicAllowed === false ? "the last test showed that Google keeps this project's uploads private until its free audit is done (docs/publishing-setup.md, step 5): uploads now would stay private for good. Upload by hand in YouTube Studio until then" : "not tested yet that Google lets this project publish publicly: run bin/publish test once before the first real upload" });
  if (/all rights stay|from instagram|instagram se|©/i.test(t.credits)) out.push({ level: "WARNING", source: "rights", text: "the credits name clips or posters that belong to others and have no open licence. A credit is not permission: YouTube and Instagram may block or strike the video. Upload only if you accept that" });
  out.push(...adviceItems(root, pj));
  return out;
}
