/* Canopy: the film climbs one rainforest tree, from deep night to sunrise. The camera only ever goes up: a new picture comes
   down from above while the old one sinks away, the moon rises, turns to gold and becomes the sun. Fireflies write the
   channel's name; along the bottom a mossy branch comes into flower chapter by chapter, and a small stuffed monkey (the
   story's symbol) sits on it beside Pip. Punch's star, from the end of the grove theme, shines over all of it.
   Script items ("> title | body | scene"): tag (words on a picture) · map (Mexico, Guanajuato, the pin) · scale (a football
   on a kitchen scale) · grow (weights as vines, true to scale) · toy · star · word · strike (a wrong claim crossed out).
   One engine for 16:9 and 9:16 (V). Every frame is a pure function of t. Map outlines: Natural Earth (public domain). */
const MAP = {"MX":[[-117.13,32.53,-114.72,32.72,-114.84,32.51,-111.04,31.32,-108.21,31.33,-108.21,31.78,-106.45,31.77,-106.15,31.45,-104.92,30.58,-104.62,29.85,-104.4,29.57,-103.26,29.0,-102.89,29.22,-102.73,29.64,-102.34,29.86,-101.38,29.74,-100.75,29.18,-100.3,28.33,-99.51,27.55,-99.46,27.06,-99.11,26.45,-97.38,25.87,-97.15,25.96,-97.22,25.59,-97.51,25.01,-97.74,23.76,-97.75,22.94,-97.84,22.51,-97.76,22.11,-97.31,21.56,-97.41,21.27,-97.38,21.57,-97.75,22.03,-97.64,21.6,-97.12,20.61,-96.46,19.87,-96.29,19.34,-95.78,18.81,-95.92,18.82,-95.63,18.69,-95.7,18.77,-95.18,18.7,-94.8,18.51,-94.55,18.17,-94.19,18.2,-93.55,18.43,-92.88,18.47,-92.44,18.68,-91.97,18.72,-91.88,18.64,-91.91,18.53,-91.53,18.46,-91.28,18.62,-91.34,18.9,-91.44,18.89,-90.74,19.35,-90.69,19.73,-90.49,19.95,-90.48,20.56,-90.35,21.01,-89.82,21.27,-88.88,21.41,-88.47,21.57,-88.01,21.6,-87.25,21.45,-87.19,21.55,-87.37,21.57,-87.03,21.59,-86.82,21.42,-86.77,21.15,-86.93,20.79,-87.42,20.23,-87.44,19.86,-87.69,19.64,-87.65,19.55,-87.42,19.58,-87.66,19.35,-87.66,19.26,-87.5,19.29,-87.85,18.27,-88.06,18.52,-88.07,18.83,-88.3,18.47,-88.52,18.45,-88.81,17.97,-89.13,17.97,-89.16,17.81,-90.99,17.82,-90.99,17.25,-91.41,17.26,-90.42,16.39,-90.45,16.07,-91.74,16.07,-92.2,15.28,-92.07,15.07,-92.24,14.55,-93.92,16.05,-94.37,16.28,-94.43,16.23,-94.0,16.02,-94.66,16.2,-94.62,16.35,-94.75,16.29,-94.9,16.42,-95.02,16.28,-94.8,16.21,-95.13,16.18,-95.46,15.97,-96.51,15.65,-97.18,15.91,-97.75,15.97,-98.14,16.21,-98.52,16.3,-98.76,16.53,-99.69,16.72,-100.85,17.2,-101.6,17.65,-101.92,17.96,-102.7,18.06,-103.44,18.33,-103.91,18.83,-104.94,19.31,-105.48,19.98,-105.67,20.39,-105.26,20.58,-105.33,20.75,-105.51,20.81,-105.24,21.12,-105.21,21.49,-105.43,21.62,-105.65,21.99,-105.65,22.33,-105.79,22.63,-106.4,23.2,-106.94,23.88,-107.76,24.47,-107.53,24.36,-107.51,24.49,-107.95,24.61,-108.28,25.08,-108.05,25.07,-108.7,25.38,-108.79,25.54,-109.03,25.48,-109.07,25.55,-108.89,25.73,-109.08,25.62,-109.3,25.63,-109.43,26.03,-109.2,26.31,-109.12,26.25,-109.28,26.53,-109.48,26.71,-109.75,26.7,-109.94,27.08,-110.28,27.16,-110.48,27.32,-110.62,27.65,-110.53,27.86,-111.12,27.97,-111.47,28.38,-111.68,28.47,-112.16,29.02,-112.22,29.27,-112.38,29.35,-112.41,29.54,-112.74,29.99,-113.11,30.79,-113.05,31.18,-113.62,31.35,-113.76,31.56,-113.95,31.63,-114.0,31.53,-114.15,31.51,-114.93,31.9,-114.79,31.65,-114.88,31.16,-114.63,30.51,-114.63,30.16,-114.37,29.83,-113.76,29.37,-113.5,28.93,-113.38,28.95,-113.32,28.81,-113.21,28.8,-113.09,28.51,-112.87,28.42,-112.73,27.83,-112.33,27.52,-112.19,27.19,-112.0,27.08,-111.86,26.68,-111.7,26.58,-111.8,26.88,-111.57,26.71,-111.29,25.79,-111.03,25.53,-110.69,24.87,-110.73,24.59,-110.66,24.34,-110.37,24.1,-110.26,24.34,-109.42,23.48,-109.5,23.16,-110.01,22.89,-110.36,23.6,-111.68,24.56,-111.8,24.54,-112.07,24.84,-112.07,25.57,-112.38,26.21,-113.02,26.58,-113.16,26.95,-113.27,26.79,-113.6,26.72,-113.84,26.97,-114.45,27.22,-114.54,27.43,-114.99,27.74,-115.04,27.84,-114.57,27.78,-114.3,27.87,-114.3,27.78,-114.07,27.68,-114.16,27.92,-114.27,27.93,-114.05,28.43,-114.94,29.35,-115.67,29.76,-115.81,29.96,-115.82,30.3,-116.0,30.41,-116.06,30.8,-116.3,30.97,-116.33,31.2,-116.66,31.56,-116.72,31.73,-116.62,31.85,-116.85,32.0,-117.13,32.53],[-112.06,24.55,-112.3,24.79,-112.13,25.22,-112.2,24.84,-112.06,24.55],[-113.16,29.05,-113.58,29.41,-113.59,29.57,-113.51,29.56,-113.37,29.34,-113.2,29.3,-113.16,29.05],[-112.2,29.01,-112.28,28.77,-112.51,28.85,-112.47,29.17,-112.29,29.24,-112.2,29.01]],"GTO":[[-99.791,21.419,-99.793,21.291,-99.72,21.27,-99.714,21.234,-99.827,21.158,-99.884,21.159,-99.96,21.201,-100.036,21.179,-100.066,21.125,-100.081,20.968,-100.106,20.917,-100.162,20.879,-100.183,20.879,-100.235,20.931,-100.342,20.897,-100.412,20.912,-100.439,20.97,-100.46,20.967,-100.51,20.896,-100.52,20.828,-100.565,20.74,-100.558,20.658,-100.491,20.543,-100.469,20.402,-100.395,20.322,-100.374,20.272,-100.286,20.213,-100.349,20.122,-100.391,20.113,-100.379,19.975,-100.49,19.954,-100.532,19.905,-100.561,19.947,-100.716,19.94,-100.733,19.908,-100.775,19.91,-100.83,19.976,-100.875,19.936,-100.948,19.927,-101.04,19.968,-101.045,19.992,-100.986,20.023,-100.999,20.09,-101.105,20.086,-101.14,20.108,-101.163,20.102,-101.181,20.053,-101.213,20.03,-101.353,20.055,-101.393,20.039,-101.42,20.054,-101.416,20.182,-101.434,20.225,-101.377,20.27,-101.401,20.298,-101.462,20.312,-101.461,20.335,-101.615,20.318,-101.638,20.234,-101.673,20.191,-101.78,20.212,-101.893,20.199,-101.932,20.252,-101.949,20.366,-101.982,20.369,-102.006,20.335,-101.996,20.403,-102.1,20.387,-102.061,20.468,-101.968,20.587,-101.983,20.64,-102.085,20.729,-102.088,20.791,-101.855,21.148,-101.772,21.23,-101.662,21.251,-101.573,21.348,-101.568,21.406,-101.637,21.517,-101.64,21.553,-101.538,21.637,-101.533,21.668,-101.586,21.755,-101.521,21.841,-101.449,21.822,-101.326,21.873,-101.288,21.847,-101.279,21.791,-101.236,21.758,-101.091,21.772,-100.961,21.75,-100.627,21.492,-100.523,21.497,-100.499,21.514,-100.463,21.637,-100.404,21.678,-100.076,21.554,-99.959,21.459,-99.878,21.456,-99.791,21.419]]};
(async () => {
  const { anim, set, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, total, h, esc, tr, tokens, IMG } = K;
  const V = !!K.VERTICAL;
  const W = V ? 1080 : 1920, H = V ? 1920 : 1080, TAU = Math.PI * 2;
  const stage = K.$("#stage");
  document.body.classList.add(V ? "cn-v" : "cn-h");
  const SERIES = B.series || "Little Lives, Big Stories";
  const smooth = (p) => p * p * (3 - 2 * p);
  await Promise.all(["400 100px YoungSerif", "800 60px Nunito", "900 60px Nunito", "700 30px Nunito"].map((f) => document.fonts.load(f, "Aa8").catch(() => null)));
  const CREAM = "#fdf3df", GOLD = "#ffc85c", NIGHT = "#071a1c";

  /* ================= time plan ================= */
  const HK = T("hook");
  const [IT, WS, PR, BD, RC] = ["intro", "workspace", "prep", "board", "recap"].map((k) => (V ? null : T(k)));
  const OU = T("outro");
  const SEC = B.sections.map((s, i) => {
    const b = T(`sec-${i}`);
    const tl = b.lines.find((l) => s.title && l.id === s.title.id) || b.lines[0];
    const body = b.lines.filter((l) => l !== tl);
    const punch = new Set((s.lines || []).filter((l) => l.mood === "punch").map((l) => l.id));
    const at = {};
    ((s.visual && s.visual.items) || []).forEach((it, k) => { const l = (s.lines || []).find((q) => q.cue === "watch-" + k); if (l) at[l.id] = it; });
    return { s, i, b, tl, body, punch, at, S: b.start - 0.15, E: b.end, in0: body.length ? body[0].start - 0.42 : tl.end + 0.2, side: V ? "V" : i % 2 ? "L" : "R" };
  });
  const n = SEC.length;

  /* ================= layers ================= */
  const off = (w, hh) => { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(hh); return [c, c.getContext("2d")]; };
  const cv = h("canvas", "cn-cv qa-skip", stage); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d");
  const txt = h("div", "cn-txt", stage);
  h("div", "cn-id", stage, `<i></i><b>${esc(B.channel)}</b><span>${esc(SERIES)}</span>`);

  /* ================= night to sunrise ================= */
  const rgb = (c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
  const mix = (a, b, p) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], p)))})`; };
  const SKY = [["#06191d", "#0c2b2e", "#0f3535"], ["#0a2029", "#12323c", "#1d4348"], ["#13273a", "#2a3c4b", "#5a4a4c"], ["#1d3440", "#5a4b49", "#b06a3c"]];
  const dawn = (t) => smooth(clamp(t / total, 0, 1));
  const skyAt = (u) => { const x = clamp(u, 0, 0.9999) * (SKY.length - 1), k = Math.floor(x); return SKY[k].map((c, i) => mix(c, SKY[k + 1][i], x - k)); };
  /** how high the camera is, in pixels: always climbing, with a big pull at every chapter */
  const LIFTS = SEC.map((x) => x.S - 0.25);
  const climb = (t) => t * 9 + LIFTS.reduce((a, s) => a + 620 * easeInOut(prog(t, s, s + 1.9)), 0);
  const blob = (g, x, y, r, col) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, col.replace(/[\d.]+\)$/, "0)")); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };

  /* ================= plants, painted once ================= */
  function leaf(g, x, y, L, w, a, c1, c2) {
    g.save(); g.translate(x, y); g.rotate(a);
    const q = g.createLinearGradient(0, -w, 0, w); q.addColorStop(0, c1); q.addColorStop(0.5, c2); q.addColorStop(1, c1);
    g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(L * 0.2, -w * 1.25, L * 0.72, -w, L, 0); g.bezierCurveTo(L * 0.72, w, L * 0.2, w * 1.25, 0, 0); g.fill();
    g.strokeStyle = "rgba(255,255,255,.10)"; g.lineWidth = Math.max(1, w * 0.05); g.beginPath(); g.moveTo(0, 0); g.lineTo(L * 0.95, 0);
    for (let k = 1; k < 7; k++) for (const s of [-1, 1]) { g.moveTo(L * k * 0.12, 0); g.quadraticCurveTo(L * (k * 0.12 + 0.08), s * w * 0.3, L * (k * 0.12 + 0.17), s * w * 0.62); }
    g.stroke(); g.restore();
  }
  function frond(g, x, y, L, a, bend, c1, c2) {
    g.save(); g.translate(x, y); g.rotate(a);
    let px = 0, py = 0, d = 0; const N = 26, st = L / N;
    for (let k = 0; k < N; k++) { const u = k / N, l = L * 0.34 * Math.sin(Math.PI * (0.12 + u * 0.86)); for (const s of [-1, 1]) leaf(g, px, py, l, l * 0.13, d + s * (1.15 - u * 0.5), c1, c2); d += bend / N; px += Math.cos(d) * st; py += Math.sin(d) * st; }
    g.restore();
  }
  const sprite = (w, hh, blur, paint) => { const [a, g] = off(w, hh); paint(g); if (!blur) return a; const [b, q] = off(w, hh); q.filter = `blur(${blur}px)`; q.drawImage(a, 0, 0); return b; };
  // corner foliage, in a night coat and a sunrise coat
  const coat = (a, b) => [
    sprite(900, 900, 5, (g) => { frond(g, 60, 60, 820, 0.45, 0.7, a, b); frond(g, 20, 120, 760, 1.05, 0.5, b, a); leaf(g, 0, 0, 620, 120, 0.15, a, b); leaf(g, 10, 40, 500, 110, 1.35, a, b); }),
    sprite(900, 900, 9, (g) => { leaf(g, 0, 60, 760, 170, 0.32, a, b); leaf(g, 40, 0, 700, 160, 0.95, b, a); leaf(g, 0, 160, 560, 130, 0.72, a, b); }),
  ];
  const COATS = [coat("#04181a", "#0a2c2a"), coat("#1d2a1c", "#4a4a24")];
  const HANG = [0, 1].map((k) => { const r = rand(70 + k); return sprite(1300, 700, 13, (g) => { for (let i = 0; i < 13; i++) leaf(g, 650 + (r() - 0.5) * 560, 350 + (r() - 0.5) * 260, 420 + r() * 230, 80 + r() * 60, r() * TAU, "#051d1e", "#0d3532"); }); });
  function foliage(c, t, front) {
    const u = dawn(t), s = climb(t), put = (im, x, y, k, a, fx) => { c.save(); c.translate(x, y); c.scale(fx * k, k); c.rotate(a); c.drawImage(im, -30, -30); c.restore(); };
    const sw = (p) => Math.sin(t * 0.55 + p) * 0.018, k = V ? 0.62 : 0.72;
    if (!front) return;
    const lift = LIFTS.reduce((a, q) => a + Math.sin(Math.PI * easeInOut(prog(t, q, q + 1.9))), 0) * 220;
    [0, 1].forEach((d) => { c.globalAlpha = d ? u * 0.9 : 1; put(COATS[d][1], W + 60, -90 + lift, k * 0.9, 0.05 + sw(1), -1); put(COATS[d][0], -120, H + 90 + lift * 0.4, k * 0.6, -1.5 + sw(2), 1); put(COATS[d][0], W + 110, H + 70 + lift * 0.4, k * 0.62, -1.5 + sw(3), -1); });
    c.globalAlpha = 1;
    // in a climb, whole boughs sweep down past the camera
    LIFTS.forEach((q, i) => { const p = (t - q) / 1.9; if (p <= 0 || p >= 1) return; const e = easeInOut(p); [[0.16, 0, 1.15, 0], [0.86, 0.1, 1.25, 1], [0.5, 0.2, 1, 0]].forEach(([x, d, z, m], j) => { const im = HANG[(m + i) % 2], w = 1300 * z * (V ? 0.8 : 1), y = lerp(-900 - d * 900, H + 500 + (1 - d) * 300, e); c.save(); c.translate(W * x, y); c.rotate((j - 1) * 0.3 + i); c.drawImage(im, -w / 2, -w * 0.27, w, w * 0.54); c.restore(); }); });
  }
  const TRUNKS = (() => { const r = rand(5), a = []; for (let i = 0; i < 9; i++) a.push({ x: ((i + r() * 0.8) / 9) * W, w: 26 + r() * 70, d: 0.18 + r() * 0.35, k: r() }); return a; })();
  const MOTES = (() => { const r = rand(8), a = []; for (let i = 0; i < (V ? 34 : 46); i++) a.push([r() * W, r() * H, r() * TAU, 0.5 + r() * 0.9, r()]); return a; })();
  const [GLOW] = (() => { const [c, g] = off(64, 64); const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, "rgba(255,248,220,1)"); q.addColorStop(0.16, "rgba(255,220,130,.95)"); q.addColorStop(0.4, "rgba(255,196,84,.28)"); q.addColorStop(1, "rgba(255,196,84,0)"); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return [c]; })();
  const fly = (c, x, y, r, a = 1) => { if (a <= 0.01) return; c.globalAlpha = Math.min(1, a); c.drawImage(GLOW, x - r * 3, y - r * 3, r * 6, r * 6); c.globalAlpha = 1; };
  /** Punch's star: small, golden, always up there */
  const STAR = V ? [900, 330] : [1330, 96];
  function star(c, x, y, r, t, a = 1) {
    c.save(); c.globalAlpha = a; c.globalCompositeOperation = "lighter"; blob(c, x, y, r * 7, "rgba(255,206,110,.42)"); c.globalCompositeOperation = "source-over"; c.translate(x, y); c.rotate(Math.sin(t * 0.4) * 0.1); const z = r * (1 + 0.1 * Math.sin(t * 2.3));
    c.fillStyle = "#fff3cf"; c.beginPath(); for (let k = 0; k < 8; k++) { const q = k % 2 ? z * 0.3 : z * (k % 4 ? 1.35 : 2); c.lineTo(Math.cos((k / 8) * TAU) * q * (k % 4 ? 1 : 0.8), Math.sin((k / 8) * TAU) * q); } c.closePath(); c.fill(); c.restore();
  }
  /** moon to sun; at each chapter it hangs in the middle, higher and warmer every time */
  function orb(c, t) {
    const u = dawn(t), r = V ? 230 : 175, y = lerp(V ? 820 : 380, V ? 640 : 330, u), x = W / 2;
    let a = 0.0; for (const s of SEC) a = Math.max(a, smooth(prog(t, s.S, s.S + 0.8)) * (1 - smooth(prog(t, s.in0 - 0.1, s.in0 + 0.5))));
    if (a <= 0) return;
    c.save(); c.globalAlpha = a; blob(c, x, y - 60, r * 3.4, `rgba(${rgb(u < 0.5 ? "#cfe7dc" : "#ffc06a")},${0.2 + u * 0.35})`);
    const g = c.createRadialGradient(x - r * 0.3, y - 60 - r * 0.35, r * 0.1, x, y - 60, r); g.addColorStop(0, mix("#fbfff4", "#fff7d6", u)); g.addColorStop(1, mix("#a9cbbd", "#ff9f43", u)); c.fillStyle = g; c.beginPath(); c.arc(x, y - 60, r, 0, TAU); c.fill();
    const m = (1 - u) * 0.16; c.fillStyle = `rgba(60,100,95,${m})`; for (const [a1, b1, q] of [[-0.3, -0.2, 0.24], [0.28, 0.1, 0.18], [-0.05, 0.42, 0.14], [0.35, -0.42, 0.1]]) { c.beginPath(); c.arc(x + a1 * r, y - 60 + b1 * r, q * r, 0, TAU); c.fill(); }
    c.restore();
  }
  let LG = null;
  function world(c, t) {
    const u = dawn(t), s = climb(t), key = Math.round(u * 240);
    if (!LG || LG.key !== key) { const [q, g] = LG ? [LG.c, LG.g] : off(W, H); const [a, b, d] = skyAt(u), z = g.createLinearGradient(0, 0, 0, H); z.addColorStop(0, a); z.addColorStop(0.55, b); z.addColorStop(1, d); g.fillStyle = z; g.fillRect(0, 0, W, H); blob(g, W * 0.5, H * 1.02, W * 0.62, `rgba(${rgb("#ffb35a")},${(0.02 + u * 0.3).toFixed(3)})`); LG = { key, c: q, g }; }
    c.drawImage(LG.c, 0, 0);
    // trunks and boughs far away, sinking as we climb
    for (const q of TRUNKS) { c.fillStyle = mix("#0a2a2c", "#4a4543", u * 0.8); c.globalAlpha = 0.25 + q.d * 0.8; c.fillRect(q.x, 0, q.w, H); for (let k = -1; k < 3; k++) { const y = ((s * q.d + q.k * 900 + k * 900) % 2700) - 500; c.save(); c.translate(q.x + q.w / 2, y); c.rotate(q.k > 0.5 ? -0.35 : Math.PI + 0.35); c.fillRect(0, -q.w * 0.14, 250 + q.k * 200, q.w * 0.28); for (let j = 0; j < 5; j++) { c.beginPath(); c.ellipse(120 + j * 70, (j % 2 ? 1 : -1) * 26, 90, 34, j, 0, TAU); c.fill(); } c.restore(); } }
    c.globalAlpha = 1;
    orb(c, t);
  }
  const motes = (c, t) => { const s = climb(t); for (const [x, y, p, v, k] of MOTES) { const yy = (((y + s * (0.25 + k * 0.5) + Math.sin(t * 0.7 * v + p) * 34) % (H + 80)) + H + 80) % (H + 80) - 40; fly(c, x + Math.sin(t * 0.5 * v + p * 3) * 60, yy, 3.2 + k * 3.6, (0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.4 * v + p * 5), 2)) * (0.85 - 0.35 * dawn(t))); } };

  /* ================= the branch along the bottom: it flowers as the story goes on ================= */
  const BY = V ? 1812 : 1002;
  const by = (x) => BY + Math.sin(x / (V ? 170 : 260)) * 13 + Math.sin(x / 71) * 4;
  const BRANCH = (() => {
    const [c, g] = off(W, H - BY + 150), r = rand(3), o = -BY + 110;
    const bark = (k, col) => { g.strokeStyle = col; g.lineCap = "round"; g.beginPath(); for (let x = -20; x <= W + 20; x += 12) g.lineTo(x, by(x) + o + k); g.stroke(); };
    g.lineWidth = 58; bark(30, "#140f0b"); g.lineWidth = 50; bark(26, "#3b2a1e"); g.lineWidth = 22; bark(16, "#57402d");
    for (let i = 0; i < W / 5; i++) { const x = r() * W, y = by(x) + o + 4 + r() * 46; g.strokeStyle = r() < 0.5 ? "rgba(20,12,8,.5)" : "rgba(160,120,84,.3)"; g.lineWidth = 1 + r() * 2.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 24 + r() * 60, y + (r() - 0.5) * 6); g.stroke(); }
    for (let i = 0; i < W * 2.2; i++) { const x = r() * W, q = 0.5 + 0.5 * Math.sin(x / 93) * Math.sin(x / 41); if (r() > q + 0.15) continue; const y = by(x) + o + 2 + r() * r() * 26; g.fillStyle = ["#2f5a34", "#41743c", "#5c9147", "#234a2e"][Math.floor(r() * 4)]; g.beginPath(); g.arc(x, y - 3, 2 + r() * 4.5, 0, TAU); g.fill(); }
    return c;
  })();
  const PET = [["#fff3f6", "#f3a6c4"], ["#ffe9b8", "#ffb04a"], ["#f7d9ff", "#b77fe0"], ["#ffffff", "#ffd4de"], ["#ffc9b0", "#f0714f"]];
  const FLOWERS = (() => { const r = rand(44), a = [], N = V ? 13 : 23; for (let i = 0; i < N; i++) { const x = ((i + 0.2 + r() * 0.6) / N) * W; a.push({ x, L: (V ? 60 : 46) + r() * (V ? 70 : 52), b: (r() - 0.5) * 60, c: PET[Math.floor(r() * 5)], z: (V ? 21 : 17) + r() * 8, t0: 1 + ((i * 7) % N) / N * (total * 0.86), p: r() * 9 }); } return a; })();
  function orchid(c, x, y, z, [a, b], q, rot) {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(q, q);
    for (let k = 0; k < 5; k++) { c.save(); c.rotate((k / 5) * TAU - Math.PI / 2); const w = k === 1 || k === 4 ? 0.62 : 0.4, g = c.createLinearGradient(0, 0, z * 1.3, 0); g.addColorStop(0, b); g.addColorStop(0.55, a); g.addColorStop(1, a); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(z * 0.4, -z * w * 1.3, z * 1.25, -z * w, z * 1.3, 0); c.bezierCurveTo(z * 1.25, z * w, z * 0.4, z * w * 1.3, 0, 0); c.fill(); c.restore(); }
    c.fillStyle = b; c.beginPath(); c.ellipse(0, z * 0.32, z * 0.34, z * 0.42, 0, 0, TAU); c.fill(); c.fillStyle = "#ffe27a"; c.beginPath(); c.arc(0, z * 0.06, z * 0.17, 0, TAU); c.fill(); c.restore();
  }
  function branch(c, t) {
    c.drawImage(BRANCH, 0, BY - 110);
    for (const f of FLOWERS) { const p = easeOut(prog(t, f.t0, f.t0 + 2.6)); if (p <= 0) continue; const y0 = by(f.x) + 8, sw = Math.sin(t * 0.8 + f.p) * 5, x1 = f.x + (f.b + sw) * p, y1 = y0 - f.L * p; c.strokeStyle = "#4c7d3f"; c.lineWidth = 5; c.lineCap = "round"; c.beginPath(); c.moveTo(f.x, y0); c.quadraticCurveTo(f.x + sw * 0.4, y0 - f.L * p * 0.6, x1, y1); c.stroke(); leaf(c, f.x, y0, 46 * p, 10 * p, -0.5 + (f.b > 0 ? 0 : -2.1), "#2f5a34", "#5c9147"); const q = easeOut(prog(t, f.t0 + 1.3, f.t0 + 3)); if (q > 0) orchid(c, x1, y1, f.z, f.c, q, sw * 0.03 + f.b * 0.008); }
  }

  /* ================= the stuffed toy monkey ================= */
  const TOY = (() => {
    const [c, g] = off(800, 900), r = rand(12);
    const fur = (x, y, rx, ry, a, col, lite, dark) => {
      g.save(); g.translate(x, y); g.rotate(a); const q = g.createRadialGradient(-rx * 0.3, -ry * 0.4, rx * 0.1, 0, 0, Math.max(rx, ry) * 1.05); q.addColorStop(0, lite); q.addColorStop(0.55, col); q.addColorStop(1, dark); g.fillStyle = q; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.fill();
      for (let i = 0; i < (rx * ry) / 13; i++) { const an = r() * TAU, d = Math.sqrt(r()), px = Math.cos(an) * rx * d, py = Math.sin(an) * ry * d, l = 7 + r() * 10, da = an + (r() - 0.5) * 1.6; g.strokeStyle = r() < 0.5 ? "rgba(255,232,196,.20)" : "rgba(92,48,20,.17)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + Math.cos(da) * l * 0.5, py + Math.sin(da) * l * 0.5 + 2, px + Math.cos(da) * l, py + Math.sin(da) * l + 4); g.stroke(); }
      g.restore();
    };
    const M = ["#96603a", "#bd8455", "#653a1f"], P = ["#ecca9b", "#fae3bf", "#cfa06a"];
    // the tail curls up behind him
    g.lineCap = "round"; for (const [w, col] of [[56, "#653a1f"], [44, "#96603a"], [16, "#b27a4c"]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(560, 790); g.bezierCurveTo(790, 800, 800, 560, 690, 520); g.bezierCurveTo(620, 500, 620, 600, 690, 600); g.stroke(); }
    fur(168, 262, 74, 80, 0, ...M); fur(632, 262, 74, 80, 0, ...M); fur(168, 266, 44, 50, 0, ...P); fur(632, 266, 44, 50, 0, ...P);
    fur(400, 610, 176, 214, 0, ...M); fur(400, 640, 112, 146, 0, ...P);
    fur(208, 590, 50, 178, 0.42, ...M); fur(592, 590, 50, 178, -0.42, ...M); fur(136, 748, 50, 46, 0, ...P); fur(664, 748, 50, 46, 0, ...P);
    fur(250, 812, 104, 66, 0.12, ...M); fur(550, 812, 104, 66, -0.12, ...M); fur(182, 822, 54, 52, 0, ...P); fur(618, 822, 54, 52, 0, ...P);
    fur(400, 262, 212, 200, 0, ...M); fur(324, 236, 88, 96, 0.1, ...P); fur(476, 236, 88, 96, -0.1, ...P); fur(400, 348, 142, 92, 0, ...P);
    g.strokeStyle = "#653a1f"; g.lineWidth = 12; for (const d of [-14, 0, 14]) { g.beginPath(); g.moveTo(400 + d, 78); g.quadraticCurveTo(400 + d * 2, 40, 400 + d * 3.2, 30); g.stroke(); }
    for (const x of [326, 474]) { g.fillStyle = "#22130c"; g.beginPath(); g.arc(x, 244, 24, 0, TAU); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x - 8, 235, 8, 0, TAU); g.fill(); }
    g.fillStyle = "#5a3520"; for (const x of [386, 414]) { g.beginPath(); g.ellipse(x, 314, 6, 9, 0, 0, TAU); g.fill(); } g.strokeStyle = "#5a3520"; g.lineWidth = 7; g.beginPath(); g.moveTo(330, 356); g.quadraticCurveTo(400, 412, 470, 356); g.stroke();
    g.strokeStyle = "rgba(92,48,20,.5)"; g.lineWidth = 4; g.setLineDash([13, 11]); g.beginPath(); g.moveTo(400, 500); g.lineTo(400, 780); g.stroke();
    return c;
  })();
  /** s = its height in pixels, standing on (x, y) */
  const plush = (c, x, y, s, t, a = 1) => { const k = s / 900, b = 1 + 0.008 * Math.sin(t * 1.8); c.save(); c.globalAlpha *= a; c.translate(x, y); c.scale(k, k * b); c.fillStyle = "rgba(0,0,0,.3)"; c.beginPath(); c.ellipse(0, -8, 300, 34, 0, 0, TAU); c.fill(); c.drawImage(TOY, -400, -880); c.restore(); };

  /* ================= scenes: drawn in a box 1000 wide around (0,0) ================= */
  const say = (c, s, x, y, z, o = {}) => { c.save(); c.globalAlpha *= o.a ?? 1; const f = o.f || "YoungSerif", font = (q) => `${o.w || (f === "Nunito" ? 800 : 400)} ${q}px ${f}`; c.font = font(z); c.textAlign = o.al || "center"; if (o.max) { const m = c.measureText(s).width; if (m > o.max) c.font = font((z * o.max) / m); } c.shadowColor = "rgba(4,18,20,.8)"; c.shadowBlur = 18; c.fillStyle = o.col || CREAM; c.fillText(s, x, y); c.restore(); };
  const num = (s) => parseFloat(((String(s).match(/[\d.,]*\d/) || ["0"])[0]).replace(/,/g, "")) || 0;
  const tokAt = (m, re, d) => { const k = ((m.l && m.l.tokens) || []).find((z) => re.test(z.w)); return k ? k.s - 0.08 : m.t + d; };
  const pts = (font, size, step, cy, str) => {
    const [c, g] = off(10, 10); g.font = font.replace("$", size); const k = Math.min(1, (V ? 980 : 1640) / g.measureText(str).width), z = size * k;
    c.width = 1720; c.height = Math.ceil(z * 1.5); g.font = font.replace("$", z); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(str, 860, c.height / 2);
    const d = g.getImageData(0, 0, c.width, c.height).data, o = [], r = rand(9);
    for (let y = step / 2; y < c.height; y += step) for (let x = step / 2; x < c.width; x += step) if (d[(Math.floor(y) * c.width + Math.floor(x)) * 4 + 3] > 120) { const a = r() * TAU, q = 240 + r() * 560; o.push({ x: W / 2 - 860 + x, y: cy - c.height / 2 + y, dx: Math.cos(a) * q, dy: Math.sin(a) * q, d: (x / c.width) * 0.42 + r() * 0.14, s: r() }); }
    return o;
  };
  const NAME = V ? [] : pts("400 $px YoungSerif", 250, 8.5, 400, B.channel);
  const poly = (c, P, X, Y) => { c.beginPath(); for (const p of P) { for (let i = 0; i < p.length; i += 2) c[i ? "lineTo" : "moveTo"](X(p[i]), Y(p[i + 1])); c.closePath(); } };
  const SCENES = {
    map(c, t, q) {
      // first the country, then closer to the state, then the city
      const m = q.marks[0], z = easeInOut(prog(t, tokAt(m, /^middle/i, 2.4) - 1, tokAt(m, /^middle/i, 2.4) + 0.5)), S = lerp(27, 72, z), lo = lerp(-102.2, -101.7, z), la = lerp(23.4, 21.6, z), X = (v) => (v - lo) * S * 0.94, Y = (v) => (la - v) * S - 10, p = prog(t, q.t + 0.2, q.t + 1);
      c.save(); c.globalAlpha = p; c.beginPath(); c.rect(-560, -430, 1120, 900); c.clip();
      c.shadowColor = "rgba(255,200,92,.35)"; c.shadowBlur = 40; c.fillStyle = "#2f6b5c"; poly(c, MAP.MX, X, Y); c.fill(); c.shadowBlur = 0; c.strokeStyle = "rgba(253,243,223,.7)"; c.lineWidth = 3; c.stroke();
      c.fillStyle = `rgba(255,200,92,${0.35 + 0.5 * z})`; poly(c, MAP.GTO, X, Y); c.fill(); c.strokeStyle = CREAM; c.lineWidth = 3; c.stroke(); c.restore();
      const f = c.globalAlpha; c.save(); c.globalCompositeOperation = "destination-in"; const g = c.createRadialGradient(0, 0, 400, 0, 0, 600); g.addColorStop(0, "#000"); g.addColorStop(1, "transparent"); c.fillStyle = g; c.fillRect(-1600, -1400, 3200, 2800); c.restore(); c.globalAlpha = f;
      const x = X(-101.35), y = Y(20.68), a = easeOut(prog(t, q.t + 0.9, q.t + 1.4));
      for (let k = 0; k < 2; k++) { const u = (t * 0.6 + k / 2) % 1; c.strokeStyle = `rgba(255,240,200,${(1 - u) * a})`; c.lineWidth = 6; c.beginPath(); c.arc(x, y, 14 + u * 74, 0, TAU); c.stroke(); }
      c.save(); c.globalAlpha = a; c.translate(0, (1 - a) * -90); c.fillStyle = "#ff7a35"; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x - 60, y - 70, x - 44, y - 136, x, y - 136); c.bezierCurveTo(x + 44, y - 136, x + 60, y - 70, x, y); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(x, y - 88, 17, 0, TAU); c.fill(); c.restore();
      say(c, m.it.title, 0, 330, 84, { a, max: 900 }); say(c, m.it.body, 0, 388, 42, { f: "Nunito", a, max: 900, col: "#f0d9a8" });
    },
    scale(c, t, q) {
      const m = q.marks[0], a = tokAt(m, /^(four|420)/i, 0.9), p = easeInOut(prog(t, a, a + 1.5)), d = prog(t, q.t + 0.2, q.t + 0.9), drop = d < 1 ? (1 - d * d) * -520 : -14 * Math.abs(Math.sin((t - q.t - 0.9) * 7)) * Math.exp(-(t - q.t - 0.9) * 4);
      c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.ellipse(0, 352, 380, 26, 0, 0, TAU); c.fill();
      const g = c.createLinearGradient(-330, 0, 330, 0); g.addColorStop(0, "#d9c9a8"); g.addColorStop(0.4, "#fff8e8"); g.addColorStop(1, "#c4b08b"); c.fillStyle = g; c.beginPath(); c.moveTo(-250, 176); c.lineTo(250, 176); c.lineTo(330, 344); c.quadraticCurveTo(0, 366, -330, 344); c.closePath(); c.fill();
      c.fillStyle = "#e9dcc0"; c.beginPath(); c.roundRect(-300, 138, 600, 40, 20); c.fill();
      c.fillStyle = "#10292b"; c.beginPath(); c.roundRect(-150, 206, 300, 108, 20); c.fill(); say(c, `${Math.round(num(m.it.title) * p)} g`, 0, 284, 74, { f: "Nunito", w: 900, col: GOLD });
      // a football
      c.save(); c.translate(0, -22 + drop); const R = 158, b = c.createRadialGradient(-50, -60, 12, 0, 0, R); b.addColorStop(0, "#fff"); b.addColorStop(0.7, "#ece6d8"); b.addColorStop(1, "#a89f8c"); c.fillStyle = b; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill(); c.clip();
      const pent = (x, y, r, a0) => { c.beginPath(); for (let k = 0; k < 5; k++) c.lineTo(x + Math.cos(a0 + (k / 5) * TAU) * r, y + Math.sin(a0 + (k / 5) * TAU) * r); c.closePath(); c.fill(); };
      c.fillStyle = "#23282b"; pent(0, 0, 50, -Math.PI / 2); c.strokeStyle = "#5b5a55"; c.lineWidth = 5; for (let k = 0; k < 5; k++) { const an = -Math.PI / 2 + (k / 5) * TAU; pent(Math.cos(an) * 148, Math.sin(an) * 148, 50, an + Math.PI); c.beginPath(); c.moveTo(Math.cos(an) * 50, Math.sin(an) * 50); c.lineTo(Math.cos(an) * 100, Math.sin(an) * 100); c.stroke(); const a2 = an + TAU / 10; c.beginPath(); c.moveTo(Math.cos(an) * 100, Math.sin(an) * 100); c.lineTo(Math.cos(a2) * 112, Math.sin(a2) * 112); c.lineTo(Math.cos(an + TAU / 5) * 100, Math.sin(an + TAU / 5) * 100); c.moveTo(Math.cos(a2) * 112, Math.sin(a2) * 112); c.lineTo(Math.cos(a2) * 170, Math.sin(a2) * 170); c.stroke(); } c.restore();
      const e = prog(t, a, a + 0.5); say(c, m.it.title, 0, -262, 124, { f: "Nunito", w: 900, col: GOLD, a: e, max: 940 }); say(c, m.it.body, 0, 428, 44, { f: "Nunito", a: prog(t, q.t + 0.6, q.t + 1), max: 940, col: "#f0d9a8" });
    },
    /* weights as vines, one scale from zero */
    grow(c, t, q) {
      const mx = 600, y0 = 330, k = 560 / mx;
      c.strokeStyle = "rgba(253,243,223,.5)"; c.lineWidth = 4; c.beginPath(); c.moveTo(-420, y0); c.lineTo(420, y0); c.stroke();
      q.marks.forEach((m, i) => {
        if (t < m.t) return; const v = num(m.it.title), x = i ? 210 : -210, a = tokAt(m, i ? /^six/i : /^four/i, 0.6), p = easeOut(prog(t, a - 0.2, a + 1.3)), L = v * k * p, P = (s) => [x + Math.sin(s / 62) * 13, y0 - s];
        c.lineCap = "round"; for (const [w, col] of [[26, "#2f5a34"], [15, "#5c9147"]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let s = 0; s <= L; s += 6) c.lineTo(...P(s)); c.stroke(); }
        for (let s = 40, j = 0; s < L - 10; s += 52, j++) { const u = clamp((L - s) / 80, 0, 1); leaf(c, ...P(s), 104 * u, 26 * u, j % 2 ? -0.45 : Math.PI + 0.45, "#2f6a3b", "#78b058"); }
        if (p > 0.2) orchid(c, ...P(L), 44, PET[i ? 1 : 0], clamp((p - 0.2) * 1.4, 0, 1), Math.sin(t + i) * 0.1);
        say(c, `${Math.round(v * p)} g`, x, y0 - L - 78, 86, { f: "Nunito", w: 900, col: GOLD, a: prog(t, a - 0.2, a + 0.2) }); say(c, m.it.body, x, y0 + 56, 40, { f: "Nunito", max: 400, a: prog(t, m.t + 0.2, m.t + 0.6), col: "#f0d9a8" });
      });
    },
    toy(c, t, q) {
      const m = q.marks[0], p = easeOut(prog(t, q.t + 0.15, q.t + 1)); c.save(); c.globalCompositeOperation = "lighter"; blob(c, 0, -20, 520, `rgba(255,190,90,${0.3 * p})`); c.restore();
      plush(c, 0, 380 + (1 - p) * 60, 760, t, p);
      for (let i = 0; i < 14; i++) { const a = t * 0.35 + (i / 14) * TAU; fly(c, Math.cos(a) * (400 + 30 * Math.sin(i * 3)), Math.sin(a) * 330 - 30, 5 + 2 * Math.sin(t * 2 + i), p * (0.5 + 0.5 * Math.sin(t * 1.7 + i * 2))); }
      if (m.it && m.it.title) say(c, m.it.title, 0, 446, 46, { f: "Nunito", w: 900, a: p, max: 940 });
    },
    star(c, t, q) {
      const m = q.marks[0], p = easeOut(prog(t, q.t + 0.2, q.t + 1.4)); star(c, 0, -120, 78 * p, t, p);
      for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 190 + i * 13; fly(c, Math.cos(a + t * 0.05) * r, -120 + Math.sin(a + t * 0.05) * r * 0.8, 4 + (i % 3), p * (0.35 + 0.65 * Math.abs(Math.sin(t * 0.9 + i)))); }
      if (m.it) { say(c, m.it.title, 0, 250, 150, { a: p, col: GOLD, max: 940 }); if (m.it.body) say(c, m.it.body, 0, 322, 46, { f: "Nunito", a: p, max: 940 }); }
    },
    word(c, t, q) { q.marks.forEach((m, i, A) => { const nx = A[i + 1]; if (t < m.t || (nx && t >= nx.t)) return; const p = easeOut(prog(t, m.t + 0.25, m.t + 0.9)); say(c, m.it.title, 0, 20 + (1 - p) * 40, 170, { col: GOLD, a: p, max: 960 }); if (m.it.body) say(c, m.it.body, 0, 106, 50, { f: "Nunito", a: p, max: 940 }); }); },
    strike(c, t, q) {
      const m = q.marks[0], p = easeOut(prog(t, q.t + 0.25, q.t + 0.8)), a = tokAt(m, /^(not|didn|never|no)/i, 1.2), s = easeInOut(prog(t, a, a + 0.45)), e = easeOut(prog(t, a + 0.4, a + 0.9));
      c.font = "400 130px YoungSerif"; const w = Math.min(920, c.measureText(m.it.title).width); say(c, m.it.title, 0, -60, 130, { a: p * (1 - 0.45 * s), max: 920 }); c.strokeStyle = "#ff7a35"; c.lineWidth = 16; c.lineCap = "round"; if (s > 0) { c.beginPath(); c.moveTo(-w / 2 - 20, -96); c.lineTo(lerp(-w / 2 - 20, w / 2 + 20, s), -108); c.stroke(); }
      say(c, m.it.body, 0, 110 + (1 - e) * 30, 88, { a: e, col: GOLD, max: 940 });
    },
    plain() {},
    chap(c, t, q) { const k = V ? 0 : 0; c.translate(k, 0); },
    name(c, t, q) {
      const lk = prog(t, q.t1 - 0.05, q.t1 + 0.7);
      for (const a of NAME) { const p = easeOut(prog(t, q.t + 0.05 + a.d, q.t + 0.85 + a.d)), z = 1 - p + lk * 0.5; fly(c, a.x + a.dx * z + Math.sin(t * 1.6 + a.y / 30) * 1.6, a.y + a.dy * z + Math.sin(t * 2 + a.x / 90) * 2.4, 5.6 + a.s * 1.4, clamp(p * 1.5, 0, 1) * (0.82 + 0.18 * Math.sin(t * 5 + a.s * 40))); }
      const s = easeOut(prog(t, q.t + 0.7, q.t + 1.2)); say(c, SERIES, W / 2, 640 + (1 - s) * 20, 74, { col: CREAM, a: s });
    },
  };

  /* ================= the running order ================= */
  const SQ = [];
  const push = (t, kind, o = {}) => SQ.push({ t, kind, ...o });
  const SCN = new Set(["map", "scale", "grow", "toy", "star", "word", "strike"]);
  const caps = [];
  const PIC = {};
  await Promise.all(Object.keys(IMG).map((s) => new Promise((ok) => { const im = new Image(); im.onload = () => { PIC[s] = im; ok(); }; im.onerror = ok; im.src = IMG[s].src; })));
  /** a very wide picture fills the frame, the words go under it; others stand on the chapter's side */
  const zoneOf = (slot, side) => (V ? "V" : PIC[slot] && PIC[slot].width / PIC[slot].height > 1.7 ? "W" : side);
  /** a stand-in picture always says so: "10. Baby face (ref: a wild baby, not Pablito) | wide" in the script's # IMAGES */
  const refOf = (slot) => { const m = /\((ref|note): ([^)]+)\)/.exec((B.images && B.images[slot] && B.images[slot].label) || ""); return { title: m ? (m[1] === "ref" ? "For reference: " : "") + m[2] : "", ref: 1 }; };
  let lastZ = V ? "V" : "R";
  const runLines = (lines, side, end, at = {}, punch = new Set()) => lines.forEach((l, k) => {
    const nx = lines[k + 1], b = nx ? nx.start - 0.12 : end, t = l.start - 0.4;
    if (punch.has(l.id)) { push(t, "plain", { zk: side }); return bigLine(l, t + 0.3, b); }
    const it = at[l.id];
    if (it && SCN.has(it.icon)) { push(t, it.icon, { mark: it.icon, it, l, zk: side }); lastZ = side; }
    else {
      const ss = K.lineSlots(l.id).filter((s) => PIC[s]), m = !ss.length ? 0 : Math.min(ss.length, Math.max(1, Math.floor((l.end - l.start) / 1.7)));
      let z0 = null;
      for (let q = 0; q < m; q++) { const z = zoneOf(ss[q], side); if (!q) z0 = z; if (!it) label(refOf(ss[q]), (q ? l.start + (q * (l.end - l.start)) / m : t) + 0.7, q + 1 < m ? l.start + ((q + 1) * (l.end - l.start)) / m : b, z0); push(q ? l.start + (q * (l.end - l.start)) / m : t, "photo", { slot: ss[q], l, zk: z0 }); }
      if (m) lastZ = z0; else if (!SQ.length) push(t, "plain", { zk: side });
      if (it) label(it, (m > 1 ? l.start + ((m - 1) * (l.end - l.start)) / m : t) + 0.8, b, lastZ);
    }
    caps.push({ l, b: nx ? b - 0.12 : b, zk: lastZ });
  });

  /* ================= words ================= */
  const vis = (el, a, b) => { set(el, { visibility: "hidden" }, 0); set(el, { visibility: "visible" }, Math.max(0, a)); set(el, { visibility: "hidden" }, b); };
  const fits = [];
  const out = (el, b, d = 0.2) => anim(el, [{ opacity: 1 }, { opacity: 0 }], b - d, d, { ease: "linear", fill: "forwards" });
  const speak = (spans, toks, pre) => spans.forEach((sp, k) => {
    const tk = toks[k];
    anim(sp, [{ opacity: pre, translate: "0 .12em" }, { opacity: 1, translate: "0 0" }], tk.s - 0.08, 0.22, { ease: "out" });
    if (tk.em) anim(sp, [{ backgroundSize: "0% .075em" }, { backgroundSize: "100% .075em" }], tk.s, Math.max(0.3, tk.e - tk.s), { ease: "out" });
  });
  function drawCaption({ l, b, hero, zk }) {
    const a = l.start - 0.25, el = h("div", `cap ${hero ? "hero" : "z" + zk}`, txt), tx = h("div", "cap-t", el);
    speak(tokens(tx, l, "cw"), l.tokens, 0.42);
    vis(el, a, b + 0.02);
    anim(tx, [{ opacity: 0 }, { opacity: 1 }], a, 0.18);
    out(tx, b);
    if (l === last && !V) el.style.height = "400px";
    fits.push([tx, hero ? { min: 54, max: 80, maxW: 1480, maxH: 200 } : V ? { min: 60, max: 104, maxW: 955, maxH: 385 } : zk === "W" ? { min: 46, max: 68, maxW: 1320, maxH: 190 } : { min: 50, max: 84, maxW: 700, maxH: l === last ? 400 : 610 }]);
  }
  function bigLine(l, a, b) {
    const el = h("div", "big", txt), tx = h("div", "big-t", el);
    speak(tokens(tx, l, "cw"), l.tokens, 0.32);
    vis(el, a, b + 0.05);
    anim(tx, [{ opacity: 0 }, { opacity: 1 }], a, 0.35);
    out(tx, b);
    fits.push([tx, { min: 60, max: V ? 116 : 124, maxW: V ? 940 : 1480, maxH: V ? 840 : 620 }]);
    cue(a, "chime", 0.2);
  }
  function label(it, a, b, zk) {
    if (!it.title) return;
    const el = h("div", `lab z${zk}${it.ref ? " ref" : ""}`, txt, `<b>${esc(it.title)}</b>${it.body ? `<span>${esc(it.body)}</span>` : ""}`);
    vis(el, a, b);
    anim(el, [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "0 0" }], a, 0.45);
    out(el, b - 0.05, 0.16);
  }

  const S0 = V ? "V" : "R", S1 = V ? "V" : "L";
  runLines(HK.lines, S0, HK.end - 0.05);
  SQ[0].t = -2;
  if (!V) {
    push(HK.end - 0.1, "name");
    cue(HK.end + 0.1, "chime", 0.4);
    push(IT.start - 0.35, "plain");
    caps.push({ l: IT.lines[0], b: (IT.lines[1] || WS.lines[0]).start - 0.24, hero: 1 });
    runLines([...IT.lines.slice(1), ...WS.lines, ...PR.lines, ...BD.lines], S1, SEC[0].S);
  }
  SEC.forEach((x) => {
    push(x.S - 0.1, "chap", { i: x.i });
    const el = h("div", "ch", txt), tx = h("div", "ch-t", el), toks = x.tl.tokens;
    speak(tokens(tx, x.tl, "ew"), toks, 0.34);
    vis(el, x.S + 0.35, x.in0 + 0.12);
    anim(el, [{ opacity: 0, translate: "0 -50px" }, { opacity: 1, translate: "0 0" }], x.S + 0.35, 0.55);
    out(el, x.in0 + 0.1, 0.2);
    fits.push([tx, { min: 60, max: V ? 118 : 128, maxW: V ? 950 : 1390, maxH: V ? 430 : 320 }]);
    runLines(x.body, x.side, x.E - 0.05, x.at, x.punch);
  });
  if (RC) runLines(RC.lines, S0, OU.start - 0.1);
  const last = OU.lines[OU.lines.length - 1], ctaAt = last.start - 0.35, fin = OU.lines.slice(0, -1);
  fin.forEach((l, k) => { const b = fin[k + 1] ? fin[k + 1].start - 0.12 : last.start - 0.15; if (V || K.lineSlots(l.id).length) return runLines([l], S1, b); push(l.start - 0.42, "plain"); bigLine(l, l.start - 0.1, b); });
  { const s = K.lineSlots(last.id)[0]; if (s != null && PIC[s]) push(ctaAt, "photo", { slot: s, l: last, zk: S1 }); else push(ctaAt, "toy", { mark: "toy", it: { title: "" }, l: last, zk: S1 }); }
  caps.push({ l: last, b: total + 1, zk: S1 });
  const ctaW = h("div", "cn-cta", stage);
  const cta = K.cta(ctaW);
  const full = V ? last.tokens.findIndex((t) => /^full/i.test(t.w)) : -1;
  if (full >= 0) {
    const f = h("div", "cta-full", null, `<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg><span>${tr("Watch full video")}</span>`);
    cta.el.prepend(f);
    anim(f, [{ opacity: 0, translate: "0 60px", scale: 0.8 }, { opacity: 1, translate: "0 0", scale: 1 }], ctaAt + 0.3, 0.5, { ease: "spring" });
    const ft = last.tokens[full].s;
    anim(f, [{ scale: 1 }, { scale: 1.07, offset: 0.45 }, { scale: 1 }], ft, 0.6, { ease: "inOut" });
    cue(ft, "pop", 0.5);
  }
  vis(ctaW, ctaAt + 0.3, total + 1);

  /* ================= pages ================= */
  SQ.sort((a, b) => a.t - b.t);
  const RUN = [];
  SQ.forEach((q) => {
    const p = RUN[RUN.length - 1];
    if (p && p.kind === q.kind && !["photo", "chap"].includes(q.kind)) { if (q.mark) p.marks.push(q); return; }
    if (p && q.kind === "photo" && p.slot === q.slot && p.zk === q.zk) return;
    q.marks = q.mark ? [{ ...q }] : [];
    RUN.push(q);
  });
  const D = 1.0;
  RUN.forEach((q, k) => {
    q.t1 = RUN[k + 1] ? RUN[k + 1].t : total + 5;
    q.d = Math.min(D, (q.t1 - q.t) * 0.9);
    q.zoomOut = k % 2;
    if (q.kind === "photo") K.useClip(q.slot, q.t, Math.min(total + 1, q.t1 + D + 0.05));
    if (k) cue(q.t, "whoosh", q.kind === "chap" ? 0.2 : 0.08);
  });
  /* where a picture is, and how it melts into the night */
  const ZN = V ? { V: [0, 0, 1080, 1270] } : { R: [640, 0, 1280, 1080], L: [0, 0, 1280, 1080], W: [0, 0, 1920, 1080] };
  const MASK = {};
  for (const [k, [x0, y0, zw, zh]] of Object.entries(ZN)) {
    const w = zw >> 2, hh = zh >> 2, [c, g] = off(w, hh), d = g.createImageData(w, hh);
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
      const X = x * 4, Y = y * 4, wa = Math.sin(Y / 96) * 26 + Math.sin(Y / 41 + 1) * 13, wb = Math.sin(X / 120) * 22 + Math.sin(X / 47) * 10;
      const side = k === "R" ? X - 70 - wa : k === "L" ? zw - X - 70 - wa : 1e4;
      const bot = clamp(((V ? 1240 : 1010) - Y - wb) / (V ? 300 : 260), 0, 1);
      d.data[(y * w + x) * 4 + 3] = 255 * smooth(clamp(side / 400, 0, 1)) * smooth(bot);
    }
    g.putImageData(d, 0, 0);
    MASK[k] = c;
  }
  const buf = {};
  for (const [k, z] of Object.entries(ZN)) buf[k] = off(z[2], z[3]);
  function photo(c, t, q) {
    const im = K.clipFrame(q.slot, t) || PIC[q.slot], [x, y, zw, zh] = ZN[q.zk], [oP, g] = buf[q.zk];
    if (!im) return;
    const p = clamp((t - q.t) / (q.t1 + D - q.t), 0, 1), z = K.isClip(q.slot) ? 1.02 : q.zoomOut ? lerp(1.09, 1.01, p) : lerp(1.01, 1.09, p), s = Math.max(zw / im.width, zh / im.height), w = im.width * s, hh = im.height * s;
    g.globalCompositeOperation = "source-over"; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, zw, zh);
    g.translate(zw / 2, zh * 0.42); g.scale(z, z); g.translate(-zw / 2, -zh * 0.42);
    g.drawImage(im, (zw - w) / 2, (zh - hh) * 0.35, w, hh);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (q.zk === "W") { const sh = g.createLinearGradient(0, 470, 0, 760); sh.addColorStop(0, "rgba(5,20,22,0)"); sh.addColorStop(1, "rgba(5,20,22,.8)"); g.fillStyle = sh; g.fillRect(0, 470, zw, zh - 470); }
    g.globalCompositeOperation = "destination-in"; g.drawImage(MASK[q.zk], 0, 0, zw, zh);
    c.drawImage(oP, x, y);
  }
  const BX = { R: [1330, 480, 0.98], L: [590, 480, 0.98], W: [960, 480, 1], V: [540, 660, 1] };
  const page = (c, t, q) => {
    if (q.kind === "photo") return photo(c, t, q);
    if (q.kind === "name") return SCENES.name(c, t, q);
    if (!q.mark) return;
    const [x, y, s] = BX[q.zk]; c.save(); c.translate(x, y); c.scale(s, s); SCENES[q.kind](c, t, q); c.restore();
  };
  /* the camera climbs: the new page comes down from above, the old one sinks; never a cut, never a blink */
  const [oA, gA] = off(W, H), [oB, gB] = off(W, H);
  const wipe = (g, e, inn) => { const f = 0.55, m = e * (1 + f), G = g.createLinearGradient(0, 0, 0, H); for (let k = 0; k <= 12; k++) { const y = k / 12, a = smooth(clamp((m - y) / f, 0, 1)); G.addColorStop(y, `rgba(0,0,0,${(inn ? a : 1 - a).toFixed(3)})`); } g.globalCompositeOperation = "destination-in"; g.fillStyle = G; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over"; };
  const layer = (g, dy, f) => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H); g.save(); g.translate(0, dy); f(); g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); };
  function frame(t) {
    let k = RUN.length - 1;
    while (k > 0 && RUN[k].t > t) k--;
    const q = RUN[k], pv = RUN[k - 1], p = pv ? clamp((t - q.t) / q.d, 0, 1) : 1;
    world(cx, t);
    // everything on a page is drawn on its own sheet: some scenes cut themselves out of it
    if (p >= 1) { if (q.kind === "photo") return photo(cx, t, q); layer(gA, 0, () => page(gA, t, q)); cx.drawImage(oA, 0, 0); return; }
    const e = easeInOut(p), over = q.kind === "photo" && pv.kind === "photo" && q.zk === pv.zk, far = V ? 190 : 120;
    layer(gB, over ? 0 : e * far, () => page(gB, t, pv)); if (!over) wipe(gB, e, false);
    cx.drawImage(oB, 0, 0);
    layer(gA, -(1 - e) * far, () => page(gA, t, q)); wipe(gA, e, true);
    cx.drawImage(oA, 0, 0);
  }

  /* ================= Pip: the channel's own mascot, always the original; the toy sits next to him ================= */
  const host = K.mascot(stage, { size: 300 });
  host.el.classList.add("cn-host");
  const PY = BY - (V ? 88 : 92), PS = V ? 0.72 : 0.6, PX = V ? { V: 170 } : { R: 146, L: W - 146, W: 146 };
  const SIT = [];
  let was = null;
  const go = (t, x, y, k) => { if (was) host.place(t, 0.2, ...was, 0.001); host.place(t + 0.21, 0.001, x, y, 0.001).place(t + 0.23, 0.5, x, y, k, "springSoft"); was = [x, y]; };
  const sit = (t, zk, big) => { const x = big ? null : PX[zk]; SIT.push([t, x]); };
  host.place(-0.02, 0.001, PX[S0], PY, PS); was = [PX[S0], PY]; sit(-3, S0);
  if (!V) {
    host.place(HK.end - 0.2, 0.22, PX.R, PY, 0.001); sit(HK.end - 0.2, S0, 1);
    go(IT.start - 0.35, W / 2, 400, 1.2);
    const a = (IT.lines[1] || WS.lines[0]).start - 0.45; go(a, PX.L, PY, PS); sit(a, "L");
    host.hop(IT.lines[0].start + 0.6).morph(WS.start, "search").morph(PR.start - 0.1, "check").morph(BD.start, "owl");
    let side = "L";
    const turn = (t, s) => { if (s === side) return; side = s; go(t, PX[s], PY, PS); sit(t, s); };
    SEC.forEach((x) => turn(x.S + 0.3, x.side));
    turn(RC.start - 0.2, "R"); turn(OU.start - 0.2, "L");
  }
  SEC.forEach((x) => { host.hop(x.tl.start + 0.4); const l = x.body.find((q) => x.punch.has(q.id)) || x.body[x.body.length - 1]; if (l) host.react(l.start + 0.7, ["hmm", "love", "wow"][x.i % 3], { hold: 1.5 }); });
  host.react(last.start + 0.4, "love", { hold: 1.6 });
  function sitting(c, t) {
    let k = SIT.length - 1; while (k > 0 && SIT[k][0] > t) k--;
    const x = SIT[k][1], pv = SIT[k - 1], p = easeOut(prog(t, SIT[k][0] + 0.25, SIT[k][0] + 0.8)), q = pv ? 1 - prog(t, SIT[k][0], SIT[k][0] + 0.25) : 0, z = V ? 190 : 156, dx = V ? 172 : 150;
    const put = (X, s) => { const xx = X > W / 2 ? X - dx : X + dx; if (s > 0.02) plush(c, xx, by(xx) + 14, z * s, t); };
    if (q > 0 && pv[1] != null) put(pv[1], q); else if (x != null) put(x, k ? p : 1);
  }

  /* ================= measure and run ================= */
  caps.forEach(drawCaption);
  await K.ready();
  await E.frame();
  fits.forEach(([el, o]) => K.fit(el, o));
  hook((t) => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; frame(t); if (!V) star(cx, ...STAR, 9, t, 0.0 + 0.9 * (1 - 0.6 * dawn(t)) * (RUN.some((q) => (q.kind === "photo" || q.kind === "star") && t > q.t - 0.1 && t < q.t1 + 1) ? 0 : 1)); motes(cx, t); foliage(cx, t, true); branch(cx, t); sitting(cx, t); });
  K.ctaBursts(cta, ctaW);
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
