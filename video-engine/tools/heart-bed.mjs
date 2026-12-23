#!/usr/bin/env node
/**
 * A tender score for animal and people stories, written to fit one video: a felt piano or a kalimba over warm strings. How full
 * it plays follows the story, chapter by chapter. Synthesised here, so there is no licence to clear.
 *
 *   node tools/heart-bed.mjs TIMELINE.json OUT.wav --lead kalimba|piano [--levels 0.4,0.3,0.7,…] [--rest LINE_ID,LINE_ID]
 *
 * --levels: one number (0 quiet … 1 full) per chapter; the opening plays at 0.55, the goodbye at the last chapter's level.
 * --rest:   the music almost stops in the pause after these lines.
 */
import fs from "node:fs";
const [tlFile, out, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf("--" + k); return i >= 0 ? rest[i + 1] : d; };
const tl = JSON.parse(fs.readFileSync(tlFile, "utf8")), SR = 44100, dur = tl.duration, N = Math.ceil((dur + 1) * SR), L = new Float32Array(N), R = new Float32Array(N);
const kal = opt("lead", "piano") === "kalimba", LV = opt("levels", "").split(",").filter(Boolean).map(Number);
const secs = Object.entries(tl.blocks).filter(([k]) => /^sec-\d+$/.test(k)).sort((a, b) => a[1].start - b[1].start).map(([, b], i) => ({ t: b.start, v: LV[i] ?? 0.6 }));
const lines = Object.values(tl.blocks).flatMap((b) => b.lines), quiet = lines.filter((l) => opt("rest", "").split(",").includes(l.id)).map((l) => [l.end - 0.4, l.end + 1.2]);
const marks = [{ t: 0, v: 0.55 }, ...secs];
const level = (t) => { let k = 0; while (k + 1 < marks.length && marks[k + 1].t <= t) k++; const a = marks[Math.max(0, k - 1)].v, p = Math.min(1, (t - marks[k].t) / 5); return (a + (marks[k].v - a) * p) * (quiet.some(([x, y]) => t >= x && t <= y) ? 0.12 : 1); };
let seed = 23; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296), hz = (m) => 440 * 2 ** ((m - 69) / 12);
const add = (t, len, pan, f) => { const a = Math.floor(t * SR), n = Math.min(N - a, Math.floor(len * SR)), l = Math.cos(((pan + 1) * Math.PI) / 4), r = Math.sin(((pan + 1) * Math.PI) / 4); if (a < 0) return; for (let i = 0; i < n; i++) { const v = f(i / SR, i, n); L[a + i] += v * l; R[a + i] += v * r; } };
const note = (t, m, v) => { const w = 2 * Math.PI * hz(m), pan = (m - 66) / 40; kal ? add(t, 2.4, pan, (x, i, n) => v * Math.min(1, i / 50) * Math.min(1, (n - i) / 900) * (Math.exp(-2.6 * x) * Math.sin(w * x) + 0.25 * Math.exp(-9 * x) * Math.sin(5.4 * w * x) * (m < 80 ? 1 : 0.3) + 0.16 * Math.exp(-5 * x) * Math.sin(2 * w * x))) : add(t, 4.2, pan, (x, i, n) => v * Math.min(1, i / 180) * Math.min(1, (n - i) / 1500) * (Math.exp(-1.25 * x) * Math.sin(w * x) + 0.4 * Math.exp(-2.2 * x) * Math.sin(2.001 * w * x) + 0.16 * Math.exp(-3.6 * x) * Math.sin(3.004 * w * x) + 0.05 * Math.exp(-6 * x) * Math.sin(4.01 * w * x))); };
const strings = (t, len, m, v, pan) => { for (const d of [-0.0022, 0, 0.0026]) { const w = 2 * Math.PI * hz(m) * (1 + d), ph = rnd() * 6; add(t, len + 1.8, pan + d * 90, (x) => { const e = Math.min(1, x / 1.5) * Math.min(1, Math.max(0, (len + 1.8 - x) / 1.8)), vb = 0.35 * Math.sin(2 * Math.PI * 4.6 * x + ph) * Math.min(1, x / 2); return (v / 3) * e * level(t + x) * (Math.sin(w * x + ph + vb) + 0.42 * Math.sin(2 * w * x + vb) + 0.2 * Math.sin(3 * w * x) + 0.08 * Math.sin(4 * w * x)); }); } };
// major and open; the sixth and fourth chords carry the ache, the way home is always I
const P = kal ? [[53, 60, 65, 69, 72], [50, 57, 62, 65, 69], [46, 53, 62, 65, 70], [48, 55, 60, 64, 67]] : [[48, 55, 60, 64, 67], [45, 52, 60, 64, 69], [41, 48, 57, 60, 65], [43, 50, 59, 62, 67], [48, 55, 60, 64, 67], [40, 47, 59, 64, 67], [41, 48, 57, 60, 69], [43, 50, 59, 62, 65]];
const BAR = kal ? 3.3 : 3.75, PAT = kal ? [0, 2, 4, 3, 5, 2, 4, 3] : [0, 2, 3, 4, 3, 5, 3, 2], last = Math.floor((dur - 5) / BAR);
for (let k = 0; k <= last + 1; k++) {
  const t = 0.15 + k * BAR; if (t > dur - 1.5) break; const end = k >= last, C = end ? P[0] : P[k % P.length], q = level(t), oct = C.concat(C[2] + 12);
  strings(t, BAR, C[0] , 0.055, -0.3); strings(t, BAR, C[2], 0.045 , 0.1); strings(t, BAR, C[3], 0.045, 0.35); if (q > 0.55) strings(t, BAR, C[4], 0.05 * (q - 0.4), -0.1); if (q > 0.8) strings(t, BAR, C[4] + 12, 0.05 * (q - 0.6), 0.45);
  if (end) { oct.forEach((m, i) => note(t + i * 0.16, m + (kal ? 12 : 0), 0.13)); break; }
  PAT.forEach((s, j) => { const tt = t + (j * BAR) / 8 + (rnd() - 0.5) * 0.02, l = level(tt); if (l < 0.2 && j % 4) return; if (l < 0.45 && j % 2) return; note(tt, oct[s] + (kal ? 12 : 0), (j ? 0.075 : 0.105) * (0.45 + 0.65 * l) * (0.85 + rnd() * 0.3)); });
  // a small tune on top when the story is hopeful
  if (q > 0.62) [[0, 4], [3, 5], [5, 3]].forEach(([j, s], i) => (k + i) % 3 && note(t + (j * BAR) / 8 + 0.01, oct[s] + 12 + (kal ? 12 : 0), 0.062 * q));
}
// a small warm room, then level and fades
for (const [B, d1, d2] of [[L, 0.083, 0.151], [R, 0.097, 0.137]]) { const a = Math.floor(d1 * SR), b = Math.floor(d2 * SR); let lp = 0; for (let i = b; i < N; i++) { lp += 0.25 * (0.2 * B[i - a] + 0.17 * B[i - b] - lp); B[i] += lp; } }
let pk = 0; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
const o = Buffer.alloc(44 + N * 4); o.write("RIFF", 0); o.writeUInt32LE(36 + N * 4, 4); o.write("WAVEfmt ", 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(2, 22); o.writeUInt32LE(SR, 24); o.writeUInt32LE(SR * 4, 28); o.writeUInt16LE(4, 32); o.writeUInt16LE(16, 34); o.write("data", 36); o.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { const t = i / SR, f = Math.min(1, t / 0.8) * Math.min(1, Math.max(0, (dur - t) / 1.6)), c = (x) => Math.max(-32767, Math.min(32767, Math.round((x / pk) * 0.8 * f * 32767))); o.writeInt16LE(c(L[i]), 44 + i * 4); o.writeInt16LE(c(R[i]), 46 + i * 4); }
fs.writeFileSync(out, o); console.log(out, dur.toFixed(1) + "s", "peak", pk.toFixed(2));
