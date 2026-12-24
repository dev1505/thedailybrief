/* Fanlight: a night sky full of phone lights. Footage always fills the whole screen and nothing is drawn on it while the crowd is heard;
   the lights live in between: they carry one picture into the next, spell the titles, fill a cinema seat by seat and end as a heart.
   A line with [sound b7 @word 1 +0.5] and a [pause] is a "moment": of [12,7] the first picture belongs to the words, the rest to the moment
   (one picture simply plays on). Words in an image label: (at: Dubai; Video: who) · (note: …) · (y: 0.2>0.4) the crop glides down the
   picture · (in: heart) it opens inside a heart. Script items ("> title | small line | scene"): reply (chat bubbles) · hall (a hundred
   seats, one light for each percent) · quote · love (words made of light). A recap line without a picture is shown as love, too.
   One engine for 16:9 and 9:16 (V). Every frame is a pure function of t. */
(async () => {
  const { anim, set, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, total, h, esc, tr, tokens, IMG } = K;
  const V = !!K.VERTICAL, W = V ? 1080 : 1920, H = V ? 1920 : 1080, TAU = Math.PI * 2;
  const stage = K.$("#stage");
  document.body.classList.add(V ? "fl-v" : "fl-h");
  const SERIES = V ? "" : ((B.intro || [])[0] && T("intro").lines[0].tokens.filter((k) => k.em).map((k) => k.w).join(" ").replace(/[.!]$/, "")) || B.series || "", INK = "#fff6ea", GOLD = "#ffc27a", ROSE = "#ff7f98", TITLE = "Yeseva", BODY = "Sora";
  const smooth = (p) => p * p * (3 - 2 * p), sm = (t, a, b) => smooth(clamp((t - a) / (b - a), 0, 1));
  await Promise.all([`400 90px ${TITLE}`, `700 60px ${BODY}`, `600 40px ${BODY}`, `800 40px ${BODY}`].map((f) => document.fonts.load(f, "Aa8%“").catch(() => null)));

  /* ================= time plan ================= */
  const HK = T("hook"), OU = T("outro"), [IT, WS, PR, BD, RC] = ["intro", "workspace", "prep", "board", "recap"].map((k) => (V ? null : T(k)));
  const SEC = B.sections.map((s, i) => {
    const b = T(`sec-${i}`), tl = b.lines.find((l) => s.title && l.id === s.title.id) || b.lines[0], at = {};
    ((s.visual && s.visual.items) || []).forEach((it, k) => { const l = (s.lines || []).find((q) => q.cue === "watch-" + k); if (l) at[l.id] = it; });
    return { i, b, tl, body: b.lines.filter((l) => l !== tl), at, S: Math.max(b.start - 0.1, tl.start - 0.85), E: b.end };
  });
  const SND = {};
  [B.hook, B.intro, B.workspace, B.prep, B.board, ...B.sections.map((s) => [s.title, ...(s.lines || [])]), B.takeaways, B.recap, B.outro].forEach((g) => (g || []).forEach((l) => { if (l && l.sounds) SND[l.id] = l.sounds; }));
  const off = (w, hh) => { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(hh); return [c, c.getContext("2d")]; };
  const cv = h("canvas", "fl-cv qa-skip", stage); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d"), txt = h("div", "fl-txt", stage);
  const idEl = h("div", "fl-id", stage, `<b>${esc(B.channel)}</b>`);

  /* ================= pictures ================= */
  const PIC = {}, META = {}, SOFT = {};
  await Promise.all(Object.keys(IMG).map((s) => new Promise((ok) => { const im = new Image(); im.onload = () => { PIC[s] = im; ok(); }; im.onerror = ok; im.src = IMG[s].src; })));
  const metaOf = (s) => (META[s] ||= (() => { const l = (B.images && B.images[s] && B.images[s].label) || "", g = (k) => { const m = new RegExp(`\\(${k}: ([^)]+)\\)`).exec(l); return m && m[1].trim(); }, at = g("at"), note = g("note"), y = (g("y") || "0.35").split(">").map(Number); return { at: at ? at.split(";").map((x) => x.trim()) : note ? ["", note] : null, y0: y[0], y1: y[1] ?? y[0], in: g("in") }; })());
  const cover = (c, im, fy = 0.35, z = 1, fx = 0.5) => { const k = Math.max(W / im.width, H / im.height) * z, iw = im.width * k, ih = im.height * k; c.drawImage(im, (W - iw) * fx, (H - ih) * fy, iw, ih); };
  const shadeOf = (stops, y0, y1) => { const [q, g] = off(4, H), G = g.createLinearGradient(0, y0, 0, y1); stops.forEach(([p, a]) => G.addColorStop(p, `rgba(9,6,24,${a})`)); g.fillStyle = G; g.fillRect(0, 0, 4, H); return q; };
  const LOW = V ? shadeOf([[0, 0], [0.45, 0.62], [1, 0.9]], 1060, 1920) : shadeOf([[0, 0], [0.55, 0.62], [1, 0.9]], 660, 1080), TOP = shadeOf([[0, 0.55], [1, 0]], 0, V ? 420 : 170);
  /** the whole screen, gliding; the soft shade under the words leaves with the words */
  function shot(c, t, q) {
    const s = q.slot, im = K.clipFrame(s, t) || PIC[s], m = metaOf(s), L = Math.max(2.4, q.t1 - q.t), p = clamp((t - q.t) / L, 0, 1.15); c.fillStyle = "#0b0820"; c.fillRect(0, 0, W, H); if (!im) return;
    const wide = im.width > im.height; if (V && wide) { c.drawImage(softOf(s), -W * 0.6, -60, W * 2.2, H + 120); c.save(); const z = 1.24 + 0.05 * p, w = W * z, hh = (w * im.height) / im.width; const [q2, g] = BAND; g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, 1100); g.drawImage(im, (W - w) / 2, (1100 - hh) / 2, w, hh); g.globalCompositeOperation = "destination-in"; const G = g.createLinearGradient(0, (1100 - hh) / 2, 0, (1100 + hh) / 2); G.addColorStop(0, "rgba(0,0,0,0)"); G.addColorStop(0.16, "#000"); G.addColorStop(0.84, "#000"); G.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = G; g.fillRect(0, 0, W, 1100); c.drawImage(q2, 0, 190); c.restore(); }
    else cover(c, im, V ? 0.5 : lerp(m.y0, m.y1, smooth(Math.min(1, p))), 1.02 + (q.k % 2 ? 0.055 * p : 0.055 * (1.15 - p)));
    c.drawImage(TOP, 0, 0, W, H); const a = q.live ? 1 - sm(t, q.t - 0.1, q.t + 0.4) : q.fade ? 1 - sm(t, q.fade, q.fade + 0.45) : 1; if (a > 0) { c.globalAlpha = a; c.drawImage(LOW, 0, 0, W, H); c.globalAlpha = 1; }
  }
  const BAND = off(W, 1100);
  const softOf = (s) => (SOFT[s] ||= (() => { const im = PIC[s], [q, g] = off(240, (240 * H) / W), m = metaOf(s), k = Math.max(q.width / im.width, q.height / im.height) * 1.06, iw = im.width * k, ih = im.height * k; g.filter = "blur(7px)"; g.drawImage(im, (q.width - iw) / 2, (q.height - ih) * m.y0, iw, ih); return q; })());

  /* ================= light ================= */
  const spriteOf = (r, g, b) => { const [q, c] = off(64, 64), G = c.createRadialGradient(32, 32, 0, 32, 32, 32); G.addColorStop(0, "rgba(255,255,255,1)"); G.addColorStop(0.16, `rgba(${r},${g},${b},.95)`); G.addColorStop(0.42, `rgba(${r},${g},${b},.28)`); G.addColorStop(1, `rgba(${r},${g},${b},0)`); c.fillStyle = G; c.fillRect(0, 0, 64, 64); return q; };
  const SPR = [spriteOf(255, 214, 160), spriteOf(255, 238, 214), spriteOf(255, 150, 170), spriteOf(196, 205, 255)];
  const DISC = (() => { const [q, c] = off(256, 256), G = c.createRadialGradient(128, 128, 0, 128, 128, 128); G.addColorStop(0, "#fff"); G.addColorStop(0.74, "#fff"); G.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = G; c.fillRect(0, 0, 256, 256); return q; })();
  const dot = (c, k, x, y, r, a) => { if (a > 0.01) { c.globalAlpha = Math.min(1, a); c.drawImage(SPR[k], x - r, y - r, 2 * r, 2 * r); } };
  const glow = (c, x, y, r, col, a) => { if (a <= 0) return; const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(0.45, `rgba(${col},${a * 0.32})`); q.addColorStop(1, `rgba(${col},0)`); c.fillStyle = q; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
  const HOR = V ? 1060 : 610;
  const SEA = (() => { const r = rand(17), L = []; for (let i = 0; i < (V ? 620 : 860); i++) { const d = Math.pow(r(), 1.7); L.push({ d, x: (r() - 0.5) * 1.25, y: HOR + d * (H - HOR) * 1.04 + (r() - 0.5) * 14, z: 5 + d * 34, w: 0.7 + r() * 1.5, p: r() * TAU, k: r() < 0.62 ? 0 : r() < 0.6 ? 1 : r() < 0.7 ? 2 : 3, a: 0.45 + 0.55 * r() }); } return L.sort((a, b) => a.d - b.d); })();
  const seaAt = (e, t) => [W / 2 + e.x * W * (0.86 + 0.3 * e.d) + Math.sin(t * e.w + e.p) * (4 + 26 * e.d), e.y + Math.sin(t * e.w * 1.3 + e.p * 2) * (2 + 9 * e.d)];
  const ARMS = (() => { const r = rand(5); return Array.from({ length: V ? 8 : 15 }, (_, i) => ({ x: (i + 0.5 + (r() - 0.5) * 0.7) / (V ? 8 : 15), y: 0.8 + r() * 0.11, s: 0.85 + r() * 0.5, p: r() * TAU, b: (r() - 0.5) * 120 })); })();
  /** thousands of phones held up at night */
  function sea(c, t, o = {}) {
    const G = c.createLinearGradient(0, 0, 0, H); G.addColorStop(0, "#080618"); G.addColorStop(HOR / H, "#2a1a4a"); G.addColorStop(Math.min(1, HOR / H + 0.1), "#1b1036"); G.addColorStop(1, "#0a0719"); c.fillStyle = G; c.fillRect(0, 0, W, H);
    glow(c, W * (0.5 + 0.12 * Math.sin(t * 0.2)), HOR + 10, W * 0.62, "255,130,120", 0.32); glow(c, W / 2, HOR + 30, W * 0.34, "255,196,130", 0.3);
    c.save(); c.globalCompositeOperation = "lighter"; const a = o.a ?? 1; for (const e of SEA) { const [x, y] = seaAt(e, t); dot(c, e.k, x, y, e.z * (V ? 1.15 : 1), a * e.a * (0.7 + 0.3 * Math.sin(t * 2.1 * e.w + e.p))); } c.restore();
    if (o.arms !== 0) { c.save(); c.lineCap = "round"; for (const e of ARMS) { const s = 118 * e.s * (V ? 1.1 : 1), sw = Math.sin(t * 1.25 + e.p) * 26, x = e.x * W + sw, y = e.y * H + Math.sin(t * 1.9 + e.p) * 8; c.strokeStyle = "#070412"; c.lineWidth = s * 0.34; c.beginPath(); c.moveTo(e.x * W + e.b, H + 40); c.quadraticCurveTo(e.x * W + e.b * 0.6, y + s * 1.6, x, y + s * 0.62); c.stroke(); c.save(); c.translate(x, y); c.rotate(sw * 0.004 + e.b * 0.0012); c.fillStyle = "#070412"; c.beginPath(); c.roundRect(-s * 0.32, -s * 0.6, s * 0.64, s * 1.18, s * 0.1); c.fill(); c.globalCompositeOperation = "lighter"; dot(c, 1, -s * 0.16, -s * 0.42, s * 0.62, 0.8); dot(c, 0, -s * 0.16, -s * 0.42, s * 1.5, 0.22); c.restore(); } c.restore(); }
    c.globalAlpha = o.low ?? 0.85; c.drawImage(LOW, 0, 0, W, H); c.globalAlpha = 1;
  }
  /** words made of light: { P: points, L: lines } laid out once */
  const [, ms] = off(4, 4), WL = {};
  const wrapTo = (words, n) => { const L = Array.from({ length: n }, () => ""), tot = words.join(" ").length; let k = 0; words.forEach((w) => { if (L[k] && L[k].length + w.length / 2 > tot / n && k < n - 1) k++; L[k] = (L[k] + " " + w).trim(); }); return L; };
  function wordsOf(key, L, z0, maxW, n = V ? 760 : 1050) {
    if (WL[key]) return WL[key]; ms.font = `400 100px ${TITLE}`; const z = Math.min(z0, ...L.map((l) => (maxW / ms.measureText(l).width) * 100)), lh = z * 1.12, w = maxW + 80, hh = lh * L.length + z * 0.4, [q, g] = off(w, hh); g.font = `400 ${z}px ${TITLE}`; g.textAlign = "center"; g.fillStyle = "#fff"; L.forEach((l, i) => g.fillText(l, w / 2, z * 0.98 + i * lh));
    const D = g.getImageData(0, 0, q.width, q.height).data, C = []; for (let y = 2; y < q.height; y += 5) for (let x = 2; x < q.width; x += 5) if (D[(y * q.width + x) * 4 + 3] > 140) C.push([x - w / 2, y - hh / 2]); const r = rand(key.length * 7 + 3), P = []; for (let i = 0; i < Math.min(n, C.length); i++) { const e = C[Math.floor(r() * C.length)]; P.push({ x: e[0], y: e[1], e: SEA[Math.floor(r() * SEA.length)], d: r(), k: r() < 0.7 ? 1 : r() < 0.5 ? 0 : 2, z: 5 + r() * 6, p: r() * TAU }); }
    return (WL[key] = { L, z, lh, w, h: hh, P });
  }
  /** the lights leave the crowd, fly up and settle into letters; then the letters themselves shine. u = seconds since the start */
  function spell(c, t, m, x, y, u, o = {}) {
    if (u <= 0) return; const D = o.d ?? 0.95, solid = sm(u, D * 0.55, D * 1.02), sc = 1 + 0.012 * u;
    c.save(); c.globalCompositeOperation = "lighter"; for (const p of m.P) { const q = easeInOut(clamp((u - p.d * D * 0.45) / (D * 0.55), 0, 1)); if (q <= 0) continue; const [sx, sy] = seaAt(p.e, t), bx = x + p.x * sc, by = y + p.y * sc, a = (1 - 0.72 * solid) * (0.6 + 0.4 * Math.sin(t * 5 + p.p)), cv0 = Math.sin(Math.PI * q) * 90 * (p.d - 0.5); dot(c, p.k, lerp(sx, bx, q) + cv0, lerp(sy, by, q) - Math.abs(cv0) * 0.4, p.z * (1.5 - 0.5 * q), a); } c.restore();
    if (solid > 0) { c.save(); c.globalAlpha = solid; c.translate(x, y); c.scale(sc, sc); c.font = `400 ${m.z}px ${TITLE}`; c.textAlign = "center"; c.shadowColor = "rgba(255,170,110,.75)"; c.shadowBlur = 34; m.L.forEach((l, i) => { const Y = -m.h / 2 + m.z * 0.98 + i * m.lh, G = c.createLinearGradient(0, Y - m.z * 0.75, 0, Y + m.z * 0.1); G.addColorStop(0, "#fffaf0"); G.addColorStop(1, o.rose ? "#ffb3bd" : "#ffd59b"); c.fillStyle = G; c.fillText(l, 0, Y); }); c.restore(); }
  }
  const say = (c, s, x, y, z, o = {}) => { const a = o.a ?? 1; if (a <= 0) return; c.save(); c.globalAlpha *= a; c.textAlign = o.al || "center"; c.font = `${o.w || 600} ${z}px ${o.f || BODY}`; const w = c.measureText(s).width; if (o.max && w > o.max) c.font = `${o.w || 600} ${(z * o.max) / w}px ${o.f || BODY}`; c.shadowColor = "rgba(8,5,22,.9)"; c.shadowBlur = 14; c.fillStyle = o.col || INK; c.fillText(s, x, y); c.restore(); };
  /* a heart, as an outline of points and as a soft mask */
  const heartXY = (a) => [Math.pow(Math.sin(a), 3), -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16];
  const heartPath = (c, x, y, s) => { c.beginPath(); for (let i = 0; i <= 80; i++) { const [a, b] = heartXY((i / 80) * TAU); i ? c.lineTo(x + a * s, y + b * s) : c.moveTo(x + a * s, y + b * s); } c.closePath(); };
  const HMASK = (() => { const [q, c] = off(512, 512); c.filter = "blur(9px)"; c.fillStyle = "#fff"; heartPath(c, 256, 250, 205); c.fill(); return q; })();
  const HRT = (() => { const r = rand(41); return Array.from({ length: V ? 560 : 760 }, (_, i) => { const a = r() * TAU, [x, y] = heartXY(a), f = i % 5 ? 1 + (r() - 0.5) * 0.09 : Math.sqrt(r()) * 0.94; return { x: x * f, y: y * f, inn: i % 5 === 0, e: SEA[Math.floor(r() * SEA.length)], d: r(), k: r() < 0.55 ? 2 : r() < 0.6 ? 0 : 1, z: 6 + r() * 11, p: r() * TAU }; }); })();
  function heart(c, t, x, y, s, u, a = 1, box = null) { /* box: half width and half height of the words in it; the line of lights makes room for them */
    if (u <= 0) return; const beat = 1 + 0.035 * Math.pow(Math.max(0, Math.sin(t * 3.6)), 6) + 0.02 * Math.pow(Math.max(0, Math.sin(t * 3.6 - 0.7)), 8), S = s * beat; c.save(); c.globalCompositeOperation = "lighter"; glow(c, x, y, s * 1.7, "255,96,120", 0.22 * sm(u, 0.4, 1.4) * a); for (const p of HRT) { const q = easeInOut(clamp((u - p.d * 0.6) / 0.95, 0, 1)); if (q <= 0) continue; const [sx, sy] = seaAt(p.e, t), bend = Math.sin(Math.PI * q) * 150 * (p.d - 0.5); const hx = lerp(sx, x + p.x * S, q) + bend, hy = lerp(sy, y + p.y * S, q), clr = box ? 1 - 0.93 * (1 - sm(Math.abs(hx - x), box[0], box[0] + 70)) * (1 - sm(Math.abs(hy - box[2]), box[1], box[1] + 60)) : 1; dot(c, p.k, hx, hy, p.z * (p.inn ? 0.8 : 1.15), clr * a * (p.inn ? 0.42 : 0.9) * (0.65 + 0.35 * Math.sin(t * 3 + p.p))); } c.restore();
  }

  /* ================= scenes ================= */
  const cur = (t, q) => { let k = 0; while (k + 1 < q.marks.length && t >= q.marks[k + 1].l.start - 0.1) k++; return k; };
  const startOf = (q, k) => (k ? q.marks[k].l.start - 0.1 : q.t + 0.3);
  const lines = (s, z, max, f) => { ms.font = `600 ${z}px ${f || BODY}`; const L = [""]; s.split(" ").forEach((w) => { const n = (L[L.length - 1] + " " + w).trim(); if (ms.measureText(n).width > max && L[L.length - 1]) L.push(w); else L[L.length - 1] = n; }); return L; };
  const halves = (s) => (s.includes("/") ? s.split("/").map((x) => x.trim()) : V ? wrapTo(s.split(" "), 3) : wrapTo(s.split(" "), 2));
  const SKY = [["#2b2350", "#d9797a", "#ffc790"], ["#2c4f8f", "#7fa6d8", "#ffe2b0"], ["#2a1a55", "#a8466f", "#ff9a5e"], ["#070518", "#1d1444", "#3c2a6e"]];
  const mix = (a, b, p) => { const f = (s, i) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16); return `rgb(${[0, 1, 2].map((i) => Math.round(lerp(f(a, i), f(b, i), p))).join(",")})`; };
  const SEAT = (() => { const r = rand(77), o = Array.from({ length: 100 }, (_, i) => i); for (let i = 99; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } const rank = []; o.forEach((s, i) => (rank[s] = i)); return rank; })();
  const SCENES = {
    lights(c, t) { sea(c, t); },
    chap(c, t, q) { const x = SEC[q.i], u = t - q.t, s = q.nx; if (s) { const z = 1.12 - 0.012 * u; c.drawImage(softOf(s), (W - W * z) / 2, (H - H * z) / 2, W * z, H * z); c.fillStyle = "rgba(14,8,34,.62)"; c.fillRect(0, 0, W, H); } else sea(c, t, { arms: 0 });
      c.save(); c.globalCompositeOperation = "lighter"; for (let i = 0; i < SEA.length; i += 2) { const e = SEA[i], [a, b] = seaAt(e, t); if (e.d > 0.12) dot(c, e.k, a, b + 120, e.z * 1.2, 0.5 * e.a); } c.restore();
      const w = x.tl.tokens.map((k) => k.w.replace(/[.]$/, "").replace(/^"/, "“").replace(/"$/, "”")), m = wordsOf("c" + q.i, w.join(" ").length > (V ? 11 : 17) ? wrapTo(w, V && w.join(" ").length > 20 ? 3 : 2) : [w.join(" ")], V ? 190 : 210, V ? 940 : 1560); spell(c, t, m, W / 2, V ? 820 : 510, u - 0.05); },
    name(c, t, q) { const u = t - q.t; sea(c, t); spell(c, t, wordsOf("n", V ? wrapTo(B.channel.split(" "), 2) : [B.channel], 230, W * 0.86), W / 2, V ? 620 : 290, u - 0.02, { d: 0.85 }); say(c, SERIES, W / 2, V ? 860 : 482, 82, { f: TITLE, w: 400, col: "#ffb9c3", a: sm(u, 0.9, 1.35) }); },
    /** a chat: what the fans wrote, three dots, and his answer */
    reply(c, t, q) {
      sea(c, t, { arms: 0, a: 0.8 }); c.fillStyle = "rgba(10,6,26,.34)"; c.fillRect(0, 0, W, H); const k = cur(t, q), z = V ? 66 : 74, mw = V ? 760 : 1120; let y = V ? 330 : 135;
      const bub = (m, i, a) => { if (!m || t < a) return; const me = i % 2 === 1, L = lines(m.it.title, z, mw), hh = L.length * z * 1.24 + 74, w = Math.max(...L.map((l) => ms.measureText(l).width)) + 104, p = sm(t, a, a + 0.42), dots = me ? 1 - sm(t, a + 0.75, a + 0.95) : 0, x = me ? W - (V ? 70 : 210) - w : V ? 70 : 210, Y = y + (1 - p) * 90;
        c.save(); c.globalAlpha = p; say(c, m.it.body, me ? x + w - 8 : x + 8, Y + 34, V ? 42 : 36, { al: me ? "right" : "left", w: 800, col: me ? GOLD : "#cfc8ee" }); const by = Y + 56, ww = lerp(w, 210, dots), xx = me ? x + w - ww : x, bh = lerp(hh, 124, dots); c.shadowColor = "rgba(5,2,16,.6)"; c.shadowBlur = 40; c.shadowOffsetY = 14; const G = c.createLinearGradient(xx, by, xx + ww, by + bh); if (me) { G.addColorStop(0, "#ff8c7a"); G.addColorStop(1, "#ffc27a"); } else { G.addColorStop(0, "#3b2f6b"); G.addColorStop(1, "#4a3a80"); } c.fillStyle = G; c.beginPath(); c.roundRect(xx, by, ww, bh, me ? [46, 46, 12, 46] : [46, 46, 46, 12]); c.fill(); c.shadowBlur = 0; c.shadowOffsetY = 0;
        if (dots > 0) for (let d = 0; d < 3; d++) { c.globalAlpha = p * dots; c.fillStyle = "#45142a"; c.beginPath(); c.arc(xx + 60 + d * 45, by + 62 - 14 * Math.max(0, Math.sin(t * 9 - d * 0.9)), 13, 0, TAU); c.fill(); }
        c.globalAlpha = p * (1 - dots); c.font = `600 ${z}px ${BODY}`; c.fillStyle = me ? "#3a0f22" : INK; L.forEach((l, j) => c.fillText(l, xx + 52, by + 37 + z * 0.98 + j * z * 1.24)); c.restore(); y += hh + (V ? 130 : 110); };
      bub(q.marks[0], 0, startOf(q, 0)); if (k > 0) bub(q.marks[1], 1, startOf(q, 1)); },
    /** a cinema of a hundred seats: one phone light for every percent; the sky over it moves from morning to night */
    hall(c, t, q) {
      const k = cur(t, q), m = q.marks[k], a = startOf(q, k), sp = k ? sm(t, a, a + 0.9) : 1, S0 = SKY[Math.max(0, k - 1) % 4], S1 = SKY[k % 4], num = (x) => parseFloat(x) || 0, to = num(m.it.title), fr = k ? num(q.marks[k - 1].it.title) : 0, v = lerp(fr, to, easeOut(prog(t, a + 0.1, a + 1.25)));
      const G = c.createLinearGradient(0, 0, 0, H * 0.62); [0, 0.62, 1].forEach((p, i) => G.addColorStop(p, mix(S0[i], S1[i], sp))); c.fillStyle = G; c.fillRect(0, 0, W, H); if (k === 3 || k === 2) { c.save(); c.globalCompositeOperation = "lighter"; for (let i = 0; i < 60; i++) { const e = SEA[i * 7]; dot(c, 1, (e.x / 1.25 + 0.5) * W, ((e.p / TAU) * H) / 2.6, 5 + e.w * 3, (k === 3 ? sp : 0.25 * sp) * e.a); } c.restore(); }
      const arc = (k - 1 + sp) / 3, sx = W * (0.12 + 0.76 * Math.max(0, arc)), sy = (V ? 520 : 330) - Math.sin(Math.PI * (0.12 + 0.76 * Math.max(0, arc))) * (V ? 270 : 210), night = k === 3 ? sp : 0; c.save(); c.globalCompositeOperation = "lighter"; glow(c, sx, sy, 230, "255,214,150", 0.7 * (1 - night) + 0.35 * night); c.restore(); c.fillStyle = mix("#fff1c9", "#e6e8ff", night); c.beginPath(); c.arc(sx, sy, 44, 0, TAU); c.fill();
      const f0 = V ? 720 : 372, F = c.createLinearGradient(0, f0 - 60, 0, f0 + 160); F.addColorStop(0, "rgba(16,9,38,0)"); F.addColorStop(1, "rgba(16,9,38,.96)"); c.fillStyle = F; c.fillRect(0, f0 - 60, W, H - f0 + 60);
      const s = `${Math.round(v)}%`; c.save(); c.shadowColor = "rgba(20,8,40,.55)"; c.shadowBlur = 30; say(c, s, W / 2, V ? 440 : 262, V ? 300 : 236, { f: TITLE, w: 400 }); c.restore(); say(c, m.it.body, W / 2, V ? 550 : 338, V ? 74 : 60, { w: 800, col: "#fff1d6", a: sm(t, a, a + 0.35) });
      const C = V ? 10 : 20, R = 100 / C; for (let r = 0; r < R; r++) { const d = r / (R - 1), w = lerp(V ? 700 : 1240, V ? 980 : 1660, d), y = lerp(V ? 700 : 452, V ? 1190 : 792, d), z = lerp(V ? 46 : 46, V ? 74 : 68, d); for (let i = 0; i < C; i++) { const u = i / (C - 1) - 0.5, X = W / 2 + u * w, Y = y + u * u * 50, rk = SEAT[r * C + i], on = clamp(v - rk, 0, 1), fresh = rk >= fr && v < to ? on * 0.6 : 0;
        c.fillStyle = on ? mix("#33265c", "#a33a54", on) : "#33265c"; c.beginPath(); c.roundRect(X - z / 2, Y - z * 0.42, z, z * 0.86, [z * 0.26, z * 0.26, z * 0.12, z * 0.12]); c.fill(); if (on) { c.save(); c.fillStyle = "#150b2c"; c.globalAlpha = on; c.beginPath(); c.arc(X, Y - z * 0.46, z * 0.23, 0, TAU); c.fill(); c.beginPath(); c.roundRect(X - z * 0.33, Y - z * 0.24, z * 0.66, z * 0.6, z * 0.2); c.fill(); c.globalCompositeOperation = "lighter"; dot(c, (rk % 5) % 3, X + z * 0.2, Y - z * 0.2, z * (0.62 + fresh), on * (0.8 + 0.2 * Math.sin(t * 3 + rk))); c.restore(); } } }
      say(c, "Seats filled in India, first day. Live count.", W / 2, V ? 1262 : 868, V ? 36 : 28, { col: "#d8cff2" }); },
    quote(c, t, q) { const m = q.marks[cur(t, q)], a = m === q.marks[0] ? q.t + 0.1 : m.l.start - 0.3; sea(c, t); spell(c, t, wordsOf("q" + m.l.id, halves("“" + m.it.title + "”"), V ? 150 : 172, V ? 960 : 1660), W / 2, V ? 640 : 350, t - a, { d: 1.05 }); say(c, m.it.body, W / 2, V ? 960 : 590, V ? 50 : 46, { a: sm(t, a + 0.9, a + 1.4), col: "#ffd9b0" }); },
    love(c, t, q) { const m = q.marks[cur(t, q)], a = q.t; sea(c, t, { a: 0.75, arms: 0 }); const L = halves("“" + m.it.title + "”"), M = wordsOf("l" + m.l.id, L, V ? 170 : 178, V ? 960 : 1400), ty = V ? 720 : 420; heart(c, t, W / 2, V ? 760 : 450, V ? 500 : 440, t - a - 0.1, 0.9, [M.w / 2, M.h / 2 - 30, ty]); spell(c, t, M, W / 2, ty, t - a - 0.1, { rose: 1, d: 0.95 }); if (m.it.body) say(c, m.it.body, W / 2, V ? 1360 : 980, V ? 50 : 44, { a: sm(t, a + 1.1, a + 1.6), col: "#ffd9b0" }); },
    end(c, t, q) { sea(c, t); heart(c, t, W / 2, V ? 560 : 360, V ? 330 : 270, t - q.t - 0.1); },
  };
  /* ================= the running order ================= */
  const SQ = [], caps = [], locs = [], QUIET = [], ITEMS = new Set(["reply", "hall", "quote", "love"]);
  const add = (t, kind, o = {}) => SQ.push({ t, kind, ...o });
  const tokAt = (l, w) => { const f = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""), k = w && l.tokens.find((x) => f(x.w).startsWith(f(w))); return k ? k.s : l.start; };
  const breakOf = (l) => { const s = (SND[l.id] || []).find((x) => /^b\d+$/.test(x.name) && x.gain >= 0.9); return s ? Math.max(0, tokAt(l, s.word) + (s.at || 0)) : null; };
  const runLines = (L, end, at = {}, recap = 0) => L.forEach((l, k) => {
    const nx = L[k + 1], b = nx ? nx.start - 0.3 : end, t = l.start - 0.3, br = breakOf(l), e = br ?? b, ss = K.lineSlots(l.id).filter((s) => PIC[s]), it = at[l.id] || (recap && !ss.length ? { icon: "love", title: l.tokens.map((x) => x.w).join(" "), body: "Shah Rukh Khan, to his fans in Dubai" } : null);
    let words = 1;
    if (it && ITEMS.has(it.icon)) { add(t, it.icon, { mark: 1, it, l }); words = it.icon === "reply" || it.icon === "hall"; }
    else if (!ss.length) add(t, "lights");
    else { const say0 = br != null && ss.length > 1 ? ss.slice(0, 1) : ss, live = br != null ? ss.slice(1) : []; say0.forEach((s, i) => add(t + (i * (e - t)) / say0.length, "pic", { slot: s, l, fade: br != null && !live.length ? br : 0 })); live.forEach((s, i) => add(br + (i * (b - br)) / live.length, "pic", { slot: s, l, live: 1 })); if (br != null) QUIET.push([br, b]); }
    if (words) caps.push({ l, b: Math.min(b + 0.1, e + 0.05) });
  });
  runLines(HK.lines, HK.end - 0.05); SQ[0].t = -2;
  if (!V) { add(HK.end - 0.05, "name"); const n1 = (IT.lines[1] || WS.lines[0]).start; caps.push({ l: IT.lines[0], b: n1 - 0.3 }); runLines([...IT.lines.slice(1), ...WS.lines, ...PR.lines, ...BD.lines], SEC[0].S); }
  SEC.forEach((x) => { add(x.S, "chap", { i: x.i }); runLines(x.body, SEC[x.i + 1] ? SEC[x.i + 1].S : (RC || OU).lines[0].start - 0.3, x.at); });
  if (RC) runLines(RC.lines, OU.lines[0].start - 0.35, {}, 1);
  const last = OU.lines[OU.lines.length - 1], ctaAt = last.start - 0.35;
  OU.lines.slice(0, -1).forEach((l, k, L) => { const b = L[k + 1] ? L[k + 1].start - 0.3 : ctaAt; if (K.lineSlots(l.id).length) return runLines([l], b); add(l.start - 0.35, "end"); caps.push({ l, b }); });
  if (SQ[SQ.length - 1].kind !== "end") add(ctaAt, "end"); caps.push({ l: last, b: total + 1 });
  const ctaW = h("div", "fl-cta", stage), cta = K.cta(ctaW), full = V ? last.tokens.findIndex((t) => /^full/i.test(t.w)) : -1;
  if (full >= 0) { const f = h("div", "cta-full", null, `<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg><span>${tr("Watch full video")}</span>`); cta.el.prepend(f); anim(f, [{ opacity: 0, translate: "0 60px", scale: 0.8 }, { opacity: 1, translate: "0 0", scale: 1 }], ctaAt + 0.3, 0.45, { ease: "out" }); }
  const vis = (el, a, b) => { set(el, { visibility: "hidden" }, 0); set(el, { visibility: "visible" }, Math.max(0, a)); set(el, { visibility: "hidden" }, b); };
  vis(ctaW, ctaAt + 0.3, total + 1);

  /* pages: neighbours that show the same thing become one */
  SQ.sort((a, b) => a.t - b.t); const RUN = [];
  SQ.forEach((q) => { const p = RUN[RUN.length - 1]; if (p && p.kind === q.kind) { if (q.mark && SEC.find((z) => z.at[p.l.id] && z.at[q.l.id])) return void p.marks.push(q); if (q.kind === "lights" || q.kind === "end" || (q.slot && p.slot === q.slot)) { if (q.fade) p.fade = q.fade; return; } } q.marks = q.mark ? [q] : []; RUN.push(q); });
  RUN.forEach((q, k) => { q.k = k; q.t1 = RUN[k + 1] ? RUN[k + 1].t : total + 5; const nx = RUN[k + 1]; if (q.kind === "chap" && nx && nx.slot) q.nx = nx.slot; });
  let turn = 0; RUN.forEach((q, k) => { const p = RUN[k - 1]; if (!p) return; const m = q.slot && metaOf(q.slot).in; q.tr = p.kind === "chap" ? "focus" : q.kind === "chap" ? "focus" : m || (q.live ? "through" : ["lights", "sweep", "through"][turn++ % 3]); q.d = Math.min({ lights: 0.85, sweep: 0.7, through: 0.55, focus: 0.6, heart: 0.85 }[q.tr] || 0.7, (q.t1 - q.t) * 0.7); cue(q.t, q.kind === "chap" ? "chime" : "whoosh", q.kind === "chap" ? 0.22 : 0.05); });
  RUN.forEach((q, k) => { const n = RUN[k + 1]; if (q.slot) K.useClip(q.slot, Math.max(q.t, 0), Math.min(total + 1, q.t1 + (n ? n.d : 0) + 0.05)); });
  const page = (c, t, q) => { c.save(); if (q.slot) shot(c, t, q); else SCENES[q.kind](c, t, q); c.restore(); };

  /* ================= from one picture to the next ================= */
  const [NX, nx] = off(W, H), [MK, mk] = off(W / 4, H / 4);
  const CELL = (() => { const r = rand(9), nxx = V ? 6 : 11, ny = V ? 11 : 6, o = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nxx; i++) o.push({ x: ((i + 0.5 + (r() - 0.5) * 0.8) / nxx) * W, y: ((j + 0.5 + (r() - 0.5) * 0.8) / ny) * H, d: r(), k: Math.floor(r() * 3) }); return o; })();
  const masked = (c, t, q) => { nx.globalCompositeOperation = "source-over"; nx.globalAlpha = 1; page(nx, t, q); nx.globalCompositeOperation = "destination-in"; nx.imageSmoothingQuality = "high"; nx.drawImage(MK, 0, 0, W, H); nx.globalCompositeOperation = "source-over"; c.drawImage(NX, 0, 0); };
  const TRANS = {
    /* a hundred out-of-focus lights open, and the next picture is inside them */
    lights(c, t, q, pv, p) { page(c, t, pv); mk.setTransform(1, 0, 0, 1, 0, 0); mk.clearRect(0, 0, MK.width, MK.height); const R = V ? 330 : 350; const rr = CELL.map((e) => { const dl = 0.42 * (0.55 * (V ? 1 - e.y / H : e.x / W) + 0.45 * e.d); return easeInOut(clamp((p - dl) / 0.56, 0, 1)); }); CELL.forEach((e, i) => { const r = (R * rr[i]) / 4; if (r > 0) mk.drawImage(DISC, e.x / 4 - r, e.y / 4 - r, 2 * r, 2 * r); }); masked(c, t, q); c.save(); c.globalCompositeOperation = "lighter"; CELL.forEach((e, i) => { const b = Math.sin(Math.PI * rr[i]); dot(c, e.k, e.x, e.y, 60 + R * 0.75 * rr[i], 0.6 * b); }); c.restore(); },
    /* a wave of light runs across the frame */
    sweep(c, t, q, pv, p) { page(c, t, pv); const e = easeInOut(p), dir = q.k % 2 ? 1 : -1, S = 420, len = V ? H : W, x = lerp(-S, len + S, e), X = dir > 0 ? x : len - x; mk.setTransform(1, 0, 0, 1, 0, 0); mk.clearRect(0, 0, MK.width, MK.height); const g = V ? mk.createLinearGradient(0, (X - dir * S) / 4, W / 16, (X + dir * S * 0.3) / 4) : mk.createLinearGradient((X - dir * S) / 4, 0, (X + dir * S * 0.3) / 4, H / 16); g.addColorStop(0, "#fff"); g.addColorStop(1, "rgba(255,255,255,0)"); mk.fillStyle = g; mk.fillRect(0, 0, MK.width, MK.height); masked(c, t, q); c.save(); c.globalCompositeOperation = "lighter"; const b = Math.sin(Math.PI * p); for (let i = 0; i < 230; i++) { const s = SEA[(i * 3) % SEA.length], v = s.p / TAU, w = (s.x / 1.25 + 0.5) * (V ? W : H), a = X - dir * v * v * 460 + Math.sin(w * 0.012 + t * 5) * 40; V ? dot(c, s.k, w, a, 7 + 24 * s.d, b * s.a) : dot(c, s.k, a, w, 7 + 24 * s.d, b * s.a); } c.restore(); },
    /* we fly through the old picture into the new one */
    through(c, t, q, pv, p) { const e = easeInOut(p), zoom = (cc, z, a) => { cc.globalAlpha = a; cc.drawImage(NX, (W - W * z) / 2, (H - H * z) / 2, W * z, H * z); cc.globalAlpha = 1; }; page(nx, t, q); const z1 = 1 + 0.5 * Math.pow(1 - e, 2), sp = 0.12 * Math.sin(Math.PI * p); [0, 1, 2, 3].forEach((i) => zoom(c, z1 + i * sp * 0.35, 1 / (i + 1))); if (p < 0.72) { page(nx, t, pv); const z0 = 1 + 0.75 * e * e, a = 1 - sm(p, 0.2, 0.7); if (a > 0) { const [q2, g] = FLY; g.globalAlpha = 1; [0, 1, 2, 3].forEach((i) => zoom(g, z0 + i * sp * 0.5, 1 / (i + 1))); c.globalAlpha = a; c.drawImage(q2, 0, 0); c.globalAlpha = 1; } } },
    focus(c, t, q, pv, p) { page(c, t, pv); page(nx, t, q); c.save(); c.globalAlpha = smooth(p); c.drawImage(NX, 0, 0); c.restore(); },
    heart(c, t, q, pv, p) { page(c, t, pv); const e = Math.pow(p, 1.7), s = lerp(0, V ? 3000 : 2900, e), y = V ? 860 : 470; mk.setTransform(1, 0, 0, 1, 0, 0); mk.clearRect(0, 0, MK.width, MK.height); mk.drawImage(HMASK, (W / 2 - s / 2) / 4, (y - s / 2) / 4, s / 4, s / 4); masked(c, t, q); c.save(); c.globalCompositeOperation = "lighter"; const S = s * 0.4, a = 1 - sm(p, 0.5, 0.95); for (const h0 of HRT) if (!h0.inn) dot(c, h0.k, W / 2 + h0.x * S, y + h0.y * S, h0.z * (1 + 2.4 * e) * 1.3, a * 0.9); c.restore(); },
  };
  const FLY = off(W, H);
  function frame(t) {
    let k = RUN.length - 1; while (k > 0 && RUN[k].t > t) k--; const q = RUN[k], pv = RUN[k - 1], p = pv ? clamp((t - q.t) / q.d, 0, 1) : 1;
    if (p >= 1) return page(cx, t, q); TRANS[q.tr](cx, t, q, pv, p);
    if (q.tr !== "focus") { cx.save(); cx.globalCompositeOperation = "lighter"; const b = Math.sin(Math.PI * p); glow(cx, W * (q.k % 2 ? 0.85 : 0.15), H * 0.4, W * 0.7, "255,150,90", 0.16 * b); cx.restore(); }
  }

  /* ================= words ================= */
  const fits = [], outA = (el, b, d = 0.2) => anim(el, [{ opacity: 1 }, { opacity: 0 }], b - d, d, { ease: "linear", fill: "forwards" });
  caps.forEach(({ l, b }) => {
    const a = l.start - 0.22, el = h("div", `cap${l === last ? " lst" : ""}`, txt), tx = h("div", "cap-t", el);
    tokens(tx, l, "cw").forEach((sp, k) => { const tk = l.tokens[k]; anim(sp, [{ opacity: 0.34, translate: "0 5px" }, { opacity: 1, translate: "0 0" }], tk.s - 0.08, 0.22, { ease: "out" }); });
    vis(el, a, b + 0.02); anim(tx, [{ opacity: 0 }, { opacity: 1 }], a, 0.18); outA(tx, b); fits.push([tx, V ? { min: 54, max: 80, maxW: 920, maxH: 320 } : { min: 44, max: 62, maxW: 1480, maxH: 156 }]);
  });
  /* where it was filmed, and by whom: small, in the corner, one tag for neighbours */
  RUN.forEach((q) => { const m = q.slot && metaOf(q.slot).at; if (!m) return; const p = locs[locs.length - 1], a = q.t + 0.25, b = q.t1; if (p && p.at.join() === m.join() && a - p.b < 0.6) p.b = b; else locs.push({ at: m, a, b }); });
  locs.forEach((x) => { const el = h("div", "loc", txt, `${x.at[0] ? `<b>${esc(x.at[0])}</b>` : ""}${x.at[1] ? `<span>${esc(x.at[1])}</span>` : ""}`); vis(el, x.a, x.b); anim(el, [{ opacity: 0 }, { opacity: 1 }], x.a, 0.35); });
  RUN.filter((q) => q.kind === "name").forEach((q) => { anim(idEl, [{ opacity: 1 }, { opacity: 0 }], q.t, 0.2, { fill: "forwards" }); anim(idEl, [{ opacity: 0 }, { opacity: 1 }], q.t1, 0.3, { fill: "forwards" }); });

  /* ================= Pip: always the original, small in the corner; he steps out while the crowd is heard ================= */
  const host = K.mascot(stage, { size: 300 }); host.el.classList.add("fl-host");
  const HX = V ? 960 : 1826, HY = V ? 1640 : 968, HZ = V ? 0.5 : 0.4; host.place(-0.02, 0.001, HX, HY, HZ);
  const PL = [], QT = []; QUIET.forEach(([a, b]) => { const p = QT[QT.length - 1]; p && a - p[1] < 1 ? (p[1] = b) : QT.push([a, b]); });
  QT.forEach(([a, b]) => { PL.push([a, 0.25, HX, HY, 0.001]); if (V || Math.abs(b - HK.end) > 0.7) PL.push([b, 0.45, HX, HY, HZ, "springSoft"]); });
  if (!V) { const n1 = (IT.lines[1] || WS.lines[0]).start; PL.push([HK.end, 0.1, HX, HY, 0.001], [HK.end + 0.15, 0.001, W / 2, 690, 0.001], [IT.start - 0.1, 0.5, W / 2, 690, 0.86, "springSoft"], [n1 - 0.4, 0.3, W / 2, 690, 0.001], [n1 - 0.05, 0.001, HX, HY, 0.001], [n1, 0.45, HX, HY, HZ, "springSoft"]); }
  PL.sort((a, b) => a[0] - b[0]).forEach((x) => host.place(...x)); if (!V) host.hop(IT.lines[0].start + 0.6);
  host.react(last.start + 0.4, "love", { hold: 1.6 });

  await K.ready(); await E.frame();
  fits.forEach(([el, o]) => K.fit(el, o));
  hook((t) => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.globalCompositeOperation = "source-over"; frame(t); });
  K.ctaBursts(cta, ctaW);
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
