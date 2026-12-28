#!/usr/bin/env node
/**
 * A score for a flight through the night: a low drone that breathes, a slow heartbeat, wide dark strings and a few single notes with a long echo.
 * D minor all night; when the outro begins the same notes turn to D major, brighter and higher, like a sunrise. Synthesised here, no rights to clear.
 *
 *   node tools/night-bed.mjs TIMELINE.json OUT.wav [--levels 0.4,0.6,…] [--open 12.0-15.5,40.2-44.0]
 *
 * --levels: one number (0 quiet … 1 full) per chapter. --open: the music steps far back while a clip's own sound is heard.
 */
import fs from "node:fs";
const [tlFile, out, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf("--" + k); return i >= 0 ? rest[i + 1] : d; };
const tl = JSON.parse(fs.readFileSync(tlFile, "utf8")), SR = 44100, dur = tl.duration, N = Math.ceil((dur + 1) * SR), L = new Float32Array(N), R = new Float32Array(N);
const LV = opt("levels", "").split(",").filter(Boolean).map(Number), OP = opt("open", "").split(",").filter(Boolean).map((x) => x.split("-").map(Number));
if (LV.some(Number.isNaN)) { console.error("--levels wants numbers, one per chapter: 0.4,0.7,…"); process.exit(2); }
const secs = Object.entries(tl.blocks).filter(([k]) => /^sec-\d+$/.test(k)).sort((a, b) => a[1].start - b[1].start).map(([, b], i) => ({ t: b.start, v: LV[i] ?? 0.55 }));
const outro = tl.blocks.outro ? tl.blocks.outro.start - 0.6 : dur * 0.88, marks = [{ t: 0, v: 0.7 }, ...secs, ...(tl.blocks.recap ? [{ t: tl.blocks.recap.start, v: 0.6 }] : []), { t: outro, v: 0.85 }];
const level = (t) => { let k = 0; while (k + 1 < marks.length && marks[k + 1].t <= t) k++; const a = marks[Math.max(0, k - 1)].v, p = Math.min(1, (t - marks[k].t) / 5); return a + (marks[k].v - a) * p; };
const duck = (t) => { let g = 1; for (const [a, b] of OP) { const x = t < a ? (a - t) / 0.8 : t > b ? (t - b) / 1.2 : 0; g = Math.min(g, 0.12 + 0.88 * Math.min(1, Math.max(0, x))); } return g; };
let seed = 23; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296), hz = (m) => 440 * 2 ** ((m - 69) / 12), TAU = Math.PI * 2;
const add = (t, len, pan, f, X = L, Y = R) => { const a = Math.floor(t * SR), n = Math.min(N - a, Math.floor(len * SR)), l = Math.cos(((pan + 1) * Math.PI) / 4), r = Math.sin(((pan + 1) * Math.PI) / 4); if (a < 0) return; for (let i = 0; i < n; i++) { const v = f(i / SR, i, n); X[a + i] += v * l; Y[a + i] += v * r; } };
const EL = new Float32Array(N), ER = new Float32Array(N); // what goes into the long echo
const pad = (t, len, m, v, pan, bright) => { for (const d of [-0.0032, 0.0006, 0.0029]) { const w = TAU * hz(m) * (1 + d), ph = rnd() * 6, sl = 0.11 + rnd() * 0.07; add(t, len + 3, pan + d * 110, (x) => { const e = Math.min(1, x / 2.6) ** 1.5 * Math.min(1, Math.max(0, (len + 3 - x) / 3)), b = bright * (0.65 + 0.35 * Math.sin(TAU * sl * x + ph)); return (v / 3) * e * (Math.sin(w * x + ph) + 0.42 * b * Math.sin(2 * w * x) + 0.26 * b * Math.sin(3 * w * x + ph) + 0.1 * b * b * Math.sin(5 * w * x)); }); } };
const drone = (t, len, m, v) => { const w = TAU * hz(m), p = rnd() * 6; add(t, len + 2, 0, (x) => { const e = Math.min(1, x / 1.5) * Math.min(1, Math.max(0, (len + 2 - x) / 2)), s = 0.72 + 0.28 * Math.sin(TAU * 0.16 * (t + x)); return v * e * (Math.sin(w * x + p) * 0.9 + s * (0.34 * Math.sin(2.003 * w * x) + 0.17 * Math.sin(3 * w * x + p) + 0.08 * Math.sin(4.01 * w * x))); }); };
const heart = (t, v) => { for (const [d, g] of [[0, 1], [0.27, 0.62]]) add(t + d, 0.7, 0, (x, i) => v * g * Math.min(1, i / 160) * Math.exp(-8.5 * x) * Math.sin(TAU * (43 * x + 1.5 * (1 - Math.exp(-26 * x))))); };
const note = (t, m, v, pan) => { const w = TAU * hz(m); const f = (x, i, n) => v * Math.min(1, i / 260) * Math.min(1, (n - i) / 2000) * (Math.exp(-1.7 * x) * Math.sin(w * x) + 0.3 * Math.exp(-3.4 * x) * Math.sin(2.002 * w * x) + 0.09 * Math.exp(-7 * x) * Math.sin(4.02 * w * x)); add(t, 3.4, pan, f); add(t, 3.4, -pan, f, EL, ER); };
// four bars, 60 beats a minute, four beats a bar:   Dm        Bb/D       Gm/D       A/C#          and at sunrise:  D  G/D  Bm  A
const NIGHT = [[26, 50, 57, 62, 65], [26, 53, 58, 62, 65], [26, 50, 55, 58, 67], [25, 52, 57, 61, 64]], DAY = [[26, 54, 57, 62, 66], [31, 55, 59, 62, 67], [35, 54, 59, 62, 66], [33, 52, 57, 61, 69]];
const BT = 1, BAR = 4, bars = Math.ceil((dur - 1) / BAR), turn = Math.round(outro / BAR), MOTIF = [[0, 74], [1.5, 69], [3, 72]], MO2 = [[0, 77], [1.5, 74], [3, 69]];
for (let k = 0; k < bars; k++) {
  const t = k * BAR + 0.05, day = k >= turn, last = k >= bars - 2, c = last ? DAY[0] : day ? DAY[(k - turn) % 4] : NIGHT[k % 4], q = level(t), len = Math.min(BAR, dur - t);
  drone(t, len, c[0] + 12, 0.15 * (0.6 + 0.4 * q)); drone(t, len, c[0], 0.08 * (0.6 + 0.4 * q));
  pad(t, len, c[1], 0.055 * (0.5 + 0.6 * q), -0.4, day ? 1 : 0.7); pad(t, len, c[2], 0.052 * (0.5 + 0.6 * q), 0.35, day ? 1 : 0.7); if (q > 0.45) pad(t, len, c[3], 0.045 * q, -0.1, day ? 1.1 : 0.75); if (q > 0.65 || day) pad(t, len, c[4] + (day ? 12 : 0), 0.034 * q, 0.55, 1);
  if (!day) { heart(t, 0.2 * (0.35 + 0.65 * q)); if (q > 0.6) heart(t + 2 * BT, 0.15 * q); }
  if (q > 0.7 && !day) for (let j = 0; j < 8; j++) note(t + j * 0.5, c[[2, 3, 4, 3, 2, 3, 4, 3][j]], 0.018 * q * (j % 4 ? 0.7 : 1), j % 2 ? 0.5 : -0.5); // a quiet engine under the full chapters
  const near = (m) => { let b = 99; for (const n of c.slice(1)) for (const o of [0, 12, 24]) if (Math.abs(n + o - m) < Math.abs(b - m)) b = n + o; return b; };
  if (last) { if (k === bars - 2) [62, 66, 69, 74, 78].forEach((m, i) => note(t + i * 0.42, m, 0.06, (i - 2) / 4)); }
  else if (day || k % 4 === 0 || (q > 0.55 && k % 2 === 0)) (k % 8 < 4 ? MOTIF : MO2).forEach(([b, m], i) => note(t + b * BT, near(m + (day && i === 2 ? 5 : 0)), (day ? 0.06 : 0.047) * (0.6 + 0.5 * q), i % 2 ? 0.35 : -0.35));
}
// a long dark echo: four taps that pass from side to side, each one duller than the one before
for (const [d, g, x] of [[0.75, 0.42, 1], [1.5, 0.3, 0], [2.25, 0.2, 1], [3, 0.13, 0]]) { const n = Math.floor(d * SR), k = 0.34 - d * 0.07; let a = 0, b = 0; for (let i = n; i < N; i++) { a += k * (EL[i - n] - a); b += k * (ER[i - n] - b); L[i] += g * (x ? b : a); R[i] += g * (x ? a : b); } }
for (const [B, ds] of [[L, [0.031, 0.067, 0.113, 0.187]], [R, [0.037, 0.073, 0.101, 0.199]]]) { const n = ds.map((d) => Math.floor(d * SR)); let lp = 0; for (let i = n[3]; i < N; i++) { lp += 0.22 * (0.17 * (B[i - n[0]] + B[i - n[1]] + B[i - n[2]] + B[i - n[3]]) - lp); B[i] += lp; } }
let g = 1; for (let i = 0; i < N; i++) { if (i % 64 === 0) g = duck(i / SR); L[i] *= g; R[i] *= g; }
let pk = 0; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
const o = Buffer.alloc(44 + N * 4); o.write("RIFF", 0); o.writeUInt32LE(36 + N * 4, 4); o.write("WAVEfmt ", 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(2, 22); o.writeUInt32LE(SR, 24); o.writeUInt32LE(SR * 4, 28); o.writeUInt16LE(4, 32); o.writeUInt16LE(16, 34); o.write("data", 36); o.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { const t = i / SR, f = Math.min(1, t / 1) * Math.min(1, Math.max(0, (dur - t) / 2)), c = (x) => Math.max(-32767, Math.min(32767, Math.round((x / pk) * 0.8 * f * 32767))); o.writeInt16LE(c(L[i]), 44 + i * 4); o.writeInt16LE(c(R[i]), 46 + i * 4); }
fs.writeFileSync(out, o); console.log(out, dur.toFixed(1) + "s", "peak", pk.toFixed(2), "sunrise from", (turn * BAR).toFixed(1));
