/* Loudring: sound you can see. A dark hall; the clip stands at the heart of large rings, like ripples from a speaker. Every ring carries the
   clip's own loudness outwards (images/<slot>.env.json, 7 bands a frame): a shout is born at the clip and travels to the edge of the frame.
   16:9: the upright clip beside huge narrow words, sides change chapter by chapter; when the voice stops the words slide away, the clip glides
   to the middle and grows to its natural size (never beyond its own pixels) and the rings swell. 9:16: the clip fills the width at its own size.
   From one picture to the next: one ring wave starts at the old clip, the new clip is inside it. Several slots on one line follow each other with
   soft cuts, each for its share of the line. More rings and warmer colour as the film goes on.
   A line with [sound b7 @word +0.5] and a [pause] is a moment. Same slot on the next line: it plays on. (at: City) / (note: …) in an image label:
   small words off the picture. Card: "> word | small line | loud": a huge word drawn by the rings. Every frame is a pure function of t. */
(async () => {
  const { anim, set, hook, cue, clamp, lerp, easeInOut, easeOut, rand } = E;
  const { B, T, total, h, esc, tr, tokens, IMG } = K;
  const V = !!K.VERTICAL, W = V ? 1080 : 1920, H = V ? 1920 : 1080, TAU = Math.PI * 2;
  const stage = K.$("#stage");
  document.body.classList.add(V ? "lr-v" : "lr-h");
  const INK = "#fff3ee", RED = "#ff2b3d", EMBER = "#ff6a3d", BIG = "ArchivoNarrow", MARK = "Unbounded";
  const smooth = (p) => p * p * (3 - 2 * p), sm = (t, a, b) => smooth(clamp((t - a) / (b - a), 0, 1));
  await Promise.all([`900 90px ${BIG}`, `700 40px ${BIG}`, `900 90px ${MARK}`, `600 30px ${MARK}`].map((f) => document.fonts.load(f, "Aa8").catch(() => null)));

  /* ================= time plan ================= */
  const LEAD = 0.42; /* a picture arrives this long before its first word */
  const HK = T("hook"), OU = T("outro"), [IT, WS, PR, BD, RC] = ["intro", "workspace", "prep", "board", "recap"].map((k) => (V ? null : T(k)));
  const SEC = B.sections.map((s, i) => {
    const b = T(`sec-${i}`), tl = b.lines.find((l) => s.title && l.id === s.title.id) || b.lines[0], at = {};
    ((s.visual && s.visual.items) || []).forEach((it, k) => (s.lines || []).forEach((q) => { if (q.cue === "watch-" + k) at[q.id] = it; }));
    return { i, b, tl, body: b.lines.filter((l) => l !== tl), at, S: Math.max(b.start - 0.1, tl.start - 0.5) };
  });
  const SND = {};
  [B.hook, B.intro, B.workspace, B.prep, B.board, ...B.sections.map((s) => [s.title, ...(s.lines || [])]), B.takeaways, B.recap, B.outro].forEach((g) => (g || []).forEach((l) => { if (l && l.sounds) SND[l.id] = l.sounds; }));
  const off = (w, hh) => { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(hh); return [c, c.getContext("2d")]; };
  const cv = h("canvas", "lr-cv qa-skip", stage); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d"), txt = h("div", "lr-txt", stage), [NX, nx] = off(W, H);

  /* ================= pictures ================= */
  const PIC = {}, META = {}, SOFT = {}, TAGY = {};
  const load = (src) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; });
  await Promise.all(Object.keys(IMG).map(async (s) => { const im = await load(IMG[s].src); if (im) PIC[s] = im; }));
  const metaOf = (s) => (META[s] ||= (() => { const l = (B.images && B.images[s] && B.images[s].label) || "", g = (k) => { const m = new RegExp(`\\(${k}: ([^)]+)\\)`).exec(l); return m && m[1].trim(); }, at = g("at"), note = g("note"); return at ? at.split(";")[0].trim() : note || ""; })());
  const lenOf = (s) => (K.isClip(s) ? IMG[s].clip.n / IMG[s].clip.fps : 99);
  /* 9:16: where the tag inside a clip ends (it is a flat red plate), so the words never touch it */
  if (V) await Promise.all(Object.keys(PIC).filter((s) => K.isClip(s)).map(async (s) => {
    const cl = IMG[s].clip, [q, g] = off(270, (270 * PIC[s].height) / PIC[s].width); let y1 = 0; g.globalCompositeOperation = "copy";
    for (const f of [1, Math.ceil(cl.n / 2), cl.n]) { const im = await load(`${cl.dir}/${String(f).padStart(4, "0")}.jpg`); if (!im) continue; g.drawImage(im, 0, 0, q.width, q.height); const D = g.getImageData(0, 0, q.width, q.height).data; for (let y = 0; y < q.height; y++) { let run = 0, best = 0; for (let x = 0; x < 270; x++) { const i = (y * 270 + x) * 4; run = Math.abs(D[i] - 200) < 22 && Math.abs(D[i + 1] - 16) < 20 && Math.abs(D[i + 2] - 46) < 20 ? run + 1 : 0; best = Math.max(best, run); } if (best > 44) y1 = Math.max(y1, y); } }
    TAGY[s] = y1 ? (y1 + 3) * 4 : 0;
  }));
  const softOf = (s) => (SOFT[s] ||= (() => { const im = PIC[s], [q, g] = off(96, (96 * H) / W), k = Math.max(q.width / im.width, q.height / im.height) * 1.3; g.filter = "blur(11px)"; g.drawImage(im, (q.width - im.width * k) / 2, (q.height - im.height * k) * 0.4, im.width * k, im.height * k); const [Q, G] = off(W / 4, H / 4); G.imageSmoothingQuality = "high"; G.drawImage(q, 0, 0, Q.width, Q.height); return Q; })());

  /* ================= how loud it is: one row for every frame of the film ================= */
  const NF = Math.ceil(total * 30) + 90, NB = 7, LV = new Float32Array(NF * NB), TOT = new Float32Array(NF), PH = new Float32Array(NF);
  const near = (A, t) => { const f = clamp(t * 30, 0, NF - 1.001), i = f | 0; return A[i] + (A[i + 1] - A[i]) * (f - i); };
  function measure() {
    const X = new Float32Array(NF * NB), talk = new Uint8Array(NF), all = Object.values(K.blocks || {}).flatMap((b) => b.lines || []);
    all.forEach((l) => { for (let f = Math.max(0, Math.floor(l.start * 30)); f < Math.min(NF, l.end * 30); f++) talk[f] = 1; });
    RUN.forEach((q) => { if (!q.slot) return; const e = K.isClip(q.slot) && IMG[q.slot].clip.env, a = Math.max(0, q.t); for (let f = Math.ceil(a * 30); f < Math.min(NF, q.t1 * 30); f++) { const g = e && e[Math.floor(f - a * 30)], k = talk[f] ? 0.62 : 1; for (let b = 0; b < NB; b++) X[f * NB + b] = Math.max(X[f * NB + b], g ? (parseInt(g[b], 16) / 15) * k : 0.1); } });
    /* where there is no clip the rings follow the voice */
    all.forEach((l) => l.tokens.forEach((tk, j) => { const f0 = Math.floor(tk.s * 30), q = RUN.filter((r) => r.t <= tk.s).pop(), v = (q && q.slot ? 0.2 : 0.5) + (tk.em ? 0.22 : 0); for (let i = 0; i < 4; i++) for (let b = 0; b < NB; b++) { const f = f0 + i; if (f >= 0 && f < NF) X[f * NB + b] = Math.max(X[f * NB + b], v * (0.45 + 0.55 * Math.abs(Math.sin(j * 2.3 + b * 1.7)))); } }));
    let ph = 0; const y = new Float32Array(NB); for (let f = 0; f < NF; f++) { let s = 0; for (let b = 0; b < NB; b++) { const x = X[f * NB + b]; y[b] = x > y[b] ? y[b] + (x - y[b]) * 0.6 : Math.max(x, y[b] * 0.87); LV[f * NB + b] = y[b]; s += y[b]; } TOT[f] = s / NB; PH[f] = ph; ph += (0.55 + 2.1 * TOT[f]) / 30; }
  }

  /* ================= rings ================= */
  const TH = 180, COS = new Float32Array(TH + 1), SIN = new Float32Array(TH + 1), KK = [2, 3, 5, 7, 10, 13, 17], WT = [0.9, 0.8, 0.62, 0.5, 0.42, 0.34, 0.28], SK = KK.map(() => new Float32Array(TH + 1)), CK = KK.map(() => new Float32Array(TH + 1)), MX = KK.map(() => new Float32Array(TH + 1)), WB = new Float32Array(NB);
  for (let i = 0; i <= TH; i++) { const a = (i / TH) * TAU; COS[i] = Math.cos(a); SIN[i] = Math.sin(a); KK.forEach((k, j) => { SK[j][i] = Math.sin(k * a + j * 1.3); CK[j][i] = Math.cos(k * a + j * 1.3); }); }
  let mxT = -1; const turn = (t) => { if (mxT === t) return; mxT = t; KK.forEach((k, j) => { const w = t * (0.5 + 0.23 * j) * (j % 2 ? 1 : -1), a = Math.cos(w), b = Math.sin(w); for (let i = 0; i <= TH; i++) MX[j][i] = SK[j][i] * a + CK[j][i] * b; }); };
  const hh01 = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  /** a closed wavy line of radius r, amp px of the bands b */
  const loop = (c, x, y, r, amp) => { c.beginPath(); for (let i = 0; i <= TH; i++) { let d = 0; for (let j = 0; j < NB; j++) d += MX[j][i] * WB[j]; const q = r + d * amp; i ? c.lineTo(x + COS[i] * q, y + SIN[i] * q) : c.moveTo(x + COS[i] * q, y + SIN[i] * q); } c.closePath(); };
  const bandsAt = (tau) => { for (let j = 0; j < NB; j++) { const f = clamp(tau * 30, 0, NF - 2) , i = f | 0, u = f - i; WB[j] = (LV[i * NB + j] * (1 - u) + LV[(i + 1) * NB + j] * u) * WT[j]; } };
  const warmth = (t) => clamp(t / total, 0, 1);
  /** g: 0 beside the words … 1 the crowd is heard; r0: where the first ring is born; r1: the last one */
  function rings(c, t, x, y, { g = 0, a = 1, r0 = 150, r1 = 0, gap = 0, live = 1 } = {}) {
    if (a <= 0) return; turn(t); const L = warmth(t), gp = gap || lerp(V ? 86 : 94, V ? 54 : 56, L) * (1 - 0.1 * g), dx = Math.max(x, W - x), dy = Math.max(y, H - y), far = Math.hypot(dx, dy), mx = Math.max(0, -x, x - W), my = Math.max(0, -y, y - H), ner = Math.hypot(mx, my), R1 = r1 || far, ph = near(PH, t), base = Math.floor(ph), fr = ph - base;
    c.save(); c.globalCompositeOperation = "lighter"; c.lineJoin = "round";
    for (let i = 0; i < 60; i++) { const r = r0 + (i + fr) * gp; if (r > R1 + 40) break; if (r < ner - 60 || r > far + 60) continue; const tau = t - (r - r0) / 1500, v = near(TOT, tau) * live, id = i - base, hx = hh01(id), white = ((id % 4) + 4) % 4 === 0; bandsAt(tau);
      const born = Math.min(1, (i + fr) / 1.4) * (r1 ? 1 - sm(r, R1 - gp * 3, R1) : 1), dist = 1 - (0.62 - 0.4 * g) * (r / (far + 1)), al = a * born * dist * (0.13 + 0.1 * L + (0.72 + 0.3 * g) * v); if (al < 0.012) continue;
      const hot = clamp(v * 1.25 - 0.45, 0, 1) * 0.7, e = clamp(0.1 + 0.95 * L * (0.5 + hx), 0, 1), k = white ? 1 : hot, R = lerp(lerp(214, 255, e), 255, k), G = lerp(lerp(18, 106, e), 243, k), Z = lerp(lerp(48, 61, e), 232, k), col = `${R | 0},${G | 0},${Z | 0}`;
      const lw = (white ? 0.9 : 1.3) + (2.6 + 3.4 * g) * v * (0.6 + 0.8 * hx) + 0.6 * L; loop(c, x, y, r, (7 + (44 + 46 * g) * v) * Math.min(1, r / 340));
      if (v > 0.3) { c.strokeStyle = `rgba(${col},${al * 0.16})`; c.lineWidth = lw * 5; c.stroke(); } c.strokeStyle = `rgba(${col},${Math.min(1, al)})`; c.lineWidth = lw; c.stroke(); }
    c.restore();
  }
  const glow = (c, x, y, r, col, a) => { if (a <= 0.004) return; const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(0.45, `rgba(${col},${a * 0.34})`); q.addColorStop(1, `rgba(${col},0)`); c.fillStyle = q; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
  /* dust in the hall, pushed outwards by the sound */
  const DUST = (() => { const r = rand(31); return Array.from({ length: V ? 60 : 90 }, () => ({ a: r() * TAU, o: r(), z: 0.8 + r() * r() * 3, p: r() * TAU, w: 0.5 + r() })); })();
  function dust(c, t, x, y, k) { const ph = near(PH, t), v = near(TOT, t); c.save(); c.globalCompositeOperation = "lighter"; c.fillStyle = "#ffcdb8"; for (const e of DUST) { const f = (e.o + ph * 0.035 * e.w) % 1, r = 180 + f * (V ? 1100 : 1400), a = e.a + Math.sin(t * 0.3 * e.w + e.p) * 0.05; c.globalAlpha = k * Math.sin(Math.PI * f) * (0.16 + 0.5 * v) * (0.6 + 0.4 * Math.sin(t * 3 * e.w + e.p)); c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.86, e.z, 0, TAU); c.fill(); } c.restore(); }
  /** the dark hall: a breath of the picture's own colour and a light that follows the sound */
  function hall(c, t, x, y, s, g = 0) {
    c.fillStyle = "#0b0608"; c.fillRect(0, 0, W, H); if (s && PIC[s]) { c.save(); c.globalAlpha = 0.2 + 0.08 * g; c.imageSmoothingQuality = "low"; c.drawImage(softOf(s), -60, -40, W + 120, H + 80); c.restore(); c.imageSmoothingQuality = "high"; }
    const v = near(TOT, t), L = warmth(t); glow(c, x, y, V ? 1150 : 1250, `${lerp(190, 235, L) | 0},${lerp(14, 58, L) | 0},36`, 0.16 + 0.12 * L + (0.2 + 0.14 * g) * v); dust(c, t, x, y, 1);
  }

  /* ================= a picture in the hall ================= */
  const gOf = (q, t) => (q.lv || []).reduce((a, [b, e, back]) => Math.max(a, sm(t, b - 0.1, b + 0.65) * (back ? 1 - sm(t, e - 0.1, e + 0.5) : 1)), 0);
  /** the band for the words in 9:16: under the clip, or over its lower part but below its tag */
  const bandOf = (s) => { const b = restV(s), bot = b.y + b.h / 2; return b.h < 1100 ? clamp(bot + 26, 1190, 1330) : clamp(TAGY[s] ? b.y - b.h / 2 + (TAGY[s] * W) / PIC[s].width + 26 : 0, 1225, 1415); };
  const restV = (s) => { const im = PIC[s], w = K.isClip(s) ? Math.min(W, im.width) : Math.min(W, im.width * 2, (1010 * im.width) / im.height), /* a poster stands whole above the words */ hh = (w * im.height) / im.width; return { w, h: hh, y: hh > 1700 ? H / 2 : hh > 1100 ? 885 : Math.max(150 + hh / 2, 690) }; };
  /* a picture in the middle that would reach under the channel name or its own label stands below them */
  const topOf = (s) => { const im = PIC[s], w = im.width * Math.min(1, 770 / im.height, 1300 / im.width), m = metaOf(s); return W / 2 - w / 2 < Math.max(400, m ? 170 + m.length * 17 : 0) ? 172 : 40; };
  function boxOf(q, t, still) {
    const s = q.slot, im = PIC[s], iw = im.width, ih = im.height, g = gOf(q, t); let x, y, k, k1;
    if (V) { const r = restV(s); k = k1 = r.w / iw; x = W / 2; y = lerp(r.y, H / 2, g); }
    else { k1 = Math.min(1, 1000 / ih, 1700 / iw); const top = q.mid ? topOf(s) : 0; k = q.mid ? Math.min(k1, (810 - top) / ih, 1300 / iw) : Math.min(k1, 890 / ih, (iw > ih * 1.25 ? 1000 : 880) / iw); const w = iw * k, x0 = q.mid ? W / 2 : q.side > 0 ? Math.min(1430, W - 84 - w / 2) : Math.max(490, 84 + w / 2); x = lerp(x0, W / 2, g); y = lerp(q.mid ? top + (ih * k) / 2 : H / 2, H / 2, g); }
    if (q.pv && q.tr === "wave" && !still) { const p = clamp((t - q.t) / (q.d + 0.06), 0, 1); if (p < 1) { const f = heart(q.pv, q.t), e = easeInOut(p); x = lerp(f[0], x, e); y = lerp(f[1], y, e); } }
    let z = lerp(k, k1, g); if (!K.isClip(s)) z *= Math.min(1, 0.985 + 0.006 * Math.max(0, t - q.t)); return { x, y, w: iw * z, h: ih * z, g };
  }
  /** the middle of a page: where its rings are born */
  const heart = (q, t) => { if (!q.slot) return q.at || [W / 2, H / 2]; const b = boxOf(q, t, q.tr !== "wave"); return [b.x, b.y]; };
  const MELT = {}, meltOf = (w, hh, open, thin) => (MELT[`${w | 0}|${hh | 0}|${open}|${thin}`] ||= (() => { /* the edges melt into the dark */ const [q, g] = off(w, hh), F = thin ? 9 : V ? 96 : 58, ramp = (G) => { for (let i = 0; i <= 8; i++) G.addColorStop(i / 8, `rgba(0,0,0,${1 - smooth(i / 8)})`); return G; }; g.fillStyle = "#000"; g.fillRect(0, 0, w, hh); g.globalCompositeOperation = "destination-out"; if (!open) { g.fillStyle = ramp(g.createLinearGradient(0, 0, F, 0)); g.fillRect(0, 0, F, hh); g.fillStyle = ramp(g.createLinearGradient(w, 0, w - F, 0)); g.fillRect(w - F, 0, F, hh); } g.fillStyle = ramp(g.createLinearGradient(0, 0, 0, F)); g.fillRect(0, 0, w, F); g.fillStyle = ramp(g.createLinearGradient(0, hh, 0, hh - F)); g.fillRect(0, hh - F, w, F); return q; })());
  const [PN, pn] = off(V ? W : 1720, V ? H : 1010);
  /* a poster or photo is shown whole, names at its very edge included: a hair-thin melt, and its own colours glow out behind it */
  const HALO = {}, haloOf = (s) => (HALO[s] ||= (() => { const im = PIC[s], w = 120, hh = (w * im.height) / im.width, P = 20, [q, g] = off(w + P * 2, hh + P * 2); g.filter = "blur(6px)"; g.drawImage(im, P, P, w, hh); return { q, m: P / w }; })());
  function picture(c, t, q, a = 1) {
    if (a <= 0) return; const im = K.clipFrame(q.slot, t) || PIC[q.slot], b = boxOf(q, t), w = Math.min(PN.width, b.w), hh = b.h; if (V && hh >= H - 2) { c.globalAlpha = a; c.drawImage(im, b.x - w / 2, b.y - hh / 2, w, hh); c.globalAlpha = 1; return; }
    const r = restBox(q), still = !K.isClip(q.slot), M = meltOf(r.w, r.h, V && r.w >= W - 2, still); if (still) { const o = haloOf(q.slot), m = o.m * w; c.globalAlpha = a * 0.8; c.drawImage(o.q, b.x - w / 2 - m, b.y - hh / 2 - m, w + 2 * m, hh + 2 * m); } pn.globalCompositeOperation = "copy"; pn.imageSmoothingQuality = "high"; pn.drawImage(im, 0, 0, w, hh); pn.globalCompositeOperation = "destination-in"; pn.drawImage(M, 0, 0, w, hh); c.globalAlpha = a; c.drawImage(PN, 0, 0, Math.ceil(w), Math.ceil(hh), b.x - w / 2, b.y - hh / 2, Math.ceil(w), Math.ceil(hh)); c.globalAlpha = 1;
  }
  const RB = new Map(), restBox = (q) => { if (!RB.has(q)) RB.set(q, boxOf({ ...q, lv: [], pv: null }, q.t + 9)); return RB.get(q); };
  const LOWV = (() => { const [q, g] = off(4, 600), G = g.createLinearGradient(0, 0, 0, 600); [[0, 0], [0.3, 0.6], [0.55, 0.82], [1, 0.9]].forEach(([p, a]) => G.addColorStop(p, `rgba(11,6,8,${a})`)); g.fillStyle = G; g.fillRect(0, 0, 4, 600); return q; })();
  /** pv, p: a soft cut from the clip before, on the same page */
  function shot(c, t, q, pv, p = 1) {
    const b = boxOf(q, t), g = b.g; hall(c, t, b.x, b.y, q.slot, g); const full = V && b.h >= H - 2;
    if (!full) {
      if (q.both) { const u = sm(t, q.t + 0.2, q.t + 1.3), R = lerp(500, W / 2 + 330, u); rings(c, t, -260, H / 2, { r1: R, a: 1 - 0.75 * sm(t, q.t + 1.2, q.t + 2.2) }); rings(c, t, W + 260, H / 2, { r1: R, a: 1 - 0.75 * sm(t, q.t + 1.2, q.t + 2.2) }); rings(c, t, b.x, b.y, { g: Math.max(g, 0.4), r0: 240, a: sm(t, q.t + 1, q.t + 1.9) }); }
      else rings(c, t, b.x, b.y, { g, r0: Math.min(b.w, b.h) * 0.42 });
      if (!V && g < 1 && q.side) { const x = q.side > 0 ? 480 : W - 480; const G = c.createRadialGradient(x, H / 2, 60, x, H / 2, 620); G.addColorStop(0, `rgba(11,6,8,${0.62 * (1 - g)})`); G.addColorStop(1, "rgba(11,6,8,0)"); c.fillStyle = G; c.fillRect(x - 620, 0, 1240, H); }
    }
    if (q.card) { const u = t - q.cardT - 0.2, M = wordMask("k" + q.l.id, [up(q.card.title)], 340, 790, BIG), a = 1 - sm(t, q.cardB - 0.25, q.cardB - 0.02); if (a > 0) { c.save(); c.globalAlpha = a; ringWord(c, t, M, q.side > 0 ? 84 + M.w / 2 - 40 : W - 44 - M.w / 2, 300, u); c.restore(); } }
    if (pv) { picture(c, t, pv, 1 - sm(p, 0.45, 1)); picture(c, t, q, sm(p, 0, 0.7)); } else picture(c, t, q);
    if (V && g < 1) { const y0 = q.band - 170; c.globalAlpha = (1 - g) * (q.words === 0 ? 0 : 1); c.drawImage(LOWV, 0, y0, W, H - y0); c.globalAlpha = 1; }
  }

  /* ================= words made of sound ================= */
  const [, ms] = off(4, 4), fitZ = (L, z, max, font) => { ms.font = `900 ${z}px ${font}`; const w = Math.max(...L.map((l) => ms.measureText(l).width)); return w > max ? (z * max) / w : z; };
  const wrapTo = (words, n) => { if (n <= 1) return [words.join(" ")]; const L = Array.from({ length: n }, () => ""), tot = words.join(" ").length; let k = 0; words.forEach((w) => { if (L[k] && L[k].length + w.length / 2 > tot / n && k < n - 1) k++; L[k] = (L[k] + " " + w).trim(); }); return L.filter(Boolean); };
  const WM = {};
  function wordMask(key, L, z0, maxW, font, lh = 0.92) { return (WM[key] ||= (() => { const z = fitZ(L, z0, maxW, font), P = 40, F = `900 ${z}px ${font}`; ms.font = F; const w = Math.max(...L.map((l) => ms.measureText(l).width)) + P * 2, hh = z * (L.length - 1) * lh + z * 0.98 + P * 2, mk = (f) => { const [q, g] = off(w, hh); g.font = F; g.textAlign = "center"; g.lineJoin = "round"; L.forEach((l, i) => f(g, l, w / 2, P + z * 0.86 + i * z * lh)); return q; }; return { z, w: Math.ceil(w), h: Math.ceil(hh), m: mk((g, l, x, y) => { g.fillStyle = "#fff"; g.fillText(l, x, y); }), o: mk((g, l, x, y) => { g.strokeStyle = "#ff7a4d"; g.lineWidth = 3; g.strokeText(l, x, y); }), l: off(w, hh) }; })()); }
  /** the word appears where the rings pass through it */
  function ringWord(c, t, M, x, y, u) {
    if (u <= 0) return; turn(t); const [Q, g] = M.l, far = Math.hypot(M.w, M.h) / 2, R = far * smooth(clamp(u / 0.6, 0, 1)) + 1, gp = V ? 13 : 14, ph = u * 1.6, fr = ph % 1, base = Math.floor(ph); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, M.w, M.h); g.fillStyle = "rgba(200,16,46,.34)"; g.beginPath(); g.arc(M.w / 2, M.h / 2, R, 0, TAU); g.fill();
    for (let i = 0; i < 160; i++) { const r = (i + fr) * gp; if (r > R) break; const tau = t - r / 1500, v = near(TOT, tau); bandsAt(tau); loop(g, M.w / 2, M.h / 2, r, (3 + 13 * v) * Math.min(1, r / 120)); const e = clamp(r / far, 0, 1), id = (((i - base) % 3) + 3) % 3; g.strokeStyle = id === 0 ? "#fff3ee" : `rgb(255,${lerp(150, 74, e) | 0},${lerp(100, 52, e) | 0})`; g.lineWidth = 7.4 + 3.4 * v; g.stroke(); }
    g.globalCompositeOperation = "destination-in"; g.drawImage(M.m, 0, 0); const pl = 1 + 0.055 * Math.exp(-u * 5) + 0.02 * near(TOT, t) + 0.006 * u;
    c.save(); c.translate(x, y); c.scale(pl, pl); c.drawImage(Q, -M.w / 2, -M.h / 2); c.globalAlpha *= 0.85 * sm(u, 0.25, 0.7); c.drawImage(M.o, -M.w / 2, -M.h / 2); c.restore();
  }
  const say = (c, s, x, y, z, o = {}) => { const a = o.a ?? 1; if (a <= 0) return; c.save(); c.globalAlpha *= a; c.textAlign = "center"; c.letterSpacing = `${o.tr ?? 1}px`; const F = (k) => `${o.w || 800} ${k}px ${o.f || BIG}`; c.font = F(z); const w = c.measureText(s).width; if (o.max && w > o.max) c.font = F((z * o.max) / w); c.shadowColor = "rgba(11,6,8,.95)"; c.shadowBlur = 16; c.fillStyle = o.col || INK; c.fillText(s, x, y); c.restore(); };

  /* ================= pages without a picture ================= */
  const up = (s) => s.toUpperCase();
  const SCENES = {
    rings(c, t, q) { hall(c, t, W / 2, H / 2, q.wash, 0.4); rings(c, t, W / 2, H / 2, { g: 0.45, r0: 30 }); shadeMid(c, q.end ? 0.45 : 0.6); },
    /** the title: one giant line that crosses the frame and lands with a pulse; its echoes run on as rings */
    chap(c, t, q) {
      const x = SEC[q.i], a = x.tl.start - 0.16, u = t - a, y = H * (V ? 0.44 : 0.5); hall(c, t, W / 2, y, q.wash, 0.8); rings(c, t, W / 2, y, { g: 0.8, r0: 40 }); if (u <= 0) return;
      const ws = x.tl.tokens.map((k) => up(k.w.replace(/[.]$/, "").replace(/["“”]/g, ""))), n = V ? (ws.join(" ").length > 20 ? 3 : ws.join(" ").length > 9 && ws.length > 1 ? 2 : 1) : 1, M = wordMask("c" + q.i, wrapTo(ws, n), V ? 300 : 380, V ? 970 : 1760, BIG, 0.9), pe = clamp(u / 0.4, 0, 1), dir = q.i % 2 ? -1 : 1, x0 = W / 2 + dir * (W * 1.15 * Math.pow(1 - pe, 3) + 26 - 34 * Math.min(u, 2.4)), k = Math.max(0, u - 0.3), pl = 1 + 0.075 * Math.exp(-k * 6) * sm(u, 0.18, 0.3);
      c.save(); shadeMid(c, 0.5, y); c.translate(x0, y); for (let j = 4; j > 0; j--) { const e = clamp((k - j * 0.05) / 0.9, 0, 1); if (e <= 0 || e >= 1) continue; const z = 1 + e * (0.1 + 0.11 * j); c.save(); c.globalAlpha = 0.55 * (1 - e) * (1 - j * 0.14); c.scale(z, z * 1.12); c.drawImage(M.o, -M.w / 2, -M.h / 2); c.restore(); }
      if (pe < 1) for (let j = 3; j > 0; j--) { c.globalAlpha = 0.16 * (1 - pe); c.drawImage(M.o, -M.w / 2 + dir * j * 90 * (1 - pe), -M.h / 2); } c.globalAlpha = 1; c.scale(pl, pl); c.shadowColor = "rgba(255,60,50,.75)"; c.shadowBlur = 26 + 40 * near(TOT, t); c.drawImage(M.m, -M.w / 2, -M.h / 2); c.restore(); },
    name(c, t, q) { const y = V ? 700 : 350, u = t - q.t; hall(c, t, W / 2, y, 0, 0.6); rings(c, t, W / 2, y, { g: 0.7, r0: 60 }); shadeMid(c, 0.55, y); const M = wordMask("name", V ? wrapTo(up(B.channel).split(" "), 2) : [up(B.channel)], V ? 230 : 230, V ? 960 : 1700, MARK, 1); c.save(); const p = smooth(clamp((u - 0.12) / 0.6, 0, 1)), R = p * (M.w * 0.62); if (p < 1) { c.beginPath(); c.arc(W / 2, y, R, 0, TAU); c.clip(); } const pl = 1 + 0.05 * Math.exp(-Math.max(0, u - 0.3) * 5); c.translate(W / 2, y); c.scale(pl, pl); c.shadowColor = "rgba(255,60,50,.6)"; c.shadowBlur = 34; c.drawImage(M.m, -M.w / 2, -M.h / 2); c.restore(); if (p > 0 && p < 1) wave(c, t, W / 2, y, R, Math.sin(Math.PI * p)); if (B.series) say(c, up(B.series), W / 2, y + M.h / 2 + 46, 60, { a: sm(u, 0.6, 1), col: EMBER, tr: 5, w: 800, max: W * 0.8 }); },
    /** a huge word drawn by the rings */
    loud(c, t, q) { const m = q, a = q.t + 0.12, y = V ? 760 : 430; hall(c, t, W / 2, y, q.wash, 0.6); rings(c, t, W / 2, y, { g: 0.6, r0: 60, a: 0.75 }); shadeMid(c, 0.72, y); const ws = up(m.it.title).split("/").map((s) => s.trim()), L = ws.length > 1 ? ws : V && ws[0].length > 7 && ws[0].includes(" ") ? wrapTo(ws[0].split(" "), 2) : ws, M = wordMask("l" + m.l.id, L, V ? 420 : 520, V ? 980 : 1720, BIG, 0.88); ringWord(c, t, M, W / 2, y, t - a); if (m.small) say(c, up(m.small), W / 2, y + M.h / 2 + (V ? 60 : 46), V ? 62 : 58, { a: sm(t, a + 0.45, a + 0.8), max: W * 0.85, tr: 4, col: "#ffc3ab" }); },
  };
  const shadeMid = (c, a, y = H / 2) => { c.save(); c.translate(W / 2, y); c.scale(V ? 1 : 1.75, V ? 0.9 : 0.62); const G = c.createRadialGradient(0, 0, 40, 0, 0, 640); G.addColorStop(0, `rgba(11,6,8,${a})`); G.addColorStop(0.6, `rgba(11,6,8,${a * 0.55})`); G.addColorStop(1, "rgba(11,6,8,0)"); c.fillStyle = G; c.fillRect(-640, -640, 1280, 1280); c.restore(); };

  /* ================= the running order ================= */
  const SQ = [], caps = [], QUIET = [];
  const add = (t, kind, o = {}) => { SQ.push({ t, kind, ...o }); return SQ[SQ.length - 1]; };
  const norm = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const tokAt = (l, w) => { const k = w && l.tokens.find((x) => norm(x.w).startsWith(norm(w))); return k ? k.s : l.start; };
  const breakOf = (l) => { const s = (SND[l.id] || []).find((x) => /^b\d+$/.test(x.name) && x.gain >= 0.9); return s ? { n: s.name.slice(1), t: Math.max(0, tokAt(l, s.word) + (s.at || 0)) } : null; };
  /** share a stretch of time between clips: each in proportion to its length, never longer than it is */
  const share = (S, a, b) => { const L = S.map((s) => (K.isClip(s) ? lenOf(s) - 0.24 : 3)), sum = L.reduce((x, y) => x + y, 0), k = Math.min(1, (b - a) / sum); let t = a; return S.map((s, i) => { const r = [s, t]; t += L[i] * k; return r; }); };
  let side = 1;
  const runLines = (L, end, at = {}, o = {}) => L.forEach((l, k) => {
    const nx0 = L[k + 1], b = nx0 ? nx0.start - LEAD : end, t = l.start - LEAD, ss = K.lineSlots(l.id).filter((s) => PIC[s]), item = at[l.id] && at[l.id].icon === "loud" ? at[l.id] : null, card = !ss.length && item; let br = breakOf(l);
    if (!br && ss.length && b - l.end > 1.75) br = { n: 0, t: l.end + 0.3 }; /* a long breath: the crowd has the room */
    if (card) { const sp = l.tokens.map((x) => norm(x.w)), small = card.body && card.body.split(/\s+/).filter((w) => !sp.includes(norm(w))).length > card.body.split(/\s+/).length * 0.34 ? card.body : ""; add(t, "loud", { it: card, l, small, mark: 1 }); caps.push({ l, b, mode: "B" }); return; }
    if (!ss.length) { add(t, "rings", {}); caps.push({ l, b, mode: "C" }); return; }
    const lv = br ? [[br.t, b, 0]] : [], j = br ? ss.indexOf(br.n) : -1, plan = j > 0 && br.t - t > 0.5 * j ? [...share(ss.slice(0, j), t, br.t), ...share(ss.slice(j), br.t, b)] : share(ss, t, b);
    plan.forEach(([s, a], i) => add(i ? Math.max(a, plan[i - 1][1] + 0.4) : t, "pic", { slot: s, l, side: o.mid ? 0 : side, mid: o.mid ? 1 : 0, both: o.mid && !i && !k ? 1 : 0, soft: i > 0, lv, band: V ? 0 : 0 }));
    if (br) QUIET.push([br.t, b]); if (item && !V && !o.mid) SQ.filter((q) => q.l === l).forEach((q) => { q.card = item; q.cardT = t; q.cardB = br ? br.t : b; });
    caps.push({ l, card: item && !V && !o.mid, b: br ? Math.min(b, br.t + 0.32) : b, mode: o.mid ? "B" : side > 0 ? "L" : "R", ss, out: !!br, wide: PIC[ss[0]].width > PIC[ss[0]].height * 1.05 });
  });
  runLines(HK.lines, HK.end - 0.05); SQ[0].t = -2;
  if (!V) { side = -1; const fl = K.lineSlots(IT.lines[0].id).some((s) => PIC[s]); add(HK.end - 0.05, "name"); const rest = [...(fl ? IT.lines : IT.lines.slice(1)), ...WS.lines, ...PR.lines, ...BD.lines]; if (!fl) caps.push({ l: IT.lines[0], b: rest[0].start - LEAD, mode: "B" }); runLines(rest, SEC[0].S); }
  SEC.forEach((x) => { side = x.i % 2 ? -1 : 1; add(x.S, "chap", { i: x.i }); runLines(x.body, SEC[x.i + 1] ? SEC[x.i + 1].S : (RC || OU).lines[0].start - LEAD, x.at); });
  if (RC) runLines(RC.lines, OU.lines[0].start - LEAD, {}, { mid: 1 });
  const last = OU.lines[OU.lines.length - 1], begs = last.tokens.some((k) => /^(like|subscri|comment)/i.test(norm(k.w))), lastPic = K.lineSlots(last.id).some((s) => PIC[s]);
  side = SEC.length % 2 ? -1 : 1; let ctaAt = last.start - 0.2, ctaMode = "C";
  if (V && lastPic) { /* the clip keeps the screen while the last words are said; then the wave brings the end card */ ctaAt = (begs ? Math.max(last.start + 0.9, (last.tokens.find((k) => /^(like|subscri|comment)/i.test(norm(k.w))) || last.tokens[0]).s - 0.5) : last.end + 0.35); runLines(OU.lines, ctaAt); add(ctaAt, "rings", { end: 1 }); }
  else { runLines(OU.lines, total + 2); SQ[SQ.length - 1].end = 1; if (V) ctaAt = begs ? ctaAt : last.end + 0.2; else ctaMode = lastPic ? (side > 0 ? "L" : "R") : "C"; QUIET.splice(0, QUIET.length, ...QUIET.filter(([a]) => a < last.start - 0.5)); SQ.forEach((q) => { if (q.l === last) q.lv = []; }); }
  const lc = caps[caps.length - 1]; if (!(V && lastPic)) { lc.b = total + 1; lc.out = false; } lc.last = !(V && lastPic) ? 1 : 0;

  const RUN = []; SQ.sort((a, b) => a.t - b.t);
  SQ.forEach((q) => { const p = RUN[RUN.length - 1]; if (p && p.kind === q.kind) { if (q.kind === "loud" && p.it === q.it) return; if (q.kind === "rings") { p.end ||= q.end; return; } if (q.slot && p.slot === q.slot) { if (q.lv !== p.lv) { p.lv = p.lv.map((x) => [x[0], x[1], 1]); p.lv.push(...q.lv); } return; } } RUN.push(q); });
  /* a clip that runs out: the next picture comes a little earlier, if it has the length */
  RUN.forEach((q, k) => { const n = RUN[k + 1]; if (!n || !q.slot || !K.isClip(q.slot)) return; const e = Math.max(0, q.t) + lenOf(q.slot) - 0.12; if (e < n.t) { const nn = RUN[k + 2], room = n.slot ? (K.isClip(n.slot) ? lenOf(n.slot) - ((nn ? nn.t : total) - n.t) - 0.3 : 2) : 0.5; n.t -= clamp(n.t - e, 0, Math.max(0, Math.min(room, 1.2))); } });
  RUN.forEach((q, k) => { q.pv = RUN[k - 1]; q.t1 = RUN[k + 1] ? RUN[k + 1].t : total + 3; q.tr = !q.pv ? "" : q.soft ? "soft" : "wave"; q.d = !q.pv ? 0 : Math.min(q.soft ? 0.2 : 0.55, (q.t1 - q.t) * 0.75); if (q.slot && V) q.band = bandOf(q.slot); });
  /* soft cuts: the band of the words stays where it is for the whole line */
  if (V) RUN.forEach((q) => { if (q.slot) q.band = Math.max(...RUN.filter((r) => r.slot && r.l === q.l).map((r) => bandOf(r.slot))); });
  RUN.forEach((q, k) => { const n = RUN[k + 1]; q.wash = (RUN.slice(k).find((r) => r.slot) || {}).slot; if (q.kind === "pic") K.useClip(q.slot, Math.max(q.t, 0), Math.min(total + 1, q.t1 + (n ? n.d : 0) + 0.02), true); if (k && !q.soft) cue(q.t, "whoosh", q.kind === "chap" ? 0.16 : 0.06); });
  window.__clips = RUN.filter((q) => q.slot).map((q) => ({ slot: q.slot, t: +Math.max(0, q.t).toFixed(2), end: +q.t1.toFixed(2), have: +lenOf(q.slot).toFixed(2), live: q.lv, side: q.side }));
  measure();

  const page = (c, t, q) => { if (q.slot) return shot(c, t, q); SCENES[q.kind](c, t, q); };
  /** the front of the wave: a bright ring with echoes behind it */
  function wave(c, t, x, y, R, a) { turn(t); bandsAt(t); for (let j = 0; j < NB; j++) WB[j] = WB[j] * 0.7 + 0.12 * WT[j]; c.save(); c.globalCompositeOperation = "lighter"; [[0, 5, 1, "255,243,238"], [0, 24, 0.22, "255,70,50"], [-44, 3.2, 0.6, "255,106,61"], [-96, 2.2, 0.42, "255,43,61"], [-160, 1.6, 0.28, "255,106,61"]].forEach(([d, w, k, col]) => { if (R + d < 8) return; loop(c, x, y, R + d, 26); c.strokeStyle = `rgba(${col},${a * k})`; c.lineWidth = w; c.stroke(); }); c.restore(); }
  function frame(t) {
    let k = RUN.length - 1; while (k > 0 && RUN[k].t > t) k--; const q = RUN[k], p = q.d ? clamp((t - q.t) / q.d, 0, 1) : 1;
    if (p >= 1) return page(cx, t, q); if (q.tr === "soft") return shot(cx, t, q, q.pv, p);
    const [x, y] = heart(q.pv, q.t), far = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) + 150, R = far * (0.42 * p + 0.58 * p * p); page(cx, t, q.pv); nx.setTransform(1, 0, 0, 1, 0, 0); nx.globalAlpha = 1; nx.globalCompositeOperation = "source-over"; page(nx, t, q);
    nx.globalCompositeOperation = "destination-in"; const G = nx.createRadialGradient(x, y, Math.max(0, R - 110), x, y, R + 6); G.addColorStop(0, "#000"); G.addColorStop(0.5, "rgba(0,0,0,.6)"); G.addColorStop(1, "rgba(0,0,0,0)"); nx.fillStyle = G; nx.fillRect(0, 0, W, H); nx.globalCompositeOperation = "source-over"; cx.drawImage(NX, 0, 0); wave(cx, t, x, y, R, Math.min(1, p * 6) * (1 - sm(p, 0.6, 1)));
  }

  /* ================= words ================= */
  const vis = (el, a, b) => { set(el, { visibility: "hidden" }, 0); set(el, { visibility: "visible" }, Math.max(0, a)); set(el, { visibility: "hidden" }, b); };
  const fits = [];
  /** the lines are chosen once, before anything moves: the breaks that let the words stand largest; a new sentence does not start at the end of a line */
  function setLines(tx, o) {
    const sp = [...tx.querySelectorAll(".cw")], n = sp.length, LH = 0.94; ms.font = `900 100px ${BIG}`; const w = sp.map((e) => ms.measureText(up(e.textContent)).width - e.textContent.length), gap = ms.measureText(" ").width + 3, ends = sp.map((e) => /[.!?]["”]?$/.test(e.textContent));
    const wid = (i, j) => { let x = (j - i) * gap; for (let k = i; k <= j; k++) x += w[k]; return x; }, bad = (i, j) => (j < n - 1 && j > i && ends[j - 1] && !ends[j] ? 1 : 0), row1 = (i, j) => ({ m: wid(i, j), b: bad(i, j) }), lim = (100 * o.maxW) / o.max, score = (x) => Math.max(x.m, lim) * (1 + 0.2 * x.b) + x.m * 0.02; let best = null;
    for (let L = 1, row = Array.from({ length: n }, (_, j) => ({ ...row1(0, j), br: [] })); L <= Math.min(n, 8); L++) {
      if (L > 1) row = row.map((_, j) => { let m = { m: 1e9, b: 0, br: [] }; for (let i = L - 1; i <= j; i++) { const q = row[i - 1], x = row1(i, j), y = { m: Math.max(q.m, x.m), b: q.b + x.b, br: [...q.br, i] }; if (score(y) < score(m) - 0.01) m = y; } return m; });
      const e = row[n - 1], real = Math.max(...[0, ...e.br].map((i, k) => wid(i, (e.br[k] ?? n) - 1))), z = Math.min(o.max, (100 * o.maxW) / real, o.maxH / (L * LH)); if (!best || z * (1 - 0.1 * e.b) > best.v * 1.03) best = { z, v: z * (1 - 0.1 * e.b), br: e.br };
    }
    best.br.forEach((i) => { const g = sp[i].previousSibling; if (g && g.nodeType === 3) g.replaceWith(document.createElement("br")); });
    tx.style.fontSize = best.z + "px"; const k = Math.min(1, o.maxW / tx.offsetWidth, o.maxH / tx.offsetHeight); if (k < 1) tx.style.fontSize = best.z * k + "px";
  }
  caps.forEach(({ l, b, mode, ss, out, wide, card, last: lst }) => {
    const el = h("div", `cap c${V ? (ss ? "V" : mode === "C" ? "C" : "B") : mode}${lst ? " lst" : ""}${wide ? " wd" : ""}${card ? " kd" : ""}`, txt), tx = h("div", "cap-t", el), a = l.start - 0.12, max = {};
    if (V && ss) { const top = Math.max(...ss.map(bandOf)); el.style.top = top + "px"; el.style.height = 1625 - top + "px"; Object.assign(max, { min: 60, max: 124, maxW: 950, maxH: 1625 - top }); }
    else if (V) Object.assign(max, mode === "C" ? { min: 70, max: lst ? 150 : 200, maxW: 950, maxH: lst ? 560 : 900 } : { min: 60, max: 110, maxW: 950, maxH: 330 });
    else Object.assign(max, mode === "B" ? { min: 50, max: 84, maxW: 1420, maxH: 172 } : mode === "C" ? { min: 70, max: lst ? 128 : 210, maxW: 1560, maxH: lst ? 280 : 640 } : { min: 62, max: lst ? 128 : card ? 120 : 172, maxW: wide ? 740 : 850, maxH: lst ? 440 : card ? 400 : 640 });
    tokens(tx, l, "cw").forEach((sp, k) => { const tk = l.tokens[k], s = Math.max(tk.s - 0.05, a); anim(sp, [{ opacity: 0, scale: tk.em ? 1.5 : 1.28, translate: "0 14px" }, { opacity: 1, offset: 0.45 }, { opacity: 1, scale: 1, translate: "0 0" }], s, tk.em ? 0.26 : 0.17, { ease: "out" }); });
    vis(el, a, b + 0.02); if (b < total) { const to = out && !V && mode !== "B" ? (mode === "L" ? "-420px 0" : "420px 0") : out ? "0 90px" : "0 0"; anim(tx, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: to }], b - (out ? 0.36 : 0.16), out ? 0.36 : 0.16, { ease: out ? "in" : "linear", fill: "forwards" }); } fits.push([tx, max]);
  });
  /* the channel, small, on the side of the words; in 9:16 only where it is not on a clip */
  const sideOf = (q) => (q.slot && q.side < 0 ? "R" : "L"), IDS = V ? ["L"] : ["L", "R"];
  IDS.forEach((s) => { const el = h("div", `lr-id i${s}`, stage, `<i></i><b>${esc(B.channel)}</b>`); let was = null; RUN.forEach((q) => { const on = q.kind !== "name" && !(V && q.slot && restV(q.slot).h > 1600) && (V || sideOf(q) === s), a = Math.max(0, q.t); if (was === null) set(el, { opacity: on ? 1 : 0 }, 0); else if (on !== was) anim(el, [{ opacity: on ? 0 : 1 }, { opacity: on ? 1 : 0 }], on ? a + 0.3 : a - 0.05, on ? 0.3 : 0.16, { ease: "linear", fill: "forwards" }); was = on; }); });
  /* the place, only when the script gives one: small, off the picture */
  const LC = []; RUN.forEach((q) => { const m = q.slot && metaOf(q.slot); if (!m) return; const p = LC[LC.length - 1], a = Math.max(0, q.t) + 0.35; if (p && p.m === m && p.q.side === q.side && a - p.b < 0.8) p.b = q.t1; else LC.push({ m, a, b: q.t1, q }); });
  LC.forEach((x) => { const el = h("div", `loc${V ? (restV(x.q.slot).h > 1600 ? " full" : "") : x.q.mid ? " sM" : x.q.side > 0 ? " sL" : " sR"}`, txt, `<i></i><b>${esc(x.m)}</b>`); if (x.b - x.a < 0.5) return el.remove(); vis(el, x.a, x.b); anim(el, [{ opacity: 0 }, { opacity: 1 }], x.a, 0.25, { ease: "linear" }); });

  /* ================= like, subscribe ================= */
  const n0 = E.cues.length, ctaW = h("div", `lr-cta q${ctaMode}`, stage), cta = K.cta(ctaW); if (!begs) E.cues.splice(n0);
  if (B.ending === "open") ctaW.style.display = "none"; /* a Short that ends on its question has no buttons */
  vis(ctaW, ctaAt + 0.25, total + 1); anim(ctaW, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], ctaAt + 0.25, 0.4, { ease: "out" });
  if (V && lastPic) { const e = h("div", "lr-end", txt, esc(B.channel)); vis(e, ctaAt + 0.1, total + 1); anim(e, [{ opacity: 0, scale: 1.12 }, { opacity: 1, scale: 1 }], ctaAt + 0.15, 0.4, { ease: "out" }); }

  /* ================= Pip: always the original, small, in the lower corner on the side of the words; he steps out while the crowd is heard ================= */
  const host = K.mascot(stage, { size: 300 }); host.el.classList.add("lr-host");
  const HZ = V ? 0.46 : 0.5, HY = V ? 1716 : 962, hx = (q) => (V ? 940 : q.slot && q.side > 0 ? 128 : W - 128), EV = [], hiQ = QUIET.map(([a, b]) => [a - 0.05, b + 0.1]);
  const g0 = V ? -9 : HK.end - 0.05, g1 = V ? -9 : (RUN.find((q) => q.t > g0 + 0.01) || { t: 0 }).t, stateAt = (t) => { const q = RUN.filter((r) => r.t <= t + 0.001).pop() || RUN[0]; if (t >= g0 && t < g1) return t < IT.start - 0.1 ? null : [W / 2, 700, 0.86]; if (q.kind === "chap" || hiQ.some(([a, b]) => t >= a && t < b)) return null; return [hx(q), HY, HZ]; };
  [...new Set([0, g0, g1, V ? 0 : IT.start - 0.1, ...RUN.map((q) => q.t), ...hiQ.flat()])].filter((t) => t >= 0 && t < total).sort((a, b) => a - b).forEach((t) => { const s = stateAt(t), p = EV[EV.length - 1]; if (!p || String(p.s) !== String(s)) EV.push({ t, s }); });
  let cur = null; EV.forEach((e, i) => { if (cur && !e.s && EV[i + 1] && EV[i + 1].t - e.t < 0.4) return; if (!i) { cur = e.s; host.place(-0.02, 0.001, ...(e.s || [hx(RUN[0]), HY, 0.001])); return; } if (cur) host.place(e.t - 0.02, 0.2, cur[0], cur[1], 0.001); if (e.s) { host.place(e.t + 0.22, 0.001, e.s[0], e.s[1], 0.001); host.place(e.t + 0.25, 0.42, ...e.s, "springSoft"); } cur = e.s; });
  if (!V) host.hop(IT.lines[0].start + 0.6); host.react(last.start + 0.4, "love", { hold: 1.6 });

  await K.ready(); await E.frame();
  fits.forEach(([el, o]) => setLines(el, o));
  hook((t) => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.globalCompositeOperation = "source-over"; frame(t); });
  if (begs) K.ctaBursts(cta, ctaW);
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
