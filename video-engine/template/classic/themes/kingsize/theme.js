/* Kingsize: a film trailer. Upright phone footage fills slanted split screens (or the whole frame), a burning blade cuts from one shot to
   the next, titles are wide cast metal, embers rise. The crown is the thread: one point is lit per chapter, and when the voice stops and
   the crowd's own sound takes over, its points move with how loud that crowd really is (images/<slot>.env.json, one row per frame).
   A line with [sound b7 @word 1 +0.5] and a [pause] hands the screen to clip 7 with its own sound, frame for frame.
   Words in an image label: (at: Bengaluru; Video: who) names the place · (y: 0.3) where a full-screen crop looks · (as: full|hero|wall).
   Script items ("> title | small line | scene"): times (each show's hour) · seats (a hall filling up) · big (a huge number, filled with
   the line's clip) · word (a huge phrase). One engine for 16:9 and 9:16 (V). Every frame is a pure function of t. */
(async () => {
  const { anim, set, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, total, h, esc, tr, tokens, IMG } = K;
  const V = !!K.VERTICAL, W = V ? 1080 : 1920, H = V ? 1920 : 1080, TAU = Math.PI * 2;
  const stage = K.$("#stage");
  document.body.classList.add(V ? "ks-v" : "ks-h");
  const SERIES = B.series || "King Size", INK = "#f6efe4", GOLD = "#ffbe45", RED = "#e3150f";
  const smooth = (p) => p * p * (3 - 2 * p), sm = (t, a, b) => smooth(clamp((t - a) / (b - a), 0, 1));
  await Promise.all(["900 90px ArchivoWide", "700 60px ArchivoWide", "800 60px ArchivoNarrow", "700 40px ArchivoNarrow"].map((f) => document.fonts.load(f, "Aa8").catch(() => null)));

  /* ================= time plan ================= */
  const HK = T("hook"), OU = T("outro");
  const [IT, WS, PR, BD, RC] = ["intro", "workspace", "prep", "board", "recap"].map((k) => (V ? null : T(k)));
  const SEC = B.sections.map((s, i) => {
    const b = T(`sec-${i}`), tl = b.lines.find((l) => s.title && l.id === s.title.id) || b.lines[0], at = {};
    ((s.visual && s.visual.items) || []).forEach((it, k) => { const l = (s.lines || []).find((q) => q.cue === "watch-" + k); if (l) at[l.id] = it; });
    return { i, b, tl, body: b.lines.filter((l) => l !== tl), at, S: Math.max(b.start - 0.15, tl.start - 0.6), E: b.end }; /* the last picture stays until the title is about to land */
  });
  const NS = SEC.length;
  const SND = {};
  [B.hook, B.intro, B.workspace, B.prep, B.board, ...B.sections.map((s) => [s.title, ...(s.lines || [])]), B.takeaways, B.recap, B.outro].forEach((g) => (g || []).forEach((l) => { if (l && l.sounds) SND[l.id] = l.sounds; }));

  const off = (w, hh) => { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(hh); return [c, c.getContext("2d")]; };
  const cv = h("canvas", "ks-cv qa-skip", stage); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d"), txt = h("div", "ks-txt", stage);
  h("div", "ks-id", stage, `<svg viewBox="0 0 40 30"><path d="M2 27V6l9 9L20 2l9 13 9-9v21z" fill="${GOLD}"/></svg><b>${esc(B.channel)}</b><span>${esc(SERIES)}</span>`);

  /* ================= pictures ================= */
  const PIC = {}, META = {};
  await Promise.all(Object.keys(IMG).map((s) => new Promise((ok) => { const im = new Image(); im.onload = () => { PIC[s] = im; ok(); }; im.onerror = ok; im.src = IMG[s].src; })));
  const metaOf = (s) => (META[s] ||= (() => { const l = (B.images && B.images[s] && B.images[s].label) || "", g = (k) => { const m = new RegExp(`\\(${k}: ([^)]+)\\)`).exec(l); return m && m[1].trim(); }, at = g("at"), ref = g("ref"), note = g("note"); return { at: at ? at.split(";").map((x) => x.trim()) : ref ? [note || "", "For reference: " + ref] : note ? ["", note] : null, y: g("y") ? +g("y") : 0.35, as: g("as") }; })());
  const frameOf = (s, t) => K.clipFrame(s, t) || PIC[s];
  const cover = (c, im, x, y, w, hh, fy = 0.35, z = 1, fx = 0.5) => { const k = Math.max(w / im.width, hh / im.height) * z, iw = im.width * k, ih = im.height * k; c.drawImage(im, x + (w - iw) * fx, y + (hh - ih) * fy, iw, ih); };

  /* ================= the air: smoke, glow, embers, grain ================= */
  const SMOKE = (() => { const r = rand(7); return [0, 1, 2].map(() => { const [q, g] = off(640, 640); for (let i = 0; i < 26; i++) { const x = 130 + r() * 380, y = 130 + r() * 380, R = 60 + r() * 120, G = g.createRadialGradient(x, y, 0, x, y, R), a = 0.05 + r() * 0.06; G.addColorStop(0, `rgba(190,120,100,${a})`); G.addColorStop(1, "rgba(190,120,100,0)"); g.fillStyle = G; g.fillRect(x - R, y - R, 2 * R, 2 * R); } return q; }); })();
  const glow = (c, x, y, r, col, a = 1) => { if (a <= 0) return; const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(0.4, `rgba(${col},${a * 0.38})`); q.addColorStop(1, `rgba(${col},0)`); c.fillStyle = q; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
  function air(c, t, warm = 1) {
    c.fillStyle = "#060405"; c.fillRect(0, 0, W, H);
    glow(c, W / 2, H * 1.04, V ? 1150 : 1250, "196,24,10", 0.62 * warm); glow(c, W * (0.5 + 0.2 * Math.sin(t * 0.21)), H * 1.02, V ? 620 : 700, "255,120,30", 0.3 * warm);
    c.save(); c.globalCompositeOperation = "lighter"; for (let i = 0; i < 7; i++) { const s = (V ? 1500 : 1700) * (0.8 + (i % 3) * 0.25), x = ((i * 397 + t * (14 + i * 5)) % (W + s)) - s, y = H * (0.18 + (i % 4) * 0.2) - s * 0.4 + Math.sin(t * 0.2 + i) * 40; c.globalAlpha = 0.5; c.drawImage(SMOKE[i % 3], x, y, s, s * 0.8); } c.restore();
  }
  const EMB = (() => { const r = rand(21); return Array.from({ length: V ? 62 : 84 }, () => ({ x: r(), o: r(), v: 70 + r() * 210, z: 1.2 + r() * r() * 5, w: 0.6 + r() * 1.6, p: r() * 6, h: r() })); })();
  function embers(c, t, k = 1) {
    c.save(); c.globalCompositeOperation = "lighter"; c.lineCap = "round";
    for (const e of EMB) { if (e.h > k) continue; const f = (e.o + (t * e.v) / (H + 200)) % 1, y = H + 60 - f * (H + 200), x = e.x * W + Math.sin(t * e.w + e.p) * 46 + f * 90, a = Math.min(1, (1 - f) * 1.6) * (0.55 + 0.45 * Math.sin(t * 7 * e.w + e.p)); c.strokeStyle = `rgba(255,${Math.round(110 + 90 * e.h)},40,${0.85 * a})`; c.lineWidth = e.z; c.beginPath(); c.moveTo(x, y); c.lineTo(x - Math.cos(t * e.w + e.p) * 3, y + e.v * 0.05); c.stroke(); if (e.z > 3.4) glow(c, x, y, e.z * 6, "255,110,30", 0.3 * a); }
    c.restore();
  }
  const GRAIN = (() => { const [q, g] = off(256, 256), d = g.createImageData(256, 256), r = rand(3); for (let i = 0; i < d.data.length; i += 4) { const v = r() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 20; } g.putImageData(d, 0, 0); return cx.createPattern(q, "repeat"); })();
  const grain = (c, t) => { const f = Math.floor(t * 15), x = (f * 97) % 256, y = (f * 57) % 256; c.save(); c.globalCompositeOperation = "overlay"; c.translate(-x, -y); c.fillStyle = GRAIN; c.fillRect(0, 0, W + 256, H + 256); c.restore(); };
  const shadeOf = (stops, y0, y1) => { const [q, g] = off(4, H), G = g.createLinearGradient(0, y0, 0, y1); stops.forEach(([p, a]) => G.addColorStop(p, `rgba(5,2,3,${a})`)); g.fillStyle = G; g.fillRect(0, 0, 4, H); return q; };
  const LOW = V ? shadeOf([[0, 0], [0.42, 0.72], [1, 0.95]], 960, 1920) : shadeOf([[0, 0], [0.5, 0.66], [1, 0.95]], 560, 1080), TOP = V ? shadeOf([[0, 0.9], [0.55, 0.6], [1, 0]], 0, 460) : shadeOf([[0, 0.92], [0.4, 0.5], [1, 0]], 0, 260);
  const shade = (c, low = 1) => { c.drawImage(TOP, 0, 0, W, H); if (low > 0) { c.globalAlpha = low; c.drawImage(LOW, 0, 0, W, H); c.globalAlpha = 1; } };

  /* ================= cast metal ================= */
  const PAL = { gold: ["#fff6d8", "#ffcf63", "#b8691a", "#ffe19a", "#8a3d0c"], steel: ["#ffffff", "#d9d3cb", "#7d736c", "#f4eee6", "#5a4f4a"], red: ["#ff8d73", "#f0251a", "#8d0806", "#ff4a35", "#5e0304"] }, MET = {};
  /** one line of metal letters, laid out once: { c, w, h, base } drawn centred on x with its baseline at y */
  function metal(s, z, pal = "gold", font = "ArchivoWide", track = 0) {
    const key = [s, z, pal, font, track].join("|"); if (MET[key]) return MET[key];
    const F = `900 ${z}px ${font}`, [, m0] = off(4, 4); m0.font = F; m0.letterSpacing = `${track}px`; const w = m0.measureText(s).width, P = z * 0.35, [q, g] = off(w + P * 2, z * 1.55), y = z * 1.08, top = y - z * 0.72, C = PAL[pal];
    g.font = F; g.letterSpacing = `${track}px`; g.textBaseline = "alphabetic"; g.lineJoin = "round";
    const D = Math.max(4, Math.round(z * 0.045)); for (let i = D; i > 0; i--) { g.fillStyle = i > D * 0.6 ? "#1a0405" : "#4a0a08"; g.fillText(s, P + i * 0.35, y + i); }
    const G = g.createLinearGradient(0, top, 0, y); [[0, 0], [0.38, 1], [0.52, 2], [0.56, 3], [1, 4]].forEach(([p, i]) => G.addColorStop(p, C[i])); g.fillStyle = G; g.fillText(s, P, y);
    g.lineWidth = Math.max(1.5, z * 0.011); g.strokeStyle = C[0]; g.globalAlpha = 0.75; g.strokeText(s, P, y); g.globalAlpha = 1;
    return (MET[key] = { c: q, w, h: q.height, W: q.width, base: y });
  }
  const [SH, sh] = off(W * 1.4, 760);
  /** draws a metal line with a light running across it (p 0…1) */
  function cast(c, m, x, y, sc = 1, a = 1, p = -1, sx = 1) {
    if (a <= 0) return; let src = m.c; if (p > 0 && p < 1 && m.W <= SH.width && m.h <= SH.height) { sh.globalCompositeOperation = "source-over"; sh.clearRect(0, 0, SH.width, SH.height); sh.drawImage(m.c, 0, 0); sh.globalCompositeOperation = "source-atop"; const u = lerp(-300, m.W + 300, p), G = sh.createLinearGradient(u - 170, 0, u + 170, 70); G.addColorStop(0, "rgba(255,255,255,0)"); G.addColorStop(0.5, "rgba(255,250,230,.9)"); G.addColorStop(1, "rgba(255,255,255,0)"); sh.fillStyle = G; sh.fillRect(0, 0, m.W, m.h); src = SH; }
    c.save(); c.globalAlpha *= a; c.translate(x, y); c.scale(sc * sx, sc); c.drawImage(src, 0, 0, m.W, m.h, -m.W / 2, -m.base, m.W, m.h); c.restore();
  }
  const fitZ = (s, z, max, font = "ArchivoWide") => { const [, g] = off(4, 4); g.font = `900 ${z}px ${font}`; const w = g.measureText(s).width; return w > max ? Math.floor((z * max) / w) : z; };
  const slam = (t, a, d = 0.42) => { const p = clamp((t - a) / d, 0, 1); return p <= 0 ? null : { s: 1 + 0.9 * Math.pow(1 - p, 3), a: Math.min(1, p * 3.2), hot: Math.pow(1 - clamp((t - a) / 0.9, 0, 1), 2) }; };
  /** a slam lights the air and throws sparks */
  function burst(c, x, y, u, hot, seed = 1) { if (hot > 0) { c.save(); c.globalCompositeOperation = "lighter"; glow(c, x, y, V ? 760 : 980, "255,70,20", 0.55 * hot); const G = c.createLinearGradient(x - W * 0.62, 0, x + W * 0.62, 0); G.addColorStop(0, "rgba(255,120,40,0)"); G.addColorStop(0.5, `rgba(255,220,170,${0.75 * hot})`); G.addColorStop(1, "rgba(255,120,40,0)"); c.fillStyle = G; c.fillRect(x - W * 0.62, y - 3 - 5 * hot, W * 1.24, 6 + 10 * hot); c.restore(); }
    if (u > 0 && u < 1.1) { const r = rand(seed * 13 + 5); c.save(); c.globalCompositeOperation = "lighter"; c.lineCap = "round"; for (let i = 0; i < 46; i++) { const a = r() * TAU, v = 380 + r() * 1100, k = 1 - Math.exp(-3.2 * u), d = (v * k) / 1.6, X = x + Math.cos(a) * d * (V ? 0.8 : 1.35), Y = y + Math.sin(a) * d * 0.55 + 260 * u * u, l = 26 * (1 - u); c.strokeStyle = `rgba(255,${Math.round(130 + r() * 110)},60,${Math.max(0, 1 - u) * 0.9})`; c.lineWidth = 2 + r() * 3; c.beginPath(); c.moveTo(X, Y); c.lineTo(X - Math.cos(a) * l, Y - Math.sin(a) * l * 0.6); c.stroke(); } c.restore(); } }
  const say = (c, s, x, y, z, o = {}) => { const a = o.a ?? 1; if (a <= 0) return; c.save(); c.globalAlpha *= a; c.textAlign = o.al || "center"; c.letterSpacing = `${o.tr ?? 1}px`; const F = (k) => `${o.w || 800} ${k}px ${o.f || "ArchivoNarrow"}`; c.font = F(z); const w = c.measureText(s).width; if (o.max && w > o.max) c.font = F((z * o.max) / w); c.shadowColor = "rgba(0,0,0,.9)"; c.shadowBlur = 16; c.fillStyle = o.col || INK; c.fillText(s, x, y); c.restore(); };

  /* ================= the crown ================= */
  /** x = centre, y = foot, lv = 7 heights 0…1; lit = how many points burn (chapters) */
  function crown(c, x, y, w, hh, lv, o = {}) {
    const n = lv.length, st = w / (n - 1), base = hh * 0.2, P = lv.map((v, i) => [x - w / 2 + i * st, y - base - hh * (0.16 + 0.64 * v) * (1 - 0.1 * Math.abs(i - (n - 1) / 2) / ((n - 1) / 2))]);
    const path = () => { c.beginPath(); c.moveTo(P[0][0], y); P.forEach(([a, b], i) => { c.lineTo(a, b); if (i < n - 1) c.lineTo(a + st / 2, y - base - hh * 0.1); }); c.lineTo(P[n - 1][0], y); c.closePath(); };
    c.save(); c.globalAlpha *= o.a ?? 1; c.lineJoin = "round";
    const G = c.createLinearGradient(0, y - hh, 0, y); G.addColorStop(0, "rgba(255,226,140,.8)"); G.addColorStop(0.55, "rgba(255,130,30,.5)"); G.addColorStop(1, "rgba(200,20,10,.62)"); path(); c.fillStyle = G; c.globalAlpha *= o.fill ?? 0.62; c.fill(); c.globalAlpha /= o.fill ?? 0.62;
    c.save(); c.globalCompositeOperation = "lighter"; path(); c.strokeStyle = "rgba(255,110,30,.32)"; c.lineWidth = w * 0.022; c.stroke(); path(); c.strokeStyle = "#ffdf95"; c.lineWidth = Math.max(3, w * 0.006); c.stroke(); c.restore();
    c.fillStyle = "#ffe7ae"; c.fillRect(P[0][0], y - base * 0.42, w, Math.max(3, hh * 0.022));
    P.forEach(([a, b], i) => { const on = o.lit == null ? 1 : clamp(o.lit - i, 0, 1), r = w * 0.017 * (1 + 0.35 * lv[i]); if (on) { c.save(); c.globalCompositeOperation = "lighter"; glow(c, a, b - r, r * 6, "255,130,40", 0.75 * on); c.restore(); } c.fillStyle = on > 0.5 ? "#fff3cf" : "#6d4a33"; c.beginPath(); c.arc(a, b - r * 0.8, r, 0, TAU); c.fill(); });
    c.restore();
  }
  /** loudness of a clip's own sound at u seconds, softly smoothed */
  const levels = (slot, u) => { const e = IMG[slot] && IMG[slot].clip && IMG[slot].clip.env; if (!e) return Array(7).fill(0.3); const f = clamp(u * 30, 0, e.length - 1.001), o = []; for (let i = 0; i < 7; i++) { let s = 0, w = 0; for (let k = -3; k <= 1; k++) { const j = clamp(Math.floor(f) + k, 0, e.length - 1), q = 1 / (1 + Math.abs(k)); s += parseInt(e[j][i], 16) * q; w += 15 * q; } o.push((s / w) * clamp(1 - (u * 30 - e.length) / 9, 0.12, 1)); } return o; }; /* the sound is over: the crown sinks */

  /* ================= shots ================= */
  const SK = V ? 0 : 150, poly = (c, P) => { c.beginPath(); P.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
  const push = (t, q) => 1.02 + 0.1 * Math.pow(1 - clamp((t - q.t) / 0.7, 0, 1), 3) + 0.05 * clamp((t - q.t) / Math.max(2, q.t1 - q.t), 0, 1);
  const edge = (c, x0, y0, x1, y1, a = 1, w = 5) => { c.save(); c.globalCompositeOperation = "lighter"; c.lineCap = "round"; for (const [k, col] of [[7, `rgba(255,50,10,${0.16 * a})`], [3, `rgba(255,110,30,${0.4 * a})`], [1, `rgba(255,226,170,${a})`]]) { c.strokeStyle = col; c.lineWidth = w * k; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); } c.restore(); };
  /** three leaning panels (16:9) or three leaning bands (9:16); each drops in a moment after the last */
  function wall(c, t, q, slots, center = -1) {
    air(c, t, 0.7); const n = slots.length, z = push(t, q);
    slots.forEach((s, i) => { const p = easeOut(prog(t, q.t + i * 0.1 - 0.05, q.t + i * 0.1 + 0.4)); if (p <= 0) return; const im = frameOf(s.slot ?? s, t); if (!im) return; const m = metaOf(s.slot ?? s), side = center >= 0 && i !== center;
      c.save();
      if (V) { const hh = H / n, y = i * hh, k = 70, dx = (i % 2 ? 1 : -1) * W * (1 - p); poly(c, [[0, y + (i ? k : 0) + 5], [W, y - (i ? k : 0) + 5], [W, y + hh - (i < n - 1 ? k : 0) - 5], [0, y + hh + (i < n - 1 ? k : 0) - 5]]); c.clip(); cover(c, im, dx, y - k, W, hh + 2 * k, m.y, z); }
      else { const pw = center >= 0 ? (i === center ? 760 : 580) : W / n, x = center >= 0 ? [0, 580, 1340][i] : i * pw, dy = (i % 2 ? 1 : -1) * H * (1 - p); poly(c, [[x + (i ? SK / 2 : -SK) + 5, 0], [x + pw + (i < n - 1 ? SK / 2 : SK) - 5, 0], [x + pw - (i < n - 1 ? SK / 2 : -SK) - 5, H], [x - (i ? SK / 2 : SK) + 5, H]]); c.clip(); const w = pw + SK; cover(c, im, x - SK / 2, dy, w, H, side ? 0.45 : m.y, side ? z * 1.55 : z, side ? (i ? 0.72 : 0.28) : 0.5);
        if (side) { c.globalCompositeOperation = "multiply"; c.fillStyle = "#d8321c"; c.fillRect(x - SK, 0, pw + SK * 2, H); c.globalCompositeOperation = "source-over"; c.fillStyle = "rgba(8,2,3,.28)"; c.fillRect(x - SK, 0, pw + SK * 2, H); } }
      c.restore(); });
    for (let i = 1; i < n; i++) { const a = sm(t, q.t + i * 0.1 + 0.2, q.t + i * 0.1 + 0.5); if (V) edge(c, 0, (i * H) / n + 70, W, (i * H) / n - 70, a * 0.8, 4); else { const x = center >= 0 ? [0, 580, 1340][i] : (i * W) / n; edge(c, x + SK / 2, 0, x - SK / 2, H, a * 0.8, 4); } }
  }
  const [SM, sm0] = off(48, 27);
  function shot(c, t, q) {
    const s = q.slots[0], im = frameOf(s, t), m = metaOf(s), z = push(t, q); if (!im) return air(c, t);
    if (V) { c.fillStyle = "#060405"; c.fillRect(0, 0, W, H); if (im.width / im.height > 1) { sm0.drawImage(im, 0, 0, 48, 27); c.imageSmoothingQuality = "high"; c.drawImage(SM, -200, 0, W + 400, H); c.fillStyle = "rgba(6,3,4,.55)"; c.fillRect(0, 0, W, H); cover(c, im, 0, 420, W, 760, 0.4, z); } else cover(c, im, 0, 0, W, H, 0.4, z); shade(c); return; }
    if (q.kind === "hero") {
      sm0.drawImage(im, 0, im.height * 0.25, im.width, im.width * 0.5625, 0, 0, 48, 27); c.imageSmoothingQuality = "high"; c.drawImage(SM, -60, -40, W + 120, H + 80); c.fillStyle = "rgba(8,3,4,.72)"; c.fillRect(0, 0, W, H); glow(c, 200, H, 900, "190,24,10", 0.42);
      const x = 1090, dx = 240 * Math.pow(1 - clamp((t - q.t) / 0.55, 0, 1), 3); c.save(); poly(c, [[x + SK / 2 + dx, 0], [W, 0], [W, H], [x - SK / 2 + dx, H]]); c.clip(); cover(c, im, x - SK / 2 + dx * 0.5, 0, W - x + SK / 2, H, m.y, z); c.restore(); edge(c, x + SK / 2 + dx, 0, x - SK / 2 + dx, H, 0.9, 4); shade(c, 0.35); return;
    }
    cover(c, im, 0, 0, W, H, m.y, z); shade(c);
  }
  /** the crowd's own sound: their picture in the middle, the same moment huge and red on both sides, and the crown on top of them */
  function roar(c, t, q) {
    const s = q.slots[0], u = t - q.t; if (V) { const im = frameOf(s, t); if (im) cover(c, im, 0, 0, W, H, 0.4, push(t, q)); c.drawImage(TOP, 0, 0, W, H); c.globalAlpha = 0.75; c.drawImage(LOW, 0, 0, W, H); c.globalAlpha = 1; } else { wall(c, t, q, [s, s, s], 1); c.drawImage(TOP, 0, 0, W, H); c.globalAlpha = 0.7; c.drawImage(LOW, 0, 0, W, H); c.globalAlpha = 1; }
    const p = easeOut(prog(t, q.t + 0.15, q.t + 0.6)), lv = levels(s, u).map((v) => v * p), e = lv.reduce((a, b) => a + b, 0) / 7; c.save(); c.globalCompositeOperation = "lighter"; glow(c, W / 2, V ? 1600 : H, V ? 800 : 1000, "255,80,20", 0.5 * e * p); c.restore();
    crown(c, W / 2, (V ? 1545 : 1006) + 60 * (1 - p), V ? 860 : 900, V ? 330 : 262, lv, { a: p, fill: 0.42 });
  }

  /* ================= scenes ================= */
  const num = (s) => parseFloat(String(s).replace(/,/g, "")) || 0;
  const cur = (t, q) => { let k = 0; while (k + 1 < q.marks.length && t >= q.marks[k + 1].l.start - 0.12) k++; return k; };
  const lineAt = (m, k, q) => (k ? m.l.start - 0.12 : q.t + 0.25);
  const [FT, ft] = off(V ? 1080 : 1800, 620);
  const SCENES = {
    times(c, t, q) {
      air(c, t); if (q.bg && PIC[q.bg]) { c.save(); c.globalAlpha = 0.17; cover(c, PIC[q.bg], 0, 0, W, H, 0.4, 1.04 + 0.004 * (t - q.t)); c.restore(); } const k = cur(t, q), y = V ? 800 : 565, m = q.marks[k], a = lineAt(m, k, q), lastOne = k === q.all - 1, s = slam(t, a);
      for (let i = 0; i < k; i++) { const p = sm(t, q.marks[i + 1].l.start - 0.12, q.marks[i + 1].l.start + 0.3), x = V ? W / 2 + (i - 1) * 320 : 330 + i * 420, Y = V ? 380 : 158; cast(c, metal(q.marks[i].it.title, V ? 92 : 84, "steel"), x, Y, 1, 0.75 * p); say(c, q.marks[i].it.body.toUpperCase(), x, Y + 44, V ? 40 : 36, { a: 0.85 * p, col: "#e8d7bf" }); c.save(); c.globalAlpha = p; c.strokeStyle = RED; c.lineWidth = 7; c.beginPath(); c.moveTo(x - 135 * p, Y - 34); c.lineTo(x + 135 * p, Y - 34); c.stroke(); c.restore(); }
      if (!s) return; const z = V ? 330 : lastOne ? 390 : 360; burst(c, W / 2, y - z * 0.34, t - a, s.hot * (lastOne ? 1 : 0.6), k + 1); cast(c, metal(m.it.title, z, lastOne ? "red" : "gold"), W / 2, y, s.s * (1 + 0.02 * (t - a)), s.a, (t - a - 0.3) / 0.9); say(c, `${m.it.body.toUpperCase()}`, W / 2, y + (V ? 110 : 108), V ? 88 : 84, { a: sm(t, a + 0.15, a + 0.4), tr: 6 });
    },
    seats(c, t, q) {
      air(c, t, 0.8); const k = cur(t, q), m = q.marks[k], a = lineAt(m, k, q), prev = k ? num(q.marks[k - 1].it.title) : 0, to = num(m.it.title), v = Math.round(lerp(prev, to, easeOut(prog(t, a, a + (to > 900 ? 1.8 : 0.8))))), R = 22, C = 50, S = slam(t, a);
      /* the screen, then the rows coming toward us */
      const sx = V ? 500 : 640, sy = V ? 300 : 96, shh = V ? 390 : 300, gl = 0.35 + 0.5 * (v / 1100); glow(c, W / 2, sy + shh, V ? 820 : 1150, "255,196,130", 0.36 * gl);
      c.save(); poly(c, [[W / 2 - sx * 0.94, sy], [W / 2 + sx * 0.94, sy], [W / 2 + sx, sy + shh], [W / 2 - sx, sy + shh]]); const G = c.createLinearGradient(0, sy, 0, sy + shh); G.addColorStop(0, "#2a0b09"); G.addColorStop(1, "#5c130d"); c.fillStyle = G; c.fill(); c.lineWidth = 4; c.strokeStyle = "rgba(255,206,130,.75)"; c.stroke(); c.restore();
      for (let r = 0; r < R; r++) { const f = r / (R - 1), e = Math.pow(f, 1.35), y = lerp(sy + shh + 58, V ? 1130 : 742, e), w = lerp(V ? 800 : 1080, V ? 1130 : 1880, e), z = lerp(V ? 8 : 10, V ? 16 : 24, e); for (let i = 0; i < C; i++) { const id = r * C + i, on = id < v, u = i / (C - 1) - 0.5, X = W / 2 + u * w, Y = y + u * u * lerp(30, 96, e); c.fillStyle = on ? (id > v - 40 && v < to ? "#fff0c2" : id % 7 === 3 ? "#ffbe45" : id % 3 ? "#ef2a1b" : "#ff5a34") : "rgba(120,60,50,.28)"; c.beginPath(); c.arc(X, Y - z * 0.45, z * 0.38, 0, TAU); c.fill(); c.fillRect(X - z * 0.44, Y - z * 0.1, z * 0.88, z * 0.62); } }
      const s = v.toLocaleString("en-IN") + (to > 900 && v >= to ? "+" : ""); if (S) cast(c, metal(s, V ? 190 : 176, "gold"), W / 2, sy + (V ? 215 : 178), to > 900 && t > a + 1.8 ? 1 + 0.12 * Math.pow(1 - clamp((t - a - 1.8) / 0.4, 0, 1), 2) : 1, S.a, (t - a - 1) / 0.9); say(c, m.it.body.toUpperCase(), W / 2, sy + (V ? 325 : 262), V ? 70 : 60, { tr: 4 });
      if (to > 900) burst(c, W / 2, sy + shh / 2, t - a - 1.8, t > a + 1.8 ? Math.pow(1 - clamp((t - a - 1.8) / 0.9, 0, 1), 2) * 0.8 : 0, 4);
    },
    big(c, t, q) {
      const k = cur(t, q), m = q.marks[k], a = lineAt(m, k, q), s = slam(t, a), sl = K.lineSlots(m.l.id).filter((x) => PIC[x])[0], im = sl && frameOf(sl, t); air(c, t); if (im) { c.save(); c.globalAlpha = 0.2; cover(c, im, 0, 0, W, H, metaOf(sl).y, 1.05); c.restore(); }
      if (!s) return; const y = V ? 790 : 500, z = fitZ(m.it.title.toUpperCase(), V ? 330 : 440, V ? 960 : 1640), mt = metal(m.it.title.toUpperCase(), z, "gold"); burst(c, W / 2, y - z * 0.34, t - a, s.hot, k + 3);
      cast(c, mt, W / 2, y, s.s * (1 + 0.018 * (t - a)), s.a, (t - a - 0.3) / 1);
      if (im) { /* the crowd shows through the lower half of the letters */ const [w, hh] = [FT.width, FT.height]; ft.globalCompositeOperation = "source-over"; ft.clearRect(0, 0, w, hh); ft.font = `900 ${z}px ArchivoWide`; ft.textAlign = "center"; ft.fillStyle = "#000"; ft.fillText(m.it.title.toUpperCase(), w / 2, z * 1.05); ft.globalCompositeOperation = "source-in"; cover(ft, im, 0, z * 0.25, w, z * 0.9, metaOf(sl).y, 1.05); ft.globalCompositeOperation = "destination-in"; const G = ft.createLinearGradient(0, z * 0.36, 0, z * 1.05); G.addColorStop(0, "rgba(0,0,0,0)"); G.addColorStop(0.6, "rgba(0,0,0,.72)"); G.addColorStop(1, "rgba(0,0,0,.72)"); ft.fillStyle = G; ft.fillRect(0, 0, w, hh); const sc = s.s * (1 + 0.018 * (t - a)); c.save(); c.globalAlpha = s.a * sm(t, a + 0.2, a + 0.6); c.translate(W / 2, y); c.scale(sc, sc); c.drawImage(FT, -w / 2, -z * 1.05); c.restore(); }
      say(c, m.it.body.toUpperCase(), W / 2, y + (V ? 105 : 104), V ? 74 : 74, { a: sm(t, a + 0.2, a + 0.5), max: V ? 940 : 1500, tr: 4 });
    },
    word(c, t, q) { const k = cur(t, q), m = q.marks[k], a = lineAt(m, k, q), s = slam(t, a, 0.5); air(c, t); if (!s) return; const L = m.it.title.split("/").map((x) => x.trim().toUpperCase()), y0 = V ? 760 : 470, zs = L.map((x) => fitZ(x, V ? 230 : 260, V ? 950 : 1560)), z = Math.min(...zs); burst(c, W / 2, y0 - z * 0.3, t - a, s.hot, 9); L.forEach((x, i) => cast(c, metal(x, z, i === L.length - 1 ? "red" : "steel"), W / 2, y0 + (i - (L.length - 1) / 2) * z * 1.02 + z * 0.3, s.s * (1 + 0.015 * (t - a)), s.a, (t - a - 0.35 - i * 0.15) / 0.9)); if (m.it.body) say(c, m.it.body, W / 2, y0 + (L.length / 2) * z * 1.02 + (V ? 90 : 62), V ? 60 : 56, { a: sm(t, a + 0.4, a + 0.7), w: 700 }); },
    plain(c, t) { air(c, t); },
    crowned(c, t, q) { air(c, t); const p = easeInOut(prog(t, q.t, q.t + 1.6)), lv = Array.from({ length: 7 }, (_, i) => (0.55 + 0.4 * Math.sin(Math.PI * (i / 6))) * sm(t, q.t + i * 0.1, q.t + 0.6 + i * 0.1)); burst(c, W / 2, V ? 700 : 420, t - q.t - 1.2, t > q.t + 1.2 ? Math.pow(1 - clamp((t - q.t - 1.2) / 1.2, 0, 1), 2) : 0, 12); crown(c, W / 2, V ? 920 : 640, (V ? 820 : 1000) * (0.94 + 0.06 * p), V ? 480 : 470, lv, { fill: 0.85 }); },
    chap(c, t, q) {
      const x = SEC[q.i], a = x.tl.start - 0.05, s = slam(t, a, 0.5); air(c, t); const lv = Array.from({ length: 7 }, (_, i) => 0.35 + 0.3 * Math.sin(Math.PI * (i / 6)) + (i <= q.i ? 0.3 * sm(t, q.t + 0.2 + (i === q.i ? 0.35 : 0), q.t + 0.7 + (i === q.i ? 0.35 : 0)) : 0)); crown(c, W / 2, V ? 560 : 300, V ? 420 : 360, V ? 230 : 180, lv, { lit: (q.i + sm(t, q.t + 0.55, q.t + 0.85)) * (7 / NS) + 0.001, a: sm(t, q.t, q.t + 0.3), fill: 0.45 });
      if (!s) return; const toks = x.tl.tokens.map((w) => w.w.replace(/[.]$/, "").toUpperCase()), L = [""], lim = V ? 9 : 15; toks.forEach((w) => { const i = L.length - 1; if (L[i] && (L[i] + " " + w).length > lim) L.push(w); else L[i] = (L[i] + " " + w).trim(); }); if (L.length === 2) { let best = 1e9; for (let i = 1; i < toks.length; i++) { const A = toks.slice(0, i).join(" "), Z = toks.slice(i).join(" "), g = Math.max(A.length, Z.length); if (g < best) { best = g; L[0] = A; L[1] = Z; } } } const z = Math.min(...L.map((r) => fitZ(r, V ? 200 : 236, V ? 960 : 1640))), y0 = V ? 960 : 600; burst(c, W / 2, y0 - z * 0.1, t - a, s.hot, q.i + 2);
      L.forEach((r, i) => cast(c, metal(r, z, i === L.length - 1 ? "red" : "steel"), W / 2, y0 + (i - (L.length - 1) / 2) * z * 1.0 + z * 0.34, s.s * (1 + 0.02 * (t - a)), s.a, (t - a - 0.3 - i * 0.15) / 0.8)); },
    name(c, t, q) { air(c, t); const a = q.t + 0.25, s = slam(t, a, 0.5), m = metal(String(B.channel).toUpperCase(), fitZ(String(B.channel).toUpperCase(), 210, 1640), "steel"); crown(c, W / 2, 330, 420, 210, Array.from({ length: 7 }, (_, i) => (0.5 + 0.4 * Math.sin(Math.PI * (i / 6))) * sm(t, q.t + 0.1 + i * 0.05, q.t + 0.6 + i * 0.05)), { fill: 0.7 }); if (!s) return; burst(c, W / 2, 500, t - a, s.hot, 3); cast(c, m, W / 2, 580, s.s, s.a, (t - a - 0.3) / 0.8); const b = slam(t, a + 0.45, 0.4); if (b) cast(c, metal(SERIES.toUpperCase(), 130, "red"), W / 2, 760, b.s, b.a, (t - a - 0.9) / 0.8); },
  };

  /* ================= the running order ================= */
  const SQ = [], caps = [], locs = [], SCN = new Set(["times", "seats", "big", "word", "crowned"]);
  const add = (t, kind, o = {}) => SQ.push({ t, kind, ...o });
  const tokAt = (l, w) => { const f = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""), k = w && l.tokens.find((x) => f(x.w).startsWith(f(w))); return k ? k.s : l.start; };
  const breakOf = (l) => { const s = (SND[l.id] || []).find((x) => /^b\d+$/.test(x.name) && PIC[x.name.slice(1)] && x.live !== 0 && x.gain >= 0.9); return s ? { slot: s.name.slice(1), t: Math.max(0, tokAt(l, s.word) + (s.at || 0)) } : null; };
  const runLines = (lines, end, at = {}) => lines.forEach((l, k) => {
    const nx = lines[k + 1], b = nx ? nx.start - 0.12 : end, t = l.start - 0.3, br = breakOf(l), e = br ? br.t : b, it = at[l.id]; let zk = "B";
    if (it && SCN.has(it.icon)) add(t, it.icon, { mark: 1, it, l });
    else {
      const ss = K.lineSlots(l.id).filter((s) => PIC[s]), as = ss.length ? metaOf(ss[0]).as : 0;
      if (!ss.length) { if (!SQ.length || SQ[SQ.length - 1].kind !== "plain") add(t, "plain"); }
      else if (ss.length >= 3 && as !== "full") add(t, "wall", { slots: ss.slice(0, 3), l });
      else { const m = Math.min(ss.length, Math.max(1, Math.floor((e - t) / 0.75))); for (let q = 0; q < m; q++) { const kd = metaOf(ss[q]).as === "hero" && !V ? "hero" : "full"; if (!q && kd === "hero") zk = "L"; add(q ? t + (q * (e - t)) / m : t, zk === "L" ? "hero" : "full", { slots: [ss[q]], l }); } }
      const pl = ss.slice(0, 3).map((s) => metaOf(s).at || ["", ""]), mixed = ss.length > 2 && pl.some((p) => p[0] !== pl[0][0]); /* shots from different places side by side: only who filmed them */
      if (ss.length && metaOf(ss[0]).at) locs.push({ at: mixed ? ["", pl.map((p) => p[1]).find(Boolean) || ""] : metaOf(ss[0]).at, a: t + 0.25, b: e });
    }
    caps.push({ l, b: Math.min(b, e) - 0.04, zk: V ? "V" : zk });
    if (br) { add(br.t, "roar", { slots: [br.slot] }); locs.push({ at: metaOf(br.slot).at, a: br.t + 0.1, b, live: 1 }); }
  });

  /* ================= words ================= */
  const vis = (el, a, b) => { set(el, { visibility: "hidden" }, 0); set(el, { visibility: "visible" }, Math.max(0, a)); set(el, { visibility: "hidden" }, b); };
  const fits = [], out = (el, b, d = 0.14) => anim(el, [{ opacity: 1 }, { opacity: 0 }], b - d, d, { ease: "linear", fill: "forwards" });
  function drawCaption({ l, b, zk }) {
    const a = l.start - 0.2, el = h("div", `cap z${zk}${l === last ? " lst" : ""}`, txt), tx = h("div", "cap-t", el);
    tokens(tx, l, "cw").forEach((sp, k) => { const tk = l.tokens[k]; anim(sp, [{ opacity: 0.24, scale: 1 }, { opacity: 1, scale: tk.em ? 1.12 : 1.05, offset: 0.35 }, { opacity: 1, scale: 1 }], tk.s - 0.06, tk.em ? 0.3 : 0.18, { ease: "out" }); });
    vis(el, a, b + 0.02); anim(tx, [{ opacity: 0 }, { opacity: 1 }], a, 0.12); out(tx, b);
    fits.push([tx, zk === "V" ? { min: 70, max: 128, maxW: 965, maxH: l === last ? 325 : 395 } : zk === "L" ? { min: 80, max: 150, maxW: 965, maxH: 630 } : { min: 60, max: 96, maxW: 1465, maxH: l === last ? 225 : 215 }]);
  }

  runLines(HK.lines, HK.end - 0.05); SQ[0].t = -2;
  if (!V) { add(HK.end - 0.05, "name"); cue(HK.end + 0.15, "chime", 0.3); add(IT.start - 0.3, "plain"); caps.push({ l: IT.lines[0], b: (IT.lines[1] || WS.lines[0]).start - 0.16, zk: "B" }); runLines([...IT.lines.slice(1), ...WS.lines, ...PR.lines, ...BD.lines], SEC[0].S); }
  SEC.forEach((x) => { add(x.S, "chap", { i: x.i }); runLines(x.body, SEC[x.i + 1] ? SEC[x.i + 1].S : x.E - 0.05, x.at); });
  if (RC) runLines(RC.lines, OU.start - 0.1);
  const last = OU.lines[OU.lines.length - 1], ctaAt = last.start - 0.35;
  OU.lines.slice(0, -1).forEach((l, k, L) => { const b = L[k + 1] ? L[k + 1].start - 0.12 : last.start - 0.15; if (V || K.lineSlots(l.id).length) return runLines([l], b); add(l.start - 0.35, "crowned"); caps.push({ l, b, zk: "B" }); });
  const lp = K.lineSlots(last.id).filter((q) => PIC[q])[0]; if (lp != null) add(ctaAt, "full", { slots: [lp], l: last }); else add(ctaAt, "crowned"); caps.push({ l: last, b: total + 1, zk: V ? "V" : "B" });
  const ctaW = h("div", "ks-cta", stage), cta = K.cta(ctaW), full = V ? last.tokens.findIndex((t) => /^full/i.test(t.w)) : -1;
  if (full >= 0) { const f = h("div", "cta-full", null, `<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg><span>${tr("Watch full video")}</span>`); cta.el.prepend(f); anim(f, [{ opacity: 0, translate: "0 60px", scale: 0.8 }, { opacity: 1, translate: "0 0", scale: 1 }], ctaAt + 0.3, 0.4, { ease: "out" }); const u = last.tokens[full].s; anim(f, [{ scale: 1 }, { scale: 1.07, offset: 0.45 }, { scale: 1 }], u, 0.6, { ease: "inOut" }); }
  vis(ctaW, ctaAt + 0.3, total + 1);

  /* neighbouring lines from one place share one tag */
  locs.sort((a, b) => a.a - b.a); const LC = []; locs.forEach((x) => { const p = LC[LC.length - 1]; if (p && x.at && p.at.join() === x.at.join() && x.a - p.b < 0.8) p.b = Math.max(p.b, x.b); else if (x.at) LC.push({ ...x }); });
  LC.forEach((x) => { const el = h("div", "loc", txt, `${x.at[0] ? `<b>${esc(x.at[0])}</b>` : ""}${x.at[1] ? `<span>${esc(x.at[1])}</span>` : ""}`); vis(el, x.a, x.b); anim(el, [{ opacity: 0, translate: "-40px 0" }, { opacity: 1, translate: "0 0" }], x.a, 0.3, { ease: "out" }); });
  locs.filter((x) => x.live).forEach((x) => { const el = h("div", "live", txt, `<i></i>${tr("Real crowd sound")}`); vis(el, x.a, x.b); anim(el, [{ opacity: 0 }, { opacity: 1 }], x.a, 0.25); });

  /* ================= pages ================= */
  SQ.sort((a, b) => a.t - b.t);
  const RUN = [];
  SQ.forEach((q) => { const p = RUN[RUN.length - 1]; if (p && p.kind === q.kind) { if (q.mark && SEC.find((z) => z.at[p.l.id] && z.at[q.l.id])) return void p.marks.push(q); if (q.kind === "plain" || (q.slots && q.kind !== "roar" && p.slots.join() === q.slots.join())) return; } q.marks = q.mark ? [{ ...q }] : []; if (q.mark) { const x = SEC.find((z) => z.at[q.l.id]); q.all = x ? Object.values(x.at).filter((i) => i.icon === q.kind).length : 1; } q.bg = p && p.slots && p.slots[0]; RUN.push(q); });
  const D = 0.34;
  RUN.forEach((q, k) => { q.t1 = RUN[k + 1] ? RUN[k + 1].t : total + 5; q.d = Math.min(D, (q.t1 - q.t) * 0.8); const e = Math.min(total + 1, q.t1 + D + 0.05), t0 = Math.max(q.t, 0); (q.slots || []).forEach((s) => K.useClip(s, t0, e)); if (q.kind === "big") q.marks.forEach((m, i) => K.lineSlots(m.l.id).slice(0, 1).forEach((s) => K.useClip(s, i ? m.l.start - 0.13 : t0, q.marks[i + 1] ? q.marks[i + 1].l.start - 0.11 : e))); if (k) cue(q.t, "whoosh", q.kind === "chap" ? 0.2 : 0.07); });
  const page = (c, t, q) => { if (q.kind === "roar") return roar(c, t, q); if (q.kind === "wall") { wall(c, t, q, q.slots); return shade(c); } if (q.slots) return shot(c, t, q); SCENES[q.kind](c, t, q); };
  /** the blade: the next shot opens behind a slanted burning edge */
  function frame(t) {
    let k = RUN.length - 1; while (k > 0 && RUN[k].t > t) k--; const q = RUN[k], pv = RUN[k - 1], p = pv ? clamp((t - q.t) / q.d, 0, 1) : 1, c = cx;
    if (p >= 1) page(c, t, q); else { page(c, t, pv); const e = easeInOut(p), dir = k % 2 ? 1 : -1, L = V ? 300 : 260; c.save(); if (V) { const y = dir > 0 ? lerp(-L, H + L, e) : lerp(H + L, -L, e); poly(c, dir > 0 ? [[0, -9], [W, -9], [W, y - L / 2], [0, y + L / 2]] : [[0, y + L / 2], [W, y - L / 2], [W, H + 9], [0, H + 9]]); c.clip(); page(c, t, q); c.restore(); edge(c, 0, y + L / 2, W, y - L / 2, Math.sin(Math.PI * p), 7); } else { const x = dir > 0 ? lerp(-L, W + L, e) : lerp(W + L, -L, e); poly(c, dir > 0 ? [[-9, 0], [x + L / 2, 0], [x - L / 2, H], [-9, H]] : [[x + L / 2, 0], [W + 9, 0], [W + 9, H], [x - L / 2, H]]); c.clip(); page(c, t, q); c.restore(); edge(c, x + L / 2, 0, x - L / 2, H, Math.sin(Math.PI * p), 7); } }
    embers(c, t, q.slots ? 0.45 : 1); grain(c, t);
    if (!V) { c.fillStyle = "#060405"; c.fillRect(0, 0, W, 66); c.fillRect(0, H - 34, W, 34); const x = W * clamp(t / total, 0, 1); c.fillStyle = "#3a0f0c"; c.fillRect(0, H - 34, W, 3); c.fillStyle = RED; c.fillRect(0, H - 34, x, 3); c.save(); c.globalCompositeOperation = "lighter"; glow(c, x, H - 32, 46, "255,130,40", 0.9); c.restore(); }
  }

  /* ================= Pip: always the original, a small mark in the corner ================= */
  const host = K.mascot(stage, { size: 300 }); host.el.classList.add("ks-host");
  const HX = V ? 965 : 1822, HY = V ? 1690 : 948, HZ = V ? 0.52 : 0.42; let was = [HX, HY];
  const go = (t, x, y, k) => { host.place(t, 0.2, ...was, 0.001); host.place(t + 0.21, 0.001, x, y, 0.001).place(t + 0.23, 0.45, x, y, k, "springSoft"); was = [x, y]; };
  host.place(-0.02, 0.001, HX, HY, HZ);
  if (!V) { host.place(HK.end - 0.2, 0.2, HX, HY, 0.001); go(IT.start - 0.3, W / 2, 430, 1.25); go((IT.lines[1] || WS.lines[0]).start - 0.4, HX, HY, HZ); host.hop(IT.lines[0].start + 0.6); }
  RUN.filter((q) => q.kind === "roar").forEach((q) => { host.hop(q.t + 0.3); if (q.t1 - q.t > 1.8) host.hop(q.t + 1.3); });
  host.react(last.start + 0.4, "love", { hold: 1.6 });

  caps.forEach(drawCaption);
  await K.ready(); await E.frame();
  fits.forEach(([el, o]) => K.fit(el, o));
  hook((t) => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.globalCompositeOperation = "source-over"; frame(t); });
  K.ctaBursts(cta, ctaW);
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
