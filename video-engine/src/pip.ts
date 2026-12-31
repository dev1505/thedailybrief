import fs from "node:fs";
import path from "node:path";
import type { Brief, Line } from "./brief.js";
import type { Timeline } from "./schedule.js";

/**
 * Pip turns into the thing the narrator names all by himself (template/classic/core/pip.js + pip-things.js). A script only says so
 * where the word alone can't know it:
 *
 *   - And still, this man gave Downey a present. [pip gift @present]      turn into the gift when "present" is said
 *   - It was a Latvian hockey jersey. [pip gift+hockey @hockey]           the gift opens and a hockey stick comes out
 *   - Nobody knew what was in it. [pip gift=shake @knew]                 the gift, but only shaking (an action of pip.js ACTS)
 *   - He never answered. [pip off]                                        stay the owl on this line
 *
 * "+0.4" after the word moves it by 0.4 s. Without "@word" it starts with the line.
 */
export interface PipMark { thing: string; inside?: string; act?: string; word?: string; at: number; off?: boolean }
export interface PipMoment { thing: string; inside?: string; act?: string; t: number; line: string; off?: boolean }

export function parsePip(s: string): PipMark {
  const [name, ...rest] = s.trim().split(/\s+/);
  if (!/^[a-z][a-z0-9]*(\+[a-z][a-z0-9]*)?(=[a-z]+)?$/i.test(name || "")) throw new Error(`[pip ${s}]: name a thing, for example [pip gift @present], or [pip off]`);
  const [what, act] = name.toLowerCase().split("="), [thing, inside] = what.split("+");
  const o: PipMark = { thing, at: 0 };
  if (inside) o.inside = inside;
  if (act) o.act = act;
  if (thing === "off") o.off = true;
  for (const r of rest) {
    if (/^@.+/.test(r)) o.word = r.slice(1);
    else if (/^[+-][\d.]+$/.test(r)) o.at = parseFloat(r);
    else throw new Error(`[pip ${s}]: "${r}" is neither a spoken word (@present) nor a shift in seconds (+0.4)`);
  }
  return o;
}

const strip = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

export function pipMoments(b: Brief, tl: Timeline): PipMoment[] {
  const all: Line[] = [...(b.hook || []), ...(b.intro || []), ...(b.workspace || []), ...(b.prep || []), ...(b.board || []), ...b.sections.flatMap((s) => [s.title, ...s.lines]), ...(b.takeaways || []), ...(b.outro || [])];
  const marks = new Map(all.filter((l) => l?.pips?.length).map((l) => [l.id, l.pips!])), out: PipMoment[] = [];
  for (const l of Object.values(tl.blocks).flatMap((x) => x.lines)) {
    for (const m of marks.get(l.id) || []) {
      const hit = m.word ? l.tokens.find((k) => k.w.split(/\s+/).some((w) => strip(w).startsWith(strip(m.word!)))) : null;
      if (m.word && !hit) throw new Error(`[pip ${m.thing} @${m.word}]: "${m.word}" is not spoken in line ${l.id}`);
      out.push({ thing: m.thing, ...(m.inside ? { inside: m.inside } : {}), ...(m.act ? { act: m.act } : {}), t: +((hit ? hit.s : l.start) + m.at).toFixed(3), line: l.id, ...(m.off ? { off: true } : {}) });
    }
  }
  return out.sort((a, z) => a.t - z.t);
}

/** what the page needs: the script's own marks, things baked for this film (tools/pip-things.py --own) and where each picture is calm (tools/studio/calm.py) */
export function pipData(b: Brief, tl: Timeline, imagesRoot: string) {
  const read = (f: string) => { const p = path.join(imagesRoot, "images", f); const q = fs.existsSync(p) ? p : path.join(imagesRoot, f); return fs.existsSync(q) ? JSON.parse(fs.readFileSync(q, "utf-8")) : {}; };
  return { marks: pipMoments(b, tl), own: read("pip.json"), calm: read("calm.json") };
}
