/* Royalmint: one glowing dot is one crore. A dark mint, molten gold, and one material for the whole film: small coins on a clean square grid.
   A picture is minted: its cells turn to gold, pour over as one sheet (neighbours stay neighbours), set as the next picture in halftone gold,
   and the photograph develops out of it. Its lower edge stays liquid and drips into the treasure along the bottom, which starts almost empty and
   grows by exactly the coins that were spoken. 16:9: the whole picture tall on one side, the name, the fee as a row of twenty coins and the
   figure on the other; 9:16: the picture above, the words below. While a clip's own sound plays alone, the words step away, the clip moves to the
   middle once (9:16: opens downwards) and the treasure dances with the loudness.
   Words in an image label: (name: X) · (fee: 5-12 | 5 | ?) · (open: 102) · (seats: 31 | 31-74 | 74) · (cast: 13 18 …) · (y: 0.35) ·
   (chart: budget 400 | compare KING 102, … | share ? | fees Name 8-20, …). Nothing else of a label is ever shown.
   Every frame is a pure function of t. */
(async () => {
  const { anim, set, hook, cue, clamp, lerp, rand } = E;
  const { B, T, total, h, esc, IMG } = K;
  const V = !!K.VERTICAL, W = V ? 1080 : 1920, H = V ? 1920 : 1080, TAU = Math.PI * 2;
  const stage = K.$("#stage"); document.body.classList.add(V ? "rm-v" : "rm-h");
  const smooth = (p) => p * p * (3 - 2 * p), sm = (t, a, b) => smooth(clamp((t - a) / (b - a || 1e-6), 0, 1)), sine = (p) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(p, 0, 1));
  await Promise.all(["900 100px Fraunces", "800 60px Fraunces", "700 60px Figtree", "900 60px Figtree", "600 50px Figtree", "500 40px Figtree"].map((f) => document.fonts.load(f, "Aa₹8").catch(() => null)));
  const off = (w, hh, o) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(hh)); return [c, c.getContext("2d", o)]; };
  const cv = h("canvas", "rm-cv qa-skip", stage); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d"), txt = h("div", "rm-txt", stage);
  const D0 = V ? 1.2 : 1.3, G = V ? 24 : 16;

  /* ================= pictures and what their labels say ================= */
  const PIC = {};
  await Promise.all(Object.keys(IMG).map((s) => new Promise((res) => { const i = new Image(); i.onload = () => ((PIC[s] = i), i.decode().then(res, res)); i.onerror = res; i.src = IMG[s].src; })));
  const META = {}, metaOf = (s) => (META[s] ||= (() => {
    const lab = String((B.images && B.images[s] && B.images[s].label) || ""), g = (k) => { const m = new RegExp(`\\(${k}: ([^)]+)\\)`).exec(lab); return m ? m[1].trim() : ""; }, two = (x) => (x ? x.split("-").map(Number) : null), fee = g("fee"), ch = /^(\w+)\s*(.*)$/.exec(g("chart")) || [];
    return { name: g("name"), fee: fee === "?" ? "?" : fee ? { lo: two(fee)[0], hi: two(fee).at(-1) } : null, open: +g("open") || 0, seats: g("seats") ? { a: two(g("seats"))[0], b: two(g("seats")).at(-1) } : null, cast: g("cast") ? g("cast").split(/\s+/).filter((x) => PIC[x]) : null, chart: ch[1] || "", data: ch[2] || "", y: g("y") === "" ? 0.35 : +g("y") };
  })());
  const lenOf = (s) => (K.isClip(s) ? IMG[s].clip.n / (IMG[s].clip.fps || 30) : Infinity);
  const ENV = {}, envOf = (s) => (ENV[s] ||= (() => { const e = (IMG[s] && IMG[s].clip && IMG[s].clip.env) || [], raw = e.map((x) => [...String(x)].reduce((a, d) => a + (parseInt(d, 16) || 0), 0) / (15 * Math.max(1, String(x).length))), R = 5, top = Math.max(0.2, ...raw); return raw.map((_, i) => { let a = 0, n = 0; for (let j = Math.max(0, i - R); j <= Math.min(raw.length - 1, i + R); j++) { const w = R + 1 - Math.abs(i - j); a += raw[j] * w; n += w; } return a / n / top; }); })());

  /* ================= the lines, word by word ================= */
  const strip = (w) => String(w).toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""), bare = (w) => String(w).replace(/[.,;:!?]+$/, "");
  const TK = {}, tk = (l) => (TK[l.id] ||= l.tokens.flatMap((k) => { const w = k.w.split(/\s+/).filter(Boolean), n = w.reduce((a, x) => a + x.length + 1, 0); let c = 0; return w.map((x) => { const s = k.s + ((k.e - k.s) * c) / n; c += x.length + 1; return { w: x, s, e: k.s + ((k.e - k.s) * c) / n, em: k.em }; }); }));
  const LSND = {}; [B.hook, B.intro, B.workspace, B.prep, B.board, ...B.sections.map((s) => [s.title, ...(s.lines || [])]), B.takeaways, B.recap, B.outro].forEach((g) => (Array.isArray(g) ? g : []).forEach((l) => { if (l && l.sounds) LSND[l.id] = l.sounds; }));
  const sndOf = (l) => { const x = (LSND[l.id] || []).find((s) => /^b\d/.test(s.name)); return x ? x.name.slice(1) : ""; };
  /** the spoken figure of a line: "₹5 to 12 crore", "31% full" → [first, last + 1] */
  const figOf = (l) => { const k = tk(l), a = k.findIndex((x) => /[₹%]/.test(x.w)); if (a < 0) return null; let z = a + 1; if (/₹/.test(k[a].w)) { while (z < k.length && !/^crore/i.test(k[z - 1].w) && z < a + 5) z++; if (!/^crore/i.test(k[z - 1].w)) z = a + 1; } else if (k[z] && /^full/i.test(k[z].w)) z++; return [a, z]; };
  const nameIn = (l, name) => { const n = name.split(/\s+/).map(strip), k = tk(l); for (let i = 0; i + n.length <= k.length; i++) if (n.every((x, j) => strip(k[i + j].w.replace(/['’]s\b/, "")) === x)) return [i, i + n.length]; return null; };

  /* ================= the story as pages ================= */
  const P = [], page = (o) => (P.push(o), o);
  let prevEnd = -1, side = 1;
  function title(l) { page({ kind: "title", l, lines: [l], side: 0, pref: Math.max(prevEnd + 0.15, l.start - 1.0), lo: prevEnd + 0.1, hi: l.start - 0.1 }); prevEnd = l.end; }
  function line(l) {
    const ss = K.lineSlots(l.id).map(String).filter((s) => PIC[s] || IMG[s]), last = P[P.length - 1];
    if (!ss.length) { if (tk(l).some((k) => k.em)) return title(l); if (last) last.lines.push(l); prevEnd = l.end; return; }
    if (last && last.slot === ss[0]) { last.lines.push(l); prevEnd = l.end; return; }
    const m = metaOf(ss[0]), base = { side, lines: [l], pref: Math.max(prevEnd + 0.05, l.start - 0.8), lo: prevEnd - 0.1, hi: l.start + 0.35 };
    if (m.chart) page({ ...base, kind: m.chart, slot: ss[0], dotty: 1 });
    else if (m.cast) page({ ...base, kind: "cast", slot: ss[0], tiles: m.cast });
    else if (ss.length > 1 && !ss.some(K.isClip) && metaOf(ss[1]).fee) page({ ...base, kind: "pic", slot: ss[0], tiles: ss, pair: 1 });
    else ss.forEach((s, k) => page(k ? { kind: "pic", slot: s, side, lines: [], of: l, k, pref: null, lo: l.start + 2.2, hi: Infinity } : { ...base, kind: "pic", slot: s, of: ss.length > 1 ? l : null, k: 0 }));
    prevEnd = l.end;
  }
  const HK = T("hook"), OU = T("outro"), [IT, WS, PR, BD, RC] = ["intro", "workspace", "prep", "board", "recap"].map((k) => (V ? null : T(k)));
  if (V) side = 0;
  HK.lines.forEach(line);
  if (IT) { const l = IT.lines[0]; page({ kind: "name", side: 0, lines: [l], pref: Math.max(prevEnd + 0.15, l.start - 1.9), lo: prevEnd + 0.1, hi: l.start - 0.2 }); prevEnd = l.end; IT.lines.slice(1).forEach(line); }
  if (!V) side = -1; [WS, PR, BD].forEach((b) => b && b.lines.forEach(line));
  B.sections.forEach((s, i) => { side = V ? 0 : i % 2 ? -1 : 1; T(`sec-${i}`).lines.forEach((l) => (s.title && l.id === s.title.id && !K.lineSlots(l.id).length ? title(l) : line(l))); });
  if (!V) side = B.sections.length % 2 ? -1 : 1; if (RC) RC.lines.forEach(line); if (!V) side = -side;
  const LASTL = OU.lines[OU.lines.length - 1];
  OU.lines.forEach((l) => { const has = K.lineSlots(l.id).length, last = P[P.length - 1]; if (has) return line(l); if (last.kind === "end") last.lines.push(l); else page({ kind: "end", side: 0, lines: [l], pref: Math.max(prevEnd + 0.1, l.start - 0.95), lo: prevEnd - 0.05, hi: l.start + 0.2 }); prevEnd = l.end; });
  /* the last clip of a Short is shorter than its line, the pause and the button: it pours into the crown and the channel's name, it never stands still */
  { const q = P[P.length - 1]; if (V && B.full && q.kind === "pic" && !q.pair && K.isClip(q.slot) && total - (q.pref ?? q.lo) - 0.64 > lenOf(q.slot) + 0.05) page({ kind: "seal", side: 0, lines: [], pref: (q.pref ?? q.lo) + lenOf(q.slot) - 0.05, lo: LASTL.end - 0.2, hi: total }); }
  const isLast = (q) => V && B.full && (q.i === P.length - 1 || (q.i === P.length - 2 && P[q.i + 1].kind === "seal"));
  /* a clip after a photo on one line: it fills the last part of the line and its pause, and just fits its own length */
  P.forEach((q, i) => { if (q.pref != null) return; const n = P[i + 1], f = figOf(q.of), z = n ? n.pref : total; q.lo = q.of.start + 2.2; if (f) q.lo = Math.max(q.lo, tk(q.of)[f[0]].s + 1.1); q.pref = Math.max(z - Math.min(lenOf(q.slot), 12) + 0.25, q.lo, Math.min(q.of.start + 3.3, z - 4.5)); });
  const bT = P.map((q, i) => (i ? clamp(q.pref, q.lo, Math.max(q.lo, q.hi)) : -2)), SL = 0.02 * D0, show = (i) => (i ? bT[i + 1] - bT[i] + SL : bT[1] + 0.51 * D0), lim = (i, x) => clamp(x, P[i].lo, Math.max(P[i].lo, P[i].hi));
  /* room to move: no clip is ever held past its end, none shows for less than four seconds */
  for (let n = 0; n < 900; n++) for (let i = 0; i < P.length - 1; i++) {
    const q = P[i], clip = q.kind === "pic" && !q.pair && K.isClip(q.slot), over = clip ? show(i) - lenOf(q.slot) - 0.03 : 0, under = (clip ? Math.min(4.05, lenOf(q.slot)) : 1.9) - show(i);
    if (over > 0.001) { const x = i ? lim(i, bT[i] + over * 0.7) : bT[0], d = x - bT[i]; bT[i] = x; const j = i + 1; bT[j] = Math.max(q.lines.length ? q.lines[q.lines.length - 1].end - 1.1 : -9, bT[j] - Math.max(0, over - d) - over * 0.15); }
    else if (under > 0.001 && i) { bT[i] = lim(i, bT[i] - under * 0.5); bT[i + 1] = lim(i + 1, bT[i + 1] + under * 0.5); }
  }
  /** is picture z a closer crop of picture a? then the camera simply moves in: returns the crop inside a */
  const cropOf = (a, z) => { const A = PIC[a], Z = PIC[z], n = 90, sc = n / Math.max(A.width, A.height), gray = (im, w, hh) => { const [, g] = off(w, hh, { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, w, hh); const D = g.getImageData(0, 0, w, hh).data; return Float32Array.from({ length: w * hh }, (_, i) => D[i * 4] * 0.3 + D[i * 4 + 1] * 0.6 + D[i * 4 + 2] * 0.1); }, aw = Math.round(A.width * sc), ah = Math.round(A.height * sc), G0 = gray(A, aw, ah); let best = null;
    for (const f of [1, 0.9, 0.8, 0.7]) { const w = Math.round(Z.width * sc * f), hh = Math.round(Z.height * sc * f); if (w > aw || hh > ah || (w > aw * 0.97 && hh > ah * 0.97)) continue; const G1 = gray(Z, w, hh); for (let y = 0; y <= ah - hh; y++) for (let x = 0; x <= aw - w; x++) { let e = 0, c = 0; for (let j = 0; j < hh; j += 3) for (let i = 0; i < w; i += 3) { e += Math.abs(G0[(y + j) * aw + x + i] - G1[j * w + i]); c++; } e /= c; if (!best || e < best.e) best = { e, x: x / sc, y: y / sc, w: w / sc, h: hh / sc }; } }
    return best && best.e < 9 ? best : null; };
  P.forEach((q, i) => { const p = P[i - 1]; if (p && q.kind === "pic" && p.kind === "pic" && !q.pair && !p.pair && q.side === p.side && !K.isClip(q.slot) && !K.isClip(p.slot) && metaOf(q.slot).name && metaOf(q.slot).name === metaOf(p.slot).name) q.link = cropOf(p.slot, q.slot); });
  P.forEach((q, i) => { q.i = i; q.t = bT[i]; q.t1 = i < P.length - 1 ? bT[i + 1] : total + 9; });
  P.forEach((q, i) => { q.d = i ? Math.min(q.link ? 2.3 : D0, (q.t1 - q.t) * 0.7) : 0.001; q.m = q.slot ? metaOf(q.slot) : {}; q.clip = q.kind === "pic" && !q.pair && K.isClip(q.slot); });
  const chainEnd = (q) => { let i = q.i; while (P[i + 1] && P[i + 1].of && P[i + 1].of === q.of) i++; return P[i]; }, chainStart = (q) => { let i = q.i; while (q.of && P[i - 1] && P[i - 1].of === q.of) i--; return P[i]; };
  P.forEach((q) => { const l = q.lines[q.lines.length - 1] || q.of, a = l ? l.end : q.t; q.said = a; q.g0 = Infinity; if (q.clip && !q.m.seats && !isLast(q) && q.t1 - a >= 1.7) q.g0 = Math.max(a + (chainStart(q).m.open ? 0.75 : 0.12), q.t + q.d + 0.05); q.quiet = q.clip ? a + 0.1 : Infinity; });
  window.__pages = P.map((q, i) => ({ kind: q.kind, slot: q.slot, t: +q.t.toFixed(2), d: +q.d.toFixed(2), show: P[i + 1] ? +show(i).toFixed(2) : null, len: q.slot && q.clip ? +lenOf(q.slot).toFixed(2) : null, g0: q.g0 < 1e6 ? +q.g0.toFixed(2) : null }));

  /* ================= gold ================= */
  const RAMP = [[0, [60, 21, 11]], [0.22, [116, 37, 18]], [0.46, [186, 92, 34]], [0.74, [240, 166, 60]], [1, [255, 224, 158]]];
  const rgb = (k) => { k = clamp(k, 0, 1); let i = 0; while (i < RAMP.length - 2 && k > RAMP[i + 1][0]) i++; const u = (k - RAMP[i][0]) / (RAMP[i + 1][0] - RAMP[i][0]); return RAMP[i][1].map((v, n) => Math.round(lerp(v, RAMP[i + 1][1][n], u))); };
  const css = (k, a = 1) => `rgba(${rgb(k).join(",")},${a})`, NS = 36;
  /** one coin per temperature: cold it is an empty mould (a ring), hot it is a full disc with a struck rim */
  const SPR = Array.from({ length: NS }, (_, i) => { const k = i / (NS - 1), [q, c] = off(72, 72), f = sm(k, 0.05, 0.3); if (f > 0) { const g = c.createRadialGradient(29, 27, 2, 36, 36, 33); g.addColorStop(0, css(k + 0.13, f)); g.addColorStop(0.62, css(k, f)); g.addColorStop(1, css(k - 0.1, f)); c.fillStyle = g; c.beginPath(); c.arc(36, 36, 33, 0, TAU); c.fill(); } c.strokeStyle = css(Math.max(0.12, k + 0.05), f < 1 ? 0.95 : 0.5); c.lineWidth = 5; c.beginPath(); c.arc(36, 36, 30.5, 0, TAU); c.stroke(); return q; });
  /** the big coin of the fee row: a raised rim and a struck centre */
  const [BIG, bg0] = off(144, 144); { const g = bg0.createRadialGradient(56, 50, 4, 72, 72, 70); g.addColorStop(0, css(1)); g.addColorStop(0.5, css(0.8)); g.addColorStop(1, css(0.56)); bg0.fillStyle = g; bg0.beginPath(); bg0.arc(72, 72, 69, 0, TAU); bg0.fill(); bg0.strokeStyle = css(1, 0.55); bg0.lineWidth = 4; bg0.beginPath(); bg0.arc(72, 72, 65, 0, TAU); bg0.stroke(); bg0.strokeStyle = css(0.4, 0.55); bg0.lineWidth = 4; bg0.beginPath(); bg0.arc(72, 72, 49, 0, TAU); bg0.stroke(); }
  const [BIG2, bg2] = off(144, 144); { const g = bg2.createRadialGradient(56, 50, 4, 72, 72, 70); g.addColorStop(0, css(0.66)); g.addColorStop(0.55, css(0.5)); g.addColorStop(1, css(0.34)); bg2.fillStyle = g; bg2.beginPath(); bg2.arc(72, 72, 69, 0, TAU); bg2.fill(); bg2.strokeStyle = css(0.78, 0.9); bg2.lineWidth = 5; bg2.beginPath(); bg2.arc(72, 72, 65, 0, TAU); bg2.stroke(); bg2.strokeStyle = css(0.28, 0.6); bg2.lineWidth = 4; bg2.beginPath(); bg2.arc(72, 72, 49, 0, TAU); bg2.stroke(); }
  const coin = (c, k, x, y, r, a = 1) => { if (a < 0.02 || r < 0.35) return; c.globalAlpha = a > 1 ? 1 : a; const s = r * 1.09; c.drawImage(SPR[k <= 0 ? 0 : k >= 1 ? NS - 1 : (k * (NS - 1) + 0.5) | 0], x - s, y - s, 2 * s, 2 * s); };
  const glowSpr = (() => { const [q, c] = off(256, 256), g = c.createRadialGradient(128, 128, 0, 128, 128, 128); [[0, 0.5], [0.25, 0.3], [0.5, 0.13], [0.75, 0.035], [1, 0]].forEach(([s, a]) => g.addColorStop(s, `rgba(196,74,28,${a})`)); c.fillStyle = g; c.fillRect(0, 0, 256, 256); return q; })();
  const glow = (c, x, y, rx, ry, a) => { if (a < 0.004) return; c.globalAlpha = Math.min(1, a); c.drawImage(glowSpr, x - rx, y - ry, 2 * rx, 2 * ry); c.globalAlpha = 1; };
  /** the room: oxblood black, a little grain so the dark never bands */
  const BG = (() => { const [q, c] = off(W, H), g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#0e0406"); g.addColorStop(0.6, "#130608"); g.addColorStop(1, "#1b080a"); c.fillStyle = g; c.fillRect(0, 0, W, H); const r = rand(9), [n, m] = off(256, 256), I = m.createImageData(256, 256); for (let i = 0; i < I.data.length; i += 4) { const v = r() * 255; I.data[i] = v; I.data[i + 1] = v * 0.7; I.data[i + 2] = v * 0.6; I.data[i + 3] = 9; } m.putImageData(I, 0, 0); c.fillStyle = c.createPattern(n, "repeat"); c.fillRect(0, 0, W, H); return q; })();

  /* ================= where a picture stands ================= */
  const colOf = (q) => { if (V) return { x: 72, w: 936 }; const s = chainStart(q), e = chainEnd(q); let w = 840; for (let i = s.i; i <= e.i; i++) { const p = P[i]; if (p.pair) w = Math.min(w, 720); else if (p.m.seats) w = Math.min(w, 620); else if (p.kind === "pic" && PIC[p.slot] && PIC[p.slot].width / PIC[p.slot].height > 1.25) w = Math.min(w, 640); } if (q.kind === "compare") w = 510; if (q.kind === "fees") w = 396; if (q.kind === "share") w = 800; return { w, x: q.side < 0 ? W - (w > 800 ? 100 : 84) - w : w > 800 ? 100 : 84 }; };
  /** 9:16: how far down the picture may reach, so the words have their own room */
  const winOf = (q) => { const s = chainStart(q); return s.m.open ? 794 : s.m.seats || q.m.seats ? 858 : s.m.name || q.m.name ? 924 : 1146; };
  /** box: the picture's own place; m = how many cells its edge melts [top, right, bottom, left]; ih/iy = the whole image behind the opening */
  function boxesOf(q, g = 0) {
    if (q.boxes && !g) return q.boxes;
    if (q.link) return (q.boxes = closer(q, 1));
    const out = [], one = (s, w, hh, x, y, o = {}) => ({ s, x, y, w, h: hh, iy: 0, ih: hh, m: V && w > W - 40 ? [3, 0, 7, 0] : [3, 4, 7, 4], g: o.g || G, ...o });
    if (q.kind === "cast") {
      const n = q.tiles.length, w = V ? 292 : 246, hh = w * 1.25, gx = V ? 34 : 44, gy = V ? 34 : 38, per = V ? 3 : Math.ceil(n / 2), y0 = V ? 120 : 62;
      q.tiles.forEach((s, i) => { const r = Math.floor(i / per), inR = Math.min(per, n - r * per), c = i % per, ar = PIC[s].width / PIC[s].height, w1 = Math.min(w, hh * ar), h1 = w1 / ar, X0 = W / 2 - (inR * w + (inR - 1) * gx) / 2; out.push(one(s, w1, h1, X0 + c * (w + gx) + (w - w1) / 2, y0 + r * (hh + gy) + (hh - h1) / 2, { m: [1, 1, 2, 1], g: V ? 14.6 : 12.3, dev: i })); });
    } else if (q.pair) {
      const w = V ? 440 : 420, X0 = V ? W / 2 - w - 26 : (q.side < 0 ? 78 : W - 78 - 2 * w - 54), ds = V ? 52 : 54;
      q.tiles.forEach((s, i) => { const ar = PIC[s].width / PIC[s].height, h1 = Math.min(w / ar, V ? 640 : 600), w1 = h1 * ar; out.push(one(s, w1, h1, X0 + i * (w + ds) + (w - w1) / 2, (V ? 250 : 170) + 560 - h1, { m: [2, 1, 2, 1], g: V ? 20 : 14 })); });
    } else if (q.kind === "pic") {
      const im = PIC[q.slot], ar = im.width / im.height;
      if (V && q.clip) {
        const nh = W / ar, win = winOf(q), last = isLast(q);
        if (nh <= win) { const y = Math.max(0, (win - nh) * 0.52); out.push(one(q.slot, W, nh, 0, lerp(y, (H - 150 - nh) / 2, last ? 0 : g))); }
        else { const full = nh > 1700, end = full ? H - 168 : nh, he = lerp(win, end, g), k = q.m.y; out.push(one(q.slot, W, he, 0, full ? 0 : lerp(0, (H - 150 - nh) / 2, g), { ih: nh, iy: -lerp((nh - win) * k, full ? (nh - end) * k : 0, g), dyn: 1, m: [full ? 0 : 3, 0, 7, 0] })); }
      } else if (V) { const mh = q.m.open ? 706 : winOf(q) - (q.m.name ? 90 : 86); let hh = mh, w = hh * ar; if (w > 820) { w = ar > 1.2 ? W : 820; hh = w / ar; } out.push(one(q.slot, w, hh, (W - w) / 2, Math.max(V && ar > 1.2 ? 120 : 76, (mh + 84 - hh) / 2))); }
      else { const wide = ar > 1.25; let hh = q.clip ? 840 : 820, w = hh * ar; if (wide) { w = 980; hh = w / ar; } else if (w > 790) { w = 790; hh = w / ar; } const c0 = wide || q.m.seats ? (q.side < 0 ? 596 : W - 596) : q.side < 0 ? 474 : W - 474; out.push(one(q.slot, w, hh, lerp(c0, W / 2, g) - w / 2, 464 - hh / 2 + (wide ? 6 : 0))); }
    }
    if (!g) q.boxes = out; return out;
  }
  /** the same opening, the camera a little closer: z 0 → 1 */
  function closer(q, z) { return boxesOf(P[q.i - 1]).map((b) => { const im = PIC[b.s], r = q.link, vh = r.h, vw = Math.min(im.width, (vh * b.w) / b.h), vx = clamp(r.x + r.w / 2 - vw / 2, 0, im.width - vw), w = lerp(im.width, vw, z), hh = lerp(im.height, vh, z), x = lerp(0, vx, z), y = lerp(0, r.y, z), iw = (b.w * im.width) / w, ih = (b.h * im.height) / hh; return { ...b, iw, ih, ix: (-x * iw) / im.width, iy: (-y * ih) / im.height }; }); }
  const gOf = (q, t) => (q.g0 === Infinity ? 0 : sine((t - q.g0) / 1.45));

  /* ================= the melting edge ================= */
  const drip = (i) => 2.4 + 4.4 * Math.pow(Math.max(0, 0.5 + 0.28 * Math.sin(i * 0.9 + 1) + 0.22 * Math.sin(i * 0.37 + 4) + 0.12 * Math.sin(i * 2.3)), 1.5); /* how far column i runs down, in cells */
  /** what is left of a cell outside the picture, 1 → 0 */
  const grit = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
  const fadeAt = (b, i, j, nx, ny) => { const f = fadeRaw(b, i, j, nx, ny); return f >= 1 ? 1 : clamp(f * (1.12 - 0.62 * (1 - f) * grit(i + 40, j + 40)) - 0.02, 0, 0.98); };
  const wob = (i, a) => 0.7 + 0.32 * Math.sin(i * 0.31 + a) * Math.cos(i * 0.13 + a * 2) + 0.2 * Math.sin(i * 0.77 + a * 3); /* the sides melt unevenly too */
  const fadeRaw = (b, i, j, nx, ny) => { const dx = i < 0 ? -i : i >= nx ? i - nx + 1 : 0, dt = j < 0 ? -j : 0, db = j >= ny ? j - ny + 1 : 0, f = (d, L) => (d ? (L ? 1 - smooth(clamp((d - 0.55) / (L + 0.35), 0, 1)) : 0) : 1), k = b.m[2] / 7; return f(dx, (i < 0 ? b.m[3] : b.m[1]) * (b.g < 13 ? 1 : wob(j, i < 0 ? 1 : 4))) * f(dt, b.m[0] * (b.g < 13 ? 1 : wob(i, 2))) * f(db, b.m[2] > 2 ? drip(i + 7) * k + (k < 1 ? 0.6 : 0) : b.m[2]); };
  const gridOf = (b) => ({ nx: Math.max(1, Math.round(b.w / b.g)), ny: Math.max(1, Math.round(b.h / b.g)) });
  const LUM = {}; /** light and dark of a picture on its grid, stretched so that even a dark poster shows as a gold portrait */
  const lumOf = (s, nx, ny) => (LUM[`${s}|${nx}|${ny}`] ||= (() => { const im = PIC[s], [, g] = off(nx, ny, { willReadFrequently: true }), [q1, g1] = off(nx * 4, ny * 4); g1.imageSmoothingQuality = "high"; g1.drawImage(im, 0, 0, nx * 4, ny * 4); g.imageSmoothingQuality = "high"; g.drawImage(q1, 0, 0, nx, ny); const D = g.getImageData(0, 0, nx, ny).data, L = new Float32Array(nx * ny); for (let i = 0; i < L.length; i++) L[i] = (D[i * 4] * 0.35 + D[i * 4 + 1] * 0.5 + D[i * 4 + 2] * 0.15) / 255; const o = [...L].sort((a, b) => a - b), a = o[Math.floor(o.length * 0.06)], z = Math.max(a + 0.12, o[Math.floor(o.length * 0.95)]); return L.map((v) => Math.pow(clamp((v - a) / (z - a), 0, 1), 0.8)); })());
  /** the cells of a picture: R the photo dot (big enough to close the picture), r/k the gold coin, ga how much gold the edge keeps */
  function cellsOf(b, ti = 0) {
    const { nx, ny } = gridOf(b), gx = b.w / nx, gy = b.h / ny, nyI = Math.max(ny, Math.round(b.ih / gy)), j0 = Math.round(-b.iy / gy), nxI = Math.max(nx, Math.round((b.iw || b.w) / gx)), i0x = Math.round(-(b.ix || 0) / gx), L = lumOf(b.s, nxI, nyI), out = [], M = b.m;
    for (let j = -M[0]; j < ny + M[2]; j++) for (let i = -M[3]; i < nx + M[1]; i++) {
      const f = fadeAt(b, i, j, nx, ny); if (f < 0.06) continue; let li = i + i0x; if (li < 0) li = -1 - li; if (li >= nxI) li = 2 * nxI - 1 - li; let lj = j + j0; if (lj < 0) lj = -1 - lj; if (lj >= nyI) lj = 2 * nyI - 1 - lj; const v = L[clamp(lj, 0, nyI - 1) * nxI + clamp(li, 0, nxI - 1)], ins = f >= 1;
      const R = ins ? b.g * 0.76 : b.g * 0.76 * Math.pow(f, 0.8); out.push({ x: b.x + (i + 0.5) * gx, y: b.y + (j + 0.5) * gy, R, r: b.g * (0.13 + 0.36 * v) * (ins ? 1 : Math.pow(f, 0.7)), k: (0.3 + 0.58 * v) * (ins ? 1 : 0.55 + 0.45 * f), ga: ins ? 0 : 0.8 * smooth(clamp((0.46 - f) / 0.4, 0, 1)), gk: 0.2 + 0.62 * f, ti });
    }
    return out;
  }
  const cells = (q, g = 0) => (g ? boxesOf(q, g).flatMap((b, i) => cellsOf(b, i)) : (q.cells ||= boxesOf(q).flatMap((b, i) => cellsOf(b, i))));

  /* the edge, drawn once per shape: what stays of the photo, and the gold that lies on its rim */
  const MASK = {}, keyOf = (b) => `${b.s}|${Math.round(b.w)}|${Math.round(b.h)}|${b.g}|${b.m.join("")}`, padOf = (b) => ({ l: b.m[3] * b.g + b.g, t: b.m[0] * b.g + b.g, r: b.m[1] * b.g + b.g, b: b.m[2] * b.g + b.g });
  const maskOf = (b) => (MASK[keyOf(b)] ||= (() => { const p = padOf(b), [q, g] = off(b.w + p.l + p.r, b.h + p.t + p.b), [q2, g2] = off(b.w + p.l + p.r, b.h + p.t + p.b); g.fillStyle = "#fff"; g.fillRect(p.l, p.t, b.w, b.h); g.beginPath(); cellsOf({ ...b, x: p.l, y: p.t }).forEach((d) => { if (d.R > b.g * 0.75) return; g.moveTo(d.x + d.R, d.y); g.arc(d.x, d.y, d.R, 0, TAU); coin(g2, d.gk, d.x, d.y, d.R, d.ga); }); g.fill(); return { q, rim: q2, p }; })());
  /* 9:16, a clip whose opening changes: only a strip along the bottom (and the top) is cut */
  const STR = {}, stripOf = (top) => (STR[top] ||= (() => { const n = top ? 3 : 7, hh = (n + 1) * G, b = { s: null, x: 0, y: 0, w: W, h: G * 10, g: G, m: top ? [3, 0, 0, 0] : [0, 0, 7, 0] }, nx = Math.round(W / G), [q, g] = off(W, hh), [q2, g2] = off(W, hh); g.fillStyle = "#fff"; g.beginPath(); for (let j = 1; j <= n; j++) for (let i = 0; i < nx; i++) { const f = fadeAt(b, i, top ? -j : 9 + j, nx, 10); if (f < 0.06) continue; const R = G * 0.76 * Math.pow(f, 0.8), x = (i + 0.5) * G, y = top ? hh - (j - 0.5) * G : (j - 0.5) * G; g.moveTo(x + R, y); g.arc(x, y, R, 0, TAU); coin(g2, 0.2 + 0.62 * f, x, y, R, 0.8 * smooth(clamp((0.46 - f) / 0.4, 0, 1))); } g.fill(); g.globalCompositeOperation = "source-out"; g.fillRect(0, 0, W, hh); return { cut: q, rim: q2, hh }; })());
  const [PN, pn] = off(V ? W + 200 : 1300, V ? H + 240 : 1100);
  /** the photo (or this moment of the clip) with its own mirrored margin, so the edge melts in the picture's own colours */
  const SOFT = {}, [LQ, lq] = off(44, 44), [LR, lr] = off(44 * 3, 44 * 3);
  /** a picture's colours only, mirrored on all four sides: what lies under its melting edge (no letter can be read in it) */
  function softOf(s, im, still) { if (still && SOFT[s]) return SOFT[s]; lq.globalAlpha = 1; lq.imageSmoothingQuality = "high"; lq.drawImage(im, 0, 0, 44, 44); let c = LR, g = lr; if (still) [c, g] = off(132, 132); for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { g.save(); g.translate(i * 44 + (i % 2 ? 0 : 44), j * 44 + (j % 2 ? 0 : 44)); g.scale(i % 2 ? 1 : -1, j % 2 ? 1 : -1); g.drawImage(LQ, 0, 0); g.restore(); } if (still) SOFT[s] = c; return c; }
  function putPic(g, b, t, X, Y) {
    const f = K.clipFrame(b.s, t), im = f || PIC[b.s], W1 = b.iw || b.w, x = X + (b.ix || 0), y = Y + b.iy; g.imageSmoothingQuality = "high"; const S = softOf(b.s, im, !f); g.drawImage(S, x - W1, y - b.ih, 3 * W1, 3 * b.ih); g.drawImage(im, x, y, W1, b.ih);
    /* the last few pixels of the sharp picture dissolve into that margin, so there is no seam */
    const n = 8, e = b.g * (b.g < 13 ? 0.1 : 0.24), ux = 44 / W1, uy = 44 / b.ih, a0 = g.globalAlpha; for (let i = 0; i < n; i++) { const o = i * e; g.globalAlpha = a0 * (1 - smooth((i + 0.5) / n)); if (b.m[0]) g.drawImage(S, 44, 44 + o * uy, 44, e * uy, x, y + o, W1, e); if (b.m[2]) g.drawImage(S, 44, 88 - (o + e) * uy, 44, e * uy, x, y + b.ih - o - e, W1, e); if (b.m[3]) g.drawImage(S, 44 + o * ux, 44, e * ux, 44, x + o, y, e, b.ih); if (b.m[1]) g.drawImage(S, 88 - (o + e) * ux, 44, e * ux, 44, x + W1 - o - e, y, e, b.ih); } g.globalAlpha = a0;
  }
  const clearPN = () => { pn.globalCompositeOperation = "source-over"; pn.globalAlpha = 1; pn.clearRect(0, 0, PN.width, PN.height); };
  function drawBox(c, b, t) {
    const p = padOf(b); clearPN();
    if (b.dyn) { const lo = stripOf(0), up = b.m[0] ? stripOf(1) : null, y0 = up ? up.hh : 0; putPic(pn, b, t, 0, y0); pn.globalCompositeOperation = "destination-out"; pn.drawImage(lo.cut, 0, y0 + b.h); pn.fillStyle = "#fff"; pn.fillRect(0, y0 + b.h + lo.hh - 0.5, W, H); if (up) pn.drawImage(up.cut, 0, 0); c.globalAlpha = 1; const hh = Math.min(PN.height, y0 + b.h + lo.hh); c.drawImage(PN, 0, 0, W, hh, b.x, b.y - y0, W, hh); c.drawImage(lo.rim, b.x, b.y + b.h); if (up) c.drawImage(up.rim, b.x, b.y - y0); return; }
    const M = maskOf(b), w = M.q.width, hh = M.q.height; putPic(pn, b, t, p.l, p.t); pn.globalCompositeOperation = "destination-in"; pn.drawImage(M.q, 0, 0); c.globalAlpha = 1; c.drawImage(PN, 0, 0, w, hh, b.x - p.l, b.y - p.t, w, hh); c.drawImage(M.rim, b.x - p.l, b.y - p.t);
  }
  /** a slow life along the rim: a few drops run down from the lower edge, a few coins catch the light */
  const RL = rand(31), DROP = Array.from({ length: V ? 9 : 10 }, () => ({ x: RL(), p: 5 + RL() * 4, o: RL() * 9 }));
  function alive(c, b, t, a) { if (a < 0.02 || b.m[2] < 6) return; const { nx } = gridOf(b), gx = b.w / nx, y0 = b.y + b.h; DROP.forEach((d) => { const u = ((t + d.o) % d.p) / d.p, i = Math.floor(d.x * nx), ys = y0 + 1.5 * b.g, y1 = V && !(b.y + b.h > 1250) ? ys + 4.2 * b.g : heapTop(b.x + (i + 0.5) * gx, t), y = ys + (y1 - ys) * u * u; if (y1 < ys) return; coin(c, 0.42 + 0.3 * u, b.x + (i + 0.5) * gx, y, b.g * lerp(0.4, 0.26, u), a * Math.sin(Math.PI * Math.min(1, u * 1.02)) * 0.85); }); c.globalAlpha = 1; }

  /* ================= words, crowns and charts made of coins ================= */
  const [, ms] = off(8, 8), FF = "Fraunces", FZ = 20, fnt = `900 ${FZ}px ${FF}`, fntOf = (s) => (/[\d₹%]/.test(s) ? `900 ${FZ}px Figtree` : fnt), mw = (s, z = 100) => { ms.font = fntOf(s); const m = ms.measureText(s), q = z / FZ; return { l: m.actualBoundingBoxLeft * q, w: (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) * q }; }, CAP = (() => { ms.font = fnt; return ms.measureText("H").actualBoundingBoxAscent / FZ; })();
  /** any drawing as coins; paint(g, scale-free size) */
  function sample(w, hh, cell, paint, cut = 0.3) { const S = 6, nx = Math.ceil(w / cell), ny = Math.ceil(hh / cell), [, g] = off(nx * S, ny * S, { willReadFrequently: true }); g.lineJoin = 'round'; g.scale(S / cell, S / cell); g.fillStyle = "#fff"; paint(g); g.setTransform(1, 0, 0, 1, 0, 0); const I = g.getImageData(0, 0, nx * S, ny * S).data, out = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let a = 0; for (let v = 0; v < S; v++) for (let u = 0; u < S; u++) a += I[((j * S + v) * nx * S + i * S + u) * 4 + 3]; a /= 255 * S * S; if (a > cut) out.push({ x: (i + 0.5) * cell, y: (j + 0.5) * cell, r: cell * 0.47 * Math.sqrt(Math.min(1, a * 1.15)), k: 0.76, a: 1, c: 0.36 }); } return out; }
  const glyph = (s, z, cell) => { const m = mw(s, z), hc = CAP * z; return { w: m.w, h: hc, dots: sample(m.w + 2 * cell, hc * 1.3, cell, (g) => { g.scale(z / FZ, z / FZ); g.font = fntOf(s); g.fillText(s, (m.l * FZ) / z, (hc * FZ) / z); }) }; };
  const put = (L, x, y) => L.map((d) => ({ ...d, x: d.x + x, y: d.y + y }));
  /** the crown: a jewelled band, five leaves, a cross of light in the middle one */
  const crown = (w, cell) => { const hh = w * 0.74; return { w, h: hh, dots: sample(w, hh, cell, (g) => { g.scale(w / 100, w / 100); g.beginPath(); g.moveTo(14, 56); g.bezierCurveTo(12, 44, 6, 30, 3, 22); g.bezierCurveTo(12, 26, 20, 32, 25, 38); g.bezierCurveTo(26, 27, 28, 18, 30, 11); g.bezierCurveTo(36, 18, 41, 26, 43, 33); g.bezierCurveTo(45, 22, 48, 12, 50, 4); g.bezierCurveTo(52, 12, 55, 22, 57, 33); g.bezierCurveTo(59, 26, 64, 18, 70, 11); g.bezierCurveTo(72, 18, 74, 27, 75, 38); g.bezierCurveTo(80, 32, 88, 26, 97, 22); g.bezierCurveTo(94, 30, 88, 44, 86, 56); g.closePath(); g.fill(); [[4, 19, 4.2], [30, 8, 4.4], [50, 4.6, 4.6], [70, 8, 4.4], [96, 19, 4.2]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }); g.fillRect(14, 60, 72, 11); g.globalCompositeOperation = "destination-out"; [24, 37, 50, 63, 76].forEach((x) => { g.beginPath(); g.arc(x, 65.5, 2.7, 0, TAU); g.fill(); }); }, 0.36) }; };
  /** one or two big words, broken into the lines that make them largest */
  function bigWords(words, w, hh, cy, maxZ) { let best = null; const n = words.length; for (let m = 0; m < 1 << (n - 1); m++) { const L = [[words[0]]]; for (let i = 1; i < n; i++) (m >> (i - 1)) & 1 ? L.push([words[i]]) : L[L.length - 1].push(words[i]); const S = L.map((x) => x.join(" ")), z = Math.min(maxZ, hh / (CAP * (S.length + 0.42 * (S.length - 1))), ...S.map((s) => (w / mw(s).w) * 100)), sc = z * (1 - 0.05 * S.length); if (!best || sc > best.sc) best = { sc, z, S }; } const cap = best.z * CAP, step = cap * 1.42, tot = cap + step * (best.S.length - 1), cell = clamp(cap / 17.5, V ? 7.2 : 7.6, 14.5), dots = []; best.S.forEach((s, i) => { const g = glyph(s, best.z, cell); dots.push(...put(g.dots, W / 2 - g.w / 2, cy - tot / 2 + i * step)); }); return { dots, top: cy - tot / 2, bottom: cy + tot / 2, x0: Math.min(...dots.map((d) => d.x)), x1: Math.max(...dots.map((d) => d.x)) }; }
  /** poured in: from the left, and from the bottom up within every letter */
  const fill = (dots, a, z) => { const x0 = Math.min(...dots.map((d) => d.x)), x1 = Math.max(...dots.map((d) => d.x)), y0 = Math.min(...dots.map((d) => d.y)), y1 = Math.max(...dots.map((d) => d.y)); dots.forEach((d) => (d.on = a + (z - a) * (0.8 * ((d.x - x0) / (x1 - x0 || 1)) + 0.2 * ((y1 - d.y) / (y1 - y0 || 1))))); return dots; };
  /** temperature of a coin at t: an empty mould until it is poured, white hot for a moment, then gold */
  const heat = (d, t) => { if (d.kf) return d.kf(t); if (d.on == null) return d.k + 0.05 * Math.sin(t * 1.1 + d.x * 0.011 + d.y * 0.017); const u = t - d.on; const c0 = d.c ? d.c + 0.035 * Math.sin(t * 1.3 + d.x * 0.01) : 0.02; return u <= 0 ? c0 : lerp(c0, d.k, sm(u, 0, 0.22)) + 0.24 * sm(u, 0, 0.2) * Math.exp(-Math.max(0, u - 0.2) * 3.2) + 0.05 * Math.sin(t * 1.1 + d.x * 0.011 + d.y * 0.017) * sm(u, 0.2, 1); };

  /* ================= words on the page ================= */
  const fits = [], stacks = [], COUNT = [];
  const vis = (el, a, z, da = 0.45, dz = 0.35) => { set(el, { visibility: "hidden", opacity: 0 }, 0); if (a <= 0) set(el, { visibility: "visible", opacity: 1 }, 0); else { set(el, { visibility: "visible" }, a); anim(el, [{ opacity: 0 }, { opacity: 1 }], a, da, { ease: "inOut", fill: "forwards" }); } if (z < total) { anim(el, [{ opacity: 1 }, { opacity: 0 }], z, dz, { ease: "inOut", fill: "forwards" }); set(el, { visibility: "hidden" }, z + dz + 0.01); } return el; };
  /** words that light as they are spoken; the digits of a figure are not there before they are said */
  function words(parent, l, ids, cls, o = {}) {
    const el = h("div", cls, parent), k = tk(l), f = figOf(l), figure = /rm-fig/.test(cls);
    ids.forEach((i, n) => {
      const last = n === ids.length - 1, w = o.bare && last ? bare(k[i].w).replace(o.bare === "name" ? /['’]s$/ : /$^/, "") : k[i].w, num = !figure && (/[₹%]/.test(w) || (f && i >= f[0] && i < f[1])) && /\d/.test(w), sp = h("span", "cw" + (k[i].em ? " em" : ""), el), a = k[i].s - 0.08; el.appendChild(document.createTextNode(" "));
      /* in a sentence the figure's place is kept by small dots, one for each digit; the digits come with the voice */
      if (num) { sp.innerHTML = esc(w).replace(/\d/g, '<b class="rm-d"><u>$&</u><i></i></b>'); sp.querySelectorAll("u").forEach((d) => anim(d, [{ opacity: 0 }, { opacity: 1 }], a, 0.28, { ease: "out" })); sp.querySelectorAll("i").forEach((d) => anim(d, [{ opacity: 1 }, { opacity: 0 }], a, 0.2, { ease: "out", fill: "forwards" })); }
      else sp.innerHTML = esc(w);
      const hide = o.hide || (figure && f && i >= f[0] && i < f[1]); anim(sp, [{ opacity: hide ? 0 : o.dim ?? 0.24 }, { opacity: 1 }], a, hide ? 0.28 : 0.32, { ease: "out" });
    });
    return el;
  }
  const range = (a, z) => Array.from({ length: Math.max(0, z - a) }, (_, i) => a + i);
  const at = (el, x, w, o = {}) => { el.style.left = x + "px"; el.style.width = w + "px"; if (o.min) fits.push([el, { min: o.min, max: o.max, maxW: w, maxH: o.maxH }]); if (o.top != null) el.style.top = o.top + "px"; if (o.bottom != null) stacks.push(() => { el.style.top = o.bottom - el.offsetHeight + "px"; }); if (o.mid != null) stacks.push(() => { el.style.top = o.mid - el.offsetHeight / 2 + "px"; }); return el; };
  const A = V ? { name: 1168, lead: 1190, row: 1306, fig: 1338, post: 1478, cap: 1196 } : { name: 402, lead: 428, row: 562, fig: 604, post: 784, cap: 440 };
  const ROWS = [], FIELDS = [], NAMES = []; let legend = false;
  const COINR = 0.42;

  P.forEach((q) => {
    if (q.kind === "seal") return;
    const C = (q.col = colOf(q)), first = q.t < 0, cs = chainStart(q); if (cs !== q) { q.words = cs.words; return; }
    const E1 = chainEnd(q), last = isLast(q) || isLast(E1), from = P[q.i - 1], wa = first ? -1 : q.t + (from && (from.dots || from.dotty || (V && (q.dotty || from.g0 < Infinity)) || from.side !== q.side || ['title', 'name', 'end', 'cast', 'seal'].includes(from.kind)) ? (V && from.g0 < Infinity ? 0.74 : 0.64) * q.d : Math.min(0.34, q.d * 0.3)), wz = E1.g0 < Infinity ? E1.g0 : V && B.full && last ? E1.said + 0.12 : E1.t1 - 0.08; q.wz = wz;
    const lines = q.lines.length ? q.lines : [q.of], per = lines.map((l, i) => { const n = lines[i + 1], z = n ? Math.max(l.end - 0.02, Math.min(n.start - 0.34, l.end + 0.25)) : wz; return { l, a: i ? 0 : wa, z }; }); per.forEach((p, i) => { if (i) p.a = per[i - 1].z + 0.22; });
    const m = q.m, name = m.name, fee = m.fee;
    if (q.kind === "title" || q.kind === "name" || q.kind === "end") return;
    if (q.kind === "budget" || q.kind === "compare" || q.kind === "fees" || q.kind === "share" || q.kind === "cast") return chartWords(q, per, C, wa, wz);
    if (m.seats) return seatWords(q, per, C);
    if (m.open) return openWords(q, per[0], C, wz);
    if (q.pair) return feePage(q, per, C, wa, wz, 1);
    if (fee) return feePage(q, per, C, wa, wz);
    /* a picture and the sentence about it, with the person's name above when the sentence does not say it */
    const said = name && lines.some((l) => nameIn(l, name)), nm = name && !said; if (nm) NAMES.push({ text: name, a: wa, z: wz, x: C.x, w: C.w, side: q.side });
    const nx1 = P[q.i + 1], l0 = per[0].l, r0 = name && nameIn(l0, name);
    if (r0 && r0[1] === tk(l0).length && r0[0] > 2 && per.length === 1 && nx1 && nx1.m.name === name && nx1.m.fee && nx1.side === q.side) { const ld = words(txt, l0, range(0, r0[0]), "rm-cap"), el = words(txt, l0, range(...r0), "rm-nm", { bare: "name", hide: 1 }), dyN = V ? 150 : 262; at(ld, C.x, C.w, { min: 42, max: V ? 60 : 70, maxH: V ? 150 : 250 }); stacks.push(() => { ld.style.top = A.name + dyN - el.offsetHeight - (V ? 16 : 30) - ld.offsetHeight + 'px'; }); const tUp = Math.min(Math.max(l0.end + 0.3, nx1.t - 0.35), nx1.lines[0].start - 0.75); vis(ld, per[0].a, tUp - 0.22, 0.42, 0.24); nx1.up = tUp + 0.8; at(el, C.x, C.w, { min: 56, max: V ? 104 : 124, maxH: V ? 130 : 290, bottom: A.name }); set(el, { translate: `0 ${dyN}px` }, 0); anim(el, [{ translate: `0 ${dyN}px` }, { translate: "0 0" }], tUp, 0.8, { ease: "inOut", fill: "forwards" }); NAMES.push({ el, text: name, a: wa, z: wz, x: C.x, side: q.side, own: 1, spoken: tk(l0)[r0[0]].s }); nx1.glide = 1; return; }
    per.forEach((p) => { const el = words(txt, p.l, range(0, tk(p.l).length), "rm-cap"); at(el, C.x, C.w, nm ? { min: 42, max: V ? 66 : 68, maxH: V ? 330 : 380, top: A.cap + (V ? 10 : 20) } : { min: 44, max: V ? 82 : C.w < 700 ? 74 : 92, maxH: V ? 330 : 560, ...(V ? { mid: (winOf(q) + 94 + 1610) / 2 } : { mid: 462 }) }); vis(el, p.a, p.z, i0(p), 0.3); });
  });
  function i0(p) { return p.a < 0 ? 0.01 : 0.42; }

  /** the name, the row of twenty coins, the figure: always in the same places, so from one star to the next only the coins and the words change */
  function feePage(q, per, C, wa, wz, pair) {
    const m = q.m, fee = m.fee, names = pair ? q.tiles.map((s) => metaOf(s).name) : [m.name], pitch = Math.min(C.w / 20, V ? 46.8 : 43.5), dy = pair && V ? 0 : 0, row = { x: C.x + pitch / 2, y: A.row + dy, p: pitch, a: q.glide ? Math.max(wa, q.up - 0.1) : wa + 0.05, z: wz, key: `${C.x}|${pitch.toFixed(1)}` };
    if (q.glide) per[0].a = q.up - 0.06;
    if (pair) { const bs = boxesOf(q); names.forEach((n, i) => { const l = per[0].l, r = nameIn(l, n), b = bs[i], el = r ? words(txt, l, range(...r), "rm-nm c", { bare: "name" }) : h("div", "rm-nm c", txt, esc(n)); at(el, b.x + b.w / 2 - (V ? 230 : 225), V ? 460 : 450, { min: 36, max: V ? 58 : 54, maxH: 80, top: b.y + b.h + (V ? 52 : 48) }); vis(el, wa, wz); }); }
    let nameAt = null; const reported = per.some((p) => tk(p.l).some((k) => /^report/i.test(k.w)));
    per.forEach((p, pi) => {
      const l = p.l, k = tk(l), f = figOf(l), used = new Set(); let nr = null;
      names.forEach((n) => { const r = n && nameIn(l, n); if (r) { nr = r; range(...r).forEach((i) => used.add(i)); } });
      if (pair) k.forEach((x, i) => { if (/^and$/i.test(x.w) && (used.has(i - 1) || used.has(i + 1))) used.add(i); });
      const rest = range(0, k.length).filter((i) => !used.has(i)), cut = f ? f[0] : fee === "?" && pi === per.length - 1 ? k.findIndex((x) => x.em) : k.length;
      let lead = rest.filter((i) => i < cut), post = f ? rest.filter((i) => i >= f[1]) : fee === "?" && cut >= 0 ? rest.filter((i) => i >= cut) : [];
      if (nr && lead.length && lead.every((i) => /^(and|but|so)$/i.test(k[i].w))) lead = [];
      if (nr && /['’]s/.test(k[nr[1] - 1].w) && lead.length && /^is$/i.test(k[lead[lead.length - 1]].w)) lead.pop();
      const nameLast = nr && !f && lead.length && nr[1] === k.length; /* "… the biggest reported fixed fee is Deepika Padukone's." */
      if (!pair && !nameAt) { nameAt = nr ? { l, r: nr, big: nameLast } : { text: m.name }; const el = nr ? words(txt, l, range(...nr), "rm-nm", { bare: "name", hide: !!nameLast }) : h("div", "rm-nm", txt, esc(m.name)); at(el, C.x, C.w, { min: 56, max: V ? 104 : 124, maxH: V ? 130 : 290, bottom: A.name }); el.dataset.name = m.name; NAMES.push({ el, text: m.name, a: wa, z: wz, x: C.x, side: q.side, own: 1, spoken: nr ? k[nr[0]].s : -1 }); if (nameLast && per[pi + 1]) { const dyN = V ? 150 : 262, tG = per[pi + 1].a - 0.1; set(el, { translate: `0 ${dyN}px` }, 0); anim(el, [{ translate: `0 ${dyN}px` }, { translate: "0 0" }], tG, 0.8, { ease: "inOut", fill: "forwards" }); row.a = tG + 0.5; } }
      if (lead.length) { const big = !f && !(fee === "?" && pi === per.length - 1), el = words(txt, l, lead, big && nameLast ? "rm-cap" : "rm-lead"); at(el, C.x, C.w, nameLast ? { min: 42, max: V ? 64 : 76, maxH: V ? 170 : 290, bottom: V ? A.name - 8 : 520 } : { min: 38, max: V ? 52 : 56, maxH: V ? 130 : 130, top: A.lead + (V ? 4 : 8) }); vis(el, p.a, p.z); }
      else if (f && !reported) { const el = h("div", "rm-lead q", txt, "reported"); at(el, C.x, C.w, { top: A.lead + (V ? 8 : 10) }); vis(el, p.a, p.z); }
      if (f) {
        const el = words(txt, l, range(...f), "rm-fig", { bare: 1, hide: 1 }); at(el, C.x, C.w, { min: 70, max: V ? 122 : 142, maxH: V ? 150 : 180, top: A.fig + (V ? 0 : 4) }); vis(el, p.a, p.z);
        const lo = fee.lo, hi = fee.hi, s0 = k[f[0]].s - 0.06, iTo = range(...f).find((i) => /^to$/i.test(k[i].w)), sM = iTo != null ? k[iTo + 1].s - 0.05 : k[f[1] - 1].e - 0.1, sE = Math.max(sM + 0.35, k[f[1] - 1].e - 0.12);
        row.fee = { lo, hi, on: range(0, hi).map((j) => (j < lo ? s0 + ((Math.max(0.3, Math.min(sM - s0, 1.1)) * 0.95) * j) / lo : sM + ((sE - sM) * (j - lo)) / Math.max(1, hi - lo))), n: pair ? names.length : 1 };
        if (!legend && !V) { legend = true; const lg = h("div", "rm-lead lg", txt, `<i></i>one dot is ₹1 crore`); at(lg, C.x, C.w, { top: A.post + 4 }); vis(lg, row.fee.on[hi - 1] + 0.35, wz, 0.6); }
      }
      if (fee === "?" && pi === per.length - 1 && cut >= 0) { const el = h("div", "rm-fig soft", txt, "?"); at(el, C.x, V ? 200 : 200, { top: A.fig + (V ? -4 : 0) }); el.style.fontSize = (V ? 120 : 142) + "px"; vis(el, k[cut].s - 0.1, wz, 0.7); }
      if (post.length) { const q0 = fee === "?", el = words(txt, l, post, "rm-lead"); at(el, q0 ? C.x + (V ? 130 : 150) : C.x, q0 ? C.w - (V ? 130 : 150) : C.w, q0 ? { min: 40, max: V ? 60 : 66, maxH: V ? 150 : 170, mid: A.fig + (V ? 68 : 90) } : { min: 38, max: V ? 54 : 58, maxH: V ? 130 : 140, top: A.post }); vis(el, p.a, p.z); }
    });
    ROWS.push(row);
  }
  /** a hall of a hundred seats: one object over all its lines */
  function seatWords(q, per, C) {
    const m = q.m, l = per[0].l, k = tk(l), f = figOf(l), y0 = V ? 1330 : 640, p = C.w / 20; let S = FIELDS.find((x) => x.seats && Math.abs(x.z - q.t) < 0.7);
    if (!S) FIELDS.push((S = { seats: 1, a: q.t + q.d * 0.45, z: 0, x: C.x + p / 2, y: y0 + 34, p, ev: [], w: C.w }));
    S.z = q.t1; if (f && m.seats.a === m.seats.b && !S.ev.length) S.ev.push({ n0: 0, n1: m.seats.b, a: k[f[0]].s - 0.05, z: k[f[1] - 1].e - 0.1 }); else if (m.seats.a !== m.seats.b) S.ev.push({ n0: m.seats.a, n1: m.seats.b, a: l.start + 0.2, z: Math.max(l.end + 0.5, q.t1 - 0.35) });
    per.forEach((p1) => { const el = words(txt, p1.l, range(0, f ? f[0] : k.length), "rm-cap"); at(el, C.x, C.w, f ? { min: 40, max: V ? 58 : 60, maxH: V ? 200 : 270, bottom: V ? 1172 : 448 } : { min: 44, max: V ? 74 : 76, maxH: 320, mid: V ? 1130 : 420 }); vis(el, p1.a, p1.z); if (f) { const e2 = words(txt, p1.l, range(...f), "rm-fig", { bare: 1, hide: 1 }); at(e2, C.x, C.w, { min: 70, max: V ? 118 : 138, maxH: 180, top: V ? 1178 : 456 }); vis(e2, p1.a, p1.z); } });
  }
  /** the makers' figure: exactly as many coins as crores, and the number counts with them */
  function openWords(q, p, C, wz) {
    const l = p.l, k = tk(l), f = figOf(l), n = q.m.open, cols = 17, pt = Math.min(44, C.w / cols), s0 = k[f[0]].s - 0.06, sE = Math.min(s0 + 1.6, k[f[1] - 1].e - 0.15), y = V ? { lead: 1068, fig: 1072, f: 1228, note: 1500 } : { lead: 306, fig: 318, f: 512, note: 790 };
    const el = words(txt, l, range(0, f[0]), "rm-cap"); at(el, C.x, C.w, { min: 40, max: V ? 54 : 62, maxH: V ? 200 : 230, bottom: y.lead }); vis(el, p.a, p.z);
    const fd = { a: p.a + 0.1, z: wz, x: C.x + pt / 2, y: y.f + pt / 2, p: pt, cols, n, on: (j) => s0 + ((sE - s0) * j) / (n - 1), byCol: Math.ceil(n / cols) }; FIELDS.push(fd);
    const e2 = h("div", "rm-fig", txt, "₹102 crore"); COUNT.push({ el: e2, a: s0, f: (t) => `₹${range(0, n).filter((j) => fd.on(j) <= t).length || 1} crore` }); at(e2, C.x, C.w, { min: 80, max: V ? 130 : 150, maxH: 200, top: y.fig }); vis(e2, s0, p.z, 0.25);
    const e3 = h("div", "rm-lead q", txt, "worldwide, day one, makers' figure"); at(e3, C.x, C.w, { top: y.note }); vis(e3, sE + 0.15, p.z, 0.6);
  }
  function chartWords(q, per, C, wa, wz) {
    const m = q.m, k0 = tk(per[0].l);
    if (q.kind === "cast") { const el = words(txt, per[0].l, range(0, k0.length), "rm-cap c"); at(el, V ? 72 : 210, V ? 936 : 1500, { min: 48, max: V ? 78 : 74, maxH: V ? 200 : 100, top: V ? 1390 : 772 }); return vis(el, wa, wz, 0.4); }
    if (q.kind === "budget") {
      const n = +m.data, l = per[0].l, f = figOf(l), k = k0, s0 = k[f[0]].s - 0.05, sE = clamp(k[f[1] - 1].e - 0.2, s0 + 1.6, s0 + 2.4), cols = V ? 20 : 40, pt = V ? 46 : 42, rows = Math.ceil(n / cols), X0 = W / 2 - (cols * pt) / 2, Y0 = V ? 170 : 398;
      q.dots = range(0, n).map((j) => { const c = V ? j % cols : Math.floor(j / rows), r = V ? rows - 1 - Math.floor(j / cols) : rows - 1 - (j % rows); return { x: X0 + (c + 0.5) * pt, y: Y0 + (r + 0.5) * pt, r: pt * 0.4, k: 0.74, a: 1, on: s0 + ((sE - s0) * j) / (n - 1) }; });
      const el = words(txt, l, range(0, f[0]), "rm-lead c"); at(el, V ? 72 : 210, V ? 936 : 1500, { min: 40, max: V ? 58 : 60, maxH: 160, top: V ? 1170 : 78 }); vis(el, wa, wz);
      const e2 = h("div", "rm-fig c", txt, "₹400 crore"); COUNT.push({ el: e2, a: s0, f: (t) => `₹${q.dots.filter((d) => d.on <= t).length || 1} crore` }); at(e2, V ? 72 : 210, V ? 936 : 1500, { min: 90, max: V ? 150 : 178, maxH: 220, top: V ? 1300 : 158 }); vis(e2, s0, wz, 0.25);
      const e3 = h("div", "rm-lead lg c", txt, `<i></i>one dot is ₹1 crore`); at(e3, V ? 72 : 210, V ? 936 : 1500, { top: V ? 1490 : 842 }); return vis(e3, wa + 0.5, wz, 0.6);
    }
    if (q.kind === "compare") {
      const D = m.data.split(",").map((x) => /^\s*(.*\S)\s+(\d+)\s*$/.exec(x)).map((x) => ({ n: x[1], v: +x[2] })), cols = V ? 9 : 10, pt = V ? 31 : 36, gap = V ? 48 : 58, fw = cols * pt, tw = D.length * fw + (D.length - 1) * gap, X0 = V ? (W - tw) / 2 : q.side < 0 ? 84 : W - 84 - tw, YB = V ? 890 : 744; q.dots = [];
      D.forEach((d, i) => { let hit = null; per.forEach((p) => { const k = tk(p.l), j = k.findIndex((x) => /₹/.test(x.w) && +x.w.replace(/\D/g, "") === d.v); if (j >= 0) hit = { s: k[j].s - 0.05, e: k[Math.min(k.length - 1, j + 1)].e - 0.15 }; }); const s0 = hit ? hit.s : -9, sE = hit ? clamp(hit.e, hit.s + 1.1, hit.s + 1.9) : -8, x0 = X0 + i * (fw + gap), L = range(0, d.v).map((j) => ({ x: x0 + ((j % cols) + 0.5) * pt, y: YB - (Math.floor(j / cols) + 0.5) * pt, r: pt * 0.41, k: i ? 0.6 : 0.78, a: 1, on: hit ? s0 + ((sE - s0) * j) / d.v : null })); q.dots.push(...L);
        const top = YB - Math.ceil(d.v / cols) * pt, e1 = h("div", "rm-nm c", txt, esc(d.n)), e2 = h("div", "rm-sum" + (i ? " b" : ""), txt, `₹${d.v} crore`); at(e1, x0 - 30, fw + 60, { min: 40, max: V ? 56 : 56, maxH: 80, top: YB + (V ? 18 : 16) }); at(e2, x0 - 30, fw + 60, { min: 40, max: V ? 50 : 56, maxH: 90, bottom: top - 8 }); vis(e1, hit ? s0 - 0.5 : wa, wz); vis(e2, hit ? s0 : wa + 0.2, wz); if (hit) COUNT.push({ el: e2, a: s0, f: (t) => `₹${L.filter((c) => c.on <= t).length || 1} crore` }); });
      /* "very close": the four coins that are missing, as empty moulds */
      const gapN = D[1] ? D[1].v - D[0].v : 0, vc = per.map((p) => tk(p.l).find((x) => x.em && !/₹/.test(x.w) && /very|close/i.test(x.w))).find(Boolean); if (gapN > 0 && gapN < 9 && vc) q.miss = range(D[0].v, D[1].v).map((j) => ({ x: X0 + ((j % cols) + 0.5) * pt, y: YB - (Math.floor(j / cols) + 0.5) * pt, r: pt * 0.41, t: vc.s - 0.1 }));
      return per.forEach((p) => { const el = words(txt, p.l, range(0, tk(p.l).length), "rm-cap"); at(el, C.x, C.w, { min: 42, max: V ? 70 : 72, maxH: V ? 280 : 560, ...(V ? { top: 1068 } : { mid: 500 }) }); vis(el, p.a, p.z, i0(p), 0.3); });
    }
    if (q.kind === "share") {
      const cxx = V ? W / 2 : q.side < 0 ? 510 : W - 510, cy = V ? 560 : 452, R1 = V ? 400 : 350, pt = V ? 28 : 25, em = k0.find((x) => x.em); q.dots = [];
      for (let r = R1; r > R1 - 5 * pt; r -= pt) { const n = Math.round((TAU * r) / pt / 4) * 4; range(0, n).forEach((j) => { const a = (j / n) * TAU - Math.PI / 2, u = j / n; q.dots.push({ x: cxx + Math.cos(a) * r, y: cy + Math.sin(a) * r, r: pt * 0.41, k: 0.7, a: 1, kf: (t) => { const w = 0.2 + 0.085 * Math.sin(t * 0.85 - 1) + 0.03 * Math.sin(t * 1.7), s = sm(w - u, -0.012, 0.03) * sm(u, -0.01, 0.012); return 0.04 + 0.1 * (0.5 + 0.5 * Math.sin(t * 0.9 + u * 19)) + s * (0.62 + 0.1 * Math.sin(t * 1.3 + r * 0.05)); } }); }); }
      const qm = h("div", "rm-q", txt, "?"); qm.style.left = cxx - 200 + "px"; qm.style.width = "400px"; qm.style.fontSize = (V ? 300 : 260) + "px"; stacks.push(() => { qm.style.top = cy - qm.offsetHeight / 2 + "px"; }); vis(qm, q.t + q.d * 0.75, wz, 0.6); void em;
      const el = words(txt, per[0].l, range(0, k0.length), "rm-cap"); at(el, C.x, C.w, { min: 44, max: V ? 74 : 78, maxH: V ? 360 : 560, ...(V ? { top: 1120 } : { mid: 462 }) }); return vis(el, wa, wz);
    }
    if (q.kind === "fees") {
      const R = m.data.split(",").map((x) => /^\s*(.*\S)\s+(\?|\d+(?:-\d+)?)\s*$/.exec(x)).map((x) => { const v = x[2] === "?" ? null : x[2].split("-").map(Number); return { n: x[1], v: v && [v[0], v.at(-1)] }; }), rh = V ? 116 : 75, Y0 = V ? 96 : 56, cw = V ? 936 : 1342, X0 = V ? 72 : q.side < 0 ? 70 : W - 70 - cw, nw = V ? cw : 392, pt = V ? 46.8 : 32, cx0 = V ? X0 : X0 + nw + 28; q.dots = [];
      const step = Math.min(0.32, (per[0].l.end - q.t - 2.4) / R.length);
      R.forEach((r, i) => { const y = Y0 + i * rh + rh / 2, t0 = q.t + q.d * 0.8 + i * step, el = h("div", "rm-rn" + (r.v ? "" : " k"), txt, esc(r.n)), yT = V ? y - 34 : y; el.style.left = X0 + "px"; el.style.width = nw + "px"; if (V) el.style.textAlign = "left"; stacks.push(() => { el.style.top = yT - el.offsetHeight / 2 + "px"; }); vis(el, t0 - 0.2, wz, 0.5);
        const e2 = h("div", "rm-rv" + (r.v ? "" : " k"), txt, r.v ? `₹${r.v[0] === r.v[1] ? r.v[0] : `${r.v[0]} to ${r.v[1]}`} crore` : "a share of the profit"); e2.style.left = (V ? X0 : r.v ? cx0 + 20 * pt + 20 : cx0 + 92) + "px"; e2.style.width = (V ? cw : r.v ? 250 : 600) + "px"; if (V) e2.style.textAlign = "right"; stacks.push(() => { e2.style.top = yT - e2.offsetHeight / 2 + "px"; }); vis(e2, t0, wz, 0.5);
        if (r.v) range(0, 20).forEach((j) => q.dots.push({ x: cx0 + (j + 0.5) * pt, y: V ? y + 22 : y, r: pt * 0.4, a: j < r.v[1] ? (j < r.v[0] ? 1 : 0.5) : 0.42, k: j < r.v[0] ? 0.78 : 0.62, on: j < r.v[1] ? t0 + j * 0.018 : 1e9 })); else q.dots.push(...put(crown(V ? 74 : 72, V ? 4.6 : 4.5).dots, cx0 + (V ? 330 : 0), yT - 27).map((d) => ({ ...d, on: t0 }))); });
      const el = words(txt, per[0].l, range(0, k0.length), "rm-cap"); at(el, C.x, C.w, { min: 42, max: V ? 64 : 64, maxH: V ? 220 : 620, ...(V ? { top: 1400 } : { mid: 468 }) }); return vis(el, wa, wz);
    }
  }

  /* title pages, the name of the channel, the end */
  P.forEach((q) => {
    if (q.kind === "title") {
      const l = q.l, k = tk(l), e0 = k.findIndex((x) => x.em), e1 = k.length - 1 - [...k].reverse().findIndex((x) => x.em), W1 = k.slice(e0, e1 + 1).map((x) => x.w.toUpperCase().replace(/[.?!;:]+$/, "")).map((x, i, a) => (i === a.length - 1 ? x.replace(/,$/, "") : x)), quest = /question/i.test(W1.join(" ")), long = l.end - l.start > 4.4, cr = quest || long ? crown(V ? 230 : 210, V ? 9.6 : 8.8) : null, cy = (V ? 800 : 452) + (cr ? (V ? 70 : 74) : 0), g = bigWords(W1, V ? 936 : 1600, V ? 620 : cr ? 360 : 440, cy, V ? 260 : 300);
      fill(g.dots, k[e0].s - 0.15, Math.max(k[e1].e, k[e0].s + 0.8)); q.dots = g.dots; q.pour = long ? 1 : 0;
      const pre = range(0, e0), post = range(e1 + 1, k.length); let top = g.top;
      if (cr) { const y = g.top - (pre.length ? (V ? 170 : 128) : 60) - cr.h; q.dots = [...fill(put(cr.dots, W / 2 - cr.w / 2, y), q.t + q.d * 0.7, Math.max(q.t + q.d + 0.9, k[e0].s - 0.1)), ...q.dots]; void top; }
      [[pre, 0], [post, 1]].forEach(([ids, z]) => { if (!ids.length) return; const el = words(txt, l, ids, "rm-tl"); at(el, V ? 72 : 210, V ? 936 : 1500, { min: 44, max: V ? 70 : 68, maxH: V ? 180 : 96, ...(z ? { top: g.bottom + (V ? 58 : 48) } : { bottom: g.top - (V ? 48 : 40) }) }); vis(el, q.t + q.d * 0.5, q.t1 - 0.08, 0.45, 0.35); });
    } else if (q.kind === "seal") {
      const c = crown(380, 13), g = bigWords(String(B.channel).split(/\s+/), 900, 330, 800, 260), a = q.t + q.d * 0.7; q.dots = [...fill(put(c.dots, W / 2 - c.w / 2, g.top - c.h - 76), a, a + 0.9), ...fill(g.dots, a + 0.3, a + 1.6)];
    } else if (q.kind === "name") {
      const l = q.lines[0], k = tk(l), c = crown(V ? 300 : 270, V ? 11 : 10), g = bigWords(String(B.channel).split(/\s+/), V ? 936 : 1640, V ? 520 : 230, V ? 820 : 470, 280), r = nameIn(l, B.channel), s0 = r ? k[r[0]].s - 0.1 : l.start; q.dots = [...fill(put(c.dots, W / 2 - c.w / 2, g.top - c.h - (V ? 80 : 52)), q.t + q.d * 0.6, s0 + 0.2), ...fill(g.dots, s0, r ? k[r[1] - 1].e + 0.1 : l.start + 1.4)];
      const s = h("div", "rm-series", txt, esc(B.series || "")); at(s, V ? 72 : 210, V ? 936 : 1500, { top: g.bottom + (V ? 60 : 58) }); vis(s, (r ? k[r[1] - 1].e : l.start + 1.4) + 0.1, q.t1 - 0.08, 0.8);
      const el = words(txt, l, range(0, k.length), "rm-cap c"); at(el, V ? 72 : 260, V ? 936 : 1400, { min: 42, max: V ? 62 : 56, maxH: V ? 260 : 150, top: g.bottom + (V ? 220 : 178) }); vis(el, q.t + q.d * 0.6, q.t1 - 0.08);
    } else if (q.kind === "end") {
      const c = crown(V ? 230 : 190, V ? 9 : 8), z = V ? 104 : 118, g = glyph(String(B.channel), z, V ? 7 : 7.6), y = V ? 210 : 74, ln = q.lines.find((l) => nameIn(l, B.channel)), r = ln && nameIn(ln, B.channel), s0 = r ? tk(ln)[r[0]].s - 0.1 : q.t + q.d; q.dots = [...fill(put(c.dots, W / 2 - c.w / 2, y), q.t + q.d * 0.7, q.t + q.d + 0.8), ...fill(put(g.dots, W / 2 - g.w / 2, y + c.h + (V ? 56 : 38)), s0, s0 + 1)];
      q.lines.forEach((l, i) => { const n = q.lines[i + 1], a = i ? Math.max(q.lines[i - 1].end + 0.26, l.start - 0.3) : q.t + q.d * 0.4, zz = n ? Math.max(l.end, Math.min(l.end + 0.2, n.start - 0.34)) : total + 9, el = words(txt, l, range(0, tk(l).length), "rm-cap c"); at(el, V ? 72 : 260, V ? 936 : 1400, { min: 42, max: V ? 70 : 64, maxH: V ? 260 : 160, mid: V ? 830 : 478 }); vis(el, a, zz, 0.35, 0.24); });
      /* three big coins that are struck as they are asked for */
      const find = (re) => { for (const l of q.lines) { const x = tk(l).find((w) => re.test(w.w)); if (x) return x.s - 0.05; } return null; };
      q.btn = [["comment", "Comment", /^comment/i], ["thumb", "Like", /^like/i], ["bellring", "Subscribe", /^subscribe/i]].map(([ic, lab, re]) => ({ ic, lab, t: find(re) })).filter((x) => x.t != null); const bw = V ? 300 : 330, R = V ? 92 : 84, yb = V ? 1160 : 690;
      q.btn.forEach((b, i) => { b.x = W / 2 + (i - (q.btn.length - 1) / 2) * bw; b.y = yb; b.r = R; const el = h("div", "rm-btn", txt, `${K.icon(b.ic)}`); el.style.cssText += `;left:${b.x - R}px;top:${yb - R}px;width:${2 * R}px;height:${2 * R}px`; vis(el, q.t + q.d * 0.6, total + 9, 0.6); b.a = q.t + q.d * 0.6; const lit = h("div", "rm-btn on", txt, `${K.icon(b.ic)}`); lit.style.cssText = el.style.cssText; vis(lit, b.t, total + 9, 0.3); const lb = h("div", "rm-bl", txt, b.lab); lb.style.left = b.x - bw / 2 + "px"; lb.style.width = bw + "px"; lb.style.top = yb + R + 16 + "px"; vis(lb, q.t + q.d * 0.6, total + 9, 0.6); anim(lb, [{ color: "#c9a88a" }, { color: "#ffe0a4" }], b.t, 0.4); });
    }
  });
  /* names: the same star on two pictures in a row keeps the name standing still */
  NAMES.sort((a, b) => a.a - b.a).forEach((n, i) => { const p = NAMES[i - 1]; if (p && !p.gone && p.text === n.text && p.x === n.x && n.a - p.z < 0.8 && !(n.own && n.spoken > 0)) { n.gone = p; } });
  NAMES.forEach((n) => { if (n.gone) return; let z = n.z; NAMES.forEach((x) => { let r = x.gone; while (r && r.gone) r = r.gone; if (r === n) { z = Math.max(z, x.z); if (x.el) x.el.remove(); } }); const el = n.el || at(h("div", "rm-nm", txt, esc(n.text)), n.x, n.w, { min: 56, max: V ? 104 : 124, maxH: V ? 130 : 290, bottom: A.name }); vis(el, n.a, z); });

  /* 9:16: where a Short ends, the way to the full video, in the place of the words */
  let fullEl = null; if (V && B.full) { const parts = (typeof B.full === "string" ? B.full.split("|") : [].concat(B.full)).map((s) => String(s.text || s).trim()), a = LASTL.end + 0.34; fullEl = h("div", "rm-full", stage, `<i><svg viewBox="0 0 24 24"><path d="M8 4.8v14.4L19.6 12z" fill="currentColor"/></svg></i><div><b>${esc(parts[0])}</b>${parts[1] ? `<em>${esc(parts[1])}</em>` : ""}</div>`); vis(fullEl, a, total + 9, 0.6); anim(fullEl, [{ translate: "0 40px" }, { translate: "0 0" }], a, 0.9, { ease: "out" }); anim(fullEl, [{ scale: 1 }, { scale: 1.022 }, { scale: 1 }], a + 1.3, 1.4, { ease: "inOut" }); }

  /* ================= the clips' time on screen ================= */
  P.forEach((q, i) => { const n = P[i + 1]; if (q.clip) K.useClip(q.slot, i ? q.t + 0.49 * q.d : 0, Math.min(total + 1, q.t1 + (n ? 0.51 * n.d : 0)), true); if (i) cue(q.t + 0.1, "whoosh", 0.03); });

  /* ================= the treasure ================= */
  const HP = V ? 18 : 16, NC = Math.ceil(W / HP), BED = Array.from({ length: NC }, (_, i) => Math.round(clamp((V ? 3 : 1.9) + 0.9 * Math.sin(i * 0.085 + 1) + 0.6 * Math.sin(i * 0.21 + 4), 1, 4))), HEAP = BED.map(() => []), hx = (i) => (i + 0.5) * HP, hy = (i, r) => H - (BED[i] + r + 0.5) * HP + 5;
  /** coins that leave the words and fall into the treasure: near where they came from, where it is lowest */
  function pourIn(src, t0, span) { const L = [...src].sort((a, b) => b.y - a.y || a.x - b.x), n = L.length; L.forEach((s, j) => { let bi = 0, bc = 1e9; for (let i = 0; i < NC; i++) { const c = BED[i] + HEAP[i].length + Math.abs(hx(i) - s.x) / (V ? 110 : 120) + 0.35 * Math.sin(i * 0.19 + 2); if (c < bc) (bc = c), (bi = i); } const a = t0 + (span * j) / Math.max(1, n - 1 || 1), y1 = hy(bi, HEAP[bi].length); HEAP[bi].push({ ...s, i: bi, y1, x1: hx(bi), t0: a, tl: a + 0.55 + 0.42 * Math.sqrt(Math.max(0, y1 - s.y) / 900) }); s.out = a; }); }
  /* every fee, the budget, the opening: poured when their page has been read */
  const FLY = [];
  [...ROWS.filter((r) => r.fee).map((r) => ({ t: r.z, f: () => { const o = []; for (let c = 0; c < r.fee.n; c++) range(0, r.fee.hi).forEach((j) => o.push({ x: r.x + j * r.p, y: r.y, r: r.p * COINR, j, c })); pourIn(o, r.z, 0.4); r.outs = range(0, r.fee.hi).map((j) => Math.min(...o.filter((x) => x.j === j).map((x) => x.out))); } })),
    ...FIELDS.filter((f) => f.n).map((f) => ({ t: f.z, f: () => { const o = range(0, f.n).map((j) => ({ ...spot(f, j), j, r: f.p * COINR })); pourIn(o, f.z, 0.7); f.outs = o.sort((a, b) => a.j - b.j).map((x) => x.out); } })),
    ...P.filter((q) => q.kind === "budget").map((q) => ({ t: q.t1, f: () => pourIn(q.dots.map((d) => ({ x: d.x, y: d.y, r: d.r })), q.t1 + 0.05, 0.75) }))].sort((a, b) => a.t - b.t).forEach((x) => x.f());
  function spot(f, j) { const c = Math.floor(j / f.byCol), r = j % f.byCol; return { x: f.x + c * f.p, y: f.y + (f.byCol - 1 - r) * f.p }; }
  HEAP.forEach((L) => L.forEach((s) => FLY.push(s)));
  const nz = (x, t) => 0.5 + 0.27 * Math.sin(x * 1.31 + t * 0.62) * Math.cos(x * 0.47 - t * 0.41) + 0.23 * Math.sin(x * 2.7 - t * 1.05 + 1.7);
  const heapN = (i, t) => { let n = 0; for (const s of HEAP[i]) if (s.tl <= t) n++; return n; }, heapTop = (x, t) => { const i = clamp(Math.floor(x / HP), 0, NC - 1); return hy(i, heapN(i, t)); };
  const loudOf = (q, t) => { if (!q || !q.clip) return 0; const e = envOf(q.slot), v = e.length ? e[clamp(Math.floor((t - (q.i ? q.t + 0.49 * q.d : 0)) * 30), 0, e.length - 1)] || 0 : 0; return v * (0.12 + 0.88 * sm(t, q.quiet, q.quiet + 0.7)); };
  function treasure(c, t, loud) {
    for (let i = 0; i < NC; i++) {
      const n = heapN(i, t), lift = loud * (V ? 34 : 26) * Math.pow(nz(i * 0.45, t * 5), 1.5), shim = nz(i * 0.12, t * 0.55), x = hx(i), tot = BED[i] + n;
      for (let r = 0; r < tot; r++) { const gold = r >= BED[i], s = gold ? HEAP[i][r - BED[i]] : null, dep = tot - 1 - r, y = H - (r + 0.5) * HP + 5 - lift * ((r + 1) / Math.max(3, tot)), hot = s ? Math.exp(-Math.max(0, t - s.tl) * 2.4) * 0.35 : 0; coin(c, gold ? clamp(0.7 - 0.06 * dep, 0.36, 0.7) + 0.14 * (shim - 0.4) + hot + 0.2 * loud : 0.16 + 0.17 * shim * (dep ? 0.6 : 1) + 0.3 * loud, x, y, HP * 0.45, gold ? 1 : 0.9); }
    }
    for (const s of FLY) { if (t < s.t0 || t >= s.tl) continue; const u = (t - s.t0) / (s.tl - s.t0), y = lerp(s.y, s.y1, Math.pow(u, 1.9)), x = lerp(s.x, s.x1, sine(u)); coin(c, 0.78 + 0.12 * (1 - u), x, y, lerp(s.r, HP * 0.45, sm(u, 0, 0.6)), 1); }
    c.globalAlpha = 1;
  }
  const RB = rand(71), SPK = Array.from({ length: V ? 12 : 16 }, () => ({ p: 7 + RB() * 6, o: RB() * 13, x: RB(), h: 0.35 + 0.65 * RB(), w: 0.4 + RB() * 0.7, a: RB() * TAU, r: 1.6 + RB() * 1.9 }));
  function world(c, t, loud) {
    c.globalAlpha = 1; c.drawImage(BG, 0, 0); glow(c, W / 2, H + 60, W * 0.7, V ? 640 : 470, 0.62 + 0.06 * Math.sin(t * 0.5) + 0.3 * loud);
    SPK.forEach((s) => { const u = (((t + s.o) % s.p) + s.p) % s.p / s.p, x = s.x * W + Math.sin(t * s.w + s.a) * 30 * u, y = H - 60 - u * s.h * (V ? 620 : 520); coin(c, 0.6 + 0.3 * (1 - u), x, y, s.r * (1 - 0.4 * u), Math.sin(Math.PI * u) * (0.5 + 0.4 * loud)); }); c.globalAlpha = 1;
  }
  /** a long question gets a slow rain of coins at both sides of the words */
  const RP = rand(5), RAIN = Array.from({ length: V ? 40 : 90 }, (_, i) => ({ l: i % 2, x: Math.floor(RP() * (V ? 4 : 9)), p: 1.7 + RP() * 0.9, o: RP() * 3 }));
  function rain(c, q, t) { const al = sm(t, q.t + q.d * 0.8, q.t + q.d + 0.8) * (1 - sm(t, q.t1 - 0.5, q.t1 + 0.1)); if (al <= 0) return; RAIN.forEach((d) => { const u = ((t + d.o) % d.p) / d.p, x = d.l ? W - (d.x + 1.5) * HP * 1.1 : (d.x + 1.5) * HP * 1.1, y = -20 + (heapTop(x, t) + 10) * u * u; coin(c, 0.5 + 0.35 * u, x, y, HP * 0.42, al * 0.85 * sm(u, 0, 0.12)); }); c.globalAlpha = 1; }

  /* ================= what lies over the page: fee rows, fields, seats ================= */
  /* rows in the same place are one row: its empty moulds stay while the coins change */
  ROWS.forEach((r, i) => { const p = ROWS[i - 1]; r.da = r.a; if (p && p.key === r.key && r.a - p.z < 0.9) { p.keep = 1; r.held = 1; } });
  function rows(c, t) {
    ROWS.forEach((r) => {
      if (t < r.a - 0.6 || t > r.z + 1.2) return; const a = (r.held ? 1 : sm(t, r.a, r.a + 0.5)) * (r.keep ? (t < r.z + 0.45 ? 1 : 0) : 1 - sm(t, r.z, r.z + 0.4)), pr = r.p * COINR; if (r.held && t < r.a - 0.05 + 0) return;
      for (let j = 0; j < 20; j++) { const x = r.x + j * r.p, on = r.fee && j < r.fee.hi ? r.fee.on[j] : 1e9, out = r.fee && j < r.fee.hi ? r.outs[j] : 1e9; if (a > 0) coin(c, 0.02 + 0.05 * Math.sin(t * 0.9 + j * 0.5), x, r.y, pr, a * 0.85 * (r.fee && j < r.fee.hi ? 1 - 0.7 * sm(t, on, on + 0.3) * (1 - sm(t, out, out + 0.2)) : 1)); if (t < on || t >= out) continue;
        const u = clamp((t - on) / 0.42, 0, 1), soft = j >= r.fee.lo, s = pr * lerp(1.18, 1, sine(u)) * 1.045, y = r.y - 30 * (1 - sine(u)) * (1 - sine(u)); c.globalAlpha = sm(u, 0, 0.5) * (soft ? 0.88 + 0.12 * Math.sin(t * 1.4 + j * 0.6) : 1); c.drawImage(soft ? BIG2 : BIG, x - s, y - s, 2 * s, 2 * s); if (u < 1) coin(c, 1, x, y, pr, (1 - u) * (soft ? 0.3 : 0.6) * sm(u, 0, 0.3)); }
    }); c.globalAlpha = 1;
  }
  const SEATO = (() => { const L = range(0, 100).map((j) => ({ r: Math.floor(j / 20), c: j % 20 })); return L.map((s, i) => ({ ...s, i, d: Math.hypot((s.c - 9.5) / 9.5, (s.r - 2) / 2.5) + 0.0001 * i })).sort((a, b) => a.d - b.d); })();
  function fields(c, t) {
    FIELDS.forEach((f) => {
      if (t < f.a || t > f.z + 1.2) return; const a = sm(t, f.a, f.a + 0.5) * (1 - sm(t, f.z, f.z + 0.4));
      if (f.n) { for (let j = 0; j < f.n; j++) { const s = spot(f, j), on = f.on(j), r = f.p * COINR; coin(c, 0.03, s.x, s.y, r, a * 0.8 * (1 - sm(t, on, on + 0.2))); if (t < on || t >= f.outs[j]) continue; const u = t - on; coin(c, 0.76 + 0.24 * Math.exp(-u * 3) + 0.05 * Math.sin(t * 1.1 + j), s.x, s.y, r, sm(u, 0, 0.18)); } return; }
      const w = f.w, yS = f.y - 34, ev = f.ev; /* the screen, and the rows bending towards it */
      c.globalAlpha = a; c.strokeStyle = css(0.62, 1); c.lineWidth = 5; c.lineCap = "round"; c.beginPath(); c.moveTo(f.x - f.p / 2 + 50, yS + 8); c.quadraticCurveTo(f.x - f.p / 2 + w / 2, yS - 12, f.x - f.p / 2 + w - 50, yS + 8); c.stroke();
      let n = 0; ev.forEach((e) => { if (t >= e.a) n = e.n0 + (e.n1 - e.n0) * clamp((t - e.a) / (e.z - e.a), 0, 1); });
      SEATO.forEach((s, o) => { const x = f.x + s.c * f.p, y = f.y + 14 + s.r * f.p * 1.1 + 9 * (1 - Math.pow((s.c - 9.5) / 9.5, 2)) * -1, u = clamp(n - o, 0, 1); coin(c, lerp(0.03, 0.78 + 0.05 * Math.sin(t * 1.2 + s.i), u) + (u > 0 && u < 1 ? 0.2 : 0), x, y, f.p * 0.38, a * lerp(0.85, 1, u)); });
    }); c.globalAlpha = 1;
  }
  function buttons(c, q, t) { (q.btn || []).forEach((b) => { const a = sm(t, b.a, b.a + 0.6), u = sm(t, b.t, b.t + 0.45); coin(c, 0.03, b.x, b.y, b.r, a * (1 - u)); if (u > 0) { const s = b.r * (1 + 0.05 * Math.sin(Math.PI * clamp((t - b.t) / 0.7, 0, 1))) * 1.045; glow(c, b.x, b.y, b.r * 2.4, b.r * 2.4, 0.5 * u); c.globalAlpha = u; c.drawImage(BIG, b.x - s, b.y - s, 2 * s, 2 * s); } }); c.globalAlpha = 1; }

  /* ================= from one page to the next: minted, poured, set ================= */
  const dotsAt = (q, t) => (q.dots ? q.dots : cells(q, gOf(q, t)));
  /** who becomes whom: both sheets are cut into columns and rows of equal shares, so the metal keeps its order while it runs */
  function pairs(q) {
    if (q.pr) return q.pr; const pv = P[q.i - 1], AL = dotsAt(pv, q.t).map((d) => ({ ...d })), ZL = dotsAt(q, -1).map((d) => ({ ...d })), n = Math.max(AL.length, ZL.length), S = Math.max(6, Math.round(Math.sqrt(n)));
    const cut = (L) => { const o = L.map((_, i) => i).sort((a, b) => L[a].x - L[b].x || L[a].y - L[b].y), R = []; for (let k = 0; k < S; k++) R.push(o.slice(Math.floor((k * o.length) / S), Math.floor(((k + 1) * o.length) / S)).sort((a, b) => L[a].y - L[b].y)); return R; }, a = cut(AL), z = cut(ZL), out = [];
    for (let k = 0; k < S; k++) { let ak = a[k], zk = z[k]; if (!ak.length) ak = a.find((x) => x.length); if (!zk.length) zk = z.find((x) => x.length); const mm = Math.max(ak.length, zk.length); for (let i = 0; i < mm; i++) out.push({ a: AL[ak[Math.floor((i * ak.length) / mm)]], z: ZL[zk[Math.floor((i * zk.length) / mm)]] }); }
    const x0 = Math.min(...AL.map((d) => d.x)), x1 = Math.max(...AL.map((d) => d.x)), y0 = Math.min(...AL.map((d) => d.y)), y1 = Math.max(...AL.map((d) => d.y)); out.forEach((o) => { const px = (o.a.x - x0) / (x1 - x0 || 1), py = (o.a.y - y0) / (y1 - y0 || 1); o.st = 0.26 * (0.5 * px + 0.5 * (1 - py)); if (o.a.u0 == null) o.a.u0 = o.st; if (o.z.u0 == null) o.z.u0 = o.st; });
    return (q.pr = { A: AL, Z: ZL, L: out });
  }
  /** photo dots of a picture on its way in or out */
  function photoDots(c, q, t, L, rad) { const bs = boxesOf(q, gOf(q, t)); bs.forEach((b, ti) => { const p = padOf(b); clearPN(); pn.fillStyle = "#fff"; pn.beginPath(); let n = 0; for (const d of L) { if (d.ti !== ti) continue; const r = rad(d); if (r < 0.5) continue; n++; const x = d.x - b.x + p.l, y = d.y - b.y + p.t; pn.moveTo(x + r, y); pn.arc(x, y, r, 0, TAU); } if (!n) return; pn.fill(); pn.globalCompositeOperation = "source-atop"; putPic(pn, b, t, p.l, p.t); const w = Math.min(PN.width, Math.ceil(b.w + p.l + p.r)), hh = Math.min(PN.height, Math.ceil(b.h + p.t + p.b)); c.globalAlpha = 1; c.drawImage(PN, 0, 0, w, hh, b.x - p.l, b.y - p.t, w, hh); }); }
  /* the last face is a photograph a good moment before the page ends, however short the line is */
  const castT = (q) => { const a = q.t + q.d * 0.96, rem = q.t1 - a, d = Math.min(0.75, rem * 0.42), n = q.tiles.length; return { a, d, st: Math.min(0.17, Math.max(0.02, (rem - d - Math.min(0.9, rem * 0.24)) / Math.max(1, n - 1))) }; };
  const devOf = (q, b, t) => { const c = castT(q), a = c.a + b.dev * c.st; return sm(t, a, a + c.d); }; /* a wall of posters develops one after another */
  function morph(c, t, q, pv, p) {
    const { A, Z, L } = pairs(q), U = 1 - 0.26, uOf = (st) => clamp((p - st) / U, 0, 1), picA = !pv.dots, picZ = !q.dots, late = q.kind === "cast";
    if (picA) photoDots(c, pv, t, A, (d) => lerp(d.R, 0, sm(uOf(d.u0), 0.02, 0.32)));
    if (picZ && !late) photoDots(c, q, t, Z, (d) => lerp(0, d.R, sm(uOf(d.u0), 0.7, 1)));
    for (const o of L) {
      const u = uOf(o.st), e = sine((u - 0.16) / 0.62), a = o.a, z = o.z, dx = z.x - a.x, dy = z.y - a.y, far = Math.min(90, Math.hypot(dx, dy) * 0.13), x = a.x + dx * e, y = a.y + dy * e + Math.sin(Math.PI * e) * far;
      const ka = picA ? a.k : heat(a, t), kz = picZ ? z.k : heat(z, t), run = Math.sin(Math.PI * e), k = lerp(ka, kz, e) + run * (0.12 + 0.5 * Math.max(0, 0.55 - lerp(ka, kz, e)));
      const ra = picA ? lerp(Math.max(a.r, a.ga * a.R), a.r, sm(u, 0, 0.2)) : a.r, rz = picZ && !late ? lerp(z.r, Math.max(z.r, z.ga * z.R), sm(u, 0.8, 1)) : z.r;
      const al = (picA ? Math.max(sm(u, 0, 0.2), a.ga) : lerp(a.a, 1, sm(u, 0, 0.3))) * (picZ ? (late ? 1 : lerp(1, z.ga, sm(u, 0.78, 1))) : lerp(1, z.a, sm(u, 0.7, 1)));
      coin(c, k, x, y, lerp(ra, rz, e), al);
    }
    c.globalAlpha = 1;
  }
  function rest(c, q, t) {
    if (q.dots) { for (const d of q.dots) coin(c, heat(d, t), d.x, d.y, d.r, d.a); if (q.miss) q.miss.forEach((d) => { const u = sm(t, d.t, d.t + 0.4); if (u > 0) { c.globalAlpha = u * (0.75 + 0.25 * Math.sin(t * 2.4)); c.strokeStyle = css(0.9); c.lineWidth = 3.4; c.beginPath(); c.arc(d.x, d.y, d.r - 1, 0, TAU); c.stroke(); } }); c.globalAlpha = 1; return; }
    if (q.kind === "cast" && t < castT(q).a + q.tiles.length * castT(q).st + castT(q).d + 0.1) { const bs = boxesOf(q), L = cells(q), v = bs.map((b) => devOf(q, b, t)); for (const d of L) { const u = v[d.ti]; if (u < 1) coin(c, d.k, d.x, d.y, d.r, 1 - sm(u, 0.55, 1) * (1 - d.ga)); } photoDots(c, q, t, L.filter((d) => v[d.ti] > 0 && v[d.ti] < 1), (d) => d.R * v[d.ti]); bs.forEach((b, i) => { if (v[i] >= 1) drawBox(c, b, t); }); return; }
    boxesOf(q, gOf(q, t)).forEach((b) => drawBox(c, b, t));
  }
  function frame(t) {
    let k = P.length - 1; while (k > 0 && P[k].t > t) k--; const q = P[k], pv = k ? P[k - 1] : null, p = pv ? clamp((t - q.t) / q.d, 0, 1) : 1, loud = p < 1 ? lerp(loudOf(pv, t), loudOf(q, t), p) : loudOf(q, t);
    world(cx, t, loud); treasure(cx, t, loud);
    if (q.pour) rain(cx, q, t); if (pv && pv.pour) rain(cx, pv, t);
    if (p >= 1) { rest(cx, q, t); if (!q.dots) boxesOf(q, gOf(q, t)).forEach((b) => alive(cx, b, t, sm(t, q.t + q.d, q.t + q.d + 1) * (1 - sm(t, q.t1 - 0.6, q.t1)))); } else if (q.link) closer(q, sine(p)).forEach((b) => { drawBox(cx, b, t); alive(cx, b, t, 1); }); else morph(cx, t, q, pv, p);
    rows(cx, t); fields(cx, t); buttons(cx, q, t);
  }

  /* ================= Pip: always the original, small, on the words' side ================= */
  const pipW = h("div", "rm-pipw", stage), host = K.mascot(pipW, { size: 300 }); host.el.classList.add("rm-host");
  const PZ = V ? 0.44 : 0.37, PY = V ? 1706 : 962, pxOf = (q) => (V ? 134 : (q.side || 0) < 0 ? W - 104 : 104); let px = pxOf(P[0]); host.place(-0.02, 0.001, px, PY, PZ);
  const hush = P.filter((q) => q.g0 < Infinity).map((q) => [q.g0, q.t1 + (P[q.i + 1] ? P[q.i + 1].d * 0.7 : 0)]);
  const jumps = []; P.forEach((q) => { if (!q.side || !q.i) return; const x = pxOf(q); if (x !== px) { jumps.push([q.t + 0.05, x]); px = x; } });
  const EV = [...hush.map(([a, z]) => ({ a, z })), ...jumps.map(([a, x]) => ({ a, z: a + 0.75, x }))].sort((a, b) => a.a - b.a); for (let i = 1; i < EV.length; i++) if (EV[i].a < EV[i - 1].z + 0.5) { EV[i - 1].z = Math.max(EV[i - 1].z, EV[i].z); if (EV[i].x != null) { EV[i - 1].x = EV[i].x; EV[i - 1].at = EV[i].a; } EV.splice(i--, 1); }
  set(pipW, { opacity: 1 }, 0); EV.forEach((e) => { anim(pipW, [{ opacity: 1 }, { opacity: 0 }], e.a, 0.4, { ease: "inOut", fill: "forwards" }); if (e.x != null) host.place(Math.max(e.a + 0.45, e.at || 0), 0.001, e.x, PY, PZ); if (e.z < total) anim(pipW, [{ opacity: 0 }, { opacity: 1 }], Math.max(e.z, e.a + 0.6), 0.5, { ease: "inOut", fill: "forwards" }); });
  P.forEach((q) => q.lines.forEach((l) => { const i = tk(l).findIndex((k) => /^pip$/i.test(strip(k.w))); if (i >= 0) host.hop(tk(l)[i].s); }));

  await K.ready(); await E.frame();
  fits.forEach(([el, o]) => K.fit(el, o)); await E.frame(); stacks.forEach((f) => f());
  hook((t) => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.globalCompositeOperation = "source-over"; frame(t); COUNT.forEach((c) => { if (t < c.a - 0.1) return; const s = c.f(t); if (c.s !== s) c.el.textContent = c.s = s; }); });
  window.__rm = { P, boxesOf, gOf, cells, total };
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
