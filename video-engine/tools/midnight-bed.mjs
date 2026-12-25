#!/usr/bin/env node
/**
 * A New Year score around the old tune of "Auld Lang Syne" (traditional, no rights to clear): music box and felt piano over warm strings,
 * a soft clock pulse, and the tune itself at the start, between the chapters and in full at the end. Synthesised here.
 *
 *   node tools/midnight-bed.mjs TIMELINE.json OUT.wav [--levels 0.4,0.6,…] [--open 12.0-15.5,40.2-44.0] [--tune 0.6]
 *
 * --levels: one number (0 quiet … 1 full) per chapter. --open: the music steps far back while a clip's own sound is heard.
 */
import fs from "node:fs";
const [tlFile, out, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf("--" + k); return i >= 0 ? rest[i + 1] : d; };
const tl = JSON.parse(fs.readFileSync(tlFile, "utf8")), SR = 44100, dur = tl.duration, N = Math.ceil((dur + 1) * SR), L = new Float32Array(N), R = new Float32Array(N);
const LV = opt("levels", "").split(",").filter(Boolean).map(Number), OP = opt("open", "").split(",").filter(Boolean).map((x) => x.split("-").map(Number));
if (LV.some(Number.isNaN)) { console.error("--levels wants numbers, one per chapter: 0.4,0.7,…"); process.exit(2); }
const secs = Object.entries(tl.blocks).filter(([k]) => /^sec-\d+$/.test(k)).sort((a, b) => a[1].start - b[1].start).map(([, b], i) => ({ t: b.start, v: LV[i] ?? 0.55 }));
const endB = tl.blocks.recap || tl.blocks.outro, tEnd = endB ? endB.start : dur * 0.82, marks = [{ t: 0, v: 0.6 }, ...secs, { t: tEnd, v: 0.85 }];
const level = (t) => { let k = 0; while (k + 1 < marks.length && marks[k + 1].t <= t) k++; const a = marks[Math.max(0, k - 1)].v, p = Math.min(1, (t - marks[k].t) / 4); return a + (marks[k].v - a) * p; };
// how far the music steps back for a clip's own sound: 1 = all of it, slow in and out
const duck = (t) => { let g = 1; for (const [a, b] of OP) { const x = t < a ? (a - t) / 0.7 : t > b ? (t - b) / 1.1 : 0; g = Math.min(g, 0.14 + 0.86 * Math.min(1, Math.max(0, x))); } return g; };
let seed = 41; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296), hz = (m) => 440 * 2 ** ((m - 69) / 12);
const add = (t, len, pan, f) => { const a = Math.floor(t * SR), n = Math.min(N - a, Math.floor(len * SR)), l = Math.cos(((pan + 1) * Math.PI) / 4), r = Math.sin(((pan + 1) * Math.PI) / 4); if (a < 0) return; for (let i = 0; i < n; i++) { const v = f(i / SR, i, n); L[a + i] += v * l; R[a + i] += v * r; } };
const box = (t, m, v) => { const w = 2 * Math.PI * hz(m); add(t, 2.8, (m - 78) / 40, (x, i, n) => v * Math.min(1, i / 60) * Math.min(1, (n - i) / 1200) * (Math.exp(-2.1 * x) * Math.sin(w * x) + 0.22 * Math.exp(-6 * x) * Math.sin(3.01 * w * x) + 0.1 * Math.exp(-11 * x) * Math.sin(6.2 * w * x))); };
const piano = (t, m, v) => { const w = 2 * Math.PI * hz(m); add(t, 4.0, (m - 64) / 44, (x, i, n) => v * Math.min(1, i / 220) * Math.min(1, (n - i) / 1500) * (Math.exp(-1.2 * x) * Math.sin(w * x) + 0.38 * Math.exp(-2.1 * x) * Math.sin(2.001 * w * x) + 0.14 * Math.exp(-3.6 * x) * Math.sin(3.004 * w * x))); };
const strings = (t, len, m, v, pan) => { for (const d of [-0.0021, 0.0004, 0.0025]) { const w = 2 * Math.PI * hz(m) * (1 + d), ph = rnd() * 6; add(t, len + 2, pan + d * 90, (x) => { const e = Math.min(1, x / 1.7) * Math.min(1, Math.max(0, (len + 2 - x) / 2)), vb = 0.3 * Math.sin(2 * Math.PI * 4.4 * x + ph) * Math.min(1, x / 2); return (v / 3) * e * (Math.sin(w * x + ph + vb) + 0.4 * Math.sin(2 * w * x + vb) + 0.18 * Math.sin(3 * w * x) + 0.06 * Math.sin(4 * w * x)); }); } };
const tick = (t, v, hi) => { const w = 2 * Math.PI * (hi ? 1900 : 1450); add(t, 0.09, hi ? 0.25 : -0.25, (x) => v * Math.exp(-70 * x) * Math.sin(w * x)); };
const sub = (t, m, v) => { const w = 2 * Math.PI * hz(m); add(t, 1.6, 0, (x, i) => v * Math.min(1, i / 400) * Math.exp(-2.2 * x) * Math.sin(w * x)); };
// Auld Lang Syne in F: [bar-beat, length, note]. Four bars a line, verse then chorus; chords per bar
const Q = 0.86, BAR = 4 * Q, V = [
  [[0, 1.5, 65], [1.5, 0.5, 65], [2, 1, 65], [3, 1, 69]], [[0, 1.5, 67], [1.5, 0.5, 65], [2, 1, 67], [3, 1, 69]], [[0, 1.5, 65], [1.5, 0.5, 65], [2, 1, 69], [3, 1, 72]], [[0, 3, 74], [3, 1, 74]],
  [[0, 1.5, 72], [1.5, 0.5, 69], [2, 1, 69], [3, 1, 65]], [[0, 1.5, 67], [1.5, 0.5, 65], [2, 1, 67], [3, 1, 69]], [[0, 1.5, 65], [1.5, 0.5, 62], [2, 1, 62], [3, 1, 60]], [[0, 3, 65]]];
const CH = [[41, 53, 60, 65, 69], [36, 52, 58, 60, 67], [41, 53, 60, 65, 69], [46, 53, 58, 62, 65], [41, 53, 60, 65, 69], [36, 52, 58, 60, 67], [38, 53, 57, 62, 65], [41, 53, 60, 65, 69]];
const last = Math.floor((dur - 4.2) / BAR), tuneFrom = Math.max(0, last - 7 - (Math.max(0, Math.floor((dur - tEnd) / BAR) - 8) > 7 ? 8 : 0)), chap = new Set(secs.map((s) => Math.round(s.t / BAR)));
for (let k = 0; k <= last; k++) {
  const t = 0.12 + k * BAR, c = CH[(k - tuneFrom + 800) % 8], q = level(t), full = k >= tuneFrom, end = k === last;
  strings(t, BAR, c[1], 0.05 * (0.6 + 0.5 * q), -0.35); strings(t, BAR, c[2], 0.045 * (0.6 + 0.5 * q), 0.1); strings(t, BAR, c[3], 0.045 * (0.5 + 0.6 * q), 0.38); if (q > 0.6 || full) strings(t, BAR, c[4] + 12, 0.032 * q, 0.5);
  sub(t, c[0], 0.12 * (0.5 + 0.5 * q)); if (q > 0.5) sub(t + 2 * Q, c[0], 0.07 * q);
  if (end) { [c[1], c[2], c[3], c[4], c[2] + 12, c[3] + 12, c[4] + 12].forEach((m, i) => box(t + i * 0.19, m + 12, 0.075)); break; }
  // the clock: quiet, always there, so midnight keeps moving
  for (let j = 0; j < 4; j++) tick(t + j * Q, 0.016 * (0.7 + 0.5 * q), j % 2 === 0);
  const arp = [1, 3, 2, 4, 3, 2, 4, 3]; arp.forEach((s, j) => { if (q < 0.45 && j % 2) return; piano(t + (j * Q) / 2 + (rnd() - 0.5) * 0.016, c[s] + (j % 4 === 3 ? 12 : 0), (j ? 0.05 : 0.075) * (0.5 + 0.6 * q) * (full ? 0.75 : 1) * (0.85 + rnd() * 0.3)); });
  if (full) for (const [b, , m] of V[(k - tuneFrom) % 8]) { box(t + b * Q, m + 12, 0.1); piano(t + b * Q + 0.01, m, 0.07); }
  else if (k < 4) for (const [b, , m] of V[k]) box(t + b * Q, m + 12, 0.075); // the first line of the tune opens the film
  else if (chap.has(k)) { const [a, b] = [V[(k * 3) % 8], c]; a.slice(0, 3).forEach(([x, , m]) => box(t + x * Q, [b[3], b[4], b[2] + 12].reduce((p, n) => (Math.abs(n - m) < Math.abs(p - m) ? n : p)) + 12, 0.055)); }
}
for (const [B, d1, d2] of [[L, 0.089, 0.163], [R, 0.101, 0.147]]) { const a = Math.floor(d1 * SR), b = Math.floor(d2 * SR); let lp = 0; for (let i = b; i < N; i++) { lp += 0.25 * (0.22 * B[i - a] + 0.18 * B[i - b] - lp); B[i] += lp; } }
let g = 1; for (let i = 0; i < N; i++) { if (i % 64 === 0) g = duck(i / SR); L[i] *= g; R[i] *= g; }
let pk = 0; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
const o = Buffer.alloc(44 + N * 4); o.write("RIFF", 0); o.writeUInt32LE(36 + N * 4, 4); o.write("WAVEfmt ", 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(2, 22); o.writeUInt32LE(SR, 24); o.writeUInt32LE(SR * 4, 28); o.writeUInt16LE(4, 32); o.writeUInt16LE(16, 34); o.write("data", 36); o.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { const t = i / SR, f = Math.min(1, t / 0.8) * Math.min(1, Math.max(0, (dur - t) / 1.8)), c = (x) => Math.max(-32767, Math.min(32767, Math.round((x / pk) * 0.8 * f * 32767))); o.writeInt16LE(c(L[i]), 44 + i * 4); o.writeInt16LE(c(R[i]), 46 + i * 4); }
fs.writeFileSync(out, o); console.log(out, dur.toFixed(1) + "s", "peak", pk.toFixed(2), "tune from", (0.12 + tuneFrom * BAR).toFixed(1));
