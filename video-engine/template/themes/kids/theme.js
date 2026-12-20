/*
 * The Daily Brief Kids: one template for 16:9 (1920×1080) and 9:16 (1080×1920), all three series
 * (what-is-this / first-words / abc). Contract: docs/kids/CONTRACT.md.
 * Beat kinds: reveal (8 styles), word, letter, story; hook; outro (recap / favourite / next / bye).
 * Everything is time-seeked through E.anim / E.set / E.loop / E.hook. No Date, no Math.random, no CSS animation.
 * TV-safe: all text and key art sit inside a 10 % margin on every side.
 */
(async function () {
  const { anim, set, loop, hook, cue, clamp, lerp, prog, rand } = E;
  const { B, T, LINES, h, esc, LANG } = K;
  const V = K.VERTICAL;
  const KD = B.kids || {};
  const ITEMS = KD.items || [];
  const HI = LANG === "hi";
  const stage = K.$("#stage");
  const TOTAL = K.total;

  /* ---------- colours from the series accent ---------- */
  const rgb = (hex) => {
    const n = parseInt(String(hex).replace("#", "").slice(0, 6), 16);
    const v = Number.isFinite(n) ? n : 0xff7a59;
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  };
  const mix = (a, b, p) => a.map((v, i) => Math.round(v + (b[i] - v) * p));
  const css = (c) => `rgb(${c.join(",")})`;
  const ACC = rgb(K.ACCENT);
  const rs = document.documentElement.style;
  rs.setProperty("--acc", css(ACC));
  rs.setProperty("--acc-soft", css(mix(ACC, [255, 255, 255], 0.84)));
  rs.setProperty("--acc-mid", css(mix(ACC, [255, 255, 255], 0.6)));
  rs.setProperty("--acc-ink", css(mix(ACC, [43, 35, 64], 0.38)));
  const CONF = ["#ff8fb8", "#ffd23f", "#4dd2ff", "#7be495", "#b69cff", css(ACC), "#ffffff"];
  const INK = "#2b2340";

  /* ---------- words ---------- */
  const TXT = {
    en: { turn: "Your turn!", bye: "Bye bye!", next: "See you next time!", wit: "What is this?", fw: "First words", abc: "ABC fun", chan: "" },
    hi: { turn: "अब तुम बोलो!", bye: "बाय बाय!", next: "फिर मिलेंगे!", wit: "यह क्या है?", fw: "पहले शब्द", abc: "ABC मज़ा", chan: "" },
  }[HI ? "hi" : "en"];
  const SERIES = KD.series || "what-is-this";
  const SERIES_TAG = SERIES === "abc" ? TXT.abc : SERIES === "first-words" ? TXT.fw : TXT.wit;
  const CHANNEL = KD.channel || "";
  const COLOR_HEX = {
    red: "#ff4b4b", green: "#3fbf5f", yellow: "#ffd23f", orange: "#ff9a3c", blue: "#4d8dff", purple: "#9b6cff", pink: "#ff8fb8", brown: "#9a6a45",
    black: "#3a3550", white: "#ffffff", grey: "#aab0bd", gray: "#aab0bd", silver: "#c9cfd9", golden: "#f5c542", gold: "#f5c542", tan: "#d9b98a",
    "लाल": "#ff4b4b", "हरा": "#3fbf5f", "हरी": "#3fbf5f", "पीला": "#ffd23f", "पीली": "#ffd23f", "नारंगी": "#ff9a3c", "नीला": "#4d8dff", "नीली": "#4d8dff",
    "बैंगनी": "#9b6cff", "गुलाबी": "#ff8fb8", "भूरा": "#9a6a45", "भूरी": "#9a6a45", "काला": "#3a3550", "काली": "#3a3550", "सफ़ेद": "#ffffff", "सफेद": "#ffffff",
    "सुनहरा": "#f5c542", "सुनहरी": "#f5c542", "धूसर": "#aab0bd", "स्लेटी": "#aab0bd", "चाँदी": "#c9cfd9",
  };

  /* ---------- layout (1920×1080 and 1080×1920; safe area = 10 % in from every edge) ---------- */
  const W = V ? 1080 : 1920;
  const H = V ? 1920 : 1080;
  const LY = V
    ? {
        chip: { x: 108, y: 196 }, dots: { right: 972, y: 214 },
        art: { cx: 540, cy: 660, S: 720 },
        word: { x: 108, y: 1050, w: 864, h: 230, max: 200 },
        sub: { x: 108, y: 1300, w: 864, h: 100 },
        prompt: { x: 108, y: 1412, w: 864, h: 84 },
        owl: { cx: 380, cy: 1595, size: 300 },
        pup: { cx: 730, cy: 1625, size: 190 },
        capSize: 44, say: 50,
      }
    : {
        chip: { x: 192, y: 112 }, dots: { right: 1728, y: 134 },
        art: { cx: 610, cy: 535, S: 640 },
        word: { x: 1010, y: 296, w: 718, h: 250, max: 190 },
        sub: { x: 1010, y: 574, w: 718, h: 96 },
        prompt: { x: 1010, y: 184, w: 718, h: 92 },
        owl: { cx: 1560, cy: 822, size: 290 },
        pup: { cx: 1200, cy: 830, size: 210 },
        capSize: 40, say: 52,
      };
  const place = (el, x, y, w, hh) => {
    if (x != null) el.style.left = Math.round(x) + "px";
    if (y != null) el.style.top = Math.round(y) + "px";
    if (w != null) el.style.width = Math.round(w) + "px";
    if (hh != null) el.style.height = Math.round(hh) + "px";
    return el;
  };
  const placeBox = (el, b) => place(el, b.x, b.y, b.w, b.h);

  /* ---------- small helpers ---------- */
  const hashN = (s) => K.hash(String(s)) >>> 0;
  const popIn = (el, t, dur = 0.55, from = 0.5) => anim(el, [{ opacity: 0, scale: from }, { opacity: 1, scale: 1 }], t, dur, { ease: "spring" });
  const fadeIn = (el, t, dur = 0.4) => anim(el, [{ opacity: 0 }, { opacity: 1 }], t, dur, { ease: "outSoft" });
  const fadeOut = (el, t, dur = 0.35) => anim(el, [{ opacity: 1 }, { opacity: 0 }], t, dur, { ease: "inOut", fill: "forwards" });
  const pulse = (el, t, amp = 1.07, dur = 0.55) => anim(el, [{ scale: 1 }, { scale: amp }, { scale: 1 }], t, dur, { ease: "spring" });
  const bob = (el, t0, per = 2.4, amp = 8) => loop(el, [{ translate: "0 0" }, { translate: `0 ${-amp}px` }], t0, per, { direction: "alternate" });
  const plain = (s) => String(s || "").replace(/\*\*/g, "");
  const norm = (s) => String(s || "").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "");
  const word = (it) => (it && (it.word || it.wordEn)) || "";
  const sparkleBurst = (parent, x, y, t, n = 22, dist = 260) =>
    K.burst(parent, x, y, t, { n, dist, size: V ? 22 : 18, sound: false, gravity: 120, colors: CONF, dur: 1.4 });

  /** the lines of a block with their cue, timing and the silence that follows them */
  function linesOf(blockId, srcs) {
    const blk = T(blockId);
    return srcs.map((src, i) => {
      const tl = LINES[src.id];
      const nxt = srcs[i + 1] ? LINES[srcs[i + 1].id].start : blk.end;
      return { src, tl, cue: src.cue, s: tl.start, e: tl.end, pause: Math.max(0, nxt - tl.end), text: plain(src.text), tokens: tl.tokens || [], em: (tl.tokens || []).find((x) => x.em) || null };
    });
  }
  const nth = (ls, cue, n = 0) => ls.filter((l) => l.cue === cue)[n] || null;

  /* ---------- stage layers ---------- */
  const bg = h("div", "k-bg", stage);
  h("div", "k-floor see-through qa-skip", bg);
  [[0.1, 0.17, 0.7], [0.62, 0.1, 1], [0.84, 0.3, 0.6]].forEach(([fx, fy, sc], i) => {
    const c = h("div", "k-cloud see-through qa-skip", bg);
    place(c, W * fx - 130, H * fy);
    c.style.scale = String(sc * (V ? 1.15 : 1));
    loop(c, [{ translate: "0 0" }, { translate: `${(i % 2 ? -1 : 1) * 90}px 0` }], 0, 26 + i * 7, { direction: "alternate" });
  });
  K.particles(stage, { n: 14, kind: "dot", min: 10, max: 30, colors: ["#ffffff", css(mix(ACC, [255, 255, 255], 0.55)), "#ffe08a", "#bfe8ff"], period: 14, drift: 140, rise: 160, seed: "kids-dots" }).el.style.zIndex = 1;
  const sceneLayer = h("div", "", stage);
  sceneLayer.style.cssText = "position:absolute;inset:0;z-index:10";
  const topLayer = h("div", "k-top", stage);

  /* ---------- the owlet (Pip): the only character (kids plan §8, 2026-12-20: the pup was deleted) ---------- */
  const owl = K.mascot(topLayer, { size: LY.owl.size, kid: true });
  owl.el.style.zIndex = 60;
  // the old running-joke beats still call pup.react: Pip reacts instead, no second character is drawn
  const pup = { el: null, react: (t, kind, o) => owl.react(t, kind === "guess" ? "hmm" : kind === "oops" ? "oops" : "yay", o) };
  let owlAt = null;
  /** move the owl (centre + scale) to a spot, once per change */
  function owlTo(t, dur, p, scale = 1) {
    const key = `${p.cx}|${p.cy}|${scale}`;
    if (owlAt === key) return;
    owlAt = key;
    owl.place(t, dur, p.cx, p.cy, scale);
  }
  const pupWins = [];
  function pupWindow(a, b) {
    pupWins.push([a, b]);
  }

  /* ---------- scenes: a soft crossfade between beats ---------- */
  function mkScene(a, b, o = {}) {
    const sc = h("div", "k-scene", sceneLayer);
    if (o.first) {
      set(sc, { visibility: "visible" }, 0);
      anim(sc, [{ opacity: 0 }, { opacity: 1 }], 0, 0.6, { ease: "outSoft" });
    } else {
      set(sc, { visibility: "visible" }, a - 0.47);
      anim(sc, [{ opacity: 0 }, { opacity: 1 }], a - 0.45, 0.45, { ease: "outSoft" });
    }
    if (!o.last) {
      anim(sc, [{ opacity: 1 }, { opacity: 0 }], b - 0.45, 0.45, { ease: "inOut", fill: "forwards" });
      set(sc, { visibility: "hidden" }, b + 0.02);
    }
    return sc;
  }
  const fitJobs = [];
  /** shrink the font until the text fits in w × maxH (run after fonts are loaded) */
  function fitText(el, maxPx, minPx, w, maxH) {
    fitJobs.push(() => {
      let s = maxPx;
      el.style.fontSize = s + "px";
      const ok = () => el.scrollWidth <= w + 1 && el.scrollHeight <= maxH + 1;
      while (!ok() && s > minPx) {
        s -= 2;
        el.style.fontSize = s + "px";
      }
    });
  }
  /** single-line text: fit by width */
  function fitLine(el, maxPx, minPx, w) {
    fitJobs.push(() => {
      el.style.fontSize = maxPx + "px";
      const cur = el.scrollWidth || el.getBoundingClientRect().width;
      if (cur > w) el.style.fontSize = Math.max(minPx, Math.floor((maxPx * w) / cur - 1)) + "px";
    });
  }

  /* ---------- chip + progress dots ---------- */
  const NSEC = B.sections.length;
  function chrome(sc, label, idx, a, b) {
    const chip = h("div", "k-chip", sc, `<i></i>${esc(label)}`);
    place(chip, LY.chip.x, LY.chip.y);
    popIn(chip, a - 0.1, 0.5, 0.8);
    const dots = h("div", "k-dots", sc);
    dots.style.right = W - LY.dots.right + "px";
    dots.style.top = LY.dots.y - 11 + "px";
    for (let i = 0; i < NSEC; i++) {
      const d = h("i", "", dots);
      if (i < idx) d.style.background = css(ACC);
      else if (i === idx) {
        d.style.background = css(ACC);
        loop(d, [{ scale: 1 }, { scale: 1.3 }], a, 1.6, { direction: "alternate" });
      }
    }
  }

  /* ---------- pictures ---------- */
  const svgOf = (it) => (it && it.svg) || "";
  function mkArt(parent, it, cls = "") {
    const a = h("div", "k-art " + cls, parent);
    a.innerHTML = svgOf(it);
    return a;
  }

  /* ---------- word card ---------- */
  function wordHtml(it, hl) {
    const w = word(it);
    if (!hl || !hl.length) return esc(w);
    const chars = [...w];
    return chars.map((c, i) => (hl.includes(i) ? `<b>${esc(c)}</b>` : esc(c))).join("");
  }
  function mkWordCard(sc, it, hl) {
    const card = h("div", "k-word", sc);
    placeBox(card, LY.word);
    const sp = h("span", "", card, wordHtml(it, hl));
    fitJobs.push(() => {
      const inner = LY.word.w - 70;
      sp.style.fontSize = LY.word.max + "px";
      const cur = sp.scrollWidth;
      if (cur > inner) sp.style.fontSize = Math.floor((LY.word.max * inner) / cur - 1) + "px";
      // tall scripts: keep the line inside the card
      while (sp.offsetHeight > LY.word.h - 30 && parseFloat(sp.style.fontSize) > 40) sp.style.fontSize = parseFloat(sp.style.fontSize) - 4 + "px";
    });
    return card;
  }

  /* ---------- prompt, caption, countdown, sound, colours ---------- */
  const MIC = `<svg viewBox="0 0 64 64"><rect x="22" y="6" width="20" height="34" rx="10" fill="#fff" stroke="${INK}" stroke-width="5"/><path d="M12 30c0 12 9 20 20 20s20-8 20-20M32 50v9M22 59h20" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/></svg>`;
  function mkPrompt(sc, t, tOut) {
    const wrap = h("div", "k-slot", sc);
    placeBox(wrap, LY.prompt);
    const pill = h("div", "k-say", wrap, `<span class="mic-ring">${MIC}</span><span>${esc(TXT.turn)}</span>`);
    pill.style.fontSize = LY.say + "px";
    fitJobs.push(() => {
      if (pill.offsetWidth > LY.prompt.w) pill.style.fontSize = Math.floor((LY.say * LY.prompt.w) / pill.offsetWidth - 2) + "px";
    });
    popIn(wrap, t, 0.5, 0.6);
    bob(pill, t + 0.5, 1.2, 7);
    if (tOut) fadeOut(wrap, tOut, 0.35);
    return wrap;
  }
  function mkCaption(sc, text, t, tOut) {
    const wrap = h("div", "k-slot", sc);
    placeBox(wrap, LY.sub);
    const cap = h("div", "k-cap", wrap);
    cap.textContent = text;
    cap.style.width = LY.sub.w + "px";
    fitText(cap, LY.capSize, 24, LY.sub.w, LY.sub.h);
    popIn(wrap, t, 0.5, 0.9);
    if (tOut) fadeOut(wrap, tOut, 0.3);
    return wrap;
  }
  function mkCountdown(sc, t0, t1) {
    const wrap = h("div", "k-slot", sc);
    placeBox(wrap, LY.sub);
    const row = h("div", "k-cd", wrap);
    const n = 3;
    const dots = [];
    for (let i = 0; i < n; i++) dots.push(h("i", "", row));
    fadeIn(wrap, t0, 0.4);
    const span = Math.max(1.2, t1 - t0 - 0.5);
    dots.forEach((d, i) => {
      const tt = t0 + 0.4 + (span * (i + 0.5)) / n;
      anim(d, [{ backgroundColor: "#ffffff", scale: 1 }, { backgroundColor: css(ACC), scale: 1.3, offset: 0.45 }, { backgroundColor: css(ACC), scale: 1 }], tt, 0.55, { ease: "spring", fill: "forwards" });
    });
    fadeOut(wrap, t1 - 0.05, 0.25);
    return wrap;
  }
  function mkSoundBubble(sc, text, t, tOut) {
    const wrap = h("div", "k-slot", sc);
    placeBox(wrap, LY.sub);
    const b = h("div", "k-bubble", wrap, `<span>${esc(text)}</span>`);
    fitJobs.push(() => {
      if (b.offsetWidth > LY.sub.w) b.style.fontSize = Math.floor((70 * LY.sub.w) / b.offsetWidth - 2) + "px";
    });
    popIn(wrap, t, 0.5, 0.6);
    bob(b, t + 0.5, 1.1, 6);
    if (tOut) fadeOut(wrap, tOut, 0.3);
    return wrap;
  }
  function mkColors(sc, it, t) {
    const cols = (it.colors || []).slice(0, 4);
    if (!cols.length) return null;
    const wrap = h("div", "k-slot", sc);
    placeBox(wrap, LY.sub);
    const row = h("div", "k-colors", wrap);
    cols.forEach((c, i) => {
      const d = h("div", "", row, `<i style="background:${COLOR_HEX[String(c).toLowerCase()] || COLOR_HEX[c] || "#cfd3dc"}"></i><span>${esc(c)}</span>`);
      popIn(d, t + 0.1 + i * 0.28, 0.5, 0.3);
    });
    return wrap;
  }
  const BALL = `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="#ff6b6b" stroke="${INK}" stroke-width="5"/><path d="M8 30c14 6 34 6 48 0M30 6c-6 16-6 36 0 52" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/></svg>`;
  /** the pup's wrong guess ("it's a ball!"), then "oops" */
  function jokeBeat(sc, l, o = {}) {
    const a = l.s;
    pupWindow(a - 0.35, l.e + 0.6);
    const sz = LY.pup.size * 0.62;
    const bub = h("div", "k-think", sc, KD.jokeId === "ball" || !KD.jokeId ? BALL : "?");
    place(bub, LY.pup.cx - sz / 2 + (V ? 0 : 0), LY.pup.cy - LY.pup.size / 2 - sz - 6, sz, sz);
    bub.style.fontSize = sz * 0.7 + "px";
    popIn(bub, a + 0.05, 0.5, 0.2);
    fadeOut(bub, a + (l.e - a) * 0.62 + 0.1, 0.3);
    if (o.yay) {
      pup.react(a, "yay");
    } else {
      pup.react(a, "guess", { hold: Math.max(1.2, (l.e - a) * 0.6) });
      pup.react(a + Math.max(1.4, (l.e - a) * 0.62), "oops");
    }
  }

  /* ================= reveal styles ================= */
  /** c: { inner, IN, it, R, t0, key } where IN is the panel's inner square (px), R the moment of the reveal */
  const REV = {
    silhouette(c) {
      const a = mkArt(c.inner, c.it);
      const f0 = "brightness(0) opacity(0.82)";
      anim(a, [{ filter: f0 }, { filter: "brightness(1) opacity(1)" }], c.R, 0.8, { ease: "outSoft" });
      loop(K.$("svg", a), [{ scale: 1, rotate: "-1.5deg" }, { scale: 1.035, rotate: "1.5deg" }], 0, 2.6, { direction: "alternate" });
      anim(a, [{ scale: 1 }, { scale: 1.12 }, { scale: 1 }], c.R, 0.8, { ease: "spring" });
      [[0.13, 0.12], [0.8, 0.2], [0.78, 0.74]].forEach(([fx, fy], i) => {
        const q = h("div", "k-qmark", c.inner, "?");
        place(q, fx * c.IN, fy * c.IN);
        loop(q, [{ translate: "0 0", rotate: "-8deg" }, { translate: `0 ${-18}px`, rotate: "8deg" }], 0, 2 + i * 0.5, { direction: "alternate" });
        fadeOut(q, c.R - 0.1, 0.3);
      });
      return a;
    },
    "zoom-out"(c) {
      const a = mkArt(c.inner, c.it);
      const hs = hashN(c.key);
      a.style.transformOrigin = `${38 + (hs % 25)}% ${40 + ((hs >> 5) % 22)}%`;
      anim(a, [{ scale: 3.3 }, { scale: 2.8 }], 0, Math.max(0.5, c.R - 0.1), { ease: "inOut" });
      anim(a, [{ scale: 2.8 }, { scale: 1 }], c.R - 0.1, 1.3, { ease: "inOut" });
      return a;
    },
    puzzle(c) {
      const N = 3;
      const P = c.IN / N;
      const r = rand(hashN(c.key) + 7);
      const cells = [];
      for (let i = 0; i < N * N; i++) cells.push(i);
      // jumbled: every piece starts in another piece's place
      const perm = cells.slice();
      for (let i = perm.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [perm[i], perm[j]] = [perm[j], perm[i]];
      }
      cells.forEach((i) => {
        const col = i % N, row = Math.floor(i / N);
        const piece = h("div", "k-piece", c.inner);
        place(piece, col * P + P * 0.03, row * P + P * 0.03, P * 0.94, P * 0.94);
        const bgp = h("div", "k-pcbg", piece);
        const art = h("div", "", piece);
        art.style.cssText = `position:absolute;left:${-col * P - P * 0.03}px;top:${-row * P - P * 0.03}px;width:${c.IN}px;height:${c.IN}px`;
        art.innerHTML = svgOf(c.it);
        const sv = K.$("svg", art);
        sv.style.cssText = "position:absolute;left:4%;top:4%;width:92%;height:92%";
        const to = perm[i];
        const dx = ((to % N) - col) * P + (r() - 0.5) * 26;
        const dy = (Math.floor(to / N) - row) * P + (r() - 0.5) * 26;
        const rot = (r() - 0.5) * 50;
        const t = c.R - 0.2 + (i % 5) * 0.09 + Math.floor(i / 5) * 0.05;
        anim(piece, [{ translate: `${dx}px ${dy}px`, rotate: `${rot}deg` }, { translate: "0 0", rotate: "0deg" }], t, 0.9, { ease: "springSoft" });
        loop(sv, [{ rotate: "-2deg" }, { rotate: "2deg" }], 0, 1.8 + (i % 3) * 0.3, { direction: "alternate" });
        anim(bgp, [{ opacity: 1 }, { opacity: 0 }], c.R + 0.9, 0.5, { ease: "inOut" });
        anim(piece, [{ scale: 1 }, { scale: 1.04 }, { scale: 1 }], t + 0.9, 0.4, { ease: "out" });
      });
      c.drum = true;
    },
    "peekaboo-box"(c) {
      const IN = c.IN;
      const art = mkArt(c.inner, c.it);
      art.style.zIndex = 1;
      anim(art, [{ translate: `0 ${IN * 0.34}px`, scale: 0.55 }, { translate: `0 ${IN * 0.34}px`, scale: 0.55 }], 0, 0.01, { fill: "both" });
      anim(art, [{ translate: `0 ${IN * 0.34}px`, scale: 0.55 }, { translate: "0 -6px", scale: 1.05, offset: 0.7 }, { translate: "0 0", scale: 1 }], c.R + 0.25, 1.0, { ease: "springSoft" });
      set(art, { zIndex: 4 }, c.R + 0.4);
      const box = h("div", "", c.inner);
      box.style.cssText = "position:absolute;inset:0;z-index:2";
      const body = h("div", "k-box-b", box);
      place(body, IN * 0.2, IN * 0.5, IN * 0.6, IN * 0.4);
      const lid = h("div", "k-box-l", box);
      place(lid, IN * 0.16, IN * 0.4, IN * 0.68, IN * 0.13);
      lid.style.transformOrigin = "0% 100%";
      lid.style.zIndex = 3;
      loop(box, [{ rotate: "-2.5deg" }, { rotate: "2.5deg" }], 0, 1.4, { direction: "alternate" });
      anim(lid, [{ translate: "0 0", rotate: "0deg" }, { translate: `${IN * 0.06}px ${-IN * 0.1}px`, rotate: "-30deg" }], c.R, 0.55, { ease: "spring" });
      anim(box, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: `0 ${IN * 0.14}px` }], c.R + 1.1, 0.6, { ease: "inOut", fill: "forwards" });
      c.drum = true;
    },
    curtain(c) {
      const art = mkArt(c.inner, c.it);
      const l = h("div", "k-cur l", c.inner);
      const r = h("div", "k-cur r", c.inner);
      const v = h("div", "k-val", c.inner);
      l.style.zIndex = r.style.zIndex = 2;
      v.style.zIndex = 3;
      loop(l, [{ scale: "1 1" }, { scale: "1.03 1" }], 0, 2.2, { direction: "alternate" });
      loop(r, [{ scale: "1 1" }, { scale: "1.03 1" }], 0, 2.6, { direction: "alternate" });
      l.style.transformOrigin = "0 50%";
      r.style.transformOrigin = "100% 50%";
      // the swaying loops keep scale; the opening uses translate
      anim(l, [{ translate: "0 0" }, { translate: "-105% 0" }], c.R - 0.05, 1.3, { ease: "inOut" });
      anim(r, [{ translate: "0 0" }, { translate: "105% 0" }], c.R - 0.05, 1.3, { ease: "inOut" });
      anim(art, [{ scale: 0.82, opacity: 0.0 }, { scale: 0.82, opacity: 1, offset: 0.001 }, { scale: 1.05, offset: 0.7 }, { scale: 1 }], c.R - 0.05, 1.5, { ease: "springSoft" });
      anim(v, [{ translate: "0 0" }, { translate: "0 -20%" }], c.R + 1.2, 0.6, { ease: "inOut" });
      c.drum = true;
    },
    spotlight(c) {
      const IN = c.IN;
      const art = mkArt(c.inner, c.it);
      const D = IN * 3;
      const dark = h("div", "k-dark", c.inner);
      place(dark, IN / 2 - D / 2, IN / 2 - D / 2, D, D);
      dark.style.zIndex = 2;
      // the hole is 27 % of D wide: scale the whole disc so the hole is ~0.26 IN across
      dark.style.scale = String(0.95);
      const pts = [[-0.27, -0.2], [0.26, -0.12], [0.2, 0.26], [-0.22, 0.2], [-0.04, -0.24], [0, 0]];
      const dur = Math.max(1.5, c.R - 0.1);
      const kf = [{ translate: "0 0", easing: "ease-in-out" }];
      pts.forEach(([x, y], i) => kf.push({ translate: `${(x * IN).toFixed(0)}px ${(y * IN).toFixed(0)}px`, offset: (i + 1) / (pts.length + 1), easing: "ease-in-out" }));
      kf.push({ translate: "0 0", offset: 1 });
      anim(dark, kf, 0, dur, { ease: "linear" });
      anim(dark, [{ scale: 0.95 }, { scale: 4.6 }], c.R - 0.1, 1.2, { ease: "inOut" });
      anim(dark, [{ opacity: 1 }, { opacity: 0 }], c.R + 0.8, 0.4, { ease: "linear", fill: "forwards" });
      anim(art, [{ scale: 1 }, { scale: 1.06 }, { scale: 1 }], c.R + 0.3, 0.8, { ease: "spring" });
      c.drum = true;
    },
    "sound-clue"(c) {
      const IN = c.IN;
      const ear = h("div", "", c.inner);
      ear.style.position = "absolute";
      const es = IN * 0.44;
      place(ear, IN * 0.28 - es / 2 + IN * 0.08, IN * 0.5 - es / 2, es, es);
      ear.innerHTML = `<svg viewBox="0 0 100 100" style="width:100%;height:100%"><path d="M38 90c-6-6-6-14-2-22 6-12 18-16 18-30 0-14-8-24-22-24-18 0-28 14-28 32 0 12 4 20 8 26" transform="translate(18 2)" fill="#ffd9b8" stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><path d="M42 36c0-10 8-14 14-10 8 4 6 16-2 22-6 5-8 12-4 18" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/></svg>`;
      for (let i = 0; i < 3; i++) {
        const w = h("div", "k-wave", c.inner);
        const ws = IN * (0.3 + i * 0.16);
        place(w, IN * 0.55 + i * IN * 0.02 - ws / 2, IN * 0.5 - ws / 2, ws, ws);
        w.style.transformOrigin = "50% 50%";
        w.style.rotate = "180deg";
        w.style.borderColor = `${css(ACC)} transparent transparent transparent`;
        w.style.borderWidth = "16px";
        w.style.borderTopColor = css(ACC);
        // arcs on the left of the ear: sound travels toward it
        loop(w, [{ opacity: 0.15, scale: 1.12 }, { opacity: 0.95, scale: 0.92 }], i * 0.3, 1.5, { direction: "alternate", ease: "inOut" });
        fadeOut(w, c.R - 0.1, 0.3);
      }
      ["♪", "♫"].forEach((n, i) => {
        const nt = h("div", "k-note", c.inner, n);
        place(nt, IN * (0.66 + i * 0.14), IN * (0.18 + i * 0.4));
        loop(nt, [{ translate: "0 0", rotate: "-8deg" }, { translate: `0 -26px`, rotate: "8deg" }], 0, 1.7 + i * 0.4, { direction: "alternate" });
        fadeOut(nt, c.R - 0.1, 0.3);
      });
      loop(ear, [{ rotate: "-3deg" }, { rotate: "3deg" }], 0, 1.4, { direction: "alternate" });
      fadeOut(ear, c.R - 0.1, 0.35);
      const art = mkArt(c.inner, c.it);
      anim(art, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], c.R, 0.85, { ease: "spring" });
    },
    "half-hidden"(c) {
      const IN = c.IN;
      const art = mkArt(c.inner, c.it);
      const lift = IN * 0.07;
      art.style.zIndex = 1;
      anim(art, [{ translate: `0 ${lift}px` }, { translate: `0 ${lift}px` }], 0, 0.01);
      loop(K.$("svg", art), [{ translate: `${-IN * 0.035}px 0`, rotate: "-2deg" }, { translate: `${IN * 0.035}px 0`, rotate: "2deg" }], 0, 2.4, { direction: "alternate" });
      const wall = hashN(c.key) % 2 === 1;
      const cover = h("div", "", c.inner);
      cover.style.cssText = "position:absolute;inset:0;z-index:3";
      const top = IN * 0.58;
      if (wall) {
        const wl = h("div", "k-wall", cover);
        place(wl, 0, top, IN, IN - top);
      } else {
        const bush = h("div", "k-bush", cover);
        place(bush, null, top, null, IN - top);
        const fill = h("div", "k-bush-fill", bush);
        place(fill, null, null, null, IN - top - IN * 0.07);
        const cs = IN * 0.26;
        for (let i = 0; i < 6; i++) {
          const b = h("i", "", bush);
          place(b, (i * (IN * 1.08 - cs)) / 5 - IN * 0.02, -cs * 0.45 + (i % 2 ? IN * 0.02 : 0), cs, cs);
        }
        loop(bush, [{ rotate: "-0.8deg" }, { rotate: "0.8deg" }], 0, 1.6, { direction: "alternate" });
      }
      anim(cover, [{ translate: "0 0" }, { translate: `0 ${IN * 0.55}px` }], c.R - 0.05, 1.0, { ease: "inOut" });
      anim(art, [{ translate: `0 ${lift}px`, scale: 1 }, { translate: `0 ${-IN * 0.04}px`, scale: 1.05, offset: 0.6 }, { translate: "0 0", scale: 1 }], c.R - 0.05, 1.1, { ease: "springSoft" });
    },
  };

  /* ================= beat: reveal ================= */
  function buildReveal(sc, s, i, blk) {
    const it = ITEMS[s.visual.item] || {};
    const style = REV[s.visual.reveal] ? s.visual.reveal : it.reveal && REV[it.reveal] ? it.reveal : "silhouette";
    const ls = linesOf(`sec-${i}`, [s.title, ...s.lines]);
    const clue = nth(ls, "clue"), ask = nth(ls, "ask"), rev = nth(ls, "reveal"), say = nth(ls, "say"), fact = nth(ls, "fact"), joke = nth(ls, "joke");
    const names = ls.filter((l) => l.cue === "name");
    const R = rev ? rev.s - 0.06 : ask ? ask.e + 2.8 : blk.start + 4;
    const wordT = rev ? (rev.em ? rev.em.s : rev.s + 0.4) : R + 0.4;
    chrome(sc, s.label, i, blk.start, blk.end);

    const S = LY.art.S;
    const IN = S - 16;
    const panel = h("div", "k-panel", sc);
    place(panel, LY.art.cx - S / 2, LY.art.cy - S / 2, S, S);
    const inner = h("div", "k-in", panel);
    popIn(panel, blk.start - 0.1, 0.6, 0.85);
    const c = { inner, IN, it, R, key: it.key || word(it), t0: blk.start };
    const target = REV[style](c) || null;
    const picEl = K.$(".k-art", inner);

    // "?" card where the word will be
    const q = h("div", "k-q", sc, "<span>?</span>");
    placeBox(q, LY.word);
    popIn(q, blk.start + 0.3, 0.6, 0.6);
    loop(K.$("span", q), [{ rotate: "-6deg" }, { rotate: "6deg" }], blk.start, 1.8, { direction: "alternate" });
    fadeOut(q, wordT - 0.05, 0.25);
    const card = mkWordCard(sc, it);
    popIn(card, wordT, 0.6, 0.55);

    // owl: points at the clue, thinks through the wait, cheers at the reveal
    owlTo(blk.start - 0.45, 0.9, LY.owl);
    if (clue) owl.point(clue.s + 0.3, V ? 0 : -1, V ? -1 : 0, Math.min(1.6, clue.e - clue.s));
    if (ask) {
      const t = ask.s + 0.2;
      owl.react(t, "think", { hold: Math.max(1.5, R - 0.15 - t) });
      mkCountdown(sc, ask.e, R);
    }
    if (c.drum && R - 2.45 > (ask ? ask.e : blk.start)) cue(R - 2.4, "drumroll", 0.8);
    owl.react(R + 0.05, "cheer");
    sparkleBurst(sc, LY.art.cx, LY.art.cy, R + 0.15, 22, V ? 330 : 280);
    // the picture and card bounce on the spoken word
    names.forEach((n, k) => {
      pulse(card, n.s, 1.07);
      if (picEl && k === 0) anim(picEl, [{ translate: "0 0" }, { translate: `0 ${-IN * 0.04}px` }, { translate: "0 0" }], n.s, 0.5, { ease: "spring" });
    });
    if (rev) pulse(card, wordT + 0.05, 1.06);
    if (say) {
      owl.wiggle(say.s + 0.2);
      pulse(card, say.s + (say.em ? say.em.s - say.s : 0.5), 1.07);
      mkPrompt(sc, say.s + 0.05, fact ? fact.s - 0.1 : joke ? joke.s - 0.1 : null);
    }
    if (fact) mkCaption(sc, fact.text, fact.s, joke ? joke.s - 0.15 : null);
    if (joke) jokeBeat(sc, joke);
    // gentle life after the reveal
    if (picEl) bob(picEl, R + 1.8, 2.6, IN * 0.012);
    return target;
  }

  /* ================= beat: word (first-words and ABC words) ================= */
  function buildWord(sc, s, i, blk) {
    const it = ITEMS[s.visual.item] || {};
    const hl = s.visual.highlight || it.highlight || null;
    const ls = linesOf(`sec-${i}`, [s.title, ...s.lines]);
    const first = ls[0];
    const names = ls.filter((l) => l.cue === "name");
    const col = nth(ls, "color"), snd = nth(ls, "sound"), say = nth(ls, "say"), joke = nth(ls, "joke");
    chrome(sc, s.label, i, blk.start, blk.end);
    const S = LY.art.S;
    const IN = S - 16;
    const panel = h("div", "k-panel", sc);
    place(panel, LY.art.cx - S / 2, LY.art.cy - S / 2, S, S);
    const inner = h("div", "k-in", panel);
    popIn(panel, blk.start - 0.1, 0.6, 0.85);
    const art = mkArt(inner, it);
    const tIn = blk.start + 0.15;
    anim(art, [{ opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1.08, offset: 0.6 }, { opacity: 1, scale: 1 }], tIn, 0.8, { ease: "spring" });
    cue(tIn + 0.1, "pop", 0.8);
    bob(art, tIn + 1.2, 2.4, IN * 0.012);
    const card = mkWordCard(sc, it, hl);
    const wT = names[0] ? names[0].s - 0.05 : first ? first.s + 0.3 : blk.start + 1.2;
    popIn(card, wT, 0.6, 0.55);
    owlTo(blk.start - 0.45, 0.9, LY.owl);
    if (first) owl.react(first.s + 0.1, "ooh");
    names.forEach((n, k) => {
      pulse(card, n.s, 1.07);
      anim(art, [{ translate: "0 0" }, { translate: `0 ${-IN * 0.05}px` }, { translate: "0 0" }], n.s, 0.5, { ease: "spring" });
    });
    if (col) {
      const cw = mkColors(sc, it, col.s);
      if (cw && joke) fadeOut(cw, joke.s - 0.2, 0.3);
    }
    if (snd) {
      const letter = KD.letter;
      let txt;
      if (letter && SERIES === "abc") txt = `${letter.sound || letter.lower || ""} ${letter.sound || letter.lower || ""}`.trim();
      else txt = it.sound ? it.sound + "!" : "";
      if (txt) {
        mkSoundBubble(sc, txt, snd.s + 0.1, say ? say.s - 0.05 : null);
        anim(art, [{ rotate: "0deg" }, { rotate: "-5deg" }, { rotate: "5deg" }, { rotate: "-3deg" }, { rotate: "0deg" }], snd.s + 0.2, 1.0, { ease: "inOut" });
        cue(snd.s + 0.1, "pop", 0.4);
      }
    }
    if (say) {
      owl.wiggle(say.s + 0.2);
      mkPrompt(sc, say.s + 0.05, joke ? joke.s - 0.1 : null);
    }
    if (joke) jokeBeat(sc, joke);
  }

  /* ================= beat: letter (ABC) ================= */
  // single-stroke glyphs in a 200×260 box: baseline 230, capital top 30, x-height top 100
  const GLYPH = {
    A: "M30 230 L100 30 L170 230 M58 160 L142 160",
    B: "M50 30 L50 230 M50 30 L100 30 C155 30 155 125 100 125 L50 125 M100 125 C172 125 172 230 100 230 L50 230",
    C: "M165 78 C148 30 60 28 50 120 C44 205 120 250 168 190",
    D: "M45 30 L45 230 M45 30 L90 30 C185 30 185 230 90 230 L45 230",
    E: "M160 30 L55 30 L55 230 L160 230 M55 130 L140 130",
    F: "M160 30 L55 30 L55 230 M55 130 L140 130",
    a: "M135 165 C135 105 55 105 55 165 C55 225 135 225 135 165 M135 118 L135 230",
    b: "M55 30 L55 230 M55 165 C55 100 142 100 146 165 C150 232 60 236 55 165",
    c: "M140 125 C110 90 55 110 55 165 C55 225 110 240 140 205",
    d: "M145 30 L145 230 M145 165 C145 100 60 100 55 165 C50 232 140 236 145 165",
    e: "M55 165 L145 165 C145 100 60 92 55 165 C55 235 125 245 145 205",
    f: "M135 48 C100 18 80 45 80 92 L80 230 M48 108 L125 108",
  };
  function mkLetterCard(sc, ch, cx, cy, w, hh, tag) {
    const card = h("div", "k-lcard", sc);
    place(card, cx - w / 2, cy - hh / 2, w, hh);
    const d = GLYPH[ch];
    const sw = 30;
    const o = { card, trace: null, solid: null, pale: null, ghost: null, wipe: null, ch };
    if (d) {
      const svg = h("div", "", card, `<svg viewBox="0 0 200 260" preserveAspectRatio="xMidYMid meet"><path class="g-pale" d="${d}" pathLength="1" fill="none" stroke="${css(mix(ACC, [255, 255, 255], 0.78))}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/><path class="g-solid" d="${d}" pathLength="1" fill="none" stroke="${css(ACC)}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/><path class="g-trace" d="${d}" pathLength="1" fill="none" stroke="${INK}" stroke-width="${sw * 0.42}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 1" stroke-dashoffset="1"/><circle class="g-pen" r="${sw * 0.62}" fill="#ffd23f" stroke="${INK}" stroke-width="5" cx="-50" cy="-50"/></svg>`);
      o.svgWrap = svg;
      o.solid = K.$(".g-solid", svg);
      o.pale = K.$(".g-pale", svg);
      o.trace = K.$(".g-trace", svg);
      o.pen = K.$(".g-pen", svg);
      o.len = o.trace.getTotalLength();
      o.pale.style.opacity = "0";
    } else {
      // no stroke path for this letter: the letter itself, wiped with ink from left to right
      const g1 = h("div", "k-gtxt", card, esc(ch));
      g1.style.color = css(ACC);
      const g2 = h("div", "k-gclip", card, `<div class="k-gtxt" style="color:${INK}">${esc(ch)}</div>`);
      o.solid = g1;
      o.wipe = g2;
      g2.style.clipPath = "inset(0 100% 0 0)";
      if (!V) g1.style.fontSize = g2.firstChild.style.fontSize = "480px";
    }
    return o;
  }
  function buildLetter(sc, s, i, blk) {
    const L = KD.letter || { upper: "A", lower: "a", sound: "a" };
    const ls = linesOf(`sec-${i}`, [s.title, ...s.lines]);
    const title = ls[0];
    const sounds = ls.filter((l) => l.cue === "sound");
    const tr = nth(ls, "trace");
    chrome(sc, s.label, i, blk.start, blk.end);
    const cw = V ? 400 : 440, chh = V ? 600 : 620;
    const cy = V ? 640 : 545;
    const cxU = V ? 328 : 500, cxL = V ? 752 : 1030;
    const up = mkLetterCard(sc, L.upper, cxU, cy, cw, chh);
    const lo = mkLetterCard(sc, L.lower, cxL, cy, cw, chh);
    const tIn = title ? title.s - 0.3 : blk.start + 0.5;
    popIn(up.card, tIn, 0.7, 0.4);
    popIn(lo.card, tIn + 0.4, 0.7, 0.4);
    cue(tIn + 0.05, "pop", 0.7);
    cue(tIn + 0.45, "pop", 0.55);
    const ownerPos = V ? { cx: 540, cy: 1500, size: LY.owl.size } : { cx: 1590, cy: 800, size: LY.owl.size };
    owlTo(blk.start - 0.45, 0.9, ownerPos);
    if (title) owl.react(title.s + 0.1, "ooh");
    // the sound bubble
    const bubC = V ? { x: 540, y: 1130 } : { x: 1590, y: 450 };
    sounds.forEach((sl, k) => {
      const b = h("div", "k-bubble", sc);
      const reps = 3;
      for (let r = 0; r < reps; r++) {
        const sp = h("span", "", b, esc(L.sound || L.lower));
        popIn(sp, sl.s + 0.25 + (r * Math.max(0.3, sl.e - sl.s - 0.5)) / reps, 0.4, 0.3);
      }
      b.style.fontSize = (V ? 110 : 96) + "px";
      b.style.position = "absolute";
      b.style.left = bubC.x + "px";
      b.style.top = bubC.y + "px";
      b.style.translate = "-50% -50%";
      popIn(b, sl.s, 0.45, 0.6);
      fadeOut(b, sl.e + 0.5, 0.3);
      cue(sl.s + 0.1, "pop", 0.35);
      pulse(up.card, sl.s + 0.3, 1.04, 0.5);
      pulse(lo.card, sl.s + 0.5, 1.04, 0.5);
    });
    // trace: the letters dim to a pale guide and the ink draws over them, upper case first
    if (tr) {
      const avail = Math.max(1.6, blk.end - 0.8 - (tr.s + 0.5));
      const each = clamp(avail / 2 - 0.15, 1.1, 2.3);
      const run = (o, t0) => {
        if (o.trace) {
          anim(o.pale, [{ opacity: 0 }, { opacity: 1 }], t0 - 0.35, 0.35, { ease: "inOut", fill: "forwards" });
          anim(o.solid, [{ opacity: 1 }, { opacity: 0 }], t0 - 0.35, 0.35, { ease: "inOut", fill: "forwards" });
          anim(o.trace, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], t0, each, { ease: "inOut", fill: "forwards" });
          // the pen follows the stroke (a pure function of time)
          hook((t) => {
            const p = clamp((t - t0) / each, 0, 1);
            const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
            const on = t >= t0 - 0.05 && t < t0 + each + 0.5;
            if (!on) return void (o.pen.style.opacity = "0");
            const pt = o.trace.getPointAtLength(o.len * e);
            o.pen.setAttribute("cx", pt.x.toFixed(1));
            o.pen.setAttribute("cy", pt.y.toFixed(1));
            o.pen.style.opacity = t > t0 + each ? String(clamp(1 - (t - t0 - each) / 0.5, 0, 1)) : "1";
          });
        } else {
          anim(o.solid, [{ opacity: 1 }, { opacity: 0.22 }], t0 - 0.35, 0.35, { ease: "inOut", fill: "forwards" });
          anim(o.wipe, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], t0, each, { ease: "inOut", fill: "forwards" });
        }
        cue(t0, "trace", 0.9);
      };
      run(up, tr.s + 0.55);
      run(lo, tr.s + 0.55 + each + 0.25);
      owl.react(tr.s + 0.5 + each * 2 + 0.3, "clap", { n: 3 });
    }
  }

  /* ================= beat: story ================= */
  function buildStory(sc, s, i, blk) {
    const idxs = (s.visual.items || []).filter((k) => ITEMS[k]);
    const its = idxs.map((k) => ITEMS[k]);
    const ls = linesOf(`sec-${i}`, [s.title, ...s.lines]);
    chrome(sc, s.label, i, blk.start, blk.end);
    const pw = V ? 864 : 1536, ph = V ? 640 : 520;
    const px = V ? 108 : 192, py = V ? 300 : 200;
    const panel = h("div", "k-story", sc);
    place(panel, px, py, pw, ph);
    popIn(panel, blk.start - 0.1, 0.6, 0.9);
    const n = Math.max(1, its.length);
    const isz = Math.min(V ? 270 : 360, (pw - 40) / n - 20);
    const els = its.map((it, k) => {
      const e = h("div", "k-sitem", panel);
      const cx = ((k + 0.5) * pw) / n;
      place(e, cx - isz / 2, ph * 0.84 - isz, isz, isz);
      e.innerHTML = svgOf(it);
      return { el: e, it, shown: false, t0: null, k };
    });
    // which item does each story line talk about (by the word)
    const caps = ls;
    const capBox = V ? { x: 108, y: 1010, w: 864, h: 300 } : { x: 192, y: 770, w: 1290, h: 180 };
    const lineHost = h("div", "", sc);
    lineHost.style.cssText = "position:absolute;inset:0";
    caps.forEach((l, li) => {
      const cap = h("div", "k-scap", lineHost);
      placeBox(cap, capBox);
      const sp = h("span", "", cap);
      const spans = l.tokens.map((tk, ti) => {
        const e = h("span", "", sp);
        e.textContent = tk.w;
        if (ti < l.tokens.length - 1) sp.appendChild(document.createTextNode(" "));
        return e;
      });
      fitText(sp, V ? 64 : 58, 30, capBox.w, capBox.h);
      anim(cap, [{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], l.s - 0.15, 0.4, { ease: "outSoft" });
      const nxt = caps[li + 1];
      anim(cap, [{ opacity: 1 }, { opacity: 0 }], (nxt ? nxt.s : blk.end) - 0.25, 0.25, { ease: "inOut", fill: "forwards" });
      const mentions = l.tokens.map((tk) => {
        const nt = norm(tk.w);
        const hit = els.find((e) => nt && norm(word(e.it)) && (nt === norm(word(e.it)) || (HI && nt.includes(norm(word(e.it)))) || nt === norm(word(e.it)) + "s"));
        return hit || null;
      });
      hook((t) => {
        spans.forEach((e, k) => {
          const tk = l.tokens[k];
          const on = t >= tk.s - 0.02;
          e.style.color = mentions[k] && on ? css(ACC) : on ? INK : "rgba(43,35,64,0.38)";
        });
      });
      // each mentioned item arrives (slides + hops in) the first time, then hops when named
      mentions.forEach((m, k) => {
        if (!m) return;
        const tk = l.tokens[k];
        if (!m.shown) {
          m.shown = true;
          m.t0 = tk.s - 0.5;
          anim(m.el, [{ opacity: 0, translate: `${m.k % 2 ? 200 : -200}px -40px`, scale: 0.7 }, { opacity: 1, translate: "0 0", scale: 1 }], tk.s - 0.5, 0.8, { ease: "springSoft" });
        }
        anim(m.el, [{ translate: "0 0" }, { translate: `0 ${-isz * 0.14}px` }, { translate: "0 0" }], tk.s, 0.55, { ease: "spring" });
      });
    });
    // any item the story never names comes in with the last line
    els.forEach((m) => {
      if (m.shown) return;
      const l = caps[caps.length - 1];
      anim(m.el, [{ opacity: 0, translate: "0 -80px", scale: 0.7 }, { opacity: 1, translate: "0 0", scale: 1 }], l.s, 0.7, { ease: "springSoft" });
      m.shown = true;
    });
    const op = V ? { cx: 540, cy: 1590, size: LY.owl.size } : { cx: 1630, cy: 850, size: 200 };
    owlTo(blk.start - 0.45, 0.9, op);
    ls.forEach((l, k) => {
      if (k === 0 || k === ls.length - 1) return;
    });
    owl.react(ls[0] ? ls[0].s + 0.2 : blk.start + 1, "ooh");
    const last = ls[ls.length - 1];
    if (last) {
      owl.react(last.e + 0.1, "giggle");
      sparkleBurst(sc, px + pw / 2, py + ph * 0.4, last.e + 0.15, 16, 240);
    }
  }

  /* ================= hook ================= */
  function buildHook(sc, blk) {
    const ls = linesOf("hook", B.hook || []);
    const chan = h("div", "k-chip", sc, `<i></i>${esc(CHANNEL)}`);
    place(chan, LY.chip.x, LY.chip.y);
    popIn(chan, 0.3, 0.6, 0.8);
    const L = KD.letter;
    const big = L ? `${L.upper} ${L.lower}` : KD.themeLabel || word(ITEMS[0]) || "";
    const hc = V ? { x: 108, y: 1010, w: 864, h: 330 } : { x: 960, y: 330, w: 768, h: 340 };
    const card = h("div", "k-hcard", sc, `<small>${esc(SERIES_TAG)}</small><span>${esc(big)}</span>`);
    placeBox(card, hc);
    const sp = K.$("span", card);
    fitJobs.push(() => {
      sp.style.fontSize = (V ? 190 : 170) + "px";
      const w = sp.scrollWidth;
      if (w > hc.w - 60) sp.style.fontSize = Math.floor(((V ? 190 : 170) * (hc.w - 60)) / w - 2) + "px";
    });
    popIn(card, 0.7, 0.7, 0.7);
    pulse(card, ls[1] ? ls[1].s + 0.1 : 2.4, 1.05);
    // teaser row: the first pictures (silhouettes in a guessing game, real pictures otherwise)
    const showN = Math.min(V ? 3 : 4, ITEMS.length);
    const msz = V ? 250 : 168;
    const gap = V ? 40 : 24;
    const rowW = showN * msz + (showN - 1) * gap;
    const rx = V ? 540 - rowW / 2 : 960 + (768 - rowW) / 2;
    const ry = V ? 1400 : 710;
    for (let k = 0; k < showN; k++) {
      const m = h("div", "k-mini", sc, svgOf(ITEMS[k]));
      place(m, rx + k * (msz + gap), ry, msz, msz);
      if (SERIES === "what-is-this") K.$("svg", m).style.filter = "brightness(0) opacity(0.8)";
      popIn(m, 1.3 + k * 0.25, 0.55, 0.4);
      bob(m, 2.5 + k * 0.3, 2.2, 7);
    }
    // the owlet
    const hp = V ? { cx: 540, cy: 600, size: LY.owl.size } : { cx: 540, cy: 560, size: LY.owl.size };
    const hs = V ? 2.0 : 1.75;
    owl.assemble(0.1);
    owlAt = `${hp.cx}|${hp.cy}|${hs}`;
    owl.place(0, 0.001, hp.cx, hp.cy, hs);
    const tag = h("div", "k-tag", sc, esc(KD.mascot || ""));
    const tw = 280, th = 74;
    place(tag, hp.cx - tw / 2, hp.cy + (LY.owl.size * hs) / 2 + 12, tw, th);
    popIn(tag, 1.0, 0.5, 0.5);
    if (ls[0]) owl.react(ls[0].s + 0.1, "wave", { hold: Math.min(2.2, ls[0].e - ls[0].s + 0.8) });
    if (ls[1]) owl.hop(ls[1].s + 0.1);
    if (ls[2]) owl.react(ls[2].s + 0.1, "giggle");
    cue(0.75, "chime", 0.5);
  }

  /* ================= outro ================= */
  function gridRects(n, box, gapPx, maxS) {
    let best = null;
    for (let c = 1; c <= n; c++) {
      const r = Math.ceil(n / c);
      const s = Math.min((box.w - (c - 1) * gapPx) / c, (box.h - (r - 1) * gapPx) / r, maxS);
      if (!best || s > best.s) best = { c, r, s };
    }
    const out = [];
    const totalW = best.c * best.s + (best.c - 1) * gapPx;
    const totalH = best.r * best.s + (best.r - 1) * gapPx;
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / best.c);
      const inRow = row === best.r - 1 ? n - row * best.c : best.c;
      const rowW = inRow * best.s + (inRow - 1) * gapPx;
      const col = i - row * best.c;
      out.push({ x: box.x + (box.w - rowW) / 2 + col * (best.s + gapPx), y: box.y + (box.h - totalH) / 2 + row * (best.s + gapPx), s: best.s });
    }
    return out;
  }
  function buildOutro(sc, blk) {
    const ls = linesOf("outro", B.outro || []);
    const recap = nth(ls, "recap"), joke = nth(ls, "joke"), fav = nth(ls, "favourite"), next = nth(ls, "next"), bye = nth(ls, "bye");
    const chan = h("div", "k-chip", sc, `<i></i>${esc(CHANNEL)}`);
    place(chan, LY.chip.x, LY.chip.y);
    popIn(chan, blk.start - 0.1, 0.5, 0.8);
    // grid of every picture
    const box = V ? { x: 108, y: 300, w: 864, h: 1120 } : { x: 192, y: 190, w: 1536, h: 500 };
    const rects = gridRects(ITEMS.length, box, 30, V ? 300 : 340);
    const gridT = recap ? recap.s - 0.1 : blk.start + 0.8;
    const celeb = next || bye;
    const gridOut = celeb ? celeb.s - 0.35 : blk.end;
    const grid = h("div", "", sc);
    grid.style.cssText = "position:absolute;inset:0";
    const cards = rects.map((r, k) => {
      const it = ITEMS[k];
      const g = h("div", "k-gcard", grid, `<div class="k-gart">${svgOf(it)}</div><b>${esc(word(it))}</b>`);
      place(g, r.x, r.y, r.s, r.s);
      const lab = K.$("b", g);
      lab.style.fontSize = Math.max(22, Math.min(36, r.s * 0.13)) + "px";
      popIn(g, gridT + 0.12 * k, 0.55, 0.4);
      return g;
    });
    anim(grid, [{ opacity: 1 }, { opacity: 0 }], gridOut, 0.4, { ease: "inOut", fill: "forwards" });
    owlTo(blk.start - 0.45, 0.9, LY.owl);
    if (recap) {
      owl.react(recap.s + 0.2, "clap", { n: 3 });
      cue(gridT + 0.1, "pop", 0.4);
    }
    if (joke) jokeBeat(sc, joke, { yay: true });
    if (fav) {
      owl.react(fav.s + 0.15, "think", { hold: Math.max(1.4, fav.pause + fav.e - fav.s - 0.1) });
      // a gentle ripple of bounces across the pictures while the child chooses
      const per = 0.32;
      const nPulse = Math.min(cards.length, Math.max(3, Math.floor((fav.pause + 0.6) / per)));
      for (let k = 0; k < nPulse; k++) pulse(cards[k % cards.length], fav.e - 0.3 + k * per, 1.07, 0.5);
    }
    // goodbye: the owl in the middle, confetti, "see you next time" and "bye bye"
    const cp = V ? { cx: 540, cy: 920, size: LY.owl.size } : { cx: 960, cy: 615, size: LY.owl.size };
    const cs = V ? 1.5 : 1.4;
    const endWrap = h("div", "", sc);
    endWrap.style.cssText = "position:absolute;inset:0";
    if (celeb) {
      owlTo(celeb.s - 0.45, 1.0, cp, cs);
      const nextText = typeof KD.next === "string" && KD.next ? KD.next : "";
      if (next) {
        const ec = h("div", "k-endcard", endWrap, esc(nextText ? `${TXT.next}` : TXT.next));
        const box2 = V ? { x: 108, y: 250, w: 864, h: 220 } : { x: 420, y: 192, w: 1080, h: 200 };
        placeBox(ec, box2);
        if (nextText) {
          ec.innerHTML = `<span style="display:flex;flex-direction:column;align-items:center;line-height:1.1"><small style="font:800 ${V ? 40 : 38}px var(--kf);color:var(--acc-ink)">${esc(TXT.next)}</small><span>${esc(nextText)}</span></span>`;
          const inn = K.$("span span", ec);
          fitJobs.push(() => {
            inn.style.fontSize = (V ? 84 : 84) + "px";
            const w = inn.scrollWidth;
            if (w > box2.w - 60) inn.style.fontSize = Math.floor((84 * (box2.w - 60)) / w - 2) + "px";
          });
        } else fitLine(ec, V ? 90 : 100, 40, box2.w - 60);
        popIn(ec, next.s + 0.1, 0.6, 0.6);
        owl.react(next.s + 0.15, "wave", { hold: Math.min(2.4, next.e - next.s + 0.6) });
        cue(next.s + 0.05, "chime", 0.45);
        sparkleBurst(sc, cp.cx - 330, cp.cy - 120, next.s + 0.5, 18, 260);
      }
      if (bye) {
        const bc = h("div", "k-endcard", endWrap, esc(TXT.bye));
        const box3 = V ? { x: 108, y: 1320, w: 864, h: 200 } : { x: 560, y: 838, w: 800, h: 132 };
        placeBox(bc, box3);
        fitLine(bc, V ? 120 : 92, 40, box3.w - 60);
        popIn(bc, bye.s + 0.05, 0.6, 0.6);
        if (next) fadeOut(K.$(".k-endcard", endWrap), bye.s - 0.2, 0.3);
        owl.react(bye.s + 0.1, "wave", { hold: Math.min(2.6, bye.e - bye.s + 0.8) });
        sparkleBurst(sc, cp.cx - (V ? 300 : 360), cp.cy - 80, bye.s + 0.35, 24, 300);
        sparkleBurst(sc, cp.cx + (V ? 300 : 360), cp.cy - 80, bye.s + 0.7, 24, 300);
        cue(bye.s + 0.35, "cheer", 0.8);
        owl.dance(bye.e + 0.5, 1.5);
        sparkleBurst(sc, cp.cx, cp.cy - 200, Math.min(TOTAL - 1.2, bye.e + 0.9), 30, 360);
      }
    }
  }

  /* ================= assemble the timeline ================= */
  const hookBlk = T("hook");
  const hookSc = mkScene(0, hookBlk.end, { first: true });
  buildHook(hookSc, hookBlk);
  B.sections.forEach((s, i) => {
    const blk = T(`sec-${i}`);
    const sc = mkScene(blk.start, blk.end);
    if (s.kind === "reveal") buildReveal(sc, s, i, blk);
    else if (s.kind === "letter") buildLetter(sc, s, i, blk);
    else if (s.kind === "story") buildStory(sc, s, i, blk);
    else buildWord(sc, s, i, blk);
  });
  const outBlk = T("outro");
  buildOutro(mkScene(outBlk.start, outBlk.end, { last: true }), outBlk);

  // the pup shows only during its beats
  void pupWins; // (no second character any more)

  await K.ready();
  fitJobs.forEach((f) => f());
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
