import * as fs from "fs";
import * as path from "path";

/**
 * RUN/upload/PUBLISH.md: the upload kits (RUN/upload/<kit>.json), written as one page to copy from by hand.
 * Every field goes in its own copy block (title, description, tags, pinned comment, Instagram caption). Around them:
 * the files to upload, the YouTube Studio settings to choose, the QA items and needs to tick, and what is left
 * to do in the apps afterwards. The JSON kits stay the source of truth; this page is rewritten on every `package` run,
 * so edit the text where you paste it (or in the kit's `final` block), not in this file.
 */

const KIT_ORDER = ["en-long", "en-short", "hi-long", "hi-short"];
const YT_TITLE_MAX = 100;
const YT_DESC_MAX = 5000;
const YT_TAGS_MAX = 500;
const IG_CAPTION_MAX = 2200;
const IG_HASHTAGS_MAX = 30;

const readJson = (f: string): any => {
  try {
    return JSON.parse(fs.readFileSync(f, "utf-8"));
  } catch {
    return undefined;
  }
};

/** a fenced block that survives backticks inside the text */
export function copyBlock(text: string): string {
  const longest = Math.max(0, ...(String(text).match(/`+/g) || []).map((m) => m.length));
  const fence = "`".repeat(Math.max(3, longest + 1));
  return `${fence}text\n${String(text).replace(/\s+$/, "")}\n${fence}`;
}

const esc = (s: unknown) => String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
const mmss = (s: number | null | undefined) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}` : "?");
const sizeOf = (f: string) => {
  try {
    return `${(fs.statSync(f).size / 1048576).toFixed(1)} MB`;
  } catch {
    return "missing";
  }
};

/** YouTube Studio category, suggested from the run's genre (the engine's youtube.json always says 25) */
export function suggestCategory(category: string | null, template: string | null): string {
  const c = `${category || ""} ${template || ""}`.toLowerCase();
  if (/movie|film|trailer|premiere|marquee|binge|faceoff|fanpulse|championship|streamer|comic|music|celebr|entertain/.test(c)) return "Entertainment";
  if (/sport|cricket|arena/.test(c)) return "Sports";
  if (/tech|science|product|keynote|expo/.test(c)) return "Science & Technology";
  if (/gam/.test(c)) return "Gaming";
  return "News & Politics";
}

/** Instagram caption for a Short's Reel: title, question, credits, hashtags. Credits fall back to a compact
 *  author list when the full lines would pass Instagram's 2200 characters. */
export function reelCaption(kit: any): { caption: string; hashtags: number; compactCredits: boolean } {
  const title = String(kit.title || "").replace(/\s*#shorts\b/gi, "").trim();
  const question = String(kit.pinned_comment || "").split("\n")[0].trim();
  const hi = kit.language === "hi";
  const fromTags = ((kit.tags || []) as string[]).map((t) => "#" + String(t).replace(/[^\p{L}\p{M}\p{N}]+/gu, "")).filter((t) => t.length > 2 && t.length < 30);
  const fromDesc = ((kit.hashtags || []) as string[]);
  const tags = [...new Set([...fromDesc, ...fromTags].map((t) => t.toLowerCase()))].filter((t) => t !== "#shorts").slice(0, 12);
  const cr = ((kit.credits || []) as any[]).filter((c) => c.line);
  const lines = cr.map((c) => String(c.line));
  const viaCommons = lines.some((l) => /via Wikimedia Commons$/.test(l));
  const head = hi ? "तस्वीरें:" : "Pictures:";
  const full = cr.length ? [head, ...lines.map((l) => `• ${l.replace(/, via Wikimedia Commons$/, "")}`), viaCommons ? "(via Wikimedia Commons)" : ""].filter(Boolean).join("\n") : "";
  const authors = [...new Set(cr.map((c) => String(c.author || "").trim()).filter(Boolean))];
  const lic = [...new Set(cr.map((c) => String(c.licence_label || "").replace(/\s+\d+\.\d+$/, "").trim()).filter(Boolean))];
  const compact = cr.length
    ? `${head} ${authors.join(", ")}${lic.length ? ` (${lic.join(", ")})` : ""}. ${hi ? "पूरी सूची YouTube विवरण में।" : "Full credits in the YouTube description."}`
    : "";
  const build = (credits: string) =>
    [title, question, hi ? "पूरी कहानी YouTube पर: The Daily Brief" : "Full story on YouTube: The Daily Brief", credits, tags.join(" ")].filter(Boolean).join("\n\n");
  let caption = build(full);
  const compactCredits = [...caption].length > IG_CAPTION_MAX && !!compact;
  if (compactCredits) caption = build(compact);
  return { caption, hashtags: tags.length, compactCredits };
}

export function kitSection(runDir: string, kit: any, longOfLang: any | undefined): string[] {
  const isShort = kit.format === "short";
  const hi = kit.language === "hi";
  const video = path.join(runDir, kit.video || "");
  const out: string[] = [];
  const thumbs = kit.thumbnails || {};
  const tags: string[] = kit.tags || [];
  const tagsText = tags.join(", ");
  const tagChars = tags.reduce((a, t) => a + t.length + (/\s/.test(t) ? 2 : 0), 0) + Math.max(0, tags.length - 1);
  const p = kit.production || {};

  out.push(`## ${kit.kit} · ${isShort ? "YouTube Short" : "YouTube video"}${isShort ? " + Instagram Reel" : ""} · ${hi ? "Hindi" : "English"} · ${kit.status}`, "");

  // files
  out.push("### Files to upload", "");
  out.push(`| What | File | Notes |`, `|---|---|---|`);
  out.push(`| Video | \`${video}\` | ${mmss(kit.duration_s)} · ${sizeOf(video)} · rename to \`${kit.suggested_filename}\` before upload (YouTube reads the file name) |`);
  if (thumbs.recommended) out.push(`| Thumbnail (recommended) | \`${path.join(runDir, thumbs.recommended)}\` | ${isShort ? "Shorts: pick a frame in the app instead; YouTube may ignore it" : "1280×720, under 2 MB"} |`);
  for (const c of (thumbs.concepts || []) as any[]) if (c.file && c.file !== thumbs.recommended) out.push(`| Thumbnail (${c.style}) | \`${path.join(runDir, c.file)}\` | alternative for a test |`);
  out.push("");

  // title
  out.push(`### Title (${String(kit.title).length}/${YT_TITLE_MAX} chars; aim under 60)`, "", copyBlock(kit.title), "");
  if (kit.title_source && kit.title_source !== "final (publisher)") out.push(`> Source: ${kit.title_source}. Make it yours before publishing.`, "");
  const alts = [...new Set([...((kit.engine_titles || []) as string[]), ...((kit.title_candidates || []) as any[]).map((c) => c.title)])].filter((t) => t && t !== kit.title);
  if (alts.length) {
    out.push("<details><summary>Other title options</summary>", "", "| Chars | Title |", "|---|---|", ...alts.map((t) => `| ${t.length} | ${esc(t)} |`), "", "</details>", "");
  }

  // description
  const descBytes = Buffer.byteLength(String(kit.description || ""), "utf-8");
  out.push(`### Description (${descBytes}/${YT_DESC_MAX} bytes, ${String(kit.description).length} chars${descBytes > YT_DESC_MAX ? " — TOO LONG for YouTube" : ""})`, "");
  if (isShort && longOfLang) out.push(`> After the long video is live, add its link to this description: \`Full story: <link>\`.`, "");
  out.push(copyBlock(kit.description), "");

  // tags
  out.push(`### Tags (${tags.length} tags, ${tagChars}/${YT_TAGS_MAX} chars)`, "", "Paste into YouTube Studio → Show more → Tags (comma separated):", "", copyBlock(tagsText || "(none)"), "");
  if ((kit.hashtags || []).length) out.push(`Hashtags already in the description: ${(kit.hashtags as string[]).join(" ")}`, "");

  // pinned comment
  if (kit.pinned_comment) out.push("### Pinned comment (post it, then pin it)", "", copyBlock(kit.pinned_comment), "");

  // thumbnail text ideas
  const concepts = ((thumbs.concepts || []) as any[]).filter((c) => c.text);
  if (concepts.length && !isShort) {
    out.push("<details><summary>Thumbnail text ideas</summary>", "", "| Style | Big text | Small text | Idea |", "|---|---|---|---|");
    for (const c of concepts) out.push(`| ${c.style} | ${esc(c.text?.big)} | ${esc(c.text?.small)} | ${esc(c.idea)} |`);
    out.push("", "</details>", "");
  }

  // studio settings
  out.push("### YouTube Studio settings", "");
  out.push(
    `- [ ] Playlist: your choice`,
    `- [ ] Audience: **No, it's not made for kids**`,
    `- [ ] Altered or synthetic content: the narration is an AI voice (${p.voice || "text to speech"}), over real pictures. Decide whether YouTube's disclosure applies.`,
    `- [ ] Category: **${suggestCategory(p.category, p.template)}** (suggested; the engine writes 25 = News & Politics)`,
    `- [ ] Video language: **${hi ? "Hindi" : "English"}**; title and description language: **${hi ? "Hindi" : "English"}**`,
    `- [ ] Captions: let YouTube make them automatically, then check the names`,
    `- [ ] Visibility: Public, Unlisted, Private or Scheduled`,
  );
  if (!isShort) out.push(`- [ ] Chapters: already in the description${(kit.chapters || []).length ? ` (${kit.chapters.length}, starting at ${kit.chapters[0].t})` : " (none: check the description)"}`);
  if (!isShort) out.push(`- [ ] End screen and cards: add them in Studio (no file holds them)`);
  if (isShort && longOfLang) out.push(`- [ ] Related video: link the long video "${longOfLang.title}" (Shorts → Related video)`);
  out.push("");

  // instagram
  if (isShort) {
    const r = reelCaption(kit);
    const chars = [...r.caption].length;
    out.push(`### Instagram Reel caption (${chars}/${IG_CAPTION_MAX} chars, ${r.hashtags}/${IG_HASHTAGS_MAX} hashtags)`, "");
    if (r.compactCredits) out.push(`> The full credit lines did not fit Instagram's ${IG_CAPTION_MAX} characters, so the caption names the authors and points to the YouTube description.`, "");
    if (chars > IG_CAPTION_MAX) out.push(`> **Too long for Instagram.** Shorten the credits or the hashtags before posting.`, "");
    out.push(copyBlock(r.caption), "");
    out.push(
      "- [ ] Upload the same video file (9:16) as a Reel",
      "- [ ] Cover: choose a frame in the app, or use the recommended thumbnail",
      "- [ ] Share to feed: on",
      "- [ ] Music, filters, collaborators: your choice in the app",
      "",
    );
  }

  // what needs attention
  const issues = ((kit.checks || []) as any[]).filter((c) => c.status !== "PASS");
  const needs: string[] = kit.needs_attention || [];
  if (issues.length || needs.length) {
    out.push("### Needs your attention before publishing", "");
    for (const c of issues) out.push(`- [ ] **${c.status}** ${c.check}: ${c.detail}`);
    for (const n of needs) out.push(`- [ ] ${n}`);
    out.push("");
  }
  return out;
}

/** Write RUN/upload/PUBLISH.md from the kits in RUN/upload/. Returns the file, or null when there are no kits. */
export function writePublishMarkdown(runDir: string): string | null {
  const root = path.resolve(runDir);
  const upDir = path.join(root, "upload");
  const kits = KIT_ORDER.map((k) => readJson(path.join(upDir, `${k}.json`))).filter((k) => k && k.kit);
  if (!kits.length) return null;
  const gate = readJson(path.join(root, "qa", "gate.json"));
  const slug = path.basename(root);
  const out: string[] = [
    `# Publish sheet: ${slug}`,
    "",
    `Written ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC by \`video-maker package\`. Nothing here uploads. Copy each block into YouTube Studio or Instagram by hand, or check everything on the review page (\`video-maker review-publish RUN\`) and, after your approval, let \`video-maker publish RUN\` upload it.`,
    "",
    "> This page is rewritten every time `package` runs. Make your final edits where you paste them, or in the `final` block of `upload/<kit>.json` so they survive the next run.",
    "",
    "## Overview",
    "",
    "| Output | Status | Length | Title |",
    "|---|---|---|---|",
    ...kits.map((k) => `| [${k.kit}](#${k.kit}) | ${k.status} | ${mmss(k.duration_s)} | ${esc(k.title)} |`),
    "",
  ];
  if (gate) {
    const open = ((gate.checks || []) as any[]).filter((c) => c.verdict !== "PASS" && !(c.verdict === "REVIEW" && c.accepted));
    out.push(`QA gate: **${gate.verdict}** (ready: ${gate.ready ? "yes" : "no"}; checked ${String(gate.at || "").slice(0, 16).replace("T", " ")}).`, "");
    if (open.length) {
      out.push("### QA items to tick", "");
      for (const c of open) out.push(`- [ ] **${c.verdict}** ${c.id} (${c.source}): ${String(c.message).replace(/\n/g, " ")}`);
      out.push("");
    }
    if (gate.verdict === "FAIL") out.push("> **The QA gate says FAIL. Do not publish until it is fixed and `video-maker qa RUN` passes.**", "");
  } else out.push("QA gate: **not run**. Run `node bin/video-maker qa " + root + "` first.", "");
  out.push(
    "### Upload order",
    "",
    "1. Long video first (so the Short can link to it)",
    "2. Short, with the long video's link added",
    "3. Instagram Reel from the Short",
    "4. Pin the comments, add end screens and cards, set the Short's related video",
    "",
  );

  const longOf = (lang: string) => kits.find((k) => k.format === "long" && k.language === lang);
  for (const k of kits) {
    out.push(`<a id="${k.kit}"></a>`, "", "---", "");
    out.push(...kitSection(root, k, k.format === "short" ? longOf(k.language) : undefined));
  }

  out.push("---", "", "## After publishing (by hand)", "");
  out.push(
    "- [ ] Pin each comment in YouTube Studio",
    "- [ ] Add end screens and cards to the long video",
    "- [ ] Link the long video in the Short's description and set it as the related video",
    "- [ ] Check the auto captions for names (people, films, places)",
    "",
  );
  const file = path.join(upDir, "PUBLISH.md");
  const tmp = `${file}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, out.join("\n"));
  fs.renameSync(tmp, file);
  return file;
}
