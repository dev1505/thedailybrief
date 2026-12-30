/* Sliding glass: the balcony film. Real footage and real photographs, crisp and edge to edge; the words stand beside them on dark plum.
   16:9: the picture has two thirds of the screen at full height, sides change with the chapter. While a clip's own sound plays its inner edge slides
   away and the whole width is picture. 9:16: picture on top (1080 x 1240), words below it, always in the same place.
   A page changes the way the balcony did: a pane of glass slides across, behind its front edge stands the next picture.
   IMAGES list: (tag: An earlier birthday) small line in the word column, never on the picture | (x: 0.5) (y: 0.35) the point that must stay in view |
   (wide) the whole screen is picture, the words stand small at the bottom: for a page that ends in a full-screen wow moment. */
(async () => {
  const { anim, set, hook, clamp, lerp } = E;
  const { B, T, total, h, esc, IMG } = K;
  const V = !!K.VERTICAL, W = V ? 1080 : 1920, H = V ? 1920 : 1080, PW = V ? 1080 : 1240, PH = V ? 1240 : 1080, AMBER = "#ffb03b", INK = "#fff8ee";
  const stage = K.$("#stage"); document.body.classList.add(V ? "sg-v" : "sg-h");
  const S01 = (p) => ((p = clamp(p, 0, 1)), p * p * (3 - 2 * p)), sm = (t, a, b) => S01((t - a) / (b - a || 1e-6)), sine = (p) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(p, 0, 1)), S5 = (p) => ((p = clamp(p, 0, 1)), p * p * p * (p * (p * 6 - 15) + 10));
  await Promise.all(["900 90px ArchivoVar", "800 90px ArchivoVar", "650 46px ArchivoVar"].map((f) => document.fonts.load(f, "Aa8“").catch(() => null)));
  const cv = h("canvas", "sg-cv qa-skip", stage); cv.width = W; cv.height = H; const c0 = cv.getContext("2d"), txt = h("div", "sg-txt", stage); c0.imageSmoothingQuality = "high";
  const off = (w, hh) => { const e = document.createElement("canvas"); e.width = Math.max(1, Math.round(w)); e.height = Math.max(1, Math.round(hh)); const x = e.getContext("2d"); x.imageSmoothingQuality = "high"; return [e, x]; };

  /* ================= pictures and what their labels say ================= */
  const PIC = {}, META = {}, SLOT = {};
  await Promise.all(Object.keys(IMG).map((s) => new Promise((ok) => { const im = new Image(); im.onload = () => { PIC[s] = im; ok(); }; im.onerror = ok; im.src = IMG[s].src; })));
  (function walk(o, d) { if (!o || typeof o !== "object" || d > 7) return; if (Array.isArray(o)) return o.forEach((x) => walk(x, d + 1)); if (typeof o.id === "string" && o.slot != null) SLOT[o.id] = [].concat(o.slot).map(String); for (const k of Object.keys(o)) if (k !== "images" && o[k] && typeof o[k] === "object") walk(o[k], d + 1); })(B, 0);
  const metaOf = (s) => (META[s] ||= (() => {
    const l = String((B.images && B.images[s] && B.images[s].label) || ""), g = (k) => { const m = new RegExp(`\\(${k}: ([^)]+)\\)`).exec(l); return m ? m[1].trim() : ""; }, n = (k, d) => (g(k) === "" ? d : +g(k));
    return { wide: /\(wide\)/.test(l), tag: g("tag"), x: n("x", 0.5), y: n("y", 0.35) };
  })());
  const isClip = (s) => K.isClip(s), lenOf = (s) => (isClip(s) ? IMG[s].clip.n / (IMG[s].clip.fps || 30) : Infinity);

  /* ================= the lines, word by word ================= */
  const strip = (w) => String(w).toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""), curly = (w) => String(w).replace(/^"/, "“").replace(/"([.,!?]*)$/, "”$1").replace(/'/g, "’");
  const TK = {}, tk = (l) => (TK[l.id] ||= l.tokens.flatMap((k) => { const w = k.w.split(/\s+/).filter(Boolean), n = w.reduce((a, x) => a + x.length + 1, 0); let a = 0; return w.map((x) => { const s = k.s + ((k.e - k.s) * a) / n; a += x.length + 1; return { w: x, s, e: k.s + ((k.e - k.s) * a) / n, em: k.em }; }); }));
  const LSND = {}; [B.hook, B.intro, B.workspace, B.prep, B.board, ...B.sections.map((s) => [s.title, ...(s.lines || [])]), B.takeaways, B.recap, B.outro].forEach((g) => (Array.isArray(g) ? g : []).forEach((l) => { if (l && l.sounds) LSND[l.id] = l.sounds; }));

  /* ================= the story as pages; kind: pic | name | end ================= */
  const P = []; let prevEnd = -1, side = -1, chap = 0, sideOf = -1; const free = Object.keys(PIC).filter((s) => !isClip(s));
  const turn = () => { if (V) return 0; if (sideOf !== chap) { side = -side; sideOf = chap; } return side; }; // where the picture stands, 1 = right
  const page = (o) => { P.push({ chap, side: 0, m: o.slot ? metaOf(o.slot) : {}, ...o }); return P[P.length - 1]; };
  function story(l) {
    const s = (SLOT[l.id] || K.lineSlots(l.id).map(String)).find((x) => PIC[x]), last = P[P.length - 1];
    if (last && last.kind === "pic" && (!s || last.slot === s)) last.lines.push(l);
    else page({ kind: "pic", slot: s || free[0], side: turn(), lines: [l], pref: Math.max(prevEnd + 0.1, l.start - 1.0), lo: prevEnd - 0.05, hi: l.start + 0.05 });
    prevEnd = l.end;
  }
  const HK = T("hook"), OU = T("outro"), [IT, WS, PR, BD, RC] = ["intro", "workspace", "prep", "board", "recap"].map((k) => (V ? null : T(k))), slotOf = (l) => (SLOT[l.id] || K.lineSlots(l.id).map(String)).find((x) => PIC[x]);
  HK.lines.forEach(story);
  if (IT) { const l = IT.lines[0]; chap++; page({ kind: "name", slot: slotOf(l) || free[0], lines: [l], pref: Math.max(prevEnd + 0.05, l.start - 1.5), lo: prevEnd, hi: l.start - 0.4 }); prevEnd = l.end; IT.lines.slice(1).forEach(story); }
  if (WS || PR || BD) { chap++; [WS, PR, BD].forEach((b) => b && b.lines.forEach(story)); }
  B.sections.forEach((s, i) => { const b = T(`sec-${i}`); if (!b) return; chap++; b.lines.forEach(story); });
  if (RC) { chap++; RC.lines.forEach(story); } chap++;
  const LASTL = OU.lines[OU.lines.length - 1];
  OU.lines.forEach((l) => { const last = P[P.length - 1]; if (!V && tk(l).some((k) => /^subscri/.test(strip(k.w)))) { page({ kind: "end", slot: slotOf(l) || free[0], lines: [l], pref: Math.max(prevEnd + 0.05, l.start - 1), lo: prevEnd, hi: l.start - 0.2 }); prevEnd = l.end; } else if (last.kind === "end") { last.lines.push(l); prevEnd = l.end; } else story(l); });

  /* the pane needs q.d seconds; the old picture has left the screen after q.out of them */
  const SLIDE = V ? 1.25 : 1.4; P.forEach((q, i) => { q.d = i ? SLIDE : 0.001; q.in = i ? 0.1 * SLIDE : 0; q.out = i ? 0.84 * SLIDE : 0; });
  /* a page that follows a full-screen wow moment changes unseen behind it: the effect then melts straight into the new picture */
  const WM = (window.WOW && WOW.marks) || []; P.forEach((q, i) => { if (!i) return; const w = WM.find((w) => w.hit > P[i - 1].lines[P[i - 1].lines.length - 1].end && w.to < q.lines[0].start); if (w) { q.under = true; q.d = 0.001; q.in = q.out = 0; q.pref = q.lo = q.hi = w.to - 0.1; } });
  /* every change has a time it likes and a little room, so that no clip is ever held on its last frame */
  const b = P.map((q, i) => (i ? clamp(q.pref, q.lo, Math.max(q.lo, q.hi)) : -2)), show = (i) => (i < P.length - 1 ? b[i + 1] + P[i + 1].out : total) - (i ? b[i] + P[i].in : 0), lim = (i, x) => clamp(x, P[i].lo, Math.max(P[i].lo, P[i].hi));
  for (let n = 0; n < 900; n++) for (let i = 0; i < P.length - 1; i++) { const q = P[i], clip = q.kind === "pic" && isClip(q.slot), over = clip ? show(i) - lenOf(q.slot) - 0.02 : 0, under = (clip ? Math.min(4.05, lenOf(q.slot)) : 2) - show(i); if (over > 0.001) { const x = i ? lim(i, b[i] + over * 0.7) : b[0], d = x - b[i]; b[i] = x; b[i + 1] = lim(i + 1, b[i + 1] - Math.max(0, over - d) - over * 0.15); } else if (under > 0.001 && i) { b[i] = lim(i, b[i] - under * 0.5); b[i + 1] = lim(i + 1, b[i + 1] + under * 0.5); } }
  P.forEach((q, i) => { q.i = i; q.t = i ? b[i] : -9; q.t1 = i < P.length - 1 ? b[i + 1] : total + 9; q.clip = q.kind === "pic" && isClip(q.slot); });
  const ENDQ = (q) => Math.min(q.t1, total);
  P.forEach((q, i) => { const n = P[i + 1], im = PIC[q.slot]; if (q.clip) K.useClip(q.slot, i ? q.t + q.in : 0, Math.min(total + 1, q.t1 + (n ? n.out : 0)), true);
    q.full = q.kind !== "pic" || (!V && q.m.wide); q.dir = q.side || (i % 2 ? 1 : -1); q.open = !V && !q.full && q.clip && im.width / im.height > 1.6; q.gw = [];
    q.lines.forEach((l, j) => { const nx = q.lines[j + 1], z = nx ? nx.start - 1.35 : q.t1 - 0.2, a = l.end + 0.1; if (q.open && (LSND[l.id] || []).length && (nx ? nx.start : q.t1) - l.end > 1.15) q.gw.push([a, z]); }); });
  /** how much a clip's own sound has the screen, 0..1 */
  const gOf = (q, t) => q.gw.reduce((g, [a, z]) => Math.max(g, sine((t - a) / 1.3) * (z > q.t1 - 0.3 ? 1 : 1 - sine((t - z) / 1.2))), 0);
  window.__pages = P.map((q, i) => ({ kind: q.kind, slot: q.slot, side: q.side, t: +q.t.toFixed(2), show: +show(i).toFixed(2), len: q.slot ? +lenOf(q.slot).toFixed(2) : null, gw: q.gw.map((x) => +x[0].toFixed(1)) }));
  const pageAt = (t) => { let k = P.length - 1; while (k > 0 && P[k].t > t) k--; return k; };

  /* ================= one page, drawn whole ================= */
  const COLX = (q) => (q.side > 0 ? 72 : PW + 70), COLW = W - PW - 140, [T1, t1] = off(40, V ? 71 : 23), [T2, t2] = off(240, V ? 427 : 135), frameOf = (q, t) => (q.clip && K.clipFrame(q.slot, t)) || PIC[q.slot];
  function scene(c, q, t) {
    const im = frameOf(q, t), iw = im.width || im.naturalWidth, ih = im.height || im.naturalHeight, g = gOf(q, t), life = clamp((t - Math.max(q.t, 0)) / Math.max(6, ENDQ(q) - Math.max(q.t, 0) + 1.5), 0, 1), z = q.clip ? 1 : 1.005 + 0.055 * life;
    const w = q.full ? W : lerp(PW, W, g), x0 = q.full || V ? 0 : q.side > 0 ? W - w : 0, bw = q.full ? W : PW, bh = q.full && !V ? H : PH, bx = q.full || V ? 0 : q.side > 0 ? W - PW : 0;
    /* where the picture lies while the words are there, and where it lies when it has the whole width */
    const s0 = Math.max(bw / iw, bh / ih) * z, ox0 = bx + clamp(bw / 2 - q.m.x * iw * s0, bw - iw * s0, 0), oy0 = clamp(bh * 0.42 - q.m.y * ih * s0, bh - ih * s0, 0), s1 = Math.max(W / iw, bh / ih), s = lerp(s0, s1, g), ox = lerp(ox0, (W - iw * s1) / 2, g), oy = lerp(oy0, clamp(bh * 0.42 - q.m.y * ih * s1, bh - ih * s1, 0), g);
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    if (w < W || V) { /* the word column: the same picture far out of focus, sunk into plum */
      const k = Math.max(40 / iw, T1.height / ih); t1.drawImage(im, (40 - iw * k) / 2, (T1.height - ih * k) / 2, iw * k, ih * k); t2.drawImage(T1, 0, 0, 240, T2.height); c.drawImage(T2, -W * 0.05, -H * 0.05, W * 1.1, H * 1.1); c.fillStyle = "rgba(26,12,42,.86)"; c.fillRect(0, 0, W, H); }
    c.save(); c.beginPath(); c.rect(x0, 0, w, bh); c.clip(); c.drawImage(im, ox, oy, iw * s, ih * s); c.restore();
    if (q.kind !== "pic") { c.fillStyle = q.kind === "name" ? "rgba(26,12,42,.62)" : "rgba(26,12,42,.66)"; c.fillRect(0, 0, W, H); }
    else if (q.full) { const G = c.createLinearGradient(0, H * 0.66, 0, H * 0.98); for (let i = 0; i <= 6; i++) G.addColorStop(i / 6, `rgba(24,11,39,${(0.94 * S01(i / 6)).toFixed(3)})`); c.fillStyle = G; c.fillRect(0, H * 0.66, W, H); }
    else if (V) { bevel(c, 0, PH, W, 0, 1); }
    else if (w < W - 1) { const e = q.side > 0 ? x0 : x0 + w, d = q.side > 0 ? -1 : 1, a = 1 - S01((g - 0.85) / 0.15), G = c.createLinearGradient(e, 0, e + d * 90, 0); G.addColorStop(0, `rgba(10,3,18,${0.5 * a})`); G.addColorStop(1, "rgba(10,3,18,0)"); c.fillStyle = G; c.fillRect(Math.min(e, e + d * 90), 0, 90, H); bevel(c, e, 0, 0, H, a); }
    const a = 1 - S01(g * 3); if (q.kind === "pic" && !q.full && a > 0.01) { c.globalAlpha = a; c.textBaseline = "alphabetic"; const X = V ? 64 : COLX(q);
      if (q.m.tag) { c.font = `600 ${V ? 30 : 27}px ArchivoVar`; c.fillStyle = "rgba(255,248,238,.74)"; c.textAlign = "left"; const y = V ? PH + 56 : 92, u = V ? 9 : 8, L = V || q.side < 0; c.beginPath(); if (V) { c.moveTo(X, y - 5); c.lineTo(X + 2 * u, y - 5); c.lineTo(X + u, y - 5 - 1.7 * u); } else if (L) { c.moveTo(X + 1.7 * u, y - 1); c.lineTo(X + 1.7 * u, y - 1 - 2 * u); c.lineTo(X, y - 1 - u); } else { const r = X + c.measureText(q.m.tag).width + 16; c.moveTo(r, y - 1); c.lineTo(r, y - 1 - 2 * u); c.lineTo(r + 1.7 * u, y - 1 - u); } c.save(); c.fillStyle = AMBER; c.fill(); c.restore(); c.fillText(q.m.tag, L ? X + 30 : X, y); }
      c.font = `800 ${V ? 30 : 30}px ArchivoVar`; c.fillStyle = INK; c.textAlign = V ? "right" : "left"; c.fillText(B.channel, V ? W - 64 : X + 168, V ? PH + 56 : H - 98); c.globalAlpha = 1; }
  }
  /** the thin bright edge of a sheet of glass, x,y → w or h long */
  function bevel(c, x, y, w, hh, a) { if (w) { c.fillStyle = `rgba(150,235,205,${0.34 * a})`; c.fillRect(x, y - 1, w, 7); c.fillStyle = `rgba(240,255,250,${0.85 * a})`; c.fillRect(x, y - 1, w, 2); } else { c.fillStyle = `rgba(150,235,205,${0.34 * a})`; c.fillRect(x - 4, y, 8, hh); c.fillStyle = `rgba(240,255,250,${0.85 * a})`; c.fillRect(x - 4, y, 2, hh); } }

  /* ================= words ================= */
  const fits = [], CAPS = [], fade = (el, a, z, da = 0.5, dz = 0.4) => { set(el, { visibility: "hidden", opacity: 0 }, 0); if (a <= 0) set(el, { visibility: "visible", opacity: 1 }, 0); else { set(el, { visibility: "visible" }, a); anim(el, [{ opacity: 0 }, { opacity: 1 }], a, da, { ease: "inOut", fill: "forwards" }); } if (z < total) { anim(el, [{ opacity: 1 }, { opacity: 0 }], z - dz, dz, { ease: "inOut", fill: "forwards" }); set(el, { visibility: "hidden" }, z + 0.01); } };
  function spoken(l, cls) { const el = h("div", "sg-cap " + cls, txt), tx = h("div", "tx", el); tk(l).forEach((k) => { const sp = document.createElement("span"); sp.className = "cw" + (k.em ? " em" : ""); sp.textContent = curly(k.w); tx.appendChild(sp); tx.appendChild(document.createTextNode(" ")); const dim = "rgba(255,248,238,.3)"; set(sp, { color: dim }, 0); anim(sp, [{ color: dim }, { color: k.em ? AMBER : INK }], k.s - 0.08, 0.3, { ease: "out", fill: "forwards" }); }); return el; }
  const FULLT = V && B.full ? (() => { const k = tk(LASTL).findIndex((x) => /^full/i.test(strip(x.w))); return Math.min(k >= 0 ? tk(LASTL)[Math.max(0, k - 2)].s : LASTL.end + 0.1, total - 3.2); })() : Infinity;
  const colOf = (q) => (V ? { x: 64, y: PH + 92, w: 952, h: 330, max: 92, al: "top", cls: "col" } : q.kind === "name" ? { x: 380, y: 800, w: 1160, h: 170, max: 62, cls: "low" } : q.kind === "end" ? { x: 260, y: 130, w: 1400, h: 260, max: 84, cls: "low" } : q.full ? { x: W * 0.08, y: 0, w: W * 0.84, h: 130, max: 46, cls: "wide" } : { x: COLX(q), y: 150, w: COLW, h: 690, max: 92, cls: "col" });
  P.forEach((q) => {
    const L = q.lines, nx = P[q.i + 1], out = nx ? q.t1 + 0.28 : 1e9, at = colOf(q), l0 = L[0];
    L.forEach((l, j) => {
      const n = L[j + 1], a = Math.max(!q.i && !j ? -9 : q.t + 0.5 * q.d, l.start - 0.35), gw = q.gw.find((g) => Math.abs(g[0] - l.end - 0.1) < 0.02), z = gw ? l.end + 0.5 : n ? Math.max(l.end + 0.05, n.start - 0.3) : out, el = spoken(l, at.cls);
      el.style.cssText += `left:${at.x}px;width:${at.w}px`; if (at.cls === "wide") el.style.bottom = "64px"; else fits.push([el.firstChild, { min: 34, max: at.max, maxH: at.h, maxW: at.w }, () => { el.style.top = (at.al === "top" ? at.y : at.y + (at.h - el.offsetHeight) / 2) + "px"; }]);
      CAPS.push({ el, a, s: tk(l)[0].s, e: l.end, z: Math.min(z, l === LASTL ? FULLT + 0.1 : 1e9) });
    });
    if (q.kind === "name") { const el = h("div", "sg-big", txt); B.channel.toUpperCase().replace(/^(THE \w+) /, "$1/").split("/").forEach((r, n) => { const d = h("div", "", el), sp = h("span", n ? "b" : "", d); sp.textContent = r; set(sp, { transform: "translateY(108%)" }, 0); anim(sp, [{ transform: "translateY(108%)" }, { transform: "translateY(0)" }], q.t + 0.7 + 0.14 * n, 0.9, { ease: "out", fill: "forwards" }); }); el.style.top = "150px"; fade(el, q.t + 0.65, out, 0.1, 0.4); }
    if (q.kind === "end") { const on = (r) => (tk(l0).filter((k) => r.test(strip(k.w))).pop() || { s: l0.start }).s; q.on = { like: on(/^like$/) - 0.1, sub: on(/^subscri/) - 0.1 }; [["like", "LIKE", 380, 520, "M2 21h4V9H2zM22 10.2c0-1.1-.9-2-2-2h-6l.95-4.5v-.3c0-.4-.17-.8-.44-1.07L13.4 1.3 7.6 7.1C7.2 7.5 7 8 7 8.5V19c0 1.1.9 2 2 2h8.6c.8 0 1.5-.5 1.8-1.2l2.5-6.2c.07-.2.1-.4.1-.7z"], ["sub", "SUBSCRIBE", 950, 800, "M12 22a2.4 2.4 0 0 0 2.4-2.4H9.6A2.4 2.4 0 0 0 12 22zm7-6.5V10.6c0-3.4-1.9-6.2-5.2-7V2.9a1.8 1.8 0 0 0-3.6 0v.7C6.9 4.4 5 7.2 5 10.6v4.9l-1.9 1.9v.9h17.8v-.9z"]].forEach(([k, s, x, w, d]) => { const el = h("div", "sg-btn" + (k === "sub" ? " red" : ""), txt, `<svg viewBox="0 0 24 24"><path d="${d}" fill="currentColor"/></svg><div>${s}</div>`); el.style.cssText = `left:${x}px;width:${w}px;top:520px`; fade(el, q.on[k], nx ? q.t1 + 0.28 : 1e9, 0.35); anim(el, [{ translate: "0 60px" }, { translate: "0 0" }], q.on[k], 0.7, { ease: "out", fill: "forwards" }); E.cue(q.on[k], "wow:click:0.09", 0.6); }); }
    if (q.i && !q.under) E.cue(q.t + 0.1, `wow:sheet:${(q.d - 0.2).toFixed(2)}`, 0.13);
  });
  CAPS.sort((a, z) => a.s - z.s); CAPS.forEach((k, i) => { const n = CAPS[i + 1]; if (n && n.a < k.z) { k.z = Math.min(k.z, Math.max(k.e + 0.12, n.a + 0.08)); n.a = Math.max(n.a, k.z - 0.05); } fade(k.el, k.a, k.z, 0.4, 0.3); });

  /* ================= Pip, at the foot of the words ================= */
  const pipW = h("div", "sg-pipw", stage), host = K.mascot(pipW, { size: 300 }); host.el.classList.add("sg-host");
  const HZ = V ? 0.42 : 0.44, HYY = V ? 1706 : H - 110, spot = (q) => (V ? 930 : q.kind === "end" ? 180 : q.full ? 150 : COLX(q) + 70); host.place(-0.02, 0.001, spot(P[0]), HYY, HZ); let px = spot(P[0]);
  P.forEach((q, i) => { if (V || !i) return; if (q.kind === "name") { host.place(q.t + 0.1, 1.3, 230, 890, 0.62, "inOut"); host.hop(q.lines[0].start + 1.2); px = -1; return; } const x = spot(q); if (x !== px) host.place(q.t, 1.4, x, HYY, HZ, "inOut"); px = x; });
  if (!V) host.react(LASTL.start + 0.6, "love", { hold: 1.8 });
  if (FULLT < Infinity) { const pt = String(B.full).split("|").map((s) => s.trim()), el = h("div", "sg-full", stage, `<i><svg viewBox="0 0 24 24"><path d="M6.5 3.8v16.4L20.5 12z" fill="currentColor"/></svg></i><div><b>${esc(pt[0])}</b>${pt[1] ? `<em>${esc(pt[1])}</em>` : ""}</div>`); fade(el, FULLT, total + 9, 0.35); anim(el, [{ translate: "0 60px" }, { translate: "0 0" }], FULLT, 0.8, { ease: "out", fill: "forwards" }); }

  /* ================= every frame ================= */
  const [NEW, nc] = off(W, H), PANE = V ? 380 : 640;
  function frame(t) {
    const k = pageAt(t), q = P[k], p = k ? clamp((t - q.t) / q.d, 0, 1) : 1; scene(c0, p < 1 ? P[k - 1] : q, t);
    if (p > 0 && p < 1) {
      const d = q.dir, X = (u) => { const e = lerp(-30, W + PANE + 40, S5(u)); return d > 0 ? W - e : e; }, e = X(p), v = Math.max(3, Math.abs(X(clamp(p + 0.01 / q.d, 0, 1)) - X(clamp(p - 0.01 / q.d, 0, 1)))), back = e + d * PANE, lo = Math.min(e, back), hi = Math.max(e, back);
      scene(nc, q, t); nc.globalCompositeOperation = "source-over"; nc.globalAlpha = 1;
      /* inside the pane the picture is seen through thick glass: shifted a little, cooler, with two soft bands of daylight */
      const sx = clamp(lo, 0, W), sw = clamp(hi, 0, W) - sx; if (sw > 1) { nc.drawImage(NEW, sx, 0, sw, H, sx + d * 22, 0, sw, H); nc.save(); nc.beginPath(); nc.rect(sx, 0, sw, H); nc.clip(); nc.fillStyle = "rgba(170,240,215,.10)"; nc.fillRect(sx, 0, sw, H); const Q = nc.createLinearGradient(lo, 0, lo + PANE, H * 0.42); for (const [a, b] of [[0.2, 0], [0.31, 0.2], [0.42, 0], [0.47, 0], [0.5, 0.15], [0.53, 0]]) Q.addColorStop(a, `rgba(235,255,250,${b})`); nc.fillStyle = Q; nc.fillRect(sx, 0, sw, H); nc.restore(); }
      const line = (x, w, col, a) => { const ww = Math.hypot(w, v * 0.7), G = nc.createLinearGradient(x - ww, 0, x + ww, 0), m = (a * w) / ww; G.addColorStop(0, `rgba(${col},0)`); G.addColorStop(0.5, `rgba(${col},${Math.min(1, m)})`); G.addColorStop(1, `rgba(${col},0)`); nc.fillStyle = G; nc.fillRect(x - ww, 0, 2 * ww, H); };
      line(back, 26, "120,215,185", 0.5); line(back, 7, "240,255,250", 0.8); line(e + d * 26, 40, "100,205,170", 0.75); line(e + d * 9, 9, "245,255,252", 1.2); line(e + d * 48, 6, "10,8,14", 0.9);
      /* everything on the far side of the front edge is still the old page; the edge is as soft as it is fast */
      { const r = Math.max(1, v * 0.5), M = nc.createLinearGradient(e - d * r, 0, e + d * r, 0); M.addColorStop(0, "rgba(0,0,0,0)"); M.addColorStop(1, "rgba(0,0,0,1)"); nc.globalCompositeOperation = "destination-in"; nc.fillStyle = M; nc.fillRect(0, 0, W, H); }
      { const G = c0.createLinearGradient(e, 0, e - d * 130, 0); G.addColorStop(0, "rgba(8,2,14,.5)"); G.addColorStop(1, "rgba(8,2,14,0)"); c0.fillStyle = G; c0.fillRect(Math.min(e, e - d * 130), 0, 130, H); }
      c0.drawImage(NEW, 0, 0);
    }
    /* a wow moment brings its own words: these step back first, and return after it */
    const wm = WM.reduce((m, w) => Math.max(m, sm(t, w.from + 0.05, w.from + 0.5) * (1 - sm(t, w.to + 0.05, w.to + 0.5))), 0); txt.style.opacity = 1 - wm;
  }
  await K.ready(); await E.frame(); fits.forEach(([el, o]) => o && K.fit(el, o)); await E.frame(); fits.forEach(([, , f]) => f());
  hook(frame);
  K.finalize();
})().catch((e) => { window.__error = String(e && e.stack ? e.stack : e); console.error(e); });
