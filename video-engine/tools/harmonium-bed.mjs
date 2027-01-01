#!/usr/bin/env node
/**
 * An old shop's tune for a thinking film: a harmonium that breathes, a soft tabla, plucked strings and a low drone, in E minor with a bright turn. Made here from scratch.
 * Each chapter plays it differently (only strings, then tabla, then everything). Silent where the film holds its breath, quiet while a clip is heard.
 *
 *   node tools/harmonium-bed.mjs TIMELINE.json OUT.wav [--levels a,b,…] [--open t0-t1,…] [--hits t,…]      (the arguments `studio score` gives to every bed)
 */
import fs from "node:fs";
const [tlFile, out, ...rest] = process.argv.slice(2), opt = (k) => { const i = rest.indexOf("--" + k); return i >= 0 ? rest[i + 1] : ""; }, nums = (k) => opt(k).split(",").filter(Boolean);
const tl = JSON.parse(fs.readFileSync(tlFile, "utf8")), SR = 44100, dur = tl.duration, N = Math.ceil((dur + 1) * SR), L = new Float32Array(N), R = new Float32Array(N), TAU = Math.PI * 2;
const LV = nums("levels").map(Number), secs = Object.entries(tl.blocks).filter(([k]) => /^sec-\d+$/.test(k)).sort((a, b) => a[1].start - b[1].start).map(([, b], i) => ({ t: b.start, v: LV[i + 1] ?? 0.7 })), marks = [{ t: 0, v: LV[0] ?? 0.6 }, ...secs], open = nums("open").map((x) => x.split("-").map(Number)), hits = nums("hits").map(Number);
const level = (t) => { let k = 0; while (k + 1 < marks.length && marks[k + 1].t <= t) k++; return marks[k].v; }; let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296), hz = (m) => 440 * 2 ** ((m - 69) / 12);
const add = (t, len, pan, f) => { const a = Math.floor(t * SR), n = Math.min(N - a, Math.floor(len * SR)), l = Math.cos(((pan + 1) * Math.PI) / 4), r = Math.sin(((pan + 1) * Math.PI) / 4); if (a < 0) return; for (let i = 0; i < n; i++) { const v = f(i / SR); L[a + i] += v * l; R[a + i] += v * r; } };
const ge = (t, v) => add(t, 0.6, -0.15, (x) => v * Math.min(1, x * 700) * Math.exp(-6 * x) * Math.sin(TAU * (82 * x + 1.5 * (1 - Math.exp(-18 * x)))));
const tin = (t, v) => { let p = 0; add(t, 0.3, 0.22, (x) => { const n = rnd() * 2 - 1, y = n - p; p = n; return v * Math.min(1, x * 2500) * (0.5 * Math.sin(TAU * 329.6 * x) * Math.exp(-15 * x) + 0.25 * Math.sin(TAU * 659 * x) * Math.exp(-22 * x) + 0.1 * y * Math.exp(-120 * x)); }); };
const reed = (t, len, m, v, pan) => { const w = hz(m); let y = 0; add(t, len, pan, (x) => { const g = 1 + 0.12 * Math.sin(TAU * 0.45 * (t + x)); let s = 0; for (const [d, q] of [[0.998, 0.6], [1.003, 0.6], [2.002, 0.25]]) { const f = (w * d * x) % 1; s += q * (Math.tanh(4 * Math.sin(TAU * f)) * 0.5 + (2 * f - 1) * 0.3); } y += 0.16 * (s - y); return v * g * y * Math.min(1, x * 3.5) * Math.min(1, (len - x) * 4); }); };
const string = (t, m, v, pan) => { const w = hz(m), n = Math.round(SR / w), buf = new Float32Array(n).map(() => rnd() * 2 - 1); let q = 0; for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) buf[i] = (buf[i] + buf[(i + 1) % n]) / 2; add(t, 1.6, pan, (x) => { const o = buf[q], e = (q + 1) % n; buf[q] = 0.4985 * (o + buf[e]); q = e; return v * o * Math.min(1, (1.6 - x) * 6); }); };
const dha = ge, pluck = string, B = 60 / 84, BAR = 4 * B, end = dur - 1.8;
const CH = [[40, 55, 59, 64], [36, 55, 60, 64], [43, 55, 59, 62], [38, 54, 57, 62], [40, 55, 59, 64], [45, 57, 60, 64], [36, 55, 60, 64], [35, 54, 59, 63]];
const TUNE = [[76, 0, 1.5], [74, 1.5, 0.5], [71, 2, 2], null, [72, 0, 1], [74, 1, 1], [76, 2, 1.5], null, [79, 0, 1.5], [78, 1.5, 0.5], [74, 2, 2], null, [72, 0, 1], [71, 1, 1], [69, 2, 1], [71, 3, 1]];
const part = (t) => { let k = 0; while (k + 1 < marks.length && marks[k + 1].t <= t) k++; return k; };
for (let k = 0; k * BAR < end; k++) { const t = k * BAR, q = level(t), p = part(t), C = CH[k % 8], full = p === 0 || p === 2 || p === 4;
  add(t, Math.min(BAR * 1.1, dur - t), 0, (x) => 0.055 * Math.sin(TAU * hz(C[0]) * x) * Math.min(1, x * 3) * Math.min(1, Math.max(0, (BAR * 1.1 - x) * 3)));
  for (const m of C.slice(1)) reed(t, Math.min(BAR * 1.03, dur - t), m, 0.030 + 0.022 * q, (m % 3) * 0.35 - 0.35);
  for (let j = 0; j < 8; j++) { const u = t + (j * B) / 2; if (u > end) break; string(u, C[[1, 2, 3, 2, 1, 3, 2, 3][(j + (k % 2) * 3) % 8]] + (j % 4 === 3 ? 12 : 0), 0.13 * q * (j % 2 ? 0.7 : 1), j % 2 ? 0.45 : -0.45); }
  if (p !== 1 || k % 2) for (const j of full ? [0, 3, 6, 8, 11, 14] : [0, 6, 10]) { const u = t + (j * B) / 4; if (u < end) ge(u, 0.34 * q * (j ? 0.65 : 1)); }
  for (const j of full ? [2, 4, 5, 7, 10, 12, 13, 15] : [4, 12, 15]) { const u = t + ((j + (j % 2 ? 0.12 : 0)) * B) / 4; if (u < end) tin(u, 0.15 * q * (j % 4 ? 0.65 : 1)); }
  if (k % 4 >= 2 === full || k % 8 === 7) for (const n of TUNE.slice((k % 4) * 4, (k % 4) * 4 + 4)) if (n && t + n[1] * B < end) reed(t + n[1] * B, n[2] * B * 0.98, n[0], 0.050 * q, 0.12); }
/* silence where the film holds its breath, and everything steps back while a clip or a big sound has the floor */
const G = new Float32Array(N).fill(1), dip = (a, b, d) => { for (let i = Math.max(0, Math.floor((a - 0.25) * SR)); i < Math.min(N, (b + 0.3) * SR); i++) { const t = i / SR, g = 1 - d * Math.min(1, Math.max(0, (t - a + 0.25) / 0.25)) * Math.min(1, Math.max(0, (b + 0.3 - t) / 0.3)); G[i] = Math.min(G[i], g); } };
for (const [a, b] of open) dip(a, b, 0.85); for (const t of hits) { dha(t, 0.7); for (const m of [52, 59, 64]) pluck(t, m, 0.22, 0); }
for (const [X, d] of [[L, 0.089], [R, 0.113]]) { const a = Math.floor(d * SR); let lp = 0; for (let i = a; i < N; i++) { lp += 0.3 * (0.24 * X[i - a] - lp); X[i] += lp; } }
let pk = 0; for (let i = 0; i < N; i++) { const t = i / SR, f = Math.min(1, t * 20) * Math.min(1, Math.max(0, (dur - t) / 1.4)); L[i] = Math.tanh(L[i] * G[i] * f * 1.3); R[i] = Math.tanh(R[i] * G[i] * f * 1.3); pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); }
const M = Math.round(dur * SR), b = Buffer.alloc(44 + M * 4); b.write("RIFF", 0); b.writeUInt32LE(36 + M * 4, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(M * 4, 40);
for (let i = 0; i < M; i++) { b.writeInt16LE(Math.round((L[i] / pk) * 0.8 * 32767), 44 + i * 4); b.writeInt16LE(Math.round((R[i] / pk) * 0.8 * 32767), 46 + i * 4); } fs.writeFileSync(out, b); console.log(`${out}: ${(M / SR).toFixed(2)} s`);
