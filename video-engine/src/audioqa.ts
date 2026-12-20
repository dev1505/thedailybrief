import * as fs from "fs";
import * as path from "path";
import { spawnSync } from "child_process";
import { FFMPEG, FFPROBE } from "./util.js";
import { applyPronunciation, loadPronunciation } from "./pronounce.js";

/**
 * Audio QA (master spec 7.5 / 16.3): measures the finished audio of a run with ffmpeg/ffprobe and writes
 * RUN/voice/qa.json + RUN/qa/audio.md with PASS / WARNING / FAIL / REVIEW per check. Never changes any audio.
 *
 * Per edition (en, en-short, hi, hi-short) with a video.mp4 (or, when it was not rendered, its audio.m4a):
 *   decodable + has audio, duration vs timeline.json, integrated loudness / LRA / true peak (ebur128, target
 *   -14 LUFS / -1 dBTP as in audio.ts), sample-peak clipping (astats ≥ -0.1 dBFS), dead air ≥ 1.5 s inside the
 *   narration (silencedetect on the final mix, placed against the timeline's lines).
 * Per voice clip (<edition>/voice/*.wav, in timeline order): decodable, silence ≥ 1.5 s inside a line, words per
 *   second (truncated or stretched lines), loudness jumps between neighbouring clips, the same clip used twice.
 * Whisper listen-back (<edition>/voice/report.json) flags become REVIEW items, never fixes; lines that hold a name
 * from the pronunciation dictionaries are REVIEW (listen), and clips voiced before a dictionary entry are WARNING.
 * Light on the laptop: one ffmpeg at a time, -threads 2, nice 10.
 */

export type QaState = "PASS" | "WARNING" | "FAIL" | "REVIEW";
export interface QaItem {
  edition: string;
  check: string;
  status: QaState;
  detail: string;
}

const TARGET = { I: -14, TP: -1.0 }; // the mastering target in audio.ts
const EDITIONS = ["en", "en-short", "hi", "hi-short"];
const RANK: Record<QaState, number> = { PASS: 0, WARNING: 1, REVIEW: 2, FAIL: 3 };
const worst = (xs: QaState[]): QaState => xs.reduce<QaState>((a, b) => (RANK[b] > RANK[a] ? b : a), "PASS");
const r1 = (n: number) => Math.round(n * 10) / 10;

/** ffmpeg, niced and on 2 threads; returns stderr (where the filters print their summaries). */
function ff(args: string[]): { ok: boolean; err: string } {
  const r = spawnSync("nice", ["-n", "10", FFMPEG, "-hide_banner", "-nostats", "-threads", "2", ...args], { encoding: "utf-8", maxBuffer: 64 * 1024 * 1024, timeout: 10 * 60 * 1000 });
  return { ok: r.status === 0, err: r.stderr || r.error?.message || "" };
}

function probe(file: string): { ok: boolean; duration: number; audio?: { codec: string; rate: number; channels: number; duration: number }; error?: string } {
  const r = spawnSync("nice", ["-n", "10", FFPROBE, "-v", "error", "-show_entries", "format=duration:stream=codec_type,codec_name,sample_rate,channels,duration", "-of", "json", file], { encoding: "utf-8", timeout: 60 * 1000 });
  if (r.status !== 0) return { ok: false, duration: 0, error: (r.stderr || r.error?.message || "ffprobe failed").trim().split("\n").pop() };
  try {
    const j = JSON.parse(r.stdout);
    const a = (j.streams || []).find((s: any) => s.codec_type === "audio");
    const duration = parseFloat(j.format?.duration) || 0;
    return { ok: true, duration, audio: a ? { codec: a.codec_name, rate: +a.sample_rate || 0, channels: +a.channels || 0, duration: parseFloat(a.duration) || duration } : undefined };
  } catch {
    return { ok: false, duration: 0, error: "ffprobe output unreadable" };
  }
}

interface Measure {
  ok: boolean;
  I: number | null; // integrated loudness, LUFS
  LRA: number | null;
  TP: number | null; // true peak, dBTP (only when asked)
  peak: number | null; // sample peak, dBFS
  peakCount: number | null;
  rms: number | null;
  silences: Array<{ start: number; end: number; dur: number }>;
  error?: string;
}

/** One decoding pass: astats (sample peak, RMS), silencedetect, ebur128 (loudness, optional true peak). */
function measure(file: string, o: { truePeak: boolean; silenceDb: number; silenceMin: number }): Measure {
  const af = [
    "astats=metadata=0:measure_perchannel=none:measure_overall=Peak_level+RMS_level+Peak_count",
    `silencedetect=n=${o.silenceDb}dB:d=${o.silenceMin}`,
    `ebur128=framelog=quiet${o.truePeak ? ":peak=true" : ""}`,
  ].join(",");
  const r = ff(["-i", file, "-vn", "-af", af, "-f", "null", "-"]);
  const num = (re: RegExp, s: string) => {
    const m = s.match(re);
    return m ? parseFloat(m[1]) : null;
  };
  const sum = r.err.slice(r.err.lastIndexOf("Summary:"));
  const silences: Measure["silences"] = [];
  let open: number | null = null;
  for (const line of r.err.split("\n")) {
    const s = line.match(/silence_start:\s*(-?[\d.]+)/);
    if (s) open = Math.max(0, parseFloat(s[1]));
    const e = line.match(/silence_end:\s*([\d.]+)\s*\|\s*silence_duration:\s*([\d.]+)/);
    if (e) {
      silences.push({ start: open ?? parseFloat(e[1]) - parseFloat(e[2]), end: parseFloat(e[1]), dur: parseFloat(e[2]) });
      open = null;
    }
  }
  // a silence still open at the end of the file runs to the end (silencedetect prints no end for it)
  const I = num(/\bI:\s*(-?[\d.]+|-inf)\s*LUFS/, sum);
  return {
    ok: r.ok,
    I: I !== null && I > -69 ? I : null,
    LRA: num(/\bLRA:\s*(-?[\d.]+)\s*LU\b/, sum),
    TP: o.truePeak ? num(/True peak:\s*\n\s*Peak:\s*(-?[\d.]+|-inf)/, sum) : null,
    peak: num(/Peak level dB:\s*(-?[\d.]+|-inf)/, r.err),
    peakCount: num(/Peak count:\s*([\d.]+)/, r.err),
    rms: num(/RMS level dB:\s*(-?[\d.]+|-inf)/, r.err),
    silences: open !== null ? [...silences, { start: open, end: -1, dur: -1 }] : silences,
    error: r.ok ? undefined : r.err.trim().split("\n").pop()?.slice(0, 200),
  };
}

type TLine = { id: string; start: number; end: number; file?: string; tokens?: Array<{ w: string }> };
function timelineOf(dir: string): { duration: number; lines: TLine[] } | null {
  const f = path.join(dir, "timeline.json");
  if (!fs.existsSync(f)) return null;
  try {
    const t = JSON.parse(fs.readFileSync(f, "utf-8"));
    const blocks: any[] = Array.isArray(t.blocks) ? t.blocks : Object.values(t.blocks || {});
    const lines: TLine[] = blocks.flatMap((b) => (b.lines || []) as TLine[]).sort((a, b) => a.start - b.start);
    return { duration: +t.duration || 0, lines };
  } catch {
    return null;
  }
}

const textOf = (l: TLine) => (l.tokens || []).map((t) => t.w).join(" ");

function checkEdition(run: string, ed: string, items: QaItem[]): any {
  const dir = path.join(run, ed);
  const lang: "en" | "hi" = ed.startsWith("hi") ? "hi" : "en";
  const add = (check: string, status: QaState, detail: string) => items.push({ edition: ed, check, status, detail });
  const tl = timelineOf(dir);
  const out: any = { edition: ed };

  /* ---------- the final mix ---------- */
  const video = path.join(dir, "video.mp4");
  const m4a = path.join(dir, "audio.m4a");
  const mix = fs.existsSync(video) ? video : fs.existsSync(m4a) ? m4a : null;
  if (!fs.existsSync(video)) add("video", "WARNING", mix ? `no video.mp4 (not rendered yet): measured ${path.basename(mix)} instead` : "no video.mp4 and no audio.m4a: nothing to measure");
  if (mix) {
    out.file = mix;
    const p = probe(mix);
    if (!p.ok || !p.audio) add("decodable", "FAIL", p.ok ? `${path.basename(mix)} has no audio stream` : `ffprobe cannot read ${path.basename(mix)}: ${p.error}`);
    else {
      add("decodable", "PASS", `${p.audio.codec}, ${p.audio.rate} Hz, ${p.audio.channels} ch, ${p.duration.toFixed(2)} s`);
      out.duration = p.duration;
      if (tl?.duration) {
        out.expected = tl.duration;
        const d = Math.abs(p.duration - tl.duration);
        add("duration vs timeline", d <= 0.5 ? "PASS" : d <= 1.5 ? "WARNING" : "FAIL", `${p.duration.toFixed(2)} s vs timeline ${tl.duration.toFixed(2)} s (Δ ${d.toFixed(2)} s)`);
      } else add("duration vs timeline", "WARNING", "no timeline.json: expected duration unknown");
      if (mix === video && Math.abs(p.audio.duration - p.duration) > 0.5) add("audio vs video length", "WARNING", `audio stream ${p.audio.duration.toFixed(2)} s, video ${p.duration.toFixed(2)} s`);
      const m = measure(mix, { truePeak: true, silenceDb: -45, silenceMin: 1.5 });
      out.loudness = { I: m.I, LRA: m.LRA, TP: m.TP, samplePeak: m.peak, peakCount: m.peakCount, rms: m.rms };
      if (!m.ok) add("decode pass", "FAIL", `ffmpeg could not decode the whole file: ${m.error}`);
      if (m.I === null) add("loudness", "FAIL", "integrated loudness could not be measured");
      else {
        const off = Math.abs(m.I - TARGET.I);
        add("loudness", off <= 1 ? "PASS" : off <= 3 ? "WARNING" : "FAIL", `${m.I.toFixed(1)} LUFS integrated (target ${TARGET.I}), LRA ${m.LRA ?? "?"} LU — a measurement, not a listening test`);
      }
      if (m.TP === null) add("true peak", "WARNING", "true peak not measured");
      else add("true peak", m.TP <= TARGET.TP ? "PASS" : m.TP <= 0 ? "WARNING" : "FAIL", `${m.TP.toFixed(1)} dBTP (limit ${TARGET.TP})`);
      if (m.peak !== null) add("clipping", m.peak >= -0.1 ? "FAIL" : "PASS", `sample peak ${m.peak.toFixed(2)} dBFS${m.peakCount ? ` (reached ${m.peakCount}×)` : ""}`);
      // dead air: silences in the final mix placed against the narration
      const lines = tl?.lines || [];
      const first = lines.length ? lines[0].start : 0;
      const last = lines.length ? Math.max(...lines.map((l) => l.end)) : p.duration;
      const sil = m.silences.map((s) => ({ ...s, end: s.end < 0 ? p.duration : s.end, dur: s.dur < 0 ? p.duration - s.start : s.dur }));
      out.silences = sil.map((s) => ({ start: r1(s.start), end: r1(s.end), dur: r1(s.dur) }));
      const inLine = sil.filter((s) => lines.some((l) => s.start < l.end - 0.2 && s.end > l.start + 0.2));
      const between = sil.filter((s) => !inLine.includes(s) && s.end > first && s.start < last);
      if (inLine.length) add("dead air in narration", "FAIL", inLine.map((s) => `${s.start.toFixed(1)}–${s.end.toFixed(1)} s (${s.dur.toFixed(1)} s) inside ${lines.filter((l) => s.start < l.end && s.end > l.start).map((l) => l.id).join(", ")}`).join("; "));
      else if (between.length) add("dead air in narration", "WARNING", between.map((s) => `${s.start.toFixed(1)}–${s.end.toFixed(1)} s (${s.dur.toFixed(1)} s) between lines`).join("; "));
      else add("dead air in narration", "PASS", `no silence ≥ 1.5 s below -45 dB between ${first.toFixed(1)} s and ${last.toFixed(1)} s${sil.length ? ` (${sil.length} outside the narration)` : ""}`);
    }
  }

  /* ---------- voice clips ---------- */
  const vdir = path.join(dir, "voice");
  let cache: Record<string, { sig: string; file: string; words?: unknown[] }> = {};
  try {
    if (fs.existsSync(path.join(vdir, "cache.json"))) cache = JSON.parse(fs.readFileSync(path.join(vdir, "cache.json"), "utf-8"));
  } catch {
    add("voice cache", "WARNING", "voice/cache.json unreadable");
  }
  const order: Array<{ id: string; file: string; words: number }> = (tl?.lines || []).filter((l) => l.file).map((l) => ({ id: l.id, file: l.file!, words: (l.tokens || []).length }));
  if (!order.length) for (const [id, c] of Object.entries(cache)) order.push({ id, file: c.file, words: (c.words || []).length });
  if (!order.length) {
    add("voice clips", "WARNING", fs.existsSync(vdir) ? "voice/ has no cache.json or timeline lines: clips not checked" : "no voice/ folder: clips not checked");
  } else {
    const clips: any[] = [];
    const missing = order.filter((c) => !fs.existsSync(c.file));
    if (missing.length) add("voice clips exist", "FAIL", `${missing.length} clip file(s) missing: ${missing.slice(0, 8).map((c) => c.id).join(", ")}`);
    for (const c of order.filter((x) => fs.existsSync(x.file))) {
      const p = probe(c.file);
      if (!p.ok || !p.audio || p.duration <= 0.05) {
        clips.push({ id: c.id, ok: false });
        add("clip decodable", "FAIL", `${c.id}: ${p.error || "empty or no audio"}`);
        continue;
      }
      const m = measure(c.file, { truePeak: false, silenceDb: -45, silenceMin: 1.5 });
      clips.push({ id: c.id, file: path.basename(c.file), duration: Math.round(p.duration * 100) / 100, words: c.words, wps: c.words ? r1(c.words / p.duration) : null, I: m.I, peak: m.peak, rms: m.rms, silences: m.silences.filter((s) => s.dur > 0 || s.end < 0) });
    }
    out.clips = clips;
    const good = clips.filter((c) => c.ok !== false);
    const clipped = good.filter((c) => c.peak !== null && c.peak >= -0.1);
    add("clip clipping", clipped.length ? "WARNING" : "PASS", clipped.length ? `${clipped.length} clip(s) touch 0 dBFS: ${clipped.slice(0, 8).map((c) => `${c.id} ${c.peak.toFixed(2)}`).join(", ")} (the master limiter catches peaks; listen for distortion)` : `${good.length} clips, highest sample peak ${Math.max(...good.map((c) => c.peak ?? -99)).toFixed(1)} dBFS`);
    const gaps = good.filter((c) => c.silences.length);
    add("silence inside lines", gaps.length ? "WARNING" : "PASS", gaps.length ? gaps.map((c) => `${c.id}: ${c.silences.map((s: any) => `${s.start.toFixed(1)} s (${s.dur < 0 ? "to the end" : s.dur.toFixed(1) + " s"})`).join(", ")}`).join("; ") : "no pause ≥ 1.5 s inside any line clip");
    // words per second: very fast = cut off / rushed, very slow = dead air or a drawn-out glitch
    const odd = good.filter((c) => c.wps !== null && c.words >= 3 && (c.wps > 4.6 || (c.duration > 2.5 && c.wps < 1.0)));
    add("speaking rate", odd.length ? "WARNING" : "PASS", odd.length ? odd.map((c) => `${c.id}: ${c.words} words in ${c.duration} s (${c.wps}/s)`).join("; ") : `${good.filter((c) => c.wps).length ? `median ${median(good.filter((c) => c.wps).map((c) => c.wps)).toFixed(1)} words/s, ` : ""}no truncated or stretched line`);
    // loudness jumps between neighbouring lines (only lines long enough for an integrated reading)
    const jumps: string[] = [];
    const steady = good.filter((c) => c.I !== null && c.duration >= 1.2);
    for (let i = 1; i < steady.length; i++) {
      const d = steady[i].I - steady[i - 1].I;
      if (Math.abs(d) > 4) jumps.push(`${steady[i - 1].id} → ${steady[i].id} ${d > 0 ? "+" : ""}${d.toFixed(1)} LU`);
    }
    const Is = steady.map((c) => c.I as number);
    out.clipLoudness = Is.length ? { min: r1(Math.min(...Is)), median: r1(median(Is)), max: r1(Math.max(...Is)) } : null;
    add("volume jumps between lines", jumps.length ? "WARNING" : "PASS", (Is.length ? `line loudness ${r1(Math.min(...Is))} … ${r1(Math.max(...Is))} LUFS (median ${r1(median(Is))}); ` : "") + (jumps.length ? `jumps over 4 LU: ${jumps.join(", ")}` : "no jump over 4 LU between neighbouring lines"));
    // the same clip twice / the same line twice in a row
    const seen = new Map<string, number>();
    order.forEach((c) => seen.set(c.file, (seen.get(c.file) || 0) + 1));
    const dupFiles = [...seen.entries()].filter(([, n]) => n > 1);
    const tls = tl?.lines || [];
    const twice = tls.filter((l, i) => i > 0 && textOf(l) && textOf(l) === textOf(tls[i - 1])).map((l) => l.id);
    add("repeated lines", dupFiles.length || twice.length ? "WARNING" : "PASS", dupFiles.length || twice.length ? [...dupFiles.map(([f, n]) => `${path.basename(f)} used ${n}×`), ...twice.map((id) => `${id} repeats the line before it`)].join("; ") : "no clip used twice, no line said twice in a row");
  }

  /* ---------- Whisper listen-back (voice/report.json): REVIEW, never an automatic fix ---------- */
  const rep = path.join(vdir, "report.json");
  if (fs.existsSync(rep)) {
    try {
      const r = JSON.parse(fs.readFileSync(rep, "utf-8"));
      const fl: any[] = r.flagged || [];
      out.whisper = { flagged: fl.length, wpm: r.wpm ?? null };
      if (!fl.length) add("whisper listen-back", "PASS", `no line flagged${r.wpm ? ` (${r.wpm} wpm)` : ""}`);
      for (const f of fl) add("whisper listen-back", "REVIEW", `${f.id}: WER ${f.wer ?? "?"}${f.missing?.length ? `, missing ${f.missing.join(" ")}` : ""}${f.extra?.length ? `, extra ${f.extra.join(" ")}` : ""}${f.repeated?.length ? `, repeated ${f.repeated.join(" ")}` : ""} — Whisper can be wrong; listen before changing anything`);
    } catch {
      add("whisper listen-back", "WARNING", "voice/report.json unreadable");
    }
  } else if (fs.existsSync(vdir)) add("whisper listen-back", "WARNING", "no voice/report.json: missing or garbled words were not machine-checked (listen)");

  /* ---------- pronunciation dictionary ---------- */
  const dict = loadPronunciation(lang);
  if (dict.length && tl?.lines.length) {
    const named = tl.lines.filter((l) => applyPronunciation(textOf(l), lang) !== textOf(l));
    // a clip voiced before the entry existed: its cached spoken text would still change under today's dictionary
    const used = new Set(tl.lines.map((l) => l.id)); // cache entries of lines no longer in the video do not count
    const stale = Object.entries(cache).filter(([id]) => used.has(id)).filter(([, c]) => {
      try {
        const g = JSON.parse(c.sig);
        const ls: Array<{ id: string; text: string }> = g[g.length - 1];
        return ls.some((x) => applyPronunciation(x.text, lang) !== x.text);
      } catch {
        return false;
      }
    }).map(([id]) => id);
    const names = [...new Set(named.flatMap((l) => dict.filter((e) => applyPronunciation(e.display, lang) !== e.display && textOf(l).normalize("NFC").includes(e.display.normalize("NFC"))).map((e) => `${e.display}${e.status === "seed" ? " (seed)" : ""}`)))];
    if (named.length) add("pronunciation", "REVIEW", `${named.length} line(s) say dictionary names — listen: ${names.join(", ")} (lines ${named.map((l) => l.id).join(", ")})`);
    if (stale.length) add("pronunciation dictionary", "WARNING", `${stale.length} clip(s) were voiced before the current dictionary; the next voice run re-speaks only their groups: ${stale.slice(0, 12).join(", ")}${stale.length > 12 ? "…" : ""}`);
  }
  out.status = worst(items.filter((i) => i.edition === ed).map((i) => i.status));
  return out;
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN;
}

/** Measure every rendered edition of a run (or one language's) and write RUN/voice/qa.json + RUN/qa/audio.md. */
export function audioCheck(runDir: string, lang?: string): { ok: boolean; file: string; summary: string } {
  const run = path.resolve(runDir);
  const eds = EDITIONS.filter((e) => fs.existsSync(path.join(run, e)) && (!lang || e === lang || e.startsWith(`${lang}-`)));
  const items: QaItem[] = [];
  const editions: Record<string, any> = {};
  for (const ed of eds) editions[ed] = checkEdition(run, ed, items);
  if (!eds.length) items.push({ edition: "-", check: "editions", status: "FAIL", detail: `no edition folder (${EDITIONS.join(", ")}) in ${run}${lang ? ` for ${lang}` : ""}` });
  const status = worst(items.map((i) => i.status));
  const ok = status !== "FAIL";
  const count = (s: QaState) => items.filter((i) => i.status === s).length;
  const loud = Object.values(editions)
    .filter((e: any) => e.loudness?.I != null)
    .map((e: any) => `${e.edition} ${e.loudness.I.toFixed(1)} LUFS / ${e.loudness.TP?.toFixed(1) ?? "?"} dBTP`);
  const summary = `audio QA ${status}: ${count("FAIL")} fail, ${count("REVIEW")} review, ${count("WARNING")} warning, ${count("PASS")} pass${loud.length ? ` — ${loud.join("; ")}` : ""}`;

  const qaJson = path.join(run, "voice", "qa.json");
  fs.mkdirSync(path.dirname(qaJson), { recursive: true });
  fs.writeFileSync(qaJson, JSON.stringify({ run, checkedAt: new Date().toISOString(), lang: lang || "all", status, ok, target: { integratedLUFS: TARGET.I, truePeakDBTP: TARGET.TP }, editions, items }, null, 1));

  const md: string[] = [
    `# Audio QA — ${path.basename(run)}`,
    "",
    `**${status}** (${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC) — ${count("FAIL")} FAIL, ${count("REVIEW")} REVIEW, ${count("WARNING")} WARNING, ${count("PASS")} PASS.`,
    "",
    "Measured with ffmpeg (ebur128, astats, silencedetect) and ffprobe; the Whisper report is a hint, not a verdict. Nothing here was listened to: loudness numbers are measurements, and every REVIEW needs a human ear. WARNING, FAIL and REVIEW are never turned into PASS automatically.",
    "",
  ];
  for (const ed of eds) {
    const e = editions[ed];
    md.push(`## ${ed} — ${e.status}`, "");
    if (e.loudness) md.push(`${path.basename(e.file)}: ${e.duration?.toFixed(2)} s (timeline ${e.expected?.toFixed(2) ?? "?"} s) · **${e.loudness.I?.toFixed(1) ?? "?"} LUFS** integrated · LRA ${e.loudness.LRA ?? "?"} LU · true peak **${e.loudness.TP?.toFixed(1) ?? "?"} dBTP** · sample peak ${e.loudness.samplePeak?.toFixed(2) ?? "?"} dBFS${e.clipLoudness ? ` · voice lines ${e.clipLoudness.min} … ${e.clipLoudness.max} LUFS` : ""}`, "");
    md.push("| Check | Status | Detail |", "|---|---|---|");
    for (const i of items.filter((x) => x.edition === ed)) md.push(`| ${i.check} | ${i.status} | ${i.detail.replace(/\|/g, "\\|")} |`);
    md.push("");
  }
  for (const i of items.filter((x) => x.edition === "-")) md.push(`- ${i.status}: ${i.detail}`);
  md.push(`Machine-readable: \`voice/qa.json\`. Re-run: \`video-maker audio-check ${run}\`.`, "");
  const file = path.join(run, "qa", "audio.md");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, md.join("\n"));
  return { ok, file, summary: `${summary} (${file}, ${qaJson})` };
}
