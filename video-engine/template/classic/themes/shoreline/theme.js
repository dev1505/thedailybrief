/* Shoreline: a beach at the end of the day, seen from above. Every wave brings the next picture and its foam is the picture's edge;
   when the sea draws back, words are left written in the wet sand, until the next wave takes them. Along the bottom two sets of
   footprints walk on: big and small, side by side, apart, and side by side again.
   Script items ("> title | small line | scene"): sand (a sentence written in the sand; they add up) · love (what the wave leaves) ·
   tally (the first counts in lines, the second in shells) · word.
   One engine for 16:9 and 9:16 (V). Every frame is a pure function of t. */
(async () => {
  const { anim, set, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, total, h, esc, tr, tokens, IMG } = K;
  const V = !!K.VERTICAL;
  const W = V ? 1080 : 1920, H = V ? 1920 : 1080, TAU = Math.PI * 2;
  const stage = K.$("#stage");
  document.body.classList.add(V ? "sl-v" : "sl-h");
  const SERIES = B.series || "For Whoever Held Your Hand";
  const smooth = (p) => p * p * (3 - 2 * p);
  await Promise.all(["800 90px Gabarito", "700 60px Gabarito", "700 100px Caveat"].map((f) => document.fonts.load(f, "Aa8").catch(() => null)));
  const CREAM = "#fff4e2", GOLD = "#ffd27a";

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
  const cv = h("canvas", "sl-cv qa-skip", stage); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d");
  const txt = h("div", "sl-txt", stage);
  h("div", "sl-id", stage, `<i></i><b>${esc(B.channel)}</b><span>${esc(SERIES)}</span>`);

  /* ================= the sand ================= */
  const rgb = (c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
  const mix = (a, b, p) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], p)))})`; };
  const blob = (g, x, y, r, col) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, col.replace(/[\d.]+\)$/, "0)")); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const BASE = V ? 1150 : 690, TOP = V ? 214 : 118; /* how far the sea comes: with a picture, and drawn back */
  const [SAND] = (() => {
    const [q, g] = off(W, H), r = rand(6), z = g.createLinearGradient(0, 0, 0, H); z.addColorStop(0, "#d0a878"); z.addColorStop(0.42, "#ad8359"); z.addColorStop(0.68, "#74503c"); z.addColorStop(1, "#5e3f33"); g.fillStyle = z; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 150; i++) blob(g, r() * W, r() * H, 90 + r() * 260, r() < 0.5 ? "rgba(255,214,170,.05)" : "rgba(40,18,20,.07)");
    g.filter = "blur(5px)"; for (let i = 0; i < 260; i++) { const x = r() * W, y = r() * H, l = 40 + r() * 130; for (const [d, col] of [[5, "rgba(255,226,186,.10)"], [0, "rgba(70,34,22,.10)"]]) { g.strokeStyle = col; g.lineWidth = 7; g.lineCap = "round"; g.beginPath(); g.moveTo(x - l, y + d + 6); g.quadraticCurveTo(x, y + d - 14, x + l, y + d + 6); g.stroke(); } } g.filter = "none";
    for (let i = 0; i < 60000; i++) { g.fillStyle = r() < 0.5 ? "rgba(255,234,204,.16)" : "rgba(60,26,16,.17)"; const z0 = 0.8 + r() * 1.7; g.fillRect(r() * W, r() * H, z0, z0); }
    for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H, a = 3 + r() * 5; g.fillStyle = "rgba(35,14,14,.3)"; g.beginPath(); g.ellipse(x + 2, y + 3, a, a * 0.7, 0, 0, TAU); g.fill(); g.fillStyle = ["#d9b99a", "#b98f78", "#efe0cc"][i % 3]; g.beginPath(); g.ellipse(x, y, a, a * 0.7, 0, 0, TAU); g.fill(); }
    return [q]; })();

  /* ================= the sea ================= */
  const [WATER] = (() => { const [q, g] = off(W, BASE + 160), r = rand(9), z = g.createLinearGradient(0, 0, 0, BASE + 160); z.addColorStop(0, "#1f5a68"); z.addColorStop(0.6, "#3f8a8c"); z.addColorStop(1, "#8fbfae"); g.fillStyle = z; g.fillRect(0, 0, W, BASE + 160); for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * (BASE + 160), l = 60 + r() * 190; g.strokeStyle = `rgba(255,240,214,${0.05 + r() * 0.13})`; g.lineWidth = 2 + r() * 4; g.beginPath(); g.moveTo(x - l, y); g.quadraticCurveTo(x, y - 12 - r() * 14, x + l, y); g.stroke(); } return [q]; })();
  /* the foam: a long strip, lace above, thick at the edge, the wet shadow under it; it tiles */
  const FW = 2400, FT = 150, FH = 330;
  const [FOAM] = (() => {
const [q, g] = off(FW, FH), r = rand(22), CW = 40, NX = FW / CW, NY = 6, pts = Array.from({ length: NX * NY }, () => [r(), r(), r()]), d = g.createImageData(FW, FH);
    const lump = (x) => { const a = (x / FW) * TAU; return 5 * Math.sin(a * 23) + 4 * Math.sin(a * 41 + 1) + 3 * Math.sin(a * 77 + 2) + 2 * Math.sin(a * 131); };
    for (let y = 0; y < FT + 24; y++) for (let x = 0; x < FW; x++) {
      const X = x + 7 * Math.sin(y * 0.09 + (x / FW) * TAU * 12), Y = y + 6 * Math.sin((x / FW) * TAU * 30), cx0 = Math.floor(X / CW), cy0 = Math.floor(Y / CW); let a = 1e9, b = 1e9;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const u = cx0 + i, w = cy0 + j, pt = pts[((w + NY) % NY) * NX + ((u + NX) % NX)], D = Math.hypot((u + 0.1 + pt[0] * 0.8) * CW - X, (w + 0.1 + pt[1] * 0.8) * CW - Y); if (D < a) { b = a; a = D; } else if (D < b) b = D; }
      const f = clamp(y / FT, 0, 1), th = 2 + 5 * f + 34 * Math.pow(f, 7), lace = clamp((th - (b - a)) / 3.5 + 0.5, 0, 1), rim = clamp(FT + 6 + lump(x) - y, 0, 3) / 3, al = Math.max(lace * (0.12 + 0.86 * Math.pow(f, 1.4)), 0.34 * f * f) * smooth(clamp(y / 50, 0, 1)) * rim, k = (y * FW + x) * 4;
      d.data[k] = 255; d.data[k + 1] = 252; d.data[k + 2] = 244; d.data[k + 3] = 255 * al;
    }
    g.putImageData(d, 0, 0); g.globalCompositeOperation = "destination-over"; const D = g.createLinearGradient(0, FT - 6, 0, FH); D.addColorStop(0, "rgba(58,26,20,.62)"); D.addColorStop(0.16, "rgba(58,26,20,.36)"); D.addColorStop(1, "rgba(58,26,20,0)"); g.fillStyle = D; g.fillRect(0, FT - 6, FW, FH - FT + 6); g.globalCompositeOperation = "source-over"; return [q]; })();
  const edge = (x, t, L, s = 0) => L + 25 * Math.sin(x * 0.0041 + t * 0.42 + s) + 13 * Math.sin(x * 0.0107 - t * 0.63 + s * 2) + 6 * Math.sin(x * 0.023 + t * 0.9) + 9 * Math.sin(t * 0.8 + s);
  const sheet = (c, t, L, s) => { c.beginPath(); c.moveTo(-10, -10); c.lineTo(-10, edge(-10, t, L, s)); for (let x = 0; x <= W + 16; x += 16) c.lineTo(x, edge(x, t, L, s)); c.lineTo(W + 10, -10); c.closePath(); };
  const foam = (c, t, L, s = 0, a = 1) => { const st = 4, dx = Math.round(t * 16 + s * 500) % FW; c.save(); c.globalAlpha *= a; for (let x = 0; x < W; x += st) { const sx = (x + dx) % FW > FW - st ? 0 : (x + dx) % FW; c.drawImage(FOAM, sx, 0, st, FH, x, edge(x + st / 2, t, L, s) - FT + 6, st, FH); } c.restore(); };
  const water = (c, t) => { c.drawImage(WATER, Math.sin(t * 0.3) * 14 - 16, Math.sin(t * 0.5) * 8 - 8, W + 32, BASE + 176); };

  /* ================= the footprints ================= */
  const foot = (c, x, y, z, left, a) => { if (a <= 0) return; c.save(); c.translate(x, y); c.rotate((left ? -1 : 1) * 0.1); c.scale(z, z * (left ? 1 : -1)); for (const [dx, dy, col] of [[2, 3.5, `rgba(255,222,186,${0.34 * a})`], [0, 0, `rgba(34,14,16,${0.62 * a})`]]) { c.fillStyle = col; c.beginPath(); c.ellipse(-22 + dx, dy, 13, 11, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-26 + dx, -9 + dy); c.bezierCurveTo(-8 + dx, -5 + dy, 4 + dx, -18 + dy, 16 + dx, -15 + dy); c.bezierCurveTo(28 + dx, -10 + dy, 25 + dx, 12 + dy, 12 + dx, 13 + dy); c.bezierCurveTo(-2 + dx, 13 + dy, -10 + dx, 8 + dy, -26 + dx, 9 + dy); c.fill(); for (const [u, v, q] of [[32, -13, 6.2], [35, -3, 4.8], [33.5, 5, 4.2], [30, 11.5, 3.7], [25, 16.5, 3.2]]) { c.beginPath(); c.arc(u + dx, v + dy, q, 0, TAU); c.fill(); } } c.restore(); };
  const FX = V ? [300, 1030] : [300, 1830], FY = V ? 1765 : 1010, STEP = V ? 58 : 64;
  function prints(c, t) {
    const N = Math.floor((FX[1] - FX[0]) / STEP), u = prog(t, 0.5, total - 1.5) * N;
    for (let i = 0; i < N; i++) { const a = smooth(clamp(u - i, 0, 1)); if (a <= 0) break; const f = i / N, x = FX[0] + i * STEP, kid = lerp(0.42, 1, smooth(clamp(f / 0.5, 0, 1))), away = Math.sin(Math.PI * clamp((f - 0.3) / 0.45, 0, 1)), gap = V ? 42 : 25, L = i % 2 === 0;
      foot(c, x, FY - gap - away * (V ? 26 : 9) + (L ? -7 : 7), V ? 1.02 : 0.9, L, a); foot(c, x + 14, FY + gap + away * (V ? 30 : 9) + (L ? -6 : 6), (V ? 1.02 : 0.9) * kid, L, a * (1 - 0.72 * away)); }
  }

  /* ================= writing in the sand: scenes, drawn in a box 1000 wide around (0,0) ================= */
  const carve = (c, s, x, y, z, o = {}) => { const a = o.a ?? 1, p = o.p ?? 1; if (a <= 0 || p <= 0) return; c.save(); c.globalAlpha *= a; c.font = `${o.w || 700} ${z}px ${o.f || "Caveat"}`; let w = c.measureText(s).width; if (o.max && w > o.max) { z *= o.max / w; c.font = `${o.w || 700} ${z}px ${o.f || "Caveat"}`; w = o.max; } const x0 = o.al === "left" ? x : x - w / 2; c.textAlign = "left"; if (p < 1) { c.beginPath(); c.rect(x0 - 20, y - z * 1.1, (w + 40) * p, z * 1.7); c.clip(); } c.lineJoin = "round"; c.strokeStyle = c.fillStyle = "rgba(255,224,188,.5)"; c.lineWidth = z * 0.05; c.strokeText(s, x0 + z * 0.026, y + z * 0.036); c.strokeStyle = c.fillStyle = "rgba(36,14,16,.92)"; c.lineWidth = z * 0.035; c.strokeText(s, x0, y); c.fillText(s, x0, y); if (o.col) { c.fillStyle = o.col; c.fillText(s, x0, y); } c.restore(); };
  const shell = (c, x, y, z, i) => { c.save(); c.translate(x, y); c.rotate(((i * 37) % 60) / 60 - 0.5); c.scale(z, z); c.fillStyle = "rgba(34,14,16,.45)"; c.beginPath(); c.ellipse(4, 10, 32, 24, 0, 0, TAU); c.fill(); c.fillStyle = ["#ffe9d0", "#ffc9a8", "#fff6e8", "#f4b59a", "#ffdf9e"][i % 5]; c.beginPath(); c.moveTo(0, 24); c.bezierCurveTo(-46, 8, -36, -30, 0, -30); c.bezierCurveTo(36, -30, 46, 8, 0, 24); c.fill(); c.strokeStyle = "rgba(150,80,60,.45)"; c.lineWidth = 2.6; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(0, 22); c.quadraticCurveTo(k * 11, -4, k * 13, -25 + Math.abs(k) * 4); c.stroke(); } c.restore(); };
  const wrapBy = (toks, m) => { const o = [[]]; let k = 0; for (const z of toks) { if (k && k + z.w.length > m) { o.push([]); k = 0; } o[o.length - 1].push(z); k += z.w.length + 1; } return o; };
  const rowsAt = (toks, m) => wrapBy(toks, m).map((q) => ({ s: q.map((z) => z.w).join(" "), a: q[0].s - 0.25, b: q[q.length - 1].e }));
  const SCENES = {
    sand(c, t, q) { q.marks.forEach((m, i) => carve(c, m.it.title, 0, (V ? -190 : -130) + i * (V ? 215 : 165), V ? 150 : 158, { max: 940, p: easeOut(prog(t, m.t + 0.3, m.t + 1.15)) })); },
    love(c, t, q) { const m = q.marks[0], p = easeOut(prog(t, q.t + 0.85, q.t + 1.7)); c.save(); c.shadowColor = "rgba(255,196,110,.5)"; c.shadowBlur = 40 * p; carve(c, m.it.title, 0, 70, V ? 270 : 300, { max: 1000, p, col: GOLD }); c.restore(); },
    tally(c, t, q) {
      const [A, Z] = q.marks, z = Z ? smooth(prog(t, Z.t + 0.2, Z.t + 0.9)) : 0, y0 = V ? -190 : -120;
      carve(c, A.it.title, 0, y0, V ? 230 : 210, { p: easeOut(prog(t, A.t + 0.3, A.t + 1.1)), a: 1 - z, max: 940 });
      for (let i = 0; i < 15; i++) { const x = (i - 7) * 62, p = easeOut(prog(t, A.t + 0.7 + i * 0.07, A.t + 1 + i * 0.07)); if (p <= 0 || z >= 1) continue; c.save(); c.globalAlpha *= 1 - z; c.lineCap = "round"; for (const [d, col] of [[3, "rgba(255,224,188,.5)"], [0, "rgba(36,14,16,.92)"]]) { c.strokeStyle = col; c.lineWidth = 11; c.beginPath(); c.moveTo(x + d, y0 + 80 + d); c.lineTo(x + ((i * 13) % 9) - 4 + d, y0 + 80 + 130 * p + d); c.stroke(); } c.restore(); }
      if (Z) { carve(c, Z.it.title, 0, y0, V ? 260 : 230, { p: easeOut(prog(t, Z.t + 0.7, Z.t + 1.4)), col: GOLD, max: 960 }); const R = V ? 5 : 3, C = 30 / R; for (let i = 0; i < 30; i++) { const p = easeOut(prog(t, Z.t + 0.7 + i * 0.045, Z.t + 1.05 + i * 0.045)); if (p > 0) shell(c, ((i % C) - (C - 1) / 2) * (V ? 148 : 96), y0 + (V ? 120 : 92) + Math.floor(i / C) * (V ? 104 : 86), (V ? 1.25 : 1) * (1.5 - 0.5 * p) * Math.min(1, p * 2), i); } }
    },
    /* the Short's last picture: the sentence goes, and only the first stroke of what it meant is left */
    hide(c, t, q) { const l = q.marks[0].l, a = l.end - 0.15; if (t < a + 0.85) carve(c, "Have you eaten?", 0, 20, 190, { max: 960, p: easeOut(prog(t, q.t + 0.4, q.t + 1.3)) }); else carve(c, "I love you", 0, 50, 270, { max: 1000, p: 0.3 * prog(t, a + 1.2, a + 2.4), col: GOLD }); },
    word(c, t, q) { q.marks.forEach((m, i, A) => { const nx = A[i + 1]; if (t < m.t || (nx && t >= nx.t)) return; carve(c, m.it.title, 0, 40, 220, { max: 960, p: easeOut(prog(t, m.t + 0.3, m.t + 1.1)) }); }); },
    plain() {},
    chap(c, t, q) { const R0 = rowsAt(SEC[q.i].tl.tokens, V ? 14 : 22), z = V ? 210 : R0.length > 1 ? 200 : 230, mw = V ? 960 : 1560; R0.forEach((x, i) => carve(c, x.s, W / 2, (V ? 730 : 480) + (i - (R0.length - 1) / 2) * z * 0.95, z, { max: mw, p: prog(t, x.a, x.b + 0.1) })); },
    name(c, t, q) { carve(c, B.channel, W / 2, 500, 330, { max: 1500, p: easeOut(prog(t, q.t + 0.4, q.t + 1.4)), col: GOLD }); carve(c, SERIES, W / 2, 660, 104, { max: 1300, p: easeOut(prog(t, q.t + 1, q.t + 1.8)) }); },
  };

  /* ================= the running order ================= */
  const SQ = [];
  const push = (t, kind, o = {}) => SQ.push({ t, kind, ...o });
  const SCN = new Set(["sand", "love", "tally", "word"]);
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
    if (it && SCN.has(it.icon)) { push(it.icon === "love" ? l.start - 0.6 : t, it.icon, { mark: it.icon, it, l, zk: side }); lastZ = side; }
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
    fits.push([tx, hero ? { min: 54, max: 80, maxW: 1480, maxH: 200 } : V ? { min: 60, max: 104, maxW: 955, maxH: 385 } : { min: 44, max: 70, maxW: 1420, maxH: l === last ? 100 : 172 }]);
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
  const OPEN = B.ending === "open", lastPic = K.lineSlots(last.id).filter((q) => PIC[q])[0]; /* the Short stops while the eyes are still opening */
  if (OPEN) push(last.start - 0.6, "hide", { mark: "hide", it: { title: "" }, l: last, zk: S1 });
  else if (lastPic != null) push(ctaAt, "photo", { slot: lastPic, l: last, zk: S1 });
  else push(ctaAt, "word", { mark: "word", it: { title: "Call them" }, l: last, zk: S1 });
  caps.push({ l: last, b: total + 1, zk: S1 });
  const ctaW = h("div", "sl-cta", stage);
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
  const D = 1.35;
  RUN.forEach((q, k) => {
    q.t1 = RUN[k + 1] ? RUN[k + 1].t : total + 5;
    q.d = Math.min(D, (q.t1 - q.t) * 0.9);
    q.zoomOut = k % 2;
    if (q.kind === "photo") K.useClip(q.slot, q.t, Math.min(total + 1, q.t1 + D + 0.05));
    if (k) cue(q.t, "whoosh", q.kind === "chap" ? 0.2 : 0.08);
  });
  /* ================= one frame: sand, writing, footprints, and the sea on top ================= */
  const PH = BASE + 62;
  function photo(c, t, q) {
    const im = K.clipFrame(q.slot, t) || PIC[q.slot]; if (!im) return water(c, t);
    const p = clamp((t - q.t) / (q.t1 + D - q.t), 0, 1), z = K.isClip(q.slot) ? 1.01 : q.zoomOut ? lerp(1.08, 1.01, p) : lerp(1.01, 1.08, p), k = Math.max(W / im.width, PH / im.height) * z, w = im.width * k, hh = im.height * k;
    c.drawImage(im, (W - w) / 2, (PH - hh) * (V ? 0.3 : 0.36), w, hh);
    const G = c.createLinearGradient(0, BASE - 260, 0, BASE + 40); G.addColorStop(0, "rgba(30,70,78,0)"); G.addColorStop(1, "rgba(30,70,78,.42)"); c.fillStyle = G; c.fillRect(0, BASE - 260, W, 330);
    const T0 = c.createLinearGradient(0, 0, 0, 190); T0.addColorStop(0, "rgba(24,12,18,.42)"); T0.addColorStop(1, "rgba(24,12,18,0)"); c.fillStyle = T0; c.fillRect(0, 0, W, 190);
  }
  const BX = { T: [960, 478, 0.98], V: [540, 700, 1] };
  const write = (c, t, q) => { if (q.kind === "photo") return; if (q.kind === "name" || q.kind === "chap") return SCENES[q.kind](c, t, q); if (!q.mark) return; const [x, y, z] = BX[q.zk] || BX.T; c.save(); c.translate(x, y); c.scale(z, z); SCENES[q.kind](c, t, q); c.restore(); };
  const sea = (c, t, L, s, draw) => { c.save(); sheet(c, t, L, s); c.clip(); draw(); c.restore(); foam(c, t, L, s); };
  const isP = (q) => q.kind === "photo";
  function frame(t) {
    let k = RUN.length - 1; while (k > 0 && RUN[k].t > t) k--;
    const q = RUN[k], pv = RUN[k - 1], p = pv ? clamp((t - q.t) / q.d, 0, 1) : 1, e = easeInOut(p), c = cx;
    c.drawImage(SAND, 0, 0);
    if (p >= 1) { write(c, t, q); prints(c, t); if (isP(q)) return sea(c, t, BASE, 0, () => photo(c, t, q)); let L = TOP; if (q.kind === "hide") { const a = q.marks[0].l.end - 0.15; L = lerp(TOP, BASE, Math.sin(Math.PI * smooth(prog(t, a, a + 1.7)))); } return sea(c, t, L, 0, () => water(c, t)); }
    if (isP(q) && isP(pv)) { prints(c, t); sea(c, t, BASE, 0, () => photo(c, t, pv)); /* the new wave comes in over the old one and stops on the same line */ return sea(c, t, lerp(-190, BASE, e), 0, () => photo(c, t, q)); }
    if (isP(q)) { write(c, t, pv); prints(c, t); return sea(c, t, lerp(TOP, BASE, e), 0, () => { water(c, t); c.globalAlpha = smooth(clamp(p * 1.7, 0, 1)); photo(c, t, q); c.globalAlpha = 1; }); }
    if (isP(pv)) { write(c, t, q); prints(c, t); return sea(c, t, lerp(BASE, TOP, e), 0, () => { water(c, t); c.globalAlpha = 1 - smooth(clamp(p * 1.35 - 0.2, 0, 1)); photo(c, t, pv); c.globalAlpha = 1; }); }
    write(c, t, p < 0.5 ? pv : q); prints(c, t); sea(c, t, lerp(TOP, BASE, Math.sin(Math.PI * e)), 0, () => water(c, t));
  }

  /* ================= Pip: the channel's own mascot, always the original, on the sand ================= */
  const host = K.mascot(stage, { size: 300 });
  host.el.classList.add("sl-host");
  const HX = V ? 150 : 140, HY = V ? 1765 : 960, HZ = V ? 0.72 : 0.54;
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
  hook((t) => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; frame(t); });
  K.ctaBursts(cta, ctaW);
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
