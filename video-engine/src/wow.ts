import type { Brief, Line } from "./brief.js";
import type { Timeline } from "./schedule.js";

/**
 * Wow moments: one big, designed effect with its own sound, asked for in the script at the end of a line:
 *
 *   - And then all of them went dark. [wow assemble ~4 hold=2.5 | 1,519 CLIPS] [pause 3.4]
 *
 * Every one has the same grammar: a build-up under the voice, a short silence after the last word, the hit, and a calm payoff
 * that stands in the [pause N]. "~4" = seconds of build-up, "hold=2.5" = seconds the payoff stays, "+0.3" = a longer silence.
 * Behind the "|" are the effect's words, or "pic 5" for a picture of the script. template/classic/core/wow.js draws them.
 */
export interface WowMark { name: string; args: string[]; build?: number; hold?: number; at: number }
export interface WowMoment { name: string; args: string[]; from: number; hush: number; hit: number; to: number; line: string; clear: boolean }

/** silence between the last word and the hit: the reference film has 0.2 s, measured professional films 0.15-0.5 s */
export const HUSH = 0.42;
/** quiet a hit needs after it before anybody speaks again */
export const AFTER = 1.1;

export function parseWow(s: string): WowMark {
  const [head, ...args] = s.split("|").map((x) => x.trim());
  const [name, ...rest] = head.split(/\s+/);
  if (!/^[a-z][a-z0-9-]*$/i.test(name || "")) throw new Error(`[wow ${s}]: name the effect first, for example [wow assemble | 1,519 CLIPS]`);
  const o: WowMark = { name: name.toLowerCase(), args: args.filter(Boolean), at: 0 };
  for (const r of rest) {
    if (/^~[\d.]+$/.test(r)) o.build = Math.min(12, parseFloat(r.slice(1)));
    else if (/^hold=[\d.]+$/.test(r)) o.hold = parseFloat(r.slice(5));
    else if (/^\+[\d.]+$/.test(r)) o.at = parseFloat(r);
    else throw new Error(`[wow ${s}]: "${r}" is not a build-up (~4), a stay (hold=2.5) or a longer silence (+0.3)`);
  }
  return o;
}

export function wowMoments(b: Brief, tl: Timeline): WowMoment[] {
  const all: Line[] = [...(b.hook || []), ...(b.intro || []), ...(b.workspace || []), ...(b.prep || []), ...(b.board || []), ...b.sections.flatMap((s) => [s.title, ...s.lines]), ...(b.takeaways || []), ...(b.outro || [])];
  const marks = new Map(all.filter((l) => l?.wows?.length).map((l) => [l.id, l.wows!]));
  const T = Object.values(tl.blocks).flatMap((x) => x.lines).sort((a, z) => a.start - z.start), out: WowMoment[] = [];
  T.forEach((l, i) => {
    for (const m of marks.get(l.id) || []) {
      const next = T[i + 1]?.start ?? tl.duration, hit = l.end + HUSH + m.at, before = out[out.length - 1];
      const from = Math.max(before ? before.to + 0.5 : 0, hit - (m.build ?? 3.2)), to = Math.max(hit + 0.9, Math.min(next - 0.3, hit + (m.hold ?? 3)));
      out.push({ name: m.name, args: m.args, from: +from.toFixed(3), hush: +(l.end + 0.02).toFixed(3), hit: +hit.toFixed(3), to: +to.toFixed(3), line: l.id, clear: next - hit >= AFTER });
    }
  });
  return out;
}
