/**
 * The sounds of the wow moments, synthesised here (nothing to license). Cue type "wow:<name>:<seconds>".
 * The numbers follow measurements of professional motion films: risers get brighter and stop dead before the hit, an impact is a
 * short transient plus a body under 150 Hz, a whoosh is noise and not a tone, ticks are 20-60 ms and dry.
 */
const SR = 48000, TAU = Math.PI * 2;
type Buf = Float32Array;

const noise = (seed: number) => { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2147483648) - 1; };
/** a state-variable filter whose frequency may move with time */
function svf(x: Buf, f: (t: number) => number, q: number, kind: "low" | "band" | "high"): Buf {
  const o = new Float32Array(x.length); let a = 0, b = 0;
  for (let i = 0; i < x.length; i++) {
    const g = Math.tan((Math.PI * Math.min(SR * 0.45, f(i / SR))) / SR), k = 1 / q, h = (x[i] - (k + g) * a - b) / (1 + g * (g + k)), v = g * h + a, l = g * v + b;
    a = g * h + v; b = g * v + l; o[i] = kind === "low" ? l : kind === "band" ? v * k : h;
  }
  return o;
}
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const make = (len: number, f: (t: number, i: number) => number): Buf => { const o = new Float32Array(Math.max(1, Math.round(len * SR))); for (let i = 0; i < o.length; i++) o[i] = f(i / SR, i); return o; };
const mix = (len: number, ...p: Array<[Buf, number, number?]>): Buf => { const o = new Float32Array(Math.round(len * SR)); for (const [x, g, at = 0] of p) { const a = Math.round(at * SR); for (let i = 0; i < x.length && a + i < o.length; i++) if (a + i >= 0) o[a + i] += x[i] * g; } return o; };
const hiss = (len: number, seed: number) => { const n = noise(seed); return make(len, () => n()); };
/** brings the loudest point to `peak` and takes the clicks off both ends */
const done = (x: Buf, peak: number, tail = 0.01): Buf => { let m = 1e-9; for (const v of x) m = Math.max(m, Math.abs(v)); const e = Math.round(tail * SR); for (let i = 0; i < x.length; i++) x[i] *= (peak / m) * Math.min(1, (x.length - 1 - i) / e); return x; };
/** a small room behind a hit: a few filtered echoes that thin out */
const room = (x: Buf, len: number, amt: number, seed: number): Buf => { const n = noise(seed), taps: Array<[Buf, number, number]> = [], soft = svf(x, () => 1700, 0.7, "low"); for (let i = 0; i < 26; i++) { const at = 0.02 + (i / 26) ** 1.5 * len * 0.75 + 0.008 * Math.abs(n()); taps.push([soft, (amt * n()) * Math.exp((-4.2 * at) / len), at]); } return mix(len, [x, 1], ...taps); };

const tick = (hz: number, seed: number): Buf => { const n = noise(seed); return make(0.045, (t) => (n() * 0.55 + Math.sin(TAU * hz * t) * 0.6) * Math.exp(-150 * t)); };
/** grains that come faster and higher towards the end: pieces landing, a wheel spinning up */
function grains(len: number, first: number, last: number, hz: [number, number], seed: number, slowEnd = false): Buf {
  const o = new Float32Array(Math.round((len + 0.08) * SR)), n = noise(seed); let t = 0, k = 0;
  while (t < len) {
    const p = t / len, r = slowEnd ? (p < 0.6 ? p / 0.6 : 1 - (p - 0.6) / 0.4) : p, g = tick(hz[0] * (hz[1] / hz[0]) ** (r * 0.9 + 0.1 * n()), seed + ++k), a = Math.round(t * SR), v = (0.35 + 0.65 * r) * (0.7 + 0.3 * n());
    for (let i = 0; i < g.length && a + i < o.length; i++) o[a + i] += g[i] * v;
    t += (first * (last / first) ** r) * (1 + 0.35 * n());
  }
  return o;
}
function impact(len: number, seed: number, weight = 1): Buf {
  let p = 0; const body = make(len, (t) => { p += (TAU * (46 + 74 * Math.exp(-14 * t))) / SR; return Math.sin(p) * (1 - Math.exp(-220 * t)) * Math.exp((-3.6 / len) * t * 1.3); });
  let q = 0; const punch = make(0.25, (t) => { q += (TAU * (95 + 260 * Math.exp(-38 * t))) / SR; return Math.tanh(1.8 * Math.sin(q)) * Math.exp(-17 * t); });
  const crack = svf(hiss(0.09, seed), () => 2600, 0.8, "band"); for (let i = 0; i < crack.length; i++) crack[i] *= Math.exp((-60 * i) / SR);
  return room(mix(len, [body, 0.95 * weight], [punch, 0.6], [crack, 1.1]), len, 0.2, seed + 9);
}

/** voices without words: noise in the bands of open vowels, each band breathing on its own */
function crowd(n: number, seed: number, bright: number): Buf {
  const F: Array<[number, number, number]> = [[310, 3.2, 1], [560, 4, 0.9], [840, 4.5, 0.6 * bright], [1240, 5, 0.42 * bright], [2300, 4, 0.14 * bright]], B = F.map(([f, q], i) => svf(hiss(n, seed + i), (t) => f * (1 + 0.07 * Math.sin(TAU * (0.35 + 0.13 * i) * t + i * 2)), q, "band"));
  return make(n, (t, i) => { let s = 0; F.forEach(([, , g], k) => (s += B[k][i] * g * (0.62 + 0.38 * Math.sin(TAU * (0.9 + 0.37 * k) * t + k * 1.7) * Math.sin(TAU * 0.31 * t + k)))); return s * Math.min(1, t * 1.6); });
}

export const WOW_SOUNDS: Record<string, (len: number) => Buf> = {
  /** breath into a foil balloon: air that rises, the foil crackles as it opens */
  inflate: (n) => { const air = svf(hiss(n, 401), (t) => 700 * 3.4 ** (t / n), 1.2, "band"), low = svf(hiss(n, 402), () => 240, 0.9, "low"), foil = grains(n, 0.10, 0.022, [3200, 8200], 403); return done(make(n, (t, i) => { const p = t / n, br = 0.55 + 0.45 * Math.sin(t * 6.7); return (air[i] * 0.8 + low[i] * 0.9) * p ** 1.3 * br + (foil[i] || 0) * 0.5 * (0.3 + 0.7 * p); }), 0.42); },
  /** the skin snaps tight: a round thump, a short tight ring of the foil, a few last crackles */
  foilpop: (n) => { let a = 0; const snap = svf(hiss(n, 411), (t) => 5200 * 0.35 ** (t * 5), 1.1, "band"), cr = grains(n, 0.02, 0.16, [3600, 9000], 412); return done(room(make(n, (t, i) => { a += (TAU * (62 + 150 * Math.exp(-28 * t))) / SR; return Math.sin(a) * Math.exp(-9 * t) + snap[i] * 1.5 * Math.exp(-30 * t) + 0.22 * Math.sin(TAU * 1180 * t + 2 * Math.sin(TAU * 7 * t)) * Math.exp(-16 * t) + (cr[i] || 0) * 0.35 * Math.exp(-3 * t); }), n, 0.18, 413), 0.85, 0.08); },
  /** noise that opens up plus a climbing tone and a gate that speeds up; ends dead */
  riser: (n) => { const air = svf(hiss(n, 11), (t) => 260 * 26 ** (t / n), 1.4, "band"); let a = 0, b = 0, g = 0; return done(make(n, (t, i) => { const p = t / n, e = p ** 2.2; a += (TAU * 110 * 4 ** p) / SR; b += (TAU * 165.4 * 4 ** p) / SR; g += (TAU * (5 + 17 * p * p)) / SR; return (air[i] * 1.5 + (Math.sin(a) + 0.7 * Math.sin(b) + 0.3 * Math.sin(2 * a)) * 0.2) * e * (0.72 + 0.28 * Math.sin(g)); }), 0.34, 0.012); },
  swarm: (n) => done(grains(n, 0.17, 0.016, [1500, 5200], 21), 0.24),
  reel: (n) => done(grains(n, 0.11, 0.02, [1100, 2600], 33), 0.26),
  spin: (n) => { const air = svf(hiss(n, 41), (t) => 320 + 900 * Math.sin((Math.PI * t) / n), 1.1, "band"); let w = 0; return done(make(n, (t, i) => { const p = t / n; w += (TAU * (1.2 + 7 * p * p)) / SR; return air[i] * p ** 0.8 * (0.45 + 0.55 * Math.sin(w) ** 2); }), 0.3, 0.05); },
  whoosh: (n) => { const pk = 0.42 * n, lo = svf(hiss(n, 51), (t) => 1500 * 0.22 ** (t / n), 0.9, "band"), sub = svf(hiss(n, 52), () => 140, 0.8, "low"); return done(make(n, (t, i) => (lo[i] + sub[i] * 1.6) * (t < pk ? (t / pk) ** 2 : Math.exp(-7 * ((t - pk) / (n - pk))))), 0.36); },
  zip: (n) => { let p = 0; const air = svf(hiss(n, 61), (t) => 900 * 7 ** (t / n), 1.6, "band"); return done(make(n, (t, i) => { p += (TAU * 240 * 6 ** (t / n)) / SR; return (air[i] + 0.12 * Math.sin(p)) * Math.sin(Math.PI * Math.min(1, t / n) ** 1.6); }), 0.24); },
  click: () => done(mix(0.09, [tick(2900, 71), 1], [make(0.09, (t) => Math.sin(TAU * 118 * t) * Math.exp(-48 * t)), 0.75]), 0.3),
  thud: (n) => done(impact(Math.max(0.35, n), 81, 0.8), 0.62),
  impact: (n) => done(impact(Math.max(0.6, n), 91), 0.92, 0.1),
  /** one long low fall under the final hit */
  drop: (n) => { let p = 0; return done(make(n, (t) => { p += (TAU * (34 + 62 * Math.exp((-3 * t) / n))) / SR; return Math.sin(p) * (1 - Math.exp(-60 * t)) * Math.exp((-3.4 * t) / n); }), 0.6, 0.1); },
  /** glass bells very high up: the air after a hit */
  shimmer: (n) => { const r = noise(101), v = Array.from({ length: 11 }, (_, i) => ({ f: [1318.5, 1568, 1975.5, 2349.3, 2637, 3136][i % 6] * (1 + 0.003 * r()), a: 0.06 * i * (1 + 0.4 * r()), g: 0.5 + 0.4 * r() })); return done(make(n, (t) => { let s = 0; for (const x of v) if (t > x.a) s += Math.sin(TAU * x.f * (t - x.a)) * x.g * Math.exp((-4.5 * (t - x.a)) / n) * Math.min(1, (t - x.a) * 90); return s; }), 0.13, 0.2); },
  crack: (n) => { const g = grains(n, 0.09, 0.03, [2600, 5600], 111), s = svf(hiss(n, 112), () => 4200, 0.9, "band"); return done(make(n, (t, i) => g[i] + s[i] * 0.8 * Math.exp(-9 * ((t * 5.3) % 1))), 0.34); },
  /** many small panes: inharmonic partials with random starts, over a burst of air */
  glass: (n) => { const r = noise(121), o = new Float32Array(Math.round(n * SR)); for (let k = 0; k < 70; k++) { const at = (0.5 + 0.5 * r()) ** 2.6 * n * 0.7, f = 2100 + 2600 * (1 + r()), g = (0.3 + 0.35 * (1 + r())) * Math.exp((-2.5 * at) / n), d = 20 + 26 * (1 + r()), a = Math.floor(at * SR); for (let i = 0; a + i < o.length && i < 0.3 * SR; i++) { const t = i / SR; o[a + i] += g * Math.exp(-d * t) * (Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * f * 2.76 * t)); } } const b = svf(hiss(n, 122), (t) => 5200 * Math.exp((-1.5 * t) / n), 0.7, "band"); return done(make(n, (t, i) => o[i] * 0.3 + b[i] * 1.2 * Math.exp(-11 * t)), 0.5, 0.1); },
  /** everything falls away */
  scatter: (n) => { const g = grains(n, 0.018, 0.12, [4200, 1500], 131), a = svf(hiss(n, 132), (t) => 2400 * 0.2 ** (t / n), 0.8, "band"); return done(make(n, (t, i) => (g[i] * 0.7 + a[i]) * Math.min(1, t * 40) * Math.exp((-3.2 * t) / n)), 0.26, 0.05); },
  /** radio hiss, crackling and wide, that narrows until one clear tone is left */
  radio: (n) => { const w = hiss(n, 141), a = svf(w, (t) => 1500 - 560 * (t / n), 0.7, "band"), b = svf(w, () => 940, 14, "band"), r = noise(142); let p = 0, k = 0, g = 1; return done(make(n, (t, i) => { const e = t / n; if (i % 900 === 0) k = r() > 0.55 - 0.3 * (1 - e) ? 0.35 + 0.65 * Math.abs(r()) : 1; g += (k - g) * 0.004; p += (TAU * (940 + 7 * (1 - e) * Math.sin(TAU * 5.1 * t))) / SR; return (a[i] * (1 - e) ** 1.5 * lerp(g, 1, e) * 1.1 + b[i] * 2.2 * e * (1 - 0.6 * e) + Math.sin(p) * 0.34 * e ** 1.6) * Math.min(1, t * 6); }), 0.24, 0.012); },
  /** relays that fall shut one after another, faster and faster (the k-th of N at the square root of k/N) */
  relays: (n) => { const o = new Float32Array(Math.round((n + 0.12) * SR)), N = Math.round(9 * n), r = noise(151); for (let k = 1; k <= N; k++) { const at = Math.round(n * Math.sqrt(k / N) * SR), f = 1500 * (1 + 0.5 * r()), v = (0.45 + 0.55 * (k / N)) * (0.8 + 0.2 * r()); for (const [d, g, q] of [[0, 1, f], [0.014, 0.55, f * 1.7]] as const) { const c = tick(q, 152 + k), a = at + Math.round(d * SR); for (let i = 0; i < c.length && a + i < o.length; i++) o[a + i] += (c[i] + 0.8 * Math.sin((TAU * 190 * i) / SR) * Math.exp((-70 * i) / SR)) * g * v; } } return done(o, 0.32); },
  /** one big switch that locks: metal, a heavy body, a short ring */
  clunk: (n) => done(mix(Math.max(0.5, n), [impact(Math.max(0.5, n), 161, 1.1), 0.8], [make(0.5, (t) => (Math.sin(TAU * 412 * t) + 0.7 * Math.sin(TAU * 667 * t) + 0.5 * Math.sin(TAU * 1083 * t)) * Math.exp(-13 * t)), 0.34], [tick(1200, 162), 0.9], [tick(800, 163), 0.8, 0.028]), 0.86, 0.08),
  /** almost nothing: a very low, very wide breath, for the way through the dark */
  void: (n) => { const a = svf(hiss(n, 171), (t) => 210 - 90 * (t / n), 0.9, "low"); let p = 0; return done(make(n, (t, i) => { p += (TAU * 41) / SR; return (a[i] * 1.5 + 0.25 * Math.sin(p)) * Math.sin(Math.PI * Math.min(1, (t / n) * 1.02)) ** 0.6; }), 0.2, 0.05); },
  /** an old light switch, and the room behind it */
  lamp: (n) => done(mix(Math.max(0.3, n), [tick(1500, 181), 0.8], [tick(820, 182), 1, 0.021], [make(0.12, (t) => Math.sin(TAU * 165 * t) * Math.exp(-42 * t)), 0.6, 0.021], [make(Math.max(0.3, n), (t) => (Math.sin(TAU * 220 * t) + 0.6 * Math.sin(TAU * 330 * t)) * Math.min(1, t * 14) * Math.exp((-4 * t) / n)), 0.07, 0.03]), 0.3, 0.05),
  /** a light goes on and it is warm: an open chord that swells out of the hit */
  bloom: (n) => { const v: Array<[number, number]> = [[110, 0.8], [164.8, 0.7], [220, 0.8], [277.2, 0.55], [329.6, 0.6], [440, 0.4], [554.4, 0.3], [659.3, 0.26], [987.8, 0.1]]; return done(make(n, (t) => { let s = 0; v.forEach(([f, g], i) => { const q = Math.max(0, t - 0.018 * i); s += g * (Math.sin(TAU * f * 1.0012 * q) + Math.sin(TAU * f * 0.9988 * q) + 0.22 * Math.sin(TAU * 2 * f * q)) * (1 - Math.exp(-9 * q)) * Math.exp((-(1.6 + 0.25 * i) * q) / n); }); return s; }), 0.36, 0.3); },
  /** a tall heavy sheet of glass slides on its rail: weight, friction that slows down, a faint ring of the sheet itself; ends dead */
  sheet: (n) => { const w = hiss(n, 191), low = svf(w, (t) => 150 - 50 * (t / n), 0.8, "low"), fr = svf(hiss(n, 192), (t) => 520 - 190 * (t / n), 1.3, "band"), g1 = svf(w, () => 1180, 38, "band"), g2 = svf(w, () => 2210, 46, "band"); let a = 0, k = 0; const r = noise(193); return done(make(n, (t, i) => { const p = t / n; a += (TAU * lerp(15, 6, p)) / SR; if (i % 1400 === 0) k = 0.75 + 0.25 * r(); return (low[i] * 2.6 * (0.8 + 0.2 * Math.sin(a * 0.5)) + fr[i] * (0.5 + 0.5 * Math.sin(a) ** 2) * k * 0.9 + (g1[i] + 0.7 * g2[i]) * 1.5 * p) * Math.min(1, t * 2.6) * (0.55 + 0.45 * Math.sin(Math.PI * p) ** 0.5); }), 0.42, 0.03); },
  /** the sheet locks: a deep thud, and thick glass that hums for a moment (nothing breaks) */
  lock: (n) => done(mix(Math.max(0.8, n), [impact(Math.max(0.8, n), 201, 1.2), 0.9], [make(Math.max(0.8, n), (t) => (Math.sin(TAU * 311 * t) + 0.55 * Math.sin(TAU * 739 * t) * Math.exp(-5 * t) + 0.35 * Math.sin(TAU * 1307 * t) * Math.exp(-9 * t)) * Math.exp(-4.2 * t)), 0.2], [tick(640, 202), 0.9], [tick(1000, 203), 0.6, 0.034]), 0.9, 0.1),
  /** somebody fast asleep: a rattling breath in, a soft one out */
  snore: (n) => { const a = svf(hiss(n, 221), () => 330, 1.6, "band"), b = svf(hiss(n, 222), () => 900, 0.9, "band"), P = 2.3; let f = 0; return done(make(n, (t, i) => { const p = (t % P) / P, inn = p < 0.42 ? Math.sin((Math.PI * p) / 0.42) : 0, out = p > 0.5 ? Math.sin((Math.PI * (p - 0.5)) / 0.5) ** 1.5 : 0; f += (TAU * lerp(31, 24, p)) / SR; return a[i] * inn * (0.35 + 0.65 * Math.max(0, Math.sin(f)) ** 2) * 2.4 + b[i] * out * 0.35; }), 0.2, 0.1); },
  /** a thin blade through paper: a very fast bright sweep, the paper parting, and the steel that rings on */
  slice: (n) => { const a = svf(hiss(n, 231), (t) => 9000 * Math.exp(-9 * t) + 1500, 1.5, "band"), b = svf(hiss(n, 232), () => 5200, 0.8, "band"), F: Array<[number, number, number]> = [[3170, 1, 9], [4730, 0.7, 11], [6390, 0.5, 14], [8120, 0.3, 18]]; return done(make(n, (t, i) => { const up = Math.min(1, t / 0.035); let s = 0; for (const [f, g, d] of F) s += g * Math.sin(TAU * f * t + 0.4 * Math.sin(TAU * 7 * t)) * Math.exp((-d * t) / Math.max(0.5, n)); return a[i] * 1.5 * up * up * Math.exp(-13 * t) + b[i] * 0.5 * up * Math.exp(-26 * t) + s * 0.13 * up; }), 0.5, 0.08); },
  /** a stiff card that turns in the air: soft flaps that get slower as it lands */
  flutter: (n) => { const a = svf(hiss(n, 241), (t) => 1500 - 600 * (t / n), 1.1, "band"), low = svf(hiss(n, 242), () => 260, 0.9, "low"); let p = 0; return done(make(n, (t, i) => { const e = t / n; p += (TAU * lerp(21, 7, e ** 0.7)) / SR; const f = Math.max(0, Math.sin(p)) ** 3; return (a[i] * f + low[i] * 0.9 * f) * Math.min(1, t * 14) * (1 - 0.45 * e); }), 0.3, 0.03); },
  /** the lowest pipes of a church organ: slow to speak, two of them a hair apart so that the note breathes, wind in the pipe */
  pedal: (n) => { const F: Array<[number, number]> = [[41.2, 0.55], [82.4, 1], [82.75, 0.55], [123.6, 0.34], [164.8, 0.42], [165.5, 0.2], [247.2, 0.12], [329.6, 0.10], [494.4, 0.04]], w = svf(hiss(n, 251), () => 420, 1.2, "band"), up = Math.min(0.45, n * 0.3); return done(make(n, (t, i) => { let s = 0; F.forEach(([f, g], k) => { s += g * Math.sin(TAU * f * t + k * 1.3 + 0.12 * Math.sin(TAU * 4.6 * t)) * (1 - Math.exp((-t * (5 + k)) / (up * 4))); }); return Math.tanh(s * 0.75) + w[i] * 0.06; }), 0.34, Math.min(0.35, n * 0.25)); },
  /** stone moves over stone: weight, grit that sticks and slips; ends dead */
  grind: (n) => { const w = hiss(n, 261), low = svf(w, () => 95, 1.1, "low"), mid = svf(w, (t) => 330 + 90 * Math.sin(TAU * 1.7 * t), 1.5, "band"), top = svf(hiss(n, 262), () => 1500, 0.8, "band"), r = noise(263); let g = 0.6, to = 0.6; return done(make(n, (t, i) => { if (i % 1150 === 0) to = 0.35 + 0.65 * Math.abs(r()); g += (to - g) * 0.0016; const e = Math.min(1, t * 5) * (0.55 + 0.45 * (t / n)); return (low[i] * 3.4 + mid[i] * 1.2 * g + top[i] * 0.28 * g * g) * e; }), 0.5, 0.05); },
  /** a block of stone comes down in a large hall */
  slab: (n) => { const L = Math.max(0.9, n), grit = svf(hiss(0.5, 271), (t) => 900 - 900 * t, 0.9, "band"); for (let i = 0; i < grit.length; i++) grit[i] *= Math.exp((-11 * i) / SR); return done(room(mix(L, [impact(L, 272, 1.35), 1], [grit, 0.8, 0.012], [tick(210, 273), 0.9], [tick(330, 274), 0.6, 0.026]), L, 0.34, 275), 0.95, 0.15); },
  /** an iron bolt drives home: two dry knocks and the ring of thick metal */
  ironlock: (n) => { const L = Math.max(0.6, n), F: Array<[number, number, number]> = [[187, 1, 9], [412, 0.8, 11], [703, 0.62, 13], [1129, 0.42, 17], [1817, 0.26, 24], [2690, 0.14, 34]], ring = make(L, (t) => { let s = 0; for (const [f, g, d] of F) s += g * Math.sin(TAU * f * t) * Math.exp(-d * t); return s * Math.min(1, t * 900); }), low = make(0.3, (t) => Math.sin(TAU * (62 + 60 * Math.exp(-30 * t)) * t) * Math.exp(-16 * t)); return done(room(mix(L, [tick(1900, 281), 0.8], [ring, 0.26], [tick(900, 282), 1, 0.062], [ring, 0.5, 0.062], [low, 0.85, 0.062]), L, 0.26, 283), 0.62, 0.1); },
  /** heavy hinges: iron that sticks, sings and swings */
  ironcreak: (n) => { const o = new Float32Array(Math.round(n * SR)), r = noise(291); let t = 0.01; while (t < n * 0.92) { const p = t / n, k = Math.round(t * SR), v = Math.sin(Math.PI * Math.min(1, p * 1.05)) ** 0.7 * (0.6 + 0.4 * r()); for (let i = 0; i < 220 && k + i < o.length; i++) o[k + i] += v * r() * Math.exp(-i / 40); t += lerp(1 / 74, 1 / 31, Math.abs(Math.sin(p * 4.4))) * (1 + 0.12 * r()); } const B: Array<[number, number, number]> = [[286, 16, 1], [523, 22, 0.9], [871, 26, 0.7], [1392, 24, 0.4], [2210, 20, 0.18]], q = B.map(([f, k]) => svf(o, (x) => f * (1 + 0.10 * Math.sin((x / n) * 5.2)), k, "band")), w = svf(hiss(n, 292), () => 120, 0.9, "low"); return done(room(make(n, (x, i) => { let s = w[i] * 0.25 * Math.sin(Math.PI * Math.min(1, x / n)); B.forEach(([, , g], k) => (s += q[k][i] * g)); return s; }), n, 0.2, 293), 0.42, 0.08); },
  /** the small bell on the desk of a hotel: one touch, clear and lonely */
  deskbell: (n) => { const L = Math.max(1.2, n), F: Array<[number, number, number]> = [[2093, 1, 1.9], [2101, 0.5, 2.1], [4236, 0.42, 3.4], [5480, 0.3, 4.6], [7920, 0.16, 8], [10150, 0.07, 13]]; return done(room(mix(L, [make(L, (t) => { let s = 0; for (const [f, g, d] of F) s += g * Math.sin(TAU * f * t) * Math.exp(-d * t); return s * Math.min(1, t * 2500); }), 1], [tick(3400, 301), 0.55]), L, 0.12, 302), 0.44, 0.3); },
  /** a dark choir without words, far back in the nave: swells and goes */
  choir: (n) => { const N = [110, 146.8, 164.8, 220, 261.6, 329.6], form = (f: number) => Math.exp(-(((f - 420) / 190) ** 2)) + 0.55 * Math.exp(-(((f - 820) / 230) ** 2)) + 0.13 * Math.exp(-(((f - 2500) / 420) ** 2)) + 0.05, V: Array<{ f: number; g: number[]; r: number; p: number; d: number }> = []; N.forEach((f0, i) => { for (let k = 0; k < 2; k++) { const f = f0 * (1 + (k ? 0.0031 : -0.0027) * (1 + 0.2 * i)); V.push({ f, g: Array.from({ length: 9 }, (_, h) => form(f * (h + 1)) / (h + 1) ** 0.55), r: 4.7 + 0.31 * i + 0.23 * k, p: i * 1.7 + k * 2.3, d: 0.05 * i }); } }); const br = svf(hiss(n, 311), () => 620, 1.1, "band"), up = Math.min(0.9, n * 0.35), dn = Math.min(1.1, n * 0.4); const o = make(n, (t, i) => { let s = 0; for (const v of V) { const x = Math.max(0, t - v.d), a = TAU * v.f * x + v.f * 0.0011 * Math.sin(TAU * v.r * x + v.p) * 6, e = Math.min(1, x / up); for (let h = 0; h < v.g.length; h++) s += v.g[h] * Math.sin((h + 1) * a + v.p * h) * e * e * (3 - 2 * e); } return (s + br[i] * 0.5) * Math.min(1, (n - t) / dn); }); return done(room(o, n, 0.3, 312), 0.36, 0.2); },
  /** a projector that loses its power: the clatter and the hum get slower and lower, and stop */
  winddown: (n) => { const o = new Float32Array(Math.round(n * SR)), r = noise(321); let t = 0.02, k = 0; while (t < n - 0.05) { const p = t / n, v = 0.55 + 0.45 * (1 - p), g = tick(lerp(1500, 520, p), 322 + (k % 5)), a = Math.round(t * SR); for (let i = 0; i < g.length && a + i < o.length; i++) o[a + i] += g[i] * v * (k % 2 ? 0.6 : 1); k++; t += (1 / 22) * (1 + 6.5 * p ** 2.6) * (1 + 0.05 * r()); } let a = 0, b = 0; const air = svf(hiss(n, 327), (x) => lerp(1500, 180, x / n), 1, "band"); return done(make(n, (x, i) => { const p = x / n, f = 148 * (1 - p) ** 1.25 + 17; a += (TAU * f) / SR; b += (TAU * f * 3.01) / SR; const e = Math.min(1, x * 6) * Math.min(1, (1 - p) * 7) ** 0.8; return o[i] * 0.75 + (Math.sin(a) + 0.35 * Math.sin(b)) * 0.34 * e + air[i] * 0.22 * (1 - p) * e; }), 0.42, 0.05); },
  /** a tape runs back past the head: speech that nobody can read, faster and faster; ends dead */
  tapeback: (n) => { const w = hiss(n, 331), r = noise(332), P = [0.4, 0.8, 0.3, 0.9, 0.5, 1, 0.35, 0.75]; let ph = 0, sy = 0; const at = (x: number) => P[Math.floor(x) % 8] + (P[(Math.floor(x) + 1) % 8] - P[Math.floor(x) % 8]) * (x % 1), S = make(n, (t) => { const p = t / n; sy += (7 + 15 * p * p) / SR; return sy; }), src = make(n, (t, i) => { const p = t / n; ph += (150 + 420 * p * p + 60 * at(S[i])) / SR; return ((ph % 1) * 2 - 1) * 0.5 + w[i] * 0.35; }), a = svf(src, (t) => { const i = Math.min(S.length - 1, Math.round(t * SR)); return (500 + 1500 * at(S[i])) * (1 + 0.9 * (t / n)); }, 3.2, "band"), b = svf(src, (t) => { const i = Math.min(S.length - 1, Math.round(t * SR)); return (1900 + 1700 * at(S[i] + 3.4)) * (1 + 0.5 * (t / n)); }, 4, "band"); void r; return done(make(n, (t, i) => { const g = (S[i] % 1) ** 1.6; return (a[i] + 0.5 * b[i]) * (0.12 + 0.88 * g) * Math.min(1, t * 2.5) * (0.4 + 0.6 * (t / n)); }), 0.3, 0.012); },
  /** the ground itself rises and a front runs through under the viewer: far, near, gone */
  landwave: (n) => { const pk = Math.min(0.62, n * 0.45), w = hiss(n, 341), sub = svf(w, () => 62, 1.3, "low"), low = svf(w, (t) => 120 + 700 * Math.exp(-(((t - pk) / 0.22) ** 2)), 0.9, "low"), top = svf(hiss(n, 342), (t) => 700 + 2100 * Math.exp(-(((t - pk) / 0.16) ** 2)), 0.9, "band"); return done(make(n, (t, i) => { const e = t < pk ? (t / pk) ** 1.7 : Math.exp((-3.1 * (t - pk)) / (n - pk)); return Math.tanh((sub[i] * 4.2 + low[i] * 2 + top[i] * 0.5 * e) * e * 0.9); }), 0.8, 0.12); },
  /** many people far below, no words */
  murmur: (n) => done(crowd(n, 211, 1), 0.13, 0.05),
  /** the same people, heard through thick glass */
  muffled: (n) => done(svf(svf(crowd(n, 211, 0.6), () => 330, 0.7, "low"), () => 420, 0.7, "low"), 0.12, 0.2),
};

const cache = new Map<string, Buf>();
export function wowSound(type: string): Buf | null {
  const [, name, len] = type.split(":"), f = WOW_SOUNDS[name];
  if (!f) return null;
  if (!cache.has(type)) cache.set(type, f(Math.max(0.05, Math.min(14, parseFloat(len) || 1))));
  return cache.get(type)!;
}
