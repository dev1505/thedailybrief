#!/usr/bin/env node
/**
 * A walking groove for a bright film: a soft dhol and hand claps, a plucked bass, a small bell-like figure and a warm pad, in D. Made here from scratch, no licence to clear.
 * It falls silent where the film holds its breath and steps back while a clip is heard.
 *
 *   node tools/dhol-bed.mjs TIMELINE.json OUT.wav [--levels a,b,…] [--open t0-t1,…] [--hits t,…]      (the arguments `studio score` gives to every bed)
 */
import fs from "node:fs";
const [tlFile, out, ...rest] = process.argv.slice(2), opt = (k) => { const i = rest.indexOf("--" + k); return i >= 0 ? rest[i + 1] : ""; }, nums = (k) => opt(k).split(",").filter(Boolean);
const tl = JSON.parse(fs.readFileSync(tlFile, "utf8")), SR = 44100, dur = tl.duration, N = Math.ceil((dur + 1) * SR), L = new Float32Array(N), R = new Float32Array(N), TAU = Math.PI * 2;
const LV = nums("levels").map(Number), secs = Object.entries(tl.blocks).filter(([k]) => /^sec-\d+$/.test(k)).sort((a, b) => a[1].start - b[1].start).map(([, b], i) => ({ t: b.start, v: LV[i + 1] ?? 0.7 })), marks = [{ t: 0, v: LV[0] ?? 0.6 }, ...secs], open = nums("open").map((x) => x.split("-").map(Number)), hits = nums("hits").map(Number);
const level = (t) => { let k = 0; while (k + 1 < marks.length && marks[k + 1].t <= t) k++; return marks[k].v; }; let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296), hz = (m) => 440 * 2 ** ((m - 69) / 12);
const add = (t, len, pan, f) => { const a = Math.floor(t * SR), n = Math.min(N - a, Math.floor(len * SR)), l = Math.cos(((pan + 1) * Math.PI) / 4), r = Math.sin(((pan + 1) * Math.PI) / 4); if (a < 0) return; for (let i = 0; i < n; i++) { const v = f(i / SR); L[a + i] += v * l; R[a + i] += v * r; } };
const dha = (t, v) => { let p = 0; add(t, 0.5, -0.12, (x) => { p += 0.25 * (rnd() * 2 - 1 - p); return v * Math.min(1, x * 900) * (Math.exp(-8 * x) * Math.sin(TAU * (64 * x + 2.2 * (1 - Math.exp(-26 * x)))) + 0.5 * p * Math.exp(-60 * x)); }); };
const na = (t, v) => { let p = 0; add(t, 0.16, 0.25, (x) => { const n = rnd() * 2 - 1, y = n - p; p = n; return v * Math.min(1, x * 2500) * (0.55 * Math.sin(TAU * 392 * x) * Math.exp(-38 * x) + 0.22 * Math.sin(TAU * 818 * x) * Math.exp(-55 * x) + 0.16 * y * Math.exp(-90 * x)); }); };
const clap = (t, v) => { for (const d of [0, 0.011, 0.023]) { let a = 0, b = 0; add(t + d, 0.15, -0.3 + d * 20, (x) => { const n = rnd() * 2 - 1; a += 0.35 * (n - a); b += 0.08 * (n - b); return v * (a - b) * Math.exp(-34 * x); }); } };
const bass = (t, len, m, v) => { let y = 0; const w = hz(m); add(t, len, 0, (x) => { const s = Math.sin(TAU * w * x) + 0.45 * Math.sin(2 * TAU * w * x) * Math.exp(-7 * x) + 0.2 * Math.sin(3 * TAU * w * x) * Math.exp(-12 * x); y += 0.3 * (s - y); return v * y * Math.min(1, x * 300) * Math.exp(-2.6 * x) * Math.min(1, (len - x) * 40); }); };
const pluck = (t, m, v, pan) => { const w = hz(m); add(t, 0.9, pan, (x) => v * Math.min(1, x * 800) * (Math.sin(TAU * w * x) * Math.exp(-6 * x) + 0.35 * Math.sin(TAU * 3.01 * w * x) * Math.exp(-13 * x) + 0.12 * Math.sin(TAU * 6.2 * w * x) * Math.exp(-26 * x))); };
const pad = (t, len, m, v, pan) => { let a = rnd(), b = rnd(), y = 0; const w = hz(m) / SR; add(t, len, pan, (x) => { a += w; b += w * 1.005; y += 0.03 * ((a % 1) + (b % 1) - 1 - y); return v * y * Math.min(1, x * 2) * Math.min(1, (len - x) * 2); }); };
const B = 60 / 102, BAR = 4 * B, CH = [[38, 57, 62, 66], [43, 59, 62, 67], [35, 57, 62, 66], [45, 57, 61, 64]], FIG = [74, null, 78, 81, null, 78, 76, null, 74, null, 71, 74, null, 76, null, null], end = dur - 1.6;
for (let k = 0; k * BAR < end; k++) { const t = k * BAR, q = level(t), C = CH[k % 4]; for (const m of C.slice(1)) pad(t, Math.min(BAR * 1.05, dur - t), m, 0.05 + 0.03 * q, (m % 3) * 0.4 - 0.4);
  for (let j = 0; j < 16; j++) { const u = t + ((j + (j % 2 ? 0.16 : 0)) * B) / 4, l = level(u); if (u > end) break;
    if ([0, 6, 10].includes(j)) dha(u, 0.42 * l * (j ? 0.7 : 1)); if ([3, 4, 7, 11, 12, 14, 15].includes(j) && l > 0.3) na(u, 0.20 * l * (j % 4 ? 0.7 : 1)); if (l > 0.55 && (j === 4 || j === 12)) clap(u, 0.30 * l);
    if ([0, 3, 6, 10, 12].includes(j)) bass(u, 0.42, C[0] + (j === 10 ? 7 : j === 12 ? 12 : 0), 0.26 * (0.5 + 0.5 * l)); if (l > 0.45 && FIG[j] && (k % 2 || j > 7)) pluck(u, FIG[j] + (k % 4 === 3 && j > 8 ? -2 : 0), 0.085 * l, j % 2 ? 0.4 : -0.4); } }
/* silence where the film holds its breath, and everything steps back while a clip or a big sound has the floor */
const G = new Float32Array(N).fill(1), dip = (a, b, d) => { for (let i = Math.max(0, Math.floor((a - 0.25) * SR)); i < Math.min(N, (b + 0.3) * SR); i++) { const t = i / SR, g = 1 - d * Math.min(1, Math.max(0, (t - a + 0.25) / 0.25)) * Math.min(1, Math.max(0, (b + 0.3 - t) / 0.3)); G[i] = Math.min(G[i], g); } };
for (const [a, b] of open) dip(a, b, 0.85); for (const t of hits) { dha(t, 0.7); dha(t + 0.02, 0.4); pluck(t, 62, 0.14, 0); }
for (const [X, d] of [[L, 0.089], [R, 0.113]]) { const a = Math.floor(d * SR); let lp = 0; for (let i = a; i < N; i++) { lp += 0.3 * (0.24 * X[i - a] - lp); X[i] += lp; } }
let pk = 0; for (let i = 0; i < N; i++) { const t = i / SR, f = Math.min(1, t * 20) * Math.min(1, Math.max(0, (dur - t) / 1.4)); L[i] = Math.tanh(L[i] * G[i] * f * 1.3); R[i] = Math.tanh(R[i] * G[i] * f * 1.3); pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); }
const M = Math.round(dur * SR), b = Buffer.alloc(44 + M * 4); b.write("RIFF", 0); b.writeUInt32LE(36 + M * 4, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(M * 4, 40);
for (let i = 0; i < M; i++) { b.writeInt16LE(Math.round((L[i] / pk) * 0.8 * 32767), 44 + i * 4); b.writeInt16LE(Math.round((R[i] / pk) * 0.8 * 32767), 46 + i * 4); } fs.writeFileSync(out, b); console.log(`${out}: ${(M / SR).toFixed(2)} s`);
