import type { Brief, Section } from "./brief.js";

/**
 * Per-video variation. The same template should never produce the same-looking video twice: every brief gets
 * a "style" (layout mirror, grid arrangement, emphasis look, title treatment, picture frames, transitions,
 * caption position, palette shift…) and its own section order, both decided from a seed. Templates read
 * B.style through K.S / K.pick / K.layout, so the identity stays while the composition changes.
 *
 * Seed = topic + date + template unless --variant <n> is given (same seed ⇒ same video, reproducible).
 */

export interface Style {
  seed: number;
  variant: string; // short id shown in logs, e.g. "v-3f9a"
  mirror: boolean; // swap left/right layouts
  layout: "a" | "b" | "c"; // template-defined arrangement family
  grid: "even" | "hero" | "mosaic" | "stack"; // board / panel grid arrangement
  density: "airy" | "regular" | "packed";
  emphasis: "underline" | "marker" | "box" | "color" | "glow"; // how **emphasised** words look
  titleCase: "none" | "upper" | "title";
  titleWeight: number; // 600–900
  titleScale: number; // 0.9–1.15 multiplier for headline sizes
  titleAlign: "left" | "center";
  frame: "rounded" | "sharp" | "polaroid" | "tilted" | "circle-ish"; // picture frames
  captions: "bottom" | "top" | "side"; // caption / karaoke strip position (templates may ignore)
  motion: "snappy" | "smooth" | "bouncy"; // easing family for entrances
  transitions: string[]; // order in which section transitions are used
  hue: number; // −24…24 deg shift for secondary colours
  accent2: string; // derived second accent
  bg: number; // background pattern index 0–3
  reveal: "word" | "line" | "type"; // how body text appears
}

function hash(s: string): number {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
  // avalanche so near-identical seeds ("…|1", "…|2") give unrelated styles
  x ^= x >>> 16;
  x = Math.imul(x, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return x >>> 0;
}
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function rotateHue(hex: string, deg: number): string {
  const n = parseInt(hex.slice(1), 16);
  let r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (mx + mn) / 2;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  h = (h + deg + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return "#" + [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("");
}

export function makeStyle(seedText: string, accent: string): Style {
  const seed = hash(seedText);
  const r = rng(seed);
  const pick = <T>(a: readonly T[]): T => a[Math.floor(r() * a.length)];
  const transitions = ["slide", "zoom", "flip", "wipe", "whip", "drop", "iris", "split"];
  for (let i = transitions.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [transitions[i], transitions[j]] = [transitions[j], transitions[i]];
  }
  const hue = Math.round((r() - 0.5) * 48);
  return {
    seed,
    variant: "v-" + seed.toString(16).slice(-4),
    mirror: r() < 0.5,
    layout: pick(["a", "b", "c"] as const),
    grid: pick(["even", "hero", "mosaic", "stack"] as const),
    density: pick(["airy", "regular", "packed"] as const),
    emphasis: pick(["underline", "marker", "box", "color", "glow"] as const),
    titleCase: pick(["none", "title"] as const), // news plan §6.1: headlines in title or sentence case, never ALL CAPS
    titleWeight: pick([600, 700, 800, 900]),
    titleScale: +(0.9 + r() * 0.25).toFixed(2),
    titleAlign: pick(["left", "left", "center"] as const),
    frame: pick(["rounded", "sharp", "polaroid", "tilted", "circle-ish"] as const),
    captions: pick(["bottom", "bottom", "top", "side"] as const),
    motion: pick(["snappy", "smooth", "bouncy"] as const),
    transitions,
    hue,
    accent2: rotateHue(accent, hue >= 0 ? 150 + hue : 210 + hue),
    bg: Math.floor(r() * 4),
    reveal: pick(["word", "line", "type"] as const),
  };
}

/**
 * Story-safe reshuffle of the sections: the headline opens, the twist sits second to last, what's next closes;
 * the evidence in between is reordered (and labels re-worded) per variant. Teasers ("Next: …") are rewritten for
 * the new order, and the board line that names the parts follows it.
 */
export function varyOrder(b: Brief, st: Style, tease: (s: Section) => string, phrase: (s: Section) => string) {
  const r = rng(st.seed ^ 0x9e3779b9);
  const first = b.sections.filter((s) => s.kind === "story");
  const last = b.sections.filter((s) => s.kind === "watch");
  const twist = b.sections.filter((s) => s.kind === "twist");
  const mid = b.sections.filter((s) => !["story", "watch", "twist"].includes(s.kind));
  // keep "context" kinds early half the time (profile right after the headline reads naturally)
  const anchored = r() < 0.5 ? mid.filter((s) => s.kind === "profile") : [];
  const rest = mid.filter((s) => !anchored.includes(s));
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  // never put two picture-wall sections back to back
  for (let i = 1; i < rest.length; i++)
    if (rest[i].kind === "gallery" && rest[i - 1].kind === "people" && rest[i + 1]) [rest[i], rest[i + 1]] = [rest[i + 1], rest[i]];
  b.sections = [...first, ...anchored, ...rest, ...twist, ...last];

  // re-point teasers at the new next section
  b.sections.forEach((s, i) => {
    s.lines = s.lines.filter((l) => l.cue !== "next");
    const nx = b.sections[i + 1];
    if (nx) s.lines.push({ id: `${s.id}-next`, text: tease(nx), cue: "next" });
  });
  const parts = b.sections.map((s) => ({ phrase: phrase(s), key: s.id }));
  const NUM = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
  const n = NUM[parts.length] || String(parts.length);
  const openers = [`${n[0].toUpperCase() + n.slice(1)} parts`, `Here's the plan, ${n} parts`, `${n[0].toUpperCase() + n.slice(1)} stops today`];
  const opener = openers[st.seed % openers.length];
  if (b.board.length) {
    b.board[0] = { ...b.board[0], text: `${opener}: ${parts.map((p, i) => (i === parts.length - 1 ? `and ${p.phrase}` : p.phrase)).join(", ")}.`, marks: parts };
  }
  b.vars = { ...b.vars, parts: parts.map((p) => p.key) };
}

/** Alternative wordings for section labels so boards don't read identically from video to video. */
export const LABELS: Record<string, string[]> = {
  story: ["The headline", "The big story", "What happened", "Top story"],
  profile: ["The lowdown", "Quick facts", "The essentials", "At a glance"],
  people: ["Meet the cast", "The faces", "Who's who", "The lineup"],
  numbers: ["By the numbers", "The numbers", "Stats that matter", "Count it up"],
  market: ["Market move", "On the chart", "The price action", "What the market did"],
  trends: ["The buzz", "What's trending", "Search heat", "Everyone's talking"],
  gallery: ["Rapid fire", "Quick hits", "Lightning round", "In 30 seconds"],
  drivers: ["Also making noise", "The other stories", "More headlines", "Also in the news"],
  twist: ["Plot twist", "The twist", "Wait, what?", "The surprise"],
  watch: ["What's next", "Watch this space", "Coming up", "Next chapter"],
};
