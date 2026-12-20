import type { Brief, Line } from "./brief.js";
import type { Timeline } from "./schedule.js";
import type { ResolvedImage } from "./images.js";

/**
 * Pictures for a Short / Reel (9:16): every spoken line gets its own picture, and a long line gets a new one every
 * ~3 s (owner: "the run had 10-15 pictures and the Short showed 2, it was boring").
 *
 * Order of preference for a line: its own picture numbers ([3] in the master script), then the run's other
 * pictures ranked by how well their description matches the line (names, places), then pictures from the same
 * section, then the Short's own pictures, then the rest of the run. A picture is never shown twice in a row
 * (a line never starts with a picture of the line before), and unused pictures go before repeats.
 * Pure and deterministic: same input → same plan.
 */

export interface PicLine {
  id: string;
  text: string;
  slot?: string | string[];
  dur: number; // seconds the line is spoken
  group?: string; // section id (hook / outro / a section)
}
export interface PicMeta {
  label?: string;
  queries?: string[];
  must?: string[];
  files?: string[];
}

const STOP = new Set(
  "the and that this with from have has had was were are for not but you your they their them what when where which while into over just more most than then there these those about after before because could would should will been being does did its it's also only very much many some like portrait scene picture photo wide tall shot".split(" ")
);
const wordsOf = (s: string) =>
  String(s || "")
    .toLowerCase()
    .replace(/\*\*/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w));

/** seconds per picture on a phone: a new picture at least every ~3-4 s, none shorter than ~2 s */
export const SHORT_PIC_EVERY = 2.8;

export function shotsFor(dur: number, every = SHORT_PIC_EVERY): number {
  return Math.max(1, Math.round(dur / every));
}

export function planShortPictures(lines: PicLine[], available: string[], meta: Record<string, PicMeta> = {}, o: { every?: number; order?: string[] } = {}): Record<string, string[]> {
  const avail = [...new Set(available)];
  const has = new Set(avail);
  const out: Record<string, string[]> = {};
  if (!avail.length) return out;
  const own = (l: PicLine) => ([] as string[]).concat(l.slot || []).map(String).filter((s) => has.has(s));
  // the Short's own pictures in the order they appear, then the rest of the run (numbers first, then named slots)
  const shortOrder = [...new Set([...(o.order || []).filter((s) => has.has(s)), ...lines.flatMap(own)])];
  const rest = avail.filter((s) => !shortOrder.includes(s)).sort((a, b) => {
    const na = /^\d+$/.test(a);
    const nb = /^\d+$/.test(b);
    return na && nb ? +a - +b : na ? -1 : nb ? 1 : a < b ? -1 : a > b ? 1 : 0;
  });
  const pool = [...shortOrder, ...rest];
  const rank = new Map(pool.map((s, i) => [s, i]));
  const kw = new Map(
    pool.map((s) => {
      const m = meta[s] || {};
      const txt = [String(m.label || "").replace(/^scene\s*\d+\s*:\s*/i, ""), ...(m.queries || []), ...(m.must || []), ...(m.files || []).map((f) => f.replace(/\.[a-z]+$/i, ""))].join(" ");
      return [s, new Set(wordsOf(txt))];
    })
  );
  const groupPics = new Map<string, Set<string>>();
  lines.forEach((l) => {
    const g = l.group || "";
    if (!groupPics.has(g)) groupPics.set(g, new Set());
    own(l).forEach((s) => groupPics.get(g)!.add(s));
  });
  const uses = new Map<string, number>();
  // a picture a later line names itself is kept for that line (borrowing it now would make that line repeat or skip it)
  const laterOwn = new Map<string, number>();
  lines.forEach((l) => own(l).forEach((s) => laterOwn.set(s, (laterOwn.get(s) || 0) + 1)));
  let prev: string[] = [];
  for (const l of lines) {
    own(l).forEach((s) => laterOwn.set(s, (laterOwn.get(s) || 0) - 1));
    const n = shotsFor(l.dur, o.every);
    const words = new Set(wordsOf(l.text));
    const mine = own(l);
    const grp = groupPics.get(l.group || "") || new Set<string>();
    const score = (s: string) => {
      let hit = 0;
      kw.get(s)!.forEach((w) => words.has(w) && hit++);
      return hit * 4 + (grp.has(s) ? 2 : 0) + (shortOrder.includes(s) ? 1 : 0) - (uses.get(s) || 0) * 10 - ((laterOwn.get(s) || 0) > 0 ? 6 : 0);
    };
    const picks: string[] = [];
    const ok = (s: string, strict: boolean) => !picks.includes(s) && (!strict || !prev.includes(s));
    for (let k = 0; k < n; k++) {
      let c = mine.find((s) => ok(s, true));
      if (!c) {
        const ranked = pool.filter((s) => ok(s, true)).sort((a, b) => score(b) - score(a) || rank.get(a)! - rank.get(b)!);
        c = ranked[0];
      }
      // tiny pool: allow a repeat, but never the picture right before
      if (!c) {
        const last = picks.length ? picks[picks.length - 1] : prev[prev.length - 1];
        c = pool.filter((s) => s !== last).sort((a, b) => (uses.get(a) || 0) - (uses.get(b) || 0) || rank.get(a)! - rank.get(b)!)[0];
      }
      if (!c) break;
      picks.push(c);
      uses.set(c, (uses.get(c) || 0) + 1);
    }
    out[l.id] = picks;
    prev = picks;
  }
  return out;
}

/**
 * Fill `pics` on every spoken line of a vertical brief (hook, section lines, outro; not the section titles, which
 * are shown as big type) from the timeline and the pictures that actually resolved. Aliases of one file (story →
 * 1) count once.
 */
export function assignShortPictures(brief: Brief, tl: Timeline, images: Record<string, ResolvedImage>): number {
  const bySrc = new Map<string, string>();
  const canon = new Map<string, string>();
  // numbered (script) pictures win over named aliases of the same file
  const keys = Object.keys(images).sort((a, b) => (/^\d+$/.test(a) ? 0 : 1) - (/^\d+$/.test(b) ? 0 : 1) || (/^\d+$/.test(a) && /^\d+$/.test(b) ? +a - +b : 0));
  for (const k of keys) {
    const src = images[k]?.src;
    if (!src) continue;
    if (!bySrc.has(src)) bySrc.set(src, k);
    canon.set(k, bySrc.get(src)!);
  }
  const available = [...bySrc.values()];
  const timed = new Map<string, number>();
  Object.values(tl.blocks).forEach((b) => b.lines.forEach((l) => timed.set(l.id, Math.max(0, l.end - l.start))));
  const toPic = (l: Line, group: string): PicLine | null => {
    if (!timed.has(l.id)) return null;
    const slot = ([] as string[]).concat(l.slot || []).map((s) => canon.get(String(s)) || String(s));
    return { id: l.id, text: l.text, slot, dur: timed.get(l.id)!, group };
  };
  const seq: Array<{ pl: PicLine; line: Line }> = [];
  const add = (arr: Line[] | undefined, g: string) => (arr || []).forEach((l) => {
    const pl = toPic(l, g);
    if (pl) seq.push({ pl, line: l });
  });
  add(brief.hook, "hook");
  brief.sections.forEach((s) => add(s.lines, s.id));
  add(brief.outro, "outro");
  const order = brief.sections.flatMap((s) => {
    const v: any = s.visual || {};
    return [v.slot, v.image].filter(Boolean).map((x: string) => canon.get(String(x)) || String(x));
  });
  const meta: Record<string, PicMeta> = {};
  for (const [k, c] of canon) {
    const m: any = (brief.images as any)?.[k];
    if (!m) continue;
    const t = (meta[c] ||= { label: "", queries: [], must: [], files: [] });
    t.label = [t.label, m.label].filter(Boolean).join(" ");
    t.queries!.push(...(m.queries || []));
    t.must!.push(...(m.must || []));
    t.files!.push(...(m.files || []));
  }
  const plan = planShortPictures(seq.map((x) => x.pl), available, meta, { order });
  let n = 0;
  seq.forEach(({ line }) => {
    const p = plan[line.id];
    if (p && p.length) {
      (line as Line & { pics?: string[] }).pics = p;
      n += p.length;
    }
  });
  return n;
}
