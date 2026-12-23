/* Knit: the whole film is one hand-knitted Christmas sweater. Real photos are knitted onto the screen stitch by stitch and then
   turn sharp; at the bottom every photo melts back into cream wool, where the words stand. A missing friend is a hole in the
   pattern: his half unravels, and is knitted back at the end. The hem fills with paws and hearts as the film goes on.
   Script items ("> title | body | scene"): tag (woven label on a photo) · together · missing · again (the two friends) ·
   van · door · found (the van) · days · route · michigan · money · word (anything in big stitches).
   One engine for 16:9 and 9:16 (V). Every frame is a pure function of t. Map outline: Natural Earth (public domain). */
const MI = [[-84.49,46.46,-84.42,46.51,-84.24,46.53,-84.16,46.43,-84.11,46.35,-84.14,46.34,-84.22,46.36,-84.18,46.25,-84.26,46.21,-84.19,46.19,-84.11,46.17,-84.08,46.16,-84.04,46.14,-84.05,46.09,-83.97,46.04,-83.91,46.02,-83.9,45.97,-83.99,45.96,-84.22,45.99,-84.33,46.01,-84.36,45.99,-84.46,46.01,-84.52,45.99,-84.54,46.01,-84.6,46.04,-84.69,45.99,-84.73,45.96,-84.73,45.92,-84.73,45.86,-84.85,45.92,-84.93,45.94,-85.0,46.01,-85.19,46.07,-85.34,46.11,-85.39,46.11,-85.53,46.11,-85.64,45.99,-85.92,45.97,-86.04,45.97,-86.33,45.88,-86.37,45.81,-86.44,45.78,-86.52,45.76,-86.54,45.73,-86.61,45.67,-86.62,45.65,-86.61,45.62,-86.64,45.62,-86.71,45.67,-86.66,45.74,-86.64,45.75,-86.63,45.78,-86.59,45.78,-86.56,45.79,-86.54,45.87,-86.59,45.89,-86.66,45.85,-86.76,45.87,-86.79,45.82,-86.82,45.79,-86.87,45.72,-86.96,45.7,-86.99,45.72,-87.0,45.81,-86.98,45.88,-86.97,45.92,-87.03,45.85,-87.08,45.73,-87.16,45.68,-87.27,45.55,-87.33,45.47,-87.56,45.19,-87.6,45.11,-87.68,45.14,-87.73,45.19,-87.71,45.28,-87.65,45.35,-87.67,45.38,-87.7,45.39,-87.79,45.36,-87.84,45.36,-87.88,45.37,-87.87,45.41,-87.87,45.45,-87.82,45.48,-87.8,45.5,-87.82,45.57,-87.8,45.58,-87.79,45.62,-87.82,45.66,-87.8,45.68,-87.82,45.7,-87.87,45.74,-87.9,45.76,-87.98,45.77,-88.0,45.79,-88.05,45.78,-88.1,45.8,-88.12,45.83,-88.09,45.86,-88.12,45.92,-88.15,45.94,-88.21,45.96,-88.26,45.97,-88.33,45.98,-88.38,46.0,-88.45,46.01,-88.48,46.01,-88.53,46.03,-88.56,46.02,-88.59,46.02,-88.64,46.01,-88.72,46.03,-88.77,46.03,-88.8,46.04,-88.86,46.05,-89.1,46.14,-89.2,46.16,-89.45,46.21,-89.79,46.28,-90.05,46.33,-90.12,46.35,-90.18,46.44,-90.23,46.51,-90.27,46.52,-90.32,46.54,-90.35,46.56,-90.39,46.55,-90.41,46.58,-90.33,46.61,-90.06,46.68,-89.4,46.86,-89.13,47.01,-89.01,47.01,-88.92,47.07,-88.88,47.12,-88.64,47.24,-88.63,47.15,-88.51,47.11,-88.52,47.05,-88.5,47.05,-88.45,47.0,-88.46,46.91,-88.47,46.87,-88.46,46.81,-88.48,46.79,-88.44,46.8,-88.36,46.88,-88.23,46.94,-88.15,46.95,-88.28,46.86,-88.25,46.86,-88.12,46.93,-87.78,46.89,-87.75,46.88,-87.71,46.85,-87.66,46.82,-87.6,46.77,-87.52,46.69,-87.47,46.64,-87.39,46.6,-87.23,46.5,-87.1,46.52,-87.04,46.54,-86.99,46.55,-86.97,46.53,-86.91,46.48,-86.86,46.46,-86.76,46.5,-86.68,46.46,-86.66,46.44,-86.53,46.53,-86.4,46.59,-86.09,46.68,-85.86,46.71,-85.2,46.78,-84.98,46.78,-84.99,46.75,-85.02,46.57,-85.04,46.51,-84.96,46.5,-84.91,46.48,-84.79,46.46,-84.66,46.5,-84.57,46.42,-84.49,46.46],[-82.42,43.02,-82.43,42.95,-82.47,42.86,-82.47,42.8,-82.48,42.76,-82.53,42.62,-82.61,42.56,-82.64,42.56,-82.62,42.58,-82.63,42.63,-82.64,42.65,-82.65,42.68,-82.73,42.69,-82.79,42.66,-82.8,42.61,-82.79,42.58,-82.85,42.57,-82.88,42.52,-82.87,42.47,-82.88,42.43,-82.91,42.39,-82.95,42.36,-83.06,42.33,-83.15,42.23,-83.19,42.11,-83.2,42.08,-83.19,42.05,-83.18,42.02,-83.19,42.03,-83.24,41.99,-83.25,41.96,-83.29,41.94,-83.34,41.89,-83.41,41.83,-83.42,41.76,-83.45,41.77,-83.46,41.73,-83.73,41.73,-83.97,41.72,-84.22,41.71,-84.47,41.7,-84.74,41.7,-84.87,41.76,-85.11,41.76,-85.34,41.76,-85.57,41.76,-85.8,41.76,-86.04,41.76,-86.27,41.76,-86.5,41.76,-86.74,41.76,-86.8,41.78,-86.72,41.82,-86.49,42.13,-86.27,42.47,-86.23,42.99,-86.23,43.0,-86.23,43.0,-86.24,43.02,-86.27,43.1,-86.31,43.23,-86.26,43.26,-86.34,43.24,-86.51,43.57,-86.54,43.67,-86.44,43.79,-86.46,43.92,-86.46,43.97,-86.51,44.03,-86.49,44.11,-86.34,44.28,-86.25,44.42,-86.26,44.5,-86.23,44.59,-86.26,44.66,-86.23,44.73,-86.17,44.75,-86.13,44.74,-86.09,44.75,-86.08,44.87,-86.06,44.92,-86.02,44.92,-85.99,44.92,-85.95,44.98,-85.93,44.98,-85.89,44.97,-85.83,44.95,-85.76,45.06,-85.69,45.11,-85.62,45.2,-85.56,45.22,-85.56,45.18,-85.59,45.15,-85.59,45.08,-85.61,45.04,-85.65,44.98,-85.6,44.98,-85.65,44.89,-85.64,44.81,-85.6,44.8,-85.58,44.84,-85.55,44.89,-85.57,44.91,-85.54,44.95,-85.52,45.0,-85.48,44.99,-85.49,44.96,-85.5,44.9,-85.55,44.84,-85.55,44.8,-85.57,44.77,-85.53,44.77,-85.39,45.01,-85.39,45.26,-85.17,45.38,-84.99,45.38,-84.93,45.43,-85.07,45.47,-85.11,45.56,-85.05,45.65,-84.94,45.73,-84.99,45.77,-84.82,45.77,-84.79,45.79,-84.74,45.8,-84.5,45.68,-84.32,45.67,-84.19,45.62,-84.14,45.56,-84.12,45.51,-83.9,45.48,-83.81,45.43,-83.73,45.42,-83.67,45.39,-83.6,45.37,-83.51,45.36,-83.38,45.28,-83.41,45.25,-83.36,45.18,-83.33,45.17,-83.31,45.13,-83.3,45.11,-83.31,45.1,-83.32,45.09,-83.27,45.04,-83.34,45.05,-83.38,45.08,-83.44,45.05,-83.45,45.01,-83.46,45.0,-83.44,44.98,-83.43,44.95,-83.38,44.91,-83.34,44.89,-83.33,44.87,-83.3,44.81,-83.29,44.7,-83.31,44.62,-83.33,44.35,-83.36,44.33,-83.41,44.31,-83.46,44.26,-83.48,44.29,-83.55,44.23,-83.57,44.1,-83.59,44.09,-83.61,44.05,-83.68,44.04,-83.71,44.01,-83.75,44.01,-83.79,44.0,-83.86,43.99,-83.91,43.87,-83.93,43.84,-83.94,43.78,-83.93,43.7,-83.83,43.66,-83.72,43.61,-83.6,43.65,-83.52,43.73,-83.49,43.7,-83.4,43.81,-83.37,43.87,-83.37,43.92,-83.32,43.93,-83.27,43.98,-83.24,43.99,-83.13,44.01,-83.07,44.02,-82.97,44.07,-82.81,44.03,-82.69,43.92,-82.67,43.87,-82.55,43.45,-82.47,43.09,-82.42,43.02],[-88.64,48.03,-88.69,48.01,-88.95,47.94,-88.95,47.93,-88.99,47.91,-89.0,47.9,-88.91,47.9,-88.91,47.9,-88.97,47.89,-89.14,47.84,-89.16,47.83,-89.18,47.84,-89.2,47.86,-89.21,47.86,-89.21,47.86,-89.21,47.86,-89.22,47.87,-89.2,47.89,-89.19,47.9,-89.15,47.91,-89.15,47.92,-89.19,47.91,-89.21,47.91,-89.22,47.92,-89.12,47.96,-88.98,48.02,-88.95,48.03,-88.93,48.03,-88.9,48.04,-88.88,48.05,-88.86,48.06,-88.83,48.06,-88.79,48.08,-88.74,48.1,-88.71,48.12,-88.71,48.11,-88.63,48.15,-88.62,48.15,-88.59,48.15,-88.57,48.15,-88.55,48.16,-88.48,48.19,-88.5,48.18,-88.5,48.17,-88.51,48.16,-88.48,48.17,-88.47,48.17,-88.45,48.18,-88.46,48.18,-88.46,48.17,-88.48,48.16,-88.5,48.15,-88.58,48.12,-88.6,48.1,-88.6,48.09,-88.59,48.07,-88.59,48.06,-88.6,48.06,-88.64,48.03],[-87.71,47.42,-87.74,47.42,-87.77,47.4,-87.79,47.4,-87.82,47.4,-87.86,47.41,-87.88,47.41,-87.9,47.41,-87.95,47.4,-88.0,47.4,-88.02,47.4,-88.03,47.38,-88.0,47.38,-87.97,47.37,-87.95,47.36,-88.01,47.32,-88.03,47.31,-88.05,47.31,-88.06,47.3,-88.08,47.28,-88.09,47.27,-88.11,47.27,-88.12,47.26,-88.16,47.23,-88.18,47.22,-88.19,47.22,-88.2,47.22,-88.22,47.22,-88.23,47.21,-88.24,47.19,-88.25,47.17,-88.23,47.16,-88.23,47.15,-88.25,47.15,-88.27,47.15,-88.28,47.14,-88.29,47.13,-88.3,47.11,-88.34,47.1,-88.34,47.09,-88.38,47.04,-88.4,47.01,-88.41,47.0,-88.42,46.99,-88.48,47.05,-88.48,47.07,-88.48,47.08,-88.46,47.09,-88.43,47.1,-88.42,47.11,-88.41,47.13,-88.41,47.15,-88.41,47.18,-88.4,47.2,-88.41,47.19,-88.43,47.18,-88.45,47.16,-88.46,47.14,-88.44,47.15,-88.42,47.14,-88.42,47.12,-88.44,47.12,-88.48,47.11,-88.49,47.11,-88.51,47.13,-88.52,47.14,-88.61,47.14,-88.62,47.15,-88.62,47.2,-88.61,47.22,-88.61,47.24,-88.59,47.25,-88.54,47.27,-88.53,47.28,-88.43,47.37,-88.4,47.39,-88.32,47.42,-88.29,47.43,-88.28,47.44,-88.27,47.44,-88.26,47.43,-88.25,47.43,-88.24,47.43,-88.22,47.45,-88.21,47.45,-88.14,47.47,-88.05,47.48,-87.82,47.48,-87.8,47.48,-87.76,47.46,-87.75,47.45,-87.73,47.43,-87.71,47.42,-87.71,47.42],[-83.48,45.99,-83.52,45.94,-83.54,45.93,-83.56,45.93,-83.59,45.93,-83.62,45.94,-83.66,45.96,-83.68,45.96,-83.7,45.94,-83.71,45.94,-83.72,45.94,-83.73,45.95,-83.74,45.95,-83.78,45.95,-83.79,45.95,-83.8,45.94,-83.8,45.94,-83.8,45.95,-83.81,45.96,-83.83,45.97,-83.84,45.97,-83.85,45.98,-83.86,45.99,-83.87,45.99,-83.87,45.98,-83.87,45.98,-83.88,45.98,-83.89,45.99,-83.88,46.01,-83.87,46.03,-83.84,46.02,-83.82,46.01,-83.81,46.0,-83.79,46.0,-83.78,46.02,-83.77,46.03,-83.76,46.03,-83.74,46.03,-83.72,46.04,-83.7,46.05,-83.68,46.05,-83.68,46.06,-83.68,46.08,-83.69,46.08,-83.7,46.08,-83.72,46.09,-83.72,46.11,-83.69,46.11,-83.62,46.11,-83.58,46.09,-83.56,46.08,-83.55,46.06,-83.55,46.03,-83.52,46.02,-83.5,46.02,-83.48,46.01,-83.48,45.99]];
(async function () {
  const { anim, set, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, total, h, esc, tr, tokens, IMG } = K;
  const V = !!K.VERTICAL;
  const W = V ? 1080 : 1920, H = V ? 1920 : 1080;
  const CW = V ? 18 : 16, CH = V ? 16 : 14;
  const COLS = W / CW, ROWS = Math.ceil(H / CH) + 1;
  const stage = K.$("#stage");
  document.body.classList.add(V ? "kn-v" : "kn-h");
  const SERIES = B.series || "The Good Ones";
  const n = B.sections.length;
  const TAU = Math.PI * 2;
  const smooth = (p) => p * p * (3 - 2 * p);
  await Promise.all(["900 40px Gabarito", "700 30px Gabarito", "500 30px Gabarito"].map((f) => document.fonts.load(f, "Aa8").catch(() => null)));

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
    return { s, i, b, tl, body, punch, at, S: b.start - 0.15, E: b.end, in0: body.length ? body[0].start - 0.42 : tl.end + 0.2 };
  });

  /* ================= layers ================= */
  const off = (w, hh, rd) => { const c = document.createElement("canvas"); c.width = w; c.height = hh; return [c, c.getContext("2d", rd ? { willReadFrequently: true } : undefined)]; };
  const cv = h("canvas", "kn-cv qa-skip", stage); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d");
  const txt = h("div", "kn-txt", stage);
  h("div", "kn-id", stage, `<b>${esc(B.channel)}</b><span>${esc(SERIES)}</span>`);

  /* ================= wool ================= */
  // colours: 0 cream · 1 ghost · 2 red · 3 burgundy · 4 pine · 5 gold · 6 silver · 7 charcoal · 8 tan · 9 white · 10 skin · 11 night · 12 denim · 13 brown · 14 lake
  const PAL = ["#f3e6cf", "#e4d2b4", "#c22f34", "#7c1c2c", "#23604a", "#e6a93a", "#c4cad0", "#2b2628", "#c07a3e", "#fffaf0", "#e9b68f", "#27405c", "#4a6f94", "#6e4630", "#a9c4cf"];
  const hex = (c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
  const RGB = PAL.map(hex);
  const SL = V ? 7 : 6; // how far the legs of a stitch rise
  const TEX = new Float32Array(CW * CH);
  { const r = rand(12);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const d = Math.abs(x + 0.5 - CW / 2) / (CW / 2);
      const across = Math.sin(Math.PI * clamp(d * 0.96 + 0.02, 0, 1));
      const along = Math.sin(Math.PI * clamp((y + 0.5) / CH, 0, 1));
      const fib = Math.sin((y * 1.5 + d * CW * 0.9) * 1.25) * 0.045 + (r() - 0.5) * 0.05;
      TEX[y * CW + x] = 0.60 + 0.34 * Math.pow(across, 0.6) + 0.17 * Math.pow(along, 0.55) + fib;
    } }
  const COLX = Array.from({ length: W }, (_, x) => { const c = Math.floor(x / CW), dx = x - c * CW; return [c, dx, Math.round(SL * (Math.abs(dx + 0.5 - CW / 2) / (CW / 2)))]; });
  const noise = (() => { const r = rand(99), a = new Float32Array(4096); for (let i = 0; i < 4096; i++) a[i] = r(); return (c, q) => a[((c * 73) ^ (q * 151)) & 4095]; })();
  /** a full screen of stitches; f(col,row) gives [r,g,b,a]; k(row) is how deep the texture is */
  function knit(f, k) {
    const [c, g] = off(W, H);
    const d = g.createImageData(W, H), px = d.data;
    const cell = new Array(COLS * (ROWS + 1)), kk = new Float32Array(ROWS + 1);
    for (let r = 0; r <= ROWS; r++) { kk[r] = k ? k(r) : 1; for (let q = 0; q < COLS; q++) cell[r * COLS + q] = f(q, r); }
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
      const X = COLX[x], yy = y + X[2], r = Math.floor(yy / CH);
      const e = cell[r * COLS + X[0]];
      if (!e || !e[3]) continue;
      const s = 1 + (TEX[(yy - r * CH) * CW + X[1]] - 0.97 + (noise(X[0], r) - 0.5) * 0.07) * kk[r];
      px[i] = e[0] * s; px[i + 1] = e[1] * s; px[i + 2] = e[2] * s; px[i + 3] = e[3];
    }
    g.putImageData(d, 0, 0);
    return c;
  }
  // single stitches for the moving patterns
  const SPR = RGB.map(([R, G, Bl]) => [0, 1, 2].map((v) => { const [c, g] = off(CW, CH + SL), d = g.createImageData(CW, CH + SL); for (let y = 0; y < CH + SL; y++) for (let x = 0; x < CW; x++) { const up = COLX[x][2], yy = y - (SL - up); if (yy < 0 || yy >= CH) continue; const s = 1 + TEX[yy * CW + x] - 0.97 + (v - 1) * 0.03, i = (y * CW + SL * 0 + x) * 4; d.data[i] = R * s; d.data[i + 1] = G * s; d.data[i + 2] = Bl * s; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); return c; }));
  const stitch = (c, k, q, r) => c.drawImage(SPR[k][Math.floor(noise(q, r + 7) * 3)], q * CW, r * CH - SL);
  const calm = (r) => (r >= (V ? 70 : 52) && r < (V ? 100 : 69) ? 0.42 : 0.8); // the wool lies flat where words stand
  const CREAM = [...RGB[0], 255];
  const PLAIN = knit(() => CREAM, calm);
  /** real yarn lying on the wool */
  function yarn(c, P, w = 9, col = "#c22f34") {
    const line = (lw, st, dy = 0) => { c.lineWidth = lw; c.strokeStyle = st; c.beginPath(); P.forEach(([x, y], i) => (i ? c.lineTo(x, y + dy) : c.moveTo(x, y + dy))); c.stroke(); };
    if (P.length < 2) return;
    c.save(); c.lineCap = "round"; c.lineJoin = "round";
    line(w + 3, "rgba(60,20,16,.30)", w * 0.55); line(w, "#7d1720"); line(w * 0.78, col);
    c.setLineDash([w * 0.42, w * 0.62]); c.lineCap = "butt"; line(w * 0.72, "rgba(255,190,170,.30)");
    c.restore();
  }

  /* ================= little patterns ================= */
  const ART = {
    paw: ["..#.#..", "#.#.#.#", "#.....#", "..###..", ".#####.", ".#####.", "..#.#.."],
    heart: [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."],
    tree: ["...#...", "..###..", "...#...", "..###..", ".#####.", "#######", "...#..."],
    flake: ["#..#..#", ".#.#.#.", "..###..", "#######", "..###..", ".#.#.#.", "#..#..#"],
    bone: ["##...##", "#######", "#######", "##...##"],
  };
  const put = (g, a, x, y, col) => ART[a].forEach((row, j) => [...row].forEach((ch, i) => ch === "#" && dot(g, x + i, y + j, col)));
  const dot = (g, x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && x < COLS && y >= 0 && y < ROWS) g[y * COLS + x] = c; };
  const box = (g, x, y, w, hh, c) => { for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) dot(g, x + i, y + j, c); };
  const oval = (g, x, y, rx, ry, c) => { for (let j = -Math.ceil(ry); j <= ry; j++) for (let i = -Math.ceil(rx); i <= rx; i++) if ((i * i) / (rx * rx) + (j * j) / (ry * ry) <= 1.02) dot(g, x + i, y + j, c); };
  /** words in stitches: a font drawn small, one pixel per stitch */
  const LET = new Map();
  function letters(s, rows, maxCols) {
    const key = s + rows + maxCols;
    if (LET.has(key)) return LET.get(key);
    const ar = CH / CW;
    const [c, g] = off(400, rows + 20, true);
    let z = rows / 0.7;
    g.letterSpacing = "1.3px";
    const font = () => `900 ${z}px Gabarito`;
    g.font = font(); let w = g.measureText(s).width * ar;
    if (w > maxCols) { z *= maxCols / w; g.font = font(); w = g.measureText(s).width * ar; }
    g.setTransform(ar, 0, 0, 1, 0, 0); g.textBaseline = "alphabetic"; g.fillStyle = "#000"; g.fillText(s, 2 / ar, rows + 6);
    const d = g.getImageData(0, 0, 400, rows + 20).data, o = [];
    for (let y = 0; y < rows + 20; y++) for (let x = 0; x < 400; x++) if (d[(y * 400 + x) * 4 + 3] > 118) o.push([x - 2, y - 6]);
    const r = { cells: o, w: Math.ceil(w), h: Math.round(z * 0.7), y0: rows - Math.round(z * 0.7) };
    LET.set(key, r);
    return r;
  }
  /** big stitched words centred on (mx, top); p knits them in from the bottom row up */
  const word = (g, s, mx, top, rows, maxCols, col, p = 1) => { const L = letters(s, rows, maxCols), x0 = Math.round(mx - L.w / 2), sh = -L.y0; for (const [x, y] of L.cells) if ((rows - y) / rows + (x / L.w) * 0.12 <= p * 1.14) dot(g, x0 + x, top + y + sh, col); return L; };

  /* ================= people and things, in stitches ================= */
  function man(g, x, f, sad) { // x: left edge, f: floor row
    box(g, x + 3, f - 12, 5, 12, 12); box(g, x + 10, f - 12, 5, 12, 12); box(g, x + 2, f - 2, 6, 2, 13); box(g, x + 10, f - 2, 6, 2, 13);
    box(g, x + 2, f - 27, 14, 15, 4); box(g, x + 1, f - 26, 1, 12, 4); box(g, x + 16, f - 26, 1, 12, 4);
    for (let i = 0; i < 14; i++) { dot(g, x + 2 + i, f - 21, i % 2 ? 9 : 5); dot(g, x + 2 + i, f - 23, i % 2 ? 5 : 9); }
    box(g, x, f - 14, 2, 3, 10); box(g, x + 16, f - 14, 2, 3, 10);
    box(g, x + 5, f - 37, 8, 10, 10); box(g, x + 4, f - 35, 10, 5, 10);
    box(g, x + 5, f - 31, 8, 3, 13); if (!sad) box(g, x + 7, f - 31, 4, 1, 9); // beard and smile
    dot(g, x + 7, f - 34, 7); dot(g, x + 10, f - 34, 7);
    box(g, x + 4, f - 40, 10, 4, 2); box(g, x + 4, f - 37, 10, 1, 9); box(g, x + 8, f - 42, 2, 2, 9); // hat
  }
  const DOG = [
    "....kk......kk....", "....kkk....kkk....", "....kkkkkkkkkk....", "...kkkkkkkkkkkk...", "...kktkkkkkktkk...", "...kkwkkkkkkwkk...",
    "...ktkkkkkkkktk...", "...kttttkkttttk...", "....tttnnnnttt....", "....tttt##tttt....", ".....tttttttt.....", "......kkkkkk......",
    ".....rrrrrrrr.....", "....wrwrwrwrwr....", "...rrrrrrrrrrrr...", "...rrrrrrrrrrrr...", "...wrwrwrwrwrwr...", "...rrrrrrrrrrrr...", "...rrrrrrrrrrrr..k", "...kkrrrrrrrrkk.kk", "...kkk.kkkk.kkkkk.", "...kkk.kkkk.kkk...", "...tt..k..k..tt...", "...tt.tt..tt.tt...",
  ];
  const DC = { k: 7, t: 8, w: 9, n: 7, r: 2, "#": 7 };
  /** Buddy, sitting. un: how much of him has unravelled (0..1) */
  function dog(g, x, f, un = 0, half = 99) {
    const top = f - DOG.length, N = 18 * DOG.length, gone = un * N;
    let end = null;
    DOG.forEach((row, j) => { if (j >= half) return; for (let k = 0; k < 18; k++) { const i = j % 2 ? 17 - k : k, ch = row[i]; if (ch === ".") continue; if (j * 18 + k < gone) { dot(g, x + i, top + j, 1); end = [x + i, top + j]; } else dot(g, x + i, top + j, DC[ch]); } });
    return end;
  }
  function van(g, x, f, door, look) { // 58 wide
    box(g, x + 4, f - 25, 40, 20, 3); box(g, x + 2, f - 22, 2, 17, 3); box(g, x + 44, f - 22, 3, 17, 3); box(g, x + 47, f - 19, 2, 14, 3); box(g, x + 49, f - 14, 7, 9, 3); box(g, x + 56, f - 12, 1, 7, 3);
    box(g, x + 5, f - 26, 38, 1, 3); box(g, x + 2, f - 6, 55, 2, 7);
    box(g, x + 32, f - 22, 12, 8, 14); box(g, x + 45, f - 20, 2, 6, 14); box(g, x + 43, f - 21, 1, 7, 7); // cab windows
    box(g, x + 7, f - 22, 9, 7, 14);
    box(g, x + 18, f - 24, 12, 18, door ? 6 : 3); for (let j = 0; j < 18; j++) { dot(g, x + 17, f - 24 + j, 7); dot(g, x + 30, f - 24 + j, 7); }
    box(g, x + 19, f - 22, 10, 7, 14); box(g, x + 26, f - 12, 3, 1, 7);
    box(g, x + 55, f - 11, 2, 3, 5); box(g, x + 2, f - 12, 1, 4, 2);
    for (const w of [12, 45]) { oval(g, x + w, f - 4, 5, 5, 7); oval(g, x + w, f - 4, 2, 2, 6); }
    if (look) { const L = ["k..k", "kkkk", "kwkw", "kttk", ".tt."]; const up = Math.round((1 - look) * 6); L.forEach((r, j) => j + up < 6 && [...r].forEach((c, i) => c !== "." && dot(g, x + 36 + i, f - 20 + j + up, DC[c]))); }
  }

  /* ================= scenes ================= */
  const MX = COLS / 2, FL = V ? 58 : 47; // middle column, floor row
  const TOP = V ? 18 : 10;
  const tokAt = (q, re, d) => { const k = ((q.l && q.l.tokens) || []).find((z) => re.test(z.w)); return k ? k.s - 0.1 : q.t + d; };
  const mark = (q, k) => (q.marks || []).find((m) => m.mark === k);
  const P1 = (g) => [(g[0] + 0.5) * CW, (g[1] + 0.5) * CH];
  const ground = (g, t) => { box(g, 0, FL, COLS, 1, 4); for (let i = 0; i < COLS; i++) if (i % 4 < 2) dot(g, i, FL + 1, 4); };
  const flakes = (g, t, k = 26, col = 9) => { for (let i = 0; i < k; i++) { const v = 2.2 + noise(i, 3) * 3, y = Math.floor((noise(i, 5) * 60 + t * v) % (FL - 6)) + 4; dot(g, Math.floor(noise(i, 9) * COLS), y, col); } };
  const miPath = (() => { const la0 = 41.6, la1 = 46.1, lo0 = -87.2, rows = V ? 46 : 38; const s = rows / (la1 - la0); const X = (lo) => (lo - lo0) * s * 0.72 * (CH / CW), Y = (la) => (la1 - la) * s; return { X, Y, rows, w: Math.ceil(X(-82.3)) }; })();
  const MICH = (() => { const [c, g] = off(200, 90, true); g.fillStyle = "#000"; MI.forEach((p) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) { const lo = p[i], la = p[i + 1]; g[i ? "lineTo" : "moveTo"](miPath.X(lo) + 10, miPath.Y(la) + 10); } g.fill(); }); const d = g.getImageData(0, 0, 200, 90).data, o = []; for (let y = 0; y < 60; y++) for (let x = 0; x < 200; x++) if (d[(y * 200 + x) * 4 + 3] > 120 && y >= 10) o.push([x - 10, y - 10]); return o; })();
  const FROM = [-83.35, 42.69], TO = [-83.22, 42.47];
  const SCENES = {
    pair(g, t, q) {
      ground(g, t); flakes(g, t, 26, 1);
      const x0 = Math.round(MX - (V ? 29 : 21)), xd = x0 + 40;
      const ms = mark(q, "missing"), ag = mark(q, "again");
      let un = 0;
      if (ms) { const a = ms.t + 1.1; un = clamp((t - a) / 2.1, 0, 1); }
      if (ag) un = 1 - smooth(clamp((t - ag.t - 0.9) / 1.5, 0, 1));
      man(g, x0, FL, un > 0.3);
      const end = dog(g, xd, FL, un);
      if (un <= 0 && (!ms || ag)) { const b = Math.sin(t * 3) > 0 ? 0 : 1; put(g, "heart", Math.round(MX + 1), FL - 34 - b, 2); }
      return (c) => {
        const hand = P1([x0 + 17, FL - 13]), neck = P1([xd + 5, FL - 12]);
        const L = []; for (let i = 0; i <= 30; i++) { const p = i / 30; L.push([lerp(hand[0], neck[0], p), lerp(hand[1], neck[1], p) + Math.sin(p * Math.PI) * CH * 5]); }
        if (un > 0.02 && un < 1 && end) { // his yarn is pulled away
          const e = P1(end), out = ag ? [W + 40, e[1] + 60] : [W + 40, e[1] - 90];
          const Y = []; for (let i = 0; i <= 90; i++) { const p = i / 90; Y.push([lerp(e[0], out[0], p), lerp(e[1], out[1], p) + Math.sin(p * 34 - t * 14) * 15 * Math.min(1, p * 6)]); }
          yarn(c, Y, V ? 9 : 8);
        }
        const fall = smooth(clamp((un - 0.45) * 2.4, 0, 1)); // the leash drops
        yarn(c, L.map(([x, y], i) => { const p = i / 30; const gx = hand[0] + p * CW * 13, gy = lerp(hand[1], FL * CH + 4, Math.min(1, p * 1.9)) + Math.sin(p * 9) * 5; return [lerp(x, gx, fall), lerp(y, gy, fall)]; }), V ? 10 : 9);
      };
    },
    van(g, t, q) {
      ground(g, t); flakes(g, t, 40, 1);
      const d = mark(q, "door"), f = mark(q, "found");
      const dt = d ? tokAt(d, /^silver/i, 0.8) : f ? -9 : 1e9;
      const slide = Math.round((1 - easeOut(prog(t, q.t + 0.5, q.t + 1.9))) * (d && d.t === q.t ? 0 : -46));
      const x = Math.round(MX - 29) + (mark(q, "van") && mark(q, "van").t === q.t ? slide : 0);
      van(g, x, FL, t > dt, f ? prog(t, f.t + 0.9, f.t + 1.5) : 0);
      return (c) => {
        if (t > dt) { const p = prog(t, dt, dt + 0.9), X = (x + 17) * CW, Y = (FL - 25) * CH; c.save(); c.globalAlpha = 1 - Math.max(0, p - 0.6) * 0.6; yarn(c, [[X - 14, Y - 12], [X + CW * 14 + 14, Y - 12], [X + CW * 14 + 14, Y + CH * 19 + 10], [X - 14, Y + CH * 19 + 10], [X - 14, Y - 12]].slice(0, 2 + Math.min(3, Math.floor(p * 4))), 9, "#e6a93a"); c.restore(); }
      };
    },
    days(g, t, q) {
      const N = 5, w = V ? 9 : 17, gap = V ? 2 : 4, x0 = Math.round(MX - (N * w + (N - 1) * gap) / 2), y0 = V ? 26 : 15, hh = V ? 20 : 27;
      const l = q.l || { start: q.t, end: q.t + 3 };
      const step = Math.max(0.36, Math.min(0.8, (l.end - l.start - 0.2) / N));
      for (let i = 0; i < N; i++) {
        const a = l.start + i * step, p = prog(t, a, a + 0.35), x = x0 + i * (w + gap), on = Math.ceil(hh * p);
        box(g, x, y0, w, hh, 1); box(g, x, y0 + hh - on, w, on, 11);
        if (p >= 1) for (let k = 0; k < (V ? 5 : 12); k++) dot(g, x + 1 + Math.floor(noise(k, i) * (w - 2)), y0 + Math.floor((noise(k, i + 8) * hh + t * 3) % hh), 9);
        if (p > 0.4) word(g, String(i + 1), x + w / 2, y0 + (V ? 5 : 7), V ? 10 : 14, w - 3, 5);
      }
      box(g, 0, y0 + hh + 4, COLS, 1, 4);
    },
    michigan(g, t, q) {
      const M = miPath, x0 = Math.round(MX - M.w / 2), y0 = V ? 16 : 9, p = prog(t, q.t + 0.3, q.t + 1.5);
      for (const [x, y] of MICH) if ((M.rows - y) / M.rows <= p * 1.05 && y >= 0) dot(g, x0 + x, y0 + y, (x + y) % 6 === 0 && y % 2 ? 9 : 4);
      return (c) => { const a = prog(t, q.t + 1.4, q.t + 1.8); if (!a) return; const P = [(x0 + M.X(TO[0]) + 0.5) * CW, (y0 + M.Y(TO[1])) * CH]; ringPin(c, P, t, a); };
    },
    route(g, t, q) {
      flakes(g, t, 24, 1); ground(g, t);
      const l = q.l || { start: q.t, end: q.t + 4 }, e = Math.min(l.end, l.start + 3.2), p = smooth(prog(t, l.start, e));
      const mi = +(String((q.it && q.it.title) || "50").match(/\d+/) || [50])[0];
      word(g, String(Math.round(mi * p)), MX, V ? 18 : 15, V ? 22 : 15, 60, 2);
      const a = V ? 6 : 14, z = COLS - a - 5;
      // a house at one end, a tall hotel at the other
      box(g, a - 5, FL - 7, 9, 7, 2); for (let k = 0; k < 6; k++) box(g, a - 6 + k, FL - 8 - k, 11 - 2 * k, 1, 3); box(g, a - 2, FL - 4, 3, 4, 5);
      box(g, z - 5, FL - 17, 12, 17, 11); for (let j = 0; j < 4; j++) for (let k = 0; k < 3; k++) box(g, z - 3 + k * 3, FL - 15 + j * 4, 2, 2, noise(j, k) > 0.35 ? 5 : 12);
      const cxn = lerp(a + 7, z - 15, p), cyn = FL - 1;
      box(g, cxn, cyn - 5, 9, 4, 12); box(g, cxn + 2, cyn - 8, 5, 3, 14); box(g, cxn + 8, cyn - 4, 1, 1, 5); box(g, cxn + 1, cyn - 1, 2, 2, 7); box(g, cxn + 6, cyn - 1, 2, 2, 7);
      return (c) => { const P = []; for (let i = 0; i <= 70; i++) { const x = lerp((a + 5) * CW, (cxn + 1) * CW, i / 70); P.push([x, FL * CH + 6 + Math.sin(x / 60) * 7]); } yarn(c, P, V ? 12 : 11); };
    },
    money(g, t, q) {
      const l = q.l || { start: q.t }, s = q.it.title, p = prog(t, l.start + 0.1, l.start + 1.1);
      const L = word(g, s, MX, V ? 30 : 16, V ? 18 : 22, COLS - 10, 4, p);
      for (let i = 0; i < COLS; i++) { const on = prog(t, l.start + 0.6 + i * 0.008, l.start + 0.8 + i * 0.008); if (on > 0.5 && i % 8 === 0) { put(g, i % 16 ? "heart" : "paw", i, V ? 54 : 44, i % 16 ? 2 : 5); } }
      return L && null;
    },
    word(g, t, q) {
      (q.marks.length ? q.marks : [q]).forEach((m, i, A) => { const nx = A[i + 1]; if (t < m.t || (nx && t >= nx.t + 0.35)) return; const a = m.t + 0.45; word(g, m.it.title.toUpperCase(), MX, V ? 30 : 19, V ? 17 : 21, COLS - (V ? 8 : 16), 2, prog(t, a, a + 0.75)); });
      for (let i = 2; i < COLS - 6; i += 10) { put(g, "flake", i, V ? 17 : 10, 1); put(g, "flake", i, V ? 54 : 43, 1); }
    },
    plain(g, t) { for (let i = 0; i < COLS; i += 12) { put(g, (i / 12) % 2 ? "tree" : "heart", i + 3, V ? 14 : 10, (i / 12) % 2 ? 4 : 2); } box(g, 0, V ? 23 : 19, COLS, 1, 4); },
    chap(g, t, q) {
      const x = V ? 3 : 8, y = V ? 20 : 11, w = COLS - 2 * x, hh = V ? 52 : 42;
      box(g, x, y, w, hh, 2); box(g, x, y, w, 1, 3); box(g, x, y + hh - 1, w, 1, 3);
      for (let i = x + 2; i < x + w - 7; i += 9) { put(g, "flake", i, y + 2, 9); put(g, ["paw", "tree"][((i - x - 2) / 9) % 2], i, y + hh - 9, 9); }
      for (let i = 0; i < w; i++) { dot(g, x + i, y + 10, i % 2 ? 5 : 2); dot(g, x + i, y + hh - 11, i % 2 ? 5 : 2); }
      word(g, String(q.i + 1), V ? 13 : 22, y + (V ? 14 : 13), V ? 12 : 16, 14, 5, prog(t, q.t + 0.5, q.t + 1));
    },
  };
  const ringPin = (c, [x, y], t, a) => { c.save(); for (let k = 0; k < 2; k++) { const p = (t * 0.6 + k * 0.5) % 1; c.globalAlpha = a * (1 - p) * 0.8; c.strokeStyle = "#c22f34"; c.lineWidth = 6; c.beginPath(); c.arc(x, y, 12 + p * 64, 0, TAU); c.stroke(); } c.globalAlpha = a; c.fillStyle = "#c22f34"; c.strokeStyle = "#fffaf0"; c.lineWidth = 5; c.beginPath(); c.arc(x, y, 16, 0, TAU); c.fill(); c.stroke(); c.restore(); };

  /* ================= the running order ================= */
  const SQ = [];
  const push = (t, kind, o = {}) => SQ.push({ t, kind, ...o });
  const PAGE = { together: "pair", missing: "pair", again: "pair", van: "van", door: "van", found: "van", days: "days", route: "route", michigan: "michigan", money: "money", word: "word" };
  const caps = [], sides = [];
  const runLines = (lines, end, at = {}, punch = new Set()) => lines.forEach((l, k) => {
    const nx = lines[k + 1], b = nx ? nx.start - 0.12 : end, t = l.start - 0.42;
    if (punch.has(l.id)) { push(t, "plain"); return bigLine(l, t + 0.3, b); }
    const it = at[l.id];
    if (it && PAGE[it.icon]) {
      push(t, PAGE[it.icon], { mark: it.icon, it, l });
      if (it.body) label(it.icon === "word" || it.icon === "money" ? { title: it.body } : it, l, t + 1.0, b, PAGE[it.icon] !== "pair");
    } else {
      const ss = K.lineSlots(l.id).filter((s) => IMG[s]);
      const m = Math.min(ss.length, Math.max(1, Math.floor((l.end - l.start) / 1.6)));
      for (let q = 0; q < m; q++) push(q ? l.start + (q * (l.end - l.start)) / m : t, "photo", { slot: ss[q], l, bare: !it });
      if (it) label(it, l, (m > 1 ? l.start + ((m - 1) * (l.end - l.start)) / m : t) + 0.95, b, false, !V && ss.length && IMG[ss[m - 1]]);
    }
    caps.push({ l, b: nx ? b - 0.12 : b });
  });

  /* ================= words ================= */
  const vis = (el, a, b) => { set(el, { visibility: "hidden" }, 0); set(el, { visibility: "visible" }, Math.max(0, a)); set(el, { visibility: "hidden" }, b); };
  const fits = [];
  const out = (el, b, d = 0.2) => anim(el, [{ opacity: 1 }, { opacity: 0 }], b - d, d, { ease: "linear", fill: "forwards" });
  const speak = (spans, toks, pre) => spans.forEach((sp, k) => {
    const tk = toks[k];
    anim(sp, [{ opacity: pre, translate: "0 .1em" }, { opacity: 1, translate: "0 0" }], tk.s - 0.08, 0.22, { ease: "out" });
    if (tk.em) anim(sp, [{ backgroundSize: "0% .2em" }, { backgroundSize: "100% .2em" }], tk.s, Math.max(0.3, tk.e - tk.s), { ease: "out" });
  });
  function drawCaption({ l, b }) {
    const a = l.start - 0.25;
    const el = h("div", "cap", txt), tx = h("div", "cap-t", el);
    speak(tokens(tx, l, "cw"), l.tokens, 0.26);
    vis(el, a, b + 0.02);
    anim(tx, [{ opacity: 0 }, { opacity: 1 }], a, 0.18);
    out(tx, b);
    fits.push([tx, V ? { min: 56, max: 92, maxW: 950, maxH: 350 } : { min: 44, max: 72, maxW: 1402, maxH: 182 }]);
  }
  function bigLine(l, a, b) {
    const el = h("div", "big", txt), tx = h("div", "big-t", el);
    speak(tokens(tx, l, "cw"), l.tokens, 0.16);
    vis(el, a, b + 0.05);
    anim(tx, [{ opacity: 0 }, { opacity: 1 }], a, 0.35);
    out(tx, b);
    fits.push([tx, { min: 56, max: V ? 122 : 118, maxW: V ? 900 : 1500, maxH: V ? 860 : 560 }]);
    cue(a, "chime", 0.2);
  }
  /** a woven label sewn on */
  function label(it, l, a, b, mid, pic) {
    const el = h("div", `lab${mid ? " lab-mid" : ""}`, txt, `<b>${esc(it.title)}</b>${it.body ? `<span>${esc(it.body)}</span>` : ""}`);
    if (pic) sides.push([el, pic]);
    vis(el, a, b);
    anim(el, [{ opacity: 0, translate: mid ? "0 40px" : "60px 0" }, { opacity: 1, translate: "0 0" }], a, 0.45, { ease: "springSoft" });
    out(el, b - 0.05, 0.16);
  }

  /* ---------- hook, ident, intro ---------- */
  runLines(HK.lines, HK.end - 0.05);
  SQ[0].t = -2;
  if (!V) {
    const b0 = HK.end - 0.12, L1 = IT.lines[0];
    push(b0, "pair", { mark: "together", l: L1 });
    const nm = h("div", "nm", txt, `<b>${esc(B.channel)}</b><span>${esc(SERIES)}</span>`);
    vis(nm, b0 + 0.5, L1.end + 0.05);
    anim(nm, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], b0 + 0.55, 0.5);
    out(nm, L1.end + 0.02);
    cue(b0 + 0.3, "chime", 0.4);
    caps.push({ l: L1, b: IT.lines[1] ? IT.lines[1].start - 0.24 : IT.end });
    runLines([...IT.lines.slice(1), ...WS.lines, ...PR.lines, ...BD.lines], SEC[0].S);
  }
  SEC.forEach((x) => {
    push(x.S - 0.1, "chap", { i: x.i });
    const el = h("div", "ch", txt), tx = h("div", "ch-t", el);
    let skip = x.tl.tokens.findIndex((t) => /[:.]$/.test(t.w));
    if (skip > 2) skip = -1;
    const toks = x.tl.tokens.slice(skip + 1).map((t, k) => (k ? t : { ...t, w: t.w.charAt(0).toUpperCase() + t.w.slice(1) }));
    speak(tokens(tx, { ...x.tl, tokens: toks }, "ew"), toks, 0.2);
    vis(el, x.S + 0.35, x.in0 + 0.2);
    anim(el, [{ opacity: 0 }, { opacity: 1 }], x.S + 0.35, 0.3);
    out(el, x.in0 + 0.16, 0.22);
    fits.push([tx, { min: 56, max: V ? 116 : 124, maxW: V ? 830 : 1010, maxH: V ? 330 : 270 }]);
    runLines(x.body, x.E - 0.05, x.at, x.punch);
  });
  if (RC) runLines(RC.lines, OU.start - 0.1);
  const last = OU.lines[OU.lines.length - 1];
  const ctaAt = last.start - 0.35;
  const fin = OU.lines.slice(0, -1);
  if (V) runLines(fin, last.start - 0.12);
  else fin.forEach((l, k) => { if (K.lineSlots(l.id).length) return runLines([l], fin[k + 1] ? fin[k + 1].start - 0.12 : last.start - 0.15); const b = fin[k + 1] ? fin[k + 1].start - 0.12 : last.start - 0.15; push(l.start - 0.42, "plain"); bigLine(l, l.start - 0.1, b); });
  { const s = K.lineSlots(last.id)[0]; if (s != null && IMG[s]) push(ctaAt, "photo", { slot: s }); else push(ctaAt, "pair", { mark: "together", l: last }); }
  caps.push({ l: last, b: total + 1 });
  const ctaW = h("div", "kn-cta", stage);
  const cta = K.cta(ctaW);
  const full = V ? last.tokens.findIndex((t) => /^full/i.test(t.w)) : -1;
  if (full >= 0) {
    const f = h("div", "cta-full", null, `<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg><span>${tr("Watch full video")}</span>`);
    cta.el.prepend(f);
    cta.el.classList.add("has-full");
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
    if (p && p.kind === q.kind && q.kind !== "photo" && q.kind !== "chap") { if (q.mark) p.marks.push(q); return; }
    if (p && q.kind === "photo" && p.slot === q.slot) return;
    q.marks = q.mark ? [{ ...q }] : [];
    RUN.push(q);
  });
  const PIC = {};
  await Promise.all([...new Set(RUN.filter((q) => q.kind === "photo").map((q) => q.slot))].map((s) => new Promise((ok) => { const im = new Image(); im.onload = () => { PIC[s] = im; ok(); }; im.onerror = ok; im.src = IMG[s].src; })));
  const PH = V ? 1230 : 960; // a picture's own height; below it there is only wool
  const M0 = V ? 57 : 38, M1 = V ? 73 : 53; // rows where it turns into stitches, and then into plain cream
  /** the picture's place on screen: across the whole width, or (tall pictures) on the right, melting into the wool on its left */
  function place(im) {
    const ar = im.width / im.height;
    if (ar < 1.7 && (!V || ar > 1.05)) { // a close picture stays whole: nothing of a face may sink into the wool
      if (V) { const w = W * 1.02, hh = w / ar; return { x: (W - w) / 2, w, h: hh, y: 1150 - hh, top: true, late: true }; }
      const w = clamp(748 * ar, 800, 1300), hh = w / ar; return { x: W - w, w, h: hh, y: Math.min(0, (748 - hh) * 0.3), side: true, late: true };
    }
    const s = Math.max(W / im.width, PH / im.height), w = im.width * s, hh = im.height * s;
    return { x: (W - w) / 2, y: (PH - hh) * (hh > PH * 1.15 ? 0.2 : 0.35), w, h: hh };
  }
  const made = new Map();
  /** stitched versions of a picture: k = all stitches, m = only the melting part */
  function woolOf(s) {
    if (made.has(s)) { const v = made.get(s); made.delete(s); made.set(s, v); return v; }
    const im = PIC[s], P = place(im);
    const [, g] = off(COLS, ROWS + 1, true);
    g.fillStyle = PAL[0]; g.fillRect(0, 0, COLS, ROWS + 1);
    g.imageSmoothingQuality = "high";
    g.drawImage(im, P.x / CW, P.y / CH, P.w / CW, P.h / CH);
    const d = g.getImageData(0, 0, COLS, ROWS + 1).data;
    const x0 = P.x / CW;
    const m0 = P.late ? (V ? 61 : 43) : M0, m1 = P.late ? (V ? 71 : 53) : M1, y0 = P.y / CH;
    const melt = (c, r) => { const b = clamp((r - m0) / (m1 - m0), 0, 1); const l = P.side ? clamp(1 - (c - x0) / 16, 0, 1) : 0; const u = P.top ? clamp(1 - (r - y0) / 12, 0, 1) : 0; return Math.max(b, l, u); };
    const col = (c, r) => { const i = (r * COLS + c) * 4, m = melt(c, r), z = smooth(clamp((m - 0.34) / 0.6 + (noise(c, r) - 0.5) * 0.34, 0, 1)); return [0, 1, 2].map((k) => lerp(d[i + k], RGB[0][k], z)); };
    const a = (c, r) => { const m = melt(c, r); return m <= 0 ? 0 : m > 0.36 ? 255 : Math.round(255 * smooth(clamp(m / 0.3 + (noise(c + 3, r) - 0.62) * 0.9, 0, 1))); };
    const v = { k: knit((c, r) => [...col(c, r), 255], calm), m: knit((c, r) => { const q = a(c, r); return q ? [...col(c, r), q] : null; }, calm), P, im };
    made.set(s, v);
    if (made.size > 4) made.delete(made.keys().next().value);
    return v;
  }
  const [fabC, fabG] = off(W, H);
  let fabKey = null;
  const paint = {
    photo(c, t, q) {
      if (!PIC[q.slot]) { c.drawImage(PLAIN, 0, 0); return; }
      const v = woolOf(q.slot), P = v.P, p = clamp((t - q.t) / (q.t1 + 1.2 - q.t), 0, 1), z = q.zoomOut ? lerp(1.075, 1, p) : lerp(1, 1.075, p);
      if (P.side || P.top) c.drawImage(PLAIN, 0, 0);
      c.save();
      c.translate(P.side ? W : W / 2, PH * 0.36); c.scale(z, z); c.translate(-(P.side ? W : W / 2), -PH * 0.36);
      c.drawImage(v.im, P.x, P.y, P.w, P.h);
      c.restore();
      if (P.side) { c.save(); c.beginPath(); c.rect(0, 0, P.x + CW, H); c.clip(); c.drawImage(PLAIN, 0, 0); c.restore(); }
      if (P.top) { c.save(); c.beginPath(); c.rect(0, 0, W, Math.max(0, P.y + CH * 2)); c.clip(); c.drawImage(PLAIN, 0, 0); c.restore(); }
      if (P.late) { c.save(); c.beginPath(); c.rect(0, (V ? 71 : 53) * CH, W, H); c.clip(); c.drawImage(PLAIN, 0, 0); c.restore(); }
      c.drawImage(v.m, 0, 0);
      if (P.side && q.bare && !V) { // the empty wool beside a picture says the word that matters
        const tk = q.l.tokens.filter((z) => z.em && z.s > q.t - 0.1 && z.s < q.t1 - 0.2)[0];
        if (tk && t > tk.s - 0.15) {
          const j = q.l.tokens.indexOf(tk), nx = q.l.tokens[j + 1];
          const w = (tk.w + (nx && nx.em && !/[.,?!]$/.test(tk.w) ? " " + nx.w : "")).replace(/[^\p{L}\d' ]/gu, "").toUpperCase(), free = Math.floor(P.x / CW) - 5, L = letters(w, 15, free), pp = prog(t, tk.s - 0.15, tk.s + 0.5);
          if (L.h >= 7) for (const [x, y] of L.cells) if ((15 - y) / 15 + (x / L.w) * 0.12 <= pp * 1.14) stitch(c, 2, Math.round(free / 2 + 4 - L.w / 2) + x, 24 + y - Math.round(L.y0 / 2));
        }
      }
    },
    scene(c, t, q) {
      const g = new Uint8Array(COLS * ROWS);
      const over = SCENES[q.kind](g, t, q);
      fabG.drawImage(PLAIN, 0, 0);
      for (let r = 0; r < ROWS; r++) for (let k = 0; k < COLS; k++) { const v = g[r * COLS + k]; if (v) stitch(fabG, v, k, r); }
      c.drawImage(fabC, 0, 0);
      if (typeof over === "function") over(c);
    },
  };
  const draw = (c, t, q) => (q.kind === "photo" ? paint.photo : paint.scene)(c, t, q);
  // how the next page is knitted in: a needle row by row, a wave from the side, or out from the middle
  const field = {
    up: (c, r) => (ROWS - r) / ROWS + ((r % 2 ? c : COLS - c) / COLS) * 0.02,
    left: (c, r) => (c / COLS) * 0.86 + noise(c, r) * 0.14,
    right: (c, r) => (1 - c / COLS) * 0.86 + noise(c, r) * 0.14,
    spot: (c, r) => Math.min(1, Math.hypot((c - COLS / 2) / COLS, ((r - ROWS * 0.34) / ROWS) * (V ? 1.5 : 0.75)) / 0.72) * 0.86 + noise(c, r) * 0.14,
  };
  const TH = {};
  for (const k in field) { TH[k] = new Float32Array(COLS * ROWS); for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) TH[k][r * COLS + c] = field[k](c, r); }
  RUN.forEach((q, k) => {
    q.t1 = RUN[k + 1] ? RUN[k + 1].t : total + 5;
    q.zoomOut = k % 2;
    const pv = RUN[k - 1];
    q.way = !pv ? null : q.kind === "photo" && pv.kind === "photo" ? ["left", "spot", "right"][k % 3] : "up";
    q.d = Math.min(q.way === "up" ? 1.15 : 1.25, Math.max(0.7, (q.t1 - q.t) * 0.9));
    if (k) cue(q.t, "whoosh", 0.1);
  });
  const [mA, gA] = off(COLS, ROWS), [mB, gB] = off(COLS, ROWS);
  const dA = gA.createImageData(COLS, ROWS), dB = gB.createImageData(COLS, ROWS);
  const [o1, g1] = off(W, H), [o2, g2] = off(W, H);
  const masked = (g, o, fill, m, soft) => { g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H); fill(g); g.globalCompositeOperation = "destination-in"; g.imageSmoothingEnabled = soft; g.drawImage(m, 0, 0, W, ROWS * CH); g.globalCompositeOperation = "source-over"; g.imageSmoothingEnabled = true; cx.drawImage(o, 0, 0); };
  function needle(y) {
    cx.save(); cx.translate(W / 2, y); cx.rotate(-0.012);
    const x0 = -W / 2 - 60, x1 = W / 2 + 60;
    cx.fillStyle = "rgba(60,25,14,.30)"; cx.fillRect(x0, 9, x1 - x0, 13);
    const g = cx.createLinearGradient(0, -10, 0, 10); g.addColorStop(0, "#f0c892"); g.addColorStop(0.45, "#cf9455"); g.addColorStop(1, "#8a5528"); cx.fillStyle = g; cx.fillRect(x0, -10, x1 - x0, 20);
    cx.lineWidth = 7; cx.strokeStyle = "rgba(243,230,207,.95)"; for (let x = -W / 2 + CW / 2; x < W / 2; x += CW) { cx.beginPath(); cx.ellipse(x, 0, 3.2, 13, 0.25, -2.2, 1.3); cx.stroke(); }
    cx.restore();
  }
  function frame(t) {
    let k = RUN.length - 1;
    while (k > 0 && RUN[k].t > t) k--;
    const q = RUN[k], pv = RUN[k - 1];
    const p = pv ? (t - q.t) / q.d : 1;
    if (p >= 1 || !pv) return draw(cx, t, q);
    draw(cx, t, pv);
    const e = q.way === "up" ? smooth(p) : easeInOut(p), isP = q.kind === "photo" && PIC[q.slot];
    const band = isP ? 0.3 : 0.02, f = e * (1 + band + 0.04), th = TH[q.way];
    for (let i = 0; i < th.length; i++) { dA.data[i * 4 + 3] = clamp((f - th[i]) * 60, 0, 1) * 255; dB.data[i * 4 + 3] = smooth(clamp((f - band * 0.45 - th[i]) / (band * 0.55), 0, 1)) * 255; }
    gA.putImageData(dA, 0, 0);
    if (isP) {
      gB.putImageData(dB, 0, 0);
      masked(g1, o1, (g) => g.drawImage(woolOf(q.slot).k, 0, 0), mA, false);
      masked(g2, o2, (g) => draw(g, t, q), mB, true);
    } else masked(g1, o1, (g) => draw(g, t, q), mA, false);
    if (q.way === "up") needle(lerp(H + 40, -60, clamp(f, 0, 1)));
  }
  /* the hem: paws and hearts are knitted in as the film goes on */
  const HEM = V ? 109 : 70;
  function hem(t) {
    const done = (t / total) * (COLS + 8);
    for (let c = 0; c < COLS; c++) {
      const on = c < done, k = Math.floor(c / 9), i = (c % 9) - 1, a = ART[["paw", "heart", "tree"][k % 3]];
      for (let r = 0; r < a.length; r++) if (a[r][i] === "#") stitch(cx, on ? [2, 2, 4][k % 3] : 1, c, HEM + r);
    }
  }

  /* ================= Pip: the channel's own mascot, always the original ================= */
  const host = K.mascot(stage, { size: 300 });
  host.el.classList.add("kn-host");
  const HX = V ? 944 : 142, HY = V ? 1624 : 850, HS = V ? 0.7 : 0.6;
  let was = null;
  const go = (t, x, y, k) => { if (was) host.place(t, 0.2, ...was, 0.001); if (k) host.place(t + 0.21, 0.001, x, y, 0.001).place(t + 0.23, 0.5, x, y, k, "springSoft"); was = [x, y]; };
  host.place(-0.02, 0.001, HX, HY, HS);
  was = [HX, HY];
  if (!V) host.hop(IT.lines[0].start + 0.6).morph(WS.start, "search").morph(PR.start - 0.1, "check").morph(BD.start, "owl");
  const ST = V ? [800, 610, 0.66] : [1640, 452, 0.7];
  let away = false;
  SEC.forEach((x) => {
    go(x.S + 0.35, ...ST); host.hop(x.tl.start + 0.5);
    // the reunion belongs to the two of them: Pip leaves the screen
    away = x.body.some((l) => x.at[l.id] && x.at[l.id].icon === "again");
    go(x.in0 - 0.32, HX, HY, away ? 0 : HS);
    if (away) return;
    const l = x.body.find((q) => x.punch.has(q.id)) || x.body[x.body.length - 1];
    const ic = x.body.map((q) => x.at[q.id] && x.at[q.id].icon);
    if (l) host.react(l.start + 0.7, ic.includes("missing") ? "sad" : ic.includes("found") ? "love" : ic.includes("money") ? "wow" : "hmm", { hold: 1.5 });
  });
  if (away) go((RC || OU).start - 0.2, HX, HY, HS);
  host.react(last.start + 0.4, "love", { hold: 1.6 });

  /* ================= measure and run ================= */
  caps.forEach(drawCaption);
  sides.forEach(([el, pic]) => { const s = Object.keys(IMG).find((k) => IMG[k] === pic), im = PIC[s]; if (im && place(im).side) { el.classList.add("lab-side"); el.style.maxWidth = `${Math.max(420, place(im).x - 60)}px`; } });
  await K.ready();
  await E.frame();
  fits.forEach(([el, o]) => K.fit(el, o));
  hook((t) => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; frame(t); hem(t); });
  K.ctaBursts(cta, ctaW);
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
