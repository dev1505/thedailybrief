import { Brief, Line } from "./brief.js";
import { Clip, Token, tokenize } from "./voice.js";

export interface TimedLine {
  id: string;
  start: number;
  end: number;
  clipStart: number;
  file: string;
  tokens: Token[];
  marks?: Array<{ key: string; at: number }>;
}

export interface Block {
  id: string;
  start: number;
  end: number;
  lines: TimedLine[];
  typing?: number[];
}

export interface Timeline {
  fps: number;
  duration: number;
  blocks: Record<string, Block>;
}

/* Choreography budget (seconds). Visual lead-in before the first spoken line, tail after the last. */
const GAP = 0.34; // pause between sentences
const TITLE_GAP = 0.55; // pause after a section title
const LEAD = { intro: 1.5, workspace: 2.4, prep: 1.0, board: 2.8, section: 2.2, recap: 1.9, outro: 1.7 };
const TAIL = { boot: 0, intro: 0.6, prep: 1.6, board: 0.7, section: 1.2, recap: 0.7, outro: 3.6 };
const BOOT = 2.4;
const MIN_PREP = 6; // dead air before the first fact loses viewers: keep the warm-up short
const MAX_TYPING = 2.5; // the typed prompt never takes longer than this

function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** The breath after a sentence, by how it ends (same table as python/tts.py PAUSES): a question or a "…" waits longer. */
function breath(text: string, vertical: boolean): number {
  const t = text.replace(/\*\*/g, "").trim().replace(/["”’')\]]+$/, "");
  const p = /(\.\.\.|…)$/.test(t) ? 0.66 : /\?$/.test(t) ? 0.52 : /!$/.test(t) ? 0.42 : 0.46;
  return p * (vertical ? 0.9 : 1);
}

export function buildTimeline(b: Brief, clips: Map<string, Clip>, fps = 30): Timeline {
  const blocks: Record<string, Block> = {};
  let cursor = 0;
  const vertical = b.format === "short" || b.format === "reel";

  const place = (lines: Line[], at: number, gapAfterFirst = GAP, gap = GAP): { timed: TimedLine[]; end: number } => {
    const timed: TimedLine[] = [];
    let t = at;
    lines.forEach((l, i) => {
      const c = clips.get(l.id);
      if (!c) throw new Error(`missing narration for ${l.id}`);
      const tokens = c.tokens.map((tk) => ({ ...tk, s: +(t + tk.s).toFixed(3), e: +(t + tk.e).toFixed(3) }));
      const speechEnd = tokens.length ? tokens[tokens.length - 1].e : t + c.duration;
      const tl: TimedLine = { id: l.id, start: tokens[0]?.s ?? t, end: speechEnd, clipStart: +t.toFixed(3), file: c.file, tokens };
      if (l.marks) tl.marks = l.marks.map((m) => ({ key: m.key, at: findPhrase(c.tokens, m.phrase) }));
      timed.push(tl);
      // inside one speech group the narrator's own pause is kept (continuous read); a scene beat
      // (title gap, the silence before a twist) is never shortened
      const natural = c.pause;
      // never less than a real breath: lines no longer run into each other ("no pause between two sentences")
      const planned = Math.max(i === 0 ? gapAfterFirst : gap, breath((l as any).say || l.text, vertical));
      // a scripted pause ("[pause 0.8]") holds the silence after the line
      const held = (l as any).pause ? Math.max(0, (l as any).pause - (natural ?? planned)) : 0;
      t = speechEnd + (natural !== undefined ? (i === 0 ? Math.max(natural, planned) : natural) : planned) + held;
    });
    const last = lines[lines.length - 1] as any;
    const hold = last?.pause ? Math.max(0, last.pause - GAP) : 0;
    return { timed, end: timed.length ? timed[timed.length - 1].end + hold : at };
  };

  const add = (id: string, lead: number, lines: Line[], tail: number, opts: { min?: number; gapAfterFirst?: number; gap?: number } = {}) => {
    const start = cursor;
    const { timed, end } = place(lines, start + lead, opts.gapAfterFirst ?? opts.gap ?? GAP, opts.gap ?? GAP);
    let stop = end + tail;
    if (opts.min && stop - start < opts.min) stop = start + opts.min;
    blocks[id] = { id, start: +start.toFixed(3), end: +stop.toFixed(3), lines: timed };
    cursor = stop;
    return blocks[id];
  };

  if (vertical) {
    // Shorts and Reels: hook → fast beats → call to action. No boot, typing or board.
    add("hook", 0.25, b.hook || [], 0.35, { gap: 0.25 });
    b.sections.forEach((s, i) => add(`sec-${i}`, 0.45, [s.title, ...s.lines], 0.45, { gapAfterFirst: s.kind === "twist" ? 0.7 : 0.28, gap: 0.24 }));
    add("outro", 0.4, b.outro, 2.4, { gap: 0.3 });
    const d = +(Math.ceil(cursor * fps) / fps).toFixed(3);
    return { fps, duration: d, blocks };
  }
  add("hook", 0.6, b.hook || [], 1.1, { gap: 0.42 });
  blocks.boot = { id: "boot", start: cursor, end: +(cursor + BOOT).toFixed(3), lines: [] };
  cursor += BOOT;
  add("intro", LEAD.intro, b.intro, TAIL.intro);

  // Workspace: the host types the prompt while saying the first line.
  const wsStart = cursor;
  const ws = add("workspace", LEAD.workspace, b.workspace, 0);
  const rnd = seeded(b.prompt.length * 97 + 13);
  const typing: number[] = [];
  let t = wsStart + LEAD.workspace + 0.35;
  const steps = [...b.prompt].map((ch) => 0.048 + rnd() * 0.05 + (ch === " " ? 0.05 : 0) + (/[:,&]/.test(ch) ? 0.18 : 0));
  const k = Math.min(1, MAX_TYPING / Math.max(0.01, steps.reduce((a, x) => a + x, 0)));
  for (const st of steps) {
    typing.push(+t.toFixed(3));
    t += st * k;
  }
  ws.typing = typing;
  ws.end = +Math.max(ws.end, typing[typing.length - 1] + 0.45 + 1.0).toFixed(3);
  cursor = ws.end;

  add("prep", LEAD.prep, b.prep, TAIL.prep, { min: MIN_PREP });
  add("board", LEAD.board, b.board, TAIL.board);
  // a beat of silence before the twist lands
  b.sections.forEach((s, i) => add(`sec-${i}`, LEAD.section, [s.title, ...s.lines], TAIL.section, { gapAfterFirst: s.kind === "twist" ? 1.0 : TITLE_GAP }));
  add("recap", LEAD.recap, b.takeaways, TAIL.recap);
  add("outro", LEAD.outro, b.outro, TAIL.outro);

  const duration = +(Math.ceil(cursor * fps) / fps).toFixed(3);
  return { fps, duration, blocks };
}

function findPhrase(tokens: Token[], phrase: string): number {
  const n = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}']/gu, "");
  const p = tokenize(phrase).map((t) => n(t.w));
  for (let i = 0; i + p.length <= tokens.length; i++) {
    if (p.every((w, k) => n(tokens[i + k].w) === w)) return i;
  }
  return 0;
}
