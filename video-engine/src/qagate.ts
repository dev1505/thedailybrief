import { gapStatus } from "./gaps.js";
import * as fs from "fs";
import * as path from "path";
import { spawnSync } from "child_process";
import { FFPROBE } from "./util.js";
import { briefFile, editionsOnDisk, loadRunState, markStage, renderStage, statusFromDisk, writeJsonAtomic, writeTextAtomic } from "./runstate.js";

/**
 * Release gate (master spec §16): gathers every QA result of a run into RUN/qa/gate.json + RUN/qa/gate.md.
 *
 *   PASS     all required checks passed
 *   WARNING  non-blocking, the user should know
 *   FAIL     fix before packaging as ready
 *   REVIEW   human judgement required (closed only by a person: video-maker qa RUN --accept <id> "<reason>")
 *
 * A run is ready only with no FAIL and no open REVIEW. Nothing is turned into PASS automatically, and a check that
 * did not run is reported as not run, never as passed.
 */
export type Verdict = "PASS" | "WARNING" | "FAIL" | "REVIEW";
export interface GateCheck {
  id: string;
  area: "editorial" | "factual" | "audio" | "visual" | "technical" | "state";
  verdict: Verdict;
  message: string;
  source: string;
  open?: boolean;
  accepted?: { reason: string; at: string };
}
export interface Gate {
  run: string;
  at: string;
  ready: boolean;
  verdict: Verdict;
  counts: Record<Verdict, number>;
  open_reviews: number;
  checks: GateCheck[];
}

const VERDICTS: Verdict[] = ["PASS", "WARNING", "FAIL", "REVIEW"];
const RANK: Record<Verdict, number> = { PASS: 0, WARNING: 1, REVIEW: 2, FAIL: 3 };

function readJson(file: string): any {
  try {
    return JSON.parse(fs.readFileSync(file, "utf-8"));
  } catch {
    return undefined;
  }
}
function asVerdict(v: unknown): Verdict | null {
  const s = String(v ?? "").toUpperCase();
  if (s === "PASSED" || s === "OK") return "PASS";
  if (s === "FAILED" || s === "ERROR") return "FAIL";
  if (s === "WARN") return "WARNING";
  return (VERDICTS as string[]).includes(s) ? (s as Verdict) : null;
}

/** a QA file from another tool: its overall verdict, plus a count of item verdicts (shape-tolerant) */
function summarize(data: any): { overall: Verdict | null; counts: Record<Verdict, number>; worst: string[] } {
  const counts: Record<Verdict, number> = { PASS: 0, WARNING: 0, FAIL: 0, REVIEW: 0 };
  const worst: Array<{ v: Verdict; text: string }> = [];
  const overall = asVerdict(data?.overall ?? data?.verdict ?? data?.gate ?? data?.status ?? data?.state ?? data?.result);
  const items: any[] = Array.isArray(data) ? data : data?.items || data?.checks || data?.issues || data?.lines || data?.results || [];
  for (const it of Array.isArray(items) ? items : []) {
    const v = asVerdict(it?.verdict ?? it?.status ?? it?.state ?? it?.result ?? it?.severity);
    if (!v) continue;
    counts[v]++;
    if (v !== "PASS") worst.push({ v, text: String(it.detail || it.message || it.msg || it.check || it.id || JSON.stringify(it)).slice(0, 160) });
  }
  worst.sort((a, b) => RANK[b.v] - RANK[a.v]);
  return { overall, counts, worst: worst.slice(0, 3).map((w) => `${w.v}: ${w.text}`) };
}
function worstOf(vs: Verdict[]): Verdict {
  return vs.reduce<Verdict>((a, b) => (RANK[b] > RANK[a] ? b : a), "PASS");
}

interface Probe {
  ok: boolean;
  width?: number;
  height?: number;
  vdur?: number;
  adur?: number;
  fmtdur?: number;
  fps?: string;
  vcodec?: string;
  acodec?: string;
  error?: string;
}
export function probe(file: string): Probe {
  const r = spawnSync(FFPROBE, ["-v", "error", "-show_streams", "-show_format", "-of", "json", file], { encoding: "utf-8", maxBuffer: 16 << 20 });
  if (r.status !== 0) return { ok: false, error: (r.stderr || String(r.error || "ffprobe failed")).slice(0, 200) };
  const j = JSON.parse(r.stdout || "{}");
  const v = (j.streams || []).find((s: any) => s.codec_type === "video");
  const a = (j.streams || []).find((s: any) => s.codec_type === "audio");
  return {
    ok: true,
    width: v?.width,
    height: v?.height,
    vdur: v ? parseFloat(v.duration) : undefined,
    adur: a ? parseFloat(a.duration) : undefined,
    fmtdur: parseFloat(j.format?.duration),
    fps: v?.r_frame_rate,
    vcodec: v?.codec_name,
    acodec: a?.codec_name,
  };
}

/** the date the rendered page shows (data.js is what the browser drew) */
function pageDate(dir: string): string | null {
  const f = path.join(dir, "data.js");
  if (!fs.existsSync(f)) return null;
  const m = /"date"\s*:\s*"([^"]*)"/.exec(fs.readFileSync(f, "utf-8"));
  return m ? m[1] : null;
}

export function qaGate(runDir: string): Gate {
  const dir = path.resolve(runDir);
  const checks: GateCheck[] = [];
  const add = (c: GateCheck) => checks.push(c);

  // ---- factual (§16.2): evidence.ts → fact-check.json
  const fc = readJson(path.join(dir, "fact-check.json"));
  if (fc === undefined)
    add({ id: "factual:fact-check", area: "factual", verdict: "REVIEW", source: "fact-check.json", message: "fact check not run (no fact-check.json): run video-maker check-facts RUN, or a person confirms the facts" });
  else {
    const s = summarize(fc);
    const v = s.overall || worstOf(VERDICTS.filter((k) => s.counts[k]));
    add({ id: "factual:fact-check", area: "factual", verdict: v, source: "fact-check.json", message: `overall ${s.overall || "(none)"}; items FAIL ${s.counts.FAIL}, REVIEW ${s.counts.REVIEW}, WARNING ${s.counts.WARNING}, PASS ${s.counts.PASS}${s.worst.length ? " — " + s.worst.join(" | ") : ""}` });
  }

  // ---- editorial (§16.1): novelty.ts → angles.json
  const an = readJson(path.join(dir, "angles.json"));
  if (an === undefined) add({ id: "editorial:angles", area: "editorial", verdict: "WARNING", source: "angles.json", message: "angle novelty not scored (no angles.json): video-maker score-angles RUN" });
  else {
    const s = summarize(an);
    const sel = an?.selected ?? an?.chosen ?? (Array.isArray(an?.angles) ? an.angles.find((x: any) => x.selected || x.chosen) : undefined);
    const label = String(sel?.label ?? sel?.novelty_label ?? sel?.novelty ?? "");
    const v: Verdict = s.overall || (/saturated|known/i.test(label) ? "REVIEW" : s.counts.FAIL ? "FAIL" : s.counts.REVIEW ? "REVIEW" : s.counts.WARNING ? "WARNING" : "PASS");
    add({ id: "editorial:angles", area: "editorial", verdict: v, source: "angles.json", message: `${sel ? `selected angle${label ? " (" + label + ")" : ""}: ${String(sel.title || sel.angle || sel.id || "").slice(0, 100)}` : "no selected angle recorded"}${s.worst.length ? " — " + s.worst.join(" | ") : ""}` });
  }

  // ---- audio (§16.3): audioqa.ts → voice/qa.json
  const aq = readJson(path.join(dir, "voice", "qa.json"));
  if (aq === undefined) add({ id: "audio:voice-qa", area: "audio", verdict: "WARNING", source: "voice/qa.json", message: "audio QA not run (no voice/qa.json): video-maker audio-check RUN" });
  else {
    const s = summarize(aq);
    const v = s.overall || worstOf(VERDICTS.filter((k) => s.counts[k]));
    add({ id: "audio:voice-qa", area: "audio", verdict: v, source: "voice/qa.json", message: `overall ${s.overall || "(none)"}; FAIL ${s.counts.FAIL}, REVIEW ${s.counts.REVIEW}, WARNING ${s.counts.WARNING}${s.worst.length ? " — " + s.worst.join(" | ") : ""}` });
  }

  // ---- qa-reviewer's report (a person/agent looked at stills and the mp4)
  const rp = path.join(dir, "qa", "report.md");
  if (fs.existsSync(rp)) {
    const lines = fs.readFileSync(rp, "utf-8").split("\n");
    const hit = (re: RegExp) => lines.filter((l) => re.test(l) && !/\b(no|0|zero|without)\s+(fail|review)/i.test(l));
    const fails = hit(/\bFAIL(ED)?\b/);
    const reviews = hit(/\bREVIEW\b/);
    const v: Verdict = fails.length ? "FAIL" : reviews.length ? "REVIEW" : "PASS";
    add({ id: "review:report", area: "visual", verdict: v, source: "qa/report.md", message: fails.length || reviews.length ? [...fails, ...reviews].slice(0, 3).map((l) => l.trim().slice(0, 140)).join(" | ") : "qa-reviewer report has no FAIL/REVIEW lines" });
  }

  // ---- per edition: layout QA (renderer), technical probe, date, staleness, render state
  const rs = statusFromDisk(dir);
  const eds = editionsOnDisk(dir);
  for (const ed of eds) {
    const edDir = path.join(dir, ed);
    const vertical = /-(short|reel)$/.test(ed);
    const bf = path.join(dir, briefFile(ed));
    const brief = readJson(bf);
    const video = path.join(edDir, "video.mp4");

    // voice gaps (fix plan step 2): a measured, passing voice/gaps.json for the timeline that was rendered
    if (fs.existsSync(path.join(edDir, "voice"))) {
      const g = gapStatus(edDir, readJson(path.join(edDir, "timeline.json")));
      add({ id: `audio:gaps:${ed}`, area: "audio", verdict: g.verdict === "PASS" ? "PASS" : "FAIL", source: `${ed}/voice/gaps.json`, message: `${g.measured}${g.where.length ? `: ${g.where.slice(0, 4).join("; ")}` : ""}` });
    }

    // layout (renderer's qa.json: [{still, t, issues: [...]}])
    const lq = readJson(path.join(edDir, "qa.json"));
    if (Array.isArray(lq)) {
      const n = lq.reduce((a: number, x: any) => a + (Array.isArray(x?.issues) ? x.issues.length : 0), 0);
      add({ id: `visual:layout:${ed}`, area: "visual", verdict: n ? "REVIEW" : "PASS", source: `${ed}/qa.json`, message: n ? `${n} possible text overlap/clipping spot(s) at ${lq.map((x: any) => x.still).slice(0, 4).join(", ")}: look at ${ed}/stills` : "layout check found no overlap/clipping in the checked stills" });
    } else if (fs.existsSync(edDir)) add({ id: `visual:layout:${ed}`, area: "visual", verdict: "WARNING", source: `${ed}/qa.json`, message: "no layout check result" });

    // date: what the brief says now vs what the page that was rendered shows
    const shown = pageDate(edDir);
    if (brief?.date) {
      if (shown === null) add({ id: `factual:date:${ed}`, area: "factual", verdict: "WARNING", source: `${ed}/data.js`, message: `cannot find the rendered date to compare with "${brief.date}"` });
      else if (shown === brief.date && fs.existsSync(video) && fs.statSync(path.join(edDir, "data.js")).mtimeMs > fs.statSync(video).mtimeMs + 1000)
        add({ id: `factual:date:${ed}`, area: "factual", verdict: "REVIEW", source: `${ed}/data.js`, message: `the page now shows "${shown}", but video.mp4 was made before the page was rebuilt: check the date in the video itself (or re-render ${ed})` });
      else if (shown !== brief.date) add({ id: `factual:date:${ed}`, area: "factual", verdict: "FAIL", source: `${ed}/data.js`, message: `the rendered page shows "${shown}" but ${briefFile(ed)} says "${brief.date}": re-render ${ed}` });
      else add({ id: `factual:date:${ed}`, area: "factual", verdict: "PASS", source: `${ed}/data.js`, message: `date "${shown}" matches ${briefFile(ed)}` });
    }

    // the video itself
    if (!fs.existsSync(video)) {
      add({ id: `technical:video:${ed}`, area: "technical", verdict: "FAIL", source: `${ed}/video.mp4`, message: `${brief ? briefFile(ed) + " exists but " : ""}${ed}/video.mp4 is missing` });
      continue;
    }
    const p = probe(video);
    if (!p.ok) {
      add({ id: `technical:video:${ed}`, area: "technical", verdict: "FAIL", source: `${ed}/video.mp4`, message: `ffprobe cannot read it: ${p.error}` });
      continue;
    }
    const want = vertical ? [1080, 1920] : [1920, 1080];
    const probs: string[] = [];
    if (p.width !== want[0] || p.height !== want[1]) probs.push(`${p.width}x${p.height}, expected ${want[0]}x${want[1]}`);
    if (p.adur === undefined || Number.isNaN(p.adur)) probs.push("no audio stream");
    if (p.vdur === undefined || Number.isNaN(p.vdur)) probs.push("no video stream");
    const diff = p.adur !== undefined && p.vdur !== undefined ? Math.abs(p.adur - p.vdur) : 0;
    if (diff > 0.5) probs.push(`audio ${p.adur!.toFixed(2)} s vs video ${p.vdur!.toFixed(2)} s (${diff.toFixed(2)} s apart, limit 0.5)`);
    const tl = readJson(path.join(edDir, "timeline.json"));
    if (tl?.duration && p.fmtdur && p.fmtdur < tl.duration - 1) probs.push(`video ${p.fmtdur.toFixed(1)} s is shorter than its timeline ${Number(tl.duration).toFixed(1)} s`);
    add({
      id: `technical:video:${ed}`,
      area: "technical",
      verdict: probs.length ? "FAIL" : "PASS",
      source: `${ed}/video.mp4`,
      message: probs.length ? probs.join("; ") : `${p.width}x${p.height} ${p.vcodec}/${p.acodec} ${p.fps} fps, ${p.fmtdur?.toFixed(1)} s, audio/video within ${diff.toFixed(2)} s`,
    });

    // stale: the brief or page changed after the video was made
    const vt = fs.statSync(video).mtimeMs;
    const newer = [bf, path.join(edDir, "data.js")].filter((f) => fs.existsSync(f) && fs.statSync(f).mtimeMs > vt + 1000);
    if (newer.length) add({ id: `technical:stale:${ed}`, area: "technical", verdict: "WARNING", source: `${ed}/video.mp4`, message: `${newer.map((f) => path.relative(dir, f)).join(", ")} changed after video.mp4 was made (${new Date(vt).toISOString().slice(0, 16)}): the video may not show the current version` });

    // design check (designcheck.ts → <ed>/design-check.json): layout, mascot, hero, sources, gaps, fingerprint
    const dc = readJson(path.join(edDir, "design-check.json"));
    if (dc === undefined || !dc?.verdict)
      add({ id: `visual:design:${ed}`, area: "visual", verdict: "FAIL", source: `${ed}/design-check.json`, message: `design check not run: video-maker design-check RUN --edition ${ed}` });
    else {
      const t = Date.parse(dc.checked_at || "") || 0;
      const stale = [path.join(edDir, "data.js"), video].some((f) => fs.existsSync(f) && fs.statSync(f).mtimeMs > t + 1000);
      const fails = (dc.checks || []).filter((c: any) => c.verdict === "FAIL");
      const nm = (dc.checks || []).filter((c: any) => c.verdict === "NOT-MEASURABLE");
      const v: Verdict = stale ? "FAIL" : fails.length ? "FAIL" : nm.length ? "REVIEW" : "PASS";
      add({
        id: `visual:design:${ed}`,
        area: "visual",
        verdict: v,
        source: `${ed}/design-check.json`,
        message: stale
          ? `design-check.json is older than the page or video: run video-maker design-check RUN --edition ${ed}`
          : fails.length || nm.length
            ? [...fails.map((c: any) => `FAIL ${c.label}: ${c.measured} (needs ${c.threshold})`), ...nm.map((c: any) => `NOT MEASURED ${c.label}: ${c.measured}`)].join(" | ").slice(0, 900) + " (qa/design-check.md)"
            : "design check passed (qa/design-check.md)",
      });
    }

    // the run's own record of the render
    const r = rs.stages[renderStage(ed)];
    if (r && (r.status === "interrupted" || r.status === "failed"))
      add({ id: `state:render:${ed}`, area: "state", verdict: "FAIL", source: "run-state.json/status.json", message: `last render ${r.status}${r.note ? " (" + r.note + ")" : ""}${r.error ? ": " + r.error : ""}` });
  }
  if (!eds.length) add({ id: "technical:outputs", area: "technical", verdict: "FAIL", source: dir, message: "no editions found (no brief*.json, no en/ hi/ folders)" });

  // human decisions close REVIEW items (they never become PASS)
  const accepted = readJson(path.join(dir, "qa", "accepted.json")) || {};
  for (const c of checks) {
    if (c.verdict !== "REVIEW") continue;
    c.open = !accepted[c.id];
    if (accepted[c.id]) c.accepted = accepted[c.id];
  }

  const counts: Record<Verdict, number> = { PASS: 0, WARNING: 0, FAIL: 0, REVIEW: 0 };
  checks.forEach((c) => counts[c.verdict]++);
  const openReviews = checks.filter((c) => c.verdict === "REVIEW" && c.open).length;
  const gate: Gate = {
    run: dir,
    at: new Date().toISOString(),
    ready: counts.FAIL === 0 && openReviews === 0,
    verdict: counts.FAIL ? "FAIL" : openReviews ? "REVIEW" : counts.WARNING ? "WARNING" : "PASS",
    counts,
    open_reviews: openReviews,
    checks,
  };
  writeJsonAtomic(path.join(dir, "qa", "gate.json"), gate);
  writeTextAtomic(path.join(dir, "qa", "gate.md"), gateMarkdown(gate));
  try {
    markStage(dir, "qa", gate.verdict === "FAIL" ? "failed" : gate.verdict === "PASS" ? "completed" : "warning", { error: gate.verdict === "FAIL" ? `${counts.FAIL} FAIL check(s)` : null, note: `gate ${gate.verdict}; ready: ${gate.ready}` });
  } catch {}
  return gate;
}

/** a person closes a REVIEW item (recorded with their reason; the item stays REVIEW, marked accepted) */
export function acceptReview(runDir: string, id: string, reason: string) {
  const f = path.join(runDir, "qa", "accepted.json");
  const d = readJson(f) || {};
  d[id] = { reason, at: new Date().toISOString() };
  writeJsonAtomic(f, d);
}

export function gateMarkdown(g: Gate): string {
  const icon: Record<Verdict, string> = { PASS: "PASS", WARNING: "WARNING", FAIL: "FAIL", REVIEW: "REVIEW" };
  const order = [...g.checks].sort((a, b) => RANK[b.verdict] - RANK[a.verdict]);
  return [
    `# QA gate — ${path.basename(g.run)}`,
    "",
    `**${g.verdict}** · ready: **${g.ready ? "yes" : "no"}** · FAIL ${g.counts.FAIL} · REVIEW ${g.counts.REVIEW} (${g.open_reviews} open) · WARNING ${g.counts.WARNING} · PASS ${g.counts.PASS}`,
    "",
    `Checked ${g.at}. Ready means no FAIL and no open REVIEW. Nothing here was turned into PASS automatically; checks that did not run say so.`,
    "",
    "| Verdict | Check | Source | Detail |",
    "|---|---|---|---|",
    ...order.map((c) => `| ${icon[c.verdict]}${c.verdict === "REVIEW" ? (c.open ? " (open)" : " (accepted)") : ""} | ${c.id} | ${c.source} | ${c.message.replace(/\|/g, "\\|").replace(/\n/g, " ")}${c.accepted ? ` — accepted: ${c.accepted.reason}` : ""} |`),
    "",
    "Close a REVIEW after looking: `video-maker qa RUN --accept <check id> \"what you checked\"`.",
    "",
  ].join("\n");
}

/** gate.json of a run without re-checking (for status/package) */
export function lastGate(runDir: string): Gate | null {
  return readJson(path.join(runDir, "qa", "gate.json")) || null;
}
export { loadRunState };
