import * as fs from "fs";
import * as path from "path";
import { spawnSync } from "child_process";
import { FFMPEG, sh } from "./util.js";
import { wowSound } from "./wowsound.js";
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
  /* reaction sounds (sound design layer, see sounddesign.ts) */
  // deep "meme boom" hit with a short sub tail: punchlines, the cold-open reveal
  bass: "aevalsrc='0.95*sin(2*PI*(72-34*t)*t)*exp(-3.2*t)+0.35*sin(2*PI*(144-60*t)*t)*exp(-7*t)+0.2*(random(0)*2-1)*exp(-60*t)':d=1.1,lowpass=f=700",
  // record scratch: "wait, what?" right before a twist
  scratch: "aevalsrc='0.45*(random(0)*2-1)*sin(2*PI*(9+14*t)*t)*exp(-2.5*t)':d=0.42,bandpass=f=1300:w=1800",
  // bright notification ding: facts and numbers landing
  ding: "aevalsrc='0.3*(sin(2*PI*1318.5*t)+0.6*sin(2*PI*1975.5*t))*exp(-7*t)':d=0.6",
  // two-bell cash register: money, prices, box office
  cash: "aevalsrc='0.28*(sin(2*PI*2093*t)*exp(-9*t)+0.8*sin(2*PI*2637*(t-0.09))*exp(-8*(t-0.09))*gte(t,0.09))+0.25*(random(0)*2-1)*exp(-80*t)':d=0.7,highpass=f=500",
  // camera shutter: pictures and portraits snapping in
  shutter: "aevalsrc='0.6*(random(0)*2-1)*(exp(-90*t)+0.7*exp(-90*abs(t-0.07))*gte(t,0.06))':d=0.16,bandpass=f=3000:w=4000",
  // digital glitch: tech, warnings, "error" moments
  glitch: "aevalsrc='0.35*sgn(sin(2*PI*(180+900*floor(t*30)/30)*t))*exp(-6*t)':d=0.3,lowpass=f=5000",
  // short upward swoosh: "up next" teasers
  swoosh: "aevalsrc='0.4*(random(0)*2-1)*sin(PI*t/0.38)':d=0.38,bandpass=f=1600:w=2600,highpass=f=300",
  // soft heartbeat thump pair: suspense
  thump: "aevalsrc='0.9*sin(2*PI*52*t)*(exp(-22*t)+0.65*exp(-22*(t-0.24))*gte(t,0.24))':d=0.6,lowpass=f=200",
  /* The Daily Brief Kids palette (template/themes/kids): soft, playful, never harsh */
  // three rising bell sparkles: the reveal
  sparkle: "aevalsrc='0.16*(sin(2*PI*2637*t)*exp(-8*t)+0.8*sin(2*PI*3136*(t-0.07))*exp(-8*(t-0.07))*gte(t,0.07)+0.65*sin(2*PI*3951*(t-0.14))*exp(-8*(t-0.14))*gte(t,0.14))':d=0.8",
  // soft snare roll that grows for 2.5 s: the think-and-wait pause
  drumroll: "aevalsrc='0.32*(random(0)*2-1)*(0.55+0.45*sin(2*PI*16*t))*(0.35+0.65*t/2.5)':d=2.5,bandpass=f=1800:w=2400,lowpass=f=5000",
  // cartoon spring: jumps and the side character's wrong guess
  boing: "aevalsrc='0.35*sin(2*PI*(220*t+14*sin(2*PI*11*t)*exp(-3*t)))*exp(-4.5*t)':d=0.65",
  // a small crowd "yay" swell: right answers
  cheer: "aevalsrc='0.26*(random(0)*2-1)*sin(PI*t/1.4)*(0.7+0.3*sin(2*PI*6*t))':d=1.4,bandpass=f=1400:w=2200",
  // one hand clap
  clap: "aevalsrc='0.8*(random(0)*2-1)*(exp(-70*t)+0.4*exp(-70*abs(t-0.012))*gte(t,0.01))':d=0.12,bandpass=f=1500:w=2200",
  // one tick and one tock (one second): the clock during the wait
  ticktock: "aevalsrc='0.26*sin(2*PI*1800*t)*exp(-80*t)+0.26*sin(2*PI*1250*(t-0.5))*exp(-80*(t-0.5))*gte(t,0.5)':d=1",
  // crayon on paper: the letter tracing itself
  trace: "aevalsrc='0.12*(random(0)*2-1)*(0.6+0.4*sin(2*PI*7*t))':d=1.2,bandpass=f=3200:w=2400",
};
const SFX_GAIN: Record<string, number> = { sparkle: 0.3, drumroll: 0.22, boing: 0.3, cheer: 0.3, clap: 0.35, ticktock: 0.25, trace: 0.22, bass: 0.55, scratch: 0.32, ding: 0.26, cash: 0.28, shutter: 0.3, glitch: 0.22, swoosh: 0.3, thump: 0.5,  boom: 0.75, morph: 0.3, riser: 0.3, key: 0.32, click: 0.5, enter: 0.45, whoosh: 0.32, pop: 0.28, tick: 0.3, blip: 0.22, chime: 0.35, rise: 0.25 };

function decode(file: string, ch = 1): Float32Array {
  const r = spawnSync(FFMPEG, ["-v", "error", "-i", file, "-f", "f32le", "-ac", String(ch), "-ar", String(RATE), "-"], { maxBuffer: 1024 * 1024 * 1024 });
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

/** the first len seconds of a recording, with a soft end (0.8 s, or a third of a short one) */
function faded(s: Float32Array, len: number): Float32Array {
  const n = Math.min(s.length, Math.round(len * RATE)), o = s.slice(0, n), f = Math.min(Math.round(0.8 * RATE), Math.round(n / 3));
  for (let i = 0; i < f; i++) o[n - 1 - i] *= i / f;
  return o;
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
function synthBed(n: number, tl: Timeline, twistAt?: number, bright = false): Float32Array {
  const out = new Float32Array(n);
  const blocks = Object.values(tl.blocks).sort((a, b) => a.start - b.start);
  const CH = [
    [110, 130.81, 164.81], // A minor
    [87.31, 110, 130.81], // F
    [130.81, 164.81, 196], // C
    [98, 123.47, 146.83], // G
  ];
  const TENSE = [82.41, 116.54, 146.83]; // E · A# · D — unresolved
  // kids: a sunny major loop (C · F · G · C), never the tense chord
  const BRIGHT = [
    [130.81, 164.81, 196],
    [174.61, 220, 261.63],
    [196, 246.94, 293.66],
    [130.81, 164.81, 196],
  ];
  const chordAt = (t: number) => {
    if (bright) {
      let k = 0;
      for (let i = 0; i < blocks.length; i++) if (blocks[i].start <= t) k = i;
      return BRIGHT[k % BRIGHT.length];
    }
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

/**
 * Broadcast voice chain (see the audio skill): low-cut rumble, a little chest warmth, presence for clarity on
 * phone speakers, tame sibilance, gentle 2.5:1 compression so quiet words are not lost under the music.
 * Deliberately subtle: neural voices are already clean, this only makes them sit forward like a studio read.
 */
const VOICE_CHAIN = [
  "highpass=f=70",
  "equalizer=f=180:t=q:w=1.0:g=1.5",
  "equalizer=f=3200:t=q:w=1.2:g=2.0",
  "equalizer=f=9000:t=q:w=1.5:g=-1.0",
  "deesser=i=0.3:m=0.5:f=0.5",
  "acompressor=threshold=0.1:ratio=2.5:attack=8:release=140:makeup=1.5:knee=4",
].join(",");

/** Loudness target: -14 LUFS integrated, true peak -1 dBTP (YouTube, Shorts, Reels, TikTok). */
const LOUDNESS = { I: -14, TP: -1.0, LRA: 9 };

function processF32(buf: Float32Array, filter: string, workDir: string, name: string): Float32Array {
  const a = path.join(workDir, `${name}.in.f32`);
  const b = path.join(workDir, `${name}.out.f32`);
  fs.writeFileSync(a, Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength));
  sh(FFMPEG, ["-y", "-v", "error", "-f", "f32le", "-ar", String(RATE), "-ac", "1", "-i", a, "-af", filter, "-f", "f32le", "-ar", String(RATE), "-ac", "1", b]);
  const r = fs.readFileSync(b);
  fs.unlinkSync(a);
  fs.unlinkSync(b);
  const out = new Float32Array(buf.length);
  out.set(new Float32Array(r.buffer, r.byteOffset, Math.min(buf.length, Math.floor(r.byteLength / 4))));
  return out;
}

/** Fix plan step 2: a pause is never digital silence. Inside a clip tts.py fills built pauses with the voice's own
 *  room tone; between two placed lines of a scene the voice track would be exact zeros, so a very low noise floor
 *  (about -72 dBFS, the same level as gapcore.NOISE_AMP) runs under every narrated block, from its first line's
 *  clip start to its last line's end. It only adds where the voice track is exactly zero. */
export function roomBed(voice: Float32Array, tl: Timeline, amp = 8 / 32768) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
  for (const b of Object.values(tl.blocks)) {
    if (!b.lines.length) continue;
    const a = Math.max(0, Math.floor(b.lines[0].clipStart * RATE));
    const e = Math.min(voice.length, Math.ceil((b.lines[b.lines.length - 1].end + 0.3) * RATE));
    for (let i = a; i < e; i++) if (voice[i] === 0) voice[i] = amp * rnd();
  }
}

/** A film carried by a song: the song in stereo at full level (its own file has the silences before the hits), the sounds in the middle on top. */
function songMix(tl: Timeline, fx: Float32Array, song: string, workDir: string, outFile: string) {
  const n = Math.ceil(tl.duration * RATE), m = decode(song, 2), raw = path.join(workDir, "mix.f32"), x = new Float32Array(n * 2); let peak = 0;
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) { const v = (m[i * 2 + c] || 0) * 0.8 + fx[i] * 0.8; x[i * 2 + c] = v; peak = Math.max(peak, Math.abs(v)); }
  if (peak > 0.97) for (let i = 0; i < x.length; i++) x[i] *= 0.97 / peak;
  fs.writeFileSync(raw, Buffer.from(x.buffer)); const io = ["-f", "f32le", "-ar", String(RATE), "-ac", "2", "-i", raw];
  const js = (spawnSync(FFMPEG, ["-hide_banner", ...io, "-af", "loudnorm=print_format=json", "-f", "null", "-"], { encoding: "utf-8", maxBuffer: 64 * 1024 * 1024 }).stderr || "").match(/\{[^{}]*"input_i"[^{}]*\}/), I = js ? parseFloat(JSON.parse(js[0]).input_i) : NaN, gain = Number.isFinite(I) ? Math.max(-20, Math.min(12, LOUDNESS.I - I + 0.2)) : 0;
  sh(FFMPEG, ["-y", "-v", "error", ...io, "-af", `volume=${gain.toFixed(2)}dB,alimiter=limit=${Math.pow(10, (LOUDNESS.TP - 0.5) / 20).toFixed(3)}:attack=4:release=80:level=false,aresample=48000`, "-ac", "2", "-c:a", "aac", "-b:a", "256k", outFile]);
  fs.unlinkSync(raw);
}

export function mixAudio(tl: Timeline, cues: Array<{ t: number; type: string; gain: number; len?: number; low?: number }>, workDir: string, outFile: string, opts: { sfx: boolean; music?: string; bed?: boolean; twistAt?: number; bright?: boolean; song?: boolean }) {
  const n = Math.ceil(tl.duration * RATE) + RATE;
  const voice = new Float32Array(n);
  for (const b of Object.values(tl.blocks)) for (const l of b.lines) addAt(voice, decode(l.file), l.clipStart, 1);
  roomBed(voice, tl);
  const voiced = processF32(voice, VOICE_CHAIN, workDir, "voice");
  voice.set(voiced);
  if (opts.song) voice.fill(0); // script.md "music_first: 1": a film without a voice; its silent takes only carry the timing

  const fx = new Float32Array(n);
  // clip_sound: a clip's own sound sits low while a line is spoken and comes up when nobody speaks for 0.7 s or more
  let talk: Float32Array | null = null;
  const speaking = () => {
    if (talk) return talk;
    talk = new Float32Array(n);
    const w = Object.values(tl.blocks).flatMap((b) => b.lines).map((l) => [l.start - 0.12, l.end + 0.1]).sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < w.length; i++) talk.fill(1, Math.max(0, Math.floor(w[i][0] * RATE)), Math.floor((w[i + 1] && w[i + 1][0] - w[i][1] < 0.7 ? w[i + 1][0] : w[i][1]) * RATE));
    const k = 1 - Math.exp(-1 / (0.09 * RATE)); let y = talk[0];
    for (let i = 0; i < n; i++) talk[i] = y += (talk[i] - y) * k;
    return talk;
  };
  if (opts.sfx) {
    const bank = synthSfx(path.join(workDir, "sfx"));
    const files = new Map<string, Float32Array>();
    for (const c of cues) {
      // kids plan §6: a real recording (animal / vehicle sound, already levelled to -16 LUFS when fetched) as "file:<path>"
      if (c.type.startsWith("file:")) {
        const f = c.type.slice(5);
        if (!files.has(f) && fs.existsSync(f)) files.set(f, decode(f));
        const s = files.get(f);
        if (s && c.low) {
          const q = speaking(), x = c.len && c.len * RATE < s.length ? faded(s, c.len) : s, a = Math.floor(c.t * RATE);
          for (let i = 0; i < x.length && a + i < n; i++) fx[a + i] += x[i] * (c.gain ?? 1) * (1 + (c.low - 1) * q[a + i]);
          continue;
        }
        if (s) addAt(fx, c.len && c.len * RATE < s.length ? faded(s, c.len) : s, c.t, c.gain ?? 1);
        continue;
      }
      const s = c.type.startsWith("wow:") ? wowSound(c.type) : bank.get(c.type);
      if (s && c.type.startsWith("wow:")) { addAt(fx, s, c.t, c.gain ?? 1); continue; }
      if (s) addAt(fx, s, c.t, (SFX_GAIN[c.type] ?? 0.3) * (c.gain ?? 1));
    }
  }

  let music: Float32Array | null = null;
  if (opts.music && fs.existsSync(opts.music)) {
    const m = decode(opts.music);
    music = new Float32Array(n);
    for (let i = 0; i < n; i++) music[i] = m[i % m.length];
  } else if (opts.bed !== false) {
    music = synthBed(n, tl, opts.twistAt, !!opts.bright);
    for (let i = 0; i < n; i++) music[i] *= 8; // the mix below scales music by 0.12
  }

  // Duck sound effects and music under the voice.
  const env = new Float32Array(n);
  let e = 0;
  // sidechain-style ducking: ~50 ms attack, ~300 ms release (smooth, no pumping)
  const att = Math.exp(-1 / (0.05 * RATE));
  const rel = Math.exp(-1 / (0.3 * RATE));
  for (let i = 0; i < n; i++) {
    const a = Math.abs(voice[i]);
    e = a > e ? att * e + (1 - att) * a : rel * e + (1 - rel) * a;
    env[i] = e;
  }
  // "hush:0.4": everything but the voice stops for 0.4 s before a wow moment's hit, then the music comes back slowly under it
  const quiet = (buf: Float32Array, back: number, all = true) => {
    for (const c of cues) {
      if (!c.type.startsWith("hush:")) continue;
      const a = c.t, b = a + parseFloat(c.type.slice(5));
      for (let i = Math.max(0, Math.floor((a - 0.06) * RATE)); i < n && i < (b + (all ? back : 0)) * RATE; i++) { const t = i / RATE; buf[i] *= t < a ? (a - t) / 0.06 : t < b ? 0 : ((t - b) / back) ** 2; }
    }
  };
  if (music) quiet(music, 1.4);
  quiet(fx, 0, false);
  if (opts.song && opts.music) return songMix(tl, fx, opts.music, workDir, outFile);
  const mix = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const duck = 1 - Math.min(0.55, env[i] * 4);
    let v = voice[i] + fx[i] * duck;
    // kids plan §6: music ducked by 12 dB under the voice (0.75 → −12 dB); news keeps −10.5 dB
    if (music) v += music[i] * 0.12 * (1 - Math.min(opts.bright ? 0.75 : 0.7, env[i] * 6));
    mix[i] = v;
  }
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(mix[i]));
  const g = peak > 0.89 ? 0.89 / peak : 1;
  if (g !== 1) for (let i = 0; i < n; i++) mix[i] *= g;

  const raw = path.join(workDir, "mix.f32");
  fs.writeFileSync(raw, Buffer.from(mix.buffer, 0, Math.ceil(tl.duration * RATE) * 4));
  // loudness: measure, apply the exact gain to reach the target, then a look-ahead limiter catches the peaks.
  // (loudnorm's own second pass silently falls back to "dynamic" mode, which pumps and misses the target.)
  const m = spawnSync(FFMPEG, ["-hide_banner", "-f", "f32le", "-ar", String(RATE), "-ac", "1", "-i", raw, "-af", "loudnorm=print_format=json", "-f", "null", "-"], { encoding: "utf-8", maxBuffer: 64 * 1024 * 1024 });
  const js = (m.stderr || "").match(/\{[^{}]*"input_i"[^{}]*\}/);
  const measured = js ? parseFloat(JSON.parse(js[0]).input_i) : NaN;
  const gain = Number.isFinite(measured) ? Math.max(-20, Math.min(24, LOUDNESS.I - measured + 0.6)) : 0;
  const limit = Math.pow(10, (LOUDNESS.TP - 0.5) / 20).toFixed(3);
  const af = `volume=${gain.toFixed(2)}dB,alimiter=limit=${limit}:attack=4:release=80:level=false,aresample=48000`;
  sh(FFMPEG, ["-y", "-v", "error", "-f", "f32le", "-ar", String(RATE), "-ac", "1", "-i", raw, "-af", af, "-ac", "2", "-c:a", "aac", "-b:a", "192k", outFile]);
  fs.unlinkSync(raw);
}
