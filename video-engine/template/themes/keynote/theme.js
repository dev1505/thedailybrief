/* Keynote template: a black stage with soft spotlights; every scene is a slide that zooms and blurs into the next. */
(async function () {
  const { anim, set, loop, hook, cue, clamp, easeOut, easeInOut, prog } = E;
  const { B, T, LINES, total, IMG, h, esc, icon, tr, tokens, streamWords, image, kenBurns } = K;
  const A = K.ACCENT;
  const mixHex = (hex, to, p) => {
    const a = parseInt(hex.slice(1), 16);
    const b = parseInt(to.slice(1), 16);
    return "#" + [16, 8, 0].map((s) => Math.round(((a >> s) & 255) * (1 - p) + ((b >> s) & 255) * p).toString(16).padStart(2, "0")).join("");
  };
  const n = B.sections.length;
  const pad2 = (k) => String(k).padStart(2, "0");
  const slotFor = (s) => {
    const m = { story: "story", trends: "trends", market: "market", drivers: "driver-0", watch: "topic" };
    let slot = m[s.kind];
    if (s.kind === "drivers" && !IMG[slot]) slot = ["driver-1", "driver-2"].find((k) => IMG[k]) || null;
    return slot && IMG[slot] ? slot : null;
  };

  const stage = K.$("#stage");
  const spot = h("div", "kn-spot", stage);
  const glow = h("div", "kn-glow", stage);
  const camEl = h("div", "cam", stage);
  const slide = (cls) => h("div", "slide " + cls, camEl);

  /* ---------- stage light (intro + outro) ---------- */
  const light = h("div", "light", camEl);
  const cone = h("div", "cone", light);
  const pool = h("div", "pool", light);

  /* ---------- boot ---------- */
  const sBoot = slide("s-boot");
  const btWrap = h("div", "bt-wrap", sBoot);
  const btName = h("div", "bt-name", btWrap);
  const btChars = K.letters(btName, B.channel);
  const btSheen = h("div", "bt-sheen qa-skip", btWrap, esc(B.channel));
  const btLine = h("div", "bt-line", sBoot);
  const btSub = h("div", "bt-sub", sBoot, `${esc(B.dateShort)} · ${esc(B.topic)}`);

  /* ---------- intro (mascot under the cone, nothing else) ---------- */
  const sIntro = slide("s-intro");

  /* ---------- workspace ---------- */
  const sWs = slide("s-ws");
  const wsBg = IMG.topic ? image("topic", sWs, "ws-bg", { credit: false }) : null;
  const wsKick = h("div", "ws-kick", sWs);
  const wsKickW = streamWords(wsKick, tr("What's moving {x} right now?").replace("{x}", B.topic));
  const wsPill = h("div", "ws-pill", sWs);
  const wsRing = h("div", "ring", wsPill);
  wsPill.insertAdjacentHTML("beforeend", icon("search", "ico sico"));
  const wsPh = h("div", "ws-ph", wsPill, esc(tr("Type a company, a market or a theme…")));
  const wsTyped = h("div", "ws-typed", wsPill);
  const wsTxt = h("span", "", wsTyped);
  const wsCaret = h("span", "ws-caret", wsTyped);
  const wsGo = h("div", "ws-go", wsPill, icon("right"));
  const wsChips = h("div", "ws-chips", sWs);
  h("span", "", wsChips, esc(tr("People also search")));
  const chipEls = (B.suggestions || []).slice(0, 5).map((s) => h("span", "chip", wsChips, esc(s)));

  /* ---------- prep ---------- */
  const sPrep = slide("s-prep");
  const ppKick = h("div", "pp-kick", sPrep, `${esc(tr("Building your brief"))} · <b>${esc(B.topic)}</b>`);
  const ppRow = h("div", "pp-row", sPrep);
  const STATS = [
    [B.stats.headlines, tr("headlines")],
    [B.stats.outlets, tr("outlets")],
    [n, tr("sections")],
  ];
  const ppCols = STATS.map(([v, lab]) => {
    const c = h("div", "pp-col", ppRow);
    const num = h("div", "pp-num", c, String(v));
    const l = h("div", "pp-lab", c, esc(lab));
    return { c, num, l, v };
  });
  const ppBar = h("div", "pp-bar", sPrep);
  const ppFill = h("i", "", ppBar);
  const ppHead = h("b", "", ppBar);
  const ppStep = h("div", "pp-step", sPrep, esc(tr("Preparing")));
  const ppPct = h("div", "pp-pct", sPrep, "0%");
  const ppSrc = h("div", "pp-src", sPrep);
  const srcEls = B.sources.slice(0, 9).map((s) => h("span", "", ppSrc, esc(s)));

  /* ---------- board ---------- */
  const sBoard = slide("s-board");
  const bdKick = h("div", "bd-kick", sBoard, `${esc(B.channel)} · ${esc(B.dateShort)}`);
  const bdTitle = h("div", "bd-title", sBoard);
  const bdTitleW = streamWords(bdTitle, `${B.topic}, ${tr("today")}`);
  const bdPill = h("div", "bd-pill", sBoard, `<i></i>${esc(tr("Ready"))} · ${n} ${esc(tr("sections"))}`);
  const grid = h("div", "bd-grid", sBoard);
  function bento(cnt, W, H, g) {
    if (cnt === 1) return [[0, 0, W, H, true]];
    const bigW = Math.round(W * 0.43);
    const rest = cnt - 1;
    const rows = [Math.floor(rest / 2), rest - Math.floor(rest / 2)].filter((c) => c > 0);
    const rx = bigW + g;
    const rw = W - rx;
    const rh = (H - g * (rows.length - 1)) / rows.length;
    const out = [[0, 0, bigW, H, true]];
    rows.forEach((c, ri) => {
      const wts = c === 1 ? [1] : c === 2 ? (ri % 2 ? [0.4, 0.6] : [0.6, 0.4]) : Array(c).fill(1);
      const sum = wts.reduce((a, b) => a + b, 0);
      const avail = rw - g * (c - 1);
      let x = rx;
      wts.forEach((w) => {
        const ww = (avail * w) / sum;
        out.push([x, ri * (rh + g), ww, rh, false]);
        x += ww + g;
      });
    });
    return out;
  }
  const RECTS = bento(n, 1760, 620, 20);
  const tiles = B.sections.map((s, i) => {
    const [x, y, w, hh, big] = RECTS[i];
    const slot = slotFor(s);
    const el = h("div", "tile" + (big ? " big" : "") + (slot ? "" : " noimg"), grid);
    el.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${hh}px;--c:${s.color}`;
    const img = slot ? image(slot, el, "t-img", { credit: false }) : null;
    h("div", "t-shade", el);
    let spark = null;
    if (s.kind === "market" && s.visual.series && s.visual.series.length > 2) {
      const pts = s.visual.series;
      const sw = w - 60;
      const SH = 90;
      const mn = Math.min(...pts);
      const mx = Math.max(...pts);
      const d = pts.map((p, k) => `${k ? "L" : "M"}${((k / (pts.length - 1)) * sw).toFixed(1)},${(SH - ((p - mn) / (mx - mn || 1)) * SH).toFixed(1)}`).join("");
      spark = h("div", "t-spark", el);
      spark.innerHTML = `<svg width="${sw}" height="${SH}" viewBox="0 0 ${sw} ${SH}" style="overflow:visible"><path d="${d}" fill="none" stroke="${s.visual.changePct >= 0 ? "#30d158" : "#ff453a"}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
    }
    const head = h("div", "t-head", el, `<b>${pad2(i + 1)}</b><i></i>${esc(s.label)}`);
    const ttl = h("div", "t-ttl", el, esc(s.summary));
    const meta = h("div", "t-meta", el, esc(s.meta));
    const ring = h("div", "t-ring", el);
    const done = h("div", "t-done", el, icon("check"));
    return { s, el, img, spark, head, ttl, meta, ring, done, big, w, hh };
  });

  /* ---------- section slides ---------- */
  const secs = B.sections.map((s, i) => {
    const d = slide("sec");
    d.style.setProperty("--c", s.color);
    const mslot = slotFor(s);
    const morph = mslot ? image(mslot, d, "sx-morph", { credit: false }) : null;
    h("div", "sx-spot", d);
    const wash = h("div", "sx-wash", d);
    const back = h("div", "sx-back", d, `<svg viewBox="0 0 14 16"><path d="M13 1 L1 8 L13 15 Z"/></svg>${esc(tr("Overview"))}`);
    const count = h("div", "sx-count", d, `<b>${pad2(i + 1)}</b> / ${pad2(n)}`);
    const lab = h("div", "sx-lab", d, `<i></i>${esc(s.label)}`);
    const tx = K.sectionText(d, s);
    const vis = h("div", "d-vis", d);
    let banner = null;
    const bslot = s.kind === "trends" ? "trends" : s.kind === "market" ? "market" : s.kind === "watch" ? "topic" : null;
    if (bslot && IMG[bslot]) banner = image(bslot, vis, "banner", { credit: false });
    const items = K.buildVisual(s, vis, { chartW: 600, chartH: 170 });
    const progEl = h("div", "sx-prog", d);
    const progFill = h("i", "", progEl);
    return { s, d, morph, wash, back, count, lab, tx, vis, banner, items, progFill };
  });

  /* ---------- recap ---------- */
  const sRecap = slide("s-recap");
  const rcKick = h("div", "rc-kick", sRecap, esc(tr("Before you go")));
  const rcTitle = h("div", "rc-title", sRecap);
  const rcTitleW = streamWords(rcTitle, `${B.takeaways.length} ${tr("things to remember")}`);
  const RC_TOP = 250;
  const RC_STEP = Math.min(250, 760 / Math.max(1, B.takeaways.length));
  const rcRows = B.takeaways.map((l, k) => {
    const r = h("div", "rc-row", sRecap);
    r.style.top = `${RC_TOP + k * RC_STEP}px`;
    r.style.height = `${RC_STEP - 20}px`;
    const num = h("div", "rc-n", r, String(k + 1));
    const tx = h("div", "tx rc-tx", r);
    const line = LINES[l.id];
    const spans = tokens(tx, line);
    const mk = h("div", "mark", tx);
    return { r, num, tx, spans, mk, line };
  });

  /* ---------- outro ---------- */
  const sub = h("div", "sub", camEl);
  const subBtn = h("div", "btn", sub, `${icon("bell")}${esc(tr("Subscribe"))}`);
  const subOn = h("div", "btn on", sub, `${icon("check")}${esc(tr("Subscribed"))}`);
  const endl = h("div", "endl", camEl, `${esc(tr("New brief every weekday"))} · ${esc(B.channel)}`);

  /* ---------- host, cursor, captions ---------- */
  const mcol = {
    B: [A, mixHex(A, "#ffffff", 0.22)],
    X: [A, mixHex(A, "#ffffff", 0.22)],
    L: ["#f5f5f7", "#e5e5ea"],
    W: ["#ffffff", "#f2f2f7"],
    P: ["#000000", "#000000"],
    A: ["#ffcc00", "#ffb800"],
    H: ["#ffd60a", "#ffe15a"],
    K: ["#1c1c1e", "#2c2c2e"],
  };
  const host = K.mascot(camEl, { size: 300, colors: mcol });
  const cur = K.cursor(camEl, { fill: "#ffffff", stroke: "#000000" });
  const cap = h("div", "cap", stage);
  h("div", "kn-vig see-through", stage);
  const fade = h("div", "kn-fade", stage);
  K.coldOpen(stage);

  /* ================= measure ================= */
  await K.ready();
  // fonts load lazily: make sure every face used below is in before measuring
  await Promise.all(["600 60px Clash", "500 60px Clash", "400 30px Text", "500 30px Text", "600 30px Text", "700 30px Text", "600 30px Display"].map((f) => document.fonts.load(f).catch(() => null)));
  if (K.LANG === "hi") await document.fonts.load("500 30px Deva").catch(() => null);
  await E.frame();
  K.setRoot(camEl);
  K.fit(btName, { min: 60, max: 156, maxW: 1600, maxH: 190 });
  btSheen.style.fontSize = btName.style.fontSize;
  K.fit(wsKick, { min: 40, max: 76, maxW: 1600, maxH: 150 });
  wsTxt.textContent = B.prompt;
  K.fit(wsTyped, { min: 24, max: 44, maxW: 840, maxH: 128 });
  wsTxt.textContent = "";
  K.fit(wsPh, { min: 22, max: 44, maxW: 840, maxH: 128 });
  while (chipEls.length && wsChips.scrollWidth > wsChips.clientWidth + 1) chipEls.pop().remove();
  ppCols.forEach((c) => K.fit(c.num, { min: 90, max: 200, maxH: 210 }));
  while (srcEls.length > 2 && ppSrc.scrollWidth > ppSrc.clientWidth + 1) srcEls.pop().remove();
  K.fit(bdTitle, { min: 40, max: 72, maxW: 1100, maxH: 90 });
  K.fit(rcTitle, { min: 36, max: 66, maxW: 1500, maxH: 90 });
  tiles.forEach((tl) => {
    const top = tl.big ? (tl.img ? tl.hh * 0.6 : 90) : tl.spark ? 190 : 76;
    const maxH = tl.hh - 72 - top;
    const maxW = tl.w - 60;
    K.fit(tl.ttl, { min: 18, max: tl.big ? 50 : Math.min(38, tl.w / 12), maxW, maxH });
  });
  secs.forEach((sx) => {
    const { tx } = sx;
    K.fit(tx.title, { min: 42, max: 84, maxW: 1010, maxH: 290 });
    tx.body.style.top = tx.title.offsetTop + tx.title.offsetHeight + 34 + "px";
    let fs = 42;
    tx.body.style.fontSize = fs + "px";
    while (tx.body.offsetTop + tx.body.offsetHeight > 1005 && fs > 21) tx.body.style.fontSize = --fs + "px";
    // short sections: centre the whole reading block on the stage
    const slack = 1000 - (tx.body.offsetTop + tx.body.offsetHeight);
    if (slack > 40) {
      const dy = Math.round(Math.min(slack / 2, 150));
      [sx.lab, tx.title, tx.body].forEach((el) => (el.style.top = el.offsetTop + dy + "px"));
    }
    const MAXV = 870;
    for (const key of ["volume", "income", "range", "why"]) {
      if (sx.vis.scrollHeight <= MAXV) break;
      const it = sx.items[key];
      if (it) (it.el.remove(), delete sx.items[key]);
    }
    if (sx.vis.scrollHeight > MAXV && sx.banner) (sx.banner.el.remove(), (sx.banner = null));
    K.fitBox(sx.vis, MAXV);
    const vh = sx.vis.getBoundingClientRect().height;
    sx.vis.style.top = Math.round(140 + Math.max(0, (MAXV - vh) / 2)) + "px";
    K.measureText(tx);
    Object.values(sx.items).forEach((it) => (it.rect = K.rectOf(it.el)));
    sx.backRect = K.rectOf(sx.back);
    sx.labRect = K.rectOf(sx.lab);
  });
  rcRows.forEach((r) => {
    K.fit(r.tx, { min: 28, max: 76, maxW: 1420, maxH: RC_STEP - 40 });
    r.tx.style.top = Math.round(Math.max(10, (RC_STEP - 20 - r.tx.offsetHeight) / 2)) + "px";
    r.boxes = K.wordBoxes(r.spans);
  });
  tiles.forEach((tl) => (tl.rect = K.rectOf(tl.el)));
  const pillRect = K.rectOf(bdPill);
  const rcTitleRect = K.rectOf(rcTitle);
  const subRect = K.rectOf(sub);
  const wsPillRect = K.rectOf(wsPill);

  /* ================= schedule ================= */
  const cam = K.camera(camEl);
  set(fade, { opacity: 0 }, 0);
  loop(spot, [{ translate: "-140px 0", scale: 1 }, { translate: "160px 40px", scale: 1.08 }, { translate: "-140px 0", scale: 1 }], 0, 17);
  loop(glow, [{ translate: "120px 0", opacity: 0.7 }, { translate: "-160px -40px", opacity: 1 }, { translate: "120px 0", opacity: 0.7 }], 0, 13);
  const SLIDES = [sBoot, sIntro, sWs, sPrep, sBoard, sRecap, ...secs.map((x) => x.d)];
  SLIDES.forEach((el) => set(el, { opacity: 0, visibility: "hidden" }, 0));
  [light, sub, endl].forEach((el) => set(el, { opacity: 0 }, 0));
  set(cap, { opacity: 1 }, 0);

  function slideIn(el, t, o = {}) {
    set(el, { visibility: "visible" }, t);
    anim(el, [{ opacity: 0, scale: o.from ?? 0.9, filter: "blur(18px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], t, o.dur ?? 0.9, { ease: "out" });
  }
  function slideOut(el, t, o = {}) {
    const d = o.dur ?? 0.6;
    anim(el, [{ opacity: 1, scale: 1, filter: "blur(0px)" }, { opacity: 0, scale: o.to ?? 1.1, filter: "blur(18px)" }], t, d, { ease: "in", fill: "forwards" });
    set(el, { visibility: "hidden" }, t + d);
  }
  const capsFrom = (blk, endT) => {
    const before = cap.children.length;
    K.captions(cap, blk, endT, "ln", { dimOpacity: 0.28 });
    [...cap.children].slice(before).forEach((el) => K.fit(el, { min: 30, max: 54, maxW: 1600, maxH: 150 }));
  };
  const lightOn = (t) => {
    anim(light, [{ opacity: 0 }, { opacity: 1 }], t, 0.9, { ease: "outSoft", fill: "forwards" });
    anim(cone, [{ scale: "0.6 1", opacity: 0 }, { scale: "1 1", opacity: 1 }], t, 1.0, { ease: "out", fill: "forwards" });
    cue(t, "rise", 0.5);
  };
  const lightOff = (t) => anim(light, [{ opacity: 1 }, { opacity: 0 }], t, 0.5, { ease: "in", fill: "forwards" });
  loop(pool, [{ scale: "1 1", opacity: 0.85 }, { scale: "1.08 1", opacity: 1 }, { scale: "1 1", opacity: 0.85 }], 0, 3.4);
  loop(cone, [{ rotate: "-1.6deg" }, { rotate: "1.6deg" }, { rotate: "-1.6deg" }], 0, 7, { fill: "both" });

  /* ---------- boot: name revealed by a light sweep ---------- */
  const bt = T("boot");
  const b0 = bt.start;
  set(sBoot, { visibility: "visible", opacity: 1 }, b0 - 0.25);
  anim(btChars, [{ opacity: 0, filter: "blur(12px)", translate: "0 30px" }, { opacity: 1, filter: "blur(0px)", translate: "0 0" }], b0 - 0.1, 0.55, { stagger: 0.03, ease: "out" });
  anim(btChars, [{ color: "#3a3a3c" }, { color: "#ffffff" }], b0 + 0.35, 0.3, { stagger: 0.045 });
  anim(btSheen, [{ backgroundPosition: "130% 0" }, { backgroundPosition: "-30% 0" }], b0 + 0.3, 1.5, { ease: "inOut" });
  anim(btWrap, [{ scale: 0.94 }, { scale: 1.03 }], b0 - 0.1, bt.end - b0 + 0.8, { ease: "outSoft" });
  anim(btLine, [{ scale: "0 1", opacity: 0 }, { scale: "1 1", opacity: 1 }], b0 + 0.6, 0.9, { ease: "out" });
  anim(btSub, [{ opacity: 0, translate: "0 16px", letterSpacing: "18px" }, { opacity: 1, translate: "0 0", letterSpacing: "8px" }], b0 + 0.75, 0.9, { ease: "out" });
  cue(b0 + 0.3, "rise", 0.6);
  cue(b0 + 0.9, "chime", 0.5);

  /* ---------- intro: owl forms under the spotlight ---------- */
  const it = T("intro");
  const i0 = it.start;
  slideOut(sBoot, i0, { to: 1.18, dur: 0.7 });
  cue(i0, "whoosh", 0.7);
  set(sIntro, { visibility: "visible", opacity: 1 }, i0);
  lightOn(i0 + 0.15);
  host.place(0, 0.001, 960, 460, 1.35);
  host.assemble(i0 + 0.5);
  cam.to(i0 + 0.5, it.end - i0 - 0.5, 1.05, 960, 520);
  capsFrom(it, it.end - 0.15);
  host.hop(it.lines[0].start);
  const il = it.lines;
  if (il[1]) {
    const tk = il[1].tokens;
    host.morph(tk[Math.floor(tk.length * 0.35)].s, "news").morph(tk[Math.floor(tk.length * 0.55)].s, "search").morph(tk[Math.floor(tk.length * 0.75)].s, "chart");
  }
  if (il[2]) host.morph(il[2].start - 0.2, "owl").hop(il[2].start + 0.5);

  /* ---------- workspace: pill search field center stage ---------- */
  const ws = T("workspace");
  const s0 = ws.start;
  lightOff(s0);
  cam.to(s0, 0.8, 1, 960, 540);
  slideIn(sWs, s0 + 0.25, { from: 0.86 });
  cue(s0 + 0.2, "whoosh", 0.7);
  host.place(s0 + 0.1, 0.9, 960, 150, 0.42, "springSoft");
  if (wsBg) kenBurns(wsBg, s0, ws.end - s0 + 1.5, { from: 1.25, to: 1.05 });
  anim(wsKickW, [{ opacity: 0, translate: "0 50px", scale: 0.8, filter: "blur(8px)" }, { opacity: 1, translate: "0 0", scale: 1, filter: "blur(0px)" }], s0 + 0.5, 0.7, { stagger: 0.07, ease: "springSoft" });
  anim(wsPill, [{ opacity: 0, scale: "0.4 0.8" }, { opacity: 1, scale: "1 1" }], s0 + 0.8, 0.9, { ease: "springSoft" });
  anim(wsGo, [{ scale: 0, rotate: "-90deg" }, { scale: 1, rotate: "0deg" }], s0 + 1.3, 0.6, { ease: "spring" });
  anim([...wsChips.children], [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], s0 + 1.3, 0.5, { stagger: 0.08 });
  cue(s0 + 0.85, "pop", 0.5);
  const typing = ws.typing;
  const tStart = typing[0];
  const tEnd = typing[typing.length - 1];
  cam.to(tStart - 0.8, 0.9, 1.22, wsPillRect.cx, wsPillRect.cy);
  anim(wsRing, [{ opacity: 0 }, { opacity: 1 }], tStart - 0.5, 0.4);
  set(wsPh, { opacity: 0 }, tStart);
  host.morph(tStart - 0.3, "search");
  typing.forEach((tt) => cue(tt, "key", 0.8));
  hook((t) => {
    let k = 0;
    while (k < typing.length && typing[k] <= t) k++;
    wsTxt.textContent = B.prompt.slice(0, k);
    wsCaret.style.opacity = t < tStart - 0.5 ? 0 : t <= tEnd + 0.5 || Math.floor(t * 2.2) % 2 === 0 ? 1 : 0;
  });
  const press = tEnd + 0.45;
  anim(wsGo, [{ scale: 1 }, { scale: 0.82 }, { scale: 1.1 }, { scale: 1 }], press - 0.05, 0.45, { ease: "inOut" });
  cue(press, "click");
  cam.to(press + 0.2, 0.8, 1, 960, 540);
  capsFrom(ws, T("prep").start + 0.1);

  /* ---------- prep: three counting numbers + a thin progress line ---------- */
  const pr = T("prep");
  const p0 = pr.start;
  const p1 = pr.end;
  slideOut(sWs, p0, { to: 1.12 });
  slideIn(sPrep, p0 + 0.3, { from: 0.88 });
  cue(p0 + 0.1, "whoosh", 0.7);
  host.place(p0 + 0.1, 0.8, 960, 190, 0.5, "springSoft");
  anim(ppKick, [{ opacity: 0, letterSpacing: "16px" }, { opacity: 1, letterSpacing: "7px" }], p0 + 0.5, 0.9);
  cam.to(p0 + 0.5, p1 - p0 - 0.8, 1.03, 960, 520);
  const work0 = p0 + 0.7;
  const work1 = p1 - 1.1;
  const pl = pr.lines;
  const findTok = (line, re) => {
    if (!line) return null;
    const k = line.tokens.findIndex((tk) => re.test(tk.w));
    return k >= 0 ? line.tokens[k].s : null;
  };
  const cStarts = [
    findTok(pl[0], new RegExp(String(B.stats.headlines))) ?? work0,
    findTok(pl[0], new RegExp(String(B.stats.outlets))) ?? work0 + 0.8,
    pl[1] ? pl[1].start : work0 + 1.6,
  ];
  ppCols.forEach((c, k) => {
    const a = Math.max(p0 + 0.6, cStarts[k] - 0.35);
    anim(c.c, [{ opacity: 0, scale: 0.6, translate: "0 60px", filter: "blur(12px)" }, { opacity: 1, scale: 1, translate: "0 0", filter: "blur(0px)" }], a, 0.8, { ease: "springSoft" });
    anim(c.l, [{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], a + 0.3, 0.5);
    hook((t) => (c.num.textContent = String(Math.round(easeOut(prog(t, a, a + 1.3)) * c.v))));
    cue(a, "pop", 0.6);
    cue(a + 1.3, "tick", 0.5);
  });
  anim(ppBar, [{ opacity: 0, scale: "0.3 1" }, { opacity: 1, scale: "1 1" }], p0 + 0.6, 0.7);
  anim(ppFill, [{ scale: "0 1" }, { scale: "1 1" }], work0, work1 - work0, { ease: "inOut" });
  anim(ppHead, [{ left: "0%" }, { left: "100%" }], work0, work1 - work0, { ease: "inOut" });
  loop(ppHead, [{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], 0, 0.9);
  anim([ppStep, ppPct], [{ opacity: 0 }, { opacity: 1 }], p0 + 0.8, 0.4);
  const hasMarket = B.sections.some((s) => s.kind === "market");
  const STEPS = [
    [tr("Reading headlines"), "news"],
    [tr("Grouping stories"), "eye"],
    [tr("Checking searches"), "search"],
    ...(hasMarket ? [[tr("Pulling market data"), "chart"]] : []),
    [tr("Writing the brief"), "bolt"],
  ];
  hook((t) => {
    const q = easeInOut(prog(t, work0, work1));
    ppPct.textContent = `${Math.round(q * 100)}%`;
    ppStep.textContent = q >= 1 ? tr("Ready") : t < work0 ? tr("Preparing") : STEPS[Math.min(STEPS.length - 1, Math.floor(prog(t, work0, work1) * STEPS.length))][0];
  });
  STEPS.forEach(([, shape], k) => host.morph(work0 + (k / STEPS.length) * (work1 - work0), shape));
  host.morph(work1 + 0.1, "check").morph(p1 - 0.3, "owl");
  cue(work1, "chime", 0.8);
  anim(srcEls, [{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], work0 + 0.4, 0.5, { stagger: Math.min(0.4, (work1 - work0 - 1) / Math.max(1, srcEls.length)) });
  capsFrom(pr, T("board").start + 0.2);

  /* ---------- board: bento grid ---------- */
  const bd = T("board");
  const bb = bd.start;
  slideOut(sPrep, bb, { to: 1.12 });
  slideIn(sBoard, bb + 0.3, { from: 0.9 });
  cue(bb + 0.1, "whoosh", 0.8);
  cam.to(bb, 0.8, 1, 960, 540);
  const perch = { x: pillRect.x - 70, y: pillRect.cy };
  host.place(bb + 0.2, 0.9, perch.x, perch.y, 0.34, "springSoft");
  anim(bdKick, [{ opacity: 0, translate: "-20px 0" }, { opacity: 1, translate: "0 0" }], bb + 0.5, 0.5);
  anim(bdTitleW, [{ opacity: 0, translate: "0 40px", filter: "blur(8px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], bb + 0.55, 0.6, { stagger: 0.08 });
  anim(bdPill, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], bb + 0.9, 0.6, { ease: "spring" });
  tiles.forEach((tl, i) => {
    const a = bb + 0.6 + i * 0.13;
    tl.el.style.transformOrigin = "50% 50%";
    anim(tl.el, [{ opacity: 0, scale: 0.82, filter: "blur(10px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], a, 0.85, { ease: "springSoft" });
    anim([tl.head, tl.ttl, tl.meta], [{ opacity: 0, translate: "0 18px" }, { opacity: 1, translate: "0 0" }], a + 0.3, 0.5, { stagger: 0.08 });
    set(tl.done, { opacity: 0 }, 0);
    cue(a + 0.1, "pop", 0.35);
    if (tl.img) kenBurns(tl.img, a, total - a, { from: 1.12, to: 1.0 });
    if (tl.spark) {
      const p = tl.spark.querySelector("path");
      const L = p.getTotalLength();
      p.style.strokeDasharray = L;
      anim(p, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], a + 0.4, 1.4, { ease: "inOut" });
    }
  });
  // parallax: tile pictures drift against the cursor
  hook((t) => {
    const p = cur.pos(t);
    tiles.forEach((tl) => {
      if (!tl.img) return;
      const dx = clamp((p.x - tl.rect.cx) * -0.025, -22, 22);
      const dy = clamp((p.y - tl.rect.cy) * -0.025, -22, 22);
      tl.img.inner.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`;
    });
  });
  cur.to(bb + 0.8, 0.01, 1700, 1000).show(bb + 0.9);
  const L1 = bd.lines[0];
  (L1.marks || []).forEach((mk) => {
    const ci = B.sections.findIndex((s) => s.id === mk.key);
    if (ci < 0) return;
    const tl = tiles[ci];
    const t = (L1.tokens[mk.at] || L1.tokens[0]).s;
    cur.to(t - 0.55, 0.6, tl.rect.x + tl.rect.w * 0.66, tl.rect.y + tl.rect.h * 0.5);
    anim(tl.ring, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], t - 0.05, 1.3, { ease: "inOut" });
    anim(tl.el, [{ scale: 1 }, { scale: 1.035 }, { scale: 1 }], t - 0.05, 0.8, { ease: "inOut" });
    cue(t, "blip", 0.4);
  });
  host.morph(L1.start + 0.2, "eye").morph(bd.end - 0.6, "owl");
  capsFrom(bd, bd.end + 0.4);

  /* ---------- sections: tile morphs into a full-screen slide ---------- */
  const full = "inset(0px 0px 0px 0px round 0px)";
  const ins = (r) => `inset(${r.y}px ${1920 - (r.x + r.w)}px ${1080 - (r.y + r.h)}px ${r.x}px round 28px)`;
  B.sections.forEach((s, i) => {
    const blk = T(`sec-${i}`);
    const S = blk.start;
    const Eend = blk.end;
    const sx = secs[i];
    const tl = tiles[i];
    const tr0 = tl.rect;
    cur.to(S, 0.8, tr0.x + tr0.w * 0.5, tr0.y + tr0.h * 0.45).click(S + 0.95);
    anim(tl.ring, [{ opacity: 0 }, { opacity: 1 }], S + 0.6, 0.3);
    anim(tl.el, [{ scale: 1 }, { scale: 0.96 }], S + 0.9, 0.15, { ease: "inOut" });
    const ex = S + 1.05;
    set(sx.d, { visibility: "visible" }, ex);
    anim(sx.d, [{ opacity: 0, clipPath: ins(tr0) }, { opacity: 1, clipPath: ins(tr0), offset: 0.12 }, { opacity: 1, clipPath: full }], ex, 0.85, { ease: "inOut" });
    cue(ex, "whoosh", 0.8);
    if (sx.morph) {
      anim(sx.morph.el, [{ opacity: 1, filter: "blur(0px) brightness(0.8)" }, { opacity: 0, filter: "blur(24px) brightness(0.4)" }], ex + 0.15, 0.8, { ease: "inOut" });
      anim(sx.morph.inner, [{ scale: 1.0 }, { scale: 1.12 }], ex, 1.0, { ease: "out" });
    }
    anim(sBoard, [{ scale: 1, filter: "blur(0px)", opacity: 1 }, { scale: 0.9, filter: "blur(12px)", opacity: 0.2 }], ex, 0.85, { ease: "inOut" });
    anim(tl.el, [{ scale: 1 }], ex + 0.7, 0.01);
    anim(tl.ring, [{ opacity: 0 }], ex + 0.7, 0.01);
    const c0 = ex + 0.4;
    anim([sx.back, sx.count], [{ opacity: 0, translate: "0 -16px" }, { opacity: 1, translate: "0 0" }], c0, 0.5, { stagger: 0.08 });
    anim(sx.lab, [{ opacity: 0, translate: "-24px 0" }, { opacity: 1, translate: "0 0" }], c0 + 0.1, 0.5);
    anim(sx.wash, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], c0, 1.6);
    loop(sx.wash, [{ translate: "0 0" }, { translate: "-80px 60px" }, { translate: "0 0" }], c0 + 1.6, 9);
    anim(sx.tx.titleSpans, [{ opacity: 0, translate: "0 50px", scale: 0.85 }, { opacity: 1, translate: "0 0", scale: 1 }], c0 + 0.15, 0.7, { stagger: 0.045, ease: "springSoft" });
    sx.tx.paras.forEach((p, k) => anim(p.p, [{ opacity: 0, translate: "0 24px", filter: "blur(6px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], c0 + 0.5 + k * 0.1, 0.6));
    anim([...sx.vis.children], [{ opacity: 0, translate: "80px 0", scale: 0.94 }, { opacity: 1, translate: "0 0", scale: 1 }], c0 + 0.35, 0.8, { stagger: 0.12, ease: "springSoft" });
    if (sx.banner) kenBurns(sx.banner, c0, Eend - c0, { from: 1.22, to: 1.04 });
    anim(sx.progFill, [{ scale: "0 1" }, { scale: "1 1" }], sx.tx.tLine.start, Eend - 1.6 - sx.tx.tLine.start, { ease: "linear" });
    K.karaokeText(sx.tx, "var(--hi)");
    host.place(c0, 0.8, sx.backRect.x + sx.backRect.w + 80, sx.backRect.cy, 0.34, "springSoft");
    host.morph(sx.tx.tLine.start - 0.1, K.KIND_SHAPE[s.kind]);
    host.wiggle(sx.tx.paras[1] ? sx.tx.paras[1].line.start : sx.tx.tLine.end);
    host.morph(Eend - 1.55, "owl");
    K.playCues(s, sx.tx, sx.items, cur, Eend - 1.7, { fallbackT: c0 + 0.8 });
    // close via the Overview pill
    const cl = Eend - 1.5;
    cur.to(cl, 0.55, sx.backRect.x + sx.backRect.w * 0.55, sx.backRect.cy + 4).click(cl + 0.62);
    anim(sx.back, [{ scale: 1 }, { scale: 0.92 }, { scale: 1 }], cl + 0.56, 0.25, { ease: "inOut" });
    const co = cl + 0.7;
    anim(sx.d, [{ clipPath: full, opacity: 1 }, { clipPath: ins(tr0), opacity: 1, offset: 0.85 }, { clipPath: ins(tr0), opacity: 0 }], co, 0.75, { ease: "inOut", fill: "forwards" });
    set(sx.d, { visibility: "hidden" }, co + 0.76);
    if (sx.morph) anim(sx.morph.el, [{ opacity: 0, filter: "blur(24px) brightness(0.4)" }, { opacity: 1, filter: "blur(0px) brightness(0.8)" }], co, 0.55, { ease: "inOut" });
    cue(co, "whoosh", 0.6);
    anim(sBoard, [{ scale: 0.9, filter: "blur(12px)", opacity: 0.2 }, { scale: 1, filter: "blur(0px)", opacity: 1 }], co + 0.05, 0.75, { ease: "inOut" });
    host.place(co + 0.1, 0.7, perch.x, perch.y, 0.34, "springSoft");
    anim(tl.done, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], co + 0.65, 0.45, { ease: "spring" });
    cue(co + 0.7, "tick", 0.6);
  });

  /* ---------- recap: three huge numbered statements ---------- */
  const rc = T("recap");
  const r0 = rc.start;
  slideOut(sBoard, r0, { to: 1.12 });
  slideIn(sRecap, r0 + 0.3, { from: 0.9 });
  cue(r0 + 0.1, "whoosh", 0.8);
  cur.hide(r0);
  anim(rcKick, [{ opacity: 0, letterSpacing: "16px" }, { opacity: 1, letterSpacing: "6px" }], r0 + 0.5, 0.8);
  anim(rcTitleW, [{ opacity: 0, translate: "0 40px", filter: "blur(8px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], r0 + 0.55, 0.6, { stagger: 0.08 });
  host.place(r0 + 0.4, 0.9, rcTitleRect.x + rcTitleRect.w + 90, rcTitleRect.cy, 0.36, "springSoft").morph(r0 + 1.0, "check").morph(rc.end - 0.8, "owl");
  rcRows.forEach((r, k) => {
    const a = Math.max(r0 + 0.7, r.line.start - 0.5);
    anim(r.r, [{ opacity: 0, scale: 0.9, translate: "0 60px", filter: "blur(14px)" }, { opacity: 1, scale: 1, translate: "0 0", filter: "blur(0px)" }], a, 0.9, { ease: "springSoft" });
    anim(r.num, [{ scale: 0.4, rotate: "-12deg" }, { scale: 1, rotate: "0deg" }], a + 0.05, 0.8, { ease: "spring" });
    cue(a + 0.05, "boom", 0.35);
    K.karaoke(r.spans, r.boxes, r.mk, r.line, { color: "var(--hi)", dim: "#3a3a3c", ink: "#ffffff" });
    const nx = rcRows[k + 1];
    if (nx) anim(r.r, [{ opacity: 1 }, { opacity: 0.42 }], nx.line.start - 0.4, 0.5, { fill: "forwards" });
  });
  cam.to(r0 + 0.5, rc.end - r0 - 0.6, 1.02, 960, 560);

  /* ---------- outro ---------- */
  const ou = T("outro");
  const o0 = ou.start;
  cam.to(o0, 0.8, 1, 960, 540);
  slideOut(sRecap, o0, { to: 1.12 });
  cue(o0 + 0.1, "whoosh", 0.8);
  lightOn(o0 + 0.3);
  host.place(o0 + 0.2, 1.1, 960, 440, 1.05, "springSoft");
  capsFrom(ou, null);
  const last = ou.lines[ou.lines.length - 1];
  const si = last.tokens.findIndex((tk) => /subscri|सब्सक्राइब/i.test(tk.w));
  const subT = si >= 0 ? last.tokens[si].e : last.end;
  anim(sub, [{ opacity: 0, scale: 0.5, translate: "0 40px" }, { opacity: 1, scale: 1, translate: "0 0" }], last.start - 0.3, 0.7, { ease: "spring" });
  set(subOn, { opacity: 0 }, 0);
  cur.to(o0 + 0.6, 0.01, 1700, 1000).show(o0 + 0.7);
  cur.to(subT - 0.65, 0.7, subRect.cx + 50, subRect.cy + 10).click(subT + 0.1);
  anim(sub, [{ scale: 1 }, { scale: 0.93 }, { scale: 1.04 }, { scale: 1 }], subT + 0.05, 0.5, { ease: "inOut" });
  anim(subBtn, [{ opacity: 1 }, { opacity: 0 }], subT + 0.15, 0.2, { fill: "forwards" });
  anim(subOn, [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], subT + 0.15, 0.4, { ease: "spring" });
  cue(subT + 0.2, "chime", 0.8);
  host.morph(subT + 0.2, "check").hop(subT + 0.3).morph(subT + 1.4, "owl");
  anim(endl, [{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], subT + 0.6, 0.6);
  anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.9, 0.9, { ease: "linear", fill: "forwards" });

  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
