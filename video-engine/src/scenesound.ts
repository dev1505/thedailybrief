import * as fs from "fs";
import * as path from "path";
import { log } from "./util.js";
import type { Brief, Line } from "./brief.js";
import type { Timeline } from "./schedule.js";
import type { Cue } from "./sounddesign.js";

/**
 * Scene sounds: real, openly licensed recordings (wind, a van door, a heartbeat) the master script asks for:
 *
 *   - The silver door. [sound van-door @silver 0.7]     plays RUN/sounds/van-door.wav when "silver" is said
 *   - Freezing nights. [sound winter-wind 0.5 -0.4]     starts 0.4 s before the line, at half volume
 *
 * A sound stops with a soft fade when its line ends; "~9" lets it run for 9 seconds, across the lines that follow.
 * They are ducked under the voice like every effect. RUN/sounds/sounds.json keeps where each one came from.
 */
export interface LineSound { name: string; gain: number; at: number; word?: string; len?: number }

/** themes that choose their own soft sounds: no bass hits, cash tills or pops from the news reaction layer */
export const QUIET_THEMES = ["grove", "snowpost", "knit", "kundli", "lifeline", "canopy", "porchlight", "gifttag", "windowseat", "sunbeam", "shoreline", "marigold", "kingsize", "fanlight", "loudring", "bannerlane", "brushwall", "ticketbook", "emberline", "citylights", "royalmint", "meridian", "lightbeam", "nightflight", "twosides", "goldline"];

export function parseSound(s: string): LineSound {
  const [name, ...rest] = s.trim().split(/\s+/);
  const o: LineSound = { name: name.replace(/\.wav$/i, ""), gain: 0.6, at: 0 };
  for (const r of rest) {
    if (/^@./.test(r)) o.word = r.slice(1);
    else if (/^~[\d.]+$/.test(r)) o.len = parseFloat(r.slice(1));
    else if (/^[+-][\d.]+$/.test(r)) o.at = parseFloat(r);
    else if (/^[\d.]+$/.test(r)) o.gain = Math.min(2, parseFloat(r));
    else throw new Error(`[sound ${s}]: "${r}" is not a volume (0.6), a shift (+0.3) or a word (@door)`);
  }
  return o;
}

/** script.md "clip_sound: 0.5": every clip is heard for as long as it is on screen (sounds/uN.wav, made with the clip by bin/studio cut),
 *  at this volume while someone speaks and at full volume when nobody does. [sound bN …] then only marks the big moments. */
export function clipSounds(pageCues: Cue[], root: string): { cues: Cue[]; level: number } {
  const md = path.join(root, "script.md"), level = fs.existsSync(md) ? parseFloat(/^clip_sound:\s*([\d.]+)/m.exec(fs.readFileSync(md, "utf-8"))?.[1] || "0") : 0;
  const cues = pageCues.filter((c) => !c.type.startsWith("clip:"));
  if (!level) return { cues, level };
  for (const c of pageCues) {
    if (!c.type.startsWith("clip:")) continue;
    const f = path.join(root, "sounds", `u${c.type.slice(5)}.wav`);
    if (fs.existsSync(f)) cues.push({ ...c, type: `file:${f}`, low: level }); else log("WARN", `clip ${c.type.slice(5)} has no sounds/u${c.type.slice(5)}.wav: bin/studio cut makes it`);
  }
  return { cues, level };
}

const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

export function sceneSounds(b: Brief, tl: Timeline, root: string): Cue[] {
  const all: Line[] = [...(b.hook || []), ...(b.intro || []), ...(b.workspace || []), ...(b.prep || []), ...(b.board || []), ...b.sections.flatMap((s) => [s.title, ...s.lines]), ...(b.takeaways || []), ...(b.outro || [])];
  const timed = new Map(Object.values(tl.blocks).flatMap((x) => x.lines).map((l) => [l.id, l]));
  const out: Cue[] = [];
  for (const l of all)
    for (const s of l.sounds || []) {
      const t = timed.get(l.id);
      if (!t) continue;
      const file = path.join(root, "sounds", `${s.name}.wav`);
      if (!fs.existsSync(file) && !/^b\d+$/.test(s.name)) throw new Error(`line ${l.id} asks for the sound "${s.name}", but sounds/${s.name}.wav is missing`);
      const tk = s.word ? t.tokens.find((x) => norm(x.w).startsWith(norm(s.word!))) : undefined;
      if (s.word && !tk) log("WARN", `sound ${s.name}: "${s.word}" is not in line ${l.id}; it starts with the line`);
      const at = Math.max(0, +((tk ? tk.s : t.start) + s.at).toFixed(3));
      out.push({ t: at, type: `file:${file}`, gain: s.gain, len: +(s.len ?? Math.max(1.5, t.end - at + 1)).toFixed(3) });
    }
  return out.sort((a, c) => a.t - c.t);
}
