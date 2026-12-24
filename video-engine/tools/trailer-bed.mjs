#!/usr/bin/env node
/**
 * A film-trailer score: a dark drone, racing low strings, war drums, brass-like "braams" on every chapter, risers that pull into them,
 * and near-silence while the crowd's own sound plays. Synthesised here, so there is no licence to clear.
 *
 *   node tools/trailer-bed.mjs TIMELINE.json OUT.wav [--levels 0.5,0.8,…] [--open t0-t1,t0-t1,…] [--hits t,t,…]
 *
 * --levels: how full it is, one number per chapter (0 drone … 1 everything); --open: seconds that belong to the crowd; --hits: extra slams.
 */
import fs from "node:fs";
const [tlFile, out, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf("--" + k); return i >= 0 ? rest[i + 1] : d; };
const tl = JSON.parse(fs.readFileSync(tlFile, "utf8")), SR = 44100, dur = tl.duration, N = Math.ceil((dur + 1) * SR), L = new Float32Array(N), R = new Float32Array(N), TAU = Math.PI * 2;
const LV = opt("levels", "").split(",").filter(Boolean).map(Number), secs = Object.entries(tl.blocks).filter(([k]) => /^sec-\d+$/.test(k)).sort((a, b) => a[1].start - b[1].start).map(([, b], i) => ({ t: b.start, v: LV[i] ?? 0.8 }));
const open = opt("open", "").split(",").filter(Boolean).map((x) => x.split("-").map(Number)), hits = opt("hits", "").split(",").filter(Boolean).map(Number), marks = [{ t: 0, v: 0.55 }, ...secs];
const level = (t) => { let k = 0; while (k + 1 < marks.length && marks[k + 1].t <= t) k++; return marks[k].v; };
let seed = 11; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296), hz = (m) => 440 * 2 ** ((m - 69) / 12);
const add = (t, len, pan, f) => { const a = Math.floor(t * SR), n = Math.min(N - a, Math.floor(len * SR)), l = Math.cos(((pan + 1) * Math.PI) / 4), r = Math.sin(((pan + 1) * Math.PI) / 4); if (a < 0) return; for (let i = 0; i < n; i++) { const v = f(i / SR, i, n); L[a + i] += v * l; R[a + i] += v * r; } };
const drum = (t, v, f = 52, pan = 0) => { let p = 0; add(t, 0.9, pan, (x) => { p += 0.12 * (rnd() * 2 - 1 - p); return v * (Math.min(1, x * 700) * Math.exp(-5.2 * x) * Math.sin(TAU * (f * x + 2.6 * (1 - Math.exp(-20 * x)))) + 1.5 * p * Math.exp(-24 * x)); }); };
const tick = (t, v) => { let p = 0; add(t, 0.06, 0.3, (x) => { const n = rnd() * 2 - 1, y = n - p; p = n; return v * y * Math.exp(-75 * x); }); };
const boom = (t, v) => { drum(t, v, 38); drum(t + 0.012, v * 0.6, 61, 0.2); let p = 0; add(t, 2.4, -0.1, (x) => { p += 0.05 * (rnd() * 2 - 1 - p); return v * 1.6 * p * Math.exp(-1.9 * x); }); };
/** brass: detuned saws through a filter that opens and closes */
const braam = (t, m, v, len = 2.6) => { for (const [d, pan] of [[0, 0], [0.09, -0.5], [-0.08, 0.5], [12.05, 0.15], [7, -0.2]]) { let ph = rnd(), y = 0, z = 0; const w = hz(m + d) / SR; add(t, len, pan, (x) => { ph += w; const s = 2 * (ph % 1) - 1, e = Math.min(1, x * 9) * Math.exp(-1.15 * x) * Math.min(1, (len - x) * 3), k = 0.012 + 0.14 * e; y += k * (s - y); z += k * (y - z); return v * 0.7 * e * Math.tanh(z * 2.4) * (0.86 + 0.14 * Math.sin(TAU * 5.5 * x)); }); } };
const riser = (t, len, v) => { let y = 0, p = 0; add(t, len, 0, (x) => { const u = x / len, n = rnd() * 2 - 1; y += (0.02 + 0.4 * u * u) * (n - y); p += (90 + 420 * u * u) / SR; return v * u * u * (0.5 * (y - 0.4 * n * (1 - u)) + 0.22 * Math.sin(TAU * p)); }); };
const str = (t, m, v, pan) => { let ph = rnd(), y = 0; const w = hz(m) / SR, ph2 = hz(m + 0.08) / SR; let q = rnd(); add(t, 0.2, pan, (x, i, n) => { ph += w; q += ph2; const s = (ph % 1) + (q % 1) - 1; y += 0.16 * (s - y); return v * y * Math.min(1, i / 180) * Math.exp(-9 * x) * Math.min(1, (n - i) / 500); }); };
const pad = (t, len, m, v, pan) => { let a = rnd(), b = rnd(), y = 0; const w = hz(m) / SR; add(t, len, pan, (x) => { a += w; b += w * 1.006; y += 0.035 * ((a % 1) + (b % 1) - 1 - y); return v * y * Math.min(1, x * 1.4) * Math.min(1, (len - x) * 1.4); }); };
const BPM = 124, B = 60 / BPM, BAR = B * 4, CH = [[38, 50, 57, 65], [34, 46, 58, 65], [41, 53, 57, 60], [36, 48, 55, 64]], bars = Math.ceil(dur / BAR);
for (const [m, v] of [[26, 0.13], [38, 0.05]]) { const w = TAU * hz(m); add(0, dur + 0.8, 0, (x) => v * (0.8 + 0.2 * Math.sin(x * 0.5)) * (Math.sin(w * x) + 0.5 * Math.sin(2 * w * x + Math.sin(x)))); }
for (let k = 0; k < bars; k++) { const t = k * BAR, q = level(t), C = CH[Math.floor(k / 2) % 4]; if (t > dur - 3) break;
  for (const m of [C[1], C[2], C[3]]) pad(t, BAR * 1.06, m, 0.035 + 0.05 * q, (m % 3) * 0.4 - 0.4);
  for (let j = 0; j < 16; j++) { const u = t + (j * B) / 4, l = level(u); if (l > 0.45) str(u, C[0] + [12, 12, 24, 12, 19, 12, 24, 12, 12, 12, 24, 12, 19, 24, 26, 24][j], 0.15 * l * (j % 4 ? 0.7 : 1), j % 2 ? 0.35 : -0.35); if (l > 0.6 && j % 2) tick(u, 0.05 * l); }
  if (q >= 0.5) for (const [j, v] of q > 0.8 ? [[0, 1], [3, 0.55], [6, 0.7], [8, 0.9], [11, 0.55], [14, 0.6], [15, 0.7]] : [[0, 1], [6, 0.5], [8, 0.7]]) drum(t + (j * B) / 4, 0.34 * v * q, j % 8 ? 74 : 50, j % 3 ? 0.2 : -0.15); }
/* the crowd's seconds: everything steps back */
const G = new Float32Array(N).fill(1); for (const [a, b] of open) for (let i = Math.max(0, Math.floor((a - 0.15) * SR)); i < Math.min(N, (b + 0.1) * SR); i++) { const t = i / SR, g = 1 - 0.9 * Math.min(1, Math.max(0, (t - a + 0.15) / 0.2)) * Math.min(1, Math.max(0, (b + 0.1 - t) / 0.12)); G[i] = Math.min(G[i], g); }
for (let i = 0; i < N; i++) { L[i] *= G[i]; R[i] *= G[i]; }
/* chapters: a pull, a slam, the brass */
for (const s of secs) { riser(s.t - 1.5, 1.45, 0.42); boom(s.t + 0.02, 0.85); braam(s.t + 0.02, 38, 0.6); }
for (const t of hits) boom(t, 0.62); for (const [a, b] of open) { boom(a - 0.06, 0.6); boom(b + 0.05, 0.5); }
boom(0.02, 0.7); braam(0.02, 38, 0.4); braam(Math.max(0, dur - 3.2), 38, 0.55, 3); boom(Math.max(0, dur - 3.2), 0.8);
for (const [X, d] of [[L, 0.083], [R, 0.107]]) { const a = Math.floor(d * SR); let lp = 0; for (let i = a; i < N; i++) { lp += 0.25 * (0.3 * X[i - a] - lp); X[i] += lp; } }
for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i] * 1.2); R[i] = Math.tanh(R[i] * 1.2); }
let pk = 0; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
const o = Buffer.alloc(44 + N * 4); o.write("RIFF", 0); o.writeUInt32LE(36 + N * 4, 4); o.write("WAVEfmt ", 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(2, 22); o.writeUInt32LE(SR, 24); o.writeUInt32LE(SR * 4, 28); o.writeUInt16LE(4, 32); o.writeUInt16LE(16, 34); o.write("data", 36); o.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { const t = i / SR, f = Math.min(1, t / 0.02) * Math.min(1, Math.max(0, (dur - t) / 0.9)), c = (x) => Math.max(-32767, Math.min(32767, Math.round((x / pk) * 0.86 * f * 32767))); o.writeInt16LE(c(L[i]), 44 + i * 4); o.writeInt16LE(c(R[i]), 46 + i * 4); }
fs.writeFileSync(out, o); console.log(out, dur.toFixed(1) + "s", "peak", pk.toFixed(2));
