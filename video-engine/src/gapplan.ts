import * as fs from "fs";
import * as path from "path";

/**
 * Pause plan (docs/FIX_PLAN.md "Voice: sentence gaps as a hard gate"). The numbers live in
 * config/design-gates.json → gaps; python/gapcore.py has the same mark rules for the audio side.
 */
export interface GapLengths {
  full_stop: number;
  question: number;
  exclamation: number;
  ellipsis: number;
  scene: number;
  comma: number;
  pickup: number;
  pickup_min: number;
  pickup_max: number;
  colon: number;
  semicolon: number;
}
export interface GapConfig {
  min_sentence_ms: number;
  max_plan_diff_ms: number;
  lengths_ms: GapLengths;
  max_redo: number;
  align: { model_en: string; model_hi: string; threads: number };
  listen_clip: { joins: number; context_s: number };
}

export const DEFAULT_GAPS: GapConfig = {
  min_sentence_ms: 300,
  max_plan_diff_ms: 80,
  lengths_ms: { full_stop: 400, question: 500, exclamation: 500, ellipsis: 700, scene: 900, comma: 150, pickup: 75, pickup_min: 60, pickup_max: 90, colon: 300, semicolon: 320 },
  max_redo: 2,
  align: { model_en: "base.en", model_hi: "base", threads: 2 },
  listen_clip: { joins: 3, context_s: 3 },
};

let cached: GapConfig | null = null;
export function gapConfig(file = path.join(__dirname, "..", "config", "design-gates.json")): GapConfig {
  if (cached && !process.env.BRIEF_GATES_FILE) return cached;
  const f = process.env.BRIEF_GATES_FILE || file;
  let g: any = {};
  try {
    g = JSON.parse(fs.readFileSync(f, "utf-8")).gaps || {};
  } catch {}
  cached = {
    ...DEFAULT_GAPS,
    ...g,
    lengths_ms: { ...DEFAULT_GAPS.lengths_ms, ...(g.lengths_ms || {}) },
    align: { ...DEFAULT_GAPS.align, ...(g.align || {}) },
    listen_clip: { ...DEFAULT_GAPS.listen_clip, ...(g.listen_clip || {}) },
  };
  return cached!;
}

export type GapKind = "sentence" | "scene" | "comma" | "clause" | "pickup";
const SENT = new Set(["…", ".", "?", "!", "।"]);
const ABBR = /^(?:jr|sr|dr|mr|mrs|ms|st|vs|etc|inc|ltd|co|[a-z]|(?:[a-z]\.)+[a-z])\.$/i;

/** The pause mark that closes a written word ("…", ".", "?", "!", "।", ",", ":", ";") or null; same as gapcore.mark_of. */
export function markOf(token: string, next = ""): string | null {
  const core = token.replace(/["”’')\]*]+$/, "");
  const m = core.match(/(\.\.\.|…|[.?!:;,।]|—|–)$/);
  if (!m) return null;
  const p = m[1];
  if (p === "..." || p === "…") return "…";
  if (p === "—" || p === "–") return ",";
  if (p === "." && (ABBR.test(core) || (core.toLowerCase() === "no." && /^[#\d]/.test(next)))) return null;
  return p;
}
export const isSentenceMark = (m: string | null) => !!m && SENT.has(m);
export function kindOf(mark: string | null): GapKind | null {
  return mark && SENT.has(mark) ? "sentence" : mark === "," ? "comma" : mark === ":" || mark === ";" ? "clause" : null;
}
export function plannedMs(mark: string | null, L: GapLengths): number | null {
  switch (mark) {
    case "…":
      return L.ellipsis;
    case ".":
    case "।":
      return L.full_stop;
    case "?":
      return L.question;
    case "!":
      return L.exclamation;
    case ",":
      return L.comma;
    case ":":
      return L.colon;
    case ";":
      return L.semicolon;
  }
  return null;
}

/** The last written mark of a line (its text, as the captions show it). */
export function endMark(text: string): string | null {
  const ws = text.replace(/\*\*/g, "").trim().split(/\s+/).filter((w) => w && w !== "~");
  return ws.length ? markOf(ws[ws.length - 1]) : null;
}

/**
 * The pause after a line, before the next line of the same scene (seconds): `[pause N]` wins, then a quick pickup
 * (`~` at the end of the line / start of the next), else the length for its last mark (no mark = full stop), never
 * shorter than the scene's own beat (`beat`: the title gap, the silence before a twist; 0 = none).
 */
export function lineGap(line: { text: string; say?: string; pause?: number; pickupEnd?: boolean }, beat: number, L: GapLengths): { s: number; kind: GapKind; mark: string | null } {
  const mark = endMark(line.text);
  const kind: GapKind = line.pickupEnd ? "pickup" : kindOf(mark) || "sentence";
  if (line.pause) return { s: line.pause, kind, mark };
  if (line.pickupEnd) return { s: L.pickup / 1000, kind, mark };
  const p = (plannedMs(mark, L) ?? L.full_stop) / 1000;
  return { s: Math.max(p, beat), kind, mark };
}
