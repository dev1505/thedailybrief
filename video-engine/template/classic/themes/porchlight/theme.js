/* Porchlight: a small mountain town on a wet evening. Every window that lights up is somebody who helped; the rain stops, the sky
   clears, and in the end the porch light goes on. Pictures arrive like a front door opening: a line of warm light in the
   middle that widens until the new picture is there. Words stand low on the left, key words glow like a lit window; Pip
   hangs up there like the moon.
   Script items ("> title | body | scene"): tag (words on a picture) · map (North Carolina, the pin) · together / apart /
   home (a woman and a dog as shadows behind lit windows) · years (one window a year) · sign (a wooden sign) · walks (a week
   of visits) · post (what the appeal asked for) · money (a counter; from here on the town lights up) · six (one in six) ·
   word · quote (body = who said it) · door (the front door opens).
   One engine for 16:9 and 9:16 (V). Every frame is a pure function of t. Map outline: Natural Earth (public domain). */
const NC = [[-76.03,36.55,-75.97,36.4,-75.93,36.36,-75.95,36.4,-75.92,36.43,-75.92,36.36,-75.79,36.08,-75.86,36.13,-75.96,36.31,-76.0,36.32,-75.96,36.21,-75.91,36.16,-76.02,36.19,-76.2,36.32,-76.22,36.29,-76.06,36.16,-76.17,36.13,-76.29,36.21,-76.2,36.11,-76.22,36.1,-76.46,36.21,-76.31,36.1,-76.58,36.01,-76.63,36.06,-76.69,36.06,-76.73,36.18,-76.68,36.29,-76.73,36.32,-76.7,36.28,-76.76,36.13,-76.69,36.01,-76.73,35.95,-76.56,35.94,-76.42,35.98,-76.38,35.93,-76.26,35.92,-76.31,35.96,-76.28,35.97,-76.05,35.98,-76.03,35.95,-76.07,35.92,-76.02,35.93,-76.09,35.87,-76.06,35.79,-76.12,35.79,-76.06,35.77,-76.04,35.7,-76.14,35.7,-76.03,35.65,-75.99,35.89,-75.93,35.92,-75.86,35.88,-75.91,35.94,-75.82,35.93,-75.87,35.95,-75.85,35.98,-75.72,35.83,-75.72,35.71,-75.77,35.7,-75.74,35.63,-75.78,35.58,-75.84,35.57,-75.82,35.59,-75.89,35.64,-76.03,35.42,-76.06,35.44,-76.07,35.38,-76.15,35.35,-76.28,35.35,-76.36,35.41,-76.37,35.34,-76.42,35.38,-76.38,35.38,-76.42,35.46,-76.48,35.4,-76.46,35.38,-76.5,35.39,-76.58,35.5,-76.46,35.54,-76.65,35.52,-76.61,35.49,-76.6,35.4,-76.65,35.44,-76.76,35.42,-77.05,35.53,-76.98,35.44,-76.5,35.31,-76.47,35.27,-76.49,35.23,-76.57,35.24,-76.53,35.2,-76.68,35.17,-76.59,35.15,-76.57,35.18,-76.56,35.12,-76.76,34.99,-76.87,35.01,-77.08,35.16,-76.94,34.98,-76.76,34.91,-76.63,34.99,-76.54,34.93,-76.57,34.99,-76.49,34.97,-76.45,35.07,-76.42,34.99,-76.46,34.94,-76.33,34.98,-76.35,35.03,-76.27,34.97,-76.42,34.84,-76.52,34.73,-76.58,34.75,-76.62,34.82,-76.63,34.71,-76.69,34.8,-76.77,34.75,-76.73,34.77,-76.7,34.73,-76.9,34.74,-77.09,34.68,-77.13,34.76,-77.14,34.68,-77.17,34.69,-77.25,34.59,-77.34,34.56,-77.4,34.59,-77.33,34.65,-77.44,34.75,-77.38,34.63,-77.45,34.61,-77.38,34.53,-77.54,34.47,-77.73,34.32,-77.83,34.21,-77.94,33.93,-77.92,34.11,-77.96,34.19,-77.95,34.0,-78.02,33.9,-78.33,33.91,-78.37,33.95,-78.56,33.87,-79.65,34.8,-80.78,34.83,-80.79,34.96,-80.93,35.11,-81.05,35.06,-81.06,35.15,-82.39,35.22,-82.75,35.07,-83.1,35.0,-84.32,34.99,-84.3,35.21,-84.25,35.26,-84.08,35.27,-84.01,35.42,-83.88,35.52,-83.73,35.57,-83.5,35.57,-83.17,35.76,-82.99,35.78,-82.91,35.88,-82.9,35.95,-82.81,35.93,-82.77,36.0,-82.62,36.06,-82.55,35.96,-82.38,36.11,-82.21,36.16,-82.07,36.11,-81.89,36.32,-81.81,36.36,-81.72,36.34,-81.74,36.4,-81.66,36.61,-80.09,36.54,-76.03,36.55],[-75.85,36.55,-75.79,36.28,-75.52,35.79,-75.68,36.0,-75.72,36.01,-75.68,36.04,-75.72,36.06,-75.82,36.3,-75.88,36.54,-75.85,36.55],[-75.48,35.7,-75.45,35.58,-75.52,35.26,-75.73,35.18,-75.68,35.23,-75.52,35.29,-75.47,35.57,-75.53,35.78,-75.48,35.7]];
(async () => {
  const { anim, set, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, total, h, esc, tr, tokens, IMG } = K;
  const V = !!K.VERTICAL;
  const W = V ? 1080 : 1920, H = V ? 1920 : 1080, TAU = Math.PI * 2;
  const stage = K.$("#stage");
  document.body.classList.add(V ? "pl-v" : "pl-h");
  const SERIES = B.series || "The Bonds We Never Break";
  const smooth = (p) => p * p * (3 - 2 * p);
  await Promise.all(["600 100px Newsreader", "700 60px Outfit", "800 60px Outfit", "600 30px Outfit"].map((f) => document.fonts.load(f, "Aa8").catch(() => null)));
  const CREAM = "#fff4e2", GOLD = "#ffc766", NIGHT = "#0f1628";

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
    return { s, i, b, tl, body, punch, at, S: b.start - 0.15, E: b.end, in0: body.length ? body[0].start - 0.42 : tl.end + 0.2, side: V ? "V" : "R" };
  });
  const n = SEC.length;

  /* ================= layers ================= */
  const off = (w, hh) => { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(hh); return [c, c.getContext("2d")]; };
  const cv = h("canvas", "pl-cv qa-skip", stage); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d");
  const txt = h("div", "pl-txt", stage);
  h("div", "pl-id", stage, `<i></i><b>${esc(B.channel)}</b><span>${esc(SERIES)}</span>`);

  /* ================= the weather: rain at first, a clear warm evening at the end ================= */
  const rgb = (c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
  const mix = (a, b, p) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], p)))})`; };
  const allItems = SEC.flatMap((x) => x.body.filter((l) => x.at[l.id]).map((l) => ({ l, it: x.at[l.id], x })));
  const when = (k, d) => { const q = allItems.find((z) => z.it.icon === k); return q ? q.l.start : d; };
  const HELP = when("post", when("money", total * 0.55)), OPEN = when("door", when("home", total * 0.8));
  const SKY = [["#0d1426", "#18233c", "#27344f"], ["#111b33", "#222d4b", "#3b3f5c"], ["#17213d", "#3a3657", "#7a5060"], ["#1d2747", "#5d4460", "#c9744f"]];
  const clear = (t) => smooth(clamp((t < HELP ? 0.34 * (t / HELP) : 0.34 + 0.66 * clamp((t - HELP) / Math.max(1, OPEN + 3 - HELP), 0, 1)), 0, 1));
  const skyAt = (u) => { const x = clamp(u, 0, 0.9999) * (SKY.length - 1), k = Math.floor(x); return SKY[k].map((c, i) => mix(c, SKY[k + 1][i], x - k)); };
  const blob = (g, x, y, r, col) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, col.replace(/[\d.]+\)$/, "0)")); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const GY = V ? 1846 : 1030; // the street
  const RIDGE = [0, 1, 2].map((k) => { const P = []; for (let x = -10; x <= W + 10; x += 10) P.push([x, GY - (V ? 330 : 250) + k * 62 - (Math.sin(x / (310 - k * 60) + k * 2) * 48 + Math.sin(x / 97 + k * 5) * 15 + Math.sin(x / 41 + k) * 4)]); return P; });
  const DROPS = (() => { const r = rand(4), a = []; for (let i = 0; i < (V ? 130 : 190); i++) a.push([r() * (W + 200), r() * H, 22 + r() * 34, 900 + r() * 700, 0.14 + r() * 0.3]); return a; })();
  const STARS = (() => { const r = rand(9), a = []; for (let i = 0; i < 90; i++) a.push([r() * W, r() * (GY - 330), 1 + r() * 1.7, r() * 9]); return a; })();
  let LG = null;
  function world(c, t) {
    const u = clear(t), key = Math.round(u * 260);
    if (!LG || LG.key !== key) {
      const [q, g] = LG ? [LG.c, LG.g] : off(W, H), [a, b, d] = skyAt(u), z = g.createLinearGradient(0, 0, 0, GY); z.addColorStop(0, a); z.addColorStop(0.55, b); z.addColorStop(1, d); g.fillStyle = z; g.fillRect(0, 0, W, H);
      blob(g, W * 0.62, GY - 60, W * 0.5, `rgba(${rgb("#ff9f5e")},${(u * 0.34).toFixed(3)})`);
      RIDGE.forEach((P, k) => { g.fillStyle = mix(["#26324d", "#1c2740", "#141d32"][k], ["#6b4a63", "#4a3a56", "#2c2a45"][k], u); g.beginPath(); g.moveTo(-10, H); for (const p of P) g.lineTo(...p); g.lineTo(W + 10, H); g.fill(); });
      LG = { key, c: q, g };
    }
    c.drawImage(LG.c, 0, 0);
    const s = smooth(clamp((u - 0.35) / 0.4, 0, 1)); if (s > 0) for (const [x, y, r, p] of STARS) { c.globalAlpha = s * (0.35 + 0.4 * Math.abs(Math.sin(t * 0.9 + p))); c.fillStyle = CREAM; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } c.globalAlpha = 1;
  }
  const wet = (t) => 1 - smooth(prog(t, HELP - 1, HELP + 5));
  function rain(c, t) { const a = wet(t); if (a <= 0) return; c.lineWidth = 2; c.lineCap = "round"; for (const [x, y, l, v, o] of DROPS) { const yy = ((y + t * v) % (H + 80)) - 40, xx = ((x - t * v * 0.12) % (W + 200) + W + 200) % (W + 200) - 60; c.strokeStyle = `rgba(190,212,245,${o * a})`; c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx - l * 0.12, yy + l); c.stroke(); } }

  /* ================= the town: one window for every helper ================= */
  const TOWN = (() => {
    const r = rand(21), hs = [], WINS = []; let x = -40;
    while (x < W + 40) { const w = (V ? 150 : 138) + r() * 78, hh = (V ? 126 : 96) + r() * 74, roof = 44 + r() * 34; hs.push({ x, w, h: hh, roof, k: Math.floor(r() * 4), ch: r() < 0.55 }); x += w + 6 + r() * 26; }
    const mine = hs.reduce((a, b) => (Math.abs(b.x + b.w / 2 - W * 0.56) < Math.abs(a.x + a.w / 2 - W * 0.56) ? b : a)); mine.mine = true; mine.h = Math.max(mine.h, 118); mine.w = Math.max(mine.w, 176);
    for (const q of hs) { const cols = q.w > 176 ? 3 : 2, rows = q.h > 124 ? 2 : 1, ww = 27, wh = 34; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const wx = q.x + (q.w / (cols + 1)) * (i + 1) - ww / 2, wy = GY - q.h + 20 + j * 54; if (j === rows - 1 && i === Math.floor(cols / 2) && rows > 1) continue; WINS.push({ x: wx, y: wy, w: ww, h: wh, mine: q.mine, z: r(), tint: r() }); } }
    const free = WINS.filter((w) => !w.mine), ord = free.slice().sort((a, b) => a.z - b.z); ord.forEach((w, i) => { w.on = i < free.length * 0.12 ? -1 : HELP + 1 + ((i - free.length * 0.12) / (free.length * 0.88)) * Math.max(6, Math.min(16, (OPEN - HELP) * 0.55)); }); WINS.filter((w) => w.mine).forEach((w, i) => (w.on = OPEN + 0.9 + i * 0.35));
    const [c, g] = off(W, 420), o = 420 - (H - GY) - GY, top = H - 420;
    g.translate(0, -top);
    g.fillStyle = "#0b1122"; g.fillRect(0, GY, W, H - GY);
    for (let i = 0; i < 26; i++) { const tx = r() * W, th = 70 + r() * 110; g.fillStyle = "#0d1528"; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(tx, GY - th + k * th * 0.2); g.lineTo(tx - 17 - k * 7, GY - th * 0.62 + k * th * 0.2); g.lineTo(tx + 17 + k * 7, GY - th * 0.62 + k * th * 0.2); g.fill(); } }
    for (const q of hs) {
      const y = GY - q.h, [w1, w2, rf] = [["#1f2944", "#151d33", "#0d1325"], ["#2a2840", "#1c1b31", "#110f20"], ["#1c2f42", "#132234", "#0b1624"], ["#2d2c3c", "#1f1e2e", "#12111d"]][q.k];
      const G = g.createLinearGradient(0, y, 0, GY); G.addColorStop(0, w1); G.addColorStop(1, w2); if (q.ch) { g.fillStyle = rf; g.fillRect(q.x + q.w * 0.7, y - q.roof - 12, 20, 60); }
      g.fillStyle = G; g.fillRect(q.x, y, q.w, q.h); g.beginPath(); g.moveTo(q.x + 6, y + 1); g.lineTo(q.x + q.w / 2, y - q.roof + 8); g.lineTo(q.x + q.w - 6, y + 1); g.fill();
      g.strokeStyle = "rgba(255,255,255,.045)"; g.lineWidth = 2; for (let k = y + 12; k < GY; k += 12) { g.beginPath(); g.moveTo(q.x, k); g.lineTo(q.x + q.w, k); g.stroke(); }
      g.strokeStyle = rf; g.lineWidth = 13; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); g.moveTo(q.x - 9, y + 5); g.lineTo(q.x + q.w / 2, y - q.roof); g.lineTo(q.x + q.w + 9, y + 5); g.stroke();
      q.dx = q.x + q.w / 2 - 16; g.fillStyle = q.mine ? "#8e3b2f" : "#0c1224"; g.beginPath(); g.roundRect(q.dx, GY - 58, 32, 58, [5, 5, 0, 0]); g.fill(); g.fillStyle = "#c9a45c"; g.beginPath(); g.arc(q.dx + 26, GY - 28, 2.5, 0, TAU); g.fill();
    }
    g.fillStyle = "#0a0f1e"; g.fillRect(0, GY, W, H - GY); g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(0, GY, W, 3);
    return { c, top, WINS, mine };
  })();
  const LAMP = (() => { const [c, g] = off(200, 200); blob(g, 100, 100, 100, "rgba(255,190,96,.55)"); return c; })();
  function town(c, t) {
    c.drawImage(TOWN.c, 0, TOWN.top);
    for (const w of TOWN.WINS) {
      const p = w.on < 0 ? 1 : easeOut(prog(t, w.on, w.on + 0.5));
      c.fillStyle = "#0a1020"; c.fillRect(w.x - 3, w.y - 3, w.w + 6, w.h + 6);
      if (p > 0) { const pop = w.on > 0 ? 1 + 0.9 * (1 - prog(t, w.on, w.on + 0.9)) : 1, f = 0.94 + 0.06 * Math.sin(t * 1.3 + w.z * 40); c.globalAlpha = p * 0.6 * pop > 1 ? 1 : p * 0.6 * pop; c.drawImage(LAMP, w.x + w.w / 2 - 58 * pop, w.y + w.h / 2 - 58 * pop, 116 * pop, 116 * pop); c.globalAlpha = p * f; const g = c.createLinearGradient(0, w.y, 0, w.y + w.h); g.addColorStop(0, w.tint > 0.5 ? "#ffe3a3" : "#ffd58a"); g.addColorStop(1, "#ffad4d"); c.fillStyle = g; c.fillRect(w.x, w.y, w.w, w.h); c.globalAlpha = p * 0.13; c.fillRect(w.x + 3, GY + 5, w.w - 6, H - GY); c.globalAlpha = 1; } else { c.fillStyle = "#1a2542"; c.fillRect(w.x, w.y, w.w, w.h); }
      c.fillStyle = "rgba(12,17,34,.85)"; c.fillRect(w.x + w.w / 2 - 1.5, w.y, 3, w.h); c.fillRect(w.x, w.y + w.h / 2 - 1.5, w.w, 3);
    }
    const o = easeOut(prog(t, OPEN + 0.3, OPEN + 1.3)), m = TOWN.mine;
    if (o > 0) { const x = m.dx + 16; c.globalCompositeOperation = "lighter"; blob(c, x, GY - 66, 190 * o, `rgba(255,180,86,${0.5 * o})`); c.globalCompositeOperation = "source-over"; c.fillStyle = "#fff0c4"; c.beginPath(); c.arc(x, GY - 74, 7 * o, 0, TAU); c.fill(); c.globalAlpha = o * 0.4; const g = c.createLinearGradient(0, GY, 0, H); g.addColorStop(0, "#ffb657"); g.addColorStop(1, "rgba(255,182,87,0)"); c.fillStyle = g; c.beginPath(); c.moveTo(x - 16, GY); c.lineTo(x + 16, GY); c.lineTo(x + 46, H); c.lineTo(x - 46, H); c.fill(); c.globalAlpha = 1; }
  }

  /* ================= a woman and a dog, only as shadows: nobody's real face is invented ================= */
  function dog(c, x, y, s, t, flip) {
    // sitting, seen from the side, looking right; (x, y) is where it sits, s its height
    const k = s / 300, wag = Math.sin(t * 5) * 0.16, nod = Math.sin(t * 0.9) * 0.03; c.save(); c.translate(x, y); c.scale(flip ? -k : k, k); c.fillStyle = "#1b1420";
    c.save(); c.translate(-88, -22); c.rotate(-0.42 + wag); c.beginPath(); c.moveTo(16, 14); c.bezierCurveTo(-40, 14, -84, -10, -104, -56); c.bezierCurveTo(-66, -28, -30, -18, 16, -18); c.fill(); c.restore();
    c.beginPath(); c.moveTo(-104, 0); c.bezierCurveTo(-132, -50, -92, -112, -44, -146); c.bezierCurveTo(-16, -166, -8, -190, 2, -214); c.lineTo(72, -214); c.bezierCurveTo(84, -170, 72, -130, 66, -96); c.lineTo(62, -16); c.lineTo(88, -12); c.quadraticCurveTo(94, 0, 84, 0); c.lineTo(22, 0); c.lineTo(20, -40); c.quadraticCurveTo(-4, -20, -10, -12); c.lineTo(14, -10); c.lineTo(14, 0); c.closePath(); c.fill();
    c.save(); c.translate(40, -232); c.rotate(nod); c.beginPath(); c.ellipse(0, -6, 48, 43, 0.1, 0, TAU); c.fill(); c.beginPath(); c.moveTo(18, -38); c.bezierCurveTo(48, -30, 60, -18, 92, -12); c.bezierCurveTo(104, -8, 104, 8, 94, 13); c.bezierCurveTo(66, 26, 40, 30, 10, 30); c.closePath(); c.fill(); c.beginPath(); c.arc(97, -7, 8, 0, TAU); c.fill();
    c.fillStyle = "#0e0a13"; c.beginPath(); c.moveTo(-8, -44); c.bezierCurveTo(-46, -46, -58, -4, -46, 38); c.bezierCurveTo(-34, 50, -16, 26, -6, -4); c.bezierCurveTo(0, -20, 2, -36, -8, -44); c.fill(); c.restore(); c.restore();
  }
  /** seen from the side, looking left; reach > 0 puts an arm around whoever sits next to her */
  function woman(c, x, y, s, t, flip, reach = 0) {
    const k = s / 420, b = Math.sin(t * 1.2) * 1.6; c.save(); c.translate(x, y); c.scale(flip ? -k : k, k); c.fillStyle = c.strokeStyle = "#1b1420";
    c.beginPath(); c.moveTo(-106, 0); c.bezierCurveTo(-104, -90, -96, -150, -62, -204 + b); c.bezierCurveTo(-48, -226 + b, -28, -236 + b, -14, -246 + b); c.lineTo(-10, -290 + b); c.lineTo(34, -290 + b); c.lineTo(34, -244 + b); c.bezierCurveTo(74, -226 + b, 102, -176, 112, -110); c.lineTo(122, 0); c.closePath(); c.fill();
    if (reach) { c.lineWidth = 42; c.lineCap = c.lineJoin = "round"; c.beginPath(); c.moveTo(-40, -182 + b); c.quadraticCurveTo(-86, -92, -112 - reach * 74, -128 + b); c.stroke(); }
    c.save(); c.translate(6, -318 + b); c.rotate(-0.12); c.beginPath(); c.ellipse(0, 0, 47, 55, 0.08, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(-40, -26); c.bezierCurveTo(-46, -14, -46, -8, -62, 8); c.quadraticCurveTo(-60, 14, -50, 14); c.quadraticCurveTo(-54, 24, -48, 28); c.bezierCurveTo(-50, 46, -38, 56, -16, 54); c.closePath(); c.fill();
    c.fillStyle = "#0e0a13"; c.beginPath(); c.moveTo(-34, -46); c.bezierCurveTo(-10, -78, 56, -66, 60, -10); c.bezierCurveTo(62, 26, 84, 62, 70, 112); c.bezierCurveTo(48, 118, 30, 84, 22, 40); c.bezierCurveTo(16, 2, 0, -20, -34, -24); c.closePath(); c.fill(); c.restore(); c.restore();
  }
  /** a lit window with a sill; draw(c) puts the shadows in it */
  function win(c, x, y, w, hh, lit, t, draw) {
    c.save(); if (lit > 0) { c.globalCompositeOperation = "lighter"; blob(c, x, y, w * 1.05, `rgba(255,176,82,${0.34 * lit})`); c.globalCompositeOperation = "source-over"; }
    c.fillStyle = "#e9dcc4"; c.beginPath(); c.roundRect(x - w / 2 - 20, y - hh / 2 - 20, w + 40, hh + 40, 10); c.fill();
    c.save(); c.beginPath(); c.rect(x - w / 2, y - hh / 2, w, hh); c.clip(); const g = c.createLinearGradient(0, y - hh / 2, 0, y + hh / 2); g.addColorStop(0, mix("#243252", "#ffe2a2", lit)); g.addColorStop(1, mix("#18223c", "#ffae52", lit)); c.fillStyle = g; c.fillRect(x - w / 2, y - hh / 2, w, hh); if (draw) draw(c, y + hh / 2); c.fillStyle = "rgba(255,255,255,.16)"; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(x + (d * w) / 2, y - hh / 2); c.lineTo(x + d * w * 0.3, y - hh / 2); c.quadraticCurveTo(x + d * w * 0.38, y, x + d * w * 0.46, y + hh / 2); c.lineTo(x + (d * w) / 2, y + hh / 2); c.fill(); } c.restore();
    c.fillStyle = "#e9dcc4"; c.fillRect(x - 6, y - hh / 2, 12, hh); c.fillRect(x - w / 2, y - hh * 0.29, w, 12); c.fillStyle = "#cdbd9f"; c.fillRect(x - w / 2 - 38, y + hh / 2 + 18, w + 76, 22); c.restore();
  }

  /* ================= scenes: drawn in a box 1000 wide around (0,0) ================= */
  const say = (c, s, x, y, z, o = {}) => { c.save(); c.globalAlpha *= o.a ?? 1; const f = o.f || "Newsreader", font = (q) => `${o.w || (f === "Outfit" ? 700 : 600)} ${q}px ${f}`; c.font = font(z); c.textAlign = o.al || "center"; if (o.max) { const m = c.measureText(s).width; if (m > o.max) c.font = font((z * o.max) / m); } c.shadowColor = "rgba(10,14,28,.85)"; c.shadowBlur = 18; c.fillStyle = o.col || CREAM; c.fillText(s, x, y); c.restore(); };
  const num = (s) => parseFloat(((String(s).match(/[\d.,]*\d/) || ["0"])[0]).replace(/,/g, "")) || 0;
  const tokAt = (m, re, d) => { const k = ((m.l && m.l.tokens) || []).find((z) => re.test(z.w)); return k ? k.s - 0.08 : m.t + d; };
  const poly = (c, P, X, Y) => { c.beginPath(); for (const p of P) { for (let i = 0; i < p.length; i += 2) c[i ? "lineTo" : "moveTo"](X(p[i]), Y(p[i + 1])); c.closePath(); } };
  const paw = (c, x, y, s, a = 1, r = 0) => { c.save(); c.globalAlpha *= a; c.translate(x, y); c.rotate(r); c.beginPath(); c.ellipse(0, s * 0.3, s * 0.52, s * 0.42, 0, 0, TAU); c.fill(); for (const [dx, dy, q] of [[-0.62, -0.16, 0.2], [-0.24, -0.56, 0.23], [0.24, -0.56, 0.23], [0.62, -0.16, 0.2]]) { c.beginPath(); c.ellipse(dx * s, dy * s, q * s, q * s * 1.25, dx * 0.5, 0, TAU); c.fill(); } c.restore(); };
  const foot = (c, m, p, y = 420) => { if (m.it.title) say(c, m.it.title, 0, y - 48, 60, { a: p, col: GOLD, max: 960 }); if (m.it.body) say(c, m.it.body, 0, y, 40, { f: "Outfit", w: 600, a: p, max: 960 }); };
  const SCENES = {
    map(c, t, q) {
      const m = q.marks[0], S = 96, X = (v) => (v + 79.9) * S * 0.82, Y = (v) => (35.5 - v) * S - 60, p = prog(t, q.t + 0.2, q.t + 1);
      c.save(); c.globalAlpha = p; c.shadowColor = "rgba(255,199,102,.4)"; c.shadowBlur = 40; c.fillStyle = "#3d4f7c"; poly(c, NC, X, Y); c.fill(); c.shadowBlur = 0; c.strokeStyle = "rgba(255,244,226,.85)"; c.lineWidth = 4; c.lineJoin = "round"; c.stroke(); c.restore();
      const x = X(-82.06), y = Y(35.91), a = easeOut(prog(t, q.t + 0.8, q.t + 1.3)); for (let k = 0; k < 2; k++) { const u = (t * 0.6 + k / 2) % 1; c.strokeStyle = `rgba(255,220,150,${(1 - u) * a})`; c.lineWidth = 6; c.beginPath(); c.arc(x, y, 14 + u * 70, 0, TAU); c.stroke(); }
      c.save(); c.globalAlpha = a; c.translate(0, (1 - a) * -90); c.fillStyle = "#e2553f"; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x - 60, y - 70, x - 44, y - 136, x, y - 136); c.bezierCurveTo(x + 44, y - 136, x + 60, y - 70, x, y); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(x, y - 88, 17, 0, TAU); c.fill(); c.restore();
      say(c, m.it.title, 0, 230, 90, { a, max: 940 }); say(c, m.it.body, 0, 290, 44, { f: "Outfit", w: 600, a, max: 940, col: "#ffdca0" });
    },
    together(c, t, q) { const m = q.marks[0], p = easeOut(prog(t, q.t + 0.15, q.t + 0.9)); c.globalAlpha *= p; win(c, 0, -90, 640, 600, 1, t, (g, b) => { woman(g, 118, b + 30, 500, t, false, 1); dog(g, -150, b, 330, t); }); foot(c, m, p, 370); },
    home(c, t, q) { SCENES.together(c, t, q); },
    /* two windows, one each */
    apart(c, t, q) {
      const m = q.marks[0], p = easeOut(prog(t, q.t + 0.15, q.t + 0.9)), f = 0.8 + 0.04 * Math.sin(t * 2); c.globalAlpha *= p;
      win(c, -250, -90, 380, 500, f, t, (g, b) => woman(g, -250, b + 20, 430, t, true)); win(c, 250, -90, 380, 500, f * 0.9, t, (g, b) => dog(g, 232, b, 290, t * 0.35, true)); foot(c, m, p, 376);
    },
    /* one window a year */
    years(c, t, q) {
      const m = q.marks[0], N = Math.max(1, Math.round(num(m.it.title))), a = tokAt(m, /^eleven/i, 0.6), cols = 4;
      for (let i = 0; i < N; i++) { const r = Math.floor(i / cols), k = i % cols, left = N - r * cols, inRow = Math.min(cols, left), x = (k - (inRow - 1) / 2) * 190, y = -290 + r * 170, on = prog(t, a - 0.3 + i * 0.13, a + i * 0.13); c.fillStyle = "#e9dcc4"; c.beginPath(); c.roundRect(x - 68, y - 64, 136, 128, 8); c.fill(); if (on > 0) { c.save(); c.globalCompositeOperation = "lighter"; blob(c, x, y, 150, `rgba(255,176,82,${0.3 * on})`); c.restore(); } c.fillStyle = mix("#1c2742", i % 3 ? "#ffcf7d" : "#ffdf9c", on); c.fillRect(x - 58, y - 54, 116, 108); c.fillStyle = `rgba(80,40,20,${0.5 * on})`; paw(c, x, y, 34); c.fillStyle = "#e9dcc4"; }
      const p = prog(t, a, a + 0.5); say(c, m.it.title, 0, 290, 120, { a: p, col: GOLD, max: 940 }); if (m.it.body) say(c, m.it.body, 0, 352, 44, { f: "Outfit", w: 600, a: p, max: 940 });
    },
    sign(c, t, q) {
      const m = q.marks[0], d = t - q.t - 0.5, sw = d > 0 ? Math.sin(d * 4.2) * 0.16 * Math.exp(-d * 0.7) : 0.16, p = easeOut(prog(t, q.t + 0.15, q.t + 0.8));
      c.save(); c.globalAlpha *= p; c.translate(0, -330); c.rotate(sw); c.strokeStyle = "#cdbd9f"; c.lineWidth = 8; c.beginPath(); c.moveTo(-250, 170); c.lineTo(0, 0); c.lineTo(250, 170); c.stroke(); c.fillStyle = "#8b8fa3"; c.beginPath(); c.arc(0, 0, 16, 0, TAU); c.fill();
      const g = c.createLinearGradient(0, 160, 0, 540); g.addColorStop(0, "#a87647"); g.addColorStop(1, "#754a2a"); c.shadowColor = "rgba(0,0,0,.45)"; c.shadowBlur = 40; c.shadowOffsetY = 18; c.fillStyle = g; c.beginPath(); c.roundRect(-410, 160, 820, 380, 26); c.fill(); c.shadowColor = "transparent"; c.strokeStyle = "rgba(50,26,12,.35)"; c.lineWidth = 3; for (let k = 0; k < 8; k++) { c.beginPath(); c.moveTo(-400, 190 + k * 46); c.bezierCurveTo(-150, 176 + k * 46, 130, 214 + k * 46, 400, 186 + k * 46); c.stroke(); } c.strokeStyle = "rgba(255,240,214,.75)"; c.lineWidth = 6; c.beginPath(); c.roundRect(-386, 184, 772, 332, 16); c.stroke();
      say(c, m.it.title, 0, 390, 150, { max: 700, col: "#fff4e2" }); if (m.it.body) say(c, m.it.body, 0, 468, 46, { f: "Outfit", w: 600, max: 700, col: "#ffe3b0" }); c.restore();
    },
    /* a week, with paws and footprints side by side on the days she came */
    walks(c, t, q) {
      const m = q.marks[0], p = easeOut(prog(t, q.t + 0.1, q.t + 0.7)); c.globalAlpha *= p;
      for (let i = 0; i < 16; i++) { const u = i / 15, x = lerp(-430, 430, u), y = 0 - Math.sin(u * 5) * 105, on = prog(t, q.t + 0.4 + i * 0.16, q.t + 0.6 + i * 0.16), a = Math.atan(-Math.cos(u * 5) * 0.7) + Math.PI / 2; c.fillStyle = GOLD; paw(c, x + (i % 2 ? 14 : -14), y + 74 + (i % 2 ? 12 : -12), 32, on, a); c.fillStyle = CREAM; c.save(); c.globalAlpha *= on; c.translate(x, y - 40 + (i % 2 ? 20 : -20)); c.rotate(a); c.beginPath(); c.ellipse(0, -10, 14, 24, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(0, 26, 11, 13, 0, 0, TAU); c.fill(); c.restore(); } foot(c, m, 1, 350);
    },
    post(c, t, q) {
      const m = q.marks[0], p = easeOut(prog(t, q.t + 0.15, q.t + 0.9)); c.save(); c.globalAlpha *= p; c.translate(0, (1 - p) * 90 - 20); c.shadowColor = "rgba(0,0,0,.5)"; c.shadowBlur = 50; c.shadowOffsetY = 20; c.fillStyle = "#fffaf0"; c.beginPath(); c.roundRect(-400, -330, 800, 560, 40); c.fill(); c.shadowColor = "transparent";
      c.fillStyle = "#e2553f"; paw(c, -318, -242, 40); c.fillStyle = "#1d2440"; c.font = "700 38px Outfit"; c.textAlign = "left"; c.fillText("What the shelter asked for", -250, -232); c.fillStyle = "#e6dcc8"; c.fillRect(-360, -180, 720, 3);
      c.font = "600 74px Newsreader"; c.fillStyle = "#1d2440"; const w = m.it.title.split(" "); let l = "", y = -90; for (const k of w) { if (c.measureText(l + k).width > 690) { c.fillText(l.trim(), -350, y); y += 82; l = ""; } l += k + " "; } c.fillText(l.trim(), -350, y); if (m.it.body) { c.font = "600 38px Outfit"; c.fillStyle = "#6b6476"; c.fillText(m.it.body, -350, 176); }
      for (let i = 0; i < 12; i++) { const u = ((t - q.t - 1.2) * 0.42 + i / 12) % 1; if (t < q.t + 1.2) break; c.globalAlpha = p * (1 - u) * prog(t, q.t + 1.2, q.t + 2); const hx = 180 + ((i * 67) % 210), hy = 240 - u * 560, s = 17 + (i % 3) * 6; c.fillStyle = i % 2 ? "#ff7a68" : GOLD; c.beginPath(); c.moveTo(hx, hy + s * 0.9); c.bezierCurveTo(hx - s * 1.5, hy - s * 0.1, hx - s * 0.7, hy - s * 1.1, hx, hy - s * 0.35); c.bezierCurveTo(hx + s * 0.7, hy - s * 1.1, hx + s * 1.5, hy - s * 0.1, hx, hy + s * 0.9); c.fill(); } c.restore();
    },
    /* a house made of windows; they fill as the sum grows */
    money(c, t, q) {
      q.marks.forEach((m, i, A) => { const nx = A[i + 1]; if (t < m.t || (nx && t >= nx.t)) return; const to = num(m.it.title), from = i ? num(A[i - 1].it.title) : 0, a = tokAt(m, /^(fifteen|eighteen)/i, 0.8), p = easeOut(prog(t, a - 0.3, a + 1.3)), v = lerp(from, to, p), fill = v / 18000;
        c.fillStyle = "#33406b"; c.beginPath(); c.moveTo(-330, -110); c.lineTo(0, -350); c.lineTo(330, -110); c.closePath(); c.fill(); c.fillStyle = "#28345a"; c.fillRect(-280, -112, 560, 300); c.strokeStyle = "#e9dcc4"; c.lineWidth = 16; c.lineJoin = c.lineCap = "round"; c.beginPath(); c.moveTo(-340, -104); c.lineTo(0, -352); c.lineTo(340, -104); c.stroke();
        for (let k = 0; k < 18; k++) { const x = -225 + (k % 6) * 90, y = -58 + Math.floor(k / 6) * 88, on = clamp(fill * 18 - k, 0, 1); if (on > 0) { c.save(); c.globalCompositeOperation = "lighter"; blob(c, x, y, 78, `rgba(255,176,82,${0.35 * on})`); c.restore(); } c.fillStyle = mix("#1a2340", "#ffcf7d", on); c.beginPath(); c.roundRect(x - 31, y - 31, 62, 62, 6); c.fill(); }
        say(c, "$" + (Math.round(v / 100) * 100).toLocaleString("en-US"), 0, 312, 136, { f: "Outfit", w: 800, col: GOLD, max: 940 }); if (m.it.body) say(c, m.it.body, 0, 370, 42, { f: "Outfit", w: 600, max: 950 }); });
    },
    six(c, t, q) { const m = q.marks[0], a = tokAt(m, /^one/i, 0.6); for (let i = 0; i < 6; i++) { const x = (i % 3 - 1) * 290, y = -230 + Math.floor(i / 3) * 250, p = easeOut(prog(t, q.t + 0.2 + i * 0.07, q.t + 0.7 + i * 0.07)), on = i ? 0 : prog(t, a, a + 0.4); if (on) blob(c, x, y, 190, `rgba(255,176,82,${0.4 * on})`); c.fillStyle = mix("#5a6794", "#ffc766", on); paw(c, x, y, 104 * p, p); } foot(c, m, prog(t, a, a + 0.5), 370); },
    word(c, t, q) { q.marks.forEach((m, i, A) => { const nx = A[i + 1]; if (t < m.t || (nx && t >= nx.t)) return; const p = easeOut(prog(t, m.t + 0.25, m.t + 0.9)); say(c, m.it.title, 0, -10 + (1 - p) * 40, 170, { col: GOLD, a: p, max: 960 }); if (m.it.body) say(c, m.it.body, 0, 76, 48, { f: "Outfit", w: 600, a: p, max: 940 }); }); },
    /* the front door: shut, then open, with the light behind it */
    door(c, t, q) {
      const m = q.marks[0], p = easeOut(prog(t, q.t + 0.1, q.t + 0.8)), o = easeInOut(prog(t, q.t + 1, q.t + 2.6)); c.globalAlpha *= p; const w = 320, hh = 590, y0 = -390;
      c.fillStyle = "#e9dcc4"; c.fillRect(-w / 2 - 34, y0 - 34, w + 68, hh + 34); c.save(); c.beginPath(); c.rect(-w / 2, y0, w, hh); c.clip(); const g = c.createLinearGradient(0, y0, 0, y0 + hh); g.addColorStop(0, "#ffe9b4"); g.addColorStop(1, "#ffad4d"); c.fillStyle = g; c.fillRect(-w / 2, y0, w, hh); woman(c, 66, y0 + hh + 40, 470, t, false, 0.7); dog(c, -84, y0 + hh, 260, t); c.restore();
      c.save(); c.globalCompositeOperation = "lighter"; blob(c, 0, 0, 640 * o + 1, `rgba(255,176,82,${0.4 * o})`); c.restore();
      const dw = w * (1 - 0.86 * o), sk = 34 * o; c.fillStyle = "#a5432f"; c.beginPath(); c.moveTo(-w / 2, y0); c.lineTo(-w / 2 + dw, y0 - sk); c.lineTo(-w / 2 + dw, y0 + hh + sk); c.lineTo(-w / 2, y0 + hh); c.fill(); c.fillStyle = "rgba(50,14,8,.35)"; for (const [a, b] of [[0.06, 0.44], [0.52, 0.94]]) c.fillRect(-w / 2 + dw * 0.16, y0 + hh * a, dw * 0.68, hh * (b - a)); c.fillStyle = GOLD; c.beginPath(); c.arc(-w / 2 + dw * 0.9, 10, 11, 0, TAU); c.fill();
      c.fillStyle = "#b9a985"; c.fillRect(-w / 2 - 70, y0 + hh, w + 140, 26); c.fillStyle = "#97876a"; c.fillRect(-w / 2 - 110, y0 + hh + 26, w + 220, 26); foot(c, m, 1, 376);
    },
    quote(c, t, q) {
      const m = q.marks[0], p = easeOut(prog(t, q.t + 0.2, q.t + 0.9)); c.save(); c.globalAlpha *= p; say(c, "\u201C", -400, -170, 260, { col: GOLD }); c.font = "600 86px Newsreader"; const L = []; let l = ""; for (const k of m.it.title.split(" ")) { if (c.measureText(l + k).width > 860) { L.push(l.trim()); l = ""; } l += k + " "; } L.push(l.trim()); L.forEach((s, i) => say(c, s, 0, -100 + i * 98 - (L.length - 2) * 30, 86, { max: 940 })); if (m.it.body) say(c, m.it.body, 0, -100 + L.length * 98 - (L.length - 2) * 30 + 6, 42, { f: "Outfit", w: 600, col: "#ffdca0", max: 900 }); c.restore();
    },
    plain() {},
    chap() {},
    /* the channel's name, lit letter by letter like windows */
    name(c, t, q) {
      c.textAlign = "left"; c.textBaseline = "middle"; c.font = "600 270px Newsreader"; const s = B.channel, w = c.measureText(s).width, k = Math.min(1, 1640 / w), z = 270 * k; c.font = `600 ${z}px Newsreader`; let x = W / 2 - c.measureText(s).width / 2; const lk = 1 - prog(t, q.t1 - 0.05, q.t1 + 0.6);
      [...s].forEach((ch, i) => { const on = easeOut(prog(t, q.t + 0.15 + i * 0.055, q.t + 0.5 + i * 0.055)), cw = c.measureText(ch).width; c.globalAlpha = (0.12 + 0.88 * on) * lk; c.shadowColor = "rgba(255,176,82,.9)"; c.shadowBlur = 60 * on; c.fillStyle = mix("#6c789f", "#ffe4ad", on); c.fillText(ch, x, 420); x += cw; }); c.shadowBlur = 0; c.globalAlpha = lk; c.textBaseline = "alphabetic";
      const e = easeOut(prog(t, q.t + 0.7, q.t + 1.2)); say(c, SERIES, W / 2, 640 + (1 - e) * 20, 76, { a: e });
    },
  };

  /* ================= the running order ================= */
  const SQ = [];
  const push = (t, kind, o = {}) => SQ.push({ t, kind, ...o });
  const SCN = new Set(["map", "together", "apart", "home", "years", "sign", "walks", "post", "money", "six", "word", "door", "quote"]);
  const caps = [];
  const PIC = {};
  await Promise.all(Object.keys(IMG).map((s) => new Promise((ok) => { const im = new Image(); im.onload = () => { PIC[s] = im; ok(); }; im.onerror = ok; im.src = IMG[s].src; })));
  /** a very wide picture fills the frame, the words go under it; others stand on the chapter's side */
  const zoneOf = (slot, side) => (V ? "V" : "R");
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
    if (tk.em) anim(sp, [{ backgroundSize: "0% 100%" }, { backgroundSize: "100% 100%" }], tk.s, Math.max(0.3, tk.e - tk.s), { ease: "out" });
  });
  function drawCaption({ l, b, hero, zk }) {
    const a = l.start - 0.25, el = h("div", `cap ${hero ? "hero" : "z" + zk}`, txt), tx = h("div", "cap-t", el);
    speak(tokens(tx, l, "cw"), l.tokens, 0.45);
    vis(el, a, b + 0.02);
    anim(tx, [{ opacity: 0 }, { opacity: 1 }], a, 0.18);
    out(tx, b);
    if (l === last && !V) { el.style.top = "335px"; el.style.height = "315px"; }
    fits.push([tx, hero ? { min: 54, max: 80, maxW: 1480, maxH: 200 } : V ? { min: 60, max: 100, maxW: 955, maxH: 385 } : zk === "W" ? { min: 46, max: 68, maxW: 1320, maxH: 190 } : { min: 54, max: 88, maxW: 764, maxH: l === last ? 310 : 440 }]);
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

  const S0 = V ? "V" : "R", S1 = V ? "V" : "R";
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
    anim(el, [{ opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1 }], x.S + 0.35, 0.55);
    out(el, x.in0 + 0.1, 0.2);
    fits.push([tx, { min: 60, max: V ? 118 : 128, maxW: V ? 950 : 1390, maxH: V ? 430 : 320 }]);
    runLines(x.body, x.side, x.E - 0.05, x.at, x.punch);
  });
  if (RC) runLines(RC.lines, S0, OU.start - 0.1);
  const last = OU.lines[OU.lines.length - 1], ctaAt = last.start - 0.35, fin = OU.lines.slice(0, -1);
  fin.forEach((l, k) => { const b = fin[k + 1] ? fin[k + 1].start - 0.12 : last.start - 0.15; if (V || K.lineSlots(l.id).length) return runLines([l], S1, b); push(l.start - 0.42, "plain"); bigLine(l, l.start - 0.1, b); });
  { const s = K.lineSlots(last.id)[0]; if (s != null && PIC[s]) push(ctaAt, "photo", { slot: s, l: last, zk: S1 }); else push(ctaAt, "home", { mark: "home", it: { title: "" }, l: last, zk: S1 }); }
  caps.push({ l: last, b: total + 1, zk: S1 });
  const ctaW = h("div", "pl-cta", stage);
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
  const D = 0.95;
  RUN.forEach((q, k) => {
    q.t1 = RUN[k + 1] ? RUN[k + 1].t : total + 5;
    q.d = Math.min(D, (q.t1 - q.t) * 0.9);
    q.zoomOut = k % 2;
    if (q.kind === "photo") K.useClip(q.slot, q.t, Math.min(total + 1, q.t1 + D + 0.05));
    if (k) cue(q.t, "whoosh", q.kind === "chap" ? 0.2 : 0.08);
  });
  /* where a picture is, and how it melts into the evening */
  const ZN = V ? { V: [0, 0, 1080, 1270] } : { R: [560, 0, 1360, 900] };
  const MASK = {};
  for (const [k, [, , zw, zh]] of Object.entries(ZN)) {
    const w = zw >> 2, hh = zh >> 2, [c, g] = off(w, hh), d = g.createImageData(w, hh);
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const X = x * 4, Y = y * 4, l = V ? 1 : clamp((X - 30 - (Y / zh) * 60) / 440, 0, 1), b = clamp((zh - 14 - Y) / (V ? 300 : 230), 0, 1); d.data[(y * w + x) * 4 + 3] = 255 * smooth(l) * smooth(b); }
    g.putImageData(d, 0, 0); MASK[k] = c;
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
    g.globalCompositeOperation = "destination-in"; g.drawImage(MASK[q.zk], 0, 0, zw, zh);
    c.drawImage(oP, x, y);
  }
  const BX = { R: [1360, 440, 0.9], V: [540, 660, 1] };
  const page = (c, t, q) => {
    if (q.kind === "photo") return photo(c, t, q);
    if (q.kind === "name") return SCENES.name(c, t, q);
    if (!q.mark) return;
    const [x, y, s] = BX[q.zk]; c.save(); c.translate(x, y); c.scale(s, s); SCENES[q.kind](c, t, q); c.restore();
  };
  /* the door opens: light in the middle, then the new page widens out of it; never a cut, never a blink */
  const [oA, gA] = off(W, H), [oB, gB] = off(W, H);
  const MX = V ? W / 2 : 1240, HALF = Math.max(MX, W - MX), FT = V ? 260 : 380;
  const wipe = (g, e, inn) => { const m = e * (HALF + FT), G = g.createLinearGradient(MX - HALF, 0, MX + HALF, 0); for (let k = 0; k <= 32; k++) { const u = k / 32, d = Math.abs(u - 0.5) * 2 * HALF, a = smooth(clamp((m - d) / FT, 0, 1)); G.addColorStop(u, `rgba(0,0,0,${(inn ? a : 1 - a).toFixed(3)})`); } g.globalCompositeOperation = "destination-in"; g.fillStyle = G; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over"; };
  const layer = (g, f) => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H); g.save(); f(); g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; };
  function frame(t) {
    let k = RUN.length - 1;
    while (k > 0 && RUN[k].t > t) k--;
    const q = RUN[k], pv = RUN[k - 1], p = pv ? clamp((t - q.t) / q.d, 0, 1) : 1;
    world(cx, t);
    if (p >= 1) { if (q.kind === "photo") return photo(cx, t, q); layer(gA, () => page(gA, t, q)); cx.drawImage(oA, 0, 0); return; }
    const e = easeInOut(p), over = q.kind === "photo" && pv.kind === "photo" && q.zk === pv.zk;
    layer(gB, () => page(gB, t, pv)); if (!over) wipe(gB, e, false);
    cx.drawImage(oB, 0, 0);
    layer(gA, () => page(gA, t, q)); wipe(gA, e, true);
    cx.drawImage(oA, 0, 0);
    const gl = Math.sin(Math.PI * clamp(p * 1.15, 0, 1)) * 0.3, ph = V ? 1180 : 860; if (gl > 0.01) for (const d of [-1, 1]) { const x = MX + d * e * HALF * 0.9, G = cx.createLinearGradient(x - 90, 0, x + 90, 0); G.addColorStop(0, "rgba(255,205,130,0)"); G.addColorStop(0.5, `rgba(255,214,150,${gl})`); G.addColorStop(1, "rgba(255,205,130,0)"); const Z = cx.globalCompositeOperation; cx.globalCompositeOperation = "lighter"; cx.fillStyle = G; cx.fillRect(x - 90, 0, 180, ph); cx.globalCompositeOperation = Z; }
  }

  /* ================= Pip: the channel's own mascot, always the original, up where the moon would be ================= */
  const host = K.mascot(stage, { size: 300 });
  host.el.classList.add("pl-host");
  const HX = V ? 930 : 152, HY = V ? 1500 : 214, HZ = V ? 0.62 : 0.5;
  let was = [HX, HY];
  const go = (t, x, y, k) => { host.place(t, 0.2, ...was, 0.001); host.place(t + 0.21, 0.001, x, y, 0.001).place(t + 0.23, 0.5, x, y, k, "springSoft"); was = [x, y]; };
  host.place(-0.02, 0.001, HX, HY, HZ);
  if (!V) {
    host.place(HK.end - 0.2, 0.22, HX, HY, 0.001);
    go(IT.start - 0.35, W / 2, 380, 1.2);
    go((IT.lines[1] || WS.lines[0]).start - 0.45, HX, HY, HZ);
    host.hop(IT.lines[0].start + 0.6).morph(WS.start, "search").morph(PR.start - 0.1, "check").morph(BD.start, "owl");
  }
  SEC.forEach((x) => { host.hop(x.tl.start + 0.4); const l = x.body.find((q) => x.punch.has(q.id)) || x.body[x.body.length - 1]; if (l) host.react(l.start + 0.7, l.start > HELP ? "love" : "hmm", { hold: 1.5 }); });
  host.react(last.start + 0.4, "love", { hold: 1.6 });

  /* a chapter is a front door in the dark with its lamp on */
  function chapter(c, t) {
    for (const x of SEC) {
      const a = smooth(prog(t, x.S, x.S + 0.6)) * (1 - smooth(prog(t, x.in0 - 0.1, x.in0 + 0.4))); if (a <= 0) continue;
      const X = V ? W / 2 : 1470, Y = V ? 1010 : 800, s = V ? 1.15 : 1; c.save(); c.globalAlpha = a; c.translate(X, Y); c.scale(s, s); c.globalCompositeOperation = "lighter"; blob(c, 0, -480, 470, "rgba(255,180,88,.5)"); c.globalCompositeOperation = "source-over";
      c.fillStyle = "#e9dcc4"; c.fillRect(-172, -470, 344, 480); c.fillStyle = x.S > HELP ? "#a5432f" : "#3b4b78"; c.fillRect(-142, -440, 284, 450); c.fillStyle = "rgba(10,14,28,.28)"; c.fillRect(-108, -404, 216, 170); c.fillRect(-108, -196, 216, 170); c.fillStyle = GOLD; c.beginPath(); c.arc(112, -212, 11, 0, TAU); c.fill(); const g = c.createLinearGradient(0, -20, 0, 10); g.addColorStop(0, "rgba(255,206,122,0)"); g.addColorStop(1, "rgba(255,214,140,.95)"); c.fillStyle = g; c.fillRect(-142, -20, 284, 30);
      c.fillStyle = "#b9a985"; c.fillRect(-212, 10, 424, 24); c.fillStyle = "#2a2f45"; c.fillRect(-7, -560, 14, 40); c.fillStyle = "#ffe9b4"; c.beginPath(); c.arc(0, -510, 24, 0, TAU); c.fill(); c.restore();
    }
  }

  /* ================= measure and run ================= */
  caps.forEach(drawCaption);
  await K.ready();
  await E.frame();
  fits.forEach(([el, o]) => K.fit(el, o));
  hook((t) => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; frame(t); chapter(cx, t); rain(cx, t); town(cx, t); });
  K.ctaBursts(cta, ctaW);
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
