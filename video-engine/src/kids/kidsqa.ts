/**
 * Pip's kids videos: measured checks.
 *  - wpm (plan §6): words per minute WHILE TALKING, from the alignment in <edition>/timeline.json. Talking time of a
 *    line = its first word start → last word end, minus any silence between words longer than voice.gap_s (that is a
 *    pause, not slow speech). FAIL if a line of ≥ min_words_per_line words is under line_min_wpm, or the episode
 *    average (all words / all talking time) is under avg_min_wpm. Shorter lines ("Moooo!") are listed, not gated.
 *  - zones (plan §7.3): the recipe boxes of config/kids.json never overlap; text/pictures inside the safe area;
 *    Shorts zones centred on x = 540 (±10 px) and clear of the top/bottom/right bands.
 *  - frames (plan §7.3): what the browser measured on a built page (window.__kidsLayout(t)): nothing under Pip's
 *    real dot box, no overlap between pictures / text cards / name, text ≥ 64 px (long) / 72 px (Short),
 *    contrast ≥ 4.5, no empty or half-empty picture area.
 */
import { kidsConfig } from "./pipkids.js";
import { Check } from "./kidscript.js";

type Box = [number, number, number, number]; // x0, x1, y0, y1

export interface WpmLine {
  id: string;
  words: number;
  talk: number;
  wpm: number;
  gated: boolean;
}
export function measureWpm(tl: any): { lines: WpmLine[]; avg: number; checks: Check[] } {
  const v = kidsConfig().voice;
  const lines: WpmLine[] = [];
  let W = 0,
    S = 0;
  for (const b of Object.values<any>(tl.blocks || {})) {
    for (const l of b.lines || []) {
      const tk: any[] = (l.tokens || []).filter((x: any) => x.e > x.s);
      if (!tk.length) continue;
      const n = tk.reduce((a, x) => a + String(x.w).split(/\s+/).filter(Boolean).length, 0);
      let talk = 0;
      tk.forEach((x, i) => {
        talk += x.e - x.s;
        if (i) talk += Math.min(Math.max(0, x.s - tk[i - 1].e), v.gap_s);
      });
      if (talk <= 0) continue;
      const wpm = (n / talk) * 60;
      lines.push({ id: l.id, words: n, talk: +talk.toFixed(3), wpm: Math.round(wpm), gated: n >= v.min_words_per_line });
      W += n;
      S += talk;
    }
  }
  const avg = S > 0 ? Math.round((W / S) * 60 * 10) / 10 : 0;
  const slow = lines.filter((l) => l.gated && l.wpm < v.line_min_wpm);
  const checks: Check[] = [
    { id: "voice.wpm.line", verdict: !lines.length ? "FAIL" : slow.length ? "FAIL" : "PASS", detail: !lines.length ? "no aligned lines (not measured)" : slow.length ? `${slow.length} line(s) under ${v.line_min_wpm} wpm: ${slow.slice(0, 6).map((l) => `${l.id} ${l.wpm}`).join(", ")}` : `every line of ≥ ${v.min_words_per_line} words ≥ ${v.line_min_wpm} wpm (slowest ${Math.min(...lines.filter((l) => l.gated).map((l) => l.wpm))})` },
    { id: "voice.wpm.avg", verdict: avg >= v.avg_min_wpm ? "PASS" : "FAIL", detail: `average ${avg} wpm while talking over ${lines.length} lines (min ${v.avg_min_wpm}, target ${v.target_wpm.join("–")})` },
  ];
  return { lines, avg, checks };
}

const over = (a: Box, b: Box) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 0 && Math.min(a[3], b[3]) - Math.max(a[2], b[2]) > 0;
const fmt = (b: Box) => `${b[0]}–${b[1]} × ${b[2]}–${b[3]}`;

/** static check of the recipe zones (config/kids.json layout) */
export function checkZones(layout = kidsConfig().layout): Check[] {
  const out: Check[] = [];
  const bad: string[] = [];
  const safe = layout.safe_long;
  for (const [fmtName, recipes] of [["long", layout.long], ["short", layout.short]] as Array<[string, Record<string, Record<string, Box>>]>) {
    const Wd = fmtName === "long" ? 1920 : 1080, Hd = fmtName === "long" ? 1080 : 1920;
    for (const [rn, zones] of Object.entries(recipes)) {
      const names = Object.keys(zones);
      for (let i = 0; i < names.length; i++)
        for (let j = i + 1; j < names.length; j++) if (over(zones[names[i]], zones[names[j]])) bad.push(`${fmtName} ${rn}: ${names[i]} ${fmt(zones[names[i]])} overlaps ${names[j]} ${fmt(zones[names[j]])}`);
      for (const [zn, z] of Object.entries(zones)) {
        if (zn.startsWith("pip")) continue; // Pip may stand below the safe line (the plan's own pip zones end at 960–1040)
        if (fmtName === "long" && (z[0] < safe || z[1] > Wd - safe || z[2] < safe || z[3] > Hd - safe)) bad.push(`long ${rn}.${zn} ${fmt(z)} outside the ${safe} px safe area`);
        if (fmtName === "short") {
          if (z[2] < layout.short_keep_top || z[3] > Hd - layout.short_keep_bottom || z[1] > Wd - layout.short_keep_right) bad.push(`short ${rn}.${zn} ${fmt(z)} in a kept-clear band`);
          if (Math.abs((z[0] + z[1]) / 2 - Wd / 2) > layout.short_centre_tol) bad.push(`short ${rn}.${zn} centre x ${(z[0] + z[1]) / 2} (must be 540 ±${layout.short_centre_tol})`);
        }
      }
    }
  }
  out.push({ id: "layout.zones", verdict: bad.length ? "FAIL" : "PASS", detail: bad.length ? bad.join("; ") : "no zone overlaps; safe area, bands and Short centring hold" });
  return out;
}

/** one measured frame from the page probe (window.__kidsLayout) */
export interface KidsFrame {
  t: number;
  scene: string;
  vertical: boolean;
  pip: Box | null; // the real dot box
  items: Array<{ kind: "picture" | "text" | "name" | "card" | "icon"; id: string; box: Box; fontPx?: number; contrast?: number; filled?: number; text?: string }>;
}
export function evaluateKidsFrame(f: KidsFrame): string[] {
  const cfg = kidsConfig();
  const issues: string[] = [];
  const solid = f.items.filter((x) => x.kind !== "icon");
  if (f.pip) for (const x of solid) if (over(f.pip, x.box)) issues.push(`Pip ${fmt(f.pip.map(Math.round) as Box)} over ${x.kind} ${x.id} ${fmt(x.box.map(Math.round) as Box)}`);
  for (let i = 0; i < solid.length; i++)
    for (let j = i + 1; j < solid.length; j++) {
      const a = solid[i], b = solid[j];
      // a text sitting inside its own card is fine
      if ((a.kind === "card" && b.kind === "text") || (a.kind === "text" && b.kind === "card")) continue;
      if (over(a.box, b.box)) issues.push(`${a.kind} ${a.id} overlaps ${b.kind} ${b.id}`);
    }
  const minPx = f.vertical ? cfg.text.short_px[0] : cfg.text.long_px[0];
  for (const x of f.items)
    if (x.kind === "text" && x.fontPx != null && x.fontPx + 0.5 < minPx) issues.push(`text "${(x.text || x.id).slice(0, 30)}" ${Math.round(x.fontPx)} px (< ${minPx})`);
  for (const x of f.items)
    if ((x.kind === "text" || x.kind === "name") && x.contrast != null && x.contrast < cfg.text.min_contrast) issues.push(`text "${(x.text || x.id).slice(0, 30)}" contrast ${x.contrast.toFixed(2)} (< ${cfg.text.min_contrast})`);
  for (const x of f.items) if (x.kind === "picture" && x.filled != null && x.filled < 0.5) issues.push(`picture ${x.id} ${Math.round(x.filled * 100)} % filled (empty or half-empty)`);
  if (f.vertical) for (const x of f.items) if (x.kind !== "icon" && Math.abs((x.box[0] + x.box[1]) / 2 - 540) > cfg.layout.short_centre_tol) issues.push(`Short ${x.kind} ${x.id} centre x ${Math.round((x.box[0] + x.box[1]) / 2)} (540 ±${cfg.layout.short_centre_tol})`);
  return issues;
}

/**
 * The old kids outro (Animals run, frame 93-outro): the recap grid's last card (sheep) at 1210–1450 × 640–880 and
 * Pip's ring at 1405–1715 × 677–967 (template/themes/kids LY.owl cx 1560, cy 822, size 290). Kept as a fixture: the
 * frame check must FAIL it (plan §14 step 5).
 */
export const OLD_OUTRO_FRAME: KidsFrame = {
  t: 0,
  scene: "old-outro",
  vertical: false,
  pip: [1415, 1705, 677, 967],
  items: [
    { kind: "picture", id: "recap-sheep", box: [1210, 1450, 640, 880], filled: 1 },
    { kind: "picture", id: "recap-cow", box: [950, 1190, 640, 880], filled: 1 },
    { kind: "name", id: "word", box: [1010, 1728, 296, 546], contrast: 7 },
  ],
};
