#!/usr/bin/env node
/**
 * Mascot sketches (FIX_PLAN.md, "Mascot > Redesign"): three candidate characters, 9 poses each,
 * written as layered SVG so the chosen one can later be animated on CPU (blink, look, point, talk).
 *
 *   node video-engine/template/mascot/sketches/build.mjs          # writes <concept>/<pose>.svg + sheet.html
 *
 * Every pose file has the same part ids:
 *   character > body, head > (head-shape, eye-l > pupil-l, eye-r > pupil-r, brow-l, brow-r,
 *   mouth > mouth-closed + mouth-open), arm-l, arm-r
 * "-l" / "-r" mean SCREEN left / right (what the director needs to point at a picture on that side).
 * Pivots for rotation are on each group as data-pivot="x y" (head: neck, arms: shoulder, eyes: centre).
 * Colours: brand blue #2f62e6, brand yellow #ffd24d / amber #ffb020, ink #1b1916 (+ white eyes),
 * the same palette as the current pixel owl in template/core/kit.js (MASCOT_COLORS).
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const W = 240, H = 260;
const INK = "#1b1916", BLUE = "#2f62e6", BLUE_D = "#2450c4", SKY = "#dbe5ff", YEL = "#ffd24d", AMB = "#ffb020", WHITE = "#ffffff";

const f = (n) => Math.round(n * 10) / 10;

/* ------------------------------------------------------------------ concepts */
const CONCEPTS = {
  bubble: {
    name: "Bubbo",
    tagline: "a talking speech bubble",
    personality: "Fast-talking, cheeky explainer who can't keep a fact to himself; the headline literally comes out of his head.",
    head: {
      cx: 120, cy: 98, // white bubble, thick blue rim, little tail to the lower left
      shape: () => `
        <path d="M58 136 L26 166 L82 150 Z" fill="${WHITE}" stroke="${INK}" stroke-width="13" stroke-linejoin="round"/>
        <ellipse cx="120" cy="98" rx="80" ry="68" fill="${WHITE}" stroke="${INK}" stroke-width="13"/>
        <path d="M58 136 L26 166 L82 150 Z" fill="${WHITE}" stroke="${BLUE}" stroke-width="6" stroke-linejoin="round"/>
        <ellipse cx="120" cy="98" rx="80" ry="68" fill="${WHITE}" stroke="${BLUE}" stroke-width="6"/>
        <path d="M60 140 L78 147 L70 132 Z" fill="${WHITE}"/>
        <path d="M168 54 q14 10 18 26" fill="none" stroke="${SKY}" stroke-width="7" stroke-linecap="round"/>`,
      neck: [120, 166],
    },
    eyes: { l: [90, 96], r: [150, 96], r0: 24, pupil: 12, white: WHITE, line: INK, lineW: 4.5 },
    brows: { y: 62, len: 30, w: 8, color: INK },
    mouth: { x: 120, y: 134, ink: INK, inner: "#3a1a1f", tongue: "#ff7a7a" },
    body: () => `
      <path d="M96 166 Q92 226 100 232 L140 232 Q148 226 144 166 Z" fill="${BLUE}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
      <rect x="98" y="228" width="16" height="18" rx="5" fill="${BLUE_D}" stroke="${INK}" stroke-width="4"/>
      <rect x="126" y="228" width="16" height="18" rx="5" fill="${BLUE_D}" stroke="${INK}" stroke-width="4"/>
      <path d="M90 250 h30 a4 4 0 0 0 -4 -8 h-22 a6 6 0 0 0 -4 8 Z" fill="${YEL}" stroke="${INK}" stroke-width="4"/>
      <path d="M120 250 h30 a4 4 0 0 0 -4 -8 h-22 a6 6 0 0 0 -4 8 Z" fill="${YEL}" stroke="${INK}" stroke-width="4"/>
      <circle cx="120" cy="190" r="7" fill="${YEL}" stroke="${INK}" stroke-width="3"/>`,
    shoulders: { l: [100, 182], r: [140, 182] },
    arm: { ink: 15, fill: 9, color: BLUE, hand: BLUE, handR: 10, wing: false },
  },

  owl: {
    name: "Gyani",
    tagline: "a round newsroom owl (the current owl, grown up)",
    personality: "Calm, wise-cracking know-it-all who has read everything twice; loves a big number and a raised eyebrow.",
    head: {
      cx: 120, cy: 100,
      shape: () => `
        <path d="M58 62 C50 48 40 36 28 26 C50 28 68 34 88 46 Z M182 62 C190 48 200 36 212 26 C190 28 172 34 152 46 Z" fill="${BLUE}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
        <path d="M120 36 C176 36 200 66 200 104 C200 146 168 170 120 170 C72 170 40 146 40 104 C40 66 64 36 120 36 Z" fill="${BLUE}" stroke="${INK}" stroke-width="5"/>
        <path d="M120 82 C108 60 92 58 82 58 C58 58 48 80 52 104 C56 128 76 140 96 138 C110 136 118 128 120 120 C122 128 130 136 144 138 C164 140 184 128 188 104 C192 80 182 58 158 58 C148 58 132 60 120 82 Z" fill="${SKY}"/>`,
      neck: [120, 168],
    },
    eyes: { l: [90, 98], r: [150, 98], r0: 25, pupil: 12.5, white: WHITE, line: INK, lineW: 4.5 },
    brows: { y: 62, len: 32, w: 9, color: INK },
    mouth: { x: 120, y: 132, beak: true, ink: INK, inner: "#3a1a1f", tongue: "#ff7a7a" },
    body: () => `
      <path d="M78 160 C70 196 80 236 120 238 C160 236 170 196 162 160 Z" fill="${BLUE}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M96 176 C92 204 100 226 120 228 C140 226 148 204 144 176 Z" fill="${SKY}"/>
      <path d="M108 194 q6 5 12 0 q6 5 12 0 M110 208 q5 4 10 0 q5 4 10 0" fill="none" stroke="${BLUE}" stroke-width="3" stroke-linecap="round"/>
      <path d="M100 236 l-6 14 M106 237 l0 14 M112 236 l6 14 M128 236 l-6 14 M134 237 l0 14 M140 236 l6 14" stroke="${AMB}" stroke-width="5" stroke-linecap="round"/>`,
    shoulders: { l: [88, 182], r: [152, 182] },
    arm: { ink: 20, fill: 13, color: BLUE, hand: BLUE, handR: 11, wing: true },
  },

  bot: {
    name: "Tikku",
    tagline: "a pocket newsroom TV-bot",
    personality: "Upbeat little live-wire who switches on for every breaking story; his antenna lights up when the news drops.",
    head: {
      cx: 120, cy: 100,
      shape: () => `
        <path d="M120 38 L120 14" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M120 38 L120 14" stroke="${YEL}" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="120" cy="12" r="9" fill="${YEL}" stroke="${INK}" stroke-width="4"/>
        <rect x="40" y="36" width="160" height="132" rx="34" fill="${BLUE}" stroke="${INK}" stroke-width="5"/>
        <rect x="54" y="50" width="132" height="104" rx="24" fill="${INK}"/>
        <rect x="31" y="84" width="11" height="34" rx="5" fill="${YEL}" stroke="${INK}" stroke-width="4"/>
        <rect x="198" y="84" width="11" height="34" rx="5" fill="${YEL}" stroke="${INK}" stroke-width="4"/>
        <path d="M66 62 q8 -6 18 -6" fill="none" stroke="#3a3f55" stroke-width="5" stroke-linecap="round"/>`,
      neck: [120, 166],
    },
    eyes: { l: [92, 96], r: [148, 96], r0: 22, pupil: 11, white: WHITE, line: null, lineW: 0, arc: WHITE },
    brows: { y: 64, len: 28, w: 8, color: YEL },
    mouth: { x: 120, y: 132, ink: YEL, inner: YEL, tongue: null, screen: true },
    body: () => `
      <rect x="113" y="162" width="14" height="12" fill="${BLUE_D}" stroke="${INK}" stroke-width="4"/>
      <path d="M90 172 H150 Q158 172 156 182 L150 226 Q149 232 142 232 H98 Q91 232 90 226 L84 182 Q82 172 90 172 Z" fill="${BLUE}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
      <circle cx="120" cy="196" r="9" fill="${YEL}" stroke="${INK}" stroke-width="4"/>
      <rect x="100" y="229" width="12" height="16" rx="3" fill="${BLUE_D}" stroke="${INK}" stroke-width="4"/>
      <rect x="128" y="229" width="12" height="16" rx="3" fill="${BLUE_D}" stroke="${INK}" stroke-width="4"/>
      <rect x="92" y="242" width="26" height="10" rx="5" fill="${YEL}" stroke="${INK}" stroke-width="4"/>
      <rect x="122" y="242" width="26" height="10" rx="5" fill="${YEL}" stroke="${INK}" stroke-width="4"/>`,
    shoulders: { l: [92, 184], r: [148, 184] },
    arm: { ink: 13, fill: 7, color: BLUE, hand: YEL, handR: 11, wing: false },
  },
};

/* ------------------------------------------------------------------ poses */
// arms: rest | gesture | point | up | belly | chin | thumb | palm | hip
// eyes: open (scale s, look dx/dy, pupil scale ps) | happy | shut ; brows: dy (negative = up), tilt (+ = inner end up)
const POSES = {
  neutral:      { tilt: 0,  look: [0, 1],   brows: { l: [0, 0], r: [0, 0] },     mouth: { closed: "smile", open: "talk", show: "closed" }, arms: { l: "rest", r: "rest" } },
  talking:      { tilt: -2, look: [3, 0],   brows: { l: [-5, 0], r: [-3, -4] },  mouth: { closed: "smile", open: "talk", show: "open" },   arms: { l: "rest", r: "gesture" } },
  "point-left": { tilt: -4, look: [-9, 0],  brows: { l: [-6, -4], r: [-2, 2] },  mouth: { closed: "grin", open: "talk", show: "open" },    arms: { l: "point", r: "rest" } },
  "point-right":{ tilt: 4,  look: [9, 0],   brows: { l: [-2, 2], r: [-6, -4] },  mouth: { closed: "grin", open: "talk", show: "open" },    arms: { l: "rest", r: "point" } },
  shocked:      { tilt: 0,  look: [0, 0], eye: { s: 1.18, ps: 0.55 }, brows: { l: [-14, 8], r: [-14, 8] }, mouth: { closed: "flat", open: "o", show: "open" }, arms: { l: "up", r: "up" } },
  laughing:     { tilt: -6, eyes: "happy",  brows: { l: [-7, 4], r: [-7, 4] },   mouth: { closed: "grin", open: "laugh", show: "open" },  arms: { l: "belly", r: "belly" } },
  thinking:     { tilt: 5,  look: [-7, -9], brows: { l: [-10, -6], r: [2, -10] }, mouth: { closed: "hmm", open: "small", show: "closed" }, arms: { l: "rest", r: "chin" } },
  "thumbs-up":  { tilt: -3, look: [2, 0], eyeR: "happy", brows: { l: [-6, 0], r: [-4, 0] }, mouth: { closed: "grin", open: "laugh", show: "closed" }, arms: { l: "hip", r: "thumb" } },
  facepalm:     { tilt: 7,  eyes: "shut",   brows: { l: [2, 10], r: [2, 10] },   mouth: { closed: "wobble", open: "small", show: "closed" }, arms: { l: "rest", r: "palm" } },
};
const POSE_ORDER = Object.keys(POSES);

/* ------------------------------------------------------------------ parts */
function eye(c, side, P) {
  const E = c.eyes;
  const [x, y] = E[side];
  const state = (side === "r" && P.eyeR) || P.eyes || "open";
  const s = P.eye?.s || 1, ps = P.eye?.ps || 1;
  const id = `eye-${side}`, pid = `pupil-${side}`;
  const line = E.line ? ` stroke="${E.line}" stroke-width="${E.lineW}"` : "";
  if (state === "happy") {
    const r = E.r0, col = E.arc || INK;
    return `<g id="${id}" data-pivot="${x} ${y}" data-state="happy">
      <path d="M${x - r * 0.78} ${y + 6} Q${x} ${y - r * 0.95} ${x + r * 0.78} ${y + 6}" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round"/>
      <g id="${pid}" visibility="hidden"><circle cx="${x}" cy="${y}" r="${E.pupil}" fill="${INK}"/></g></g>`;
  }
  if (state === "shut") {
    const r = E.r0, col = E.arc || INK;
    return `<g id="${id}" data-pivot="${x} ${y}" data-state="shut">
      <path d="M${x - r * 0.8} ${y + 2} Q${x} ${y + r * 0.5} ${x + r * 0.8} ${y + 2}" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round"/>
      <g id="${pid}" visibility="hidden"><circle cx="${x}" cy="${y}" r="${E.pupil}" fill="${INK}"/></g></g>`;
  }
  const rx = E.r0 * s, ry = E.r0 * s * 1.1;
  const [lx, ly] = P.look || [0, 0];
  const pr = E.pupil * ps;
  const px = x + lx, py = y + ly;
  return `<g id="${id}" data-pivot="${x} ${y}" data-state="open">
    <ellipse cx="${x}" cy="${y}" rx="${f(rx)}" ry="${f(ry)}" fill="${E.white}"${line}/>
    <g id="${pid}" data-look="${lx} ${ly}"><circle cx="${px}" cy="${py}" r="${f(pr)}" fill="${INK}"/><circle cx="${f(px + pr * 0.38)}" cy="${f(py - pr * 0.4)}" r="${f(Math.max(2.4, pr * 0.32))}" fill="${WHITE}"/></g></g>`;
}

function brow(c, side, P) {
  const B = c.brows, [ex] = c.eyes[side];
  const [dy, tilt] = P.brows[side];
  const y = B.y + dy + (P.eye?.s ? -4 : 0);
  const half = B.len / 2;
  // inner end up: screen-left brow's inner end is its right end
  const ang = side === "l" ? -tilt : tilt;
  return `<g id="brow-${side}" data-pivot="${ex} ${y}"><path d="M${ex - half} ${y + 2} Q${ex} ${y - 4} ${ex + half} ${y + 2}" transform="rotate(${ang} ${ex} ${y})" fill="none" stroke="${B.color}" stroke-width="${B.w}" stroke-linecap="round"/></g>`;
}

function mouthShape(c, kind, open) {
  const M = c.mouth, x = M.x, y = M.y, ink = M.ink;
  if (M.beak) return beak(c, kind, open);
  const st = `fill="none" stroke="${ink}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"`;
  const fillOpen = (d, extra = "") => M.screen
    ? `<path d="${d}" fill="${M.inner}"/>${extra}`
    : `<path d="${d}" fill="${M.inner}" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/>${extra}`;
  switch (kind) {
    case "smile": return `<path d="M${x - 17} ${y - 3} Q${x} ${y + 12} ${x + 17} ${y - 3}" ${st}/>`;
    case "grin": return `<path d="M${x - 24} ${y - 6} Q${x} ${y + 18} ${x + 24} ${y - 6}" ${st}/>`;
    case "flat": return `<path d="M${x - 9} ${y + 2} H${x + 9}" ${st}/>`;
    case "hmm": return `<path d="M${x - 6} ${y + 4} Q${x + 6} ${y} ${x + 18} ${y - 3}" ${st}/>`;
    case "wobble": return `<path d="M${x - 18} ${y + 4} q4.5 -6 9 0 t9 0 t9 0 t9 0" ${st}/>`;
    case "talk": return fillOpen(`M${x - 17} ${y - 5} H${x + 17} Q${x + 17} ${y + 18} ${x} ${y + 18} Q${x - 17} ${y + 18} ${x - 17} ${y - 5} Z`,
      M.tongue ? `<path d="M${x - 9} ${y + 13} Q${x} ${y + 5} ${x + 9} ${y + 13} Q${x} ${y + 17} ${x - 9} ${y + 13} Z" fill="${M.tongue}"/>` : "");
    case "laugh": return fillOpen(`M${x - 26} ${y - 8} H${x + 26} Q${x + 24} ${y + 26} ${x} ${y + 26} Q${x - 24} ${y + 26} ${x - 26} ${y - 8} Z`,
      M.tongue ? `<path d="M${x - 13} ${y + 19} Q${x} ${y + 7} ${x + 13} ${y + 19} Q${x} ${y + 25} ${x - 13} ${y + 19} Z" fill="${M.tongue}"/>` : "");
    case "o": return M.screen ? `<ellipse cx="${x}" cy="${y + 4}" rx="10" ry="13" fill="none" stroke="${ink}" stroke-width="6"/>`
      : `<ellipse cx="${x}" cy="${y + 4}" rx="11" ry="14" fill="${M.inner}" stroke="${ink}" stroke-width="5"/>`;
    case "small": return fillOpen(`M${x - 8} ${y} H${x + 8} Q${x + 8} ${y + 10} ${x} ${y + 10} Q${x - 8} ${y + 10} ${x - 8} ${y} Z`);
  }
  throw new Error("mouth " + kind);
}

function beak(c, kind, open) {
  const x = c.mouth.x, y = c.mouth.y - 6;
  const up = `<path d="M${x - 13} ${y - 4} Q${x} ${y - 10} ${x + 13} ${y - 4} L${x} ${y + 12} Z" fill="${AMB}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
  if (!open) {
    if (kind === "wobble" || kind === "flat") return `<path d="M${x - 13} ${y - 2} Q${x} ${y - 8} ${x + 13} ${y - 2} L${x} ${y + 8} Z" fill="${AMB}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
    if (kind === "hmm") return `<g transform="rotate(10 ${x} ${y})">${up}</g>`;
    return up; // smile / grin: closed beak (the face carries the smile)
  }
  const gap = { talk: 12, laugh: 20, o: 18, small: 7 }[kind] ?? 12;
  const wide = kind === "laugh" ? 4 : 0;
  return `<path d="M${x - 14 - wide} ${y - 4} Q${x} ${y - 10} ${x + 14 + wide} ${y - 4} L${x} ${y + 8} Z" fill="${AMB}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M${x - 11} ${y + gap - 2} Q${x} ${y + gap - 6} ${x + 11} ${y + gap - 2} L${x} ${y + gap + 8} Z" fill="${AMB}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M${x - 8} ${y + 6} L${x + 8} ${y + 6} L${x + 6} ${y + gap - 2} L${x - 6} ${y + gap - 2} Z" fill="#3a1a1f"/>`;
}

function mouth(c, P) {
  const m = P.mouth;
  const closed = mouthShape(c, m.closed, false), open = mouthShape(c, m.open, true);
  return `<g id="mouth" data-pivot="${c.mouth.x} ${c.mouth.y}" data-closed="${m.closed}" data-open="${m.open}">
    <g id="mouth-closed"${m.show === "closed" ? "" : ` visibility="hidden"`}>${closed}</g>
    <g id="mouth-open"${m.show === "open" ? "" : ` visibility="hidden"`}>${open}</g></g>`;
}

/** arm target (hand centre) and elbow for a pose, for the screen-RIGHT arm; mirrored for the left */
function armGeom(c, kind, side) {
  const [sx, sy] = c.shoulders[side];
  const m = side === "r" ? 1 : -1;
  const E = c.eyes;
  const tiltSide = side;
  switch (kind) {
    case "rest": return { e: [sx + m * 18, sy + 22], h: [sx + m * 16, sy + 46], hand: "fist" };
    case "hip": return { e: [sx + m * 30, sy + 8], h: [sx + m * 6, sy + 30], hand: "fist" };
    case "gesture": return { e: [sx + m * 32, sy + 12], h: [sx + m * 46, sy - 18], hand: "open" };
    case "point": return { e: [sx + m * 34, sy - 6], h: [sx + m * 56, sy - 24], hand: "point" };
    case "up": return { e: [sx + m * 36, sy - 6], h: [sx + m * 58, sy - 44], hand: "open" };
    case "belly": return { e: [sx + m * 22, sy + 26], h: [120 + m * 6, sy + 36], hand: "fist" };
    case "chin": return { e: [sx + m * 34, sy + 4], h: [c.mouth.x + m * 22, c.mouth.y + 24], hand: "fist" };
    case "thumb": return { e: [sx + m * 40, sy + 4], h: [sx + m * 52, sy - 34], hand: "thumb" };
    case "palm": { const [ex, ey] = E[tiltSide]; return { e: [sx + m * 44, sy - 8], h: [ex - m * 4, ey - 2], hand: "palm" }; }
  }
  throw new Error("arm " + kind);
}

function arm(c, side, kind) {
  const A = c.arm, [sx, sy] = c.shoulders[side];
  const g = armGeom(c, kind, side);
  const [ex, ey] = g.e, [hx, hy] = g.h;
  const d = `M${sx} ${sy} Q${ex} ${ey} ${hx} ${hy}`;
  const m = side === "r" ? 1 : -1;
  const ang = Math.atan2(hy - ey, hx - ex);
  const r = A.handR;
  let hand = "";
  const hs = `fill="${A.hand}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"`;
  if (g.hand === "fist") hand = A.wing
    ? `<ellipse cx="${hx}" cy="${hy}" rx="${r * 1.25}" ry="${r * 0.85}" transform="rotate(${f((ang * 180) / Math.PI)} ${hx} ${hy})" ${hs}/>`
    : `<circle cx="${hx}" cy="${hy}" r="${r}" ${hs}/>`;
  if (g.hand === "open") {
    // three short fingers fanned out along the arm direction, then the palm
    const fingers = [-0.6, 0, 0.6].map((da) => {
      const a = ang + da, fx = hx + Math.cos(a) * r * 1.35, fy = hy + Math.sin(a) * r * 1.35;
      return `<path d="M${f(hx)} ${f(hy)} L${f(fx)} ${f(fy)}" stroke="${INK}" stroke-width="${A.wing ? 13 : 11}" stroke-linecap="round"/><path d="M${f(hx)} ${f(hy)} L${f(fx)} ${f(fy)}" stroke="${A.hand}" stroke-width="${A.wing ? 6 : 5}" stroke-linecap="round"/>`;
    }).join("");
    hand = fingers + `<circle cx="${hx}" cy="${hy}" r="${r}" ${hs}/>`;
  }
  if (g.hand === "point") {
    const fx = hx + Math.cos(ang) * (r + 15), fy = hy + Math.sin(ang) * (r + 15);
    hand = `<path d="M${f(hx)} ${f(hy)} L${f(fx)} ${f(fy)}" stroke="${INK}" stroke-width="12" stroke-linecap="round"/><path d="M${f(hx)} ${f(hy)} L${f(fx)} ${f(fy)}" stroke="${A.hand}" stroke-width="5.5" stroke-linecap="round"/><circle cx="${hx}" cy="${hy}" r="${r}" ${hs}/>`;
  }
  if (g.hand === "thumb") {
    hand = `<path d="M${hx} ${hy - 4} L${hx} ${hy - r - 13}" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M${hx} ${hy - 4} L${hx} ${hy - r - 13}" stroke="${A.hand}" stroke-width="6" stroke-linecap="round"/>
      <rect x="${hx - r - 1}" y="${hy - r + 1}" width="${2 * r + 2}" height="${2 * r}" rx="${r * 0.8}" ${hs}/>
      <path d="M${hx - r + 3} ${hy - 1} h${2 * r - 7} M${hx - r + 3} ${hy + 5} h${2 * r - 7}" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`;
  }
  if (g.hand === "palm") {
    // a flat hand over the face, fingers up towards the forehead
    const pw = r * 3.1, ph = r * 3.5;
    hand = `<g transform="rotate(${m * -14} ${hx} ${hy})">
      <rect x="${hx - pw / 2}" y="${hy - ph / 2}" width="${pw}" height="${ph}" rx="${pw * 0.42}" ${hs}/>
      <path d="M${hx - pw / 6} ${hy - ph / 2 + 4} v${ph * 0.42} M${hx + pw / 6} ${hy - ph / 2 + 4} v${ph * 0.42}" stroke="${INK}" stroke-width="3" stroke-linecap="round"/></g>`;
  }
  return `<g id="arm-${side}" data-pivot="${sx} ${sy}" data-pose="${kind}">
    <path d="${d}" fill="none" stroke="${INK}" stroke-width="${A.ink}" stroke-linecap="round"/>
    <path d="${d}" fill="none" stroke="${A.color}" stroke-width="${A.fill}" stroke-linecap="round"/>
    ${hand}</g>`;
}

function render(key, pose) {
  const c = CONCEPTS[key], P = POSES[pose];
  const [nx, ny] = c.head.neck;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" data-concept="${key}" data-pose="${pose}">
  <title>${c.name}: ${pose}</title>
  <g id="character">
    <g id="body">${c.body()}</g>
    <g id="head" data-pivot="${nx} ${ny}" transform="rotate(${P.tilt} ${nx} ${ny})">
      <g id="head-shape">${c.head.shape()}</g>
      ${eye(c, "l", P)}
      ${eye(c, "r", P)}
      ${brow(c, "l", P)}
      ${brow(c, "r", P)}
      ${mouth(c, P)}
    </g>
    ${arm(c, "l", P.arms.l)}
    ${arm(c, "r", P.arms.r)}
  </g>
</svg>
`;
}

/* ------------------------------------------------------------------ write files + sheet */
for (const key of Object.keys(CONCEPTS)) {
  const dir = path.join(HERE, key);
  fs.mkdirSync(dir, { recursive: true });
  for (const pose of POSE_ORDER) fs.writeFileSync(path.join(dir, `${pose}.svg`), render(key, pose));
}

const LETTER = { bubble: "A", owl: "B", bot: "C" };
const sections = Object.entries(CONCEPTS).map(([key, c]) => `
  <section>
    <header><span class="tag">${LETTER[key]}</span><h2>${c.name} <small>· ${c.tagline}</small></h2><p>${c.personality}</p></header>
    <div class="row">
      <div class="poses">${POSE_ORDER.map((p) => `<figure><img src="${key}/${p}.svg" width="180" height="195" alt=""><figcaption>${p}</figcaption></figure>`).join("")}</div>
      <div class="sizes">
        <div class="tile light"><img src="${key}/neutral.svg" style="height:128px" alt=""><img src="${key}/neutral.svg" style="height:64px" alt=""><span>128 px · 64 px</span></div>
        <div class="tile dark"><img src="${key}/neutral.svg" style="height:128px" alt=""><img src="${key}/neutral.svg" style="height:64px" alt=""><span>128 px · 64 px</span></div>
      </div>
    </div>
  </section>`).join("");

const SHEET_W = 2000, SHEET_H = 1440;
fs.writeFileSync(path.join(HERE, "sheet.html"), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Mascot sketches</title>
<style>
  :root { --ink:#1b1916; --muted:#6f6b66; --line:#e5e2de; --bg:#faf9f7; }
  * { box-sizing: border-box; }
  html, body { margin: 0; background: var(--bg); color: var(--ink); font: 15px/1.35 system-ui, "Segoe UI", Roboto, sans-serif; }
  body { width: ${SHEET_W}px; padding: 22px 28px; }
  h1 { font-size: 26px; margin: 0 0 2px; } .sub { color: var(--muted); margin: 0 0 12px; }
  section { border-top: 2px solid var(--line); padding: 10px 0 6px; }
  header { display: flex; align-items: baseline; gap: 12px; }
  header h2 { margin: 0; font-size: 22px; white-space: nowrap; } header small { font-weight: 500; color: var(--muted); font-size: 16px; }
  header p { margin: 0; color: var(--ink); }
  .tag { background: #2f62e6; color: #fff; font-weight: 800; border-radius: 8px; padding: 2px 10px; font-size: 18px; }
  .row { display: flex; gap: 18px; align-items: center; margin-top: 4px; }
  .poses { display: grid; grid-template-columns: repeat(9, 180px); gap: 6px; }
  figure { margin: 0; text-align: center; } figure img { display: block; background: #fff; border-radius: 12px; border: 1px solid var(--line); }
  figcaption { font-size: 13px; color: var(--muted); margin-top: 2px; }
  .sizes { display: flex; flex-direction: column; gap: 8px; }
  .tile { width: 230px; height: 176px; border-radius: 12px; display: flex; align-items: flex-end; justify-content: center; gap: 18px; padding: 14px 10px 30px; position: relative; }
  .tile span { position: absolute; bottom: 7px; left: 0; right: 0; text-align: center; font-size: 12px; }
  .light { background: #ffffff; border: 1px solid var(--line); } .light span { color: var(--muted); }
  .dark { background: #0b0b0d; } .dark span { color: #a19e99; }
</style></head><body>
<h1>The Daily Brief: mascot sketches, pick one</h1>
<p class="sub">Three original characters in the brand palette (blue #2f62e6, yellow #ffd24d / amber #ffb020, ink #1b1916). Each is layered SVG with the same part ids (head, eye-l/r, pupil-l/r, brow-l/r, mouth with open and closed shapes, arm-l/r, body) so the chosen one can be animated on CPU. Right: the neutral pose at 128 px and 64 px on light and dark.</p>
${sections}
</body></html>
`);
console.log(`wrote ${Object.keys(CONCEPTS).length} concepts x ${POSE_ORDER.length} poses + sheet.html (${SHEET_W}x${SHEET_H})`);
