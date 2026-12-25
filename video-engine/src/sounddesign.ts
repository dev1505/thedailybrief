import type { Brief, Line } from "./brief.js";
import type { Timeline, TimedLine } from "./schedule.js";
import { blockOf, moodOf } from "./director.js";

/**
 * Sound design layer: reaction sounds placed on the narration's own word timestamps, so they hit exactly when
 * the word is said (and when the caption word lights up). Runs after the page reported its interface cues
 * (clicks, whooshes, pops on cards); never stacks on top of one of those.
 *
 *   cold open first word  → bass ("meme boom") + heartbeat under the hook
 *   punchline             → bass on the first word ("Ouch." / "उफ़्फ़")
 *   twist                 → record scratch just before, then the existing beat of silence
 *   "up next" teaser      → swoosh
 *   money / price word    → cash (₹ $ € crore lakh billion million price box office…)
 *   other number          → ding (at most every few seconds)
 *   **emphasised** word   → soft pop
 *   portrait / picture    → shutter (when a line cues the people/gallery wall)
 *
 * Density is capped (Gen Z edits are punchy, not noisy): one reaction per MIN_GAP seconds, nothing within
 * 0.3 s of a page cue, and quiet gains so the voice always wins.
 */

export interface Cue {
  t: number;
  type: string;
  gain: number;
  len?: number; // seconds until it has faded out (recordings only)
  low?: number; // volume while someone speaks (clip_sound)
}

const MIN_GAP = 2.2;
const MONEY = /^([₹$€£]|rs\.?$)|(crore|करोड़|lakh|लाख|billion|million|अरब|मिलियन|बिलियन|price|कीमत|revenue|profit|मुनाफ|box|बॉक्स|ऑफिस)/i;
const NUMBER = /\d/;

export function soundDesign(b: Brief, tl: Timeline, pageCues: Cue[], opts: { level?: "off" | "subtle" | "full"; music?: boolean } = {}): Cue[] {
  const level = opts.level || "full";
  if (level === "off") return [];
  const k = level === "subtle" ? 0.7 : 1;
  const where = blockOf(b);
  const byId = new Map<string, Line>();
  const all: Line[] = [...(b.hook || []), ...(b.intro || []), ...(b.workspace || []), ...(b.prep || []), ...(b.board || []), ...b.sections.flatMap((s) => [s.title, ...s.lines]), ...(b.takeaways || []), ...(b.outro || [])];
  all.forEach((l) => byId.set(l.id, l));
  const timed: TimedLine[] = Object.values(tl.blocks).flatMap((bl) => bl.lines).sort((a, b2) => a.start - b2.start);
  const out: Cue[] = [];
  const busy = (t: number) => pageCues.some((c) => Math.abs(c.t - t) < 0.3) || out.some((c) => Math.abs(c.t - t) < 0.3);
  let last = -99;
  const add = (t: number, type: string, gain: number, force = false) => {
    t = Math.max(0, +t.toFixed(3));
    if (!force && (t - last < MIN_GAP || busy(t))) return false;
    out.push({ t, type, gain: gain * k });
    last = t;
    return true;
  };

  let hookDone = false;
  let lastBass = -99;
  const BASS_GAP = 6;
  for (const tl2 of timed) {
    const l = byId.get(tl2.id);
    if (!l || !tl2.tokens.length) continue;
    const w = where.get(l.id);
    const mood = moodOf(l, w);
    const first = tl2.tokens[0];
    if (mood === "hook" && !hookDone) {
      add(first.s - 0.02, "bass", 0.8, true);
      // (the synthesised score already beats a heartbeat under the cold open; with --music add a soft one)
      if (opts.music) {
        const hk = tl.blocks.hook;
        if (hk) for (let t = first.s + 1.2; t < hk.end - 0.6; t += 1.25) out.push({ t: +t.toFixed(3), type: "thump", gain: 0.4 * k });
      }
      hookDone = true;
      continue;
    }
    if (mood === "punch" && l.cue === "punch") {
      // a real punchline: the bass hit, but never two within BASS_GAP seconds
      if (first.s - lastBass >= BASS_GAP && add(first.s - 0.03, "bass", 0.75, true)) lastBass = first.s;
      continue;
    }
    if (mood === "twist" && w?.first === false) {
      add(Math.max(0, first.s - 0.45), "scratch", 0.9, true);
      continue;
    }
    if (mood === "tease") {
      add(first.s - 0.12, "swoosh", 0.8);
      continue;
    }
    if (l.cue && /people|gallery|cast|photo/.test(l.cue)) add(first.s, "shutter", 0.7);
    // first money word, else first number, else first emphasised word of the line
    const money = tl2.tokens.find((t) => MONEY.test(t.w));
    const num = tl2.tokens.find((t) => NUMBER.test(t.w));
    const em = tl2.tokens.find((t) => t.em);
    if (money) add(money.s, "cash", 0.75);
    else if (num) add(num.s, "ding", 0.6);
    else if (em) add(em.s, "pop", 0.55);
  }
  return out.sort((a, b2) => a.t - b2.t);
}
