/* Sunbeam: one ordinary day. A plaster wall, and one patch of window light that crosses it from morning to dusk; the pictures live
   inside that light and move across the room with it, the words stand beside it. On the shelf below, everyday things gather, their
   shadows turning with the sun.
   Script items ("> title | small line | scene"): contacts (friends turned into a phone list) · when (paper notes the sun bleaches) ·
   age (a very big number) · eyes (eyelids open on the line's picture) · word.
   One engine for 16:9 and 9:16 (V). Every frame is a pure function of t. */
(async () => {
  const { anim, set, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, total, h, esc, tr, tokens, IMG } = K;
  const V = !!K.VERTICAL;
  const W = V ? 1080 : 1920, H = V ? 1920 : 1080, TAU = Math.PI * 2;
  const stage = K.$("#stage");
  document.body.classList.add(V ? "sb-v" : "sb-h");
  const SERIES = B.series || "One Ordinary Day";
  const smooth = (p) => p * p * (3 - 2 * p);
  await Promise.all(["800 90px Fraunces", "700 90px Fraunces", "700 60px Figtree", "800 60px Figtree", "700 100px Caveat"].map((f) => document.fonts.load(f, "Aa8").catch(() => null)));
  const INK = "#3a2016", HOT = "#8e2f0a";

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
    return { s, i, b, tl, body, punch, at, S: b.start - 0.15, E: b.end, in0: body.length ? body[0].start - 0.42 : tl.end + 0.2, side: V ? "V" : i < Math.ceil(B.sections.length / 2) - 0.5 ? "L" : "R" };
  });
  const n = SEC.length;

  /* ================= layers ================= */
  const off = (w, hh) => { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(hh); return [c, c.getContext("2d")]; };
  const cv = h("canvas", "sb-cv qa-skip", stage); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d");
  const txt = h("div", "sb-txt", stage);
  h("div", "sb-id", stage, `<i></i><b>${esc(B.channel)}</b><span>${esc(SERIES)}</span>`);

  /* ================= the wall, and the light that crosses it ================= */
  const rgb = (c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
  const mix = (a, b, p) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], p)))})`; };
  const blob = (g, x, y, r, col) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, col.replace(/[\d.]+\)$/, "0)")); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const SILL = V ? 1650 : 952;
  const day = (t) => clamp(prog(t, 0, total) * (V ? 0.8 : 1), 0, 1); /* 0 morning … 1 dusk */
  const WALL = [["#eadfce", "#dcc9ae"], ["#efdfc0", "#e2c99c"], ["#efcc98", "#dfae7c"], ["#edc09c", "#dda383"]];
  const LIT = ["#fffaf0", "#fff6dc", "#ffe7b4", "#ffd9a8"];
  const tone = (A, d, i) => { const x = d * (A.length - 1), k = Math.min(A.length - 2, Math.floor(x)), g = (q) => (i == null ? A[q] : A[q][i]); return mix(g(k), g(k + 1), x - k); };
  const [GRAIN] = (() => { const [q, g] = off(W, H), r = rand(6); for (let i = 0; i < 260; i++) blob(g, r() * W, r() * H, 60 + r() * 200, r() < 0.5 ? "rgba(255,250,236,.05)" : "rgba(110,60,30,.035)"); for (let i = 0; i < 5200; i++) { g.fillStyle = r() < 0.5 ? "rgba(255,255,255,.10)" : "rgba(90,50,30,.07)"; g.fillRect(r() * W, r() * H, 1 + r() * 2.4, 1 + r() * 1.6); } return [q]; })();
  /* the window's light: six soft panes */
  const PW = 1240, PH = 1040;
  const [PANES] = (() => { const [q, g] = off(PW, PH); g.filter = "blur(16px)"; g.fillStyle = "#fff"; const x0 = 90, y0 = 80, w = (PW - 180 - 2 * 34) / 3, hh = (PH - 160 - 34) / 2; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) g.fillRect(x0 + i * (w + 34), y0 + j * (hh + 34), w, hh); return [q]; })();
  /* a branch outside the window, seen only as its shadow */
  const [LEAF] = (() => { const [q, g] = off(1100, 900), r = rand(12); g.filter = "blur(9px)"; g.strokeStyle = g.fillStyle = "#7a4a2a"; g.lineCap = "round"; const br = (x, y, a, l, w) => { const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); for (let i = 0; i < 4; i++) { const f = r(), z = 24 + r() * 26; g.save(); g.translate(lerp(x, X, f), lerp(y, Y, f)); g.rotate(a + (r() - 0.5) * 2.6); g.beginPath(); g.ellipse(z, 0, z, z * 0.42, 0, 0, TAU); g.fill(); g.restore(); } if (l > 60) { br(X, Y, a + 0.35 + r() * 0.25, l * 0.74, w * 0.7); br(X, Y, a - 0.4 - r() * 0.2, l * 0.7, w * 0.7); } }; br(1060, 60, 2.72, 250, 13); return [q]; })();
  const MOTES = (() => { const r = rand(31); return Array.from({ length: V ? 34 : 46 }, () => [r() * W, r() * SILL, 2 + r() * 4.5, r() * 9, 6 + r() * 16]); })();
  /* where the light stands: with the picture, or wide in the middle behind a title */
  const SPOT = V ? { V: [540, 600, 1.06], C: [540, 760, 1.12] } : { L: [610, 480, 1.1], R: [1310, 480, 1.1], C: [960, 470, 1.62] };
  const spotOf = (q) => SPOT[q.kind === "photo" || (q.mark && q.kind !== "eyes") ? q.zk : "C"] || SPOT.C;
  function world(c, t) {
    const d = day(t), z = c.createLinearGradient(0, 0, W * 0.25, SILL); z.addColorStop(0, tone(WALL, d, 0)); z.addColorStop(1, tone(WALL, d, 1)); c.fillStyle = z; c.fillRect(0, 0, W, H); c.drawImage(GRAIN, 0, 0);
    let k = RUN.length - 1; while (k > 0 && RUN[k].t > t) k--; const a = RUN[k - 1] ? spotOf(RUN[k - 1]) : spotOf(RUN[k]), b = spotOf(RUN[k]), e = easeInOut(prog(t, RUN[k].t - 0.1, RUN[k].t + 1.5)), x = lerp(a[0], b[0], e) + (d - 0.5) * 60, y = lerp(a[1], b[1], e), sc = lerp(a[2], b[2], e), sk = 0.22 - d * 0.44;
    const g = PATCH; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.save(); g.translate(x, y); g.transform(1, 0, sk, 1, 0, 0); g.scale(sc, sc * 0.94); g.drawImage(PANES, -PW / 2, -PH / 2); g.restore(); g.globalCompositeOperation = "source-in"; g.fillStyle = tone(LIT, d); g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "source-atop"; g.globalAlpha = 0.2; g.save(); g.translate(x + 520 * sc, y - 520 * sc); g.rotate(0.03 * Math.sin(t * 0.7) + 0.015 * Math.sin(t * 1.9)); g.drawImage(LEAF, -1060 * sc, -40, 1100 * sc, 900 * sc); g.restore(); g.globalAlpha = 1;
    c.globalAlpha = 0.86; c.drawImage(oPatch, 0, 0); c.globalAlpha = 1;
    for (const [mx, my, s, p, v] of MOTES) { const X = (mx + Math.sin(t * 0.3 + p) * 40 + t * v * 0.4) % W, Y = ((my - t * v * 0.5) % SILL + SILL) % SILL; c.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 0.9 + p)); c.fillStyle = "#fffdf4"; c.beginPath(); c.arc(X, Y, s, 0, TAU); c.fill(); } c.globalAlpha = 1;
  }
  const [oPatch, PATCH] = off(W, H);

  /* ================= the shelf: small everyday things, one more for every part of the day ================= */
  const box = (c, x, y, w, hh, q, f) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, hh, q); c.fill(); };
  const oval = (c, x, y, a, b, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, TAU); c.fill(); };
  const THINGS = [
    (c) => { oval(c, 0, -46, 46, 46, "#d8452e"); c.save(); c.beginPath(); c.arc(0, -46, 46, 0, TAU); c.clip(); for (const k of [-1, 1]) { c.fillStyle = "#fff3dc"; c.beginPath(); c.ellipse(k * 40, -46, 22, 60, k * 0.5, 0, TAU); c.fill(); } oval(c, 0, -46, 13, 54, "#2f7f8f"); oval(c, -16, -72, 18, 10, "rgba(255,255,255,.45)"); c.restore(); },
    (c) => { c.strokeStyle = "#8a5a35"; c.lineWidth = 4; c.beginPath(); c.moveTo(-34, -30); c.bezierCurveTo(-10, 6, 20, 6, 42, -30); c.stroke(); for (const [x, f] of [[-52, "#3f8f86"], [46, "#e0912f"]]) { box(c, x - 26, -66, 52, 66, 6, f); c.fillStyle = "rgba(255,255,255,.28)"; c.fillRect(x - 18, -62, 8, 58); oval(c, x, -66, 26, 8, "#efe2c9"); oval(c, x, -66, 20, 5, "#9c8b70"); } },
    (c, t) => { for (const k of [-1, 1]) { oval(c, k * 26, -100, 17, 13, "#b98a2f"); c.strokeStyle = "#7d5a1c"; c.lineWidth = 7; c.beginPath(); c.moveTo(k * 26, -14); c.lineTo(k * 38, 0); c.stroke(); } oval(c, 0, -52, 50, 50, "#2f6f86"); oval(c, 0, -52, 39, 39, "#fff8e8"); c.lineCap = "round"; c.strokeStyle = "#3a2016"; for (const [a, l, w] of [[(7 + day(t) * 12) / 12, 20, 6], [7 + day(t) * 12, 29, 4]]) { const A = a * TAU - Math.PI / 2; c.lineWidth = w; c.beginPath(); c.moveTo(0, -52); c.lineTo(Math.cos(A) * l, -52 + Math.sin(A) * l); c.stroke(); } },
    (c, t) => { c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 9; c.lineCap = "round"; for (let k = 0; k < 3; k++) { c.beginPath(); for (let j = 0; j <= 12; j++) { const w = j / 12; c.lineTo(-22 + k * 22 + Math.sin(t * 1.4 + w * 5 + k * 2) * 9 * w, -92 - w * 70); } c.stroke(); } box(c, -52, -70, 104, 70, 16, "#c8502f"); box(c, -72, -58, 22, 14, 6, "#7b2d18"); box(c, 50, -58, 22, 14, 6, "#7b2d18"); c.fillStyle = "rgba(255,255,255,.22)"; c.fillRect(-38, -56, 10, 44); box(c, -58, -80, 116, 14, 7, "#e07650"); oval(c, 0, -86, 10, 8, "#7b2d18"); },
    (c) => { box(c, -62, -108, 124, 108, 8, "#8a5530"); box(c, -51, -97, 102, 86, 4, "#ffe9bd"); oval(c, 24, -72, 13, 13, "#f0a03a"); c.fillStyle = "#6f9a5b"; c.beginPath(); c.moveTo(-51, -11); c.lineTo(-51, -40); c.quadraticCurveTo(-10, -62, 51, -34); c.lineTo(51, -11); c.fill(); for (const [x, z] of [[-20, 1], [2, 0.8], [20, 1]]) { oval(c, x, -46 + (1 - z) * 12, 7 * z, 7 * z, "#5a2f1c"); box(c, x - 8 * z, -39 + (1 - z) * 12, 16 * z, 26 * z, 7, ["#c8502f", "#fff3dc", "#2f7f8f"][Math.round((x + 20) / 20)]); } },
  ];
  const TX = V ? [370, 560, 750, 930, 1010] : [470, 760, 1050, 1340, 1630];
  const TT = () => (V ? [0.12, 0.34, 0.56, 0.78].map((f) => f * total) : SEC.slice(0, 5).map((x) => x.S + 1.2));
  const [SHF] = (() => { const h0 = H - SILL + 20, [q, g] = off(W, h0), z = g.createLinearGradient(0, 0, 0, h0); z.addColorStop(0, "#f0c794"); z.addColorStop(0.1, "#cf9a62"); z.addColorStop(0.14, "#9c6638"); z.addColorStop(1, "#7a4a28"); g.fillStyle = z; g.fillRect(0, 0, W, h0); const r = rand(4); for (let i = 0; i < 80; i++) { g.strokeStyle = r() < 0.5 ? "rgba(60,25,8,.10)" : "rgba(255,225,170,.09)"; g.lineWidth = 1 + r() * 2; const y = 16 + r() * h0; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y + (r() - 0.5) * 16, W * 0.7, y + (r() - 0.5) * 16, W, y); g.stroke(); } return [q]; })();
  function sill(c, t) {
    const g0 = c.createLinearGradient(0, SILL - 34, 0, SILL); g0.addColorStop(0, "rgba(90,45,20,0)"); g0.addColorStop(1, "rgba(90,45,20,.22)"); c.fillStyle = g0; c.fillRect(0, SILL - 34, W, 34); c.drawImage(SHF, 0, SILL);
    const sh = (0.5 - day(t)) * 3.2, z = V ? 1.08 : 1.2, y0 = SILL + (V ? 34 : 26);
    TT().forEach((a, i) => { const p = prog(t, a, a + 0.8); if (p <= 0) return; const e = easeOut(p), bn = Math.sin(p * Math.PI) * 10; c.save(); c.translate(TX[i], y0); c.scale(z, z); c.save(); c.globalAlpha = 0.24 * e; c.transform(1, 0, -sh, 0.42, 0, 0); c.scale(1, -1); c.filter = "none"; box(c, -48, -84, 96, 84, 30, "#3a1c0c"); c.restore(); c.save(); c.globalAlpha = 0.2 * e; oval(c, 0, 2, 62, 9, "#2a1208"); c.restore(); c.globalAlpha = Math.min(1, p * 3); c.translate(0, (1 - e) * -120 - bn); THINGS[i](c, t); c.restore(); });
  }

  /* ================= scenes: drawn in a box 1000 wide around (0,0) ================= */
  const say = (c, s, x, y, z, o = {}) => { c.save(); c.globalAlpha *= o.a ?? 1; const f = o.f || "Fraunces", font = (q) => `${o.w || (f === "Fraunces" ? 800 : 700)} ${q}px ${f}`; c.font = font(z); c.textAlign = o.al || "center"; if (o.max) { const m = c.measureText(s).width; if (m > o.max) c.font = font((z * o.max) / m); } c.fillStyle = o.col || INK; c.fillText(s, x, y); c.restore(); };
  const wrapBy = (toks, m) => { const o = [[]]; let k = 0; for (const z of toks) { if (k && k + z.w.length > m) { o.push([]); k = 0; } o[o.length - 1].push(z); k += z.w.length + 1; } return o; };
  /** a title written across the light, word by word as it is said */
  const title = (c, t, toks, z, m, y0) => { const R0 = wrapBy(toks, m), lh = z * 1.1; c.save(); c.font = `800 ${z}px Fraunces`; const w = Math.max(...R0.map((r) => c.measureText(r.map((q) => q.w).join(" ")).width)), mw = V ? 940 : 1500; if (w > mw) { z *= mw / w; c.font = `800 ${z}px Fraunces`; } c.textAlign = "left"; R0.forEach((r, i) => { const s = r.map((q) => q.w).join(" "); let x = W / 2 - c.measureText(s).width / 2; const y = y0 + (i - (R0.length - 1) / 2) * lh; for (const q of r) { const p = smooth(prog(t, q.s - 0.12, q.s + 0.4)); c.globalAlpha = p; c.fillStyle = INK; c.fillText(q.w, x, y + (1 - p) * 26 + z * 0.33); x += c.measureText(q.w + " ").width; } }); c.restore(); };
  const FR = [["Sam", "#c8502f"], ["Ana", "#2f7f8f"], ["Ravi", "#b98a2f"], ["Meera", "#7a4f86"], ["Leo", "#5f8a4c"]];
  const [oE, gE] = off(W / 8, SILL / 8), [oF, gF] = off(W, SILL);
  const SCENES = {
    contacts(c, t, q) { say(c, "We should meet soon!", 0, -330, 92, { f: "Caveat", a: prog(t, q.t + 0.3, q.t + 0.9), col: HOT }); FR.forEach(([n0, col], i) => { const p = easeOut(prog(t, q.t + 0.35 + i * 0.16, q.t + 0.95 + i * 0.16)), gone = smooth(prog(t, q.t + 1.8 + i * 0.55, q.t + 3.6 + i * 0.55)), y = -215 + i * 112; if (p <= 0) return; c.save(); c.globalAlpha *= p * (1 - 0.5 * gone); c.translate((1 - p) * 90, y); c.fillStyle = mix(col, "#b7a48e", gone); c.beginPath(); c.arc(-330, 0, 46, 0, TAU); c.fill(); say(c, n0[0], -330, 18, 52, { f: "Figtree", w: 800, col: "#fff8ea" }); say(c, n0, -250, 20, 66, { al: "left", col: mix(INK, "#8d7764", gone) }); c.strokeStyle = "rgba(90,50,30,.2)"; c.lineWidth = 2; c.beginPath(); c.moveTo(-250, 55); c.lineTo(400, 55); c.stroke(); c.restore(); }); },
    when(c, t, q) { say(c, "I'll be happy when...", 0, -330, 104, { f: "Caveat", col: HOT, a: prog(t, q.t + 0.2, q.t + 0.7) }); q.marks.forEach((m, i) => { const p = easeOut(prog(t, m.t + 0.25, m.t + 0.8)); if (p <= 0) return; const old = smooth(prog(t, m.t + 1.5, m.t + 7)), y = -170 + i * 200; c.save(); c.translate(i % 2 ? 60 : -50, y + (1 - p) * -70); c.rotate([-0.035, 0.028, -0.02][i % 3] + 0.006 * Math.sin(t * 1.1 + i)); c.globalAlpha *= p; c.shadowColor = "rgba(80,35,10,.35)"; c.shadowBlur = 26; c.shadowOffsetY = 12; box(c, -390, -82, 780, 164, 6, mix(["#ffd45c", "#ff9f7a", "#8fd0c4"][i % 3], "#f6ead2", old * 0.8)); c.shadowColor = "transparent"; c.fillStyle = "rgba(255,255,255,.45)"; c.fillRect(-70, -100, 140, 36); say(c, m.it.title, 0, 28, 92, { max: 700, col: mix(INK, "#94806a", old * 0.7) }); c.restore(); }); },
    age(c, t, q) { const m = q.marks[0], p = easeOut(prog(t, q.t + 0.15, q.t + 1)); say(c, m.it.title, 0, 130 + (1 - p) * 60, V ? 560 : 520, { col: HOT, a: p }); if (m.it.body) say(c, m.it.body, 0, 280, 84, { a: prog(t, q.t + 1.1, q.t + 1.7), max: 800 }); },
    /* the room, first through closed lids, then blurred, then clear */
    eyes(c, t, q) {
      const m = q.marks[0], open = m.open, a = open ? m.l.start + 0.5 : m.l.end - 0.35, w = smooth(prog(t, a, a + (open ? 2.6 : 1.5))) * (open ? 0.5 : 1.35), im = K.clipFrame(m.slot, t) || PIC[m.slot], sharp = open ? 0 : smooth(prog(t, a + 0.5, a + 1.9));
      const cover = (g, gw, gh) => { const s = Math.max(gw / im.width, gh / im.height); g.drawImage(im, (gw - im.width * s) / 2, (gh - im.height * s) * 0.35, im.width * s, im.height * s); };
      if (im) { gE.globalAlpha = 1; gE.filter = "blur(5px)"; cover(gE, oE.width, oE.height); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.drawImage(oE, 0, 0, W, SILL); if (sharp > 0) { gF.globalAlpha = 1; cover(gF, W, SILL); c.save(); c.globalAlpha *= sharp; c.drawImage(oF, 0, 0); c.restore(); } if (sharp < 1) { c.save(); c.globalAlpha *= 1 - sharp; c.globalCompositeOperation = "soft-light"; c.fillStyle = "#ff9a2e"; c.fillRect(0, 0, W, SILL); c.globalCompositeOperation = "source-over"; c.fillStyle = "rgba(255,186,96,.22)"; c.fillRect(0, 0, W, SILL); c.restore(); } blob(c, W / 2, SILL * 0.45, W * 0.6, `rgba(255,238,200,${0.35 * (1 - sharp)})`); }
      const cy = SILL * 0.47, hh = w * SILL * 0.62, L = (up) => { const s = up ? -1 : 1; c.beginPath(); c.moveTo(-60, up ? -60 : SILL + 60); c.lineTo(-60, cy); c.quadraticCurveTo(W / 2, cy + s * hh * 2, W + 60, cy); c.lineTo(W + 60, up ? -60 : SILL + 60); c.closePath(); }, G = c.createLinearGradient(0, 0, 0, SILL); G.addColorStop(0, "#1d0d09"); G.addColorStop(0.47, "#5a2a1a"); G.addColorStop(1, "#1d0d09");
      if (w < 1.34) for (const up of [true, false]) { c.save(); c.shadowColor = "rgba(29,13,9,.95)"; c.shadowBlur = 70; c.fillStyle = G; L(up); c.fill(); c.restore(); }
    },
    word(c, t, q) { q.marks.forEach((m, i, A) => { const nx = A[i + 1]; if (t < m.t || (nx && t >= nx.t)) return; const p = easeOut(prog(t, m.t + 0.25, m.t + 0.9)); say(c, m.it.title, 0, 20 + (1 - p) * 40, 170, { col: HOT, a: p, max: 900 }); if (m.it.body) say(c, m.it.body, 0, 110, 50, { f: "Figtree", a: p, max: 900 }); }); },
    plain() {},
    chap(c, t, q) { title(c, t, SEC[q.i].tl.tokens, V ? 150 : 168, V ? 12 : 17, V ? 740 : 440); },
    name(c, t, q) { const p = smooth(prog(t, q.t + 0.25, q.t + 1.1)); c.save(); c.globalAlpha = p; say(c, B.channel, W / 2, 500 + (1 - p) * 40, 236, { max: 1560 }); say(c, SERIES, W / 2, 640, 74, { f: "Figtree", col: HOT, a: prog(t, q.t + 0.9, q.t + 1.5) }); c.restore(); },
  };

  /* ================= the running order ================= */
  const SQ = [];
  const push = (t, kind, o = {}) => SQ.push({ t, kind, ...o });
  const SCN = new Set(["contacts", "when", "age", "eyes", "word"]);
  const caps = [];
  const PIC = {};
  await Promise.all(Object.keys(IMG).map((s) => new Promise((ok) => { const im = new Image(); im.onload = () => { PIC[s] = im; ok(); }; im.onerror = ok; im.src = IMG[s].src; })));
  /** a very wide picture fills the frame, the words go under it; others stand on the chapter's side */
  const zoneOf = (slot, side) => (V ? "V" : PIC[slot] && PIC[slot].width / PIC[slot].height > 1.7 ? side : side);
  /** a stand-in picture always says so: "10. Baby face (ref: a wild baby, not Pablito) | wide" in the script's # IMAGES */
  const refOf = (slot) => { const m = /\((ref|note): ([^)]+)\)/.exec((B.images && B.images[slot] && B.images[slot].label) || ""); return { title: m ? (m[1] === "ref" ? "For reference: " : "") + m[2] : "", ref: 1 }; };
  let lastZ = V ? "V" : "L";
  const runLines = (lines, side, end, at = {}, punch = new Set()) => lines.forEach((l, k) => {
    const nx = lines[k + 1], b = nx ? nx.start - 0.12 : end, t = l.start - 0.4;
    if (punch.has(l.id)) { push(t, "plain", { zk: side }); return bigLine(l, t + 0.3, b); }
    const it = at[l.id];
    if (it && SCN.has(it.icon)) { push(it.icon === "eyes" ? l.start - 0.7 : t, it.icon, { mark: it.icon, it, l, zk: side, slot: it.icon === "eyes" ? K.lineSlots(l.id).filter((q) => PIC[q])[0] : undefined }); lastZ = it.icon === "eyes" ? "E" : side; }
    else {
      const ss = K.lineSlots(l.id).filter((s) => PIC[s]), m = !ss.length ? 0 : Math.min(ss.length, Math.max(1, Math.floor((l.end - l.start) / 1.7)));
      let z0 = null;
      for (let q = 0; q < m; q++) { const z = zoneOf(ss[q], side); if (!q) z0 = z; if (!it) label(refOf(ss[q]), (q ? l.start + (q * (l.end - l.start)) / m : t) + 0.7, q + 1 < m ? l.start + ((q + 1) * (l.end - l.start)) / m : b, z0); push(q ? l.start + (q * (l.end - l.start)) / m : t, "photo", { slot: ss[q], l, zk: z0 }); }
      if (m) lastZ = z0; else if (!SQ.length) push(t, "plain", { zk: side });
      if (it) label(it, (m > 1 ? l.start + ((m - 1) * (l.end - l.start)) / m : t) + 0.8, b, lastZ);
    }
    caps.push({ l, b: lastZ === "E" ? l.end + 0.35 : nx ? b - 0.12 : b, zk: lastZ });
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
    fits.push([tx, hero ? { min: 54, max: 80, maxW: 1480, maxH: 200 } : V ? { min: 60, max: 104, maxW: 955, maxH: 385 } : zk === "E" ? { min: 60, max: 110, maxW: 1400, maxH: 260 } : { min: 46, max: 80, maxW: 600, maxH: l === last ? 400 : 600 }]);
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

  const S0 = V ? "V" : "L", S1 = V ? "V" : "R";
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
  if (OPEN && lastPic != null) push(last.start - 0.6, "eyes", { mark: "eyes", open: 1, it: { title: "" }, l: last, zk: S1, slot: lastPic });
  else if (lastPic != null) push(ctaAt, "photo", { slot: lastPic, l: last, zk: S1 });
  else push(ctaAt, "word", { mark: "word", it: { title: "Today" }, l: last, zk: S1 });
  caps.push({ l: last, b: total + 1, zk: OPEN && lastPic != null ? "E" : S1 });
  const ctaW = h("div", "sb-cta", stage);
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
    q.t1 = RUN[k + 1] ? RUN[k + 1].t : total + 5; if (q.kind === "eyes" && q.slot != null) K.useClip(q.slot, q.t, Math.min(total + 1, q.t1 + 1.2));
    q.d = Math.min(D, (q.t1 - q.t) * 0.9);
    q.zoomOut = k % 2;
    if (q.kind === "photo") K.useClip(q.slot, q.t, Math.min(total + 1, q.t1 + D + 0.05));
    if (k) cue(q.t, "whoosh", q.kind === "chap" ? 0.2 : 0.08);
  });
  /* where a picture is, and how it melts into the moving country */
  const ZN = V ? { V: [0, 0, 1080, 1290] } : { L: [-60, 0, 1330, 950], R: [650, 0, 1330, 950] };
  const MASK = {};
  for (const [k, [, , zw, zh]] of Object.entries(ZN)) {
    const w = zw >> 2, hh = zh >> 2, [c, g] = off(w, hh), d = g.createImageData(w, hh), sk = k === "L" ? 0.13 : -0.13;
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const X = x * 4 - (Y => (Y - zh / 2) * -sk)(y * 4), Y = y * 4, a = V ? 1 : clamp((X - (k === "L" ? -200 : 90)) / 210, 0, 1), e = V ? 1 : clamp(((k === "L" ? 1240 : 1530) - X) / 210, 0, 1), b = clamp((zh - 24 - Y) / (V ? 330 : 190), 0, 1); d.data[(y * w + x) * 4 + 3] = 255 * smooth(a) * smooth(e) * smooth(b); }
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
    { const L = g.createLinearGradient(q.zk === "R" ? 0 : zw, 0, q.zk === "R" ? zw : 0, zh); L.addColorStop(0, "rgba(255,226,170,.16)"); L.addColorStop(0.5, "rgba(255,226,170,0)"); g.fillStyle = L; g.fillRect(0, 0, zw, zh); }
    g.globalCompositeOperation = "destination-in"; g.drawImage(MASK[q.zk], 0, 0, zw, zh);
    c.save();
    c.drawImage(oP, x, y); c.restore();
  }
  const BX = { L: [640, 520, 0.96], R: [1320, 500, 0.98], V: [540, 640, 1], E: [0, 0, 1] };
  const page = (c, t, q) => {
    if (q.kind === "photo") return photo(c, t, q);
    if (q.kind === "name" || q.kind === "chap" || q.kind === "eyes") return SCENES[q.kind](c, t, q);
    if (!q.mark) return;
    const [x, y, s] = BX[q.zk]; c.save(); c.translate(x, y); c.scale(s, s); SCENES[q.kind](c, t, q); c.restore();
  };
  /* the light moves on, and the next picture develops in it; never a cut, never a blink */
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
    const lx = W * (1.2 - 1.4 * e), a = 0.34 * Math.sin(Math.PI * p), G = cx.createLinearGradient(lx - 380, 0, lx + 380, 0); G.addColorStop(0, "rgba(255,244,214,0)"); G.addColorStop(0.5, `rgba(255,244,214,${a.toFixed(3)})`); G.addColorStop(1, "rgba(255,244,214,0)"); cx.fillStyle = G; cx.fillRect(lx - 380, 0, 760, SILL);
  }

  /* ================= Pip: the channel's own mascot, always the original, on the shelf ================= */
  const host = K.mascot(stage, { size: 300 });
  host.el.classList.add("sb-host");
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
  hook((t) => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; frame(t); sill(cx, t); });
  K.ctaBursts(cta, ctaW);
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
