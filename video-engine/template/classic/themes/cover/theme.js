/* Cover template: a celebrity magazine cover shoot. The host is the photographer; every section is a spread. */
(async function () {
  const { anim, set, loop, hook, cue, clamp, easeOut, prog, rand } = E;
  const { B, T, IMG, h, esc, tr, image, kenBurns } = K;
  const V = K.VERTICAL;
  const RED = "#e3262f";
  document.body.classList.add(V ? "cv-v" : "cv-l");

  // the photographer's camera: a pixel shape the host morphs into before every flash
  K.SHAPES.camera = [
    "................",
    "................",
    "..WWW...XXXX....",
    ".XXXXXXXXXXXXXX.",
    ".XLLLLXKKKKXLLX.",
    ".XLLLXKLLLLKXLX.",
    ".XLLXKLLHHLLKXX.",
    ".XLLXKLHLLLLKXX.",
    ".XLLXKLLLLLLKXX.",
    ".XLLXKLLLLLLKXX.",
    ".XLLLXKLLLLKXLX.",
    ".XLLLLXKKKKXLLX.",
    ".XXXXXXXXXXXXXX.",
    "................",
    "................",
    "................",
  ];
  const MC = {
    B: ["#1f1b18", "#2d2723"], X: ["#1f1b18", "#332c27"], L: ["#f3eee6", "#dcd5ca"], W: ["#ffd23f", "#ffe07a"],
    P: ["#16120e", "#16120e"], A: ["#e3262f", "#c81f28"], H: ["#e3262f", "#f04a52"], K: ["#5b524b", "#6d635b"],
  };

  /* ================= helpers ================= */
  const stage = K.$("#stage");
  const has = (s) => !!(s && IMG[s]);
  const POOL = Object.keys(IMG).filter((k) => k !== "logo");
  const pick = (...ss) => ss.find(has) || POOL[0] || null;
  const used = new Set();
  function fresh(...ss) {
    const s = ss.find((x) => has(x) && !used.has(x)) || POOL.find((x) => !used.has(x)) || ss.find(has) || POOL[0] || null;
    if (s) used.add(s);
    return s;
  }
  const pad2 = (n) => String(n).padStart(2, "0");
  const plain = (line) => line.tokens.map((t) => t.w).join(" ");
  const fitAR = (ar, mw, mh) => {
    let w = mw;
    let hh = mw / ar;
    if (hh > mh) ((hh = mh), (w = mh * ar));
    return { w: Math.round(w), h: Math.round(hh) };
  };
  const pos = (el, x, y, w, hh) => {
    el.style.left = x + "px";
    el.style.top = y + "px";
    if (w != null) el.style.width = w + "px";
    if (hh != null) el.style.height = hh + "px";
    return el;
  };
  /** a print / polaroid whose frame matches the picture's shape */
  function frame(slot, parent, mw, mh, o = {}) {
    const p = o.pad ?? 0;
    const pb = o.padB ?? p;
    const d = fitAR(K.imageAR(slot), mw - 2 * p, mh - p - pb);
    const wrap = h("div", "cv-frame " + (o.cls || ""), parent);
    wrap.style.cssText = `width:${d.w + 2 * p}px;height:${d.h + p + pb}px;padding:${p}px ${p}px ${pb}px`;
    const img = image(slot, wrap, "cv-pic", { credit: o.credit !== false });
    img.el.style.width = d.w + "px";
    img.el.style.height = d.h + "px";
    return { wrap, img, w: d.w + 2 * p, h: d.h + p + pb, pw: d.w, ph: d.h, slot };
  }
  function starPts(n, r1, r2) {
    const p = [];
    for (let i = 0; i < n * 2; i++) {
      const a = (i * Math.PI) / n - Math.PI / 2;
      const r = i % 2 ? r2 : r1;
      p.push((Math.cos(a) * r).toFixed(1) + "," + (Math.sin(a) * r).toFixed(1));
    }
    return p.join(" ");
  }
  function burstEl(parent, num, lab, size, cls = "") {
    const el = h("div", "cv-burst " + cls, parent);
    el.style.width = el.style.height = size + "px";
    const sv = h("div", "cv-bsv", el, `<svg viewBox="-50 -50 100 100"><polygon points="${starPts(18, 50, 41)}"/></svg>`);
    const n = h("div", "cv-bnum", el, esc(num));
    const l = lab ? h("div", "cv-blab", el, esc(lab)) : null;
    return { el, sv, num: n, lab: l, size, text: num };
  }
  function fitBurst(b) {
    K.fit(b.num, { min: 12, max: b.size * 0.34, maxW: b.size * 0.68, maxH: b.size * 0.4 });
    if (b.lab) K.fit(b.lab, { min: 8, max: b.size * 0.085, maxW: b.size * 0.6, maxH: b.size * 0.2 });
  }
  /** red grease-pencil circle drawn around a pick */
  function grease(target, t, out) {
    const g = h("div", "cv-grease see-through qa-skip", target);
    set(g, { opacity: 0 }, 0);
    set(g, { opacity: 1 }, t);
    anim(g, [{ clipPath: "inset(0 100% 0 0)", scale: 1.15 }, { clipPath: "inset(0 0% 0 0)", scale: 1 }], t, 0.45, { ease: "out" });
    if (out) anim(g, [{ opacity: 1 }, { opacity: 0 }], out, 0.3, { fill: "forwards" });
    cue(t, "blip", 0.35);
    return g;
  }
  /** "winning … or losing?" → the two poll answers */
  function pollOpts(line) {
    const tx = line ? plain(line) : "";
    const m = tx.match(/\bor ([A-Za-z]+)\?/);
    if (!m) return [tr("Agree"), tr("Disagree")];
    const y = m[1];
    const words = tx.slice(0, m.index).match(/[A-Za-z]+/g) || [];
    const x = words.slice().reverse().find((w) => w.length > 3 && w.slice(-3).toLowerCase() === y.slice(-3).toLowerCase()) || words[words.length - 1] || "Yes";
    return [x, y];
  }
  /** ordered actions on shared elements (mascot, flash): web animations stack in creation order */
  const QUEUE = [];
  const Q = (t, fn) => QUEUE.push([t, QUEUE.length, fn]);
  const flashes = [];
  const FL = (t, a = 0.8, d = 0.32) => flashes.push([t, a, d]);
  /** karaoke for a token row: unspoken words are dim, spoken words full, emphasis in red */
  function kara(spans, line, dim = 0.28) {
    spans.forEach((sp, i) => anim(sp, [{ opacity: dim }, { opacity: 1 }], line.tokens[i].s, 0.12));
  }
  /** split a long narration line into short caption chunks (for 9:16) */
  function chunks(line, max = 6) {
    const out = [];
    let cur = [];
    line.tokens.forEach((tk, i) => {
      cur.push(i);
      const punct = /[,.;:!?…]$/.test(tk.w);
      if (cur.length >= max || (punct && cur.length >= 3)) ((out.push(cur), (cur = [])));
    });
    if (cur.length) {
      if (cur.length < 2 && out.length && out[out.length - 1].length < 8) out[out.length - 1].push(...cur);
      else out.push(cur);
    }
    return out;
  }

  /* ================= common layers ================= */
  const bg = h("div", "cv-bg", stage);
  const light = h("div", "cv-light see-through qa-skip", stage);
  const light2 = h("div", "cv-light cv-light2 see-through qa-skip", stage);
  K.particles(stage, { n: V ? 34 : 30, colors: ["#ffffff", "#f1d9ae", "#e3262f"], min: 3, max: 9, cls: "cv-dust", rise: 140, drift: 160, seed: "cv-dust" });
  void bg;

  if (V) await vertical();
  else await long();

  // run the ordered queue, then flashes
  QUEUE.sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach((q) => q[2]());
  const flashEl = h("div", "cv-flash see-through qa-skip", stage);
  set(flashEl, { opacity: 0 }, 0);
  flashes.sort((a, b) => a[0] - b[0]).forEach(([t, a, d]) => anim(flashEl, [{ opacity: 0 }, { opacity: a, offset: 0.12 }, { opacity: 0 }], t, d, { ease: "out", fill: "forwards" }));
  // confetti pieces would sit at their origin before they fly: keep each burst hidden until it fires
  document.querySelectorAll(".burst").forEach((w) => {
    const ds = [...w.children].flatMap((c) => c.getAnimations()).map((a) => a.effect.getTiming().delay / 1000);
    if (!ds.length) return;
    const t0 = Math.min(...ds);
    set(w, { visibility: "hidden" }, 0);
    set(w, { visibility: "visible" }, Math.max(0, t0 - 0.02));
  });
  const fade = h("div", "cv-fade see-through qa-skip", stage);
  anim(fade, [{ opacity: 0 }, { opacity: 1 }], K.total - 0.8, 0.8, { ease: "linear" });
  K.finalize();

  /* ============================================================
   * shared: the magazine cover (masthead, portrait, cover lines, barcode)
   * ============================================================ */
  function makeCover(parent, slot, mw, mh, o = {}) {
    const ar = slot ? K.imageAR(slot) : 0.75;
    const d = fitAR(ar, mw, mh);
    const c = h("div", "cv-cover " + (o.cls || ""), parent);
    c.style.width = d.w + "px";
    c.style.height = d.h + "px";
    const img = slot ? image(slot, c, "cv-cimg") : null;
    if (!img) h("div", "cv-cimg cv-noimg", c, esc(K.initials(B.topic)));
    h("div", "cv-cshade", c);
    const mast = h("div", "cv-mast", c);
    const ml = K.letters(mast, B.channel.toUpperCase(), "cv-ml");
    const issue = h("div", "cv-issue", c, `${esc(tr("Special issue"))} · ${esc(B.dateShort)}`);
    const dek = h("div", "cv-dek", c, esc(o.dek || ""));
    const name = h("div", "cv-name", c, esc(B.topic));
    const bar = h("div", "cv-bar", c);
    let bars = "";
    const r = rand(K.hash(B.topic));
    for (let x = 0; x < 92; ) {
      const w = 1 + Math.floor(r() * 3);
      bars += `<rect x="${x}" y="0" width="${w}" height="34"/>`;
      x += w + 1 + Math.floor(r() * 2);
    }
    bar.innerHTML = `<svg viewBox="0 0 92 34" width="92" height="34">${bars}</svg><span>${esc(B.dateShort)}</span>`;
    return { c, img, mast, ml, issue, dek, name, bar, w: d.w, h: d.h };
  }
  function fitCover(cv) {
    const W = cv.w;
    const H = cv.h;
    K.fit(cv.mast, { min: 16, max: Math.min(H * 0.12, W * 0.16), maxW: W - 36, maxH: H * 0.15 });
    cv.issue.style.top = cv.mast.offsetTop + cv.mast.offsetHeight + 4 + "px";
    K.fit(cv.issue, { min: 9, max: Math.max(10, H * 0.018), maxW: W - 36, maxH: 30 });
    K.fit(cv.name, { min: 14, max: Math.min(H * 0.1, W * 0.14), maxW: W - 36, maxH: H * 0.13 });
    const nameTop = H - Math.max(54, H * 0.075) - cv.name.offsetHeight;
    cv.name.style.top = nameTop + "px";
    if (cv.dek.textContent) {
      cv.dek.style.width = Math.round(W * 0.8) + "px";
      K.fit(cv.dek, { min: 10, max: Math.max(12, H * 0.028), maxW: Math.round(W * 0.8), maxH: H * 0.1 });
      cv.dek.style.top = nameTop - cv.dek.offsetHeight - 16 + "px";
    } else cv.dek.style.display = "none";
  }
  function playCover(cv, t, o = {}) {
    anim(cv.c, [{ opacity: 0, scale: 1.45, rotate: o.rot0 || "-7deg", filter: "blur(12px)" }, { opacity: 1, scale: 1, rotate: "0deg", filter: "blur(0px)" }], t, 0.5, { ease: "out" });
    cue(t, "whoosh", 0.7);
    anim(cv.ml, [{ opacity: 0, translate: "0 -90px" }, { opacity: 1, translate: "0 0" }], t + 0.22, 0.38, { stagger: Math.min(0.05, 0.6 / cv.ml.length), ease: "spring" });
    anim(cv.issue, [{ opacity: 0 }, { opacity: 1 }], t + 0.7, 0.4);
    anim(cv.dek, [{ opacity: 0, translate: "-40px 0" }, { opacity: 1, translate: "0 0" }], t + 0.85, 0.45);
    anim(cv.name, [{ opacity: 0, translate: "0 40px", scale: 1.15 }, { opacity: 1, translate: "0 0", scale: 1 }], t + 0.6, 0.45, { ease: "spring" });
    anim(cv.bar, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], t + 1.1, 0.4);
    if (cv.img) kenBurns(cv.img, t, o.dur || 20);
  }

  /* ============================================================
   * 16:9 long edition
   * ============================================================ */
  async function long() {
    const camEl = h("div", "cam cv-cam", stage);
    const n = B.sections.length;
    const topicName = B.topic;

    /* ---------- rail: mini masthead, contents, photographer's pod ---------- */
    const rail = h("div", "cv-rail", stage);
    const strip = h("div", "cv-strip qa-skip see-through", rail);
    const railHead = h("div", "cv-rh", rail);
    const rhName = h("b", "", railHead, esc(B.channel));
    h("span", "", railHead, `${esc(tr("Issue"))} · ${esc(B.dateShort)}`);
    h("div", "cv-rin", rail, esc(tr("Inside this issue")));
    const railRows = B.sections.map((s, i) => {
      const r = h("div", "cv-rr", rail);
      pos(r, 24, 176 + i * Math.min(50, 540 / n), 252, Math.min(46, 540 / n - 4));
      const hl = h("div", "cv-rr-hl", r);
      h("i", "", r, pad2(i + 1));
      const lb = h("span", "", r, esc(s.label));
      const ok = h("em", "", r, "✓");
      return { r, hl, lb, ok };
    });
    const pod = h("div", "cv-pod", rail);
    const podRing = h("div", "cv-pod-ring see-through", pod);
    h("div", "cv-podtag", rail, `${esc(B.host)} · ${esc(tr("On set"))}`);

    const host = K.mascot(stage, { size: 150, colors: MC });
    const mflash = h("div", "cv-mflash see-through qa-skip", host.el);
    const capBar = h("div", "cv-cap", stage);
    const pullWrap = h("div", "cv-pulls", stage);

    /* ---------- hook: paparazzi burst, the cover pops ---------- */
    const hk = T("hook");
    const HL = hk.lines;
    const hookEl = h("div", "hook cv-hook", stage);
    h("div", "cv-hk-bg", hookEl);
    h("div", "cv-hk-soft cv-hk-softL", hookEl);
    h("div", "cv-hk-soft cv-hk-softR", hookEl);
    const gr = rand(77);
    const glints = Array.from({ length: 16 }, (_, i) => {
      const g = h("i", "cv-glint see-through qa-skip", hookEl);
      const side = i % 4;
      const x = side === 0 ? 40 + gr() * 140 : side === 1 ? 1740 + gr() * 140 : 200 + gr() * 1500;
      const y = side === 2 ? 20 + gr() * 80 : side === 3 ? 980 + gr() * 80 : 80 + gr() * 900;
      g.style.left = x + "px";
      g.style.top = y + "px";
      return g;
    });
    const coverSlot = pick("portrait", "topic", "story");
    const hkCover = makeCover(hookEl, coverSlot, 660, 900, { dek: (B.facts && B.facts[0] && B.facts[0].small) || B.dateShort });
    pos(hkCover.c, 90 + (700 - hkCover.w) / 2, (1080 - hkCover.h) / 2);
    const hz = h("div", "cv-hz", hookEl);
    pos(hz, 860, 110, 940, 640);
    const hh1 = h("div", "cv-hh", hz);
    pos(hh1, 0, 0, 940, 600);
    const hs1 = HL[0] ? K.tokens(h("div", "cv-in", hh1), HL[0], "cv-hw") : [];
    const f2 = (B.facts && B.facts[1]) || null;
    let numTxt = f2 ? f2.big : null;
    if (!numTxt && HL[1]) {
      const m = plain(HL[1]).match(/[$₹€£]?[\d.,]+%?/);
      numTxt = m ? m[0] : null;
    }
    const hb = HL[1] && numTxt ? burstEl(hz, numTxt, f2 ? f2.small : "", 440, "cv-hb") : null;
    if (hb) pos(hb.el, 250, 0);
    const cap2 = HL[1] ? h("div", "cv-hcap", hz) : null;
    if (cap2) pos(cap2, 0, hb ? 470 : 200, 940, 130);
    const cs2 = cap2 ? K.tokens(h("div", "cv-in", cap2), HL[1], "tok") : [];
    const excl = HL[2] ? h("div", "cv-excl", hz, esc(tr("Exclusive"))) : null;
    const hh3 = HL[2] ? h("div", "cv-hh cv-hh3", hz) : null;
    if (hh3) pos(hh3, 0, 150, 940, 470);
    const hs3 = hh3 ? K.tokens(h("div", "cv-in", hh3), HL[2], "cv-hw") : [];

    /* ---------- boot / intro: the studio lights up ---------- */
    const view = (cls) => {
      const v = h("div", "cv-view " + (cls || ""), camEl);
      set(v, { opacity: 0, visibility: "hidden" }, 0);
      return v;
    };
    const vSt = view("cv-studio");
    const softs = [h("div", "cv-soft", vSt), h("div", "cv-soft", vSt)];
    pos(softs[0], 70, 150, 210, 600);
    pos(softs[1], 1640, 150, 210, 600);
    const bigMast = h("div", "cv-bigmast", vSt);
    pos(bigMast, 260, 120, 1400, 190);
    const bml = K.letters(bigMast, B.channel, "cv-ml");
    const bigDate = h("div", "cv-bigdate", vSt, `${esc(B.date)} · ${esc(tr("Today's cover"))}: <b>${esc(topicName)}</b>`);
    pos(bigDate, 260, 330, 1400);
    const polSlots = [pick("portrait", "topic", "gallery-0"), pick("gallery-0", "story", "gallery-1", "topic")];
    const pols = polSlots.map((sl, k) => {
      if (!sl) return null;
      const f = frame(sl, vSt, 320, 430, { pad: 14, padB: 54, cls: "cv-polaroid", credit: false });
      h("div", "cv-poltag", f.wrap, k ? esc(tr("On set")) : esc(tr("Cover star")));
      pos(f.wrap, (k ? 1250 : 330) + (340 - f.w) / 2, 410 + (440 - f.h) / 2);
      f.wrap.style.rotate = k ? "5deg" : "-6deg";
      return f;
    });

    /* ---------- workspace: book the shoot ---------- */
    const vWs = view("cv-ws");
    const wsTitle = h("div", "cv-wstitle", vWs);
    pos(wsTitle, 400, 92, 1420);
    const wsWords = K.streamWords(wsTitle, tr("Book today's cover shoot"));
    const slate = h("div", "cv-slate", vWs);
    pos(slate, 560, 220, 1100, 390);
    h("div", "cv-slate-top", slate, `<b>${esc(tr("Shoot brief"))}</b><span>${esc(tr("Cover story"))} · ${esc(B.dateShort)}</span>`);
    h("div", "cv-slate-lab", slate, esc(tr("Cover subject")));
    const inp = h("div", "cv-input", slate);
    const typed = h("div", "cv-typed", inp);
    const typedText = h("span", "", typed);
    const caret = h("i", "cv-caret", typed);
    const goBtn = h("div", "cv-go", inp, `${esc(tr("Book the shoot"))} →`);
    const chipRow = h("div", "cv-chips", slate);
    B.sections.slice(1, 6).forEach((s) => h("span", "cv-chip", chipRow, esc(s.label)));
    const mood = h("div", "cv-mood", vWs);
    pos(mood, 400, 650, 1420, 280);
    const moodSlots = ["gallery-1", "gallery-2", "gallery-3", "gallery-4", "gallery-5", "story", "trends", "topic"].filter(has).slice(0, 5);
    const moodF = moodSlots.map((sl, k) => {
      const f = frame(sl, mood, 230, 230, { pad: 10, padB: 34, cls: "cv-polaroid cv-small", credit: false });
      const cx = (1420 / moodSlots.length) * (k + 0.5);
      pos(f.wrap, cx - f.w / 2, (270 - f.h) / 2);
      f.wrap.style.rotate = `${[-5, 3, -2, 5, -3][k]}deg`;
      return f;
    });

    /* ---------- prep: developing the contact sheet ---------- */
    const vPr = view("cv-prep");
    const prT = h("div", "cv-prtitle", vPr, esc(tr("Developing the issue")));
    pos(prT, 380, 80, 580);
    const prS = h("div", "cv-prsub", vPr, `${B.stats ? B.stats.headlines : ""} ${esc(tr("headlines"))} · ${B.stats ? B.stats.outlets : ""} ${esc(tr("outlets"))}`);
    pos(prS, 380, 168, 580);
    const STEPS = [
      ...(B.stats && B.stats.headlines ? [{ b: tr("Reading headlines"), s: `${B.stats ? B.stats.outlets : ""} ${tr("outlets, last 72 hours")}`, n: B.stats ? B.stats.headlines : 10, shape: "news" }] : []),  // no "0 outlets" step for a script-made video
      { b: tr("Grouping stories"), s: tr("Same story, different outlets"), n: n, shape: "eye" },
      { b: tr("Checking searches"), s: tr("What people are typing"), n: Math.max((B.searches || []).length, 1), shape: "search" },
      { b: tr("Picking the cover"), s: `${POOL.length} ${tr("pictures")}`, n: POOL.length || 1, shape: "camera" },
    ];
    const steps = STEPS.map((st, k) => {
      const el = h("div", "cv-step", vPr);
      pos(el, 380, 240 + k * 140, 580, 120);
      const ic = h("div", "cv-sti", el);
      const ck = h("div", "cv-stck", el, "✓");
      h("div", "cv-sttx", el, `<b>${esc(st.b)}</b><span>${esc(st.s)}</span>`);
      const ct = h("div", "cv-stct", el, "–");
      return { ...st, el, ic, ck, ct };
    });
    const sheet = h("div", "cv-sheet", vPr);
    pos(sheet, 1000, 60, 860, 880);
    h("div", "cv-sheet-lab", sheet, `${esc(tr("Contact sheet"))} · ${esc(topicName)}`);
    const devPct = h("div", "cv-sheet-pct", sheet, "0%");
    const sheetSlots = POOL.slice(0, 8);
    const cols = 4;
    const rows = Math.max(1, Math.ceil(sheetSlots.length / cols));
    const cw = (860 - 40 - (cols - 1) * 16) / cols;
    const chH = (880 - 80 - (rows - 1) * 18) / Math.max(rows, 2);
    const sheetF = sheetSlots.map((sl, k) => {
      const f = frame(sl, sheet, cw, chH - 28, { pad: 6, cls: "cv-neg", credit: false });
      const cx = 20 + (k % cols) * (cw + 16) + cw / 2;
      const cy = 60 + Math.floor(k / cols) * (chH + 18);
      pos(f.wrap, cx - f.w / 2, cy + (chH - 28 - f.h) / 2);
      const lab = h("div", "cv-negl", sheet, `${pad2(k + 1)}A`);
      pos(lab, cx - 40, cy + chH - 24, 80);
      return f;
    });

    /* ---------- board: the cover is assembled, INSIDE THIS ISSUE ---------- */
    const vBd = view("cv-board");
    const bdCover = makeCover(vBd, coverSlot, 620, 880, { dek: (B.sections[0] && B.sections[0].summary) || "" });
    pos(bdCover.c, 370 + (640 - bdCover.w) / 2, 50 + (880 - bdCover.h) / 2);
    const bdBurst = burstEl(bdCover.c, String(B.stats ? B.stats.headlines : n), tr("headlines"), Math.min(200, bdCover.w * 0.34), "cv-cb");
    const insT = h("div", "cv-instit", vBd, esc(tr("Inside this issue")));
    pos(insT, 1070, 60, 790);
    const insS = h("div", "cv-inssub", vBd, `${esc(topicName)} · ${esc(B.date)}`);
    pos(insS, 1070, 150, 790);
    const rowH = Math.min(104, 730 / n);
    const insRows = B.sections.map((s, i) => {
      const r = h("div", "cv-ins", vBd);
      pos(r, 1070, 200 + i * rowH, 790, rowH - 8);
      const hl = h("div", "cv-ins-hl", r);
      h("div", "cv-ins-n", r, `${12 + i * 4}`);
      const tx = h("div", "cv-ins-tx", r);
      h("b", "", tx, esc(s.label));
      const sm = h("span", "", tx, esc(s.summary || ""));
      return { r, hl, sm };
    });

    /* ---------- sections: spreads ---------- */
    const spWrap = h("div", "cv-spreads", camEl);
    const SP = B.sections.map((s, i) => {
      const sp = h("div", "cv-spread k-" + s.kind + (s.kind === "twist" ? " dark" : ""), spWrap);
      set(sp, { opacity: 0, visibility: "hidden" }, 0);
      sp.style.setProperty("--sc", s.color || RED);
      const lp = h("div", "cv-lp", sp);
      const lpi = h("div", "cv-lpi", lp);
      const kick = h("div", "cv-kick", lpi, `<b>№ ${pad2(i + 1)}</b><span>${esc(s.label)}</span>`);
      const tx = K.sectionText(lpi, s, { titleCls: "cv-title", bodyCls: "cv-body" });
      const nx = B.sections[i + 1];
      const nextTag = tx.paras.some((p) => p.cue === "next") ? h("div", "cv-next", lpi, `<span>${esc(tr("Turn the page"))} →</span><b>${esc(nx ? nx.label : tr("The end"))}</b>`) : null;
      h("div", "cv-foot", lp, `<span>${esc(B.channel)}</span><span>${esc(B.dateShort)}</span><span>p. ${12 + i * 4}</span>`);
      const rpg = h("div", "cv-rpg", sp);
      const rp = h("div", "cv-rp", rpg);
      h("div", "cv-gutter see-through", sp);
      const R = buildRight(s, rp, i);
      const pulls = tx.paras
        .filter((p) => p.cue === "punch")
        .map((p) => {
          const q = h("div", "cv-pq", pullWrap);
          set(q, { opacity: 0, visibility: "hidden" }, 0);
          const qt = h("div", "cv-pqt", q, esc(plain(p.line)));
          return { q, qt, p };
        });
      return { s, i, sp, lp, lpi, kick, tx, nextTag, rp, R, pulls };
    });

    /** right page per section kind; returns {items, imgs, layout} */
    function buildRight(s, rp, i) {
      const v = s.visual || {};
      const it = {};
      const imgs = [];
      let layout = () => {};
      const k = s.kind;
      if (k === "story" && v.lead) {
        const slot = pick("story", "topic", "portrait");
        let y0 = 0;
        let fr = null;
        if (slot) {
          fr = frame(slot, rp, 760, 470, { pad: 12, cls: "cv-print" });
          pos(fr.wrap, (760 - fr.w) / 2, 0);
          y0 = fr.h;
          imgs.push(fr.img);
        }
        const src = h("div", "cv-srcl", rp, `<b>${esc(v.lead.source)}</b> · ${esc(v.lead.ago)}`);
        pos(src, 0, y0 + 12, 760);
        const cb = burstEl(rp, String(v.outlets ?? ""), tr("outlets"), 190, "cv-cov");
        pos(cb.el, Math.min(610, (760 + (fr ? fr.w : 300)) / 2 - 140), -36);
        const rl = h("div", "cv-rel", rp);
        pos(rl, 0, y0 + 62, 760);
        h("div", "cv-h6", rl, esc(tr("Also on the cover")));
        const rows = (v.related || []).slice(0, 3).map((r) => {
          const row = h("div", "cv-relr", rl);
          K.clampLines(h("b", "", row, esc(r.title)), 2);
          h("span", "", row, `${esc(r.source)} · ${esc(r.ago)}`);
          return row;
        });
        layout = () => {
          fitBurst(cb);
          K.fitBox(rl, 900 - (y0 + 62));
        };
        it.lead = { el: fr ? fr.wrap : rl, on: (t, end) => fr && grease(fr.wrap, t + 0.3, end) };
        it.coverage = {
          el: cb.el,
          on: (t) => {
            anim(cb.el, [{ opacity: 0.25, scale: 0.4, rotate: "-40deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], t - 0.1, 0.45, { ease: "spring" });
            if (/\d/.test(cb.text)) K.countUp(cb.num, cb.text, t, 0.9);
            cue(t, "pop", 0.6);
          },
          pre: () => set(cb.el, { opacity: 0.25 }, 0),
        };
        it.why = { el: rl, on: (t) => anim(rows, [{ translate: "0 0" }, { translate: "10px 0" }, { translate: "0 0" }], t, 0.5, { stagger: 0.1 }) };
      } else if (k === "profile") {
        const who = h("div", "cv-who", rp);
        pos(who, 0, 0, 760);
        h("div", "cv-who-k", who, esc(tr("Who is")));
        const wn = h("div", "cv-who-n", who, `${esc(B.profile && B.profile.label ? B.profile.label : topicName)}?`);
        const dek = v.description ? h("div", "cv-who-d", rp, esc(v.description)) : null;
        const slot = pick(v.image, "portrait", "topic");
        const fr = slot ? frame(slot, rp, 400, 700, { pad: 12, cls: "cv-print" }) : null;
        if (fr) imgs.push(fr.img);
        const col = h("div", "cv-facts", rp);
        const facts = (v.facts || []).map((f, j) => {
          const b = h("div", "cv-blurb", col);
          h("div", "cv-bl", b, esc(tr(f.label)));
          K.clampLines(h("div", "cv-bv", b, esc(f.value)), 3);
          it[`fact-${j}`] = {
            el: b,
            on: (t) => {
              anim(b, [{ opacity: 0.22, translate: "-40px 0" }, { opacity: 1, translate: "0 0" }], t - 0.1, 0.45, { ease: "spring" });
              cue(t, "tick", 0.5);
            },
            pre: () => set(b, { opacity: 0.22 }, 0),
          };
          return b;
        });
        void facts;
        layout = () => {
          K.fit(wn, { min: 30, max: 66, maxW: 760, maxH: 150 });
          let y = who.offsetHeight + 8;
          if (dek) {
            pos(dek, 0, y, 760);
            K.fit(dek, { min: 16, max: 26, maxW: 760, maxH: 70 });
            y += dek.offsetHeight + 22;
          } else y += 14;
          let x = 0;
          if (fr) {
            const f2b = fitAR(K.imageAR(slot), 400 - 24, 900 - y - 24);
            fr.img.el.style.width = f2b.w + "px";
            fr.img.el.style.height = f2b.h + "px";
            fr.wrap.style.width = f2b.w + 24 + "px";
            fr.wrap.style.height = f2b.h + 24 + "px";
            pos(fr.wrap, 0, y);
            x = f2b.w + 24 + 36;
          }
          pos(col, x, y, 760 - x);
          K.fitBox(col, 900 - y);
        };
        if (fr) it.photo = { el: fr.wrap, on: () => {} };
      } else if (k === "numbers") {
        const stats = v.stats || [];
        const cols = stats.length <= 2 ? 1 : 2;
        const rows = Math.ceil(stats.length / cols) || 1;
        const cw = (760 - (cols - 1) * 24) / cols;
        const chh = Math.min(440, (900 - (rows - 1) * 24) / rows);
        const tones = { up: "#1f9d57", down: RED };
        stats.forEach((st, j) => {
          const c = h("div", "cv-stat", rp);
          pos(c, (j % cols) * (cw + 24), Math.floor(j / cols) * (chh + 24), cw, chh);
          const bs = Math.min(cw - 40, chh - 110);
          const b = burstEl(c, st.big, "", bs, "cv-sb");
          pos(b.el, (cw - bs) / 2, 18);
          if (tones[st.tone]) b.num.style.color = tones[st.tone];
          const lab = h("div", "cv-stl", c, esc(tr(st.small)));
          pos(lab, 16, bs + 30, cw - 32);
          it[`stat-${j}`] = {
            el: c,
            b,
            lab,
            on: (t) => {
              anim(c, [{ opacity: 0.3, scale: 0.86 }, { opacity: 1, scale: 1 }], t - 0.1, 0.5, { ease: "spring" });
              anim(b.sv, [{ rotate: "-120deg", scale: 0.4 }, { rotate: "0deg", scale: 1 }], t - 0.1, 0.6, { ease: "spring" });
              K.countUp(b.num, st.big, t, 1.0);
              cue(t, "rise", 0.45);
            },
            pre: () => set(c, { opacity: 0.3 }, 0),
            burst: true,
          };
        });
        layout = () =>
          stats.forEach((st, j) => {
            const x = it[`stat-${j}`];
            K.fit(x.b.num, { min: 18, max: x.b.size * 0.3, maxW: x.b.size * 0.74, maxH: x.b.size * 0.42 });
            K.fit(x.lab, { min: 14, max: 24, maxW: cw - 32, maxH: chh - x.b.size - 40 });
          });
      } else if (k === "trends") {
        const slot = pick("trends", "gallery-3", "story");
        let y0 = 0;
        if (slot) {
          const fr = frame(slot, rp, 760, 280, { pad: 10, cls: "cv-print" });
          pos(fr.wrap, (760 - fr.w) / 2, 0);
          y0 = fr.h + 26;
          imgs.push(fr.img);
        }
        const hot = h("div", "cv-hot", rp);
        pos(hot, 0, y0, 760);
        h("div", "cv-h6", hot, esc(tr("The hot list")));
        const max = Math.max(1, ...(v.themes || []).map((x) => x.count));
        const hrows = (v.themes || []).slice(0, 5).map((th, j) => {
          const r = h("div", "cv-hr", hot);
          h("i", "", r, `#${j + 1}`);
          h("b", "", r, esc(th.term));
          const trk = h("div", "cv-hbar", r);
          const f = h("div", "", trk);
          f.style.width = `${(th.count / max) * 100}%`;
          const nn = h("span", "", r, "0");
          return { r, f, nn, c: th.count };
        });
        const srch = h("div", "cv-srch", rp);
        h("div", "cv-h6", srch, esc(tr("People are searching")));
        const sbox = h("div", "cv-sbox", srch, `${K.icon("search")}<span class="sq"></span><i class="cv-scaret"></i>`);
        const q = B.topic.toLowerCase();
        const sugg = (v.searches || []).slice(0, 3).map((x) => {
          const r = h("div", "cv-sugg", srch);
          r.innerHTML = `${K.icon("search")}<span>${esc(x)}</span>`;
          return r;
        });
        layout = () => {
          pos(srch, 0, y0 + hot.offsetHeight + 20, 760);
          const tot = y0 + hot.offsetHeight + 20 + srch.offsetHeight;
          if (tot > 900) K.fitBox(srch, 900 - (y0 + hot.offsetHeight + 20));
        };
        const bars = {
          el: hot,
          on: (t) => {
            if (bars._done) return anim(hrows[0].r, [{ scale: 1 }, { scale: 1.04 }, { scale: 1 }], t, 0.5, { ease: "inOut" });
            bars._done = true;
            hrows.forEach((r, j) => {
              anim(r.f, [{ scale: "0 1" }, { scale: "1 1" }], t + j * 0.12, 0.7);
              hook((tt) => (r.nn.textContent = Math.round(easeOut(prog(tt, t + j * 0.12, t + j * 0.12 + 0.7)) * r.c)));
            });
            cue(t, "rise", 0.4);
          },
        };
        it.bars = bars;
        it["bar-0"] = bars;
        it.search = {
          el: srch,
          on: (t) => {
            const sq = sbox.querySelector(".sq");
            hook((tt) => (sq.textContent = q.slice(0, Math.floor(clamp((tt - t) / 0.06, 0, q.length)))));
            for (let j = 0; j < q.length; j += 2) cue(t + j * 0.06, "key", 0.4);
            anim(sugg, [{ opacity: 0.25, translate: "0 10px" }, { opacity: 1, translate: "0 0" }], t + q.length * 0.06 + 0.1, 0.35, { stagger: 0.12 });
          },
          pre: () => anim(sugg, [{ opacity: 0.25 }, { opacity: 0.25 }], 0, 0.01),
        };
      } else if (k === "gallery") {
        const list = (v.items || []).slice(0, 6);
        const cols = Math.min(3, Math.max(1, list.length));
        const rows = Math.ceil(list.length / cols) || 1;
        const cw = (760 - (cols - 1) * 26) / cols;
        const maxPh = rows === 1 ? 330 : 250;
        const pols = list.map((x, j) => {
          const pl = h("div", "cv-pol", rp);
          const sl = x.slot && has(x.slot) ? x.slot : null;
          let ph = 0;
          if (sl) {
            const d = fitAR(K.imageAR(sl), cw - 24, maxPh);
            const im = image(sl, pl, "cv-pic", { credit: false });
            im.el.style.width = d.w + "px";
            im.el.style.height = d.h + "px";
            im.el.style.margin = "0 auto";
            imgs.push(im);
            ph = d.h;
          } else h("div", "cv-polini", pl, esc(K.initials(x.source || x.title)));
          K.clampLines(h("b", "", pl, esc(x.title)), 3);
          h("span", "", pl, `${esc(x.source)} · ${esc(x.ago)}`);
          pl.style.rotate = `${[-2, 1.5, -1, 2, -1.5, 1][j]}deg`;
          pos(pl, (j % cols) * (cw + 26), 0, cw);
          void ph;
          it[`pic-${j}`] = {
            el: pl,
            on: (t, end) => {
              anim(pl, [{ translate: "0 0", scale: 1 }, { translate: "0 -14px", scale: 1.05 }, { translate: "0 0", scale: 1 }], t - 0.1, 0.6, { ease: "inOut" });
              grease(pl, t + 0.15, end);
              cue(t, "click", 0.6);
            },
            shutter: true,
          };
          return pl;
        });
        const extra = (B.gallery || []).filter((g) => has(g) && !list.some((x) => x.slot === g)).slice(0, 6);
        const film = rows === 1 && extra.length >= 2 ? h("div", "cv-film", rp) : null;
        const filmF = film
          ? extra.map((g) => {
              const f = frame(g, film, 220, 150, { pad: 0, cls: "cv-ff", credit: false });
              imgs.push(f.img);
              return f;
            })
          : [];
        layout = () => {
          const rowTop = [0];
          for (let r = 1; r < rows; r++) rowTop.push(rowTop[r - 1] + Math.max(...pols.slice((r - 1) * cols, r * cols).map((p) => p.offsetHeight)) + 26);
          pols.forEach((p, j) => (p.style.top = rowTop[Math.floor(j / cols)] + "px"));
          const bottom = Math.max(...pols.map((p) => p.offsetTop + p.offsetHeight));
          if (bottom > 900) {
            const z = 900 / bottom;
            pols.forEach((p) => (p.style.zoom = z.toFixed(3)));
          }
          if (film) {
            const top = Math.min(bottom, 900) + 40;
            const fh = Math.min(200, 900 - top);
            if (fh < 110) film.remove();
            else {
              pos(film, 0, top, 760, fh);
              let x = 20;
              filmF.forEach((f) => {
                const d = fitAR(K.imageAR(f.slot), 260, fh - 44);
                f.img.el.style.width = d.w + "px";
                f.img.el.style.height = d.h + "px";
                f.wrap.style.width = d.w + "px";
                f.wrap.style.height = d.h + "px";
                if (x + d.w > 740) f.wrap.style.display = "none";
                else pos(f.wrap, x, 22 + (fh - 44 - d.h) / 2);
                x += d.w + 14;
              });
            }
          }
        };
      } else if (k === "drivers") {
        const ds = (v.drivers || []).slice(0, 4);
        const hasMeter = s.lines.some((l) => l.cue === "meter");
        const avail = 900 - (hasMeter ? 120 : 0);
        const ch = Math.min(280, (avail - (ds.length - 1) * 22) / Math.max(1, ds.length));
        ds.forEach((d, j) => {
          const c = h("div", "cv-gos", rp);
          pos(c, 0, j * (ch + 22), 760, ch);
          const sl = `driver-${j}`;
          let tw = 0;
          if (has(sl)) {
            const f = frame(sl, c, 220, ch - 28, { pad: 0, cls: "cv-gimg", credit: false });
            pos(f.wrap, 14 + (220 - f.w) / 2, 14 + (ch - 28 - f.h) / 2);
            imgs.push(f.img);
            tw = 250;
          }
          const body = h("div", "cv-gbody", c);
          pos(body, tw + 20, 16, 760 - tw - 40, ch - 32);
          h("div", "cv-gtag", body, `${esc(tr("Gossip column"))} · ${esc(d.category)}`);
          const tt = h("div", "cv-gt", body, esc(d.title));
          K.clampLines(tt, 3);
          const tone = d.tone === "pressure" ? ["hot", tr("Under fire")] : d.tone === "support" ? ["up", tr("On a roll")] : ["flat", tr("One to watch")];
          const meta = h("div", "cv-gmeta", body, `<span>${esc(d.source)} · ${esc(d.ago)} · ${d.outlets} ${esc(tr(d.outlets === 1 ? "outlet" : "outlets"))}</span>`);
          const stp = h("b", "cv-gstamp " + tone[0], meta, esc(tone[1]));
          it[`driver-${j}`] = {
            el: c,
            on: (t) => {
              anim(c, [{ opacity: 0.3, translate: "60px 0" }, { opacity: 1, translate: "0 0" }], t - 0.15, 0.5, { ease: "spring" });
              anim(stp, [{ opacity: 0, scale: 2.2, rotate: "-20deg" }, { opacity: 1, scale: 1, rotate: "-4deg" }], t + 0.5, 0.35, { ease: "spring" });
              cue(t + 0.5, "tick", 0.6);
            },
            pre: () => (set(c, { opacity: 0.3 }, 0), set(stp, { opacity: 0 }, 0)),
          };
          it[`driver-${j}`]._tt = tt;
        });
        layout = () =>
          ds.forEach((d, j) => {
            const tt = it[`driver-${j}`]._tt;
            const body = tt.parentElement;
            K.fit(tt, { min: 16, max: 28, maxW: body.clientWidth, maxH: body.clientHeight - 90 });
          });
        if (hasMeter) {
          const m = h("div", "cv-moodm", rp, `<span>${esc(tr("Today's news leans"))}</span><b class="${esc(v.lean || "")}">${esc(tr(v.lean || "mixed"))}</b>`);
          pos(m, 0, 900 - 96, 760, 96);
          it.meter = { el: m, on: (t) => anim(m, [{ opacity: 0.3, scale: 0.9 }, { opacity: 1, scale: 1 }], t - 0.1, 0.45, { ease: "spring" }), pre: () => set(m, { opacity: 0.3 }, 0) };
        }
      } else if (k === "twist") {
        const banner = h("div", "cv-excl cv-excl2", rp, esc(tr("Exclusive")));
        pos(banner, 40, 10, 680);
        const slot = pick(v.slot, "gallery-7", "portrait", "topic");
        const fr = slot ? frame(slot, rp, 380, 640, { pad: 12, cls: "cv-print cv-dkprint" }) : null;
        if (fr) (pos(fr.wrap, 0, 150), imgs.push(fr.img));
        const x0 = fr ? fr.w + 40 : 0;
        const col = h("div", "cv-twcol", rp);
        pos(col, x0, 150, 760 - x0);
        h("div", "cv-twk", col, esc(tr(v.kicker || "Plot twist")));
        const big = h("div", "cv-twbig", col, esc(v.big || ""));
        const small = h("div", "cv-tws", col, esc(v.small || ""));
        layout = () => {
          K.fit(big, { min: 50, max: 230, maxW: 760 - x0, maxH: 260 });
          K.fit(small, { min: 18, max: 36, maxW: 760 - x0, maxH: 160 });
        };
        it.twist = {
          el: col,
          on: (t) => {
            anim(banner, [{ opacity: 0, scale: 2.4, rotate: "-16deg" }, { opacity: 1, scale: 1, rotate: "-3deg" }], t - 0.05, 0.4, { ease: "spring" });
            if (fr) anim(fr.wrap, [{ filter: "brightness(0)", scale: 1.08 }, { filter: "brightness(1)", scale: 1 }], t - 0.05, 0.6);
            anim(col, [{ opacity: 0, scale: 1.5 }, { opacity: 1, scale: 1 }], t, 0.4, { ease: "spring" });
            if (/\d/.test(v.big || "")) K.countUp(big, v.big, t, 0.9);
            cue(t - 0.05, "boom", 1);
          },
          pre: () => (set(banner, { opacity: 0 }, 0), set(col, { opacity: 0 }, 0), fr && set(fr.wrap, { filter: "brightness(0)" }, 0)),
          big: true,
        };
      } else if (k === "watch") {
        const impL = s.lines.find((l) => l.cue === "impact");
        let y0 = 0;
        if (impL) {
          const care = h("div", "cv-care", rp);
          pos(care, 0, 0, 760);
          h("div", "cv-care-h", care, esc(tr("Why you should care")));
          const txt = plain(K.LINES[impL.id]).replace(/^why should you care\?\s*/i, "");
          const ct = h("div", "cv-care-t", care, esc(txt));
          it.impact = {
            el: care,
            on: (t) => {
              anim(care, [{ opacity: 0.25, translate: "80px 0", rotate: "3deg" }, { opacity: 1, translate: "0 0", rotate: "-1deg" }], t - 0.15, 0.55, { ease: "spring" });
              cue(t, "boom", 0.6);
            },
            pre: () => set(care, { opacity: 0.25 }, 0),
            _ct: ct,
          };
        }
        const wl = h("div", "cv-wl", rp);
        h("div", "cv-h6", wl, esc(tr("In the next issue")));
        (v.items || []).forEach((x, j) => {
          const r = h("div", "cv-wi", wl);
          const wn = h("div", "cv-wn", r, String(j + 1));
          const ck = h("div", "cv-wck", r, "✓");
          const tx = h("div", "cv-wtx", r);
          K.clampLines(h("b", "", tx, esc(x.title)), 2);
          K.clampLines(h("span", "", tx, esc(x.body)), 2);
          it[`watch-${j}`] = {
            el: r,
            on: (t) => {
              anim(r, [{ opacity: 0.3, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], t - 0.1, 0.4);
              anim(ck, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], t + 0.4, 0.35, { ease: "spring" });
              anim(wn, [{ opacity: 1 }, { opacity: 0 }], t + 0.4, 0.15);
              cue(t + 0.4, "tick", 0.6);
            },
            pre: () => (set(r, { opacity: 0.3 }, 0), set(ck, { opacity: 0 }, 0)),
          };
        });
        layout = () => {
          if (it.impact) {
            K.fit(it.impact._ct, { min: 20, max: 40, maxW: 700, maxH: 230 });
            y0 = it.impact.el.offsetHeight + 34;
          }
          pos(wl, 0, y0, 760);
          K.fitBox(wl, 900 - y0);
        };
      } else {
        // anything else (market, people, legacy kinds): the shared panels, restyled as magazine boxes
        const kv = h("div", "cv-kit", rp);
        const kit = K.buildVisual(s, kv, { chartW: 700, chartH: 200, heroSlot: k === "story" ? pick("story") : undefined });
        Object.entries(kit).forEach(([key, x]) => (it[key] = { el: x.el, kit: x, on: (t) => K.reveal(s, key, x, t) }));
        layout = () => {
          for (const key of ["volume", "income", "why"]) {
            if (kv.scrollHeight <= 900) break;
            if (it[key]) (it[key].el.remove(), delete it[key]);
          }
          K.fitBox(kv, 900);
        };
      }
      return { it, imgs, layout: () => layout() };
    }

    /* ---------- recap: the cover lines ---------- */
    const vRc = view("cv-recap");
    const rcSlot = POOL.find((k) => K.isTall(k) && k !== coverSlot && k !== "portrait" && /^(topic|gallery)/.test(k)) || pick("topic", "gallery-4", "portrait", "story");
    const rcCover = makeCover(vRc, rcSlot, 560, 860, { dek: tr("The cover lines") });
    pos(rcCover.c, 380 + (580 - rcCover.w) / 2, 60 + (860 - rcCover.h) / 2);
    const rcT = h("div", "cv-rctitle", vRc, esc(tr("The cover lines")));
    pos(rcT, 1030, 70, 830);
    const tks = (B.takeaways || []).slice(0, 3).map((l, k) => {
      const line = K.LINES[l.id];
      const r = h("div", "cv-tk", vRc);
      pos(r, 1030, 190 + k * 245, 830, 225);
      h("div", "cv-tkn", r, String(k + 1));
      const tx = h("div", "cv-tktx", r);
      const spans = K.tokens(tx, line);
      const mk = h("div", "mark", tx);
      return { r, tx, spans, mk, line };
    });

    /* ---------- outro: back cover + subscribe ---------- */
    const vOu = view("cv-outro");
    const back = h("div", "cv-back", vOu);
    pos(back, 380, 60, 600, 860);
    const backMast = h("div", "cv-back-m", back, esc(B.channel.toUpperCase()));
    const bkSlot = pick("gallery-5", "topic", "portrait", "story");
    const bkF = bkSlot ? frame(bkSlot, back, 380, 400, { pad: 12, padB: 46, cls: "cv-polaroid", credit: false }) : null;
    if (bkF) (pos(bkF.wrap, (600 - bkF.w) / 2, 150), (bkF.wrap.style.rotate = "-4deg"));
    const backBig = h("div", "cv-back-big", back, esc(tr("Never miss an issue.")));
    const backSm = h("div", "cv-back-sm", back, `${esc(tr("New issue every weekday"))} · ${esc(B.channel)}`);
    const ou = T("outro");
    const qLine = ou.lines.find((l) => l.id === "outro-0") || null;
    const letter = h("div", "cv-letter", vOu);
    pos(letter, 1040, 80, 820);
    h("div", "cv-letter-h", letter, `${K.icon("comment")}<span>${esc(tr("Letters to the editor"))}</span>`);
    const lq = h("div", "cv-letter-q", letter);
    const lqSpans = qLine ? K.tokens(lq, qLine) : [];
    const lqMark = h("div", "mark", lq);
    if (!qLine) lq.textContent = tr("Tell us what you think in the comments.");
    const opts = pollOpts(qLine);
    const poll = h("div", "cv-poll", letter);
    const pollB = opts.map((o, k) => h("div", "cv-pollb", poll, `<i>${k ? "B" : "A"}</i><span>${esc(o[0].toUpperCase() + o.slice(1))}</span>`));
    const sub = h("div", "cv-sub", vOu);
    pos(sub, 1150, 560, 600, 110);
    const subOff = h("div", "cv-subb", sub, `${K.icon("bell")}<span>${esc(tr("Subscribe"))}</span>`);
    const subOn = h("div", "cv-subb on", sub, `${K.icon("check")}<span>${esc(tr("Subscribed"))}</span>`);
    const endl = h("div", "cv-endl", vOu, `${esc(tr("New issue every weekday"))} · ${esc(B.channel)}`);
    pos(endl, 1040, 700, 820);

    const cur = K.cursor(stage, { x: 1800, y: 1200 });

    /* ---------- caption bar (blocks without on-page text) ---------- */
    const capLines = [];
    function addCaps(lines, endT) {
      lines.forEach((l, k) => {
        const el = h("div", "cv-cl", capBar);
        set(el, { opacity: 0, visibility: "hidden" }, 0);
        const spans = K.tokens(h("div", "cv-in", el), l, "tok");
        const nx = lines[k + 1];
        capLines.push({ el, spans, l, tin: l.start - 0.2, tout: nx ? Math.max(l.end - 0.05, nx.start - 0.32) : endT });
      });
    }
    const bt = T("boot");
    const itB = T("intro");
    const ws = T("workspace");
    const pr = T("prep");
    const bd = T("board");
    const rc = T("recap");
    addCaps(itB.lines, ws.start + 0.2);
    addCaps(ws.lines, pr.start + 0.1);
    addCaps(pr.lines, bd.start + 0.2);
    addCaps(bd.lines, T("sec-0").start + 0.5);
    addCaps(ou.lines.filter((l) => l !== qLine), K.total);

    /* ================= measure ================= */
    await K.ready();
    K.setRoot(stage);
    capLines.forEach((c) => K.fit(c.el, { min: 18, max: 32, maxW: 1200, maxH: 88 }));
    K.fit(rhName, { min: 16, max: 30, maxW: 252, maxH: 40 });
    railRows.forEach((r) => K.fit(r.lb, { min: 12, max: 19, maxW: 170, maxH: 30 }));
    [hkCover, bdCover, rcCover].forEach(fitCover);
    fitBurst(bdBurst);
    pos(bdBurst.el, bdCover.w - bdBurst.size * 0.78, bdCover.h * 0.3);
    if (hs1.length) K.fit(hh1, { min: 40, max: 100, maxW: 940, maxH: 600 });
    if (hb) fitBurst(hb);
    if (cap2) K.fit(cap2, { min: 26, max: 52, maxW: 940, maxH: 130 });
    if (excl) pos(excl, 470 - 220, 0, 440);
    if (hh3) K.fit(hh3, { min: 36, max: 88, maxW: 940, maxH: 470 });
    K.fit(bigMast, { min: 60, max: 150, maxW: 1400, maxH: 190 });
    K.fit(bigDate, { min: 18, max: 30, maxW: 1400, maxH: 50 });
    K.fit(wsTitle, { min: 36, max: 70, maxW: 1420, maxH: 100 });
    // the prompt is measured once at full length and never grows into the button
    typedText.textContent = B.prompt;
    const tw = 1012 - 28 - goBtn.offsetWidth - 40;
    typed.style.width = tw + "px";
    K.fit(typed, { min: 18, max: 40, maxW: tw, maxH: 80 });
    typedText.textContent = "";
    K.fit(prT, { min: 36, max: 62, maxW: 580, maxH: 90 });
    K.fit(insT, { min: 36, max: 70, maxW: 790, maxH: 90 });
    insRows.forEach((r) => {
      const tx = r.sm.parentElement;
      const b = tx.querySelector("b");
      K.fit(b, { min: 15, max: Math.min(26, rowH * 0.3), maxW: 690, maxH: rowH * 0.4 });
      r.sm.style.fontSize = Math.min(20, rowH * 0.22).toFixed(1) + "px";
    });
    SP.forEach((P) => {
      P.R.layout();
      const t = P.tx;
      t.title.style.top = "54px";
      K.fit(t.title, { min: 34, max: 64, maxW: 608, maxH: 250 });
      t.body.style.top = t.title.offsetTop + t.title.offsetHeight + 26 + "px";
      K.fit(t.body, { min: 18, max: 35, maxW: 608, maxH: 790 - t.body.offsetTop });
      K.measureText(t);
      P.pulls.forEach((pq) => K.fit(pq.qt, { min: 60, max: 150, maxW: 1240, maxH: 480 }));
    });
    tks.forEach((r) => {
      K.fit(r.tx, { min: 22, max: 44, maxW: r.tx.clientWidth, maxH: 210 });
      r.boxes = K.wordBoxes(r.spans);
    });
    K.fit(rcT, { min: 36, max: 70, maxW: 830, maxH: 100 });
    K.fit(backMast, { min: 20, max: 54, maxW: 540, maxH: 70 });
    K.fit(backBig, { min: 30, max: 64, maxW: 540, maxH: 170 });
    pos(backBig, 30, bkF ? 150 + bkF.h + 40 : 200, 540);
    pos(backSm, 30, 800, 540);
    K.fit(lq, { min: 24, max: 46, maxW: lq.clientWidth, maxH: 230 });
    const lqBoxes = K.wordBoxes(lqSpans);
    const railRects = railRows.map((r) => K.rectOf(r.r));
    const insRects = insRows.map((r) => K.rectOf(r.r));
    const subRect = K.rectOf(sub);
    const goRect = K.rectOf(goBtn);
    const tkRects = tks.map((r) => K.rectOf(r.r));
    SP.forEach((P) => Object.values(P.R.it).forEach((x) => (x.rect = K.rectOf(x.el))));
    const hzR = K.rectOf(hz);
    const hbR = hb ? K.rectOf(hb.el) : null;
    const hkCR = K.rectOf(hkCover.c);

    /* ================= schedule ================= */
    loop(light, [{ translate: "0 0", scale: 1 }, { translate: "900px 300px", scale: 1.25 }, { translate: "0 0", scale: 1 }], 0, 23);
    loop(light2, [{ translate: "0 0", scale: 1.1 }, { translate: "-700px -200px", scale: 0.9 }, { translate: "0 0", scale: 1.1 }], 0, 17);
    loop(strip, [{ translate: "0 0" }, { translate: "0 -64px" }], 0, 3, { ease: "linear" });
    loop(podRing, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 14, { ease: "linear" });
    capLines.forEach((c) => {
      set(c.el, { visibility: "visible" }, c.tin);
      anim(c.el, [{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], c.tin, 0.22);
      kara(c.spans, c.l, 0.3);
      c.spans.forEach((sp, i) => c.l.tokens[i].em && sp.classList.add("em"));
      anim(c.el, [{ opacity: 1 }, { opacity: 0 }], c.tout, 0.16, { fill: "forwards" });
      set(c.el, { visibility: "hidden" }, c.tout + 0.18);
    });
    const shutter = (t, react, back) => {
      Q(t - 0.32, () => host.morph(t - 0.32, "camera", { dur: 0.3, stagger: 0.001 }));
      Q(t, () => {
        anim(mflash, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1.1, offset: 0.2 }, { opacity: 0, scale: 1.6 }], t, 0.45, { ease: "out", fill: "forwards" });
        if (react) host.react(t + 0.05, react);
      });
      cue(t, "click", 0.9);
      FL(t, 0.55, 0.3);
      if (back) Q(t + 0.9, () => host.morph(t + 0.9, back, { dur: 0.45 }));
    };
    set(mflash, { opacity: 0 }, 0);

    /* ---------- hook ---------- */
    const h0 = hk.start;
    const h1 = hk.end;
    Q(0, () => host.place(0, 0.001, 1700, 895, 1.3));
    Q(h0 + 0.05, () => host.assemble(h0 + 0.05));
    [0.02, 0.2, 0.38].forEach((d, k) => (FL(h0 + d, [0.95, 0.75, 0.9][k], 0.22), cue(h0 + d, "click", 1)));
    cue(h0 + 0.42, "boom", 0.9);
    const glintAt = (t, k0, nn) => glints.slice(k0, k0 + nn).forEach((g, j) => anim(g, [{ opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1.3, offset: 0.25 }, { opacity: 0, scale: 0.6 }], t + j * 0.09, 0.3, { fill: "forwards" }));
    glints.forEach((g) => set(g, { opacity: 0 }, 0));
    glintAt(h0 + 0.02, 0, 8);
    playCover(hkCover, h0 + 0.42, { dur: h1 - h0 + 1 });
    Q(h0 + 0.8, () => host.morph(h0 + 0.8, "camera"));
    if (HL[0]) {
      hs1.forEach((sp, k) => {
        const tk = HL[0].tokens[k];
        anim(sp, [{ opacity: 0, scale: 1.7, filter: "blur(8px)", translate: "0 20px" }, { opacity: 1, scale: 1, filter: "blur(0px)", translate: "0 0" }], tk.s - 0.06, 0.22);
        if (k % 2 === 0) cue(tk.s, "tick", 0.3);
      });
      Q(HL[0].start + 0.2, () => host.react(HL[0].start + 0.2, "wow"));
      anim(hh1, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -70px" }], HL[1] ? HL[1].start - 0.32 : h1 - 0.5, 0.28, { ease: "in", fill: "forwards" });
    }
    if (HL[1]) {
      const s2 = HL[1].start;
      if (hb) {
        anim(hb.el, [{ opacity: 0, scale: 2.4 }, { opacity: 1, scale: 1 }], s2 - 0.12, 0.42, { ease: "spring" });
        loop(hb.sv, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 14, { ease: "linear" });
        if (/\d/.test(hb.text)) K.countUp(hb.num, hb.text, s2, 1.0);
        K.burst(hookEl, hbR.cx, hbR.cy, s2 + 0.15, { n: 26, dist: 320, colors: [RED, "#ffd23f", "#ffffff"] });
      }
      cue(s2 - 0.1, "boom", 1);
      shutter(s2 + 0.1, "money");
      glintAt(s2, 8, 4);
      anim(cap2, [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], s2 - 0.15, 0.3);
      kara(cs2, HL[1], 0.3);
      cs2.forEach((sp, i) => HL[1].tokens[i].em && sp.classList.add("em"));
      const s3 = HL[2] ? HL[2].start : h1 - 0.3;
      anim(cap2, [{ opacity: 1 }, { opacity: 0 }], s3 - 0.32, 0.25, { fill: "forwards" });
      if (hb) {
        // the number becomes the cover's starburst blurb
        const tx = hkCR.x + hkCR.w - 70 - hbR.cx;
        const ty = hkCR.y + hkCR.h * 0.42 - hbR.cy;
        anim(hb.el, [{ translate: "0 0", scale: 1 }, { translate: `${tx}px ${ty}px`, scale: 0.42 }], s3 - 0.4, 0.5, { ease: "inOut" });
        cue(s3 - 0.4, "whoosh", 0.6);
      }
    }
    if (HL[2]) {
      const s3 = HL[2].start;
      anim(excl, [{ opacity: 0, scale: 2.4, rotate: "-16deg" }, { opacity: 1, scale: 1, rotate: "-4deg" }], s3 - 0.1, 0.35, { ease: "spring" });
      FL(s3 - 0.05, 0.7, 0.3);
      cue(s3 - 0.1, "boom", 0.9);
      anim(hookEl, [{ translate: "0 0" }, { translate: "14px -8px" }, { translate: "-10px 6px" }, { translate: "0 0" }], s3 + 0.1, 0.28, { ease: "linear" });
      K.burst(hookEl, hzR.cx, hzR.y + 60, s3 + 0.1, { n: 22, dist: 260, colors: [RED, "#ffffff"], sound: false });
      hs3.forEach((sp, k) => {
        const tk = HL[2].tokens[k];
        anim(sp, [{ opacity: 0, scale: 1.6, filter: "blur(8px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], tk.s - 0.06, 0.22);
      });
      const ti = HL[2].tokens.findIndex((tk) => /twist|wendung|ट्विस्ट/i.test(tk.w));
      if (ti >= 0) (shutter(HL[2].tokens[ti].s, "wow"), glintAt(HL[2].tokens[ti].s, 12, 4));
      else Q(s3 + 0.3, () => host.react(s3 + 0.3, "wow"));
    }
    FL(h1 - 0.32, 0.95, 0.55);
    cue(h1 - 0.32, "whoosh", 1);
    anim(hookEl, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.12 }], h1 - 0.22, 0.3, { ease: "in", fill: "forwards" });
    set(hookEl, { visibility: "hidden" }, h1 + 0.12);

    /* ---------- boot + intro ---------- */
    const b0 = bt ? bt.start : h1;
    Q(h1 - 0.1, () => host.place(h1 - 0.1, 0.8, 960, 590, 1.5));
    Q(h1 + 0.1, () => host.morph(h1 + 0.1, "owl"));
    set(vSt, { visibility: "visible" }, b0 - 0.25);
    anim(vSt, [{ opacity: 0 }, { opacity: 1 }], b0 - 0.25, 0.3);
    softs.forEach((sf, k) => {
      anim(sf, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0.3, offset: 0.4 }, { opacity: 1 }], b0 + 0.1 + k * 0.18, 0.5, { ease: "linear" });
      cue(b0 + 0.1 + k * 0.18, "click", 0.6);
    });
    softs.forEach((sf, k) => loop(sf, [{ filter: "brightness(1)" }, { filter: "brightness(1.12)" }, { filter: "brightness(1)" }], k * 0.7, 3.2));
    anim(bml, [{ opacity: 0, translate: "0 -120px" }, { opacity: 1, translate: "0 0" }], b0 + 0.3, 0.42, { stagger: 0.05, ease: "spring" });
    for (let k = 0; k < bml.length; k += 3) cue(b0 + 0.3 + k * 0.05, "tick", 0.35);
    anim(bigDate, [{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], b0 + 1.1, 0.5);
    if (itB.lines[0]) Q(itB.lines[0].start + 0.1, () => host.react(itB.lines[0].start + 0.1, "yay"));
    if (itB.lines[1]) {
      const l1 = itB.lines[1];
      pols.forEach((f, k) => {
        if (!f) return;
        const t = l1.start + 0.1 + k * 0.35;
        anim(f.wrap, [{ opacity: 0, scale: 1.8, translate: `${k ? 300 : -300}px -100px` }, { opacity: 1, scale: 1, translate: "0 0" }], t, 0.45, { ease: "spring" });
        kenBurns(f.img, t, ws.start - t + 1);
        FL(t, 0.4, 0.25);
        cue(t, "click", 0.7);
      });
      Q(l1.start + 0.4, () => host.morph(l1.start + 0.4, "camera"));
      Q(l1.end - 0.3, () => host.react(l1.end - 0.3, "love"));
    } else pols.forEach((f) => f && set(f.wrap, { opacity: 0 }, 0));
    if (itB.lines[2]) {
      Q(itB.lines[2].start - 0.1, () => host.morph(itB.lines[2].start - 0.1, "owl"));
      Q(itB.lines[2].start + 0.5, () => host.react(itB.lines[2].start + 0.5, "fire"));
    }
    anim(vSt, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.08 }], ws.start, 0.5, { ease: "in", fill: "forwards" });
    set(vSt, { visibility: "hidden" }, ws.start + 0.52);

    /* ---------- workspace ---------- */
    const w0 = ws.start;
    anim(rail, [{ translate: "-330px 0" }, { translate: "0 0" }], w0 + 0.1, 0.7, { ease: "spring" });
    cue(w0 + 0.1, "whoosh", 0.7);
    Q(w0 + 0.2, () => host.place(w0 + 0.2, 0.9, 150, 900, 1, "springSoft"));
    anim([railHead, ...railHead.parentElement.querySelectorAll(".cv-rin")], [{ opacity: 0 }, { opacity: 1 }], w0 + 0.6, 0.4);
    set(vWs, { visibility: "visible" }, w0 + 0.3);
    anim(vWs, [{ opacity: 0 }, { opacity: 1 }], w0 + 0.3, 0.3);
    anim(wsWords, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], w0 + 0.4, 0.5, { stagger: 0.08 });
    anim(slate, [{ opacity: 0, translate: "0 60px", scale: 0.95 }, { opacity: 1, translate: "0 0", scale: 1 }], w0 + 0.6, 0.7, { ease: "spring" });
    moodF.forEach((f, k) => {
      anim(f.wrap, [{ opacity: 0, translate: "0 -300px" }, { opacity: 1, translate: "0 0" }], w0 + 0.9 + k * 0.12, 0.55, { ease: "spring" });
      kenBurns(f.img, w0, pr.start - w0 + 1);
      cue(w0 + 0.9 + k * 0.12, "pop", 0.3);
    });
    const typing = ws.typing || [];
    const tS = typing[0] ?? w0 + 2;
    const tE = typing[typing.length - 1] ?? w0 + 3;
    typing.forEach((tt) => cue(tt, "key", 0.7));
    hook((t) => {
      let k = 0;
      while (k < typing.length && typing[k] <= t) k++;
      typedText.textContent = B.prompt.slice(0, k);
      caret.style.opacity = t < tS - 0.4 ? 0 : t <= tE + 0.5 || Math.floor(t * 2.2) % 2 === 0 ? 1 : 0;
    });
    anim(inp, [{ boxShadow: "0 0 0 0 rgba(227,38,47,0)" }, { boxShadow: "0 0 0 4px rgba(227,38,47,0.35)" }], tS - 0.4, 0.3);
    Q(tS - 0.3, () => host.morph(tS - 0.3, "search"));
    const press = tE + 0.45;
    cur.to(0, 0.001, 1500, 1200).to(tS, 1.0, goRect.cx + 30, goRect.cy + 60).show(tS);
    cur.to(press - 0.5, 0.4, goRect.cx, goRect.cy).click(press);
    anim(goBtn, [{ scale: 1 }, { scale: 0.92 }, { scale: 1 }], press - 0.05, 0.3, { ease: "inOut" });
    shutter(press + 0.05, "yay", "owl");
    anim(vWs, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -60px" }], pr.start, 0.45, { ease: "in", fill: "forwards" });
    set(vWs, { visibility: "hidden" }, pr.start + 0.47);

    /* ---------- prep ---------- */
    const p0 = pr.start;
    const p1 = pr.end;
    set(vPr, { visibility: "visible" }, p0 + 0.1);
    anim(vPr, [{ opacity: 0 }, { opacity: 1 }], p0 + 0.1, 0.35);
    cur.to(p0, 0.8, 1780, 1180);
    anim([prT, prS], [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "0 0" }], p0 + 0.2, 0.5, { stagger: 0.1 });
    anim(sheet, [{ opacity: 0, translate: "120px 0", rotate: "3deg" }, { opacity: 1, translate: "0 0", rotate: "0deg" }], p0 + 0.3, 0.7, { ease: "spring" });
    const wk0 = p0 + 0.7;
    const wk1 = p1 - 1.2;
    const per = (wk1 - wk0) / steps.length;
    anim(steps.map((s) => s.el), [{ opacity: 0, translate: "-30px 0" }, { opacity: 1, translate: "0 0" }], p0 + 0.35, 0.45, { stagger: 0.08 });
    steps.forEach((st, k) => {
      const a = wk0 + k * per;
      const b = a + per;
      set(st.ck, { opacity: 0 }, 0);
      anim(st.el, [{ backgroundColor: "rgba(255,255,255,0)" }, { backgroundColor: "rgba(255,255,255,0.85)" }], a, 0.3);
      loop(st.ic, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 0.9, { ease: "linear" });
      anim(st.ic, [{ opacity: 1 }, { opacity: 0 }], b, 0.2, { fill: "forwards" });
      anim(st.ck, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], b, 0.35, { ease: "spring" });
      anim(st.el, [{ backgroundColor: "rgba(255,255,255,0.85)" }, { backgroundColor: "rgba(255,255,255,0)" }], b + 0.3, 0.4);
      cue(b, "tick", 0.7);
      Q(a + 0.05, () => host.morph(a + 0.05, st.shape));
      hook((t) => (st.ct.textContent = t < a ? "–" : `${Math.round(easeOut(prog(t, a, b)) * st.n)}/${st.n}`));
    });
    Q(p1 - 0.5, () => host.morph(p1 - 0.5, "owl"));
    sheetF.forEach((f, k) => {
      const a = wk0 + (k / Math.max(1, sheetF.length)) * (wk1 - wk0);
      anim(f.wrap, [{ opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1 }], a - 0.3, 0.35, { ease: "spring" });
      anim(f.img.el, [{ filter: "brightness(0.12) sepia(1) contrast(1.6)" }, { filter: "brightness(1) sepia(0) contrast(1)" }], a, 1.3, { ease: "inOut" });
      kenBurns(f.img, p0, p1 - p0 + 1);
      if (k % 2 === 0) cue(a, "blip", 0.3);
    });
    hook((t) => (devPct.textContent = Math.round(easeOut(prog(t, wk0, wk1 + 1)) * 100) + "%"));
    if (sheetF[0]) grease(sheetF[0].wrap, wk1 + 0.3);
    if (sheetF[3]) grease(sheetF[3].wrap, wk1 + 0.6);
    shutter(wk1 + 0.4, "yay");
    anim(vPr, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.96 }], bd.start, 0.45, { ease: "in", fill: "forwards" });
    set(vPr, { visibility: "hidden" }, bd.start + 0.47);

    /* ---------- board ---------- */
    const bb = bd.start;
    set(vBd, { visibility: "visible" }, bb + 0.1);
    anim(vBd, [{ opacity: 0 }, { opacity: 1 }], bb + 0.1, 0.3);
    playCover(bdCover, bb + 0.2, { dur: T("sec-0").start - bb + 2 });
    shutter(bb + 0.55, "love", "owl");
    anim(bdBurst.el, [{ opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1 }], bb + 1.4, 0.45, { ease: "spring" });
    loop(bdBurst.sv, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 16, { ease: "linear" });
    cue(bb + 1.4, "pop", 0.6);
    anim([insT, insS], [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], bb + 0.5, 0.5, { stagger: 0.12 });
    const BL = bd.lines[0];
    const markT = {};
    (BL && BL.marks ? BL.marks : []).forEach((mk) => {
      const ci = B.sections.findIndex((s) => s.id === mk.key);
      if (ci >= 0 && markT[ci] === undefined) markT[ci] = (BL.tokens[mk.at] || BL.tokens[0]).s;
    });
    insRows.forEach((r, i) => {
      const t = markT[i] ?? bb + 0.9 + i * 0.15;
      anim(r.r, [{ opacity: 0.18, translate: "40px 0" }, { opacity: 1, translate: "0 0" }], Math.min(t, bb + 1.0 + i * 0.12) - 0.05, 0.4);
      anim(railRows[i].r, [{ opacity: 0, translate: "-24px 0" }, { opacity: 1, translate: "0 0" }], t, 0.4, { ease: "spring" });
      if (markT[i] !== undefined) {
        anim(r.hl, [{ scale: "0 1", opacity: 1 }, { scale: "1 1", opacity: 1, offset: 0.35 }, { scale: "1 1", opacity: 0 }], t - 0.05, 1.4, { ease: "out" });
        anim(r.r, [{ scale: 1 }, { scale: 1.03 }, { scale: 1 }], t - 0.05, 0.6, { ease: "inOut" });
        cur.to(t - 0.5, 0.5, insRects[i].x + 120, insRects[i].cy + 8);
        cue(t, "pop", 0.35);
      }
    });
    if (bd.lines[1]) Q(bd.lines[1].start, () => host.react(bd.lines[1].start, "fire"));

    /* ---------- sections ---------- */
    const ENTER = [
      { i: [{ opacity: 0, rotate: "y 70deg" }, { opacity: 1, rotate: "y 0deg" }], o: [{ opacity: 1, rotate: "y 0deg" }, { opacity: 0, rotate: "y -70deg" }], origin: "0% 50%" },
      { i: [{ opacity: 0, scale: 1.25, filter: "blur(14px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], o: [{ opacity: 1, scale: 1, filter: "blur(0px)" }, { opacity: 0, scale: 0.86, filter: "blur(8px)" }] },
      { i: [{ opacity: 0, translate: "1500px 0" }, { opacity: 1, translate: "0 0" }], o: [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "-1500px 0" }] },
      { i: [{ opacity: 0, translate: "0 -1100px" }, { opacity: 1, translate: "0 0" }], o: [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 1100px" }] },
      { i: [{ opacity: 0, scale: 0.55 }, { opacity: 1, scale: 1 }], o: [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.3 }] },
    ];
    let prevOut = (t) => {
      anim(vBd, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.92 }], t, 0.45, { ease: "in", fill: "forwards" });
      set(vBd, { visibility: "hidden" }, t + 0.47);
    };
    SP.forEach((P, i) => {
      const s = P.s;
      const blk = T(`sec-${i}`);
      const S = blk.start;
      const Ee = blk.end;
      const st = s.kind === "twist" ? ENTER[1] : ENTER[i % ENTER.length];
      if (st.origin) P.sp.style.transformOrigin = st.origin;
      // open: the cursor picks the page in the contents, the spread lands
      cur.to(S + 0.05, 0.55, railRects[i].x + 150, railRects[i].cy + 6).click(S + 0.7);
      anim(railRows[i].hl, [{ opacity: 0 }, { opacity: 1 }], S + 0.7, 0.25);
      anim(railRows[i].hl, [{ opacity: 1 }, { opacity: 0 }], Ee + 0.5, 0.25, { fill: "forwards" });
      set(railRows[i].ok, { opacity: 0 }, 0);
      anim(railRows[i].ok, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], Ee + 0.55, 0.3, { ease: "spring" });
      prevOut(S + 0.75);
      const tin = S + 0.95;
      set(P.sp, { visibility: "visible" }, tin);
      anim(P.sp, st.i, tin, 0.7, { ease: "out" });
      cue(tin, "whoosh", 0.8);
      Object.values(P.R.it).forEach((x) => x.pre && x.pre());
      P.R.imgs.forEach((im) => kenBurns(im, tin, Ee - tin + 2));
      anim(P.kick, [{ opacity: 0, translate: "-30px 0" }, { opacity: 1, translate: "0 0" }], tin + 0.4, 0.4);
      anim(P.tx.titleSpans, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], tin + 0.45, 0.5, { stagger: 0.04 });
      P.tx.paras.forEach((p, k) => anim(p.p, [{ opacity: 0, translate: "0 18px" }, { opacity: 1, translate: "0 0" }], tin + 0.6 + k * 0.08, 0.45));
      K.karaokeText(P.tx, s.kind === "twist" ? "#ff5a61" : RED);
      if (P.nextTag) set(P.nextTag, { opacity: 0 }, 0);
      // host: the section's shape, its reaction, flashes on every punchline
      const shape = K.KIND_SHAPE[s.kind] || "owl";
      Q(tin + 0.2, () => host.morph(tin + 0.2, shape));
      Q(P.tx.tLine.start + 0.15, () => host.react(P.tx.tLine.start + 0.15, K.KIND_REACT[s.kind] || "wow"));
      // cues
      const ct = {};
      P.tx.paras.forEach((p) => p.cue && ct[p.cue] === undefined && (ct[p.cue] = p.line.start));
      const keys = Object.keys(P.R.it);
      const tOf = {};
      keys.forEach((key) => {
        if (ct[key] !== undefined) return (tOf[key] = ct[key]);
        const fam = key.replace(/\d+$/, "");
        const idx = +(key.match(/\d+$/) || [-1])[0];
        const prev = keys.filter((k2) => k2.startsWith(fam) && k2 !== key && ct[k2] !== undefined && +(k2.match(/\d+$/) || [-1])[0] < idx).map((k2) => ct[k2]);
        const next = keys.filter((k2) => k2.startsWith(fam) && ct[k2] !== undefined).map((k2) => ct[k2]);
        tOf[key] = prev.length ? Math.max(...prev) + 0.6 : next.length ? Math.min(...next) : tin + 0.9;
      });
      const seenObj = new Set();
      keys
        .slice()
        .sort((a, b) => tOf[a] - tOf[b])
        .forEach((key) => {
          const x = P.R.it[key];
          const t = tOf[key];
          if (seenObj.has(x) && ct[key] === undefined) return;
          seenObj.add(x);
          x.on(t, Ee + 0.4);
          if (ct[key] !== undefined && x.rect) {
            cur.to(t - 0.45, 0.55, x.rect.x + x.rect.w * 0.82, x.rect.y + Math.min(x.rect.h * 0.5, 80));
            if (x.burst) K.burst(stage, x.rect.cx, x.rect.cy, t + 0.25, { n: 16, dist: 180, colors: [RED, "#ffd23f", "#ffffff"], sound: false });
            if (x.shutter) shutter(t + 0.1, null, shape);
            else Q(t, () => host.hop(t));
          }
          if (x.big) {
            shutter(t, "wow", shape);
            FL(t, 0.95, 0.5);
            anim(P.sp, [{ translate: "0 0" }, { translate: "18px -10px" }, { translate: "-14px 8px" }, { translate: "6px -3px" }, { translate: "0 0" }], t + 0.05, 0.4, { ease: "linear" });
            K.burst(stage, x.rect.cx, x.rect.cy, t + 0.15, { n: 34, dist: 380, colors: [RED, "#ffd23f", "#ffffff"] });
          }
        });
      // punchlines: the spread steps back, a giant pull-quote lands, the host fires the flash
      P.pulls.forEach((pq) => {
        const ls = pq.p.line.start;
        const le = pq.p.line.end;
        anim(P.sp, [{ opacity: 1 }, { opacity: 0.16 }], ls - 0.18, 0.2);
        set(pq.q, { visibility: "visible" }, ls - 0.15);
        anim(pq.q, [{ opacity: 0, scale: 2.2, rotate: "-12deg" }, { opacity: 1, scale: 1, rotate: "-3deg" }], ls - 0.15, 0.32, { ease: "spring" });
        cue(ls - 0.1, "boom", 0.8);
        shutter(ls, P.i % 2 ? "wow" : "love", shape);
        FL(ls - 0.05, 0.75, 0.35);
        anim(pq.q, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.8 }], le + 0.28, 0.16, { ease: "in", fill: "forwards" });
        set(pq.q, { visibility: "hidden" }, le + 0.45);
        anim(P.sp, [{ opacity: 0.16 }, { opacity: 1 }], le + 0.46, 0.3, { fill: "forwards" });
      });
      // up next: TURN THE PAGE
      const np = P.tx.paras.find((p) => p.cue === "next");
      if (np && P.nextTag) {
        anim(P.nextTag, [{ opacity: 0, translate: "-120px 0" }, { opacity: 1, translate: "0 0" }], np.line.start - 0.15, 0.45, { ease: "spring" });
        loop(P.nextTag.querySelector("span"), [{ translate: "0 0" }, { translate: "8px 0" }, { translate: "0 0" }], np.line.start, 0.9);
        cue(np.line.start, "whoosh", 0.5);
      }
      Q(Ee - 0.9, () => host.morph(Ee - 0.9, "owl"));
      prevOut = (t) => {
        anim(P.sp, st.o, t, 0.55, { ease: "in", fill: "forwards" });
        set(P.sp, { visibility: "hidden" }, t + 0.57);
      };
    });

    /* ---------- recap ---------- */
    const r0 = rc.start;
    prevOut(r0 + 0.2);
    set(vRc, { visibility: "visible" }, r0 + 0.5);
    anim(vRc, [{ opacity: 0 }, { opacity: 1 }], r0 + 0.5, 0.3);
    playCover(rcCover, r0 + 0.55, { dur: rc.end - r0 + 2, rot: "2deg", rot0: "9deg" });
    shutter(r0 + 0.9, "yay");
    anim(rcT, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], r0 + 0.6, 0.5);
    tks.forEach((r, k) => {
      anim(r.r, [{ opacity: 0, translate: "80px 0" }, { opacity: 1, translate: "0 0" }], r0 + 0.8 + k * 0.15, 0.5, { ease: "spring" });
      K.karaoke(r.spans, r.boxes, r.mk, r.line, { color: RED });
      anim(r.r, [{ scale: 1 }, { scale: 1.02 }, { scale: 1 }], r.line.start - 0.1, 0.7, { ease: "inOut" });
      cur.to(r.line.start - 0.5, 0.6, tkRects[k].x + tkRects[k].w - 60, tkRects[k].y + 40);
      cue(r.line.start, "tick", 0.5);
    });
    Q(r0 + 0.3, () => host.morph(r0 + 0.3, "owl"));
    Q(r0 + 1.6, () => host.morph(r0 + 1.6, "check"));
    Q(rc.end - 0.6, () => host.morph(rc.end - 0.6, "owl"));
    anim(vRc, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "-200px 0" }], ou.start, 0.45, { ease: "in", fill: "forwards" });
    set(vRc, { visibility: "hidden" }, ou.start + 0.47);

    /* ---------- outro ---------- */
    const o0 = ou.start;
    set(vOu, { visibility: "visible" }, o0 + 0.2);
    anim(vOu, [{ opacity: 0 }, { opacity: 1 }], o0 + 0.2, 0.3);
    anim(back, [{ opacity: 0, rotate: "y 80deg" }, { opacity: 1, rotate: "y 0deg" }], o0 + 0.25, 0.7, { ease: "out" });
    back.style.transformOrigin = "0% 50%";
    if (bkF) kenBurns(bkF.img, o0, K.total - o0);
    anim(letter, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], o0 + 0.5, 0.5, { ease: "spring" });
    if (qLine) {
      K.karaoke(lqSpans, lqBoxes, lqMark, qLine, { color: RED });
      pollB.forEach((b, k) => anim(b, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], qLine.end - 0.6 + k * 0.2, 0.35, { ease: "spring" }));
      Q(qLine.start + 0.3, () => host.react(qLine.start + 0.3, "hmm"));
      cur.to(qLine.end - 0.7, 0.6, K.rectOf(pollB[0]).cx, K.rectOf(pollB[0]).cy + 10);
    }
    Q(o0 + 0.5, () => host.place(o0 + 0.5, 0.7, 150, 900, 1.3, "springSoft"));
    set(subOn, { opacity: 0 }, 0);
    const last = ou.lines[ou.lines.length - 1];
    const si = last ? last.tokens.findIndex((t) => /subscri|सब्सक्राइब/i.test(t.w)) : -1;
    const subT = si >= 0 ? last.tokens[si].s : last ? last.end - 0.5 : K.total - 3;
    anim(sub, [{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1 }], (last ? last.start : subT) - 0.3, 0.5, { ease: "spring" });
    cur.to(subT - 0.7, 0.6, subRect.cx + 30, subRect.cy + 8).click(subT);
    anim(subOff, [{ opacity: 1 }, { opacity: 0 }], subT + 0.1, 0.2, { fill: "forwards" });
    anim(subOn, [{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }], subT + 0.2, 0.35, { ease: "spring" });
    K.burst(stage, subRect.cx, subRect.cy, subT + 0.15, { n: 30, dist: 300, colors: [RED, "#ffd23f", "#ffffff"] });
    cue(subT + 0.2, "chime", 0.8);
    shutter(subT + 0.35, "love");
    Q(subT + 1.4, () => host.morph(subT + 1.4, "heart"));
    anim(endl, [{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], subT + 0.6, 0.5);
    anim([backBig, backSm], [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], o0 + 0.9, 0.5, { stagger: 0.15 });
  }

  /* ============================================================
   * 9:16 Shorts / Reels: the vertical magazine cover itself
   * ============================================================ */
  async function vertical() {
    const hk = T("hook");
    const ou = T("outro");
    const secs = B.sections.map((s, i) => ({ s, i, blk: T(`sec-${i}`) })).filter((x) => x.blk);
    const ZX = 60;
    const ZY = 430;
    const ZW = 880;
    const ZH = 700;

    h("div", "cv-vsoft cv-vsoftL see-through qa-skip", stage);
    h("div", "cv-vsoft cv-vsoftR see-through qa-skip", stage);
    const rays = h("div", "cv-rays see-through qa-skip", stage);
    const mast = h("div", "cv-vmast", stage);
    pos(mast, ZX, 214, ZW, 150);
    const ml = K.letters(mast, B.channel.toUpperCase(), "cv-ml");
    const issue = h("div", "cv-vissue", stage, `${esc(tr("Special issue"))} · ${esc(B.dateShort)} · ${esc(B.topic)}`);
    pos(issue, ZX, 372, ZW, 40);
    const zone = h("div", "cv-vz", stage);
    pos(zone, ZX, ZY, ZW, ZH);
    const ovl = h("div", "cv-vov", stage);
    pos(ovl, ZX, ZY, ZW, ZH);
    const capz = h("div", "cv-vcap", stage);
    pos(capz, ZX, 1160, ZW, 262);
    const pod = h("div", "cv-vpod", stage);
    const podRing = h("div", "cv-pod-ring see-through", pod);
    const host = K.mascot(stage, { size: 150, colors: MC });
    const mflash = h("div", "cv-mflash see-through qa-skip", host.el);
    const bar = h("div", "cv-vbar qa-skip", stage);
    let bars = "";
    const r = rand(K.hash(B.topic + "v"));
    for (let x = 0; x < 160; ) {
      const w = 1 + Math.floor(r() * 4);
      bars += `<rect x="${x}" y="0" width="${w}" height="60"/>`;
      x += w + 1 + Math.floor(r() * 3);
    }
    bar.innerHTML = `<svg viewBox="0 0 160 60">${bars}</svg>`;

    /* ---------- shots: the cover picture changes with every beat ---------- */
    const SH = [];
    function shot(slot, t) {
      if (!slot) return null;
      const f = frame(slot, zone, ZW, ZH, { pad: 10, cls: "cv-vprint" });
      pos(f.wrap, (ZW - f.w) / 2, (ZH - f.h) / 2);
      const o = { f, t, slot };
      SH.push(o);
      return o;
    }
    const hookSlot = fresh("portrait", "topic", "story");
    shot(hookSlot, hk.start);
    const beatShots = [];
    secs.forEach(({ s, blk }) => {
      const v = s.visual || {};
      const k = s.kind;
      const cueT = (key) => {
        const l = s.lines.find((x) => x.cue === key);
        return l ? K.LINES[l.id].start : null;
      };
      const list = [];
      if (k === "gallery") (v.items || []).forEach((x, j) => list.push([fresh(x.slot), j ? cueT(`pic-${j}`) ?? blk.start + 2 + j * 2 : blk.start]));
      else if (k === "drivers") (v.drivers || []).forEach((x, j) => has(`driver-${j}`) && list.push([fresh(`driver-${j}`), j ? cueT(`driver-${j}`) ?? blk.start + 2 + j * 2 : blk.start]));
      else if (k === "people") (v.people || []).forEach((x, j) => has(x.slot) && list.push([fresh(x.slot), j ? cueT(`person-${j}`) ?? blk.start + 2 + j * 2 : blk.start]));
      if (!list.length) {
        const pref = { story: ["story", "topic"], profile: [v.image, "portrait", "topic"], numbers: ["gallery-3", "gallery-4", "gallery-0"], trends: ["trends", "gallery-2"], twist: [v.slot, "gallery-7", "gallery-6"], watch: ["topic", "gallery-5"], market: ["market", "hq"] }[k] || [];
        list.push([k === "profile" ? pick(...pref) : fresh(...pref), blk.start]);
      }
      list.sort((a, b) => a[1] - b[1]).forEach(([sl, t]) => beatShots.push(shot(sl, t)));
    });
    const backShot = shot(fresh("gallery-5", "topic", "gallery-6", "portrait"), ou.start + 0.1);
    void beatShots;

    /* ---------- overlays, stickers, captions ---------- */
    const stickers = [];
    const sticker = (txt, t, cls = "") => {
      const el = h("div", "cv-vstk " + cls, stage);
      pos(el, 316, 1468, 624, 140);
      const tx = h("div", "cv-vstk-t", el, esc(txt));
      set(el, { opacity: 0, visibility: "hidden" }, 0);
      const o = { el, tx, t };
      stickers.push(o);
      return o;
    };
    sticker(tr("Cover story"), hk.start + 0.6);
    const ovs = [];
    const ov = (cls, html, x, y, w, hh) => {
      const el = h("div", cls, ovl, html);
      pos(el, x, y, w, hh);
      set(el, { opacity: 0, visibility: "hidden" }, 0);
      ovs.push(el);
      return el;
    };
    const f2 = (B.facts && B.facts[1]) || null;
    const HL = hk.lines;
    let hNum = f2 ? f2.big : null;
    if (!hNum && HL[1]) {
      const m = plain(HL[1]).match(/[$₹€£]?[\d.,]+%?/);
      hNum = m ? m[0] : null;
    }
    const hb = HL[1] && hNum ? burstEl(ovl, hNum, f2 ? f2.small : "", 250, "cv-vb") : null;
    if (hb) (pos(hb.el, ZW - 262, 8), set(hb.el, { opacity: 0 }, 0));
    const hEx = HL[2] ? ov("cv-excl cv-vex", esc(tr("Exclusive")), 120, 545, 640, 100) : null;

    // per-beat overlays
    const beatOv = secs.map(({ s, blk }) => {
      const v = s.visual || {};
      const o = { s, blk, items: [] };
      const L = (key) => s.lines.find((x) => x.cue === key);
      const lt = (key) => (L(key) ? K.LINES[L(key).id].start : null);
      o.sticker = sticker(s.label, blk.start + 0.15);
      const nl = L("next");
      if (nl) o.next = sticker(`${tr("Turn the page")} →`, K.LINES[nl.id].start - 0.1, "cv-vstk-next");
      if (s.kind === "story" && v.lead) {
        const c = ov("cv-vchip", `<b>${esc(v.lead.source)}</b> · ${esc(v.lead.ago)}`, 0, 620, null, 64);
        o.items.push({ el: c, t: (lt("lead") ?? blk.start + 0.8) - 0.1 });
        if (lt("coverage") != null) {
          const b = burstEl(ovl, String(v.outlets ?? ""), tr("outlets"), 230, "cv-vb");
          pos(b.el, ZW - 242, 10);
          set(b.el, { opacity: 0, visibility: "hidden" }, 0);
          ovs.push(b.el);
          o.items.push({ el: b.el, t: lt("coverage"), burst: b });
        }
      } else if (s.kind === "profile") {
        (v.facts || []).forEach((f, j) => {
          const t = lt(`fact-${j}`);
          if (t == null) return;
          const c = ov("cv-vchip cv-vfact", `<i>${esc(tr(f.label))}</i><b>${esc(f.value)}</b>`, 0, 620, null, 64);
          o.items.push({ el: c, t, stack: true });
        });
      } else if (s.kind === "numbers") {
        (v.stats || []).forEach((st, j) => {
          const t = lt(`stat-${j}`);
          if (t == null) return;
          const b = burstEl(ovl, st.big, st.small, 250, "cv-vb");
          pos(b.el, ZW - 262, 8);
          set(b.el, { opacity: 0, visibility: "hidden" }, 0);
          ovs.push(b.el);
          o.items.push({ el: b.el, t, burst: b, swap: true });
        });
      } else if (s.kind === "trends") {
        const t = lt("bars") ?? lt("bar-0");
        (v.themes || []).slice(0, 3).forEach((th, j) => {
          const c = ov("cv-vchip cv-vtrend", `<i>#${j + 1}</i><b>${esc(th.term)}</b><span>${th.count}</span>`, 0, 620, null, 64);
          if (t != null) o.items.push({ el: c, t: t + j * 0.35, stack: true });
        });
      } else if (s.kind === "twist") {
        const t = lt("twist") ?? blk.start + 1.2;
        const ex = ov("cv-excl cv-vex", esc(tr("Exclusive")), 120, 545, 640, 100);
        const b = burstEl(ovl, v.big || "!", v.small || "", 260, "cv-vb cv-vtw");
        pos(b.el, ZW - 272, 8);
        set(b.el, { opacity: 0, visibility: "hidden" }, 0);
        ovs.push(b.el);
        o.twist = { t, ex, b };
      } else if (s.kind === "watch") {
        const t = lt("impact");
        if (t != null) o.items.push({ el: ov("cv-vchip cv-vcare", `<b>${esc(tr("Why you should care"))}</b>`, 0, 620, null, 64), t, stack: true });
        (v.items || []).forEach((x, j) => {
          const tt = lt(`watch-${j}`);
          if (tt != null) o.items.push({ el: ov("cv-vchip", `<i>${j + 1}</i><b>${esc(x.title)}</b>`, 0, 620, null, 64), t: tt, stack: true });
        });
      } else if (s.kind === "market" && v.symbol) {
        const b = burstEl(ovl, K.fmtPct(v.changePct || 0), v.symbol, 250, "cv-vb");
        pos(b.el, ZW - 262, 8);
        set(b.el, { opacity: 0, visibility: "hidden" }, 0);
        ovs.push(b.el);
        o.items.push({ el: b.el, t: (lt("chart") ?? blk.start + 1) + 0.1, burst: b });
      } else if (s.kind === "drivers") {
        (v.drivers || []).forEach((d, j) => {
          const t = lt(`driver-${j}`);
          if (t == null) return;
          const tone = d.tone === "pressure" ? tr("Under fire") : d.tone === "support" ? tr("On a roll") : tr("One to watch");
          o.items.push({ el: ov("cv-vchip", `<i>${esc(d.category)}</i><b>${esc(tone)}</b>`, 0, 620, null, 64), t: t + 0.2, stack: true });
        });
      }
      o.punch = s.lines
        .filter((x) => x.cue === "punch")
        .map((x) => {
          const el = ov("cv-vpunch", "", 70, 290, 740, 190);
          const tx = h("div", "cv-vpunch-t", el, esc(plain(K.LINES[x.id])));
          return { el, tx, line: K.LINES[x.id] };
        });
      return o;
    });

    // outro: letters to the editor + the call to action
    const qLine = ou.lines.find((l) => l.id === "outro-0" || /\?/.test(plain(l))) || null;
    const opts = pollOpts(qLine);
    const letter = ov("cv-vletter", `<div class="cv-letter-h">${K.icon("comment")}<span>${esc(tr("Letters to the editor"))}</span></div>`, 30, 24, 820, null);
    const poll = h("div", "cv-poll", letter);
    const pollB = opts.map((o, k) => h("div", "cv-pollb", poll, `<i>${k ? "B" : "A"}</i><span>${esc(o[0].toUpperCase() + o.slice(1))}</span>`));
    const outSt = sticker(tr("Subscribe"), ou.start + 0.2, "cv-vstk-sub");
    const cta = K.cta(stage, { x: ZX, y: 800, w: ZW });

    // captions: short chunks, big and bold
    const caps = [];
    const allLines = [...hk.lines, ...secs.flatMap(({ blk }) => blk.lines), ...ou.lines];
    allLines.forEach((line) => {
      chunks(line).forEach((idx) => {
        const el = h("div", "cv-vc", capz);
        set(el, { opacity: 0, visibility: "hidden" }, 0);
        const sub = { tokens: idx.map((i) => line.tokens[i]) };
        const spans = K.tokens(h("div", "cv-in", el), sub, "tok");
        caps.push({ el, spans, sub, t0: sub.tokens[0].s, t1: sub.tokens[sub.tokens.length - 1].e });
      });
    });
    const cur = K.cursor(stage, { x: 900, y: 2100 });

    /* ================= measure ================= */
    await K.ready();
    K.setRoot(stage);
    K.fit(mast, { min: 40, max: 140, maxW: ZW, maxH: 150 });
    K.fit(issue, { min: 16, max: 26, maxW: ZW, maxH: 40 });
    caps.forEach((c) => K.fit(c.el, { min: 44, max: 80, maxW: ZW, maxH: 262 }));
    stickers.forEach((s) => K.fit(s.tx, { min: 24, max: 52, maxW: 572, maxH: 116 }));
    if (hb) fitBurst(hb);
    beatOv.forEach((o) => {
      o.items.forEach((x) => x.burst && fitBurst(x.burst));
      if (o.twist) fitBurst(o.twist.b);
      o.punch.forEach((p) => K.fit(p.tx, { min: 40, max: 92, maxW: 700, maxH: 190 }));
    });
    ovs.forEach((el) => {
      if (!el.classList.contains("cv-vchip")) return;
      el.style.maxWidth = ZW + "px";
      K.fit(el, { min: 20, max: 32, maxW: ZW, maxH: 64 });
    });
    const ctaH = cta.el.offsetHeight;
    const ctaTop = ZY + ZH - ctaH - 16;
    cta.el.style.top = ctaTop + "px";
    K.ctaBursts(cta, stage);
    const shotR = SH.map((o) => K.rectOf(o.f.wrap));

    /* ================= schedule ================= */
    loop(light, [{ translate: "0 0", scale: 1 }, { translate: "500px 900px", scale: 1.25 }, { translate: "0 0", scale: 1 }], 0, 19);
    loop(light2, [{ translate: "0 0", scale: 1.1 }, { translate: "-400px 700px", scale: 0.9 }, { translate: "0 0", scale: 1.1 }], 0, 15);
    loop(rays, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 40, { ease: "linear" });
    loop(podRing, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 12, { ease: "linear" });
    set(mflash, { opacity: 0 }, 0);
    const shutter = (t, react, back) => {
      Q(t - 0.32, () => host.morph(t - 0.32, "camera", { dur: 0.3, stagger: 0.001 }));
      Q(t, () => {
        anim(mflash, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1.1, offset: 0.2 }, { opacity: 0, scale: 1.6 }], t, 0.45, { ease: "out", fill: "forwards" });
        if (react) host.react(t + 0.05, react);
      });
      cue(t, "click", 0.9);
      FL(t, 0.5, 0.3);
      if (back) Q(t + 0.9, () => host.morph(t + 0.9, back, { dur: 0.45 }));
    };
    const h0 = hk.start;
    Q(0, () => host.place(0, 0.001, 175, 1545, 1.3));
    Q(h0, () => host.assemble(h0));
    anim(pod, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], h0 + 0.1, 0.5, { ease: "spring" });
    [0.02, 0.18, 0.34].forEach((d, k) => (FL(h0 + d, [0.95, 0.7, 0.9][k], 0.2), cue(h0 + d, "click", 1)));
    cue(h0 + 0.38, "boom", 0.9);
    anim(ml, [{ opacity: 0, translate: "0 -120px" }, { opacity: 1, translate: "0 0" }], h0 + 0.35, 0.38, { stagger: Math.min(0.04, 0.6 / ml.length), ease: "spring" });
    anim(issue, [{ opacity: 0 }, { opacity: 1 }], h0 + 0.9, 0.4);
    anim(bar, [{ opacity: 0 }, { opacity: 0.85 }], h0 + 1.0, 0.4);
    Q(h0 + 0.6, () => host.morph(h0 + 0.6, "camera"));
    if (HL[0]) Q(HL[0].start + 0.3, () => host.react(HL[0].start + 0.3, "wow"));

    // shots in and out
    const INS = [
      [{ opacity: 0, scale: 1.5, rotate: "-8deg", filter: "blur(14px)" }, { opacity: 1, scale: 1, rotate: "0deg", filter: "blur(0px)" }],
      [{ opacity: 0, translate: "0 -1100px", rotate: "6deg" }, { opacity: 1, translate: "0 0", rotate: "0deg" }],
      [{ opacity: 0, translate: "1000px 0", rotate: "0deg" }, { opacity: 1, translate: "0 0", rotate: "0deg" }],
      [{ opacity: 0, scale: 0.4, rotate: "-20deg" }, { opacity: 1, scale: 1, rotate: "0deg" }],
    ];
    SH.forEach((o, k) => {
      const nx = SH[k + 1];
      const tin = o.t;
      const tout = nx ? nx.t : K.total + 1;
      anim(o.f.wrap, INS[k % INS.length], tin, 0.5, { ease: k === 0 ? "out" : "spring" });
      cue(tin + 0.02, k === 0 ? "boom" : "whoosh", 0.7);
      kenBurns(o.f.img, tin, tout - tin + 0.5);
      if (nx) {
        anim(o.f.wrap, [{ opacity: 1, translate: "0 0", scale: 1 }, { opacity: 0, translate: `${k % 2 ? 700 : -700}px 120px`, scale: 0.8 }], tout - 0.15, 0.4, { ease: "in", fill: "forwards" });
        set(o.f.wrap, { visibility: "hidden" }, tout + 0.3);
      }
    });
    loop(zone, [{ translate: "0 0" }, { translate: "0 -6px" }, { translate: "0 0" }], 0, 4);

    // stickers: each holds until the next one lands
    stickers.sort((a, b) => a.t - b.t);
    stickers.forEach((st, k) => {
      const nx = stickers[k + 1];
      set(st.el, { visibility: "visible" }, st.t);
      anim(st.el, [{ opacity: 0, scale: 1.8, rotate: "-14deg" }, { opacity: 1, scale: 1, rotate: "-3deg" }], st.t, 0.35, { ease: "spring" });
      cue(st.t + 0.05, "pop", 0.4);
      if (nx) {
        anim(st.el, [{ opacity: 1 }, { opacity: 0 }], nx.t - 0.12, 0.12, { fill: "forwards" });
        set(st.el, { visibility: "hidden" }, nx.t);
      }
    });

    // hook: number starburst lands on the cover, then EXCLUSIVE
    if (HL[1] && hb) {
      const s2 = HL[1].start;
      set(hb.el, { visibility: "visible" }, s2 - 0.12);
      anim(hb.el, [{ opacity: 0, scale: 2.6 }, { opacity: 1, scale: 1 }], s2 - 0.12, 0.42, { ease: "spring" });
      loop(hb.sv, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 12, { ease: "linear" });
      if (/\d/.test(hb.text)) K.countUp(hb.num, hb.text, s2, 1.0);
      K.burst(stage, ZX + ZW - 137, ZY + 133, s2 + 0.15, { n: 24, dist: 260, colors: [RED, "#ffd23f", "#ffffff"] });
      shutter(s2 + 0.05, "money", "camera");
      const hbOut = secs[0] ? secs[0].blk.start : K.total;
      anim(hb.el, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.5 }], hbOut - 0.1, 0.25, { fill: "forwards" });
    }
    if (HL[2] && hEx) {
      const s3 = HL[2].start;
      set(hEx, { visibility: "visible" }, s3 - 0.1);
      anim(hEx, [{ opacity: 0, scale: 2.4, rotate: "-18deg" }, { opacity: 1, scale: 1, rotate: "-5deg" }], s3 - 0.1, 0.35, { ease: "spring" });
      FL(s3 - 0.05, 0.6, 0.3);
      cue(s3 - 0.1, "boom", 0.9);
      Q(s3 + 0.25, () => host.react(s3 + 0.25, "wow"));
      const hexOut = secs[0] ? secs[0].blk.start : K.total;
      anim(hEx, [{ opacity: 1 }, { opacity: 0 }], hexOut - 0.1, 0.2, { fill: "forwards" });
      set(hEx, { visibility: "hidden" }, hexOut + 0.12);
    }

    // beats
    beatOv.forEach((o, bi) => {
      const S = o.blk.start;
      const Ee = o.blk.end;
      const shape = K.KIND_SHAPE[o.s.kind] || "owl";
      Q(S + 0.25, () => host.morph(S + 0.25, shape));
      const tl = o.blk.lines[0];
      Q((tl ? tl.start : S + 0.5) + 0.1, () => host.react((tl ? tl.start : S + 0.5) + 0.1, K.KIND_REACT[o.s.kind] || "wow"));
      FL(S + 0.05, 0.35, 0.25);
      // overlays: chips stack bottom-up (max 3), starbursts swap
      const stack = o.items.filter((x) => x.stack).sort((a, b) => a.t - b.t);
      stack.forEach((x, k) => {
        set(x.el, { visibility: "visible" }, x.t - 0.1);
        anim(x.el, [{ opacity: 0, translate: "-200px 0" }, { opacity: 1, translate: "0 0" }], x.t - 0.1, 0.4, { ease: "spring" });
        cue(x.t, "tick", 0.5);
        for (let j = k + 1; j < stack.length; j++) {
          const up = j - k;
          if (up >= 3) {
            anim(x.el, [{ opacity: 0 }], stack[j].t - 0.1, 0.25, { fill: "forwards" });
            break;
          }
          anim(x.el, [{ translate: `0 ${-up * 74}px` }], stack[j].t - 0.1, 0.35, { fill: "forwards" });
        }
      });
      const single = o.items.filter((x) => !x.stack).sort((a, b) => a.t - b.t);
      single.forEach((x, k) => {
        set(x.el, { visibility: "visible" }, x.t - 0.1);
        if (x.burst) {
          anim(x.el, [{ opacity: 0, scale: 2.2 }, { opacity: 1, scale: 1 }], x.t - 0.1, 0.42, { ease: "spring" });
          loop(x.burst.sv, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 12, { ease: "linear" });
          if (/\d/.test(x.burst.text)) K.countUp(x.burst.num, x.burst.text, x.t, 0.9);
          K.burst(stage, ZX + ZW - 137, ZY + 133, x.t + 0.15, { n: 18, dist: 220, colors: [RED, "#ffd23f", "#ffffff"], sound: false });
          cue(x.t, "rise", 0.5);
        } else anim(x.el, [{ opacity: 0, translate: "-200px 0" }, { opacity: 1, translate: "0 0" }], x.t - 0.1, 0.4, { ease: "spring" });
        const nx = x.swap ? single[k + 1] : null;
        const out = nx ? nx.t - 0.15 : Ee - 0.2;
        anim(x.el, [{ opacity: 1 }, { opacity: 0 }], out, 0.15, { fill: "forwards" });
        set(x.el, { visibility: "hidden" }, out + 0.16);
      });
      stack.forEach((x) => {
        anim(x.el, [{ opacity: 0 }], Ee - 0.2, 0.15, { fill: "forwards" });
        set(x.el, { visibility: "hidden" }, Ee - 0.04);
      });
      // twist: blackout, then the slam
      if (o.twist) {
        const t = o.twist.t;
        anim(zone, [{ filter: "brightness(1)" }, { filter: "brightness(0.12) grayscale(1)" }], S + 0.6, 0.4);
        anim(zone, [{ filter: "brightness(0.12) grayscale(1)" }, { filter: "brightness(1) grayscale(0)" }], t - 0.05, 0.35, { fill: "forwards" });
        FL(t - 0.05, 0.95, 0.5);
        cue(t - 0.08, "boom", 1);
        set(o.twist.ex, { visibility: "visible" }, t - 0.05);
        anim(o.twist.ex, [{ opacity: 0, scale: 2.6, rotate: "-20deg" }, { opacity: 1, scale: 1, rotate: "-5deg" }], t - 0.05, 0.35, { ease: "spring" });
        set(o.twist.b.el, { visibility: "visible" }, t + 0.1);
        anim(o.twist.b.el, [{ opacity: 0, scale: 2.4 }, { opacity: 1, scale: 1 }], t + 0.1, 0.42, { ease: "spring" });
        loop(o.twist.b.sv, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 10, { ease: "linear" });
        if (/\d/.test(o.twist.b.text)) K.countUp(o.twist.b.num, o.twist.b.text, t + 0.1, 0.9);
        anim(ovl, [{ translate: "0 0" }, { translate: "16px -10px" }, { translate: "-12px 8px" }, { translate: "0 0" }], t + 0.05, 0.3, { ease: "linear", fill: "none" });
        K.burst(stage, ZX + ZW / 2, ZY + ZH / 2, t + 0.1, { n: 36, dist: 420, colors: [RED, "#ffd23f", "#ffffff"] });
        shutter(t + 0.05, "wow", shape);
        [o.twist.ex, o.twist.b.el].forEach((el) => {
          anim(el, [{ opacity: 1 }, { opacity: 0 }], Ee - 0.2, 0.15, { fill: "forwards" });
          set(el, { visibility: "hidden" }, Ee - 0.04);
        });
      }
      // punchlines: a big stamp, the host fires its flash
      o.punch.forEach((p) => {
        const ls = p.line.start;
        set(p.el, { visibility: "visible" }, ls - 0.12);
        anim(p.el, [{ opacity: 0, scale: 2.4, rotate: "-14deg" }, { opacity: 1, scale: 1, rotate: "-4deg" }], ls - 0.12, 0.32, { ease: "spring" });
        cue(ls - 0.1, "boom", 0.8);
        shutter(ls, bi % 2 ? "wow" : "love", shape);
        FL(ls - 0.04, 0.7, 0.32);
        const out = Math.min(Ee - 0.2, p.line.end + 0.9);
        anim(p.el, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.8 }], out, 0.18, { fill: "forwards" });
        set(p.el, { visibility: "hidden" }, out + 0.2);
      });
      Q(Ee - 0.5, () => host.morph(Ee - 0.5, "owl"));
    });

    // captions
    caps.sort((a, b) => a.t0 - b.t0);
    caps.forEach((c, k) => {
      const nx = caps[k + 1];
      const tin = c.t0 - 0.12;
      const tout = nx ? Math.max(c.t1 - 0.05, nx.t0 - 0.12 - 0.1) : K.total;
      set(c.el, { visibility: "visible" }, tin);
      anim(c.el, [{ opacity: 0, scale: 0.86 }, { opacity: 1, scale: 1 }], tin, 0.14, { ease: "spring" });
      kara(c.spans, c.sub, 0.32);
      c.spans.forEach((sp, i) => c.sub.tokens[i].em && sp.classList.add("em"));
      if (nx) {
        anim(c.el, [{ opacity: 1 }, { opacity: 0 }], tout, 0.08, { fill: "forwards" });
        set(c.el, { visibility: "hidden" }, tout + 0.09);
      }
    });

    // outro: back cover, letters, call to action
    const o0 = ou.start;
    Q(o0 + 0.15, () => host.morph(o0 + 0.15, "owl"));
    if (backShot) anim(backShot.f.wrap, [{ filter: "brightness(1)" }, { filter: "brightness(0.42)" }], o0 + 0.7, 0.5);
    set(letter, { visibility: "visible" }, o0 + 0.4);
    anim(letter, [{ opacity: 0, translate: "0 -60px" }, { opacity: 1, translate: "0 0" }], o0 + 0.4, 0.45, { ease: "spring" });
    pollB.forEach((b, k) => anim(b, [{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1 }], o0 + 0.9 + k * 0.2, 0.35, { ease: "spring" }));
    if (qLine) Q(qLine.start + 0.2, () => host.react(qLine.start + 0.2, "hmm"));
    cur.show(o0 + 0.5);
    Object.entries(cta.btns)
      .sort((a, b) => a[1].t - b[1].t)
      .forEach(([key, b]) => {
        const rr = K.rectOf(b.el);
        cur.to(b.t - 0.55, 0.45, rr.cx + 20, rr.cy + 10).click(b.t);
        Q(b.t + 0.05, () => host.hop(b.t + 0.05));
        if (key === "subscribe") (shutter(b.t + 0.3, "love"), Q(b.t + 1.3, () => host.morph(b.t + 1.3, "heart")));
      });
    Q(K.total - 2.2, () => host.react(K.total - 2.2, "yay"));
    void outSt;
    void shotR;
  }
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
