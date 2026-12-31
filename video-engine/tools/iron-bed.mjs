#!/usr/bin/env node
/**
 * A score with two sides for a dark cathedral story. IRON: pipe organ, low racing strings, a men's choir, slow drums and an anvil, D minor.
 * GOLD: the small man in the big story, plucked strings, a soft bass and single bell notes in D major, light and a little sly.
 * Every chapter chooses its side; the organ swells into each new one. Synthesised here, so there is no licence to clear.
 *
 *   node tools/iron-bed.mjs TIMELINE.json OUT.wav [--levels 0.5,0.8,-0.6,…] [--open 12.0-15.5,…]
 *
 * --levels: one number per chapter, the outro last, 0 quiet … 1 full. A NEGATIVE number is the gold side at that strength.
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
/** organ pipe: a stack of whole-number partials that breathe a little against each other */
const pipe = (t, len, m, v, pan) => { const w = TAU * hz(m), P = [[1, 1], [2, 0.62], [3, 0.3], [4, 0.34], [6, 0.13], [8, 0.1]].map(([k, g]) => [k * w * (1 + (rnd() - 0.5) * 0.0012), g, rnd() * TAU]); add(t, len, pan, (x) => { let s = 0; for (const [q, g, p] of P) s += g * Math.sin(q * x + p); return v * s * env(x, len, 0.18, 0.5) * (0.93 + 0.07 * Math.sin(TAU * 4.6 * x + pan)); }); };
/** men's choir on "ah": three slightly out-of-tune saws through the vowel's two resonances */
const choir = (t, len, m, v, pan) => { for (const d of [-0.07, 0.05]) { let ph = rnd(), z1 = 0, z2 = 0, y1 = 0, y2 = 0; const w = hz(m + d) / SR, bp = (f, q) => { const k = 2 * Math.cos((TAU * f) / SR), r = Math.exp((-Math.PI * f) / (q * SR)); return [k * r, -r * r, 1 - r]; }, [a1, b1, g1] = bp(620, 7), [a2, b2, g2] = bp(1050, 9); let u1 = 0, u2 = 0; add(t, len, pan + d * 4, (x) => { ph += w * (1 + 0.004 * Math.sin(TAU * 5.1 * x + d * 40)); const s = 2 * (ph % 1) - 1, o1 = g1 * s + a1 * z1 + b1 * z2, o2 = g2 * s + a2 * u1 + b2 * u2; z2 = z1; z1 = o1; u2 = u1; u1 = o2; y1 += 0.3 * (o1 + 0.7 * o2 - y1); y2 = y1; return v * 0.42 * y2 * env(x, len, 0.5, 0.7); }); } };
const str = (t, m, v, pan) => { let ph = rnd(), q = rnd(), y = 0; const w = hz(m) / SR, w2 = hz(m + 0.07) / SR; add(t, 0.24, pan, (x, i, n) => { ph += w; q += w2; y += 0.2 * ((ph % 1) + (q % 1) - 1 - y); return v * y * Math.min(1, i / 160) * Math.exp(-8 * x) * Math.min(1, (n - i) / 500); }); };
const drum = (t, v, f = 48, pan = 0) => { let p = 0; add(t, 1.1, pan, (x) => { p += 0.1 * (rnd() * 2 - 1 - p); return v * (Math.min(1, x * 600) * Math.exp(-4.4 * x) * Math.sin(TAU * (f * x + 2.2 * (1 - Math.exp(-18 * x)))) + 1.2 * p * Math.exp(-20 * x)); }); };
const anvil = (t, v) => { for (const [f, g, d] of [[523, 0.6, 5], [1187, 1, 7], [1931, 0.7, 9], [3110, 0.4, 13]]) add(t, 1, 0.3, (x) => v * g * Math.sin(TAU * f * x) * Math.exp(-d * x) * Math.min(1, x * 900)); };
/** a plucked string (a filtered delay line) */
const pluck = (t, m, v, pan, soft = 0.5) => { const n = Math.max(2, Math.round(SR / hz(m))), b = new Float32Array(n); let y = 0; for (let i = 0; i < n; i++) { y += (1 - soft * 0.8) * (rnd() * 2 - 1 - y); b[i] = y; } let i = 0; add(t, 1.1, pan, (x) => { const k = i % n, s = b[k]; b[k] = 0.4975 * (b[k] + b[(k + 1) % n]); i++; return v * s * Math.exp(-2.6 * x); }); };
const bell = (t, m, v, pan) => { const w = TAU * hz(m); add(t, 1.8, pan, (x) => v * Math.min(1, x * 500) * (Math.sin(w * x) * Math.exp(-2.4 * x) + 0.35 * Math.sin(2.76 * w * x) * Math.exp(-5 * x))); };
const swell = (t, len, v) => { let y = 0; const w = TAU * hz(26); add(t, len, 0, (x) => { const u = x / len, n = rnd() * 2 - 1; y += (0.01 + 0.16 * u * u) * (n - y); return v * u * u * (0.8 * y + 0.5 * Math.sin(w * x) + 0.3 * Math.sin(2 * w * x)); }); };
const BPM = 96, B = 60 / BPM, BAR = B * 4, IRON = [[38, 62, 65, 69], [34, 58, 62, 65], [43, 58, 62, 67], [33, 57, 61, 64]], GOLD = [[38, 62, 66, 69], [35, 59, 62, 66], [43, 59, 62, 67], [45, 57, 61, 64]];
for (let k = 0; k * BAR < dur - 1.5; k++) { const t = k * BAR, q = level(t + 0.05), l = Math.abs(q), h = k % 4;
  if (q >= 0) { const C = IRON[h], len = BAR * 1.08; pipe(t, len, C[0] - 12, 0.035 + 0.022 * l, 0); pipe(t, len, C[0], 0.05 + 0.03 * l, -0.1); if (l > 0.3) C.slice(1).forEach((m, i) => pipe(t, len, m - 12, 0.02 + 0.022 * l, i * 0.5 - 0.5)); if (l > 0.55) C.slice(1).forEach((m, i) => choir(t, len, m - 12, 0.05 + 0.07 * l, i * 0.6 - 0.6));
    for (let j = 0; j < 16; j++) { const u = t + (j * B) / 4, v = level(u); if (v > 0.45 && u < dur - 2) str(u, C[0] + [12, 12, 19, 12, 24, 12, 19, 12, 12, 24, 12, 19, 27, 24, 19, 12][j], 0.3 * v * (j % 4 ? 0.62 : 1), j % 2 ? 0.4 : -0.4); }
    if (l > 0.5) { drum(t, 0.34 * l, 46); if (l > 0.7) { drum(t + B * 2.5, 0.2 * l, 58, 0.2); drum(t + B * 3, 0.26 * l, 52, -0.2); } if (l > 0.75) anvil(t + B * 2, 0.03 * l); } }
  else { const C = GOLD[h]; pluck(t, C[0], 0.7 * l, 0, 0.9); pluck(t + B * 2.5, C[0] + 7, 0.45 * l, 0, 0.9); [1, 2, 3, 2, 1, 3, 2].forEach((c, j) => { const u = t + B * (0.5 + j * 0.5); if (level(u) < 0) pluck(u, C[c] + (j === 5 ? 12 : 0), 0.42 * l * (j % 2 ? 0.75 : 1), j % 2 ? 0.45 : -0.35); }); if (h % 2) bell(t + B * 3, C[2] + 24, 0.05 * l, 0.3); C.slice(1).forEach((m, i) => pipe(t, BAR * 1.06, m, 0.006 * l + 0.004, i * 0.5 - 0.5)); } }
const G = new Float32Array(N).fill(1); for (const [a, b] of open) for (let i = Math.max(0, Math.floor((a - 0.2) * SR)); i < Math.min(N, (b + 0.1) * SR); i++) { const t = i / SR, g = 1 - 0.88 * Math.min(1, Math.max(0, (t - a + 0.2) / 0.25)) * Math.min(1, Math.max(0, (b + 0.1 - t) / 0.15)); G[i] = Math.min(G[i], g); }
for (let i = 0; i < N; i++) { L[i] *= G[i]; R[i] *= G[i]; }
for (const s of secs) if (s.v > 0.4) { swell(s.t - 1.4, 1.38, 0.3 * s.v); drum(s.t, 0.5 * s.v, 40); }
drum(0.02, 0.5, 40); const E = Math.max(0, dur - 3); for (const m of [26, 38, 50, 57, 62, 66]) pipe(E, 3.4, m, 0.05, (m % 5) * 0.2 - 0.4); drum(E, 0.5, 40);
/* the stone room: a few late echoes, darker each time */
for (const [X, D] of [[L, [0.061, 0.143, 0.271]], [R, [0.079, 0.167, 0.311]]]) { const dry = X.slice(); D.forEach((d, j) => { const a = Math.floor(d * SR), k = 0.3 - 0.08 * j; let lp = 0; for (let i = a; i < N; i++) { lp += k * ((j ? 0.2 : 0.26) * X[i - a] - lp); X[i] += lp; } }); for (let i = 0; i < N; i++) X[i] = 0.35 * dry[i] + 0.65 * X[i]; }
/* loud peaks are rounded off gently; the gain follows the music itself, so the organ never distorts */
let top = 0; for (let i = 0; i < N; i++) top = Math.max(top, Math.abs(L[i]), Math.abs(R[i])); console.log("before", top.toFixed(2)); const drive = 0.95 / top;
let pk = 0; for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i] * drive); R[i] = Math.tanh(R[i] * drive); pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); }
const o = Buffer.alloc(44 + N * 4); o.write("RIFF", 0); o.writeUInt32LE(36 + N * 4, 4); o.write("WAVEfmt ", 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(2, 22); o.writeUInt32LE(SR, 24); o.writeUInt32LE(SR * 4, 28); o.writeUInt16LE(4, 32); o.writeUInt16LE(16, 34); o.write("data", 36); o.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { const t = i / SR, f = Math.min(1, t / 0.02) * Math.min(1, Math.max(0, (dur - t) / 0.9)), c = (x) => Math.max(-32767, Math.min(32767, Math.round((x / pk) * 0.86 * f * 32767))); o.writeInt16LE(c(L[i]), 44 + i * 4); o.writeInt16LE(c(R[i]), 46 + i * 4); }
fs.writeFileSync(out, o); console.log(out, dur.toFixed(1) + "s", "peak", pk.toFixed(2));
