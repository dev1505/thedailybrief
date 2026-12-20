import * as fs from "fs";
import * as path from "path";
import { bytesOf, clean, readJson, voiceOf, writeAtomic, YT_DESC_MAX_BYTES } from "../packaging.js";
import { copyBlock } from "../publishmd.js";
import type { Timeline } from "../schedule.js";
import { ENGINE_ROOT } from "../util.js";
import { kidsHome, KBrief } from "./checks.js";
import type { KidsItem } from "./types.js";

/**
 * Upload kit for a kids episode: upload/kit.json + upload/PUBLISH.md (Markdown, one copy block per field).
 * Nothing is uploaded and nothing is rendered; the owner watches the whole video and pastes by hand.
 */

export const YT_TITLE_MAX = 100;

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const chars = (s: string) => [...s].length;

/** Fits a " | "-joined title into 100 characters: drops trailing parts first, then cuts on a word. */
export function fitTitle(parts: string[], max = YT_TITLE_MAX): string {
  const p = parts.map((x) => x.trim()).filter(Boolean);
  while (p.length > 1 && chars(p.join(" | ")) > max) p.pop();
  let t = p.join(" | ");
  if (chars(t) > max) t = [...t].slice(0, max).join("").replace(/\s+\S*$/, "").trim();
  return t;
}

const stamp = (s: number) => {
  const t = Math.floor(s);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
};

export interface ChapterOut {
  at: number;
  label: string;
}

/** hook = 0:00 "Hello!", one chapter per section, the outro = "Goodbye!". */
export function chaptersFromTimeline(brief: KBrief, tl: Timeline | undefined, hi = false): ChapterOut[] {
  if (!tl) return [];
  const items = brief.kids?.items || [];
  const out: ChapterOut[] = [{ at: 0, label: hi ? "नमस्ते!" : "Hello!" }];
  (brief.sections || []).forEach((s: any, i) => {
    const b = tl.blocks[`sec-${i}`];
    if (!b) return;
    const v = s.visual || {};
    let label: string;
    if (v.letter) label = `${hi ? "अक्षर" : "Letter"} ${brief.kids?.letter?.upper || ""}`.trim();
    else if (Array.isArray(v.items)) label = hi ? "छोटी कहानी" : "Mini story";
    else if (typeof v.item === "number" && items[v.item]) label = cap(items[v.item].word);
    else label = clean(s.title?.text).slice(0, 40);
    out.push({ at: +b.start.toFixed(2), label });
  });
  const o = tl.blocks["outro"];
  if (o) out.push({ at: +o.start.toFixed(2), label: hi ? "अलविदा!" : "Goodbye!" });
  // YouTube drops chapters shorter than 10 s: merge a too-close chapter into the previous one
  const ok: ChapterOut[] = [];
  out.forEach((c, i) => {
    const next = out[i + 1]?.at ?? tl.duration;
    if (i === 0 || (next - c.at >= 10 && c.at - ok[ok.length - 1].at >= 10)) ok.push(c);
  });
  return ok;
}
const chapterText = (ch: ChapterOut[]) => ch.map((c) => `${stamp(c.at)} ${c.label}`).join("\n");

/** 3 title options in the plan's patterns: search phrase first, then the hook, then the channel. */
export function titleOptions(brief: KBrief, hi: boolean): string[] {
  const k = brief.kids!;
  const mascot = k.mascot || "Friends";
  const chan = `${mascot} & Friends`;
  const theme = cap(k.themeLabel || k.theme);
  const words = k.items.map((i) => cap(i.word));
  const n = k.items.length;
  let raw: string[][];
  if (hi) {
    raw = [
      [`${theme} के नाम`, "Hindi Learning for Kids", chan],
      [`पहचानो यह क्या है? | ${theme}`, `बच्चों के लिए ${theme} के नाम`, chan],
      [`${theme} पहचानो और बोलो`, "बच्चों के लिए हिंदी", chan],
    ];
    if (k.series === "abc") raw = [[`ABC फोनिक्स | अक्षर ${k.letter?.upper || ""} की आवाज़`, words.slice(0, 3).join(", "), "Learn Letters for Toddlers"], [`अक्षर ${k.letter?.upper || ""} सीखो`, "बच्चों के लिए", chan], [`ABC Phonics | ${k.letter?.upper || ""}`, "बच्चों के लिए हिंदी", chan]];
    if (k.series === "first-words") raw = [[`बच्चों के पहले शब्द | ${theme}`, "बोलना सीखो", chan], [`${theme} के नाम | पहले शब्द`, "Hindi Learning for Kids", chan], [`पहले शब्द बोलो`, theme, chan]];
  } else if (k.series === "abc") {
    const L = k.letter?.upper || "";
    raw = [
      ["ABC Phonics", `Letter ${L} Sound with ${words.slice(0, 3).join(", ")}`, "Learn Letters for Toddlers"],
      [`Letter ${L} for Kids`, `${L} Says ${k.letter?.say || k.letter?.sound || ""}`, chan],
      [`Learn the Letter ${L} Sound`, "Phonics for Toddlers", chan],
    ];
  } else if (k.series === "first-words") {
    raw = [
      ["First Words for Toddlers", `${theme} Words`, chan],
      [`Learn ${theme} Words for Kids`, "Say Along Toddler Video", chan],
      [`${n} First Words | ${theme}`, "Baby and Toddler Learning", chan],
    ];
  } else {
    raw = [
      [`Guess the ${theme}! What Is This?`, `${theme} Names for Kids`, chan],
      [`What Is This? Guess the ${theme}`, `Learn ${n} ${theme} Names for Toddlers`, chan],
      [`${theme} Names for Kids`, "Guess and Learn", chan],
    ];
  }
  return raw.map((p) => fitTitle(p));
}

const libDirs = () => [path.join(kidsHome(), "_library"), path.join(ENGINE_ROOT, "kids", "library")];
/** Library credits for the pictures used, as "author, licence" lines (own work unless credits.json says otherwise). */
export function illustrationCredits(items: Array<Pick<KidsItem, "asset">>): string[] {
  const seen = new Set<string>();
  for (const it of items) {
    const [group, file] = String(it.asset || "").split("/");
    let rec: any;
    for (const d of libDirs()) {
      rec = readJson<any>(path.join(d, group || "", "credits.json"))?.[file];
      if (rec) break;
    }
    seen.add(rec ? `${rec.author || "The Daily Brief Kids (original)"}, ${rec.licence || "own work"}` : "The Daily Brief Kids (original), own work");
  }
  return [...seen];
}

export interface Description {
  text: string;
  bytes: number;
  trimmed: string[];
}
export function describe(brief: KBrief, chapters: ChapterOut[], opts: { hi: boolean; wordsEn: string[]; wordsHi: string[]; credits: string[]; voice: string | null; music: string | null }): Description {
  const k = brief.kids!;
  const mascot = k.mascot || "Friends";
  const head = opts.hi
    ? [`आपका बच्चा सीखेगा: ${k.goal}.`, `${mascot} के साथ देखो, पहचानो और ज़ोर से बोलो!`]
    : [`Your child learns: ${k.goal}.`, `Watch, guess and say the words out loud with ${mascot}. Every question waits for your child to answer.`];
  const chapterBlock = chapters.length >= 3 ? ["", chapterText(chapters)] : [];
  const wordsBlock = ["", `${opts.hi ? "इस वीडियो के शब्द" : "Words in this video"}: ${opts.wordsEn.join(", ")}${opts.wordsHi.length ? ` | ${opts.wordsHi.join(", ")}` : ""}`];
  const credit = ["", `Illustrations: ${opts.credits.join("; ") || "The Daily Brief Kids (original), own work"}`, ...(opts.voice ? [opts.voice] : []), ...(opts.music ? [`Music: ${opts.music}`] : [])];
  const tail = ["", "#ToddlerLearning #LearnWithMe"];
  const trimmed: string[] = [];
  let parts = [head, chapterBlock, wordsBlock, credit, tail];
  const join = () => parts.flat().join("\n");
  if (bytesOf(join()) > YT_DESC_MAX_BYTES) {
    parts = [head, chapterBlock, credit, tail];
    trimmed.push("words list dropped (description over the limit)");
  }
  if (bytesOf(join()) > YT_DESC_MAX_BYTES) {
    parts = [head, chapterBlock, credit];
    trimmed.push("hashtags dropped");
  }
  return { text: join(), bytes: bytesOf(join()), trimmed };
}

export const THUMBNAIL_BRIEF = (brief: KBrief): string[] => {
  const k = brief.kids!;
  const one = k.series === "abc" ? `the big letter "${k.letter?.upper}" (huge, filling a third of the frame)` : k.series === "what-is-this" ? `ONE big object as a black SILHOUETTE (never the answer): the first item, "${k.items[0]?.wordEn}"` : `one big object, "${k.items[0]?.wordEn}"`;
  return [
    `Subject: ${one}.`,
    `${k.mascot} the mascot reacting (wide-eyed "ooh" for guessing, cheering for letters) on one side.`,
    `Text: at most two words, e.g. ${k.series === "what-is-this" ? '"WHAT IS THIS?"' : k.series === "abc" ? `"LETTER ${k.letter?.upper}"` : '"FIRST WORDS"'}. Huge, chunky, high contrast, 10% in from every edge.`,
    "Background: bright, plain, one colour. Keep the same frame colour for the whole series so a parent recognises it in a row of thumbnails.",
    "No brands, no famous characters, nothing scary. Check it at small size on a phone and on a TV.",
  ];
};

export function shortKit(brief: KBrief, fullTitle: string, hi: boolean, index: number) {
  const k = brief.kids!;
  const it = k.items[0];
  const w = it ? cap(it.word) : "";
  const title =
    k.series === "abc" ? (hi ? `अक्षर ${k.letter?.upper} की आवाज़ | ABC Phonics #Shorts` : `Letter ${k.letter?.upper} Sound | ABC Phonics #Shorts`)
    : k.series === "first-words" ? (hi ? `पहला शब्द: ${w} #Shorts` : `First Word: ${w} #Shorts`)
    : hi ? `पहचानो यह क्या है? ${w} #Shorts` : `Guess the ${cap(k.themeLabel || k.theme).replace(/s$/, "")}! What Is This? #Shorts`;
  const desc = hi ? `${k.goal}. पूरा वीडियो: "${fullTitle}" (लिंक अपलोड के बाद जोड़ें).` : `${k.goal}. Full video: "${fullTitle}" (add the link after upload).`;
  return { index, title: fitTitle([title.replace(/ #Shorts$/, "")], YT_TITLE_MAX - 8) + " #Shorts", description: desc, fullVideo: fullTitle };
}

export const SETTINGS = [
  'Audience: **Yes, it\'s made for kids** (every video, and set as the channel default). This is a legal (COPPA) setting, not a choice.',
  "No end screens, cards or comments: Made for Kids switches them off. Growth comes from playlists and the mascot naming the next episode.",
  'Add to the series playlist and to the mixed "Start here" playlist.',
  "Hindi audio: if Studio offers multi-language audio tracks, add the Hindi voice as a second track on the English video.",
  "Upload times: early morning or early evening IST, and weekends. Check your own analytics after a month.",
  "AI disclosure (altered or synthetic content): not needed for cartoons. Tick it only if a realistic AI-made image or voice of a real person was used.",
];

interface EditionKit {
  lang: "en" | "hi";
  titles: string[];
  description: string;
  descriptionBytes: number;
  trimmed: string[];
  chapters: ChapterOut[];
  words: string[];
  thumbnail: string[];
  tags: string[];
  video: string | null;
  duration: number | null;
}

export function packageKids(runDir: string): { file: string; summary: string } {
  const ep = readJson<any>(path.join(runDir, "episode.json"));
  if (!ep) throw new Error(`no episode.json in ${runDir}`);
  const en = readJson<KBrief>(path.join(runDir, "brief.json"));
  const hi = readJson<KBrief>(path.join(runDir, "brief.hi.json"));
  if (!en?.kids && !hi?.kids) throw new Error(`no kids brief (brief.json / brief.hi.json) in ${runDir}`);
  const wordsOf = (b?: KBrief) => (b?.kids?.items || []).map((i) => i.word);
  const kit: any = { episode: ep.id, series: ep.series, madeForKids: true, editions: {} as Record<string, EditionKit>, shorts: [] as any[], settings: SETTINGS };
  const qa = readJson<any>(path.join(runDir, "qa", "kids-qa.json"));

  for (const [lang, b, dir] of [["en", en, "en"], ["hi", hi, "hi"]] as const) {
    if (!b?.kids) continue;
    const tl = readJson<Timeline>(path.join(runDir, dir, "timeline.json"));
    const chapters = chaptersFromTimeline(b, tl, lang === "hi");
    const music = readJson<any>(path.join(runDir, dir, "music.json"))?.credit || null;
    const d = describe(b, chapters, { hi: lang === "hi", wordsEn: lang === "hi" ? wordsOf(en) : wordsOf(b), wordsHi: lang === "hi" ? wordsOf(hi) : wordsOf(hi), credits: illustrationCredits(b.kids.items), voice: voiceOf(path.join(runDir, dir)).credit, music });
    const titles = titleOptions(b, lang === "hi");
    const video = path.join(runDir, dir, "video.mp4");
    kit.editions[lang] = { lang, titles, description: d.text, descriptionBytes: d.bytes, trimmed: d.trimmed, chapters, words: wordsOf(b), thumbnail: THUMBNAIL_BRIEF(b), tags: [...new Set([...(b.tags || []), ...titles[0].split(" | ").slice(0, 2).map((x) => x.toLowerCase())])].slice(0, 15), video: fs.existsSync(video) ? video : null, duration: tl?.duration ?? null } as EditionKit;
  }
  const sd = path.join(runDir, "shorts");
  if (fs.existsSync(sd)) {
    for (const s of fs.readdirSync(sd).filter((x) => /^s\d+$/.test(x)).sort()) {
      for (const [lang, f] of [["en", "brief.json"], ["hi", "brief.hi.json"]] as const) {
        const b = readJson<KBrief>(path.join(sd, s, f));
        if (!b?.kids) continue;
        const full = kit.editions[lang]?.titles?.[0] || kit.editions.en?.titles?.[0] || "";
        kit.shorts.push({ ...shortKit(b, full, lang === "hi", b.kids.shortIndex ?? Number(s.slice(1))), lang, id: s, video: [path.join(sd, s, `${lang}-short`, "video.mp4")].find((x) => fs.existsSync(x)) || null });
      }
    }
  }
  kit.qa = qa ? { verdict: qa.verdict, at: qa.at } : null;
  const md = markdown(kit, qa);
  const file = path.join(runDir, "upload", "PUBLISH.md");
  writeAtomic(path.join(runDir, "upload", "kit.json"), JSON.stringify(kit, null, 2) + "\n");
  writeAtomic(file, md);
  const n = Object.keys(kit.editions).length;
  return { file, summary: `${ep.id}: ${n} edition(s), ${kit.shorts.length} short(s), QA ${qa?.verdict ?? "not run"}. Open ${file}` };
}

function markdown(kit: any, qa: any): string {
  const md: string[] = [`# Upload kit: ${kit.episode}`, "", `Made for Kids. Nothing is uploaded for you: copy each block below by hand. Rewritten every time you run package.`, ""];
  const lines = qa ? (qa.checks || []).filter((c: any) => c.level === "FAIL" || c.level === "REVIEW" || c.level === "WARN") : [];
  md.push("## QA", "", qa ? `Kids QA verdict: **${qa.verdict}** (${qa.at}). ${lines.length ? "Open items:" : "No open items."}` : "Kids QA has not been run: `video kids qa` before you upload.", "");
  for (const c of lines) md.push(`- ${c.level} ${c.edition} ${c.id}: ${c.message}`);
  md.push("", "## Before you upload (a human approves everything)", "", "- [ ] Watch the whole video, start to end, with sound, on a phone and (if you can) a TV.", "- [ ] Every word, colour and sound is right; the pauses after questions feel long enough for a small child.", "- [ ] Hindi was checked by you (hi_checked) if you upload the Hindi edition.", "- [ ] Nothing scary, no brands, no famous characters; thumbnail made from the brief below.", "- [ ] Audience is set to Made for Kids.", "");
  for (const [lang, e] of Object.entries<any>(kit.editions)) {
    md.push(`## ${lang === "hi" ? "Hindi" : "English"} video`, "", `File: ${e.video ? "`" + e.video + "`" : "(not rendered yet)"}${e.duration ? ` · ${stamp(e.duration)}` : ""}`, "", "### Title options (pick one)", "");
    e.titles.forEach((t: string, i: number) => md.push(`${i + 1}. (${chars(t)} chars)`, "", copyBlock(t), ""));
    md.push("### Description", "", `${e.descriptionBytes} / ${YT_DESC_MAX_BYTES} bytes.${e.trimmed.length ? " Trimmed: " + e.trimmed.join("; ") + "." : ""}`, "", copyBlock(e.description), "");
    md.push("### Tags", "", copyBlock(e.tags.join(", ")), "", "### Thumbnail brief", "", ...e.thumbnail.map((x: string) => `- ${x}`), "");
  }
  md.push("## Settings", "", ...kit.settings.map((s: string) => `- ${s}`), "");
  if (kit.shorts.length) {
    md.push("## Shorts", "");
    for (const s of kit.shorts) md.push(`### Short ${s.id} (${s.lang})`, "", "Title:", "", copyBlock(s.title), "", "Description:", "", copyBlock(s.description), "", `Full video pointer: ${s.fullVideo}. File: ${s.video ? "`" + s.video + "`" : "(not rendered yet)"}`, "");
  }
  return md.join("\n");
}
