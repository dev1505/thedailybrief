#!/usr/bin/env node
/**
 * A warm, rising score for the "fanlight" theme: soft felt piano in D major, a string pad, a wordless choir, a heartbeat kick and a crowd's
 * claps that join chapter by chapter; it steps back while the real crowd is heard. Synthesised here, so there is no licence to clear.
 *
 *   node tools/glow-bed.mjs TIMELINE.json OUT.wav [--levels 0.5,0.8,…] [--open t0-t1,…] [--hits t,t,…]
 */
import fs from "node:fs";
const [tlFile, out, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf("--" + k); return i >= 0 ? rest[i + 1] : d; };
const tl = JSON.parse(fs.readFileSync(tlFile, "utf8")), SR = 44100, dur = tl.duration, N = Math.ceil((dur + 1) * SR), L = new Float32Array(N), R = new Float32Array(N), TAU = Math.PI * 2;
const LV = opt("levels", "").split(",").filter(Boolean).map(Number), secs = Object.entries(tl.blocks).filter(([k]) => /^(sec-\d+|recap)$/.test(k) && tl.blocks[k].lines.length).sort((a, b) => a[1].start - b[1].start).map(([, b], i) => ({ t: b.start, v: LV[i] ?? 0.75 }));
const open = opt("open", "").split(",").filter(Boolean).map((x) => x.split("-").map(Number)), hits = opt("hits", "").split(",").filter(Boolean).map(Number), marks = [{ t: 0, v: 0.45 }, ...secs];
const level = (t) => { let k = 0; while (k + 1 < marks.length && marks[k + 1].t <= t) k++; const a = marks[k], p = k ? marks[k - 1].v : a.v; return p + (a.v - p) * Math.min(1, (t - a.t) / 3); };
let seed = 29; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296), hz = (m) => 440 * 2 ** ((m - 69) / 12);
const add = (t, len, pan, f) => { const a = Math.floor(t * SR), n = Math.min(N - a, Math.floor(len * SR)), l = Math.cos(((pan + 1) * Math.PI) / 4), r = Math.sin(((pan + 1) * Math.PI) / 4); if (a < 0) return; for (let i = 0; i < n; i++) { const v = f(i / SR, i, n); L[a + i] += v * l; R[a + i] += v * r; } };
const piano = (t, m, v, pan = 0, len = 2.6) => { const w = TAU * hz(m), k = 1.1 + (m - 50) * 0.028; add(t, len, pan, (x) => v * Math.min(1, x * 170) * Math.min(1, (len - x) * 6) * (Math.exp(-k * x) * Math.sin(w * x) + 0.42 * Math.exp(-2 * k * x) * Math.sin(2.002 * w * x) + 0.16 * Math.exp(-3.4 * k * x) * Math.sin(3.006 * w * x) + 0.05 * Math.exp(-6 * k * x) * Math.sin(5.02 * w * x))); };
const pad = (t, len, m, v, pan) => { let a = rnd(), b = rnd(), y = 0, z = 0; const w = hz(m) / SR; add(t, len, pan, (x) => { a += w * (1 + 0.0016 * Math.sin(5 * x)); b += w * 1.005; y += 0.05 * ((a % 1) + (b % 1) - 1 - y); z += 0.09 * (y - z); return v * z * Math.min(1, x * 0.9) * Math.min(1, (len - x) * 0.9); }); };
/** "aah": a buzz through three formants */
const choir = (t, len, m, v, pan) => { const F = [[760, 0.985], [1180, 0.984], [2700, 0.975]].map(([f, r]) => ({ c: 2 * r * Math.cos((TAU * f) / SR), r2: r * r, a: 0, b: 0 })); let p = rnd(), q = rnd(); const w = hz(m) / SR; add(t, len, pan, (x) => { const vib = 1 + 0.004 * Math.sin(TAU * 5.1 * x + pan * 3) * Math.min(1, x); p += w * vib; q += w * vib * 1.004; const s = ((p % 1) + (q % 1) - 1) * 0.02; let o = 0; F.forEach((f, i) => { const y = s + f.c * f.a - f.r2 * f.b; f.b = f.a; f.a = y; o += y * [1, 0.7, 0.25][i]; }); return v * o * Math.min(1, x * 1.1) * Math.min(1, (len - x) * 1.1); }); };
const kick = (t, v) => add(t, 0.5, 0, (x) => v * Math.min(1, x * 400) * Math.exp(-7 * x) * Math.sin(TAU * (47 * x + 1.6 * (1 - Math.exp(-26 * x)))));
/** many hands, never quite together */
const clap = (t, v) => { for (let h = 0; h < 9; h++) { let p = 0, y = 0; const c = 0.22 + rnd() * 0.25; add(t + rnd() * 0.024, 0.16, rnd() * 1.6 - 0.8, (x) => { const n = rnd() * 2 - 1; y += c * (n - y); p += 0.06 * (y - p); return v * 0.5 * (y - p) * Math.exp(-(26 + 6 * h) * x); }); } };
const bell = (t, m, v, pan) => { const w = TAU * hz(m); add(t, 2.2, pan, (x) => v * Math.min(1, x * 300) * Math.exp(-2.3 * x) * (Math.sin(w * x) + 0.4 * Math.exp(-3 * x) * Math.sin(2.76 * w * x))); };
const shimmer = (t, len, v) => { let y = 0, p = 0; add(t, len, 0, (x) => { const u = x / len, n = rnd() * 2 - 1; y = n - p; p = n; return v * u * u * y * 0.22 * Math.min(1, (len - x) * 14); }); };
const BPM = 92, B = 60 / BPM, BAR = B * 4, CH = [[38, 57, 62, 66], [37, 57, 61, 64], [35, 54, 59, 62], [31, 55, 59, 62], [38, 57, 62, 66], [33, 57, 61, 64], [31, 55, 59, 62], [33, 57, 62, 64]], bars = Math.ceil(dur / BAR), AR = [0, 2, 1, 3, 2, 1, 3, 2], TOP = [78, 76, 74, 74, 78, 81, 79, 76];
for (let k = 0; k < bars; k++) { const t = k * BAR, q = level(t), C = CH[k % 8]; if (t > dur - 2.5) break;
  piano(t, C[0], 0.2, -0.2, 3.2); piano(t, C[0] + 12, 0.12, -0.1, 3);
  for (let j = 0; j < 8; j++) { const u = t + (j * B) / 2 + (rnd() - 0.5) * 0.012; piano(u, C[1 + (AR[j] % 3)] + (AR[j] === 3 ? 12 : 0), (j % 2 ? 0.07 : 0.1) * (0.7 + 0.5 * q), 0.35 - 0.1 * j); }
  if (k % 2 === 0 || q > 0.7) { piano(t + (k % 2 ? B * 1.5 : 0), TOP[k % 8], 0.1 + 0.05 * q, 0.25, 3); if (q > 0.55) piano(t + B * 2.5, TOP[(k + 3) % 8] - 0, 0.07, 0.3, 2.4); }
  for (const m of C.slice(1)) pad(t, BAR * 1.12, m, 0.05 + 0.09 * q, (m % 3) * 0.5 - 0.5); pad(t, BAR * 1.1, C[0] + 12, 0.06 + 0.06 * q, 0);
  if (q > 0.5) for (const m of [C[2] + 12, C[3] + 12]) choir(t, BAR * 1.12, m, 0.3 * (q - 0.4), m % 2 ? 0.55 : -0.55);
  if (q > 0.4) { kick(t, 0.3 * q); kick(t + B * 0.38, 0.17 * q); kick(t + B * 2, 0.26 * q); if (q > 0.7) kick(t + B * 2.5, 0.16 * q); }
  if (q > 0.62) { clap(t + B, 0.34 * q); clap(t + B * 3, 0.38 * q); if (q > 0.85) clap(t + B * 3.5, 0.2 * q); } }
const G = new Float32Array(N).fill(1); for (const [a, b] of open) for (let i = Math.max(0, Math.floor((a - 0.2) * SR)); i < Math.min(N, (b + 0.3) * SR); i++) { const t = i / SR, g = 1 - 0.62 * Math.min(1, Math.max(0, (t - a + 0.2) / 0.35)) * Math.min(1, Math.max(0, (b + 0.3 - t) / 0.4)); G[i] = Math.min(G[i], g); }
for (let i = 0; i < N; i++) { L[i] *= G[i]; R[i] *= G[i]; }
for (const s of secs) { shimmer(s.t - 1.3, 1.35, 0.5); kick(s.t + 0.05, 0.6); [86, 90, 93, 98].forEach((m, i) => bell(s.t + 0.08 + i * 0.09, m, 0.055, i % 2 ? 0.5 : -0.5)); }
for (const t of hits) { kick(t, 0.5); [74, 81, 86].forEach((m, i) => bell(t + i * 0.07, m, 0.07, i - 1)); }
for (const m of [38, 50, 57, 62, 66, 74]) piano(Math.max(0, dur - 3), m, 0.16, (m % 5) * 0.2 - 0.4, 3.4);
for (const [X, d] of [[L, 0.097], [R, 0.127]]) { const a = Math.floor(d * SR); let lp = 0; for (let i = a; i < N; i++) { lp += 0.3 * (0.36 * X[i - a] - lp); X[i] += lp; } }
let pk = 0; for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i] * 1.1); R[i] = Math.tanh(R[i] * 1.1); pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); }
const o = Buffer.alloc(44 + N * 4); o.write("RIFF", 0); o.writeUInt32LE(36 + N * 4, 4); o.write("WAVEfmt ", 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(2, 22); o.writeUInt32LE(SR, 24); o.writeUInt32LE(SR * 4, 28); o.writeUInt16LE(4, 32); o.writeUInt16LE(16, 34); o.write("data", 36); o.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { const t = i / SR, f = Math.min(1, t / 0.05) * Math.min(1, Math.max(0, (dur - t) / 1.2)), c = (x) => Math.max(-32767, Math.min(32767, Math.round((x / pk) * 0.86 * f * 32767))); o.writeInt16LE(c(L[i]), 44 + i * 4); o.writeInt16LE(c(R[i]), 46 + i * 4); }
fs.writeFileSync(out, o); console.log(out, dur.toFixed(1) + "s", "peak", pk.toFixed(2));
