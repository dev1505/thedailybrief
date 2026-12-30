import type { PublishJson } from "./build.js";

/**
 * Packaging advice before upload. The title rules follow title.py from github.com/jakeschincariol/youtube-agent-skill
 * (MIT). Each hint says where it comes from: "platform" = the platform's own rule or help page, "study" = outside data,
 * "rule of thumb" = craft. None of them predicts views, so only broken platform rules become warnings.
 */
export interface Hint {
  level: "good" | "idea" | "fix";
  text: string;
  basis: "platform" | "study" | "rule of thumb";
}
export interface TitleScore {
  title: string;
  score: number;
  hints: Hint[];
}

const VAGUE = new Set<string>("amazing incredible insane crazy huge massive ultimate best powerful secret revolutionary mindblowing epic perfect complete everything".split(" "));
const STOP = new Set<string>("the a an of for to in on and or is are with your you my i this that it how what why ke ka ki ye par se aur".split(" "));
const words = (t: string): string[] => t.toLowerCase().match(/[\p{L}\p{M}\p{N}']+/gu) || [];
const chars = (s: string) => [...s].length;

export function scoreTitle(title: string): TitleScore {
  const t = title.replace(/\s*#shorts?\b/gi, "").trim();
  const h: Hint[] = [];
  const add = (level: Hint["level"], text: string) => h.push({ level, text, basis: "rule of thumb" });
  const n = chars(t);
  if (n > 60) add("fix", `${n} characters: search cuts near 60`);
  else add("good", `${n} characters: not cut in search`);
  if (n > 40) add("idea", `phones may show only "${[...t].slice(0, 40).join("").replace(/\s\S*$/, "")}…": the subject must be in there`);
  const caps = t.split(/\s+/).filter((w) => w.length > 2 && /[A-Z]/.test(w) && w === w.toUpperCase());
  if (caps.length > 2) add("fix", `${caps.length} words in capitals read as spam (2 at most)`);
  const v = words(t).filter((w) => VAGUE.has(w));
  if (v.length) add("fix", `vague: ${[...new Set(v)].join(", ")}. A number, name or place works harder`);
  const named = t.split(/\s+/).slice(1).some((w) => /^["'“]?\p{Lu}\p{L}+/u.test(w));
  if (/\d/.test(t)) add("good", "has a number");
  else if (named) add("good", "names someone or something");
  else add("idea", "no number and no name in it");
  if (t.includes("?")) add("good", "asks something the video answers");
  if (words(t).length && !words(t).slice(0, 3).some((w) => !STOP.has(w))) add("fix", "the first three words say nothing yet: move the subject forward");
  const score = Math.max(0, Math.min(100, 80 + h.reduce((a, x) => a + (x.level === "fix" ? -18 : x.level === "idea" ? -6 : 6), 0)));
  return { title, score, hints: h };
}

/** YouTube's rules for chapters: first at 0:00, at least 3, in order, each 10 s or longer */
export function chapterProblems(description: string, duration?: number | null): string[] {
  const at = description.split("\n").map((l) => /^\s*(?:(\d+):)?(\d{1,2}):(\d\d)\s+\S/.exec(l)).filter(Boolean).map((m) => Number(m![1] || 0) * 3600 + Number(m![2]) * 60 + Number(m![3]));
  if (!at.length) return ["no chapters in the description"];
  const p: string[] = [];
  if (at[0] !== 0) p.push("the first chapter must start at 0:00");
  if (at.length < 3) p.push("YouTube needs at least 3 chapters");
  for (let i = 1; i < at.length; i++) if (at[i] - at[i - 1] < 10) p.push(`the chapter at ${Math.floor(at[i - 1] / 60)}:${String(at[i - 1] % 60).padStart(2, "0")} is ${at[i] <= at[i - 1] ? "out of order" : "shorter than 10 s"}`);
  if (duration && at[at.length - 1] > duration) p.push("the last chapter starts after the video ends");
  return p;
}

export function outputHints(pj: PublishJson, key: string, duration?: number | null): { titles: TitleScore[]; hints: Hint[] } {
  const o = pj.outputs[key]!;
  const y = o.youtube;
  const h: Hint[] = [];
  const add = (level: Hint["level"], basis: Hint["basis"], text: string) => h.push({ level, basis, text });
  const top = y.description.split("\n").filter((l) => l.trim()).slice(0, 2).join(" ");
  const key3 = words(y.title.replace(/#\S+/g, "")).filter((w) => w.length > 3 && !STOP.has(w));
  const hit = key3.filter((w) => words(top).includes(w));
  if (key3.length && !hit.length) add("idea", "rule of thumb", `the first two description lines share no word with the title: say ${key3.slice(0, 3).join(", ")} there, it is what search shows`);
  const tags = (y.description.match(/#[\p{L}\p{M}\p{N}_]+/gu) || []).length;
  if (tags > 60) add("fix", "platform", `${tags} hashtags: YouTube ignores all of them above 60`);
  const hash = (y.description.match(/#[\p{L}\p{M}\p{N}_]+/gu) || []).map((x) => x.slice(1).toLowerCase());
  if (hash.length < 6) add("idea", "rule of thumb", `${hash.length} hashtags: 8 to 12 about the subject (bin/publish tags "topic" lists what well-watched videos use)`);
  else if (hash.length > 15 && hash.length <= 60) add("idea", "rule of thumb", `${hash.length} hashtags: more than 15 reads as spam`);
  if (hash.length && /^(viral|trending|fyp|shorts?)$/.test(hash[0])) add("idea", "platform", `#${hash[0]} comes first: YouTube shows up to three hashtags above the title, let them name the subject`);
  const tagChars = (y.tags || []).join(",").length;
  if (tagChars < 250) add("idea", "rule of thumb", `tags use ${tagChars} of 500 characters: add names, spellings and searches (they matter little, but cost nothing)`);
  if (o.format === "long") {
    const c = chapterProblems(y.description, duration);
    if (c.length) add("fix", "platform", `chapters: ${c.join("; ")}`);
    else add("good", "platform", "chapters follow YouTube's rules");
    if (y.thumbnailOptions.length > 1 || y.titleOptions.length > 1) add("idea", "platform", "after uploading, start the A/B test in Studio on a computer (up to 3 titles and thumbnails, the one with most watch time stays). The API cannot start it");
  } else {
    add("idea", "platform", "links in a Short's description cannot be tapped: set Related video to the full video in Studio, that link can");
    if (o.instagram?.enabled) {
      const cap = o.instagram.caption || "";
      if (/\b(send|share|bhejo)\b/i.test(cap)) add("good", "study", "the Reel caption asks people to send it on (sends are one of the signals Instagram's head has named)");
      else add("idea", "study", "ask people to send the Reel to a friend: sends are one of the signals Instagram's head has named, next to watch time and likes");
    }
  }
  if (!y.captions) add("idea", "rule of thumb", "no .srt beside the video: YouTube makes its own captions, check the names in them");
  const titles = [...new Set([y.title, ...y.titleOptions].filter(Boolean))].map(scoreTitle);
  return { titles, hints: h };
}

/** the few that are worth a warning on the page: broken platform rules */
export function adviceItems(_root: string, pj: PublishJson): Array<{ level: "WARNING"; source: string; text: string }> {
  return Object.entries(pj.outputs).flatMap(([k, o]) => (o?.youtube.enabled ? outputHints(pj, k).hints.filter((h) => h.level === "fix" && h.basis === "platform").map((h) => ({ level: "WARNING" as const, source: k, text: h.text })) : []));
}
