/* Kundli: the whole film is one birth chart in the night sky. Pictures and video clips open through the twelve houses of the
   chart, or are swiped away like a dating card. Pink (a heart) is love, gold (a star) is destiny: the two travel towards each
   other along the bottom of the screen as the film goes on, and meet in the last seconds.
   Script items ("> title | body | scene"): tag (words on a picture) · stars / hearts (two totals) · rise / fall (growth) ·
   chart · chat · share · times · cash / hidden (money, circles drawn to scale) · paid · choose · word.
   One engine for 16:9 and 9:16 (V). Every frame is a pure function of t. */
(async () => {
  const { anim, set, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, total, h, esc, tr, tokens, IMG } = K;
  const V = !!K.VERTICAL;
  const W = V ? 1080 : 1920, H = V ? 1920 : 1080, TAU = Math.PI * 2;
  const stage = K.$("#stage");
  document.body.classList.add(V ? "ku-v" : "ku-h");
  const SERIES = B.series || "Signs of the Times";
  const smooth = (p) => p * p * (3 - 2 * p);
  await Promise.all(["400 40px Rozha", "700 30px Anek", "500 30px Anek", "800 30px Anek"].map((f) => document.fonts.load(f, "Aa8").catch(() => null)));
  const NIGHT = "#150d2e", GOLD = "#ffc95c", LOVE = "#ff6f9f", INK = "#fff6ea", DIM = "#8d7fb8";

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
  const cv = h("canvas", "ku-cv qa-skip", stage); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d");
  const txt = h("div", "ku-txt", stage);
  h("div", "ku-id", stage, `<i></i><b>${esc(B.channel)}</b><span>${esc(SERIES)}</span>`);

  /* ================= the sky ================= */
  const [SKY] = (() => {
    const [c, g] = off(W, H);
    const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, "#1b1140"); l.addColorStop(0.55, "#1d1038"); l.addColorStop(1, NIGHT); g.fillStyle = l; g.fillRect(0, 0, W, H);
    for (const [x, y, r, col] of [[0.16, 0.3, 0.62, "rgba(226,58,114,.20)"], [0.86, 0.36, 0.62, "rgba(255,180,70,.15)"]]) { const q = g.createRadialGradient(W * x, H * y, 0, W * x, H * y, r * Math.max(W, H) * 0.7); q.addColorStop(0, col); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(0, 0, W, H); }
    return [c];
  })();
  const STARS = (() => { const r = rand(31), a = []; for (let i = 0; i < 230; i++) a.push([r() * W, r() * H, 0.6 + r() * r() * 2.4, r() * TAU, 0.6 + r() * 1.6]); return a; })();
  const sky = (c, t) => {
    c.drawImage(SKY, 0, 0);
    c.fillStyle = "#fff3da";
    for (const [x, y, s, ph, v] of STARS) { c.globalAlpha = 0.35 + 0.35 * Math.sin(t * v + ph); c.beginPath(); c.arc((x + t * 2.2) % W, y, s, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
  };

  /* ================= drawing helpers ================= */
  const say = (c, s, x, y, z, o = {}) => { c.save(); c.globalAlpha *= o.a ?? 1; c.font = `${o.w || (o.f === "Anek" ? 700 : 400)} ${z}px ${o.f || "Rozha"}`; c.textAlign = o.al || "center"; c.textBaseline = "alphabetic"; if (o.max) { const m = c.measureText(s).width; if (m > o.max) c.font = c.font.replace(/[\d.]+px/, `${(z * o.max) / m}px`); } c.fillStyle = o.col || INK; c.fillText(s, x, y); c.restore(); };
  const heart = (c, x, y, s, col = LOVE) => { c.fillStyle = col; c.beginPath(); c.moveTo(x, y + s * 0.92); c.bezierCurveTo(x - s * 1.5, y - s * 0.05, x - s * 0.9, y - s * 1.15, x, y - s * 0.38); c.bezierCurveTo(x + s * 0.9, y - s * 1.15, x + s * 1.5, y - s * 0.05, x, y + s * 0.92); c.fill(); };
  const star = (c, x, y, s, col = GOLD, rot = 0) => { c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = col; c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU - Math.PI / 2, r = i % 4 === 0 ? s * 1.15 : i % 2 === 0 ? s * 0.62 : s * 0.3; c[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); c.restore(); };
  const glow = (c, x, y, r, col, a = 0.5) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)"); c.save(); c.globalAlpha *= a; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore(); };
  const disc = (c, x, y, r, col) => { if (r <= 0) return; glow(c, x, y, r * 1.7, col, 0.35); const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); g.addColorStop(0, "#fff6ea"); g.addColorStop(0.28, col); g.addColorStop(1, col); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const line = (c, P, p = 1) => { let L = 0; const S = P.slice(1).map((q, i) => Math.hypot(q[0] - P[i][0], q[1] - P[i][1])); const all = S.reduce((a, b) => a + b, 0) * p; c.beginPath(); c.moveTo(...P[0]); for (let i = 0; i < S.length; i++) { const k = clamp((all - L) / S[i], 0, 1); if (k <= 0) break; c.lineTo(lerp(P[i][0], P[i + 1][0], k), lerp(P[i][1], P[i + 1][1], k)); L += S[i]; } c.stroke(); };
  const pill = (c, x, y, w, hh, r) => { c.beginPath(); c.roundRect(x, y, w, hh, r); };

  /* ================= the chart: twelve houses ================= */
  function houses(x, y, w, hh) {
    const P = (a, b) => [x + w * a, y + hh * b];
    const [TL, TR, BR, BL, t, r, b, l, c, p1, p2, p3, p4] = [P(0, 0), P(1, 0), P(1, 1), P(0, 1), P(0.5, 0), P(1, 0.5), P(0.5, 1), P(0, 0.5), P(0.5, 0.5), P(0.25, 0.25), P(0.75, 0.25), P(0.75, 0.75), P(0.25, 0.75)];
    return [[t, p1, c, p2], [TL, p1, t], [TL, l, p1], [l, p4, c, p1], [l, BL, p4], [BL, b, p4], [b, p3, c, p4], [b, BR, p3], [BR, r, p3], [r, p2, c, p3], [r, TR, p2], [TR, t, p2]];
  }
  const mid = (Q) => [Q.reduce((a, p) => a + p[0], 0) / Q.length, Q.reduce((a, p) => a + p[1], 0) / Q.length];
  const poly = (c, Q) => { Q.forEach((p, i) => c[i ? "lineTo" : "moveTo"](p[0], p[1])); c.closePath(); };
  const chartLines = (x, y, w, hh) => [[[x, y], [x + w, y], [x + w, y + hh], [x, y + hh], [x, y]], [[x, y], [x + w, y + hh]], [[x + w, y], [x, y + hh]], [[x + w / 2, y], [x + w, y + hh / 2], [x + w / 2, y + hh], [x, y + hh / 2], [x + w / 2, y]]];
  function chart(c, x, y, s, p, o = {}) {
    const L = chartLines(x, y, s, s), Q = houses(x, y, s, s);
    if (o.lit != null) { c.save(); c.fillStyle = o.col || GOLD; c.globalAlpha *= 0.9 * (o.litp ?? 1); c.beginPath(); poly(c, Q[o.lit]); c.fill(); c.restore(); }
    c.save(); c.strokeStyle = GOLD; c.lineWidth = Math.max(2.5, s / 150); c.lineJoin = "round"; c.shadowColor = "rgba(255,201,92,.65)"; c.shadowBlur = 14;
    L.forEach((q, i) => line(c, q, clamp(p * 1.7 - i * 0.22, 0, 1)));
    c.restore();
    if (o.signs) Q.forEach((q, i) => { const a = clamp(p * 3 - 1.4 - i * 0.12, 0, 1), m = mid(q); say(c, o.signs[i % o.signs.length], m[0], m[1] + s * 0.018, s * 0.05, { f: "Anek", w: 700, a, col: i === o.lit ? NIGHT : INK }); });
    return Q;
  }

  /** the channel's name as a cloud of points, for its own moment after the hook (as in the grove theme) */
  const namePts = (font, size, step, cy) => {
    const [c, g] = off(10, 10); g.font = font.replace("$", size); const k = Math.min(1, 1640 / g.measureText(B.channel).width), z = size * k;
    c.width = 1720; c.height = Math.ceil(z * 1.5); g.font = font.replace("$", z); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(B.channel, 860, c.height / 2);
    const d = g.getImageData(0, 0, c.width, c.height).data, o = [], r = rand(9);
    for (let y = step / 2; y < c.height; y += step) for (let x = step / 2; x < c.width; x += step) if (d[(Math.floor(y) * c.width + Math.floor(x)) * 4 + 3] > 120) { const a = r() * TAU, q = 260 + r() * 520; o.push({ x: W / 2 - 860 + x, y: cy - c.height / 2 + y, u: x / c.width, dx: Math.cos(a) * q, dy: Math.sin(a) * q, d: (x / c.width) * 0.42 + r() * 0.12, s: r() }); }
    return o;
  };
  const NAME = V ? [] : namePts("400 $px Rozha", 290, 11, 390);

  /* ================= scenes ================= */
  const X0 = W / 2, Y0 = V ? 700 : 420; // the middle of the drawing area
  const mark = (q, k) => (q.marks || []).find((m) => m.mark === k);
  const num = (s) => parseFloat(((String(s).match(/[\d.,]*\d/) || ["0"])[0]).replace(/,/g, "")) || 0;
  const count = (s, p) => (p >= 1 ? s : String(s).replace(/[\d.,]*\d/, Math.round(num(s) * p)));
  const pct = (m, t, d = 1.1, w = 0.1) => (m ? prog(t, m.t + w, m.t + w + d) : 0);
  const TOT = {}; SEC.forEach((x) => ((x.s.visual && x.s.visual.items) || []).forEach((it) => { if (it.icon && !TOT[it.icon]) TOT[it.icon] = it; }));
  const tokAt = (l, re, d) => { const k = ((l && l.tokens) || []).find((z) => re.test(z.w)); return k ? k.s - 0.08 : (l ? l.start : 0) + d; };
  const person = (c, x, y, s, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y - s * 0.62, s * 0.34, 0, TAU); c.fill(); pill(c, x - s * 0.5, y - s * 0.18, s, s * 0.95, [s * 0.5, s * 0.5, s * 0.12, s * 0.12]); c.fill(); };
  const phone = (c, x, y, w, hh, col = "#0d0720") => { c.fillStyle = "rgba(6,2,20,.45)"; pill(c, x + 8, y + 14, w, hh, w * 0.12); c.fill(); c.fillStyle = "#e9dff8"; pill(c, x, y, w, hh, w * 0.12); c.fill(); c.fillStyle = col; pill(c, x + w * 0.035, y + w * 0.035, w * 0.93, hh - w * 0.07, w * 0.09); c.fill(); };
  const wrap = (c, s, max) => { const o = []; let l = ""; for (const w of s.split(" ")) { if (l && c.measureText(l + " " + w).width > max) { o.push(l); l = w; } else l = l ? l + " " + w : w; } return [...o, l]; };
  const SCENES = {
    /* two totals; the size of each body is its number */
    totals(c, t, q) {
      const R = V ? 215 : 235, big = Math.max(...q.marks.map((m) => num(m.it.title)));
      for (const [k, col, side] of [["hearts", LOVE, -1], ["stars", GOLD, 1]]) {
        const m = mark(q, k), p = smooth(pct(m, t, 1.3)); if (!m || p <= 0) continue;
        const x = V ? X0 : X0 + side * 440, y = V ? (side > 0 ? 430 : 890) : 350, r = R * Math.sqrt(num(m.it.title) / big) * easeOut(p) * (V ? 0.8 : 1);
        const yy = y + Math.sin(t * 1.1 + side) * 8;
        disc(c, x, yy, r, col);
        c.save(); c.globalAlpha = p * 0.2; if (side < 0) heart(c, x, yy + 8, r * 0.62, NIGHT); else star(c, x, yy, r * 0.78, NIGHT, t * 0.1); c.restore();
        const L = m.it.title.match(/^([\d.,]+)\s*(.*)$/) || [0, m.it.title, ""];
        say(c, count(L[1], p), x, yy + 30, V ? 150 : 164, { col: "#1c1238", max: r * 1.75 }); say(c, L[2], x, yy + 96, 56, { f: "Anek", w: 800, col: "#1c1238", max: r * 1.5 });
        say(c, m.it.body, x, yy + r + 68, V ? 50 : 48, { f: "Anek", w: 700, col: side < 0 ? "#ffb3cb" : "#ffe2a6", a: p, max: V ? 900 : 760 });
      }
    },
    /* where 100 downloads last year went: one line climbs, one sinks (same scale) */
    growth(c, t, q) {
      const x0 = V ? 110 : 330, x1 = V ? 760 : 1290, y0 = V ? 850 : 520, u = V ? 4.6 : 3.3; // u: pixels per percent
      c.strokeStyle = "rgba(255,246,234,.34)"; c.lineWidth = 3; c.setLineDash([4, 12]); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 + 60, y0); c.stroke(); c.setLineDash([]);
      say(c, "Last year", x0, y0 + 52, V ? 42 : 38, { f: "Anek", w: 600, al: "left", col: "#cfc3ee" });
      for (const [k, col] of [["rise", GOLD], ["fall", LOVE]]) {
        const m = mark(q, k), p = smooth(pct(m, t, 1.4)); if (!m || p <= 0) continue;
        const v = num(m.it.title) * (k === "fall" ? -1 : 1), P = [];
        for (let i = 0; i <= 60 * p; i++) { const z = i / 60; P.push([lerp(x0, x1, z), y0 - v * u * (z * z * 0.55 + z * 0.45)]); }
        c.strokeStyle = col; c.lineWidth = 13; c.lineCap = "round"; c.lineJoin = "round"; c.shadowColor = col; c.shadowBlur = 24; c.beginPath(); P.forEach((z, i) => c[i ? "lineTo" : "moveTo"](...z)); c.stroke(); c.shadowBlur = 0;
        const [ex, ey] = P[P.length - 1]; glow(c, ex, ey, 90, col, 0.6); (k === "rise" ? star : heart)(c, ex, ey, 34, col);
        const a = prog(t, m.t + 0.9, m.t + 1.5);
        say(c, m.it.title.replace("-", "−"), x1 + 60, ey + (k === "rise" ? 10 : 62), V ? 118 : 138, { col, a, al: "left", max: V ? 250 : 420 });
        say(c, m.it.body, V ? x1 - 60 : x1 + 64, ey + (k === "rise" ? 66 : 118), V ? 44 : 42, { f: "Anek", w: 700, a, al: V ? "center" : "left", max: V ? 520 : 480 });
      }
    },
    chart(c, t, q) {
      const s = V ? 780 : 600, p = prog(t, q.t + 0.3, q.t + 2.6), x = X0 - s / 2, y = V ? 330 : 118;
      const k = Math.floor(clamp((t - q.t - 2.2) / 0.55, -1, 99));
      chart(c, x, y, s, p, { signs: ["Su", "Mo", "Ma", "Me", "Ju", "Ve", "Sa", "Ra", "Ke", "7", "4", "1"], lit: k >= 0 ? (k * 5) % 12 : null, litp: 0.9 });
    },
    /* an invented question, clearly marked as one */
    chat(c, t, q) {
      const m = q.marks[q.marks.length - 1], l = m.l || { start: m.t, end: m.t + 4 };
      const w = V ? 640 : 1500, hh = V ? 880 : 610, x = X0 - w / 2, y = V ? 300 : 130;
      if (V) phone(c, x, y, w, hh, "#22154a"); // wide: just two big bubbles in the sky
      say(c, "Illustration", x + w / 2, y + (V ? 74 : 500), V ? 32 : 30, { f: "Anek", w: 600, col: "#b9a9e6" });
      const n = Math.floor(clamp((t - m.t - 0.5) / 0.045, 0, m.it.title.length)), z = V ? 50 : 72;
      c.font = `700 ${z}px Anek`;
      const bub = (s, yy, right, col, ink) => { const bw = V ? Math.min(w * 0.8, 860) : 1200, L = wrap(c, s, bw - 80), ww = Math.max(...L.map((q) => c.measureText(q).width)) + 76, hb = L.length * z * 1.16 + 50, bx = right ? x + w - ww - 50 : x + 50; c.fillStyle = col; pill(c, bx, yy, ww, hb, 36); c.fill(); L.forEach((q, i) => say(c, q, bx + 38, yy + 34 + z * 0.78 + i * z * 1.16, z, { f: "Anek", w: 700, al: "left", col: ink })); return yy + hb + 34; };
      let yy = y + (V ? 130 : 60);
      if (n > 0) yy = bub(m.it.title.slice(0, n), yy, true, LOVE, "#2a0c1c");
      const ra = m.t + 0.5 + m.it.title.length * 0.045 + 0.35;
      c.font = `700 ${z}px Anek`;
      if (t > ra && t < ra + 0.8) { c.fillStyle = GOLD; pill(c, x + 50, yy, 170, 84, 36); c.fill(); for (let i = 0; i < 3; i++) { c.fillStyle = "#1c1238"; c.beginPath(); c.arc(x + 95 + i * 40, yy + 42 + Math.sin(t * 9 - i) * 7, 10, 0, TAU); c.fill(); } }
      if (t >= ra + 0.8) bub(m.it.body, yy, false, GOLD, "#1c1238");
    },
    /* a hundred stars: so many of them are India's */
    share(c, t, q) {
      const m = q.marks[0], n = num(m.it.title), p = pct(m, t, 1.8, 0.4), N = V ? 10 : 20, M = 100 / N, g = V ? 78 : 62, x0 = (V ? X0 : 900) - ((N - 1) * g) / 2 - (V ? 0 : 160), y0 = V ? 330 : 240;
      const xs = V ? x0 : 150;
      for (let i = 0; i < 100; i++) { const u = i % N, v = Math.floor(i / N), on = i < n * p; const x = xs + u * g, y = y0 + v * g * (V ? 0.82 : 1.15); if (on) star(c, x, y, V ? 28 : 25, GOLD, Math.sin(t + i) * 0.2); else { c.fillStyle = DIM; c.beginPath(); c.arc(x, y, 7, 0, TAU); c.fill(); } }
      if (V) { say(c, count(m.it.title, p), X0, 1130, 170, { col: GOLD, max: 900 }); say(c, m.it.body, X0, 1190, 44, { f: "Anek", w: 700, max: 940 }); }
      else { say(c, count(m.it.title, p), 1620, 420, 220, { col: GOLD, max: 460 }); c.font = "700 44px Anek"; wrap(c, m.it.body, 440).forEach((s, i) => say(c, s, 1620, 492 + i * 52, 44, { f: "Anek", w: 700 })); }
    },
    times(c, t, q) {
      const m = q.marks[0], n = Math.round(num(m.it.title)), y = V ? 560 : 330, s = V ? 74 : 92;
      person(c, V ? 150 : 250, y + (V ? 0 : 60), s, "#b9a9e6"); say(c, "Average", V ? 150 : 250, y + (V ? 130 : 210), V ? 40 : 42, { f: "Anek", w: 700, col: "#cfc3ee" });
      const N = V ? 4 : 8;
      for (let i = 0; i < n; i++) { const a = easeOut(prog(t, m.t + 0.4 + i * 0.09, m.t + 0.75 + i * 0.09)); if (!a) continue; c.save(); c.globalAlpha = a; person(c, (V ? 400 : 560) + (i % N) * (V ? 165 : 150), y - (V ? 150 : 70) + Math.floor(i / N) * (V ? 170 : 210), s, GOLD); c.restore(); }
      say(c, m.it.title, V ? X0 : 250, V ? 1080 : 660, V ? 170 : 104, { col: GOLD, a: prog(t, m.t + 0.5, m.t + 1.2), max: V ? 900 : 330 });
      say(c, m.it.body, V ? X0 : 480, V ? 1150 : 656, V ? 42 : 46, { f: "Anek", w: 700, al: V ? "center" : "left", max: V ? 940 : 1150, a: prog(t, m.t + 0.5, m.t + 1.2) });
    },
    /* money, as circles whose AREA is the amount */
    money(c, t, q) {
      const a = mark(q, "cash"), b = mark(q, "tiny"), hd = mark(q, "hidden");
      const R = V ? 300 : 296, px = V ? X0 - 130 : 560, py = V ? 530 : 410, val = (s) => num(s) * (/billion/i.test(s) ? 1e9 : /million|M\b/i.test(s) ? 1e6 : /thousand|K\b/i.test(s) ? 1e3 : 1);
      const big = a ? val(a.it.title) : 4e7, gx = V ? 820 : 1330, gy = V ? 960 : 390;
      const fade = hd ? 1 - 0.6 * prog(t, hd.t + 0.2, hd.t + 0.9) : 1;
      if (a) { const p = smooth(pct(a, t, 1.2)); c.save(); c.globalAlpha = fade; disc(c, px, py, R * easeOut(p), LOVE); say(c, a.it.title, px, py + 24, V ? 116 : 112, { col: "#2a0c1c", max: R * 1.7, a: p }); say(c, a.it.body, px, py + 88, V ? 46 : 44, { f: "Anek", w: 800, col: "#2a0c1c", a: p, max: R * 1.55 }); c.restore(); }
      if (b) {
        const p = smooth(pct(b, t, 0.8)), r = R * Math.sqrt(val(b.it.title) / big);
        if (hd) { const z = smooth(pct(hd, t, 2.2, 0.3)); c.save(); c.strokeStyle = GOLD; c.lineWidth = 5; c.setLineDash([16, 16]); c.lineDashOffset = -t * 30; const rr = r + z * (V ? 160 : 240) + Math.sin(t * 2) * 6 * z; c.globalAlpha = z; c.beginPath(); c.arc(gx - (V ? 60 : 0), gy, rr, 0, TAU); c.stroke(); glow(c, gx - (V ? 60 : 0), gy, rr, GOLD, 0.25); c.restore(); say(c, "?", gx - (V ? 60 : 0), gy + (V ? -48 : -60), V ? 120 : 170, { col: GOLD, a: z }); say(c, hd.it.title, gx - (V ? 60 : 0), gy + (V ? 84 : 108), V ? 46 : 52, { f: "Anek", w: 800, a: z, max: V ? 300 : 400 }); }
        disc(c, gx - (hd && V ? 60 : 0), gy, r * easeOut(p), GOLD);
        const la = p * (hd ? 1 - prog(t, hd.t, hd.t + 0.4) : 1);
        say(c, b.it.title, gx, gy + r + (V ? 92 : 118), V ? 84 : 112, { col: GOLD, a: la, max: V ? 420 : 760 }); say(c, b.it.body, gx, gy + r + (V ? 146 : 176), V ? 42 : 44, { f: "Anek", w: 700, a: la, max: V ? 420 : 760 });
      }
    },
    paid(c, t, q) {
      const m = q.marks[0], n = Math.round(num(m.it.title) / 10), N = V ? 5 : 10, w = V ? 130 : 128, hh = V ? 240 : 236, gx = V ? 185 : 164, x0 = X0 - ((N - 1) * gx) / 2 - w / 2, y0 = V ? 380 : 170;
      for (let i = 0; i < 10; i++) { const a = easeOut(prog(t, m.t + 0.3 + i * 0.13, m.t + 0.7 + i * 0.13)), x = x0 + (i % N) * gx, y = y0 + Math.floor(i / N) * (hh + 36) + (1 - a) * 60; c.save(); c.globalAlpha = a; phone(c, x, y, w, hh, i < n ? GOLD : "#3b2b68"); if (i < n) say(c, "Ad", x + w / 2, y + hh / 2 + 18, 54, { f: "Anek", w: 800, col: "#1c1238" }); c.restore(); }
      say(c, m.it.title, X0, V ? 1080 : 580, V ? 170 : 150, { col: GOLD, a: prog(t, m.t + 0.4, m.t + 1), max: 900 }); say(c, m.it.body, X0, V ? 1146 : 648, V ? 42 : 46, { f: "Anek", w: 700, a: prog(t, m.t + 0.4, m.t + 1), max: V ? 940 : 1300 });
    },
    choose(c, t, q) {
      const a = prog(t, q.t + 0.4, q.t + 1), b = prog(t, q.t + 0.9, q.t + 1.5), m = q.marks[0], end = !V && q.marks[0].l === OU.lines[OU.lines.length - 1], y = V ? 600 : end ? 270 : 360, d = V ? 250 : 430, s = V ? 150 : end ? 120 : 165, bt = 1 + 0.05 * Math.sin(t * 5);
      glow(c, X0 - d, y, s * 2.3, LOVE, 0.45 * a); c.save(); c.globalAlpha = a; heart(c, X0 - d, y, s * bt); c.restore();
      glow(c, X0 + d, y, s * 2.3, GOLD, 0.45 * b); c.save(); c.globalAlpha = b; star(c, X0 + d, y, s * 1.35, GOLD, t * 0.2); c.restore();
      say(c, m.it.title, X0 - d, y + s + (end ? 130 : 120), V ? 84 : 96, { col: "#ff9dbd", a, max: V ? 480 : 780 }); say(c, m.it.body, X0 + d, y + s + (end ? 130 : 120), V ? 84 : 96, { col: GOLD, a: b, max: V ? 480 : 780 });
    },
    word(c, t, q) {
      q.marks.forEach((m, i, A) => { const nx = A[i + 1]; if (t < m.t || (nx && t >= nx.t)) return; const p = easeOut(prog(t, m.t + 0.25, m.t + 0.9)); say(c, m.it.title, X0, Y0 + 40 + (1 - p) * 40, V ? 210 : 250, { col: GOLD, a: p, max: W - (V ? 120 : 320) }); if (m.it.body) say(c, m.it.body, X0, Y0 + 130, V ? 52 : 56, { f: "Anek", w: 700, a: p, max: W - 200 }); });
    },
    plain() {},
    /* the channel's name, written in stars */
    name(c, t, q) {
      const lk = prog(t, q.t1 - 0.05, q.t1 + 0.6);
      for (const a of NAME) {
        const p = easeOut(prog(t, q.t + 0.05 + a.d, q.t + 0.75 + a.d)), z = 1 - p + lk * 0.5;
        c.globalAlpha = clamp(p * 1.6, 0, 1); c.fillStyle = a.u < 0.36 ? INK : a.u < 0.62 ? "#ffe2a6" : GOLD;
        c.beginPath(); c.arc(a.x + a.dx * z, a.y + a.dy * z, 4.7 * (0.9 + 0.22 * Math.sin(t * 3 + a.s * TAU)), 0, TAU); c.fill();
      }
      c.globalAlpha = 1;
      const s = easeOut(prog(t, q.t + 0.7, q.t + 1.2)); say(c, SERIES, W / 2, 660 + (1 - s) * 20, 74, { f: "Anek", w: 700, col: "#ffb3cb", a: s });
    },
    /* the story in one picture: an astrology app beside a dating app, and more arrows falling into the first one */
    race(c, t, q) {
      const A = (V ? [[545, 1, "stars"], [300, 0, "hearts"]] : [[580, 1, "stars"], [1340, 0, "hearts"]]), top = Math.max(...A.map(([, , k]) => num((TOT[k] || { title: "1" }).title)));
      const big = q.nums ? 1 : 0;
      A.forEach(([x0, fate, k], i) => {
        const x = V ? (fate ? 305 : 775) : x0, it = TOT[k] || { title: "", body: "" }, v = num(it.title) / top;
        const word = tokAt(q.l, fate ? /^(astrolog|star)/i : /^dating/i, 0.4 + i * 0.5), e = easeOut(prog(t, q.t + 0.15 + i * 0.12, q.t + 0.8 + i * 0.12)), on = q.first ? Math.max(0.42, prog(t, word, word + 0.35)) : 1;
        const w = V ? 390 : big ? 260 : 300, hh = V ? 700 : big ? 450 : 540, y = (V ? 310 : 142) + (1 - e) * 120, col = fate ? GOLD : LOVE;
        c.save(); c.globalAlpha = e * (0.35 + 0.65 * on);
        glow(c, x, y + hh / 2, w * 1.15, col, 0.42 * on);
        phone(c, x - w / 2, y, w, hh, fate ? "#22154a" : "#4a1535");
        if (fate) {
          const s = w * 0.74; chart(c, x - s / 2, y + hh * 0.1, s, prog(t, q.t + 0.5, q.t + 2), { lit: Math.floor(t * 1.2) % 12, litp: 0.9 });
          c.fillStyle = GOLD; pill(c, x - w * 0.37, y + hh * 0.62, w * 0.74, hh * 0.13, 22); c.fill(); say(c, "When will I meet them?", x, y + hh * 0.7, w * 0.077, { f: "Anek", w: 800, col: "#1c1238", max: w * 0.68 });
        } else {
          const sw = (t * 0.45) % 1, go = smooth(clamp((sw - 0.62) / 0.38, 0, 1));
          c.save(); pill(c, x - w * 0.46, y + 8, w * 0.92, hh - 16, 30); c.clip();
          for (const n of [1, 0]) { const g2 = n ? 0 : go; c.save(); c.translate(x + g2 * w * 1.1, y + hh * 0.38); c.rotate(g2 * 0.35); c.scale(n ? 0.94 + 0.06 * go : 1, n ? 0.94 + 0.06 * go : 1); c.fillStyle = n ? "#ffd3df" : "#fff0f4"; pill(c, -w * 0.38, -hh * 0.28, w * 0.76, hh * 0.56, 26); c.fill(); person(c, 0, hh * 0.02, w * 0.36, (Math.floor(t * 0.45) + n) % 2 ? "#c9557d" : "#8f6fd0"); c.restore(); }
          c.restore(); heart(c, x, y + hh * 0.76, w * 0.1 * (1 + 0.08 * Math.sin(t * 5)));
        }
        say(c, "Illustration", x, y + hh - w * 0.09, w * 0.066, { f: "Anek", w: 600, col: "#d9c9f4" });
        // the downloads: as many arrows as the app's share
        const n = Math.round((V ? 9 : 14) * v), side = fate ? -1 : 1;
        for (let j = 0; j < n; j++) { const u = (t * 0.5 + j / n + (j * 0.37) % 1) % 1, ax = V ? x + (((j * 0.618) % 1) - 0.5) * w * 0.9 : x + side * (w * 0.5 + 60 + ((j * 0.618) % 1) * 170), ay = V ? 205 + u * 90 : y + 20 + u * (hh - 60); c.globalAlpha = e * on * Math.sin(Math.PI * u) * 0.95; c.strokeStyle = col; c.lineWidth = V ? 6 : 8; c.lineCap = c.lineJoin = "round"; const z = V ? 13 : 19; c.beginPath(); c.moveTo(ax, ay - z * 1.5); c.lineTo(ax, ay + z); c.moveTo(ax - z, ay); c.lineTo(ax, ay + z); c.lineTo(ax + z, ay); c.stroke(); }
        c.globalAlpha = e * (0.35 + 0.65 * on);
        say(c, fate ? "Astrology apps" : "Dating apps", x, y + hh + (V ? 74 : 66), V ? 56 : 58, { col: fate ? GOLD : "#ff9dbd", max: V ? 440 : 520 });
        if (big && it.title) say(c, it.title, x, y + hh + (V ? 142 : 140), V ? 60 : 76, { max: 520 });
        c.restore();
      });
      if (q.first) { const a = easeOut(prog(t, tokAt(q.l, /^more/i, 1), tokAt(q.l, /^more/i, 1) + 0.4)); const x = V ? 540 : 960, y = V ? 640 : 410, s = V ? 74 : 104; c.save(); c.globalAlpha = a; disc(c, x, y, s * a, "#fff6ea"); say(c, V ? ">" : ">", x, y + s * 0.36, s * 1.2, { f: "Anek", w: 800, col: "#1c1238" }); c.restore(); if (V) return; }
    },
    /* June: two lines cross (only the crossing is a fact, so it says so) */
    cross(c, t, q) {
      const x0 = V ? 110 : 250, x1 = V ? 970 : 1670, m = q.marks[0], p = smooth(prog(t, m.t + 0.3, tokAt(m.l, /^(ahead|first)/i, 2.4) + 0.5)), yy = (z, k) => (V ? 640 : 400) + k * (V ? 230 : 165) * (1 - Math.pow(z / 0.6, 1.25));
      const jx = lerp(x0, x1, 0.6), jy = V ? 640 : 400, on = prog(p, 0.58, 0.68);
      c.strokeStyle = "rgba(255,246,234,.4)"; c.lineWidth = 3; c.setLineDash([4, 12]); c.beginPath(); c.moveTo(jx, jy - 230); c.lineTo(jx, jy + (V ? 300 : 230)); c.stroke(); c.setLineDash([]);
      for (const [k, col, s] of [[-1, LOVE, "Dating apps"], [1, GOLD, "Astrology apps"]]) {
        const P = []; for (let i = 0; i <= 80 * p; i++) P.push([lerp(x0, x1, i / 80), yy(i / 80, k)]); if (P.length < 2) continue;
        c.save(); c.strokeStyle = col; c.lineWidth = 14; c.lineCap = "round"; c.shadowColor = col; c.shadowBlur = 24; c.beginPath(); P.forEach((z, i) => c[i ? "lineTo" : "moveTo"](...z)); c.stroke(); c.restore();
        const [ex, ey] = P[P.length - 1]; (k > 0 ? star : heart)(c, ex, ey, 34, col);
        say(c, s, x0, yy(0, k) + (k < 0 ? -34 : 78), V ? 52 : 56, { col: k > 0 ? GOLD : "#ff9dbd", al: "left" });
      }
      glow(c, jx, jy, 130, "#fff0c8", 0.8 * on); say(c, m.it.title, jx, jy - 250, V ? 84 : 92, { a: on, max: 700 });
      say(c, "Simplified: shows the order, not exact numbers", W / 2, V ? 1080 : 690, V ? 36 : 32, { f: "Anek", w: 600, col: "#b9a9e6" });
    },
    /* chapter: the chart, with the camera falling towards the next house */
    chap(c, t, q) {
      const s = V ? 700 : 660, x = V ? X0 - s / 2 : 170, y = V ? 330 : 190, lit = [0, 3, 6, 9, 1, 11, 4, 8, 2, 5, 7, 10][q.i % 12], p = prog(t, q.t + 0.15, q.t + 1.2);
      const Q = houses(x, y, s, s), m = mid(Q[lit]), z = 1 + 0.05 * easeOut(prog(t, q.t, q.t1));
      c.save(); c.translate(x + s / 2, y + s / 2); c.scale(z, z); c.translate(-x - s / 2, -y - s / 2);
      chart(c, x, y, s, p, { lit, litp: prog(t, q.t + 0.7, q.t + 1.1), col: q.i % 2 ? LOVE : GOLD });
      say(c, String(q.i + 1), m[0], m[1] + s * 0.036, s * (lit % 3 ? 0.1 : 0.13), { col: NIGHT, a: prog(t, q.t + 0.8, q.t + 1.1) });
      c.restore();
    },
  };

  /* ================= the running order ================= */
  const SQ = [];
  const push = (t, kind, o = {}) => SQ.push({ t, kind, ...o });
  const PAGE = { stars: "totals", hearts: "totals", rise: "growth", fall: "growth", chart: "chart", chat: "chat", share: "share", times: "times", cash: "money", tiny: "money", hidden: "money", paid: "paid", choose: "choose", cross: "cross", word: "word" };
  const caps = [];
  const runLines = (lines, end, at = {}, punch = new Set()) => lines.forEach((l, k) => {
    const nx = lines[k + 1], b = nx ? nx.start - 0.12 : end, t = l.start - 0.36;
    if (punch.has(l.id)) { push(t, "plain"); return bigLine(l, t + 0.3, b); }
    const it = at[l.id];
    if (it && PAGE[it.icon]) push(t, PAGE[it.icon], { mark: it.icon, it, l });
    else {
      const ss = K.lineSlots(l.id).filter((s) => IMG[s]);
      const m = Math.min(ss.length, Math.max(1, Math.floor((l.end - l.start) / 1.6)));
      for (let q = 0; q < m; q++) push(q ? l.start + (q * (l.end - l.start)) / m : t, "photo", { slot: ss[q], l });
      if (it) label(it, (m > 1 ? l.start + ((m - 1) * (l.end - l.start)) / m : t) + 0.8, b);
    }
    // no picture for a line outside the chapters: draw what it says (the money, or the two apps side by side)
    if (!it && end !== undefined && !K.lineSlots(l.id).some((s) => IMG[s]) && lines.free) {
      if (/money|store|pay/i.test(l.tokens.map((z) => z.w).join(" ")) && TOT.cash && TOT.tiny) { push(t, "money", { mark: "cash", it: TOT.cash, l }); SQ.push({ t: t + 0.01, at: l.start + (l.end - l.start) * 0.45, kind: "money", mark: "tiny", it: TOT.tiny, l }); }
      else push(t, "race", { l, first: lines === HOOK && k === 0, nums: lines !== HOOK });
    }
    caps.push({ l, b: nx ? b - 0.12 : b });
  });

  /* ================= words ================= */
  const vis = (el, a, b) => { set(el, { visibility: "hidden" }, 0); set(el, { visibility: "visible" }, Math.max(0, a)); set(el, { visibility: "hidden" }, b); };
  const fits = [];
  const out = (el, b, d = 0.2) => anim(el, [{ opacity: 1 }, { opacity: 0 }], b - d, d, { ease: "linear", fill: "forwards" });
  const AFFAIR = /^(love|dat|soul|heart|swip|roman|marr|couple|find)/i;
  const speak = (spans, toks, pre) => spans.forEach((sp, k) => {
    const tk = toks[k];
    if (tk.em && AFFAIR.test(tk.w.replace(/[^\p{L}]/gu, ""))) sp.classList.add("lv");
    anim(sp, [{ opacity: pre, translate: "0 .12em" }, { opacity: 1, translate: "0 0" }], tk.s - 0.08, 0.22, { ease: "out" });
  });
  function drawCaption({ l, b, hero }) {
    const a = l.start - 0.25;
    const el = h("div", hero ? "cap hero" : "cap", txt), tx = h("div", "cap-t", el);
    speak(tokens(tx, l, "cw"), l.tokens, 0.28);
    vis(el, a, b + 0.02);
    anim(tx, [{ opacity: 0 }, { opacity: 1 }], a, 0.18);
    out(tx, b);
    fits.push([tx, V ? { min: 58, max: 96, maxW: 950, maxH: 350 } : { min: 46, max: 78, maxW: 1480, maxH: 196 }]);
  }
  function bigLine(l, a, b) {
    const el = h("div", "big", txt), tx = h("div", "big-t", el);
    speak(tokens(tx, l, "cw"), l.tokens, 0.18);
    vis(el, a, b + 0.05);
    anim(tx, [{ opacity: 0 }, { opacity: 1 }], a, 0.35);
    out(tx, b);
    fits.push([tx, { min: 60, max: V ? 128 : 130, maxW: V ? 930 : 1500, maxH: V ? 820 : 580 }]);
    cue(a, "chime", 0.2);
  }
  function label(it, a, b) {
    const el = h("div", "lab", txt, `<b>${esc(it.title)}</b>${it.body ? `<span>${esc(it.body)}</span>` : ""}`);
    vis(el, a, b);
    anim(el, [{ opacity: 0, translate: V ? "-40px 0" : "40px 0" }, { opacity: 1, translate: "0 0" }], a, 0.45);
    out(el, b - 0.05, 0.16);
  }

  const HOOK = HK.lines;
  HOOK.free = true;
  runLines(HOOK, HK.end - 0.05);
  SQ[0].t = -2;
  if (!V) {
    // the channel's own moment, then Pip says hello in the middle of the sky
    push(HK.end - 0.1, "name");
    cue(HK.end + 0.1, "chime", 0.4);
    push(IT.start - 0.35, "plain");
    caps.push({ l: IT.lines[0], b: (IT.lines[1] || WS.lines[0]).start - 0.24, hero: 1 });
    const more = [...IT.lines.slice(1), ...WS.lines, ...PR.lines, ...BD.lines]; more.free = true;
    runLines(more, SEC[0].S);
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
    fits.push([tx, { min: 56, max: V ? 128 : 132, maxW: V ? 940 : 880, maxH: V ? 400 : 460 }]);
    runLines(x.body, x.E - 0.05, x.at, x.punch);
  });
  if (RC) { const r = [...RC.lines]; r.free = true; runLines(r, OU.start - 0.1); }
  const last = OU.lines[OU.lines.length - 1], ctaAt = last.start - 0.35, fin = OU.lines.slice(0, -1);
  fin.forEach((l, k) => { const b = fin[k + 1] ? fin[k + 1].start - 0.12 : last.start - 0.15; if (V || K.lineSlots(l.id).length) return runLines([l], b); push(l.start - 0.42, "plain"); bigLine(l, l.start - 0.1, b); });
  { const s = K.lineSlots(last.id)[0]; if (s != null && IMG[s]) push(ctaAt, "photo", { slot: s, l: last }); else push(ctaAt, "choose", { mark: "choose", it: { title: "Find it", body: "Predict it" }, l: last }); }
  caps.push({ l: last, b: total + 1 });
  const ctaW = h("div", "ku-cta", stage);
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
    if (p && p.kind === q.kind && !["photo", "chap", "race", "name"].includes(q.kind)) { if (q.mark) p.marks.push(q.at ? { ...q, t: q.at } : q); return; }
    if (p && q.kind === "photo" && p.slot === q.slot) return;
    q.marks = q.mark ? [{ ...q }] : [];
    RUN.push(q);
  });
  const PIC = {};
  await Promise.all([...new Set(RUN.filter((q) => q.kind === "photo").map((q) => q.slot))].map((s) => new Promise((ok) => { const im = new Image(); im.onload = () => { PIC[s] = im; ok(); }; im.onerror = ok; im.src = IMG[s].src; })));
  const D = 0.85; // a page change
  RUN.forEach((q, k) => {
    q.t1 = RUN[k + 1] ? RUN[k + 1].t : total + 5;
    q.zoomOut = k % 2;
    const pv = RUN[k - 1];
    q.way = !pv ? null : pv.kind === "photo" && q.kind === "photo" && k % 2 ? "swipe" : "houses";
    q.d = Math.min(D, (q.t1 - q.t) * 0.9);
    if (q.kind === "photo") K.useClip(q.slot, q.t, Math.min(total + 1, q.t1 + D + 0.05));
    if (k) cue(q.t, "whoosh", 0.12);
  });
  // the picture sinks into the night at the bottom (and a little at the top), where the words are
  const PH = V ? 1290 : H;
  const [VEIL] = (() => {
    const [c, g] = off(W, H), l = g.createLinearGradient(0, 0, 0, H), a = (o, v) => l.addColorStop(o, `rgba(21,13,46,${v})`);
    if (V) { a(0, 0.72); a(0.13, 0.25); a(0.2, 0); a(0.45, 0); a(0.6, 0.86); a(0.67, 1); a(1, 1); }
    else { a(0, 0.72); a(0.13, 0.18); a(0.2, 0); a(0.52, 0); a(0.72, 0.7); a(0.86, 0.94); a(1, 1); }
    g.fillStyle = l; g.fillRect(0, 0, W, H);
    return [c];
  })();
  function photo(c, t, q) {
    const im = K.clipFrame(q.slot, t) || PIC[q.slot];
    if (!im) return sky(c, t);
    const clip = K.isClip(q.slot), p = clamp((t - q.t) / (q.t1 + D - q.t), 0, 1), z = clip ? 1.02 : q.zoomOut ? lerp(1.09, 1.01, p) : lerp(1.01, 1.09, p);
    const s = Math.max(W / im.width, PH / im.height), w = im.width * s, hh = im.height * s;
    c.fillStyle = NIGHT; c.fillRect(0, 0, W, H);
    c.save(); c.translate(W / 2, PH * 0.4); c.scale(z, z); c.translate(-W / 2, -PH * 0.4);
    c.drawImage(im, (W - w) / 2, (PH - hh) * 0.3, w, hh);
    c.restore();
    c.fillStyle = "rgba(58,22,92,.13)"; c.fillRect(0, 0, W, H);
    c.drawImage(VEIL, 0, 0);
  }
  const draw = (c, t, q) => { if (q.kind === "photo") return photo(c, t, q); sky(c, t); c.save(); SCENES[q.kind](c, t, q); c.restore(); };
  const [oA, gA] = off(W, H);
  const HS = houses(-2, -2, W + 4, H + 4), ORD = [0, 6, 3, 9, 1, 7, 11, 5, 2, 8, 10, 4];
  const LN = chartLines(0, 0, W, H);
  function frame(t) {
    let k = RUN.length - 1;
    while (k > 0 && RUN[k].t > t) k--;
    const q = RUN[k], pv = RUN[k - 1], p = pv ? clamp((t - q.t) / q.d, 0, 1) : 1;
    if (p >= 1) return draw(cx, t, q);
    if (q.way === "swipe") { // the old picture is a card thrown to one side
      draw(cx, t, q);
      cx.fillStyle = `rgba(21,13,46,${0.55 * (1 - smooth(p))})`; cx.fillRect(0, 0, W, H);
      gA.setTransform(1, 0, 0, 1, 0, 0); draw(gA, t, pv);
      const e = p * p * (2.6 - 1.6 * p), dir = k % 4 === 1 ? 1 : -1;
      cx.save(); cx.translate(W / 2 + dir * e * W * 1.25, H * 1.3 + e * 40); cx.rotate(dir * e * 0.24); cx.shadowColor = "rgba(6,2,20,.8)"; cx.shadowBlur = 60;
      cx.drawImage(oA, -W / 2, -H * 1.3); cx.restore();
      return;
    }
    draw(cx, t, pv);
    gA.setTransform(1, 0, 0, 1, 0, 0); draw(gA, t, q);
    cx.save(); cx.beginPath();
    ORD.forEach((j, i) => { const e = easeInOut(clamp((p - i * 0.034) / 0.6, 0, 1)); if (!e) return; const Q = HS[j], m = mid(Q), z = e * 1.012; poly(cx, Q.map((a) => [m[0] + (a[0] - m[0]) * z, m[1] + (a[1] - m[1]) * z])); });
    cx.clip(); cx.drawImage(oA, 0, 0); cx.restore();
    const a = Math.sin(Math.PI * clamp(p * 1.05, 0, 1));
    cx.save(); cx.globalAlpha = a * 0.9; cx.strokeStyle = GOLD; cx.lineWidth = V ? 4 : 5; cx.shadowColor = GOLD; cx.shadowBlur = 18; LN.slice(1).forEach((L) => line(cx, L, clamp(p * 2.4, 0, 1))); cx.restore();
  }
  /* the two travellers: a heart from the left, a star from the right; they meet at the very end */
  function path(t) {
    const x0 = V ? 70 : 72, x1 = V ? 1010 : W - 72, y = V ? 1836 : 1030, p = clamp(t / (total - 1.6), 0, 1), m = (x0 + x1) / 2, a = lerp(x0, m - 22, p), b = lerp(x1, m + 22, p);
    cx.save(); cx.lineCap = "round"; cx.lineWidth = 5;
    cx.setLineDash([2, 14]); cx.strokeStyle = "rgba(255,246,234,.4)"; cx.beginPath(); cx.moveTo(a, y); cx.lineTo(b, y); cx.stroke(); cx.setLineDash([]);
    cx.strokeStyle = LOVE; cx.beginPath(); cx.moveTo(x0, y); cx.lineTo(a, y); cx.stroke(); cx.strokeStyle = GOLD; cx.beginPath(); cx.moveTo(b, y); cx.lineTo(x1, y); cx.stroke();
    if (p >= 1) glow(cx, m, y, 90, "#ffe0b0", 0.9 * prog(t, total - 1.6, total - 1));
    glow(cx, a, y, 44, LOVE, 0.55); heart(cx, a, y, 17); glow(cx, b, y, 44, GOLD, 0.55); star(cx, b, y, 22, GOLD, t * 0.4);
    cx.restore();
  }

  /* ================= Pip: the channel's own mascot, always the original ================= */
  const host = K.mascot(stage, { size: 300 });
  host.el.classList.add("ku-host");
  const HX = V ? 930 : 1748, HY = V ? 1706 : 876, HZ = V ? 0.62 : 0.68;
  let was = null;
  const go = (t, x, y, k) => { if (was) host.place(t, 0.2, ...was, 0.001); host.place(t + 0.21, 0.001, x, y, 0.001).place(t + 0.23, 0.5, x, y, k, "springSoft"); was = [x, y]; };
  host.place(-0.02, 0.001, HX, HY, HZ);
  was = [HX, HY];
  if (!V) {
    go(IT.start - 0.35, W / 2, 400, 1.25);
    go((IT.lines[1] || WS.lines[0]).start - 0.45, HX, HY, HZ);
  }
  if (!V) host.hop(IT.lines[0].start + 0.6).morph(WS.start, "search").morph(PR.start - 0.1, "check").morph(BD.start, "owl");
  SEC.forEach((x) => {
    host.hop(x.tl.start + 0.4);
    const l = x.body.find((q) => x.punch.has(q.id)) || x.body[x.body.length - 1], ic = x.body.map((q) => x.at[q.id] && x.at[q.id].icon);
    if (l) host.react(l.start + 0.7, ic.includes("cash") ? "money" : ic.includes("stars") ? "wow" : ic.includes("hearts") ? "love" : "hmm", { hold: 1.5 });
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
