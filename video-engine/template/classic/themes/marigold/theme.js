/* Marigold: the street outside a cinema, before dawn, on the day a film opens. Each picture arrives in a shower of marigold petals that
   settles into it; garlands swing overhead, one more with every chapter; along the bottom a crowd gathers from a handful to a street
   full of raised hands, while the sky behind them goes from night to sunrise.
   Script items ("> title | small line | scene"): clocks (each show's time, the hands turning back) · cutout (a giant cutout on bamboo;
   the second item sends a fan up with a garland) · fans (a club growing, one dot per person) · tickets (big numbers, a ticket garland) · word.
   One engine for 16:9 and 9:16 (V). Every frame is a pure function of t. */
(async () => {
  const { anim, set, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, total, h, esc, tr, tokens, IMG } = K;
  const V = !!K.VERTICAL;
  const W = V ? 1080 : 1920, H = V ? 1920 : 1080, TAU = Math.PI * 2;
  const stage = K.$("#stage");
  document.body.classList.add(V ? "mg-v" : "mg-h");
  const SERIES = B.series || "First Day, First Show";
  const smooth = (p) => p * p * (3 - 2 * p);
  await Promise.all(["800 90px Baloo2", "700 60px Baloo2", "600 40px Baloo2"].map((f) => document.fonts.load(f, "Aa8").catch(() => null)));
  const CREAM = "#fff3dc", GOLD = "#ffc21a", SAFF = "#ff8a1f", PINK = "#ff4d78", NIGHT = "#1a0820";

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
    return { s, i, b, tl, body, punch, at, S: b.start - 0.15, E: b.end, in0: body.length ? body[0].start - 0.42 : tl.end + 0.2, side: V ? "V" : "T" };
  });
  const n = SEC.length;

  /* ================= layers ================= */
  const off = (w, hh) => { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(hh); return [c, c.getContext("2d")]; };
  const cv = h("canvas", "mg-cv qa-skip", stage); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d");
  const txt = h("div", "mg-txt", stage);
  h("div", "mg-id", stage, `<i></i><b>${esc(B.channel)}</b><span>${esc(SERIES)}</span>`);

  /* ================= the street and the sky ================= */
  const rgb = (c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
  const mix = (a, b, p) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], p)))})`; };
  const blob = (g, x, y, r, col) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, col.replace(/[\d.]+\)$/, "0)")); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const dawn = (t) => smooth(clamp((t / total - 0.12) / 0.86, 0, 1));
  const STARS = (() => { const r = rand(5); return Array.from({ length: 90 }, () => [r() * W, r() * H * 0.62, 0.8 + r() * 1.8, r() * 6]); })();
  function sky(c, t) {
    const d = dawn(t), g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, mix("#160720", "#4a1440", d)); g.addColorStop(0.5, mix("#3a0d33", "#a12a48", d)); g.addColorStop(0.86, mix("#5c1636", "#ef7a35", d)); g.addColorStop(1, mix("#5c1636", "#f3994a", d));
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (const [x, y, z, p] of STARS) { c.fillStyle = `rgba(255,236,206,${(1 - d) * (0.35 + 0.25 * Math.sin(t * 1.3 + p))})`; c.beginPath(); c.arc(x, y, z, 0, TAU); c.fill(); }
    blob(c, W * 0.7, H * lerp(1.12, 0.84, d), V ? 760 : 860, `rgba(255,186,84,${lerp(0.2, 0.55, d)})`);
  }

  /* ================= marigolds ================= */
  const flower = (R, a, b, sd) => { const [q, g] = off(R * 2 + 4, R * 2 + 4), r = rand(sd); g.translate(R + 2, R + 2); for (let ring = 4; ring >= 0; ring--) { const n = 7 + ring * 3, rr = R * (0.16 + ring * 0.17); for (let i = 0; i < n; i++) { const k = (i / n) * TAU + ring * 0.5 + r() * 0.2; g.save(); g.rotate(k); g.translate(rr, 0); g.fillStyle = mix(a, b, clamp(ring / 4 + (r() - 0.5) * 0.35, 0, 1)); g.beginPath(); g.ellipse(0, 0, R * 0.2, R * 0.16, 0, 0, TAU); g.fill(); g.restore(); } } return q; };
  const FL = [flower(26, "#d9560a", "#ffb01f", 1), flower(26, "#e58a00", "#ffd84a", 2), flower(26, "#c23a08", "#ff8a1f", 3)];
  const bloom = (c, x, y, z, i) => c.drawImage(FL[i % 3], x - 28 * z, y - 28 * z, 56 * z, 56 * z);
  /** a garland between two points, hanging by sag, only its first part p */
  const swag = (c, x0, y0, x1, y1, sag, z, t, p = 1, s = 0) => { const n = Math.max(2, Math.round((Math.hypot(x1 - x0, y1 - y0) + sag * 0.9) / (34 * z))), N = Math.floor(n * p); for (let i = 0; i <= N; i++) { const u = i / n, x = lerp(x0, x1, u) + Math.sin(t * 0.8 + s + u * 3) * 4 * Math.sin(Math.PI * u), y = lerp(y0, y1, u) + sag * 4 * u * (1 - u) + Math.sin(t * 1.1 + s) * 5 * Math.sin(Math.PI * u); bloom(c, x, y, z, i % 7 === 3 ? 1 : i % 5 === 2 ? 2 : 0); } };
  const strand = (c, x, y, len, z, t, s) => { const n = Math.floor(len / (34 * z)); for (let i = 0; i <= n; i++) bloom(c, x + Math.sin(t * 0.9 + s) * i * 0.9, y + i * 34 * z, i === n ? z * 1.5 : z, i === n ? 1 : i % 4 === 2 ? 2 : 0); };
  function garlands(c, t) {
    let k = 0; for (const x of SEC) k += smooth(prog(t, x.S + 0.2, x.S + 1.6));
    const top = -12, A = V ? 0 : 900, w = V ? 270 : 255, n = 4;
    for (let i = 0; i < n; i++) swag(c, A + i * w, top, A + (i + 1) * w, top, 34, V ? 0.86 : 0.76, t, 1, i);
    for (let i = 0; i < SEC.length; i++) { const p = clamp(k - i, 0, 1); if (p > 0) strand(c, (V ? 1062 : 1898) - (i % 2 ? 0 : 0) - i * (V ? 46 : 42), -30 - 400 * (1 - p), (V ? 330 : 330) - i * 52, V ? 0.8 : 0.72, t, i); }
  }
  const PET = (() => { const r = rand(31); return Array.from({ length: 34 }, () => ({ x: r(), v: 34 + r() * 46, o: r(), z: 7 + r() * 8, w: 0.5 + r(), c: ["#ffb01f", "#ff8a1f", "#ffd84a", "#ff5a6e"][Math.floor(r() * 4)] })); })();
  const petal = (c, x, y, z, a, sq, col) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(1, sq); c.fillStyle = col; c.beginPath(); c.moveTo(-z, 0); c.quadraticCurveTo(0, -z * 0.9, z, 0); c.quadraticCurveTo(0, z * 0.9, -z, 0); c.fill(); c.restore(); };
  const drift = (c, t) => { c.globalAlpha = 0.8; for (const p of PET) { const y = ((p.o * (H + 80) + t * p.v) % (H + 80)) - 40; petal(c, p.x * W + Math.sin(t * p.w + p.o * 9) * 40, y, p.z, t * p.w + p.o * 6, 0.35 + 0.65 * Math.abs(Math.sin(t * p.w * 1.4 + p.o * 5)), p.c); } c.globalAlpha = 1; };

  /* ================= the crowd ================= */
  const person = (sd, arms) => { const [q, g] = off(150, 260), r = rand(sd); g.fillStyle = "#12050f"; g.strokeStyle = "#12050f"; g.lineCap = "round"; g.lineJoin = "round"; const cx0 = 75, hy = 118, hr = 21 + r() * 4;
    g.beginPath(); g.arc(cx0, hy, hr, 0, TAU); g.fill(); g.beginPath(); g.moveTo(cx0 - 46, 260); g.quadraticCurveTo(cx0 - 50, 152, cx0 - 14, 146); g.lineTo(cx0 + 14, 146); g.quadraticCurveTo(cx0 + 50, 152, cx0 + 46, 260); g.fill();
    if (r() < 0.35) { g.beginPath(); g.arc(cx0, hy + 6, hr + 7, Math.PI, TAU); g.lineTo(cx0 + hr + 8, hy + 40); g.lineTo(cx0 - hr - 8, hy + 40); g.fill(); }
    g.lineWidth = 15; for (const [on, d] of [[arms & 1, -1], [arms & 2, 1]]) if (on) { const e = 10 + r() * 14, u = r() * 22; g.beginPath(); g.moveTo(cx0 + d * 34, 166); g.lineTo(cx0 + d * (42 + e * 0.6), 112); g.lineTo(cx0 + d * (34 + e), 44 + u); g.stroke(); g.beginPath(); g.arc(cx0 + d * (34 + e), 36 + u, 10.5, 0, TAU); g.fill(); }
    return q; };
  const FOLK = [0, 1, 2, 3, 3, 1, 2, 3, 0, 3].map((a, i) => person(i + 3, a));
  /* fans wearing a paper crown, here and there */
  const CR = V ? { rows: [[1722, 0.98, 9], [1796, 1.16, 8], [1874, 1.36, 7]], x0: 250 } : { rows: [[930, 0.72, 21], [984, 0.86, 18], [1040, 1.02, 16]], x0: 225 };
  const MEN = (() => { const r = rand(44), o = []; CR.rows.forEach(([y, z, n], j) => { for (let i = 0; i < n; i++) o.push({ x: CR.x0 * (j === 0 ? 1 : j === 1 ? 0.98 : 0.95) + ((i + 0.5 + (r() - 0.5) * 0.4) / n) * (W - CR.x0 + 40), y: y + r() * 12, z: z * (0.92 + r() * 0.16), k: Math.floor(r() * 10), j, ph: r() * 6, crown: r() < 0.13, o: r() }); }); const by = [...o].sort((a, b) => a.o - b.o); by.forEach((m, i) => (m.at = i / o.length)); return o; })();
  function crowd(c, t) {
    const gh = V ? 420 : 250, g = c.createLinearGradient(0, H - gh, 0, H), d = dawn(t); g.addColorStop(0, "rgba(226,84,48,0)"); g.addColorStop(0.55, `rgba(${Math.round(lerp(196, 255, d))},${Math.round(lerp(62, 140, d))},${Math.round(lerp(66, 58, d))},.62)`); g.addColorStop(1, "rgba(110,24,50,.9)"); c.fillStyle = g; c.fillRect(0, H - gh, W, gh);
    const full = 0.3 + 0.9 * clamp(t / total / 0.86, 0, 1);
    for (const m of MEN) { const p = smooth(clamp((full - m.at) * 9, 0, 1)); if (p <= 0) continue; const b = Math.abs(Math.sin(t * 2.6 + m.ph)) * 9 * m.z, x = m.x, y = m.y + (1 - p) * 190 - b, w = 150 * m.z, hh = 260 * m.z;
      c.drawImage(FOLK[m.k], x - w / 2, y - 110 * m.z, w, hh);
      if (m.crown) { const q = m.z, cy = y - 110 * q + 101 * q; c.fillStyle = "#ffb81f"; c.beginPath(); c.moveTo(x - 20 * q, cy); c.lineTo(x - 24 * q, cy - 24 * q); c.lineTo(x - 10 * q, cy - 13 * q); c.lineTo(x, cy - 30 * q); c.lineTo(x + 10 * q, cy - 13 * q); c.lineTo(x + 24 * q, cy - 24 * q); c.lineTo(x + 20 * q, cy); c.closePath(); c.fill(); } }
  }

  /* ================= scenes: 16:9 is a box 1700 wide around (0,0), 9:16 is 960 wide ================= */
  const say = (c, s, x, y, z, o = {}) => { const a = o.a ?? 1; if (a <= 0) return; c.save(); c.globalAlpha *= a; c.textAlign = o.al || "center"; c.textBaseline = "alphabetic"; c.font = `${o.w || 800} ${z}px Baloo2`; const w = c.measureText(s).width; if (o.max && w > o.max) { z *= o.max / w; c.font = `${o.w || 800} ${z}px Baloo2`; } if (o.sh !== 0) { c.fillStyle = o.edge || "rgba(20,4,18,.85)"; c.fillText(s, x + z * 0.035, y + z * 0.05); } c.fillStyle = o.col || CREAM; c.fillText(s, x, y); c.restore(); };
  const pop = (t, a, d = 0.5) => { const p = clamp((t - a) / d, 0, 1); return p <= 0 ? 0 : p >= 1 ? 1 : 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2); };
  const mins = (s) => { const m = /(\d+):(\d+)/.exec(s); return m ? +m[1] * 60 + +m[2] : 0; };
  const num = (s) => parseFloat(String(s).replace(/,/g, "")) || 0;
  const wrapBy = (toks, m) => { const o = [[]]; let k = 0; for (const z of toks) { if (k && k + z.w.length > m) { o.push([]); k = 0; } o[o.length - 1].push(z); k += z.w.length + 1; } return o; };
  const rowsAt = (toks, m) => wrapBy(toks, m).map((q) => ({ s: q.map((z) => z.w).join(" "), a: q[0].s - 0.25, b: q[q.length - 1].e }));
  function clock(c, x, y, R, m, hot) {
    c.save(); c.translate(x, y); if (hot) blob(c, 0, 0, R * 2.1, `rgba(255,178,50,${0.5 * hot})`);
    c.fillStyle = "rgba(20,4,18,.55)"; c.beginPath(); c.arc(5, 9, R * 1.06, 0, TAU); c.fill(); c.fillStyle = hot ? GOLD : "#e8622a"; c.beginPath(); c.arc(0, 0, R * 1.06, 0, TAU); c.fill(); c.fillStyle = CREAM; c.beginPath(); c.arc(0, 0, R * 0.92, 0, TAU); c.fill();
    c.strokeStyle = "#5c1636"; c.lineCap = "round"; for (let i = 0; i < 12; i++) { c.save(); c.rotate((i / 12) * TAU); c.lineWidth = i % 3 ? R * 0.03 : R * 0.06; c.beginPath(); c.moveTo(0, -R * 0.8); c.lineTo(0, -R * (i % 3 ? 0.72 : 0.66)); c.stroke(); c.restore(); }
    for (const [a, l, w, col] of [[(m / 720) * TAU, 0.46, 0.11, "#5c1636"], [((m % 60) / 60) * TAU, 0.68, 0.07, "#c2261f"]]) { c.save(); c.rotate(a); c.strokeStyle = col; c.lineWidth = R * w; c.beginPath(); c.moveTo(0, R * 0.1); c.lineTo(0, -R * l); c.stroke(); c.restore(); }
    c.fillStyle = "#5c1636"; c.beginPath(); c.arc(0, 0, R * 0.08, 0, TAU); c.fill(); c.restore();
  }
  const fan = (c, x, y, z, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y - z * 0.42, z * 0.3, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x - z * 0.46, y + z * 0.5); c.quadraticCurveTo(x - z * 0.44, y - z * 0.1, x, y - z * 0.1); c.quadraticCurveTo(x + z * 0.44, y - z * 0.1, x + z * 0.46, y + z * 0.5); c.fill(); };
  const ticket = (c, x, y, a, z) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(z, z); c.fillStyle = "rgba(20,4,18,.4)"; c.fillRect(-37, -15, 78, 40); c.fillStyle = "#ffe2a0"; c.fillRect(-40, -20, 80, 40); c.fillStyle = "#c2261f"; c.fillRect(-40, -20, 80, 7); c.fillRect(-28, -4, 36, 5); c.fillRect(-28, 6, 26, 5); c.strokeStyle = "rgba(92,22,54,.6)"; c.lineWidth = 2; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(20, -13); c.lineTo(20, 20); c.stroke(); c.restore(); };
  /** the giant painted cutout: nobody's likeness, a figure with open arms on bamboo. (x, y) = feet, u = pixels in one foot */
  function cutout(c, t, x, y, u, up, climb) {
    const HH = 40 * u; c.save(); c.translate(x, y);
    c.save(); c.beginPath(); c.rect(-32 * u, -44 * u * up, 64 * u, 46 * u * up + 10); c.clip();
    c.lineCap = "round"; for (const [col, w, d] of [["#5a3413", 0.72, 0.12], ["#c98f45", 0.5, 0]]) { c.strokeStyle = col; c.lineWidth = u * w; for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo((i * 6 + d) * u, 0); c.lineTo((i * 6 + d) * u, -42.5 * u); c.stroke(); } for (let j = 1; j <= 6; j++) { c.beginPath(); c.moveTo(-20 * u, (-j * 6.8 + d) * u); c.lineTo(20 * u, (-j * 6.8 + d) * u); c.stroke(); } }
    /* one flat painted shape: open arms, a long coat, nobody's face */
    const limb = (P, w) => { c.lineWidth = w * u; c.beginPath(); c.moveTo(P[0][0] * u, P[0][1] * u); for (const q of P.slice(1)) c.lineTo(q[0] * u, q[1] * u); c.stroke(); };
    const shape = (g) => { c.lineCap = "round"; c.lineJoin = "round"; for (const k of [-1, 1]) { limb([[k * 3.4, -30.4], [k * 11, -31.8], [k * 18.4, -35.6]], 2.7 + g); limb([[k * 18.6, -35.8], [k * 20.2, -37]], 1.5 + g); limb([[k * 2.1, -17], [k * 3.1, -8], [k * 3.7, -1]], 2.9 + g); limb([[k * 3.7, -0.7], [k * 5.6, -0.7]], 1.4 + g); }
      c.beginPath(); c.moveTo(-1 * u, -33 * u); c.lineTo(-4.9 * u, -31.4 * u); c.quadraticCurveTo(-4 * u, -24 * u, -3.4 * u, -21 * u); c.lineTo(-5.6 * u, -11.5 * u); c.lineTo(-3.4 * u, -10.8 * u); c.lineTo(0, -17.5 * u); c.lineTo(3.4 * u, -10.8 * u); c.lineTo(5.6 * u, -11.5 * u); c.lineTo(3.4 * u, -21 * u); c.quadraticCurveTo(4 * u, -24 * u, 4.9 * u, -31.4 * u); c.lineTo(1 * u, -33 * u); c.closePath(); c.fill(); if (g) { c.lineWidth = g * u; c.stroke(); }
      limb([[0, -34], [0, -31.5]], 1.9 + g); c.beginPath(); c.ellipse(0, -36.6 * u, (1.95 + g / 2) * u, (2.55 + g / 2) * u, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(0.2 * u, -38.3 * u, (2.35 + g / 2) * u, (1.55 + g / 2) * u, -0.12, 0, TAU); c.fill(); };
    c.fillStyle = c.strokeStyle = "#ffe2a0"; shape(1.1); const G = c.createLinearGradient(0, -40 * u, 0, 0); G.addColorStop(0, "#7d1238"); G.addColorStop(0.5, "#c2261f"); G.addColorStop(1, "#4d0f3a"); c.fillStyle = c.strokeStyle = G; shape(0);
    c.fillStyle = "#ffc21a"; c.beginPath(); c.moveTo(-1.3 * u, -32.6 * u); c.lineTo(0, -25.5 * u); c.lineTo(1.3 * u, -32.6 * u); c.closePath(); c.fill(); for (const k of [-1, 1]) { c.beginPath(); c.ellipse(k * 0.92 * u, -36.7 * u, 0.78 * u, 0.5 * u, 0, 0, TAU); c.fill(); } c.fillRect(-0.4 * u, -36.95 * u, 0.8 * u, 0.22 * u);
    if (up >= 1) { const p = smooth(clamp((climb - 0.72) / 0.28, 0, 1)); if (p > 0) { const n = 34, N = Math.floor(n * p); for (let i = 0; i <= N; i++) { const k = i / n, xx = lerp(-3, 3, k), yy = -32.4 + 13 * Math.sin(Math.PI * k); bloom(c, xx * u, yy * u, u * 0.055, i % 4 === 2 ? 2 : 0); } } }
    c.restore();
    if (up > 0.9) { /* the height, and a person of ordinary size */
      const a = clamp((up - 0.9) * 10, 0, 1); c.globalAlpha *= a; c.strokeStyle = GOLD; c.lineWidth = 6; const X = -25 * u; c.beginPath(); c.moveTo(X, 0); c.lineTo(X, -HH); c.moveTo(X - 16, 0); c.lineTo(X + 16, 0); c.moveTo(X - 16, -HH); c.lineTo(X + 16, -HH); c.stroke();
      if (climb > 0) { const q = clamp(climb / 0.72, 0, 1), y1 = -31 * u * q; c.save(); c.translate(-11 * u + 4 * u * smooth(clamp((q - 0.86) / 0.14, 0, 1)), y1); c.strokeStyle = c.fillStyle = "#12050f"; c.lineWidth = u * 0.75; const w = q < 1 ? Math.sin(t * 9) : 0; c.beginPath(); c.arc(0, -5.1 * u, 0.85 * u, 0, TAU); c.fill(); c.beginPath(); c.moveTo(0, -4.2 * u); c.lineTo(0, -2.1 * u); c.moveTo(0, -3.8 * u); c.lineTo((0.9 + 0.3 * w) * u, (-5.6 + 0.6 * w) * u); c.moveTo(0, -3.8 * u); c.lineTo((-0.9 + 0.3 * w) * u, (-5.2 - 0.6 * w) * u); c.moveTo(0, -2.1 * u); c.lineTo(0.8 * u, (-0.3 + 0.4 * w) * u); c.moveTo(0, -2.1 * u); c.lineTo(-0.8 * u, (-0.3 - 0.4 * w) * u); c.stroke(); if (climb < 0.74) for (let i = 0; i < 9; i++) { const k = (i / 9) * TAU; bloom(c, Math.cos(k) * 1.5 * u, -3.4 * u + Math.sin(k) * 1.1 * u, u * 0.032, i % 3); } c.restore(); }
      else { c.strokeStyle = c.fillStyle = "#12050f"; c.save(); c.translate(-14.5 * u, 0); c.beginPath(); c.arc(0, -5.1 * u, 0.7 * u, 0, TAU); c.fill(); c.lineWidth = u * 1.3; c.beginPath(); c.moveTo(0, -3.7 * u); c.lineTo(0, -2.4 * u); c.stroke(); c.lineWidth = u * 0.6; c.beginPath(); c.moveTo(-0.2 * u, -2.2 * u); c.lineTo(-0.5 * u, 0); c.moveTo(0.2 * u, -2.2 * u); c.lineTo(0.5 * u, 0); c.stroke(); c.restore(); } }
    c.restore();
  }
  const SCENES = {
    clocks(c, t, q) {
      const n = q.all; q.marks.forEach((m, i) => { const a = m.l.start - 0.2, p = i ? pop(t, a - 0.1) : pop(t, q.t + 0.45); if (p <= 0) return; const lastOne = i === n - 1, from = i ? mins(q.marks[i - 1].it.title) : 720, v = lerp(from, mins(m.it.title), easeInOut(prog(t, a + 0.1, a + 1))), hot = lastOne ? smooth(prog(t, a + 0.8, a + 1.4)) : 0;
        const x = V ? (i % 2 ? 235 : -235) : (i - (n - 1) / 2) * 400, y = V ? -270 + Math.floor(i / 2) * 445 : -70, R = (V ? 132 : 138) * (1 + 0.1 * hot); c.save(); c.translate(x, y); c.scale(p, p); clock(c, 0, 0, R, v, hot); say(c, m.it.title, 0, R + (V ? 92 : 96), V ? 90 : 96, { col: hot > 0.5 ? GOLD : CREAM }); say(c, m.it.body, 0, R + (V ? 142 : 148), V ? 48 : 48, { w: 700, col: "#ffd9b0" }); c.restore(); });
    },
    cutout(c, t, q) { const [A, Z] = q.marks, up = easeInOut(prog(t, A.t + 0.4, A.t + 1.7)), cl = Z ? prog(t, Z.t + 0.2, Math.max(Z.t + 2.6, Z.l.end - 0.3)) : 0, u = V ? 18.6 : 16.6, x = V ? 70 : 478, y = V ? 470 : 500; cutout(c, t, x, y, u, up, cl); const a = smooth(prog(t, A.t + 1.4, A.t + 1.9)); if (V) say(c, A.it.title, -395, -330, 96, { a, col: GOLD, al: "left" }); else { say(c, A.it.title, x - 27.5 * u, y - 24 * u, 150, { a, col: GOLD, al: "right" }); say(c, A.it.body, x - 27.5 * u, y - 19.6 * u, 54, { a, w: 700, al: "right" }); } },
    fans(c, t, q) {
      let k = 0; while (k + 1 < q.marks.length && t >= q.marks[k + 1].l.start - 0.1) k++;
      const m = q.marks[k], a = k ? m.l.start - 0.1 : q.t + 0.5, prev = k ? num(q.marks[k - 1].it.title) : 0, v = Math.round(lerp(prev, num(m.it.title), easeOut(prog(t, a, a + (num(m.it.title) > 900 ? 1.9 : 0.8))))), C = V ? 40 : 50, sx = V ? 23.4 : 20.4, sy = V ? 25 : 21.4, X = V ? -((C - 1) * sx) / 2 : -190, Y = V ? -170 : -215;
      for (let i = 0; i < Math.min(1100, v); i++) { const n = i, col = Math.floor(n / 22) , row = n % 22, cc = V ? n % C : col, rr = V ? Math.floor(n / C) : row; fan(c, X + cc * sx, Y + rr * sy, V ? 22 : 19, i < 50 ? GOLD : i < 200 ? SAFF : i < 300 ? PINK : ["#ffe2a0", "#ffc21a", "#ff9a3c"][(i * 7) % 3]); }
      const s = v.toLocaleString("en-IN") + (num(m.it.title) > 900 && v >= 1100 ? "+" : ""); if (V) { say(c, s, 0, -300, 190, { col: GOLD, max: 860 }); say(c, m.it.body, 0, -232, 60, { w: 700 }); } else { say(c, s, -510, 40, 230, { col: GOLD, max: 540 }); say(c, m.it.body, -510, 130, 72, { w: 700 }); }
    },
    tickets(c, t, q) {
      const n = V ? 13 : 21, Y = V ? -330 : -215, pp = easeOut(prog(t, q.t + 0.3, q.t + 1.8)); for (let i = 0; i < n * pp; i++) { const u = i / (n - 1), x = (u - 0.5) * (V ? 900 : 1580), y = Y + 4 * (V ? 130 : 95) * u * (1 - u) + Math.sin(t * 1.1 + i * 0.4) * 4; ticket(c, x, y, (0.5 - u) * 0.75 + Math.sin(t * 1.3 + i) * 0.05, V ? 1 : 1.02); }
      let k = 0; while (k + 1 < q.marks.length && t >= q.marks[k + 1].t) k++; const m = q.marks[k], a = k ? m.t : q.t + 0.4, p = pop(t, a + 0.1); if (p <= 0) return; c.save(); c.translate(0, V ? 80 : 95); c.scale(p, p); say(c, m.it.title, 0, 0, V ? 220 : 240, { col: GOLD, max: V ? 900 : 1500 }); say(c, m.it.body, 0, V ? 92 : 88, V ? 58 : 60, { w: 700, max: V ? 920 : 1500 }); c.restore();
    },
    word(c, t, q) { const m = q.marks[q.marks.length - 1]; const p = pop(t, m.t + 0.3); c.save(); c.scale(p || 0.001, p || 0.001); say(c, m.it.title, 0, 40, 230, { max: V ? 920 : 1500, col: GOLD }); c.restore(); },
    plain() {},
    chap(c, t, q) { const R0 = rowsAt(SEC[q.i].tl.tokens, V ? 13 : 22), z = V ? 168 : R0.length > 1 ? 170 : 200, y0 = V ? 760 : 450; R0.forEach((x, i) => { const p = pop(t, x.a, 0.45); if (p <= 0) return; c.save(); c.translate(W / 2, y0 + (i - (R0.length - 1) / 2) * z * 1.02); c.scale(p, p); say(c, x.s, 0, z * 0.3, z, { max: V ? 960 : 1560, col: i === R0.length - 1 ? GOLD : CREAM }); c.restore(); }); const y = y0 + (R0.length / 2) * z + 30; swag(c, W / 2 - (V ? 420 : 560), y, W / 2 + (V ? 420 : 560), y, 60, V ? 1.15 : 1.1, t, easeOut(prog(t, q.t + 0.5, q.t + 1.6))); },
    name(c, t, q) { const p = pop(t, q.t + 0.35, 0.6); c.save(); c.translate(W / 2, 430); c.scale(p || 0.001, p || 0.001); say(c, B.channel, 0, 60, 250, { max: 1500, col: GOLD }); c.restore(); say(c, SERIES, W / 2, 620, 96, { a: smooth(prog(t, q.t + 0.9, q.t + 1.3)), max: 1300, w: 700 }); swag(c, 420, 665, 1500, 665, 70, 1.1, t, easeOut(prog(t, q.t + 0.6, q.t + 1.7))); },
  };

  /* ================= the running order ================= */
  const SQ = [];
  const push = (t, kind, o = {}) => SQ.push({ t, kind, ...o });
  const SCN = new Set(["clocks", "cutout", "fans", "tickets", "word"]);
  const caps = [];
  const PIC = {};
  await Promise.all(Object.keys(IMG).map((s) => new Promise((ok) => { const im = new Image(); im.onload = () => { PIC[s] = im; ok(); }; im.onerror = ok; im.src = IMG[s].src; })));
  /** a very wide picture fills the frame, the words go under it; others stand on the chapter's side */
  const zoneOf = (slot, side) => (V ? "V" : PIC[slot] && PIC[slot].width / PIC[slot].height > 1.7 ? side : side);
  /** a stand-in picture always says so: "10. Baby face (ref: a wild baby, not Pablito) | wide" in the script's # IMAGES */
  const refOf = (slot) => { const m = /\((ref|note): ([^)]+)\)/.exec((B.images && B.images[slot] && B.images[slot].label) || ""); return { title: m ? (m[1] === "ref" ? "For reference: " : "") + m[2] : "", ref: 1 }; };
  let lastZ = V ? "V" : "T";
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
    if (l === last && !V) el.classList.add("lst");
    fits.push([tx, hero ? { min: 54, max: 80, maxW: 1480, maxH: 200 } : V ? { min: 66, max: 112, maxW: 965, maxH: 385 } : { min: 54, max: 92, maxW: 1030, maxH: l === last ? 190 : 285 }]);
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

  const S0 = V ? "V" : "T", S1 = S0;
  runLines(HK.lines, S0, HK.end - 0.05);
  SQ[0].t = -2;
  if (!V) {
    push(HK.end - 0.1, "name");
    cue(HK.end + 0.1, "chime", 0.4);
    push(IT.start - 0.35, "plain");
    caps.push({ l: IT.lines[0], b: (IT.lines[1] || WS.lines[0]).start - 0.24, hero: 1 });
    runLines([...IT.lines.slice(1), ...WS.lines, ...PR.lines, ...BD.lines], S0, SEC[0].S);
  }
  SEC.forEach((x) => {
    push(x.S - 0.1, "chap", { i: x.i });
    runLines(x.body, x.side, x.E - 0.05, x.at, x.punch);
  });
  if (RC) runLines(RC.lines, S1, OU.start - 0.1);
  const last = OU.lines[OU.lines.length - 1], ctaAt = last.start - 0.35, fin = OU.lines.slice(0, -1);
  fin.forEach((l, k) => { const b = fin[k + 1] ? fin[k + 1].start - 0.12 : last.start - 0.15; if (V || K.lineSlots(l.id).length) return runLines([l], S1, b); push(l.start - 0.42, "plain"); bigLine(l, l.start - 0.1, b); });
  const lastPic = K.lineSlots(last.id).filter((q) => PIC[q])[0];
  if (lastPic != null) push(ctaAt, "photo", { slot: lastPic, l: last, zk: S1 }); else push(ctaAt, "plain");
  caps.push({ l: last, b: total + 1, zk: S1 });
  const ctaW = h("div", "mg-cta", stage);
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
    if (p && q.kind === "photo" && p.slot === q.slot && p.zk === q.zk && !q.ghost === !p.ghost) return;
    q.marks = q.mark ? [{ ...q }] : [];
    if (q.mark && q.l) { const x = SEC.find((z) => z.at[q.l.id]); q.all = x ? Object.values(x.at).filter((it) => it.icon === q.kind).length : 1; }
    RUN.push(q);
  });
  const D = 1.1;
  RUN.forEach((q, k) => {
    q.t1 = RUN[k + 1] ? RUN[k + 1].t : total + 5;
    q.d = Math.min(D, (q.t1 - q.t) * 0.9);
    q.zoomOut = k % 2;
    if (q.kind === "photo") K.useClip(q.slot, q.t, Math.min(total + 1, q.t1 + D + 0.05));
    if (k) cue(q.t, "whoosh", q.kind === "chap" ? 0.2 : 0.08);
  });
  /* ================= one frame: the page, the petals that bring the next one, then crowd and garlands ================= */
  const [LA, la] = off(W, H);
  const MW = W / 4, MH = H / 4, [MC, mc] = off(MW, MH);
  /** an upright photo stands on the right, melting into its own colours; it is laid out once */
  const LAID = {}, wideOf = (im) => im.width / im.height > 1.3;
  function laid(slot) {
    if (LAID[slot]) return LAID[slot]; const im = PIC[slot], [q, g] = off(W, H), k = Math.max(W / im.width, H / im.height) * 1.15; g.filter = "blur(38px) brightness(.5) saturate(1.15)"; g.drawImage(im, (W - im.width * k) / 2, (H - im.height * k) / 2, im.width * k, im.height * k); g.filter = "none";
    const hh = Math.min(960, im.height * Math.min(1.35, 1080 / im.width) * 1.0), w = (im.width * hh) / im.height, [p, pg] = off(w, hh); pg.drawImage(im, 0, 0, w, hh); pg.globalCompositeOperation = "destination-in"; for (const [x0, y0, x1, y1, st] of [[0, 0, w, 0, [0, 0.2, 0.84, 1]], [0, 0, 0, hh, [0, 0.05, 0.72, 1]]]) { const G = pg.createLinearGradient(x0, y0, x1, y1); G.addColorStop(st[0], "rgba(0,0,0,0)"); G.addColorStop(st[1], "#000"); G.addColorStop(st[2], "#000"); G.addColorStop(st[3], "rgba(0,0,0,0)"); pg.fillStyle = G; pg.fillRect(0, 0, w, hh); }
    g.drawImage(p, 1340 - w / 2, 34); return (LAID[slot] = q);
  }
  const SHADE = (() => { const [q, g] = off(W, H); let G; if (V) { G = g.createLinearGradient(0, 860, 0, 1300); G.addColorStop(0, "rgba(26,8,32,0)"); G.addColorStop(0.65, "rgba(26,8,32,.8)"); G.addColorStop(1, "rgba(26,8,32,1)"); g.fillStyle = G; g.fillRect(0, 860, W, H - 860); } else { G = g.createRadialGradient(300, 860, 60, 300, 860, 960); G.addColorStop(0, "rgba(26,8,32,.92)"); G.addColorStop(0.5, "rgba(26,8,32,.62)"); G.addColorStop(1, "rgba(26,8,32,0)"); g.fillStyle = G; g.fillRect(0, 0, W, H); G = g.createLinearGradient(0, 620, 0, H); G.addColorStop(0, "rgba(26,8,32,0)"); G.addColorStop(0.7, "rgba(26,8,32,.8)"); G.addColorStop(1, "rgba(26,8,32,.92)"); g.fillStyle = G; g.fillRect(0, 620, W, 460); } G = g.createLinearGradient(0, 0, 0, V ? 300 : 210); G.addColorStop(0, V ? "rgba(26,8,32,1)" : "rgba(26,8,32,.5)"); if (V) G.addColorStop(0.5, "rgba(26,8,32,1)"); G.addColorStop(1, "rgba(26,8,32,0)"); g.fillStyle = G; g.fillRect(0, 0, W, V ? 300 : 210); return q; })();
  function photo(c, t, q) {
    const im0 = PIC[q.slot], clip = K.isClip(q.slot), up = !V && !clip && !wideOf(im0), im = up ? laid(q.slot) : K.clipFrame(q.slot, t) || im0, y0 = V ? 150 : 0, bh = V ? 1170 : H;
    const p = clamp((t - q.t) / (q.t1 + D - q.t), 0, 1), z = clip ? 1.01 : q.zoomOut ? lerp(1.09, 1.01, p) : lerp(1.01, 1.09, p), k = Math.max(W / im.width, bh / im.height) * z, w = im.width * k, hh = im.height * k;
    if (V) { c.fillStyle = NIGHT; c.fillRect(0, 0, W, H); } c.drawImage(im, (W - w) / 2, y0 + (bh - hh) * (V ? 0 : 0.4), w, hh); c.drawImage(SHADE, 0, 0);
  }
  const BOX = V ? [540, 650, 1] : [960, 360, 1];
  const page = (c, t, q) => { if (q.kind === "photo") return photo(c, t, q); sky(c, t); if (q.kind === "name" || q.kind === "chap") return SCENES[q.kind](c, t, q); if (!q.mark) return; c.save(); c.translate(BOX[0], BOX[1]); SCENES[q.kind](c, t, q); c.restore(); };
  /* the shower: every petal lands at its own moment and the new picture opens out from where it landed */
  const LAND = (() => { const r = rand(77), nx = V ? 11 : 19, ny = V ? 19 : 11, o = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = ((i + 0.5 + (r() - 0.5) * 0.7) / nx) * W, y = ((j + 0.5 + (r() - 0.5) * 0.7) / ny) * H; o.push({ x, y, at: 0.12 + 0.44 * ((y / H) * 0.62 + (x / W) * 0.2 + r() * 0.18), z: 16 + r() * 17, a: r() * 6, w: 2 + r() * 3, s: (r() - 0.5) * 300, c: ["#ffb01f", "#ff8a1f", "#ffd84a", "#f2542d"][Math.floor(r() * 4)] }); } return o; })();
  const REACH = Math.max(W, H) * 0.105 + 40;
  function shower(c, t, p) { for (const l of LAND) { const f = (p - l.at + 0.26) / 0.26, g = (p - l.at) / 0.34; if (f <= 0 || g >= 1) continue; const u = Math.min(1, f), y = l.y - (1 - u) * (V ? 760 : 560) + Math.max(0, g) * 60, x = l.x + (1 - u) * l.s; c.globalAlpha = Math.min(1, f * 3) * (g > 0 ? 1 - g : 1); petal(c, x, y, l.z, l.a + p * l.w * 3, 0.45 + 0.55 * Math.abs(Math.sin(l.a + p * l.w * 4)), l.c); } c.globalAlpha = 1; }
  function frame(t) {
    let k = RUN.length - 1; while (k > 0 && RUN[k].t > t) k--;
    const q = RUN[k], pv = RUN[k - 1], p = pv ? clamp((t - q.t) / q.d, 0, 1) : 1, c = cx;
    if (p >= 1) page(c, t, q);
    else {
      page(c, t, pv);
      mc.globalCompositeOperation = "source-over"; mc.clearRect(0, 0, MW, MH); if (p > 0.9) { mc.fillStyle = `rgba(0,0,0,${(p - 0.9) * 10})`; mc.fillRect(0, 0, MW, MH); }
      for (const l of LAND) { const g = clamp((p - l.at) / 0.4, 0, 1); if (g <= 0) continue; const R = (REACH * 1.5 * easeOut(g)) / 4, G = mc.createRadialGradient(l.x / 4, l.y / 4, 0, l.x / 4, l.y / 4, R); G.addColorStop(0, `rgba(0,0,0,${Math.min(1, g * 2)})`); G.addColorStop(0.55, `rgba(0,0,0,${Math.min(1, g * 2) * 0.9})`); G.addColorStop(1, "rgba(0,0,0,0)"); mc.fillStyle = G; mc.fillRect(l.x / 4 - R, l.y / 4 - R, R * 2, R * 2); }
      la.setTransform(1, 0, 0, 1, 0, 0); la.globalCompositeOperation = "source-over"; la.globalAlpha = 1; la.clearRect(0, 0, W, H); page(la, t, q); la.setTransform(1, 0, 0, 1, 0, 0); la.globalAlpha = 1; la.globalCompositeOperation = "destination-in"; la.drawImage(MC, 0, 0, W, H); la.globalCompositeOperation = "source-over";
      c.drawImage(LA, 0, 0); shower(c, t, p);
    }
    crowd(c, t); drift(c, t); garlands(c, t);
  }

  /* ================= Pip: the channel's own mascot, always the original, in front of the crowd ================= */
  const host = K.mascot(stage, { size: 300 });
  host.el.classList.add("mg-host");
  const HX = V ? 150 : 140, HY = V ? 1765 : 960, HZ = V ? 0.72 : 0.54;
  let was = [HX, HY];
  const go = (t, x, y, k) => { host.place(t, 0.2, ...was, 0.001); host.place(t + 0.21, 0.001, x, y, 0.001).place(t + 0.23, 0.5, x, y, k, "springSoft"); was = [x, y]; };
  host.place(-0.02, 0.001, HX, HY, HZ);
  if (!V) { host.place(HK.end - 0.2, 0.22, HX, HY, 0.001); go(IT.start - 0.35, W / 2, 350, 1.15); go((IT.lines[1] || WS.lines[0]).start - 0.45, HX, HY, HZ); host.hop(IT.lines[0].start + 0.6); }
  SEC.forEach((x) => { host.hop(x.tl.start + 0.4); const l = x.body[x.body.length - 1]; if (l) host.react(l.start + 0.8, "love", { hold: 1.5 }); });
  host.react(last.start + 0.4, "love", { hold: 1.6 });

  /* ================= measure and run ================= */
  caps.forEach(drawCaption);
  await K.ready();
  await E.frame();
  fits.forEach(([el, o]) => K.fit(el, o));
  hook((t) => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; frame(t); });
  K.ctaBursts(cta, ctaW);
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
