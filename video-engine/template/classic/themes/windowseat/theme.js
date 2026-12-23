/* Window seat: a New Year film told from a night train. The country slides past the glass, night turns into the first morning, and
   a line of small station lights on the window sill counts the years. Pictures arrive with the light of a passing lamp and melt
   into the moving landscape. Titles are flipped up, letter by letter, on an old station board.
   Script items ("> title | small line | scene"): board (the board flips to a year or a word) · fog (a word written on the misty
   glass) · clear (a hand wipes the glass clean) · glass (the line's picture appears as a reflection in the window) · word.
   One engine for 16:9 and 9:16 (V). Every frame is a pure function of t. */
(async () => {
  const { anim, set, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, total, h, esc, tr, tokens, IMG } = K;
  const V = !!K.VERTICAL;
  const W = V ? 1080 : 1920, H = V ? 1920 : 1080, TAU = Math.PI * 2;
  const stage = K.$("#stage");
  document.body.classList.add(V ? "ws-v" : "ws-h");
  const SERIES = B.series || "One Last Ride";
  const smooth = (p) => p * p * (3 - 2 * p);
  await Promise.all(["700 60px Bricolage", "800 90px Bricolage", "700 100px SpaceGrotesk", "700 100px Caveat", "600 30px SpaceGrotesk"].map((f) => document.fonts.load(f, "Aa8").catch(() => null)));
  const CREAM = "#fdf4e6", GOLD = "#ffcb74";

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
  const cv = h("canvas", "ws-cv qa-skip", stage); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d");
  const txt = h("div", "ws-txt", stage);
  h("div", "ws-id", stage, `<i></i><b>${esc(B.channel)}</b><span>${esc(SERIES)}</span>`);

  /* ================= outside: the country going by, from deep night to the first morning ================= */
  const rgb = (c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
  const mix = (a, b, p) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], p)))})`; };
  const blob = (g, x, y, r, col) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, col.replace(/[\d.]+\)$/, "0)")); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const SILL = V ? 1650 : 952, HZ0 = V ? 1330 : 730;
  const MORN = V ? total * 2 : SEC[n - 1].S - 0.4;
  const dawn = (t) => clamp(0.16 * prog(t, 0, MORN) + 0.84 * smooth(prog(t, MORN, MORN + 13)), 0, 1);
  const SKY = [["#070d22", "#111b3d", "#24305a"], ["#141a3e", "#3c3563", "#8a5570"], ["#33457a", "#c07f86", "#ffc27e"], ["#3c5f94", "#b97e80", "#ffc685"]];
  const skyAt = (u) => { const x = clamp(u, 0, 1) * 3, k = Math.min(2, Math.floor(x)); return SKY[k].map((v, i) => mix(v, SKY[k + 1][i], x - k)); };
  let LG = null;
  function sky(c, t) {
    const u = dawn(t), key = Math.round(u * 400);
    if (!LG || LG.key !== key) { const [q, g] = LG ? [LG.c, LG.g] : off(W, H), [a, b, d] = skyAt(u), z = g.createLinearGradient(0, 0, 0, HZ0 + 60); z.addColorStop(0, a); z.addColorStop(0.6, b); z.addColorStop(1, d); g.globalAlpha = 1; g.fillStyle = z; g.fillRect(0, 0, W, H); LG = { key, c: q, g }; }
    c.drawImage(LG.c, 0, 0);
    const st = 1 - smooth(clamp(u * 2.4, 0, 1)); if (st > 0) for (const [x, y, s, p] of STARS) { c.globalAlpha = st * (0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.3 + p))); c.fillStyle = "#fff"; c.fillRect(x, y, s, s); } c.globalAlpha = 1;
    const mx = V ? 800 : 1690, my = V ? 330 : 150; if (st > 0) { c.globalAlpha = st; blob(c, mx, my, 210, "rgba(190,206,255,.22)"); c.fillStyle = "#f3efdf"; c.beginPath(); c.arc(mx, my, 40, 0, TAU); c.fill(); c.globalAlpha = 1; }
    const sr = smooth(clamp((u - 0.42) / 0.58, 0, 1)); if (sr > 0) { const sx = V ? 540 : 1330, sy = HZ0 + 70 - sr * 170; c.globalCompositeOperation = "lighter"; blob(c, sx, sy, 760, `rgba(255,170,90,${0.5 * sr})`); c.globalCompositeOperation = "source-over"; c.fillStyle = "#fff3cf"; c.beginPath(); c.arc(sx, sy, 74, 0, TAU); c.fill(); }
  }
  const STARS = (() => { const r = rand(8); return Array.from({ length: 150 }, () => [r() * W, r() * HZ0 * 0.85, 1.4 + r() * 2.4, r() * 9]); })();
  /* three bands of land, each drawn once for the night and once for the morning; they tile, and slide at their own speed */
  const TILE = 2880, LAND = [[70, 15, 190, ["#1a2550", "#8f7a9b"], 1], [150, 62, 90, ["#0f1838", "#5a5f6e"], 2], [250, 250, 60, ["#080e22", "#2f3a34"], 5]].map(([y, v, amp, col, k], L) => ({ y, v, s: col.map((q, day) => {
    const [cc, g] = off(TILE, 620), r = rand(90 + L), y0 = 200, hh = (x) => { const a = (x / TILE) * TAU; return y0 - amp * (0.5 + 0.28 * Math.sin(a * (k + 1) + L) + 0.17 * Math.sin(a * (2 * k + 3) + 2 * L) + 0.05 * Math.sin(a * (5 * k + 6))); };
    const z = g.createLinearGradient(0, 60, 0, 620); z.addColorStop(0, q); z.addColorStop(1, day ? mix(q, "#1d2420", 0.55) : mix(q, "#04070f", 0.7)); g.fillStyle = z; g.beginPath(); g.moveTo(0, 620); for (let x = 0; x <= TILE; x += 8) g.lineTo(x, hh(x)); g.lineTo(TILE, 620); g.fill();
    if (L === 2) for (let i = 0; i < 46; i++) { const x = r() * TILE, s = 34 + r() * 74; for (const X of [x - TILE, x, x + TILE]) { g.fillStyle = q; g.beginPath(); if (i % 3) { g.ellipse(X, hh(x) - s * 0.35, s * 0.62, s * 0.72, 0, 0, TAU); } else { g.moveTo(X - s * 0.36, hh(x) + 8); g.lineTo(X, hh(x) - s * 1.7); g.lineTo(X + s * 0.36, hh(x) + 8); } g.fill(); } }
    if (L === 1 && !day) for (let i = 0; i < 9; i++) { const x0 = (i + 0.3 + r() * 0.4) * TILE / 9, m = 3 + Math.floor(r() * 7); for (let j = 0; j < m; j++) { const x = x0 + (r() - 0.5) * 150, yy = hh(x) + 16 + r() * 42; blob(g, x, yy, 26, "rgba(255,186,92,.5)"); g.fillStyle = "#ffdf9c"; g.fillRect(x - 3, yy - 3, 6 + r() * 3, 6); } }
    return cc; }) }));
  const shade = (c, t) => { const a = smooth(clamp((dawn(t) - 0.35) / 0.5, 0, 1)); if (a <= 0) return; const g = c.createLinearGradient(0, 0, V ? 0 : 1250, V ? H : 0); if (V) { g.addColorStop(0.4, "rgba(20,18,48,0)"); g.addColorStop(0.62, `rgba(20,18,48,${0.6 * a})`); g.addColorStop(1, `rgba(20,18,48,${0.6 * a})`); } else { g.addColorStop(0, `rgba(20,18,48,${0.72 * a})`); g.addColorStop(0.55, `rgba(20,18,48,${0.5 * a})`); g.addColorStop(1, "rgba(20,18,48,0)"); } c.fillStyle = g; c.fillRect(0, 0, W, H); };
  function world(c, t) {
    sky(c, t); const u = dawn(t), dy = smooth(clamp((u - 0.12) / 0.75, 0, 1));
    for (const L of LAND) { const x0 = -((t + 30) * L.v) % TILE, y = HZ0 - 200 + L.y * (V ? 1.15 : 0.8) - 40; for (let k = 0; k < 2; k++) { const x = x0 + k * TILE; if (x > W || x < -TILE) continue; c.globalAlpha = 1; c.drawImage(L.s[0], x, y); if (dy > 0) { c.globalAlpha = dy; c.drawImage(L.s[1], x, y); } } } c.globalAlpha = 1;
    /* the wire beside the track, and its poles */
    const span = 2100, sp = 620, px = W + 200 - (((t + 9) * sp) % span), col = mix("#050915", "#2b2a2c", dy); c.strokeStyle = col; c.lineWidth = 3; for (const h0 of [0, 26]) { c.beginPath(); for (let q = -2; q < 2; q++) { const a = px + q * span; c.moveTo(a, HZ0 - 330 + h0); c.quadraticCurveTo(a + span / 2, HZ0 - 170 + h0, a + span, HZ0 - 330 + h0); } c.globalAlpha = 0.55; c.stroke(); } for (const a of [px, px - span]) { const G = c.createLinearGradient(a - 26, 0, a + 26, 0); G.addColorStop(0, "rgba(6,10,20,0)"); G.addColorStop(0.5, `rgba(${dy > 0.5 ? "40,36,38" : "6,10,20"},.85)`); G.addColorStop(1, "rgba(6,10,20,0)"); c.globalAlpha = 1; c.fillStyle = G; c.fillRect(a - 26, HZ0 - 420, 52, 900); }
    /* the carriage lamp, mirrored in the glass */
    c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.5 * (1 - dy); blob(c, W * 0.24, V ? 210 : 120, 260, "rgba(255,190,110,.20)"); blob(c, W * 0.86, V ? 250 : 150, 200, "rgba(255,190,110,.14)"); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; shade(c, t);
  }

  /* ================= inside: the sill, a cup of tea, and the line of years ================= */
  const YRS = Array.from({ length: 11 }, (_, i) => 2017 + i), X0 = V ? 330 : 330, X1 = V ? 1010 : 1590, SY = SILL + (V ? 70 : 38);
  const YL = []; /* [time, stop]: a board that shows a year moves the train there */
  const stopAt = (t) => { if (!YL.length) return prog(t, 0, total) * 9; let a = 0, v = 0; for (const [s, y] of YL) { v = lerp(v, y, easeInOut(prog(t, s, s + 1.6))); a = s; } return v; };
  const [SB] = (() => { const h0 = H - SILL + 20, [q, g] = off(W, h0), z = g.createLinearGradient(0, 0, 0, h0); z.addColorStop(0, "#5a3a26"); z.addColorStop(0.09, "#7b5233"); z.addColorStop(0.13, "#3c2618"); z.addColorStop(1, "#1a100b"); g.fillStyle = z; g.fillRect(0, 0, W, h0); const r = rand(4); for (let i = 0; i < 90; i++) { g.strokeStyle = r() < 0.5 ? "rgba(0,0,0,.13)" : "rgba(255,210,150,.045)"; g.lineWidth = 1 + r() * 2; const y = 14 + r() * h0; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y + (r() - 0.5) * 16, W * 0.7, y + (r() - 0.5) * 16, W, y); g.stroke(); } return [q]; })();
  function sill(c, t) {
    const u = dawn(t), g0 = c.createLinearGradient(0, SILL - 60, 0, SILL); g0.addColorStop(0, "rgba(5,8,18,0)"); g0.addColorStop(1, "rgba(5,8,18,.55)"); c.fillStyle = g0; c.fillRect(0, SILL - 60, W, 60); c.drawImage(SB, 0, SILL); c.fillStyle = `rgba(255,205,130,${0.1 + 0.5 * u})`; c.fillRect(0, SILL, W, 4);
    const v = stopAt(t), xs = (i) => lerp(X0, X1, i / 10); c.lineCap = "round"; c.lineWidth = 7; c.strokeStyle = "rgba(255,244,226,.22)"; c.beginPath(); c.moveTo(X0, SY); c.lineTo(X1, SY); c.stroke(); c.strokeStyle = GOLD; c.beginPath(); c.moveTo(X0, SY); c.lineTo(xs(v), SY); c.stroke();
    YRS.forEach((y, i) => { const on = clamp(v - i + 0.6, 0, 1), near = Math.max(0, 1 - Math.abs(v - i) * 1.4); c.fillStyle = on > 0.5 ? GOLD : "#6d5644"; c.beginPath(); c.arc(xs(i), SY, 9 + near * 6, 0, TAU); c.fill(); if (V && i % 5) { if (near < 0.5) return; } c.font = `700 ${Math.round((V ? 34 : 29) + near * 9)}px SpaceGrotesk`; c.textAlign = "center"; c.globalAlpha = V && i % 5 === 0 && Math.abs(v - i) > 0.4 && Math.abs(v - i) < 1.6 ? 0 : 1; c.fillStyle = near > 0.5 ? "#fff3dc" : on > 0.5 ? "#e2b469" : "#a08b75"; c.fillText(String(y), xs(i), SY + (V ? 66 : 54)); c.globalAlpha = 1; });
    c.globalCompositeOperation = "lighter"; blob(c, xs(v), SY, 60, "rgba(255,190,90,.6)"); c.globalCompositeOperation = "source-over";
    /* tea */
    const x = V ? 950 : 1772, y = SILL + (V ? 4 : 14), s = V ? 1.1 : 0.95; c.save(); c.translate(x, y); c.scale(s, s); c.globalCompositeOperation = "lighter"; c.strokeStyle = "rgba(255,246,230,.13)"; c.lineWidth = 15; for (let k = 0; k < 3; k++) { c.beginPath(); for (let j = 0; j <= 16; j++) { const w = j / 16; c.globalAlpha = 1; c.lineTo(-24 + k * 24 + Math.sin(t * 1.2 + w * 5 + k * 2) * 16 * w, -96 - w * 130); } c.stroke(); } c.globalCompositeOperation = "source-over"; c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.ellipse(4, 14, 92, 13, 0, 0, TAU); c.fill(); c.fillStyle = "#e9dcc6"; c.beginPath(); c.ellipse(0, 6, 82, 12, 0, 0, TAU); c.fill(); c.strokeStyle = "#f6ecd9"; c.lineWidth = 12; c.beginPath(); c.arc(56, -46, 24, -1.2, 1.5); c.stroke(); const G = c.createLinearGradient(-56, 0, 56, 0); G.addColorStop(0, "#fff8ea"); G.addColorStop(1, "#d9c6a8"); c.fillStyle = G; c.beginPath(); c.moveTo(-56, -88); c.bezierCurveTo(-54, -20, -40, 4, -22, 6); c.lineTo(22, 6); c.bezierCurveTo(40, 4, 54, -20, 56, -88); c.fill(); c.fillStyle = "#d9c6a8"; c.beginPath(); c.ellipse(0, -88, 56, 11, 0, 0, TAU); c.fill(); c.fillStyle = "#8a4f25"; c.beginPath(); c.ellipse(0, -86, 48, 8, 0, 0, TAU); c.fill(); c.strokeStyle = "#c9793f"; c.lineWidth = 7; c.beginPath(); c.moveTo(-50, -54); c.quadraticCurveTo(0, -42, 50, -54); c.stroke(); c.restore();
  }

  /* ================= the station board: letters flip until the right one stops ================= */
  const ABC = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  function half(c, ch, x, y, w, hh, up, sq, col) { c.save(); c.translate(x, y); c.scale(1, sq); c.beginPath(); c.rect(-w / 2, up ? -hh / 2 : 0, w, hh / 2); c.clip(); const g = c.createLinearGradient(0, -hh / 2, 0, hh / 2); g.addColorStop(0, "#343945"); g.addColorStop(0.49, "#242832"); g.addColorStop(0.51, "#1a1d25"); g.addColorStop(1, "#262a34"); c.fillStyle = g; c.beginPath(); c.roundRect(-w / 2, -hh / 2, w, hh, w * 0.12); c.fill(); if (ch !== " ") { c.fillStyle = col; c.font = `700 ${hh * 0.78}px SpaceGrotesk`; c.textAlign = "center"; c.fillText(ch, 0, hh * 0.275); } if (sq < 1) { c.fillStyle = `rgba(0,0,0,${0.45 * (1 - sq)})`; c.fillRect(-w / 2, -hh / 2, w, hh); } c.restore(); }
  /** rows: what it says now; old: what it said; a: when it starts to flip */
  function board(c, t, rows, old, a, o) {
    const cols = Math.max(...rows.map((r) => r.length), ...old.map((r) => r.length), 1), R = Math.max(rows.length, old.length), gap = o.w * 0.09, w = o.w, hh = o.h, BW = cols * (w + gap) + gap * 3, BH = R * (hh + gap) + gap * 3;
    c.save(); c.shadowColor = "rgba(0,0,0,.55)"; c.shadowBlur = 50; c.shadowOffsetY = 20; c.fillStyle = "#0e1016"; c.beginPath(); c.roundRect(-BW / 2, -BH / 2, BW, BH, 22); c.fill(); c.restore();
    c.fillStyle = "#0e1016"; for (const d of [-1, 1]) c.fillRect(d * BW * 0.32 - 7, -BH / 2 - 700, 14, 702);
    const pad = (s) => { s = s || ""; const k = Math.floor((cols - s.length) / 2); return (" ".repeat(k) + s).padEnd(cols, " "); };
    for (let r = 0; r < R; r++) { const A = pad(old[r]), Z = pad(rows[r]); for (let i = 0; i < cols; i++) {
      const x = -BW / 2 + gap * 2 + w / 2 + i * (w + gap), y = -BH / 2 + gap * 2 + hh / 2 + r * (hh + gap), st = 0.075, m = A[i] === Z[i] ? (o.stir && Z[i] !== " " ? 3 : 0) : 4 + ((i * 5 + r * 3) % 5), k = (t - a - i * 0.028 - r * 0.07) / st, seq = (j) => (j <= 0 ? A[i] : j >= m ? Z[i] : ABC[1 + ((i * 7 + r * 11 + j * 13) % 36)]), col = o.col || CREAM;
      if (m === 0 || k >= m || k <= 0) { const ch = k <= 0 && m ? A[i] : Z[i]; half(c, ch, x, y, w, hh, true, 1, col); half(c, ch, x, y, w, hh, false, 1, col); }
      else { const j = Math.floor(k), f = k - j, p = seq(j), q = seq(j + 1); half(c, q, x, y, w, hh, true, 1, col); half(c, p, x, y, w, hh, false, 1, col); if (f < 0.5) half(c, p, x, y, w, hh, true, 1 - 2 * f, col); else half(c, q, x, y, w, hh, false, 2 * f - 1, col); }
      c.fillStyle = "rgba(0,0,0,.6)"; c.fillRect(x - w / 2, y - 1.5, w, 3);
    } }
    return BH;
  }
  const clack = (a) => { for (let k = 0; k < 6; k++) cue(a + k * 0.09, "tick", 0.12); };
  const wrapRows = (s, m) => { const o = [""]; for (const w of s.toUpperCase().replace(/[^A-Z0-9 ]/g, "").split(" ").filter(Boolean)) { const l = o[o.length - 1]; if (l && (l + " " + w).length > m) o.push(w); else o[o.length - 1] = l ? l + " " + w : w; } return o; };

  /* ================= scenes: drawn in a box 1000 wide around (0,0) ================= */
  const say = (c, s, x, y, z, o = {}) => { c.save(); c.globalAlpha *= o.a ?? 1; const f = o.f || "Bricolage", font = (q) => `${o.w || (f === "SpaceGrotesk" ? 700 : 800)} ${q}px ${f}`; c.font = font(z); c.textAlign = o.al || "center"; if (o.max) { const m = c.measureText(s).width; if (m > o.max) c.font = font((z * o.max) / m); } c.shadowColor = "rgba(6,9,22,.85)"; c.shadowBlur = 18; c.fillStyle = o.col || CREAM; c.fillText(s, x, y); c.restore(); };
  const num = (s) => parseFloat(((String(s).match(/[\d.,]*\d/) || ["0"])[0]).replace(/,/g, "")) || 0;
  const tokAt = (m, re, d) => { const k = ((m.l && m.l.tokens) || []).find((z) => re.test(z.w)); return k ? k.s - 0.08 : m.t + d; };
  /* mist on the glass: words are written into it, and a hand wipes it away */
  const [oF, gF] = off(W, H), [MIST] = (() => { const [q, g] = off(W, H), r = rand(17); g.fillStyle = "rgba(176,196,222,.40)"; g.fillRect(0, 0, W, H); for (let i = 0; i < 60; i++) blob(g, r() * W, r() * H, 160 + r() * 260, `rgba(${r() < 0.5 ? "214,226,244" : "120,142,178"},.10)`); g.globalCompositeOperation = "destination-out"; for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H * 0.7, l = 60 + r() * 260; g.strokeStyle = "rgba(0,0,0,.55)"; g.lineWidth = 4 + r() * 5; g.lineCap = "round"; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y + l / 2, x - 3, y + l); g.stroke(); } return [q]; })();
  const SWIPE = V ? [[1000, 330], [90, 470], [1000, 640], [90, 820], [1000, 1000]] : [[1860, 130], [700, 240], [1860, 380], [700, 540], [1860, 690], [700, 800]];
  const SCENES = {
    board(c, t, q) { const M = q.marks.filter((m) => m.t <= t + 0.001); if (!M.length) return; const m = M[M.length - 1], pr = M[M.length - 2], inn = easeOut(prog(t, q.t + 0.05, q.t + 0.9)), long = Math.max(...q.marks.map((z) => z.it.title.length)) > 5; c.save(); c.globalAlpha *= inn; c.translate(0, (1 - inn) * -180 - 30); const a = m.go, BH = board(c, t, [m.it.title.toUpperCase()], [pr ? pr.it.title.toUpperCase() : ""], a, long ? { w: 84, h: 128 } : { w: 172, h: 260, col: m.it.title === "2027" ? GOLD : CREAM }); if (m.it.body) say(c, m.it.body, 0, BH / 2 + 86, 52, { f: "SpaceGrotesk", a: prog(t, a + 0.7, a + 1.2), max: 900 }); c.restore(); },
    fog(c, t, q) {
      const inn = smooth(prog(t, q.t, q.t + 1.1)), cl = q.marks.find((m) => m.mark === "clear"); gF.setTransform(1, 0, 0, 1, 0, 0); gF.globalCompositeOperation = "source-over"; gF.globalAlpha = 1; gF.clearRect(0, 0, W, H); gF.drawImage(MIST, 0, 0); gF.globalCompositeOperation = "destination-out"; gF.lineCap = "round"; gF.lineJoin = "round";
      const wr = q.marks.filter((m) => m.mark === "fog"); wr.forEach((m, i) => { const s = m.it.title, z = V ? 136 : 138, x = V ? 90 + (i % 2) * 60 : 850 + (i % 2) * 70, y = (V ? 440 : 270) + i * (V ? 215 : 172), a = m.t + 0.45, p = prog(t, a, a + 0.25 + s.length * 0.07); if (p <= 0) return; gF.font = `700 ${z}px Caveat`; const w = gF.measureText(s).width; gF.save(); gF.beginPath(); gF.rect(x - 30, y - z, (w + 60) * p, z * 1.6); gF.clip(); gF.fillStyle = "#000"; gF.strokeStyle = "#000"; gF.lineWidth = 9; gF.strokeText(s, x, y); gF.fillText(s, x, y); gF.restore(); });
      if (cl) { const p = easeInOut(prog(t, cl.t + 0.5, cl.t + 2.6)); if (p > 0) { let L = 0; const seg = SWIPE.slice(1).map((b, i) => { const a = SWIPE[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); L += l; return l; }); let left = p * L; gF.strokeStyle = "rgba(0,0,0,.98)"; gF.lineWidth = V ? 230 : 210; gF.shadowColor = "#000"; gF.shadowBlur = 40; gF.beginPath(); gF.moveTo(...SWIPE[0]); for (let i = 0; i < seg.length && left > 0; i++) { const f = Math.min(1, left / seg[i]); gF.lineTo(lerp(SWIPE[i][0], SWIPE[i + 1][0], f), lerp(SWIPE[i][1], SWIPE[i + 1][1], f)); left -= seg[i]; } gF.stroke(); gF.shadowBlur = 0; } }
      const lk = cl ? 1 - prog(t, cl.t + 2.2, cl.t + 3.2) : 1; c.save(); c.globalAlpha *= inn; if (lk < 1) { c.save(); c.globalAlpha *= lk; c.drawImage(oF, 0, 0); c.restore(); } else c.drawImage(oF, 0, 0); wr.forEach((m, i) => { const s = m.it.title, z = V ? 136 : 138, x = V ? 90 + (i % 2) * 60 : 850 + (i % 2) * 70, y = (V ? 440 : 270) + i * (V ? 215 : 172), a = m.t + 0.45, p = prog(t, a, a + 0.25 + s.length * 0.07), k = cl ? 1 - prog(t, cl.t + 0.6 + i * 0.35, cl.t + 1 + i * 0.35) : 1; if (p <= 0 || k <= 0) return; c.font = `700 ${z}px Caveat`; const w = c.measureText(s).width; c.save(); c.beginPath(); c.rect(x - 30, y - z, (w + 60) * p, z * 1.6); c.clip(); c.globalAlpha *= k; c.fillStyle = "rgba(255,255,255,.88)"; c.shadowColor = "rgba(8,14,34,.7)"; c.shadowBlur = 14; c.fillText(s, x, y); c.restore(); }); c.restore();
    },
    /* you: a head and shoulders in the dark glass, drawn by the light behind it; nobody in particular, so it can be anybody */
    you(c, t, q) {
      const l = q.marks[0].l, open = q.marks[0].open, p = open ? 0.42 * smooth(prog(t, q.t + 0.4, total - 0.2)) : smooth(prog(t, q.t + 0.1, q.t + 1.5)), full = open ? 0 : smooth(prog(t, l.start - 0.1, l.start + 1.4)), br = 1 + 0.008 * Math.sin(t * 1.5);
      c.save(); c.scale(1.12 * br, 1.12 * br); const P = new Path2D(); P.moveTo(-400, 470); P.bezierCurveTo(-394, 262, -270, 196, -120, 160); P.bezierCurveTo(-84, 148, -76, 116, -84, 78); P.bezierCurveTo(-146, 26, -166, -56, -162, -132); P.bezierCurveTo(-156, -256, -80, -316, 0, -316); P.bezierCurveTo(80, -316, 156, -256, 162, -132); P.bezierCurveTo(166, -56, 146, 26, 84, 78); P.bezierCurveTo(76, 116, 84, 148, 120, 160); P.bezierCurveTo(270, 196, 394, 262, 400, 470); P.closePath();
      c.globalAlpha *= p; c.save(); c.shadowColor = "rgba(255,196,110,.9)"; c.shadowBlur = 70 + 40 * full; c.fillStyle = "#0c1230"; c.fill(P); c.restore(); c.save(); c.clip(P); const g = c.createLinearGradient(0, -330, 0, 470); g.addColorStop(0, "#0d1434"); g.addColorStop(0.6, mix("#121a42", "#5a3d63", full)); g.addColorStop(1, mix("#1a2352", "#ffb469", full)); c.fillStyle = g; c.fillRect(-420, -340, 840, 830);
      for (let i = 0; i < 90; i++) { const x = ((i * 173.3) % 800) - 400, y = ((i * 97.7) % 800) - 330 - ((t * (4 + (i % 5) * 3)) % 60), tw = 0.5 + 0.5 * Math.sin(t * (1 + (i % 4) * 0.5) + i * 1.7), z = 3 + (i % 5) * 2.2; c.globalAlpha = p * full * (0.25 + 0.75 * tw); blob(c, x, y, z * 4, "rgba(255,206,124,.75)"); c.fillStyle = "#fff2cf"; c.beginPath(); c.arc(x, y, z * 0.5, 0, TAU); c.fill(); }
      c.restore(); c.globalAlpha = p * 0.85; c.strokeStyle = "rgba(255,214,150,.75)"; c.lineWidth = 3; c.stroke(P); const G = c.createLinearGradient(0, 330, 0, 480); G.addColorStop(0, "rgba(0,0,0,0)"); G.addColorStop(1, "rgba(0,0,0,1)"); c.globalAlpha = 1; c.globalCompositeOperation = "destination-out"; c.fillStyle = G; c.fillRect(-520, 330, 1040, 260); c.restore();
    },
    word(c, t, q) { q.marks.forEach((m, i, A) => { const nx = A[i + 1]; if (t < m.t || (nx && t >= nx.t)) return; const p = easeOut(prog(t, m.t + 0.25, m.t + 0.9)); say(c, m.it.title, 0, 20 + (1 - p) * 40, 170, { col: GOLD, a: p, max: 1000 }); if (m.it.body) say(c, m.it.body, 0, 110, 50, { f: "SpaceGrotesk", a: p, max: 950 }); }); },
    plain() {},
    chap(c, t, q) { const x = SEC[q.i], inn = easeOut(prog(t, q.t + 0.05, q.t + 0.9)), rows = wrapRows(x.tl.tokens.map((z) => z.w).join(" "), V ? 11 : 17), m = Math.max(...rows.map((r) => r.length)), w = Math.min(V ? 84 : 96, ((V ? 940 : 1560) / m) * 0.9); c.save(); c.globalAlpha *= inn; c.translate(W / 2, (V ? 700 : 430) + (1 - inn) * -180); board(c, t, rows, rows.map(() => ""), x.tl.start - 0.15, { w, h: w * 1.5 }); c.restore(); },
    name(c, t, q) { const lk = 1 - prog(t, q.t1 - 0.05, q.t1 + 0.6), inn = easeOut(prog(t, q.t + 0.05, q.t + 0.8)); c.save(); c.globalAlpha = lk * inn; c.translate(W / 2, 400 + (1 - inn) * -180); const BH = board(c, t, wrapRows(B.channel, 11), ["", ""], q.t + 0.35, { w: 128, h: 190, col: GOLD }); say(c, SERIES, 0, BH / 2 + 92, 62, { f: "SpaceGrotesk", a: prog(t, q.t + 1.1, q.t + 1.6) }); c.restore(); },
  };

  /* ================= the running order ================= */
  const SQ = [];
  const push = (t, kind, o = {}) => SQ.push({ t, kind, ...o });
  const SCN = new Set(["board", "fog", "clear", "glass", "you", "word"]);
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
    if (it && it.icon === "glass") { const fs = K.lineSlots(l.id).filter((s) => PIC[s]); fs.forEach((s, j) => push(j ? l.start + (j * (l.end - l.start)) / fs.length : t, "photo", { slot: s, l, zk: side, ghost: 1 })); lastZ = side; }
    else if (it && SCN.has(it.icon)) { const yr = /^20\d\d$/.test(it.title), k = l.tokens.filter((z) => /^twenty$/i.test(z.w))[Object.values(at).filter((q) => q === it).length - 1], go = yr ? (l.tokens[0] ? l.tokens[0].s - 0.1 : l.start) : l.start - 0.1; push(t, it.icon === "clear" ? "fog" : it.icon, { mark: it.icon, it, l, go, zk: side }); if (yr) YL.push([go, +it.title - 2017]); lastZ = side; if (it.icon === "board") clack(go); }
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

  const S0 = V ? "V" : "R", S1 = S0;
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
    clack(x.tl.start - 0.15); /* the board says the title; it needs no second copy on top */
    runLines(x.body, x.side, x.E - 0.05, x.at, x.punch);
  });
  if (RC) runLines(RC.lines, S0, OU.start - 0.1);
  const last = OU.lines[OU.lines.length - 1], ctaAt = last.start - 0.35, fin = OU.lines.slice(0, -1);
  fin.forEach((l, k) => { const b = fin[k + 1] ? fin[k + 1].start - 0.12 : last.start - 0.15; if (V || K.lineSlots(l.id).length) return runLines([l], S1, b); push(l.start - 0.42, "plain"); bigLine(l, l.start - 0.1, b); });
  const OPEN = B.ending === "open"; /* the face in the window starts to appear, and the Short stops before you know it */
  if (OPEN) { push(ctaAt, "you", { mark: "you", open: 1, it: { title: "" }, l: last, zk: S1 }); }
  else { const s = K.lineSlots(last.id)[0]; if (s != null && PIC[s]) push(ctaAt, "photo", { slot: s, l: last, zk: S1 }); else push(ctaAt, "word", { mark: "word", it: { title: "Happy New Year" }, l: last, zk: S1 }); }
  caps.push({ l: last, b: total + 1, zk: S1 });
  const ctaW = h("div", "ws-cta", stage);
  const cta = OPEN ? { el: ctaW, btns: {} } : K.cta(ctaW);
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
    RUN.push(q);
  });
  const D = 1.05;
  RUN.forEach((q, k) => {
    q.t1 = RUN[k + 1] ? RUN[k + 1].t : total + 5;
    q.d = Math.min(D, (q.t1 - q.t) * 0.9);
    q.zoomOut = k % 2;
    if (q.kind === "photo") K.useClip(q.slot, q.t, Math.min(total + 1, q.t1 + D + 0.05));
    if (k) cue(q.t, "whoosh", q.kind === "chap" ? 0.2 : 0.08);
  });
  /* where a picture is, and how it melts into the moving country */
  const ZN = V ? { V: [0, 0, 1080, 1300] } : { R: [600, 0, 1320, 1000], W: [0, 0, 1920, 1000] };
  const MASK = {};
  for (const [k, [, , zw, zh]] of Object.entries(ZN)) {
    const w = zw >> 2, hh = zh >> 2, [c, g] = off(w, hh), d = g.createImageData(w, hh);
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const X = x * 4, Y = y * 4, s = k === "R" ? clamp((X - 40) / 420, 0, 1) : 1, b = clamp((zh - 20 - Y) / (V ? 330 : 240), 0, 1); d.data[(y * w + x) * 4 + 3] = 255 * smooth(s) * smooth(b); }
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
    if (q.zk === "W") { const sh = g.createLinearGradient(0, 450, 0, 800); sh.addColorStop(0, "rgba(6,9,22,0)"); sh.addColorStop(1, "rgba(6,9,22,.8)"); g.fillStyle = sh; g.fillRect(0, 450, zw, zh - 450); }
    g.globalCompositeOperation = "destination-in"; g.drawImage(MASK[q.zk], 0, 0, zw, zh);
    c.save();
    if (q.ghost) { const e = q.l.end, a = q.ghost === 2 ? 0.05 + 0.4 * smooth(prog(t, q.t + 0.6, total)) : 0.1 + 0.62 * smooth(prog(t, q.t + 0.1, q.t + 1.1)); c.globalAlpha *= a; }
    c.drawImage(oP, x, y); c.restore();
  }
  const BX = { R: [1330, 470, 0.98], W: [960, 470, 1], V: [540, 660, 0.98] };
  const page = (c, t, q) => {
    if (q.kind === "photo") return photo(c, t, q);
    if (q.kind === "name" || q.kind === "chap" || q.kind === "fog") return SCENES[q.kind](c, t, q);
    if (!q.mark) return;
    const [x, y, s] = BX[q.zk]; c.save(); c.translate(x, y); c.scale(s, s); SCENES[q.kind](c, t, q); c.restore();
  };
  /* a lamp passes outside: its light crosses the glass and leaves the next picture behind; never a cut, never a blink */
  const [oA, gA] = off(W, H), [oB, gB] = off(W, H);
  const wipe = (g, e, inn) => { const f = 0.6, m = e * (1 + f), G = g.createLinearGradient(W, 0, 0, 0); for (let k = 0; k <= 14; k++) { const y = k / 14, a = smooth(clamp((m - y) / f, 0, 1)); G.addColorStop(y, `rgba(0,0,0,${(inn ? a : 1 - a).toFixed(3)})`); } g.globalCompositeOperation = "destination-in"; g.fillStyle = G; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over"; };
  const layer = (g, dx, f) => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H); g.save(); g.translate(dx, 0); f(); g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; };
  function frame(t) {
    let k = RUN.length - 1;
    while (k > 0 && RUN[k].t > t) k--;
    const q = RUN[k], pv = RUN[k - 1], p = pv ? clamp((t - q.t) / q.d, 0, 1) : 1;
    world(cx, t);
    if (p >= 1) { if (q.kind === "photo") return photo(cx, t, q); layer(gA, 0, () => page(gA, t, q)); cx.drawImage(oA, 0, 0); return; }
    const e = easeInOut(p), over = q.kind === "photo" && pv.kind === "photo" && q.zk === pv.zk && !q.ghost && !pv.ghost, far = V ? 70 : 110;
    layer(gB, over ? 0 : -e * far, () => page(gB, t, pv)); if (!over) wipe(gB, e, false);
    cx.drawImage(oB, 0, 0);
    layer(gA, (1 - e) * far, () => page(gA, t, q)); wipe(gA, e, true);
    cx.drawImage(oA, 0, 0);
    const lx = W * (1.2 - 1.4 * e), a = 0.2 * Math.sin(Math.PI * p) * (1 - 0.6 * dawn(t)), G = cx.createLinearGradient(lx - 300, 0, lx + 300, 0); G.addColorStop(0, "rgba(255,200,120,0)"); G.addColorStop(0.5, `rgba(255,200,120,${a.toFixed(3)})`); G.addColorStop(1, "rgba(255,200,120,0)"); cx.globalCompositeOperation = "lighter"; cx.fillStyle = G; cx.fillRect(lx - 300, 0, 600, SILL); cx.globalCompositeOperation = "source-over";
  }

  /* ================= Pip: the channel's own mascot, always the original, a passenger on the sill ================= */
  const host = K.mascot(stage, { size: 300 });
  host.el.classList.add("ws-host");
  const HX = V ? 150 : 150, HY = V ? 1640 : 900, HZ = V ? 0.72 : 0.58;
  let was = [HX, HY];
  const go = (t, x, y, k) => { host.place(t, 0.2, ...was, 0.001); host.place(t + 0.21, 0.001, x, y, 0.001).place(t + 0.23, 0.5, x, y, k, "springSoft"); was = [x, y]; };
  host.place(-0.02, 0.001, HX, HY, HZ);
  if (!V) { host.place(HK.end - 0.2, 0.22, HX, HY, 0.001); go(IT.start - 0.35, W / 2, 380, 1.2); go((IT.lines[1] || WS.lines[0]).start - 0.45, HX, HY, HZ); host.hop(IT.lines[0].start + 0.6); }
  SEC.forEach((x) => { host.hop(x.tl.start + 0.4); const l = x.body[x.body.length - 1]; if (l) host.react(l.start + 0.8, "love", { hold: 1.5 }); });
  host.react(last.start + 0.4, "love", { hold: 1.6 });

  /* ================= measure and run ================= */
  caps.forEach(drawCaption);
  await K.ready();
  await E.frame();
  fits.forEach(([el, o]) => K.fit(el, o));
  YL.sort((a, b) => a[0] - b[0]);
  /* between two years on the board the train keeps moving: a stop or so per chapter */
  if (!V) for (let i = YL.length - 1; i > 0; i--) { const [t0, a] = YL[i - 1], [t1, b] = YL[i], mid = SEC.filter((x) => x.S > t0 && x.S < t1 - 4); if (b - a > 1) mid.forEach((x, k) => YL.push([x.S + 0.4, Math.min(b - 1, a + Math.round(((k + 1) * (b - a - 1)) / mid.length))])); }
  YL.sort((a, b) => a[0] - b[0]);
  hook((t) => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; frame(t); sill(cx, t); });
  K.ctaBursts(cta, ctaW);
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
