import * as fs from "fs";
import * as path from "path";
import { spawnSync } from "child_process";
import { FFMPEG, sh } from "./util.js";
import { Timeline } from "./schedule.js";

const RATE = 48000;

/* Interface sounds, synthesised locally so there is nothing to license. */
const SFX: Record<string, string> = {
  key: "aevalsrc='0.55*(random(0)*2-1)*exp(-160*t)':d=0.05,highpass=f=1500,lowpass=f=6500",
  click: "aevalsrc='0.7*(random(0)*2-1)*exp(-220*t)+0.35*sin(2*PI*1700*t)*exp(-90*t)':d=0.06,highpass=f=900",
  enter: "aevalsrc='0.6*(random(0)*2-1)*exp(-120*t)+0.5*sin(2*PI*190*t)*exp(-30*t)':d=0.12,lowpass=f=5000",
  whoosh: "aevalsrc='0.35*(random(0)*2-1)*sin(PI*t/0.55)':d=0.55,bandpass=f=900:w=1400",
  pop: "aevalsrc='0.35*sin(2*PI*(420+1800*t)*t)*exp(-28*t)':d=0.14",
  tick: "aevalsrc='0.28*sin(2*PI*1480*t)*exp(-55*t)':d=0.09",
  blip: "aevalsrc='0.18*sin(2*PI*980*t)*exp(-45*t)':d=0.09",
  chime: "aevalsrc='0.22*(sin(2*PI*880*t)+0.55*sin(2*PI*1318.5*t)+0.3*sin(2*PI*1760*t))*exp(-3.6*t)':d=1.3",
  rise: "aevalsrc='0.12*sin(2*PI*(260+300*t)*t)*sin(PI*t/0.9)':d=0.9",
  boom: "aevalsrc='0.9*sin(2*PI*(58-20*t)*t)*exp(-5*t)+0.25*(random(0)*2-1)*exp(-40*t)':d=0.9,lowpass=f=900",
  morph: "aevalsrc='0.16*sin(2*PI*(700+900*t)*t)*exp(-9*t)+0.08*sin(2*PI*(1400+1800*t)*t)*exp(-12*t)':d=0.35",
  riser: "aevalsrc='0.22*(random(0)*2-1)*(t/0.9)*(t/0.9)':d=0.9,bandpass=f=2200:w=2600",
};
const SFX_GAIN: Record<string, number> = { boom: 0.75, morph: 0.3, riser: 0.3, key: 0.32, click: 0.5, enter: 0.45, whoosh: 0.32, pop: 0.28, tick: 0.3, blip: 0.22, chime: 0.35, rise: 0.25 };

function decode(file: string): Float32Array {
  const r = spawnSync(FFMPEG, ["-v", "error", "-i", file, "-f", "f32le", "-ac", "1", "-ar", String(RATE), "-"], { maxBuffer: 1024 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`decode failed: ${file}`);
  const buf = r.stdout as Buffer;
  return new Float32Array(buf.buffer, buf.byteOffset, Math.floor(buf.byteLength / 4));
}

function synthSfx(dir: string): Map<string, Float32Array> {
  fs.mkdirSync(dir, { recursive: true });
  const out = new Map<string, Float32Array>();
  for (const [name, graph] of Object.entries(SFX)) {
    const f = path.join(dir, `${name}.wav`);
    if (!fs.existsSync(f)) sh(FFMPEG, ["-y", "-v", "error", "-f", "lavfi", "-i", graph, "-ac", "1", "-ar", String(RATE), f]);
    out.set(name, decode(f));
  }
  return out;
}

function addAt(dst: Float32Array, src: Float32Array, t: number, gain: number) {
  const off = Math.round(t * RATE);
  for (let i = 0; i < src.length && off + i < dst.length; i++) if (off + i >= 0) dst[off + i] += src[i] * gain;
}

/**
 * Background score, synthesised (nothing to license): a soft suspense pad whose chord changes with every scene,
 * a heartbeat pulse under the cold open, a riser into the twist, a beat of silence right before it, and a lift
 * at the end.
 */
function synthBed(n: number, tl: Timeline, twistAt?: number): Float32Array {
  const out = new Float32Array(n);
  const blocks = Object.values(tl.blocks).sort((a, b) => a.start - b.start);
  const CH = [
    [110, 130.81, 164.81], // A minor
    [87.31, 110, 130.81], // F
    [130.81, 164.81, 196], // C
    [98, 123.47, 146.83], // G
  ];
  const TENSE = [82.41, 116.54, 146.83]; // E · A# · D — unresolved
  const chordAt = (t: number) => {
    if (twistAt !== undefined && t >= twistAt - 2.5 && t < twistAt + 4) return TENSE;
    let k = 0;
    for (let i = 0; i < blocks.length; i++) if (blocks[i].start <= t) k = i;
    return CH[k % CH.length];
  };
  let lp = 0;
  const hookEnd = tl.blocks.hook ? tl.blocks.hook.end : 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const ch = chordAt(t);
    let v = 0;
    for (let k = 0; k < ch.length; k++) v += Math.sin(2 * Math.PI * ch[k] * t + k) * 0.5 + Math.sin(2 * Math.PI * ch[k] * 1.003 * t) * 0.35 + Math.sin(2 * Math.PI * ch[k] * 2 * t) * 0.08;
    v *= 0.6 + 0.4 * Math.sin(2 * Math.PI * 0.11 * t); // slow swell
    lp += (v - lp) * 0.04;
    let g = 0.03;
    // heartbeat under the cold open: two soft thumps per second
    if (t < hookEnd) {
      const ph = (t * 1.15) % 1;
      const thump = Math.exp(-ph * 18) + 0.6 * Math.exp(-Math.max(0, ph - 0.22) * 18) * (ph > 0.22 ? 1 : 0);
      lp += Math.sin(2 * Math.PI * 52 * t) * thump * 0.5;
    }
    if (twistAt !== undefined) {
      if (t > twistAt - 2.2 && t < twistAt - 0.5) g *= 1 + ((t - (twistAt - 2.2)) / 1.7) * 2.2; // riser
      if (t >= twistAt - 0.5 && t < twistAt) g = 0; // strategic silence
    }
    const end = tl.duration;
    if (t > end - 6) g *= 1.4; // lift for the finale
    g *= Math.min(1, t / 1.5) * Math.min(1, Math.max(0, (end - t) / 1.2));
    out[i] = lp * g;
  }
  return out;
}

export function mixAudio(tl: Timeline, cues: Array<{ t: number; type: string; gain: number }>, workDir: string, outFile: string, opts: { sfx: boolean; music?: string; bed?: boolean; twistAt?: number }) {
  const n = Math.ceil(tl.duration * RATE) + RATE;
  const voice = new Float32Array(n);
  for (const b of Object.values(tl.blocks)) for (const l of b.lines) addAt(voice, decode(l.file), l.clipStart, 1);

  const fx = new Float32Array(n);
  if (opts.sfx) {
    const bank = synthSfx(path.join(workDir, "sfx"));
    for (const c of cues) {
      const s = bank.get(c.type);
      if (s) addAt(fx, s, c.t, (SFX_GAIN[c.type] ?? 0.3) * (c.gain ?? 1));
    }
  }

  let music: Float32Array | null = null;
  if (opts.music && fs.existsSync(opts.music)) {
    const m = decode(opts.music);
    music = new Float32Array(n);
    for (let i = 0; i < n; i++) music[i] = m[i % m.length];
  } else if (opts.bed !== false) {
    music = synthBed(n, tl, opts.twistAt);
    for (let i = 0; i < n; i++) music[i] *= 8; // the mix below scales music by 0.12
  }

  // Duck sound effects and music under the voice.
  const env = new Float32Array(n);
  let e = 0;
  const att = Math.exp(-1 / (0.01 * RATE));
  const rel = Math.exp(-1 / (0.35 * RATE));
  for (let i = 0; i < n; i++) {
    const a = Math.abs(voice[i]);
    e = a > e ? att * e + (1 - att) * a : rel * e + (1 - rel) * a;
    env[i] = e;
  }
  const mix = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const duck = 1 - Math.min(0.55, env[i] * 4);
    let v = voice[i] + fx[i] * duck;
    if (music) v += music[i] * 0.12 * (1 - Math.min(0.7, env[i] * 6));
    mix[i] = v;
  }
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(mix[i]));
  const g = peak > 0.89 ? 0.89 / peak : 1;
  if (g !== 1) for (let i = 0; i < n; i++) mix[i] *= g;

  const raw = path.join(workDir, "mix.f32");
  fs.writeFileSync(raw, Buffer.from(mix.buffer, 0, Math.ceil(tl.duration * RATE) * 4));
  sh(FFMPEG, [
    "-y", "-v", "error", "-f", "f32le", "-ar", String(RATE), "-ac", "1", "-i", raw,
    "-af", "loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000", "-ac", "2", "-c:a", "aac", "-b:a", "192k", outFile,
  ]);
  fs.unlinkSync(raw);
}
