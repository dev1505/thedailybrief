import type { Brief, Line } from "./brief.js";
import { applyPronunciation } from "./pronounce.js";

/**
 * Voice director: turns the script into a *performance* before it reaches the speech engine.
 *
 * 1. Mood per line (hook, body, punch, twist, tease, cta) from where the line sits and what it says.
 * 2. Prosody per mood (rate / pitch / volume offsets on top of the edition's base rate). The cold open is slower
 *    and lower, the twist slower still, teasers and the call to action brighter.
 * 3. Groups: consecutive lines of one block with the same mood are spoken in ONE request, so intonation runs
 *    across sentences like a narrator reading a paragraph (the engine cuts the audio back into lines).
 * 4. Text shaping for the ear: punctuation that makes the engine breathe in the right places (English and Hindi).
 *    Only punctuation changes, so the display words (karaoke captions) still match the spoken words. Use
 *    `line.say` for a different spoken form (e.g. "NVDA" → "Nvidia").
 *
 * Tune the numbers here (or override with a voice profile, see VOICE_PROFILES); the audio skill documents this.
 */

export type Mood = "hook" | "body" | "punch" | "twist" | "tease" | "cta";

export interface Prosody {
  rate: number; // percent offset added to the edition's base rate
  pitch: number; // Hz
  volume: number; // percent
}

export const MOODS: Record<Mood, Prosody> = {
  hook: { rate: -4, pitch: -2, volume: 0 }, // deliberate, a touch lower: "lean in"
  body: { rate: 0, pitch: 0, volume: 0 },
  punch: { rate: -6, pitch: -1, volume: 0 }, // short reactions ("Read that again.") land slower
  twist: { rate: -7, pitch: -3, volume: 0 }, // the reveal: slow and low
  tease: { rate: 3, pitch: 2, volume: 0 }, // "Up next…" brighter, forward-leaning
  cta: { rate: 2, pitch: 2, volume: 0 },
};

/** Voices and base rates per language and format. Hindi reads best slightly slower than the engine default. */
export const VOICE_PROFILES: Record<string, { voice: string; long: number; short: number; maxPause: number }> = {
  // Shorts were +6% and the owner found them rushed ("no pause between two sentences"): +3%, and real breaths (tts.py)
  en: { voice: "jean", long: 0, short: 3, maxPause: 0.8 },
  hi: { voice: "hi-IN-MadhurNeural", long: 2, short: 8, maxPause: 0.45 },
};
// The Daily Brief Kids (kids plan §6, 2026-12-20): the exact news voice and speed (the same objects, so they can never
// drift apart). Kids need pauses, not slow speech: the think / do-it waits are scripted silences (line.pause).
VOICE_PROFILES["en-kids"] = VOICE_PROFILES.en;
VOICE_PROFILES["hi-kids"] = VOICE_PROFILES.hi;

export interface VoiceGroup {
  id: string;
  mood: Mood;
  rate: string;
  pitch: string;
  volume: string;
  lines: Array<{ id: string; text: string }>;
}

const pct = (n: number) => `${n >= 0 ? "+" : ""}${Math.round(n)}%`;
const hz = (n: number) => `${n >= 0 ? "+" : ""}${Math.round(n)}Hz`;
const parsePct = (s: string | undefined) => (s ? parseFloat(s) || 0 : 0);

/** Which block a line belongs to (hook, intro, sections…), so groups never cross a scene. */
export function blockOf(b: Brief): Map<string, { block: string; kind?: string; first: boolean }> {
  const m = new Map<string, { block: string; kind?: string; first: boolean }>();
  const put = (ls: Line[] | undefined, block: string, kind?: string) => (ls || []).forEach((l, i) => m.set(l.id, { block, kind, first: i === 0 }));
  put(b.hook, "hook");
  put(b.intro, "intro");
  put(b.workspace, "workspace");
  put(b.prep, "prep");
  put(b.board, "board");
  b.sections.forEach((s, i) => put([s.title, ...s.lines], `sec-${i}`, s.kind));
  put(b.takeaways, "recap");
  put(b.outro, "outro");
  return m;
}

function wordsOf(t: string) {
  return t.replace(/\*\*/g, "").split(/\s+/).filter(Boolean).length;
}

export function moodOf(l: Line, where: { block: string; kind?: string; first: boolean } | undefined): Mood {
  if ((l as any).mood) return (l as any).mood as Mood;
  if (!where) return "body";
  if (where.block === "hook") return "hook";
  if (where.block === "outro") return "cta";
  if (l.cue === "next") return "tease";
  if (l.cue === "punch") return "punch";
  if (l.cue === "twist") return "twist";
  if (where.kind === "twist" && !where.first) return "twist";
  if (wordsOf(l.text) <= 4 && /[.!?]$/.test(l.text.trim()) && !where.first) return "punch";
  return "body";
}

/** Punctuation for the ear. Keeps every word unchanged so captions stay aligned. */
function shapeForSpeech(text: string, lang: string): string {
  let t = text.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
  t = t.replace(/\s+[—–]\s+/g, ", ").replace(/\s*:\s+/g, ": ");
  if (lang === "hi") {
    // sentence ends: the danda gives Hindi voices a proper full stop
    // (Hinglish keeps English words in Latin script: leave "...", "Dr.", "Mr.", initials like "J." alone)
    t = t
      .replace(/(\S*?)\.(\s|$)/g, (m, w: string, sp: string) =>
        /\.$/.test(w) || /^(dr|mr|mrs|ms|st|jr|sr|vs|inc|ltd|co|no|[A-Z])$/i.test(w.replace(/^[^A-Za-z]+/, "")) ? m : `${w}।${sp}`
      )
      .replace(/।।+/g, "।");
    // a breath after opening connectors ("तो", "लेकिन", "मतलब"…)
    t = t.replace(/(^|[।?!]\s+)(तो|लेकिन|मगर|पर|और फिर|फिर|मतलब|यानी|दरअसल|असल में|अब|सोचिए|देखिए|सुनिए)\s+(?!,)/g, "$1$2, ");
    // long sentences without any pause get one before a clause word near the middle
    t = t
      .split(/(?<=[।?!])\s+/)
      .map((s) => {
        const w = s.split(" ");
        if (w.length < 14 || /[,،]/.test(s)) return s;
        const mid = w.length / 2;
        let best = -1;
        w.forEach((x, i) => {
          if (i > 3 && i < w.length - 3 && /^(जो|जिसने|जिससे|क्योंकि|लेकिन|और|कि|जबकि|ताकि)$/.test(x) && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
        });
        if (best > 0) w[best - 1] += ",";
        return w.join(" ");
      })
      .join(" ");
    if (!/[।?!]$/.test(t)) t += "।";
  } else {
    // "Avengers: Doomsday", "Dune: Part Three": a colon inside a title is read as a pause and splits the name in two.
    // Join Title-case pairs; keep the pause after a lead-in label ("Breaking: …", "Bottom line: …").
    t = t.replace(/(^|[\s"“(])([A-Z][\w'’.-]*)(?:\s+([A-Z][\w'’.-]*))?: (?=[A-Z0-9])/g, (m, pre: string, a: string, b: string | undefined) =>
      /^(breaking|update|exclusive|watch|note|plus|bonus|verdict|why|how|what|bottom|fact|answer|question|tip|warning|spoiler|reminder|today|tomorrow|so|but|and|first|second|third|finally)$/i.test(a) ||
      /^line$/i.test(b || "")
        ? m
        : `${pre}${a}${b ? " " + b : ""} `
    );
    if (!/[.?!…"”']$/.test(t)) t += ".";
  }
  return t;
}

/** Build the speech groups for an edition. */
export function directVoice(b: Brief, lines: Line[], lang: string, baseRate: string, provider?: string): VoiceGroup[] {
  const where = blockOf(b);
  const base = parsePct(baseRate);
  const groups: VoiceGroup[] = [];
  let cur: VoiceGroup | null = null;
  let curBlock = "";
  let chars = 0;
  for (const l of lines) {
    const w = where.get(l.id);
    const mood = moodOf(l, w);
    const block = w?.block || "?";
    // config/pronunciation/<lang>.json respellings: the spoken text only (captions keep the display words)
    const shaped = shapeForSpeech((l as any).say || l.text, lang);
    const spoken = lang === "en" || lang === "hi" ? applyPronunciation(shaped, lang, undefined, provider) : shaped;
    // a new request when the scene or the delivery changes, or the paragraph gets long (keeps retries cheap)
    if (!cur || block !== curBlock || mood !== cur.mood || cur.lines.length >= 6 || chars + spoken.length > 650) {
      const p: Prosody = MOODS[mood];
      cur = { id: `g${groups.length}-${l.id}`, mood, rate: pct(base + p.rate), pitch: hz(p.pitch), volume: pct(p.volume), lines: [] };
      groups.push(cur);
      curBlock = block;
      chars = 0;
    }
    cur.lines.push({ id: l.id, text: spoken });
    chars += spoken.length;
  }
  return groups;
}
