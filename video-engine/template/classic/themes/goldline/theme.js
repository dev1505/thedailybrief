/* Goldline: one thin golden line is the voice of a machine that is one light-day away. It runs through every scene of the film and never leaves it.
   While data comes home it moves; while only the empty tone arrives it is dead flat; it wakes. Pictures are made of it: they rise out of the line row by
   row, as Voyager's pictures came home, and sink back into it; one picture becomes the next while a golden row climbs through it.
   16:9: picture beside the words, sides change with the chapter, the line below both, Pip sits on it; while a clip's own sound plays the words step away
   and the picture glides to the middle. 9:16: picture, line, words. A scene without a picture: the line has the screen, its last seconds stand behind it.

   HOW TO STEER THE LINE, in the script's # IMAGES list (a slot that starts with "Line" needs no file):
     60. Line (state: alive)                       from this scene on the line moves
     60. Line (state: alive) (then: flat @stopped) … and dies when the word "stopped" is spoken (the last data runs out of the picture first)
     67. Line (state: flat) (then: wake @home)     flat, then slowly, over 4 seconds, first a few faint signs, then full life
     (state: …) and (then: …) also work on a picture or a clip:  6. Clip: A radio dish (state: flat)
   alive | flat | wake. A state stays until the next one, whatever is on screen. The film begins alive.
   (big: WHY?) puts short words into a Line scene ("/" breaks the line). Same slot on two lines = one scene that goes on.
   A picture: (tag: small note) (x: 0.5) (y: 0.4) = the point that must stay in view. Nothing else of a label is shown. Every frame is a pure function of t. */
(async () => {
  const { anim, set, hook, clamp, lerp } = E;
  const { B, T, total, h, esc, IMG } = K;
  const V = !!K.VERTICAL, W = V ? 1080 : 1920, H = V ? 1920 : 1080, GOLD = "#ffc65c", INK = "#fff8ea";
  const stage = K.$("#stage"); document.body.classList.add(V ? "gl-v" : "gl-h");
  const S01 = (p) => ((p = clamp(p, 0, 1)), p * p * (3 - 2 * p)), sm = (t, a, b) => S01((t - a) / (b - a || 1e-6)), sine = (p) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(p, 0, 1)), S5 = (p) => ((p = clamp(p, 0, 1)), p * p * p * (p * (p * 6 - 15) + 10));
  const hash = (i, k = 1) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  await Promise.all(["800 90px Jost", "600 40px Jost", "700 40px Jost", "500 24px MartianMono"].map((f) => document.fonts.load(f, "Aa8“").catch(() => null)));
  const cv = h("canvas", "gl-cv qa-skip", stage); cv.width = W; cv.height = H; const c = cv.getContext("2d"), txt = h("div", "gl-txt", stage);
  const off = (w, hh) => { const e = document.createElement("canvas"); e.width = Math.max(1, Math.round(w)); e.height = Math.max(1, Math.round(hh)); return [e, e.getContext("2d")]; };

  /* ================= pictures and what their labels say ================= */
  const PIC = {}, META = {}, SLOT = {};
  await Promise.all(Object.keys(IMG).map((s) => new Promise((ok) => { const im = new Image(); im.onload = () => { PIC[s] = im; ok(); }; im.onerror = ok; im.src = IMG[s].src; })));
  (function walk(o, d) { if (!o || typeof o !== "object" || d > 7) return; if (Array.isArray(o)) return o.forEach((x) => walk(x, d + 1)); if (typeof o.id === "string" && o.slot != null) SLOT[o.id] = [].concat(o.slot).map(String); for (const k of Object.keys(o)) if (k !== "images" && o[k] && typeof o[k] === "object") walk(o[k], d + 1); })(B, 0);
  const metaOf = (s) => (META[s] ||= (() => {
    const l = String((B.images && B.images[s] && B.images[s].label) || ""), g = (k) => { const m = new RegExp(`\\(${k}: ([^)]+)\\)`).exec(l); return m ? m[1].trim() : ""; }, n = (k, d) => (g(k) === "" ? d : +g(k)), th = /^(\w+)\s*@\s*(.+)$/.exec(g("then"));
    return { line: /^(?:scene \d+: *)?line\b/i.test(l), state: g("state"), then: th ? { v: th[1], at: th[2] } : g("then") ? { v: g("then"), at: "" } : null, big: g("big"), tag: g("tag"), x: n("x", 0.5), y: n("y", 0.4) };
  })());
  const isClip = (s) => K.isClip(s) && !metaOf(s).line, lenOf = (s) => (isClip(s) ? IMG[s].clip.n / (IMG[s].clip.fps || 30) : Infinity);

  /* ================= the lines, word by word ================= */
  const strip = (w) => String(w).toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""), curly = (w) => String(w).replace(/^"/, "“").replace(/"([.,!?]*)$/, "”$1").replace(/'/g, "’");
  const TK = {}, tk = (l) => (TK[l.id] ||= l.tokens.flatMap((k) => { const w = k.w.split(/\s+/).filter(Boolean), n = w.reduce((a, x) => a + x.length + 1, 0); let a = 0; return w.map((x) => { const s = k.s + ((k.e - k.s) * a) / n; a += x.length + 1; return { w: x, s, e: k.s + ((k.e - k.s) * a) / n, em: k.em }; }); }));
  const LSND = {}; [B.hook, B.intro, B.workspace, B.prep, B.board, ...B.sections.map((s) => [s.title, ...(s.lines || [])]), B.takeaways, B.recap, B.outro].forEach((g) => (Array.isArray(g) ? g : []).forEach((l) => { if (l && l.sounds) LSND[l.id] = l.sounds; }));
  const said = (q, s) => { const w = strip(s.split(/\s+/)[0]); for (const l of q.lines) { const k = tk(l).filter((x) => strip(x.w) === w || (w.length > 3 && strip(x.w).startsWith(w))).pop(); if (k) return k; } return null; };

  /* ================= the story as pages ================= */
  const P = []; let prevEnd = -1, side = -1, chap = 0, sideOf = -1;
  const page = (o) => { P.push({ chap, m: o.slot ? metaOf(o.slot) : {}, ...o }); return P[P.length - 1]; };
  const turn = () => { if (sideOf !== chap) { side = V ? 0 : -side; sideOf = chap; } return side; }; // where the picture stands, 1 = right
  function story(l) {
    const ss = (SLOT[l.id] || K.lineSlots(l.id).map(String)).filter((s) => PIC[s] || metaOf(s).line), last = P[P.length - 1];
    if (!ss.length) { if (last && last.kind === "line" && last.chap === chap) { last.lines.push(l); prevEnd = l.end; return; } page({ kind: "line", side: 0, lines: [l], pref: Math.max(prevEnd + 0.05, l.start - 0.9), lo: prevEnd, hi: l.start - 0.2 }); prevEnd = l.end; return; }
    const s = ss[0], ln = metaOf(s).line; if (last && last.slot === s && last.kind !== "name") last.lines.push(l);
    else page({ kind: ln ? "line" : "pic", slot: s, side: ln ? 0 : turn(), lines: [l], pref: Math.max(prevEnd + 0.08, l.start - 0.95), lo: prevEnd - 0.05, hi: l.start + 0.2 });
    prevEnd = l.end;
  }
  const HK = T("hook"), OU = T("outro"), [IT, WS, PR, BD, RC] = ["intro", "workspace", "prep", "board", "recap"].map((k) => (V ? null : T(k)));
  HK.lines.forEach(story);
  if (IT) { const l = IT.lines[0], s = (SLOT[l.id] || [])[0]; chap++; page({ kind: "name", side: 0, slot: s && metaOf(s).line ? s : undefined, lines: [l], pref: Math.max(prevEnd + 0.05, l.start - 1.7), lo: prevEnd, hi: l.start - 0.4 }); prevEnd = l.end; IT.lines.slice(1).forEach(story); }
  if (WS || PR) { chap++; [WS, PR].forEach((b) => b && b.lines.forEach(story)); } if (BD) { chap++; BD.lines.forEach(story); }
  B.sections.forEach((s, i) => { const b = T(`sec-${i}`); if (!b) return; chap++; b.lines.forEach(story); });
  if (RC) { chap++; RC.lines.forEach(story); } chap++;
  const LASTL = OU.lines[OU.lines.length - 1];
  OU.lines.forEach((l) => { const ask = !V && tk(l).some((k) => /^subscri/.test(strip(k.w))); if (!ask) return story(l); const s = (SLOT[l.id] || [])[0]; page({ kind: "end", side: 0, slot: s && metaOf(s).line ? s : undefined, lines: [l], pref: Math.max(prevEnd + 0.05, l.start - 1), lo: prevEnd, hi: l.start - 0.2 }); prevEnd = l.end; });

  /* how one scene becomes the next: [seconds, share after which the new picture shows, share until which the old one does] */
  P.forEach((q, i) => { const pv = P[i - 1], to = q.kind === "pic", from = pv && pv.kind === "pic"; q.by = !i ? "none" : from && to && pv.side === q.side ? "scan" : "line"; const D = { none: [0.001, 0, 0], scan: [1.5, 0, 1], line: from && to ? [2.0, 0.34, 0.56] : from ? [1.7, 0, 0.8] : to ? [1.6, 0.06, 0] : [1.7, 0, 0] }[q.by]; q.d = D[0]; q.in = D[1] * D[0]; q.out = D[2] * D[0]; });
  /* every change has a time it likes and a little room, so that no clip is ever held on its last frame */
  const b = P.map((q, i) => (i ? clamp(q.pref, q.lo, Math.max(q.lo, q.hi)) : -2)), show = (i) => (i < P.length - 1 ? b[i + 1] + P[i + 1].out : total) - (i ? b[i] + P[i].in : 0), lim = (i, x) => clamp(x, P[i].lo, Math.max(P[i].lo, P[i].hi));
  for (let n = 0; n < 900; n++) for (let i = 0; i < P.length - 1; i++) { const q = P[i], clip = q.kind === "pic" && isClip(q.slot), over = clip ? show(i) - lenOf(q.slot) - 0.02 : 0, under = (clip ? Math.min(4.05, lenOf(q.slot)) : 2) - show(i); if (over > 0.001) { const x = i ? lim(i, b[i] + over * 0.7) : b[0], d = x - b[i]; b[i] = x; b[i + 1] = lim(i + 1, b[i + 1] - Math.max(0, over - d) - over * 0.15); } else if (under > 0.001 && i) { b[i] = lim(i, b[i] - under * 0.5); b[i + 1] = lim(i + 1, b[i + 1] + under * 0.5); } }
  P.forEach((q, i) => { q.i = i; q.t = b[i]; q.t1 = i < P.length - 1 ? b[i + 1] : total + 9; q.clip = q.kind === "pic" && isClip(q.slot); });
  const ENDQ = (q) => Math.min(q.t1, total);
  P.forEach((q, i) => { const n = P[i + 1]; if (q.clip) K.useClip(q.slot, i ? q.t + q.in : 0, Math.min(total + 1, q.t1 + (n ? n.out : 0)), true);
    q.gw = []; q.lines.forEach((l, j) => { const nx = q.lines[j + 1], z = nx ? nx.start - 1.35 : q.t1 - 0.3, a = l.end + 0.1; if ((LSND[l.id] || []).length && (nx ? nx.start : q.t1) - l.end > 1.15) q.gw.push([a, nx ? z : q.t1 - 0.3]); }); });
  const gOf = (q, t) => q.gw.reduce((g, [a, z]) => Math.max(g, sine((t - a) / 1.35) * (1 - sine((t - z) / 1.2))), 0);
  window.__pages = P.map((q, i) => ({ kind: q.kind, slot: q.slot, side: q.side, by: q.by, t: +q.t.toFixed(2), d: q.d, show: +show(i).toFixed(2), len: q.slot ? +lenOf(q.slot).toFixed(2) : null, gw: q.gw.map((x) => +x[0].toFixed(1)) }));

  /* ================= the voice: how alive the line is, at every place and time ================= */
  const EV = [{ t: -9, T: 1, v: 1, k: "alive" }]; { let now = 1; const say = (v, t) => { const to = v === "flat" ? 0 : 1; if (to === now) return; EV.push({ t, T: v === "flat" ? 0.55 : v === "wake" ? 4 : 2, v: to, k: v, go: v === "flat" ? 1.0 : v === "wake" ? 1.2 : 0.8 }); now = to; }; P.forEach((q) => { const m = q.m; if (m.state) { if (!q.i) { EV[0].v = now = m.state === "flat" ? 0 : 1; } else say(m.state, q.t + 0.1); } if (m.then) { const k = m.then.at ? said(q, m.then.at) : null; say(m.then.v, k ? k.s + 0.12 : q.lines[q.lines.length - 1].start); } }); }
  EV.sort((a, z) => a.t - z.t); window.__voice = EV;
  /** 0 flat .. 1 full life. A change runs along the line from the left, where the data comes in */
  const life = (x, t) => { let v = EV[0].v; for (let i = 1; i < EV.length; i++) { const e = EV[i], u = (t - e.t - (x / W) * e.go) / e.T; if (u <= 0) break; v = lerp(v, e.v, e.k === "wake" ? S01(u) ** 1.7 : S01(u)); } return v; };
  /** the data itself: short packets of waves, one after another, some busy, some nearly silent; -1..1 */
  const packet = (u, len, k) => { const n = Math.floor(u / len), f = u / len - n, a = hash(n, k), cyc = 2 + Math.floor(hash(n, k + 1) * 6); return Math.sin(f * cyc * 6.28318) * Math.sin(Math.PI * f) ** 2 * (a < 0.28 ? 0.12 : 0.3 + 0.7 * a); };
  const LK = V ? 0.8 : 1, data = (x, t) => 0.72 * packet(x / LK - t * 190, 330, 3) + 0.34 * packet(x / LK - t * 118 + 90, 141, 7) + 0.10 * Math.sin(x * 0.011 - t * 1.9);

  /* where the line runs on each kind of page, how high its waves are, how much of its past stands behind it */
  const ROW = (q) => (q.kind === "pic" ? (V ? [1200, 24, 0] : [905, 30, 0]) : q.kind === "name" ? [700, 46, 0] : q.kind === "end" ? [600, 62, 0] : q.m.big ? (V ? [980, 90, 0] : [610, 74, 0]) : V ? [900, 190, 1] : [560, 150, 1]);
  const pageAt = (t) => { let k = P.length - 1; while (k > 0 && P[k].t > t) k--; return k; };
  function rowAt(t, k = pageAt(t)) { const q = P[k], R = ROW(q), g = gOf(q, t); let o = [...R]; if (k && t < q.t + 1.9) { const A = ROW(P[k - 1]), e = S5((t - q.t) / 1.9); o = o.map((v, i) => lerp(A[i], v, e)); } o[1] *= 1 + (q.kind === "pic" ? 1.1 : 0.28) * g; if (!V && q.kind === "pic") o[0] += 28 * g; return o; }
  const lineY = (x, t, R) => { const e = (x - W / 2) / (W * 0.5), env = lerp(1, 0.25 + 0.75 * Math.exp(-3.2 * e * e), R[2]), v = life(x, t); return R[0] + R[1] * env * v * data(x, t); };

  /* ================= space: three depths of small stars ================= */
  const [TW, THH] = [1200, 1200], TILE = [[260, 0.9, 0.34], [120, 1.25, 0.5], [34, 1.9, 0.8]].map(([n, r, a], j) => { const [e, g] = off(TW, THH); for (let i = 0; i < n; i++) { const x = 20 + hash(i, 11 + j) * (TW - 40), y = 20 + hash(i, 21 + j) * (THH - 40), q = hash(i, 31 + j), z = r * (0.7 + 0.8 * q * q), G = g.createRadialGradient(x, y, 0, x, y, z * 3); const col = hash(i, 41 + j) > 0.35 ? "255,240,212" : "190,212,255"; G.addColorStop(0, `rgba(${col},${a * (0.35 + 0.65 * q)})`); G.addColorStop(0.35, `rgba(${col},${a * 0.3 * q})`); G.addColorStop(1, `rgba(${col},0)`); g.fillStyle = G; g.fillRect(x - z * 3, y - z * 3, z * 6, z * 6); } return e; });
  const panAt = (t) => { let x = 7 * t; for (const q of P) { if (!q.i) continue; if (q.t > t) break; x += 170 * S5((t - q.t) / (q.d + 0.9)); } return x; };
  function space(t, a) { const x = panAt(t); c.globalAlpha = a; TILE.forEach((e, j) => { const k = [0.22, 0.5, 1][j], ox = -(((x * k) % TW) + TW) % TW, oy = -((t * 0.7 * k) % THH); for (let i = ox; i < W; i += TW) for (let y = oy; y < H; y += THH) c.drawImage(e, i, y); }); c.globalAlpha = 1; }

  /* ================= drawing the line ================= */
  const STEP = 3;
  const path = (R, t, dy = 0, k = 1) => { const L = []; for (let x = -12; x <= W + 12; x += STEP) L.push([x, lineY(x, t, R) * k + dy]); return L; };
  const trace = (L) => { c.beginPath(); L.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); };
  function voice(t, R, lit) {
    /* its last seconds, standing behind it like a landscape */
    if (R[2] > 0.01) for (let k = 14; k >= 1; k--) { const s = 1 - k * 0.035, RR = [R[0] - R[1] * (V ? 2.7 : 2.5) * (1 - (1 - k / 15) ** 1.35), R[1] * s * 0.95, 1], L = []; for (let x = -12; x <= W + 12; x += 5) L.push([x, lineY(x, t - k * 0.42, RR)]); const bot = RR[0] + 46; c.globalAlpha = R[2]; const G = c.createLinearGradient(0, RR[0] - 40, 0, bot); G.addColorStop(0, "rgba(4,5,10,.9)"); G.addColorStop(1, "rgba(4,5,10,0)"); trace(L); c.lineTo(W + 12, bot); c.lineTo(-12, bot); c.closePath(); c.fillStyle = G; c.fill(); const A = 0.8 * (1 - k / 17) ** 1.25 * R[2], M = c.createLinearGradient(0, 0, W, 0); M.addColorStop(0, "rgba(255,184,63,0)"); M.addColorStop(0.18 + 0.012 * k, "rgba(255,190,80,1)"); M.addColorStop(0.82 - 0.012 * k, "rgba(255,190,80,1)"); M.addColorStop(1, "rgba(255,184,63,0)"); trace(L); c.globalAlpha = A; c.lineWidth = 1.6; c.strokeStyle = M; c.stroke(); }
    c.globalAlpha = 1; if (R[2] > 0.01) { const G = c.createLinearGradient(0, R[0] - 30, 0, R[0] + 90); G.addColorStop(0, `rgba(4,5,10,${0.85 * R[2]})`); G.addColorStop(1, "rgba(4,5,10,0)"); trace(path(R, t)); c.lineTo(W + 12, R[0] + 90); c.lineTo(-12, R[0] + 90); c.closePath(); c.fillStyle = G; c.fill(); }
    const L = path(R, t), alive = life(W * 0.45, t), pw = lerp(0.62, 1, alive) * lit; c.save(); c.globalCompositeOperation = "lighter"; c.lineJoin = "round"; c.lineCap = "round";
    { const G = c.createLinearGradient(0, R[0] - 130, 0, R[0] + 130); G.addColorStop(0, "rgba(255,184,63,0)"); G.addColorStop(0.5, `rgba(255,170,50,${0.10 * pw})`); G.addColorStop(1, "rgba(255,184,63,0)"); c.fillStyle = G; c.fillRect(0, R[0] - 130, W, 260); }
    trace(L); for (const [w, a, col] of [[30, 0.045, "255,170,50"], [15, 0.09, "255,176,60"], [7, 0.22, "255,190,80"], [3.2, 0.95, "255,205,110"], [1.4, 0.9, "255,246,225"]]) { c.lineWidth = w * (V ? 1.15 : 1); c.strokeStyle = `rgba(${col},${a * pw})`; c.stroke(); }
    /* a drop of light runs along it now and then, and with every change of scene */
    const drop = (x, a) => { if (x < -60 || x > W + 60 || a <= 0.01) return; const y = lineY(x, t, R), G = c.createRadialGradient(x, y, 0, x, y, 70); G.addColorStop(0, `rgba(255,244,214,${a})`); G.addColorStop(0.12, `rgba(255,210,120,${a * 0.6})`); G.addColorStop(1, "rgba(255,184,63,0)"); c.fillStyle = G; c.fillRect(x - 70, y - 70, 140, 140); };
    const k = pageAt(t), q = P[k]; if (k) { const p = (t - q.t) / (q.d + 0.3), pv = P[k - 1], X = (z) => (z.kind === "pic" ? boxOf(z, z === pv ? q.t : q.t + q.d).cx : W / 2); if (p > 0 && p < 1) { const xa = X(pv), xb = X(q), e = S5(p); drop(Math.abs(xa - xb) < 40 ? lerp(-40, W + 40, e) : lerp(xa, xb, e), Math.sin(Math.PI * p) ** 0.7); } }
    c.restore();
  }

  /* ================= pictures: rows of light that come out of the line ================= */
  const MY = 462, BWT = 1150, PH = V ? 960 : 690, EDGE = V ? 96 : 104, ROWH = V ? 10 : 8;
  function boxOf(q, t) {
    const im = PIC[q.slot], ar = im.width / im.height, g = gOf(q, t); let w, hh;
    if (V) { w = !q.clip ? W : ar < 0.8 ? 900 : W + 150; hh = clamp(w / ar, q.clip ? 760 : 600, PH); return { cx: W / 2, cy: 185 + PH / 2 + 10 * g, w, h: hh, k: 1, g }; }
    if (ar >= 1.05) { w = BWT; hh = w / ar; if (hh > PH) { hh = PH; w = Math.max(hh * ar, 900); } } else { hh = PH; w = clamp(hh * ar, 600, 820); }
    const k = 1 + g * clamp(Math.min(1500 / w, 800 / hh) - 1, 0, 0.3), c0 = q.side < 0 ? 40 + w / 2 : W - 40 - w / 2; return { cx: lerp(c0, W / 2, g), cy: MY + 14 * g, w, h: hh, k, g };
  }
  const frameOf = (q, t) => (q.clip && K.clipFrame(q.slot, t)) || PIC[q.slot], TMP = {}, MASK = {};
  const maskOf = (w, hh) => (MASK[w + "x" + hh] ||= (() => { const [e, g] = off(w, hh), I = g.createImageData(w, hh), ax = V ? (w > W ? 4 : w < W ? EDGE : 60) : EDGE, f = (d, z) => S01(d / z); for (let y = 0; y < hh; y++) { const my = f(Math.min(y, hh - 1 - y), EDGE); for (let x = 0; x < w; x++) I.data[(y * w + x) * 4 + 3] = 255 * my * f(Math.min(x, w - 1 - x), ax); } g.putImageData(I, 0, 0); return e; })());
  /* a picture of black space whose black is a little grey would stand there as a box: its own black is taken down to ours */
  const BLACK = {}, blackOf = (s) => (BLACK[s] ??= (() => { const [, g] = off(24, 24), N = 24; g.drawImage(PIC[s], 0, 0, N, N); const D = g.getImageData(0, 0, N, N).data, L = []; for (let i = 0; i < N * N; i++) { const x = i % N, y = (i / N) | 0; if (x < 2 || y < 2 || x > N - 3 || y > N - 3) L.push((D[i * 4] * 0.3 + D[i * 4 + 1] * 0.59 + D[i * 4 + 2] * 0.11) / 255); } L.sort((a, z) => a - z); const m = L[Math.floor(L.length * 0.7)]; if (m > 0.24 || m - L[Math.floor(L.length * 0.15)] > 0.085) return ""; const b = m + 0.015, c0 = 1 + (2 * b) / (1 - b); return `brightness(${(1 / (1 - b) / c0).toFixed(4)}) contrast(${c0.toFixed(4)})`; })());
  /** the picture of a page at time t, with its melted edge, on a canvas of its own */
  function made(q, t, id) {
    const bx = boxOf(q, t), w = Math.round(bx.w), hh = Math.round(bx.h), im = frameOf(q, t), iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, z = q.clip ? 1 : 1.02 + (V ? 0.18 : 0.1) * clamp((t - q.t) / Math.max(7, ENDQ(q) - q.t + 1.5), 0, 1), s = Math.max(w / iw, hh / ih) * z, cw = w / s, ch = hh / s;
    let e = TMP[id]; if (!e || e[0].width !== w || e[0].height !== hh) e = TMP[id] = off(w, hh); const g = e[1]; g.globalCompositeOperation = "copy"; g.imageSmoothingQuality = "high"; g.filter = blackOf(q.slot) || "none"; g.drawImage(im, (iw - cw) * q.m.x, (ih - ch) * q.m.y, cw, ch, 0, 0, w, hh); g.filter = "none"; g.globalCompositeOperation = "destination-in"; g.drawImage(maskOf(w, hh), 0, 0); return { e: e[0], bx, w, h: hh, mix: blackOf(q.slot) ? "lighten" : "source-over" };
  }
  /** the light a picture throws into space */
  const [GL, gg] = off(24, 16), [GM, gm] = off(24, 16); { const I = gm.createImageData(24, 16); for (let y = 0; y < 16; y++) for (let x = 0; x < 24; x++) I.data[(y * 24 + x) * 4 + 3] = 255 * Math.max(0, 1 - Math.hypot((x - 11.5) / 11.5, (y - 7.5) / 7.5)) ** 1.4; gm.putImageData(I, 0, 0); }
  function glowOf(m, a) { if (a < 0.01) return; gg.globalCompositeOperation = "copy"; gg.imageSmoothingQuality = "high"; gg.drawImage(m.e, 0, 0, 24, 16); gg.globalCompositeOperation = "destination-in"; gg.drawImage(GM, 0, 0); c.save(); c.globalAlpha = 0.5 * a; c.imageSmoothingQuality = "high"; const w = m.w * m.bx.k * 1.5, hh = m.h * m.bx.k * 1.6; c.drawImage(GL, m.bx.cx - w / 2, m.bx.cy - hh / 2, w, hh); c.restore(); }
  /** one golden row, a little restless; n = its number, r = how restless (px) */
  function row(x0, x1, y, n, r, a, t) { if (a < 0.01) return; c.globalAlpha = a; c.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40, env = Math.sin(Math.PI * u), v = hash(Math.floor(u * 40) + n * 7, 5) * (0.6 + 0.4 * Math.sin(t * 6 + n + i)); i ? c.lineTo(lerp(x0, x1, u), y - v * r * env) : c.moveTo(x0, y); } c.stroke(); }
  /** u: 0 = nothing but the line, 1 = the whole picture. Its top row leaves the line first; on the way back the lowest one goes home first */
  function rise(m, u, t, R) {
    const { bx, e } = m, w = bx.w * bx.k, hh = bx.h * bx.k, x0 = bx.cx - w / 2, y0 = bx.cy - hh / 2; if (u >= 1) { glowOf(m, 1); c.globalCompositeOperation = m.mix; c.drawImage(e, x0, y0, w, hh); c.globalCompositeOperation = "source-over"; return; } if (u <= 0) return;
    glowOf(m, S01((u - 0.55) / 0.45)); const n = Math.ceil(m.h / ROWH), G = c.createLinearGradient(x0, 0, x0 + w, 0); G.addColorStop(0, "rgba(255,190,80,0)"); G.addColorStop(0.14, "rgba(255,206,112,1)"); G.addColorStop(0.86, "rgba(255,206,112,1)"); G.addColorStop(1, "rgba(255,190,80,0)"); c.strokeStyle = G; c.lineWidth = 1.7;
    for (let j = 0; j < n; j++) { const k = j / (n - 1), p = S01((u * 1.55 - 0.55 * k) / 1), sy = j * ROWH, sh = Math.min(ROWH, m.h - sy), y = lerp(R[0], y0 + sy * bx.k, p); if (p <= 0) continue; const a = S01((p - 0.25) / 0.6); if (a > 0.01) { c.globalAlpha = a; c.globalCompositeOperation = m.mix; c.drawImage(e, 0, sy, m.w, sh, x0, y, w, sh * bx.k + (p > 0.98 ? 0.6 : 0)); c.globalCompositeOperation = "source-over"; } if (j % 2 === 0 && p < 1) row(x0 + w * 0.02, x0 + w * 0.98, y, j, 26 * (1 - p) * (0.3 + p), (1 - p) ** 0.8 * S01(p / 0.12) * 0.85, t); }
    c.globalAlpha = 1;
  }
  /** a golden row climbs from the line through the picture: under it stands the new one, above it still the old */
  function scan(A, Z, u, t) {
    const top = Math.min(A.bx.cy - A.bx.h * A.bx.k / 2, Z.bx.cy - Z.bx.h * Z.bx.k / 2), bot = Math.max(A.bx.cy + A.bx.h * A.bx.k / 2, Z.bx.cy + Z.bx.h * Z.bx.k / 2), S = V ? 210 : 170, y = lerp(bot + S / 2, top - S / 2, sine(u)); glowOf(A, 1 - S01(u)); glowOf(Z, S01(u));
    const part = (m, up) => { const { bx, e } = m, w = bx.w * bx.k, hh = bx.h * bx.k, x0 = bx.cx - w / 2, y0 = bx.cy - hh / 2, n = Math.ceil(m.h / ROWH); let run = null; const flush = () => { if (run) { c.globalAlpha = 1; c.drawImage(e, 0, run[0], m.w, run[1] - run[0], x0, y0 + run[0] * bx.k, w, (run[1] - run[0]) * bx.k); run = null; } }; for (let j = 0; j < n; j++) { const sy = j * ROWH, sh = Math.min(ROWH, m.h - sy), Y = y0 + (sy + sh / 2) * bx.k, d = (Y - y) / S + 0.5, k = up ? 1 - S01(d) : S01(d); if (k <= 0.003) { flush(); continue; } if (k >= 0.997) { run ||= [sy, sy]; run[1] = sy + sh; continue; } flush(); c.globalAlpha = k; c.drawImage(e, 0, sy, m.w, sh, x0, y0 + sy * bx.k, w, sh * bx.k); } flush(); c.globalAlpha = 1; };
    for (const [m, up] of [[A, true], [Z, false]]) { c.globalCompositeOperation = m.mix; part(m, up); } c.globalCompositeOperation = "source-over";
    const w = lerp(A.bx.w * A.bx.k, Z.bx.w * Z.bx.k, u) * 0.96, x0 = lerp(A.bx.cx, Z.bx.cx, u) - w / 2, G = c.createLinearGradient(x0, 0, x0 + w, 0); G.addColorStop(0, "rgba(255,190,80,0)"); G.addColorStop(0.16, "rgba(255,206,112,1)"); G.addColorStop(0.84, "rgba(255,206,112,1)"); G.addColorStop(1, "rgba(255,190,80,0)"); c.strokeStyle = G; c.save(); c.globalCompositeOperation = "lighter"; for (let i = -4; i <= 4; i++) { const yy = y + i * 17; if (yy < top + 20 || yy > bot - 20) continue; c.lineWidth = i ? 1.4 : 2.6; row(x0, x0 + w, yy, i + 9, 22 * (1 - Math.abs(i) / 5), Math.sin(Math.PI * u) ** 0.6 * (i ? 0.5 * (1 - Math.abs(i) / 5) : 0.95), t); } c.restore();
  }

  /* ================= words ================= */
  const fits = [], CAPS = [], fade = (el, a, z, da = 0.5, dz = 0.4) => { set(el, { visibility: "hidden", opacity: 0 }, 0); if (a <= 0) set(el, { visibility: "visible", opacity: 1 }, 0); else { set(el, { visibility: "visible" }, a); anim(el, [{ opacity: 0 }, { opacity: 1 }], a, da, { ease: "inOut", fill: "forwards" }); } if (z < total) { anim(el, [{ opacity: 1 }, { opacity: 0 }], z - dz, dz, { ease: "inOut", fill: "forwards" }); set(el, { visibility: "hidden" }, z + 0.01); } };
  function spoken(l, cls) { const el = h("div", "gl-cap " + cls, txt), tx = h("div", "tx", el); tk(l).forEach((k) => { const sp = document.createElement("span"); sp.className = "cw" + (k.em ? " em" : ""); sp.textContent = curly(k.w); tx.appendChild(sp); tx.appendChild(document.createTextNode(" ")); const dim = "rgba(255,248,234,.28)"; set(sp, { color: dim }, 0); anim(sp, [{ color: dim }, { color: k.em ? GOLD : INK }], k.s - 0.1, 0.55, { ease: "out", fill: "forwards" }); if (k.em) anim(sp, [{ textShadow: "0 0 0 rgba(255,198,92,0)" }, { textShadow: "0 0 34px rgba(255,198,92,.75)", offset: 0.35 }, { textShadow: "0 0 22px rgba(255,198,92,.28)" }], k.s - 0.1, 1.4, { ease: "inOut", fill: "forwards" }); }); return el; }
  const FULLT = V && B.full ? (() => { const k = tk(LASTL).findIndex((x) => /^full/i.test(strip(x.w))); return Math.min(k >= 0 ? tk(LASTL)[Math.max(0, k - 2)].s : LASTL.end + 0.1, total - 3.2); })() : Infinity;
  const colOf = (q) => { if (V) return { x: 64, y: 1266, w: 900, h: 350, max: 88, al: "top" }; const w = Math.min(720, W - 40 - boxOf(q, q.t).w - 56 - 84); return { x: q.side < 0 ? W - 84 - w : 84, y: 130, w, h: 660, max: 100 }; };
  const LOW = (q) => (V ? { x: 64, y: 1266, w: 940, h: 350, max: 88, al: "top" } : q.kind === "name" ? { x: 250, y: 832, w: 1420, h: 190, max: 66 } : { x: 300, y: 752, w: 1320, h: 250, max: 84 });
  function big(s, y, z, on, out, maxW, maxH) { const el = h("div", "gl-big", txt); s.split("/").forEach((r) => { const d = h("div", "", el); [...r.trim()].forEach((ch) => { const i = document.createElement("i"); i.textContent = ch === " " ? "\u00a0" : ch; d.appendChild(i); }); }); el.style.cssText = `left:0;width:${W}px;font-size:${z}px`; fits.push([el, null, () => { const w = Math.max(...[...el.children].map((d) => { const R = document.createRange(); R.selectNodeContents(d); return R.getBoundingClientRect().width; })), k = Math.min(1, maxW / w, maxH / el.offsetHeight); el.style.fontSize = Math.floor(z * k) + "px"; el.style.top = y - el.offsetHeight / 2 + "px"; }]); fade(el, on, out, 0.3, 0.6); [...el.querySelectorAll("i")].forEach((i, n) => { set(i, { opacity: 0 }, 0); anim(i, [{ opacity: 0, transform: "translateY(60px)" }, { opacity: 1, transform: "translateY(0)" }], on + 0.045 * n, 0.95, { ease: "out", fill: "forwards" }); }); return el; }
  P.forEach((q) => {
    const L = q.lines, nx = P[q.i + 1], out = nx ? q.t1 + 0.35 : 1e9, at = q.kind === "pic" ? colOf(q) : LOW(q), l0 = L[0];
    L.forEach((l, j) => {
      const n = L[j + 1], a = Math.max(!q.i && !j ? -9 : q.t + (q.by === "scan" && P[q.i - 1].gw.length ? 0.95 : Math.min(0.85, q.d * 0.5)), l.start - 0.4), gw = q.gw.find((g) => Math.abs(g[0] - l.end - 0.1) < 0.02), z = gw ? l.end + 0.5 : n ? Math.max(l.end + 0.05, n.start - 0.35) : out, el = spoken(l, q.kind === "pic" ? "col" : "low");
      el.style.cssText += `left:${at.x}px;width:${at.w}px`; fits.push([el.firstChild, { min: 34, max: at.max, maxH: at.h, maxW: at.w }, () => { el.style.top = (at.al === "top" ? at.y : at.y + (at.h - el.offsetHeight) / 2) + "px"; }]);
      CAPS.push({ el, a, s: tk(l)[0].s, e: l.end, z: Math.min(z, l === LASTL ? FULLT + 0.1 : 1e9) });
    });
    if (q.kind === "name") big(B.channel.toUpperCase().replace(/^THE (\w+) /, "THE $1 / "), 330, 330, q.t + 0.75, out, 1660, 600);
    if (q.m.big && q.kind === "line") { const k = said(q, q.m.big); big(q.m.big, V ? 560 : 330, V ? 420 : 400, k ? Math.max(q.t + 0.5, k.s - 0.2) : l0.start + 0.4, out, V ? 960 : 1640, V ? 640 : 420); }
    if (q.m.tag && q.kind === "pic") { const el = h("div", "gl-tag", txt, esc(q.m.tag)); q.lab = el; if (V) { el.style.left = "66px"; el.style.top = "138px"; } fade(el, q.t + q.d * 0.85, q.i < P.length - 1 ? q.t1 + 0.3 : 1e9, 0.7); }
    if (q.kind === "end" && !(P[q.i - 1] && P[q.i - 1].kind === "end")) { const to = P.slice(q.i).find((z) => z.kind !== "end"), z0 = to ? to.t + 0.3 : 1e9, on = (r) => (tk(l0).filter((k) => r.test(strip(k.w))).pop() || { s: l0.start }).s; [["like", "LIKE", "M2 21h4V9H2zM22 10.2c0-1.1-.9-2-2-2h-6l.95-4.5v-.3c0-.4-.17-.8-.44-1.07L13.4 1.3 7.6 7.1C7.2 7.5 7 8 7 8.5V19c0 1.1.9 2 2 2h8.6c.8 0 1.5-.5 1.8-1.2l2.5-6.2c.07-.2.1-.4.1-.7z", 130, /^like$/], ["sub", "SUBSCRIBE", "M12 22a2.4 2.4 0 0 0 2.4-2.4H9.6A2.4 2.4 0 0 0 12 22zm7-6.5V10.6c0-3.4-1.9-6.2-5.2-7V2.9a1.8 1.8 0 0 0-3.6 0v.7C6.9 4.4 5 7.2 5 10.6v4.9l-1.9 1.9v.9h17.8v-.9z", 950, /^subscri/]].forEach(([k, s, d, x, r]) => { const el = h("div", "gl-plate " + k, txt, `<svg viewBox="0 0 24 24"><path d="${d}" fill="currentColor"/></svg><div>${s}</div>`), a = on(r) - 0.4; el.style.left = x + "px"; el.style.top = "210px"; fade(el, a, z0, 0.8); anim(el, [{ translate: "0 90px" }, { translate: "0 0" }], a, 1.1, { ease: "out" }); }); }
  });
  CAPS.sort((a, z) => a.s - z.s); CAPS.forEach((k, i) => { const n = CAPS[i + 1]; if (n && n.a < k.z) { k.z = Math.min(k.z, Math.max(k.e + 0.12, n.a + 0.08)); n.a = Math.max(n.a, k.z - 0.05); } fade(k.el, k.a, k.z, 0.55, 0.35); });

  /* ================= Pip and the channel's name ================= */
  const pipW = h("div", "gl-pipw", stage), idEl = h("div", "gl-id", stage, esc(B.channel)), host = K.mascot(pipW, { size: 300 }); host.el.classList.add("gl-host");
  const HX = V ? 930 : 150, HY = V ? 1690 : 905, HZ = V ? 0.42 : 0.5; host.place(-0.02, 0.001, HX, HY, HZ);
  P.filter((q) => q.kind === "name" && !V).forEach((q) => { host.place(q.t + 0.1, 1.3, W / 2, 700, 0.62, "inOut"); host.hop(q.lines[0].start + 1.2); const n = P[q.i + 1]; if (n) host.place(n.t - 0.1, 1.6, HX, HY, HZ, "inOut"); });
  EV.forEach((e) => { if (e.k === "wake") host.hop(e.t + 1.6); }); if (!V) host.react(LASTL.start + 0.6, "love", { hold: 1.8 });
  if (FULLT < Infinity) { const pt = String(B.full).split("|").map((s) => s.trim()), el = h("div", "gl-full", stage, `<i><svg viewBox="0 0 24 24"><path d="M6.5 3.8v16.4L20.5 12z" fill="currentColor"/></svg></i><div><b>${esc(pt[0])}</b>${pt[1] ? `<em>${esc(pt[1])}</em>` : ""}</div>`); fade(el, FULLT, total + 9, 0.6); anim(el, [{ translate: "0 40px" }, { translate: "0 0" }], FULLT, 0.9, { ease: "out", fill: "forwards" }); }

  /* ================= every frame ================= */
  function frame(t) {
    const k = pageAt(t), q = P[k], pv = k ? P[k - 1] : null, p = pv ? clamp((t - q.t) / q.d, 0, 1) : 1, R = rowAt(t, k), isP = (z) => (z && z.kind === "pic" ? 1 : 0), g = Math.max(gOf(q, t), pv && p < 1 ? gOf(pv, t) : 0);
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.fillStyle = "#04050a"; c.fillRect(0, 0, W, H); space(t, 0.9);
    if (isP(q) && isP(pv) && q.by === "scan" && p < 1) scan(made(pv, t, 0), made(q, t, 1), p, t);
    else { if (isP(pv) && p < 1 && t < q.t + q.out) rise(made(pv, t, 0), 1 - (t - q.t) / q.out, t, R); if (isP(q)) rise(made(q, t, 1), pv ? (t - q.t - q.in) / (q.d - q.in) : 1, t, R); }
    voice(t, R, 1 + 0.35 * g);
    if (!V) { [pv, q].forEach((z) => { if (!z || !z.lab) return; const bx = boxOf(z, t); z.lab.style.left = Math.max(bx.cx - (bx.w * bx.k) / 2 + 40, 262) + "px"; z.lab.style.top = bx.cy + (bx.h * bx.k) / 2 + 12 + "px"; z.lab.style.color = `rgba(217,201,166,${1 - S01(bx.g * 2.5)})`; z.lab.style.textShadow = bx.g > 0.02 ? "none" : ""; }); const nm = (z) => (z && z.kind === "name" ? 1 : 0); idEl.style.opacity = (1 - lerp(nm(pv || q), nm(q), S01(p))) * (isP(q) || isP(pv) ? 1 - g : 1); }
  }
  await K.ready(); await E.frame(); fits.forEach(([el, o]) => o && K.fit(el, o)); await E.frame(); fits.forEach(([, , f]) => f());
  hook(frame);
  K.finalize();
})().catch((e) => { window.__error = String(e && e.stack ? e.stack : e); console.error(e); });
