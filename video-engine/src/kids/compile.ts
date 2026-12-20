import * as fs from "fs";
import * as path from "path";
import { readJson } from "../packaging.js";
import { copyBlock } from "../publishmd.js";
import { writeJsonAtomic, writeTextAtomic } from "../runstate.js";
import { FFMPEG, FFPROBE, mediaDuration, sh } from "../util.js";
import { kidsHome } from "./checks.js";

/**
 * Compilations and the live loop: joined from finished episodes with the ffmpeg concat demuxer and `-c copy`
 * (no re-render). If the files' codec parameters differ the join is refused with a list of the mismatches.
 */

export interface CompileOpts {
  ids?: string[];
  playlist?: string;
  minutes: number;
  lang?: "en" | "hi";
  out?: string;
}
export interface Chapter {
  start: number;
  label: string;
}
export interface Picked {
  id: string;
  series: string;
  theme: string;
  title: string;
  file: string;
  duration: number;
  created: string;
}

/** Pure: chapter start times from episode durations (seconds). Each chapter starts where the previous one ends. */
export function computeChapters(items: Array<{ title: string; duration: number }>): Chapter[] {
  let t = 0;
  return items.map((i) => {
    const c = { start: +t.toFixed(2), label: i.title };
    t += i.duration;
    return c;
  });
}
export const stamp = (s: number) => {
  const t = Math.floor(s);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
};
/** YouTube chapter rules: first at 0:00, at least 3, each at least 10 s. Returns the problems (empty = valid). */
export function chapterProblems(ch: Chapter[], total: number): string[] {
  const p: string[] = [];
  if (ch.length < 3) p.push(`only ${ch.length} chapter(s): YouTube needs at least 3 to show chapters`);
  if (ch[0] && ch[0].start !== 0) p.push("first chapter does not start at 0:00");
  ch.forEach((c, i) => {
    const len = (ch[i + 1]?.start ?? total) - c.start;
    if (len < 10) p.push(`chapter "${c.label}" is ${len.toFixed(1)} s long (needs at least 10 s)`);
  });
  return p;
}
export const chaptersMd = (ch: Chapter[]) => ch.map((c) => `${stamp(c.start)} ${c.label}`).join("\n");

export interface StreamParams {
  file: string;
  v: string;
  a: string;
  w: number;
  h: number;
  fps: string;
  pix: string;
  rate: string;
  ch: number;
}
export function probeParams(file: string): StreamParams {
  const j = JSON.parse(sh(FFPROBE, ["-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt,sample_rate,channels", "-of", "json", file]));
  const v = (j.streams || []).find((s: any) => s.codec_type === "video") || {};
  const a = (j.streams || []).find((s: any) => s.codec_type === "audio") || {};
  return { file, v: v.codec_name || "", a: a.codec_name || "", w: v.width || 0, h: v.height || 0, fps: v.r_frame_rate || "", pix: v.pix_fmt || "", rate: String(a.sample_rate || ""), ch: a.channels || 0 };
}
/** Pure: every file whose codec parameters differ from the first file's. */
export function paramMismatches(ps: StreamParams[]): string[] {
  if (!ps.length) return [];
  const r = ps[0];
  const keys: Array<keyof StreamParams> = ["v", "a", "w", "h", "fps", "pix", "rate", "ch"];
  const out: string[] = [];
  for (const p of ps.slice(1)) {
    const diff = keys.filter((k) => p[k] !== r[k]).map((k) => `${k}: ${p[k]} (first file: ${r[k]})`);
    if (diff.length) out.push(`${path.basename(path.dirname(path.dirname(p.file)))}/${path.basename(p.file)}: ${diff.join(", ")}`);
  }
  return out;
}
function requireSameParams(files: string[]) {
  const bad = paramMismatches(files.map(probeParams));
  if (bad.length) throw new Error(`These files do not match ${path.basename(files[0])} (codec, size, fps or audio), so they cannot be joined without re-rendering:\n  ${bad.join("\n  ")}\nRe-render those episodes with the same settings.`);
}

const concatLine = (f: string) => `file '${f.replace(/'/g, "'\\''")}'`;
const today = () => new Date().toISOString().slice(0, 10);

/** Finished episodes: <lang>/video.mp4 exists, qa/kids-qa.json exists and its verdict is not FAIL. Oldest first. */
export function finishedEpisodes(lang: "en" | "hi", filter: { ids?: string[]; playlist?: string }): { picked: Picked[]; skipped: string[] } {
  const home = kidsHome();
  const picked: Picked[] = [];
  const skipped: string[] = [];
  if (!fs.existsSync(home)) return { picked, skipped };
  for (const series of fs.readdirSync(home).filter((s) => !s.startsWith("_") && !["compilations", "live"].includes(s))) {
    const sd = path.join(home, series);
    if (!fs.statSync(sd).isDirectory()) continue;
    for (const id of fs.readdirSync(sd)) {
      const run = path.join(sd, id);
      const ep = readJson<any>(path.join(run, "episode.json"));
      if (!ep) continue;
      if (filter.ids?.length && !filter.ids.includes(id)) continue;
      if (filter.playlist) {
        const p = filter.playlist.toLowerCase();
        if (String(ep.theme).toLowerCase() !== p && String(ep.series || series).toLowerCase() !== p) continue;
      }
      const video = path.join(run, lang, "video.mp4");
      if (!fs.existsSync(video)) continue;
      const qa = readJson<any>(path.join(run, "qa", "kids-qa.json"));
      if (!qa) {
        skipped.push(`${id}: no qa/kids-qa.json (run the kids checks first)`);
        continue;
      }
      if (qa.verdict === "FAIL") {
        skipped.push(`${id}: kids QA verdict is FAIL`);
        continue;
      }
      const brief = readJson<any>(path.join(run, lang === "hi" ? "brief.hi.json" : "brief.json")) || {};
      picked.push({ id, series, theme: ep.theme || "", title: String(brief.title || id).replace(/\*\*/g, ""), file: video, duration: mediaDuration(video), created: String(ep.created || fs.statSync(video).mtime.toISOString()) });
    }
  }
  picked.sort((a, b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id));
  return { picked, skipped };
}

/** Oldest first until the total is at least `minutes`. */
export function pickUntil(all: Picked[], minutes: number): Picked[] {
  const out: Picked[] = [];
  let t = 0;
  for (const p of all) {
    if (t >= minutes * 60) break;
    out.push(p);
    t += p.duration;
  }
  return out;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function compilationTitles(themes: string[], minutes: number, lang: "en" | "hi", mascot = "Friends"): string[] {
  const th = [...new Set(themes.map((t) => cap(t)))];
  const list = th.length <= 1 ? th[0] || "Learning" : th.slice(0, -1).join(", ") + " and " + th[th.length - 1];
  const m = Math.max(1, Math.round(minutes));
  if (lang === "hi") return [`बच्चों के लिए ${m} मिनट | ${list} | Hindi Learning for Kids`, `${list} पहचानो और सीखो | ${m} मिनट | ${mascot} & Friends`, `Hindi Learning Video for Toddlers | ${m} मिनट | ${list}`].map((t) => t.slice(0, 100));
  return [`Guess and Learn ${m} Minutes | ${list} | Toddler Learning Video`, `${list} for Kids | ${m} Minute Learning Compilation | ${mascot} & Friends`, `${m} Minutes of Guess the ${th[0] || "Thing"} | Learn Names for Toddlers`].map((t) => t.slice(0, 100));
}

export function compilationMarkdown(c: { id: string; titles: string[]; chapters: Chapter[]; total: number; lang: string; episodes: Picked[]; problems: string[]; learn: string[]; shortfall?: number }): string {
  const desc = [`${c.learn[0] || "Learn new words"} Watch, guess and say the words out loud!`, "Pause and answer with your child: every question waits for them.", ""];
  if (c.problems.length) desc.push("(Chapters are left out: " + c.problems[0] + ")");
  else desc.push(chaptersMd(c.chapters));
  desc.push("", "Illustrations: The Daily Brief Kids (original artwork).");
  const md = [`# Compilation upload kit: ${c.id}`, "", `${stamp(c.total)} long · ${c.lang} · ${c.episodes.length} episodes joined with no re-render. Upload \`video.mp4\` from this folder. Watch it before upload.`, ""];
  if (c.shortfall) md.push(`> Only ${stamp(c.total)} of finished episodes were available (${Math.round(c.shortfall / 60)} min short of the request). The titles below use the real length.`, "");
  if (c.problems.length) md.push("> Chapter problems: " + c.problems.join("; "), "");
  md.push("## Title options (pick one)", "");
  c.titles.forEach((t, i) => md.push(`${i + 1}. (${[...t].length} chars)`, "", copyBlock(t), ""));
  md.push("## Description", "", copyBlock(desc.join("\n")), "", "## Chapters", "", copyBlock(chaptersMd(c.chapters)), "");
  md.push("## Settings", "", "- Audience: **Yes, it's made for kids**.", "- No end screens or cards (switched off for Made for Kids).", "- Add to the series playlist and \"Start here\". Compilations of 8 minutes or more allow mid-roll ads.", "- Upload early morning or early evening IST, or at the weekend.", "- Thumbnail: the mascot reacting, 3 of the objects as silhouettes, max two words (\"GUESS & LEARN\"), series colour frame.", "", "## Playlists", "", ...[...new Set(c.episodes.map((e) => e.theme || e.series))].map((t) => `- ${cap(t)}`), "- Start here", "", "## Episodes joined", "", ...c.episodes.map((e) => `- ${e.id}: ${e.title} (${stamp(e.duration)})`), "");
  return md.join("\n");
}

export function compile(opts: CompileOpts): { id: string; dir: string; file: string; total: number; episodes: string[]; chapters: Chapter[]; skipped: string[] } {
  const lang = opts.lang || "en";
  const { picked: all, skipped } = finishedEpisodes(lang, opts);
  const eps = opts.ids?.length ? all : pickUntil(all, opts.minutes);
  if (!eps.length) throw new Error(`No finished ${lang} episodes to compile${opts.playlist ? ` for "${opts.playlist}"` : ""}. ${skipped.join("; ")}`);
  requireSameParams(eps.map((e) => e.file));
  const id = `comp-${opts.playlist || [...new Set(eps.map((e) => e.series))].join("-")}-${lang}-${today()}`.replace(/[^\w-]+/g, "-");
  const dir = opts.out || path.join(kidsHome(), "compilations", id);
  fs.mkdirSync(dir, { recursive: true });
  writeTextAtomic(path.join(dir, "list.txt"), eps.map((e) => concatLine(e.file)).join("\n") + "\n");
  const video = path.join(dir, "video.mp4");
  sh(FFMPEG, ["-y", "-f", "concat", "-safe", "0", "-i", path.join(dir, "list.txt"), "-c", "copy", "-movflags", "+faststart", video]);
  const total = eps.reduce((s, e) => s + e.duration, 0);
  const chapters = computeChapters(eps.map((e) => ({ title: e.title, duration: e.duration })));
  const problems = chapterProblems(chapters, total);
  const mascot = String((readJson<any>(path.join(path.dirname(path.dirname(eps[0].file)), lang === "hi" ? "brief.hi.json" : "brief.json")) || {}).kids?.mascot || "Friends");
  const learn = eps.map((e) => e.title);
  const titles = compilationTitles(eps.map((e) => e.theme).filter(Boolean), total / 60, lang, mascot);
  writeTextAtomic(path.join(dir, "chapters.md"), chaptersMd(chapters) + "\n" + (problems.length ? `\n<!-- ${problems.join("; ")} -->\n` : ""));
  writeJsonAtomic(path.join(dir, "compilation.json"), { id, lang, duration: total, episodes: eps.map((e) => ({ id: e.id, title: e.title, duration: e.duration, file: e.file })), chapters, problems, titles, created: new Date().toISOString() });
  writeTextAtomic(path.join(dir, "PUBLISH.md"), compilationMarkdown({ id, titles, chapters, total, lang, episodes: eps, problems, learn, shortfall: Math.max(0, opts.minutes * 60 - total) || undefined }));
  return { id, dir, file: video, total, episodes: eps.map((e) => e.id), chapters, skipped };
}

/** One long file for a 24/7 stream: finished compilations repeated until `hours` are filled. Never streams. */
export function liveLoop(opts: { hours: number; lang?: string }): { file: string; loop: string; duration: number; command: string } {
  const root = path.join(kidsHome(), "compilations");
  const comps = fs.existsSync(root)
    ? fs.readdirSync(root).map((d) => ({ d, j: readJson<any>(path.join(root, d, "compilation.json")), f: path.join(root, d, "video.mp4") })).filter((c) => c.j && fs.existsSync(c.f) && (!opts.lang || c.j.lang === opts.lang))
    : [];
  if (!comps.length) throw new Error(`No finished compilations${opts.lang ? ` in ${opts.lang}` : ""} in ${root}. Run \`video kids compile\` first.`);
  const lens = comps.map((c) => Number(c.j.duration) || mediaDuration(c.f));
  requireSameParams(comps.map((c) => c.f));
  const want = opts.hours * 3600;
  const list: string[] = [];
  let t = 0, i = 0;
  while (t < want && list.length < 10000) {
    list.push(comps[i % comps.length].f);
    t += lens[i % comps.length];
    i++;
  }
  const dir = path.join(kidsHome(), "live");
  fs.mkdirSync(dir, { recursive: true });
  const loop = path.join(dir, "loop.txt");
  const file = path.join(dir, `live-${today()}.mp4`);
  writeTextAtomic(loop, list.map(concatLine).join("\n") + "\n");
  sh(FFMPEG, ["-y", "-f", "concat", "-safe", "0", "-i", loop, "-c", "copy", file]);
  const command = `ffmpeg -re -stream_loop -1 -i "${file}" -c copy -f flv "rtmp://a.rtmp.youtube.com/live2/$YOUTUBE_STREAM_KEY"`;
  writeTextAtomic(path.join(dir, "LIVE.md"), ["# Live loop", "", `${(t / 3600).toFixed(1)} h from ${comps.length} compilation(s), joined with no re-render: \`${path.basename(file)}\`. Nothing is streamed automatically.`, "", "Create the stream in YouTube Studio (Go live > Stream), set Audience to **Made for kids**, copy the stream key into `YOUTUBE_STREAM_KEY`, then run:", "", copyBlock(command), "", "Stop it with Ctrl+C. Watch the first minutes on a TV.", ""].join("\n"));
  console.log(command);
  return { file, loop, duration: t, command };
}
