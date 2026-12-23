#!/usr/bin/env node
/**
 * A soft felt-piano score written to fit one video: calm in the open, warm in the middle, thin in the sad chapter with real
 * silence around the hardest line, hopeful at the end. Synthesised here, so there is no licence to clear.
 *
 *   node tools/piano-bed.mjs TIMELINE.json OUT.wav [--sad N] [--quiet LINE_ID] [--bells]     (N = index of the sad chapter; --bells adds soft Christmas bells)
 *   video-maker … --music OUT.wav
 */
import fs from "node:fs";
const [tlFile, out, ...rest] = process.argv.slice(2);
const opt = (k, d) => { const i = rest.indexOf("--" + k); return i >= 0 ? rest[i + 1] : d; };
const tl = JSON.parse(fs.readFileSync(tlFile, "utf8"));
const SR = 44100;
const dur = tl.duration;
const buf = new Float32Array(Math.ceil((dur + 1) * SR));
const sad = tl.blocks["sec-" + opt("sad", "-1")];
const lines = Object.values(tl.blocks).flatMap((b) => b.lines);
const q = lines.find((l) => l.id === opt("quiet", ""));
const hope = sad ? sad.end : dur;
let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
function note(t, midi, vel, len = 4.5) {
  const f = 440 * 2 ** ((midi - 69) / 12);
  const a0 = Math.floor(t * SR);
  const N = Math.min(buf.length - a0, Math.floor(len * SR));
  if (a0 < 0 || N <= 0) return;
  const H = [1, 0.42, 0.2, 0.1, 0.05, 0.025];
  for (let h = 0; h < H.length; h++) {
    const fh = f * (h + 1) * Math.sqrt(1 + 0.0004 * (h + 1) ** 2);
    if (fh > 6000) break;
    const w = (2 * Math.PI * fh) / SR;
    const k = (0.75 + h * 0.75 + f / 900) / SR;
    const amp = vel * H[h];
    const ph = rnd() * 6;
    for (let i = 0; i < N; i++) {
      const at = i < 500 ? i / 500 : 1; // felt: a soft attack
      const tail = i > N - 6000 ? (N - i) / 6000 : 1;
      buf[a0 + i] += amp * at * tail * Math.exp(-k * i) * Math.sin(w * i + ph);
    }
  }
}
// a small glass bell: two detuned partials that ring on
const bells = rest.includes("--bells");
function bell(t, midi, vel) {
  const f = 440 * 2 ** ((midi - 69) / 12), a0 = Math.floor(t * SR), N = Math.min(buf.length - a0, 3 * SR);
  if (a0 < 0) return;
  for (const [m, a, d] of [[1, 1, 1.5], [2.76, 0.32, 3.2], [5.4, 0.1, 6]]) { const w = (2 * Math.PI * f * m) / SR; for (let i = 0; i < N; i++) buf[a0 + i] += vel * a * Math.min(1, i / 60) * Math.exp((-d * i) / SR) * Math.sin(w * i); }
}
// chords as [bass, tones…]
const WARM = [[41, 60, 65, 69], [48, 60, 64, 67], [50, 57, 62, 65], [46, 58, 62, 65]]; // F C Dm Bb
const SAD = [[38, 57, 62, 65], [46, 58, 62, 65], [43, 58, 62, 67], [45, 57, 61, 64]]; // Dm Bb Gm A
const HOPE = [[46, 58, 62, 65], [48, 60, 64, 67], [41, 60, 65, 69], [50, 57, 62, 69]]; // Bb C F Dm
const MEL = [72, 69, 77, 76, 74, 72, 69, 70];
let bar = 0;
for (let t = 0.2; t < dur - 1.5; bar++) {
  const inSad = sad && t >= sad.start - 1 && t < hope;
  const set = inSad ? SAD : t >= hope ? HOPE : WARM;
  const ch = set[bar % 4];
  const L = inSad ? 4.8 : 3.8; // seconds per bar
  if (q && t > q.start - 2.2 && t < q.end + 1.2) { t += 0.4; continue; } // nothing under the hardest line
  const v = inSad ? 0.1 : 0.13;
  note(t, ch[0], v * 1.1, 6);
  if (inSad) { note(t + 1.2, ch[1], v * 0.7); note(t + 2.4, ch[3], v * 0.75); }
  else {
    const st = L / 8;
    [1, 2, 3, 2, 3, 2, 1].forEach((c, k) => note(t + (k + 1) * st + rnd() * 0.02, ch[c], v * (0.5 + rnd() * 0.2), 3.2));
  }
  if (bar % 2 === 0) note(t + (inSad ? 0 : 0.02), MEL[(bar / 2 + (t >= hope ? 3 : 0)) % MEL.length], v * 0.95, 5);
  if (bells && !inSad) [0, 3, 5].forEach((k) => bell(t + (k * L) / 8, ch[1 + ((k + bar) % 3)] + 24, 0.022 + (k ? 0 : 0.012)));
  t += L;
}
// a small warm room
const D = [1557, 2473, 3911, 5303].map((d) => ({ d, g: 0.24 }));
const dry = buf.slice();
for (const { d, g } of D) for (let i = d; i < buf.length; i++) buf[i] += dry[i - d] * g * 0.6 + (i > d * 3 ? buf[i - d * 3] * 0.12 : 0);
let peak = 0;
for (let i = 0; i < buf.length; i++) {
  const s = i / SR;
  buf[i] *= Math.min(1, s / 1.2) * Math.min(1, Math.max(0, (dur - s) / 3));
  peak = Math.max(peak, Math.abs(buf[i]));
}
const pcm = Buffer.alloc(44 + buf.length * 2);
pcm.write("RIFF", 0); pcm.writeUInt32LE(36 + buf.length * 2, 4); pcm.write("WAVEfmt ", 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22);
pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write("data", 36); pcm.writeUInt32LE(buf.length * 2, 40);
for (let i = 0; i < buf.length; i++) pcm.writeInt16LE(Math.round((buf[i] / peak) * 0.9 * 32767), 44 + i * 2);
fs.writeFileSync(out, pcm);
console.log("wrote", out, dur.toFixed(1) + "s");
