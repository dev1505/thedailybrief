/* Bannerlane: a festival street in daylight. One long road; the camera travels along it sideways and never stops. Clips hang over the
   road as torn-paper hoardings beside words painted large; to change the picture the camera runs on (0.6 s) and the next hoarding comes
   in from the right. The sky goes from violet before sunrise to golden morning to clear day. When the voice stops the same clip glides
   to the middle, the words roll off, and petals jump with how loud that crowd really is (images/<slot>.env.json).
   A line with [sound b7 1.1 @word +0.4] and a [pause] is a "moment". A line with [3, 4, 5] shows them one after another, each in
   proportion to its length. The same slot on neighbouring lines simply plays on. Words in an image label: (at: Kolkata) · (note: …) ·
   (words: up) = 9:16: the clip has lettering of its own low down, so our words stand at the top.
   Script item "> City | small line | stop": a painted station sign. A recap line without a picture draws the whole trip as one road; if
   every recap line has one, the road is shown for the first moments of the first line. Every frame is a pure function of t. */
(async () => {
  const { anim, set, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, total, h, esc, tokens, IMG } = K;
  const V = !!K.VERTICAL, W = V ? 1080 : 1920, H = V ? 1920 : 1080, TAU = Math.PI * 2;
  const stage = K.$("#stage");
  document.body.classList.add(V ? "bl-v" : "bl-h");
  const INK = "#3a0a0a", PAPER = "#fff7e6", GOLD = "#ffb400", RED = "#e23b22", TITLE = "Shrikhand", BODY = "Gabarito";
  const smooth = (p) => p * p * (3 - 2 * p), sm = (t, a, b) => smooth(clamp((t - a) / (b - a), 0, 1));
  await Promise.all([`400 90px ${TITLE}`, `800 60px ${BODY}`, `600 40px ${BODY}`, `900 40px ${BODY}`].map((f) => document.fonts.load(f, "Aa8“").catch(() => null)));
  const off = (w, hh) => { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(hh); return [c, c.getContext("2d")]; };
  const cv = h("canvas", "bl-cv qa-skip", stage); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d"), txt = h("div", "bl-txt", stage);

  /* ================= time plan ================= */
  const RUNS = 0.6, PASS = 0.25, UNDER = 0.7; /* seconds: the camera runs on · the next hoarding of the same line · out from under the title cloth */
  const HK = T("hook"), OU = T("outro"), [IT, WS, PR, BD, RC] = ["intro", "workspace", "prep", "board", "recap"].map((k) => (V ? null : T(k)));
  const SEC = B.sections.map((s, i) => {
    const b = T(`sec-${i}`), tl = b.lines.find((l) => s.title && l.id === s.title.id) || b.lines[0], at = {};
    ((s.visual && s.visual.items) || []).forEach((it, k) => { const l = (s.lines || []).find((q) => q.cue === "watch-" + k); if (l) at[l.id] = it; });
    return { i, b, tl, body: b.lines.filter((l) => l !== tl), at };
  });
  const SND = {}; [B.hook, B.intro, B.workspace, B.prep, B.board, ...B.sections.map((s) => [s.title, ...(s.lines || [])]), B.takeaways, B.recap, B.outro].forEach((g) => (g || []).forEach((l) => { if (l && l.sounds) SND[l.id] = l.sounds; }));
  const ALL = [HK, IT, WS, PR, BD, ...SEC.map((x) => x.b), RC, OU].filter(Boolean).flatMap((b) => b.lines).sort((a, b) => a.start - b.start), PRE = {};
  ALL.forEach((l, i) => (PRE[l.id] = i ? ALL[i - 1].end : -9));
  /** the camera leaves a little before a line is spoken, never while the last word still sounds */
  const lead = (l, d = 0.42) => Math.max(PRE[l.id] - 0.04, l.start - d);

  /* ================= pictures ================= */
  const PIC = {}, META = {};
  await Promise.all(Object.keys(IMG).map((s) => new Promise((ok) => { const im = new Image(); im.onload = () => { PIC[s] = im; ok(); }; im.onerror = ok; im.src = IMG[s].src; })));
  const metaOf = (s) => (META[s] ||= (() => { const l = (B.images && B.images[s] && B.images[s].label) || "", g = (k) => { const m = new RegExp(`\\(${k}: ([^)]+)\\)`).exec(l); return m && m[1].trim(); }, at = g("at"), note = g("note"), up = g("words") === "up"; return { up, at: at ? at.split(";")[0].trim() : "", note: note || "" }; })());
  const lenOf = (s) => (K.isClip(s) ? IMG[s].clip.n / IMG[s].clip.fps : 3);
  /** how big a picture hangs: never larger than its own pixels, always whole */
  const SIZE = {}, sizeOf = (s) => (SIZE[s] ||= (() => { const im = PIC[s], ar = im.width / im.height;
    if (V) { const w = Math.min(W, im.width, K.isClip(s) ? W : 1000 * ar), hh = w / ar; return { w, h: hh, cy: hh >= 1800 ? H / 2 : hh > 1290 ? 205 + hh / 2 : 755, full: hh >= 1800 }; }
    if (ar < 0.95) { const hh = Math.min(930, im.height), k = Math.min(1000, im.height) / hh; return { w: hh * ar, h: hh, cy: 522, k }; }
    const w = Math.min(1060, 840 * ar, im.width); return { w, h: w / ar, cy: 512, k: 1 }; })());
  /** loudness 0…1 of a clip's own sound, u seconds into it */
  const loud = (s, u) => { const e = IMG[s] && IMG[s].clip && IMG[s].clip.env; if (!e || u < 0) return 0.35; let a = 0, n = 0; for (let k = -3; k <= 1; k++) { const j = Math.floor(u * 30) + k; if (j < 0 || j >= e.length) continue; for (const c of e[j]) a += parseInt(c, 16); n += 105; } return n ? Math.min(1, (a / n) * 1.7) : 0; };

  /* ================= the running order ================= */
  const SQ = [], caps = [], signs = [], locs = [], QUIET = [];
  const add = (t, kind, o = {}) => { const q = { t, kind, ...o }; SQ.push(q); return q; };
  const tokAt = (l, w) => { const f = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""), k = w && l.tokens.find((x) => f(x.w).startsWith(f(w))); return k ? k.s : l.start; };
  const breakOf = (l) => { const s = (SND[l.id] || []).find((x) => /^b\d+$/.test(x.name) && x.gain >= 0.9); return s ? { t: Math.max(l.start + 0.2, tokAt(l, s.word) + (s.at || 0)), slot: s.name.slice(1) } : null; };
  /** when each picture of a line starts: shares follow the clips' lengths; the clip of the moment is up before its sound */
  function shares(ss, t, b, br) {
    const L = ss.map(lenOf), sum = L.reduce((a, x) => a + x, 0), S = []; let at = t; L.forEach((x) => { S.push(at); at += ((b - t) * x) / sum; });
    if (br && ss.length > 1) { let j = ss.indexOf(br.slot); if (j < 0) j = ss.length - 1; if (j) { const lim = br.t - 0.12, s0 = Math.min(Math.max(S[j], j === ss.length - 1 ? b + 0.5 - L[j] : 0), lim), k = (s0 - t) / Math.max(0.01, S[j] - t); if (Math.abs(k - 1) > 0.001) { for (let i = 1; i < j; i++) S[i] = t + (S[i] - t) * k; S[j] = s0; const rest = L.slice(j).reduce((a, x) => a + x, 0); let u = s0; for (let i = j; i < ss.length; i++) { S[i] = u; u += ((b - s0) * L[i]) / rest; } } } }
    return S;
  }
  let sd = -1, lastS = null, OUT = Infinity;
  /** when the pictures of a line that starts at t have played to their last frame; a photo never runs out */
  const outOf = (l, t) => { const L = K.lineSlots(l.id).filter((s) => PIC[s]); return L.length ? L.reduce((u, s, i) => (!K.isClip(s) ? Infinity : !i && s === lastS ? OUT : (i ? u : t) + lenOf(s)), 0) : Infinity; };
  /** the way on to line l: a little before it is spoken, sooner if the clip has nothing left to show, never into the last word */
  const go = (l, d = 0.42) => { const a = lead(l, d); return Math.min(a, Math.max(OUT, PRE[l.id] + 0.04)); };
  const picLine = (l, t, b, it, br) => {
    const ss = K.lineSlots(l.id).filter((s) => PIC[s]), sign = it && it.icon === "stop" ? it : null; let side = 0, ww = 0, first;
    if (!ss.length) { first = add(t, "open", { l, own: !!sign }); lastS = null; }
    else {
      if (ss[0] !== lastS) sd = -sd; side = sd; const S = shares(ss, t, b, br); ww = V ? 0 : Math.max(...ss.map((s) => sizeOf(s).w));
      ss.forEach((s, i) => { const q = add(S[i], "pic", { slot: s, l, side, group: i > 0, lv: br ? [[br.t, b]] : [] }); first ||= q; }); lastS = ss[ss.length - 1];
      if (br) QUIET.push([br.t, b]);
    }
    if (sign) signs.push({ it: sign, a: t, b: br ? br.t : b, roll: !!br, side, ww });
    caps.push({ l, a: t, b: br ? br.t + 0.02 : b, roll: !!br, side, ww, sign, kind: first.kind });
  };
  /** one line after another from a; nx = the line that follows (d: how early the camera leaves for it) or a time. Gives back when the last one ends */
  const runLines = (L, a, nx, d, at = {}) => { L.forEach((l, k) => { OUT = outOf(l, Math.max(a, 0)); const n = L[k + 1], b = n ? go(n) : typeof nx === "number" ? nx : go(nx, d); picLine(l, a, b, at[l.id], breakOf(l)); a = b; }); return a; };
  const OPEN = V && B.ending === "open"; /* a Short that ends on its question: the street runs on, no buttons */

  let cur = runLines(HK.lines, -2, V ? SEC[0].tl : HK.end - 0.02, 0.5);
  if (!V) { /* the channel's name, once, painted over the whole sky; then the picture of that line beside its last sentence */
    const l0 = IT.lines[0], rest = [...IT.lines.slice(1), ...WS.lines, ...PR.lines, ...BD.lines], nx = rest[0] || SEC[0].tl, n1 = lead(nx), s0 = K.lineSlots(l0.id).find((s) => PIC[s]), k = l0.tokens.findLastIndex((x, i) => i && /[.!?]["”]?$/.test(l0.tokens[i - 1].w));
    const cut = s0 ? clamp(k > 0 ? l0.tokens[k].s - 0.35 : n1 - 3, l0.start + 1.5, Math.max(l0.start + 1.5, n1 - 1.6)) : n1; add(cur, "name"); caps.push({ l: l0, a: cur, b: cut, side: 0, ww: 0, kind: "name" }); lastS = null; cur = cut; if (cut < n1) cur = runLines([l0], cut, nx, rest.length ? 0.42 : 0.5); if (rest.length) cur = runLines(rest, cur, SEC[0].tl, 0.5);
  }
  const last = OU.lines[OU.lines.length - 1];
  SEC.forEach((x) => { add(cur, "chap", { i: x.i }); lastS = null; const n = SEC[x.i + 1], a = x.body[0] ? lead(x.body[0], V ? 0.66 : 0.42) : cur + 1.5; cur = runLines(x.body, a, n ? n.tl : (RC || OU).lines[0], n ? 0.5 : 0.42, x.at); });
  if (RC) { const L = RC.lines; let done = false; L.forEach((l, k) => { const nx = L[k + 1] || OU.lines[0], b = lead(nx), br = breakOf(l), s0 = K.lineSlots(l.id).find((s) => PIC[s]), a = cur;
      if (done || (s0 && (k || L.some((x) => !K.lineSlots(x.id).length)))) { cur = runLines([l], a, nx); return; }
      done = true; const c = s0 ? Math.min(br ? br.t - 0.4 : b - 1, Math.max(a + 2, b - lenOf(s0) + 0.5)) : b; add(a, "road", { l }); caps.push({ l, a, b: c, side: 0, ww: 0, kind: "road" }); lastS = null; cur = c; if (c < b) cur = runLines([l], c, nx); }); }
  const lastPic = V && K.lineSlots(last.id).some((s) => PIC[s]), stay = OPEN || lastPic;
  if (OU.lines.length > 1) cur = runLines(OU.lines.slice(0, -1), cur, last);
  const ctaAt = OPEN ? total + 9 : lastPic ? Math.min(total - 1.6, last.end + 0.15) : cur;
  if (stay) { runLines([last], cur, OPEN ? total + 5 : ctaAt); caps[caps.length - 1].b = total + 1; } else caps.push({ l: last, a: cur, b: total + 1, side: 0, ww: 0, kind: "end" });
  if (!OPEN) add(ctaAt, "end");

  /* stops: neighbours that show the same thing become one */
  SQ.sort((a, b) => a.t - b.t); const RUN = [];
  SQ.forEach((q) => { const p = RUN[RUN.length - 1]; if (p && p.kind === q.kind && ((q.kind === "open" && !q.own) || q.kind === "end" || (q.slot && q.slot === p.slot))) { if (q.slot) p.lv.push(...q.lv); return; } RUN.push(q); });
  const inLv = (q, t) => (q.lv || []).some(([a, b]) => t > a + 0.02 && t < b + 0.02);
  RUN.forEach((q, k) => { q.k = k; q.t1 = RUN[k + 1] ? RUN[k + 1].t : total + 5; });
  /* the camera: R = distance run along the road, P = the hoardings of one line passing by */
  let R0 = 0, P0 = 0; const LEG = W + (V ? 150 : 270);
  RUN.forEach((q, k) => { const p = RUN[k - 1]; q.d = 0; q.R = R0; q.P = P0; if (!p) return; const live = inLv(q, q.t + 0.03); q.pass = !!(q.group && p.slot && (V || !live)); q.d = Math.min(q.pass ? PASS : q.group ? 0.34 : p.kind === "chap" ? UNDER : RUNS, (q.t1 - q.t) * 0.8); if (q.pass) { q.D = V ? LEG : 1000; P0 += q.D; } else { q.D = LEG; R0 += LEG; } q.R = R0; q.P = P0; cue(q.t, q.kind === "chap" ? "chime" : "whoosh", q.kind === "chap" ? 0.2 : q.pass ? 0.03 : 0.06); });
  const eR = (q, t) => easeInOut(clamp((t - q.t) / q.d, 0, 1));
  const tour = (t) => { let r = 0, p = 0; for (const q of RUN) { if (!q.D || q.t > t) continue; const e = q.D * eR(q, t); q.pass ? (p += e) : (r += e); } return [r, p]; };
  const WALK = V ? 16 : 22; /* px a second: the camera never quite stands still */
  const camAt = (t) => { const [r, p] = tour(t); return { r, p, x: 400 + t * WALK * (V ? 1.6 : 2) + r + p * 0.55 }; };
  /** what the speed leaves behind in everything that hangs: a swing that dies away */
  const swing = (t) => { let s = 0; for (const q of RUN) { if (!q.D) continue; const u = t - q.t - q.d * 0.35; if (u <= 0 || u > 3.4) continue; s += (q.pass ? 0.35 : 1) * Math.sin(u * 5.6) * Math.exp(-1.7 * u); } return clamp(s, -1.2, 1.2); };
  const stationAt = (t) => { let k = RUN.length - 1; while (k > 0 && RUN[k].t > t) k--; return k; };

  /* ================= paper cuts, made once ================= */
  const Z = V ? 1.45 : 1, GY = V ? 1800 : 988, U = V ? 0.95 : 1; /* where the houses meet the road */
  const wob = (r, n) => { const F = Array.from({ length: n }, (_, i) => [2 + i * 3 + Math.floor(r() * 3), r() * TAU, 1 / (i + 1)]); const s = F.reduce((a, f) => a + f[2], 0); return (u) => F.reduce((a, f) => a + Math.sin(u * TAU * f[0] + f[1]) * f[2], 0) / s; };
  /** a torn sheet: outline of w×h with every edge pulled in by "inn" and shaken by "amp" */
  function torn(g, x, y, w, hh, inn, amp, seed) { const r = rand(seed), E4 = [0, 1, 2, 3].map(() => wob(r, 9)), st = 9; g.beginPath(); const pt = (px, py, i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)); let i = 0;
    const j = () => (r() - 0.5) * amp * 0.7; for (let u = inn; u < w - inn; u += st) pt(x + u, y + inn + E4[0](u / 1000) * amp + j(), i++); for (let u = inn; u < hh - inn; u += st) pt(x + w - inn + E4[1](u / 1000) * amp + j(), y + u, i++); for (let u = w - inn; u > inn; u -= st) pt(x + u, y + hh - inn + E4[2](u / 1000) * amp + j(), i++); for (let u = hh - inn; u > inn; u -= st) pt(x + inn + E4[3](u / 1000) * amp + j(), y + u, i++); g.closePath(); }
  const SHEET = {}, sheetOf = (w, hh) => (SHEET[`${w}|${hh}`] ||= (() => { /* the soft-edged picture mask, and the paper behind it with its shadow */
    const m = off(w, hh), P = 60, b = off(w + 2 * P, hh + 2 * P), g = m[1], f = b[1]; g.filter = "blur(3.5px)"; g.fillStyle = "#000"; torn(g, 0, 0, w, hh, 13, 6, 11); g.fill(); g.filter = "none";
    f.save(); f.shadowColor = "rgba(58,10,10,.42)"; f.shadowBlur = 34; f.shadowOffsetY = 16; f.shadowOffsetX = 6; f.fillStyle = "#fffaf0"; torn(f, P, P, w, hh, 2, 5, 23); f.fill(); f.restore(); f.save(); f.globalCompositeOperation = "source-atop"; const G = f.createLinearGradient(0, P, 0, P + hh); G.addColorStop(0, "rgba(214,170,110,.0)"); G.addColorStop(1, "rgba(214,170,110,.28)"); f.fillStyle = G; f.fillRect(0, 0, w + 2 * P, hh + 2 * P); f.restore(); return { m: m[0], b: b[0], P }; })());
  const TEAR = V ? (() => { /* 9:16: the side tears that come in from outside while the road is running */ const [q, g] = off(60, H); const r = rand(5), f = wob(r, 10); g.fillStyle = "#000"; g.beginPath(); g.moveTo(0, 0); for (let y = 0; y <= H; y += 9) g.lineTo(26 + f(y / 1000) * 8 + (r() - 0.5) * 6, y); g.lineTo(0, H); g.closePath(); g.fill(); return q; })() : null;
  const BANDS = {}, bandOf = (hh) => (BANDS[hh] ||= (() => { /* 9:16: torn along the top and the bottom only */ const [q, g] = off(W, hh); g.filter = "blur(3px)"; g.fillStyle = "#000"; torn(g, -40, 0, W + 80, hh, 13, 6, 11); g.fill(); const [b, f] = off(W + 80, hh + 120); f.shadowColor = "rgba(58,10,10,.42)"; f.shadowBlur = 34; f.shadowOffsetY = 14; f.fillStyle = "#fffaf0"; torn(f, -20, 60, W + 120, hh, 2, 5, 23); f.fill(); return { m: q, b }; })());
  const mixc = (a, b, p) => { const f = (s, i) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16); return `rgb(${[0, 1, 2].map((i) => Math.round(lerp(f(a, i), f(b, i), p))).join(",")})`; };

  /* ---------- the houses: three rows, each one long strip that repeats ---------- */
  const SW = V ? 2900 : 3300;
  const cutOn = (g, b = 12) => { g.shadowColor = "rgba(58,10,10,.3)"; g.shadowBlur = b; g.shadowOffsetX = 5; g.shadowOffsetY = 3; }, cutOff = (g) => { g.shadowColor = "transparent"; g.shadowBlur = 0; g.shadowOffsetX = g.shadowOffsetY = 0; };
  const arch = (g, x, y, w, hh) => { g.beginPath(); g.moveTo(x, y + hh); g.lineTo(x, y + w * 0.55); g.quadraticCurveTo(x, y + w * 0.12, x + w / 2, y - w * 0.12); g.quadraticCurveTo(x + w, y + w * 0.12, x + w, y + w * 0.55); g.lineTo(x + w, y + hh); g.closePath(); };
  function house(g, r, x, w, hh, y0, col, o) {
    const top = y0 - hh, kind = Math.floor(r() * 5); g.fillStyle = col; cutOn(g, o.sh); g.beginPath(); g.moveTo(x, y0); g.lineTo(x, top);
    if (kind === 0) { g.lineTo(x + w * 0.2, top); g.lineTo(x + w * 0.2, top - w * 0.11); g.lineTo(x + w * 0.35, top - w * 0.11); g.lineTo(x + w * 0.35, top - w * 0.22); g.lineTo(x + w * 0.65, top - w * 0.22); g.lineTo(x + w * 0.65, top - w * 0.11); g.lineTo(x + w * 0.8, top - w * 0.11); g.lineTo(x + w * 0.8, top); }
    else if (kind === 1) { g.lineTo(x + w * 0.28, top); g.quadraticCurveTo(x + w * 0.24, top - w * 0.3, x + w * 0.5, top - w * 0.44); g.quadraticCurveTo(x + w * 0.76, top - w * 0.3, x + w * 0.72, top); }
    else if (kind === 2) g.lineTo(x + w / 2, top - w * 0.3); else if (kind === 3) { g.lineTo(x + w * 0.58, top); g.lineTo(x + w * 0.58, top - w * 0.24); g.lineTo(x + w * 0.9, top - w * 0.24); g.lineTo(x + w * 0.9, top); }
    g.lineTo(x + w, top); g.lineTo(x + w, y0); g.closePath(); g.fill(); cutOff(g);
    g.fillStyle = o.trim; g.fillRect(x, top + 6 * U, w, 7 * U); const cw = 46 * U * o.k, n = Math.max(1, Math.floor((w - 16) / cw)), gx = (w - n * cw) / 2, rows = Math.max(1, Math.floor((hh - (o.shop ? 84 * U : 26)) / (70 * U * o.k)));
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const ww = 24 * U * o.k, wh = 38 * U * o.k, wx = x + gx + i * cw + (cw - ww) / 2, wy = top + 30 * U * o.k + j * 70 * U * o.k; g.fillStyle = r() < 0.3 ? o.lit : o.win; arch(g, wx, wy, ww, wh); g.fill(); if (o.det) { g.fillStyle = o.trim; g.fillRect(wx - 4, wy + wh, ww + 8, 5 * U); } }
    if (o.shop) { const sh0 = 58 * U, sy = y0 - sh0; g.fillStyle = "rgba(58,10,10,.62)"; g.fillRect(x + 14, sy + 10, w - 28, sh0 - 10); const aw = 22 * U, m = Math.ceil((w + 8) / aw), c1 = o.aw[Math.floor(r() * o.aw.length)]; cutOn(g, 6); for (let i = 0; i < m; i++) { const ax = x - 4 + i * ((w + 8) / m), bw = (w + 8) / m; g.fillStyle = i % 2 ? PAPER : c1; g.beginPath(); g.moveTo(ax, sy - 6); g.lineTo(ax + bw, sy - 6); g.lineTo(ax + bw, sy + 16 * U); g.arc(ax + bw / 2, sy + 16 * U, bw / 2, 0, Math.PI); g.closePath(); g.fill(); } cutOff(g); }
  }
  function tree(g, r, x, y0, s, cols) { cutOn(g, 9); g.fillStyle = "#8a4b32"; g.beginPath(); g.moveTo(x - 9 * s, y0); g.lineTo(x - 5 * s, y0 - 120 * s); g.lineTo(x + 6 * s, y0 - 120 * s); g.lineTo(x + 10 * s, y0); g.fill(); [[0, 178, 66], [-46, 140, 50], [46, 138, 52], [0, 118, 48]].forEach(([dx, dy, R], i) => { g.fillStyle = cols[i % cols.length]; g.beginPath(); for (let k = 0; k <= 26; k++) { const a = (k / 26) * TAU, q = R * s * (1 + 0.08 * Math.sin(a * 7 + i) + 0.03 * (r() - 0.5)); g.lineTo(x + dx * s + Math.cos(a) * q, y0 - dy * s + Math.sin(a) * q * 0.86); } g.closePath(); g.fill(); }); cutOff(g); }
  function palm(g, x, y0, s) { cutOn(g, 9); g.strokeStyle = "#9a5a38"; g.lineWidth = 13 * s; g.lineCap = "round"; g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x - 14 * s, y0 - 130 * s, x + 16 * s, y0 - 250 * s); g.stroke(); for (let i = 0; i < 8; i++) { const a = -Math.PI * (0.02 + (i / 7) * 0.96), l = 105 * s, ex = x + 16 * s + Math.cos(a) * l, ey = y0 - 250 * s + Math.sin(a) * l * 0.55 + 34 * s; g.fillStyle = i % 2 ? "#2f9e6e" : "#57bb7a"; g.beginPath(); g.moveTo(x + 16 * s, y0 - 252 * s); g.quadraticCurveTo((x + 16 * s + ex) / 2, y0 - 250 * s + Math.sin(a) * l * 0.95 - 10 * s, ex, ey); g.quadraticCurveTo((x + 16 * s + ex) / 2, y0 - 236 * s + Math.sin(a) * l * 0.55, x + 16 * s, y0 - 244 * s); g.fill(); } cutOff(g); }
  function cinema(g, x, y0, s, name, c1, c2) { const w = 400 * s, hh = 236 * s, top = y0 - hh; cutOn(g, 14); g.fillStyle = c1; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, top); g.lineTo(x + 70 * s, top); g.quadraticCurveTo(x + w / 2, top - 128 * s, x + w - 70 * s, top); g.lineTo(x + w, top); g.lineTo(x + w, y0); g.fill(); g.fillStyle = c2; g.beginPath(); g.moveTo(x + 96 * s, top + 4); g.quadraticCurveTo(x + w / 2, top - 96 * s, x + w - 96 * s, top + 4); g.fill(); g.fillStyle = PAPER; g.fillRect(x + 24 * s, top + 16 * s, w - 48 * s, 74 * s); cutOff(g);
    g.fillStyle = INK; g.textAlign = "center"; g.font = `400 ${58 * s}px ${TITLE}`; g.fillText(name, x + w / 2, top + 73 * s); for (let i = 0; i < 18; i++) { g.fillStyle = i % 2 ? GOLD : "#fff"; g.beginPath(); g.arc(x + 32 * s + (i * (w - 64 * s)) / 17, top + 100 * s, 5 * s, 0, TAU); g.fill(); } [[0, "#ff9d5c"], [1, "#3fb7b0"], [2, "#ffcf4d"]].forEach(([i, c]) => { const px = x + (30 + i * 118) * s, py = top + 116 * s; g.fillStyle = INK; g.fillRect(px - 4 * s, py - 4 * s, 112 * s, 100 * s); g.fillStyle = c; g.fillRect(px, py, 104 * s, 92 * s); g.fillStyle = PAPER; g.beginPath(); g.arc(px + 52 * s, py + 44 * s, 25 * s, 0, TAU); g.fill(); g.fillStyle = RED; g.beginPath(); g.moveTo(px + 44 * s, py + 31 * s); g.lineTo(px + 66 * s, py + 44 * s); g.lineTo(px + 44 * s, py + 57 * s); g.fill(); }); }
  function rick(g, x, y0, s) { cutOn(g, 8); g.fillStyle = "#1f8f63"; g.beginPath(); g.roundRect(x, y0 - 74 * s, 150 * s, 58 * s, 10 * s); g.fill(); g.fillStyle = "#ffc21f"; g.beginPath(); g.moveTo(x + 4 * s, y0 - 70 * s); g.quadraticCurveTo(x + 6 * s, y0 - 124 * s, x + 50 * s, y0 - 126 * s); g.lineTo(x + 112 * s, y0 - 122 * s); g.lineTo(x + 146 * s, y0 - 70 * s); g.fill(); cutOff(g); g.fillStyle = "#cdeefc"; g.beginPath(); g.moveTo(x + 104 * s, y0 - 112 * s); g.lineTo(x + 132 * s, y0 - 72 * s); g.lineTo(x + 92 * s, y0 - 72 * s); g.lineTo(x + 92 * s, y0 - 112 * s); g.fill(); g.fillRect(x + 24 * s, y0 - 110 * s, 54 * s, 38 * s); [28, 122].forEach((d) => { g.fillStyle = INK; g.beginPath(); g.arc(x + d * s, y0 - 14 * s, 17 * s, 0, TAU); g.fill(); g.fillStyle = PAPER; g.beginPath(); g.arc(x + d * s, y0 - 14 * s, 7 * s, 0, TAU); g.fill(); }); }
  const PAL = ["#ff9372", "#ffcb57", "#58c2ba", "#ffa9b6", "#a5dcc1", "#ffe6bd", "#7cc7ee", "#f5794e"], AW = [RED, "#1d9a90", "#f08a1c", "#d6457e"];
  const grainOf = (g, w, hh, seed) => { const r = rand(seed); g.save(); g.globalCompositeOperation = "source-atop"; for (let i = 0; i < (w * hh) / 700; i++) { g.fillStyle = r() < 0.5 ? "rgba(255,255,255,.10)" : "rgba(90,30,10,.06)"; g.fillRect(r() * w, r() * hh, 1 + r() * 9, 1 + r() * 2); } g.restore(); };
  const ROW = (() => {
    const hs = [430, 330, 300].map((x) => x * U), rows = hs.map((x) => off(SW, x + 30)), r = rand(61);
    { const [, g] = rows[0], y0 = hs[0] + 30; let x = 0; while (x < SW - 60 * U) { const w = Math.min(SW - x, (90 + r() * 120) * U), c = ["#cfdff2", "#e3d6ee", "#f6dccf", "#d7e8e6"][Math.floor(r() * 4)]; house(g, r, x, w, (150 + r() * 60) * U, y0, c, { sh: 6, trim: "rgba(255,255,255,.55)", win: "rgba(150,140,190,.4)", lit: "rgba(255,206,110,.9)", k: 0.8 }); x += w * 0.97; } }
    { const [, g] = rows[1], y0 = hs[1] + 30; let x = 0, i = 0; while (x < SW - 100 * U) { const w = Math.min(SW - x - 4, (130 + r() * 120) * U); house(g, r, x, w, (100 + r() * 76) * U, y0, PAL[(i++ * 3 + Math.floor(r() * 2)) % PAL.length], { sh: 12, trim: "rgba(255,247,230,.85)", win: "rgba(58,10,10,.5)", lit: "#ffe9a6", k: 1, det: 1 }); x += w + (r() < 0.25 ? 70 * U : 4); } }
    { const [, g] = rows[2], y0 = hs[2] + 30, k = (V ? 1.08 : 0.96), at = (f) => f * SW; tree(g, r, at(0.05), y0, 1.05 * k, ["#2f9e6e", "#57bb7a", "#8bd08b"]); cinema(g, at(0.115), y0, 0.92 * k, "CINEMA", RED, GOLD); palm(g, at(0.27), y0, 0.94 * k); house(g, r, at(0.3), 210 * k, 118 * k, y0, "#ffcb57", { sh: 12, trim: PAPER, win: "rgba(58,10,10,.55)", lit: "#fff1c2", k: 0.9, det: 1, shop: 1, aw: AW }); rick(g, at(0.39), y0, 0.95 * k); tree(g, r, at(0.475), y0, 0.9 * k, ["#f29a2e", "#ffb94a", "#ffd077"]); house(g, r, at(0.51), 230 * k, 104 * k, y0, "#58c2ba", { sh: 12, trim: PAPER, win: "rgba(58,10,10,.55)", lit: "#fff1c2", k: 0.9, det: 1, shop: 1, aw: AW }); palm(g, at(0.605), y0, 0.8 * k); cinema(g, at(0.635), y0, 0.8 * k, "TALKIES", "#1d9a90", "#ff9372"); tree(g, r, at(0.8), y0, 1.1 * k, ["#2f9e6e", "#57bb7a", "#8bd08b"]); house(g, r, at(0.845), 190 * k, 126 * k, y0, "#ffa9b6", { sh: 12, trim: PAPER, win: "rgba(58,10,10,.55)", lit: "#fff1c2", k: 0.9, det: 1, shop: 1, aw: AW }); rick(g, at(0.925), y0, 0.82 * k); }
    return rows.map(([c, g], i) => { grainOf(g, c.width, c.height, 7 + i); return { c, h: c.height, p: [0.16, 0.38, 0.72][i] }; });
  })();
  const ROAD = (() => { const hh = H - GY + 12, [q, g] = off(SW, hh); const G = g.createLinearGradient(0, 0, 0, hh); G.addColorStop(0, "#f0b98a"); G.addColorStop(1, "#d98f62"); g.fillStyle = G; g.fillRect(0, 8, SW, hh); g.fillStyle = PAPER; g.fillRect(0, 4, SW, 11 * Z); for (let x = 0; x < SW; x += 60) { g.fillStyle = (x / 60) % 2 ? RED : PAPER; g.fillRect(x, 4, 60, 11 * Z); } const n = V ? 5 : 7;
    for (let i = 0; i < n; i++) { const X = ((i + 0.5) * SW) / n, Y = 8 + (hh * (V ? 0.42 : 0.58)); g.save(); g.translate(X, Y); g.scale(1, 0.3); for (const [R, m, c] of [[128 * Z, 16, RED], [92 * Z, 12, PAPER], [60 * Z, 10, GOLD], [32 * Z, 8, "#1d9a90"]]) { g.fillStyle = c; for (let k = 0; k < m; k++) { const a = (k / m) * TAU; g.beginPath(); g.ellipse(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8, R * 0.25, R * 0.13, a, 0, TAU); g.fill(); } } g.restore(); }
    grainOf(g, SW, hh, 31); return q; })();
  const strip = (c, im, x, y, a = 1) => { const w = im.width; let u = -(((x % w) + w) % w); c.globalAlpha = a; for (; u < W; u += w) c.drawImage(im, Math.round(u * 4) / 4, y); c.globalAlpha = 1; };

  /* ---------- small things that hang and fly ---------- */
  const flower = (R, c1, c2) => { const [q, g] = off(R * 2 + 6, R * 2 + 6), o = R + 3, r = rand(R + c1.length); g.shadowColor = "rgba(58,10,10,.35)"; g.shadowBlur = 4; g.shadowOffsetY = 2; for (let k = 0; k < 4; k++) { const q0 = R * (1 - k * 0.24); g.fillStyle = k % 2 ? c2 : c1; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU + k, d = q0 * (0.9 + 0.1 * Math.cos(a * 10)) * (0.98 + 0.04 * r()); g.lineTo(o + Math.cos(a) * d, o + Math.sin(a) * d); } g.closePath(); g.fill(); g.shadowBlur = 0; g.shadowOffsetY = 0; } return q; };
  const FL = [flower(17 * Z, "#ff8a00", "#ffa928"), flower(17 * Z, "#ffc400", "#ffdc5a"), flower(15 * Z, "#e23b22", "#ff6a48")];
  const LEAF = (() => { const [q, g] = off(26 * Z, 62 * Z); g.fillStyle = "#2f9e6e"; g.beginPath(); g.moveTo(13 * Z, 0); g.quadraticCurveTo(28 * Z, 26 * Z, 13 * Z, 60 * Z); g.quadraticCurveTo(-2 * Z, 26 * Z, 13 * Z, 0); g.fill(); g.strokeStyle = "#8bd08b"; g.lineWidth = 2; g.beginPath(); g.moveTo(13 * Z, 4); g.lineTo(13 * Z, 52 * Z); g.stroke(); return q; })();
  const FLAG = [RED, GOLD, "#fffaf0", "#1d9a90", "#ff7fa0", "#4aa8e0"];
  /** garlands and bunting over the road; s = swing left by the speed, up = 0…1 pulled out of the picture */
  function hang(c, t, cam, s, beat = 0) {
    const S = V ? 640 : 800, x0 = cam.x * 0.9, i0 = Math.floor(x0 / S) - 1, i1 = Math.ceil((x0 + W) / S) + 1;
    for (let i = i0; i <= i1; i++) { const a = i * S - x0, sag = (V ? 120 : 82) + ((i * 37) % 3 + 3) % 3 * 12 + 10 * beat, dx = s * 74 + Math.sin(t * 0.9 + i) * 9; c.strokeStyle = "rgba(58,10,10,.55)"; c.lineWidth = 2.5; c.beginPath(); c.moveTo(a, -8); c.quadraticCurveTo(a + S / 2 + dx * 2, -8 + sag * 2, a + S, -8); c.stroke(); const n = V ? 9 : 13; for (let j = 0; j < n; j++) { const u = (j + 0.5) / n, k = 4 * u * (1 - u), X = a + u * S + k * dx, Y = -8 + k * sag, w = 21 * Z, hh = 46 * Z; c.save(); c.translate(X, Y); c.rotate(-s * 0.62 * (0.7 + 0.3 * k) + Math.sin(t * 2.1 + j * 0.8 + i) * 0.07 + (0.5 - u) * -0.32); c.fillStyle = FLAG[(((j + i * 5) % 6) + 6) % 6]; c.beginPath(); c.moveTo(-w, 0); c.lineTo(w, 0); c.lineTo(w, hh * 0.72); c.lineTo(0, hh * 0.5); c.lineTo(-w, hh * 0.72); c.closePath(); c.fill(); c.fillStyle = "rgba(58,10,10,.13)"; c.fillRect(-w, 0, 2 * w, 5); c.restore(); } }
    const S2 = S * 1.18, x2 = cam.x * 1.02 + S * 0.4; for (let i = Math.floor(x2 / S2) - 1; i <= Math.ceil((x2 + W) / S2); i++) { const a = i * S2 - x2, sag = (V ? 78 : 50) + 12 * beat, dx = s * 96 + Math.sin(t * 0.75 + i * 2) * 10, n = Math.round(S2 / (25 * Z)); for (let j = 0; j <= n; j++) { const u = j / n, k = 4 * u * (1 - u), f = FL[Math.floor(j / 5) % 2]; c.drawImage(f, a + u * S2 + k * dx - f.width / 2, -14 + k * sag - f.height / 2); }
      for (let j = 0; j < 6; j++) { const f = j === 5 ? LEAF : FL[j % 3 === 2 ? 2 : j % 2], ang = -s * 0.5 * (0.4 + j * 0.14) + Math.sin(t * 1.4 + i - j * 0.25) * 0.05, X = a + Math.sin(ang) * j * 27 * Z, Y = j * 25 * Z + 2; c.drawImage(f, X - f.width / 2, Y - f.height / 2 + (j === 5 ? 18 * Z : 0)); } }
  }
  const BIT = (() => { const L = []; const put = (w, hh, f) => { const [q, g] = off(w, hh); f(g); L.push(q); }; const petal = (c, d) => put(30, 22, (g) => { g.fillStyle = c; g.beginPath(); g.moveTo(1, 11); g.quadraticCurveTo(10, -3, 29, 8); g.quadraticCurveTo(24, 22, 1, 11); g.fill(); g.strokeStyle = d; g.lineWidth = 1.5; g.beginPath(); g.moveTo(3, 11); g.lineTo(22, 11); g.stroke(); }); petal("#ff9a00", "#ffcf6b"); petal("#ffc400", "#fff0a8"); petal("#ff7a1a", "#ffb87a"); petal("#f0527a", "#ffb3c5"); [RED, "#1d9a90", "#fffaf0", "#4aa8e0", GOLD].forEach((c) => put(16, 12, (g) => { g.fillStyle = c; g.fillRect(1, 1, 14, 10); })); return L; })();
  const bit = (c, k, x, y, z, rot, flip) => { const im = BIT[k], a = Math.cos(rot) * z, b = Math.sin(rot) * z; c.setTransform(a, b, -b * flip, a * flip, x, y); c.drawImage(im, -im.width / 2, -im.height / 2); };
  const AIR = (() => { const r = rand(9); return Array.from({ length: V ? 46 : 64 }, () => ({ x: r(), y: r(), v: 34 + r() * 60, p: 0.7 + r() * 0.7, w: 0.6 + r() * 1.4, f: r() * TAU, z: 0.7 + r() * 0.8, k: Math.floor(r() * 9) })); })();
  function air(c, t, cam) { const w = W + 200; for (const e of AIR) { const x = ((((e.x * w - cam.x * e.p + Math.sin(t * e.w + e.f) * 40) % w) + w) % w) - 100, y = ((e.y * (H + 80) + t * e.v) % (H + 80)) - 40; bit(c, e.k, x, y, e.z * Z * 0.85, t * e.w + e.f, 0.35 + 0.65 * Math.abs(Math.sin(t * e.w * 1.7 + e.f))); } c.setTransform(1, 0, 0, 1, 0, 0); }

  /* ================= the sky and the street ================= */
  const SKY = [["#7a7fdc", "#b9a2e6", "#ffc4b4"], ["#8ecbef", "#ffe0a1", "#ffbe62"], ["#6ec5f3", "#aee0f8", "#fff1cf"]];
  const DAY = (() => { const s = (i, f) => (SEC[i] ? SEC[i].b.start : f), a = V ? 0 : s(0, total * 0.2), b = V ? total * 0.16 : s(1, total * 0.35), c = V ? total * 0.22 : (s(1, total * 0.35) + s(2, total * 0.5)) / 2, d = V ? total * 0.6 : s(3, total * 0.62); return (t) => (V ? 0.3 : 0.1 * sm(t, 0, a)) + (V ? 0.2 : 0.4) * sm(t, a, b) + 0.5 * sm(t, c, d); })();
  const RAYS = (() => { const [q, g] = off(900, 900); g.translate(450, 450); for (let i = 0; i < 20; i++) { g.rotate(TAU / 20); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(0, 0); g.lineTo(450, -34); g.lineTo(450, 34); g.fill(); } g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "destination-in"; const G = g.createRadialGradient(450, 450, 60, 450, 450, 450); G.addColorStop(0, "#000"); G.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = G; g.fillRect(0, 0, 900, 900); return q; })();
  const CLOUD = (() => { const r = rand(4); return [0, 1, 2].map(() => { const w = (300 + r() * 160) * Z, [q, g] = off(w + 40, 150 * Z); cutOn(g, 10); g.fillStyle = "#fffdf6"; g.beginPath(); const y = 110 * Z; g.moveTo(20, y); const n = 5; for (let i = 0; i < n; i++) { const a = 20 + (i * w) / n, R = (w / n) * 0.62; g.arc(a + w / n / 2, y - 14 * Z - (i === 0 || i === n - 1 ? 0 : 26 * Z * (0.6 + r() * 0.6)), R, Math.PI, 0); } g.lineTo(20 + w, y); g.closePath(); g.fill(); return q; }); })();
  function street(c, t, cam, o = {}) {
    const d = DAY(t), lo = Math.min(1, d * 2), hi = Math.max(0, d * 2 - 1), col = (i) => { const f = (s, j) => parseInt(s.slice(1 + j * 2, 3 + j * 2), 16), m = [0, 1, 2].map((j) => lerp(lerp(f(SKY[0][i], j), f(SKY[1][i], j), lo), f(SKY[2][i], j), hi)); return `rgb(${m.map(Math.round).join(",")})`; }, rise = o.rise || 0, s = swing(t), beat = o.beat || 0;
    const G = c.createLinearGradient(0, 0, 0, GY); G.addColorStop(0, col(0)); G.addColorStop(0.55, col(1)); G.addColorStop(1, col(2)); c.fillStyle = G; c.fillRect(0, 0, W, H);
    /* the sun, cut from three sheets, with slow poster rays */
    const sx = W * (V ? 0.5 : 0.47) - (((t / total) - 0.5) * W) * 0.34, sy = lerp(GY - 150 * Z, V ? 420 : 300, smooth(d)), R = (V ? 150 : 128) * (1 + 0.05 * beat); c.save(); c.translate(sx, sy); c.rotate(t * 0.035); c.globalAlpha = 0.34 + 0.2 * beat; const z = V ? 2500 : 2300; c.drawImage(RAYS, -z / 2, -z / 2, z, z); c.restore(); c.save(); [[1.55, "rgba(255,247,230,.45)"], [1.24, mixc("#ffc39c", "#ffe08a", d)], [1, mixc("#ff8f6b", "#ffc93a", d)]].forEach(([k, f]) => { c.fillStyle = f; c.beginPath(); c.arc(sx, sy, R * k, 0, TAU); c.fill(); }); c.restore();
    for (let i = 0; i < 4; i++) { const im = CLOUD[i % 3], w = W + 700, x = ((((i * 620 + 200 - cam.x * (0.07 + 0.02 * (i % 2)) - t * 5) % w) + w) % w) - 500; c.globalAlpha = 0.62; c.drawImage(im, x, (V ? 260 : 165) + ((i * 89) % 170) * Z); } c.globalAlpha = 1;
    const v = o.v || 0, blur = Math.min(1, Math.abs(v) / 2600); ROW.forEach((r, i) => { const y = GY - r.h + 4 + rise * (1 + i * 0.25); strip(c, r.c, cam.x * r.p, y); if (blur > 0.12) { strip(c, r.c, cam.x * r.p - v * r.p * 0.012, y, 0.34 * blur); strip(c, r.c, cam.x * r.p - v * r.p * 0.026, y, 0.2 * blur); } });
    if (d < 0.55) { c.save(); c.globalCompositeOperation = "multiply"; c.globalAlpha = 0.5 * (1 - d / 0.55); const y = GY - 300 * U + rise, M = c.createLinearGradient(0, y, 0, y + 130); M.addColorStop(0, "rgba(255,255,255,1)"); M.addColorStop(1, "#a79ae0"); c.fillStyle = M; c.fillRect(0, y, W, H - y); c.restore(); }
    strip(c, ROAD, cam.x, GY + rise * 1.6 - 4); if (blur > 0.12) strip(c, ROAD, cam.x - v * 0.02, GY + rise * 1.6 - 4, 0.35 * blur);
    hang(c, t, cam, s, beat); air(c, t, cam);
  }

  /* ================= a hoarding ================= */
  const g0 = (q, t) => { if (V) return 0; let g = 0; const L = q.lv; for (let i = 0; i < L.length; i++) { const [a, b] = L[i], more = L[i + 1] || b < q.t1 - 0.1, on = a <= q.t + 0.05 ? 1 : sm(t, a - 0.12, a + 0.7); g = Math.max(g, t < a - 0.12 && on < 1 ? 0 : on * (more ? 1 - sm(t, b - 0.1, b + 0.6) : 1)); } return g; };
  /** where the hoarding of a stop hangs right now: middle, size, how far the words have made room */
  function place(q, t, cam) {
    const S = sizeOf(q.slot), dx = q.R - cam.r + (q.P - cam.p); if (V) return { x: W / 2 + dx, y: S.cy, w: S.w, h: S.h, S, dx };
    const g = g0(q, t), home = q.side > 0 ? W - 92 - S.w / 2 : 92 + S.w / 2, a = q.t + q.d, b = q.t1, walk = Math.min(WALK, 64 / Math.max(1, b - a)) * ((a + b) / 2 - t), k = lerp(1, S.k, g); return { x: lerp(home + clamp(walk, -34, 34), W / 2 + clamp(walk, -34, 34) * 0.4, g) + dx, y: lerp(S.cy, 531, g), w: S.w * k, h: S.h * k, S, dx, g, home };
  }
  /** a clip is needed until its hoarding has left the picture on the left, which is a little before the camera arrives */
  const gone = (q, n) => { for (let u = 0; u < n.d; u += 1 / 60) { const b = place(q, q.t1 + u, camAt(q.t1 + u)); if (b.x + b.w / 2 < -72) return u; } return n.d; };
  RUN.forEach((q, k) => { const n = RUN[k + 1]; if (q.slot) { q.c0 = Math.max(q.t, 0); K.useClip(q.slot, q.c0, Math.min(total + 1, q.t1 + (n ? gone(q, n) : 0) + 0.005), true); } });
  window.__clips = RUN.filter((q) => q.slot && K.isClip(q.slot)).map((q) => ({ slot: q.slot, t: +q.c0.toFixed(2), end: +q.t1.toFixed(2), have: +lenOf(q.slot).toFixed(2), live: q.lv }));
  const [PN, pn] = off(V ? W : 1120, V ? H : 1040), [PB, pb] = off(V ? 4 : 1240, V ? 4 : 1160);
  function hoarding(c, t, q, cam, v) {
    const b = place(q, t, cam); if (b.x + b.w / 2 < -70 || b.x - b.w / 2 > W + 70) return; const im = K.clipFrame(q.slot, t) || PIC[q.slot], w = Math.round(b.S.w), hh = Math.round(b.S.h), blur = clamp(Math.abs(v) / 2600, 0, 1);
    if (V && w >= W - 1) {
      const y = Math.round(b.y - hh / 2), mv = Math.abs(b.dx); if (b.S.full && mv < 0.5) { c.drawImage(im, 0, 0, W, H); return; }
      const band = b.S.full ? null : bandOf(hh), pull = 60 * (1 - clamp(mv / 160, 0, 1)); pn.globalCompositeOperation = "source-over"; pn.clearRect(0, 0, W, hh); pn.drawImage(im, 0, 0, w, hh); if (band) { pn.globalCompositeOperation = "destination-in"; pn.drawImage(band.m, 0, 0); }
      if (mv >= 0.5) { pn.globalCompositeOperation = "destination-out"; pn.drawImage(TEAR, -pull, 0); pn.save(); pn.translate(W, 0); pn.scale(-1, 1); pn.drawImage(TEAR, -pull, 0); pn.restore(); }
      const x = b.x - W / 2; if (blur > 0.15) { c.globalAlpha = 0.22 * blur; c.drawImage(PN, 0, 0, W, hh, x + v * 0.026, y, W, hh); c.globalAlpha = 0.34 * blur; c.drawImage(PN, 0, 0, W, hh, x + v * 0.012, y, W, hh); c.globalAlpha = 1; }
      if (band) { c.save(); c.beginPath(); c.rect(x + (mv >= 0.5 ? 14 : 0), 0, W - (mv >= 0.5 ? 28 : 0), H); c.clip(); c.drawImage(band.b, x - 40, y - 60); c.restore(); } else if (mv >= 0.5) { c.fillStyle = "#fffaf0"; c.fillRect(x + 12, y, W - 24, hh); }
      c.drawImage(PN, 0, 0, W, hh, x, y, W, hh); return;
    }
    const sh = sheetOf(w, hh); pn.globalCompositeOperation = "source-over"; pn.clearRect(0, 0, w + 2, hh + 2); pn.imageSmoothingQuality = "high"; pn.drawImage(im, 0, 0, w, hh); pn.globalCompositeOperation = "destination-in"; pn.drawImage(sh.m, 0, 0);
    let soft = 1, edge = 0; const n = RUN[q.k + 1], ps = V ? null : q.pass && t < q.t + q.d ? q : n && n.pass && t >= n.t && !(q.lv.length && b.g > 0) ? n : null;
    if (ps) { /* neighbours of one line: they pass behind the edge of the words, never over them */ const S = sizeOf(ps.slot), xg = q.side > 0 ? W - 92 - Math.max(S.w, b.S.w) - 10 : 92 + Math.max(S.w, b.S.w) + 10, u = xg - (b.x - w / 2), fade = (g, o) => { const G = g.createLinearGradient(u + o - (q.side > 0 ? 60 : -60), 0, u + o + (q.side > 0 ? 60 : -60), 0); G.addColorStop(0, "rgba(0,0,0,0)"); G.addColorStop(1, "#000"); g.globalCompositeOperation = "destination-in"; g.fillStyle = G; g.fillRect(0, 0, 1240, 1160); g.globalCompositeOperation = "source-over"; }, inside = q.side > 0 ? b.x - w / 2 < xg + 60 : b.x + w / 2 > xg - 60;
      if (inside) { fade(pn, 0); pb.clearRect(0, 0, 1240, 1160); pb.drawImage(sh.b, 0, 0); fade(pb, sh.P); soft = 0; edge = xg; } }
    const tilt = -0.021 * swing(t) + Math.sin(t * 0.8 + q.k) * 0.0022, top = b.y - b.h / 2 - 26, k = b.w / w; c.save(); c.translate(b.x, top); c.rotate(tilt);
    { /* the pole and its ropes */ c.save(); if (!soft) { c.beginPath(); q.side > 0 ? c.rect(edge - b.x, -400, 3000, 800) : c.rect(edge - b.x - 3000, -400, 3000, 800); c.clip(); } c.strokeStyle = "rgba(90,40,20,.8)"; c.lineWidth = 4; c.beginPath(); [-0.36, 0.36].forEach((u) => { c.moveTo(u * b.w, 8); c.lineTo(u * b.w * 0.94, -top - 30); }); c.stroke(); c.strokeStyle = "#b8733f"; c.lineCap = "round"; c.lineWidth = 13; c.beginPath(); c.moveTo(-b.w / 2 - 26, 9); c.lineTo(b.w / 2 + 26, 9); c.stroke(); c.strokeStyle = "rgba(255,226,170,.5)"; c.lineWidth = 3; c.beginPath(); c.moveTo(-b.w / 2 - 24, 6); c.lineTo(b.w / 2 + 24, 6); c.stroke(); c.restore(); c.drawImage(soft ? sh.b : PB, 0, 0, sh.b.width, sh.b.height, -b.w / 2 - sh.P * k, 26 - sh.P * k, sh.b.width * k, sh.b.height * k); }
    if (blur > 0.15) { c.globalAlpha = 0.18 * blur; c.drawImage(PN, 0, 0, w, hh, -b.w / 2 + v * 0.026, 26, b.w, b.h); c.globalAlpha = 0.3 * blur; c.drawImage(PN, 0, 0, w, hh, -b.w / 2 + v * 0.012, 26, b.w, b.h); c.globalAlpha = 1; }
    c.imageSmoothingQuality = "high"; c.drawImage(PN, 0, 0, w, hh, -b.w / 2, 26, b.w, b.h); c.restore();
  }
  /** marigold petals thrown up behind the clip while its own sound is heard: how many and how high follows the real loudness */
  const THROW = (() => { const r = rand(77); return Array.from({ length: 260 }, (_, i) => ({ b: i < 34 ? r() * 0.18 : r(), first: i < 34, s: r() < 0.5 ? -1 : 1, y: r(), vx: 40 + r() * 520, vy: 560 + r() * 780, l: r(), z: 0.8 + r() * 1.1, w: 2 + r() * 5, f: r() * TAU, k: r() < 0.86 ? Math.floor(r() * 3) : 3 + Math.floor(r() * 6) })); })();
  const JOKE = caps.filter((x) => x.kind === "open").map(({ l, a }) => ({ t: (l.tokens.find((k) => k.em) || l.tokens[l.tokens.length - 1]).s, R: RUN[stationAt(Math.max(0, a) + 0.01)].R }));
  function petals(c, t, cam) {
    for (const j of JOKE) { const u = t - j.t; if (u < 0 || u > 2.2) continue; for (let i = 0; i < 70; i++) { const p = THROW[i + 40], x = W / 2 + p.s * (60 + p.vx * u * (V ? 0.8 : 1.5)) + j.R - cam.r, y = (V ? 1290 : 870) - p.vy * (V ? 0.95 : 0.82) * u + 620 * u * u; if (y < H + 30) bit(c, p.k, x, y, p.z * Z * 0.9, p.f + p.w * u, 0.3 + 0.7 * Math.abs(Math.sin(u * p.w + p.f))); } }
    for (const q of RUN) { if (!q.slot || t < q.t || t > q.t1 + 1.6) continue; for (const [a, b] of q.lv) { const A = Math.max(a, q.t); if (t < A || t > b + 1.6) continue; const S = sizeOf(q.slot), dx = q.R - cam.r + q.P - cam.p, hw = (S.w * (S.k || 1)) / 2 - 20;
      for (const p of THROW) { const born = p.first ? A + p.b : A + p.b * (b - A), u = t - born; if (u < 0 || u > 2.6) continue; const lv = loud(q.slot, born - q.c0); if (!p.first && p.l > 0.12 + lv * 1.05) continue; const pw = 0.62 + 0.55 * (p.first ? 0.8 : lv); let x, y; if (V) { const up = p.s < 0; if (S.full) return; x = W * p.y + p.vx * 0.25 * p.s * u; y = (up ? S.cy - S.h / 2 + 40 : S.cy + S.h / 2 + 200) - p.vy * pw * u * (up ? 0.5 : 0.75) + 900 * u * u * 0.5; } else { x = W / 2 + p.s * (hw + p.vx * u * 0.85 * (1 - 0.13 * u)); y = lerp(500, 1010, p.y) - p.vy * pw * u + 1050 * u * u * 0.5; } if (y > H + 40) continue; bit(c, p.k, x + dx, y, p.z * Z * 0.9, p.f + p.w * u, 0.3 + 0.7 * Math.abs(Math.sin(u * p.w + p.f))); } } }
    c.setTransform(1, 0, 0, 1, 0, 0);
  }

  /* ================= painted things ================= */
  const [, ms] = off(4, 4), meas = (s, f) => { ms.font = f; return ms.measureText(s).width; };
  const wrap2 = (s, n) => { const w = s.split(" "); if (n < 2 || w.length < 2) return [s]; let best = null; for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(" "), b = w.slice(i).join(" "), d = Math.max(a.length, b.length); if (!best || d < best[0]) best = [d, a, b]; } return [best[1], best[2]]; };
  /** the title cloth: stretched right across the road, painted once, drawn in thin slices that ripple */
  const CLOTH = SEC.map((x, i) => { const s = x.tl.tokens.map((k) => k.w).join(" ").replace(/\.$/, "").replace(/^"/, "“").replace(/"$/, "”"), max = V ? 850 : 1330, L = wrap2(s, meas(s, `400 ${V ? 132 : 168}px ${TITLE}`) > max ? 2 : 1), z = Math.min(V ? 136 : 172, ...L.map((l) => (max / meas(l, `400 100px ${TITLE}`)) * 100)), w = V ? 1130 : 1640, hh = L.length * z * 1.06 + (V ? 190 : 150), [q, g] = off(w, hh + 60), c1 = [RED, "#1d8f88", "#d6457e", "#e8771a"][i % 4], c2 = [GOLD, "#ffd257", "#ffd257", "#fff0b8"][i % 4];
    g.save(); cutOn(g, 22); g.shadowOffsetY = 14; g.fillStyle = c1; g.beginPath(); g.moveTo(10, 8); g.lineTo(w - 10, 8); g.lineTo(w - 10, hh - 14); const n = V ? 13 : 19, st = (w - 20) / n; for (let k = 0; k < n; k++) g.arc(w - 10 - st * (k + 0.5), hh - 14, st / 2, 0, Math.PI); g.closePath(); g.fill(); g.restore();
    g.save(); g.globalCompositeOperation = "source-atop"; for (let k = 0; k < 9; k++) { const X = (k + 0.5) * (w / 9), G = g.createLinearGradient(X - 90, 0, X + 90, 0); G.addColorStop(0, "rgba(58,0,0,0)"); G.addColorStop(0.45, "rgba(58,0,0,.13)"); G.addColorStop(0.55, "rgba(255,255,255,.12)"); G.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = G; g.fillRect(X - 90, 0, 180, hh + 60); } g.restore();
    g.fillStyle = c2; g.fillRect(10, 26, w - 20, 9); g.fillRect(10, hh - 44, w - 20, 9); for (let k = 0; k < n; k++) { g.beginPath(); g.arc(10 + st * (k + 0.5), hh - 14, 9, 0, TAU); g.fill(); } [[70, 0], [w - 70, 0]].forEach(([X]) => { for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; g.fillStyle = c2; g.beginPath(); g.ellipse(X + Math.cos(a) * 27, hh / 2 - 6 + Math.sin(a) * 27, 17, 9, a, 0, TAU); g.fill(); } g.fillStyle = PAPER; g.beginPath(); g.arc(X, hh / 2 - 6, 12, 0, TAU); g.fill(); });
    g.textAlign = "center"; g.font = `400 ${z}px ${TITLE}`; const y0 = (hh - 10) / 2 - (L.length * z * 1.06) / 2 + z * 0.83; L.forEach((l, k) => { g.fillStyle = "rgba(58,0,0,.45)"; g.fillText(l, w / 2 + 5, y0 + k * z * 1.06 + 6); g.fillStyle = PAPER; g.fillText(l, w / 2, y0 + k * z * 1.06); }); grainOf(g, w, hh + 60, 3 + i); return { c: q, w, h: hh + 60 }; });
  function cloth(c, t, q, cam) {
    const m = CLOTH[q.i], n = RUN[q.k + 1], p = clamp((t - n.t) / n.d, 0, 1), up = p * p * (2 - p), sc = 1 + 1.15 * up, x = W / 2 + (q.R - Math.min(cam.r, q.R)) - 170 * up * (V ? 0.4 : 1), y = (V ? 760 : 455) - (V ? 1700 : 1120) * up, s = swing(t), N = V ? 38 : 54, sw = m.w / N; if (x - (m.w * sc) / 2 > W + 200 || y < -m.h * sc) return;
    c.save(); c.translate(x, y); c.scale(sc, sc); c.strokeStyle = "rgba(90,40,20,.85)"; c.lineWidth = 5; c.beginPath(); [-1, 1].forEach((k) => { c.moveTo(k * (m.w / 2 - 12), -m.h / 2 + 12); c.lineTo(k * (m.w / 2 + 500), -m.h / 2 - 240); }); c.stroke(); for (let i = 0; i < N; i++) { const u = i / N - 0.5, d = Math.sin(t * 2.6 - i * 0.24) * 7 + Math.sin(t * 1.5 + i * 0.11) * 5 + 34 * (1 - 4 * u * u) * 0.5 - s * 34 * u; c.drawImage(m.c, i * sw, 0, sw + 1, m.h, -m.w / 2 + i * sw, -m.h / 2 + d, sw + 1, m.h); } c.restore();
  }
  /** a painted station sign */
  const PLATE = {}, plateOf = (a, b, room = 800) => (PLATE[a + b + room] ||= (() => { const z = V ? 74 : 104, f1 = `400 ${z}px ${TITLE}`, f2 = `800 ${V ? 32 : 36}px ${BODY}`, mw = V ? 620 : Math.min(800, room), w1 = meas(a, f1), k = Math.min(1, (mw - 90) / w1), wb = b ? meas(b, f2) : 0, k2 = Math.min(1, (mw - 80) / Math.max(1, wb)), w = Math.max(w1 * k, wb * k2) + 90, hh = z * k * 1.12 + (b ? (V ? 48 : 56) : 10) + 34, [q, g] = off(w + 50, hh + 50); g.translate(20, 12); cutOn(g, 16); g.shadowOffsetY = 9; g.fillStyle = "#ffc31f"; g.beginPath(); g.roundRect(0, 0, w, hh, 16); g.fill(); cutOff(g); g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.roundRect(11, 11, w - 22, hh - 22, 9); g.stroke(); g.fillStyle = INK; g.textAlign = "center"; g.font = `400 ${z * k}px ${TITLE}`; g.fillText(a, w / 2, 17 + z * k * 0.88); if (b) { g.font = `800 ${(V ? 32 : 36) * k2}px ${BODY}`; g.fillText(b, w / 2, hh - (V ? 29 : 31)); } [[24, 24], [w - 24, 24], [24, hh - 24], [w - 24, hh - 24]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 4.5, 0, TAU); g.fill(); }); return { c: q, w, h: hh }; })());
  function sign(c, t, s, cam) {
    const m = plateOf(s.it.title, s.it.body || "", s.room), drop = (s.come ? 0 : 1 - sm(t, s.a + 0.1, s.a + 0.55)) + (s.ride ? 0 : sm(t, s.b - 0.12, s.b + 0.25)), dx = V ? 0 : s.R - cam.r; if (drop >= 1 || Math.abs(dx) > W) return; const x = V ? 60 + m.w / 2 : s.side ? s.x + m.w / 2 : W / 2, y = (V ? 232 : 184) - drop * 460; if (t < s.a && !s.come) return;
    c.save(); c.translate(x + dx, -60); c.rotate(-0.05 * swing(t) + Math.sin(t * 1.1) * 0.006); c.strokeStyle = "rgba(90,40,20,.85)"; c.lineWidth = 5; c.beginPath(); [-0.34, 0.34].forEach((u) => { c.moveTo(u * m.w, 0); c.lineTo(u * m.w, y + 70); }); c.stroke(); c.drawImage(m.c, -m.w / 2 - 20, y + 60 - 12); c.restore();
  }
  /** the channel's name: big cut-paper letters on strings, right across the sky */
  const NAME = V ? null : (() => { const s = B.channel, z = Math.min(262, (1640 / meas(s, `400 100px ${TITLE}`)) * 100), F = `400 ${z}px ${TITLE}`, tot = meas(s, F), L = []; let x = -tot / 2; [...s].forEach((ch, i) => { const w = meas(ch, F); if (ch !== " ") { const P = 34, [q, g] = off(w + 2 * P, z * 1.35), y = z * 0.98; g.font = F; g.lineJoin = "round"; cutOn(g, 16); g.shadowOffsetY = 9; g.strokeStyle = "#fffaf0"; g.lineWidth = 26; g.strokeText(ch, P, y); cutOff(g); g.fillStyle = [RED, "#1d8f88", "#d6457e"][s.slice(0, i).split(" ").length - 1] || RED; g.fillText(ch, P, y); L.push({ c: q, x: x + w / 2, w, P, z }); } x += w; }); return L; })();
  function name(c, t, q, cam) { const dx = q.R - cam.r; if (Math.abs(dx) > W + 100) return; NAME.forEach((m, i) => { const lag = swing(t - i * 0.022), x = W / 2 + m.x + dx, y = 168 + Math.sin(t * 1.5 + i * 0.55) * 6; c.save(); c.translate(x, -260); c.rotate(-0.085 * lag + Math.sin(t * 1.2 + i) * 0.004); c.strokeStyle = "rgba(90,40,20,.7)"; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, y + 260 + m.z * 0.24); c.stroke(); c.drawImage(m.c, -m.w / 2 - m.P, y + 260); c.restore(); }); }
  /* every stop of the trip on one road */
  const TRIP = (() => { const L = [], seen = new Set(); SEC.forEach((x) => { const it = Object.values(x.at).find((i) => i.icon === "stop"), ss = x.body.flatMap((l) => K.lineSlots(l.id)).filter((s) => PIC[s] && sizeOf(s)), own = ss.find((s) => K.isClip(s)) || ss[0], n = (it && it.title) || (own && metaOf(own).at) || ""; if (!ss.length) return Object.values(x.at).forEach((i) => { if (i.icon === "stop" && !seen.has(i.title)) { seen.add(i.title); L.push({ n: i.title }); } }); if (!n || !own || seen.has(n)) return; seen.add(n); L.push({ n, s: own }); }); return L.slice(0, 10); })();
  const MINI = {}; TRIP.forEach((x) => { if (!x.s) return; const im = PIC[x.s], ar = im.width / im.height, hh = V ? 220 : 236, w = hh * ar, [q, g] = off(w + 40, hh + 40), [m, f] = off(w, hh); f.fillStyle = "#000"; torn(f, 0, 0, w, hh, 8, 3, 9); f.fill(); f.globalCompositeOperation = "source-in"; f.imageSmoothingQuality = "high"; f.drawImage(im, 0, 0, w, hh); g.save(); cutOn(g, 14); g.shadowOffsetY = 8; g.fillStyle = "#fffaf0"; torn(g, 20, 14, w, hh, 1, 3, 9); g.fill(); g.restore(); g.drawImage(m, 20, 14); MINI[x.s] = { c: q, w, h: hh }; });
  function trip(c, t, q, cam) {
    const dx = q.R - cam.r; if (Math.abs(dx) > W + 100 || !TRIP.length) return; const n = TRIP.length, X0 = V ? 130 : 165, X1 = W - X0, my = V ? 820 : 478, Y = (u) => my + Math.sin(u * Math.PI * (n - 1) + Math.PI / 2) * (V ? 40 : 30), at = (u) => [lerp(X0, X1, (u * n - 0.5) / Math.max(1, n - 1)), Y((u * n - 0.5) / Math.max(1, n - 1))], dur = clamp(RUN[q.k + 1].t - q.t - 1.1, 1, 3.4), p = clamp((t - q.t - 0.1) / dur, 0, 1), e = p < 1 ? smooth(p) * 0.35 + p * 0.65 : 1, line = (w, col, dash) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = dash ? "butt" : "round"; c.setLineDash(dash || []); c.lineDashOffset = 0; c.beginPath(); for (let i = -20; i <= 120; i++) { const u = i / 100; if (u > e * 1.08 - 0.07 && i > -20) break; const [x, y] = at(u); i > -20 ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); c.setLineDash([]); };
    c.save(); c.translate(dx, 0); c.lineJoin = "round"; c.save(); c.shadowColor = "rgba(58,10,10,.35)"; c.shadowBlur = 20; c.shadowOffsetY = 12; line(64, "#fffaf0"); c.restore(); line(48, "#8a4b3a"); line(6, "#ffd257", [26, 20]);
    TRIP.forEach((s, i) => { const u = (i + 0.5) / n, on = (u + 0.07) / 1.08, k = clamp((e - on) / 0.09, 0, 1); if (k <= 0) return; const [x, y] = at(u), pop = k < 1 ? 1 + 0.16 * Math.sin(k * Math.PI) - (1 - k) * (1 - k) : 1, up = i % 2 ? 1 : -1, m = MINI[s.s], sw0 = Math.sin(t * 1.3 + i) * 0.012, pz = V ? 40 : 38, f = `400 ${pz}px ${TITLE}`, w = meas(s.n, f) + 44; c.fillStyle = RED; c.beginPath(); c.arc(x, y, 17 * pop, 0, TAU); c.fill(); c.fillStyle = PAPER; c.beginPath(); c.arc(x, y, 7 * pop, 0, TAU); c.fill(); c.save(); c.translate(x, y + up * 44); c.scale(pop, pop); c.rotate(sw0); if (m) c.drawImage(m.c, -m.w / 2 - 20, up > 0 ? 34 - 14 : -m.h - 34 - 14); const py = up > 0 ? -8 : -46; c.shadowColor = "rgba(58,10,10,.35)"; c.shadowBlur = 10; c.shadowOffsetY = 5; c.fillStyle = "#ffc31f"; c.beginPath(); c.roundRect(-w / 2, py, w, 56, 10); c.fill(); c.shadowColor = "transparent"; c.fillStyle = INK; c.font = f; c.textAlign = "center"; c.fillText(s.n, 0, py + 41); c.restore(); });
    c.restore();
  }

  /* ================= the page at time t ================= */
  /* the camera lifts over the houses while the whole trip is shown */
  const lift = (t) => { let r = 0; for (const q of RUN) if (q.kind === "road") r = Math.max(r, sm(t, q.t, q.t + 0.8) * (1 - sm(t, q.t1, q.t1 + 0.6))); return r * 262; };
  function frame(t) {
    const c = cx, k = stationAt(t), q = RUN[k], pv = t < q.t + q.d ? RUN[k - 1] : null, cam = camAt(t), dt = 1 / 120, A = tour(t - dt), Z1 = tour(t + dt), vr = (Z1[0] - A[0]) / (2 * dt), vp = (Z1[1] - A[1]) / (2 * dt), v = vr + vp;
    if (V && !pv && q.slot && sizeOf(q.slot).full) hoarding(c, t, q, cam, 0);
    else {
      let beat = 0; if (q.slot) for (const [a, b] of q.lv) if (t > a && t < b + 0.4) beat = loud(q.slot, t - q.c0) * sm(t, a, a + 0.3) * (1 - sm(t, b, b + 0.4));
      street(c, t, cam, { v: vr + vp * 0.55, beat, rise: lift(t) }); petals(c, t, cam);
      for (const s of [pv, q]) { if (!s) continue; if (s.slot) hoarding(c, t, s, cam, v); else if (s.kind === "name") name(c, t, s, cam); else if (s.kind === "road") trip(c, t, s, cam); }
    }
    for (const s of signs) if (t > s.a - 0.02 && t < s.b + 0.9) sign(c, t, s, cam);
    for (const s of [pv, q]) if (s && s.kind === "chap") cloth(c, t, s, cam); /* the title cloth is nearest to us */
    return cam;
  }

  /* ================= words ================= */
  const vis = (el, a, b) => { set(el, { visibility: "hidden" }, 0); set(el, { visibility: "visible" }, Math.max(0, a)); set(el, { visibility: "hidden" }, b); };
  const runAt = (t) => RUN.find((q) => q.D && !q.pass && Math.abs(q.t - t) < 0.03), RIDE = [], fits = [];
  /** the words' side of the road: x and width of the free part */
  const zone = (side, ww) => (side > 0 ? [104, W - 92 - ww - 78 - 104] : [92 + ww + 78, W - (92 + ww + 78) - 96]);
  const ride = (el, a, b) => { /* it stands on the road: it comes and goes with the camera */ const i = V ? null : runAt(a), o = V ? null : runAt(b), q = RUN[stationAt(Math.max(0, a) + 0.01)]; RIDE.push({ el, R: q.R, a, b: b + (o ? o.d : 0) }); return [i, o]; };
  signs.forEach((s) => { s.R = RUN[stationAt(Math.max(0, s.a) + 0.01)].R; s.come = !V && (s.a <= 0 || !!runAt(s.a)); s.ride = !s.roll && !V && !!runAt(s.b); if (s.side && !V) { const [x, w] = zone(s.side, s.ww), m = plateOf(s.it.title, s.it.body || "", (s.room = Math.floor(w))); s.x = x + Math.max(0, Math.min(20, w - m.w)); } });
  caps.forEach((c0) => {
    const { l, a, b, side, ww, sign: sg, kind } = c0, s0 = V && K.lineSlots(l.id).find((s) => PIC[s]), low = s0 && !K.isClip(s0), el = h("div", `cap k-${kind}${side ? " sd" : ""}${sg ? " sg" : ""}${low ? " low" : ""}`, txt), tx = h("div", "cap-t", el), [i, o] = ride(el, a, b), run = !!o && !c0.roll;
    tokens(tx, l, "cw").forEach((sp, k) => { const tk = l.tokens[k]; const joke = kind === "open", z = k % 2 ? 1 : -1; anim(sp, joke ? [{ opacity: 0.6, translate: "0 26px", scale: 0.86, rotate: `${z * 5}deg` }, { opacity: 1, translate: "0 -14px", scale: 1.07, rotate: `${z * -2.5}deg`, offset: 0.55 }, { opacity: 1, translate: "0 0", scale: 1, rotate: "0deg" }] : [{ opacity: 0.6, translate: "0 6px" }, { opacity: 1, translate: "0 0" }], tk.s - 0.08, joke ? 0.36 : 0.2, { ease: "out" }); if (tk.em) anim(sp, [{ backgroundSize: "0% 100%" }, { backgroundSize: "100% 100%" }], tk.s, 0.38, { ease: "inOut" }); });
    let mw = V ? 940 : 1560, mh = V ? (low ? 215 : 236) : sg ? 270 : 470; if (side && !V) { const [x, w] = zone(side, ww); el.style.left = x + "px"; el.style.width = w + "px"; mw = w; mh = sg ? 270 : 470; } if (kind === "name") mh = 100; if (kind === "road") { mh = 128; mw = 1330; } if (kind === "end" && !V) mh = 330;
    if (V && s0 && !low) { const S = sizeOf(s0); if (K.lineSlots(l.id).some((s) => metaOf(s).up)) el.style.top = "212px"; else if (!S.full) el.style.top = S.cy + S.h / 2 - 252 + "px"; }
    const vb = run ? b + o.d : b + (c0.roll ? 0.42 : 0.12); const come = V ? Math.min(a + Math.max(0.2, RUN[stationAt(Math.max(0, a) + 0.01)].d * 0.7), Math.max(a + 0.2, l.start - 0.1)) : a + 0.16; vis(el, V && a > 0 ? come : a, vb); if (!i && a > 0) anim(tx, [{ opacity: 0, translate: "0 34px" }, { opacity: 1, translate: "0 0" }], come, 0.26);
    if (c0.roll) anim(tx, V ? [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 120px" }] : [{ opacity: 1, translate: "0 0", rotate: "0deg" }, { opacity: 0, translate: `${side > 0 ? -900 : 900}px 40px`, rotate: `${side > 0 ? -7 : 7}deg` }], b - 0.14, V ? 0.3 : 0.44, { ease: "in", fill: "forwards" }); else if (!run && b < total) anim(tx, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -34px" }], b - 0.08, 0.2, { ease: "in", fill: "forwards" });
    fits.push([tx, V ? { min: 50, max: kind === "open" ? 150 : kind === "end" ? 108 : 78, maxW: kind === "end" || kind === "open" ? 920 : 900, maxH: kind === "end" || kind === "open" ? 470 : mh } : { min: 44, max: kind === "name" ? 66 : kind === "road" ? 72 : side ? 132 : kind === "open" ? 190 : 128, maxW: mw, maxH: mh }]);
  });
  /* where it was filmed, or whose photo it is: small, on the words' side, off the picture */
  RUN.forEach((q) => { if (!q.slot) return; const m = metaOf(q.slot), key = m.at + "|" + m.note; if (key === "|") return; const sg = signs.some((s) => s.a < q.t1 - 0.3 && s.b > q.t + 0.1); if (sg && !m.note) return; const p = locs[locs.length - 1]; if (p && p.key === key && Math.abs(q.t - p.b) < 0.05 && (V || q.pass)) { p.b = q.t1; p.lv.push(...q.lv); p.ww = Math.max(p.ww, sizeOf(q.slot).w); return; } locs.push({ key, sg, at: sg ? "" : m.at, note: m.note, a: q.t, b: q.t1, side: q.side, ww: sizeOf(q.slot).w, lv: [...q.lv] }); });
  locs.forEach((x) => { const el = h("div", "loc", txt, `${x.at ? `<b><i></i>${esc(x.at)}</b>` : ""}${x.note ? `<span>${esc(x.note)}</span>` : ""}`); if (!V) { const [zx, w] = zone(x.side, x.ww); el.style.left = zx + "px"; el.style.maxWidth = w + "px"; if (x.sg) el.style.top = "700px"; } const [i, o] = ride(el, x.a, x.b), lv = V ? null : x.lv[0]; vis(el, V ? x.a + (x.a > 0 ? 0.62 : 0) : x.a, x.b + (o ? o.d : 0)); if (!i && x.a > 0) anim(el, [{ opacity: 0 }, { opacity: 1 }], x.a + (V ? 0.62 : 0.1), 0.25); else set(el, { opacity: 1 }, 0); if (lv) anim(el, [{ opacity: 1 }, { opacity: 0 }], lv[0] - 0.14, 0.25, { fill: "forwards" }); });

  /* ================= like, subscribe ================= */
  const ctaW = h("div", "bl-cta", stage), cta = OPEN ? { el: ctaW, btns: {} } : K.cta(ctaW); vis(ctaW, ctaAt + 0.3, total + 1);

  /* ================= Pip: always the original, small on the words' side; he steps out while the crowd is heard ================= */
  const host = K.mascot(stage, { size: 300 }); host.el.classList.add("bl-host"); const idEl = h("div", "bl-id", stage, `<b>${esc(B.channel)}</b>`), HY = V ? 1742 : 918, HZ = V ? 0.46 : 0.5, IDS = [];
  { const st = []; let px = V ? 120 : 1800; RUN.forEach((q) => { let s; if (V) s = q.kind === "end" ? [540, 1500, 0.8] : q.kind === "open" ? [540, 1270, 1.3] : [px, HY, HZ]; else if (q.kind === "name") s = [W / 2, 800, 0.88]; else if (q.kind === "end") s = [W / 2, 880, 0.74]; else if (q.kind === "open") s = [W / 2, 846, 0.88]; else { if (q.slot && !(q.group && q.pass === false)) px = q.side > 0 ? 170 : 1766; s = [px, HY, HZ]; } st.push([Math.max(0, q.t), s]); q.lv && q.lv.forEach(([a, b]) => { st.push([Math.max(a - 0.1, q.t), null]); if (b < q.t1 - 0.1) st.push([b, s]); }); });
    st.sort((a, b) => a[0] - b[0]); const L = []; st.forEach(([t, s], i) => { const n = st[i + 1]; if (n && n[0] - t < 0.55 && i) { if (s && !n[1]) return; if (n[1]) return; } const p = L[L.length - 1]; if (p && String(p[1]) === String(s)) return; L.push([t, s]); });
    L.forEach(([t, s], i) => { const p = i ? L[i - 1][1] : null; if (!i) { host.place(-0.02, 0.001, ...(s || [HY, HY, 0.001])); IDS.push([0, s]); return; } if (p) host.place(t, 0.22, p[0], p[1], 0.001); if (s) { host.place(t + 0.26, 0.001, s[0], s[1], 0.001); host.place(t + 0.3, 0.42, ...s, "springSoft"); } IDS.push([t + (s ? 0.34 : 0), s]); }); }
  if (V) set(idEl, { visibility: "visible" }, 0); else IDS.forEach(([t, s], i) => { const on = s && s[2] === HZ; set(idEl, { visibility: on ? "visible" : "hidden" }, t); if (on) { set(idEl, { left: s[0] < W / 2 ? "262px" : "1274px", textAlign: s[0] < W / 2 ? "left" : "right" }, t); if (i) anim(idEl, [{ opacity: 0 }, { opacity: 1 }], t, 0.3, { fill: "forwards" }); } });
  JOKE.forEach((x) => host.hop(x.t));
  if (!V) host.hop(IT.lines[0].start + 0.6); host.react(last.start + 0.4, "love", { hold: 1.6 });

  await K.ready(); await E.frame();
  txt.classList.add("fitting"); fits.forEach(([el, o]) => { el.style.maxWidth = o.maxW + "px"; K.fit(el, o); }); txt.classList.remove("fitting");
  hook((t) => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.globalCompositeOperation = "source-over"; const cam = frame(t); if (!V) for (const r of RIDE) if (t > r.a - 0.05 && t < r.b + 0.05) r.el.style.translate = `${(r.R - cam.r).toFixed(1)}px 0`; });
  K.ctaBursts(cta, ctaW);
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
