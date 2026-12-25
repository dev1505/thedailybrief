/* Citylights: a city seen from above at night. One long glowing avenue; every small light on it is somebody walking to the cinema, and Pip
   hovers over that avenue for the whole trip. The clip always stands in the SAME place (16:9: right-hand side, 9:16: the whole screen), so the eye
   never has to look for it. It does not move, tilt or glide, and nothing is drawn over it. A new picture comes up through the old one in one soft
   upward sweep, both still playing. Words stand on the left and stay lit until the clip ends (9:16: two lines low in the picture, only while they are spoken); its own light falls on the houses around it.
   When the voice stops, the lights in the street swell with how loud that crowd really is (images/<slot>.env.json).
   Script: a line has one [slot]; the same slot on the next line plays on. A line without one stands alone over the city. A section title
   flies one stop further along the avenue. In a Short whose last line says "watch the full video" a button with those words comes up.
   Label words: (at: Kolkata) · (note: …). A clip has to be longer than its time here: it is never held still. Every frame is a pure function of t. */
(async () => {
  const { anim, set, hook, cue, clamp, lerp, easeInOut, rand } = E;
  const { B, T, total, h, esc, tokens, IMG } = K;
  const V = !!K.VERTICAL, W = V ? 1080 : 1920, H = V ? 1920 : 1080, TAU = Math.PI * 2, FACE = "Baloo2";
  const stage = K.$("#stage"), sm = (t, a, b) => { const p = clamp((t - a) / (b - a), 0, 1); return p * p * (3 - 2 * p); };
  document.body.classList.add(V ? "ci-v" : "ci-h");
  await Promise.all([800, 700, 600].map((w) => document.fonts.load(`${w} 60px ${FACE}`, "Aa8").catch(() => null)));
  const off = (w, hh) => { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(hh); return [c, c.getContext("2d")]; };
  const cv = h("canvas", "ci-cv qa-skip", stage); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d"), txt = h("div", "ci-txt", stage);

  /* ================= pictures ================= */
  const PIC = {}, META = {};
  await Promise.all(Object.keys(IMG).map((s) => new Promise((ok) => { const im = new Image(); im.onload = () => { PIC[s] = im; ok(); }; im.onerror = ok; im.src = IMG[s].src; })));
  const metaOf = (s) => (META[s] ||= (() => { const l = (B.images && B.images[s] && B.images[s].label) || "", g = (k) => (new RegExp(`\\(${k}: ([^)]+)\\)`).exec(l) || [])[1] || ""; return { at: g("at"), note: g("note") }; })());
  /** where a picture stands: always the same place, whole, never larger than its own pixels */
  const RC = {}, rectOf = (s) => (RC[s] ||= (() => { const im = PIC[s], ar = im.width / im.height, clip = K.isClip(s);
    if (V) { if (clip && im.height >= 1800) return { x: 0, y: 0, w: W, h: H, full: true }; const w = Math.min(clip ? W : 960, im.width, (clip ? 1500 : watchTk && K.lineSlots(last.id).includes(s) ? 650 : 1040) * ar), hh = w / ar; return { x: (W - w) / 2, y: clip ? 190 : 210, w, h: hh, wide: clip }; }
    const hh = Math.min(960, im.height, 860 / ar), w = hh * ar; return { x: Math.round(1398 - w / 2), y: Math.round(540 - hh / 2), w: Math.round(w), h: Math.round(hh) }; })());
  const loud = (s, u) => { const e = IMG[s] && IMG[s].clip && IMG[s].clip.env; if (!e || u < 0) return 0; let a = 0, n = 0; for (let k = -5; k <= 3; k++) { const j = Math.floor(u * 30) + k; if (j < 0 || j >= e.length) continue; for (const c of e[j]) a += parseInt(c, 16); n += 105; } return n ? Math.min(1, (a / n) * 1.7) : 0; };

  /* ================= time plan: one thing at a time ================= */
  const SWEEP = 0.5, OUT = T("outro"), titles = new Set(B.sections.map((s) => s.title && s.title.id)), first = V ? null : T("intro").lines[0];
  const ALL = [T("hook"), ...(V ? [] : ["intro", "workspace", "prep", "board"].map(T)), ...B.sections.map((_, i) => T(`sec-${i}`)), V ? null : T("recap"), OUT].filter(Boolean).flatMap((b) => b.lines).sort((a, b) => a.start - b.start), last = ALL[ALL.length - 1];
  const SND = {}; [B.hook, B.intro, B.workspace, B.prep, B.board, ...B.sections.map((s) => [s.title, ...(s.lines || [])]), B.takeaways, B.recap, B.outro].forEach((g) => (g || []).forEach((l) => { if (l && l.sounds) SND[l.id] = l.sounds; }));
  const word = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""), quiet = (l) => (SND[l.id] || []).some((x) => /^b\d+$/.test(x.name) && x.gain >= 0.9);
  const watchTk = V && last.tokens.find((k, i) => word(k.w) === "watch" && last.tokens.slice(i, i + 4).some((x) => word(x.w) === "full"));
  const SC = [];
  ALL.forEach((l, i) => {
    const p = ALL[i - 1], t = p ? Math.max(p.end + 0.05, l.start - 0.4) : -1, slot = K.lineSlots(l.id).find((s) => PIC[s]), kind = titles.has(l.id) ? "chap" : slot ? "pic" : "open";
    if (l === first) { const k = l.tokens.findIndex((x, j) => j && /[.!?]$/.test(l.tokens[j - 1].w)), u = k > 0 ? l.tokens[k].s - 0.2 : l.end; SC.push({ kind: "name", t, l }); if (slot && k > 0) SC.push({ kind: "pic", slot, t: Math.max(u, l.start + 1.6), l, from: k }); return; }
    SC.push({ kind: l === last && !slot ? "end" : kind, slot: kind === "pic" ? slot : null, t, l });
  });
  SC.forEach((q, i) => { q.t1 = SC[i + 1] ? SC[i + 1].t : total + 1; });
  const RUN = []; SC.forEach((q) => { const p = RUN[RUN.length - 1]; if (p && q.slot && p.slot === q.slot) { p.t1 = q.t1; p.parts.push(q); } else RUN.push({ ...q, parts: [q] }); });
  RUN.forEach((q, i) => { q.c0 = Math.max(0, q.t); if (q.slot) { q.end = Math.min(total, q.t1 + (RUN[i + 1] ? SWEEP + 0.03 : 0)); K.useClip(q.slot, q.c0, q.end, true); } if (i) cue(q.t, q.kind === "chap" ? "chime" : "whoosh", q.kind === "chap" ? 0.16 : 0.04); });
  /** nobody speaks and a clip is on: from, to, slot */
  const FREE = RUN.filter((q) => q.slot && K.isClip(q.slot)).flatMap((q) => q.parts.map((p, i) => ({ a: p.l.end + 0.1, b: q.parts[i + 1] ? q.parts[i + 1].l.start - 0.1 : q.t1, q, on: quiet(p.l) }))).filter((x) => x.on && x.b - x.a > 0.7);
  const swell = (t) => { let r = 0; for (const f of FREE) if (t > f.a && t < f.b + 0.6) r = Math.max(r, loud(f.q.slot, t - f.q.c0) * sm(t, f.a, f.a + 0.5) * (1 - sm(t, f.b, f.b + 0.6))); return r; };

  /* ================= the city, painted once: a strip that repeats ================= */
  const P = V ? 2700 : 3600, AM = 150, TH = H + 2 * AM + 40, Z = V ? 1.25 : 1, PX = V ? 540 : 190, PY = V ? 1330 : 905, GAP = 232 * Z;
  const bend = (x) => Math.sin((x / P) * TAU) * 96 + Math.sin((x / P) * TAU * 3 + 1) * 34, ROW = (k, x) => bend(x) * (1 - Math.min(0.5, Math.abs(k) * 0.08)) + k * GAP + (k ? Math.sin((x / P) * TAU * 2 + k * 1.9) * 16 : 0);
  const BASE = AM + PY + 20; /* where the avenue lies on the painted strip */
  const N = Math.round(P / (300 * Z)), CX = Array.from({ length: N }, (_, i) => ((i + 0.5) * P) / N), slant = (i, dy) => Math.sin(i * 2.4) * 0.16 * dy;
  const CITY = (() => {
    const [q, g] = off(P, TH), r = rand(2027), wrap = (f) => { for (const d of [-P, 0, P]) { g.save(); g.translate(d, 0); f(); g.restore(); } };
    g.fillStyle = "#0b1233"; g.fillRect(0, 0, P, TH); const K0 = -Math.ceil(BASE / GAP) - 1, K1 = Math.ceil((TH - BASE) / GAP) + 1;
    const line = (k, w, col, blur) => { g.save(); g.strokeStyle = col; g.lineWidth = w; if (blur) g.filter = `blur(${blur}px)`; g.beginPath(); for (let x = -80; x <= P + 80; x += 20) g.lineTo(x, BASE + ROW(k, x)); g.stroke(); g.restore(); };
    const cross = (i, w, col, blur) => wrap(() => { g.save(); g.strokeStyle = col; g.lineWidth = w; if (blur) g.filter = `blur(${blur}px)`; g.beginPath(); for (let y = -40; y <= TH + 40; y += 40) g.lineTo(CX[i] + slant(i, y - BASE), y); g.stroke(); g.restore(); });
    for (let k = K0; k <= K1; k++) if (k) { line(k, 46 * Z, "rgba(255,150,70,.30)", 14); line(k, 26 * Z, "#5b3f52"); line(k, 5 * Z, "rgba(255,196,120,.55)", 1.5); }
    for (let i = 0; i < N; i++) { cross(i, 36 * Z, "rgba(255,150,70,.22)", 12); cross(i, 18 * Z, "#4a3850"); cross(i, 3.5 * Z, "rgba(255,196,120,.45)", 1.5); }
    line(0, 190 * Z, "rgba(255,150,60,.38)", 38); line(0, 92 * Z, "#8a5240"); line(0, 78 * Z, "#b9713f"); line(0, 40 * Z, "rgba(255,205,120,.55)", 12);
    /* houses: back to front, each block between two streets */
    const roofs = ["#2a3b7c", "#33307a", "#24507e", "#46367f", "#1f4a6c", "#54356f"], WIN = ["#ffd98c", "#ffc061", "#fff0c4", "#8fd8ff"];
    const house = (x, y, w, d, hh, c, lamp) => { g.fillStyle = "rgba(4,7,26,.5)"; g.fillRect(x + 8, y - d + 10, w + 6, d + 4); const G = g.createLinearGradient(0, y - hh, 0, y); G.addColorStop(0, "#1a2558"); G.addColorStop(1, "#3a2f55"); g.fillStyle = G; g.fillRect(x, y - hh, w, hh); g.fillStyle = c; g.fillRect(x, y - hh - d, w, d); g.fillStyle = "rgba(255,255,255,.08)"; g.fillRect(x, y - hh - d, w, 4); g.fillStyle = "rgba(0,0,20,.18)"; g.fillRect(x + w * 0.58, y - hh - d + 4, w * 0.42, d - 4);
      if (r() < 0.5) { g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(x + w * 0.2, y - hh - d * 0.7, w * 0.22, d * 0.3); } const a = 15 * Z, n = Math.max(1, Math.floor((w - 8) / a)), m = Math.max(1, Math.floor((hh - 6) / (17 * Z))); for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) if (r() < 0.62) { g.globalAlpha = 0.55 + r() * 0.45; g.fillStyle = WIN[Math.floor(r() * r() * 4)]; g.fillRect(x + (w - n * a) / 2 + i * a + 3, y - hh + 7 + j * 17 * Z, a - 7, 9 * Z); } g.globalAlpha = 1; };
    const tree = (x, y, s) => { g.fillStyle = "rgba(4,7,26,.45)"; g.beginPath(); g.ellipse(x + 5, y + 4, 15 * s, 8 * s, 0, 0, TAU); g.fill(); [["#0f4a52", 0, 0, 16], ["#1a6a66", -4, -7, 11], ["#2f8f7c", -6, -11, 6]].forEach(([c, a, b, R]) => { g.fillStyle = c; g.beginPath(); g.arc(x + a * s, y - 8 * s + b * s, R * s, 0, TAU); g.fill(); }); };
    const cinema = (x, y) => { const w = 176 * Z, hh = 84 * Z, d = 46 * Z; house(x, y, w, d, hh, "#8c2f5c"); g.fillStyle = "#ff5d6c"; g.fillRect(x - 6, y - hh + 8, w + 12, 40 * Z); g.fillStyle = "#fff3d6"; g.fillRect(x, y - hh + 14, w, 28 * Z); g.fillStyle = "#4a1233"; g.textAlign = "center"; g.font = `800 ${25 * Z}px ${FACE}`; g.fillText("CINEMA", x + w / 2, y - hh + 14 + 22 * Z); for (let i = 0; i <= 14; i++) { g.fillStyle = i % 2 ? "#ffd45e" : "#fff"; g.beginPath(); g.arc(x - 3 + (i * (w + 6)) / 14, y - hh + 8 + 44 * Z, 3.4 * Z, 0, TAU); g.fill(); } };
    for (let k = K0; k <= K1; k++) for (let i = 0; i < N; i++) { /* the block below street k and right of cross street i */
      const xa = CX[i] + 20 * Z, xb = CX[(i + 1) % N] + (i + 1 === N ? P : 0) - 20 * Z, ym = (xa + xb) / 2, park = (i * 7 + k * 13 + 40) % 11 === 0, big = k === -1 && i % 4 === 1, s0 = r() * 1e6; const draw = () => { const R0 = rand(Math.floor(s0)); if (park) { const y0 = BASE + ROW(k, ym) + 34 * Z, y1 = BASE + ROW(k + 1, ym) - 30 * Z, sx = slant(i, (y0 + y1) / 2 - BASE); g.fillStyle = "#103d4a"; g.beginPath(); g.roundRect(xa + sx, y0, xb - xa, y1 - y0, 26); g.fill(); g.fillStyle = "#2c78a8"; g.beginPath(); g.ellipse((xa + xb) / 2 + sx, (y0 + y1) / 2, 62 * Z, 26 * Z, 0.2, 0, TAU); g.fill(); g.fillStyle = "rgba(190,235,255,.35)"; g.fillRect((xa + xb) / 2 + sx - 24, (y0 + y1) / 2 - 4, 40, 3); for (let n = 0; n < 13; n++) tree(xa + sx + 18 + R0() * (xb - xa - 36), y0 + 20 + R0() * (y1 - y0 - 26), Z * (0.9 + R0() * 0.5)); return; }
        for (const row of [0, 1]) { let x = xa; while (x < xb - 34 * Z) { const w = Math.min(xb - x, (44 + R0() * 44) * Z), yb = BASE + ROW(row ? k + 1 : k, x + w / 2) + (row ? -(k + 1 ? 24 : 54) * Z : ((k ? 24 : 54) + 72) * Z), sx = slant(i, yb - BASE), hh = (18 + R0() * 34) * Z; if (big && row && x === xa) { cinema(x + sx + 6, yb); x += 186 * Z; continue; } if (R0() < 0.13) tree(x + sx + w / 2, yb - 6, Z * 1.15); else house(x + sx, yb, w - 5, (30 + R0() * 14) * Z, hh, roofs[Math.floor(R0() * roofs.length)]); x += w; } } };
      if (xb > P - 200 || xa < 200) wrap(draw); else draw(); }
    /* strings of bulbs over the avenue */
    for (let x = 60; x < P; x += 150 * Z) wrap(() => { const y = BASE + bend(x); for (let i = 0; i <= 12; i++) { const u = i / 12, X = x + (u - 0.5) * 40, Y = y - 52 * Z + u * 104 * Z + Math.sin(u * Math.PI) * 9; g.fillStyle = ["#ff6b6b", "#ffd45e", "#7fe0c3", "#fff"][i % 4]; g.beginPath(); g.arc(X, Y, 2.6 * Z, 0, TAU); g.fill(); } });
    return q;
  })();
  /* the camera: a slow walk, and one longer flight with every section title. Always above the avenue */
  const LEGS = RUN.filter((q) => q.kind === "chap" || q.kind === "name").map((q) => [q.t, 2.1]);
  const camX = (t) => { let x = 300 + t * 17; for (const [a, d] of LEGS) x += 720 * easeInOut(clamp((t - a) / d, 0, 1)); return x; };
  const GLOW = (() => { const [q, g] = off(64, 64), G = g.createRadialGradient(32, 32, 0, 32, 32, 32); G.addColorStop(0, "rgba(255,250,225,1)"); G.addColorStop(0.16, "rgba(255,222,140,.95)"); G.addColorStop(0.42, "rgba(255,160,70,.32)"); G.addColorStop(1, "rgba(255,140,50,0)"); g.fillStyle = G; g.fillRect(0, 0, 64, 64); return q; })();
  const WALK = (() => { const r = rand(8); return Array.from({ length: V ? 330 : 420 }, (_, i) => ({ k: i % 3 ? 0 : [-3, -2, -1, 1][Math.floor(r() * 4)], x: r() * P, v: 26 + r() * 40, y: (r() - 0.5) * 66 * Z, s: 0.5 + r() * 0.7, f: r() * TAU, w: 3 + r() * 5 })); })();
  const DIM = (() => { const [q, g] = off(W, H); if (V) { const G = g.createLinearGradient(0, 0, 0, H); G.addColorStop(0, "rgba(8,12,40,.62)"); G.addColorStop(0.55, "rgba(8,12,40,.5)"); G.addColorStop(0.75, "rgba(8,12,40,.12)"); G.addColorStop(1, "rgba(8,12,40,.6)"); g.fillStyle = G; g.fillRect(0, 0, W, H); } else { let G = g.createLinearGradient(0, 0, 0, H); G.addColorStop(0, "rgba(8,12,40,.86)"); G.addColorStop(0.6, "rgba(8,12,40,.74)"); G.addColorStop(0.76, "rgba(8,12,40,.12)"); G.addColorStop(1, "rgba(8,12,40,.35)"); g.fillStyle = G; g.fillRect(0, 0, W, H); } return q; })();
  function city(c, t) {
    const x = camX(t), u = -(((x % P) + P) % P), y = -(AM + 20) - bend(x + PX); for (let a = u; a < W; a += P) c.drawImage(CITY, a, y); const s = swell(t);
    c.globalCompositeOperation = "lighter"; for (const p of WALK) { const wx = (((p.x + p.v * t - x) % P) + P) % P; if (wx > W + 40 && wx < P - 40) continue; const sx = wx > P - 40 ? wx - P : wx, X = x + sx, sy = PY + ROW(p.k, X) - bend(x + PX) + p.y * (p.k ? 0.25 : 1), hop = s * 26 * Math.abs(Math.sin(t * p.w + p.f)) * Z, R = 30 * Z * p.s * (p.k ? 0.7 : 1) * (1 + 0.9 * s); if (sy < -40 || sy > H + 40) continue; c.globalAlpha = 0.62 + 0.38 * Math.sin(t * 1.7 + p.f) * 0.4; c.drawImage(GLOW, sx - R / 2, sy - hop - R / 2, R, R); }
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.drawImage(DIM, 0, 0);
  }

  /* ================= the picture in its place ================= */
  const SHAPE = {}, shapeOf = (r) => (SHAPE[`${r.w}|${r.h}|${r.wide}`] ||= (() => { const [m, g] = off(r.w, r.h); g.filter = "blur(5px)"; g.fillStyle = "#000"; g.beginPath(); r.wide ? g.rect(-40, 9, r.w + 80, r.h - 18) : g.roundRect(9, 9, r.w - 18, r.h - 18, 30); g.fill(); return m; })());
  const [PN, pn] = off(W, H), [TI, ti] = off(12, 16);
  /** e = how far the new picture has come up; from = true: this is the old one going away, only where the new one is not */
  function picture(c, t, q, e, leaving) {
    const r = rectOf(q.slot), clip = K.isClip(q.slot), im = (clip && K.clipFrame(q.slot, t)) || PIC[q.slot];
    if (r.full && e >= 1) { c.drawImage(im, 0, 0, W, H); return; }
    if (!r.full) { ti.clearRect(0, 0, 12, 16); ti.drawImage(im, 0, 0, 12, 16); c.save(); c.globalAlpha = 0.3 * (leaving ? 1 - e : e); c.filter = "blur(40px)"; c.imageSmoothingQuality = "high"; c.drawImage(TI, r.x - 90, r.y - 90, r.w + 180, r.h + 180); c.restore(); }
    pn.globalCompositeOperation = "source-over"; pn.clearRect(0, 0, W, H); pn.imageSmoothingQuality = "high";
    if (clip) pn.drawImage(im, 0, 0, r.w, r.h); else { const z = 1 + 0.07 * clamp((t - q.c0) / Math.max(5, q.t1 - q.c0), 0, 1.1), w = r.w * z, hh = r.h * z; pn.save(); pn.beginPath(); pn.rect(0, 0, r.w, r.h); pn.clip(); pn.drawImage(im, (r.w - w) / 2, (r.h - hh) * 0.4, w, hh); pn.restore(); }
    if (!r.full) { pn.globalCompositeOperation = "destination-in"; pn.drawImage(shapeOf(r), 0, 0); }
    if (e < 1) { const f = H * 0.34, y = lerp(H + f, -f, e) - r.y, G = pn.createLinearGradient(0, y - f, 0, y + f); G.addColorStop(0, leaving ? "#000" : "rgba(0,0,0,0)"); G.addColorStop(1, leaving ? "rgba(0,0,0,0)" : "#000"); pn.globalCompositeOperation = "destination-in"; pn.fillStyle = G; pn.fillRect(0, 0, W, H); }
    c.drawImage(PN, 0, 0, r.w, r.h, r.x, r.y, r.w, r.h);
  }
  const same = (a, b) => { const p = rectOf(a), q = rectOf(b); return ["x", "y", "w", "h"].every((k) => Math.abs(p[k] - q[k]) < 1.5); };
  function frame(t) {
    let k = RUN.length - 1; while (k > 0 && RUN[k].t > t) k--; const q = RUN[k], p = RUN[k - 1], e = p && t < q.t + SWEEP ? easeInOut(clamp((t - q.t) / SWEEP, 0, 1)) : 1;
    if (!(q.slot && rectOf(q.slot).full && e >= 1)) city(cx, t);
    if (e < 1 && p.slot) picture(cx, t, p, q.slot && same(p.slot, q.slot) ? 1 : e, true);
    if (q.slot) picture(cx, t, q, e, false);
  }

  /* ================= words ================= */
  const fits = [], show = (el, a, b, d = 0.28) => { set(el, { visibility: "hidden", opacity: 1 }, 0); set(el, { visibility: "visible" }, Math.max(0, a)); if (a > 0) anim(el, [{ opacity: 0 }, { opacity: 1 }], a, d); if (b < total) { anim(el, [{ opacity: 1 }, { opacity: 0 }], b, 0.22, { fill: "forwards" }); set(el, { visibility: "hidden" }, b + 0.24); } };
  SC.forEach((q, i) => {
    if (q.kind === "name") { const el = h("div", "ci-name", txt, esc(B.channel)); show(el, q.t, q.t1); return; }
    const l = q.l, el = h("div", `cap k-${q.kind}${V && q.slot && !K.isClip(q.slot) ? " low" : ""}${watchTk && l === last ? " k-full" : ""}`, txt), tx = h("div", "cap-t", el);
    tokens(tx, l, "cw").forEach((sp, k) => { if (q.from && k < q.from) { sp.style.display = "none"; return; } const tk = l.tokens[k]; anim(sp, [{ opacity: 0.55 }, { opacity: 1 }], tk.s - 0.06, 0.16, { ease: "out" }); });
    const end = V && K.isClip(q.slot || "") && quiet(l) ? Math.min(l.end + 0.45, q.t1 - 0.05) : q.t1 - 0.02; show(el, q.t > 0 ? q.t + (SC[i - 1] && SC[i - 1].slot === q.slot ? 0.05 : 0.16) : 0, end);
    const big = !q.slot; fits.push([tx, V ? { min: 46, max: big ? 124 : K.isClip(q.slot) ? 66 : 80, maxW: big ? 900 : 860, maxH: big ? 520 : K.isClip(q.slot) ? 160 : 250 } : { min: 46, max: big ? 150 : 104, maxW: big ? 1500 : 790, maxH: big ? 420 : 470 }]);
  });
  { /* where it was filmed, or whose photo it is: small, next to the picture, never on it */ const L = []; RUN.forEach((q) => { if (!q.slot) return; const m = metaOf(q.slot), key = m.at + "|" + m.note, p = L[L.length - 1]; if (key === "|") return; if (p && p.key === key && Math.abs(p.b - q.t) < 0.05) { p.b = q.t1; return; } L.push({ key, ...m, a: q.t, b: q.t1 }); }); L.forEach((x) => show(h("div", "loc", txt, `${x.at ? `<b><i></i>${esc(x.at)}</b>` : ""}${x.note ? `<span>${esc(x.note)}</span>` : ""}`), x.a + (x.a > 0 ? 0.3 : 0), x.b - 0.02)); }

  /* ================= the end: like and subscribe, or the way to the full video ================= */
  const ctaW = h("div", "ci-cta", stage), endQ = RUN[RUN.length - 1]; let cta = { el: ctaW, btns: {} };
  if (watchTk) { ctaW.innerHTML = '<div class="ci-full"><i></i><b>Watch full video</b></div>'; const b = ctaW.firstChild, a = Math.min(watchTk.s - 0.1, total - 3.6); show(ctaW, Math.max(endQ.t + 0.3, a), total + 9); anim(b, [{ scale: 0.8 }, { scale: 1.04, offset: 0.6 }, { scale: 1 }], Math.max(endQ.t + 0.3, a), 0.5); [0.9, 2.1].forEach((d) => anim(b, [{ scale: 1 }, { scale: 1.05 }, { scale: 1 }], watchTk.s + d, 0.6)); }
  else if (!(V && B.ending === "open")) { cta = K.cta(ctaW); show(ctaW, endQ.t + 0.2, total + 9); }

  /* ================= Pip: the original, always in the same place above the avenue ================= */
  const host = K.mascot(stage, { size: 300 }); host.el.classList.add("ci-host"); h("div", "ci-id", stage, `<b>${esc(B.channel)}</b>`);
  if (V) { host.place(-0.02, 0.001, 960, 170, 0.44); if (watchTk && !endQ.slot) host.place(endQ.t, 0.6, 540, 330, 0.9); } else { host.place(-0.02, 0.001, PX, PY, 0.62); }
  RUN.forEach((q) => { if (q.kind === "chap") host.hop(q.t + 0.7); }); if (!V) host.hop(first.start + 0.5); host.react(last.start + 0.4, "love", { hold: 1.6 });

  await K.ready(); await E.frame();
  txt.classList.add("fitting"); fits.forEach(([el, o]) => { el.style.maxWidth = o.maxW + "px"; K.fit(el, o); }); txt.classList.remove("fitting");
  hook((t) => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.globalCompositeOperation = "source-over"; frame(t); });
  if (cta.btns && Object.keys(cta.btns).length) K.ctaBursts(cta, ctaW);
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
