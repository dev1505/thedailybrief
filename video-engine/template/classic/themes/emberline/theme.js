/* Emberline: one fuse burns along the bottom of the whole film, one notch for each city. Everything on screen is made of its embers.
   A picture is a grid of glowing dots that grow until the photo is whole; it leaves by shrinking back into embers, which drift over and
   become the next picture or the next big word. The picture stands in the fire: a halftone flame breathes around it with the clip's own
   sound. 16:9: words on one side, the upright clip at its own shape near the middle; when the voice rests and the street is heard, the
   words step away and the clip glides to the centre once. 9:16: the clip fills the top, its burning lower edge sinks to the floor for
   such a moment. Words in an image label: (at: City) · (big: 2 KM) one dot-matrix figure · (say: ...) a small line under it ·
   (veil: words) an ember curtain in front of the clip until the next line · (y: 0.35) where the crop sits.
   Every frame is a pure function of t. */
(async () => {
  const { anim, set, hook, cue, clamp, lerp, rand } = E;
  const { B, T, total, h, esc, tokens, IMG } = K;
  const V = !!K.VERTICAL, W = V ? 1080 : 1920, H = V ? 1920 : 1080, TAU = Math.PI * 2;
  const stage = K.$("#stage");
  document.body.classList.add(V ? "eb-v" : "eb-h");
  const smooth = (p) => p * p * (3 - 2 * p), sm = (t, a, b) => smooth(clamp((t - a) / (b - a), 0, 1)), sine = (p) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(p, 0, 1));
  const WIDE = "ArchivoWide", BODY = "SpaceGrotesk";
  await Promise.all([`900 90px ${WIDE}`, `800 90px ArchivoNarrow`, `700 60px ${BODY}`, `500 40px ${BODY}`].map((f) => document.fonts.load(f, "Aa8").catch(() => null)));
  const off = (w, hh, o) => { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(hh); return [c, c.getContext("2d", o)]; };
  const cv = h("canvas", "eb-cv qa-skip", stage); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d"), txt = h("div", "eb-txt", stage);
  const WIN = 1240, D0 = 1.2; /* 9:16: how far down a picture reaches while words are read; one change of picture, in seconds */
  const INNER = 880, MIDY = V ? 0 : 462;

  /* ================= pictures and what their labels say ================= */
  const PIC = {}, META = {};
  await Promise.all(Object.keys(IMG).map((s) => new Promise((ok) => { const im = new Image(); im.onload = () => { PIC[s] = im; ok(); }; im.onerror = ok; im.src = IMG[s].src; })));
  const metaOf = (s) => (META[s] ||= (() => { const l = (B.images && B.images[s] && B.images[s].label) || "", g = (k) => { const m = new RegExp(`\\(${k}: ([^)]+)\\)`).exec(l); return m ? m[1].trim() : ""; }; return { at: g("at").split(";")[0].trim(), big: g("big"), say: g("say"), veil: g("veil"), y: parseFloat(g("y") || "0.35") }; })());
  const lenOf = (s) => (K.isClip(s) ? IMG[s].clip.n / (IMG[s].clip.fps || 30) : Infinity);
  const ENV = {}; /* how loud the clip's own sound is, 0..1, softened over a third of a second */
  const envOf = (s) => (ENV[s] ||= (() => { const e = (IMG[s] && IMG[s].clip && IMG[s].clip.env) || [], raw = e.map((x) => [...String(x)].reduce((a, d) => a + (parseInt(d, 16) || 0), 0) / (15 * Math.max(1, String(x).length))), R = 6, top = Math.max(0.2, ...raw); return raw.map((_, i) => { let a = 0, n = 0; for (let j = Math.max(0, i - R); j <= Math.min(raw.length - 1, i + R); j++) { const w = R + 1 - Math.abs(i - j); a += raw[j] * w; n += w; } return a / n / top; }); })());

  /* ================= the story as pages ================= */
  const strip = (w) => String(w).toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const LSND = {};
  [B.hook, B.intro, B.workspace, B.prep, B.board, ...B.sections.map((s) => [s.title, ...(s.lines || [])]), B.takeaways, B.recap, B.outro].forEach((g) => (Array.isArray(g) ? g : []).forEach((l) => { if (l && l.sounds) LSND[l.id] = l.sounds; }));
  /** when the line's own street sound starts and ends */
  const sndOf = (l) => { const x = (LSND[l.id] || []).find((s) => /^b\d/.test(s.name)); if (!x) return null; const w = strip(x.word || ""), tk = [...l.tokens].reverse().find((k) => w && strip(k.w) === w), a = (tk ? tk.s : l.start) + (x.at || 0); return { slot: x.name.slice(1), a, b: a + (x.len || 1) }; };
  const P = [], CAP = [], FIG = [], TTL = [];
  let prevEnd = -1, side = 1;
  const page = (o) => { P.push(o); return o; };
  const capsOf = (l, i0 = 0, i1 = l.tokens.length) => ({ l, i0, i1 });
  /** the first word of the sentence that starts nearest to the middle of the line */
  const breakAt = (l) => { let best = -1, m = (l.start + l.end) / 2; l.tokens.forEach((k, i) => { if (i && /[.!?…]["']?$/.test(l.tokens[i - 1].w) && !/\.\.\.$/.test(l.tokens[i - 1].w) && (best < 0 || Math.abs(k.s - m) < Math.abs(l.tokens[best].s - m))) best = i; }); return best; };
  function line(l) {
    const ss = K.lineSlots(l.id).map(String).filter((s) => PIC[s]), last = P[P.length - 1], snd = sndOf(l);
    if (!ss.length) { if (l.tokens.some((k) => k.em)) return title(l); if (last) (last.lines ||= []).push(capsOf(l)); prevEnd = l.end; return; }
    ss.forEach((s, k) => {
      const c = capsOf(l), m = metaOf(s), pg = P[P.length - 1];
      if (k === 0 && pg && pg.slot === s && pg.kind !== "veil") { pg.lines.push(c); return; }
      if (k === 0 && pg && pg.kind === "veil" && pg.slot === s) { const R = l.start - 1.15; page({ kind: "pic", slot: s, side, lines: [c], pref: R, lo: Math.min(R, prevEnd + 0.05), hi: l.start - 0.3 }); return; }
      const own = snd && snd.slot === s ? snd.a - 0.58 : Infinity;
      if (k === 0) { page({ kind: m.veil ? "veil" : "pic", slot: s, side, lines: [c], pref: Math.max(prevEnd + 0.1, l.start - 0.85), lo: prevEnd - 0.12, hi: Math.min(l.start + 0.3, own) }); return; }
      const br = breakAt(l), photo = !K.isClip(ss[k - 1]);
      page({ kind: "pic", slot: s, side, lines: [], of: l, k, photo2: !K.isClip(s), pref: photo ? (own < Infinity ? own - 0.1 : br > 0 ? l.tokens[br].s - 0.5 : l.end) : null, lo: photo ? l.start + 1.4 : l.end - 0.2, hi: own < Infinity ? own : Infinity });
    });
    prevEnd = l.end;
  }
  function title(l) { page({ kind: "title", l, side: 0, pref: Math.max(prevEnd + 0.1, l.start - 1.0), lo: prevEnd + 0.1, hi: l.start - 0.1 }); prevEnd = l.end; }
  const HK = T("hook"), OU = T("outro"), [IT, WS, PR, BD, RC] = ["intro", "workspace", "prep", "board", "recap"].map((k) => (V ? null : T(k)));
  HK.lines.forEach(line);
  if (IT) {
    const l = IT.lines[0], em = l.tokens.findIndex((k) => k.em); let i = em; while (i > 0 && !/[.!?]$/.test(l.tokens[i - 1].w)) i--;
    const slot = K.lineSlots(l.id).map(String).find((s) => PIC[s]); side = -1;
    page({ kind: "name", side: 0, lines: [capsOf(l, 0, slot && i > 0 ? i : l.tokens.length)], pref: Math.max(prevEnd + 0.1, l.start - 1.6), lo: prevEnd + 0.1, hi: l.start - 0.2 });
    if (slot && i > 0) page({ kind: "pic", slot, side, lines: [capsOf(l, i)], pref: l.tokens[i].s - 0.8, lo: l.tokens[i].s - 1.4, hi: l.tokens[i].s - 0.2 });
    prevEnd = l.end; IT.lines.slice(1).forEach(line);
  }
  side = 1; [WS, PR, BD].forEach((b) => b && b.lines.forEach(line));
  B.sections.forEach((s, i) => { const b = T(`sec-${i}`); side = V ? 0 : i % 2 ? 1 : -1; b.lines.forEach((l) => (s.title && l.id === s.title.id ? title(l) : line(l))); });
  side = V ? 0 : B.sections.length % 2 ? 1 : -1; if (RC) RC.lines.forEach(line);
  side = -side; const LASTL = OU.lines[OU.lines.length - 1], ctaLine = !V || !K.lineSlots(LASTL.id).length ? LASTL : null;
  OU.lines.forEach((l) => (l === ctaLine ? page({ kind: "end", side: 0, lines: [capsOf(l)], pref: Math.max(prevEnd + 0.2, l.start - 0.95), lo: prevEnd - 0.05, hi: l.start - 0.1 }) : line(l)));

  /* a line with several pictures shares its time by how long each clip is */
  P.forEach((q, i) => { if (q.pref != null) return; let a = i - 1, z = i + 1; while (P[a].of === q.of) a--; while (P[z] && P[z].of === q.of) z++; const b0 = P[a].pref, b1 = P[z] ? P[z].pref : total + 1, G = P.slice(a, z), L = G.map((x) => Math.min(lenOf(x.slot), 12)), S = L.reduce((x, y) => x + y, 0); let acc = 0; G.forEach((x, j) => { if (j) x.pref = b0 + ((b1 - b0) * acc) / S; acc += L[j]; }); });
  /* every change of picture has a time it likes, and a little room: clips are never held on their last frame */
  const b = P.map((q, i) => (i ? clamp(q.pref, q.lo, Math.max(q.lo, q.hi)) : -2)), SL = 0.15 * D0, HEAD = 0.57 * D0;
  const show = (i) => (i ? b[i + 1] - b[i] + SL : b[1] + HEAD), lim = (i, x) => clamp(x, P[i].lo, Math.max(P[i].lo, P[i].hi));
  for (let n = 0; n < 900; n++) for (let i = 0; i < P.length - 1; i++) {
    const q = P[i], clip = q.kind === "pic" && K.isClip(q.slot), over = clip ? show(i) - lenOf(q.slot) - 0.03 : 0, under = (clip ? Math.min(4.05, lenOf(q.slot)) : q.kind === "title" || q.kind === "end" ? 1.9 : 1.8) - show(i);
    if (over > 0.001) { const x = i ? lim(i, b[i] + over * 0.7) : b[0], d = x - b[i]; b[i] = x; b[i + 1] = lim(i + 1, b[i + 1] - Math.max(0, over - d) - over * 0.15); }
    else if (under > 0.001 && i) { b[i] = lim(i, b[i] - under * 0.5); b[i + 1] = lim(i + 1, b[i + 1] + under * 0.5); }
  }
  P.forEach((q, i) => { q.i = i; q.t = b[i]; q.t1 = i < P.length - 1 ? b[i + 1] : total + 9; });
  P.forEach((q, i) => { q.d = i ? Math.min(D0, (q.t1 - q.t) * 0.68) : 0.001; });
  window.__pages = P.map((q, i) => ({ kind: q.kind, slot: q.slot, t: +q.t.toFixed(2), d: +q.d.toFixed(2), show: P[i + 1] ? +show(i).toFixed(2) : null, len: q.slot ? +lenOf(q.slot).toFixed(2) : null }));

  /* ================= where a picture stands ================= */
  const C = V ? 24 : 15, RS = C * 0.866, RF = C * 0.62, EDGE = (V ? 4.2 : 3.5) * C;
  /** box of a picture at g (0 = beside the words, 1 = holding the middle): place, crop, and which sides melt [top, right, bottom, left] */
  function boxOf(q, g) {
    const im = PIC[q.slot], ar = im.width / im.height, clip = K.isClip(q.slot);
    if (V) {
      const nh = W / ar;
      if (clip) { const full = nh > 1700, w0 = full ? WIN : nh - 2 * RS * Math.max(0, Math.round((nh - WIN) / (2 * RS))), top = full ? 0 : ((H - nh) / 2 - 60) * g, he = lerp(w0, full ? H + EDGE : nh, g), oy = lerp(-(nh - w0) * metaOf(q.slot).y, full ? (H - nh) / 2 : 0, g); return { x: 0, y: top, w: W, h: he, ox: 0, oy, iw: W, ih: nh, sides: [full ? 0 : 1, 0, 1, 0], strip: 1, nh, g }; }
      let w = W, hh = nh; if (hh > WIN - 150) { hh = WIN - 150; w = hh * ar; } const y = Math.max(0, (WIN - hh) * 0.46);
      const p = 92, px = w < W - 60 ? Math.min(p, (W - w) / 2) : 0; return { x: (W - w) / 2 - px, y: y - p, w: w + 2 * px, h: hh + 2 * p, ox: px, oy: p, iw: w, ih: hh, pad: p, sides: px ? [1, 1, 1, 1] : [1, 0, 1, 0], g: 0 };
    }
    let hh = clip ? 842 : 770, w = hh * ar; const mw = 930; if (w > mw) { w = mw; hh = w / ar; }
    const x0 = INNER + (W - INNER - 70 - w) * (w > 860 ? 0.5 : 0.42) + w / 2, c0 = q.side < 0 ? W - x0 : x0;
    const p = clip ? 26 : 40; return { x: lerp(c0, W / 2, g) - w / 2 - p, y: MIDY - hh / 2 - p, w: w + 2 * p, h: hh + 2 * p, ox: p, oy: p, iw: w, ih: hh, pad: p, sides: [1, 1, 1, 1], g };
  }
  const burnt = (x, y) => C * 0.34 * (Math.sin(x * 0.0171 + y * 0.0113) + Math.sin(y * 0.0317 - x * 0.0269 + 1) + Math.sin(x * 0.083 + y * 0.071 + 2) * 0.8);
  const inside = (x, y, w, hh, s) => { const rr = V ? 60 : 74, x0 = s[3] ? 0 : -900, x1 = s[1] ? w : w + 900, y0 = s[0] ? 0 : -900, y1 = s[2] ? hh : hh + 900, qx = Math.abs(x - (x0 + x1) / 2) - ((x1 - x0) / 2 - rr), qy = Math.abs(y - (y0 + y1) / 2) - ((y1 - y0) / 2 - rr); return -(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rr) + burnt(x, V && y > hh / 2 ? hh - y + 500 : y) - C * 0.2; }; /* the edge is burnt, not ruled */
  const radAt = (d) => { if (d < 0) return 0; const k = clamp((d + C * 0.3) / EDGE, 0, 1); return RF * (0.16 + 0.84 * Math.pow(k, 0.85)); };
  /** the dots of a picture, counted up from its lower edge */
  const gridOf = (bx) => { const L = []; for (let j = 0, y = bx.h - RS / 2; y > -RS; y -= RS, j++) { if (bx.y + y > H + C) continue; for (let x = j % 2 ? 0 : C / 2; x < bx.w + C; x += C) { const r = radAt(inside(x, y, bx.w, bx.h, bx.sides)); if (r > 0.6) L.push({ x: bx.x + x, y: bx.y + y, r, f: r / RF }); } } return L; };
  /** a melting edge, drawn once: the whole picture, or (9:16, where the picture's height can change) its lower and its upper strip */
  const ST = 260, MASK = {}, cutOf = (bx, part) => (part === "low" ? { ...bx, x: 0, y: 0, h: ST, sides: [0, 0, 1, 0] } : part === "top" ? { ...bx, x: 0, y: 0, h: bx.nh, sides: [1, 0, 0, 0] } : { ...bx, x: 0, y: 0 });
  const dotsIn = (bx, part) => gridOf(cutOf(bx, part)).filter((d) => part !== "top" || d.y < ST + C), keyOf = (bx, part) => `${part}|${Math.round(bx.w)}|${Math.round(part === "low" ? 0 : part === "top" ? bx.nh : bx.h)}|${bx.sides.join("")}`;
  const maskOf = (bx, part) => (MASK[keyOf(bx, part)] ||= (() => { const mh = part ? ST : bx.h, [q, g] = off(bx.w, mh); g.fillStyle = "#fff"; g.beginPath(); dotsIn(bx, part).forEach((d) => { g.moveTo(d.x + d.r, d.y); g.arc(d.x, d.y, d.r, 0, TAU); }); g.fill(); if (!part) return q; g.globalCompositeOperation = "source-out"; g.fillRect(0, 0, bx.w, mh); return q; })()); /* a strip holds what is cut away */
  /** the outermost dots of a picture still glow: photo inside, ember at the rim */
  const RIM = {}, rimOf = (bx, part) => (RIM[keyOf(bx, part)] ||= (() => { const [q, g] = off(bx.w, part ? ST : bx.h); dotsIn(bx, part).forEach((d) => rimDot(g, d, d.x, d.y)); return q; })());
  const rimA = (d) => (d.f >= 0.86 ? 0 : 0.96 * Math.pow(1 - d.f / 0.86, 0.5));
  const rimCol = (f) => { const u = clamp(f * 2.2, 0, 1.99), i = Math.floor(u), k = u - i; return RAMP[i].map((v, n) => Math.round(lerp(v, RAMP[i + 1][n], k) * (0.62 + 0.3 * f))).join(","); };
  const rimDot = (g, d, x, y) => { const a = rimA(d); if (a <= 0) return; g.fillStyle = `rgba(${rimCol(d.f)},${a.toFixed(3)})`; g.beginPath(); g.arc(x, y, d.r * 1.04, 0, TAU); g.fill(); };
  const [PN, pn] = off(V ? W : 1000, V ? H : 920);
  const putPic = (g, q, t, bx) => { const im = K.clipFrame(q.slot, t) || PIC[q.slot]; g.imageSmoothingQuality = "high"; if (bx.pad) g.drawImage(im, 0, 0, im.width, im.height, bx.ox - bx.pad, bx.oy - bx.pad, bx.iw + 2 * bx.pad, bx.ih + 2 * bx.pad); if (bx.pad && !K.isClip(q.slot)) { const { ox, oy, iw, ih } = bx, iW = im.width, iH = im.height; g.drawImage(im, 0, 0, iW, 3, ox, 0, iw, oy + 1); g.drawImage(im, 0, iH - 3, iW, 3, ox, oy + ih - 1, iw, bx.h - oy - ih + 1); if (ox) { g.drawImage(im, 0, 0, 3, iH, 0, oy, ox + 1, ih); g.drawImage(im, iW - 3, 0, 3, iH, ox + iw - 1, oy, bx.w - ox - iw + 1, ih); } } g.drawImage(im, bx.ox, bx.oy, bx.iw, bx.ih); }; /* 16:9 clips, photos and posters stay whole: the glowing rim lies just outside them */

  /* ================= embers ================= */
  const RAMP = [[104, 20, 8], [176, 38, 12], [232, 74, 18], [255, 118, 34], [255, 166, 70], [255, 214, 138]];
  const SPR = RAMP.map(([r, g, bl], k) => { const [q, c] = off(64, 64), hot = `rgb(${Math.min(255, r + 26)},${Math.min(255, g + 34)},${Math.min(255, bl + 22)})`; let G = c.createRadialGradient(32, 32, 16, 32, 32, 32); G.addColorStop(0, `rgba(${r},${g},${bl},${k < 2 ? 0.2 : 0.3})`); G.addColorStop(1, `rgba(${r},${g},${bl},0)`); c.fillStyle = G; c.fillRect(0, 0, 64, 64); G = c.createRadialGradient(30, 28, 0, 32, 32, 20); G.addColorStop(0, hot); G.addColorStop(0.9, `rgb(${r},${g},${bl})`); G.addColorStop(1, `rgba(${r},${g},${bl},0)`); c.fillStyle = G; c.beginPath(); c.arc(32, 32, 20, 0, TAU); c.fill(); return q; });
  const dot = (c, k, x, y, r, a = 1) => { if (a < 0.015 || r < 0.25) return; c.globalAlpha = a > 1 ? 1 : a; const s = r * 1.66; c.drawImage(SPR[k < 0 ? 0 : k > 5 ? 5 : k | 0], x - s, y - s, 2 * s, 2 * s); };
  const glowSpr = (() => { const [q, c] = off(256, 256), G = c.createRadialGradient(128, 128, 0, 128, 128, 128); G.addColorStop(0, "rgba(255,92,24,1)"); G.addColorStop(0.35, "rgba(214,52,14,.42)"); G.addColorStop(0.7, "rgba(120,24,8,.1)"); G.addColorStop(1, "rgba(90,16,6,0)"); c.fillStyle = G; c.fillRect(0, 0, 256, 256); return q; })();
  const glow = (c, x, y, rx, ry, a) => { if (a < 0.004) return; c.globalAlpha = Math.min(1, a); c.drawImage(glowSpr, x - rx, y - ry, 2 * rx, 2 * ry); c.globalAlpha = 1; };

  /** words as dots: { dots: [{x, y, r, k}], w, h }, measured from the top left of the capitals */
  const [MS, ms] = off(8, 8); void MS;
  const fontOf = (z, f) => `${f === WIDE ? 900 : 800} ${z}px ${f}`;
  const sizeFor = (s, w, hh, f) => { ms.font = fontOf(100, f); const m = ms.measureText(s), cap = ms.measureText("H").actualBoundingBoxAscent; return { z: Math.min((w / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight)) * 100, (hh / cap) * 100), cap: cap / 100 }; };
  function glyph(s, w, hh, f = WIDE, cellK = 0) {
    const { z, cap } = sizeFor(s, w, hh, f), cell = cellK || clamp((z * cap) / 17, V ? 7 : 6.5, 15), S = 5; ms.font = fontOf(z, f); const m = ms.measureText(s), ww = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, hc = z * cap, nx = Math.ceil(ww / cell) + 1, ny = Math.ceil((hc * 1.16) / cell) + 1;
    const [, g] = off(nx * S, ny * S, { willReadFrequently: true }); g.scale(S / cell, S / cell); g.font = fontOf(z, f); g.fillStyle = "#fff"; g.fillText(s, m.actualBoundingBoxLeft + cell * 0.1, hc); const I = g.getImageData(0, 0, nx * S, ny * S).data, dots = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let a = 0; for (let v = 0; v < S; v++) for (let u = 0; u < S; u++) a += I[((j * S + v) * nx * S + i * S + u) * 4 + 3]; a /= 255 * S * S; if (a > 0.34) dots.push({ x: (i + 0.5) * cell, y: (j + 0.5) * cell, r: cell * 0.47 * Math.sqrt(Math.min(1, a * 1.1)), k: 0 }); }
    dots.forEach((d) => (d.k = 2 + clamp(Math.round((d.y / hc) * 2.6 - 0.2), 0, 3))); return { dots, w: ww, h: hc, cell };
  }
  const shift = (g, x, y) => g.dots.map((d) => ({ ...d, x: d.x + x, y: d.y + y }));
  /** the crown: five points, a band; the sign of the film */
  function crown(w, cell) {
    const hh = w * 0.68, S = 5, nx = Math.ceil(w / cell), ny = Math.ceil(hh / cell), [, g] = off(nx * S, ny * S, { willReadFrequently: true }); g.scale((nx * S) / 100, (ny * S) / 68); g.fillStyle = "#fff"; g.beginPath(); [[12, 50], [4, 20], [21, 34], [27, 12], [41, 31], [50, 7], [59, 31], [73, 12], [79, 34], [96, 20], [88, 50]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); [[6, 18], [27, 10], [50, 6], [73, 10], [94, 18]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 5.6, 0, TAU); g.fill(); }); g.fillRect(12, 56, 76, 11);
    const I = g.getImageData(0, 0, nx * S, ny * S).data, dots = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let a = 0; for (let v = 0; v < S; v++) for (let u = 0; u < S; u++) a += I[((j * S + v) * nx * S + i * S + u) * 4 + 3]; a /= 255 * S * S; if (a > 0.3) dots.push({ x: (i + 0.5) * cell, y: (j + 0.5) * cell, r: cell * 0.47 * Math.sqrt(a), k: 3 + clamp(Math.round((j / ny) * 2.4), 0, 2) }); } return { dots, w, h: hh };
  }
  /** a big word or two, set in as many lines as makes it largest */
  function bigWords(words, w, hh, cy) {
    const F = V ? [WIDE, "ArchivoNarrow"] : [WIDE]; let best = null; const n = words.length;
    for (let m = 0; m < 1 << (n - 1); m++) { const L = [[words[0]]]; for (let i = 1; i < n; i++) (m >> (i - 1)) & 1 ? L.push([words[i]]) : L[L.length - 1].push(words[i]); const T2 = L.map((x) => x.join(" ")), gap = 0.3, mh = Math.min(V ? 250 : 270, hh / (T2.length + gap * (T2.length - 1)));
      F.forEach((f, fi) => { const z = Math.min(...T2.map((s) => sizeFor(s, w, mh, f).z)), sc = z * sizeFor("H", 9999, 100, f).cap * (fi ? 0.62 : 1) * (1 - 0.04 * T2.length); if (!best || sc > best.sc) best = { sc, z, f, T2, gap }; }); }
    const cap = sizeFor("H", 9999, 100, best.f).cap * best.z, tot = cap * (best.T2.length + best.gap * (best.T2.length - 1)); let y = cy - tot / 2; const dots = [], cell = clamp(cap / 17, V ? 7.5 : 8, 15);
    best.T2.forEach((s) => { const g = glyph(s, 9999, cap, best.f, cell); dots.push(...shift(g, W / 2 - g.w / 2, y)); y += cap * (1 + best.gap); }); return { dots, top: cy - tot / 2, bottom: cy + tot / 2 };
  }

  /* ================= the pages made of dots ================= */
  const LINE = (parent, l, i0, i1, cls) => { const el = h("div", cls, parent), all = document.createElement("div"); tokens(all, l, "cw").forEach((sp, k) => { if (k < i0 || k >= i1) return; const tk = l.tokens[k]; el.appendChild(sp); el.appendChild(document.createTextNode(" ")); anim(sp, [{ opacity: 0.26 }, { opacity: 1 }], tk.s - 0.1, 0.34, { ease: "out" }); }); return el; };
  const fits = [], stacks = [];
  const fade = (el, a, z, da = 0.45, dz = 0.4) => { set(el, { visibility: "hidden", opacity: 0 }, 0); if (a <= 0) set(el, { visibility: "visible", opacity: 1 }, 0); else { set(el, { visibility: "visible" }, a); anim(el, [{ opacity: 0 }, { opacity: 1 }], a, da, { ease: "inOut", fill: "forwards" }); } if (z < total) { anim(el, [{ opacity: 1 }, { opacity: 0 }], z - dz, dz, { ease: "inOut", fill: "forwards" }); set(el, { visibility: "hidden" }, z + 0.01); } };
  P.forEach((q) => {
    if (q.kind === "title") {
      const k = q.l.tokens, e0 = k.findIndex((x) => x.em), e1 = k.length - 1 - [...k].reverse().findIndex((x) => x.em), words = k.slice(e0, e1 + 1).flatMap((x) => x.w.split(/\s+/)).map((x) => x.toUpperCase().replace(/[.,;:]+$/, ""));
      const hasA = e0 > 0, hasZ = e1 < k.length - 1, cy = V ? 760 : 455, g = bigWords(words, V ? 930 : 1560, V ? 640 : 500, cy); q.dots = g.dots; q.em = k[e0].s;
      [[hasA, 0, e0, "pre"], [hasZ, e1 + 1, k.length, "post"]].forEach(([on, a, z, c]) => { if (!on) return; const el = LINE(txt, q.l, a, z, "eb-tl"); fits.push([el, { min: 40, max: V ? 74 : 72, maxW: V ? 920 : 1500, maxH: V ? 180 : 100 }]); stacks.push(() => { el.style.top = (c === "pre" ? g.top - (V ? 60 : 52) - el.offsetHeight : g.bottom + (V ? 62 : 56)) + "px"; }); fade(el, q.t + q.d * 0.62, q.t1 + 0.3, 0.45, 0.35); });
    } else if (q.kind === "name" || q.kind === "end") {
      const nm = q.kind === "name", c = crown(nm ? 250 : 230, nm ? 10.5 : 9.5), nameW = String(B.channel).toUpperCase().split(/\s+/); q.dots = [];
      if (nm) { const g = bigWords(nameW, V ? 940 : 1720, V ? 640 : 520, V ? 860 : 520); q.dots.push(...shift(c, W / 2 - c.w / 2, g.top - c.h - (V ? 70 : 44)), ...g.dots); }
      else { const y = V ? 330 : 84, g = glyph(nameW.join(" "), V ? 900 : 1440, 130, WIDE); q.dots.push(...shift(c, W / 2 - c.w / 2, y), ...shift(g, W / 2 - g.w / 2, y + c.h + 48)); }
    } else if (q.kind === "veil") { const bx = boxOf(q, 0); q.bx = bx; q.dots = gridOf(bx).map((d) => { const u = (d.x - bx.x) / bx.w, f = 0.5 + 0.5 * Math.sin(u * 31 + Math.sin(d.y * 0.006) * 1.4); return { ...d, r: Math.min(d.r, C * 0.5) * (0.52 + 0.48 * f), k: f > 0.8 ? 2 : f > 0.3 ? 1 : 0, u }; }); }
  });

  /* ================= words beside the picture, one figure, one small line ================= */
  const COL = V ? { x: 72, w: 910, top: 1412, bot: 1690 } : { x: 100, w: 700, top: 176, bot: 838 };
  const colX = (q) => (V ? COL.x : q.side < 0 ? W - COL.x - COL.w : COL.x);
  const same = (a, z) => a.slice(0, 4) === z.slice(0, 4) || (a.length > 3 && z.startsWith(a.slice(0, 5)));
  const digits = (s) => (String(s).match(/\d[\d:,.]*/) || [""])[0].replace(/\D/g, "");
  P.forEach((q, qi) => {
    if (q.kind !== "pic" && q.kind !== "veil") return; const nx = P[qi + 1], m = metaOf(q.slot), L = q.lines, lastL = L.length ? L[L.length - 1].l : q.of, spoken = lastL.end, out = q.t1 + 0.2, clip = K.isClip(q.slot);
    const owner = !(q.kind === "pic" && P[qi - 1] && P[qi - 1].kind === "veil") || !P[qi - 1].figDone, saidWords = L.flatMap((c) => c.l.tokens.map((k) => strip(k.w)));
    /* the figure is the line's own word when the line speaks it: it then stands in its place */
    let hit = null; const dg = digits(m.big);
    if (m.big && owner) L.forEach((c) => { if (hit) return; const i = c.l.tokens.findIndex((k, j) => j >= c.i0 && j < c.i1 && digits(k.w) && digits(k.w) === dg); if (i >= 0) { const unit = strip(m.big.replace(/^[\d:,.+]+\s*/, "")); let j = i + 1; if (unit && c.l.tokens[j] && strip(c.l.tokens[j].w) === unit) j++; hit = { c, i, j }; } });
    if (hit && q.kind === "veil") q.figDone = 1;
    const say = m.say.split(/(?<=[.!?])\s+/).filter((s) => { const w = s.split(/\s+/).map(strip).filter((x) => x.length > 3); return w.length && w.filter((x) => saidWords.some((y) => y.length > 3 && same(x, y))).length / w.length < 0.5; }).join(" ").replace(/[.]$/, "");
    const room = q.t1 - spoken, figAfter = m.big && owner && !hit && q.kind === "pic", seq = figAfter && room >= 2.3, stacked = figAfter && !seq;
    /* the clip takes the middle, once, when the street is left alone for long enough */
    const center = q.k > 0 && clip && !m.big; q.g0 = center ? -9 : clip && q.kind === "pic" && !m.big && spoken + 0.25 < q.t1 - 2.3 ? Math.max(spoken + 0.25, q.t + q.d + 0.1) : Infinity; if (V && center) q.g0 = -9;
    q.quiet = clip ? Math.max(spoken + 0.1, q.t) : Infinity;
    L.forEach((c, j) => {
      const a = Math.max(j || q.t < 0 ? -9 : q.t + q.d * 0.45, c.l.tokens[c.i0].s - 0.5), nxt = L[j + 1], z = nxt ? nxt.l.tokens[nxt.i0].s - 0.45 : seq ? Math.min(spoken + 0.55, out) : q.g0 < Infinity ? q.g0 + 0.35   : q.i === P.length - 1 ? (V && B.full ? spoken + 0.42 : out) : Math.max(holdTo(q, c.l, out), spoken + 0.32), A = q.t < 0 && !j ? -1 : a;
      const items = [], h2 = hit && hit.c === c ? hit : null, tight = stacked || !!h2 || (say && !seq && !nxt), base = V ? (h2 ? 58 : 80) : tight ? 74 : 92, maxH = V ? (h2 ? 70 : tight ? 180 : 262) : tight ? 270 : 560;
      const cp = { s: c.l.tokens[c.i0].s, e: c.l.tokens[c.i1 - 1].e || c.l.end, a: A, z, els: [], figs: [] }; CAP.push(cp);
      const add = (i0, i1) => { if (i1 <= i0) return; const el = LINE(txt, c.l, i0, i1, "eb-cap"); el.style.left = colX(q) + "px"; el.style.width = COL.w + "px"; fits.push([el, { min: 40, max: base, maxW: COL.w, maxH }]); cp.els.push(el); items.push({ el }); };
      if (h2) { add(c.i0, h2.i); cp.figs.push(figure(m.big, q, q.t < 0 && !j ? -9 : Math.max(q.t < 0 ? 0 : q.t + q.d * 0.2, Math.min(c.l.tokens[h2.i].s - 1.0, c.l.start - 0.1)), z - 0.4)); items.push({ fig: cp.figs[0] }); add(h2.j, c.i1); } else add(c.i0, c.i1);
      if (stacked && !nxt) { items.push({ fig: figure(m.big, q, Math.max(q.t + q.d * 0.9, q.t1 - 3.1), q.t1) }); }
      if (say && !seq && !nxt && !figAfterLater(m, hit, q)) { const el = sayLine(q, say, Math.max(q.t + q.d + 0.1, Math.min(spoken - 0.1, q.t1 - 2.3)), out); items.push({ el }); }
      stacks.push(() => place(items, q));
    });
    if (seq) { const items = [{ fig: figure(m.big, q, spoken + 0.35, q.t1) }]; if (say) items.push({ el: sayLine(q, say, spoken + 1.0, out) }); stacks.push(() => place(items, q)); }
  });
  /* never two lines in one place: the first is gone before the next one comes up */
  CAP.forEach((c, i) => { const n = CAP[i + 1]; if (n && n.a < c.z) { c.z = clamp(n.s - 0.22, c.e + 0.1, Math.max(c.z, c.e + 0.1)); n.a = c.z; c.dz = clamp(c.z - c.e + 0.06, 0.16, 0.4); n.da = clamp(n.s - n.a + 0.12, 0.2, 0.45); c.figs.forEach((f) => { f.z = Math.min(f.z, c.z - 0.3); f.dz = 0.5; }); } });
  CAP.forEach((c) => c.els.forEach((el) => fade(el, c.a, c.z, c.da, c.dz)));
  /** words stay lit until the picture they belong to is gone; a line with several photos keeps them through all of them */
  function holdTo(q, l, out) { let i = q.i + 1, z = out; while (P[i] && P[i].of === l && P[i].photo2) { z = P[i].t1 + 0.2; i++; } return z; }
  function figAfterLater(m, hit, q) { return q.kind === "veil"; }
  function sayLine(q, s, a, z) { const el = h("div", "eb-say", txt, esc(s)); el.style.left = colX(q) + "px"; el.style.width = (V ? COL.w : 620) + "px"; fade(el, a, z, 0.6); return el; }
  function figure(s, q, a, z) {
    const m = /^([\d:.,+]+)\s*(.*)$/.exec(s), dots = []; let hh = 0;
    if (V) { const g = glyph(s.toUpperCase(), 760, 118, WIDE); dots.push(...g.dots); hh = g.h; }
    else { const g = glyph(m ? m[1] : s.toUpperCase(), 640, 210, WIDE), u = m && m[2] ? glyph(m[2].toUpperCase(), 600, 92, WIDE) : null; dots.push(...g.dots); hh = g.h; if (u) { dots.push(...shift(u, 2, hh + 38)); hh += 38 + u.h; } }
    const f = { dots, h: hh, a, z, x: colX(q), y: 0 }; const r = rand(dots.length + 5); dots.forEach((d) => { d.s = r(); d.p = r(); }); FIG.push(f); return f;
  }
  function place(items, q) { const gap = V ? 24 : 38, sum = () => items.reduce((s, x) => s + (x.el ? x.el.offsetHeight : x.fig.h), 0) + gap * (items.length - 1), room = COL.bot - COL.top;
    const caps = items.filter((x) => x.el && x.el.classList.contains("eb-cap")); let z = Math.min(200, ...caps.map((x) => parseFloat(getComputedStyle(x.el).fontSize))); /* the parts of one line share one size */
    if (caps.length) { caps.forEach((x) => (x.el.style.fontSize = z + "px")); while (sum() > room && z > 40) { z -= 2; caps.forEach((x) => (x.el.style.fontSize = z + "px")); } }
    const H0 = sum(); let y = V ? COL.top : clamp(MIDY - H0 / 2, COL.top, Math.max(COL.top, COL.bot - H0)); items.forEach((x) => { if (x.el) { x.el.style.top = y + "px"; y += x.el.offsetHeight + gap; } else { x.fig.y = y; y += x.fig.h + gap; } }); }

  /* the city: small and quiet, in one corner, for as long as we are there */
  const locs = []; P.forEach((q) => { const at = q.slot && q.kind !== "end" ? metaOf(q.slot).at : "", said = [...(q.lines || []), ...(q.of ? [{ l: q.of }] : [])].map((c) => c.l.tokens.map((k) => strip(k.w)).join("")).join(" "); if (!at || said.includes(strip(at))) return; /* a line that names the city needs no label */ const p = locs[locs.length - 1], a = q.t < 0 ? -1 : q.t + q.d * 0.7, z = q.t1 + 0.35; if (p && p.at === at && (V || p.side === q.side) && a - p.z < 1.2) p.z = z; else locs.push({ at, a, z, side: q.side }); });
  const pipW = h("div", "eb-pipw", stage), idEl = h("div", "eb-id", pipW, `<b>${esc(B.channel)}</b>`);
  const locP = V ? pipW : txt; locs.forEach((x) => { const el = h("div", "eb-at" + (x.side < 0 ? " r" : ""), locP, esc(x.at)); fade(el, x.a, x.z, 0.6, 0.4); });
  if (V) { idEl.classList.add("lo"); }

  /* name page and end card */
  P.forEach((q) => { if (q.kind !== "name" && q.kind !== "end") return; q.lines.forEach((c) => { const el = LINE(txt, c.l, c.i0, c.i1, "eb-tl"); fits.push([el, { min: 40, max: V ? 66 : q.kind === "name" ? 58 : 66, maxW: V ? 920 : 1500, maxH: V ? 260 : 170 }]); el.style.top = (V ? 1180 : q.kind === "name" ? 838 : 742) + "px"; fade(el, q.t + q.d * (q.kind === "end" ? 0.4 : 0.7), q.t1 + 0.2); }); });
  const endP = P.find((q) => q.kind === "end"); let ctaW = null, cta = null;
  if (endP) { ctaW = h("div", "eb-cta", stage); cta = K.cta(ctaW); fade(ctaW, endP.t + endP.d * 0.4, total + 9, 0.5); }
  if (V && B.full) { /* where a Short ends: the way to the full video, in the place of the words */
    const f = [].concat(B.full), parts = (typeof B.full === "string" ? B.full.split("|") : f).map((s) => String(s.text || s).trim()), a = LASTL.end + 0.36, el = h("div", "eb-full", stage, `<i><svg viewBox="0 0 24 24"><path d="M7.5 4.6v14.8L20 12z" fill="currentColor"/></svg></i><div><b>${esc(parts[0])}</b>${parts[1] ? `<em>${esc(parts[1])}</em>` : ""}</div>`);
    fade(el, a, total + 9, 0.6); anim(el, [{ translate: "0 46px" }, { translate: "0 0" }], a, 0.9, { ease: "out", fill: "forwards" });
    anim(el, [{ scale: 1 }, { scale: 1.025 }, { scale: 1 }], a + 1.2, 1.2, { ease: "inOut" }); anim(el, [{ scale: 1 }, { scale: 1.025 }, { scale: 1 }], a + 2.6, 1.2, { ease: "inOut" });
  }

  /* ================= the clips' time on screen ================= */
  P.forEach((q, i) => { const n = P[i + 1]; if (q.kind === "pic") K.useClip(q.slot, i ? q.t + 0.42 * q.d : 0, Math.min(total + 1, q.t1 + (n ? 0.57 * n.d : 0)), true); if (i) cue(q.t + 0.1, "whoosh", 0.035); });
  const gOf = (q, t) => (q.g0 === Infinity ? 0 : q.g0 < 0 ? 1 : sine((t - q.g0) / 1.5));

  /* ================= the fire ================= */
  const FY = V ? 1772 : 992, X0 = V ? 40 : 40, X1 = W - 40, tipX = (t) => lerp(X0 + (V ? 40 : 170), X1 - 40, clamp(t / total, 0, 1)), BC = V ? 17 : 15;
  const NOTCH = P.filter((q) => q.kind === "title" || q.kind === "name" || q.kind === "end").map((q) => tipX(q.t + 1));
  const nz = (x, t) => 0.5 + 0.27 * Math.sin(x * 1.31 + t * 0.62) * Math.cos(x * 0.47 - t * 0.41) + 0.23 * Math.sin(x * 2.7 - t * 1.05 + 1.7);
  const fuseY = (x) => FY + Math.sin(x * 0.0061) * (V ? 5 : 7) + Math.sin(x * 0.017 + 2) * 2.5;
  const RB = rand(71), SPK = Array.from({ length: V ? 34 : 52 }, () => ({ p: 5.5 + RB() * 5, o: RB() * 11, x: RB(), tip: RB() < 0.4, h: 0.35 + 0.65 * RB(), w: 0.5 + RB(), a: RB() * TAU, r: 1.3 + RB() * 1.9, k: 2 + Math.floor(RB() * 3) }));
  /** heat: 0..1.6, the breath of the whole floor */
  function heatOf(t, q, pv, p) { const f = (x) => { if (!x) return 0.5; if (x.kind !== "pic") return x.kind === "veil" ? 0.75 : V ? 1.5 : 1.2; const lv = x.quiet < Infinity ? sm(t, x.quiet, x.quiet + 0.8) : 0, e = ENV[x.slot] || envOf(x.slot), c = K.isClip(x.slot) ? e[clamp(Math.floor((t - (x.i ? x.t + 0.42 * x.d : 0)) * 30), 0, e.length - 1)] || 0 : 0; return 0.5 + lv * (0.18 + 0.85 * c); }; return pv ? lerp(f(pv), f(q), smooth(p)) : f(q); }
  function world(c, t, heat) {
    c.globalAlpha = 1; c.fillStyle = "#0b0908"; c.fillRect(0, 0, W, H); const tx = tipX(t);
    glow(c, W / 2, H + 40, W * 0.72, V ? 420 : 330, 0.2 + 0.2 * heat); glow(c, tx, FY, 260, 170, 0.26 + 0.14 * heat);
    for (let i = 0; i < 3; i++) { const u = (t * 0.028 + i / 3) % 1; glow(c, W * (0.2 + 0.3 * i) + Math.sin(t * 0.21 + i * 2) * 120, H - u * H * 0.8, W * 0.3, 260, 0.055 * Math.sin(Math.PI * u) * (0.6 + heat)); } /* heat haze */
    /* the bed of coals: a halftone fire, low behind the tip, unlit ahead of it */
    const nx = Math.ceil(W / BC), ny = V ? 18 : 17;
    for (let i = 0; i <= nx; i++) for (let j = 0; j < ny; j++) {
      const x = (i + (j % 2 ? 0.5 : 0)) * BC, y = H - 4 - j * BC * 0.866, lit = sm(tx - x, -46, 34), near = Math.exp(-(((x - tx) / 95) ** 2)), top = (H - fuseY(x)) / (BC * 0.866), n = nz(i * 0.31, t * 1.15), hgt = lit * (top * 0.5 + (2.4 + 5.2 * heat) * n + 2 * near * (0.6 + 0.4 * Math.sin(t * 2.3))) + 0.001, I = lit * clamp(1 - j / hgt, 0, 1);
      if (I > 0.02) dot(c, 0.4 + 3.6 * I * (0.62 + 0.5 * n) + near, x, y, BC * 0.5 * Math.pow(I, 0.55) * (0.72 + 0.28 * n), 0.42 + 0.5 * I);
      else if (j < 2) dot(c, 0, x, y, 1.6, 0.35);
    }
    /* the fuse itself: burnt behind, waiting ahead */
    for (let x = X0; x <= X1; x += 13) { const ah = sm(x - tx, -8, 26); dot(c, ah > 0.5 ? 1 : 3 + nz(x * 0.05, t), x, fuseY(x), ah > 0.5 ? 2.6 : 3.1, ah > 0.5 ? 0.75 : 0.85 * (0.7 + 0.3 * nz(x * 0.11, t * 1.4))); }
    NOTCH.forEach((x, i) => { const on = sm(tx - x, -6, 10); for (let j = 1; j <= 3; j++) dot(c, on > 0.5 ? 4 : 1, x, fuseY(x) - j * 11, 2.7 + on * 0.9, 0.7 + 0.3 * on); void i; });
    { const y = fuseY(tx), f = 0.88 + 0.12 * Math.sin(t * 5.1) * Math.sin(t * 3.3 + 1); dot(c, 3, tx, y, 12 * f, 0.55); dot(c, 5, tx, y, 7.5 * f, 1); }
    SPK.forEach((s) => { const age = (((t + s.o) % s.p) + s.p) % s.p, u = age / s.p, sx = s.tip ? tipX(t - age) : lerp(X0, Math.max(X0 + 60, tipX(t - age)), s.x), x = sx + Math.sin(t * s.w + s.a) * 26 * u + (s.x - 0.5) * 210 * u, y = fuseY(sx) - u * s.h * (V ? 460 : 640); dot(c, s.k, x, y, s.r * (1 - 0.45 * u) * (0.85 + 0.25 * heat), Math.sin(Math.PI * Math.min(1, u * 1.04)) * (0.42 + 0.4 * heat) * (0.75 + 0.25 * Math.sin(t * 3 * s.w + s.a))); });
    c.globalAlpha = 1;
  }
  /** the flame a picture stands in: dots outside its edge, on the same grid, never on the picture */
  function aura(c, t, q, g, heat, al) {
    if (al < 0.02) return; const bx = boxOf(q, g), lift = clamp((heat - 0.5) * 1.15, 0, 1); 
    if (V) { if (bx.y + bx.h > H - 60 || !bx.sides[2]) return; for (let i = 0; i <= W / C; i++) for (let j = 0; j < 3; j++) { const x = (i + (j % 2 ? 1 : 0.5)) * C, L = 0.6 + 2.2 * nz(i * 0.4, t * 0.9), I = clamp(1 - (j + 0.3) / L, 0, 1); if (I > 0) dot(c, 1 + 2 * I, x, bx.y + bx.h + (j + 0.5) * RS, C * 0.2 * I, 0.6 * al * I); } return; }
    const tall = bx.h / RS;
    for (let j = 0; j < tall; j++) { const y = bx.h - RS / 2 - j * RS, up = clamp(j / tall, 0, 1), odd = ((j % 2) + 2) % 2;
      for (let sd = 0; sd < 2; sd++) { const a = y * 0.021 + t * 1.5 + sd * 9, n = clamp(0.42 + 0.33 * Math.sin(a) * Math.sin(y * 0.0083 + t * 0.7 + sd * 4) + 0.3 * Math.sin(y * 0.043 + t * 2.1 + sd * 2) * Math.sin(t * 0.6 + y * 0.004), 0, 1), L = (0.4 + 2.4 * n + lift * (1.5 + 19 * n * n)) * (1.15 - 0.75 * up) * (0.35 + 0.65 * sm(j, 0, 9)); for (let i = 0; i < L + 3 && i < 30; i++) { const x = sd ? bx.w - C + (odd ? C / 2 : 0) + i * C : C - (odd ? 0 : C / 2) - i * C, d = -inside(x, y, bx.w, bx.h, [1, 1, 1, 1]) / C; if (d < -0.25) continue; const I = clamp(1 - d / L, 0, 1); if (I <= 0.03) continue; dot(c, 0.1 + 2.5 * I * (0.5 + 0.6 * lift), bx.x + x, bx.y + y, C * 0.38 * Math.pow(I, 0.9), al * (0.12 + 0.6 * I) * (0.5 + 0.5 * lift)); } } }
  }

  /* ================= from one page to the next ================= */
  const lum = (d, t) => 0.93 + 0.07 * Math.sin(t * 1.7 + d.x * 0.012 - d.y * 0.02);
  function drawDots(c, q, t) { q.dots.forEach((d) => dot(c, d.k, d.x, d.y, d.r * lum(d, t), 1)); if (q.kind === "veil") veilText(c, q, 1); c.globalAlpha = 1; }
  function veilText(c, q, a) { const s = metaOf(q.slot).veil, bx = q.bx; if (!s || a <= 0) return; const w = s.split(" "), mid = Math.ceil(w.length / 2), L = s.length > 9 ? [w.slice(0, mid).join(" "), w.slice(mid).join(" ")] : [s], z = V ? 150 : 112, y0 = bx.y + Math.min(bx.h, WIN) / 2; c.save(); c.globalAlpha = 0.82 * a; const G = c.createRadialGradient(bx.x + bx.w / 2, y0, 0, bx.x + bx.w / 2, y0, bx.w * 0.52); G.addColorStop(0, "rgba(11,9,8,.96)"); G.addColorStop(0.55, "rgba(11,9,8,.8)"); G.addColorStop(1, "rgba(11,9,8,0)"); c.fillStyle = G; c.fillRect(bx.x, y0 - bx.w * 0.52, bx.w, bx.w * 1.04); c.globalAlpha = a; c.font = `700 ${z}px ${BODY}`; c.textAlign = "center"; c.fillStyle = "#fff3e2"; L.forEach((x, i) => c.fillText(x, bx.x + bx.w / 2, y0 + z * 0.36 + (i - (L.length - 1) / 2) * z * 1.08)); c.restore(); }
  function drawPic(c, q, t) {
    const bx = boxOf(q, gOf(q, t)), w = Math.ceil(bx.w), hh = Math.ceil(Math.min(bx.h, H - bx.y)); pn.globalCompositeOperation = "source-over"; pn.globalAlpha = 1; pn.clearRect(0, 0, PN.width, PN.height); putPic(pn, q, t, bx);
    if (bx.strip) { pn.globalCompositeOperation = "destination-out"; pn.fillStyle = "#fff"; if (bx.h - ST < H) { pn.drawImage(maskOf(bx, "low"), 0, bx.h - ST); pn.fillRect(0, bx.h - 0.5, W, H); } if (bx.sides[0]) pn.drawImage(maskOf(bx, "top"), 0, 0); } else { pn.globalCompositeOperation = "destination-in"; pn.drawImage(maskOf(bx, ""), 0, 0); }
    c.globalAlpha = 1; c.drawImage(PN, 0, 0, w, hh, bx.x, bx.y, w, hh); if (bx.strip) { c.drawImage(rimOf(bx, "low"), bx.x, bx.y + bx.h - ST); if (bx.sides[0]) c.drawImage(rimOf(bx, "top"), bx.x, bx.y); } else c.drawImage(rimOf(bx, ""), bx.x, bx.y);
  }
  /** who becomes whom: dots of the page before and of the page after, each with its partner on the other side */
  function pairs(q) {
    if (q.pr) return q.pr; const pv = P[q.i - 1], bA = pv.slot ? boxOf(pv, gOf(pv, q.t + 9)) : null, bZ = q.slot ? boxOf(q, gOf(q, -1)) : null, A = (pv.dots || gridOf(bA)).map((d) => ({ ...d })), Z = (q.dots || gridOf(bZ)).map((d) => ({ ...d })), r = rand(q.i * 13 + 7);
    const pics = bA && bZ, key = (L) => { const S = L.map((d, i) => [Math.floor(d.x / 46) * 4000 + d.y, i]).sort((x, y) => x[0] - y[0]).map((x) => x[1]); return S; };
    const near = (d, f, to, L, idx) => { const gx = clamp((d.x - f.x) / f.w, 0, 1), gy = clamp((f.y + f.h - d.y) / f.h, 0, 1), j = Math.min(Math.floor((gy * to.h) / RS), Math.floor(to.h / RS)), row = idx[j] || idx[idx.length - 1]; return row && row.length ? L[row[Math.min(row.length - 1, Math.floor(gx * row.length))]] : L[0]; };
    if (pics) { const rows = (L, bx) => { const R = []; L.forEach((d, i) => { const j = Math.round((bx.h - RS / 2 - (d.y - bx.y)) / RS); (R[j] ||= []).push(i); }); for (let j = 0; j < R.length; j++) R[j] ||= R[j - 1] || []; return R; }, ra = rows(A, bA), rz = rows(Z, bZ); A.forEach((d) => (d.m = near(d, bA, bZ, Z, rz))); Z.forEach((d) => (d.m = near(d, bZ, bA, A, ra))); }
    else { const sa = key(A), sz = key(Z); sa.forEach((i, n) => (A[i].m = Z[sz[Math.floor((n * sz.length) / sa.length)]])); sz.forEach((i, n) => (Z[i].m = A[sa[Math.floor((n * sa.length) / sz.length)]])); }
    const y0 = Math.min(...A.map((d) => d.y)), y1 = Math.min(H, Math.max(...A.map((d) => d.y))), down = pv.kind === "veil"; A.forEach((d) => { const v = clamp((y1 - d.y) / Math.max(1, y1 - y0), 0, 1); d.st = 0.3 * (0.8 * (down ? 1 - v : v) + 0.2 * r()); d.j = r(); d.e = r(); }); const zy0 = Math.min(...Z.map((d) => d.y)), zy1 = Math.max(...Z.map((d) => d.y)); Z.forEach((d) => { d.st = pics || down ? d.m.st : 0.3 * (0.8 * clamp((zy1 - d.y) / Math.max(1, zy1 - zy0), 0, 1) + 0.2 * r()); d.j = r(); d.e = r(); });
    return (q.pr = { A, Z, down });
  }
  const layerPic = (c, q, t, L, bx, rad) => { pn.globalCompositeOperation = "source-over"; pn.globalAlpha = 1; pn.clearRect(0, 0, PN.width, PN.height); pn.fillStyle = "#fff"; pn.beginPath(); let n = 0; L.forEach((d) => { const r = rad(d); if (r < 0.4) return; n++; const x = d.x - bx.x, y = d.y - bx.y; pn.moveTo(x + r, y); pn.arc(x, y, r, 0, TAU); }); if (!n) return; pn.fill(); pn.globalCompositeOperation = "source-atop"; putPic(pn, q, t, bx); c.globalAlpha = 1; const w = Math.ceil(bx.w), hh = Math.ceil(Math.min(bx.h, H - bx.y)); c.drawImage(PN, 0, 0, w, hh, bx.x, bx.y, w, hh); };
  function morph(c, t, q, pv, p) {
    const { A, Z, down } = pairs(q), uOf = (d) => clamp((p - d.st) / 0.7, 0, 1), re = V ? 4.4 : 3.3;
    if (pv.kind === "pic") layerPic(c, pv, t, A, boxOf(pv, gOf(pv, t)), (d) => d.r * (1 - sm(uOf(d), 0, 0.38)));
    if (q.kind === "pic") layerPic(c, q, t, Z, boxOf(q, gOf(q, t)), (d) => d.r * sm(uOf(d), 0.6, 1));
    if (pv.kind === "veil") veilText(c, pv, 1 - sm(p, 0, 0.3));
    const fly = (d, a, z, u, first) => {
      const e = sine((u - 0.12) / 0.74), dx = z.x - a.x, dy = z.y - a.y, L = Math.hypot(dx, dy), bend = Math.sin(Math.PI * e), x = a.x + dx * e + bend * (d.j - 0.5) * (10 + L * 0.16), y = a.y + dy * e + bend * ((down ? 42 : -16) + (d.e - 0.62) * L * 0.2), er = re * (0.75 + 0.6 * d.e), picA = pv.kind === "pic", picZ = q.kind === "pic";
      if (first) dot(c, lerp(a.k ?? 2.4 + d.e * 1.8, 2.2 + d.e * 2, sm(u, 0, 0.4)), x, y, lerp(a.r * (picA ? 0.7 : lum(a, t)), er, sm(u, 0, 0.44)), (picA ? Math.max(sm(u, 0.06, 0.32), a.f < 0.97 ? rimA(a) : 0) : 1) * 0.95);
      else dot(c, lerp(2.2 + d.e * 2, z.k ?? 2.4 + d.e * 1.8, sm(u, 0.6, 1)), x, y, lerp(er, z.r * (picZ ? 0.75 : lum(z, t)), sm(u, 0.58, 1)), (picZ ? 1 - sm(u, 0.68, 0.96) * (z.f < 0.97 ? 1 - rimA(z) : 1) : 1) * 0.95);
    };
    A.forEach((d) => { const u = uOf(d); if (u < 0.5) fly(d, d, d.m, u, 1); }); Z.forEach((d) => { const u = uOf(d); if (u >= 0.5) fly(d, d.m, d, u, 0); }); c.globalAlpha = 1;
  }
  function figs(c, t) { FIG.forEach((f) => { if (t < f.a || t > f.z + (f.dz || 0.85)) return; const p = (t - f.a) / 1.25, o = (t - f.z) / (f.dz || 0.85); f.dots.forEach((d) => { const u = sine((p - 0.32 * d.s) / 0.68), v = o > 0 ? sine((o - 0.35 * d.p) / 0.65) : 0, hx = f.x + d.x, hy = f.y + d.y; if (u <= 0) return; const w = 1 - u, x = hx + w * ((d.p - 0.5) * 150 + Math.sin(t * 1.3 + d.s * 9) * 16) + v * (d.s - 0.5) * 46, y = hy + w * (26 + 104 * d.s) - v * (26 + 40 * d.p); dot(c, lerp(2 + 2 * d.p, d.k, u), x, y, lerp(2.4, d.r * lum({ x: hx, y: hy }, t), sm(u, 0.55, 1)) * (1 - 0.7 * v), Math.min(1, u * 1.6) * (1 - v)); }); }); c.globalAlpha = 1; }
  function frame(t) {
    let k = P.length - 1; while (k > 0 && P[k].t > t) k--; const q = P[k], pv = k ? P[k - 1] : null, p = pv ? clamp((t - q.t) / q.d, 0, 1) : 1, heat = heatOf(t, q, p < 1 ? pv : null, p);
    world(cx, t, heat);
    if (p >= 1) { if (q.slot) aura(cx, t, q, gOf(q, t), heat, 1); if (q.kind === "pic") drawPic(cx, q, t); else drawDots(cx, q, t); }
    else { if (pv.slot) aura(cx, t, pv, gOf(pv, t), heat, 1 - sm(p, 0, 0.45)); if (q.slot) aura(cx, t, q, gOf(q, t), heat, sm(p, 0.62, 1)); morph(cx, t, q, pv, p); }
    figs(cx, t);
  }

  /* ================= Pip: always the original, sitting by the fuse; in a Short he makes room when a clip fills the screen ================= */
  const host = K.mascot(pipW, { size: 300 }); host.el.classList.add("eb-host");
  const PX = V ? 128 : 116, PY = V ? 1322 : 912, PZ = V ? 0.42 : 0.4; host.place(-0.02, 0.001, PX, PY, PZ);
  const covers = P.filter((q) => V && q.kind === "pic" && q.g0 < Infinity).map((q) => [q.g0 < 0 ? q.t + 0.1 : q.g0, q.t1 + (P[q.i + 1] ? P[q.i + 1].d * 0.75 : 0)]).reduce((L, x) => { const l = L[L.length - 1]; if (l && x[0] - l[1] < 1) l[1] = x[1]; else L.push(x); return L; }, []);
  set(pipW, { opacity: 1 }, 0); covers.forEach(([a, z]) => { anim(pipW, [{ opacity: 1 }, { opacity: 0 }], a, 0.45, { ease: "inOut", fill: "forwards" }); if (z < total) anim(pipW, [{ opacity: 0 }, { opacity: 1 }], z, 0.5, { ease: "inOut", fill: "forwards" }); });
  if (V) { /* alone, the channel's name sits level with Pip; it makes room when a city is named above it */ idEl.style.top = "1340px"; const L = locs.reduce((a, x) => { const l = a[a.length - 1]; if (l && x.a - l[1] < 0.8) l[1] = x.z; else a.push([x.a, x.z]); return a; }, []); set(idEl, { translate: L.length && L[0][0] <= 0 ? "0 0" : "0 -34px" }, 0); L.forEach(([a, z]) => { if (a > 0) anim(idEl, [{ translate: "0 -34px" }, { translate: "0 0" }], a, 0.6, { ease: "inOut", fill: "forwards" }); if (z < total) anim(idEl, [{ translate: "0 0" }, { translate: "0 -34px" }], z, 0.6, { ease: "inOut", fill: "forwards" }); }); }
  P.filter((q) => q.kind === "name").forEach((q) => { host.hop(q.lines[0].l.start + 0.5); if (!V) { fade(idEl, -1, q.t + 0.4); anim(idEl, [{ opacity: 0 }, { opacity: 1 }], q.t1 + 0.4, 0.6, { fill: "forwards" }); set(idEl, { visibility: "visible" }, q.t1 + 0.4); } });
  if (endP) { host.react(LASTL.start + 0.4, "love", { hold: 1.6 }); if (!V) fade(idEl, -1, endP.t + 0.4); }

  await K.ready(); await E.frame();
  fits.forEach(([el, o]) => K.fit(el, o)); await E.frame(); stacks.forEach((f) => f());
  hook((t) => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.globalCompositeOperation = "source-over"; frame(t); });
  if (cta) K.ctaBursts(cta, ctaW);
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
