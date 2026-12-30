/* One window: a Mumbai house front at dusk, one warm light, a white balustrade, and far below a crowd of small phone lights.
   The whole film is one street of houses. The camera glides along it, and every clip or photo stands in the house like the light of a window, its edges
   melted into the wall. 16:9: picture on one side, words large against the evening sky on the other, sides change with the chapter. 9:16: the picture has
   the upper two thirds, the balustrade under it, the words below the balustrade, always in the same place. While a clip's own sound plays the words step
   away, the clip takes the middle (an upright clip in 9:16 opens to the whole screen), the balustrade sinks and the crowd's lights swell.

   HOUSE SCENES, drawn by the theme, no file needed; in the script's # IMAGES list a slot that starts with "House":
     60. House (state: lit)                        the balcony door behind the balustrade, light on, and the windows around it warm too
     60. House (state: window)                     only the balcony door is lit, every window around it dark
     60. House (state: high)                       the same house from further away: many floors, one warm window high up (somebody else's home, not the balcony)
     60. House (state: dark)                       nothing is lit; the crowd's lights are smaller
     60. House (state: glass)                      lit, with the tall clear sheets of glass in front
     60. House (state: dark glass)                 dark, behind glass
     60. House (state: lit) (then: dark @empty)    … and changes when the word "empty" is spoken (then: lit | window | dark | glass | dark glass)
     60. House (state: dark) (big: WHY?)           short words stand on the balustrade instead of the window ("/" breaks the line)
   (state: …) also works on a picture or clip: there it only turns the crowd's lights up or down. A state stays until the next one. Begins lit.
   Same slot on two lines that follow each other = one scene that goes on.
   PICTURES AND CLIPS: (tag: Bandra, Mumbai) small place name | (x: 0.5) (y: 0.35) the point that must stay in view | (fit: whole) nothing cut off (posters). */
(async () => {
  const { anim, set, hook, clamp, lerp } = E;
  const { B, T, total, h, esc, IMG } = K;
  const V = !!K.VERTICAL, W = V ? 1080 : 1920, H = V ? 1920 : 1080, CORAL = "#ff9a5a", INK = "#fff3e8", TAU = Math.PI * 2;
  const stage = K.$("#stage"); document.body.classList.add(V ? "ow-v" : "ow-h");
  const S01 = (p) => ((p = clamp(p, 0, 1)), p * p * (3 - 2 * p)), sm = (t, a, b) => S01((t - a) / (b - a || 1e-6)), sine = (p) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(p, 0, 1)), S5 = (p) => ((p = clamp(p, 0, 1)), p * p * p * (p * (p * 6 - 15) + 10));
  const hash = (i, k = 1) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  await Promise.all(["800 90px Baloo2", "700 90px Baloo2", "600 27px Baloo2"].map((f) => document.fonts.load(f, "Aa8“").catch(() => null)));
  const cv = h("canvas", "ow-cv qa-skip", stage); cv.width = W; cv.height = H; const c0 = cv.getContext("2d"), txt = h("div", "ow-txt", stage); let c = c0;
  const off = (w, hh) => { const e = document.createElement("canvas"); e.width = Math.max(1, Math.round(w)); e.height = Math.max(1, Math.round(hh)); return [e, e.getContext("2d")]; };
  /* the fixed lines of the world */
  const RAIL = V ? 1140 : 868, RH = V ? 92 : 94, MAXH = V ? 990 : 690, MIDY = V ? 635 : 446, MELT = V ? 100 : 100;

  /* ================= pictures and what their labels say ================= */
  const PIC = {}, META = {}, SLOT = {};
  await Promise.all(Object.keys(IMG).map((s) => new Promise((ok) => { const im = new Image(); im.onload = () => { PIC[s] = im; ok(); }; im.onerror = ok; im.src = IMG[s].src; })));
  (function walk(o, d) { if (!o || typeof o !== "object" || d > 7) return; if (Array.isArray(o)) return o.forEach((x) => walk(x, d + 1)); if (typeof o.id === "string" && o.slot != null) SLOT[o.id] = [].concat(o.slot).map(String); for (const k of Object.keys(o)) if (k !== "images" && o[k] && typeof o[k] === "object") walk(o[k], d + 1); })(B, 0);
  const metaOf = (s) => (META[s] ||= (() => {
    const l = String((B.images && B.images[s] && B.images[s].label) || ""), g = (k) => { const m = new RegExp(`\\(${k}: ([^)]+)\\)`).exec(l); return m ? m[1].trim() : ""; }, n = (k, d) => (g(k) === "" ? d : +g(k)), th = /^([\w ]+?)\s*@\s*(.+)$/.exec(g("then"));
    return { house: /^(?:scene \d+: *)?(?:house|line)\b/i.test(l), state: g("state"), then: th ? { v: th[1], at: th[2] } : g("then") ? { v: g("then"), at: "" } : null, big: g("big"), tag: g("tag"), whole: g("fit") === "whole", x: n("x", 0.5), y: n("y", 0.35) };
  })());
  const isClip = (s) => K.isClip(s) && !metaOf(s).house, lenOf = (s) => (isClip(s) ? IMG[s].clip.n / (IMG[s].clip.fps || 30) : Infinity);

  /* ================= the lines, word by word ================= */
  const strip = (w) => String(w).toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""), curly = (w) => String(w).replace(/^"/, "“").replace(/"([.,!?]*)$/, "”$1").replace(/'/g, "’");
  const TK = {}, tk = (l) => (TK[l.id] ||= l.tokens.flatMap((k) => { const w = k.w.split(/\s+/).filter(Boolean), n = w.reduce((a, x) => a + x.length + 1, 0); let a = 0; return w.map((x) => { const s = k.s + ((k.e - k.s) * a) / n; a += x.length + 1; return { w: x, s, e: k.s + ((k.e - k.s) * a) / n, em: k.em }; }); }));
  const LSND = {}; [B.hook, B.intro, B.workspace, B.prep, B.board, ...B.sections.map((s) => [s.title, ...(s.lines || [])]), B.takeaways, B.recap, B.outro].forEach((g) => (Array.isArray(g) ? g : []).forEach((l) => { if (l && l.sounds) LSND[l.id] = l.sounds; }));
  const said = (q, s) => { const w = strip(s.split(/\s+/)[0]); for (const l of q.lines) { const k = tk(l).filter((x) => strip(x.w) === w || (w.length > 3 && strip(x.w).startsWith(w))).pop(); if (k) return k; } return null; };

  /* ================= the story as pages; kind: pic | house | big | name | end ================= */
  const P = []; let prevEnd = -1, side = -1, chap = 0, sideOf = -1;
  const turn = () => { if (V) return 0; if (sideOf !== chap) { side = -side; sideOf = chap; } return side; }; // where the picture stands, 1 = right
  const page = (o) => { P.push({ chap, side: 0, m: o.slot ? metaOf(o.slot) : {}, ...o }); return P[P.length - 1]; };
  function story(l) {
    const ss = (SLOT[l.id] || K.lineSlots(l.id).map(String)).filter((s) => PIC[s] || metaOf(s).house), last = P[P.length - 1], s = ss[0], m = s ? metaOf(s) : {};
    if (last && last.kind !== "name" && last.kind !== "end" && (s ? last.slot === s : last.chap === chap && !last.clip0)) last.lines.push(l);
    else { const kind = !s || m.house ? (m.big ? "big" : "house") : "pic"; page({ kind, slot: s, side: kind === "big" ? 0 : turn(), clip0: kind === "pic" && isClip(s), lines: [l], pref: Math.max(prevEnd + 0.08, l.start - 1.05), lo: prevEnd - 0.05, hi: l.start + 0.1 }); }
    prevEnd = l.end;
  }
  const HK = T("hook"), OU = T("outro"), [IT, WS, PR, BD, RC] = ["intro", "workspace", "prep", "board", "recap"].map((k) => (V ? null : T(k)));
  HK.lines.forEach(story);
  if (IT) { const l = IT.lines[0]; chap++; page({ kind: "name", lines: [l], pref: Math.max(prevEnd + 0.05, l.start - 1.7), lo: prevEnd, hi: l.start - 0.4 }); prevEnd = l.end; IT.lines.slice(1).forEach(story); }
  if (WS || PR) { chap++; [WS, PR].forEach((b) => b && b.lines.forEach(story)); } if (BD) { chap++; BD.lines.forEach(story); }
  B.sections.forEach((s, i) => { const b = T(`sec-${i}`); if (!b) return; chap++; b.lines.forEach(story); });
  if (RC) { chap++; RC.lines.forEach(story); } chap++;
  const LASTL = OU.lines[OU.lines.length - 1];
  OU.lines.forEach((l) => { const last = P[P.length - 1]; if (!V && tk(l).some((k) => /^subscri/.test(strip(k.w)))) { page({ kind: "end", lines: [l], pref: Math.max(prevEnd + 0.05, l.start - 1), lo: prevEnd, hi: l.start - 0.2 }); prevEnd = l.end; } else if (last.kind === "end") { last.lines.push(l); prevEnd = l.end; } else story(l); });

  /* one way of changing the picture: the camera glides on to the next house. q.d seconds; the old one leaves the screen after q.out of them */
  const GLIDE = V ? 1.6 : 1.8; P.forEach((q, i) => { q.d = i ? GLIDE : 0.001; q.in = i ? 0.12 * GLIDE : 0; q.out = i ? 0.86 * GLIDE : 0; });
  /* every change has a time it likes and a little room, so that no clip is ever held on its last frame */
  const b = P.map((q, i) => (i ? clamp(q.pref, q.lo, Math.max(q.lo, q.hi)) : -2)), show = (i) => (i < P.length - 1 ? b[i + 1] + P[i + 1].out : total) - (i ? b[i] + P[i].in : 0), lim = (i, x) => clamp(x, P[i].lo, Math.max(P[i].lo, P[i].hi));
  for (let n = 0; n < 900; n++) for (let i = 0; i < P.length - 1; i++) { const q = P[i], clip = q.kind === "pic" && isClip(q.slot), over = clip ? show(i) - lenOf(q.slot) - 0.02 : 0, under = (clip ? Math.min(4.05, lenOf(q.slot)) : 2) - show(i); if (over > 0.001) { const x = i ? lim(i, b[i] + over * 0.7) : b[0], d = x - b[i]; b[i] = x; b[i + 1] = lim(i + 1, b[i + 1] - Math.max(0, over - d) - over * 0.15); } else if (under > 0.001 && i) { b[i] = lim(i, b[i] - under * 0.5); b[i + 1] = lim(i + 1, b[i + 1] + under * 0.5); } }
  P.forEach((q, i) => { q.i = i; q.t = i ? b[i] : -9; q.t1 = i < P.length - 1 ? b[i + 1] : total + 9; q.clip = q.kind === "pic" && isClip(q.slot); if (q.kind === "pic" && !q.clip && PIC[q.slot] && PIC[q.slot].width < 700) q.m.whole = true; }); // a small photo is shown whole and never blown up
  const ENDQ = (q) => Math.min(q.t1, total);
  P.forEach((q, i) => { const n = P[i + 1]; if (q.clip) K.useClip(q.slot, i ? q.t + q.in : 0, Math.min(total + 1, q.t1 + (n ? n.out : 0)), true);
    q.gw = []; q.lines.forEach((l, j) => { const nx = q.lines[j + 1], z = nx ? nx.start - 1.35 : q.t1 - 0.3, a = l.end + 0.1; if ((LSND[l.id] || []).length && (nx ? nx.start : q.t1) - l.end > 1.15) q.gw.push([a, z]); }); });
  /** how much a clip's own sound has the screen, 0..1 */
  const gOf = (q, t) => q.gw.reduce((g, [a, z]) => Math.max(g, sine((t - a) / 1.35) * (1 - sine((t - z) / 1.2))), 0);
  window.__pages = P.map((q, i) => ({ kind: q.kind, slot: q.slot, side: q.side, t: +q.t.toFixed(2), show: +show(i).toFixed(2), len: q.slot ? +lenOf(q.slot).toFixed(2) : null, gw: q.gw.map((x) => +x[0].toFixed(1)) }));

  /* ================= the light in the window ================= */
  const val = (s) => ({ L: /dark/.test(s) ? 0 : 1, G: /glass/.test(s) ? 1 : 0, N: /dark|window|high/.test(s) ? 0 : 1, H: /high/.test(s) ? 1 : 0 }); let now = { L: 1, G: 0, N: 1, H: 0 };
  const came = ((window.WOW && WOW.marks) || []).filter((w) => w.name === "windows"); // after a "windows" moment the light stays on, until a label says otherwise
  P.forEach((q) => { const m = q.m; q.s0 = m.state ? (now = val(m.state)) : now; now = { ...now, H: 0 }; q.s1 = null; const w = came.find((x) => x.hit > q.t && x.hit <= q.t1); if (w && !m.then) { q.s1 = now = { L: 1, G: now.G, N: 0, H: 0 }; q.ts = w.hit; } if (m.then) { const k = m.then.at ? said(q, m.then.at) : null; q.s1 = now = val(m.then.v); q.ts = k ? k.s + 0.12 : q.lines[q.lines.length - 1].start; if (q.kind === "house" && q.s1.L !== q.s0.L) E.cue(q.ts, "wow:lamp:0.60", q.s1.L ? 0.8 : 0.6); } });
  const LG = (q, k, t) => (q.s1 ? lerp(q.s0[k], q.s1[k], sm(t, q.ts, q.ts + (k === "L" ? (q.s1.L ? 0.9 : 1.3) : 1.6))) : q.s0[k]);

  /* ================= where things stand ================= */
  const DIST = V ? 1500 : 2060, pageAt = (t) => { let k = P.length - 1; while (k > 0 && P[k].t > t) k--; return k; };
  const camAt = (t) => { const k = pageAt(t); return DIST * (k ? k - 1 + S5((t - P[k].t) / P[k].d) : 0) + (V ? 5 : 8) * Math.sin(t * 0.31); };
  function boxOf(q, t) {
    const g = gOf(q, t);
    if (q.kind === "house") { const w = V ? 540 : 480, hh = V ? 740 : 560; return { cx: V ? W / 2 : q.side < 0 ? 400 + w / 2 : W - 400 - w / 2, cy: RAIL - hh / 2, w, h: hh, k: 1, g }; }
    const im = PIC[q.slot], ar = im.width / im.height; let w, hh;
    if (V) { w = q.m.whole ? Math.min(1040, im.width * 1.8) : 1160; hh = q.m.whole ? Math.min(w / ar, MAXH) : ar < 1.02 ? MAXH : clamp(w / ar, 800, MAXH); if (q.m.whole) w = Math.min(w, hh * ar); q.tall = q.clip && ar < 0.72; return { cx: W / 2, cy: RAIL - 10 - hh / 2 - (q.tall || hh > 900 ? 0 : 50) + (q.tall ? 0 : 40 * g), w, h: hh, k: 1, g }; }
    if (ar >= 1.05) { w = q.m.whole ? Math.min(1150, im.width * 1.8) : 1150; hh = w / ar; if (hh > MAXH) { hh = MAXH; w = q.m.whole ? hh * ar : Math.max(hh * ar, 900); } } else { hh = q.m.whole ? Math.min(MAXH, im.height * 1.8) : MAXH; w = q.m.whole ? hh * ar : clamp(hh * ar, 560, 820); }
    const k = 1 + g * clamp(Math.min(1540 / w, 850 / hh) - 1, 0, 0.34), x0 = q.side < 0 ? 40 + w / 2 : W - 40 - w / 2; return { cx: lerp(x0, W / 2, g), cy: lerp(MIDY, 466, g), w, h: hh, k, g };
  }

  /* ================= painted once: sky, houses far away, palms, balustrade, crowd, light ================= */
  const [SKY, s0] = off(4, H); { const G = s0.createLinearGradient(0, 0, 0, RAIL + 60); [[0, "#160d2a"], [0.34, "#251444"], [0.68, "#432052"], [0.9, "#64304f"], [1, "#6d3550"]].forEach(([p, k]) => G.addColorStop(p, k)); s0.fillStyle = G; s0.fillRect(0, 0, 4, H); }
  const [CLOUD, cg] = off(900, 260); for (let i = 0; i < 26; i++) { const x = 150 + 600 * hash(i, 2), y = 90 + 80 * hash(i, 3), r = 50 + 90 * hash(i, 4), G = cg.createRadialGradient(x, y, 0, x, y, r); G.addColorStop(0, "rgba(170,100,140,.10)"); G.addColorStop(1, "rgba(170,100,140,0)"); cg.fillStyle = G; cg.save(); cg.translate(0, y * 0.45); cg.scale(1, 0.55); cg.fillRect(x - r, y - r, r * 2, r * 2); cg.restore(); }
  const FW = 2600, [FAR, fg] = off(FW, 420); { let x = 0, i = 0; while (x < FW - 60) { const w = Math.min(FW - x, 90 + 190 * hash(i, 1)), hh = 90 + 230 * hash(i, 2) ** 1.4; const G = fg.createLinearGradient(0, 420 - hh, 0, 420); G.addColorStop(0, "#2d1738"); G.addColorStop(1, "#3a1d42"); fg.fillStyle = G; fg.fillRect(x, 420 - hh, w + 1, hh); if (hash(i, 3) > 0.55) fg.fillRect(x + w * 0.3, 420 - hh - 22, w * 0.25, 24); for (let yy = 420 - hh + 22; yy < 400; yy += 34) for (let xx = x + 16; xx < x + w - 22; xx += 30) { const r = hash(xx * 0.71 + yy, 7); fg.fillStyle = r > 0.86 ? "rgba(255,160,100,.34)" : "rgba(18,9,28,.35)"; fg.fillRect(xx, yy, 12, 16); } x += w + (hash(i, 5) > 0.7 ? 40 : 0); i++; } }
  /** one palm, dark against the sky; drawn in parts so that its crown can move */
  const [PALM, pg] = off(520, 420); { pg.translate(260, 210); pg.fillStyle = "#1b0f27"; for (let i = 0; i < 13; i++) { const a = -Math.PI * (0.02 + 0.96 * (i / 12)) + 0.1 * (hash(i, 4) - 0.5), L = 175 + 55 * hash(i, 5), dx = Math.cos(a) * L, dy = Math.sin(a) * L * 0.62, drop = 60 + 60 * Math.abs(Math.cos(a)); for (let k = 0; k < 26; k++) { const u = k / 25, x = dx * u, y = dy * u * (1.6 - 0.6 * u) + drop * u * u, n = Math.atan2(dy * 0.7 + 2 * drop * u, dx), l = 46 * Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.12)); for (const s of [-1, 1]) { pg.beginPath(); pg.moveTo(x, y); pg.quadraticCurveTo(x + Math.cos(n + s * 0.9) * l * 0.6, y + Math.sin(n + s * 0.9) * l * 0.6 + 4, x + Math.cos(n + s * 0.75) * l, y + Math.sin(n + s * 0.75) * l + 12); pg.lineTo(x + Math.cos(n) * 9, y + Math.sin(n) * 9); pg.fill(); } } } pg.beginPath(); pg.arc(0, 4, 13, 0, TAU); pg.fill(); }
  function palm(x, y, s, t, k) { const sw = 0.028 * Math.sin(t * 0.62 + k) + 0.012 * Math.sin(t * 1.43 + 2 * k), hh = 470 * s; c.save(); c.translate(x, y); c.strokeStyle = "#1b0f27"; c.lineCap = "round"; for (let i = 0; i < 12; i++) { const u = i / 12, v = (i + 1) / 12, f = (w) => [(26 * w * w + sw * 260 * w * w) * s, -hh * w]; c.lineWidth = lerp(17, 9, u) * s; c.beginPath(); c.moveTo(...f(u)); c.lineTo(...f(v)); c.stroke(); } c.translate((26 + sw * 260) * s, -hh); c.rotate(sw * 1.6); c.scale(s, s); c.drawImage(PALM, -260, -210); c.restore(); }
  /* the white balustrade: one period, repeated; and the same thing smeared, for when it passes quickly */
  const BP = V ? 54 : 48, [RAILC, rg] = off(BP * 40, RH), [SMEAR, zg] = off(4, RH); { const top = 20, base = 14, mid = RH - top - base, col = (g) => { const G = g.createLinearGradient(0, 0, 0, RH); G.addColorStop(0, "#efe0e2"); G.addColorStop(0.2, "#cdb7c6"); G.addColorStop(1, "#8e7796"); return G; }; rg.fillStyle = "rgba(20,11,31,.55)"; rg.fillRect(0, top, BP * 40, mid); rg.fillStyle = col(rg); for (let i = 0; i < 40; i++) { const x = (i + 0.5) * BP; rg.beginPath(); const w = [[0, 9], [0.1, 9], [0.16, 5], [0.34, 6.5], [0.62, 12], [0.8, 8.5], [0.88, 5.5], [0.93, 10], [1, 10]]; w.forEach(([u, r], k) => (k ? rg.lineTo(x + r, top + mid * u) : rg.moveTo(x + r, top))); [...w].reverse().forEach(([u, r]) => rg.lineTo(x - r, top + mid * u)); rg.fill(); const S = rg.createLinearGradient(x - 12, 0, x + 12, 0); S.addColorStop(0, "rgba(30,16,46,0)"); S.addColorStop(1, "rgba(30,16,46,.5)"); rg.save(); rg.clip(); rg.fillStyle = S; rg.fillRect(x - 14, top, 28, mid); rg.restore(); rg.fillStyle = col(rg); }
    for (const [g, w] of [[rg, BP * 40], [zg, 4]]) { if (g === zg) { g.fillStyle = "#6f5b78"; g.fillRect(0, top, 4, mid); } g.fillStyle = "#f3e6e6"; g.fillRect(0, 0, w, top - 6); g.fillStyle = "#a78fa9"; g.fillRect(0, top - 6, w, 6); g.fillStyle = "#b9a2b6"; g.fillRect(0, RH - base, w, base); g.fillStyle = "#6a5575"; g.fillRect(0, RH - 4, w, 4); } }
  const [GLOW, gg] = off(256, 256); { const G = gg.createRadialGradient(128, 128, 0, 128, 128, 128); for (let i = 0; i <= 10; i++) { const u = i / 10; G.addColorStop(u, `rgba(255,146,84,${((1 - u) ** 2 * (0.55 + 0.45 * (1 - u))).toFixed(4)})`); } gg.fillStyle = G; gg.fillRect(0, 0, 256, 256); }
  const [DOT, dg] = off(64, 64); { const G = dg.createRadialGradient(32, 32, 0, 32, 32, 32); [[0, "rgba(255,248,238,1)"], [0.1, "rgba(255,238,220,.95)"], [0.19, "rgba(255,190,140,.42)"], [0.42, "rgba(255,150,92,.12)"], [1, "rgba(255,146,84,0)"]].forEach(([p, k]) => G.addColorStop(p, k)); dg.fillStyle = G; dg.fillRect(0, 0, 64, 64); }
  /* the crowd: rows of heads and raised hands with phones; [row] = its picture and where its phones are */
  const CW = 2400, ROWS = (V ? [[1690, 0.86, "#241433"], [1748, 1.02, "#1d1029"], [1816, 1.2, "#170c21"], [1896, 1.42, "#110818"]] : [[1000, 0.72, "#241433"], [1034, 0.86, "#1c0f28"], [1074, 1.02, "#130a1c"]]).map(([y, s, col], j) => { const [e, g] = off(CW, 330), L = []; g.fillStyle = g.strokeStyle = col; g.lineCap = "round"; const n = Math.floor(CW / (62 * s)); for (let i = 0; i < n; i++) { const x = ((i + 0.5) * CW) / n + 16 * (hash(i, 50 + j) - 0.5), y0 = 190 + 18 * hash(i, 60 + j), r = (17 + 4 * hash(i, 70 + j)) * s; for (const X of [x - CW, x, x + CW]) { g.beginPath(); g.ellipse(X, y0, r * 0.86, r, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(X, y0 + r * 2.5, r * 1.75, r * 1.7, 0, 0, TAU); g.fill(); } if (hash(i, 80 + j) > 0.5) { const d = hash(i, 90 + j) > 0.5 ? 1 : -1, hx = x + d * r * (1.1 + 0.8 * hash(i, 95 + j)), hy = y0 - r * (1.9 + 1.7 * hash(i, 99 + j)); for (const o of [-CW, 0, CW]) { g.lineWidth = r * 0.62; g.beginPath(); g.moveTo(x + o + d * r * 1.3, y0 + r * 1.9); g.quadraticCurveTo(x + o + d * r * 2, y0, hx + o, hy + r * 0.4); g.stroke(); g.save(); g.translate(hx + o, hy); g.rotate(0.24 * (hash(i, 3 + j) - 0.5)); g.fillRect(-r * 0.36, -r * 0.62, r * 0.72, r * 1.24); g.restore(); } L.push([hx, hy, s, hash(i, 120 + j), hash(i, 130 + j)]); } } g.fillRect(0, 250, CW, 80); return { e, y, s, L, j }; });

  /* ================= the parts of a frame ================= */
  function sky(t, cam) {
    c.drawImage(SKY, 0, 0, 4, H, 0, 0, W, H); for (let i = 0; i < 4; i++) { const s = 1.5 + 0.5 * i, w = 900 * s, x = ((((i * 1130 - cam * 0.05 - t * (5 + 2 * i)) % (W + w)) + W + w) % (W + w)) - w; c.drawImage(CLOUD, x, (V ? 260 : 60) + (V ? 170 : 110) * i, w, 260 * s); }
    const y = RAIL - 420 + 40, x0 = -((((cam * 0.28) % FW) + FW) % FW); for (let x = x0; x < W; x += FW) c.drawImage(FAR, x, y);
    { const PD = V ? 1150 : 1240, o = cam * 0.55; for (let i = Math.floor((o - 400) / PD); i * PD < o + W + 400; i++) { palm(i * PD - o + 620 + 200 * hash(i, 61), RAIL + 20, 0.72 + 0.34 * hash(i, 62), t, i); palm(i * PD - o + 790 + 160 * hash(i, 63), RAIL + 30, 0.56 + 0.2 * hash(i, 64), t, i + 0.7); } }
  }
  /** a house front from x0 to x1: dark wall, a slab above, its own soft edges; lamp = how much light falls on it from the middle */
  function wall(x0, x1, cx, cy, rx, ry, lamp) {
    const w = x1 - x0, top = V ? 118 : 60, G = c.createLinearGradient(0, 0, 0, RAIL); G.addColorStop(0, "#1a1029"); G.addColorStop(0.5, "#221534"); G.addColorStop(1, "#2a1a3b"); c.fillStyle = G; c.fillRect(x0, 0, w, RAIL + 10);
    c.fillStyle = "rgba(255,225,235,.05)"; c.fillRect(x0, 0, 20, RAIL); c.fillRect(x1 - 20, 0, 20, RAIL); c.fillStyle = "rgba(10,4,18,.35)"; c.fillRect(x0 + 20, 0, 5, RAIL); c.fillRect(x1 - 25, 0, 5, RAIL);
    c.fillStyle = "#32203f"; c.fillRect(x0 - 26, top - 26, w + 52, 15); c.fillStyle = "#170d23"; c.fillRect(x0 - 26, top - 11, w + 52, 7);
    if (lamp > 0.01) { c.save(); c.beginPath(); c.rect(x0, 0, w, RAIL + 10); c.clip(); c.globalCompositeOperation = "lighter"; c.globalAlpha = lamp; c.drawImage(GLOW, cx - rx, cy - ry, rx * 2, ry * 2); c.restore(); }
  }
  /** the window itself: cx, its foot, size, light 0..1, glass 0..1 */
  function win(cx, y1, w, hh, L, G0, t, seed = 0) {
    const x = cx - w / 2, y = y1 - hh, f = 16, dark = c.createLinearGradient(0, y, 0, y1); c.save();
    if (L > 0.01) { c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.62 * L; const r = Math.max(w, hh) * 1.5; c.drawImage(GLOW, cx - r, y + hh * 0.5 - r * 0.92, r * 2, r * 1.84); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; }
    c.fillStyle = "#3b2849"; c.fillRect(x - f - 8, y - f, w + 2 * f + 16, hh + f); c.fillStyle = "#4b3458"; c.fillRect(x - f - 26, y - f - 20, w + 2 * f + 52, 20);
    dark.addColorStop(0, "#1a1230"); dark.addColorStop(0.7, "#2b1c44"); dark.addColorStop(1, "#38224a"); c.fillStyle = dark; c.fillRect(x, y, w, hh); c.beginPath(); c.rect(x, y, w, hh); c.clip();
    if (L < 0.99) for (let i = 0; i < 26; i++) { const u = hash(i, 240 + seed), s = (12 + 16 * hash(i, 141)) * (0.85 + 0.15 * Math.sin(t * 1.3 + i)); c.globalAlpha = 0.5 * (1 - L); c.drawImage(DOT, x + u * w + 10 * Math.sin(t * 0.5 + i) - s, y1 - hh * 0.06 - hh * 0.34 * hash(i, 142) ** 1.5 - s, 2 * s, 2 * s); }
    if (L > 0.01) { c.globalAlpha = L; const R = c.createRadialGradient(cx, y + hh * 0.6, 0, cx, y + hh * 0.6, Math.hypot(w, hh) * 0.62); [[0, "#ffe6c8"], [0.3, "#ffc08a"], [0.62, "#ff9a5a"], [1, "#b34d3c"]].forEach(([p, k]) => R.addColorStop(p, k)); c.fillStyle = R; c.fillRect(x, y, w, hh); }
    /* two curtains, held to the sides, moving a little */
    c.globalAlpha = 1; for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const u = i / 9, bw = w * 0.036, air = Math.sin(t * 0.55 + s + u * 2.2) * 0.02 + Math.sin(t * 0.93 + u * 4) * 0.008, X = (v) => cx + s * (w / 2 - (i + 0.5) * bw * (1 - 0.35 * Math.sin(Math.PI * v) ** 2) - air * w * v * v * (0.4 + u)); c.beginPath(); for (let k = 0; k <= 10; k++) c.lineTo(X(k / 10) - bw * 0.62, y + hh * (k / 10)); for (let k = 10; k >= 0; k--) c.lineTo(X(k / 10) + bw * 0.62, y + hh * (k / 10)); c.closePath(); const m = i % 2 ? 1 : 0.62; c.fillStyle = `rgba(${Math.round(lerp(38, 214, L * m))},${Math.round(lerp(25, 104, L * m))},${Math.round(lerp(56, 72, L * m))},${lerp(0.75, 0.6, L)})`; c.fill(); }
    c.fillStyle = L > 0.5 ? "#4a2336" : "#241736"; c.fillStyle = `rgb(${Math.round(lerp(43, 84, L))},${Math.round(lerp(29, 40, L))},${Math.round(lerp(60, 54, L))})`; c.fillRect(cx - 6, y, 12, hh); c.fillRect(x, y + hh * 0.2, w, 10); for (const s of [-1, 1]) c.fillRect(cx + s * w * 0.25 - 3, y, 6, hh * 0.2); c.restore();
    if (G0 > 0.01) { const gx = cx - w / 2 - 74, gw = w + 148, gy = y - 34 + (1 - G0) * 0, gh = y1 - gy, o = (1 - S01(G0)) * (gw + 220); c.save(); c.beginPath(); c.rect(gx - 30, gy - 10, gw + 60, gh + 20); c.clip(); c.translate(o, 0); c.globalAlpha = 1; c.fillStyle = "rgba(196,214,255,.085)"; c.fillRect(gx, gy, gw, gh); c.fillStyle = "rgba(236,240,255,.5)"; for (const k of [0, 1 / 3, 2 / 3, 1]) c.fillRect(gx + gw * k - 1.5, gy, 3, gh); c.fillRect(gx, gy, gw, 3); c.beginPath(); c.rect(gx, gy, gw, gh); c.clip(); for (const [p, ww, a] of [[0.12, 90, 0.1], [0.2, 26, 0.12], [0.76, 130, 0.08]]) { const X = gx + gw * p + 26 * Math.sin(t * 0.33 + p * 9); c.fillStyle = `rgba(240,240,255,${a})`; c.beginPath(); c.moveTo(X + gh * 0.32, gy); c.lineTo(X + gh * 0.32 + ww, gy); c.lineTo(X + ww, gy + gh); c.lineTo(X, gy + gh); c.fill(); } c.restore(); }
  }
  /** the other windows of the same house: x from the balcony, foot, size; the ones marked 1 never light up (one stands behind the channel's name; the one right above the balcony says nothing about who lives there) */
  const NEAR = V ? [[-430, RAIL - 130, 210, 430], [430, RAIL - 130, 210, 430], [0, 296, 300, 380, 1], [430, 296, 210, 380], [-430, 296, 210, 380, 1]] : [[-1, RAIL - 110, 190, 330], [0, 214, 250, 290, 1], [-1, 214, 190, 290]];
  function near(q, x, t) {
    NEAR.forEach(([dx, y1, w, hh, never], i) => {
      const o = q.side || 1, X = x + (V ? dx : dx < 0 ? o * 430 : dx > 0 ? -o * 400 : 0), un = !V && (o < 0 ? dx < 0 : dx > 0) && y1 < 300, v = !never && !un ? clamp(q.s1 && q.s1.N !== q.s0.N ? lerp(q.s0.N, q.s1.N, sm(t, q.ts + 0.25 + 0.22 * i, q.ts + 0.75 + 0.22 * i)) : q.s0.N, 0, 1) * (0.62 + 0.3 * hash(i, 31 + q.i)) : 0, y = y1 - hh, l = X - w / 2;
      c.fillStyle = "#33213f"; c.fillRect(l - 15, y - 14, w + 30, hh + 14); c.fillStyle = "#412c4d"; c.fillRect(l - 28, y1, w + 56, 13); const D = c.createLinearGradient(0, y, 0, y1); D.addColorStop(0, "#160e28"); D.addColorStop(1, "#271938"); c.fillStyle = D; c.fillRect(l, y, w, hh);
      if (v > 0.01) { c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.34 * v; const r = Math.max(w, hh) * 1.1; c.drawImage(GLOW, X - r, (y + y1) / 2 - r, 2 * r, 2 * r); c.restore(); c.globalAlpha = v; const R = c.createLinearGradient(0, y, 0, y1); R.addColorStop(0, "#c4553f"); R.addColorStop(0.55, "#f08a55"); R.addColorStop(1, "#ffb27a"); c.fillStyle = R; c.fillRect(l, y, w, hh); c.fillStyle = "rgba(94,34,52,.42)"; for (const s of [-1, 1]) for (let k = 0; k < 4; k++) c.fillRect(X + s * (w / 2 - (k + 0.5) * w * 0.05 - 2 * Math.sin(t * 0.6 + i + k)) - (k % 2 ? 3 : 5), y, k % 2 ? 6 : 10, hh); c.globalAlpha = 1; }
      c.fillStyle = "#2b1a38"; c.fillRect(X - 4, y, 8, hh); c.fillRect(l, y + hh * 0.3, w, 7);
    });
  }
  /** the house from further away: floors of dark windows, one warm one high up */
  function high(q, x, t) {
    const cw = V ? 226 : 178, ch = V ? 206 : 162, w = cw * 0.44, hh = ch * 0.6, at = V ? 1 : q.side < 0 ? 1 : -1, p = 1 + 0.035 * clamp((t - q.t) / 7, 0, 1), wx = x + at * cw, wy = RAIL - (V ? 4.55 : 4.35) * ch + hh / 2; c.save(); c.beginPath(); c.rect(x - 1300, 0, 2600, RAIL + 8); c.clip(); c.translate(wx, wy); c.scale(p, p); c.translate(-wx, -wy);
    for (let j = 0; j < 7; j++) { const y = RAIL - (j + 0.55) * ch; c.fillStyle = "#32203f"; c.fillRect(x - (V ? 3 : 2.75) * cw, y + hh + ch * 0.16, cw * (V ? 6 : 5.5), 9); for (let i = -2; i <= 2; i++) { const X = x + i * cw, on = i === at && j === 4; if (on) { c.save(); c.globalCompositeOperation = "lighter"; const r = 330 + 8 * Math.sin(t * 0.8); c.globalAlpha = 0.8; c.drawImage(GLOW, X - r, y + hh / 2 - r, 2 * r, 2 * r); c.restore(); }
      c.fillStyle = "#3b2849"; c.fillRect(X - w / 2 - 9, y - 9, w + 18, hh + 9); c.fillStyle = "#46304f"; c.fillRect(X - w / 2 - 17, y + hh, w + 34, 9); const D = c.createLinearGradient(0, y, 0, y + hh); if (on) [[0, "#ff9a5a"], [0.55, "#ffc790"], [1, "#ffe0ba"]].forEach(([u, k]) => D.addColorStop(u, k)); else { D.addColorStop(0, "#160e28"); D.addColorStop(1, "#291b3c"); } c.fillStyle = D; c.fillRect(X - w / 2, y, w, hh);
      if (on) { c.fillStyle = "rgba(176,78,58,.5)"; for (const s of [-1, 1]) for (let k = 0; k < 4; k++) c.fillRect(X + s * (w / 2 - (k + 0.5) * w * 0.055 - 1.5 * Math.sin(t * 0.6 + k)) - 3, y, k % 2 ? 4 : 6, hh); } c.fillStyle = "#2b1a38"; c.fillRect(X - 3, y, 6, hh); c.fillRect(X - w / 2, y + hh * 0.3, w, 5); } }
    c.restore();
  }
  const frameOf = (q, t) => (q.clip && K.clipFrame(q.slot, t)) || PIC[q.slot], TMP = {};
  /** the picture of a page at time t, its edges melted, on a canvas of its own */
  function made(q, t, id) {
    const bx = boxOf(q, t), im = frameOf(q, t), iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, z = q.clip || q.m.whole ? 1 : 1.015 + (V ? 0.1 : 0.075) * clamp((t - q.t) / Math.max(7, ENDQ(q) - q.t + 1.5), 0, 1); let w = Math.round(bx.w), hh = Math.round(bx.h), y0 = bx.cy - hh / 2, g, e, a = MELT, z1 = MELT;
    const get = (ww, h2) => { e = TMP[id]; if (!e || e[0].width !== ww || e[0].height !== h2) e = TMP[id] = off(ww, h2); g = e[1]; g.globalCompositeOperation = "copy"; g.imageSmoothingQuality = "high"; };
    if (q.tall) { const full = w / (iw / ih), t0 = lerp(bx.cy - hh / 2, -40, bx.g), b0 = lerp(bx.cy + hh / 2, H + 60, bx.g); get(w, H + 100); const oy = lerp(clamp(t0 + hh / 2 - full * q.m.y, t0 + hh - full, t0), (H - full) / 2, bx.g); g.drawImage(im, 0, 0, iw, ih, 0, oy + 40, w, full); y0 = -40; a = t0 + 40; z1 = b0 + 40; g.globalCompositeOperation = "destination-in"; const M = g.createLinearGradient(0, a, 0, z1), n = z1 - a; for (let i = 0; i <= 8; i++) { const u = i / 8; M.addColorStop((u * MELT) / n, `rgba(0,0,0,${S01(u)})`); M.addColorStop(1 - (u * MELT) / n, `rgba(0,0,0,${S01(u)})`); } g.fillStyle = M; g.fillRect(0, 0, w, H + 100); hh = H + 100; }
    else { const s = Math.max(w / iw, hh / ih) * z, cw = w / s, ch = hh / s; get(w, hh); g.drawImage(im, (iw - cw) * q.m.x, (ih - ch) * q.m.y, cw, ch, 0, 0, w, hh); g.globalCompositeOperation = "destination-in"; const M = g.createLinearGradient(0, 0, 0, hh), E1 = q.m.whole ? 34 : MELT; for (let i = 0; i <= 8; i++) { const u = i / 8; M.addColorStop((u * E1) / hh, `rgba(0,0,0,${S01(u)})`); M.addColorStop(1 - (u * E1) / hh, `rgba(0,0,0,${S01(u)})`); } g.fillStyle = M; g.fillRect(0, 0, w, hh); }
    { const E2 = V && w > W ? 40 : q.m.whole ? 34 : MELT, M = g.createLinearGradient(0, 0, w, 0); for (let i = 0; i <= 8; i++) { const u = i / 8; M.addColorStop((u * E2) / w, `rgba(0,0,0,${S01(u)})`); M.addColorStop(1 - (u * E2) / w, `rgba(0,0,0,${S01(u)})`); } g.fillStyle = M; g.fillRect(0, 0, w, hh); }
    return { e: e[0], bx, w, h: hh, y0 };
  }
  /** one house of the street, dx = how far the camera still is from it */
  function house(q, m, dx, t) {
    if (Math.abs(dx) > W * 1.9) return;
    if (q.kind === "pic") { const bx = m.bx, w = bx.w * bx.k, x = bx.cx + dx, pad = V ? 40 : 70; wall(q.side < 0 ? x - w / 2 - 500 : x - w / 2 - pad, q.side > 0 ? x + w / 2 + 500 : x + w / 2 + pad, x, bx.cy, w * 0.95, bx.h * 1.05, 0.5 + 0.2 * bx.g); if (q.tall) c.drawImage(m.e, x - m.w / 2, m.y0); else c.drawImage(m.e, x - w / 2, bx.cy - (bx.h * bx.k) / 2, w, bx.h * bx.k); }
    else if (q.kind === "house") { const bx = boxOf(q, t), x = bx.cx + dx, L = LG(q, "L", t), G = LG(q, "G", t); wall(x - (V ? 620 : q.side < 0 ? 1200 : bx.w / 2 + 170), x + (V ? 620 : q.side > 0 ? 1200 : bx.w / 2 + 170), x, bx.cy, 700, 700, 0); if (q.s0.H) high(q, x, t); else { near(q, x, t); win(x, RAIL + 6, bx.w, bx.h, L, G, t, q.i); } }
    else if (q.kind === "name") { const x = W / 2 + dx; wall(x - 1100, x + 1100, x, 400, 900, 560, 0.42); for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) { const X = x + (i - 4) * 218, Y = 120 + j * 190; c.fillStyle = "rgba(14,7,22,.42)"; c.fillRect(X - 44, Y, 88, 118); c.fillStyle = "rgba(255,225,235,.05)"; c.fillRect(X - 56, Y + 118, 112, 8); } }
    else if (q.kind === "end") { const x = W / 2 + dx; wall(x - 1100, x + 1100, x, 600, 900, 500, 0); for (const k of ["like", "sub"]) { const d = DOOR[k]; win(x + d.x, RAIL + 6, d.w, d.h, sm(t, q.on[k], q.on[k] + 0.7), 0, t, k === "sub" ? 5 : 9); } }
    else { const x = W / 2 + dx; c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.6 * LG(q, "L", t) + 0.12; c.drawImage(GLOW, x - W * 0.6, RAIL - 640, W * 1.2, 900); c.restore(); }
  }
  const DOOR = { like: { x: -470, w: 470, h: 440 }, sub: { x: 330, w: 760, h: 440 } };
  function ground(t, cam, speed, g, amb, drop, k) {
    const y = RAIL + drop, blur = S01((Math.abs(speed) - 5) / 16); const G = c.createLinearGradient(0, y, 0, H); G.addColorStop(0, "#1d112b"); G.addColorStop(V ? 0.35 : 0.5, "#190e25"); G.addColorStop(1, "#1c1029"); c.fillStyle = G; c.fillRect(0, y + RH - 8, W, H - y);
    if (blur < 1) for (let x = -((((cam % (BP * 40)) + BP * 40) % (BP * 40))); x < W; x += BP * 40) c.drawImage(RAILC, Math.round(x * 4) / 4, y); if (blur > 0) { c.globalAlpha = blur; c.drawImage(SMEAR, 0, 0, 4, RH, 0, y, W, RH); c.globalAlpha = 1; }
    /* the window's light on the balustrade, and the evening on the rest of it */
    { const s = c.createLinearGradient(0, 0, W, 0), at = clamp(k.x / W, 0.02, 0.98), a = 0.34 * k.l; s.addColorStop(0, "rgba(35,18,55,.42)"); s.addColorStop(clamp(at - 0.34, 0.001, 0.97), "rgba(35,18,55,.34)"); s.addColorStop(at, `rgba(${Math.round(lerp(35, 255, k.l))},${Math.round(lerp(18, 140, k.l))},${Math.round(lerp(55, 80, k.l))},${0.3 * (1 - k.l) + a})`); s.addColorStop(clamp(at + 0.34, 0.03, 0.999), "rgba(35,18,55,.34)"); s.addColorStop(1, "rgba(35,18,55,.42)"); c.fillStyle = s; c.fillRect(0, y, W, RH); }
    const up = 26 * g; ROWS.forEach((r) => { const o = ((((cam * (0.16 + 0.05 * r.j) + 11 * Math.sin(t * (0.52 + 0.06 * r.j) + r.j * 1.9)) % CW) + CW) % CW), yy = r.y - 200 - up * (0.5 + 0.3 * r.j) + 3 * Math.sin(t * 0.8 + r.j) + (V ? 0 : drop * 0.12); for (let x = -o; x < W; x += CW) { c.drawImage(r.e, x, yy); c.globalCompositeOperation = "lighter"; for (const [lx, ly, s, a, f] of r.L) { const X = x + lx; if (X < -60 || X > W + 60) continue; const v = (0.62 + 0.38 * Math.sin(t * (0.7 + f) + a * TAU)) * lerp(0.42, 0.8, amb) * (a > lerp(0.62, 0.12, amb) - 0.5 * g ? 1 : 0.16) + 0.55 * g, z = 30 * s * (0.8 + 0.5 * f) * (1 + 0.75 * g); c.globalAlpha = clamp(v, 0, 1); c.drawImage(DOT, X - z, yy + ly - z, 2 * z, 2 * z); } c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; } });
  }

  /* ================= words ================= */
  const fits = [], CAPS = [], fade = (el, a, z, da = 0.5, dz = 0.4) => { set(el, { visibility: "hidden", opacity: 0 }, 0); if (a <= 0) set(el, { visibility: "visible", opacity: 1 }, 0); else { set(el, { visibility: "visible" }, a); anim(el, [{ opacity: 0 }, { opacity: 1 }], a, da, { ease: "inOut", fill: "forwards" }); } if (z < total) { anim(el, [{ opacity: 1 }, { opacity: 0 }], z - dz, dz, { ease: "inOut", fill: "forwards" }); set(el, { visibility: "hidden" }, z + 0.01); } };
  function spoken(l, cls) { const el = h("div", "ow-cap " + cls, txt), tx = h("div", "tx", el); tk(l).forEach((k) => { const sp = document.createElement("span"); sp.className = "cw" + (k.em ? " em" : ""); sp.textContent = curly(k.w); tx.appendChild(sp); tx.appendChild(document.createTextNode(" ")); const dim = "rgba(255,243,232,.34)"; set(sp, { color: dim }, 0); anim(sp, [{ color: dim }, { color: k.em ? CORAL : INK }], k.s - 0.1, 0.5, { ease: "out", fill: "forwards" }); }); return el; }
  const FULLT = V && B.full ? (() => { const k = tk(LASTL).findIndex((x) => /^full/i.test(strip(x.w))); return Math.min(k >= 0 ? tk(LASTL)[Math.max(0, k - 2)].s : LASTL.end + 0.1, total - 3.2); })() : Infinity;
  const colOf = (q) => { if (V) return { x: 70, y: 1262, w: 940, h: 350, max: 96, al: "top" }; if (q.kind === "name") return { x: 380, y: 640, w: 1160, h: 180, max: 74, low: 1 }; if (q.kind === "end") return { x: 260, y: 96, w: 1400, h: 230, max: 84, low: 1 }; if (q.kind === "big") return { x: 240, y: 110, w: 1440, h: 200, max: 84, low: 1 }; const bx = boxOf(q, 0), bw = q.kind === "house" ? bx.w + 240 : bx.w + 60, edge = q.side < 0 ? bx.cx + bw / 2 : bx.cx - bw / 2, w = Math.min(760, (q.side < 0 ? W - 84 - edge : edge - 84) - 40); return { x: q.side < 0 ? W - 84 - w : 84, y: 116, w, h: 590, max: 108 }; };
  function big(s, y, z, on, out, maxW, maxH, foot) { const el = h("div", "ow-big", txt); s.split("/").forEach((r, n) => { const d = el; if (n) el.appendChild(document.createElement("br")); [...r.trim()].forEach((ch) => { const i = document.createElement("i"); i.textContent = ch === " " ? "\u00a0" : ch; d.appendChild(i); }); }); el.style.cssText = `left:0;width:${W}px;font-size:${z}px`; fits.push([el, null, () => { const R = document.createRange(); R.selectNodeContents(el); const w = R.getBoundingClientRect().width, k = Math.min(1, maxW / w, maxH / el.offsetHeight); el.style.fontSize = Math.floor(z * k) + "px"; el.style.top = (foot ? y - el.offsetHeight + z * k * 0.19 : y - el.offsetHeight / 2) + "px"; }]); fade(el, on, out, 0.3, 0.5); [...el.querySelectorAll("i")].forEach((i, n) => { set(i, { opacity: 0 }, 0); anim(i, [{ opacity: 0, transform: "translateY(46px)" }, { opacity: 1, transform: "translateY(0)" }], on + 0.04 * n, 0.95, { ease: "out", fill: "forwards" }); }); return el; }
  P.forEach((q) => {
    const L = q.lines, nx = P[q.i + 1], out = nx ? q.t1 + 0.42 : 1e9, at = colOf(q), l0 = L[0];
    L.forEach((l, j) => {
      const n = L[j + 1], a = Math.max(!q.i && !j ? -9 : q.t + 0.42 * q.d, l.start - 0.4), gw = q.gw.find((g) => Math.abs(g[0] - l.end - 0.1) < 0.02), z = gw ? l.end + 0.5 : n ? Math.max(l.end + 0.05, n.start - 0.35) : out, el = spoken(l, at.low ? "low" : "col");
      el.style.cssText += `left:${at.x}px;width:${at.w}px`; fits.push([el.firstChild, { min: 34, max: at.max, maxH: at.h, maxW: at.w }, () => { el.style.top = (at.al === "top" ? at.y : at.y + (at.h - el.offsetHeight) / 2) + "px"; }]);
      CAPS.push({ el, a, s: tk(l)[0].s, e: l.end, z: Math.min(z, l === LASTL ? FULLT + 0.1 : 1e9) });
    });
    if (q.kind === "name") big(B.channel.toUpperCase().replace(/^THE (\w+) /, "THE $1 / "), 335, 250, q.t + 0.75, out, 1640, 520);
    if (q.kind === "big") { const k = said(q, q.m.big); big(q.m.big, RAIL + 6, V ? 420 : 400, k ? Math.max(q.t + 0.7, k.s - 0.2) : Math.max(q.t + 0.8, l0.start + 0.4), out, V ? 980 : 1400, V ? 860 : 480, true); }
    if (q.m.tag && q.kind === "pic") { const el = h("div", "ow-tag", txt, esc(q.m.tag)); q.lab = el; if (V) { el.style.right = "64px"; el.style.top = "80px"; } fade(el, q.t + q.d * 0.85, nx ? q.t1 + 0.35 : 1e9, 0.7); }
    if (q.kind === "end") { const on = (r) => (tk(l0).filter((k) => r.test(strip(k.w))).pop() || { s: l0.start }).s; q.on = { like: on(/^like$/) - 0.15, sub: on(/^subscri/) - 0.15 }; [["like", "LIKE", "M2 21h4V9H2zM22 10.2c0-1.1-.9-2-2-2h-6l.95-4.5v-.3c0-.4-.17-.8-.44-1.07L13.4 1.3 7.6 7.1C7.2 7.5 7 8 7 8.5V19c0 1.1.9 2 2 2h8.6c.8 0 1.5-.5 1.8-1.2l2.5-6.2c.07-.2.1-.4.1-.7z"], ["sub", "SUBSCRIBE", "M12 22a2.4 2.4 0 0 0 2.4-2.4H9.6A2.4 2.4 0 0 0 12 22zm7-6.5V10.6c0-3.4-1.9-6.2-5.2-7V2.9a1.8 1.8 0 0 0-3.6 0v.7C6.9 4.4 5 7.2 5 10.6v4.9l-1.9 1.9v.9h17.8v-.9z"]].forEach(([k, s, d]) => { const o = DOOR[k], el = h("div", "ow-plate", txt, `<svg viewBox="0 0 24 24"><path d="${d}" fill="currentColor"/></svg><div>${s}</div>`); el.style.cssText = `left:${W / 2 + o.x - o.w / 2}px;width:${o.w}px;top:${RAIL - o.h + 96}px;height:${o.h - 110}px`; fade(el, q.on[k] + 0.1, nx ? q.t1 + 0.35 : 1e9, 0.6); E.cue(q.on[k], "wow:lamp:0.60", 0.8); }); }
  });
  CAPS.sort((a, z) => a.s - z.s); CAPS.forEach((k, i) => { const n = CAPS[i + 1]; if (n && n.a < k.z) { k.z = Math.min(k.z, Math.max(k.e + 0.12, n.a + 0.08)); n.a = Math.max(n.a, k.z - 0.05); } fade(k.el, k.a, k.z, 0.5, 0.35); });

  /* ================= Pip on the balustrade, on the words' side ================= */
  const pipW = h("div", "ow-pipw", stage), idEl = h("div", "ow-id", stage, esc(B.channel)), host = K.mascot(pipW, { size: 300 }); host.el.classList.add("ow-host");
  const HZ = V ? 0.4 : 0.46, HYY = V ? 1716 : RAIL - 66, spot = (q) => (V ? 936 : q.side < 0 ? W - 160 : 160); host.place(-0.02, 0.001, spot(P[0]), HYY, HZ); let px = spot(P[0]);
  P.forEach((q, i) => { if (V) return; if (q.kind === "name") { host.place(q.t + 0.1, 1.5, 230, RAIL - 86, 0.6, "inOut"); host.hop(q.lines[0].start + 1.2); px = -1; } else { const x = spot(q); if (i && x !== px) host.place(q.t, 1.7, x, HYY, HZ, "inOut"); px = x; } q.gw.forEach(([a, z]) => { if (q.kind !== "pic") return; host.place(a, 1.3, q.side < 0 ? W - 116 : 116, HYY + 74, HZ, "inOut"); if (z < q.t1 - 0.4) host.place(z, 1.2, spot(q), HYY, HZ, "inOut"); else if (P[i + 1] && P[i + 1].kind !== "name") { host.place(z, 1.6, spot(P[i + 1]), HYY, HZ, "inOut"); px = spot(P[i + 1]); } }); });
  if (!V) host.react(LASTL.start + 0.6, "love", { hold: 1.8 });
  if (FULLT < Infinity) { const pt = String(B.full).split("|").map((s) => s.trim()), el = h("div", "ow-full", stage, `<i><svg viewBox="0 0 24 24"><path d="M6.5 3.8v16.4L20.5 12z" fill="currentColor"/></svg></i><div><b>${esc(pt[0])}</b>${pt[1] ? `<em>${esc(pt[1])}</em>` : ""}</div>`); fade(el, FULLT, total + 9, 0.6); anim(el, [{ translate: "0 40px" }, { translate: "0 0" }], FULLT, 0.9, { ease: "out", fill: "forwards" }); }

  /* ================= every frame ================= */
  const [SUM, su] = off(W, H), lampOf = (q, t) => { const bx = q.kind === "pic" || q.kind === "house" ? boxOf(q, t) : { cx: W / 2 }; return { x: bx.cx, l: q.kind === "house" || q.kind === "big" ? LG(q, "L", t) : q.kind === "end" ? 0.5 : 0.75 }; };
  function frame(t) {
    const k = pageAt(t), q = P[k], pv = k ? P[k - 1] : null, p = pv ? clamp((t - q.t) / q.d, 0, 1) : 1, on = pv && p < 1, g = Math.max(gOf(q, t), on ? gOf(pv, t) : 0), ease = S5(p), sh = 0.6 / 30, cam = camAt(t), speed = (camAt(t + 0.017) - camAt(t - 0.017)), n = Math.min(9, Math.max(1, Math.ceil(Math.abs(speed) / 9)));
    const mq = q.kind === "pic" ? made(q, t, 1) : null, mp = on && pv.kind === "pic" ? made(pv, t, 0) : null, amb = lerp(on ? LG(pv, "L", t) : 1, LG(q, "L", t), on ? ease : 1), sink = (z, gg) => gg * (z.kind !== "pic" ? 0 : V ? (z.tall ? 640 : 70) : 74), drop = Math.max(sink(q, gOf(q, t)), on ? sink(pv, gOf(pv, t)) : 0);
    const la = lampOf(q, t), lb = on ? lampOf(pv, t) : la, lamp = { x: on ? lerp(lb.x, la.x, ease) : la.x, l: on ? lerp(lb.l, la.l, ease) * (1 - 0.6 * Math.sin(Math.PI * ease)) : la.l };
    c0.globalAlpha = 1; c0.globalCompositeOperation = "source-over";
    for (let i = 0; i < n; i++) { const tt = n > 1 ? t + sh * ((i + 0.5) / n - 0.5) : t, cm = camAt(tt); c = n > 1 ? su : c0; c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; sky(tt, cm); if (on) house(pv, mp, DIST * (k - 1) - cm, t); house(q, mq, DIST * k - cm, t); if (n > 1) { c0.globalAlpha = 1 / (i + 1); c0.drawImage(SUM, 0, 0); c0.globalAlpha = 1; } }
    c = c0; ground(t, cam, speed, g, amb, drop, lamp);
    if (!V) { [pv, q].forEach((z) => { if (!z || !z.lab) return; const bx = boxOf(z, t); z.lab.style.left = bx.cx - (bx.w * bx.k) / 2 + 56 + (DIST * z.i - cam) + "px"; z.lab.style.top = bx.cy + (bx.h * bx.k) / 2 + 14 + "px"; z.lab.style.color = `rgba(216,195,214,${1 - S01(bx.g * 2.5)})`; z.lab.style.textShadow = bx.g > 0.02 ? "none" : ""; }); }
    else [pv, q].forEach((z) => { if (z && z.lab) z.lab.style.color = `rgba(216,195,214,${1 - S01(gOf(z, t) * 2.5)})`; });
    /* a wow moment brings its own words: these step back first, and return after it */
    const wm = ((window.WOW && WOW.marks) || []).reduce((m, w) => Math.max(m, sm(t, w.from - 0.05, w.from + 0.4) * (1 - sm(t, w.to + 0.05, w.to + 0.5))), 0); txt.style.opacity = 1 - wm;
    const nm = (z) => (z && z.kind === "name" ? 1 : 0); idEl.style.opacity = (1 - lerp(nm(pv || q), nm(q), S01(p))) * (1 - g);
  }
  await K.ready(); await E.frame(); fits.forEach(([el, o]) => o && K.fit(el, o)); await E.frame(); fits.forEach(([, , f]) => f());
  hook(frame);
  K.finalize();
})().catch((e) => { window.__error = String(e && e.stack ? e.stack : e); console.error(e); });
