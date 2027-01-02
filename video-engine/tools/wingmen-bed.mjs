#!/usr/bin/env node
/**
 * A score for two friends in the sky. Two horns, one for each pilot: in danger they call one after the other over racing strings and a
 * soft field drum (D minor); when the friends are together they play the same tune at the same time, in harmony (D major).
 * Synthesised here, so there is no licence to clear.
 *
 *   node tools/wingmen-bed.mjs TIMELINE.json OUT.wav [--levels 0.5,0.8,-0.6,…] [--open 12.0-15.5,…]
 *
 * --levels: one number per chapter, the outro last, 0 quiet … 1 full. A NEGATIVE number is the "together" side at that strength.
 * --open: the music steps far back while a clip's own sound is heard.
 */
import fs from "node:fs";
const [tlFile, out, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf("--" + k); return i >= 0 ? rest[i + 1] : d; };
const tl = JSON.parse(fs.readFileSync(tlFile, "utf8")), SR = 44100, dur = tl.duration, N = Math.ceil((dur + 1) * SR), L = new Float32Array(N), R = new Float32Array(N), TAU = Math.PI * 2;
const LV = opt("levels", "").split(",").filter(Boolean).map(Number), open = opt("open", "").split(",").filter(Boolean).map((x) => x.split("-").map(Number));
const secs = Object.entries(tl.blocks).filter(([k]) => /^(sec-\d+|outro)$/.test(k)).sort((a, b) => a[1].start - b[1].start).map(([, b], i) => ({ t: b.start, v: LV[i] ?? 0.7 })), marks = [{ t: 0, v: 0.6 }, ...secs];
const level = (t) => { let k = 0; while (k + 1 < marks.length && marks[k + 1].t <= t) k++; return marks[k].v; };
let seed = 23; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296), hz = (m) => 440 * 2 ** ((m - 69) / 12);
const add = (t, len, pan, f) => { const a = Math.floor(t * SR), n = Math.min(N - a, Math.floor(len * SR)), l = Math.cos(((pan + 1) * Math.PI) / 4), r = Math.sin(((pan + 1) * Math.PI) / 4); if (a < 0) return; for (let i = 0; i < n; i++) { const v = f(i / SR, i, n); L[a + i] += v * l; R[a + i] += v * r; } };
const env = (x, len, a, z) => Math.min(1, x / a) * Math.min(1, Math.max(0, len - x) / z);
/** a horn: soft at first, brighter as it swells, a slow shake at the end of long notes */
const horn = (t, len, m, v, pan) => { const w = TAU * hz(m), P = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => [k, 1 / k ** 1.05, rnd() * TAU]); let ph = 0; add(t, len, pan, (x) => { const e = env(x, len, 0.11, 0.28), b = 0.25 + 0.75 * e * Math.min(1, 0.45 + x * 0.9); ph += (w * (1 + 0.0028 * Math.sin(TAU * 4.6 * x) * Math.min(1, Math.max(0, x - 0.5) * 1.6))) / SR; let s = 0; for (const [k, g, p] of P) s += g * b ** (k - 1) * Math.sin(k * ph + p * 0.15); return v * e * s; }); };
/** bowed strings held for a whole bar, three players a little apart */
const pad = (t, len, m, v, pan) => { for (const [d, o] of [[-0.06, -0.25], [0, 0], [0.055, 0.25]]) { let ph = rnd(), y = 0, z = 0; const w = hz(m + d) / SR; add(t, len, Math.max(-1, Math.min(1, pan + o)), (x) => { ph += w; const s = (ph % 1) * 2 - 1; y += 0.085 * (s - y); z += 0.14 * (y - z); return v * z * env(x, len, 0.5, 0.6); }); } };
const str = (t, m, v, pan) => { let ph = rnd(), q = rnd(), y = 0; const w = hz(m) / SR, w2 = hz(m + 0.07) / SR; add(t, 0.24, pan, (x, i, n) => { ph += w; q += w2; y += 0.2 * ((ph % 1) + (q % 1) - 1 - y); return v * y * Math.min(1, i / 160) * Math.exp(-8 * x) * Math.min(1, (n - i) / 500); }); };
const drum = (t, v, f = 48, pan = 0) => { let p = 0; add(t, 1.1, pan, (x) => { p += 0.1 * (rnd() * 2 - 1 - p); return v * (Math.min(1, x * 600) * Math.exp(-4.4 * x) * Math.sin(TAU * (f * x + 2.2 * (1 - Math.exp(-18 * x)))) + 1.2 * p * Math.exp(-20 * x)); }); };
/** field drum with the snares on: one soft stroke */
const snare = (t, v, pan = 0.12) => { let p = 0, q = 0; add(t, 0.19, pan, (x) => { const n = rnd() * 2 - 1; p += 0.35 * (n - p); q += 0.06 * (p - q); return v * ((p - q) * Math.exp(-24 * x) + 0.45 * Math.sin(TAU * 185 * x) * Math.exp(-38 * x)) * Math.min(1, x * 900); }); };
const swell = (t, len, v) => { let y = 0; const w = TAU * hz(26); add(t, len, 0, (x) => { const u = x / len, n = rnd() * 2 - 1; y += (0.01 + 0.16 * u * u) * (n - y); return v * u * u * (0.8 * y + 0.5 * Math.sin(w * x) + 0.3 * Math.sin(2 * w * x)); }); };
const BPM = 92, B = 60 / BPM, BAR = B * 4, DANGER = [[38, 62, 65, 69], [34, 58, 62, 65], [31, 58, 62, 67], [33, 57, 61, 64]], FRIENDS = [[38, 62, 66, 69], [43, 59, 62, 67], [35, 59, 62, 66], [33, 57, 62, 64]];
/* the tune, beats within four bars: [beat, length, note]; B is the second horn, under the first */
const TUNE = [[0, 1.5, 62], [1.5, 0.5, 66], [2, 2, 69], [4, 1.5, 71], [5.5, 0.5, 69], [6, 2, 67], [8, 1.5, 66], [9.5, 0.5, 67], [10, 2, 69], [12, 3.6, 64]], UNDER = [[0, 1.5, 57], [1.5, 0.5, 62], [2, 2, 66], [4, 1.5, 67], [5.5, 0.5, 66], [6, 2, 62], [8, 1.5, 62], [9.5, 0.5, 64], [10, 2, 66], [12, 3.6, 61]];
const CALL = [[0, 1, 62], [1, 1, 65], [2, 2.6, 69]], REPLY = [[4, 1, 58], [5, 1, 62], [6, 2.6, 65]];
for (let k = 0; k * BAR < dur - 1.5; k++) { const t = k * BAR, q = level(t + 0.05), l = Math.abs(q), h = k % 4, len = BAR * 1.12;
  if (q >= 0) { const C = DANGER[h]; pad(t, len, C[0], 0.34 + 0.16 * l, 0); C.slice(1).forEach((m, i) => pad(t, len, m, 0.1 + 0.16 * l, i * 0.6 - 0.6));
    if (l > 0.4) for (let j = 0; j < 16; j++) { const u = t + (j * B) / 4, v = level(u); if (v > 0.4 && u < dur - 2) str(u, C[0] + [12, 24, 19, 24, 12, 24, 27, 24, 12, 24, 19, 24, 26, 24, 19, 24][j] + (C[0] < 33 ? 12 : 0), 0.42 * v * (j % 4 ? 0.55 : 1), j % 2 ? 0.45 : -0.45); }
    if (l > 0.3 && k % 8 < 4) { if (h === 0) for (const [b, d, m] of CALL) horn(t + b * B, d * B, m, 0.07 + 0.07 * l, -0.4); if (h === 0) for (const [b, d, m] of REPLY) horn(t + b * B, d * B, m, 0.06 + 0.06 * l, 0.42); }
    if (l > 0.5) { drum(t, 0.3 * l, 44); drum(t + B * 2.5, 0.16 * l, 52); [1, 2.75, 3, 3.5, 3.75].forEach((b, i) => l > 0.6 && snare(t + b * B, 0.11 * l * (i % 2 ? 0.55 : 1))); } }
  else { const C = FRIENDS[h]; pad(t, len, C[0], 0.34 + 0.14 * l, 0); C.slice(1).forEach((m, i) => pad(t, len, m, 0.16 + 0.16 * l, i * 0.6 - 0.6)); if (l > 0.6) pad(t, len, C[2] + 12, 0.1 * l, 0.2);
    const a = h * 4; for (const [T, v, p] of [[TUNE, 0.115, -0.35], [UNDER, 0.085, 0.35]]) for (const [b, d, m] of T) if (b >= a && b < a + 4 && level(t + (b - a) * B) < 0) horn(t + (b - a) * B, d * B * 1.04, m, v * (0.45 + 0.55 * l), p);
    if (l > 0.55) { drum(t, 0.16 * l, 46); for (let j = 0; j < 8; j++) { const u = t + (j * B) / 2; if (level(u) < 0) str(u, C[1 + [0, 1, 2, 1, 0, 2, 1, 2][j]] + 12, 0.11 * l, j % 2 ? 0.45 : -0.45); } } } }
const G = new Float32Array(N).fill(1); for (const [a, b] of open) for (let i = Math.max(0, Math.floor((a - 0.2) * SR)); i < Math.min(N, (b + 0.1) * SR); i++) { const t = i / SR, g = 1 - 0.88 * Math.min(1, Math.max(0, (t - a + 0.2) / 0.25)) * Math.min(1, Math.max(0, (b + 0.1 - t) / 0.15)); G[i] = Math.min(G[i], g); }
for (let i = 0; i < N; i++) { L[i] *= G[i]; R[i] *= G[i]; }
for (const s of secs) if (s.v > 0.4) { swell(s.t - 1.4, 1.38, 0.3 * s.v); drum(s.t, 0.5 * s.v, 40); }
const E = Math.max(0, dur - 3.2); for (const m of [38, 50, 57, 62, 66]) pad(E, 3.6, m, 0.26, (m % 5) * 0.3 - 0.6); horn(E, 3.2, 62, 0.1, -0.35); horn(E, 3.2, 66, 0.08, 0.35);
/* open air: a few late echoes, darker each time */
for (const [X, D] of [[L, [0.061, 0.143, 0.271]], [R, [0.079, 0.167, 0.311]]]) { const dry = X.slice(); D.forEach((d, j) => { const a = Math.floor(d * SR), k = 0.3 - 0.08 * j; let lp = 0; for (let i = a; i < N; i++) { lp += k * ((j ? 0.2 : 0.26) * X[i - a] - lp); X[i] += lp; } }); for (let i = 0; i < N; i++) X[i] = 0.35 * dry[i] + 0.65 * X[i]; }
/* loud peaks are rounded off gently; the gain follows the music itself, so the horns never distort */
let top = 0; for (let i = 0; i < N; i++) top = Math.max(top, Math.abs(L[i]), Math.abs(R[i])); console.log("before", top.toFixed(2)); const drive = 0.95 / top;
let pk = 0; for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i] * drive); R[i] = Math.tanh(R[i] * drive); pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); }
const o = Buffer.alloc(44 + N * 4); o.write("RIFF", 0); o.writeUInt32LE(36 + N * 4, 4); o.write("WAVEfmt ", 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(2, 22); o.writeUInt32LE(SR, 24); o.writeUInt32LE(SR * 4, 28); o.writeUInt16LE(4, 32); o.writeUInt16LE(16, 34); o.write("data", 36); o.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { const t = i / SR, f = Math.min(1, t / 0.02) * Math.min(1, Math.max(0, (dur - t) / 0.9)), c = (x) => Math.max(-32767, Math.min(32767, Math.round((x / pk) * 0.86 * f * 32767))); o.writeInt16LE(c(L[i]), 44 + i * 4); o.writeInt16LE(c(R[i]), 46 + i * 4); }
fs.writeFileSync(out, o); console.log(out, dur.toFixed(1) + "s", "peak", pk.toFixed(2));
