#!/usr/bin/env node
/**
 * A festive street score for celebration stories: a dhol-style beat (low "dha", high "tin"), claps, a plucked one-string tune and
 * a warm drone. How busy it is follows the chapters. Synthesised here, so there is no licence to clear.
 *
 *   node tools/fest-bed.mjs TIMELINE.json OUT.wav [--levels 0.5,0.7,0.8,…] [--rest LINE_ID,LINE_ID] [--open 12.0-15.5,…]
 *
 * --levels: one number (0 drone only … 1 full street) per chapter; --rest: the drums stop while these lines are spoken;
 * --open: stretches (seconds) where the whole score steps back so a clip's own sound is heard.
 */
import fs from "node:fs";
const [tlFile, out, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf("--" + k); return i >= 0 ? rest[i + 1] : d; };
const tl = JSON.parse(fs.readFileSync(tlFile, "utf8")), SR = 44100, dur = tl.duration, N = Math.ceil((dur + 1) * SR), L = new Float32Array(N), R = new Float32Array(N);
const LV = opt("levels", "").split(",").filter(Boolean).map(Number), secs = Object.entries(tl.blocks).filter(([k]) => /^sec-\d+$/.test(k)).sort((a, b) => a[1].start - b[1].start).map(([, b], i) => ({ t: b.start, v: LV[i] ?? 0.7 }));
const quiet = Object.values(tl.blocks).flatMap((b) => b.lines).filter((l) => opt("rest", "").split(",").includes(l.id)).map((l) => [l.start - 0.3, l.end + 0.2]);
const marks = [{ t: 0, v: 0.75 }, ...secs], level = (t) => { let k = 0; while (k + 1 < marks.length && marks[k + 1].t <= t) k++; return quiet.some(([a, b]) => t >= a && t <= b) ? 0.1 : marks[k].v; };
let seed = 9; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296), hz = (m) => 440 * 2 ** ((m - 69) / 12), TAU = Math.PI * 2;
const add = (t, len, pan, f) => { const a = Math.floor(t * SR), n = Math.min(N - a, Math.floor(len * SR)), l = Math.cos(((pan + 1) * Math.PI) / 4), r = Math.sin(((pan + 1) * Math.PI) / 4); if (a < 0) return; for (let i = 0; i < n; i++) { const v = f(i / SR, i, n); L[a + i] += v * l; R[a + i] += v * r; } };
const dha = (t, v) => add(t, 0.42, -0.12, (x) => v * Math.min(1, x * 900) * Math.exp(-9 * x) * Math.sin(TAU * (62 * x + 2.1 * (1 - Math.exp(-26 * x)))));
const tin = (t, v) => { let p = 0; add(t, 0.12, 0.2, (x) => { const n = rnd() * 2 - 1, h = n - p; p = n; return v * Math.min(1, x * 2500) * (Math.exp(-46 * x) * (0.55 * Math.sin(TAU * 392 * x) + 0.3 * Math.sin(TAU * 611 * x)) + 0.22 * h * Math.exp(-90 * x)); }); };
const clap = (t, v) => { let p = 0; for (const d of [0, 0.011, 0.023]) add(t + d, 0.11, 0.35 - d * 20, (x) => { const n = rnd() * 2 - 1; p += 0.45 * (n - p); return v * (n - p) * Math.exp(-48 * x); }); };
const pluck = (t, m, v) => { const w = TAU * hz(m); add(t, 0.55, 0.15, (x, i, n) => v * Math.min(1, i / 40) * Math.min(1, (n - i) / 600) * Math.exp(-7 * x) * (Math.sin(w * x) + 0.5 * Math.sin(2 * w * x + 0.4) + 0.24 * Math.sin(3 * w * x) + 0.1 * Math.sin(5 * w * x))); };
const BPM = 98, B = 60 / BPM, BAR = B * 4, S = B / 6; /* swung eighths: 4 + 2 of six */
for (const [m, v, pan] of [[38, 0.05, -0.3], [45, 0.04, 0.3], [50, 0.03, 0], [57, 0.018, 0.4]]) { const w = TAU * hz(m); add(0, dur + 0.8, pan, (x) => v * (0.75 + 0.25 * Math.sin(x * 0.7 + m)) * (Math.sin(w * x) + 0.4 * Math.sin(2 * w * x) + 0.2 * Math.sin(3 * w * x + Math.sin(x * 2)))); }
const TUNE = [[62, 0, 66, 67, 69, 0, 67, 66], [62, 0, 66, 67, 69, 71, 69, 0], [74, 0, 71, 69, 67, 0, 66, 67], [69, 67, 66, 64, 62, 0, 62, 0]], last = Math.floor((dur - 3.2) / BAR);
for (let k = 0; k <= last; k++) for (let j = 0; j < 8; j++) {
  const t = 0.05 + k * BAR + Math.floor(j / 2) * B + (j % 2 ? 4 * S : 0), q = level(t); if (t > dur - 2.4) break;
  if (q >= 0.3 && [0, 3, 4].includes(j)) dha(t, (j ? 0.3 : 0.42) * q); if (q >= 0.55 && j === 6 && k % 2) dha(t, 0.26 * q);
  if (q >= 0.3 && (j % 2 || q > 0.6)) tin(t, (j % 2 ? 0.17 : 0.1) * q * (0.85 + rnd() * 0.3)); if (q > 0.75 && j % 2 === 0) tin(t + 2 * S, 0.06 * q);
  if (q >= 0.7 && (j === 2 || j === 6)) clap(t, 0.2 * q);
  const m = TUNE[Math.floor(k / 1) % 4][j]; if (m && q >= 0.25 && (q > 0.5 || j % 4 === 0) && k % 8 < 6) pluck(t, m + 12, 0.085 * (0.5 + 0.5 * q));
  if (k % 8 === 7 && q > 0.6 && j > 3) for (let i = 0; i < 3; i++) tin(t + i * S * (j % 2 ? 0.66 : 1.33), 0.09 * q);
}
{ const t = 0.05 + (last + 1) * BAR; if (t < dur - 0.6) { dha(t, 0.45); clap(t, 0.2); pluck(t, 74, 0.12); pluck(t, 62, 0.1); } }
for (const [X, d] of [[L, 0.071], [R, 0.089]]) { const a = Math.floor(d * SR); let lp = 0; for (let i = a; i < N; i++) { lp += 0.3 * (0.16 * X[i - a] - lp); X[i] += lp; } }
for (const [a, b] of opt("open", "").split(",").filter(Boolean).map((x) => x.split("-").map(Number))) for (let i = Math.max(0, Math.floor((a - 0.2) * SR)); i < Math.min(N, (b + 0.3) * SR); i++) {
  const t = i / SR, g = 1 - 0.7 * Math.min(1, Math.max(0, (t - a + 0.2) / 0.35)) * Math.min(1, Math.max(0, (b + 0.3 - t) / 0.45)); L[i] *= g; R[i] *= g; }
let pk = 0; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
const o = Buffer.alloc(44 + N * 4); o.write("RIFF", 0); o.writeUInt32LE(36 + N * 4, 4); o.write("WAVEfmt ", 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(2, 22); o.writeUInt32LE(SR, 24); o.writeUInt32LE(SR * 4, 28); o.writeUInt16LE(4, 32); o.writeUInt16LE(16, 34); o.write("data", 36); o.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { const t = i / SR, f = Math.min(1, t / 0.3) * Math.min(1, Math.max(0, (dur - t) / 1.6)), c = (x) => Math.max(-32767, Math.min(32767, Math.round((x / pk) * 0.8 * f * 32767))); o.writeInt16LE(c(L[i]), 44 + i * 4); o.writeInt16LE(c(R[i]), 46 + i * 4); }
fs.writeFileSync(out, o); console.log(out, dur.toFixed(1) + "s", "peak", pk.toFixed(2));
