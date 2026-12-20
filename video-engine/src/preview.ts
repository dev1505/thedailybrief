import * as fs from "fs";
import * as path from "path";
import { spawnSync } from "child_process";
import { FFMPEG } from "./util.js";
import type { Brief, Line } from "./brief.js";
import { blockOf, moodOf } from "./director.js";

/**
 * Audio preview (master spec 7.6): the hook, one ordinary paragraph and the twist, joined from the clips the voice
 * step already made (same voice, same settings as the video), into RUN/preview/audio-<lang>.mp3 (+ a .json listing the
 * line ids in it). Nothing is synthesised here: with no clips yet it stops with a message saying so.
 * Uses the long edition (<lang>/voice) and falls back to the Short (<lang>-short/voice).
 *
 * To redo one line after listening: see the video-audio skill ("Regenerate one line").
 */

type Part = { part: "hook" | "body" | "twist"; id: string; text: string; file: string; pause: number };

const BRIEF: Record<string, string> = { en: "brief.json", "en-short": "brief.short.json", hi: "brief.hi.json", "hi-short": "brief.hi.short.json" };

function pick(brief: Brief, cache: Record<string, { file: string; pause?: number | null }>, lang: string): Part[] {
  const where = blockOf(brief);
  const has = (l: Line) => !!cache[l.id] && fs.existsSync(cache[l.id].file);
  const part = (p: Part["part"], ls: Line[]): Part[] => ls.filter(has).map((l) => ({ part: p, id: l.id, text: String((l as any).say || l.text).replace(/\*\*/g, ""), file: cache[l.id].file, pause: Math.min(0.8, Math.max(0.25, cache[l.id].pause ?? 0.3)) }));
  const hook = part("hook", brief.hook || []);
  const secs = (brief.sections || []).map((s, i) => ({ s, i, lines: [s.title, ...(s.lines || [])].filter(Boolean) as Line[] }));
  // the twist: the section of kind "twist", else the lines the director voices as a twist
  const tw = secs.find((x) => x.s.kind === "twist");
  const twistLines = tw ? tw.lines : secs.flatMap((x) => x.lines).filter((l) => moodOf(l, where.get(l.id)) === "twist");
  // an ordinary paragraph: the section (not the twist) with the most plain "body" lines that were voiced
  const body = secs
    .filter((x) => x !== tw && x.s.kind !== "twist")
    .map((x) => ({ x, n: x.s.lines.filter((l) => has(l) && moodOf(l, where.get(l.id)) === "body").length }))
    .sort((a, b) => b.n - a.n || a.x.i - b.x.i)[0];
  // "Up next…" teasers are not part of a paragraph or the reveal
  const notTease = (l: Line) => moodOf(l, where.get(l.id)) !== "tease";
  const bodyLines = body && body.n ? body.x.s.lines.filter((l) => has(l) && notTease(l)).slice(0, 5) : [];
  void lang;
  return [...hook, ...part("body", bodyLines), ...part("twist", twistLines.filter(notTease))];
}

/** Join hook + one body paragraph + the twist from existing voice clips into RUN/preview/audio-<lang>.mp3. */
export async function audioPreview(runDir: string, lang: "en" | "hi"): Promise<{ file: string }> {
  const run = path.resolve(runDir);
  const tried: string[] = [];
  for (const ed of [lang, `${lang}-short`]) {
    const cacheFile = path.join(run, ed, "voice", "cache.json");
    const briefFile = path.join(run, BRIEF[ed]);
    tried.push(path.relative(run, cacheFile));
    if (!fs.existsSync(cacheFile) || !fs.existsSync(briefFile)) continue;
    const cache = JSON.parse(fs.readFileSync(cacheFile, "utf-8"));
    const brief: Brief = JSON.parse(fs.readFileSync(briefFile, "utf-8"));
    const parts = pick(brief, cache, lang);
    if (!parts.length) continue;
    const outDir = path.join(run, "preview");
    fs.mkdirSync(outDir, { recursive: true });
    const file = path.join(outDir, `audio-${lang}.mp3`);
    // each clip + its pause (a longer breath between the three parts), one concat, mono mp3
    const fc =
      parts
        .map((p, i) => {
          const gap = i < parts.length - 1 && parts[i + 1].part !== p.part ? 1.0 : p.pause;
          return `[${i}:a]aresample=24000,aformat=sample_fmts=fltp:channel_layouts=mono,apad=pad_dur=${gap.toFixed(2)}[a${i}]`;
        })
        .join(";") + `;${parts.map((_, i) => `[a${i}]`).join("")}concat=n=${parts.length}:v=0:a=1[out]`;
    const r = spawnSync("nice", ["-n", "10", FFMPEG, "-hide_banner", "-v", "error", "-y", "-threads", "2", ...parts.flatMap((p) => ["-i", p.file]), "-filter_complex", fc, "-map", "[out]", "-c:a", "libmp3lame", "-q:a", "4", file], { encoding: "utf-8", maxBuffer: 16 * 1024 * 1024, timeout: 5 * 60 * 1000 });
    if (r.status !== 0) throw new Error(`audio preview: ffmpeg failed: ${(r.stderr || r.error?.message || "").trim().split("\n").pop()}`);
    fs.writeFileSync(path.join(outDir, `audio-${lang}.json`), JSON.stringify({ edition: ed, file, lines: parts.map(({ part, id, text, file }) => ({ part, id, text, clip: path.relative(run, file) })) }, null, 1));
    return { file };
  }
  throw new Error(`audio preview (${lang}): no voice clips yet (looked for ${tried.join(", ")} with their brief). Nothing was synthesised: run the voice step for ${lang} first, then preview again.`);
}
