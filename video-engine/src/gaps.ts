import * as crypto from "crypto";
import * as fs from "fs";
import * as path from "path";
import { spawnSync } from "child_process";
import { allLines, Brief, Line } from "./brief.js";
import { alignTokens, Clip, Token, tokenize } from "./voice.js";
import { Timeline } from "./schedule.js";
import { directVoice } from "./director.js";
import { GapConfig, gapConfig, GapKind, isSentenceMark, kindOf, lineGap, markOf, plannedMs } from "./gapplan.js";
import { PYTHON_DIR, log, mediaDuration } from "./util.js";

/**
 * Voice gaps, a hard gate (docs/FIX_PLAN.md "Voice: sentence gaps as a hard gate").
 *
 * 1. tts.py speaks each paragraph (voice group) in one take and BUILDS every pause after synthesis: the natural gap
 *    at each mark is cut or filled with the voice's own room tone to its planned length (config gaps.lengths_ms).
 * 2. alignClips(): faster-whisper (python/gaps.py, CPU, 2 threads) times every word; the clip's speech edges and
 *    quiet stretches come from the audio. Captions use these measured word times and never sit inside a pause.
 * 3. buildTimeline() places the lines so the pause between two lines is exactly its plan (schedule.ts).
 * 4. measureJoins(): the voice track is put together as the timeline places it and EVERY pause is measured there
 *    (quiet stretch around the words' boundary, confirmed by Whisper's own word boundary) → voice/gaps.json + .md
 *    and voice/gap-check.m4a (the 3 tightest sentence joins with ~3 s around each).
 * 5. gateGaps(): a sentence (or scene) gap under min_sentence_ms or more than max_plan_diff_ms off plan fails; the
 *    paragraph is redone with a correction (max_redo times), then the run stops. The render never starts without a
 *    passing gaps.json for the timeline it renders (pipeline.ts, qagate.ts, designcheck.ts read gapStatus()).
 */

export interface GapRow {
  key: string;
  kind: GapKind;
  line: string; // the line the pause follows
  next: string | null; // the line after it (inner pauses: null)
  inner: boolean; // inside one line (built by tts.py) or between two lines (placed by the timeline)
  mark: string | null;
  ordinal?: number; // inner sentence ends: which one in the line (0, 1, …), the key of a redo's correction
  planned_ms: number;
  measured_ms: number | null;
  at_s?: number; // where the measured pause starts, in the edition's timeline
  confirmed?: boolean; // Whisper heard a word boundary in the measured pause
  gated: boolean;
  ok: boolean;
  why?: string;
}

interface Join extends Omit<GapRow, "measured_ms" | "ok" | "why" | "at_s" | "confirmed"> {
  a: number;
  b: number;
}

// --------------------------------------------------------------------------- python helper (python/gaps.py)

export function alignPython(): string {
  const p = process.env.BRIEF_ALIGN_PYTHON || path.join(PYTHON_DIR, ".venv", "bin", "python");
  if (!fs.existsSync(p))
    throw new Error(`voice gaps: the alignment venv is missing (${p}). Install: ~/.local/bin/uv venv video-engine/python/.venv && ~/.local/bin/uv pip install --python video-engine/python/.venv/bin/python -r video-engine/python/requirements-align.txt`);
  return p;
}

function runGapsPy(req: unknown): any {
  const r = spawnSync("nice", ["-n", "10", alignPython(), "-I", path.join(PYTHON_DIR, "gaps.py")], {
    input: JSON.stringify(req),
    encoding: "utf-8",
    maxBuffer: 256 * 1024 * 1024,
    timeout: 30 * 60 * 1000,
    env: { ...process.env, OMP_NUM_THREADS: "2", OPENBLAS_NUM_THREADS: "2", HF_HUB_DISABLE_PROGRESS_BARS: "1" },
  });
  if (r.status !== 0) {
    const err = (r.stderr || r.error?.message || "").trim().split("\n").filter(Boolean).pop() || `exit ${r.status}`;
    throw new Error(`voice gaps: python/gaps.py failed: ${err.slice(0, 400)}`);
  }
  return JSON.parse(r.stdout);
}

const modelFor = (lang: string, cfg: GapConfig) => (lang === "hi" ? cfg.align.model_hi : cfg.align.model_en);
const spoken = (l: Line) => String((l as any).say || l.text).replace(/\*\*/g, "").replace(/~([^~\s]+)~/g, "$1");

// --------------------------------------------------------------------------- 2. alignment → measured clips

/** Captions never run ahead of a pause: a word that starts inside a quiet stretch starts where the voice resumes,
 *  a word that ends inside one ends where the voice stopped. */
export function snapTokens(tokens: Token[], quiet: Array<[number, number]>, min = 0.1): Token[] {
  const q = quiet.filter(([a, b]) => b - a >= min);
  return tokens.map((t) => {
    let { s, e } = t;
    for (const [a, b] of q) {
      if (s >= a - 1e-6 && s < b - 0.02) s = b;
      if (e > a + 0.02 && e <= b + 1e-6) e = a;
    }
    if (e < s + 0.02) e = s + 0.02;
    return { ...t, s: +s.toFixed(3), e: +e.toFixed(3) };
  });
}

export function alignClips(clips: Map<string, Clip>, lines: Line[], voiceDir: string, lang: string, cfg = gapConfig()): Map<string, Clip> {
  const items = lines.filter((l) => clips.has(l.id)).map((l) => ({ id: l.id, file: clips.get(l.id)!.file, text: spoken(l), words: clips.get(l.id)!.words || [] }));
  const res = runGapsPy({ mode: "align", lang, model: modelFor(lang, cfg), threads: cfg.align.threads, cache: path.join(voiceDir, "align-cache.json"), clips: items });
  const out = new Map<string, Clip>();
  let matched = 0;
  let total = 0;
  for (const l of lines) {
    const c = clips.get(l.id);
    if (!c) continue;
    const r = res.clips[l.id];
    if (!r) {
      out.set(l.id, c);
      continue;
    }
    matched += r.words.filter((w: any) => w.src === "whisper").length;
    total += r.words.length;
    const quiet = (r.quiet || []) as Array<[number, number]>;
    const tokens = snapTokens(alignTokens(tokenize(l.text), r.words, c.duration), quiet);
    // what was SAID (a [say:] line reads "One." where the caption shows "1."): where its pauses are looked for
    const spokenTokens = alignTokens(tokenize(spoken(l)), r.words, c.duration);
    out.set(l.id, { ...c, tokens, spokenTokens, speechStart: r.speech_start, speechEnd: r.speech_end, quiet } as Clip);
  }
  fs.writeFileSync(path.join(voiceDir, "align.json"), JSON.stringify({ model: res.model, threshold: res.threshold, words: total, whisper_timed: matched, clips: res.clips }, null, 1));
  log("GAPS", `aligned ${out.size} clips with faster-whisper ${res.model}: ${matched}/${total} words timed by Whisper (the rest keep the voice engine's time)`);
  return out;
}

// --------------------------------------------------------------------------- planning every pause

function timedLines(tl: Timeline) {
  const blocks = Object.values(tl.blocks).filter((b) => b.lines.length).sort((a, b) => a.start - b.start);
  return blocks.flatMap((b) => b.lines.map((l, i) => ({ block: b.id, l, lastOfBlock: i === b.lines.length - 1 })));
}

/** Line id → mood ("punch" lines get the "…" beat before their tag, as tts.py builds it). */
export function lineMoods(brief: Brief, lang: string): Map<string, string> {
  const m = new Map<string, string>();
  try {
    for (const g of directVoice(brief, allLines(brief), lang, "+0%")) for (const l of g.lines) m.set(l.id, g.mood);
  } catch {}
  return m;
}

/** Every planned pause of a placed timeline: inside lines (from the caption words' marks) and between lines. */
export function planJoins(tl: Timeline, brief: Brief, lang: string, cfg = gapConfig(), clips?: Map<string, Clip>): Join[] {
  const L = cfg.lengths_ms;
  const byId = new Map(allLines(brief).map((l) => [l.id, l as any]));
  const moods = lineMoods(brief, lang);
  const seq = timedLines(tl);
  const joins: Join[] = [];
  const gated = (k: GapKind) => k === "sentence" || k === "scene";
  seq.forEach(({ l, lastOfBlock }, idx) => {
    const line = byId.get(l.id) || {};
    const pickups = new Set<number>(line.pickups || []);
    // a [say:] line is looked at in its spoken words (clip time → timeline time), every other line in its caption words
    const sp = line.say && line.say !== line.text ? ((clips?.get(l.id) as any)?.spokenTokens as Token[] | undefined) : undefined;
    const toks = sp?.length ? sp.map((x) => ({ ...x, s: l.clipStart + x.s, e: l.clipStart + x.e })) : l.tokens;
    const inner: Join[] = [];
    let ord = 0;
    for (let k = 0; k < toks.length - 1; k++) {
      const m = markOf(toks[k].w, toks[k + 1].w);
      const p = plannedMs(m, L);
      if (p === null) continue;
      let kind = kindOf(m)!;
      let planned = p;
      let ordinal: number | undefined;
      if (isSentenceMark(m)) {
        ordinal = ord++;
        if (pickups.has(ordinal)) ((kind = "pickup"), (planned = L.pickup));
      }
      inner.push({ key: `${l.id}#${k}`, kind, line: l.id, next: null, inner: true, mark: m, ordinal, planned_ms: planned, a: toks[k].e, b: toks[k + 1].s, gated: gated(kind) });
    }
    if (moods.get(l.id) === "punch") {
      const heavy = inner.filter((j) => j.mark !== ",");
      if (heavy.length) heavy[heavy.length - 1].planned_ms = Math.max(heavy[heavy.length - 1].planned_ms, L.ellipsis);
    }
    joins.push(...inner);
    const nx = seq[idx + 1];
    if (!nx) return;
    if (lastOfBlock) {
      const gap = Math.round((nx.l.start - l.end) * 1000);
      joins.push({ key: `${l.id}>${nx.l.id}`, kind: "scene", line: l.id, next: nx.l.id, inner: false, mark: markOf(toks[toks.length - 1]?.w || ""), planned_ms: Math.max(L.scene, gap), a: l.end, b: nx.l.start, gated: true });
    } else {
      const g = l.gapAfter || (() => {
        const x = lineGap({ ...line, text: line.text || "", pickupEnd: line.pickupEnd || (byId.get(nx.l.id) || {}).pickupStart }, 0, L);
        return { planned_ms: Math.round(x.s * 1000), kind: x.kind, mark: x.mark };
      })();
      joins.push({ key: `${l.id}>${nx.l.id}`, kind: g.kind, line: l.id, next: nx.l.id, inner: false, mark: g.mark, planned_ms: g.planned_ms, a: l.end, b: nx.l.start, gated: gated(g.kind) });
    }
  });
  return joins;
}

// --------------------------------------------------------------------------- measuring and the gate

export function judge(row: Omit<GapRow, "ok" | "why">, cfg = gapConfig()): { ok: boolean; why?: string } {
  if (!row.gated) return { ok: true };
  if (row.measured_ms === null) return { ok: false, why: "not measured" };
  if (row.measured_ms < cfg.min_sentence_ms) return { ok: false, why: `under ${cfg.min_sentence_ms} ms` };
  if (Math.abs(row.measured_ms - row.planned_ms) > cfg.max_plan_diff_ms) return { ok: false, why: `${row.measured_ms - row.planned_ms > 0 ? "+" : ""}${row.measured_ms - row.planned_ms} ms off plan` };
  return { ok: true };
}

export function gateGaps(rows: GapRow[]): { ok: boolean; fails: GapRow[]; gated: number } {
  const g = rows.filter((r) => r.gated);
  const fails = g.filter((r) => !r.ok);
  return { ok: g.length > 0 && !fails.length, fails, gated: g.length };
}

/** What the timeline placed (lines, clips, starts): gaps.json must belong to the timeline that is rendered. */
export function timelineSig(tl: Timeline): string {
  const h = crypto.createHash("sha1");
  for (const { l } of timedLines(tl)) {
    let st = "";
    try {
      const s = fs.statSync(l.file);
      st = `${s.size}`;
    } catch {}
    h.update(`${l.id}|${path.basename(l.file)}|${st}|${l.clipStart.toFixed(3)}\n`);
  }
  return h.digest("hex").slice(0, 16);
}

export function measureJoins(tl: Timeline, joins: Join[], voiceDir: string, lang: string, cfg = gapConfig(), clipOut?: string): { rows: GapRow[]; model: string; threshold: number; clip: any } {
  const lines = timedLines(tl).map(({ l }) => ({ id: l.id, file: l.file, clipStart: l.clipStart, text: "" }));
  const res = runGapsPy({
    mode: "measure",
    lang,
    model: modelFor(lang, cfg),
    threads: cfg.align.threads,
    cache: path.join(voiceDir, "align-cache.json"),
    lines,
    joins: joins.map((j) => ({ key: j.key, kind: j.kind, line: j.line, next: j.next, planned_ms: j.planned_ms, a: j.a, b: j.b })),
    clip: clipOut ? { out: clipOut, n: cfg.listen_clip.joins, context: cfg.listen_clip.context_s } : null,
  });
  const rows: GapRow[] = joins.map(({ a, b, ...j }) => {
    const m = res.joins[j.key];
    const base = { ...j, measured_ms: m ? m.measured_ms : null, at_s: m?.from, confirmed: m?.confirmed };
    return { ...base, ...judge(base, cfg) };
  });
  return { rows, model: res.model, threshold: res.threshold, clip: res.clip };
}

// --------------------------------------------------------------------------- reports

export function writeGapReport(voiceDir: string, edition: string, rows: GapRow[], meta: { model: string; threshold: number; clip: any; attempt?: number; sig?: string; label?: string; base?: string }, cfg = gapConfig()): { json: string; md: string } {
  const base = meta.base || "gaps";
  const gate = gateGaps(rows);
  const sent = rows.filter((r) => r.kind === "sentence" && r.measured_ms !== null).sort((x, y) => x.measured_ms! - y.measured_ms!);
  const json = path.join(voiceDir, `${base}.json`);
  const doc = {
    edition,
    measured_at: new Date().toISOString(),
    label: meta.label,
    verdict: gate.ok ? "PASS" : "FAIL",
    rule: { min_sentence_ms: cfg.min_sentence_ms, max_plan_diff_ms: cfg.max_plan_diff_ms, lengths_ms: cfg.lengths_ms },
    model: meta.model,
    level_threshold: meta.threshold,
    timeline_sig: meta.sig,
    attempt: meta.attempt,
    counts: Object.fromEntries((["sentence", "scene", "comma", "clause", "pickup"] as GapKind[]).map((k) => [k, rows.filter((r) => r.kind === k).length])),
    gated: gate.gated,
    failed: gate.fails.length,
    tightest: sent.slice(0, 5).map((r) => ({ key: r.key, measured_ms: r.measured_ms, planned_ms: r.planned_ms, at_s: r.at_s })),
    listen_clip: meta.clip ? { file: path.basename(meta.clip.file), seconds: meta.clip.seconds, joins: meta.clip.joins } : null,
    gaps: rows,
  };
  fs.writeFileSync(json, JSON.stringify(doc, null, 1));
  const ms = (v: number | null) => (v === null ? "–" : `${v} ms`);
  const confirmed = rows.filter((r) => r.confirmed).length;
  const md = [
    `# Voice gaps: ${edition}${meta.label ? ` (${meta.label})` : ""}`,
    "",
    `**${doc.verdict}**: ${gate.gated} gated pauses (sentence ends and scene changes), ${gate.fails.length} failed. Rule: every sentence gap ≥ ${cfg.min_sentence_ms} ms and within ${cfg.max_plan_diff_ms} ms of its plan (config/design-gates.json → gaps).`,
    "",
    `Measured in the audio (quiet stretch under level ${meta.threshold}) around each word boundary; ${confirmed}/${rows.length} boundaries also heard by faster-whisper ${meta.model}.`,
    "",
    "| kind | count | shortest | median | plan |",
    "|---|---|---|---|---|",
    ...(["sentence", "scene", "comma", "clause", "pickup"] as GapKind[])
      .map((k) => {
        const v = rows.filter((r) => r.kind === k && r.measured_ms !== null).map((r) => r.measured_ms!).sort((a, b) => a - b);
        if (!v.length) return "";
        const plans = [...new Set(rows.filter((r) => r.kind === k).map((r) => r.planned_ms))].sort((a, b) => a - b);
        return `| ${k}${k === "sentence" || k === "scene" ? " (gated)" : ""} | ${v.length} | ${v[0]} ms | ${v[Math.floor(v.length / 2)]} ms | ${plans.length > 4 ? `${plans[0]}–${plans[plans.length - 1]}` : plans.join(", ")} ms |`;
      })
      .filter(Boolean),
    "",
    "## Tightest sentence joins",
    "",
    "| at | after line | measured | plan |",
    "|---|---|---|---|",
    ...sent.slice(0, 5).map((r) => `| ${r.at_s?.toFixed(2)} s | ${r.line}${r.next ? ` → ${r.next}` : ""} | ${ms(r.measured_ms)} | ${r.planned_ms} ms |`),
    "",
    ...(gate.fails.length ? ["## Failed", "", ...gate.fails.slice(0, 40).map((r) => `- ${r.key} (${r.kind}${r.mark ? ` "${r.mark}"` : ""}) at ${r.at_s?.toFixed(2)} s: ${ms(r.measured_ms)}, plan ${r.planned_ms} ms: ${r.why}`), ""] : []),
    ...(meta.clip
      ? ["## Listen", "", `\`${path.basename(meta.clip.file)}\` (${meta.clip.seconds} s): the ${meta.clip.joins.length} tightest sentence joins with ~${cfg.listen_clip.context_s} s around each, a soft beep between them.`, "", ...meta.clip.joins.map((j: any) => `- ${j.pause_at.toFixed(1)} s in the clip: after ${j.line} (${j.measured_ms} ms, plan ${j.planned_ms} ms)`), ""]
      : []),
  ].join("\n");
  const mdFile = path.join(voiceDir, `${base}.md`);
  fs.writeFileSync(mdFile, md + "\n");
  return { json, md: mdFile };
}

/** Read an edition's gaps.json and judge it (the QA gate and design-check use this). */
export function gapStatus(edDir: string, tl?: Timeline | null): { verdict: "PASS" | "FAIL" | "NOT-MEASURABLE"; measured: string; where: string[]; file?: string } {
  const cfg = gapConfig();
  const f = path.join(edDir, "voice", "gaps.json");
  if (!fs.existsSync(f)) return { verdict: "FAIL", measured: "voice/gaps.json missing (the voice gap step has not run for this edition)", where: [] };
  let j: any;
  try {
    j = JSON.parse(fs.readFileSync(f, "utf-8"));
  } catch (e) {
    return { verdict: "FAIL", measured: `voice/gaps.json unreadable (${(e as Error).message.slice(0, 80)})`, where: [], file: f };
  }
  const rows: any[] = Array.isArray(j) ? j : j.gaps || [];
  // older/other writers: every row of kind sentence (or no kind) is gated
  const g = rows.filter((r) => (r.gated ?? ((r.kind || "sentence") === "sentence" || r.kind === "scene")) && typeof r.measured_ms === "number");
  const bad = g.filter((r) => r.measured_ms < cfg.min_sentence_ms || (typeof r.planned_ms === "number" && Math.abs(r.measured_ms - r.planned_ms) > cfg.max_plan_diff_ms));
  const stale = !!(tl && j.timeline_sig && j.timeline_sig !== timelineSig(tl));
  const min = g.length ? Math.min(...g.filter((r) => r.kind !== "scene").map((r) => r.measured_ms)) : null;
  if (!g.length) return { verdict: "NOT-MEASURABLE", measured: "voice/gaps.json has no measured sentence gaps", where: [], file: f };
  const where = bad.slice(0, 10).map((r) => `${r.key || r.line || "?"}: ${r.measured_ms} ms (plan ${r.planned_ms ?? "?"})`);
  if (stale) return { verdict: "FAIL", measured: `voice/gaps.json was measured for another timeline (voice changed after it): re-run the voice step`, where, file: f };
  return { verdict: bad.length ? "FAIL" : "PASS", measured: `${g.length} sentence/scene gaps; shortest sentence gap ${min} ms; ${bad.length} failing`, where, file: f };
}

// --------------------------------------------------------------------------- 5. the step with its redo loop

export interface VoiceGapStep {
  brief: Brief;
  lines: Line[];
  voiceDir: string;
  edition: string;
  lang: string;
  /** speak the edition with these corrections (line id → {"s<k>": ms, "end": ms}) */
  synth: (fix: Record<string, Record<string, number>>) => Map<string, Clip>;
  /** place the clips (buildTimeline, plus the Short's trimming) */
  build: (clips: Map<string, Clip>) => Timeline;
}

/** Speak, align, place, measure, gate; redo the failing paragraphs (max cfg.max_redo times), then stop. */
export function voiceWithGaps(o: VoiceGapStep): { clips: Map<string, Clip>; tl: Timeline; rows: GapRow[] } {
  const cfg = gapConfig();
  const fixFile = path.join(o.voiceDir, "gapfix.json");
  let fix: Record<string, Record<string, number>> = {};
  try {
    if (fs.existsSync(fixFile)) fix = JSON.parse(fs.readFileSync(fixFile, "utf-8"));
  } catch {}
  for (let attempt = 0; ; attempt++) {
    const raw = o.synth(fix);
    const clips = alignClips(raw, o.lines.filter((l) => raw.has(l.id)), o.voiceDir, o.lang, cfg);
    for (const [id, c] of clips) if (fix[id]?.end) c.gapFix = fix[id].end / 1000;
    const tl = o.build(clips);
    const joins = planJoins(tl, o.brief, o.lang, cfg, clips);
    const m = measureJoins(tl, joins, o.voiceDir, o.lang, cfg, path.join(o.voiceDir, "gap-check.m4a"));
    writeGapReport(o.voiceDir, o.edition, m.rows, { model: m.model, threshold: m.threshold, clip: m.clip, attempt, sig: timelineSig(tl) }, cfg);
    const gate = gateGaps(m.rows);
    const tight = m.rows.filter((r) => r.kind === "sentence" && r.measured_ms !== null).sort((a, b) => a.measured_ms! - b.measured_ms!)[0];
    if (gate.ok) {
      log("GAPS", `[${o.edition}] PASS: ${gate.gated} sentence/scene gaps, tightest ${tight ? `${tight.measured_ms} ms (${tight.key})` : "–"} → ${path.join(o.voiceDir, "gaps.md")}`);
      fs.writeFileSync(fixFile, JSON.stringify(fix, null, 1));
      return { clips, tl, rows: m.rows };
    }
    const list = gate.fails.slice(0, 6).map((r) => `${r.key} ${r.measured_ms ?? "–"} ms (plan ${r.planned_ms}: ${r.why})`).join("; ");
    if (attempt >= cfg.max_redo)
      throw new Error(
        `voice gaps FAILED for ${o.edition} after ${attempt} redo(s): ${gate.fails.length} of ${gate.gated} sentence gaps are under ${cfg.min_sentence_ms} ms or more than ${cfg.max_plan_diff_ms} ms off plan: ${list}. ` +
          `See ${path.join(o.voiceDir, "gaps.md")} and listen to gap-check.m4a. Rewrite those lines (or set [pause N]), delete ${fixFile} and re-run. The render was not started.`,
      );
    // correction for the redo: inner pauses → that paragraph is spoken and built again with the target moved by the
    // error; pauses between lines → the timeline moves the next line by the error
    for (const r of gate.fails) {
      const err = r.planned_ms - (r.measured_ms ?? 0);
      const f = (fix[r.line] ||= {});
      const k = r.inner ? (r.ordinal !== undefined ? `s${r.ordinal}` : null) : "end";
      if (!k) continue;
      f[k] = Math.max(-400, Math.min(600, Math.round((f[k] || 0) + err)));
    }
    log("GAPS", `[${o.edition}] ${gate.fails.length} gap(s) failed (${list}): redo ${attempt + 1} of ${cfg.max_redo}`);
  }
}

/** Measure what an edition has on disk now (its timeline.json and voice clips), without speaking anything. */
export function measureEdition(edDir: string, brief: Brief, lang: string, base = "gaps.measured"): { rows: GapRow[]; json: string; md: string } {
  const cfg = gapConfig();
  const tl: Timeline = JSON.parse(fs.readFileSync(path.join(edDir, "timeline.json"), "utf-8"));
  const voiceDir = path.join(edDir, "voice");
  // the spoken words of the clips on disk (Whisper), so a [say:] line's pauses are looked for where they were said
  const timed = timedLines(tl).map(({ l }) => l);
  const raw = new Map<string, Clip>(timed.map((l) => [l.id, { file: l.file, duration: mediaDuration(l.file), tokens: [], words: [] } as unknown as Clip]));
  const clips = alignClips(raw, allLines(brief).filter((l) => raw.has(l.id)), voiceDir, lang, cfg);
  const joins = planJoins(tl, brief, lang, cfg, clips);
  const m = measureJoins(tl, joins, voiceDir, lang, cfg, path.join(voiceDir, `${base}.gap-check.m4a`));
  const r = writeGapReport(voiceDir, path.basename(edDir), m.rows, { model: m.model, threshold: m.threshold, clip: m.clip, sig: timelineSig(tl), label: "measured from the current timeline.json and clips", base }, cfg);
  return { rows: m.rows, ...r };
}

// --------------------------------------------------------------------------- `video-maker voice-gaps RUN`

/**
 * `video-maker voice-gaps RUN [--edition en,en-short] [--measure-only] [--voice-en ava] [--voice-hi …]`: the voice
 * step alone (speak, build the pauses, align, place, measure, gate) for each edition, no page and no render. Writes
 * <ed>/voice/gaps.json, gaps.md and gap-check.m4a; the edition's timeline.json and page are not touched (the next
 * render rebuilds the same timeline from the same clips). --measure-only measures what the edition has now (its
 * timeline.json and clips) into voice/gaps.measured.{json,md} without speaking. Holds the render lock.
 */
export async function voiceGapsCommand(runDir: string, o: { editions?: string[]; measureOnly?: boolean; voices?: Record<string, string> } = {}): Promise<{ ok: boolean; summary: string }> {
  const { synthesize } = await import("./voice.js");
  const { buildTimeline } = await import("./schedule.js");
  const { VOICE_PROFILES } = await import("./director.js");
  const rs = await import("./runstate.js");
  const briefFile = (ed: string) => {
    const [lang, fmt] = ed.split("-");
    return lang === "en" ? (fmt ? `brief.${fmt}.json` : "brief.json") : fmt ? `brief.${lang}.${fmt}.json` : `brief.${lang}.json`;
  };
  const eds = (o.editions?.length ? o.editions : ["en", "en-short", "hi", "hi-short"]).filter((ed) => fs.existsSync(path.join(runDir, briefFile(ed))));
  if (!eds.length) throw new Error(`no brief for ${o.editions?.join(", ") || "any edition"} in ${runDir}`);
  const holder = rs.renderLockHolder();
  if (holder && holder.pid !== process.pid) throw new Error(`a render is running (pid ${holder.pid}, ${holder.run || "?"} ${holder.edition || ""}): run voice-gaps when it is done`);
  const l = rs.tryRenderLock({ run: runDir, edition: `voice-gaps ${eds.join(",")}` });
  if (!l.ok) throw new Error(`a render started (pid ${l.holder?.pid}): run voice-gaps when it is done`);
  const out: string[] = [];
  let ok = true;
  try {
    for (const ed of eds) {
      const brief: Brief = JSON.parse(fs.readFileSync(path.join(runDir, briefFile(ed)), "utf-8"));
      const lang = brief.lang || ed.split("-")[0];
      const vertical = /-(short|reel)$/.test(ed);
      const edDir = path.join(runDir, ed);
      const voiceDir = path.join(edDir, "voice");
      if (o.measureOnly) {
        const r = measureEdition(edDir, brief, lang);
        const g = gateGaps(r.rows);
        ok &&= g.ok;
        out.push(`${ed}: ${g.ok ? "PASS" : "FAIL"} (now on disk) ${g.gated} gated, ${g.fails.length} failing → ${r.md}`);
        continue;
      }
      const prof = (brief.kids && VOICE_PROFILES[`${lang}-kids`]) || VOICE_PROFILES[lang] || VOICE_PROFILES.en;
      const pct = (n: number) => `${n >= 0 ? "+" : ""}${n}%`;
      const voice = o.voices?.[lang] || (lang === "hi" ? "hi-IN-MadhurNeural" : process.env.BRIEF_VOICE_EN || "ava");
      const lines = allLines(brief);
      try {
        const r = voiceWithGaps({
          brief,
          lines,
          voiceDir,
          edition: ed,
          lang,
          synth: (fix) => synthesize(brief, lines, voiceDir, { voice, rate: pct(vertical ? prof.short : prof.long), lang, maxPause: prof.maxPause, gapFix: fix }),
          build: (clips) => buildTimeline(brief, clips, 30),
        });
        const g = gateGaps(r.rows);
        out.push(`${ed}: PASS ${g.gated} gated pauses, timeline ${r.tl.duration.toFixed(1)} s → ${path.join(voiceDir, "gaps.md")}`);
      } catch (e) {
        ok = false;
        out.push(`${ed}: FAIL ${(e as Error).message}`);
      }
    }
  } finally {
    rs.releaseRenderLock();
  }
  return { ok, summary: out.join("\n") };
}
