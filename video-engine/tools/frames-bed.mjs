#!/usr/bin/env node
/**
 * A score with two sides. SCREEN: 96 beats a minute, a plucked sixteenth-note machine over a pumping bass, cool and exact. PAPER: the same four chords
 * at half speed on a soft felt piano with warm strings, a little uneven, as if played by hand. The outro lets both play together.
 *
 *   node tools/frames-bed.mjs TIMELINE.json OUT.wav [--levels 0.5,0.8,0,-0.6,…] [--open 12.0-15.5,…]
 *
 * --levels: one number per chapter, 0 quiet … 1 full. A NEGATIVE number is the paper side at that strength; 0 to 0.1 is nearly silent (one low note).
 * --open: the music steps far back while a clip's own sound is heard. Synthesised here, no rights to clear.
 */
import fs from "node:fs";
const [tlFile, out, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf("--" + k); return i >= 0 ? rest[i + 1] : d; };
const tl = JSON.parse(fs.readFileSync(tlFile, "utf8")), SR = 44100, dur = tl.duration, N = Math.ceil((dur + 1) * SR), buf = () => [new Float32Array(N), new Float32Array(N)];
const LV = opt("levels", "").split(",").filter(Boolean).map(Number), OP = opt("open", "").split(",").filter(Boolean).map((x) => x.split("-").map(Number));
if (LV.some(Number.isNaN)) { console.error("--levels wants numbers, one per chapter: 0.5,0.8,-0.6,…"); process.exit(2); }
const secs = Object.entries(tl.blocks).filter(([k]) => /^sec-\d+$/.test(k)).sort((a, b) => a[1].start - b[1].start).map(([, b], i) => ({ t: b.start, v: LV[i] ?? 0.6 }));
const outro = tl.blocks.outro ? tl.blocks.outro.start - 0.4 : dur * 0.88, last = secs.at(-1)?.v ?? 0.6, M = [{ t: 0, v: 0.75 }, ...secs, ...(tl.blocks.recap ? [{ t: tl.blocks.recap.start, v: last < 0 ? -0.6 : 0.6 }] : [])];
const at = (t) => { let k = 0; while (k + 1 < M.length && M[k + 1].t <= t) k++; return k; };
// how loud each side is at a moment, melting over 2.5 s at a chapter change
const side = (t, s) => { const f = (v) => (s > 0 ? Math.max(0, v) : Math.max(0, -v)), k = at(t), p = Math.min(1, (t - M[k].t) / 2.5), a = f(M[Math.max(0, k - 1)].v); let v = a + (f(M[k].v) - a) * p; if (t >= outro) v = Math.max(v * (1 - Math.min(1, (t - outro) / 3)), (s > 0 ? 0.42 : 0.85) * Math.min(1, (t - outro) / 3)); return v; };
const duck = (t) => { let g = 1; for (const [a, b] of OP) { const x = t < a ? (a - t) / 0.8 : t > b ? (t - b) / 1.2 : 0; g = Math.min(g, 0.1 + 0.9 * Math.min(1, Math.max(0, x))); } return g; };
let seed = 41; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296), hz = (m) => 440 * 2 ** ((m - 69) / 12), TAU = Math.PI * 2;
const [L, R] = buf(), [EL, ER] = buf();
const add = (t, len, pan, f, echo = 0) => { const a = Math.floor(t * SR), n = Math.min(N - a, Math.floor(len * SR)), l = Math.cos(((pan + 1) * Math.PI) / 4), r = Math.sin(((pan + 1) * Math.PI) / 4); if (a < 0) return; for (let i = 0; i < n; i++) { const v = f(i / SR, i, n); L[a + i] += v * l; R[a + i] += v * r; if (echo) { EL[a + i] += v * r * echo; ER[a + i] += v * l * echo; } } };
const pluck = (t, m, v, pan, bright) => { const w = TAU * hz(m); add(t, 0.42, pan, (x, i, n) => { let s = 0; for (let h = 1; h <= 7; h++) s += (Math.exp(-x * (5 + h * h * (1.9 - bright))) / h) * Math.sin(w * h * x); return v * s * Math.min(1, i / 60) * Math.min(1, (n - i) / 900); }, 0.5); };
const bass = (t, m, v, len) => { const w = TAU * hz(m); add(t, len, 0, (x, i, n) => v * Math.min(1, x / 0.09) * Math.min(1, (n - i) / 1200) * (Math.sin(w * x) + 0.38 * Math.sin(2 * w * x) * Math.exp(-2 * x) + 0.12 * Math.sin(3 * w * x))); };
const kick = (t, v) => add(t, 0.42, 0, (x, i) => v * Math.min(1, i / 60) * Math.exp(-9 * x) * Math.sin(TAU * (46 * x + 2.6 * (1 - Math.exp(-34 * x)))));
const tick = (t, v, pan) => { let p = 0; add(t, 0.045, pan, (x) => { const n = rnd() * 2 - 1, h = n - p; p = n; return v * h * Math.exp(-95 * x); }); };
const pad = (t, len, m, v, pan, warm) => { for (const d of [-0.003, 0.0005, 0.0028]) { const w = TAU * hz(m) * (1 + d), ph = rnd() * 6; add(t, len + 2, pan + d * 100, (x) => (v / 3) * Math.min(1, x / 1.3) ** 1.4 * Math.min(1, Math.max(0, (len + 2 - x) / 2)) * (Math.sin(w * x + ph) + warm * 0.4 * Math.sin(2 * w * x) + warm * 0.2 * Math.sin(3 * w * x + ph)), 0.25); } };
const felt = (t, m, v, pan) => { const w = TAU * hz(m), k = 1.1 + Math.max(0, m - 60) * 0.045; let lp = 0; add(t, 4.2, pan, (x, i, n) => { lp += 0.06 * (rnd() * 2 - 1 - lp); return v * Math.min(1, i / 180) * Math.min(1, (n - i) / 4000) * (Math.exp(-k * x) * Math.sin(w * x) + 0.34 * Math.exp(-k * 2.1 * x) * Math.sin(2.001 * w * x) + 0.12 * Math.exp(-k * 4 * x) * Math.sin(3.004 * w * x) + 1.5 * lp * Math.exp(-60 * x)); }, 0.55); };
//             Am                    F                     C                     G/B                    and the way home:  F  G  Am  C
const CH = [[33, 57, 60, 64, 71], [29, 57, 60, 65, 72], [36, 55, 60, 64, 71], [35, 55, 59, 62, 69]], HOME = [[29, 57, 60, 65, 69], [31, 55, 59, 62, 71], [33, 57, 60, 64, 72], [36, 55, 60, 64, 67]];
const BT = 60 / 96, BAR = BT * 4, bars = Math.ceil((dur - 0.6) / BAR), turn = Math.floor(outro / BAR), ARP = [1, 3, 2, 4, 3, 1, 4, 2, 3, 2, 1, 4, 2, 3, 4, 3], TUNE = [[76, 0], [74, 1.5], [72, 2], [79, 0.5], [76, 2], [71, 0], [72, 1], [74, 2.5]];
for (let k = 0; k < bars; k++) {
  const t = k * BAR + 0.05, end = k >= bars - 2, c = end ? HOME[3] : k >= turn ? HOME[(k - turn) % 4] : CH[k % 4], sc = side(t + 0.1, 1), pa = side(t + 0.1, -1), len = Math.min(BAR, dur - t), all = Math.max(sc, pa);
  bass(t, c[0], 0.05 + 0.03 * all, len); // the one low note that never leaves
  if (sc > 0.12 && !end) {
    for (let j = 0; j < 8; j++) if (j !== 0 || sc > 0.5) bass(t + j * BT * 0.5, c[0] + (j % 2 ? 12 : 0), 0.085 * sc, BT * 0.46);
    for (let j = 0; j < 16; j++) { const s = side(t + (j * BT) / 4, 1); if (s > 0.12 && (s > 0.45 || j % 2 === 0)) pluck(t + (j * BT) / 4, c[ARP[j]] + (j % 8 === 7 ? 12 : 0), 0.05 * s * (j % 4 ? 0.72 : 1), Math.sin(j * 1.9 + k) * 0.6, 0.55 + 0.6 * s); if (s > 0.3) tick(t + (j * BT) / 4, 0.05 * s * (j % 4 === 2 ? 1 : 0.4), j % 2 ? 0.4 : -0.4); }
    if (sc > 0.55) for (let j = 0; j < 4; j++) kick(t + j * BT, 0.24 * sc); else kick(t, 0.16 * sc);
    pad(t, len, c[1], 0.035 * sc, -0.5, 0.7); pad(t, len, c[3], 0.032 * sc, 0.5, 0.7);
  }
  if (pa > 0.12) {
    pad(t, len, c[1], 0.05 * pa, -0.4, 0.5); pad(t, len, c[2], 0.046 * pa, 0.4, 0.5); pad(t, len, c[3] + 12, 0.02 * pa, 0.1, 0.3);
    if (!end) { [[c[0] + 12, 0], [c[1], 1], [c[2], 1.5], [c[3], 2], [c[2], 3]].forEach(([m, b], i) => felt(t + b * BT + rnd() * 0.022, m, (i ? 0.075 : 0.1) * pa * (0.85 + rnd() * 0.3), (i - 2) * 0.16)); if (k % 2 === 0 || k >= turn) { const [m, b] = TUNE[(k >> 1) % TUNE.length], near = c.slice(1).flatMap((n) => [n, n + 12, n + 24]).reduce((a, n) => (Math.abs(n - m) < Math.abs(a - m) ? n : a)); felt(t + b * BT + rnd() * 0.03, near, 0.11 * pa, 0.25); } }
  }
  if (k === bars - 2) [48, 55, 60, 64, 67, 72, 79].forEach((m, i) => felt(t + i * 0.2, m, 0.09, (i - 3) / 5));
}
for (const [d, g, x] of [[BT * 0.75, 0.36, 1], [BT * 1.5, 0.24, 0], [BT * 2.25, 0.15, 1], [BT * 3, 0.09, 0]]) { const n = Math.floor(d * SR), k = 0.36 - d * 0.1; let a = 0, b = 0; for (let i = n; i < N; i++) { a += k * (EL[i - n] - a); b += k * (ER[i - n] - b); L[i] += g * (x ? b : a); R[i] += g * (x ? a : b); } }
for (const [B, ds] of [[L, [0.029, 0.061, 0.107, 0.171]], [R, [0.033, 0.071, 0.097, 0.183]]]) { const n = ds.map((d) => Math.floor(d * SR)); let lp = 0; for (let i = n[3]; i < N; i++) { lp += 0.25 * (0.15 * (B[i - n[0]] + B[i - n[1]] + B[i - n[2]] + B[i - n[3]]) - lp); B[i] += lp; } }
let g = 1; for (let i = 0; i < N; i++) { if (i % 64 === 0) g = duck(i / SR); L[i] *= g; R[i] *= g; }
let pk = 0; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
const o = Buffer.alloc(44 + N * 4); o.write("RIFF", 0); o.writeUInt32LE(36 + N * 4, 4); o.write("WAVEfmt ", 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(2, 22); o.writeUInt32LE(SR, 24); o.writeUInt32LE(SR * 4, 28); o.writeUInt16LE(4, 32); o.writeUInt16LE(16, 34); o.write("data", 36); o.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { const t = i / SR, f = Math.min(1, t / 0.6) * Math.min(1, Math.max(0, (dur - t) / 2)), c = (x) => Math.max(-32767, Math.min(32767, Math.round((x / pk) * 0.8 * f * 32767))); o.writeInt16LE(c(L[i]), 44 + i * 4); o.writeInt16LE(c(R[i]), 46 + i * 4); }
fs.writeFileSync(out, o); console.log(out, dur.toFixed(1) + "s", "peak", pk.toFixed(2), "both sides from", outro.toFixed(1));
