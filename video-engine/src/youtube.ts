import { Brief } from "./brief.js";
import { Timeline } from "./schedule.js";

export interface YouTubeMeta {
  title: string;
  description: string;
  tags: string[];
  chapters: Array<{ t: string; label: string }>;
  categoryId: string; // 25 = News & Politics
  defaultLanguage: string;
  madeForKids: boolean;
  thumbnail: string;
  needs: string[];
  titleVariants?: string[]; // A/B test titles
  pinnedComment?: string; // post and pin this under the video to start the discussion
}

const L = {
  en: { intro: "Intro", overview: "The full picture", recap: "Recap", inside: "In this video", sources: "Sources", images: "Image credits", more: "New brief every weekday. Subscribe for tomorrow's." },
  hi: { intro: "शुरुआत", overview: "पूरी तस्वीर", recap: "रीकैप", inside: "इस वीडियो में", sources: "सोर्स", images: "इमेज क्रेडिट", more: "हर वर्किंग डे नई ब्रीफ। कल की ब्रीफ के लिए सब्सक्राइब करें।" },
};

const ts = (s: number) => {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
};

/** Upload-ready title, description (with chapters, sources and licence credits) and tags. */
export function youtubeMeta(b: Brief, tl: Timeline, credits: string[], voice?: string | null, longTitle?: string | null): YouTubeMeta {
  const lang = (b.lang === "hi" ? "hi" : "en") as "en" | "hi";
  const t = L[lang];
  const needs: string[] = [];
  const B = tl.blocks;

  if (b.format === "short" || b.format === "reel") return shortMeta(b, tl, credits, voice, longTitle);
  const chapters = [
    { t: ts(0), label: t.intro },
    { t: ts(B.board.start), label: t.overview },
    ...b.sections.map((s, i) => ({ t: ts(B[`sec-${i}`].start), label: chapterLabel(s.label, s.title.text) })),
    { t: ts(B.recap.start), label: t.recap },
  ];

  let title = b.title.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
  if (!title) {
    title = "TITLE REQUIRED";
    needs.push("TITLE REQUIRED: write a title in youtube.json");
  }
  if (title.length > 100) {
    title = title.slice(0, 97).replace(/\s+\S*$/, "") + "…";
    needs.push("TITLE REVIEW: title was shortened to fit 100 characters");
  }

  const tagSet: string[] = [];
  const add = (x: string) => {
    const v = x.replace(/[<>#,]/g, "").trim();
    if (v && v.length <= 40 && !tagSet.some((y) => y.toLowerCase() === v.toLowerCase())) tagSet.push(v);
  };
  b.tags.forEach(add);
  [`${b.topic} news`, `${b.topic} today`, `${b.topic} latest`, ...(b.topics || [])].forEach(add);
  if (lang === "hi") [`${b.topic} न्यूज़`, "हिंदी न्यूज़", "शेयर बाजार", "बिज़नेस न्यूज़"].forEach(add);
  const tags: string[] = [];
  let len = 0;
  for (const x of tagSet) {
    if (len + x.length + 1 > 480) break;
    tags.push(x);
    len += x.length + 1;
  }

  const hashtags = tags
    .slice(0, 3)
    .map((x) => "#" + x.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter((x) => x.length > 1)
    .join(" ");
  const sources = b.refs?.length ? b.refs.map((r) => `• ${r.source}: ${r.title}\n  ${r.url}`) : b.sources?.length ? [b.sources.join(", ")] : [];
  const build = (withSources: boolean) =>
    [
      b.description,
      "",
      `${t.inside}:`,
      ...chapters.map((c) => `${c.t} ${c.label}`),
      ...(withSources && sources.length ? ["", `${t.sources}:`, ...sources] : []),
      ...creditBlock(credits, t.images),
      ...(voice ? [voice] : []),
      "",
      t.more,
      "",
      hashtags,
    ].join("\n");
  // YouTube allows 5000 characters. Licence credits and hashtags must never be cut: drop the source list first
  let description = build(true);
  if (description.length > 4900) description = build(false);
  if (description.length > 4900) {
    needs.push(`DESCRIPTION: ${description.length} characters, over YouTube's 5000 with the picture credits; use fewer pictures or shorten the description`);
    description = description.slice(0, 4990);
  }

  return { title, description, tags, chapters, categoryId: "25", defaultLanguage: lang, madeForKids: false, thumbnail: "thumbnail.jpg", needs, titleVariants: b.titleVariants, pinnedComment: b.engage?.question };
}

/** Shorts / Reels: short title (#Shorts for YouTube), hook-first caption with hashtags, credits, no chapters. */
function shortMeta(b: Brief, tl: Timeline, credits: string[], voice?: string | null, longTitle?: string | null): YouTubeMeta {
  const needs: string[] = [];
  // a Short leads to the long video: its views are wasted otherwise
  const full = (longTitle || "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
  if (full) needs.push(`RELATED VIDEO: upload the long video first, then pick it as this Short's "Related video" in YouTube Studio ("${full}")`);
  let title = b.title.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
  if (!title) {
    title = "TITLE REQUIRED";
    needs.push("TITLE REQUIRED: write a title in youtube.json");
  }
  if (title.length > 100) title = title.slice(0, 97).replace(/\s+\S*$/, "") + "…";
  const tags = [...new Set([...(b.tags || []), b.topic, `${b.topic} news`, b.format === "short" ? "shorts" : "reels"].map((x) => x.replace(/[<>#,]/g, "").trim()).filter((x) => x && x.length <= 40))].slice(0, 15);
  const description = [
    b.description,
    ...(full ? ["", `▶ Full story: "${full}" on the channel`] : []),
    "",
    ...(b.refs || []).slice(0, 3).map((r) => `• ${r.source}: ${r.title}`),
    ...creditBlock(credits, "Image credits"),
    ...(voice ? [voice] : []),
  ]
    .join("\n")
    .slice(0, b.format === "reel" ? 2150 : 4900);
  if (tl.duration > 90) needs.push(`LENGTH: ${Math.round(tl.duration)}s is over 90s`);
  return { title, description, tags, chapters: [], categoryId: "25", defaultLanguage: b.lang || "en", madeForKids: false, thumbnail: "thumbnail.jpg", needs, pinnedComment: b.engage?.question };
}

/** "Before you book" + "1. Before you book: the extra-scene rule" → "Before you book: the extra-scene rule" (no doubled words). */
function chapterLabel(label: string, title: string): string {
  const tt = title.replace(/\*\*/g, "").replace(/^\s*\d+[.)]\s*/, "").trim();
  const full = tt.toLowerCase().startsWith(label.toLowerCase()) ? tt : `${label}: ${tt}`;
  return full.length > 70 ? full.slice(0, 69).replace(/\s+\S*$/, "") + "…" : full;
}

/** Credit lines; when every picture came from Wikimedia Commons, say so once in the heading instead of on each line. */
function creditBlock(credits: string[], heading: string): string[] {
  if (!credits.length) return [];
  const VIA = ", via Wikimedia Commons";
  const lines = credits.map((c) => c.replace(/^[\w-]+: /, ""));
  const allCommons = lines.every((l) => l.endsWith(VIA));
  return ["", allCommons ? `${heading} (all via Wikimedia Commons):` : `${heading}:`, ...lines.map((l) => `• ${allCommons ? l.slice(0, -VIA.length) : l}`)];
}
