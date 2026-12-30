#!/usr/bin/env node
/**
 * A quiet score written to fit one video, synthesised here, so there is no licence to clear.
 *
 *   node tools/story-bed.mjs TIMELINE.json OUT.wav --style santoor|womb [--rest LINE_ID,LINE_ID] [--levels 0.8,0.5,…] [--open t0-t1,…]
 *
 * santoor: hammered-string plucks over a tanpura-like drone with a soft hand-drum pulse (curious, light)
 * womb:    slow warm pads, round bell notes and a low heartbeat (tender, wondering)
 * --levels: one number (0 quiet … 1 full) per chapter. --open: the music steps far back while a clip's own sound is heard.
 * The music thins out in every pause of a --rest line, changes colour with each chapter and resolves at the end.
 */
import fs from "node:fs";
const [tlFile, out, ...rest] = process.argv.slice(2);
const opt = (k, d) => { const i = rest.indexOf("--" + k); return i >= 0 ? rest[i + 1] : d; };
const tl = JSON.parse(fs.readFileSync(tlFile, "utf8")), SR = 44100, dur = tl.duration, N = Math.ceil((dur + 1) * SR), buf = new Float32Array(N);
const womb = opt("style", "santoor") === "womb";
const blocks = Object.values(tl.blocks).filter((b) => b.end > b.start).sort((a, b) => a.start - b.start);
const lines = blocks.flatMap((b) => b.lines), quiet = lines.filter((l) => opt("rest", "").split(",").includes(l.id)).map((l) => [l.end - 0.3, l.end + 1.4]);
let seed = 11; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const calm = (t) => (quiet.some(([a, b]) => t >= a && t <= b) ? 0.12 : 1);
const add = (t, len, f) => { const a = Math.floor(t * SR), n = Math.min(N - a, Math.floor(len * SR)); if (a < 0) return; for (let i = 0; i < n; i++) buf[a + i] += f(i / SR, i, n); };
const chord = (t) => { let k = 0; blocks.forEach((b, i) => { if (b.start <= t) k = i; }); return k; };
if (!womb) {
  // D with a raised fourth and both sevenths kept out: open, curious, neither happy nor sad
  const SC = [0, 2, 4, 6, 7, 9, 11, 12, 14, 16, 18, 19], ROOT = 62, BPM = 92, B = 60 / BPM;
  const SETS = [[0, 4, 7, 9, 7, 4], [2, 4, 7, 8, 7, 5], [0, 2, 4, 7, 9, 8], [4, 5, 7, 9, 11, 9]];
  const pluck = (t, m, v) => { const w = 2 * Math.PI * hz(m); for (const d of [0, 0.0016]) add(t + d * 20, 1.7, (x, i, n) => { const e = Math.exp(-3.4 * x) * Math.min(1, i / 40) * Math.min(1, (n - i) / 900); return v * 0.5 * e * (Math.sin(w * (1 + d) * x) + 0.5 * Math.exp(-3 * x) * Math.sin(2.003 * w * x) + 0.26 * Math.exp(-7 * x) * Math.sin(3.01 * w * x) + 0.12 * Math.exp(-12 * x) * Math.sin(5.02 * w * x)); }); };
  const dha = (t, v) => add(t, 0.5, (x, i) => v * Math.min(1, i / 60) * Math.exp(-9 * x) * Math.sin(2 * Math.PI * (74 * x + 2.2 * (1 - Math.exp(-22 * x)))));
  const tin = (t, v) => add(t, 0.22, (x, i) => v * Math.min(1, i / 30) * Math.exp(-26 * x) * (Math.sin(2 * Math.PI * 392 * x) + 0.4 * Math.sin(2 * Math.PI * 690 * x)));
  for (let k = 0, t = 0.2; t < dur - 3.4; t += B / 2, k++) {
    const q = calm(t), c = chord(t), S = SETS[c % 4], bar = Math.floor(k / 8), step = k % 8;
    if ([0, 3, 5, 6].includes(step) || (bar % 2 && step === 2)) pluck(t + rnd() * 0.012, ROOT + SC[S[(k + bar) % 6]] + (bar % 4 === 3 && step === 6 ? 12 : 0), q * (0.1 + 0.05 * rnd()));
    if (step === 0 || step === 5) dha(t, 0.26 * q); if ([2, 3, 6].includes(step)) tin(t, 0.045 * q * (0.6 + rnd() * 0.5));
  }
  for (let i = 0; i < N; i++) { const t = i / SR, g = 0.028 * Math.min(1, t / 2) * Math.min(1, Math.max(0, (dur - t) / 2.5)) * (0.7 + 0.3 * Math.sin(t * 1.9)) * (0.5 + 0.5 * calm(t)); let v = 0; for (const [m, a] of [[38, 1], [45, 0.7], [50, 0.6]]) { const w = 2 * Math.PI * hz(m); for (let h = 1; h < 7; h++) v += (a / h) * Math.sin(w * h * t + h * Math.sin(t * 0.31 + h)) * (0.6 + 0.4 * Math.sin(t * (0.5 + h * 0.17) + m)); } buf[i] += v * g; }
  [62, 69, 74, 78, 81, 86].forEach((m, i) => pluck(dur - 3.2 + i * 0.13, m, 0.17));
} else {
  const CH = [[41, 48, 57, 60, 64], [38, 45, 57, 60, 65], [46, 53, 58, 62, 65], [43, 50, 58, 62, 67], [36, 48, 55, 60, 64]], LEN = 6.4;
  for (let k = 0, t = 0; t < dur; t += LEN, k++) { const C = t > dur - LEN * 1.6 ? CH[0] : CH[(k + chord(t)) % 5]; C.forEach((m, j) => { const w = 2 * Math.PI * hz(m), v = 0.05 / (1 + j * 0.25); add(t, LEN + 2.4, (x) => { const e = Math.min(1, x / 2.2) * Math.min(1, Math.max(0, (LEN + 2.4 - x) / 2.4)) * (0.35 + 0.65 * calm(t + x)); return v * e * (Math.sin(w * x) + 0.55 * Math.sin(w * 1.004 * x + j) + 0.22 * Math.sin(2 * w * x + Math.sin(x * 0.7))); }); });
    const M = [C[2] + 12, C[4] + 12, C[3] + 12, C[4] + 12]; for (let q = 0; q < 4; q++) { const tt = t + q * (LEN / 4) + (q % 2 ? 0.2 : 0); if (rnd() < 0.2 || tt > dur - 2) continue; const w = 2 * Math.PI * hz(M[(q + k) % 4]), v = 0.075 * calm(tt); add(tt, 2.8, (x, i) => v * Math.min(1, i / 160) * Math.exp(-2.1 * x) * (Math.sin(w * x) + 0.3 * Math.exp(-5 * x) * Math.sin(3.98 * w * x))); } }
  for (let t = 0.5; t < dur - 1; t += 1.02) for (const [d, a] of [[0, 0.2], [0.27, 0.12]]) add(t + d, 0.4, (x, i) => a * calm(t) * Math.min(1, i / 90) * Math.exp(-13 * x) * Math.sin(2 * Math.PI * (48 * x + 0.9 * (1 - Math.exp(-30 * x)))));
}
// a small room, then level and fades
const D1 = Math.floor(0.097 * SR), D2 = Math.floor(0.173 * SR); for (let i = D2; i < N; i++) buf[i] += 0.16 * buf[i - D1] + 0.13 * buf[i - D2];
const LV = opt("levels", "").split(",").filter(Boolean).map(Number), open = opt("open", "").split(",").filter(Boolean).map((x) => x.split("-").map(Number));
if (LV.length || open.length) {
  const marks = [{ t: 0, v: LV[0] ?? 1 }, ...Object.entries(tl.blocks).filter(([k]) => /^sec-\d+$/.test(k)).sort((a, b) => a[1].start - b[1].start).map(([, b], i) => ({ t: b.start, v: LV[i] ?? 1 }))], G = new Float32Array(N).fill(1), S = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  for (let i = 0, k = 0; i < N; i++) { const t = i / SR; while (k + 1 < marks.length && marks[k + 1].t <= t) k++; const a = marks[Math.max(0, k - 1)].v; G[i] = 0.35 + 0.65 * (a + (marks[k].v - a) * S((t - marks[k].t) / 4)); }
  for (const [a, b] of open) for (let i = Math.max(0, Math.floor((a - 0.4) * SR)); i < Math.min(N, (b + 0.8) * SR); i++) { const t = i / SR; G[i] *= 1 - 0.68 * S((t - a + 0.4) / 0.6) * S((b + 0.8 - t) / 0.9); }
  for (let i = 0; i < N; i++) buf[i] *= G[i];
}
let pk = 0; for (const v of buf) pk = Math.max(pk, Math.abs(v)); const o = Buffer.alloc(44 + N * 2); o.write("RIFF", 0); o.writeUInt32LE(36 + N * 2, 4); o.write("WAVEfmt ", 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(1, 22); o.writeUInt32LE(SR, 24); o.writeUInt32LE(SR * 2, 28); o.writeUInt16LE(2, 32); o.writeUInt16LE(16, 34); o.write("data", 36); o.writeUInt32LE(N * 2, 40);
for (let i = 0; i < N; i++) { const t = i / SR, f = Math.min(1, t / 0.8) * Math.min(1, Math.max(0, (dur - t) / 1.2)); o.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round((buf[i] / pk) * 0.8 * f * 32767))), 44 + i * 2); }
fs.writeFileSync(out, o); console.log(out, dur.toFixed(1) + "s");
