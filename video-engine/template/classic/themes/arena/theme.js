/* Arena: the Bull vs Bear stadium show. A night stadium with sweeping floodlights and crowd bokeh, a giant
   jumbotron, a scorebug with a bulls/bears power meter, and the owl as the commentator in its own booth.
   Sections are "rounds", introduced by a ring-announcer card. Long (16:9) and vertical (9:16, K.VERTICAL). */
(async function () {
  const { anim, set, loop, hook, cue, clamp, lerp, easeOut, prog, rand } = E;
  const { B, T, LINES, total, IMG, h, esc, icon, tr } = K;
  const V = K.VERTICAL;
  const W = K.W;
  const H = K.H;
  const stage = K.$("#stage");
  const strip = (s) => String(s ?? "").replace(/\*\*/g, "");
  const px = (n) => `${Math.round(n * 10) / 10}px`;
  function pos(el, x, y, w, hh) {
    el.style.left = px(x);
    el.style.top = px(y);
    if (w != null) el.style.width = px(w);
    if (hh != null) el.style.height = px(hh);
    return el;
  }
  const FITS = [];
  const fitT = (el, min, max, w, hh) => FITS.push(() => K.fit(el, { min, max, maxW: w, maxH: hh }));
  function txt(parent, cls, x, y, w, hh, text, min, max) {
    const e = pos(h("div", cls, parent), x, y, w, hh);
    e.textContent = text;
    if (max) fitT(e, min, max, w, hh);
    return e;
  }
  const card = (parent, cls, x, y, w, hh) => pos(h("div", "ar-card " + cls, parent), x, y, w, hh);
  const Q = [];
  const RX = [];
  const q = (t, fn) => Q.push({ t, fn, k: Q.length });
  const GOLD = "#ffc83d";
  const BULL = "#19e68c";
  const BEAR = "#ff3d5a";
  const pad2 = (n) => String(n).padStart(2, "0");
  const up2 = (s) => String(s).toUpperCase();

  /* ================= data ================= */
  const secs = B.sections;
  const N = secs.length;
  const mktS = secs.find((s) => s.kind === "market");
  const mkt = mktS ? mktS.visual : null;
  const tk0 = (B.ticker || [])[0] || {};
  const facts = B.facts || [];
  const SYM = (mkt && mkt.symbol) || tk0.label || K.initials(B.topic);
  const PCT = mkt ? mkt.changePct : typeof tk0.change === "number" ? tk0.change : null;
  const UP = PCT != null ? PCT >= 0 : !(facts[1] && facts[1].tone === "down");
  const PRICE = mkt ? K.fmtMoney(mkt.price, mkt.currency) : tk0.value || "";
  const PCT_TXT = PCT != null ? K.fmtPct(PCT) : "";
  const BIG = facts[1] ? facts[1].big : PCT_TXT || SYM;
  const fmtVol = (n) => (n >= 1e9 ? (n / 1e9).toFixed(1) + "B" : n >= 1e6 ? Math.round(n / 1e6) + "M" : Math.round(n / 1e3) + "K");

  /* pictures: every slot gets used once before any repeats */
  const SLOTS = ["story", "topic", "market", "trends", "hq", "logo", "portrait", ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => `gallery-${k}`), "driver-0", "driver-1", "driver-2", ...[0, 1, 2, 3, 4, 5].map((k) => `person-${k}`)].filter((s) => IMG[s]);
  const used = {};
  function pick(prefs, fresh = true) {
    const cand = prefs.filter((p) => p && IMG[p]);
    let s = fresh ? cand.find((p) => !used[p]) || SLOTS.find((p) => !used[p]) : cand[0];
    s = s || cand[0] || SLOTS[0] || null;
    if (s) used[s] = 1;
    return s;
  }
  function frame(slot, mw, mh, minW = 0) {
    const ar = K.imageAR(slot);
    let w = mw;
    let hh = mw / ar;
    if (hh > mh) {
      hh = mh;
      w = mh * ar;
    }
    return { w: Math.max(w, Math.min(minW, mw)), h: hh };
  }
  function pic(slot, parent, cls, x, y, w, hh, credit = false) {
    const fr = pos(h("div", "ar-frame " + (cls || ""), parent), x, y, w, hh);
    if (!slot) {
      h("div", "ar-ph", fr, `<b>${esc(K.initials(B.topic))}</b>`);
      return { el: fr, img: null };
    }
    return { el: fr, img: K.image(slot, fr, "ar-im", { credit }) };
  }

  /* ================= geometry ================= */
  const G = V
    ? { bug: [60, 212, 880, 114], tug: [60, 336, 880, 60], jb: [40, 408, 920, 774], inset: 10, cap: [60, 1198, 880, 232], booth: [60, 1446, 880, 194], hc: [168, 1543], hs: 184, head: 152, pad: 20 }
    : { bug: [40, 22, 1840, 82], jb: [380, 124, 1500, 764], inset: 12, cap: [380, 902, 1500, 142], booth: [40, 664, 310, 380], list: [40, 124, 310, 522], hc: [195, 842], hs: 168, head: 132, pad: 26 };
  const SW = G.jb[2] - 2 * G.inset;
  const SH = G.jb[3] - 2 * G.inset;
  const VX = G.pad;
  const VY = G.head + 8;
  const VW = SW - 2 * G.pad;
  const VH = SH - VY - G.pad;
  const BC = G.hc;

  /* ================= the stadium ================= */
  h("div", "ar-sky", stage);
  const standsH = V ? 820 : 560;
  const stands = pos(h("div", "ar-stands", stage), 0, H - standsH, W, standsH);
  K.particles(stands, { n: V ? 46 : 64, w: W, h: standsH, kind: "bokeh", min: 6, max: 22, colors: ["#ffffff", K.ACCENT, BULL, BEAR, GOLD, "#8fb4ff"], rise: 26, drift: 46, period: 5, seed: "arena-crowd" });
  const flashes = h("div", "ar-flashes see-through qa-skip", stands);
  {
    const rf = rand(77);
    for (let i = 0; i < (V ? 28 : 40); i++) {
      const d = pos(h("i", "", flashes), rf() * W, 30 + rf() * (standsH - 60), 8, 8);
      const per = 2.2 + rf() * 4.5;
      loop(d, [{ opacity: 0, scale: 0.4, offset: 0 }, { opacity: 0, scale: 0.4, offset: 0.9 }, { opacity: 1, scale: 1.5, offset: 0.93 }, { opacity: 0, scale: 0.4, offset: 1 }], -rf() * per, per, { ease: "linear" });
    }
  }
  const beams = h("div", "ar-beams see-through qa-skip", stage);
  const TOW = V ? [[130, 150, 1], [950, 150, -1], [540, 70, 1]] : [[150, 10, 1], [1770, 10, -1], [700, -16, 1], [1220, -16, -1]];
  const beamEls = TOW.map(([x, y, d], k) => {
    const b = pos(h("div", "ar-beam", beams), x - 170, y, 340, V ? 2300 : 1500);
    loop(b, [{ rotate: `${-d * (10 + k * 5)}deg` }, { rotate: `${-d * (36 + k * 4)}deg` }], -k * 1.7, 5.5 + k * 1.3, { direction: "alternate" });
    const head = pos(h("div", "ar-lamp", beams), x - 50, y - 16, 100, 40);
    return { b, head };
  });
  const smoke = h("div", "ar-smokes see-through qa-skip", stage);
  [0, 1, 2].forEach((k) => {
    const s = pos(h("i", "ar-smoke", smoke), [-200, W * 0.35, W * 0.7][k], H * (V ? 0.55 : 0.45) + k * 60, V ? 700 : 900, V ? 500 : 420);
    loop(s, [{ translate: "0 0", scale: 1 }, { translate: `${k % 2 ? -180 : 180}px -50px`, scale: 1.2 }], -k * 3, 11 + k * 3, { direction: "alternate" });
  });

  /* ================= HUD (the world shakes on big hits) ================= */
  const world = h("div", "ar-world", stage);
  const bug = pos(h("div", "ar-bug", world), ...G.bug);
  function tugBuild(parent, x, y, w, hh, lw) {
    const t = pos(h("div", "ar-tug", parent), x, y, w, hh);
    const bl = pos(h("div", "ar-tl bull", t), 0, 0, lw, hh);
    bl.innerHTML = `<b>${esc(tr("BULLS"))}</b> <em>50%</em>`;
    const br = pos(h("div", "ar-tl bear", t), w - lw, 0, lw, hh);
    br.innerHTML = `<em>50%</em> <b>${esc(tr("BEARS"))}</b>`;
    const tw = w - 2 * lw - 24;
    const trk = pos(h("div", "ar-trk", t), lw + 12, (hh - 18) / 2, tw, 18);
    const gf = h("i", "ar-gf", trk);
    const knot = h("i", "ar-knot", trk);
    return { el: t, bp: bl.querySelector("em"), rp: br.querySelector("em"), gf, knot };
  }
  let tug;
  let roundEl;
  let clockEl = null;
  if (!V) {
    const brand = pos(h("div", "ar-brand", bug), 0, 0, 300, G.bug[3]);
    h("i", "ar-logo", brand, esc(K.initials(B.channel)));
    const bn = pos(h("div", "ar-bname", brand), 78, 22, 206, 38);
    bn.textContent = B.channel;
    fitT(bn, 14, 24, 206, 38);
    pos(h("div", "ar-live", bug, `<i></i>${esc(tr("LIVE"))}`), 318, 22, 96, 38);
    txt(bug, "ar-sym", 430, 15, 200, 52, SYM, 18, 40);
    txt(bug, "ar-bprice", 640, 21, 210, 40, PRICE, 16, 30);
    txt(bug, `ar-bpct ${UP ? "up" : "down"}`, 860, 21, 156, 40, PCT_TXT || "LIVE", 14, 24);
    tug = tugBuild(bug, 1036, 13, 500, 56, 124);
    roundEl = txt(bug, "ar-bround", 1552, 21, 176, 40, "", 0, 0);
    clockEl = txt(bug, "ar-clock", 1742, 21, 84, 40, "0:00", 0, 0);
  } else {
    pos(h("div", "ar-live", bug, `<i></i>${esc(tr("LIVE"))}`), 20, 14, 108, 40);
    roundEl = txt(bug, "ar-bround", 560, 14, 300, 40, "", 0, 0);
    txt(bug, "ar-sym", 20, 60, 290, 46, SYM, 20, 42);
    txt(bug, "ar-bprice", 320, 64, 300, 40, PRICE, 16, 32);
    txt(bug, `ar-bpct ${UP ? "up" : "down"}`, 650, 62, 210, 44, PCT_TXT || "LIVE", 16, 28);
    tug = tugBuild(world, ...G.tug, 210);
    tug.el.classList.add("ar-tugv");
  }

  /* rounds list (long) */
  const listRows = [];
  let listEl = null;
  if (!V) {
    listEl = pos(h("div", "ar-list", world), ...G.list);
    txt(listEl, "ar-lh", 16, 12, 278, 30, tr("TONIGHT'S CARD"), 0, 0);
    const top = 54;
    const avail = G.list[3] - top - 12;
    const gap = 6;
    const rh = Math.min(62, (avail - gap * (N - 1)) / N);
    secs.forEach((s, i) => {
      const r = pos(h("div", "ar-lr", listEl), 12, top + i * (rh + gap), 286, rh);
      r.style.setProperty("--c", s.color || K.ACCENT);
      const hl = h("i", "ar-lr-hl", r);
      pos(h("b", "ar-lr-n", r, `R${i + 1}`), 8, (rh - 34) / 2, 46, 34);
      const lb = txt(r, "ar-lr-l", 64, 0, 172, rh, s.label, 12, 19);
      const ok = pos(h("i", "ar-lr-ok", r, icon("check")), 246, (rh - 28) / 2, 28, 28);
      listRows.push({ r, hl, ok, lb });
    });
  }

  /* commentator booth / pod: the mascot's own spot, nothing else is drawn on it */
  const booth = pos(h("div", V ? "ar-pod" : "ar-booth", world), ...G.booth);
  const wave = (parent, n) => {
    const wv = h("div", "ar-wave qa-skip", parent);
    const r = rand(5);
    for (let i = 0; i < n; i++) {
      const b = h("i", "", wv);
      loop(b, [{ scale: "1 0.25" }, { scale: `1 ${(0.5 + r() * 0.5).toFixed(2)}` }], -r(), 0.35 + r() * 0.4, { direction: "alternate" });
    }
    return wv;
  };
  if (!V) {
    txt(booth, "ar-bh", 0, 12, 310, 26, tr("COMMENTARY BOX"), 0, 0);
    pos(h("div", "ar-desk", booth), 14, 270, 282, 20);
    pos(h("div", "ar-mic qa-skip", booth, `<svg viewBox="0 0 40 80"><rect x="12" y="4" width="16" height="28" rx="8"/><path d="M6 24v4a14 14 0 0028 0v-4M20 42v26M10 70h20"/></svg>`), 256, 192, 40, 80);
    const plate = pos(h("div", "ar-plate", booth), 14, 300, 282, 66);
    pos(h("b", "", plate), 16, 8, 160, 30).textContent = B.host;
    pos(h("span", "", plate), 16, 38, 170, 20).textContent = tr("ON THE MIC");
    pos(wave(plate, 9), 190, 16, 76, 34);
  } else {
    const plate = pos(h("div", "ar-plate", booth), 236, 24, 624, 146);
    pos(h("b", "", plate), 24, 18, 360, 56).textContent = B.host;
    pos(h("span", "", plate), 24, 80, 380, 40).textContent = tr("LIVE COMMENTARY");
    pos(wave(plate, 12), 420, 36, 170, 74);
  }

  /* the jumbotron */
  const jb = pos(h("div", "ar-jb", world), ...G.jb);
  h("div", "ar-jb-lights qa-skip", jb);
  const screen = pos(h("div", "ar-screen", jb), G.inset, G.inset, SW, SH);
  const PAGES = [];
  const mkPage = (cls) => {
    const p = h("div", "ar-page " + cls, screen);
    PAGES.push(p);
    return p;
  };

  /* play-by-play captions */
  const capBox = pos(h("div", "ar-cap", world), ...G.cap);
  if (!V) txt(capBox, "ar-cap-tab", 0, 0, 196, G.cap[3], tr("PLAY-BY-PLAY"), 0, 0);
  const CAPX = V ? 14 : 222;
  const CAPW = G.cap[2] - CAPX - (V ? 14 : 26);
  const CAPH = G.cap[3] - (V ? 28 : 22);
  const capIn = pos(h("div", "ar-cap-in", capBox), CAPX, V ? 14 : 11, CAPW, CAPH);

  let ribbon = null;
  if (!V) {
    ribbon = pos(h("div", "ar-ribbon", world), 0, 1052, W, 28);
    const trk = h("div", "tkr", ribbon);
    K.tickerItems(trk);
    ribbon.trk = trk;
  }

  /* light sweep over everything, then the host, fx and the cursor */
  const sweep = h("div", "ar-sweep see-through qa-skip", stage);
  const hostLayer = h("div", "ar-hostlayer", stage);
  const host = K.mascot(hostLayer, { size: G.hs });
  const headset = h("div", "ar-headset", host.el.querySelector(".m-bob"));
  headset.innerHTML = `<svg viewBox="0 0 100 100"><path class="band" d="M15 50 C15 0, 85 0, 85 50"/><rect x="7" y="40" width="12" height="22" rx="5"/><rect x="81" y="40" width="12" height="22" rx="5"/><path class="boom" d="M13 60 Q16 78 34 76"/><circle cx="36" cy="76" r="4.5"/></svg>`;
  const ctaLayer = V ? h("div", "ar-ctalayer", stage) : null;
  const topFx = h("div", "ar-topfx see-through qa-skip", stage);
  const curLayer = h("div", "ar-curlayer", stage);
  const cur = K.cursor(curLayer, { fill: GOLD, stroke: "#0b1020", x: V ? 900 : 1780, y: V ? 2050 : 1200 });

  /* ================= captions ================= */
  const CAPS = [];
  function chunk(tokens, max) {
    const out = [];
    let c = [];
    tokens.forEach((tk, i) => {
      c.push(i);
      const brk = /[.!?;:,]$/.test(tk.w) && c.length >= Math.ceil(max * 0.45);
      if (c.length >= max || brk) {
        out.push(c);
        c = [];
      }
    });
    if (c.length) {
      const last = out[out.length - 1];
      if (last && c.length <= 2 && last.length + c.length <= max + 2) last.push(...c);
      else out.push(c);
    }
    return out;
  }
  function captionLine(line, blockEnd) {
    if (!line || !line.tokens || !line.tokens.length) return;
    const groups = chunk(line.tokens, V ? 6 : 16);
    groups.forEach((g, gi) => {
      const el = h("div", "ar-ln", capIn);
      const inner = h("div", "ar-lt", el);
      const spans = g.map((ti, j) => {
        const tk = line.tokens[ti];
        const sp = h("span", "tok" + (tk.em ? " em" : ""), inner);
        sp.textContent = tk.w;
        if (j < g.length - 1) inner.appendChild(document.createTextNode(" "));
        return sp;
      });
      CAPS.push({ el, inner, spans, toks: g.map((ti) => line.tokens[ti]), tIn: gi === 0 ? line.start - 0.25 : line.tokens[g[0]].s - 0.1, lineEnd: line.end, blockEnd, last: gi === groups.length - 1 });
    });
  }

  /* ================= fx helpers ================= */
  function flash(t, op = 0.8, color) {
    const f = h("div", "ar-flash see-through qa-skip", topFx);
    if (color) f.style.background = color;
    anim(f, [{ opacity: 0 }, { opacity: op, offset: 0.15 }, { opacity: 0 }], t, 0.55, { ease: "out" });
  }
  function shake(t, a = 14) {
    q(t, () => anim(world, [{ translate: "0 0" }, { translate: `${a}px ${-a * 0.6}px` }, { translate: `${-a * 0.8}px ${a * 0.5}px` }, { translate: `${a * 0.4}px ${a * 0.3}px` }, { translate: "0 0" }], t, 0.34, { ease: "linear" }));
  }
  function crowdFlash(t) {
    const r = rand(K.hash("cf" + t));
    for (let i = 0; i < 22; i++) {
      const d = pos(h("i", "ar-cfl see-through", flashes), r() * W, 20 + r() * (standsH - 40), 14, 14);
      anim(d, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1.6, offset: 0.3 }, { opacity: 0, scale: 0.5 }], t + r() * 0.5, 0.28, { ease: "linear" });
    }
  }
  function cannon(t, side) {
    const x = side < 0 ? 70 : W - 70;
    const wrap = pos(h("div", "ar-cannon see-through qa-skip", topFx), x, H - 30, 0, 0);
    const r = rand(K.hash("cn" + t + side));
    const cols = [GOLD, BULL, "#ffffff", K.ACCENT, BEAR, "#6ab0ff"];
    for (let i = 0; i < 30; i++) {
      const p = h("i", "ar-cf see-through", wrap);
      const sz = 10 + r() * 12;
      p.style.cssText = `width:${sz}px;height:${sz * (r() > 0.5 ? 0.45 : 1)}px;background:${cols[i % cols.length]};opacity:0`;
      const ang = ((-90 - side * (12 + r() * 34)) * Math.PI) / 180;
      const sp = (V ? 1250 : 900) + r() * 500;
      const vx = Math.cos(ang) * sp;
      const vy = Math.sin(ang) * sp;
      const T1 = 1.7;
      const g = V ? 1500 : 1100;
      const kf = [0, 0.2, 0.4, 0.6, 0.8, 1].map((f) => {
        const tt = f * T1;
        return { translate: `${(vx * tt * 0.7).toFixed(0)}px ${(vy * tt + 0.5 * g * tt * tt).toFixed(0)}px`, rotate: `${(r() * 900 * f).toFixed(0)}deg`, opacity: f < 0.75 ? 1 : 0, offset: f };
      });
      anim(p, kf, t + r() * 0.12, T1, { ease: "linear", fill: "forwards" });
    }
    cue(t, "pop", 0.8);
  }
  function fireworks(t, n = 3) {
    const r = rand(K.hash("fw" + t));
    for (let i = 0; i < n; i++) K.burst(topFx, 200 + r() * (W - 400), 120 + r() * (H * 0.35), t + i * 0.22, { kind: "spark", n: 22, dist: 220, size: 14, colors: [GOLD, "#ffffff", K.ACCENT, BULL], sound: i === 0 });
  }
  function tele(r, t0, t1) {
    if (!r || t1 <= t0 + 0.2) return;
    const pd = 10;
    const x = clamp(r.x - pd, 6, W - 30);
    const y = clamp(r.y - pd, 6, H - 30);
    const w = Math.min(r.w + 2 * pd, W - 6 - x);
    const hh = Math.min(r.h + 2 * pd, H - 6 - y);
    const sv = pos(h("div", "ar-tele see-through qa-skip", topFx), x, y, w, hh);
    const per = Math.round(2 * (w + hh));
    sv.innerHTML = `<svg width="${Math.round(w)}" height="${Math.round(hh)}"><rect x="3" y="3" width="${Math.round(w - 6)}" height="${Math.round(hh - 6)}" rx="22" fill="none" stroke="${GOLD}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${per}" stroke-dashoffset="${per}"/></svg>`;
    anim(sv.querySelector("rect"), [{ strokeDashoffset: per }, { strokeDashoffset: 0 }], t0, 0.45, { ease: "out" });
    anim(sv, [{ opacity: 1 }, { opacity: 0 }], t1, 0.3, { fill: "forwards" });
  }

  /* tug of war (bulls vs bears power meter) */
  const TUGS = [];
  const tugAt = (t, v) => TUGS.push({ t, v: clamp(v, -0.9, 0.9) });
  const tugNudge = (t, d) => TUGS.push({ t, d });
  function tugV(t) {
    let c = 0;
    for (const k of TUGS) {
      if (k.t > t) break;
      const target = k.v !== undefined ? k.v : clamp((k.base ?? 0) + k.d, -0.9, 0.9);
      c = lerp(c, target, easeOut(prog(t, k.t, k.t + 1.0)));
    }
    return clamp(c + Math.sin(t * 2.3) * 0.035 + Math.sin(t * 5.7) * 0.015, -0.96, 0.96);
  }

  /* host actions are queued and applied in time order (the kit's animations must be created chronologically) */
  const react = (t, kind) => RX.push({ t, kind });
  const morph = (t, shape) =>
    q(t, () => {
      host.morph(t, shape);
      anim(headset, [{ opacity: shape === "owl" ? 1 : 0 }], t, 0.25, { fill: "forwards" });
    });
  const hop = (t) => q(t, () => host.hop(t));
  const placeHost = (t, dur, x, y, s, ease) => q(t, () => host.place(t, dur, x, y, s, ease));

  /* ================= per-kind visuals: each fills vis (VW × VH) and returns cue items ================= */
  function bStory(s, vis) {
    const v = s.visual;
    const items = {};
    const slot = pick(["story", "topic", "gallery-0"], false);
    let hf;
    let cx;
    let cy;
    let cw;
    let ch;
    if (!V) {
      const f = slot ? frame(slot, VW * 0.5, VH, VW * 0.3) : { w: VW * 0.34, h: VH };
      hf = pic(slot, vis, "ar-hero", 0, (VH - f.h) / 2, f.w, f.h, true);
      cx = f.w + 26;
      cy = 0;
      cw = VW - cx;
      ch = VH;
    } else {
      const f = slot ? frame(slot, VW, VH * 0.5, VW * 0.62) : { w: VW, h: VH * 0.4 };
      hf = pic(slot, vis, "ar-hero", (VW - f.w) / 2, 0, f.w, f.h, true);
      cx = 0;
      cy = f.h + 16;
      cw = VW;
      ch = VH - cy;
    }
    const tag = pos(h("div", "ar-tag", vis, `<i></i>${esc(tr("BREAKING"))}`), parseFloat(hf.el.style.left) + 14, parseFloat(hf.el.style.top) + 14, 176, 38);
    const c = card(vis, "ar-headcard", cx, cy, cw, ch);
    const P = V ? 20 : 28;
    const src = pos(h("div", "ar-src", c), P, P, cw - 2 * P, 40);
    K.mono(v.lead.source, src, "mono ar-mono");
    h("div", "ar-srct", src, `${esc(v.lead.source)} <em>· ${esc(v.lead.ago)}</em>`);
    const covH = V ? 64 : 90;
    const whyH = V ? 0 : 56;
    const tTop = P + 40 + 14;
    const tH = ch - tTop - covH - (whyH ? whyH + 14 : 0) - P - 14;
    const ttl = txt(c, "ar-ht", P, tTop, cw - 2 * P, tH, v.lead.title, 18, V ? 36 : 44);
    const cov = pos(h("div", "ar-cov", c), P, tTop + tH + 14, cw - 2 * P, covH);
    const cv = h("b", "ar-cv", cov, "0");
    h("span", "ar-cvl", cov, esc(tr("outlets on it")));
    const avs = h("div", "avs ar-avs", cov);
    const av = [...new Set([v.lead.source, ...(v.related || []).map((r) => r.source)])].slice(0, 5).map((x) => K.mono(x, avs, "mono round"));
    items.lead = {
      el: c,
      rev(t) {
        if (hf.img) K.kenBurns(hf.img, t - 0.5, 18);
        anim(ttl, [{ opacity: 0.25, translate: "0 18px" }, { opacity: 1, translate: "0 0" }], t - 0.1, 0.5);
        anim(tag, [{ scale: 1.6 }, { scale: 1 }], t, 0.35, { ease: "spring" });
        cue(t, "whoosh", 0.5);
      },
    };
    items.coverage = {
      el: cov,
      rev(t) {
        hook((tt) => (cv.textContent = Math.round(easeOut(prog(tt, t, t + 1.1)) * (v.outlets || 0))));
        anim(av, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], t + 0.1, 0.35, { stagger: 0.08, ease: "spring" });
        cue(t, "rise", 0.5);
        crowdFlash(t);
      },
    };
    if (whyH) {
      const why = pos(h("div", "ar-why", c), P, ch - P - whyH, cw - 2 * P, whyH);
      const wi = h("i", "ar-wi", why, icon("eye"));
      h("b", "", why, esc(v.category || tr("Top story")));
      h("span", "", why, esc(tr("All eyes on it")));
      items.why = {
        el: why,
        rev(t) {
          anim(wi, [{ scale: 0.5, rotate: "-20deg" }, { scale: 1, rotate: "0deg" }], t, 0.5, { ease: "spring" });
          cue(t, "tick", 0.5);
        },
      };
    }
    return items;
  }

  function bMarket(s, vis) {
    const v = s.visual;
    const items = {};
    const up = v.changePct >= 0;
    const col = up ? BULL : BEAR;
    const CW = V ? VW : Math.round(VW * 0.6);
    const CH = V ? Math.round(VH * 0.6) : VH;
    const c = card(vis, "ar-chart", 0, 0, CW, CH);
    const P = V ? 20 : 26;
    const hd = pos(h("div", "ar-chh", c), P, P - 6, CW - 2 * P, 48);
    h("div", "ar-chs", hd, `${esc(v.symbol)} <em>${esc(up2(tr(v.seriesLabel || "")))}</em>`);
    const rec = h("div", "ar-rec", hd, `<i></i>${esc(tr("INSTANT REPLAY"))}`);
    const prH = V ? 58 : 70;
    const prr = pos(h("div", "ar-prr", c), P, P + 46, CW - 2 * P, prH);
    const pr = h("div", "ar-pr", prr, esc(K.fmtMoney(v.prevClose, v.currency)));
    const pcp = h("div", `ar-pcp ${up ? "up" : "down"}`, prr, `${icon(up ? "up" : "down")}<span>0.00%</span>`);
    const pcs = pcp.querySelector("span");
    const sx = P;
    const sy = P + 46 + prH + 14;
    const sw = CW - 2 * P;
    const sh = CH - sy - P - 24;
    const pts = v.series && v.series.length > 1 ? v.series : [v.prevClose, v.price];
    const mn = Math.min(...pts, v.prevClose);
    const mx = Math.max(...pts, v.prevClose);
    const X = (k) => (k / (pts.length - 1)) * sw;
    const Y = (p) => 10 + (sh - 20) * (1 - (p - mn) / (mx - mn || 1));
    const d = pts.map((p, k) => `${k ? "L" : "M"}${X(k).toFixed(1)},${Y(p).toFixed(1)}`).join("");
    const gid = "ag" + K.hash(s.id + sw);
    const wrap = pos(h("div", "ar-svgw", c), sx, sy, sw, sh + 24);
    let grid = "";
    for (let g = 1; g < 4; g++) grid += `<line class="gl" x1="0" x2="${sw}" y1="${((sh * g) / 4).toFixed(1)}" y2="${((sh * g) / 4).toFixed(1)}"/>`;
    const ex = X(pts.length - 1).toFixed(1);
    const ey = Y(pts[pts.length - 1]).toFixed(1);
    wrap.innerHTML = `<svg width="${sw}" height="${sh}" viewBox="0 0 ${sw} ${sh}" style="overflow:visible"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".42"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>${grid}
      <line class="pv" x1="0" x2="${sw}" y1="${Y(v.prevClose).toFixed(1)}" y2="${Y(v.prevClose).toFixed(1)}"/>
      <path class="area" d="${d}L${sw},${sh}L0,${sh}Z" fill="url(#${gid})"/>
      <path class="ln" d="${d}" fill="none" stroke="${col}" stroke-width="${V ? 5 : 4.5}" stroke-linejoin="round" stroke-linecap="round"/>
      <circle class="end" cx="${ex}" cy="${ey}" r="8" fill="${col}"/><circle class="endp" cx="${ex}" cy="${ey}" r="8" fill="none" stroke="${col}" stroke-width="3"/></svg>`;
    const ph = pos(h("div", "ar-playhead", wrap), 0, 0, 3, sh);
    txt(wrap, "ar-note", 0, sh + 2, sw, 22, `${tr("Prev close")} ${K.fmtMoney(v.prevClose, v.currency)}`, 0, 0);
    let iH = 0;
    let iL = 0;
    pts.forEach((p, k) => {
      if (p > pts[iH]) iH = k;
      if (p < pts[iL]) iL = k;
    });
    const iE = pts.length - 1;
    const near = (a, b) => Math.abs(X(a) - X(b)) < 200 && Math.abs(Y(pts[a]) - Y(pts[b])) < 70;
    const LW = V ? 190 : 176;
    const mks = [];
    const addMk = (k, label, cls, above) => {
      const x = clamp(X(k) - LW / 2, 0, sw - LW);
      const y = above ? Math.max(0, Y(pts[k]) - 46) : Math.min(sh - 34, Y(pts[k]) + 16);
      const m = txt(wrap, "ar-mk " + cls, x, y, LW, 32, label, 0, 0);
      let dot = null;
      if (k !== iE) dot = pos(h("i", "ar-mkd " + cls, wrap), X(k) - 8, Y(pts[k]) - 8, 16, 16);
      mks.push({ m, dot, k });
    };
    const endAbove = Y(pts[iE]) > sh * 0.45;
    addMk(iE, `${tr("NOW")} ${K.fmtMoney(pts[iE], v.currency)}`, up ? "up" : "down", endAbove);
    if (!near(iH, iE)) addMk(iH, `${tr("HIGH")} ${K.fmtMoney(pts[iH], v.currency)}`, "hi", Y(pts[iH]) > 50);
    if (!near(iL, iE) && !near(iL, iH)) addMk(iL, `${tr("LOW")} ${K.fmtMoney(pts[iL], v.currency)}`, "lo", Y(pts[iL]) > sh - 60);
    mks.sort((a, b) => a.k - b.k);
    items.chart = {
      el: c,
      rev(t) {
        const ln = wrap.querySelector(".ln");
        const ar = wrap.querySelector(".area");
        const en = wrap.querySelector(".end");
        const ep = wrap.querySelector(".endp");
        const L = ln.getTotalLength();
        ln.style.strokeDasharray = L;
        const D = 2.0;
        anim(ln, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], t, D, { ease: "linear" });
        anim(ar, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], t, D, { ease: "linear" });
        anim(ph, [{ translate: "0 0", opacity: 1 }, { translate: `${sw}px 0`, opacity: 1 }], t, D, { ease: "linear" });
        anim(ph, [{ opacity: 1 }, { opacity: 0 }], t + D, 0.3, { fill: "forwards" });
        [en, ep].forEach((e) => ((e.style.transformBox = "fill-box"), (e.style.transformOrigin = "center")));
        anim(en, [{ opacity: 0, scale: 0 }, { opacity: 1, scale: 1 }], t + D - 0.1, 0.3, { ease: "spring" });
        anim(ep, [{ opacity: 0 }], 0, 0.01, { fill: "forwards" });
        loop(ep, [{ scale: 1, opacity: 0.8 }, { scale: 3.4, opacity: 0 }], t + D + 0.1, 1.3, { ease: "out", fill: "forwards" });
        mks.forEach((m) => {
          const tm = t + D * (X(m.k) / sw);
          anim(m.m, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], tm, 0.35, { ease: "spring" });
          if (m.dot) anim(m.dot, [{ opacity: 0, scale: 0 }, { opacity: 1, scale: 1 }], tm, 0.3, { ease: "spring" });
          cue(tm, "blip", 0.5);
        });
        hook((tt) => {
          const qq = prog(tt, t, t + D);
          pr.textContent = K.fmtMoney(lerp(v.prevClose, v.price, qq), v.currency);
          pcs.textContent = (up ? "+" : "−") + Math.abs(lerp(0, v.changePct, qq)).toFixed(2) + "%";
        });
        cue(t + 0.05, "rise", 0.6);
        tugAt(t + D, up ? 0.3 + Math.min(0.5, v.changePct / 8) : -0.3 + Math.max(-0.5, v.changePct / 8));
        react(t + D, up ? "yay" : "oops");
      },
    };
    loop(rec.querySelector("i"), [{ opacity: 1 }, { opacity: 0.15 }], 0, 0.9, { ease: "linear" });

    const panels = [];
    if (v.indices && v.indices.length) panels.push("compare");
    panels.push("range");
    if (v.volume && v.avgVolume) panels.push("volume");
    if (v.quarters && v.quarters.length >= 4) panels.push("income");
    let areas;
    if (!V) {
      const x0 = CW + 22;
      const w0 = VW - x0;
      const need = { compare: 66 + Math.min(4, (v.indices || []).length + 1) * 46, range: 132, volume: 132, income: 160 };
      while (panels.reduce((a, k) => a + need[k], 0) + (panels.length - 1) * 18 > VH && panels.length > 1) panels.pop();
      const extra = (VH - panels.reduce((a, k) => a + need[k], 0) - (panels.length - 1) * 18) / panels.length;
      let y = 0;
      areas = panels.map((k) => {
        const a = { k, x: x0, y, w: w0, h: need[k] + extra };
        y += a.h + 18;
        return a;
      });
    } else {
      const ps = panels.slice(0, 2);
      const y0 = CH + 16;
      const w0 = (VW - 16 * (ps.length - 1)) / ps.length;
      areas = ps.map((k, j) => ({ k, x: j * (w0 + 16), y: y0, w: w0, h: VH - y0 }));
    }
    const heads = { compare: "Head to head", range: v.low52 && v.high52 ? "52-week range" : "Today's range", volume: "Crowd size · volume", income: "Quarterly revenue" };
    areas.forEach((a) => {
      const p = card(vis, "ar-mp", a.x, a.y, a.w, a.h);
      const ip = V ? 16 : 20;
      txt(p, "ar-h6", ip, ip - 4, a.w - 2 * ip, 26, up2(tr(heads[a.k])), 12, 17);
      const top = ip + 30;
      const ah = a.h - top - ip;
      const aw = a.w - 2 * ip;
      if (a.k === "compare") {
        const rows = [{ name: v.symbol, changePct: v.changePct }, ...v.indices];
        const rr = rows.slice(0, Math.max(1, Math.floor(ah / 40)));
        const mxA = Math.max(...rr.map((r) => Math.abs(r.changePct)), 0.5);
        const rowH = ah / rr.length;
        const nw = V ? 110 : 132;
        const vw2 = V ? 96 : 104;
        const fills = rr.map((r, j) => {
          const row = pos(h("div", "ar-cmp", p), ip, top + j * rowH, aw, rowH);
          txt(row, "ar-cmpn" + (j === 0 ? " me" : ""), 0, (rowH - 30) / 2, nw, 30, r.name, 12, V ? 20 : 19);
          const trk = pos(h("div", "ar-cmpt", row), nw + 10, rowH / 2 - 8, aw - nw - vw2 - 20, 16);
          h("i", "mid", trk);
          const f = h("i", "f " + (r.changePct >= 0 ? "pos" : "neg"), trk);
          f.style.width = `${(Math.abs(r.changePct) / mxA) * 50}%`;
          txt(row, "ar-cmpv " + (r.changePct >= 0 ? "pos" : "neg"), aw - vw2, (rowH - 30) / 2, vw2, 30, K.fmtPct(r.changePct), 12, V ? 20 : 19);
          return f;
        });
        items.compare = {
          el: p,
          rev(t) {
            anim(fills, [{ scale: "0 1" }, { scale: "1 1" }], t, 0.7, { stagger: 0.18 });
            cue(t, "whoosh", 0.4);
          },
        };
      } else if (a.k === "range") {
        const has52 = v.low52 && v.high52;
        const lo = has52 ? v.low52 : v.dayLow;
        const hi = has52 ? v.high52 : v.dayHigh;
        const f = clamp((v.price - lo) / (hi - lo || 1), 0.01, 0.99);
        const ty = top + Math.max(8, (ah - 64) / 2);
        pos(h("div", "ar-rg", p), ip, ty + 10, aw, 14);
        const mk = pos(h("i", "ar-rgm " + (up ? "up" : "down"), p), ip + f * aw - 4, ty, 8, 34);
        txt(p, "ar-rgl", ip, ty + 38, aw / 2, 26, K.fmtMoney(lo, v.currency), 11, V ? 20 : 18);
        txt(p, "ar-rgl r", ip + aw / 2, ty + 38, aw / 2, 26, K.fmtMoney(hi, v.currency), 11, V ? 20 : 18);
        items.range = {
          el: p,
          rev(t) {
            anim(mk, [{ translate: `${((0.5 - f) * aw).toFixed(0)}px 0`, scale: "1 0.2" }, { translate: "0 0", scale: "1 1" }], t, 1.1, { ease: "springSoft" });
            cue(t, "tick", 0.5);
          },
        };
      } else if (a.k === "volume") {
        const rowH = ah / 2;
        const mxV = Math.max(v.volume, v.avgVolume);
        const bars = [
          [tr("Today"), v.volume],
          [tr("30-day avg"), v.avgVolume],
        ].map(([lb, val], j) => {
          const row = pos(h("div", "ar-vol", p), ip, top + j * rowH, aw, rowH);
          txt(row, "ar-voll", 0, (rowH - 28) / 2, 130, 28, up2(lb), 11, 16);
          const trk = pos(h("div", "ar-volt", row), 140, rowH / 2 - 9, aw - 140 - 86, 18);
          const f = h("i", "f" + (j ? " avg" : ""), trk);
          f.style.width = `${(val / mxV) * 100}%`;
          txt(row, "ar-volv", aw - 80, (rowH - 28) / 2, 80, 28, fmtVol(val), 12, 20);
          return f;
        });
        items.volume = {
          el: p,
          rev(t) {
            anim(bars, [{ scale: "0 1" }, { scale: "1 1" }], t, 0.8, { stagger: 0.2 });
            cue(t, "rise", 0.4);
          },
        };
      } else if (a.k === "income") {
        const qs = v.quarters.slice(-6);
        const mxq = Math.max(...qs.map((x) => x.revenue || 0), 1);
        const bw = (aw - (qs.length - 1) * 10) / qs.length;
        const qb = qs.map((x, j) => {
          const b = pos(h("i", "ar-qb", p), ip + j * (bw + 10), top + ah - ah * ((x.revenue || 0) / mxq), bw, ah * ((x.revenue || 0) / mxq));
          return b;
        });
        items.income = {
          el: p,
          rev(t) {
            anim(qb, [{ scale: "1 0" }, { scale: "1 1" }], t, 0.6, { stagger: 0.1 });
            cue(t, "rise", 0.4);
          },
        };
      }
    });
    return items;
  }

  function rocket(parent, x, y, t) {
    const r = pos(h("div", "ar-rocket see-through qa-skip", parent), x, y, 46, 46);
    r.innerHTML = `<svg viewBox="0 0 24 24">${K.ICON.rocket}</svg><i></i>`;
    anim(r, [{ opacity: 0, translate: "0 0", scale: 0.6 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.7 }, { opacity: 0, translate: "90px -240px", scale: 1.1 }], t, 1.1, { ease: "in" });
  }

  function bNumbers(s, vis) {
    const st = (s.visual.stats || []).slice(0, 6);
    const n = Math.max(1, st.length);
    const items = {};
    const A = { x: 0, y: 0, w: VW, h: VH };
    let P = null;
    let cols;
    if (!V) {
      if (n >= 5) cols = 3;
      else {
        cols = n <= 1 ? 1 : 2;
        A.w = Math.round(VW * 0.64);
        P = { x: A.w + 24, y: 0, w: VW - A.w - 24, h: VH };
      }
    } else {
      cols = n <= 1 ? 1 : 2;
      if (n <= 2) {
        A.h = Math.round(VH * 0.42);
        P = { x: 0, y: A.h + 16, w: VW, h: VH - A.h - 16 };
      }
    }
    const rows = Math.ceil(n / cols);
    const g = 18;
    const tw = (A.w - (cols - 1) * g) / cols;
    const th = (A.h - (rows - 1) * g) / rows;
    st.forEach((x, k) => {
      const c = k % cols;
      const r = Math.floor(k / cols);
      const inRow = Math.min(cols, n - r * cols);
      const off = ((cols - inRow) * (tw + g)) / 2;
      const tx = A.x + off + c * (tw + g);
      const ty = A.y + r * (th + g);
      const tile = pos(h("div", `ar-tile ${x.tone || "flat"}`, vis), tx, ty, tw, th);
      h("i", "ar-split", tile);
      txt(tile, "ar-tl2", 18, 12, tw - 36, 24, `${tr("STAT")} ${pad2(k + 1)}`, 0, 0);
      const bigH = Math.min(th * 0.46, 130);
      const big = txt(tile, "ar-tbig", 18, (th - bigH) / 2 + 4, tw - 36, bigH, x.big, 24, V ? 92 : 96);
      txt(tile, "ar-tsm", 18, th - 44, tw - 36, 30, up2(tr(x.small)), 12, V ? 22 : 20);
      items[`stat-${k}`] = {
        el: tile,
        rev(t) {
          anim(tile, [{ rotate: "x 90deg" }, { rotate: "x 0deg" }], t - 0.1, 0.55, { ease: "spring" });
          K.countUp(big, x.big, t + 0.05, 0.9);
          rocket(vis, tx + tw - 70, ty + th - 60, t + 0.2);
          cue(t, "rise", 0.45);
          cue(t + 0.1, "tick", 0.5);
          if (x.tone === "up") tugNudge(t, 0.15);
          if (x.tone === "down") tugNudge(t, -0.15);
        },
      };
    });
    if (P) {
      const sl = pick(["market", "topic", "hq", "logo", "gallery-1"]);
      if (sl) {
        const f = frame(sl, P.w, P.h, P.w * 0.55);
        const im = pic(sl, vis, "ar-side", P.x + (P.w - f.w) / 2, P.y + (P.h - f.h) / 2, f.w, f.h, true);
        if (im.img) K.kenBurns(im.img, 0, total);
      }
    }
    return items;
  }

  function bDrivers(s, vis) {
    const v = s.visual;
    const items = {};
    const ds = (v.drivers || []).slice(0, 3);
    const n = Math.max(1, ds.length);
    const MH = V ? 144 : 148;
    const AH = VH - MH - 18;
    ds.forEach((dv, k) => {
      const team = dv.tone === "support" ? ["bull", tr("BULLS")] : dv.tone === "pressure" ? ["bear", tr("BEARS")] : ["flat", tr("TOSS-UP")];
      const slot = pick([`driver-${k}`, `gallery-${3 + k}`, "market", "topic"]);
      let c;
      let badge;
      let im;
      if (!V) {
        const cw = (VW - (n - 1) * 20) / n;
        c = card(vis, `ar-player ${team[0]}`, k * (cw + 20), 0, cw, AH);
        const imH = Math.round(AH * 0.46);
        const f = slot ? frame(slot, cw - 24, imH, (cw - 24) * 0.55) : { w: cw - 24, h: imH };
        im = pic(slot, c, "ar-pl-img", 12 + (cw - 24 - f.w) / 2, 12 + (imH - f.h) / 2, f.w, f.h);
        const ry = 12 + imH + 12;
        pos(h("b", "ar-jersey", c, `#${k + 1}`), 14, ry, 54, 34);
        txt(c, "ar-pos", 76, ry + 2, cw - 76 - 140, 30, up2(dv.category), 11, 15);
        badge = txt(c, "ar-team " + team[0], cw - 132, ry, 118, 34, team[1], 11, 16);
        const tt = txt(c, "ar-plt", 16, ry + 46, cw - 32, AH - ry - 46 - 44, dv.title, 0, 0);
        K.clampLines(tt, Math.max(1, Math.floor((AH - ry - 46 - 44) / 29)));
        txt(c, "ar-plm", 16, AH - 36, cw - 32, 24, `${dv.source} · ${dv.ago} · ${dv.outlets} ${tr(dv.outlets === 1 ? "outlet" : "outlets")}`, 0, 0);
      } else {
        const rh = (AH - (n - 1) * 12) / n;
        c = card(vis, `ar-player row ${team[0]}`, 0, k * (rh + 12), VW, rh);
        const f = slot ? frame(slot, 230, rh - 20, 150) : { w: 180, h: rh - 20 };
        im = pic(slot, c, "ar-pl-img", 10, (rh - f.h) / 2, f.w, f.h);
        const x0 = f.w + 26;
        pos(h("b", "ar-jersey", c, `#${k + 1}`), x0, 12, 54, 34);
        badge = txt(c, "ar-team " + team[0], VW - 150, 12, 136, 34, team[1], 11, 18);
        txt(c, "ar-pos", x0 + 62, 14, VW - 150 - x0 - 72, 30, up2(dv.category), 11, 18);
        const tt = txt(c, "ar-plt", x0, 54, VW - x0 - 16, rh - 62, dv.title, 0, 0);
        K.clampLines(tt, Math.max(1, Math.floor((rh - 62) / 32)));
      }
      items[`driver-${k}`] = {
        el: c,
        rev(t) {
          anim(c, [{ scale: 0.92, filter: "brightness(0.45)" }, { scale: 1, filter: "brightness(1)" }], t - 0.1, 0.45, { ease: "spring" });
          anim(badge, [{ scale: 2.2, rotate: "-12deg" }, { scale: 1, rotate: "0deg" }], t + 0.5, 0.35, { ease: "spring" });
          if (im.img) K.kenBurns(im.img, t - 0.5, 10);
          cue(t + 0.5, "tick", 0.6);
          if (team[0] !== "flat") tugNudge(t + 0.5, team[0] === "bull" ? 0.22 : -0.22);
        },
      };
    });
    const m = card(vis, "ar-meter", 0, VH - MH, VW, MH);
    const lw = V ? 170 : 200;
    txt(m, "ar-mt bull", 20, 22, lw, 44, tr("BULLS"), 0, 0);
    txt(m, "ar-mt bear r", VW - 20 - lw, 22, lw, 44, tr("BEARS"), 0, 0);
    const tw = VW - 2 * lw - 80;
    const trk = pos(h("div", "ar-mtrk", m), lw + 40, 30, tw, 28);
    const gf = h("i", "ar-mgf", trk);
    const kn = h("i", "ar-mkn", trk);
    const leanCls = v.lean === "negative" ? "neg" : v.lean === "positive" ? "pos" : "";
    const lean = pos(h("div", "ar-lean", m), 20, MH - 56, VW - 40, 40);
    lean.innerHTML = `${esc(up2(tr("Today's news leans")))} <b class="${leanCls}">${esc(up2(tr(v.lean || "mixed")))}</b>`;
    const f = clamp(0.5 + (v.net || 0) / 6, 0.08, 0.92);
    items.meter = {
      el: m,
      rev(t) {
        anim(gf, [{ width: "50%" }, { width: `${(f * 100).toFixed(1)}%` }], t, 1.3, { ease: "springSoft" });
        anim(kn, [{ left: "50%" }, { left: `${(f * 100).toFixed(1)}%` }], t, 1.3, { ease: "springSoft" });
        cue(t, "boom", 0.6);
        tugAt(t + 0.2, (f - 0.5) * 2);
        react(t + 0.3, f >= 0.5 ? "yay" : "oops");
      },
    };
    return items;
  }

  function bTrends(s, vis) {
    const v = s.visual;
    const items = {};
    const th = (v.themes || []).slice(0, 5);
    const n = Math.max(1, th.length);
    const LW = V ? VW : Math.round(VW * 0.56);
    const LH = V ? Math.round(VH * 0.56) : VH;
    const bp = card(vis, "ar-noise", 0, 0, LW, LH);
    const P = V ? 18 : 24;
    txt(bp, "ar-h6", P, P - 4, LW * 0.6, 26, up2(tr("Crowd noise")), 12, 18);
    txt(bp, "ar-h6 r", LW * 0.4, P - 4, LW * 0.6 - P, 26, `${v.total} ${up2(tr("headlines"))}`, 12, 18);
    const mx = Math.max(1, ...th.map((x) => x.count));
    const gap = 16;
    const cw = (LW - 2 * P - (n - 1) * gap) / n;
    const top = P + 34;
    const labH = V ? 40 : 46;
    const barH = LH - top - 30 - labH - P - 8;
    const cols = th.map((x, k) => {
      const cx = P + k * (cw + gap);
      const cnt = txt(bp, "ar-ncnt", cx, top, cw, 30, "0", 0, 0);
      const hh = Math.max(12, (barH * x.count) / mx);
      const bar = pos(h("i", "ar-nbar" + (k === 0 ? " top" : ""), bp), cx + cw * 0.12, top + 34 + barH - hh, cw * 0.76, hh);
      txt(bp, "ar-nlab", cx - 4, LH - P - labH, cw + 8, labH, x.term, 11, V ? 22 : 21);
      return { cnt, bar, x };
    });
    items.bars = {
      el: bp,
      rev(t) {
        cols.forEach((c, k) => {
          const tk = t + k * 0.15;
          anim(c.bar, [{ scale: "1 0" }, { scale: "1 1.06", offset: 0.75 }, { scale: "1 1" }], tk, 0.8);
          hook((tt) => (c.cnt.textContent = Math.round(easeOut(prog(tt, tk, tk + 0.8)) * c.x.count)));
        });
        cue(t, "rise", 0.6);
        crowdFlash(t + 0.4);
      },
    };
    items["bar-0"] = {
      el: bp,
      rev(t) {
        cols.slice(1, 3).forEach((c, k) => anim(c.bar, [{ filter: "brightness(1)" }, { filter: "brightness(1.8)" }, { filter: "brightness(1)" }], t + k * 0.5, 0.6, { ease: "inOut" }));
        cue(t, "blip", 0.5);
      },
    };
    let sx = 0;
    let sy = LH + 16;
    let sw = VW;
    let sh2 = VH - LH - 16;
    if (!V) {
      sx = LW + 24;
      sw = VW - sx;
      sy = 0;
      sh2 = VH;
      const sl = pick(["trends", "topic", "gallery-2"]);
      if (sl) {
        const f = frame(sl, sw, VH * 0.44, sw * 0.6);
        const im = pic(sl, vis, "ar-side", sx + (sw - f.w) / 2, 0, f.w, f.h, true);
        if (im.img) K.kenBurns(im.img, 0, total);
        sy = f.h + 18;
        sh2 = VH - sy;
      }
    }
    const sp = card(vis, "ar-search", sx, sy, sw, sh2);
    const ip = V ? 16 : 20;
    txt(sp, "ar-h6", ip, ip - 4, sw - 2 * ip, 26, up2(tr("What the crowd is chanting")), 12, 17);
    const sb = pos(h("div", "ar-sbox", sp, icon("search")), ip, ip + 30, sw - 2 * ip, 52);
    const sq = h("span", "ar-sq", sb);
    h("span", "ar-scaret", sb);
    const qtxt = B.topic.toLowerCase();
    const room = Math.max(1, Math.floor((sh2 - ip - 30 - 52 - 10 - ip) / 44));
    const sugg = (v.searches || []).slice(0, Math.min(5, room)).map((x, k) => {
      const r = pos(h("div", "ar-sugg", sp, icon("search")), ip, ip + 30 + 62 + k * 44, sw - 2 * ip, 40);
      const lower = x.toLowerCase();
      h("span", "", r, lower.startsWith(qtxt) ? `${esc(x.slice(0, qtxt.length))}<b>${esc(x.slice(qtxt.length))}</b>` : `<b>${esc(x)}</b>`);
      return r;
    });
    items.search = {
      el: sp,
      rev(t) {
        hook((tt) => (sq.textContent = qtxt.slice(0, Math.floor(clamp((tt - t) / 0.06, 0, qtxt.length)))));
        for (let k = 0; k < qtxt.length; k += 2) cue(t + k * 0.06, "key", 0.5);
        const t2 = t + qtxt.length * 0.06 + 0.15;
        anim(sugg, [{ translate: "-20px 0", filter: "brightness(0.5)" }, { translate: "0 0", filter: "brightness(1)" }], t2, 0.35, { stagger: 0.1 });
        sugg.slice(0, 2).forEach((sg, k) => anim(sg, [{ backgroundColor: "rgba(255,200,61,0)" }, { backgroundColor: "rgba(255,200,61,0.18)" }, { backgroundColor: "rgba(255,200,61,0)" }], t2 + 0.5 + k * 1.2, 1.2, { ease: "inOut" }));
      },
    };
    return items;
  }

  function bProfile(s, vis) {
    const v = s.visual;
    const items = {};
    const fs = (v.facts || []).slice(0, 7);
    const n = Math.max(1, fs.length);
    const slot = pick([v.image, "portrait", "hq", "logo", "topic"]);
    let cx = 0;
    let cy = 0;
    let cw = VW;
    let ch = VH;
    if (slot) {
      if (!V) {
        const f = frame(slot, VW * 0.42, VH, VW * 0.26);
        const im = pic(slot, vis, "ar-hero", 0, (VH - f.h) / 2, f.w, f.h, true);
        if (im.img) K.kenBurns(im.img, 0, total);
        cx = f.w + 24;
        cw = VW - cx;
      } else {
        const f = frame(slot, VW, VH * 0.36, VW * 0.5);
        const im = pic(slot, vis, "ar-hero", (VW - f.w) / 2, 0, f.w, f.h, true);
        if (im.img) K.kenBurns(im.img, 0, total);
        cy = f.h + 14;
        ch = VH - cy;
      }
    }
    const c = card(vis, "ar-tape", cx, cy, cw, ch);
    const P = V ? 18 : 24;
    txt(c, "ar-h6 gold", P, P - 4, cw - 2 * P, 28, up2(tr("Tale of the tape")), 12, 19);
    let top = P + 30;
    if (v.description && ch > 300) {
      txt(c, "ar-pdesc", P, top, cw - 2 * P, 30, v.description, 13, 20);
      top += 38;
    }
    const rh = (ch - top - P) / n;
    const lw = V ? 210 : 220;
    fs.forEach((f, k) => {
      const r = pos(h("div", "ar-fact", c), P, top + k * rh, cw - 2 * P, rh);
      const hl = h("i", "ar-fhl", r);
      txt(r, "ar-fl", 12, (rh - 24) / 2, lw - 20, 24, up2(tr(f.label)), 10, V ? 17 : 15);
      const fv = txt(r, "ar-fv", lw, 3, cw - 2 * P - lw - 12, rh - 6, f.value, 13, V ? 30 : 30);
      items[`fact-${k}`] = {
        el: r,
        rev(t) {
          anim(hl, [{ opacity: 0, scale: "0 1" }, { opacity: 1, scale: "1 1" }], t - 0.1, 0.35);
          anim(hl, [{ opacity: 1 }, { opacity: 0.25 }], t + 1.6, 0.5, { fill: "forwards" });
          anim(fv, [{ translate: "-16px 0", filter: "brightness(2)" }, { translate: "0 0", filter: "brightness(1)" }], t - 0.1, 0.45, { ease: "spring" });
          cue(t, "tick", 0.45);
        },
      };
    });
    return items;
  }

  function bPeople(s, vis) {
    const pp = (s.visual.people || []).slice(0, 6);
    const n = Math.max(1, pp.length);
    const items = {};
    const cols = V ? Math.min(3, n) : n;
    const rows = Math.ceil(n / cols);
    const g = 16;
    const cw = (VW - (cols - 1) * g) / cols;
    const chh = (VH - (rows - 1) * g) / rows;
    pp.forEach((p, k) => {
      const c = k % cols;
      const r = Math.floor(k / cols);
      const el = card(vis, "ar-roster", c * (cw + g), r * (chh + g), cw, chh);
      const imH = chh - (V ? 78 : 92);
      const slot = p.slot && IMG[p.slot] ? p.slot : null;
      if (slot) used[slot] = 1;
      let im = null;
      if (slot) {
        const f = frame(slot, cw - 16, imH, (cw - 16) * 0.7);
        im = pic(slot, el, "ar-rs-img", 8 + (cw - 16 - f.w) / 2, 8, f.w, f.h).img;
      } else pos(h("div", "ar-ini", el, esc(K.initials(p.name))), 8, 8, cw - 16, imH);
      txt(el, "ar-rsn", 12, chh - (V ? 70 : 82), cw - 24, V ? 34 : 38, p.name, 13, V ? 26 : 26);
      txt(el, "ar-rsr", 12, chh - (V ? 34 : 42), cw - 24, 26, p.role, 10, 17);
      items[`person-${k}`] = {
        el,
        rev(t) {
          anim(el, [{ scale: 0.9, filter: "brightness(0.4)" }, { scale: 1, filter: "brightness(1)" }], t - 0.1, 0.45, { ease: "spring" });
          if (im) K.kenBurns(im, t - 0.5, 8);
          cue(t, "pop", 0.45);
        },
      };
    });
    return items;
  }

  function bGallery(s, vis) {
    const its = (s.visual.items || []).slice(0, 4);
    const n = Math.max(1, its.length);
    const items = {};
    its.forEach((it, k) => {
      const slot = it.slot && IMG[it.slot] ? it.slot : pick([`gallery-${k}`, "topic"]);
      if (slot) used[slot] = 1;
      let el;
      let im;
      if (!V) {
        const cw = (VW - (n - 1) * 20) / n;
        el = card(vis, "ar-hl", k * (cw + 20), 0, cw, VH);
        const imH = VH - 158;
        const f = slot ? frame(slot, cw - 24, imH, (cw - 24) * 0.6) : { w: cw - 24, h: imH };
        im = pic(slot, el, "ar-hl-img", 12 + (cw - 24 - f.w) / 2, 12 + (imH - f.h) / 2, f.w, f.h).img;
        txt(el, "ar-hlk", 16, VH - 140, cw - 32, 26, `${tr("HIGHLIGHT")} ${k + 1} · ${it.ago}`, 10, 15);
        const tt = txt(el, "ar-hlt", 16, VH - 108, cw - 32, 62, it.title, 0, 0);
        K.clampLines(tt, 2);
        txt(el, "ar-hls", 16, VH - 38, cw - 32, 24, it.source, 0, 0);
      } else {
        const rh = (VH - (n - 1) * 12) / n;
        el = card(vis, "ar-hl row", 0, k * (rh + 12), VW, rh);
        const f = slot ? frame(slot, 300, rh - 20, 190) : { w: 220, h: rh - 20 };
        im = pic(slot, el, "ar-hl-img", 10, (rh - f.h) / 2, f.w, f.h).img;
        const x0 = f.w + 26;
        txt(el, "ar-hlk", x0, 12, VW - x0 - 16, 26, `${tr("HIGHLIGHT")} ${k + 1} · ${it.source}`, 10, 18);
        const tt = txt(el, "ar-hlt", x0, 44, VW - x0 - 16, rh - 54, it.title, 0, 0);
        K.clampLines(tt, Math.max(1, Math.floor((rh - 54) / 32)));
      }
      items[`pic-${k}`] = {
        el,
        rev(t) {
          anim(el, [{ scale: 0.9, filter: "brightness(0.4)" }, { scale: 1.02, filter: "brightness(1.15)", offset: 0.6 }, { scale: 1, filter: "brightness(1)" }], t - 0.1, 0.55, { ease: "out" });
          if (im) K.kenBurns(im, t - 0.5, 10);
          cue(t, "whoosh", 0.4);
        },
      };
    });
    return items;
  }

  function bTwist(s, vis) {
    const v = s.visual;
    const items = {};
    const slot = pick([v.slot, "gallery-7", "story", "topic"]);
    let cx = 0;
    let cy = 0;
    let cw = VW;
    let ch = VH;
    let im = null;
    if (slot) {
      if (!V) {
        const f = frame(slot, VW * 0.44, VH, VW * 0.3);
        im = pic(slot, vis, "ar-hero ar-twimg", 0, (VH - f.h) / 2, f.w, f.h, true).img;
        cx = f.w + 24;
        cw = VW - cx;
      } else {
        const f = frame(slot, VW, VH * 0.42, VW * 0.55);
        im = pic(slot, vis, "ar-hero ar-twimg", (VW - f.w) / 2, 0, f.w, f.h, true).img;
        cy = f.h + 14;
        ch = VH - cy;
      }
    }
    const c = card(vis, `ar-upcard ${v.tone || "flat"}`, cx, cy, cw, ch);
    const hz = pos(h("div", "ar-hazard", c), 0, 0, cw, V ? 50 : 58);
    txt(hz, "ar-hzt", 20, 0, cw - 40, V ? 50 : 58, `⚠ ${up2(tr("Upset alert"))} ⚠`, 14, V ? 26 : 28);
    const P = V ? 20 : 28;
    const top = (V ? 50 : 58) + 16;
    txt(c, "ar-twk", P, top, cw - 2 * P, 32, up2(tr(v.kicker || "Plot twist")), 12, 22);
    const bigH = Math.min(V ? 130 : 190, (ch - top - 44) * 0.55);
    const big = txt(c, "ar-twbig", P, top + 40, cw - 2 * P, bigH, v.big, 30, V ? 120 : 160);
    txt(c, "ar-twsm", P, top + 48 + bigH, cw - 2 * P, ch - top - 48 - bigH - P, v.small || "", 14, V ? 34 : 36);
    items.twist = {
      el: c,
      rev(t) {
        anim(c, [{ scale: 1.25, filter: "brightness(2)" }, { scale: 1, filter: "brightness(1)" }], t, 0.45, { ease: "spring" });
        if (/\d/.test(v.big)) K.countUp(big, v.big, t, 0.9);
        if (im) K.kenBurns(im, t, 10);
      },
    };
    return items;
  }

  function walletSvg() {
    return `<svg viewBox="0 0 64 64"><rect x="6" y="16" width="48" height="36" rx="7" fill="#1d2747" stroke="${GOLD}" stroke-width="3"/><path d="M12 16l26-9 4 9" fill="none" stroke="${GOLD}" stroke-width="3" stroke-linejoin="round"/><rect x="38" y="28" width="20" height="12" rx="5" fill="${GOLD}"/><circle cx="45" cy="34" r="2.6" fill="#1d2747"/></svg>`;
  }
  function bWatch(s, vis) {
    const v = s.visual;
    const items = {};
    const its = (v.items || []).slice(0, 3);
    const n = Math.max(1, its.length);
    const imp = s.lines.find((l) => l.cue === "impact");
    let y0 = 0;
    if (imp) {
      const ih = V ? 232 : 206;
      const cb = card(vis, "ar-wallet", 0, 0, VW, ih);
      const wi = pos(h("div", "ar-wico", cb, walletSvg()), V ? 18 : 26, (ih - (V ? 110 : 130)) / 2, V ? 110 : 130, V ? 110 : 130);
      const x0 = V ? 144 : 184;
      txt(cb, "ar-wh", x0, V ? 18 : 22, VW - x0 - 24, V ? 72 : 48, up2(tr("What it means for your wallet")), 18, V ? 34 : 38);
      const body = strip(imp.text).replace(/^why should you care\?\s*/i, "");
      txt(cb, "ar-wt", x0, V ? 98 : 80, VW - x0 - 24, ih - (V ? 98 : 80) - 18, body, 14, V ? 30 : 30);
      items.impact = {
        el: cb,
        rev(t) {
          anim(cb, [{ scale: 0.85, filter: "brightness(2)" }, { scale: 1, filter: "brightness(1)" }], t - 0.1, 0.5, { ease: "spring" });
          anim(wi, [{ rotate: "-25deg", scale: 0.4 }, { rotate: "0deg", scale: 1 }], t, 0.6, { ease: "spring" });
          K.burst(vis, (V ? 18 : 26) + (V ? 55 : 65), ih / 2, t + 0.25, { n: 16, dist: 150, colors: [GOLD, "#fff3b0", BULL], kind: "dot", sound: false });
          cue(t, "chime", 0.6);
          react(t + 0.1, "money");
        },
      };
      y0 = ih + 18;
    }
    const AH = VH - y0;
    its.forEach((it, k) => {
      let el;
      let ck;
      if (!V) {
        const cw = (VW - (n - 1) * 20) / n;
        el = card(vis, "ar-fix", k * (cw + 20), y0, cw, AH);
        pos(h("b", "ar-fxn", el, pad2(k + 1)), 20, 18, 64, 48);
        txt(el, "ar-fxk", 96, 30, cw - 96 - 76, 24, up2(tr("Watch")), 0, 0);
        ck = pos(h("div", "ar-fxc", el, icon("check")), cw - 70, 16, 52, 52);
        const tH = Math.min(96, (AH - 88) * 0.45);
        txt(el, "ar-fxt", 20, 82, cw - 40, tH, it.title, 16, 30);
        const bd = txt(el, "ar-fxb", 20, 90 + tH, cw - 40, AH - 90 - tH - 16, it.body, 0, 0);
        K.clampLines(bd, Math.max(1, Math.floor((AH - 90 - tH - 16) / 25)));
      } else {
        const rh = (AH - (n - 1) * 12) / n;
        el = card(vis, "ar-fix row", 0, y0 + k * (rh + 12), VW, rh);
        pos(h("b", "ar-fxn", el, pad2(k + 1)), 16, (rh - 52) / 2, 64, 52);
        ck = pos(h("div", "ar-fxc", el, icon("check")), VW - 72, (rh - 52) / 2, 52, 52);
        txt(el, "ar-fxt", 96, 8, VW - 96 - 88, rh - 16, it.title, 16, 34);
      }
      items[`watch-${k}`] = {
        el,
        rev(t) {
          anim(el, [{ scale: 0.93, filter: "brightness(0.5)" }, { scale: 1, filter: "brightness(1)" }], t - 0.1, 0.4, { ease: "spring" });
          anim(ck, [{ opacity: 0, scale: 0.3, rotate: "-30deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], t + 0.45, 0.4, { ease: "spring" });
          cue(t + 0.45, "tick", 0.6);
        },
      };
    });
    return items;
  }

  function bGeneric(s, vis) {
    const slot = pick(["topic", "story", "gallery-0"]);
    let cx = 0;
    if (slot && !V) {
      const f = frame(slot, VW * 0.45, VH, VW * 0.3);
      pic(slot, vis, "ar-hero", 0, (VH - f.h) / 2, f.w, f.h, true);
      cx = f.w + 24;
    }
    const c = card(vis, "ar-gen", cx, 0, VW - cx, VH);
    txt(c, "ar-gent", 28, 28, VW - cx - 56, VH - 56, strip(s.summary || s.title.text), 20, 52);
    return { [s.lines[0] ? s.lines[0].cue || "x" : "x"]: { el: c, rev: (t) => cue(t, "pop", 0.4) } };
  }
  const BUILD = { story: bStory, market: bMarket, numbers: bNumbers, drivers: bDrivers, trends: bTrends, profile: bProfile, people: bPeople, gallery: bGallery, twist: bTwist, watch: bWatch };

  /* ================= cold open (hook) ================= */
  const hk = T("hook");
  const h0 = hk.start;
  const h1 = hk.end;
  const hl = hk.lines;
  const pgHook = mkPage("ar-pg-hook");
  const hSlot = pick(["story", "topic", "gallery-0"], false);
  const hImg = hSlot ? K.image(hSlot, pgHook, "ar-hk-img", { credit: true }) : null;
  h("div", "ar-hk-shade", pgHook);
  const hkHead = pos(h("div", "ar-hk-head", pgHook), 40, 0, SW - 80, SH);
  const hkHeadIn = h("div", "ar-hk-hl", hkHead);
  const hkHeadSpans = hl[0] ? K.tokens(hkHeadIn, hl[0], "hk-w") : [];
  fitT(hkHeadIn, 36, V ? 96 : 104, SW - 120, SH * 0.74);
  const hkScore = pos(h("div", "ar-hk-score", pgHook), 0, 0, SW, SH);
  const hsSym = txt(hkScore, "ar-hs-sym", 0, SH * 0.1, SW, 64, `${SYM}${PRICE ? " · " + PRICE : ""}`, 20, V ? 50 : 52);
  const hsBig = txt(hkScore, `ar-hs-big ${UP ? "up" : "down"}`, 40, SH * 0.22, SW - 80, SH * 0.4, BIG, 60, V ? 250 : 300);
  const hsSmall = txt(hkScore, "ar-hs-small", 60, SH * 0.64, SW - 120, 48, facts[1] ? facts[1].small : B.topic, 16, 36);
  const hsBan = pos(h("div", `ar-hs-ban ${UP ? "up" : "down"}`, hkScore), (SW - Math.min(SW - 60, 820)) / 2, SH * 0.77, Math.min(SW - 60, 820), 76);
  const hsBanT = txt(hsBan, "ar-hs-bant", 20, 0, Math.min(SW - 60, 820) - 40, 76, UP ? tr("BULLS STRIKE FIRST") : tr("BEARS STRIKE FIRST"), 20, 44);
  let hkSpark = null;
  if (mkt && mkt.series && mkt.series.length > 2) {
    const pts = mkt.series;
    const mn = Math.min(...pts);
    const mx = Math.max(...pts);
    const dd = pts.map((p, k) => `${k ? "L" : "M"}${((k / (pts.length - 1)) * SW).toFixed(1)},${(SH * 0.94 - ((p - mn) / (mx - mn || 1)) * SH * 0.5).toFixed(1)}`).join("");
    hkSpark = pos(h("div", "ar-hk-spark", hkScore), 0, 0, SW, SH);
    hkSpark.innerHTML = `<svg width="${SW}" height="${SH}"><path d="${dd}" fill="none" stroke="${UP ? BULL : BEAR}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  }
  const l3 = hl[2];
  let l3idx = -1;
  let l3num = false;
  const hkCnt = pos(h("div", "ar-hk-cnt", pgHook), 0, 0, SW, SH);
  const hkProm = pos(h("div", "ar-hk-prom", pgHook), 40, 0, SW - 80, SH);
  const hkPromIn = h("div", "ar-hk-hl", hkProm);
  let promSpans = [];
  let cntBig = null;
  let cntMonos = [];
  if (l3) {
    l3idx = l3.tokens.findIndex((tk, i) => i > 0 && /[.!?]$/.test(l3.tokens[i - 1].w));
    l3num = /^\d/.test(strip(l3.tokens[0].w)) && l3idx > 0;
    const ptoks = l3num ? l3.tokens.slice(l3idx) : l3.tokens;
    promSpans = ptoks.map((tk, i) => {
      const sp = h("span", "hk-w" + (tk.em || /twist/i.test(tk.w) ? " em" : ""), hkPromIn, esc(tk.w));
      if (i < ptoks.length - 1) hkPromIn.appendChild(document.createTextNode(" "));
      return { sp, tk };
    });
    fitT(hkPromIn, 36, V ? 100 : 110, SW - 120, SH * 0.74);
    if (l3num) {
      const n = parseInt(strip(l3.tokens[0].w), 10) || 0;
      cntBig = txt(hkCnt, "ar-cnt-big", 0, SH * 0.2, SW, SH * 0.38, String(n), 0, 0);
      cntBig.dataset.n = n;
      txt(hkCnt, "ar-cnt-lab", 0, SH * 0.62, SW, 48, up2(tr("outlets, one story")), 0, 0);
      const story = secs.find((s) => s.kind === "story");
      const srcs = story ? [...new Set([story.visual.lead.source, ...story.visual.related.map((r) => r.source), ...(B.sources || [])])].slice(0, 10) : [];
      cntMonos = srcs.map((src, i) => {
        const a = (i / srcs.length) * Math.PI * 2 - Math.PI / 2;
        const m = K.mono(src, hkCnt, "mono ar-hkmono");
        pos(m, SW / 2 + Math.cos(a) * SW * 0.4 - 40, SH * 0.42 + Math.sin(a) * SH * 0.4 - 40, 80, 80);
        return m;
      });
    }
  }
  captionLine(hl[1], h1);
  captionLine(hl[2], h1);

  /* ================= long-form pre-show pages ================= */
  const LP = {};
  if (!V) {
    // boot: live from the arena
    LP.boot = mkPage("ar-pg-boot");
    const bs = pick(["topic", "hq", "gallery-1"]);
    if (bs) LP.bootImg = K.image(bs, LP.boot, "ar-bg-img", { credit: false });
    h("div", "ar-hk-shade", LP.boot);
    txt(LP.boot, "ar-bt-k", 0, 150, SW, 44, up2(tr("Live from the arena")), 0, 0);
    const bn = pos(h("div", "ar-bt-n", LP.boot), 60, 214, SW - 120, 190);
    LP.bootChars = K.letters(bn, up2(B.channel));
    fitT(bn, 50, 150, SW - 120, 190);
    txt(LP.boot, "ar-bt-d", 0, 420, SW, 44, B.date, 0, 0);
    LP.bootChip = pos(h("div", "ar-bt-c", LP.boot), (SW - 800) / 2, 500, 800, 78);
    txt(LP.bootChip, "ar-bt-ct", 24, 0, 752, 78, `${tr("TONIGHT")}: ${up2(B.topic)}`, 20, 40);

    // intro: the commentator on the big screen
    LP.intro = mkPage("ar-pg-intro");
    h("div", "ar-intro-bg", LP.intro);
    LP.camRing = pos(h("div", "ar-camring", LP.intro), 360 - 200, 340 - 200, 400, 400);
    txt(LP.intro, "ar-camlab", 110, 96, 230, 32, `● ${tr("CAM 2 · BOOTH")}`, 0, 0);
    txt(LP.intro, "ar-in-k", 720, 110, 700, 40, up2(tr("Tonight's matchup")), 0, 0);
    LP.inSym = txt(LP.intro, "ar-in-sym", 720, 160, 700, 150, SYM, 40, 150);
    const vs = pos(h("div", "ar-in-vs", LP.intro), 720, 330, 700, 84);
    vs.innerHTML = `<b class="bull">${esc(tr("BULLS"))}</b><i>${esc(tr("vs"))}</i><b class="bear">${esc(tr("BEARS"))}</b>`;
    LP.inVs = vs;
    txt(LP.intro, "ar-in-d", 720, 440, 700, 40, `${B.topic} · ${B.dateShort}`, 14, 28);
    LP.lower = pos(h("div", "ar-lower", LP.intro), 110, 592, 620, 100);
    txt(LP.lower, "ar-lw-n", 24, 10, 560, 46, up2(B.host), 18, 40);
    txt(LP.lower, "ar-lw-r", 24, 58, 560, 30, `${tr("Your commentator")} · ${B.channel}`, 12, 22);

    // workspace: match setup console
    LP.ws = mkPage("ar-pg-ws");
    txt(LP.ws, "ar-ws-h", 0, 50, SW, 66, up2(tr("Match setup")), 0, 0);
    txt(LP.ws, "ar-ws-s", 0, 120, SW, 32, up2(tr("Type tonight's matchup")), 0, 0);
    LP.input = pos(h("div", "ar-input", LP.ws), 128, 200, 960, 110);
    LP.typed = pos(h("div", "ar-typed", LP.input), 30, 20, 880, 70);
    LP.typedText = h("span", "", LP.typed);
    LP.caret = h("span", "ar-caret", LP.typed);
    LP.btn = pos(h("div", "ar-go", LP.ws, `<span>${esc(up2(tr("Kick off")))}</span>${icon("play")}`), 1112, 200, 236, 110);
    LP.chips = pos(h("div", "ar-chips", LP.ws), 128, 336, 1220, 46);
    [tr("News"), tr("Trends"), tr("Market"), tr("Bulls"), tr("Bears")].forEach((c) => h("span", "ar-chip", LP.chips, esc(up2(c))));
    txt(LP.ws, "ar-ws-f", 128, 412, 600, 28, up2(tr("Scouting footage")), 0, 0);
    LP.strip = [0, 1, 2, 3].map((k) => {
      const sl = pick([`gallery-${k}`, "topic", "trends", "market"]);
      return pic(sl, LP.ws, "ar-strip", 128 + k * 310, 450, 290, 236);
    });

    // prep: pre-game warm-up
    LP.prep = mkPage("ar-pg-prep");
    txt(LP.prep, "ar-pr-h", 40, 26, 720, 64, up2(tr("Pre-game warm-up")), 30, 52);
    const hasMarket = !!mkt;
    LP.steps = [
      ...(B.stats && B.stats.headlines ? [{ b: tr("Reading headlines"), s: `${B.stats.outlets} ${tr("outlets, last 72 hours")}`, n: B.stats.headlines, shape: "news" }] : []),  // no "0 outlets" step for a script-made video
      { b: tr("Grouping stories"), s: tr("Same story, different outlets"), n: N, shape: "eye" },
      { b: tr("Checking searches"), s: tr("What people are typing"), n: Math.max((B.searches || []).length, 1), shape: "search" },
      ...(hasMarket ? [{ b: tr("Pulling market data"), s: tr("Price, range and index moves"), n: 3, shape: "chart" }] : []),
      { b: tr("Writing the brief"), s: `${N} ${tr("rounds")}`, n: N, shape: "bolt" },
    ].map((st, k, arr) => {
      const rh = Math.min(92, 470 / arr.length);
      const el = pos(h("div", "ar-step", LP.prep), 40, 108 + k * rh, 720, rh - 10);
      const ring = pos(h("div", "ar-st", el), 16, (rh - 10 - 44) / 2, 44, 44);
      ring.innerHTML = `<svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,.15)" stroke-width="4"/><circle class="sp" cx="22" cy="22" r="18" fill="none" stroke="${GOLD}" stroke-width="4" stroke-linecap="round" stroke-dasharray="30 90"/></svg><i class="ok">${icon("check")}</i>`;
      txt(el, "ar-stb", 76, 8, 500, 32, st.b, 14, 24);
      txt(el, "ar-sts", 76, (rh - 10) / 2 + 4, 500, 26, st.s, 11, 18);
      const ct = txt(el, "ar-stc", 590, (rh - 10 - 40) / 2, 112, 40, "–", 0, 0);
      return { ...st, el, sp: ring.querySelector(".sp"), ok: ring.querySelector(".ok"), ct };
    });
    LP.cnts = [
      [B.stats.headlines, tr("headlines")],
      [B.stats.outlets, tr("outlets")],
    ].map(([n, l], k) => {
      const b = card(LP.prep, "ar-pcnt", 40 + k * 370, 600, 350, 108);
      const nb = txt(b, "ar-pcn", 20, 12, 310, 60, "0", 0, 0);
      txt(b, "ar-pcl", 20, 72, 310, 26, up2(l), 0, 0);
      return { b, nb, n };
    });
    txt(LP.prep, "ar-h6 gold", 800, 30, 600, 28, up2(tr("Scouting report")), 0, 0);
    LP.mosaic = [0, 1, 2, 3].map((k) => {
      const sl = pick([`gallery-${k + 3}`, "trends", "market", "hq", "logo"]);
      return pic(sl, LP.prep, "ar-mos", 800 + (k % 2) * 324, 70 + Math.floor(k / 2) * 330, 312, 318);
    });

    // board: tonight's fight card
    LP.board = mkPage("ar-pg-board");
    txt(LP.board, "ar-bd-h", 26, 22, 900, 60, up2(tr("Tonight's fight card")), 30, 52);
    txt(LP.board, "ar-bd-s", 26, 82, 1000, 30, `${N} ${up2(tr("rounds"))} · ${up2(B.topic)} · ${B.dateShort}`, 12, 20);
    const cols = N <= 4 ? 2 : N <= 6 ? 3 : N <= 8 ? 4 : 5;
    const rows = Math.ceil(N / cols);
    const gx = 18;
    const bw = (1424 - (cols - 1) * gx) / cols;
    const bh = (584 - (rows - 1) * gx) / rows;
    LP.cards = [];
    for (let k = 0; k < cols * rows; k++) {
      const x = 26 + (k % cols) * (bw + gx);
      const y = 128 + Math.floor(k / cols) * (bh + gx);
      const s = secs[k];
      if (!s) {
        const sl = pick(["gallery-6", "gallery-5", "story", "topic"]);
        LP.cards.push({ fill: pic(sl, LP.board, "ar-bfill", x, y, bw, bh) });
        continue;
      }
      const c = card(LP.board, "ar-bcard", x, y, bw, bh);
      c.style.setProperty("--c", s.color || K.ACCENT);
      const hlE = h("i", "ar-bc-hl", c);
      txt(c, "ar-bc-k", 20, 18, bw - 90, 26, `${tr("ROUND")} ${k + 1}`, 0, 0);
      pos(h("div", "ar-bc-i", c, icon(K.KIND_ICON[s.kind] || "news")), bw - 66, 14, 46, 46);
      txt(c, "ar-bc-l", 20, 52, bw - 40, 44, up2(s.label), 16, 30);
      const sm = txt(c, "ar-bc-s", 20, 104, bw - 40, bh - 104 - 18, s.summary || "", 0, 0);
      K.clampLines(sm, Math.max(1, Math.floor((bh - 104 - 18) / 24)));
      LP.cards.push({ c, hl: hlE, s });
    }

    // recap: final score
    LP.recap = mkPage("ar-pg-recap");
    txt(LP.recap, "ar-rc-chip", 26, 26, 200, 44, up2(tr("Full time")), 0, 0);
    txt(LP.recap, "ar-rc-h", 246, 18, 700, 60, up2(tr("Final score")), 30, 52);
    let bulls = 0;
    let bears = 0;
    if (PCT != null) PCT >= 0 ? bulls++ : bears++;
    secs.forEach((s) => {
      const v = s.visual || {};
      (v.stats || []).forEach((x) => (x.tone === "up" ? bulls++ : x.tone === "down" ? bears++ : 0));
      (v.drivers || []).forEach((d) => (d.tone === "support" ? bulls++ : d.tone === "pressure" ? bears++ : 0));
      if (s.kind === "twist") v.tone === "up" ? bulls++ : v.tone === "down" ? bears++ : 0;
    });
    LP.score = [bulls, bears];
    const sb = card(LP.recap, "ar-final", 26, 100, 900, 170);
    txt(sb, "ar-fs-t bull", 24, 0, 260, 170, tr("BULLS"), 0, 0);
    LP.fsB = txt(sb, "ar-fs-n bull", 290, 15, 140, 140, "0", 0, 0);
    txt(sb, "ar-fs-d", 430, 15, 40, 140, "–", 0, 0);
    LP.fsR = txt(sb, "ar-fs-n bear", 470, 15, 140, 140, "0", 0, 0);
    txt(sb, "ar-fs-t bear r", 616, 0, 260, 170, tr("BEARS"), 0, 0);
    const rl = (T("recap").lines || []).slice(0, 3);
    const rrh = (712 - 292 - (rl.length - 1) * 14) / Math.max(1, rl.length);
    LP.rrows = rl.map((line, k) => {
      const r = card(LP.recap, "ar-rrow", 26, 292 + k * (rrh + 14), 900, rrh);
      pos(h("b", "ar-rr-n", r, String(k + 1)), 18, (rrh - 56) / 2, 56, 56);
      const tx = pos(h("div", "ar-rr-t", r), 94, 10, 784, rrh - 20);
      const spans = K.tokens(tx, line);
      const mk = h("div", "mark", tx);
      fitT(tx, 16, 32, 784, rrh - 20);
      return { r, tx, spans, mk, line };
    });
    LP.collage = [
      ["story", 960, 30, 480, 330, "-2deg"],
      ["topic", 980, 380, 460, 320, "2deg"],
    ].map(([sl0, x, y, w, hh, rot]) => {
      const sl = pick([sl0, "gallery-4", "hq", "market"]);
      const f = sl ? frame(sl, w, hh, w * 0.6) : { w, h: hh };
      const p = pic(sl, LP.recap, "ar-pol", x + (w - f.w) / 2, y + (hh - f.h) / 2, f.w, f.h);
      p.el.style.rotate = rot;
      return p;
    });

    // outro: the trophy
    LP.outro = mkPage("ar-pg-outro");
    LP.rays = pos(h("div", "ar-rays qa-skip", LP.outro), 20, -10, 620, 620);
    LP.trophy = pos(h("div", "ar-trophy", LP.outro), 150, 90, 360, 440);
    LP.trophy.innerHTML = trophySvg();
    LP.plaque = txt(LP.outro, "ar-plaque", 120, 560, 420, 60, up2(tr("Champion of the day")), 14, 26);
    txt(LP.outro, "ar-ou-k", 640, 50, 780, 40, up2(tr("Full time · thanks for watching")), 12, 26);
    const o0 = (T("outro").lines || []).find((l) => l.id === "outro-0");
    if (o0) {
      LP.comment = card(LP.outro, "ar-comment", 640, 112, 780, 250);
      pos(h("div", "ar-cm-av", LP.comment, esc(K.initials(B.channel))), 24, 24, 64, 64);
      txt(LP.comment, "ar-cm-n", 104, 26, 640, 28, `${B.channel} · ${tr("pinned")}`, 0, 0);
      txt(LP.comment, "ar-cm-t", 104, 62, 650, 170, strip(B.engage && B.engage.question ? B.engage.question : o0.tokens.map((t) => t.w).join(" ")), 16, 34);
    }
    LP.sub = pos(h("div", "ar-sub", LP.outro), 640, 400, 420, 108);
    LP.subOff = h("div", "ar-sub-l off", LP.sub, `${icon("bell")}<span>${esc(tr("Subscribe"))}</span>`);
    LP.subOn = h("div", "ar-sub-l on", LP.sub, `${icon("check")}<span>${esc(tr("Subscribed"))}</span>`);
    txt(LP.outro, "ar-endl", 640, 540, 780, 40, `${tr("New brief every day")} · ${B.channel}`, 12, 26);
  }
  function trophySvg() {
    return `<svg viewBox="0 0 120 150"><defs><linearGradient id="arg" x1="0" x2="1"><stop offset="0" stop-color="#b8860b"/><stop offset=".45" stop-color="#ffe27a"/><stop offset="1" stop-color="#c8951a"/></linearGradient></defs>
      <path d="M30 12h60v26c0 22-12 38-30 40-18-2-30-18-30-40z" fill="url(#arg)"/><path d="M30 20H14c0 18 8 28 20 30M90 20h16c0 18-8 28-20 30" fill="none" stroke="url(#arg)" stroke-width="6"/>
      <rect x="54" y="78" width="12" height="22" fill="url(#arg)"/><path d="M38 100h44l6 14H32z" fill="url(#arg)"/><rect x="26" y="114" width="68" height="22" rx="3" fill="#2a1f4d" stroke="url(#arg)" stroke-width="3"/>
      <path d="M60 26l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#fff6c8"/></svg>`;
  }
  // vertical outro page: trophy + full time; the shared CTA buttons sit below it
  let cta = null;
  if (V) {
    LP.outro = mkPage("ar-pg-outro");
    LP.rays = pos(h("div", "ar-rays qa-skip", LP.outro), SW / 2 - 230, -110, 460, 460);
    LP.trophy = pos(h("div", "ar-trophy", LP.outro), SW / 2 - 110, 26, 220, 270);
    LP.trophy.innerHTML = trophySvg();
    txt(LP.outro, "ar-ou-k", 40, 306, SW - 80, 44, up2(tr("Full time")), 0, 0);
    cta = K.cta(ctaLayer, { x: 80, y: G.jb[1] + 372, w: 840 });
  }

  /* ================= section pages ================= */
  const STYLES = ["zoom", "whip", "flip", "wipe", "drop"];
  const SP = secs.map((s, i) => {
    const page = mkPage("ar-sec k-" + s.kind);
    page.style.setProperty("--c", s.color || K.ACCENT);
    const hd = G.head;
    const badge = pos(h("div", "ar-rb", page), VX, V ? 16 : 16, V ? 118 : 142, V ? 124 : 104);
    badge.innerHTML = `<small>${esc(tr("ROUND"))}</small><b>${i + 1}</b>`;
    const tx0 = VX + (V ? 136 : 166);
    const lab = txt(page, "ar-lab", tx0, V ? 14 : 14, SW - tx0 - VX, 28, up2(s.label), 12, 20);
    const tLine = LINES[s.title.id];
    const ttl = pos(h("div", "ar-title", page), tx0, V ? 46 : 46, SW - tx0 - VX, hd - (V ? 52 : 52));
    const spans = K.tokens(ttl, tLine);
    const mark = h("div", "mark", ttl);
    fitT(ttl, V ? 28 : 26, V ? 58 : 52, SW - tx0 - VX, hd - 52);
    const vis = pos(h("div", "ar-vis", page), VX, VY, VW, VH);
    const items = (BUILD[s.kind] || bGeneric)(s, vis);
    // punch stamps, next banner, twist slam
    const stamps = {};
    s.lines.forEach((l) => {
      if (l.cue !== "punch") return;
      const w = pos(h("div", "ar-stampw", page), VX, VY, VW, VH);
      const st = h("div", "ar-stamp", w);
      st.textContent = up2(strip(l.text));
      const tone = s.kind === "market" ? (s.visual.changePct >= 0 ? "up" : "down") : s.kind === "twist" ? s.visual.tone || "flat" : UP ? "up" : "down";
      st.classList.add(tone);
      FITS.push(() => K.fit(st, { min: 40, max: V ? 130 : 150, maxW: VW * 0.84, maxH: VH * 0.62 }));
      stamps[l.id] = { w, st, tone };
    });
    let nx = null;
    if (s.lines.some((l) => l.cue === "next")) {
      const ns = secs[i + 1];
      nx = pos(h("div", "ar-next", page), 0, VY + VH / 2 - (V ? 110 : 96), SW, V ? 220 : 192);
      txt(nx, "ar-nx-k", VX + 24, V ? 22 : 30, V ? 300 : 300, 40, `${up2(tr("Next round"))} ▶`, 14, 28);
      const nl = ns ? `${tr("ROUND")} ${i + 2}: ${up2(ns.label)}` : up2(tr("Final whistle"));
      txt(nx, "ar-nx-l", VX + 24, V ? 74 : 78, SW - 2 * VX - 48, V ? 120 : 88, nl, 26, V ? 64 : 64);
    }
    let upset = null;
    let dark = null;
    if (s.kind === "twist") {
      dark = h("div", "ar-dark", page);
      upset = pos(h("div", "ar-upset", page), VX, VY, VW, VH);
      const ut = h("div", "ar-upset-t", upset);
      ut.textContent = up2(tr("Upset!"));
      FITS.push(() => K.fit(ut, { min: 60, max: V ? 220 : 260, maxW: VW * 0.9, maxH: VH * 0.6 }));
    }
    // ring-announcer round card
    const rc = mkPage("ar-rc");
    const rcs = pick([`gallery-${(i + 2) % 8}`, "topic", "story"], true);
    if (rcs) K.image(rcs, rc, "ar-bg-img", { credit: false });
    h("div", "ar-rc-shade", rc);
    h("div", "ar-spot qa-skip", rc);
    const rcK = txt(rc, "ar-rc-k", 0, SH * (V ? 0.14 : 0.12), SW, V ? 70 : 74, up2(tr("Round")), 0, 0);
    const rcN = txt(rc, "ar-rc-n", 0, SH * (V ? 0.24 : 0.2), SW, SH * 0.42, String(i + 1), 0, 0);
    const rcL = txt(rc, "ar-rc-l", 40, SH * (V ? 0.7 : 0.68), SW - 80, V ? 120 : 96, up2(s.label), 30, V ? 76 : 76);
    return { s, i, page, badge, lab, ttl, spans, mark, tLine, vis, items, stamps, nx, upset, dark, rc, rcK, rcN, rcL };
  });

  /* ================= measure ================= */
  await K.ready();
  K.setRoot(stage);
  FITS.forEach((f) => f());
  CAPS.length = 0;
  // long: every block's lines are captions (except the recap, which has its own rows)
  captionLine(hl[1], h1);
  captionLine(hl[2], h1);
  if (!V) ["intro", "workspace", "prep", "board", "outro"].forEach((id) => T(id) && T(id).lines.forEach((l) => captionLine(l, T(id).end)));
  else T("outro").lines.forEach((l) => captionLine(l, T("outro").end));
  SP.forEach((P) => {
    const blk = T(`sec-${P.i}`);
    P.s.lines.forEach((l) => LINES[l.id] && captionLine(LINES[l.id], blk.end));
  });
  // drop duplicates created by the first pass above (captions were built before fonts loaded)
  [...capIn.children].forEach((el) => {
    if (!CAPS.some((c) => c.el === el)) el.remove();
  });
  CAPS.forEach((c) => K.fit(c.inner, { min: V ? 46 : 22, max: V ? 86 : 40, maxW: CAPW, maxH: CAPH }));
  SP.forEach((P) => {
    P.boxes = K.wordBoxes(P.spans);
    Object.values(P.items).forEach((it) => (it.rect = K.rectOf(it.el)));
    P.listRect = listRows[P.i] ? K.rectOf(listRows[P.i].r) : null;
  });
  if (!V) {
    LP.rrows.forEach((r) => (r.boxes = K.wordBoxes(r.spans)));
    LP.cards.forEach((c) => c.c && (c.rect = K.rectOf(c.c)));
    LP.btnRect = K.rectOf(LP.btn);
    LP.subRect = K.rectOf(LP.sub);
    // the typed prompt keeps the size at which the full prompt fits before its button
    LP.typedText.textContent = B.prompt;
    K.fit(LP.typed, { min: 20, max: 46, maxW: 860, maxH: 70 });
    LP.typedText.textContent = "";
    if (ribbon) K.marquee(ribbon.trk, 70);
  }
  const ctaRects = {};
  if (cta) {
    K.ctaBursts(cta, stage);
    Object.entries(cta.btns).forEach(([k, b]) => {
      const r = K.rectOf(b.el);
      ctaRects[k] = { cx: r.cx, cy: r.cy - 60 };
    });
  }

  /* ================= schedule ================= */
  PAGES.forEach((p) => set(p, { opacity: 0, visibility: "hidden" }, 0));
  function showPage(p, t, style = "fade", dur = 0.5) {
    set(p, { visibility: "visible" }, t);
    const KF = {
      fade: [{ opacity: 0 }, { opacity: 1 }],
      zoom: [{ opacity: 0, scale: 1.3, filter: "blur(12px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }],
      whip: [{ opacity: 0, translate: "55% 0", filter: "blur(16px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }],
      flip: [{ opacity: 0, rotate: "x 75deg" }, { opacity: 1, rotate: "x 0deg" }],
      wipe: [{ opacity: 1, clipPath: "inset(0 100% 0 0)" }, { opacity: 1, clipPath: "inset(0 0% 0 0)" }],
      drop: [{ opacity: 0, translate: "0 -35%" }, { opacity: 1, translate: "0 0" }],
    };
    anim(p, KF[style] || KF.fade, t, dur, { ease: style === "drop" ? "spring" : "out" });
  }
  const hideAt = (p, t) => set(p, { visibility: "hidden" }, t);

  /* ambient motion */
  loop(sweep, [{ translate: `${-W}px 0` }, { translate: `${W}px 0` }], 0, 7.5, { ease: "inOut" });
  loop(K.$(".ar-jb-lights", jb), [{ backgroundPosition: "0 0" }, { backgroundPosition: "64px 0" }], 0, 1.2, { ease: "linear" });
  loop(host.el, [{ rotate: "-2.5deg" }, { rotate: "2.5deg" }], 0, 3.1, { direction: "alternate" });
  set(bug, { opacity: 0 }, 0);
  set(capBox, { opacity: 0 }, 0);
  set(booth, { opacity: 0 }, 0);
  if (V) set(tug.el, { opacity: 0 }, 0);
  if (listEl) set(listEl, { opacity: 0 }, 0);
  if (ribbon) set(ribbon, { opacity: 0 }, 0);
  hook((t) => {
    const v = tugV(t);
    const f = 0.5 + v * 0.5;
    tug.gf.style.width = (f * 100).toFixed(2) + "%";
    tug.knot.style.left = (f * 100).toFixed(2) + "%";
    const b = Math.round(f * 100);
    tug.bp.textContent = b + "%";
    tug.rp.textContent = 100 - b + "%";
  });
  const secStart = (i) => T(`sec-${i}`).start;
  hook((t) => {
    let r = "";
    if (t < secStart(0)) r = tr("PRE-GAME");
    else {
      let k = 0;
      for (let i = 0; i < N; i++) if (secStart(i) <= t) k = i;
      const last = T(`sec-${N - 1}`).end;
      r = t >= last ? tr("FULL TIME") : `${tr("ROUND")} ${k + 1}/${N}`;
    }
    if (roundEl.textContent !== r) roundEl.textContent = r;
    if (clockEl) clockEl.textContent = `${Math.floor(t / 60)}:${pad2(Math.floor(t % 60))}`;
  });

  /* ---------- hook: blackout → floodlights slam → jumbotron headline → the score ---------- */
  anim(beams, [{ opacity: 0 }, { opacity: 0 }], 0, 0.01, { fill: "backwards" });
  beamEls.forEach((b, k) => {
    const tb = h0 + 0.06 + k * 0.07;
    anim(b.b, [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0.3, offset: 0.55 }, { opacity: 1 }], tb, 0.32, { ease: "linear" });
    anim(b.head, [{ opacity: 0.1, scale: 0.8 }, { opacity: 1, scale: 1 }], tb, 0.12);
    cue(tb, k ? "click" : "boom", k ? 0.5 : 1);
  });
  anim(stands, [{ opacity: 0.15 }, { opacity: 1 }], h0 + 0.1, 0.5);
  flash(h0 + 0.08, 0.75);
  anim(jb, [{ scale: "1 0.012", filter: "brightness(2.6)" }, { scale: "1 1", filter: "brightness(1)" }], h0 + 0.14, 0.36, { ease: "out" });
  showPage(pgHook, h0 + 0.2, "fade", 0.2);
  if (hImg) K.kenBurns(hImg, h0, h1 - h0 + 0.5);
  anim(booth, [{ opacity: 0, translate: "-110% 0" }, { opacity: 1, translate: "0 0" }], h0 + 0.18, 0.45, { ease: "out" });
  placeHost(0, 0.001, BC[0], BC[1] - (V ? 1000 : 760), 1);
  q(h0 + 0.12, () => host.assemble(h0 + 0.12));
  placeHost(h0 + 0.18, 0.5, BC[0], BC[1], 1, "spring");
  react(h0 + 0.68, "wow");
  crowdFlash(h0 + 0.3);
  if (hl[0]) {
    hkHeadSpans.forEach((sp, k) => {
      const tk = hl[0].tokens[k];
      anim(sp, [{ opacity: 0, scale: 2.2, filter: "blur(8px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], tk.s - 0.05, 0.22, { ease: "out" });
      cue(tk.s - 0.03, tk.em ? "boom" : "tick", tk.em ? 0.6 : 0.3);
    });
  }
  const t2 = hl[1] ? hl[1].start : h0 + 4;
  const t3 = hl[2] ? hl[2].start : h1 - 3;
  anim(hkHead, [{ opacity: 1, scale: 1, filter: "blur(0px)" }, { opacity: 0, scale: 0.85, filter: "blur(10px)" }], t2 - 0.3, 0.25, { ease: "in", fill: "forwards" });
  if (hImg) anim(hImg.el, [{ filter: "saturate(1) brightness(1)" }, { filter: "saturate(0.25) brightness(0.42)" }], t2 - 0.2, 0.3, { fill: "forwards" });
  anim(hkScore, [{ opacity: 0 }, { opacity: 1 }], t2 - 0.16, 0.1);
  anim(hsBig, [{ scale: 2.6, filter: "blur(14px)" }, { scale: 1, filter: "blur(0px)" }], t2 - 0.14, 0.36, { ease: "out" });
  K.countUp(hsBig, BIG, t2 - 0.1, 0.8);
  anim(hsSym, [{ opacity: 0, translate: "0 -30px" }, { opacity: 1, translate: "0 0" }], t2, 0.35);
  anim(hsSmall, [{ opacity: 0 }, { opacity: 1 }], t2 + 0.35, 0.3);
  anim(hsBan, [{ opacity: 0, scale: "0.2 1" }, { opacity: 1, scale: "1 1" }], t2 + 0.6, 0.35, { ease: "spring" });
  void hsBanT;
  if (hkSpark) {
    const p = hkSpark.querySelector("path");
    const L = p.getTotalLength();
    p.style.strokeDasharray = L;
    anim(p, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], t2 - 0.1, 1.3, { ease: "inOut" });
  }
  cue(t2 - 0.12, "boom", 1);
  cue(t2 + 0.6, "whoosh", 0.6);
  shake(t2 + 0.12, 16);
  crowdFlash(t2);
  flash(t2 - 0.1, 0.35, UP ? BULL : BEAR);
  tugAt(t2, PCT != null ? (UP ? 1 : -1) * (0.25 + Math.min(0.5, Math.abs(PCT) / 10)) : 0);
  react(t2 + 0.2, UP ? "yay" : "oops");
  anim(bug, [{ opacity: 0, translate: "0 -120%" }, { opacity: 1, translate: "0 0" }], t2, 0.45, { ease: "out" });
  if (V) anim(tug.el, [{ opacity: 0, translate: "0 -60px" }, { opacity: 1, translate: "0 0" }], t2 + 0.1, 0.45, { ease: "out" });
  anim(capBox, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], t2 - 0.45, 0.35);
  anim(hkScore, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.8 }], t3 - 0.28, 0.25, { ease: "in", fill: "forwards" });
  if (l3) {
    let tp = t3;
    if (l3num) {
      tp = l3.tokens[l3idx].s;
      anim(hkCnt, [{ opacity: 0 }, { opacity: 1 }], t3 - 0.12, 0.1);
      anim(cntBig, [{ scale: 0.3 }, { scale: 1 }], t3 - 0.1, 0.35, { ease: "spring" });
      const n = +cntBig.dataset.n;
      hook((tt) => (cntBig.textContent = Math.round(easeOut(prog(tt, t3, t3 + 0.9)) * n)));
      cntMonos.forEach((m, k) => {
        const tt = t3 + 0.05 + k * 0.07;
        anim(m, [{ opacity: 0, scale: 0 }, { opacity: 1, scale: 1 }], tt, 0.3, { ease: "spring" });
        if (k % 2 === 0) cue(tt, "blip", 0.4);
      });
      cue(t3 - 0.05, "boom", 0.8);
      anim(hkCnt, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.4 }], tp - 0.2, 0.25, { fill: "forwards", ease: "in" });
    }
    anim(hkProm, [{ opacity: 0 }, { opacity: 1 }], tp - 0.1, 0.05);
    promSpans.forEach(({ sp, tk }) => {
      anim(sp, [{ opacity: 0, translate: "0 50px", scale: 1.6 }, { opacity: 1, translate: "0 0", scale: 1 }], tk.s - 0.06, 0.24, { ease: "out" });
      cue(tk.s - 0.04, /twist/i.test(tk.w) ? "boom" : "tick", /twist/i.test(tk.w) ? 0.9 : 0.3);
    });
    const tw = promSpans.find((p) => /twist/i.test(p.tk.w));
    if (tw) {
      shake(tw.tk.s, 12);
      fireworks(tw.tk.s, 3);
      flash(tw.tk.s, 0.3, GOLD);
    }
    react(tp + 0.25, "fire");
  }
  cue(h1 - 0.34, "whoosh", 1);
  flash(h1 - 0.3, 0.85);
  anim(pgHook, [{ opacity: 1, scale: 1, filter: "blur(0px)" }, { opacity: 0, scale: 1.3, filter: "blur(14px)" }], h1 - 0.35, 0.4, { ease: "in", fill: "forwards" });
  hideAt(pgHook, h1 + 0.1);

  /* ---------- long: boot, intro, match setup, warm-up, fight card ---------- */
  if (!V) {
    const bt = T("boot");
    const b0 = bt.start;
    showPage(LP.boot, b0, "zoom", 0.4);
    if (LP.bootImg) K.kenBurns(LP.bootImg, b0, 4);
    anim(LP.bootChars, [{ opacity: 0, scale: 2.4, translate: "0 -40px" }, { opacity: 1, scale: 1, translate: "0 0" }], b0 + 0.15, 0.3, { stagger: 0.035, ease: "out" });
    anim(LP.bootChip, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], b0 + 0.8, 0.4, { ease: "spring" });
    cue(b0 + 0.1, "boom", 0.8);
    fireworks(b0 + 0.5, 4);
    anim(listEl, [{ opacity: 0, translate: "-110% 0" }, { opacity: 1, translate: "0 0" }], b0 + 0.4, 0.5, { ease: "out" });
    anim(listRows.map((r) => r.r), [{ opacity: 0, translate: "-30px 0" }, { opacity: 1, translate: "0 0" }], b0 + 0.6, 0.35, { stagger: 0.06 });
    anim(ribbon, [{ opacity: 0 }, { opacity: 1 }], b0 + 0.3, 0.5);
    react(b0 + 0.5, "yay");

    const it = T("intro");
    const i0 = it.start;
    hideAt(LP.boot, i0 + 0.5);
    showPage(LP.intro, i0, "whip", 0.5);
    cue(i0, "whoosh", 0.8);
    const ic = { x: G.jb[0] + G.inset + 360, y: G.jb[1] + G.inset + 340 };
    placeHost(i0 + 0.1, 0.9, ic.x, ic.y, 1.7, "springSoft");
    loop(LP.camRing, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 12, { ease: "linear" });
    anim(LP.inSym, [{ opacity: 0, scale: 2 }, { opacity: 1, scale: 1 }], i0 + 0.5, 0.4, { ease: "spring" });
    anim(LP.inVs, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], i0 + 0.8, 0.4);
    anim(LP.lower, [{ opacity: 0, clipPath: "inset(0 100% 0 0)" }, { opacity: 1, clipPath: "inset(0 0% 0 0)" }], i0 + 1.0, 0.5);
    if (it.lines[0]) hop(it.lines[0].start);
    if (it.lines[1]) {
      morph(it.lines[1].start + 0.2, "chart");
      react(it.lines[1].start + 0.4, "money");
    }
    if (it.lines[2]) {
      morph(it.lines[2].start - 0.1, "owl");
      react(it.lines[2].start + 0.3, "wow");
    }

    const ws = T("workspace");
    const w0 = ws.start;
    hideAt(LP.intro, w0 + 0.5);
    showPage(LP.ws, w0, "flip", 0.55);
    placeHost(w0 + 0.1, 0.8, BC[0], BC[1], 1, "springSoft");
    cue(w0 + 0.1, "whoosh", 0.8);
    LP.strip.forEach((p, k) => {
      anim(p.el, [{ opacity: 0, translate: "0 60px" }, { opacity: 1, translate: "0 0" }], w0 + 0.6 + k * 0.12, 0.5, { ease: "spring" });
      if (p.img) K.kenBurns(p.img, w0, ws.end - w0 + 1);
    });
    const typing = ws.typing || [];
    const tS = typing[0] ?? w0 + 1.5;
    const tE = typing[typing.length - 1] ?? w0 + 3;
    typing.forEach((tt) => cue(tt, "key", 0.7));
    hook((t) => {
      let k = 0;
      while (k < typing.length && typing[k] <= t) k++;
      LP.typedText.textContent = B.prompt.slice(0, k);
      LP.caret.style.opacity = t < tS - 0.4 ? 0 : t <= tE + 0.4 || Math.floor(t * 2.2) % 2 === 0 ? 1 : 0;
    });
    anim(LP.input, [{ boxShadow: "0 0 0 0 rgba(255,200,61,0)" }, { boxShadow: "0 0 0 4px rgba(255,200,61,0.9)" }], tS - 0.4, 0.3);
    morph(tS - 0.3, "search");
    const press = tE + 0.45;
    cur.to(w0 + 0.5, 0.01, 1700, 1000).show(w0 + 0.6);
    cur.to(tE - 0.5, 0.7, LP.btnRect.cx + 30, LP.btnRect.cy + 10).click(press);
    anim(LP.btn, [{ scale: 1 }, { scale: 0.9 }, { scale: 1.06 }, { scale: 1 }], press - 0.05, 0.4, { ease: "inOut" });
    cue(press, "enter", 0.8);
    flash(press + 0.05, 0.25, GOLD);
    morph(press + 0.3, "owl");

    const pr = T("prep");
    const p0 = pr.start;
    const p1 = pr.end;
    hideAt(LP.ws, p0 + 0.5);
    showPage(LP.prep, p0, "drop", 0.6);
    cue(p0, "whoosh", 0.7);
    const work0 = p0 + 0.8;
    const work1 = p1 - 1.3;
    const per = (work1 - work0) / LP.steps.length;
    anim(LP.steps.map((s) => s.el), [{ opacity: 0, translate: "-40px 0" }, { opacity: 1, translate: "0 0" }], p0 + 0.4, 0.45, { stagger: 0.08 });
    LP.steps.forEach((st, k) => {
      const a = work0 + k * per;
      const b = a + per;
      set(st.ok, { opacity: 0 }, 0);
      st.sp.style.transformOrigin = "22px 22px";
      loop(st.sp, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 0.8, { ease: "linear" });
      anim(st.el, [{ backgroundColor: "rgba(255,255,255,0.04)" }, { backgroundColor: "rgba(255,200,61,0.16)" }], a, 0.3);
      anim(st.el, [{ backgroundColor: "rgba(255,200,61,0.16)" }, { backgroundColor: "rgba(255,255,255,0.04)" }], b, 0.4, { fill: "forwards" });
      set(st.sp, { opacity: 0 }, b);
      anim(st.ok, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], b, 0.35, { ease: "spring" });
      cue(b, "tick", 0.6);
      morph(a + 0.05, st.shape);
      hook((t) => (st.ct.textContent = t < a ? "–" : `${Math.round(easeOut(prog(t, a, b)) * st.n)}/${st.n}`));
    });
    morph(work1 + 0.4, "check");
    morph(p1 - 0.3, "owl");
    LP.cnts.forEach((c, k) => {
      anim(c.b, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], p0 + 0.6 + k * 0.15, 0.45);
      hook((t) => (c.nb.textContent = Math.round(easeOut(prog(t, work0, work1)) * c.n).toLocaleString("en-US")));
    });
    LP.mosaic.forEach((m, k) => {
      anim(m.el, [{ opacity: 0, rotate: "x 90deg" }, { opacity: 1, rotate: "x 0deg" }], work0 + k * per * 0.8, 0.5, { ease: "spring" });
      if (m.img) K.kenBurns(m.img, p0, p1 - p0 + 1);
      cue(work0 + k * per * 0.8, "pop", 0.35);
    });

    const bd = T("board");
    const bb = bd.start;
    hideAt(LP.prep, bb + 0.5);
    showPage(LP.board, bb, "zoom", 0.5);
    cue(bb, "boom", 0.7);
    LP.cards.forEach((c, k) => {
      const el = c.c || c.fill.el;
      anim(el, [{ opacity: 0, scale: 0.7, rotate: `${k % 2 ? 4 : -4}deg` }, { opacity: 1, scale: 1, rotate: "0deg" }], bb + 0.3 + k * 0.1, 0.45, { ease: "spring" });
      if (c.fill && c.fill.img) K.kenBurns(c.fill.img, bb, bd.end - bb + 2);
      cue(bb + 0.35 + k * 0.1, "pop", 0.3);
    });
    const L1 = bd.lines[0];
    (L1 && L1.marks ? L1.marks : []).forEach((mk) => {
      const ci = secs.findIndex((s) => s.id === mk.key);
      if (ci < 0 || !LP.cards[ci] || !LP.cards[ci].c) return;
      const c = LP.cards[ci];
      const t = (L1.tokens[mk.at] || L1.tokens[0]).s;
      cur.to(t - 0.5, 0.5, c.rect.x + c.rect.w * 0.7, c.rect.y + c.rect.h * 0.6);
      anim(c.hl, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], t - 0.05, 1.3, { ease: "inOut" });
      anim(listRows[ci].hl, [{ opacity: 0 }, { opacity: 0.8 }, { opacity: 0 }], t - 0.05, 1.2, { ease: "inOut" });
      cue(t, "tick", 0.4);
    });
    morph(L1 ? L1.start + 0.2 : bb + 1, "eye");
    react(bd.lines[1] ? bd.lines[1].start : bd.end - 1, "fire");
    morph(bd.end - 0.8, "owl");
  }

  /* ---------- rounds ---------- */
  SP.forEach((P, i) => {
    const s = P.s;
    const blk = T(`sec-${i}`);
    const S = blk.start;
    const Ee = blk.end;
    const tL = P.tLine;
    const t0 = tL.start;
    const rcIn = V ? S - 0.1 : S + 0.3;
    const pgIn = V ? Math.min(t0 - 0.02, S + 0.42) : t0 - 0.5;
    if (!V && listRows[i]) {
      const r = P.listRect;
      cur.to(S - 0.55, 0.6, r.x + r.w * 0.55, r.y + r.h * 0.55).click(S + 0.2);
      anim(listRows[i].hl, [{ opacity: 0 }, { opacity: 1 }], S + 0.22, 0.25);
      anim(listRows[i].hl, [{ opacity: 1 }, { opacity: 0 }], Ee - 0.25, 0.3, { fill: "forwards" });
      anim(listRows[i].ok, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], Ee - 0.2, 0.35, { ease: "spring" });
    }
    // previous page leaves under the round card
    if (i > 0) hideAt(SP[i - 1].page, rcIn + 0.3);
    else if (!V) hideAt(LP.board, rcIn + 0.3);
    // ring-announcer card
    set(P.rc, { visibility: "visible" }, rcIn);
    anim(P.rc, [{ opacity: 0, scale: 1.12 }, { opacity: 1, scale: 1 }], rcIn, 0.22);
    anim(P.rcK, [{ opacity: 0, translate: "0 -40px" }, { opacity: 1, translate: "0 0" }], rcIn + 0.05, 0.3);
    anim(P.rcN, [{ opacity: 0, scale: 3, filter: "blur(12px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], rcIn + 0.1, 0.32, { ease: "out" });
    anim(P.rcL, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], rcIn + (V ? 0.15 : 0.35), 0.3);
    cue(rcIn + 0.1, "boom", 0.85);
    cue(rcIn + 0.12, "chime", 0.5);
    if (!V) {
      shake(rcIn + 0.4, 10);
      fireworks(rcIn + 0.45, 2);
      crowdFlash(rcIn + 0.4);
      hop(rcIn + 0.4);
    }
    anim(P.rc, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.4 }], pgIn - 0.05, 0.28, { ease: "in", fill: "forwards" });
    hideAt(P.rc, pgIn + 0.3);
    // the round itself
    showPage(P.page, pgIn, STYLES[i % STYLES.length], 0.5);
    cue(pgIn, "whoosh", 0.7);
    anim(P.badge, [{ scale: 2.4, rotate: "-10deg" }, { scale: 1, rotate: "0deg" }], pgIn + 0.15, 0.35, { ease: "spring" });
    anim(P.spans, [{ opacity: 0 }, { opacity: 1 }], pgIn + 0.15, 0.25, { stagger: 0.03 });
    K.karaoke(P.spans, P.boxes, P.mark, tL, { dim: "rgba(255,255,255,0.34)", ink: "#ffffff", color: GOLD });
    anim([...P.vis.children].filter((c) => !c.classList.contains("ar-rocket") && !c.classList.contains("burst")), [{ opacity: 0, translate: "0 46px" }, { opacity: 1, translate: "0 0" }], pgIn + 0.2, 0.5, { stagger: 0.08, ease: "out" });
    morph(t0 - 0.1, K.KIND_SHAPE[s.kind] || "news");
    morph(Math.min(tL.end + 1.4, Ee - 0.6), "owl");
    const lines = s.lines.map((l) => ({ cue: l.cue, id: l.id, text: l.text, L: LINES[l.id] })).filter((x) => x.L);
    const cued = new Set(lines.map((l) => l.cue).filter((c) => P.items[c]));
    Object.entries(P.items).forEach(([k, it]) => {
      if (!cued.has(k)) {
        it._done = true;
        it.rev(t0 + 0.5);
      }
    });
    let lastKey = null;
    lines.forEach((ln, k) => {
      const t = ln.L.start;
      const tn = lines[k + 1] ? lines[k + 1].L.start : Ee - 0.2;
      if (ln.cue === "punch" && P.stamps[ln.id]) {
        const st = P.stamps[ln.id];
        const tOut = Math.min(tn - 0.2, ln.L.end + 0.9);
        anim(P.vis, [{ opacity: 1, filter: "blur(0px)" }, { opacity: 0.12, filter: "blur(6px)" }], t - 0.12, 0.2, { fill: "forwards" });
        anim(P.vis, [{ opacity: 0.12, filter: "blur(6px)" }, { opacity: 1, filter: "blur(0px)" }], tOut, 0.3, { fill: "forwards" });
        anim(st.st, [{ opacity: 0, scale: 2.6, rotate: "-14deg" }, { opacity: 1, scale: 1, rotate: "-4deg" }], t - 0.08, 0.3, { ease: "out" });
        anim(st.st, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.7 }], tOut, 0.22, { ease: "in", fill: "forwards" });
        cue(t - 0.06, "boom", 0.9);
        shake(t, 14);
        crowdFlash(t);
        react(t + 0.05, st.tone === "up" ? "yay" : st.tone === "down" ? "oops" : "wow");
      } else if (ln.cue === "next" && P.nx) {
        anim(P.vis, [{ opacity: 1, filter: "blur(0px)" }, { opacity: 0.14, filter: "blur(5px)" }], t - 0.2, 0.3, { fill: "forwards" });
        anim(P.nx, [{ opacity: 0, translate: "100% 0" }, { opacity: 1, translate: "0 0" }], t - 0.2, 0.45, { ease: "out" });
        cue(t - 0.2, "whoosh", 0.7);
        hop(t + 0.1);
      } else if (ln.cue === "twist" && P.upset) {
        // the silence beat: lights out, then the slam
        q(t - 1.0, () => anim(beams, [{ opacity: 1 }, { opacity: 0.05 }], t - 1.0, 0.25, { fill: "forwards" }));
        q(t - 0.02, () => anim(beams, [{ opacity: 0.05 }, { opacity: 1 }], t - 0.02, 0.12, { fill: "forwards" }));
        anim(stands, [{ opacity: 1 }, { opacity: 0.25 }], t - 1.0, 0.3, { fill: "forwards" });
        anim(stands, [{ opacity: 0.25 }, { opacity: 1 }], t - 0.02, 0.15, { fill: "forwards" });
        anim(P.dark, [{ opacity: 0 }, { opacity: 0.9 }], t - 1.0, 0.3);
        anim(P.dark, [{ opacity: 0.9 }, { opacity: 0 }], t + 0.02, 0.2, { fill: "forwards" });
        anim(P.vis, [{ opacity: 1, filter: "blur(0px)" }, { opacity: 0.06, filter: "blur(8px)" }], t - 1.0, 0.3, { fill: "forwards" });
        anim(P.vis, [{ opacity: 0.06, filter: "blur(8px)" }, { opacity: 1, filter: "blur(0px)" }], t + 1.3, 0.3, { fill: "forwards" });
        const ut = P.upset.firstChild;
        anim(ut, [{ opacity: 0, scale: 3.2, rotate: "-8deg" }, { opacity: 1, scale: 1, rotate: "-3deg" }], t - 0.04, 0.3, { ease: "out" });
        loop(ut, [{ filter: "brightness(1)" }, { filter: "brightness(1.6)" }], t, 0.25, { direction: "alternate" });
        anim(ut, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.6 }], t + 1.2, 0.25, { ease: "in", fill: "forwards" });
        flash(t - 0.02, 0.9);
        cue(t - 0.03, "boom", 1);
        shake(t + 0.02, 22);
        cannon(t + 0.05, -1);
        cannon(t + 0.12, 1);
        crowdFlash(t + 0.1);
        react(t + 0.05, "wow");
        const tone = s.visual.tone;
        tugAt(t + 0.2, tone === "up" ? 0.55 : tone === "down" ? -0.6 : 0);
        P.items.twist.rev(t + 1.3);
        P.items.twist._done = true;
        focus(P.items.twist, t + 1.4, tn);
      } else if (P.items[ln.cue]) {
        const it = P.items[ln.cue];
        if (!it._done) {
          it._done = true;
          it.rev(t);
        }
        if (ln.cue !== lastKey) focus(it, t, tn);
      }
      lastKey = ln.cue;
    });
    if (s.kind === "numbers") react(t0 + 0.4, "money");
  });
  function focus(it, t, tn) {
    if (!it.rect) return;
    tele(it.rect, t - 0.05, Math.min(tn - 0.15, t + 3.2));
    if (!V) cur.to(t - 0.45, 0.5, it.rect.x + it.rect.w * 0.82, it.rect.y + Math.min(it.rect.h * 0.4, 60));
  }

  /* ---------- long: final score + trophy ---------- */
  const lastPage = SP.length ? SP[SP.length - 1].page : pgHook;
  if (!V) {
    const rc = T("recap");
    const r0 = rc.start;
    hideAt(lastPage, r0 + 0.6);
    showPage(LP.recap, r0 + 0.1, "zoom", 0.5);
    cue(r0 + 0.1, "boom", 0.9);
    cannon(r0 + 0.5, -1);
    cannon(r0 + 0.6, 1);
    crowdFlash(r0 + 0.5);
    hook((t) => {
      LP.fsB.textContent = Math.round(easeOut(prog(t, r0 + 0.6, r0 + 1.6)) * LP.score[0]);
      LP.fsR.textContent = Math.round(easeOut(prog(t, r0 + 0.6, r0 + 1.6)) * LP.score[1]);
    });
    anim([LP.fsB, LP.fsR], [{ rotate: "x 90deg" }, { rotate: "x 0deg" }], r0 + 0.6, 0.5, { stagger: 0.15, ease: "spring" });
    LP.collage.forEach((p, k) => {
      anim(p.el, [{ opacity: 0, translate: "160px 40px", scale: 0.8 }, { opacity: 1, translate: "0 0", scale: 1 }], r0 + 0.6 + k * 0.25, 0.7, { ease: "springSoft" });
      if (p.img) K.kenBurns(p.img, r0, rc.end - r0 + 1);
    });
    LP.rrows.forEach((r, k) => {
      anim(r.r, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], r0 + 0.8 + k * 0.15, 0.5);
      K.karaoke(r.spans, r.boxes, r.mk, r.line, { dim: "rgba(255,255,255,0.34)", ink: "#ffffff", color: GOLD });
      const rr = K.rectOf(r.r);
      cur.to(r.line.start - 0.5, 0.6, rr.x + rr.w - 60, rr.cy);
      cue(r.line.start, "tick", 0.4);
    });
    morph(r0 + 0.8, "check");
    react(r0 + 1.6, LP.score[0] >= LP.score[1] ? "yay" : "oops");
    morph(rc.end - 0.6, "owl");

    const ou = T("outro");
    const o0 = ou.start;
    hideAt(LP.recap, o0 + 0.6);
    showPage(LP.outro, o0 + 0.1, "drop", 0.6);
    cue(o0 + 0.1, "whoosh", 0.8);
    loop(LP.rays, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 16, { ease: "linear" });
    anim(LP.trophy, [{ opacity: 0, translate: "0 200px", scale: 0.6 }, { opacity: 1, translate: "0 0", scale: 1 }], o0 + 0.3, 0.7, { ease: "spring" });
    loop(LP.trophy, [{ rotate: "-2deg" }, { rotate: "2deg" }], o0 + 1.0, 2.4, { direction: "alternate" });
    anim(LP.plaque, [{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1 }], o0 + 0.8, 0.4, { ease: "spring" });
    fireworks(o0 + 0.6, 3);
    cue(o0 + 0.4, "chime", 0.7);
    const l0 = ou.lines.find((l) => l.id === "outro-0");
    if (LP.comment) {
      const tc = l0 ? l0.start - 0.2 : o0 + 0.6;
      anim(LP.comment, [{ opacity: 0, translate: "60px 0", scale: 0.9 }, { opacity: 1, translate: "0 0", scale: 1 }], tc, 0.5, { ease: "spring" });
      cue(tc, "pop", 0.6);
      react(tc + 0.4, "hmm");
    }
    const last = ou.lines[ou.lines.length - 1];
    const si = last ? last.tokens.findIndex((t) => /subscri|सब्सक्राइब/i.test(t.w)) : -1;
    const subT = last ? (si >= 0 ? last.tokens[si].e : last.end - 0.5) : ou.end - 2;
    anim(LP.sub, [{ opacity: 0, scale: 0.6, translate: "0 30px" }, { opacity: 1, scale: 1, translate: "0 0" }], (last ? last.start : subT - 1) - 0.2, 0.5, { ease: "spring" });
    cur.to(subT - 0.7, 0.6, LP.subRect.cx + 30, LP.subRect.cy + 8).click(subT + 0.1);
    set(LP.subOn, { opacity: 0 }, 0);
    anim(LP.subOff, [{ opacity: 1 }, { opacity: 0 }], subT + 0.15, 0.15, { fill: "forwards" });
    anim(LP.subOn, [{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }], subT + 0.25, 0.3, { ease: "spring" });
    anim(LP.sub, [{ backgroundColor: "#e62117" }, { backgroundColor: "#1f9d57" }], subT + 0.2, 0.3);
    cue(subT + 0.2, "chime", 0.9);
    cannon(subT + 0.2, -1);
    cannon(subT + 0.28, 1);
    morph(subT + 0.2, "heart");
    react(subT + 0.3, "love");
    morph(subT + 1.6, "owl");
    cur.hide(ou.end - 1.2);
  } else {
    /* ---------- vertical: CTA end card ---------- */
    const ou = T("outro");
    const o0 = ou.start;
    hideAt(lastPage, o0 + 0.5);
    showPage(LP.outro, o0, "drop", 0.5);
    cue(o0, "whoosh", 0.8);
    loop(LP.rays, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 14, { ease: "linear" });
    anim(LP.trophy, [{ opacity: 0, translate: "0 160px", scale: 0.5 }, { opacity: 1, translate: "0 0", scale: 1 }], o0 + 0.15, 0.6, { ease: "spring" });
    fireworks(o0 + 0.4, 3);
    cur.to(o0, 0.01, 900, 2050).show(o0 + 0.2);
    Object.entries(cta.btns)
      .sort((a, b) => a[1].t - b[1].t)
      .forEach(([k, b]) => {
        const r = ctaRects[k];
        cur.to(b.t - 0.5, 0.45, r.cx + 20, r.cy + 10).click(b.t);
        react(b.t + 0.05, k === "subscribe" ? "love" : k === "comment" ? "hmm" : "yay");
        if (k === "subscribe") {
          cannon(b.t + 0.15, -1);
          cannon(b.t + 0.2, 1);
          morph(b.t + 0.2, "heart");
          morph(b.t + 1.4, "owl");
        }
      });
  }
  const fade = h("div", "ar-fade see-through qa-skip", stage);
  anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - (V ? 0.35 : 0.8), V ? 0.35 : 0.8, { ease: "linear" });

  /* ---------- captions ---------- */
  CAPS.sort((a, b) => a.tIn - b.tIn);
  CAPS.forEach((c, k) => {
    const nx = CAPS[k + 1];
    let out = c.last ? Math.min(c.lineEnd + 1.0, c.blockEnd - 0.15) : nx ? nx.tIn - 0.2 : c.lineEnd + 0.6;
    out = Math.max(c.tIn + 0.25, out);
    if (nx) out = Math.min(out, nx.tIn - 0.17);
    anim(c.el, [{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], c.tIn, 0.16, { ease: "out" });
    anim(c.el, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -10px" }], out, 0.15, { ease: "linear", fill: "forwards" });
    c.spans.forEach((sp, j) => {
      const tk = c.toks[j];
      anim(sp, [{ color: "rgba(255,255,255,0.42)" }, { color: tk.em ? GOLD : "#ffffff" }], tk.s, 0.1, { ease: "linear" });
      if (tk.em) anim(sp, [{ scale: 1 }, { scale: 1.14 }, { scale: 1 }], tk.s, 0.3);
    });
  });

  /* ---------- flush queued host / world actions in time order ---------- */
  RX.sort((a, b) => a.t - b.t);
  let lastR = -9;
  RX.forEach((r) => {
    if (r.t - lastR < 1.5) return;
    lastR = r.t;
    q(r.t, () => host.react(r.t, r.kind));
  });
  Q.sort((a, b) => a.t - b.t || a.k - b.k);
  Q.forEach((x) => x.fn());
  TUGS.sort((a, b) => a.t - b.t);
  // relative nudges build on the previous target
  let base = 0;
  TUGS.forEach((k) => {
    if (k.v !== undefined) base = k.v;
    else {
      k.base = base;
      base = clamp(base + k.d, -0.9, 0.9);
    }
  });

  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
