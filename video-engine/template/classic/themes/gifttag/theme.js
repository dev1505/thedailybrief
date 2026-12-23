/* Gifttag: a day-off Christmas film. Real footage fills the room; between the pictures one big paper tag hangs on red and white
   twine, says "From: Santa", and turns over to show who it really was. A string of fairy lights comes on bulb by bulb, and
   after every chapter one more present lies at the bottom. No numbers, no chapter cards: a chapter title is just the next
   line of the story, spoken over the tag.
   Script items ("> name | small line | scene"): tag (a new tag, front side) · flip (it turns over on the name) · sign (the empty
   tag gets written) · word. A 1.7+ wide picture fills the frame.
   One engine for 16:9 and 9:16 (V). Every frame is a pure function of t. */
(async () => {
  const { anim, set, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, total, h, esc, tr, tokens, IMG } = K;
  const V = !!K.VERTICAL;
  const W = V ? 1080 : 1920, H = V ? 1920 : 1080, TAU = Math.PI * 2;
  const stage = K.$("#stage");
  document.body.classList.add(V ? "gt-v" : "gt-h");
  const SERIES = B.series || "A Christmas Day Off";
  const smooth = (p) => p * p * (3 - 2 * p);
  await Promise.all(["400 100px YoungSerif", "700 100px Caveat", "700 60px Figtree"].map((f) => document.fonts.load(f, "Aa8").catch(() => null)));
  const CREAM = "#fff3e0", GOLD = "#ffcf70", RED = "#d8453c";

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
    return { s, i, b, tl, body, punch, at, S: b.start - 0.15, E: b.end, in0: body.length ? body[0].start - 0.42 : tl.end + 0.2, side: V ? "V" : "W" };
  });
  const n = SEC.length;

  /* ================= layers ================= */
  const off = (w, hh) => { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(hh); return [c, c.getContext("2d")]; };
  const cv = h("canvas", "gt-cv qa-skip", stage); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d");
  const txt = h("div", "gt-txt", stage);
  h("div", "gt-id", stage, `<i></i><b>${esc(B.channel)}</b><span>${esc(SERIES)}</span>`);

  /* ================= the room ================= */
  const rgb = (c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
  const mix = (a, b, p) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(lerp(v, y[i], p)))})`; };
  const blob = (g, x, y, r, col) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, col.replace(/[\d.]+\)$/, "0)")); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const [ROOM] = (() => { const [c, g] = off(W, H), z = g.createLinearGradient(0, 0, 0, H); z.addColorStop(0, "#1a0c12"); z.addColorStop(0.55, "#2a1118"); z.addColorStop(1, "#3a1a18"); g.fillStyle = z; g.fillRect(0, 0, W, H); blob(g, W * 0.5, H * 0.42, W * 0.62, "rgba(190,70,44,.30)"); blob(g, W * 0.08, H * 0.2, W * 0.4, "rgba(24,80,58,.42)"); blob(g, W * 0.95, H * 0.25, W * 0.4, "rgba(24,80,58,.42)"); return [c]; })();
  const BOK = (() => { const r = rand(31), cols = ["255,196,96", "255,120,84", "255,226,160", "120,200,150", "255,150,110"]; return Array.from({ length: V ? 26 : 34 }, () => ({ x: r() * W, y: r() * H * 0.92, s: 26 + r() * 74, c: cols[Math.floor(r() * 5)], p: r() * 9, v: 0.3 + r() * 0.7 })); })();
  const BK = {}; const bokeh = (col) => BK[col] || (BK[col] = (() => { const [c, g] = off(200, 200), q = g.createRadialGradient(100, 100, 0, 100, 100, 96); q.addColorStop(0, `rgba(${col},.30)`); q.addColorStop(0.82, `rgba(${col},.42)`); q.addColorStop(0.92, `rgba(${col},.55)`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(0, 0, 200, 200); return c; })());
  function world(c, t) { c.drawImage(ROOM, 0, 0); c.globalCompositeOperation = "lighter"; for (const b of BOK) { c.globalAlpha = 0.2 + 0.3 * (0.5 + 0.5 * Math.sin(t * b.v + b.p)); const x = b.x + Math.sin(t * 0.12 * b.v + b.p) * 40, y = b.y + Math.cos(t * 0.1 * b.v + b.p) * 26; c.drawImage(bokeh(b.c), x - b.s, y - b.s, b.s * 2, b.s * 2); } c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; }
  const FLAKES = (() => { const r = rand(12); return Array.from({ length: V ? 80 : 110 }, () => [r() * W, r() * H, 1.6 + r() * r() * 7, 26 + r() * 60, r() * 9, 0.25 + r() * 0.55]); })();
  const [FLK] = (() => { const [c, g] = off(40, 40); const q = g.createRadialGradient(20, 20, 0, 20, 20, 20); q.addColorStop(0, "rgba(255,255,255,1)"); q.addColorStop(0.35, "rgba(255,255,255,.75)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, 40, 40); return [c]; })();
  const snow = (c, t) => { for (const [x, y, s, v, p, o] of FLAKES) { const yy = ((y + t * v) % (H + 60)) - 30, xx = x + Math.sin(t * 0.5 + p) * 34; c.globalAlpha = o; c.drawImage(FLK, xx - s * 1.6, yy - s * 1.6, s * 3.2, s * 3.2); } c.globalAlpha = 1; };

  /* ---------- the fairy lights: one bulb after another, all on at the end ---------- */
  const NB = V ? 15 : 27, BC = ["#ffcf70", "#ff7a5c", "#8fe0a8", "#ffe9b0", "#7fc4ff"];
  const wireY = (u) => (V ? 34 : 14) + Math.abs(Math.sin(u * Math.PI * (V ? 2 : 4))) * (V ? 56 : 46);
  const BULB = BC.map((col) => { const [c, g] = off(160, 160); blob(g, 80, 80, 78, `rgba(${rgb(col)},.75)`); return c; });
  function lights(c, t) {
    c.strokeStyle = "#0e2a1f"; c.lineWidth = 6; c.beginPath(); for (let i = 0; i <= 160; i++) { const u = i / 160; c.lineTo(u * (W + 40) - 20, wireY(u)); } c.stroke();
    for (let i = 0; i < NB; i++) {
      const u = (i + 0.5) / NB, x = u * (W + 40) - 20, y = wireY(u) + 20, k = i % 5, at = -1 + ((i * 11) % NB) / NB * (total - 9), on = i % 9 === 0 ? 1 : easeOut(prog(t, at, at + 0.7)), tw = 0.82 + 0.18 * Math.sin(t * 1.9 + i * 2.1);
      c.fillStyle = "#1b3a2c"; c.fillRect(x - 6, y - 22, 12, 14); if (on > 0) { c.globalCompositeOperation = "lighter"; c.globalAlpha = on * tw; c.drawImage(BULB[k], x - 62, y - 60, 124, 124); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; }
      c.fillStyle = mix("#4a3340", BC[k], on * tw); c.beginPath(); c.ellipse(x, y + 4, 10, 15, 0, 0, TAU); c.fill(); if (on > 0.4) { c.fillStyle = "rgba(255,255,255,.75)"; c.beginPath(); c.ellipse(x - 3, y - 1, 3, 5, 0, 0, TAU); c.fill(); }
    }
  }
  /* ---------- the presents: one more after every chapter ---------- */
  const GY = V ? 1850 : 1040, WRAP = [["#b8322f", "#ffe0a0"], ["#1f6b4d", "#fff3e0"], ["#e9d8b8", "#b8322f"], ["#7c2436", "#ffcf70"], ["#2c5a7d", "#ffe9c4"], ["#d6a04a", "#fff3e0"]];
  const GIFTS = (() => { const r = rand(6), a = []; let x = V ? 560 : W - 60; for (let i = 0; i < n; i++) { const w = (V ? 84 : 92) + r() * 46, hh = 58 + r() * 46; a.push({ w, h: hh, c: WRAP[i % 6], dots: i % 2 }); } if (V) { let q = 330; a.forEach((b) => { b.x = q; q += b.w + 8; }); } else { let q = W - 40; a.forEach((b) => { q -= b.w + 8; b.x = q; }); } return a; })();
  function gifts(c, t) {
    SEC.forEach((x, i) => { const b = GIFTS[i], a = x.E - 0.5, u = t - a; if (u < 0) return; const f = Math.min(1, u / 0.42), y = GY - b.h - (1 - f * f) * 260 - (u > 0.42 ? 12 * Math.abs(Math.sin((u - 0.42) * 8)) * Math.exp(-(u - 0.42) * 5) : 0); c.save(); c.globalAlpha = Math.min(1, u * 6); c.translate(b.x, y); c.shadowColor = "rgba(0,0,0,.45)"; c.shadowBlur = 16; c.shadowOffsetY = 6; c.fillStyle = b.c[0]; c.beginPath(); c.roundRect(0, 0, b.w, b.h, 6); c.fill(); c.shadowColor = "transparent"; c.fillStyle = "rgba(255,255,255,.13)"; if (b.dots) { for (let k = 0; k < 9; k++) { c.beginPath(); c.arc(12 + (k % 3) * b.w * 0.36, 14 + Math.floor(k / 3) * b.h * 0.34, 5, 0, TAU); c.fill(); } } else for (let k = 0; k < 4; k++) c.fillRect(8 + k * b.w * 0.27, 0, 7, b.h); c.fillStyle = b.c[1]; c.fillRect(b.w / 2 - 8, 0, 16, b.h); c.fillRect(0, b.h / 2 - 7, b.w, 14); for (const d of [-1, 1]) { c.beginPath(); c.moveTo(b.w / 2, 2); c.bezierCurveTo(b.w / 2 + d * 44, -36, b.w / 2 + d * 46, 8, b.w / 2, 2); c.fill(); } c.beginPath(); c.arc(b.w / 2, 0, 8, 0, TAU); c.fill(); c.restore(); });
  }

  /* ================= the tag ================= */
  const TW = 860, TH = 470;
  const PAPER = [0, 1].map((k) => { const [c, g] = off(TW, TH), r = rand(50 + k); g.beginPath(); g.moveTo(110, 0); g.lineTo(TW - 24, 0); g.quadraticCurveTo(TW, 0, TW, 24); g.lineTo(TW, TH - 24); g.quadraticCurveTo(TW, TH, TW - 24, TH); g.lineTo(110, TH); g.lineTo(0, TH - 130); g.lineTo(0, 130); g.closePath(); g.clip(); const z = g.createLinearGradient(0, 0, TW, TH); z.addColorStop(0, k ? "#fbf0da" : "#e2bd88"); z.addColorStop(1, k ? "#f0dcb9" : "#cfa066"); g.fillStyle = z; g.fillRect(0, 0, TW, TH); for (let i = 0; i < 2600; i++) { g.strokeStyle = r() < 0.5 ? "rgba(90,50,20,.10)" : "rgba(255,246,224,.16)"; g.lineWidth = 1 + r(); const x = r() * TW, y = r() * TH, a = r() * TAU, l = 6 + r() * 16; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } g.strokeStyle = k ? "rgba(184,50,47,.5)" : "rgba(255,248,232,.75)"; g.lineWidth = 5; g.setLineDash([16, 12]); g.beginPath(); g.moveTo(122, 24); g.lineTo(TW - 24, 24); g.lineTo(TW - 24, TH - 24); g.lineTo(122, TH - 24); g.lineTo(26, TH - 138); g.lineTo(26, 138); g.closePath(); g.stroke(); return c; });
  const hand = (c, s, x, y, z, col, p, max, al = "left") => { if (p <= 0 || !s) return; c.save(); c.font = `700 ${z}px Caveat`; let w = c.measureText(s).width; if (max && w > max) { z *= max / w; c.font = `700 ${z}px Caveat`; w = max; } const x0 = al === "center" ? x - w / 2 : x; c.beginPath(); c.rect(x0 - 20, y - z * 1.2, (w + 50) * p, z * 1.9); c.clip(); c.fillStyle = col; c.fillText(s, x0, y); c.restore(); };
  /** the hanging tag, centre (0,0); side 0 = the front everybody saw, 1 = the truth on the back */
  function tagDraw(c, t, o) {
    const sw = Math.sin(t * 0.9) * 0.022 + (o.kick || 0), f = o.f ?? 0, sx = Math.cos(Math.PI * f), back = f > 0.5;
    c.save(); c.translate(0, -560); c.rotate(sw); c.translate(0, 560);
    for (const [w, col, d] of [[9, "#fff3e0", []], [9, RED, [16, 16]]]) { c.strokeStyle = col; c.lineWidth = w; c.setLineDash(d); c.beginPath(); c.moveTo(-60, -900); c.quadraticCurveTo(-330, -420, -346 * Math.abs(sx), -6); c.moveTo(20, -900); c.quadraticCurveTo(-300, -380, -346 * Math.abs(sx) + 4, 6); c.stroke(); } c.setLineDash([]);
    c.save(); c.scale(Math.max(0.012, Math.abs(sx)), 1); c.shadowColor = "rgba(0,0,0,.5)"; c.shadowBlur = 50; c.shadowOffsetY = 24; c.drawImage(PAPER[back ? 1 : 0], -TW / 2, -TH / 2); c.shadowColor = "transparent"; const sh = 1 - Math.abs(sx); if (sh > 0.02) { c.fillStyle = `rgba(40,14,8,${sh * 0.45})`; c.beginPath(); c.roundRect(-TW / 2 + 60, -TH / 2, TW - 60, TH, 20); c.fill(); }
    c.fillStyle = "#24100f"; c.beginPath(); c.arc(-346, 0, 21, 0, TAU); c.fill(); c.strokeStyle = "#b9833d"; c.lineWidth = 9; c.beginPath(); c.arc(-346, 0, 25, 0, TAU); c.stroke();
    const ink = back ? "#8e1f22" : "#4a2412"; const nm = back ? o.b : o.a, P = back ? o.bp ?? 1 : o.ap ?? 1, long = nm.length > 13; /* a long name gets its own line, as big as it can be */
    hand(c, o.to, -262, long ? -140 : -92, long ? 70 : 88, back ? "#8a5a34" : "#6b3a1c", o.toP ?? 1, 610);
    if (long) { hand(c, "From:", -262, -50, 84, ink, Math.min(1, P * 3), 610); hand(c, nm.replace(/^From: /, ""), -262, 78, 150, ink, P, 612); } else hand(c, nm, -262, 74, 176, ink, P, 612);
    hand(c, back ? o.bs : o.as, -258, 168, 66, back ? "#8a5a34" : "#6b3a1c", P, 610);
    c.restore(); c.restore();
  }

  /* ================= scenes: drawn in a box 1000 wide around (0,0) ================= */
  const say = (c, s, x, y, z, o = {}) => { c.save(); c.globalAlpha *= o.a ?? 1; const f = o.f || "YoungSerif", font = (q) => `${o.w || (f === "Figtree" ? 800 : 400)} ${q}px ${f}`; c.font = font(z); c.textAlign = o.al || "center"; if (o.max) { const m = c.measureText(s).width; if (m > o.max) c.font = font((z * o.max) / m); } c.shadowColor = "rgba(26,8,10,.85)"; c.shadowBlur = 18; c.fillStyle = o.col || CREAM; c.fillText(s, x, y); c.restore(); };
  const num = (s) => parseFloat(((String(s).match(/[\d.,]*\d/) || ["0"])[0]).replace(/,/g, "")) || 0;
  const tokAt = (m, re, d) => { const k = ((m.l && m.l.tokens) || []).find((z) => re.test(z.w)); return k ? k.s - 0.08 : m.t + d; };
  const SCENES = {
    /* marks: tag = a new front, flip = the back; "From: x" is written on it */
    tag(c, t, q) {
      const M = q.marks.filter((m) => m.t <= t + 0.001); if (!M.length) return; const cur = M[M.length - 1], pr = M[M.length - 2], inn = easeOut(prog(t, q.t + 0.05, q.t + 1)), kick = Math.exp(-Math.max(0, t - q.t) * 1.2) * Math.sin((t - q.t) * 4) * 0.07;
      c.save(); c.globalAlpha *= inn; c.translate(0, (1 - inn) * -200); const front = [...M].reverse().find((m) => m.mark !== "flip" && m.mark !== "turn"), fr = front && front.it ? front.it : { title: "Santa", body: "" };
      if (cur.mark === "flip") { const toks = (cur.l && cur.l.tokens) || [], k = toks.find((z) => /[.…]$/.test(z.w) && z.s > cur.l.start + 0.15) || toks[1] || toks[0], nx = toks[toks.indexOf(k) + 1] || k, a = Math.max(cur.t + 0.2, (toks[0] ? toks[0].s : cur.t) - 0.05), f = easeInOut(prog(t, a, a + 0.85)); tagDraw(c, t, { to: "To: you", a: "From: " + fr.title, b: "From: " + cur.it.title, bs: cur.it.body, f, bp: prog(t, a + 0.6, a + 1.35), kick: kick + Math.sin(prog(t, a, a + 1.4) * Math.PI) * 0.03 }); }
      else if (cur.mark === "turn") tagDraw(c, t, { to: "To: you", a: "From: " + fr.title, b: "From:", f: 0.4 * easeInOut(prog(t, cur.l.start + 0.2, total)), bp: 0, kick: kick + 0.02 });
      else tagDraw(c, t, { to: "To: you", a: cur.it && cur.it.title ? "From: " + cur.it.title : "", as: cur.it ? cur.it.body : "", ap: pr && pr.mark !== "flip" && pr.mark !== "turn" ? 1 : prog(t, cur.t + 0.4, cur.t + 1.2), f: 0, kick });
      c.restore();
    },
    /* the last, empty tag: the viewer's own words get written */
    sign(c, t, q) { const m = q.marks[q.marks.length - 1], a = tokAt(m, /^(i|you)$/i, 0.6), inn = easeOut(prog(t, q.t + 0.05, q.t + 1)); c.save(); c.globalAlpha *= inn; c.translate(0, (1 - inn) * -200); tagDraw(c, t, { to: m.it.body, b: m.it.title, f: 1, toP: prog(t, q.t + 0.4, q.t + 1.1), bp: prog(t, a, a + 1.5) }); c.restore(); },
    word(c, t, q) { q.marks.forEach((m, i, A) => { const nx = A[i + 1]; if (t < m.t || (nx && t >= nx.t)) return; const p = easeOut(prog(t, m.t + 0.25, m.t + 0.9)); say(c, m.it.title, 0, 20 + (1 - p) * 40, 170, { col: GOLD, a: p, max: 1100 }); if (m.it.body) say(c, m.it.body, 0, 110, 50, { f: "Figtree", a: p, max: 1000 }); }); },
    plain() {},
    chap(c, t, q) { const inn = easeOut(prog(t, q.t + 0.05, q.t + 1)), kick = Math.exp(-Math.max(0, t - q.t) * 1.2) * Math.sin((t - q.t) * 4) * 0.07; c.translate(...(V ? [540, 640] : [960, 350])); c.scale(V ? 1.02 : 0.92, V ? 1.02 : 0.92); c.globalAlpha *= inn; c.translate(0, (1 - inn) * -200); tagDraw(c, t, { to: "To: you", a: "From: Santa", kick }); },
    name(c, t, q) { const lk = 1 - prog(t, q.t1 - 0.05, q.t1 + 0.6), inn = easeOut(prog(t, q.t + 0.05, q.t + 0.9)); c.globalAlpha = lk * inn; c.translate(960, 400); c.scale(1.36, 1.36); c.translate(0, (1 - inn) * -200); tagDraw(c, t, { to: "To: you", a: B.channel, as: SERIES, ap: prog(t, q.t + 0.4, q.t + 1.2), toP: prog(t, q.t + 0.2, q.t + 0.6) }); },
  };

  /* ================= the running order ================= */
  const SQ = [];
  const push = (t, kind, o = {}) => SQ.push({ t, kind, ...o });
  const SCN = new Set(["tag", "flip", "turn", "sign", "word"]);
  const caps = [];
  const PIC = {};
  await Promise.all(Object.keys(IMG).map((s) => new Promise((ok) => { const im = new Image(); im.onload = () => { PIC[s] = im; ok(); }; im.onerror = ok; im.src = IMG[s].src; })));
  /** a very wide picture fills the frame, the words go under it; others stand on the chapter's side */
  const zoneOf = (slot, side) => (V ? "V" : "W");
  /** a stand-in picture always says so: "10. Baby face (ref: a wild baby, not Pablito) | wide" in the script's # IMAGES */
  const refOf = (slot) => { const m = /\((ref|note): ([^)]+)\)/.exec((B.images && B.images[slot] && B.images[slot].label) || ""); return { title: m ? (m[1] === "ref" ? "For reference: " : "") + m[2] : "", ref: 1 }; };
  let lastZ = V ? "V" : "W";
  const runLines = (lines, side, end, at = {}, punch = new Set()) => lines.forEach((l, k) => {
    const nx = lines[k + 1], b = nx ? nx.start - 0.12 : end, t = l.start - 0.4;
    if (punch.has(l.id)) { push(t, "plain", { zk: side }); return bigLine(l, t + 0.3, b); }
    const it = at[l.id];
    if (it && SCN.has(it.icon)) { push(t, it.icon === "flip" || it.icon === "turn" ? "tag" : it.icon, { mark: it.icon, it, l, zk: side }); lastZ = side; }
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
    if (tk.em) anim(sp, [{ backgroundSize: "0% .07em" }, { backgroundSize: "100% .07em" }], tk.s, Math.max(0.3, tk.e - tk.s), { ease: "out" });
  });
  function drawCaption({ l, b, hero, zk }) {
    const a = l.start - 0.25, el = h("div", `cap ${hero ? "hero" : "z" + zk}`, txt), tx = h("div", "cap-t", el);
    speak(tokens(tx, l, "cw"), l.tokens, 0.42);
    vis(el, a, b + 0.02);
    anim(tx, [{ opacity: 0 }, { opacity: 1 }], a, 0.18);
    out(tx, b);
    
    fits.push([tx, hero ? { min: 54, max: 80, maxW: 1480, maxH: 200 } : V ? { min: 60, max: 104, maxW: 955, maxH: 385 } : zk === "W" ? { min: 50, max: 76, maxW: l === last ? 980 : 1340, maxH: 190 } : { min: 50, max: 84, maxW: 700, maxH: l === last ? 400 : 610 }]);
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

  const S0 = V ? "V" : "W", S1 = S0;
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
    const el = h("div", "ch", txt), tx = h("div", "ch-t", el), toks = x.tl.tokens;
    speak(tokens(tx, x.tl, "ew"), toks, 0.34);
    vis(el, x.S + 0.35, x.in0 + 0.12);
    anim(el, [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "0 0" }], x.S + 0.35, 0.5);
    out(el, x.in0 + 0.1, 0.2);
    fits.push([tx, { min: 56, max: V ? 108 : 96, maxW: V ? 950 : 1390, maxH: V ? 400 : 200 }]);
    runLines(x.body, x.side, x.E - 0.05, x.at, x.punch);
  });
  if (RC) runLines(RC.lines, S0, OU.start - 0.1);
  const last = OU.lines[OU.lines.length - 1], ctaAt = last.start - 0.35, fin = OU.lines.slice(0, -1);
  fin.forEach((l, k) => { const b = fin[k + 1] ? fin[k + 1].start - 0.12 : last.start - 0.15; if (V || K.lineSlots(l.id).length) return runLines([l], S1, b); push(l.start - 0.42, "plain"); bigLine(l, l.start - 0.1, b); });
  const OPEN = K.B.ending === "open"; /* the last tag begins to turn, and the Short stops before the name */
  if (OPEN) { push(ctaAt, "tag", { mark: "tag", it: { title: "Santa", body: "" }, l: last, zk: S1 }); push(last.start, "tag", { mark: "turn", l: last, zk: S1 }); }
  else { const s = K.lineSlots(last.id)[0]; if (s != null && PIC[s]) push(ctaAt, "photo", { slot: s, l: last, zk: S1 }); else push(ctaAt, "sign", { mark: "sign", it: { title: "I know it was you.", body: "To: my Santa" }, l: last, zk: S1 }); }
  caps.push({ l: last, b: total + 1, zk: S1 });
  const ctaW = h("div", "gt-cta", stage);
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
    if (p && q.kind === "photo" && p.slot === q.slot && p.zk === q.zk) return;
    q.marks = q.mark ? [{ ...q }] : [];
    RUN.push(q);
  });
  const D = 1.15;
  RUN.forEach((q, k) => {
    q.t1 = RUN[k + 1] ? RUN[k + 1].t : total + 5;
    q.d = Math.min(D, (q.t1 - q.t) * 0.9);
    q.zoomOut = k % 2;
    if (q.kind === "photo") K.useClip(q.slot, q.t, Math.min(total + 1, q.t1 + D + 0.05));
    if (k) cue(q.t, "whoosh", q.kind === "chap" ? 0.2 : 0.08);
  });
  /* where a picture is, and how it melts into the room */
  const ZN = V ? { V: [0, 0, 1080, 1270] } : { W: [0, 0, 1920, 1080] };
  const MASK = {};
  for (const [k, [, , zw, zh]] of Object.entries(ZN)) {
    const w = zw >> 2, hh = zh >> 2, [c, g] = off(w, hh), d = g.createImageData(w, hh);
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const X = x * 4, Y = y * 4, s = V ? 1 : clamp(Math.min(X, zw - X) / 210, 0, 1), b = clamp((zh - 10 - Y) / (V ? 300 : 330), 0, 1); d.data[(y * w + x) * 4 + 3] = 255 * smooth(b) * (0.35 + 0.65 * smooth(s)); }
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
    g.fillStyle = "rgba(255,150,70,.07)"; g.fillRect(0, 0, zw, zh); if (!V) { const sh = g.createLinearGradient(0, 470, 0, 850); sh.addColorStop(0, "rgba(28,10,14,0)"); sh.addColorStop(1, "rgba(28,10,14,.78)"); g.fillStyle = sh; g.fillRect(0, 470, zw, zh - 470); }
    g.globalCompositeOperation = "destination-in"; g.drawImage(MASK[q.zk], 0, 0, zw, zh);
    c.drawImage(oP, x, y);
  }
  const BX = { W: [960, 350, 0.92], V: [540, 640, 1.02] };
  const page = (c, t, q) => {
    if (q.kind === "photo") return photo(c, t, q);
    if (q.kind === "name" || q.kind === "chap") return SCENES[q.kind](c, t, q);
    if (!q.mark) return;
    const [x, y, s] = BX[q.zk]; c.save(); c.translate(x, y); c.scale(s, s); SCENES[q.kind](c, t, q); c.restore();
  };
  /* one picture warms into the next: a slow soft dissolve that starts where the light is; never a cut, never a blink */
  const [oA, gA] = off(W, H), [oB, gB] = off(W, H), MW = V ? 54 : 96, MH = V ? 96 : 54, [mA, gM] = off(MW, MH), dM = gM.createImageData(MW, MH);
  const FIELD = BOK.slice(0, 7), FD = new Float32Array(MW * MH); { let mx = 0, mn = 9; for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) { let d = 9; for (const b of FIELD) d = Math.min(d, Math.hypot(x / MW - b.x / W, (y / MH - b.y / H) * (V ? 1.7 : 0.6))); FD[y * MW + x] = d; mx = Math.max(mx, d); mn = Math.min(mn, d); } for (let i = 0; i < FD.length; i++) FD[i] = (FD[i] - mn) / (mx - mn); }
  const wipe = (g, e, inn) => { for (let i = 0; i < FD.length; i++) { const a = smooth(clamp((e * 1.7 - FD[i]) / 0.7, 0, 1)); dM.data[i * 4 + 3] = 255 * (inn ? a : 1 - a); } gM.putImageData(dM, 0, 0); g.globalCompositeOperation = "destination-in"; g.imageSmoothingQuality = "high"; g.drawImage(mA, 0, 0, W, H); g.globalCompositeOperation = "source-over"; };
  const layer = (g, f) => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H); g.save(); f(); g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; };
  function frame(t) {
    let k = RUN.length - 1;
    while (k > 0 && RUN[k].t > t) k--;
    const q = RUN[k], pv = RUN[k - 1], p = pv ? clamp((t - q.t) / q.d, 0, 1) : 1;
    world(cx, t);
    if (p >= 1) { if (q.kind === "photo") return photo(cx, t, q); layer(gA, () => page(gA, t, q)); cx.drawImage(oA, 0, 0); return; }
    const e = easeInOut(p), over = q.kind === "photo" && pv.kind === "photo";
    layer(gB, () => page(gB, t, pv)); if (!over) wipe(gB, e, false);
    cx.drawImage(oB, 0, 0);
    layer(gA, () => page(gA, t, q)); wipe(gA, e, true);
    cx.drawImage(oA, 0, 0);
  }

  /* ================= Pip: the channel's own mascot, always the original ================= */
  const host = K.mascot(stage, { size: 300 });
  host.el.classList.add("gt-host");
  const HX = V ? 170 : 150, HY = V ? 1742 : 926, HZ = V ? 0.72 : 0.58;
  let was = [HX, HY];
  const go = (t, x, y, k) => { host.place(t, 0.2, ...was, 0.001); host.place(t + 0.21, 0.001, x, y, 0.001).place(t + 0.23, 0.5, x, y, k, "springSoft"); was = [x, y]; };
  host.place(-0.02, 0.001, HX, HY, HZ);
  if (!V) { host.place(HK.end - 0.2, 0.22, HX, HY, 0.001); go(IT.start - 0.35, W / 2, 390, 1.2); go((IT.lines[1] || WS.lines[0]).start - 0.45, HX, HY, HZ); host.hop(IT.lines[0].start + 0.6); }
  SEC.forEach((x) => { const l = x.body[x.body.length - 1]; if (l) host.react(l.start + 0.8, "love", { hold: 1.5 }); });
  host.react(last.start + 0.4, "love", { hold: 1.6 });

  /* ================= measure and run ================= */
  caps.forEach(drawCaption);
  await K.ready();
  await E.frame();
  fits.forEach(([el, o]) => K.fit(el, o));
  hook((t) => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; frame(t); snow(cx, t); lights(cx, t); gifts(cx, t); });
  K.ctaBursts(cta, ctaW);
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
