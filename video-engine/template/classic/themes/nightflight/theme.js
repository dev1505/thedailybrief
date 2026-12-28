/* Nightflight: one unbroken flight through a real night. The camera starts above the Earth, dives past Florida into a Havana built from its real
   building outlines, visits other capitals and comes home at sunrise. It never cuts. Every clip, photo and giant word is put together from the
   lights of the world below it and falls back into them (assets/world3d.js draws the world and the pictures, WebGL2).
   16:9: the picture stands beside the words; on a map page the world has the whole screen and the words stand low. While a clip's own sound
   plays the words step away and the picture glides to the middle. 9:16: the picture above, the words below.
   Key words are spoken into width: narrow, widely spaced letters grow until they touch (Archivo, one variable typeface for everything).
   Words in an image label. Any picture: (cam: harbour) (power: 0.3) (dawn: 1) (name: X) (x: 0.5) (y: 0.4) (wipe: BEFORE | AFTER, the line's second
   picture). A map page (label starts with "Map"): (pin: LABEL) (big: WORDS) (count: 32 | GUIDED BOMBS) (clock: 2 AM | WASHINGTON | 3 AM | HAVANA)
   (waves: 6) (blackout) (line: florida > cuba | 90 MILES) (cut) (quote: NAME | ROLE) (said: WHO | NOT VERIFIED) (steps: A | B | C) (tag: small note).
   Nothing else of a label is ever shown. Every frame is a pure function of t. */
(async () => {
  const { anim, set, hook, cue, clamp, lerp } = E;
  const { B, T, total, h, esc, IMG } = K;
  const V = !!K.VERTICAL, W = V ? 1080 : 1920, H = V ? 1920 : 1080, TF = "ArchivoVar", AMBER = "#ffb15c", INK = "#fbf4ea";
  const stage = K.$("#stage"); document.body.classList.add(V ? "nf-v" : "nf-h");
  const smooth = (p) => p * p * (3 - 2 * p), sm = (t, a, b) => smooth(clamp((t - a) / (b - a || 1e-6), 0, 1)), sine = (p) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(p, 0, 1)), soft5 = (p) => { p = clamp(p, 0, 1); return p * p * p * (p * (p * 6 - 15) + 10); };
  const load = (s) => new Promise((ok, no) => { const x = document.createElement("script"); x.src = s; x.onload = ok; x.onerror = () => no(new Error("missing " + s)); document.head.appendChild(x); });
  for (const f of ["world.js", "earcut.js", "world3d.js"]) await load("assets/" + f);
  await Promise.all(["900 90px", "700 90px", "500 40px"].map((f) => document.fonts.load(`${f} ${TF}`, "Aa8“").catch(() => null)));
  const cv = h("canvas", "nf-cv qa-skip", stage); cv.width = W; cv.height = H;
  const ov = h("canvas", "nf-cv qa-skip", stage); ov.width = W; ov.height = H; const cx = ov.getContext("2d");
  const shade = h("div", "nf-sh qa-skip", stage), txt = h("div", "nf-txt", stage);
  const WD = await NF.create(cv, "assets/");

  /* ================= pictures and what their labels say ================= */
  const PIC = {}, META = {};
  await Promise.all(Object.keys(IMG).map((s) => new Promise((ok) => { const im = new Image(); im.onload = () => { PIC[s] = im; ok(); }; im.onerror = ok; im.src = IMG[s].src; })));
  const metaOf = (s) => (META[s] ||= (() => {
    const l = String((B.images && B.images[s] && B.images[s].label) || ""), g = (k) => { const m = new RegExp(`\\(${k}: ([^)]+)\\)`).exec(l); return m ? m[1].trim() : ""; }, L = (k) => g(k).split("|").map((x) => x.trim()).filter(Boolean), n = (k, d) => (g(k) === "" ? d : +g(k));
    return { map: /^(?:scene \d+: *)?map\b/i.test(l), cam: g("cam"), power: n("power", null), dawn: n("dawn", null), name: g("name"), x: n("x", 0.5), y: n("y", 0.4), wipe: L("wipe"), pin: g("pin"), big: g("big"), count: L("count"), clock: L("clock"), waves: n("waves", 0), blackout: /\(blackout\)/.test(l), line: L("line"), cut: /\(cut\)/.test(l), quote: L("quote"), said: L("said"), steps: L("steps"), tag: g("tag") };
  })());
  const isClip = (s) => K.isClip(s) && !metaOf(s).map, lenOf = (s) => (isClip(s) ? IMG[s].clip.n / (IMG[s].clip.fps || 30) : Infinity);

  /* ================= the lines, word by word ================= */
  const strip = (w) => String(w).toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""), curly = (w) => String(w).replace(/^"/, "“").replace(/"([.,!?]*)$/, "”$1").replace(/'/g, "’");
  const TK = {}, tk = (l) => (TK[l.id] ||= l.tokens.flatMap((k) => { const w = k.w.split(/\s+/).filter(Boolean), n = w.reduce((a, x) => a + x.length + 1, 0); let c = 0; return w.map((x) => { const s = k.s + ((k.e - k.s) * c) / n; c += x.length + 1; return { w: x, s, e: k.s + ((k.e - k.s) * c) / n, em: k.em }; }); }));
  const LSND = {}; [B.hook, B.intro, B.workspace, B.prep, B.board, ...B.sections.map((s) => [s.title, ...(s.lines || [])]), B.takeaways, B.recap, B.outro].forEach((g) => (Array.isArray(g) ? g : []).forEach((l) => { if (l && l.sounds) LSND[l.id] = l.sounds; }));
  /** when the first word of a text is spoken in a line, or null */
  const saidAt = (l, s) => { const k = tk(l).map((x) => strip(x.w)), q = s.split(/\s+/).map(strip).filter(Boolean); if (!q.length) return null; const i = k.findIndex((w) => w === q[0] || (q[0].length > 3 && w.startsWith(q[0]))); return i < 0 ? null : tk(l)[i].s; };
  const spokenIn = (q, s, d) => { for (const l of q.lines) { const a = saidAt(l, s); if (a != null) return a; } return d; };

  /* ================= the story as pages ================= */
  const P = []; let prevEnd = -1, side = -1, chap = 0, sideOf = -1;
  const page = (o) => { P.push({ chap, ...o }); return P[P.length - 1]; };
  const turn = () => { if (sideOf !== chap) { side = V ? 0 : -side; sideOf = chap; } return side; }; // where the picture stands, 1 = right
  function story(l) {
    const ss = K.lineSlots(l.id).map(String).filter((s) => PIC[s]), last = P[P.length - 1];
    if (!ss.length) { if (last && last.kind === "map" && last.chap === chap) { last.lines.push(l); prevEnd = l.end; return; } page({ kind: "words", side: 0, lines: [l], pref: Math.max(prevEnd + 0.05, l.start - 0.9), lo: prevEnd, hi: l.start - 0.2 }); prevEnd = l.end; return; }
    const s = ss[0], map = metaOf(s).map; if (last && last.slot === s) last.lines.push(l);
    else page({ kind: map ? "map" : "pic", slot: s, slot2: ss[1], side: map ? 0 : turn(), lines: [l], pref: Math.max(prevEnd + 0.05, l.start - (map ? 1.1 : 0.95)), lo: prevEnd - 0.1, hi: l.start + 0.25 });
    prevEnd = l.end;
  }
  const HK = T("hook"), OU = T("outro"), [IT, WS, PR, BD, RC] = ["intro", "workspace", "prep", "board", "recap"].map((k) => (V ? null : T(k)));
  HK.lines.forEach(story);
  if (IT) { const l = IT.lines[0]; chap++; page({ kind: "name", side: 0, lines: [l], pref: Math.max(prevEnd + 0.05, l.start - 1.6), lo: prevEnd, hi: l.start - 0.3 }); prevEnd = l.end; IT.lines.slice(1).forEach(story); }
  if (WS || PR) { chap++; [WS, PR].forEach((b) => b && b.lines.forEach(story)); } if (BD) { chap++; BD.lines.forEach(story); }
  B.sections.forEach((s, i) => { const b = T(`sec-${i}`); if (!b) return; chap++; b.lines.forEach(story); });
  if (RC) { chap++; RC.lines.forEach(story); } chap++;
  const LASTL = OU.lines[OU.lines.length - 1];
  OU.lines.forEach((l) => { if (V || K.lineSlots(l.id).length || !tk(l).some((k) => /^subscri/.test(strip(k.w)))) return story(l); page({ kind: "end", side: 0, lines: [l], pref: Math.max(prevEnd + 0.05, l.start - 1), lo: prevEnd, hi: l.start - 0.2 }); prevEnd = l.end; });
  P.forEach((q, i) => { q.d0 = i ? (q.kind === "pic" && P[i - 1].kind === "pic" && P[i - 1].chap === q.chap ? 1.5 : 1.75) : 0.001; });
  /* every change has a time it likes and a little room, so that no clip is ever held on its last frame */
  const b = P.map((q, i) => (i ? clamp(q.pref, q.lo, Math.max(q.lo, q.hi)) : -2)), IN = (q) => (q.i || P.indexOf(q) ? 0.26 * q.d0 : 0), OUT = (q) => 0.62 * q.d0;
  const show = (i) => (i < P.length - 1 ? b[i + 1] + OUT(P[i + 1]) : total) - (i ? b[i] + IN(P[i]) : 0), lim = (i, x) => clamp(x, P[i].lo, Math.max(P[i].lo, P[i].hi));
  for (let n = 0; n < 900; n++) for (let i = 0; i < P.length - 1; i++) { const q = P[i], clip = q.kind === "pic" && isClip(q.slot), over = clip ? show(i) - lenOf(q.slot) - 0.02 : 0, under = (clip ? Math.min(4.05, lenOf(q.slot)) : 2) - show(i); if (over > 0.001) { const x = i ? lim(i, b[i] + over * 0.7) : b[0], d = x - b[i]; b[i] = x; b[i + 1] = lim(i + 1, b[i + 1] - Math.max(0, over - d) - over * 0.15); } else if (under > 0.001 && i) { b[i] = lim(i, b[i] - under * 0.5); b[i + 1] = lim(i + 1, b[i + 1] + under * 0.5); } }
  P.forEach((q, i) => { q.i = i; q.t = b[i]; q.t1 = i < P.length - 1 ? b[i + 1] : total + 9; q.d = q.d0; q.m = q.slot ? metaOf(q.slot) : {}; q.clip = q.kind === "pic" && isClip(q.slot); });
  P.forEach((q, i) => { const n = P[i + 1]; if (q.clip) K.useClip(q.slot, i ? q.t + IN(q) : 0, Math.min(total + 1, q.t1 + (n ? OUT(n) : 0)), true);
    q.gw = []; if (q.clip) q.lines.forEach((l, j) => { const nx = q.lines[j + 1], z = nx ? nx.start - 1.35 : q.t1 - 0.2, a = l.end + 0.1; if ((LSND[l.id] || []).length && (nx ? nx.start : q.t1) - l.end > 1.15) q.gw.push([a, nx ? z : 1e9]); }); });
  window.__pages = P.map((q, i) => ({ kind: q.kind, slot: q.slot, side: q.side, t: +q.t.toFixed(2), d: +q.d.toFixed(2), show: +show(i).toFixed(2), len: q.slot ? +lenOf(q.slot).toFixed(2) : null, gw: q.gw.map((x) => +x[0].toFixed(1)) }));
  const gOf = (q, t) => q.gw.reduce((g, [a, z]) => Math.max(g, sine((t - a) / 1.35) * (1 - sine((t - z) / 1.2))), 0);

  /* ================= the flight ================= */
  const YARD = { la: 23.1442, lo: -82.3346 }, PL = { havana: [23.137, -82.352], florida: [24.553, -81.79], cuba: [23.17, -81.93], caracas: [10.6, -66.93], washington: [38.9, -77.03], moscow: [55.75, 37.62], beijing: [39.9, 116.4], tehran: [35.69, 51.39], mexico: [19.43, -99.13], brasilia: [-15.8, -47.9], yard: [YARD.la, YARD.lo] };
  const cap = (k, d = 5200, la = -4) => ({ la: PL[k][0] + la, lo: PL[k][1], d, az: 0, pt: 74, fov: 38, sx: V ? 0 : 0.2, sy: V ? 0.12 : 0.02, spin: 0.25, pin: k });
  const CAM = {
    orbit: { la: 12, lo: -72, d: 17000, az: 0, pt: 89, sx: V ? 0 : 0.12, sy: V ? 0.1 : 0, spin: 0.7, turn: 1 }, world: { la: 24, lo: -40, d: 19000, az: 0, pt: 88, spin: 0, turn: 1.2 },
    strait: { la: 24.0, lo: -81.7, d: 760, az: -8, pt: 60, spin: 0.35, sy: V ? 0.1 : 0.04 }, caribbean: { la: 17.6, lo: -75.5, d: 3300, az: 0, pt: 76, spin: 0.25, sy: V ? 0.12 : 0.1 },
    approach: { la: 23.147, lo: -82.352, d: 5.4, az: 172, pt: 20, spin: 0.7 }, harbour: { la: 23.1385, lo: -82.345, d: 7.4, az: 168, pt: 32, spin: 0.7 }, shipyard: { la: 23.1435, lo: -82.337, d: 2.3, az: 62, pt: 24, spin: 0.9 },
    oldtown: { la: 23.137, lo: -82.35, d: 1.5, az: 72, pt: 15, spin: 0.9 }, malecon: { la: 23.1405, lo: -82.366, d: 2.4, az: 232, pt: 16, spin: -0.8 }, roofs: { la: 23.1365, lo: -82.3555, d: 1.9, az: 340, pt: 20, spin: 0.8 }, city: { la: 23.128, lo: -82.362, d: 5.2, az: 205, pt: 27, spin: 0.7 },
    sunrise: { la: 23.139, lo: -82.352, d: 2.7, az: 96, pt: 11, spin: 0.5 }, moscow: cap("moscow"), beijing: cap("beijing"), tehran: cap("tehran"), washington: cap("washington", 3600), caracas: cap("caracas", 4200), brasilia: cap("brasilia", 6200),
  };
  if (V) Object.values(CAM).forEach((c) => { c.d *= c.d > 9000 ? 1.75 : c.d > 100 ? 1.6 : 1.35; if (c.d < 20 && !c.sy) c.sy = 0.13; });
  /* what the world looks like on each page; what a page does not say stays as it was */
  { let cam = "orbit", power = 0.62, dawn = 0; P.forEach((q) => { const m = q.m; if (m.cam && CAM[m.cam]) cam = m.cam; else if (q.kind === "name") cam = "orbit"; else if (q.kind === "end") cam = "sunrise"; if (m.power != null) power = m.power; if (m.blackout) power = 0.05; if (m.dawn != null) dawn = m.dawn; if (q.kind === "end") { dawn = 1; } q.cam = cam; q.power = power; q.dawn = dawn; }); }
  const LEG = []; P.forEach((q) => { const l = LEG[LEG.length - 1]; if (l && l.cam === q.cam && q.kind !== "name") return; const c = CAM[q.cam], p = l && CAM[l.cam]; const far = p ? Math.abs(Math.log(c.d / p.d)) : 0; LEG.push({ cam: q.cam, c, t: q.i ? q.t - 0.25 : -2, T: p ? clamp(2.5 + far * 0.34, 2.6, 5.4) : 0.001 }); });
  LEG.forEach((l, i) => { const n = LEG[i + 1]; if (n && l.t + l.T > n.t) l.T = Math.max(1.6, n.t - l.t); });
  const drift = (l, t) => { const c = l.c, u = t - l.t, near = c.d < 60; return { ...c, az: c.az + (c.turn ? 0 : c.spin * u), lo: c.lo + (c.turn ? c.turn * u : 0), d: c.d * (1 - (near ? 0.10 : 0.07) * (1 - Math.exp(-u / 16))) }; };
  /** the opening: from high above the Earth down to the first place, one long breath */
  const DIVE = P[0].m.map ? clamp(P[0].lines[P[0].lines.length - 1].end - 0.4, 3.4, 7.5) : 0;
  function camAt(t) {
    let k = LEG.length - 1; while (k > 0 && LEG[k].t > t) k--; const l = LEG[k]; let c = drift(l, t);
    if (k && t < l.t + l.T) c = WD.blend(k === 1 && DIVE ? open(drift(LEG[0], t), t) : drift(LEG[k - 1], t), c, soft5((t - l.t) / l.T)); else if (!k && DIVE) c = open(c, t);
    return c;
  }
  const open = (c, t) => (c.d > 5000 ? c : WD.blend({ ...CAM.orbit, la: 20, lo: -80, sx: 0, d: V ? 26000 : 15000 }, c, 0.04 + 0.96 * soft5((t + 0.5) / (DIVE + 0.5))));
  const worldAt = (k, t) => { let v = P[0][k]; for (const q of P) { if (q.t > t) break; if (!q.i) continue; let to = q[k]; if (q.m.blackout && k === "power") { const l = q.lines[0], a = l.start + 0.2, z = Math.max(a + 2.4, l.end - 0.2); v = lerp(v, 1, sm(t, q.t - 0.1, q.t + 1)); v = lerp(v, to, clamp((t - a) / (z - a), 0, 1)); continue; } v = lerp(v, to, sine((t - q.t) / (k === "dawn" ? 4.5 : 2.4))); } return v; };

  /* ================= pictures made of lights ================= */
  const CELL = 10, MY = 462, BWT = 1150, PH = V ? 1010 : 690;
  function boxOf(q, t) {
    const im = PIC[q.slot], ar = im.width / im.height, g = gOf(q, t); let w, hh;
    if (V) { w = W + 150; hh = clamp(w / ar, 760, PH); return { x: -75, y: 150 + (PH - hh) * 0.42 + 24 * g, w, h: hh, k: 1, g, w0: w, h0: hh }; }
    if (ar >= 1.05) { w = BWT; hh = w / ar; if (hh > PH) { hh = PH; w = Math.max(hh * ar, 900); } } else { hh = PH; w = clamp(hh * ar, 600, 820); }
    const k = 1 + g * clamp(Math.min(1500 / w, 800 / hh) - 1, 0, 0.3), c0 = q.side < 0 ? 40 + w / 2 : W - 40 - w / 2, x = lerp(c0, W / 2, g); return { x: x - (w * k) / 2, y: MY - (hh * k) / 2 + 14 * g, w: w * k, h: hh * k, k, g, w0: w, h0: hh };
  }
  const off = (w, hh) => { const c = document.createElement("canvas"); c.width = Math.ceil(w); c.height = Math.ceil(hh); return [c, c.getContext("2d")]; };
  const WIPE = {}, wipeOf = (q, t) => { const w = (WIPE[q.i] ||= (() => { const im = PIC[q.slot], [c, g] = off(im.width, im.height); return { c, g }; })()), a = PIC[q.slot], z = PIC[q.slot2], g = w.g, l = q.lines[0], on = spokenIn(q, q.m.wipe[2] || "after", l.start + (l.end - l.start) * 0.45), p = sine((t - on + 0.7) / 2.6), x = Math.round(a.width * p); g.drawImage(a, 0, 0); if (x > 0) g.drawImage(z, 0, 0, x, z.height, 0, 0, x, z.height); if (p > 0.002 && p < 0.998) { const G = g.createLinearGradient(x - 60, 0, x + 60, 0); G.addColorStop(0, "rgba(255,177,92,0)"); G.addColorStop(0.5, "rgba(255,214,160,.95)"); G.addColorStop(1, "rgba(255,177,92,0)"); g.fillStyle = G; g.fillRect(x - 60, 0, 120, a.height); } q.wp = p; return w.c; };
  const frameOf = (q, t) => (q.clip && K.clipFrame(q.slot, t)) || (q.m.wipe.length && PIC[q.slot2] ? wipeOf(q, t) : PIC[q.slot]);
  function pictureAt(view, q, t, u) {
    if (u <= 0.001) return; const bx = boxOf(q, t), im = frameOf(q, t), iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, still = !q.clip && !q.m.wipe.length, z = still ? 1.02 + 0.05 * clamp((t - q.t) / Math.max(7, Math.min(q.t1, total) - q.t + 1.5), 0, 1) : 1;
    const s = Math.max(bx.w0 / iw, bx.h0 / ih) * z, cw = bx.w0 / (iw * s), ch = bx.h0 / (ih * s), nx = Math.round(bx.w0 / CELL), ny = Math.round(bx.h0 / CELL), cl = (bx.w / nx);
    WD.picture(view, t, { slot: q.slot, im, fresh: !!q.m.wipe.length, box: { x: bx.g ? bx.x : Math.round(bx.x), y: bx.g ? bx.y : Math.round(bx.y), w: nx * cl, h: ny * cl }, nx, ny, crop: [(1 - cw) * q.m.x, (1 - ch) * q.m.y, cw, ch], u, edge: V ? 70 : 64, cell: cl, seed: q.i % 3 });
  }

  /* ================= giant words made of lights ================= */
  const [, ms] = off(4, 4), fnt = (g, z, st = "expanded", w = 900) => { g.font = `${w} ${z}px ${TF}`; g.fontStretch = st; };
  /** rows: [{ s, z (size), st (stretch), w (weight), col, icon }] → a canvas with only the letters in it */
  const letters = (rows, maxW, al = "center") => { rows.forEach((r) => { r.st ||= "expanded"; r.w ||= 900; for (; ;) { fnt(ms, r.z, r.st, r.w); r.wd = ms.measureText(r.s).width + (r.icon ? r.z * 1.15 : 0); if (r.wd <= maxW || r.z < 30) break; r.z *= maxW / r.wd * 0.995; } }); const w = Math.max(...rows.map((r) => r.wd)) + 24, hh = rows.reduce((a, r) => a + r.z * (r.lh || 0.98), 0) + 24, [c, g] = off(Math.ceil(w / 8) * 8, Math.ceil(hh / 8) * 8); let y = 6; rows.forEach((r) => { fnt(g, r.z, r.st, r.w); const x0 = al === "center" ? (c.width - r.wd) / 2 : 12, G = g.createLinearGradient(0, y, 0, y + r.z); G.addColorStop(0, r.col || "#fffaf2"); G.addColorStop(1, r.col || "#ffd9a8"); g.fillStyle = G; g.textBaseline = "alphabetic"; g.fillText(r.s, x0 + (r.icon ? r.z * 1.15 : 0), y + r.z * 0.80); if (r.icon) { g.save(); const k = (r.z * 0.92) / 24; g.translate(x0, y + r.z * 0.02); g.scale(k, k); g.fillStyle = AMBER; g.fill(new Path2D(r.icon)); g.restore(); } y += r.z * (r.lh || 0.98); }); return c; };
  const LIT = []; // { q, im, x, y (centre), on, z }
  const put = (q, im, x, y, on, o = {}) => LIT.push({ q, im, x: Math.round(x - im.width / 2), y: Math.round(y - im.height / 2), on, id: "L" + LIT.length, ...o });
  const midY = V ? 640 : 380;
  P.forEach((q) => {
    const m = q.m, l = q.lines[0]; if (q.kind === "name") { const ws = B.channel.toUpperCase(); put(q, V ? letters(ws.split(" ").map((s) => ({ s, z: 230 })), 960) : letters([{ s: ws, z: 210 }], 1640), W / 2, V ? 620 : 330, q.t + 1.7); return; }
    if (q.kind === "end") { const at = (r) => (tk(l).filter((k) => r.test(strip(k.w))).pop() || { s: l.start }).s; put(q, letters([{ s: "LIKE", z: 170, icon: "M2 21h4V9H2zM22 10.2c0-1.1-.9-2-2-2h-6l.95-4.5v-.3c0-.4-.17-.8-.44-1.07L13.4 1.3 7.6 7.1C7.2 7.5 7 8 7 8.5V19c0 1.1.9 2 2 2h8.6c.8 0 1.5-.5 1.8-1.2l2.5-6.2c.07-.2.1-.4.1-.7z" }], 700), 470, 330, at(/^like$/) + 0.1); put(q, letters([{ s: "SUBSCRIBE", z: 170, icon: "M12 22a2.4 2.4 0 0 0 2.4-2.4H9.6A2.4 2.4 0 0 0 12 22zm7-6.5V10.6c0-3.4-1.9-6.2-5.2-7V2.9a1.8 1.8 0 0 0-3.6 0v.7C6.9 4.4 5 7.2 5 10.6v4.9l-1.9 1.9v.9h17.8v-.9z" }], 900), 1300, 330, at(/^subscri/) + 0.1); return; }
    if (q.kind !== "map") return;
    if (m.big) { const L = m.big.split("/").map((s) => s.trim()); put(q, letters(L.map((s) => ({ s, z: V ? 220 : L.length > 1 ? 210 : 260 })), V ? 980 : 1680), W / 2, midY, spokenIn(q, L[0], l.start + 0.6)); }
    if (m.count.length) put(q, letters([{ s: m.count[0], z: V ? 480 : 430, lh: 0.88 }, { s: m.count[1] || "", z: V ? 96 : 92, st: "normal", w: 800, col: AMBER }], V ? 980 : 1300), W / 2, midY, spokenIn(q, m.count[0], l.start + 0.6));
    if (m.clock.length) [0, 1].forEach((i) => put(q, letters([{ s: m.clock[2 * i], z: V ? 200 : 210, lh: 0.94 }, { s: m.clock[2 * i + 1], z: V ? 80 : 68, st: "normal", w: 800, col: AMBER }], V ? 940 : 800), V ? W / 2 : i ? 1420 : 500, V ? (i ? 830 : 460) : 350, spokenIn(q, m.clock[2 * i + 1], l.start + 0.4 + i)));
    if (m.steps.length) m.steps.forEach((s, i) => { const ln = q.lines[Math.min(q.lines.length - 1, i + Math.max(0, q.lines.length - m.steps.length))], n = m.steps.length; put(q, letters([{ s, z: V ? 104 : 96 }], V ? 960 : 1640), W / 2, V ? 400 + i * 190 : 200 + i * 168, q.lines.length >= n ? ln.start + 0.35 : l.start + 0.5 + i * 0.9); });
    if (m.line.length > 1) put(q, letters([{ s: m.line[1], z: V ? 170 : 170 }], V ? 980 : 1100), W / 2 + (V ? 0 : 470), V ? 460 : 300, spokenIn(q, m.line[1], l.start + 0.9), { line: 1 });
  });
  const LCELL = 8, litAt = (L, t) => { const q = L.q, n = P[q.i + 1]; return Math.min(clamp((t - L.on + 1.15) / 1.5, 0, 1), n ? 1 - clamp((t - q.t1 + 0.1) / 1.05, 0, 1) : 1); };

  /* ================= words that are read ================= */
  const fits = [], CAPS = [], EMS = [], fade = (el, a, z, da = 0.45, dz = 0.4) => { set(el, { visibility: "hidden", opacity: 0 }, 0); if (a <= 0) set(el, { visibility: "visible", opacity: 1 }, 0); else { set(el, { visibility: "visible" }, a); anim(el, [{ opacity: 0 }, { opacity: 1 }], a, da, { ease: "inOut", fill: "forwards" }); } if (z < total) { anim(el, [{ opacity: 1 }, { opacity: 0 }], z - dz, dz, { ease: "inOut", fill: "forwards" }); set(el, { visibility: "hidden" }, z + 0.01); } };
  function spoken(l, cls) { const el = h("div", "nf-cap " + cls, txt), tx = h("div", "tx", el); tk(l).forEach((k) => { const sp = document.createElement("span"); sp.className = "cw" + (k.em ? " em" : ""); sp.textContent = curly(k.w); tx.appendChild(sp); tx.appendChild(document.createTextNode(" ")); const dim = "rgba(251,244,234,.30)"; set(sp, { color: dim }, 0); anim(sp, [{ color: dim }, { color: "#ffffff", offset: 0.35 }, { color: k.em ? AMBER : INK }], k.s - 0.08, 0.8, { ease: "out", fill: "forwards" }); if (k.em) EMS.push([sp, k]); }); return el; }
  const FULLT = V && B.full ? (() => { const k = tk(LASTL).findIndex((x) => /^full/i.test(strip(x.w))); return Math.min(k >= 0 ? tk(LASTL)[Math.max(0, k - 2)].s : LASTL.end + 0.1, total - 3.2); })() : Infinity;
  const colOf = (q) => { if (V) return { x: 64, y: 1252, w: 900, h: 360, max: 88, al: "top" }; const w = Math.min(700, W - 40 - boxOf(q, q.t).w0 - 60 - 84); return { x: q.side < 0 ? W - 84 - w : 84, y: 130, w, h: 660, max: 86 }; };
  const LOW = V ? { x: 64, y: 1252, w: 900, h: 360, max: 88, al: "top" } : { x: 272, y: 800, w: 1500, h: 196, max: 72 }, SAY = V ? { x: 64, y: 1252, w: 940, h: 380, max: 84, al: "top" } : { x: 110, y: 250, w: 850, h: 480, max: 88 };
  P.forEach((q) => {
    const L = q.lines, nx = P[q.i + 1], out = nx ? q.t1 + 0.3 : 1e9, said = q.m.quote && q.m.quote.length;
    const at = q.kind === "pic" ? colOf(q) : said ? SAY : LOW;
    L.forEach((l, j) => {
      const n = L[j + 1], a = Math.max(!q.i && !j ? -9 : q.t + q.d * 0.45, l.start - 0.4), gw = q.gw.find((g) => Math.abs(g[0] - l.end - 0.1) < 0.02), z = gw ? l.end + 0.5 : n ? Math.max(l.end + 0.05, n.start - 0.35) : out, el = spoken(l, q.kind === "pic" ? "col" : said ? "say" : "low");
      el.style.cssText += `left:${at.x}px;width:${at.w}px`; fits.push([el.firstChild, { min: 34, max: at.max, maxH: at.h, maxW: at.w }, () => { el.style.top = (at.al === "top" ? at.y : at.y + (at.h - el.offsetHeight) / 2) + "px"; }]);
      CAPS.push({ el, a, s: tk(l)[0].s, e: l.end, z: Math.min(z, l === LASTL ? FULLT + 0.1 : 1e9) });
    });
    const f0 = L[0].start - 0.35, z0 = Math.min(out, 1e8);
    if (said) { const el = h("div", "nf-who", txt, `<b>${esc(q.m.quote[0])}</b>${q.m.quote[1] ? `<span>${esc(q.m.quote[1])}</span>` : ""}`); el.style.left = at.x + "px"; el.style.top = (V ? 1120 : 170) + "px"; fade(el, f0, z0, 0.7); }
    if (q.m.said && q.m.said.length) { /* a claim nobody outside has checked: a bar lies over it until the words say so */ const el = h("div", "nf-claim", txt, `<em>${esc(q.m.said[0])}</em><div class="s"><u>${esc(q.m.said[1])}</u><i></i></div>`), on = spokenIn(q, q.m.said[1].split(" ").pop(), L[L.length - 1].start + 0.8); fade(el, f0, z0, 0.6); anim(el.querySelector("i"), [{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], on - 0.3, 1.1, { ease: "inOut", fill: "forwards" }); }
    if (q.m.name && q.kind === "pic") { const el = h("div", "nf-name", txt, esc(q.m.name)), bx = boxOf(q, q.t + 0.5); if (V) { el.style.left = "64px"; el.style.top = "1176px"; } else { el.style.left = bx.x + 30 + "px"; el.style.top = bx.y + bx.h + 10 + "px"; } q.lab = el; fade(el, q.t + q.d * 0.8, z0, 0.6); }
    if (q.m.tag) { const el = h("div", "nf-tag", txt, esc(q.m.tag)); if (q.kind === "pic") { const bx = boxOf(q, q.t + 0.5); el.style.cssText = V ? "left:64px;top:1182px" : `left:${bx.x + 30}px;top:${bx.y + bx.h + 12}px`; q.lab = el; } fade(el, q.t + q.d * 0.9, z0, 0.6); }
    if (q.kind === "pic" && q.m.wipe.length > 1) { const bx = boxOf(q, q.t + 0.5); q.wl = q.m.wipe.slice(0, 2).map((s, i) => { const el = h("div", "nf-wl", txt, esc(s)); el.style.cssText = `top:${bx.y + (V ? bx.h - 130 : 46)}px;${i ? `left:${Math.max(64, bx.x + 60)}px` : `right:${Math.max(64, W - bx.x - bx.w + 60)}px`}`; return el; }); }
  });
  CAPS.sort((a, z) => a.s - z.s); CAPS.forEach((c, i) => { const n = CAPS[i + 1]; if (n && n.a < c.z) { c.z = Math.min(c.z, Math.max(c.e + 0.1, n.a + 0.1)); n.a = Math.max(n.a, c.z - 0.05); } fade(c.el, c.a, c.z, 0.5, 0.35); });

  /* ================= Pip, the channel's name, the night so far ================= */
  const pipW = h("div", "nf-pipw", stage), idEl = h("div", "nf-id", stage, esc(B.channel)), host = K.mascot(pipW, { size: 300 }); host.el.classList.add("nf-host");
  const HX = V ? 930 : 150, HY = V ? 1690 : 912, HZ = V ? 0.42 : 0.5; host.place(-0.02, 0.001, HX, HY, HZ);
  P.filter((q) => q.kind === "name" && !V).forEach((q) => { host.place(q.t + 0.9, 1.5, W / 2, 610, 0.86, "inOut"); host.hop(q.lines[0].start + 1.2); const n = P[q.i + 1]; if (n) host.place(n.t - 0.1, 1.6, HX, HY, HZ, "inOut"); });
  if (!V) host.react(LASTL.start + 0.6, "love", { hold: 1.8 });
  if (FULLT < Infinity) { const pt = String(B.full).split("|").map((s) => s.trim()), el = h("div", "nf-full", stage, `<i><svg viewBox="0 0 24 24"><path d="M6.5 3.8v16.4L20.5 12z" fill="currentColor"/></svg></i><div><b>${esc(pt[0])}</b>${pt[1] ? `<em>${esc(pt[1])}</em>` : ""}</div>`); fade(el, FULLT, total + 9, 0.6); anim(el, [{ translate: "0 40px" }, { translate: "0 0" }], FULLT, 0.9, { ease: "out", fill: "forwards" }); }

  /* ================= what is drawn on the world: places, a line between two of them, the night so far ================= */
  const NAMES = { havana: "HAVANA", florida: "FLORIDA", cuba: "CUBA", caracas: "VENEZUELA", washington: "WASHINGTON", moscow: "MOSCOW", beijing: "BEIJING", tehran: "TEHRAN", brasilia: "BRAZIL", yard: "" };
  function pin(view, k, label, a, below) { const p = WD.project(view, PL[k][0], PL[k][1], view.near ? 0.02 : 0); if (!p.vis || a < 0.01 || p.x < -80 || p.x > W + 80) return; const c = cx; c.save(); c.globalAlpha = a; const R = V ? 12 : 10; c.strokeStyle = "rgba(255,214,160,.95)"; c.lineWidth = 3; c.beginPath(); c.arc(p.x, p.y, R * 1.9, 0, 7); c.stroke(); c.fillStyle = "#fff4e2"; c.beginPath(); c.arc(p.x, p.y, R * 0.7, 0, 7); c.fill(); if (label) { const z = V ? 46 : 40, up = below ? -1 : 1, len = V ? 74 : 64; c.beginPath(); c.moveTo(p.x, p.y - up * R * 1.9); c.lineTo(p.x, p.y - up * len); c.stroke(); fnt(c, z, "expanded", 800); c.textAlign = "center"; const w = c.measureText(label).width / 2 + 20, x = clamp(p.x, w, W - w); c.shadowColor = "rgba(0,0,0,.95)"; c.shadowBlur = 18; c.fillStyle = "#fff8ee"; for (let i = 0; i < 2; i++) c.fillText(label, x, below ? p.y + len + z * 0.86 : p.y - len - 14); } c.restore(); }
  function route(view, q, t, a) { const [A, Z] = q.m.line[0].split(">").map((s) => PL[s.trim()]); if (!A || !Z) return; const on = LIT.find((L) => L.q === q && L.line).on, p = sine((t - on + 0.6) / 2.2), N = 48, far = Math.hypot(A[0] - Z[0], A[1] - Z[1]) * 111, pts = []; for (let i = 0; i <= N; i++) { const u = i / N; pts.push(WD.project(view, lerp(A[0], Z[0], u), lerp(A[1], Z[1], u), 0.5 + Math.sin(Math.PI * u) * far * (q.m.cut ? 0.1 : 0.16))); } const l = q.lines[q.lines.length - 1], cutT = q.m.cut ? spokenIn(q, "stopped", l.end - 1) : 1e9, gone = sine((t - cutT + 0.1) / 1.4), c = cx; c.save(); c.lineCap = "round"; for (let i = 0; i < N; i++) { const u = (i + 0.5) / N; if (u > p) break; const al = a * (1 - gone * sm(Math.abs(u - 0.5), 0.5, 0.0) * 1 - gone * 0.55); if (al <= 0.01) continue; for (const [w, s] of [[16, "rgba(255,177,92,.22)"], [5, "rgba(255,236,208,1)"]]) { c.globalAlpha = Math.max(0, al); c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.moveTo(pts[i].x, pts[i].y); c.lineTo(pts[i + 1].x, pts[i + 1].y); c.stroke(); } } c.restore(); }
  const DOTS = (() => { const L = []; P.forEach((q) => { if (!q.i || q.chap !== P[q.i - 1].chap) L.push(q.i ? q.t : 0); }); return L; })();
  function thread(t) { if (V) return; const c = cx, y = 1040, x0 = 272, x1 = W - 84, X = (s) => lerp(x0, x1, clamp(s / total, 0, 1)); c.save(); c.lineWidth = 2; c.strokeStyle = "rgba(251,244,234,.2)"; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); c.strokeStyle = AMBER; c.lineWidth = 3; c.beginPath(); c.moveTo(x0, y); c.lineTo(X(t), y); c.stroke(); DOTS.forEach((s) => { const on = sm(t, s - 0.2, s + 0.8); c.fillStyle = `rgba(${lerp(120, 255, on)},${lerp(126, 205, on)},${lerp(132, 140, on)},1)`; c.beginPath(); c.arc(X(s), y, 4 + 1.5 * on, 0, 7); c.fill(); }); const G = c.createRadialGradient(X(t), y, 0, X(t), y, 26); G.addColorStop(0, "rgba(255,240,214,1)"); G.addColorStop(0.25, "rgba(255,196,120,.6)"); G.addColorStop(1, "rgba(255,177,92,0)"); c.fillStyle = G; c.fillRect(X(t) - 26, y - 26, 52, 52); c.restore(); }

  /* ================= every frame ================= */
  const wavesOf = (t) => { const L = []; let hit = 0; P.forEach((q) => { if (!q.m.waves) return; const n = q.m.waves, l = q.lines[0], a = spokenIn(q, "explosions", l.start) - 0.2, z = Math.min(q.t1 + 0.6, Math.max(l.end + 2.5, a + 3.4)), st = (z - a - 1.4) / n; for (let i = 0; i < n; i++) { const u = t - a - i * st; if (u < 0 || u > 3) continue; L.push({ la: YARD.la, lo: YARD.lo, r: 0.05 + 0.62 * u, a: 0.85 * (1 - sm(u, 0.3, 3)) }); hit = Math.max(hit, Math.exp(-u * 2.2)); } }); return { L: L.slice(-6), hit }; };
  function frame(t) {
    let k = P.length - 1; while (k > 0 && P[k].t > t) k--; const q = P[k], pv = k ? P[k - 1] : null, p = pv ? clamp((t - q.t) / q.d, 0, 1) : 1, view = WD.view(camAt(t)), g = Math.max(gOf(q, t), pv && p < 1 ? gOf(pv, t) : 0);
    /* a picture is there: the world behind it steps back */
    const pic = (z) => (z.kind === "pic" ? 1 : 0), back = lerp(pv ? pic(pv) : pic(q), pic(q), sine(p)), dawn = worldAt("dawn", t), wv = wavesOf(t);
    const say = (z) => (z.kind === "map" && z.m.quote.length && !V ? 1 : 0), sq = lerp(pv ? say(pv) : say(q), say(q), sine(p));
    const lit = LIT.reduce((a, L) => Math.max(a, L.line ? 0 : litAt(L, t)), 0);
    WD.render(t, view, { power: worldAt("power", t), cuba: lerp(0.35, 1, worldAt("power", t)), dawn, waves: wv.L, hit: { ...YARD, a: wv.hit * 1.1 }, dim: (1 - 0.42 * back - 0.14 * g) * (1 - 0.34 * lit) * sm(t, -0.6, 0.5), scrim: [0.25, 0.75, 1, sq * 0.8], exp: lerp(1.72, 1.12, dawn) });
    if (pv && p < 1 && pv.kind === "pic") pictureAt(view, pv, t, 1 - clamp(p / 0.62, 0, 1)); if (q.kind === "pic") pictureAt(view, q, t, pv ? clamp((p - 0.26) / 0.74, 0, 1) : 1);
    LIT.forEach((L) => { if (Math.abs(L.q.i - q.i) > 1) return; const u = litAt(L, t); if (u > 0.001) WD.picture(view, t, { slot: L.id, im: L.im, box: { x: L.x, y: L.y, w: L.im.width, h: L.im.height }, u, edge: 0.5, cell: LCELL, seed: 4 + (LIT.indexOf(L) % 3), a: 1 }); });
    cx.clearRect(0, 0, W, H); [pv && p < 1 ? pv : null, q].forEach((z) => { if (!z || z.kind !== "map") return; const a = z === q ? sine((t - z.t - (z.i ? 1.1 : DIVE * 0.75)) / 0.9) : 1 - sine(p / 0.5), m = z.m; if (m.line.length) { route(view, z, t, a); m.line[0].split(">").forEach((s, i) => { const n = s.trim(); pin(view, n, NAMES[n], a, i === 1 && !m.cut); }); } if (m.pin) { const n = CAM[z.cam].pin || (view.near ? "yard" : "havana"); pin(view, n, m.pin, a); } });
    P.forEach((z) => { if (!z.wl) return; const on = z === q ? sine((p - 0.7) / 0.3) : z === pv && p < 1 ? 1 - sine(p / 0.3) : 0, w = z.wp || 0; z.wl[0].style.opacity = on * (1 - sm(w, 0.55, 0.85)); z.wl[1].style.opacity = on * sm(w, 0.3, 0.6); z.wl.forEach((e) => (e.style.visibility = +e.style.opacity > 0.01 ? "visible" : "hidden")); });
    if (!V) { [pv, q].forEach((z) => { if (!z || !z.lab) return; const bx = boxOf(z, t); z.lab.style.left = Math.max(bx.x + 30, 262) + "px"; z.lab.style.top = bx.y + bx.h + 14 + "px"; }); idEl.style.opacity = 1 - g; }
    thread(t); shade.style.opacity = V ? 1 : (1 - back) * (1 - 0.9 * sq);
  }
  await K.ready(); await E.frame(); fits.forEach(([el, o]) => K.fit(el, o)); await E.frame(); fits.forEach(([, , f]) => f());
  /* key words: the room they need is kept free, the letters grow into it when they are spoken */
  EMS.forEach((e) => { e.push(e[0].getBoundingClientRect().width); e[0].style.fontStretch = "64%"; }); EMS.forEach((e) => e.push(e[0].getBoundingClientRect().width)); EMS.forEach(([sp, k, wide, thin]) => { const n = Math.max(1, [...sp.textContent].length), ls = Math.max(0, (wide - thin) / n), end = getComputedStyle(sp.parentNode.parentNode).getPropertyValue("--wd").trim() || "118%"; sp.style.width = wide + 1 + "px"; sp.style.whiteSpace = "nowrap"; set(sp, { fontStretch: "64%", letterSpacing: ls + "px" }, 0); anim(sp, [{ fontStretch: "64%", letterSpacing: ls + "px" }, { fontStretch: end, letterSpacing: "0px" }], k.s - 0.12, 0.7, { ease: "inOut", fill: "forwards" }); });
  hook(frame);
  K.finalize();
})().catch((e) => { window.__error = String(e && e.stack ? e.stack : e); console.error(e); });
