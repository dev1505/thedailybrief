/* Lifeline: the film floats in warm fluid and one living cord runs through all of it. The words stand on the left under Pip;
   pictures and video clips spread out of the fluid on the right and dissolve back into it. The cord draws the machine, the
   clock, the chart of days; along the bottom it fills with blood cells as the film goes on.
   Script items ("> title | body | scene"): tag (words on a picture) · map · machine / pump / lungs / kidney / blood (one
   drawing, the named part lights up) · needs · clock · hours · implant · odds · scale (days, true to scale) · word.
   One engine for 16:9 and 9:16 (V). Every frame is a pure function of t. Map outline: Natural Earth (public domain). */
const SPAIN = [[-1.79,43.41,-1.79,43.37,-1.75,43.32,-1.71,43.31,-1.63,43.28,-1.56,43.28,-1.47,43.27,-1.41,43.24,-1.41,43.2,-1.42,43.15,-1.46,43.1,-1.48,43.07,-1.46,43.05,-1.43,43.04,-1.39,43.03,-1.37,43.04,-1.35,43.06,-1.32,43.1,-1.3,43.1,-1.3,43.08,-1.29,43.06,-1.18,43.02,-0.93,42.95,-0.84,42.95,-0.76,42.94,-0.74,42.91,-0.59,42.8,-0.55,42.8,-0.48,42.8,-0.4,42.81,-0.34,42.83,-0.3,42.83,-0.26,42.8,-0.21,42.79,-0.14,42.75,-0.08,42.7,-0.04,42.69,0.2,42.72,0.26,42.69,0.31,42.69,0.38,42.7,0.52,42.69,0.63,42.69,0.64,42.7,0.65,42.8,0.67,42.84,0.7,42.85,0.76,42.84,1.01,42.78,1.11,42.74,1.21,42.71,1.29,42.71,1.35,42.69,1.43,42.6,1.41,42.55,1.42,42.53,1.43,42.5,1.43,42.46,1.45,42.44,1.49,42.43,1.53,42.44,1.59,42.46,1.68,42.5,1.71,42.5,1.86,42.46,1.93,42.43,1.95,42.39,1.99,42.36,2.03,42.35,2.1,42.39,2.2,42.42,2.37,42.39,2.57,42.35,2.65,42.34,2.65,42.36,2.67,42.39,2.7,42.41,2.75,42.41,2.82,42.43,2.89,42.46,2.97,42.47,3.05,42.45,3.15,42.43,3.21,42.43,3.24,42.37,3.29,42.34,3.31,42.29,3.22,42.26,3.17,42.26,3.15,42.16,3.18,42.14,3.22,42.11,3.24,42.08,3.25,41.94,3.15,41.86,3.0,41.77,2.31,41.47,2.15,41.32,2.08,41.29,1.57,41.2,1.21,41.1,1.03,41.06,0.82,40.89,0.71,40.82,0.8,40.8,0.89,40.72,0.86,40.69,0.72,40.63,0.66,40.61,0.63,40.62,0.6,40.61,0.36,40.32,0.16,40.11,0.04,40.01,-0.08,39.88,-0.33,39.52,-0.33,39.42,-0.2,39.06,-0.13,38.97,-0.03,38.89,0.15,38.82,0.2,38.76,0.14,38.7,-0.05,38.59,-0.38,38.44,-0.52,38.32,-0.55,38.2,-0.65,38.15,-0.68,37.99,-0.74,37.89,-0.75,37.85,-0.81,37.77,-0.82,37.71,-0.72,37.63,-0.77,37.6,-0.82,37.58,-0.94,37.57,-1.33,37.56,-1.64,37.39,-1.8,37.23,-1.94,36.95,-2.11,36.78,-2.19,36.75,-2.31,36.82,-2.45,36.83,-2.6,36.81,-2.67,36.75,-2.79,36.71,-2.9,36.74,-3.15,36.76,-3.26,36.76,-3.43,36.71,-3.58,36.74,-3.83,36.76,-4.37,36.72,-4.43,36.7,-4.5,36.63,-4.67,36.51,-4.94,36.5,-5.17,36.42,-5.23,36.37,-5.33,36.24,-5.36,36.13,-5.38,36.13,-5.41,36.16,-5.44,36.15,-5.46,36.07,-5.55,36.04,-5.63,36.03,-5.81,36.09,-5.96,36.18,-6.04,36.19,-6.17,36.33,-6.23,36.43,-6.27,36.53,-6.26,36.56,-6.27,36.6,-6.38,36.64,-6.41,36.73,-6.33,36.85,-6.26,36.9,-6.22,36.91,-6.32,36.91,-6.4,36.83,-6.49,36.95,-6.88,37.19,-6.86,37.25,-6.86,37.28,-6.93,37.21,-6.97,37.2,-7.17,37.21,-7.41,37.18,-7.47,37.43,-7.5,37.52,-7.5,37.59,-7.44,37.73,-7.38,37.79,-7.29,37.91,-7.19,38.01,-7.07,38.03,-7.02,38.04,-6.98,38.12,-6.96,38.19,-6.97,38.19,-7.11,38.18,-7.34,38.46,-7.34,38.5,-7.31,38.57,-7.29,38.65,-7.28,38.71,-7.22,38.77,-7.13,38.83,-7.05,38.91,-7.01,38.99,-7.0,39.06,-7.04,39.11,-7.17,39.14,-7.31,39.34,-7.34,39.47,-7.36,39.48,-7.45,39.54,-7.52,39.64,-7.54,39.66,-7.45,39.68,-7.12,39.68,-7.05,39.71,-7.04,39.71,-6.98,39.8,-6.91,39.94,-6.9,40.02,-6.92,40.06,-7.03,40.14,-7.03,40.17,-7.01,40.21,-6.95,40.25,-6.86,40.3,-6.81,40.34,-6.82,40.38,-6.85,40.41,-6.85,40.44,-6.84,40.48,-6.83,40.62,-6.82,40.65,-6.84,40.78,-6.86,40.88,-6.93,41.01,-6.92,41.04,-6.88,41.06,-6.78,41.11,-6.69,41.21,-6.57,41.3,-6.4,41.38,-6.29,41.46,-6.24,41.52,-6.21,41.53,-6.22,41.56,-6.24,41.6,-6.31,41.64,-6.39,41.67,-6.48,41.66,-6.54,41.67,-6.56,41.7,-6.55,41.79,-6.56,41.87,-6.58,41.91,-6.62,41.94,-6.7,41.93,-6.78,41.96,-6.83,41.96,-6.87,41.95,-7.03,41.95,-7.1,41.96,-7.15,41.98,-7.18,41.97,-7.2,41.96,-7.2,41.93,-7.21,41.9,-7.27,41.86,-7.4,41.83,-7.51,41.84,-7.61,41.86,-7.64,41.87,-7.69,41.89,-7.9,41.87,-7.92,41.88,-7.99,41.85,-8.09,41.81,-8.15,41.81,-8.17,41.82,-8.18,41.84,-8.22,41.9,-8.21,41.93,-8.13,42.02,-8.14,42.04,-8.17,42.07,-8.2,42.11,-8.21,42.13,-8.27,42.14,-8.32,42.12,-8.54,42.07,-8.59,42.05,-8.68,42.01,-8.78,41.94,-8.85,41.93,-8.88,41.95,-8.89,42.11,-8.77,42.21,-8.69,42.27,-8.73,42.29,-8.82,42.29,-8.81,42.33,-8.77,42.36,-8.73,42.41,-8.78,42.43,-8.81,42.47,-8.81,42.56,-8.8,42.6,-8.81,42.64,-8.99,42.59,-9.03,42.59,-9.04,42.66,-8.94,42.77,-8.93,42.8,-9.04,42.81,-9.13,42.87,-9.18,42.91,-9.24,42.98,-9.24,43.04,-9.18,43.17,-9.1,43.21,-9.02,43.24,-8.87,43.33,-8.67,43.32,-8.54,43.34,-8.42,43.39,-8.36,43.4,-8.25,43.44,-8.25,43.5,-8.29,43.54,-8.26,43.58,-8.14,43.63,-8.0,43.69,-7.85,43.71,-7.7,43.76,-7.59,43.73,-7.5,43.74,-7.4,43.7,-7.26,43.59,-7.06,43.55,-6.9,43.59,-6.62,43.59,-6.48,43.58,-6.22,43.6,-6.08,43.59,-5.85,43.65,-5.67,43.58,-5.32,43.55,-5.11,43.5,-4.52,43.42,-4.31,43.41,-4.02,43.46,-3.89,43.5,-3.77,43.48,-3.6,43.52,-3.52,43.51,-3.42,43.45,-3.05,43.37,-2.95,43.44,-2.88,43.45,-2.61,43.41,-2.34,43.33,-2.2,43.32,-1.99,43.35,-1.83,43.4,-1.79,43.41],[3.15,39.79,3.24,39.76,3.34,39.79,3.4,39.78,3.45,39.76,3.46,39.7,3.41,39.63,3.35,39.56,3.29,39.48,3.24,39.39,3.15,39.33,3.07,39.3,2.9,39.37,2.8,39.39,2.77,39.41,2.75,39.51,2.7,39.54,2.63,39.56,2.58,39.53,2.5,39.48,2.46,39.53,2.39,39.54,2.37,39.57,2.37,39.61,2.78,39.85,2.9,39.91,3.16,39.97,3.2,39.96,3.16,39.92,3.17,39.91,3.2,39.89,3.19,39.86,3.16,39.84,3.15,39.79],[1.45,38.92,1.41,38.86,1.26,38.88,1.22,38.9,1.26,38.97,1.3,38.98,1.3,39.03,1.35,39.08,1.56,39.12,1.61,39.09,1.62,39.04,1.49,38.93,1.45,38.92],[4.29,39.84,4.28,39.83,3.97,39.95,3.87,39.96,3.84,39.98,3.85,40.04,3.85,40.06,4.06,40.08,4.23,40.03,4.32,39.92,4.32,39.9,4.29,39.84]];
(async () => {
  const { anim, set, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, total, h, esc, tr, tokens, IMG } = K;
  const V = !!K.VERTICAL;
  const W = V ? 1080 : 1920, H = V ? 1920 : 1080, TAU = Math.PI * 2;
  const stage = K.$("#stage");
  document.body.classList.add(V ? "li-v" : "li-h");
  const SERIES = B.series || "The Edge of Possible";
  const smooth = (p) => p * p * (3 - 2 * p);
  await Promise.all(["800 40px Unbounded", "700 30px Figtree", "900 30px Figtree", "600 30px Figtree"].map((f) => document.fonts.load(f, "Aa8").catch(() => null)));
  const BLUSH = "#fde8e0", INK = "#4a0f27", RED = "#d92f45", DEEP = "#8e1734", TEAL = "#0f7f86", STEEL = "#c9d3da", FLESH = "#f08a86";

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
  const off = (w, hh) => { const c = document.createElement("canvas"); c.width = w; c.height = hh; return [c, c.getContext("2d")]; };
  const cv = h("canvas", "li-cv qa-skip", stage); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d");
  const txt = h("div", "li-txt", stage);
  h("div", "li-id", stage, `<i></i><b>${esc(B.channel)}</b><span>${esc(SERIES)}</span>`);

  /* ================= the fluid ================= */
  const [FLUID] = (() => {
    const [c, g] = off(W, H);
    g.fillStyle = BLUSH; g.fillRect(0, 0, W, H);
    for (const [x, y, r, col] of [[0.98, 0.1, 0.75, "rgba(255,176,160,.55)"], [0.75, 0.95, 0.6, "rgba(244,150,150,.38)"], [0.02, 0.98, 0.5, "rgba(255,205,170,.55)"]]) { const q = g.createRadialGradient(W * x, H * y, 0, W * x, H * y, r * Math.max(W, H) * 0.72); q.addColorStop(0, col); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, W, H); }
    return [c];
  })();
  const DROPS = (() => { const r = rand(17), a = []; for (let i = 0; i < 26; i++) a.push([r() * W, r() * H, 8 + r() * r() * 70, r() * TAU, 5 + r() * 12]); return a; })();
  const fluid = (c, t) => {
    c.drawImage(FLUID, 0, 0);
    for (const [x, y, s, ph, v] of DROPS) { const yy = (((y - t * v) % (H + 160)) + H + 160) % (H + 160) - 80, xx = x + Math.sin(t * 0.4 + ph) * 22; c.fillStyle = "rgba(255,255,255,.26)"; c.beginPath(); c.arc(xx, yy, s, 0, TAU); c.fill(); c.fillStyle = "rgba(255,255,255,.4)"; c.beginPath(); c.arc(xx - s * 0.3, yy - s * 0.35, s * 0.2, 0, TAU); c.fill(); }
  };

  /* ================= drawing helpers ================= */
  const say = (c, s, x, y, z, o = {}) => { c.save(); c.globalAlpha *= o.a ?? 1; const f = o.f || "Unbounded"; const font = (q) => `${o.w || (f === "Figtree" ? 700 : 800)} ${q}px ${f}`; c.font = font(z); c.letterSpacing = f === "Unbounded" ? `${-z * 0.03}px` : "0px"; c.textAlign = o.al || "center"; if (o.max) { const m = c.measureText(s).width; if (m > o.max) c.font = font((z * o.max) / m); } c.fillStyle = o.col || INK; c.fillText(s, x, y); c.restore(); };
  /** a smooth path through points, as many small steps */
  const curve = (P, closed) => { const o = [], n = P.length, g = (i) => (closed ? P[(i + n) % n] : P[clamp(i, 0, n - 1)]); for (let i = 0; i < (closed ? n : n - 1); i++) { const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; for (let k = 0; k < 16; k++) { const u = k / 16, u2 = u * u, u3 = u2 * u; o.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u3))); } } o.push(closed ? P[0] : P[n - 1]); return o; };
  /** the cord: a glossy living tube; p draws it from its start; cells drift along inside */
  function cord(c, Q, w, p, t, o = {}) {
    const n = Math.floor((Q.length - 1) * clamp(p, 0, 1)); if (n < 1) return Q[0];
    const trace = (dy) => { c.beginPath(); for (let i = 0; i <= n; i++) c[i ? "lineTo" : "moveTo"](Q[i][0], Q[i][1] + dy); c.stroke(); };
    const [a, b, d] = o.pale ? ["#eec5bd", "#f7d9d2", "rgba(255,255,255,.5)"] : o.blue ? ["#7d4a78", "#a2679a", "rgba(255,235,255,.42)"] : ["#a81c37", RED, "rgba(255,214,208,.62)"];
    c.save(); c.lineCap = "round"; c.lineJoin = "round";
    c.strokeStyle = "rgba(120,20,50,.16)"; c.lineWidth = w; trace(w * 0.42);
    c.strokeStyle = a; c.lineWidth = w; trace(0); c.strokeStyle = b; c.lineWidth = w * 0.74; trace(-w * 0.06); c.strokeStyle = d; c.lineWidth = w * 0.16; trace(-w * 0.24);
    if (!o.pale) { let L = 0; const step = w * 2.1, sh = (t * (o.v || 90)) % step; let nx = sh; c.fillStyle = "rgba(255,190,180,.75)"; for (let i = 1; i <= n; i++) { const dx = Q[i][0] - Q[i - 1][0], dy = Q[i][1] - Q[i - 1][1], s = Math.hypot(dx, dy); while (L + s >= nx) { const u = (nx - L) / s; c.save(); c.translate(Q[i - 1][0] + dx * u, Q[i - 1][1] + dy * u); c.rotate(Math.atan2(dy, dx)); c.beginPath(); c.ellipse(0, w * 0.06, w * 0.27, w * 0.17, 0, 0, TAU); c.fill(); c.restore(); nx += step; } L += s; } }
    c.restore();
    return Q[n];
  }
  const ball = (c, x, y, r, a, b) => { const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.08, x, y, r); g.addColorStop(0, "#fff"); g.addColorStop(0.3, a); g.addColorStop(1, b); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const box = (c, x, y, w, hh, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, hh, r); c.fill(); };
  const beat = (t) => { const p = (t * 1.1) % 1; return Math.exp(-p * 9) + 0.6 * Math.exp(-Math.max(0, p - 0.2) * 9) * (p > 0.2 ? 1 : 0); };
  /** a womb, simple and friendly; s is half its width */
  function womb(c, x, y, s, t, glow = 0) {
    const k = 1 + 0.012 * Math.sin(t * 1.6);
    c.save(); c.translate(x, y); c.scale(k, k);
    c.strokeStyle = "#e58d8b"; c.lineWidth = s * 0.17; c.lineCap = "round"; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * s * 0.62, -s * 0.52); c.bezierCurveTo(d * s * 1.1, -s * 0.86, d * s * 1.45, -s * 0.5, d * s * 1.36, -s * 0.02); c.stroke(); ball(c, d * s * 1.28, s * 0.16, s * 0.2, "#ffd9cf", "#ee9f97"); }
    const g = c.createRadialGradient(-s * 0.25, -s * 0.45, s * 0.1, 0, 0, s * 1.3); g.addColorStop(0, "#ffc1b8"); g.addColorStop(0.6, FLESH); g.addColorStop(1, "#d9606a");
    c.fillStyle = g; c.beginPath(); c.moveTo(-s * 0.78, -s * 0.5); c.bezierCurveTo(-s * 0.6, -s * 0.98, s * 0.6, -s * 0.98, s * 0.78, -s * 0.5); c.bezierCurveTo(s * 0.86, s * 0.06, s * 0.32, s * 0.34, s * 0.3, s * 0.98); c.quadraticCurveTo(0, s * 1.14, -s * 0.3, s * 0.98); c.bezierCurveTo(-s * 0.32, s * 0.34, -s * 0.86, s * 0.06, -s * 0.78, -s * 0.5); c.fill();
    c.fillStyle = `rgba(142,23,52,${0.55 + glow * 0.2})`; c.beginPath(); c.moveTo(-s * 0.42, -s * 0.42); c.quadraticCurveTo(0, -s * 0.6, s * 0.42, -s * 0.42); c.quadraticCurveTo(s * 0.12, s * 0.1, 0, s * 0.72); c.quadraticCurveTo(-s * 0.12, s * 0.1, -s * 0.42, -s * 0.42); c.fill();
    c.restore();
  }

  /** the channel's name as a cloud of points, for its own moment after the hook (as in the grove theme) */
  const namePts = (font, size, step, cy) => {
    const [c, g] = off(10, 10); g.font = font.replace("$", size); const k = Math.min(1, 1640 / g.measureText(B.channel).width), z = size * k;
    c.width = 1720; c.height = Math.ceil(z * 1.5); g.font = font.replace("$", z); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(B.channel, 860, c.height / 2);
    const d = g.getImageData(0, 0, c.width, c.height).data, o = [], r = rand(9);
    for (let y = step / 2; y < c.height; y += step) for (let x = step / 2; x < c.width; x += step) if (d[(Math.floor(y) * c.width + Math.floor(x)) * 4 + 3] > 120) { const a = r() * TAU, q = 260 + r() * 520; o.push({ x: W / 2 - 860 + x, y: cy - c.height / 2 + y, u: x / c.width, dx: Math.cos(a) * q, dy: Math.sin(a) * q, d: (x / c.width) * 0.42 + r() * 0.12, s: r() }); }
    return o;
  };
  const NAME = V ? [] : namePts("800 $px Unbounded", 250, 12, 400);

  /* ================= scenes: drawn in a box 1000 wide around (0,0) ================= */
  const BXX = V ? 540 : 1400, BXY = V ? 690 : 505, BXS = V ? 1 : 0.98;
  const mark = (q, ...k) => (q.marks || []).find((m) => k.includes(m.mark));
  const num = (s) => parseFloat(((String(s).match(/[\d.,]*\d/) || ["0"])[0]).replace(/,/g, "")) || 0;
  const tokAt = (m, re, d) => { const k = ((m.l && m.l.tokens) || []).find((z) => re.test(z.w)); return k ? k.s - 0.08 : m.t + d; };
  const note = (c, s) => say(c, s, 0, V ? 452 : 440, 32, { f: "Figtree", w: 600, col: "#8b2440", max: 960 });
  const MACH = (() => { // the loop of blood around the machine
    return { A: curve([[-390, -250], [-392, -120], [-330, 20], [-270, 120]]), B: curve([[-190, 150], [-120, 190], [-60, 150], [-5, 120]]), C: curve([[60, 60], [70, -30], [10, -110], [-40, -170]]), D: curve([[170, -160], [260, -110], [290, -10], [270, 60]]), E: curve([[300, 200], [240, 330], [-60, 330], [-330, 300], [-452, 160], [-455, -80], [-420, -240]]) };
  })();
  const SCENES = {
    machine(c, t, q) {
      const on = (k) => { const m = mark(q, k); return m ? easeOut(prog(t, m.t + 0.25, m.t + 0.8)) : 0; };
      const cur = [...(q.marks || [])].filter((m) => m.t <= t).pop(), k = cur ? cur.mark : "machine";
      const p = prog(t, q.t + 0.4, q.t + 2.2), sp = (V ? 250 : 170);
      // the steel counter on wheels
      c.fillStyle = "rgba(120,20,50,.10)"; c.beginPath(); c.ellipse(0, 412, 470, 20, 0, 0, TAU); c.fill();
      const g = c.createLinearGradient(-400, 0, 400, 0); g.addColorStop(0, "#aebbc4"); g.addColorStop(0.35, "#eef3f5"); g.addColorStop(0.7, "#cbd6dc"); g.addColorStop(1, "#9facb6");
      box(c, -372, -6, 744, 376, 26, g); box(c, -400, -34, 800, 44, 16, "#dfe7eb"); box(c, -346, 34, 692, 308, 20, "rgba(74,15,39,.09)");
      for (const x of [-300, 300]) { c.fillStyle = "#4a3b46"; c.beginPath(); c.arc(x, 388, 24, 0, TAU); c.fill(); c.fillStyle = "#c9d3da"; c.beginPath(); c.arc(x, 388, 9, 0, TAU); c.fill(); }
      c.strokeStyle = "#9facb6"; c.lineWidth = 10; c.beginPath(); c.moveTo(-440, 0); c.lineTo(-440, -370); c.lineTo(-380, -370); c.stroke(); // the pole
      box(c, -72, -128, 300, 96, [14, 14, 48, 48], "#fff3df"); // the tub
      cord(c, MACH.A, 22, p * 3, t); cord(c, MACH.E, 22, clamp(p * 3 - 2, 0, 1), t, { blue: 1 });
      // blood bag, pump, oxygenator, womb, kidney
      const hot = (key, x, y, r) => { if (k !== key) return; const a = 0.35 + 0.25 * Math.sin(t * 5); const w = c.createRadialGradient(x, y, r * 0.5, x, y, r * 1.8); w.addColorStop(0, `rgba(255,196,84,${a + 0.3})`); w.addColorStop(1, "rgba(255,196,84,0)"); c.fillStyle = w; c.beginPath(); c.arc(x, y, r * 1.8, 0, TAU); c.fill(); };
      hot("blood", -390, -300, 90); box(c, -442, -366, 106, 138, 26, "rgba(255,255,255,.85)"); box(c, -432, -324, 86, 88, 20, RED);
      hot("pump", -230, 130, 84); ball(c, -230, 130, 72 * (1 + (k === "pump" ? 0.07 : 0.03) * beat(t)), "#ff8f8a", "#b51f3b"); c.save(); c.translate(-230, 130); c.rotate(t * 2.6); c.strokeStyle = "#fff"; c.lineWidth = 9; for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(18, -20, 6, -44); c.stroke(); } c.restore();
      cord(c, MACH.B, 22, clamp(p * 3 - 0.8, 0, 1), t);
      hot("lungs", 40, 120, 90); box(c, -30, 62, 142, 122, 24, "#0f7f86"); for (let i = 0; i < 4; i++) box(c, -14 + i * 30, 80, 18, 86, 9, "rgba(255,255,255,.75)"); for (let i = 0; i < 6; i++) { const u = (t * 0.6 + i / 6) % 1; c.fillStyle = `rgba(255,255,255,${0.9 * (1 - u)})`; c.beginPath(); c.arc(-12 + ((i * 47) % 108), 170 - u * 104, 6, 0, TAU); c.fill(); }
      cord(c, MACH.C, 22, clamp(p * 3 - 1.2, 0, 1), t); cord(c, MACH.D, 22, clamp(p * 3 - 1.6, 0, 1), t, { blue: 1 });
      hot("machine", 78, -200, 110); womb(c, 78, -190, 104, t, 1);
      hot("kidney", 282, 130, 84); c.save(); c.translate(282, 130); c.scale(0.92, 0.92); c.fillStyle = "#b8475a"; c.beginPath(); c.moveTo(-20, -88); c.bezierCurveTo(74, -112, 92, 108, -14, 88); c.bezierCurveTo(-66, 74, -10, 26, -14, 0); c.bezierCurveTo(-18, -26, -72, -66, -20, -88); c.fill(); c.fillStyle = "rgba(255,255,255,.28)"; c.beginPath(); c.ellipse(26, -36, 14, 32, 0.2, 0, TAU); c.fill(); c.restore();
      if (cur && k !== "machine" && cur.it) { const a = easeOut(prog(t, cur.t + 0.25, cur.t + 0.7)); say(c, cur.it.title, 0, -432 + 0, V ? 64 : 60, { a, col: "#c81f3c", max: 760 }); }
      note(c, "Simplified drawing, not a photo");
    },
    needs(c, t, q) {
      const m = q.marks[0], A = [[/^blood/i, "Blood", RED, -320], [/^oxygen/i, "Oxygen", TEAL, 0], [/^(waste|somewhere)/i, "Waste out", "#a2679a", 320]];
      A.forEach(([re, s, col, x], i) => { const a = easeOut(prog(t, tokAt(m, re, 0.8 + i), tokAt(m, re, 0.8 + i) + 0.5)); if (!a) return; const y = -40 + Math.sin(t * 1.4 + i) * 12, r = 132 * a; c.fillStyle = col; c.beginPath(); c.moveTo(x, y - r * 1.45); c.bezierCurveTo(x + r * 0.5, y - r * 0.7, x + r, y - r * 0.25, x + r, y + r * 0.2); c.arc(x, y + r * 0.2, r, 0, Math.PI); c.bezierCurveTo(x - r, y - r * 0.25, x - r * 0.5, y - r * 0.7, x, y - r * 1.45); c.fill(); c.fillStyle = "rgba(255,255,255,.4)"; c.beginPath(); c.ellipse(x - r * 0.45, y + r * 0.1, r * 0.14, r * 0.34, 0.3, 0, TAU); c.fill(); say(c, s, x, y + 222, 44, { a, max: 300 }); });
    },
    clock(c, t, q) {
      const m = q.marks[0], l = m.l || { start: m.t, end: m.t + 4 }, T0 = l.start, T1 = Math.max(l.start + 1.5, l.end - 0.35), p = smooth(prog(t, T0, T1)), R = 320, Q = [];
      for (let i = 0; i <= 180; i++) { const a = -Math.PI / 2 + (i / 180) * TAU; Q.push([Math.cos(a) * R, Math.sin(a) * R - 10]); }
      cord(c, Q, 44, 1, t, { pale: 1 }); cord(c, Q, 44, Math.max(0.004, p), t, { v: 140 });
      for (let i = 0; i < 24; i++) { const a = -Math.PI / 2 + (i / 24) * TAU, on = i / 24 < p; c.fillStyle = on ? DEEP : "#e3b3aa"; c.beginPath(); c.arc(Math.cos(a) * (R - 62), Math.sin(a) * (R - 62) - 10, i % 6 ? 6 : 11, 0, TAU); c.fill(); }
      say(c, String(Math.round(24 * p)), 0, 56, 230, { col: "#c81f3c" }); say(c, "hours", 0, 128, 58, { f: "Figtree", w: 800 });
    },
    hours(c, t, q) {
      q.marks.forEach((m, i) => { const n = num(m.it.title), p = easeOut(prog(t, m.t + 0.4, m.t + 1.6)), y = -150 + i * 280, L = 880 * (n / 48); if (t < m.t) return; const Q = []; for (let k = 0; k <= 80; k++) Q.push([-440 + (L * k) / 80, y + Math.sin(k / 7) * 8]); cord(c, Q, 74, p, t, { blue: i > 0 }); say(c, m.it.body, -440, y - 70, 46, { f: "Figtree", w: 800, al: "left", max: 900 }); say(c, `${Math.round(n * p)} hours`, -440, y + 126, 78, { al: "left", col: i ? "#7d4a78" : "#c81f3c" }); });
    },
    implant(c, t, q) {
      const m = q.marks[0], a = tokAt(m, /^implant/i, 1.6), p = smooth(prog(t, m.t + 0.2, a + 0.3)), z = easeOut(prog(t, a, a + 1.4));
      const top = (x) => 150 + Math.sin(x / 120) * 22 + Math.sin(x / 47 + t * 0.6) * 5 + Math.exp(-((x / 150) ** 2)) * 92 * z;
      const ex = lerp(-330, 0, p) + Math.sin(t * 1.3) * 10 * (1 - p), ey = lerp(-300, 82 + 34 * z, p), r = 122;
      c.save(); c.globalAlpha = 1;
      c.save(); c.translate(ex, ey); c.rotate(p * 1.4); c.fillStyle = "rgba(255,255,255,.75)"; c.beginPath(); c.arc(0, 0, r + 14, 0, TAU); c.fill(); for (let i = 0; i < 13; i++) { const u = (i / 13) * TAU; ball(c, Math.cos(u) * r * 0.8, Math.sin(u) * r * 0.8, 33, "#ffd7ae", "#f0a064"); } for (let i = 0; i < 6; i++) { const u = (i / 6) * TAU; ball(c, -28 + Math.cos(u) * 30, 24 + Math.sin(u) * 26, 25, "#ffb0a4", "#e2606a"); } c.restore();
      const g = c.createLinearGradient(0, 120, 0, 480); g.addColorStop(0, "#f2918c"); g.addColorStop(1, "#b93a52"); c.fillStyle = g; c.beginPath(); for (let x = -500; x <= 500; x += 10) c.lineTo(x, top(x)); for (let x = 500; x >= -500; x -= 10) c.lineTo(x, 150 + 270 * Math.sqrt(1 - (x / 500) ** 2)); c.closePath(); c.fill();
      for (const d of [-1, 1]) cord(c, curve([[d * 400, 250], [d * 310, 300], [d * 210, 290], [d * 110, 250]]), 18, clamp(z * 1.2, 0.02, 1), t);
      c.restore(); say(c, m.it.title, 0, -390, 52, { max: 900 }); note(c, "Simplified drawing");
    },
    odds(c, t, q) {
      const m = q.marks[0], a = tokAt(m, /^(forty|40)/i, 1);
      for (let i = 0; i < 10; i++) { const x = -400 + (i % 5) * 200, y = -230 + Math.floor(i / 5) * 210 + Math.sin(t * 1.5 + i) * 6, on = prog(t, a + i * 0.1, a + i * 0.1 + 0.3), s = i < 4 ? 1 : i < 6 ? 0.5 : 0; ball(c, x, y, 76, "#fff4ec", "#ecc9bf"); if (s && on) { c.save(); c.globalAlpha = on * (s === 1 ? 1 : 0.42); ball(c, x, y, 76 * (0.9 + 0.1 * on), "#ffb5a0", "#dd4a56"); c.restore(); } }
      const b = prog(t, a, a + 0.6); say(c, m.it.title, 0, 260, 150, { col: "#c81f3c", a: b, max: 960 }); c.save(); c.globalAlpha = b; say(c, m.it.body, 0, 334, 44, { f: "Figtree", w: 700, max: 960 }); c.restore();
    },
    /* one day, 28 days and a pregnancy, on one scale */
    scale(c, t, q) {
      const mx = 280, its = q.marks;
      its.forEach((m, i) => { const n = num(m.it.title), k = /^280/.test(m.it.title) ? 2 : n > 1 ? 1 : 0; if (t < m.t) return; const y = -240 + k * 250, p = easeOut(prog(t, m.t + 0.3, m.t + (k === 2 ? 2.1 : 1))), L = 900 * (n / mx), Q = []; for (let j = 0; j <= 80; j++) Q.push([-450 + (L * j) / 80, y + Math.sin(j / 6) * Math.min(7, L / 30)]); if (k === 0) ball(c, -446, y, 13 * p, "#ff8f8a", "#b51f3b"); else cord(c, Q, 58, p, t, { blue: k === 1 }); const A = prog(t, m.t + 0.3, m.t + 0.8); say(c, m.it.title, k === 0 ? -400 : -450, k === 0 ? y + 24 : y + 108, 66, { al: "left", a: A, col: k === 1 ? "#7d4a78" : "#c81f3c" }); c.font = "800 66px Unbounded"; c.letterSpacing = "-2px"; const w = c.measureText(m.it.title).width; c.letterSpacing = "0px"; say(c, m.it.body, (k === 0 ? -400 : -450) + w + 26, k === 0 ? y + 22 : y + 106, 44, { f: "Figtree", w: 700, al: "left", a: A, max: 860 - w }); });
    },
    map(c, t, q) {
      const m = q.marks[0], la0 = 35.9, la1 = 43.9, lo0 = -9.4, s = 96, X = (lo) => (lo - lo0) * s * 0.765 - 480, Y = (la) => (la1 - la) * s - 390, p = prog(t, q.t + 0.2, q.t + 1);
      c.save(); c.globalAlpha = p; c.fillStyle = "#f4a79f"; c.strokeStyle = "#fff"; c.lineWidth = 5; c.beginPath(); SPAIN.forEach((P) => { if (P[0] > 4.6 || P[0] < -10) return; for (let i = 0; i < P.length; i += 2) c[i ? "lineTo" : "moveTo"](X(P[i]), Y(P[i + 1])); c.closePath(); }); c.fill(); c.stroke(); c.restore();
      const x = X(-0.376), y = Y(39.47), a = easeOut(prog(t, q.t + 0.8, q.t + 1.3)), dr = (1 - a) * -90;
      for (let k = 0; k < 2; k++) { const u = (t * 0.6 + k / 2) % 1; c.strokeStyle = `rgba(200,31,60,${(1 - u) * a})`; c.lineWidth = 6; c.beginPath(); c.arc(x, y, 14 + u * 70, 0, TAU); c.stroke(); }
      c.save(); c.globalAlpha = a; c.translate(0, dr); c.fillStyle = "#c81f3c"; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x - 60, y - 70, x - 44, y - 136, x, y - 136); c.bezierCurveTo(x + 44, y - 136, x + 60, y - 70, x, y); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(x, y - 88, 17, 0, TAU); c.fill(); c.restore();
      say(c, m.it.title, -60, -20, 84, { al: "center", a, max: 420 }); say(c, m.it.body, -60, 42, 46, { f: "Figtree", w: 700, a, max: 420 });
    },
    word(c, t, q) {
      q.marks.forEach((m, i, A) => { const nx = A[i + 1]; if (t < m.t || (nx && t >= nx.t)) return; const p = easeOut(prog(t, m.t + 0.25, m.t + 0.9)); const Q = []; for (let k = 0; k <= 90; k++) { const u = k / 90; Q.push([-420 + u * 840, 130 + Math.sin(u * 9) * 26]); } say(c, m.it.title, 0, 30 + (1 - p) * 40, 190, { col: "#c81f3c", a: p, max: 960 }); cord(c, Q, 24, p, t); if (m.it.body) say(c, m.it.body, 0, 246, 50, { f: "Figtree", w: 700, a: p, max: 940 }); });
    },
    plain() {},
    /* the channel's name, written in blood cells */
    name(c, t, q) {
      c.translate(-BXX / BXS, -BXY / BXS); c.scale(1 / BXS, 1 / BXS);
      const lk = prog(t, q.t1 - 0.05, q.t1 + 0.6);
      for (const a of NAME) {
        const p = easeOut(prog(t, q.t + 0.05 + a.d, q.t + 0.8 + a.d)), z = 1 - p + lk * 0.4, y = a.y + a.dy * z + Math.sin(t * 2 + a.x / 90) * 3;
        c.globalAlpha = clamp(p * 1.6, 0, 1); c.fillStyle = a.u < 0.62 ? INK : RED;
        c.beginPath(); c.arc(a.x + a.dx * z, y, 5.3, 0, TAU); c.fill();
      }
      c.globalAlpha = 1;
      const s = easeOut(prog(t, q.t + 0.7, q.t + 1.2)); say(c, SERIES, W / 2, 640 + (1 - s) * 20, 66, { f: "Figtree", w: 700, col: "#b01f3a", a: s });
    },
    chap(c, t, q) {
      const p = prog(t, q.t + 0.2, q.t + 1.1), R = 300 + 8 * Math.sin(t * 1.5), Q = [];
      ball(c, 0, 0, R * easeOut(p), "#ffc3b8", "#ec7f7f");
      for (let i = 0; i <= 150; i++) { const u = i / 150, a = 2.4 + u * TAU * 1.05; Q.push([Math.cos(a) * (R + 44 + 22 * Math.sin(u * 13)), Math.sin(a) * (R + 44 + 22 * Math.sin(u * 13))]); }
      cord(c, Q, 32, p, t); say(c, String(q.i + 1), 0, 128, 350, { col: "#fff", a: prog(t, q.t + 0.4, q.t + 0.8) });
    },
  };

  /* ================= the running order ================= */
  const SQ = [];
  const push = (t, kind, o = {}) => SQ.push({ t, kind, ...o });
  const PAGE = { machine: "machine", pump: "machine", lungs: "machine", kidney: "machine", blood: "machine", needs: "needs", clock: "clock", hours: "hours", implant: "implant", odds: "odds", scale: "scale", map: "map", word: "word" };
  const caps = [];
  const runLines = (lines, end, at = {}, punch = new Set()) => lines.forEach((l, k) => {
    const nx = lines[k + 1], b = nx ? nx.start - 0.12 : end, t = l.start - 0.36;
    if (punch.has(l.id)) { push(t, "plain"); return bigLine(l, t + 0.3, b); }
    const it = at[l.id];
    if (it && PAGE[it.icon]) push(t, PAGE[it.icon], { mark: it.icon, it, l });
    else {
      const ss = K.lineSlots(l.id).filter((s) => IMG[s]);
      const m = !ss.length ? 0 : Math.min(ss.length, Math.max(1, Math.floor((l.end - l.start) / 1.6)));
      for (let q = 0; q < m; q++) push(q ? l.start + (q * (l.end - l.start)) / m : t, "photo", { slot: ss[q], l });
      if (!m) push(t, "machine", { mark: "machine", l });
      if (it) label(it, (m > 1 ? l.start + ((m - 1) * (l.end - l.start)) / m : t) + 0.8, b);
    }
    caps.push({ l, b: nx ? b - 0.12 : b });
  });

  /* ================= words ================= */
  const vis = (el, a, b) => { set(el, { visibility: "hidden" }, 0); set(el, { visibility: "visible" }, Math.max(0, a)); set(el, { visibility: "hidden" }, b); };
  const fits = [];
  const out = (el, b, d = 0.2) => anim(el, [{ opacity: 1 }, { opacity: 0 }], b - d, d, { ease: "linear", fill: "forwards" });
  const speak = (spans, toks, pre) => spans.forEach((sp, k) => {
    const tk = toks[k];
    anim(sp, [{ opacity: pre, translate: "0 .12em" }, { opacity: 1, translate: "0 0" }], tk.s - 0.08, 0.22, { ease: "out" });
  });
  function drawCaption({ l, b, hero }) {
    const a = l.start - 0.25;
    const el = h("div", hero ? "cap hero" : "cap", txt), tx = h("div", "cap-t", el);
    speak(tokens(tx, l, "cw"), l.tokens, 0.28);
    vis(el, a, b + 0.02);
    anim(tx, [{ opacity: 0 }, { opacity: 1 }], a, 0.18);
    out(tx, b);
    fits.push([tx, hero ? { min: 54, max: 80, maxW: 1480, maxH: 200 } : V ? { min: 58, max: 96, maxW: 950, maxH: 360 } : { min: 54, max: 92, maxW: 780, maxH: l === last ? 400 : 470 }]);
  }
  function bigLine(l, a, b) {
    const el = h("div", "big", txt), tx = h("div", "big-t", el);
    speak(tokens(tx, l, "cw"), l.tokens, 0.18);
    vis(el, a, b + 0.05);
    anim(tx, [{ opacity: 0 }, { opacity: 1 }], a, 0.35);
    out(tx, b);
    fits.push([tx, { min: 54, max: V ? 104 : 108, maxW: V ? 950 : 1560, maxH: V ? 820 : 600 }]);
    cue(a, "chime", 0.2);
  }
  function label(it, a, b) {
    const el = h("div", "lab", txt, `<b>${esc(it.title)}</b>${it.body ? `<span>${esc(it.body)}</span>` : ""}`);
    vis(el, a, b);
    anim(el, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], a, 0.45);
    out(el, b - 0.05, 0.16);
  }

  runLines(HK.lines, HK.end - 0.05);
  SQ[0].t = -2;
  if (!V) {
    // the channel's own moment, then Pip says hello in the middle
    push(HK.end - 0.1, "name");
    cue(HK.end + 0.1, "chime", 0.4);
    push(IT.start - 0.35, "plain");
    caps.push({ l: IT.lines[0], b: (IT.lines[1] || WS.lines[0]).start - 0.24, hero: 1 });
    runLines([...IT.lines.slice(1), ...WS.lines, ...PR.lines, ...BD.lines], SEC[0].S);
  }
  SEC.forEach((x) => {
    push(x.S - 0.1, "chap", { i: x.i });
    const el = h("div", "ch", txt), tx = h("div", "ch-t", el);
    let skip = x.tl.tokens.findIndex((t) => /[:.]$/.test(t.w));
    if (skip > 0) skip = -1;
    const toks = x.tl.tokens.slice(skip + 1).map((t, k) => (k ? t : { ...t, w: t.w.charAt(0).toUpperCase() + t.w.slice(1) }));
    speak(tokens(tx, { ...x.tl, tokens: toks }, "ew"), toks, 0.22);
    vis(el, x.S + 0.3, x.in0 + 0.12);
    anim(el, [{ opacity: 0, translate: "40px 0" }, { opacity: 1, translate: "0 0" }], x.S + 0.3, 0.4);
    out(el, x.in0 + 0.1, 0.2);
    fits.push([tx, { min: 50, max: V ? 104 : 112, maxW: V ? 950 : 860, maxH: V ? 420 : 470 }]);
    runLines(x.body, x.E - 0.05, x.at, x.punch);
  });
  if (RC) runLines(RC.lines, OU.start - 0.1);
  const last = OU.lines[OU.lines.length - 1], ctaAt = last.start - 0.35, fin = OU.lines.slice(0, -1);
  fin.forEach((l, k) => { const b = fin[k + 1] ? fin[k + 1].start - 0.12 : last.start - 0.15; if (V || K.lineSlots(l.id).length) return runLines([l], b); push(l.start - 0.42, "plain"); bigLine(l, l.start - 0.1, b); });
  { const s = K.lineSlots(last.id)[0]; if (s != null && IMG[s]) push(ctaAt, "photo", { slot: s, l: last }); else push(ctaAt, "machine", { mark: "machine", l: last }); }
  caps.push({ l: last, b: total + 1 });
  const ctaW = h("div", "li-cta", stage);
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
    if (p && q.kind === "photo" && p.slot === q.slot) return;
    q.marks = q.mark ? [{ ...q }] : [];
    RUN.push(q);
  });
  const PIC = {};
  await Promise.all([...new Set(RUN.filter((q) => q.kind === "photo").map((q) => q.slot))].map((s) => new Promise((ok) => { const im = new Image(); im.onload = () => { PIC[s] = im; ok(); }; im.onerror = ok; im.src = IMG[s].src; })));
  const D = 1.05; // a page change
  RUN.forEach((q, k) => {
    q.t1 = RUN[k + 1] ? RUN[k + 1].t : total + 5;
    q.zoomOut = k % 2;
    q.d = Math.min(D, (q.t1 - q.t) * 0.9);
    if (q.kind === "photo") K.useClip(q.slot, q.t, Math.min(total + 1, q.t1 + D + 0.05));
    if (k) cue(q.t, "whoosh", 0.09);
  });
  // where a picture is, and how it dissolves into the fluid (its alpha, drawn once)
  const PX = V ? 0 : 700, PW = W - PX, PH = V ? 1250 : H;
  const [SOFT] = (() => {
    const w = PW >> 2, hh = PH >> 2, [c, g] = off(w, hh), d = g.createImageData(w, hh);
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
      const X = x * 4, Y = y * 4, wob = Math.sin(Y / 118) * 34 + Math.sin(Y / 51 + 2) * 14, wox = Math.sin(X / 130) * 26 + Math.sin(X / 57) * 10;
      const l = V ? 1 : clamp((X - 90 - wob) / 330, 0, 1), b = V ? clamp((1170 - Y - wox) / 240, 0, 1) : clamp((1005 - Y - wox) / 220, 0, 1), u = V ? clamp((Y - 165 + clamp((X - 380) / 2.2, 0, 230)) / 190, 0, 1) : 1;
      d.data[(y * w + x) * 4 + 3] = 255 * smooth(l) * smooth(b) * smooth(u);
    }
    g.putImageData(d, 0, 0); return [c];
  })();
  const [oP, gP] = off(PW, PH);
  function photo(c, t, q) {
    const im = K.clipFrame(q.slot, t) || PIC[q.slot];
    fluid(c, t);
    if (!im) return;
    const p = clamp((t - q.t) / (q.t1 + D - q.t), 0, 1), z = K.isClip(q.slot) ? 1.02 : q.zoomOut ? lerp(1.09, 1.01, p) : lerp(1.01, 1.09, p);
    const s = Math.max(PW / im.width, PH / im.height), w = im.width * s, hh = im.height * s;
    gP.globalCompositeOperation = "source-over"; gP.setTransform(1, 0, 0, 1, 0, 0); gP.clearRect(0, 0, PW, PH);
    gP.translate(PW / 2, PH * 0.42); gP.scale(z, z); gP.translate(-PW / 2, -PH * 0.42);
    gP.drawImage(im, (PW - w) / 2, (PH - hh) * 0.35, w, hh);
    gP.setTransform(1, 0, 0, 1, 0, 0);
    gP.fillStyle = "rgba(255,120,110,.07)"; gP.fillRect(0, 0, PW, PH);
    gP.globalCompositeOperation = "destination-in"; gP.drawImage(SOFT, 0, 0, PW, PH);
    c.drawImage(oP, PX, 0);
  }
  const draw = (c, t, q) => { if (q.kind === "photo") return photo(c, t, q); fluid(c, t); c.save(); c.translate(BXX, BXY); c.scale(BXS, BXS); SCENES[q.kind](c, t, q); c.restore(); };
  /* a new page spreads like a drop of colour in water */
  const MW = V ? 108 : 192, MH = V ? 192 : 108;
  const FIELD = [0, 1, 2].map((v) => { const f = new Float32Array(MW * MH), o = V ? [[0.5, 0.95], [0.1, 0.25], [0.9, 0.3]][v] : [[0.72, 0.98], [0.98, 0.2], [0.42, 0.5]][v]; let mx = 0; for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { const X = x / MW - o[0], Y = (y / MH - o[1]) * (V ? 1.6 : 0.6), a = Math.atan2(Y, X), r = Math.hypot(X, Y); const e = r * (1 + 0.16 * Math.sin(a * 5 + v) + 0.1 * Math.sin(a * 9 + r * 14) + 0.07 * Math.sin(a * 3 - r * 22)); f[y * MW + x] = e; mx = Math.max(mx, e); } for (let i = 0; i < f.length; i++) f[i] /= mx; return f; });
  const [mA, gM] = off(MW, MH), dM = gM.createImageData(MW, MH);
  const [oA, gA] = off(W, H);
  function frame(t) {
    let k = RUN.length - 1;
    while (k > 0 && RUN[k].t > t) k--;
    const q = RUN[k], pv = RUN[k - 1], p = pv ? clamp((t - q.t) / q.d, 0, 1) : 1;
    if (p >= 1) return draw(cx, t, q);
    draw(cx, t, pv);
    gA.setTransform(1, 0, 0, 1, 0, 0); gA.globalCompositeOperation = "source-over"; draw(gA, t, q);
    const f = FIELD[k % 3], e = easeInOut(p) * 1.16;
    for (let i = 0; i < f.length; i++) dM.data[i * 4 + 3] = 255 * smooth(clamp((e - f[i]) / 0.15, 0, 1));
    gM.putImageData(dM, 0, 0);
    gA.globalCompositeOperation = "destination-in"; gA.imageSmoothingQuality = "high"; gA.drawImage(mA, 0, 0, W, H); gA.globalCompositeOperation = "source-over";
    cx.drawImage(oA, 0, 0);
  }
  /* the cord along the bottom fills up as the film goes on */
  const LIFE = (() => { const P = [], y = V ? 1836 : 1018; for (let i = 0; i <= 220; i++) { const u = i / 220; P.push([lerp(-30, W + 30, u), y + Math.sin(u * (V ? 15 : 25)) * (V ? 14 : 13)]); } return P; })();
  function path(t) { const p = clamp(t / (total - 0.6), 0.01, 1), w = 22; cord(cx, LIFE, w, 1, t, { pale: 1 }); const e = cord(cx, LIFE, w, p, t); ball(cx, e[0], e[1], 19 + 4 * beat(t), "#ff9c94", "#b51f3b"); }

  /* ================= Pip: the channel's own mascot, always the original ================= */
  const host = K.mascot(stage, { size: 300 });
  host.el.classList.add("li-host");
  const HX = V ? 930 : 152, HY = V ? 1700 : 258, HZ = V ? 0.62 : 0.56;
  let was = null;
  const go = (t, x, y, k) => { if (was) host.place(t, 0.2, ...was, 0.001); host.place(t + 0.21, 0.001, x, y, 0.001).place(t + 0.23, 0.5, x, y, k, "springSoft"); was = [x, y]; };
  host.place(-0.02, 0.001, HX, HY, HZ);
  was = [HX, HY];
  if (!V) {
    host.place(HK.end - 0.2, 0.22, HX, HY, 0.001); // out of the way of the name
    go(IT.start - 0.35, W / 2, 400, 1.2);
    go((IT.lines[1] || WS.lines[0]).start - 0.45, HX, HY, HZ);
  }
  if (!V) host.hop(IT.lines[0].start + 0.6).morph(WS.start, "search").morph(PR.start - 0.1, "check").morph(BD.start, "owl");
  SEC.forEach((x) => {
    host.hop(x.tl.start + 0.4);
    const l = x.body.find((q) => x.punch.has(q.id)) || x.body[x.body.length - 1], ic = x.body.map((q) => x.at[q.id] && x.at[q.id].icon);
    if (l) host.react(l.start + 0.7, ic.includes("clock") ? "wow" : ic.includes("implant") ? "wow" : "hmm", { hold: 1.5 });
  });
  host.react(last.start + 0.4, "love", { hold: 1.6 });

  /* ================= measure and run ================= */
  caps.forEach(drawCaption);
  await K.ready();
  await E.frame();
  fits.forEach(([el, o]) => K.fit(el, o));
  hook((t) => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.setLineDash([]); frame(t); path(t); });
  K.ctaBursts(cta, ctaW);
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
