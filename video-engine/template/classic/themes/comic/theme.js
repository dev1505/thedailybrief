/* Comic: a pop-art comic book. Splash-page cold open, page-curl turns between chapters, speech-bubble narration,
   trading cards, starburst stats, a KA-BOOM twist page, and a vertical comic strip for Shorts / Reels (K.VERTICAL). */
(async function () {
  const { anim, set, loop, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, LINES, IMG, h, esc, icon, tr, tokens, image, kenBurns, W, H } = K;
  const total = K.total;
  const stage = K.$("#stage");
  document.body.classList.add("cx");
  const INK = "#15110e";
  const YEL = "#ffd23f";
  const CYA = "#2bb8e8";
  const ACC = K.ACCENT;
  const px = (v) => `${Math.round(v)}px`;
  const ISSUE = (() => {
    const d = new Date(B.date);
    if (!isNaN(d)) return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
    return 100 + (K.hash(B.topic) % 800);
  })();

  /* anims on shared elements (mascot, shaking book, narrator box) must be created in time order */
  const QU = [];
  const Q = (t, fn) => QU.push({ t, fn, k: QU.length });
  const flush = () => QU.sort((a, b) => a.t - b.t || a.k - b.k).forEach((x) => x.fn());
  const fits = [];

  /* ================= helpers ================= */
  function bx(parent, cls, x, y, w, hh, html) {
    const e = h("div", cls, parent, html);
    e.style.position = "absolute";
    e.style.left = px(x);
    e.style.top = px(y);
    if (w != null) e.style.width = px(w);
    if (hh != null) e.style.height = px(hh);
    return e;
  }
  const pick = (...a) => a.find((s) => s && IMG[s]) || null;
  const POOL = ["story", "topic", ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => `gallery-${k}`), "trends", "driver-0", "driver-1", "driver-2", "hq", "portrait", "market", ...[0, 1, 2, 3, 4, 5].map((k) => `person-${k}`), "logo"].filter((s) => IMG[s]);
  const poolAt = (k) => (POOL.length ? POOL[((k % POOL.length) + POOL.length) % POOL.length] : null);
  function fitAR(slot, maxW, maxH) {
    const ar = K.imageAR(slot);
    let w = maxW;
    let hh = w / ar;
    if (hh > maxH) ((hh = maxH), (w = hh * ar));
    return { w, h: hh };
  }
  /** fit text inside a fixed-size box by measuring the glyphs (K.fit can't see past a box's own size) */
  function fitT(el, o) {
    const g = document.createRange();
    const ok = () => {
      g.selectNodeContents(el);
      const b = g.getBoundingClientRect();
      return b.width <= o.maxW + 1 && b.height <= o.maxH + 1 && el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1;
    };
    let lo = o.min;
    let hi = o.max;
    el.style.fontSize = hi + "px";
    if (ok()) return hi;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      el.style.fontSize = mid + "px";
      if (ok()) lo = mid;
      else hi = mid;
    }
    el.style.fontSize = lo.toFixed(1) + "px";
    return lo;
  }
  function frame(parent, slot, x, y, w, hh, o = {}) {
    const f = bx(parent, "cx-frame " + (o.cls || ""), x, y, w, hh);
    const img = image(slot, f, "cx-im", { credit: o.credit ?? false });
    return { el: f, img, slot };
  }
  function burstSVG(seed, fill, o = {}) {
    const n = o.n ?? 14;
    const inner = o.inner ?? 0.74;
    const r = rand(K.hash(String(seed)));
    const pts = [];
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2 + (r() - 0.5) * 0.1;
      const rr = i % 2 === 0 ? 1 - r() * 0.07 : inner + (r() - 0.5) * 0.09;
      pts.push(`${(50 + Math.cos(a) * rr * 50).toFixed(2)},${(50 + Math.sin(a) * rr * 50).toFixed(2)}`);
    }
    const P = pts.join(" ");
    const sh = o.shadow === false ? "" : `<polygon points="${P}" fill="${INK}" transform="translate(1.6 2)"/>`;
    return `<svg viewBox="-3 -3 106 106" preserveAspectRatio="none">${sh}<polygon points="${P}" fill="${fill}" stroke="${o.stroke || INK}" stroke-width="${o.sw ?? 5}" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
  }
  const burstBox = (parent, x, y, w, hh, fill, seed, o = {}) => bx(parent, "cx-burst qa-skip see-through " + (o.cls || ""), x, y, w, hh, burstSVG(seed, fill, o));
  function sfx(parent, word, x, y, size, rot, fill) {
    const e = bx(parent, "cx-sfx qa-skip see-through", x, y);
    e.style.fontSize = px(size);
    e.style.setProperty("--f", fill || YEL);
    e.style.setProperty("--r", `${rot}deg`);
    e.textContent = word;
    return e;
  }
  function popSfx(e, t, hold = 0.9, sound = "pop") {
    anim(e, [{ opacity: 0, scale: 0.15 }, { opacity: 1, scale: 1.3, offset: 0.6 }, { opacity: 1, scale: 1 }], t, 0.32, { ease: "out" });
    anim(e, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.5 }], t + hold, 0.25, { fill: "forwards" });
    if (sound) cue(t, sound, 0.5);
  }
  function slam(el, t, o = {}) {
    const to = o.to || "0deg";
    anim(el, [{ opacity: 0, scale: o.from ?? 1.7, rotate: o.rot || "-7deg" }, { opacity: 1, scale: 1, rotate: to }], t, o.dur ?? 0.34, { ease: o.ease || "out" });
  }
  function pulse(el, t, s = 1.06) {
    anim(el, [{ scale: 1 }, { scale: s }, { scale: 1 }], t, 0.4, { ease: "inOut" });
  }
  function speed(parent, cx, cy, o = {}) {
    const S = o.size || 3400;
    const e = bx(parent, "cx-speed qa-skip see-through", cx - S / 2, cy - S / 2, S, S);
    if (o.color) e.style.setProperty("--sc", o.color);
    if (o.op != null) e.style.opacity = o.op;
    loop(e, [{ rotate: "0deg" }, { rotate: `${(o.dir || 1) * 7.5}deg` }], 0, o.period || 2.6, { ease: "linear" });
    return e;
  }
  function dots(parent, o = {}) {
    return K.particles(parent, { n: o.n ?? 16, colors: [ACC, YEL, CYA, INK], min: 6, max: 16, drift: 140, rise: 120, period: 8, seed: o.seed || "cxp", w: W, h: H });
  }
  function say(parent, line, cls) {
    const el = h("div", "cx-k " + (cls || ""), parent);
    const spans = tokens(el, line);
    const mark = h("div", "mark", el);
    return { el, spans, mark, line };
  }
  function sing(st) {
    st.boxes = K.wordBoxes(st.spans);
    K.karaoke(st.spans, st.boxes, st.mark, st.line, { dim: "var(--kdim)", ink: "var(--kink)", color: "var(--kem)" });
  }
  function cueTimes(s) {
    const m = {};
    s.lines.forEach((l) => {
      const L = LINES[l.id];
      if (l.cue && L && !(l.cue in m)) m[l.cue] = L.start;
    });
    return m;
  }
  /** split a long line into caption-sized chunks (vertical captions) */
  function chunks(line, maxC) {
    const out = [];
    let cur = [];
    let len = 0;
    line.tokens.forEach((tk, i) => {
      const L = tk.w.length + 1;
      const brk = i > 0 && /[.!?।:]$/.test(line.tokens[i - 1].w) && len > maxC * 0.4;
      if (cur.length && (len + L > maxC || brk)) ((out.push(cur), (cur = [])), (len = 0));
      cur.push(tk);
      len += L;
    });
    if (cur.length) out.push(cur);
    // never leave a lonely last word
    if (out.length > 1 && out[out.length - 1].length === 1 && out[out.length - 2].length > 2) out[out.length - 1].unshift(out[out.length - 2].pop());
    return out.map((tks) => ({ tokens: tks, start: tks[0].s, end: tks[tks.length - 1].e, id: line.id }));
  }
  const TAIL = {
    tb: `<svg viewBox="0 0 96 62"><path d="M14 0 L4 60 L70 0" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/></svg>`,
    tl: `<svg viewBox="0 0 70 70"><path d="M70 12 L0 44 L70 50" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/></svg>`,
  };
  function bubble(parent, line, o = {}) {
    const b = bx(parent, "cx-bub " + (o.cls || ""), o.x, 0, o.w);
    const head = o.head ? h("div", "cx-bhead", b, esc(o.head)) : null;
    const st = say(b, line, "cx-btx");
    if (o.tail !== false) {
      const tl = h("div", "cx-tail qa-skip see-through " + (o.tail || "tb"), b, TAIL[o.tail || "tb"]);
      if (o.cls === "imp") tl.querySelector("path").setAttribute("fill", CYA);
    }
    return { b, st, head, o, line };
  }
  function fitBubble(bb, maxH, min, max) {
    const o = bb.o;
    const pad = o.pad ?? 30;
    bb.b.style.padding = `${Math.round(pad * 0.75)}px ${pad}px`;
    const inW = o.w - 10 - 2 * pad;
    bb.st.el.style.width = px(inW);
    const headH = bb.head ? bb.head.offsetHeight + 12 : 0;
    K.fit(bb.st.el, { min, max, maxW: inW, maxH: maxH - 10 - 1.5 * pad - headH });
    const bh = bb.b.offsetHeight;
    bb.b.style.top = px(o.bottom != null ? o.bottom - bh : o.cy - bh / 2);
    return bh;
  }
  function popIn(el, t, o = {}) {
    anim(el, [{ opacity: 0, scale: o.from ?? 0.55, rotate: o.rot || "-4deg" }, { opacity: 1, scale: 1, rotate: o.to || "0deg" }], t, o.dur ?? 0.3, { ease: "spring" });
  }
  function popOut(el, t, o = {}) {
    anim(el, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: o.to ?? 0.85 }], t, o.dur ?? 0.14, { ease: "in", fill: "forwards" });
  }
  function punchStamp(parent, line, x, y, w, hh, seed) {
    const wrap = bx(parent, "cx-punch", x, y, w, hh);
    burstBox(wrap, 0, 0, w, hh, YEL, "pn" + seed, { n: 18, inner: 0.8 });
    const st = say(wrap, line, "cx-ptx");
    return { wrap, st, w, hh };
  }
  function fitPunch(p, min = 40, max = 110) {
    const iw = p.w * 0.6;
    p.st.el.style.width = px(iw);
    K.fit(p.st.el, { min, max, maxW: iw, maxH: p.hh * 0.48 });
    p.st.el.style.left = px((p.w - iw) / 2);
    p.st.el.style.top = px((p.hh - p.st.el.offsetHeight) / 2);
  }
  const REACTS = ["wow", "fire", "yay", "love"];
  const punchReact = (text, k) => (/ouch|oof|yikes|ugh|brutal|hurts/i.test(text) ? "oops" : REACTS[k % REACTS.length]);
  const SFX_WORDS = ["POW!", "BAM!", "WHAM!", "ZAP!", "KAPOW!", "BOOM!", "ZOOM!", "BANG!"];
  const sfxWord = (k) => SFX_WORDS[((k % SFX_WORDS.length) + SFX_WORDS.length) % SFX_WORDS.length];
  function shakeEl(el, t, amp = 16) {
    Q(t, () => anim(el, [{ translate: "0 0" }, { translate: `${amp}px ${-amp * 0.6}px` }, { translate: `${-amp * 0.8}px ${amp * 0.5}px` }, { translate: `${amp * 0.5}px ${amp * 0.4}px` }, { translate: "0 0" }], t, 0.36, { ease: "linear" }));
  }
  function flashAt(el, t, peak = 0.9) {
    anim(el, [{ opacity: 0 }, { opacity: peak, offset: 0.15 }, { opacity: 0 }], t, 0.45, { ease: "out" });
  }
  function hashPct(s, lo, hi) {
    return lo + (K.hash(s) % (hi - lo));
  }
  const numOf = (s) => {
    const m = String(s).replace(/,/g, "").match(/[\d.]+/);
    return m ? parseFloat(m[0]) : 0;
  };

  /* ================= kind visuals (shared by long + vertical) ================= */
  /** trading card: portrait photo, name, role, power bars; a card back until it is flipped */
  function tradingCard(parent, p, k, x, y, w, hh, o = {}) {
    const c = bx(parent, "cx-card", x, y, w, hh);
    const col = [ACC, YEL, CYA][k % 3];
    c.style.setProperty("--cc", col);
    const iw = w - 10;
    const ih = hh - 10;
    const sc = o.scale || 1;
    const headH = Math.round(40 * sc);
    bx(c, "cx-chead", 0, 0, iw, headH, `<b>#${k + 1}</b><span>${"★".repeat(3 + (K.hash(p.name) % 3))}</span>`).style.fontSize = px(20 * sc);
    const pad = Math.round(14 * sc);
    const nameH = Math.round(40 * sc);
    const roleH = Math.round(30 * sc);
    const barsH = Math.round(66 * sc);
    const photoTop = headH + pad;
    const photoBot = ih - pad - barsH - roleH - nameH - 10 * sc;
    const pw = iw - 2 * pad;
    const ph = photoBot - photoTop;
    bx(c, "cx-pbg cx-ht", 0, headH + 4, iw, photoBot - headH + pad * 0.4);
    let img = null;
    if (p.slot && IMG[p.slot]) {
      const sz = fitAR(p.slot, pw, ph);
      img = frame(c, p.slot, pad + (pw - sz.w) / 2, photoTop + (ph - sz.h) / 2, sz.w, sz.h, { cls: "thin" });
    } else bx(c, "cx-ini", pad + pw / 2 - Math.min(pw, ph) / 2, photoTop, Math.min(pw, ph), ph, esc(K.initials(p.name)));
    const nm = bx(c, "cx-cname", pad, photoBot + 8 * sc, pw, null, esc(p.name));
    const rl = bx(c, "cx-crole", pad, photoBot + 8 * sc + nameH, pw, null, esc(p.role || ""));
    const fills = [
      [tr("Power"), hashPct(p.name, 62, 99)],
      [tr("Buzz"), hashPct(p.name + "b", 48, 97)],
    ].map(([lb, v], j) => {
      const r = bx(c, "cx-bar", pad, ih - pad - barsH + j * (barsH / 2), pw, barsH / 2 - 6);
      const sp = h("span", "", r, esc(lb));
      sp.style.fontSize = px(15 * sc);
      sp.style.width = px(82 * sc);
      const tk = h("i", "cx-trk", r);
      tk.style.height = px(18 * sc);
      const f = h("i", "cx-fill", tk);
      f.style.width = `${v}%`;
      return f;
    });
    const back = bx(c, "cx-cback", 0, 0, iw, ih, `<b>?</b>`);
    back.firstChild.style.fontSize = px(Math.min(150, iw * 0.5));
    fits.push(() => {
      K.fit(nm, { min: 14, max: 30 * sc, maxW: pw, maxH: nameH });
      K.fit(rl, { min: 12, max: 21 * sc, maxW: pw, maxH: roleH });
    });
    return {
      el: c,
      img,
      back,
      flip(t) {
        anim(c, [{ scale: "1 1" }, { scale: "0.02 1", offset: 0.5 }, { scale: "1 1" }], t - 0.22, 0.46, { ease: "inOut" });
        set(back, { visibility: "hidden" }, t);
        anim(fills, [{ scale: "0 1" }, { scale: "1 1" }], t + 0.2, 0.7, { stagger: 0.15 });
        if (img) kenBurns(img.img, t, 9);
        cue(t, "pop", 0.6);
      },
    };
  }

  /* ================================================================== */
  /* =========================== LONG (16:9) ========================== */
  /* ================================================================== */
  async function buildLong() {
    const camEl = h("div", "cam cx-cam", stage);
    const book = h("div", "cx-book", camEl);
    const ui = h("div", "cx-ui", camEl);
    const flash = bx(ui, "qa-skip see-through", 0, 0, W, H);
    flash.style.cssText += ";background:#fff;z-index:90;opacity:0";
    const NARR = { x: 60, y: 770, s: 260, cx: 190, cy: 900 };
    const narr = bx(ui, "cx-narr", NARR.x, NARR.y, NARR.s, NARR.s);
    speed(narr, NARR.s / 2, NARR.s / 2, { size: 900, period: 3 });
    const plate = bx(ui, "cx-nplate", 186, 744, null, null, esc(B.host || "Pip"));
    const host = K.mascot(ui, { size: 180 });
    const cur = K.cursor(ui);
    const curl = bx(book, "cx-curl qa-skip see-through", 0, 0, 0, 0);
    curl.style.zIndex = 900;

    let pageN = 0;
    function page(cls = "") {
      const p = h("div", "cx-page " + cls, book);
      p.style.zIndex = 500 - pageN++;
      set(p, { visibility: "hidden" }, 0);
      return p;
    }
    const turns = [];
    /** page curl: the old page peels away right-to-left, revealing the new one beneath */
    function turn(pOld, pNew, t, dur = 0.85) {
      set(pNew, { visibility: "visible" }, t - 0.02);
      cue(t, "whoosh", 0.9);
      if (!pOld) return;
      set(pOld, { visibility: "hidden" }, t + dur);
      turns.push({ t, dur });
      const SL = 380;
      hook((tt) => {
        if (tt < t || tt >= t + dur) {
          pOld.style.clipPath = "";
          return;
        }
        const e = easeInOut(prog(tt, t, t + dur));
        const p = lerp(W + 40, -SL - 300, e);
        pOld.style.clipPath = `polygon(-10px -10px, ${(p + SL).toFixed(1)}px -10px, ${p.toFixed(1)}px ${H + 10}px, -10px ${H + 10}px)`;
      });
    }
    hook((tt) => {
      const a = turns.find((x) => tt >= x.t && tt < x.t + x.dur);
      if (!a) {
        curl.style.opacity = 0;
        return;
      }
      const q = prog(tt, a.t, a.t + a.dur);
      const e = easeInOut(q);
      const SL = 380;
      const p = lerp(W + 40, -SL - 300, e);
      const cw = 50 + 230 * Math.sin(Math.PI * q);
      const L = H * 1.35;
      const th = (Math.atan2(SL, H) * 180) / Math.PI;
      curl.style.opacity = 1;
      curl.style.left = px(p + SL / 2 - cw);
      curl.style.top = px(H / 2 - L / 2);
      curl.style.width = px(cw);
      curl.style.height = px(L);
      curl.style.transform = `rotate(${th.toFixed(2)}deg)`;
    });

    /* ---------- the standard page scaffold: chapter tag, title caption, voice zone, corner strip ---------- */
    const LX = 60;
    const LW = 700;
    const VZB = 726;
    const RA = { x: 800, y: 50, w: 1060, h: 980 };
    const CZ = { x: 352, y: 828, w: 408, h: 186 };
    function scaffold(pg, o) {
      const tag = bx(pg, "cx-tag", LX, 46, null, null, o.tag);
      const tb = bx(pg, "cx-title", LX, 122, LW);
      let tt = null;
      if (o.titleLine) tt = say(tb, o.titleLine, "cx-ttx");
      else tt = { el: h("div", "cx-tstatic", tb, esc(o.title || "")) };
      const sc = { tag, tb, tt, voice: [], strip: null, nextTag: null };
      if (o.strip !== false) {
        const st = bx(pg, "cx-strip", CZ.x, CZ.y + 40, CZ.w, CZ.h - 40);
        h("div", "cx-sttl", st, `${esc(B.channel)} · #${ISSUE}`);
        const d = h("div", "cx-dots", st);
        const n = B.sections.length;
        for (let k = 0; k < n; k++) h("i", k < o.chap ? "done" : k === o.chap ? "on" : "", d);
        if (n > 12) d.style.gap = "4px";
        sc.strip = st;
      }
      fits.push(() => {
        tt.el.style.width = px(LW - 10 - 52);
        K.fit(tt.el, { min: 28, max: o.titleMax || 64, maxW: LW - 10 - 52, maxH: o.titleMaxH || 196 });
        sc.titleBottom = 122 + tb.offsetHeight;
      });
      return sc;
    }
    /** voice-zone items for a block of lines: bubbles, punch stamps, next tags, impact callouts */
    function voiceLines(pg, sc, lines, o = {}) {
      lines.forEach((l, k) => {
        const L = LINES[l.id];
        if (!L) return;
        if (l.cue === "punch") sc.voice.push({ type: "punch", L, p: punchStamp(pg, L, LX, 0, LW, 300, l.id) });
        else if (l.cue === "next" && o.next !== false) {
          const e = bx(pg, "cx-next", CZ.x, CZ.y, CZ.w, CZ.h);
          h("div", "cx-nhead", e, esc(tr("To be continued…")));
          const st = say(e, L, "cx-ntx");
          sc.voice.push({ type: "next", L, e, st });
        } else {
          const imp = l.cue === "impact";
          sc.voice.push({ type: "bub", L, bb: bubble(pg, L, { x: LX, w: LW, bottom: VZB, cls: imp ? "imp" : "", head: imp ? tr("Why it matters to you") : null }) });
        }
        void k;
      });
      fits.push(() => {
        const top = (sc.titleBottom || 360) + 40;
        const avail = VZB - top;
        sc.voice.forEach((v) => {
          if (v.type === "bub") fitBubble(v.bb, avail, 24, 50);
          else if (v.type === "punch") {
            const ph = Math.min(330, avail + 10);
            v.p.hh = ph;
            v.p.wrap.style.height = px(ph);
            v.p.wrap.firstChild.style.height = px(ph);
            v.p.wrap.style.top = px(top + (avail - ph) / 2);
            fitPunch(v.p, 40, 104);
          } else if (v.type === "next") {
            const iw = CZ.w - 10 - 40;
            v.st.el.style.cssText += `;left:20px;top:30px;width:${iw}px`;
            K.fit(v.st.el, { min: 18, max: 36, maxW: iw, maxH: CZ.h - 10 - 44 });
          }
        });
      });
    }
    /** schedule the voice items; returns nothing. endT = when the page leaves */
    function playVoice(sc, endT, o = {}) {
      const vs = sc.voice;
      vs.forEach((v, k) => {
        const s0 = v.L.start;
        const nxt = vs[k + 1] ? vs[k + 1].L.start : endT;
        if (v.type === "bub") {
          popIn(v.bb.b, s0 - 0.2, { rot: k % 2 ? "4deg" : "-4deg" });
          sing(v.bb.st);
          if (nxt < endT - 0.05) popOut(v.bb.b, nxt - 0.3);
        } else if (v.type === "punch") {
          anim(v.p.wrap, [{ opacity: 0, scale: 2.4, rotate: "-16deg" }, { opacity: 1, scale: 1, rotate: "-5deg" }], s0 - 0.12, 0.32, { ease: "out" });
          sing(v.p.st);
          cue(s0 - 0.08, "boom", 0.7);
          if (o.book) shakeEl(o.book, s0 + 0.15, 12);
          if (o.host) Q(s0 + 0.05, () => o.host.react(s0 + 0.05, punchReact(v.L.tokens.map((x) => x.w).join(" "), k)));
          if (nxt < endT - 0.05) popOut(v.p.wrap, nxt - 0.3, { to: 1.3 });
        } else if (v.type === "next") {
          anim(v.e, [{ opacity: 0, translate: "0 260px", rotate: "8deg" }, { opacity: 1, translate: "0 0", rotate: "-2deg" }], s0 - 0.3, 0.5, { ease: "spring" });
          if (sc.strip) anim(sc.strip, [{ opacity: 1 }, { opacity: 0 }], s0 - 0.35, 0.2, { fill: "forwards" });
          sing(v.st);
          cue(s0 - 0.25, "whoosh", 0.5);
          if (o.host) Q(s0, () => o.host.hop(s0));
        }
      });
    }
    function enterScaffold(sc, t) {
      anim(sc.tag, [{ opacity: 0, translate: "-260px 0", rotate: "-8deg" }, { opacity: 1, translate: "0 0", rotate: "-2deg" }], t, 0.45, { ease: "spring" });
      slam(sc.tb, t + 0.12, { from: 1.35, rot: "3deg", to: "-0.6deg" });
      if (sc.strip) anim(sc.strip, [{ opacity: 0, translate: "0 120px" }, { opacity: 1, translate: "0 0" }], t + 0.3, 0.45, { ease: "spring" });
      cue(t + 0.12, "pop", 0.5);
    }

    /* ---------- kind builders: right-hand panels. items: [{key, el, show(t)}] ---------- */
    const R = RA;
    function kStory(s, pg) {
      const v = s.visual;
      const items = [];
      const enter = [];
      const slot = pick("story", "topic", "gallery-0", "trends");
      let y = R.y;
      if (slot) {
        const sz = fitAR(slot, R.w - 20, 560);
        const f = frame(pg, slot, R.x + (R.w - sz.w) / 2, R.y, sz.w, sz.h, { credit: true });
        const ex = sfx(pg, tr("EXTRA!"), R.x + (R.w - sz.w) / 2 + 110, R.y + 56, 66, -12, YEL);
        enter.push(f.el);
        kenBurns(f.img, T(`sec-${s._i}`).start, 30);
        items.push({ key: "lead", el: f.el, show: (t) => (pulse(f.el, t, 1.03), popSfx(ex, t + 0.1, 1.4, "boom")) });
        y = R.y + sz.h + 34;
      }
      const bh = R.y + R.h - y;
      const lead = bx(pg, "cx-box", R.x, y, 620, bh);
      const src = h("div", "cx-src", lead);
      K.mono(v.lead.source, src, "mono");
      h("span", "", src, `${esc(v.lead.source)} · ${esc(v.lead.ago)}`);
      const chip = v.category ? h("span", "cx-chip", src, esc(v.category)) : null;
      const lt = bx(lead, "cx-leadt", 24, 72, 620 - 10 - 48, null, esc(v.lead.title));
      fits.push(() => K.fit(lt, { min: 18, max: slot ? 40 : 64, maxW: 620 - 58, maxH: bh - 10 - 72 - 18 }));
      const cw = R.w - 650;
      const cov = bx(pg, "cx-box yel cx-ht", R.x + 650, y, cw, bh);
      const bH = Math.max(120, bh * 0.6);
      burstBox(cov, 14, 6, cw - 38, bH, "#fff", "cov" + s.id, { n: 16, inner: 0.78 });
      const num = bx(cov, "cx-center cx-num", 14, 6, cw - 38, bH, "0");
      const lab = bx(cov, "cx-center cx-lab", 10, bH + 6, cw - 30, 34, esc(tr("outlets")));
      const avs = bx(cov, "cx-avs", 10, bH + 48, cw - 30, 50);
      const avEls = [v.lead.source, ...(v.related || []).map((r) => r.source)].slice(0, 5).map((sname) => K.mono(sname, avs, "mono"));
      fits.push(() => K.fit(num, { min: 40, max: Math.min(120, bH * 0.5), maxW: (cw - 38) * 0.62, maxH: bH * 0.55 }));
      enter.push(lead, cov);
      if (!slot) items.push({ key: "lead", el: lead, show: (t) => pulse(lead, t, 1.03) });
      items.push({
        key: "coverage",
        el: cov,
        show(t) {
          K.countUp(num, String(v.outlets), t, 1.0);
          anim(avEls, [{ opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1 }], t + 0.2, 0.35, { stagger: 0.09, ease: "spring" });
          pulse(cov, t, 1.05);
          cue(t, "rise", 0.5);
        },
        pre: () => set(avEls, { opacity: 0 }, 0),
      });
      if (chip) items.push({ key: "why", el: lead, show: (t) => pulse(chip, t, 1.25) });
      void lab;
      return { items, enter };
    }
    function kProfile(s, pg) {
      const v = s.visual;
      const items = [];
      const enter = [];
      const slot = pick(v.image, "portrait", "topic", "logo", "story");
      const topH = 430;
      let dx = R.x;
      if (slot) {
        const sz = fitAR(slot, 520, topH);
        const f = frame(pg, slot, R.x, R.y + (topH - sz.h) / 2, sz.w, sz.h, { credit: true });
        kenBurns(f.img, T(`sec-${s._i}`).start, 30);
        enter.push(f.el);
        dx = R.x + sz.w + 36;
      }
      const dw = R.x + R.w - dx;
      const db = bx(pg, "cx-box cya cx-ht", dx, R.y, dw, topH);
      const hd = bx(db, "cx-head inv", 22, 22, null, null, esc(tr(B.profile && B.profile.type === "series" ? "Series file" : B.profile && B.profile.type === "film" ? "Film file" : "Character file")));
      const ds = bx(db, "cx-desc", 24, 92, dw - 58, null, esc(v.description || B.topic));
      fits.push(() => K.fit(ds, { min: 20, max: 46, maxW: dw - 58, maxH: topH - 10 - 92 - 24 }));
      enter.push(db);
      void hd;
      const facts = (v.facts || []).slice(0, 6);
      const cols = facts.length > 3 ? 2 : 1;
      const rows = Math.ceil(facts.length / cols) || 1;
      const gy = R.y + topH + 32;
      const gh = R.y + R.h - gy;
      const fw = (R.w - (cols - 1) * 26) / cols;
      const fh = (gh - (rows - 1) * 22) / rows;
      facts.forEach((f, k) => {
        const x = R.x + (k % cols) * (fw + 26);
        const y = gy + Math.floor(k / cols) * (fh + 22);
        const b = bx(pg, "cx-box" + (k % 3 === 1 ? " yel" : ""), x, y, fw, fh);
        const fl = bx(b, "cx-fl", 20, 16, fw - 50, null, esc(tr(f.label)));
        const fv = bx(b, "cx-fv", 20, 46, fw - 50, null, esc(f.value));
        fits.push(() => K.fit(fv, { min: 16, max: 36, maxW: fw - 50, maxH: fh - 10 - 46 - 10 }));
        void fl;
        items.push({ key: `fact-${k}`, el: b, show: (t) => (slam(b, t - 0.12, { from: 1.4, rot: k % 2 ? "4deg" : "-4deg" }), cue(t, "tick", 0.5)) });
      });
      return { items, enter };
    }
    function kPeople(s, pg) {
      const people = (s.visual.people || []).slice(0, 6);
      const n = people.length;
      const cols = n <= 3 ? Math.max(1, n) : n === 4 ? 2 : 3;
      const rows = Math.ceil(n / cols) || 1;
      const gap = 26;
      let cw = (R.w - (cols - 1) * gap) / cols;
      const ch = (R.h - (rows - 1) * gap) / rows;
      cw = Math.min(cw, ch * 0.82);
      const totalW = cols * cw + (cols - 1) * gap;
      const x0 = R.x + (R.w - totalW) / 2;
      const items = [];
      const enter = [];
      people.forEach((p, k) => {
        const c = tradingCard(pg, p, k, x0 + (k % cols) * (cw + gap), R.y + Math.floor(k / cols) * (ch + gap), cw, ch, { scale: clamp(cw / 340, 0.85, 1.25) });
        enter.push(c.el);
        const pw = sfx(pg, sfxWord(k), x0 + (k % cols) * (cw + gap) + cw - 30, R.y + Math.floor(k / cols) * (ch + gap) + 30, 52, 10, k % 2 ? CYA : YEL);
        items.push({ key: `person-${k}`, el: c.el, show: (t) => (c.flip(t), popSfx(pw, t + 0.15, 0.8, false)) });
      });
      return { items, enter };
    }
    function kNumbers(s, pg) {
      const stats = (s.visual.stats || []).slice(0, 6);
      const n = stats.length;
      const cols = n <= 2 ? Math.max(1, n) : n <= 4 ? 2 : 3;
      const rows = Math.ceil(n / cols) || 1;
      const gap = 28;
      const cw = (R.w - (cols - 1) * gap) / cols;
      const ch = (R.h - (rows - 1) * gap) / rows;
      const mx = Math.max(1, ...stats.map((x) => numOf(x.big)));
      const items = [];
      const enter = [];
      stats.forEach((st, k) => {
        const x = R.x + (k % cols) * (cw + gap);
        const y = R.y + Math.floor(k / cols) * (ch + gap);
        const b = bx(pg, "cx-box cx-ht " + ["", "yel", "cya", ""][k % 4], x, y, cw, ch);
        const bH = ch * 0.58;
        burstBox(b, 18, 10, cw - 46, bH, k % 4 === 1 ? "#fff" : YEL, "st" + k + s.id, { n: 15, inner: 0.76 });
        const big = bx(b, "cx-center cx-num", 18, 10, cw - 46, bH, esc(st.big));
        const lab = bx(b, "cx-center cx-lab", 16, bH + 18, cw - 42, ch - 10 - bH - 18 - 56, esc(tr(st.small)));
        const tr0 = bx(b, "cx-trk", 24, ch - 10 - 46, cw - 58, 26);
        tr0.style.position = "absolute";
        const fl = h("i", "cx-fill", tr0);
        fl.style.width = `${Math.round(30 + 68 * (Math.log(numOf(st.big) + 1) / Math.log(mx + 1)))}%`;
        fl.style.background = k % 4 === 1 ? ACC : k % 4 === 2 ? YEL : ACC;
        fits.push(() => {
          K.fit(big, { min: 30, max: Math.min(150, bH * 0.5), maxW: (cw - 46) * 0.66, maxH: bH * 0.5 });
          K.fit(lab, { min: 16, max: 30, maxW: cw - 42, maxH: Math.max(30, ch - 10 - bH - 18 - 56) });
        });
        enter.push(b);
        items.push({
          key: `stat-${k}`,
          el: b,
          show(t) {
            slam(big, t - 0.1, { from: 2, rot: "-10deg" });
            K.countUp(big, st.big, t, 1.0);
            anim(fl, [{ scale: "0 1" }, { scale: "1 1" }], t + 0.1, 0.9);
            cue(t, "rise", 0.5);
          },
        });
      });
      return { items, enter, react: "money" };
    }
    function kTrends(s, pg) {
      const v = s.visual;
      const items = [];
      const enter = [];
      const topH = 470;
      let mx0 = R.x;
      const slot = pick("trends", "gallery-3", "topic");
      if (slot) {
        const sz = fitAR(slot, 420, topH);
        const f = frame(pg, slot, R.x, R.y + (topH - sz.h) / 2, sz.w, sz.h, { credit: true });
        kenBurns(f.img, T(`sec-${s._i}`).start, 30);
        enter.push(f.el);
        mx0 = R.x + sz.w + 34;
      }
      const mw = R.x + R.w - mx0;
      const mb = bx(pg, "cx-box yel cx-ht", mx0, R.y, mw, topH);
      bx(mb, "cx-head inv", 22, 22, null, null, esc(tr("Buzz-o-meter")));
      const themes = (v.themes || []).slice(0, 5);
      const max = Math.max(1, ...themes.map((x) => x.count));
      const rowH = Math.min(70, (topH - 10 - 100) / Math.max(1, themes.length));
      const rows = themes.map((th, k) => {
        const r = bx(mb, "cx-row", 24, 96 + k * rowH, mw - 58, rowH - 14);
        h("span", "tm", r, esc(th.term));
        const tk = h("i", "cx-trk", r);
        const f = h("i", "cx-fill", tk);
        f.style.width = `${(th.count / max) * 100}%`;
        f.style.background = k === 0 ? ACC : k % 2 ? CYA : "#fff";
        const nn = h("span", "n", r, "0");
        return { f, nn, count: th.count };
      });
      enter.push(mb);
      const sy = R.y + topH + 34;
      const sb = bx(pg, "cx-box", R.x, sy, R.w, R.y + R.h - sy);
      bx(sb, "cx-head inv", 22, 22, null, null, esc(tr("What people search")));
      const inp = bx(sb, "cx-input", 24, 86, R.w - 58, 76);
      const q = h("div", "cx-typed", inp);
      q.style.fontSize = "34px";
      const qtx = h("span", "", q);
      h("span", "cx-caret", q);
      const query = (v.searches || [])[0] || B.topic.toLowerCase();
      const sugg = (v.searches || []).slice(1, 4).map((x, k) => {
        const e = bx(sb, "cx-sugg", 24 + (k % 2) * 30, 186 + k * 66, R.w - 120, null, `${icon("search")} <b>${esc(x)}</b>`);
        e.style.maxWidth = px(R.w - 120);
        return e;
      });
      const sbH = R.y + R.h - sy - 10;
      sugg.forEach((e, k) => {
        if (186 + k * 66 + 56 > sbH) e.remove();
      });
      enter.push(sb);
      const fillBars = (from, t) =>
        rows.slice(from).forEach((r, k) => {
          anim(r.f, [{ scale: "0 1" }, { scale: "1 1" }], t + k * 0.14, 0.8);
          hook((tt) => (r.nn.textContent = Math.round(easeOut(prog(tt, t + k * 0.14, t + k * 0.14 + 0.8)) * r.count)));
        });
      const ct = cueTimes(s);
      const both = ct["bar-0"] != null && ct.bars != null;
      items.push({ key: "bars", el: mb, show: (t) => (fillBars(0, t), cue(t, "rise", 0.5), both ? null : null) });
      if (both) {
        // "bars" names the leader, "bar-0" names the runners-up
        items[items.length - 1].show = (t) => {
          rows.slice(0, 1).forEach((r) => {
            anim(r.f, [{ scale: "0 1" }, { scale: "1 1" }], t, 0.8);
            hook((tt) => (r.nn.textContent = Math.round(easeOut(prog(tt, t, t + 0.8)) * r.count)));
          });
          cue(t, "rise", 0.5);
        };
        items.push({ key: "bar-0", el: mb, show: (t) => fillBars(1, t) });
      }
      items.push({
        key: "search",
        el: sb,
        show(t) {
          hook((tt) => (qtx.textContent = query.slice(0, Math.floor(clamp((tt - t) / 0.045, 0, query.length)))));
          for (let k = 0; k < query.length; k += 2) cue(t + k * 0.045, "key", 0.4);
          const t2 = t + query.length * 0.045 + 0.1;
          sugg.forEach((e, k) => popIn(e, t2 + k * 0.2, { from: 0.3 }));
        },
        pre: () => sugg.forEach((e) => set(e, { opacity: 0 }, 0)),
      });
      return { items, enter };
    }
    function kGallery(s, pg) {
      const its = (s.visual.items || []).slice(0, 4);
      const items = [];
      const enter = [];
      const hdr = bx(pg, "cx-center", R.x, R.y, R.w, 110);
      burstBox(hdr, 120, -6, R.w - 240, 122, YEL, "gh" + s.id, { n: 22, inner: 0.82 });
      h("div", "cx-logotx", hdr, esc(tr("Rapid fire!"))).style.fontSize = "76px";
      enter.push(hdr);
      const gap = 30;
      const ars = its.map((it) => (it.slot && IMG[it.slot] ? K.imageAR(it.slot) : 1.3));
      const wts = ars.map((a) => Math.pow(a, 0.6));
      const sw = wts.reduce((a, b) => a + b, 0) || 1;
      const avail = R.w - (its.length - 1) * gap;
      const capH = 190;
      const maxPH = R.h - 140 - capH - 30;
      const cells = wts.map((w0, k) => {
        const w = (w0 / sw) * avail;
        const ph = Math.min(maxPH, w / ars[k]);
        return { w, ph, pw: ph * ars[k] };
      });
      const rowH = Math.max(...cells.map((c) => c.ph)) + 24 + capH;
      const y0 = R.y + 140 + (R.h - 140 - rowH) / 2;
      let x = R.x;
      its.forEach((it, k) => {
        const c = cells[k];
        const fy = y0 + (rowH - capH - 24 - c.ph);
        let f = null;
        if (it.slot && IMG[it.slot]) f = frame(pg, it.slot, x + (c.w - c.pw) / 2, fy, c.pw, c.ph, { credit: true });
        else {
          f = { el: bx(pg, "cx-box acc cx-ht lite", x + (c.w - c.pw) / 2, fy, c.pw, c.ph) };
          bx(f.el, "cx-center cx-num", 0, 0, c.pw - 10, c.ph - 10, String(k + 1)).style.color = "#fff";
        }
        const cap = bx(pg, "cx-box" + (k % 2 ? " yel" : ""), x, y0 + rowH - capH, c.w, capH);
        const tt = bx(cap, "cx-itt", 18, 16, c.w - 46, null, esc(it.title));
        const mt = bx(cap, "cx-meta", 18, capH - 10 - 38, c.w - 46, null, `${esc(it.source)} · ${esc(it.ago)}`);
        fits.push(() => K.fit(tt, { min: 15, max: 28, maxW: c.w - 46, maxH: capH - 10 - 16 - 46 }));
        const badge = burstBox(pg, x - 26, fy - 30, 84, 84, ACC, "gb" + k, { n: 10, inner: 0.7 });
        const bn = bx(pg, "cx-center cx-badge qa-skip", x - 26, fy - 30, 84, 84, String(k + 1));
        bn.style.color = "#fff";
        const wh = sfx(pg, k % 2 ? "ZOOM!" : "WHOOSH!", x + c.w / 2, fy + c.ph * 0.5, 54, k % 2 ? 8 : -8, k % 2 ? CYA : YEL);
        void mt;
        items.push({
          key: `pic-${k}`,
          el: f.el,
          show(t) {
            slam(f.el, t - 0.15, { from: 1.5, rot: k % 2 ? "6deg" : "-6deg" });
            slam(cap, t - 0.05, { from: 1.3, rot: "3deg" });
            anim([badge, bn], [{ opacity: 0, scale: 0 }, { opacity: 1, scale: 1 }], t + 0.05, 0.35, { ease: "spring" });
            popSfx(wh, t + 0.1, 0.7, "whoosh");
            if (f.img) kenBurns(f.img, t, 14);
          },
        });
        x += c.w + gap;
      });
      return { items, enter, react: "yay" };
    }
    function kDrivers(s, pg) {
      const ds = (s.visual.drivers || []).slice(0, 3);
      const n = Math.max(1, ds.length);
      const gap = 30;
      const rh = (R.h - (n - 1) * gap) / n;
      const items = [];
      const enter = [];
      ds.forEach((d, k) => {
        const y = R.y + k * (rh + gap);
        const b = bx(pg, "cx-box" + (k === 1 ? " yel" : ""), R.x, y, R.w, rh);
        const slot = IMG[`driver-${k}`] ? `driver-${k}` : null;
        let tx = 24;
        if (slot) {
          const sz = fitAR(slot, 400, rh - 10 - 36);
          frame(b, slot, 18, (rh - 10 - sz.h) / 2, sz.w, sz.h, { cls: "thin" });
          tx = 18 + sz.w + 30;
        } else {
          burstBox(b, 14, (rh - 10 - 150) / 2, 170, 150, k % 2 ? ACC : CYA, "dv" + k, { n: 12 });
          const ini = bx(b, "cx-center cx-badge", 14, (rh - 10 - 150) / 2, 170, 150, esc(K.initials(d.source)));
          ini.style.fontSize = "44px";
          tx = 210;
        }
        const tw = R.w - 10 - tx - 24;
        const tone = d.tone === "pressure" ? ["down", "Pressure"] : d.tone === "support" ? ["up", "Support"] : ["flat", "Watch"];
        const cat = bx(b, "cx-head inv", tx, 18, null, null, esc(d.category));
        cat.style.fontSize = "20px";
        const stp = bx(b, `cx-stamp ${tone[0]}`, R.w - 10 - 24 - 190, 14, 190, null, esc(tr(tone[1])));
        stp.style.textAlign = "center";
        stp.style.fontSize = "22px";
        const tt = bx(b, "cx-itt", tx, 72, tw, null, esc(d.title));
        const mt = bx(b, "cx-meta", tx, rh - 10 - 40, tw, null, `${esc(d.source)} · ${esc(d.ago)} · ${d.outlets} ${esc(tr(d.outlets === 1 ? "outlet" : "outlets"))}`);
        fits.push(() => K.fit(tt, { min: 16, max: 34, maxW: tw, maxH: rh - 10 - 72 - 50 }));
        void mt;
        enter.push(b);
        items.push({
          key: `driver-${k}`,
          el: b,
          show(t) {
            pulse(b, t, 1.025);
            anim(stp, [{ opacity: 0, scale: 2.6, rotate: "-20deg" }, { opacity: 1, scale: 1, rotate: "-6deg" }], t + 0.45, 0.3, { ease: "out" });
            cue(t + 0.45, "tick", 0.6);
          },
          pre: () => set(stp, { opacity: 0 }, 0),
        });
      });
      return { items, enter, react: "hmm" };
    }
    function kTwist(s, pg) {
      const v = s.visual;
      const items = [];
      const dark = bx(pg, "cx-box blk", R.x, R.y, R.w, R.h);
      const sp = speed(dark, (R.w - 10) / 2, (R.h - 10) / 2, { color: "rgba(255,210,63,.12)", period: 1.6, size: 2600 });
      const mw = bx(dark, "cx-center cx-meanw", 0, 0, R.w - 10, R.h - 10, esc(tr("Meanwhile…")));
      const kb = burstBox(dark, 40, 60, R.w - 90, R.h - 130, ACC, "kb" + s.id, { n: 24, inner: 0.7, stroke: "#fff" });
      const kbw = sfx(dark, tr("KA-BOOM!"), (R.w - 10) / 2, (R.h - 10) / 2, 170, -8, YEL);
      const card = bx(dark, "cx-burst", 0, 0, R.w - 10, R.h - 10);
      burstBox(card, 60, 120, R.w - 130, R.h - 260, YEL, "tw" + s.id, { n: 20, inner: 0.8 });
      const kick = bx(card, "cx-twk", 0, 50, null, null, esc(tr(v.kicker || "Plot twist")));
      const big = bx(card, "cx-center cx-twbig", 150, 260, R.w - 310, 300, esc(v.big || ""));
      const slot = pick(v.slot, "gallery-7", "story");
      let f = null;
      const capY = 720;
      if (slot) {
        const sz = fitAR(slot, 420, 240);
        f = frame(card, slot, (R.w - 10 - sz.w) / 2, R.h - 10 - sz.h - 22, sz.w, sz.h, { credit: true });
      }
      const sm = bx(card, "cx-center cx-twsm", 120, slot ? 600 : capY, R.w - 250, 60, esc(v.small || ""));
      sm.style.color = INK;
      fits.push(() => {
        K.fit(big, { min: 40, max: 130, maxW: R.w - 310, maxH: 300 });
        kick.style.left = px((R.w - 10 - kick.offsetWidth) / 2);
        K.fit(sm, { min: 16, max: 30, maxW: R.w - 250, maxH: 60 });
      });
      void sp;
      items.push({
        key: "twist",
        el: dark,
        show(t) {
          anim(mw, [{ opacity: 1 }, { opacity: 0 }], t - 0.1, 0.1, { fill: "forwards" });
          anim(kb, [{ opacity: 0, scale: 0.2, rotate: "-30deg" }, { opacity: 1, scale: 1.05, rotate: "0deg", offset: 0.7 }, { opacity: 1, scale: 1, rotate: "0deg" }], t - 0.05, 0.4, { ease: "out" });
          anim(kb, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.6 }], t + 1.0, 0.3, { fill: "forwards" });
          popSfx(kbw, t, 1.0, "boom");
          anim(card, [{ opacity: 0, scale: 0.4, rotate: "8deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], t + 1.05, 0.45, { ease: "spring" });
          if (/\d/.test(v.big || "")) K.countUp(big, v.big, t + 1.1, 0.8);
          if (f) kenBurns(f.img, t + 1, 10);
          cue(t + 1.05, "boom", 0.9);
        },
        pre: () => (set(kb, { opacity: 0 }, 0), set(card, { opacity: 0 }, 0)),
      });
      return { items, enter: [dark], react: null, twist: true, dark };
    }
    function kWatch(s, pg) {
      const its = (s.visual.items || []).slice(0, 3);
      const items = [];
      const enter = [];
      const slot = pick("topic", "story", "gallery-4");
      let y = R.y;
      if (slot) {
        const sz = fitAR(slot, R.w - 360, 380);
        const f = frame(pg, slot, R.x, R.y, sz.w, sz.h, { credit: true });
        kenBurns(f.img, T(`sec-${s._i}`).start, 30);
        enter.push(f.el);
        const tb = bx(pg, "cx-box acc cx-ht lite", R.x + sz.w + 30, R.y + 20, R.w - sz.w - 30, sz.h - 40);
        const tx = bx(tb, "cx-center cx-lab", 10, 10, R.w - sz.w - 70, sz.h - 70, esc(tr("Next issue")));
        tx.style.color = "#fff";
        tx.style.fontSize = "40px";
        enter.push(tb);
        y = R.y + sz.h + 34;
      }
      const n = Math.max(1, its.length);
      const gap = 26;
      const ih = (R.y + R.h - y - (n - 1) * gap) / n;
      its.forEach((it, k) => {
        const b = bx(pg, "cx-box" + (k % 2 ? " yel" : ""), R.x, y + k * (ih + gap), R.w, ih);
        burstBox(b, 14, (ih - 10 - 110) / 2, 120, 110, k % 2 ? "#fff" : YEL, "wb" + k, { n: 11 });
        const nb = bx(b, "cx-center cx-badge", 14, (ih - 10 - 110) / 2, 120, 110, String(k + 1));
        const ck = bx(b, "cx-center cx-badge", 14, (ih - 10 - 110) / 2, 120, 110, `<svg viewBox="0 0 24 24" width="54" height="54"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="${INK}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
        const tt = bx(b, "cx-itt", 160, 18, R.w - 10 - 190, null, esc(it.title));
        const bd = bx(b, "cx-itb", 160, 18, R.w - 10 - 190, null, esc(it.body || ""));
        fits.push(() => {
          K.fit(tt, { min: 18, max: 38, maxW: R.w - 200, maxH: Math.min(90, ih * 0.42) });
          bd.style.top = px(18 + tt.offsetHeight + 8);
          K.fit(bd, { min: 14, max: 24, maxW: R.w - 200, maxH: ih - 10 - 18 - tt.offsetHeight - 8 - 14 });
        });
        enter.push(b);
        items.push({
          key: `watch-${k}`,
          el: b,
          show(t) {
            anim(nb, [{ opacity: 1 }, { opacity: 0 }], t + 0.4, 0.15, { fill: "forwards" });
            anim(ck, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], t + 0.45, 0.35, { ease: "spring" });
            pulse(b, t, 1.03);
            cue(t + 0.45, "tick", 0.6);
          },
          pre: () => set(ck, { opacity: 0 }, 0),
        });
      });
      return { items, enter };
    }
    function kKit(s, pg) {
      const vis = bx(pg, "cx-kit", R.x, R.y, R.w, null);
      const it = K.buildVisual(s, vis, { chartW: 960, chartH: 230, heroSlot: null });
      const items = Object.entries(it).map(([key, x]) => ({ key, el: x.el, show: (t) => K.reveal(s, key, x, t) }));
      fits.push(() => {
        for (const key of ["volume", "income", "why"]) {
          if (vis.scrollHeight <= R.h) break;
          if (it[key]) it[key].el.remove();
        }
        K.fitBox(vis, R.h);
      });
      return { items, enter: [...vis.children] };
    }
    const KB = { story: kStory, profile: kProfile, people: kPeople, numbers: kNumbers, trends: kTrends, gallery: kGallery, drivers: kDrivers, twist: kTwist, watch: kWatch };

    /* ================= build pages ================= */
    const hk = T("hook");
    const hookPg = page();
    speed(hookPg, 960, 420, { period: 1.8 });
    dots(hookPg, { seed: "hk" });
    const heroSlot = pick("story", "topic", "gallery-0", "trends");
    let heroF = null;
    let heroB = null;
    if (heroSlot) {
      const sz = fitAR(heroSlot, 830, 570);
      heroB = burstBox(hookPg, 480 - sz.w / 2 - 70, 335 - sz.h / 2 - 60, sz.w + 140, sz.h + 120, ACC, "hero", { n: 22, inner: 0.86 });
      heroF = frame(hookPg, heroSlot, 480 - sz.w / 2, 335 - sz.h / 2, sz.w, sz.h, { credit: true });
    }
    const shout = burstBox(hookPg, 965, 30, 920, 600, "#fff", "shout", { n: 26, inner: 0.9, sw: 6 });
    const hbox = bx(hookPg, "cx-center", 1132, 150, 590, 360);
    const l1 = hk.lines[0];
    const l2 = hk.lines[1];
    const l3 = hk.lines[2];
    const head = l1 ? say(hbox, l1, "cx-hhead") : null;
    const boomW = sfx(hookPg, "BOOM!", 150, 110, 110, -14, YEL);
    const facts = B.facts || [];
    const f1 = facts[1] && /\d/.test(facts[1].big) ? facts[1] : null;
    const f2 = facts[2] && /\d/.test(facts[2].big) ? facts[2] : null;
    const numB = burstBox(hookPg, 370, 640, 720, 430, YEL, "num", { n: 18, inner: 0.78 });
    const numT = bx(hookPg, "cx-center cx-num", 520, 690, 420, 210, f1 ? esc(f1.big) : "!");
    numT.style.fontSize = "170px";
    const cap2 = bx(hookPg, "cx-box", 440, 900, 580, 112);
    const c2 = l2 ? say(cap2, l2, "cx-btx") : null;
    const powW = sfx(hookPg, "POW!", 1010, 700, 96, 12, CYA);
    const pD = bx(hookPg, "cx-box acc cx-ht lite", 1130, 660, 730, 362);
    const dNum = bx(pD, "cx-num", 24, 18, null, null, f2 ? esc(f2.big) : "");
    dNum.style.cssText += ";color:var(--yel);-webkit-text-stroke:4px var(--ink);paint-order:stroke fill;text-shadow:6px 6px 0 var(--ink);font-size:110px";
    const dAvs = bx(pD, "cx-avs", 230, 50, 470, 60);
    dAvs.style.justifyContent = "flex-start";
    const story0 = B.sections.find((s) => s.kind === "story");
    const srcs = story0 ? [...new Set([story0.visual.lead.source, ...story0.visual.related.map((r) => r.source), ...(B.sources || [])])].slice(0, 7) : (B.sources || []).slice(0, 7);
    const dMonos = srcs.map((x) => K.mono(x, dAvs, "mono"));
    const c3 = l3 ? say(bx(pD, "", 24, 150, 672, 190), l3, "cx-btx") : null;
    if (c3) c3.el.style.cssText += ";--kdim:rgba(255,255,255,.45);--kink:#fff;--kem:var(--yel);--mk:var(--ink);text-align:left";
    const twW = sfx(hookPg, "?!", 1790, 640, 120, 10, YEL);

    /* title page (boot + intro) */
    const bt = T("boot");
    const it0 = T("intro");
    const tp = page();
    speed(tp, 960, 230, { period: 2.2 });
    dots(tp, { seed: "tp" });
    const logo = bx(tp, "cx-center", 120, 70, 1680, 220);
    const logoTx = h("div", "cx-logotx", logo);
    const logoCh = K.letters(logoTx, B.channel);
    const issueEl = bx(tp, "cx-issue", 0, 318, null, null, `${esc(tr("Issue"))} #${ISSUE} · ${esc(B.dateShort)}`);
    const heroBurst = burstBox(tp, 190, 500, 480, 450, YEL, "ib", { n: 16, inner: 0.78 });
    const wham = sfx(tp, "WHAM!", 1700, 140, 88, 12, CYA);
    const topicSlot = pick("topic", "story", "gallery-1");
    let topicF = null;
    if (topicSlot) {
      const sz = fitAR(topicSlot, 330, 430);
      topicF = frame(tp, topicSlot, 1530 + (330 - sz.w) / 2, 720 - sz.h / 2, sz.w, sz.h, { credit: true });
    }
    const introSc = { voice: [] };
    (it0 ? it0.lines : []).forEach((L) => introSc.voice.push({ type: "bub", L, bb: bubble(tp, L, { x: 740, w: 740, cy: 720, tail: "tl" }) }));

    /* workspace */
    const ws = T("workspace");
    const wsPg = page();
    speed(wsPg, 1330, 300, { period: 3 });
    dots(wsPg, { seed: "ws" });
    const wsSc = scaffold(wsPg, { tag: `<b>#${ISSUE}</b>${esc(tr("Issue"))}`, title: tr("What's moving {x} right now?").replace("{x}", B.topic), chap: -1, strip: false });
    voiceLines(wsPg, wsSc, (B.workspace || []).map((x) => ({ id: x.id })));
    const sBox = bx(wsPg, "cx-box yel cx-ht", R.x, R.y + 10, R.w, 330);
    bx(sBox, "cx-head inv", 26, 26, null, null, esc(tr("Pick today's adventure")));
    const inp = bx(sBox, "cx-input", 26, 120, 720, 110);
    const typed = h("div", "cx-typed", inp);
    typed.style.width = "650px";
    const typedText = h("span", "", typed);
    const caret = h("span", "cx-caret", typed);
    const goB = bx(sBox, "", 770, 76, 250, 200);
    burstBox(goB, 0, 0, 250, 200, ACC, "go", { n: 14, inner: 0.72 });
    const goT = bx(goB, "cx-center cx-lab", 0, 0, 250, 200, esc(tr("Go!")));
    goT.style.cssText += ";color:#fff;font-size:44px;-webkit-text-stroke:2px var(--ink)";
    const goPow = sfx(wsPg, "POW!", R.x + 900, R.y + 320, 90, -10, YEL);
    const wsPics = [];
    {
      const slots = [pick("topic"), pick("story"), poolAt(3), poolAt(5)].filter(Boolean).filter((v, k, a) => a.indexOf(v) === k).slice(0, 3);
      const n = slots.length;
      const gap = 40;
      const cellW = (R.w - (n - 1) * gap) / Math.max(1, n);
      slots.forEach((sl, k) => {
        const sz = fitAR(sl, cellW, 380);
        const f = frame(wsPg, sl, R.x + k * (cellW + gap) + (cellW - sz.w) / 2, 420 + (380 - sz.h) / 2, sz.w, sz.h, { credit: k === 0 });
        wsPics.push(f);
      });
    }
    const sugRow = bx(wsPg, "", R.x, 860, R.w, 150);
    sugRow.style.cssText += ";display:flex;flex-wrap:wrap;gap:16px 18px;align-content:flex-start;overflow:hidden";
    const sugEls = (B.suggestions || []).slice(0, 6).map((x) => {
      const e = h("div", "cx-sugg", sugRow, `${icon("search")} ${esc(x)}`);
      e.style.position = "relative";
      return e;
    });

    /* prep */
    const pr = T("prep");
    const prPg = page();
    speed(prPg, 1330, 540, { period: 2.4 });
    dots(prPg, { seed: "pr" });
    const prSc = scaffold(prPg, { tag: `<b>!</b>${esc(tr("Meanwhile…"))}`, title: tr("Building your brief"), chap: -1, strip: false });
    voiceLines(prPg, prSc, (B.prep || []).map((x) => ({ id: x.id })));
    const STEPS = [
      ...(B.stats && B.stats.headlines ? [{ b: tr("Reading headlines"), n: B.stats.headlines, shape: "news" }] : []),  // no "0 outlets" step for a script-made video
      { b: tr("Grouping stories"), n: B.sections.length, shape: "eye" },
      { b: tr("Checking searches"), n: Math.max(1, (B.searches || []).length), shape: "search" },
      { b: tr("Writing the brief"), n: B.sections.length, shape: "bolt" },
    ];
    const stepW = (R.w - 30) / 2;
    const stepH = 340;
    const steps = STEPS.map((st, k) => {
      const x = R.x + (k % 2) * (stepW + 30);
      const y = R.y + Math.floor(k / 2) * (stepH + 30);
      const b = bx(prPg, "cx-box " + ["", "yel", "cya", ""][k], x, y, stepW, stepH);
      const sl = poolAt(k + 2);
      let tx = 24;
      if (sl) {
        const sz = fitAR(sl, 220, stepH - 10 - 40);
        frame(b, sl, 18, (stepH - 10 - sz.h) / 2, sz.w, sz.h, { cls: "thin" });
        tx = 18 + sz.w + 26;
      }
      const lb = bx(b, "cx-itt", tx, 22, stepW - 10 - tx - 20, null, esc(st.b));
      const ct = bx(b, "cx-num", tx, 120, null, null, "0");
      ct.style.fontSize = "84px";
      const stamp = bx(b, "cx-stamp up", tx, stepH - 10 - 86, null, null, esc(tr("Done")) + "!");
      fits.push(() => K.fit(lb, { min: 18, max: 32, maxW: stepW - 10 - tx - 20, maxH: 90 }));
      return { ...st, b, ct, stamp };
    });
    const bar = bx(prPg, "cx-box", R.x, R.y + 2 * stepH + 70, R.w, R.h - 2 * stepH - 70);
    bx(bar, "cx-head", 24, 24, null, null, `${esc(tr("Preparing"))} · #${ISSUE}`);
    const pct = bx(bar, "cx-num", R.w - 10 - 24 - 200, 14, 200, null, "0%");
    pct.style.cssText += ";font-size:60px;text-align:right";
    const btr = bx(bar, "cx-trk", 24, 90, R.w - 58, 56);
    btr.style.borderWidth = "5px";
    const bfill = h("i", "cx-fill", btr);
    bfill.style.width = "100%";

    /* board = the cover */
    const bd = T("board");
    const bdPg = page();
    speed(bdPg, 1330, 540, { period: 2.6 });
    dots(bdPg, { seed: "bd" });
    const bdSc = scaffold(bdPg, { tag: `<b>#${ISSUE}</b>${esc(tr("In this issue"))}`, title: B.topic, chap: -1, strip: false, titleMax: 72 });
    voiceLines(bdPg, bdSc, (B.board || []).map((x, k, a) => ({ id: x.id, cue: a.length > 1 && k === a.length - 1 && x.text.split(/\s+/).length <= 4 ? "punch" : null })));
    const cover = bx(bdPg, "cx-cover cx-ht lite", R.x, R.y - 6, R.w, R.h + 6);
    const CW = R.w - 12;
    const mast = bx(cover, "cx-mast", 26, 22, CW - 230, 100, esc(B.channel));
    const ibox = bx(cover, "cx-ibox", CW - 26 - 170, 18, 170, 108, `<span>${esc(tr("Issue"))}</span><b>#${ISSUE}</b><span>${esc(B.dateShort)}</span>`);
    const n = B.sections.length;
    const rowsC = Math.ceil(n / 2);
    const chapH = Math.min(84, (420 - (rowsC - 1) * 14) / rowsC);
    const chapTop = R.h - 6 - 12 - rowsC * chapH - (rowsC - 1) * 14 - 16;
    const covSlot = pick("story", "topic", "gallery-0");
    let covF = null;
    if (covSlot) {
      const sz = fitAR(covSlot, CW - 60, chapTop - 150 - 26);
      covF = frame(cover, covSlot, (CW - sz.w) / 2, 150 + (chapTop - 150 - 26 - sz.h) / 2, sz.w, sz.h, { credit: true });
    }
    const chW = (CW - 52 - 20) / 2;
    const chaps = B.sections.map((s, k) => {
      const c = bx(cover, "cx-chap", 26 + (k % 2) * (chW + 20), chapTop + Math.floor(k / 2) * (chapH + 14), chW, chapH);
      h("div", "no", c, String(k + 1));
      const lb = h("div", "lb", c, esc(s.label));
      const hl = h("div", "hl", c);
      fits.push(() => K.fit(lb, { min: 14, max: Math.min(26, chapH * 0.42), maxW: chW - 8 - 92, maxH: chapH - 8 }));
      return { c, hl };
    });
    fits.push(() => K.fit(mast, { min: 36, max: 84, maxW: CW - 260, maxH: 100 }));
    const covPow = sfx(bdPg, "NEW!", R.x + R.w - 60, R.y + 190, 70, 14, YEL);

    /* sections */
    const secs = B.sections.map((s, i) => {
      s._i = i;
      const pg = page(s.kind === "twist" ? "dark" : "");
      speed(pg, 1330, 540, { period: s.kind === "twist" ? 1.4 : 2.6, color: s.kind === "twist" ? "rgba(255,210,63,.07)" : null });
      dots(pg, { seed: "s" + i });
      const sc = scaffold(pg, { tag: `<b>${i + 1}</b>${esc(s.label)}`, titleLine: LINES[s.title.id], chap: i });
      voiceLines(pg, sc, s.lines);
      const kb = (KB[s.kind] || kKit)(s, pg);
      return { s, pg, sc, kb };
    });

    /* recap */
    const rc = T("recap");
    const rcPg = page();
    speed(rcPg, 1330, 540, { period: 2.6 });
    dots(rcPg, { seed: "rc" });
    const rcSc = scaffold(rcPg, { tag: `<b>✓</b>${esc(tr("Before you go"))}`, title: `${B.takeaways.length} ${tr("things to remember")}`, chap: n, strip: false });
    const colSlots = [poolAt(0), poolAt(4), poolAt(6)].filter(Boolean).filter((v, k, a) => a.indexOf(v) === k).slice(0, 2);
    const rcCol = colSlots.map((sl, k) => {
      const f = frame(rcPg, sl, 0, 0, 10, 10, { credit: false });
      f.el.style.rotate = k ? "3deg" : "-3deg";
      return f;
    });
    const tks = B.takeaways.slice(0, 4);
    const tkH = (R.h - (tks.length - 1) * 26) / Math.max(1, tks.length);
    const tkRows = tks.map((tk, k) => {
      const L = LINES[tk.id];
      const b = bx(rcPg, "cx-box" + (k % 2 ? " yel" : ""), R.x, R.y + k * (tkH + 26), R.w, tkH);
      burstBox(b, 10, (tkH - 10 - 110) / 2, 120, 110, k % 2 ? "#fff" : YEL, "tk" + k, { n: 11 });
      bx(b, "cx-center cx-badge", 10, (tkH - 10 - 110) / 2, 120, 110, String(k + 1));
      const sl = poolAt(k * 2 + 1);
      let rw = R.w - 10 - 150 - 24;
      if (sl) {
        const sz = fitAR(sl, 300, tkH - 10 - 36);
        frame(b, sl, R.w - 10 - 18 - sz.w, (tkH - 10 - sz.h) / 2, sz.w, sz.h, { cls: "thin" });
        rw -= sz.w + 30;
      }
      const st = L ? say(bx(b, "", 150, 0, rw, tkH - 10), L, "cx-btx") : null;
      if (st) st.el.style.textAlign = "left";
      fits.push(() => {
        if (!st) return;
        st.el.style.width = px(rw);
        K.fit(st.el, { min: 18, max: 40, maxW: rw, maxH: tkH - 10 - 30 });
        st.el.parentElement.style.top = px((tkH - 10 - st.el.offsetHeight) / 2);
      });
      return { b, st, L };
    });

    /* outro: THE END? */
    const ou = T("outro");
    const ouPg = page();
    speed(ouPg, 960, 160, { period: 1.8 });
    dots(ouPg, { seed: "ou", n: 22 });
    const endBox = bx(ouPg, "cx-center", 0, 40, W, 230);
    const endTx = h("div", "cx-endtx", endBox);
    const endCh = K.letters(endTx, tr("The end?"));
    const ouBurst = burstBox(ouPg, 120, 400, 520, 480, YEL, "ob", { n: 18, inner: 0.78 });
    const ouLines = ou ? ou.lines : [];
    const subLine = ouLines.find((l) => l.tokens.some((tk) => /subscri|सब्सक्राइब/i.test(tk.w))) || ouLines[ouLines.length - 1];
    const qLine = ouLines.length > 1 && ouLines[0] !== subLine ? ouLines[0] : null;
    const midLines = ouLines.filter((l) => l !== qLine && l !== subLine);
    let qCard = null;
    if (qLine) {
      const e = bx(ouPg, "cx-bub", 720, 300, 1140, null);
      e.style.padding = "22px 34px 26px";
      h("div", "cx-bhead", e, `${esc(tr("Comments"))} ▼`).style.margin = "0 0 12px";
      const st = say(e, qLine, "cx-btx");
      h("div", "cx-tail qa-skip see-through tl", e, TAIL.tl);
      qCard = { e, st };
    }
    const ouCaps = [...midLines, subLine].filter(Boolean).map((L, k) => {
      const e = bx(ouPg, "cx-cap" + (k % 2 ? "" : " yel"), 720, 0, 1140, null);
      e.style.padding = "16px 28px";
      const st = say(e, L, "cx-btx");
      st.el.style.textAlign = "left";
      return { e, st, L };
    });
    const subBtn = bx(ouPg, "cx-sub", 1060, 880, 460, 110, `${icon("bell")}${esc(tr("Subscribe"))}`);
    const subOn = bx(ouPg, "cx-sub on", 1060, 880, 460, 110, `${icon("check")}${esc(tr("Subscribed"))}`);
    const subPow = sfx(ouPg, "KAPOW!", 1640, 900, 84, 10, YEL);
    const endl = bx(ouPg, "cx-endl", 100, 935, 560, null, `${esc(tr("New brief every weekday"))} · ${esc(B.channel)}`);
    const ouPics = [poolAt(1), poolAt(7)].filter(Boolean).filter((v, k, a) => a.indexOf(v) === k).map((sl, k) => {
      const sz = fitAR(sl, 190, 170);
      const f = frame(ouPg, sl, k ? 1690 - sz.w / 2 : 225 - sz.w / 2, 120 - sz.h / 2 + k * 10, sz.w, sz.h, { cls: "thin" });
      f.el.style.rotate = k ? "6deg" : "-6deg";
      return f;
    });

    /* ================= measure ================= */
    await K.ready();
    K.setRoot(camEl);
    fits.forEach((f) => f());
    // hook headline + captions
    if (head) {
      head.el.style.width = "590px";
      K.fit(head.el, { min: 30, max: 92, maxW: 590, maxH: 360 });
    }
    if (c2) {
      c2.el.style.cssText += ";position:absolute;left:18px;width:534px";
      K.fit(c2.el, { min: 18, max: 40, maxW: 534, maxH: 84 });
      c2.el.style.top = px((102 - c2.el.offsetHeight) / 2);
    }
    if (c3) {
      c3.el.style.width = "672px";
      K.fit(c3.el, { min: 18, max: 46, maxW: 672, maxH: 186 });
    }
    K.fit(numT, { min: 40, max: 180, maxW: 420, maxH: 200 });
    if (f2) K.fit(dNum, { min: 40, max: 110, maxW: 200, maxH: 120 });
    // title page
    K.fit(logoTx, { min: 60, max: 150, maxW: 1640, maxH: 200 });
    issueEl.style.left = px((W - issueEl.offsetWidth) / 2);
    introSc.voice.forEach((v) => fitBubble(v.bb, 330, 26, 56));
    // workspace prompt: sized once for the full prompt, kept while typing
    typedText.textContent = B.prompt;
    const pfs = K.fit(typed, { min: 18, max: 44, maxW: 640, maxH: 100 });
    typed.style.fontSize = px(pfs);
    typedText.textContent = "";
    // recap collage
    const rcTop = (rcSc.titleBottom || 360) + 50;
    {
      const cw = rcCol.length > 1 ? (LW - 40) / 2 : LW;
      rcCol.forEach((f, k) => {
        const sz = fitAR(f.slot, cw - 10, VZB - rcTop - 10);
        f.el.style.cssText += `;left:${px(LX + k * (cw + 40) + (cw - sz.w) / 2)};top:${px(rcTop + (VZB - rcTop - sz.h) / 2)};width:${px(sz.w)};height:${px(sz.h)}`;
      });
    }
    // outro stack
    let oy = 290;
    if (qCard) {
      qCard.st.el.style.width = px(1140 - 10 - 68);
      K.fit(qCard.st.el, { min: 22, max: 46, maxW: 1072, maxH: 150 });
      oy = 290 + qCard.e.offsetHeight + 30;
    }
    const capRoom = 850 - oy;
    ouCaps.forEach((c) => {
      c.st.el.style.width = px(1140 - 10 - 56);
      K.fit(c.st.el, { min: 20, max: 40, maxW: 1074, maxH: Math.max(40, capRoom / Math.max(1, ouCaps.length) - 42) });
      c.e.style.top = px(oy);
      oy += c.e.offsetHeight + 22;
    });
    [qCard && qCard.st, ...ouCaps.map((c) => c.st)].filter(Boolean).forEach((st) => void st);
    // rects for the cursor
    secs.forEach((sp) => sp.kb.items.forEach((x) => (x.rect = K.rectOf(x.el))));
    chaps.forEach((c) => (c.rect = K.rectOf(c.c)));
    const goRect = K.rectOf(goB);
    const subRect = K.rectOf(subBtn);

    /* ================= schedule ================= */
    const MS = 180;
    const narrPos = (t, dur = 0.6, ease = "springSoft") => Q(t, () => host.place(t, dur, NARR.cx, NARR.cy, 1, ease));

    /* ---- hook: the splash page ---- */
    const t0 = hk.start;
    set(hookPg, { visibility: "visible" }, 0);
    Q(0, () => host.place(0, 0.001, -160, 1180, 1));
    Q(0, () => set(narr, { opacity: 0 }, 0));
    Q(0, () => set(plate, { opacity: 0 }, 0));
    flashAt(flash, t0 + 0.02, 1);
    cue(t0 + 0.05, "boom", 1);
    if (heroB) anim(heroB, [{ opacity: 0, scale: 0.2, rotate: "-40deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], t0 + 0.05, 0.45, { ease: "spring" });
    if (heroF) {
      slam(heroF.el, t0 + 0.08, { from: 2.2, rot: "-9deg", to: "-1.5deg" });
      kenBurns(heroF.img, t0, hk.end - t0 + 1);
    }
    popSfx(boomW, t0 + 0.2, 2.2, false);
    shakeEl(book, t0 + 0.2, 22);
    anim(shout, [{ opacity: 0, scale: 0.1, rotate: "20deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], t0 + 0.35, 0.4, { ease: "spring" });
    cue(t0 + 0.35, "whoosh", 0.8);
    if (head) {
      head.spans.forEach((sp, k) => anim(sp, [{ opacity: 0, scale: 1.9 }, { opacity: 1, scale: 1 }], l1.tokens[k].s - 0.06, 0.2, { ease: "out" }));
      K.karaoke(head.spans, K.wordBoxes(head.spans), head.mark, l1, { dim: "var(--ink)", ink: "var(--ink)", color: "var(--accent)" });
    }
    // the owl leaps in as the hero and reacts
    Q(t0 + 0.9, () => host.assemble(t0 + 0.9));
    Q(t0 + 0.9, () => host.place(t0 + 0.9, 0.42, 330, 560, 1.35, "out"));
    Q(t0 + 1.32, () => host.place(t0 + 1.32, 0.4, NARR.cx, NARR.cy, 1, "spring"));
    Q(t0 + 1.25, () => anim(narr, [{ opacity: 0, scale: 0.3, rotate: "-12deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], t0 + 1.25, 0.4, { ease: "spring" }));
    Q(t0 + 1.4, () => anim(plate, [{ opacity: 0, translate: "0 -30px" }, { opacity: 1, translate: "0 0" }], t0 + 1.4, 0.35, { ease: "spring" }));
    Q(t0 + 1.75, () => host.react(t0 + 1.75, "wow"));
    if (l2) {
      const a = l2.start - 0.15;
      anim(numB, [{ opacity: 0, scale: 0.1, rotate: "-30deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], a, 0.4, { ease: "spring" });
      anim(numT, [{ opacity: 0, scale: 2.6 }, { opacity: 1, scale: 1 }], a + 0.05, 0.3, { ease: "out" });
      if (f1) K.countUp(numT, f1.big, a + 0.05, 0.9);
      slam(cap2, a + 0.25, { from: 1.4, rot: "4deg", to: "-1deg" });
      if (c2) sing(c2);
      popSfx(powW, a + 0.1, 2.2, false);
      cue(a, "boom", 1);
      shakeEl(book, a + 0.12, 18);
      Q(a + 0.3, () => host.react(a + 0.3, "money"));
      K.burst(hookPg, 730, 800, a + 0.2, { n: 22, dist: 330, colors: [ACC, YEL, CYA, "#fff"] });
    } else [numB, numT, cap2].forEach((e) => set(e, { opacity: 0 }, 0));
    if (l3) {
      const a = l3.start - 0.2;
      slam(pD, a, { from: 1.6, rot: "-6deg", to: "1deg" });
      cue(a, "boom", 0.8);
      if (f2) K.countUp(dNum, f2.big, a + 0.1, 0.7);
      anim(dMonos, [{ opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1 }], a + 0.2, 0.3, { stagger: 0.07, ease: "spring" });
      if (c3) sing(c3);
      const idx = l3.tokens.findIndex((tk, k) => k > 0 && /[.!?।]$/.test(l3.tokens[k - 1].w));
      const tw = idx > 0 ? l3.tokens[idx].s : l3.start + 1.2;
      popSfx(twW, tw, 2.5, "boom");
      shakeEl(book, tw + 0.05, 14);
      Q(tw, () => host.react(tw, "hmm"));
    } else set(pD, { opacity: 0 }, 0);

    /* ---- boot + intro: the title page ---- */
    const bt0 = bt ? bt.start : hk.end;
    turn(hookPg, tp, bt0 - 0.55, 0.85);
    const lg = bt0 + 0.25;
    anim(logoCh, [{ opacity: 0, scale: 2.6, translate: "0 -60px" }, { opacity: 1, scale: 1, translate: "0 0" }], lg, 0.24, { stagger: 0.045, ease: "out" });
    logoCh.forEach((c, k) => (k % 3 === 0 ? cue(lg + k * 0.045, "tick", 0.5) : null));
    loop(logoTx, [{ rotate: "-1.2deg", scale: 1 }, { rotate: "1deg", scale: 1.02 }], lg + 1, 2.4, { direction: "alternate" });
    slam(issueEl, lg + 0.7, { from: 1.8, rot: "6deg", to: "-1.5deg" });
    popSfx(wham, lg + 0.75, 1.6, "boom");
    shakeEl(book, lg + 0.75, 12);
    anim(heroBurst, [{ opacity: 0, scale: 0.2, rotate: "-40deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], (it0 ? it0.start : lg + 1.5) - 0.1, 0.45, { ease: "spring" });
    loop(heroBurst, [{ rotate: "0deg" }, { rotate: "8deg" }], (it0 ? it0.start : lg) + 0.5, 3, { direction: "alternate" });
    const iS = it0 ? it0.start : bt0 + 2;
    Q(iS - 0.1, () => anim(narr, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.6 }], iS - 0.1, 0.3, { fill: "forwards" }));
    Q(iS - 0.1, () => anim(plate, [{ opacity: 1 }, { opacity: 0 }], iS - 0.1, 0.25, { fill: "forwards" }));
    Q(iS, () => host.place(iS, 0.55, 430, 725, 1.55, "spring"));
    Q(iS + 0.4, () => host.react(iS + 0.4, "yay"));
    if (topicF) {
      const tt = it0 && it0.lines[1] ? it0.lines[1].start : iS + 1;
      slam(topicF.el, tt - 0.1, { from: 1.8, rot: "10deg", to: "3deg" });
      kenBurns(topicF.img, tt, 12);
      cue(tt, "pop", 0.6);
    }
    playVoice(introSc, ws ? ws.start : iS + 8, { host, book });
    if (it0) {
      it0.lines.forEach((L, k) => {
        if (k === 1) Q(L.start + 0.3, () => host.morph(L.start + 0.3, "star"));
        if (k === 2) Q(L.start - 0.1, () => host.morph(L.start - 0.1, "owl"));
      });
    }

    /* ---- workspace: pick the adventure, type it, GO! ---- */
    const w0 = ws ? ws.start : iS + 8;
    turn(tp, wsPg, w0 - 0.3, 0.85);
    Q(w0 + 0.2, () => host.place(w0 + 0.2, 0.7, NARR.cx, NARR.cy, 1, "springSoft"));
    Q(w0 + 0.5, () => anim(narr, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], w0 + 0.5, 0.35, { ease: "spring", fill: "forwards" }));
    Q(w0 + 0.6, () => anim(plate, [{ opacity: 0 }, { opacity: 1 }], w0 + 0.6, 0.25, { fill: "forwards" }));
    enterScaffold(wsSc, w0 + 0.55);
    slam(sBox, w0 + 0.7, { from: 1.3, rot: "3deg" });
    wsPics.forEach((f, k) => {
      slam(f.el, w0 + 0.9 + k * 0.15, { from: 1.6, rot: k % 2 ? "8deg" : "-8deg", to: k % 2 ? "2deg" : "-2deg" });
      kenBurns(f.img, w0, (pr ? pr.end : w0 + 10) - w0);
    });
    anim(sugEls, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], w0 + 1.3, 0.35, { stagger: 0.08, ease: "spring" });
    playVoice(wsSc, pr ? pr.start : w0 + 8, { host, book });
    const typing = (ws && ws.typing) || [];
    const tS = typing[0] ?? w0 + 2;
    const tE = typing[typing.length - 1] ?? w0 + 4;
    typing.forEach((tt, k) => (k % 2 === 0 ? cue(tt, "key", 0.7) : null));
    hook((t) => {
      let k = 0;
      while (k < typing.length && typing[k] <= t) k++;
      typedText.textContent = B.prompt.slice(0, k);
      caret.style.opacity = t < tS - 0.4 ? 0 : t <= tE + 0.3 || Math.floor(t * 2.4) % 2 === 0 ? 1 : 0;
    });
    Q(tS - 0.3, () => host.morph(tS - 0.3, "search"));
    cur.to(0, 0.01, 1500, 1200);
    Q(w0 + 0.8, () => cur.show(w0 + 0.8));
    cur.to(w0 + 0.8, 0.8, 1300, 760);
    const press = tE + 0.45;
    cur.to(press - 0.75, 0.6, goRect.cx + 10, goRect.cy + 10).click(press);
    anim(goB, [{ scale: 1 }, { scale: 0.82 }, { scale: 1.12 }, { scale: 1 }], press - 0.04, 0.4, { ease: "out" });
    popSfx(goPow, press + 0.05, 1.0, "boom");
    K.burst(wsPg, goRect.cx, goRect.cy, press + 0.05, { n: 20, dist: 260 });
    Q(press + 0.1, () => host.react(press + 0.1, "fire"));
    Q(press + 0.9, () => host.morph(press + 0.9, "owl"));

    /* ---- prep: meanwhile, in the newsroom ---- */
    const p0 = pr ? pr.start : press + 2;
    const p1 = pr ? pr.end : p0 + 8;
    turn(wsPg, prPg, p0 - 0.1, 0.85);
    cur.to(p0 - 0.7, 0.5, 1840, 1010).to(p0 - 0.1, 0.85, 400, 1000);
    enterScaffold(prSc, p0 + 0.65);
    playVoice(prSc, bd ? bd.start : p1, { host, book });
    const work0 = p0 + 1.0;
    const work1 = p1 - 1.2;
    const per = (work1 - work0) / steps.length;
    steps.forEach((st, k) => {
      slam(st.b, p0 + 0.75 + k * 0.12, { from: 1.4, rot: k % 2 ? "5deg" : "-5deg" });
      const a = work0 + k * per;
      const b = a + per;
      hook((t) => (st.ct.textContent = t < a ? "0" : String(Math.round(easeOut(prog(t, a, b - 0.15)) * st.n))));
      anim(st.stamp, [{ opacity: 0, scale: 2.8, rotate: "-25deg" }, { opacity: 1, scale: 1, rotate: "-7deg" }], b - 0.1, 0.28, { ease: "out" });
      cue(b - 0.05, "tick", 0.7);
      Q(a, () => host.morph(a, st.shape));
    });
    anim(bar, [{ opacity: 0, translate: "0 80px" }, { opacity: 1, translate: "0 0" }], p0 + 1.0, 0.4, { ease: "spring" });
    anim(bfill, [{ scale: "0 1" }, { scale: "1 1" }], work0, work1 - work0 + 0.2, { ease: "inOut" });
    hook((t) => (pct.textContent = Math.round(easeInOut(prog(t, work0, work1 + 0.2)) * 100) + "%"));
    Q(work1 + 0.3, () => host.morph(work1 + 0.3, "check"));
    Q(work1 + 0.35, () => host.react(work1 + 0.35, "yay"));
    Q(p1 - 0.3, () => host.morph(p1 - 0.3, "owl"));

    /* ---- board: the cover ---- */
    const b0 = bd ? bd.start : p1;
    const b1 = bd ? bd.end : b0 + 10;
    turn(prPg, bdPg, b0 - 0.1, 0.85);
    cur.to(b0 - 0.7, 0.5, 1840, 1010).to(b0 - 0.1, 0.85, 700, 1000);
    enterScaffold(bdSc, b0 + 0.65);
    anim(cover, [{ opacity: 0, scale: 0.6, rotate: "8deg" }, { opacity: 1, scale: 1, rotate: "1deg" }], b0 + 0.8, 0.5, { ease: "spring" });
    cue(b0 + 0.8, "boom", 0.7);
    slam(mast, b0 + 1.1, { from: 2, rot: "-6deg" });
    slam(ibox, b0 + 1.3, { from: 2, rot: "12deg", to: "4deg" });
    if (covF) kenBurns(covF.img, b0, b1 - b0 + 1);
    anim(chaps.map((c) => c.c), [{ opacity: 0, translate: "0 50px" }, { opacity: 1, translate: "0 0" }], b0 + 1.4, 0.35, { stagger: 0.07, ease: "spring" });
    popSfx(covPow, b0 + 1.6, 3, "pop");
    playVoice(bdSc, b1, { host, book });
    const BL = bd && bd.lines[0];
    (BL && BL.marks ? BL.marks : []).forEach((mk) => {
      const ci = B.sections.findIndex((s) => s.id === mk.key);
      if (ci < 0) return;
      const c = chaps[ci];
      const t = (BL.tokens[mk.at] || BL.tokens[0]).s;
      cur.to(t - 0.45, 0.45, c.rect.x + c.rect.w * 0.7, c.rect.y + c.rect.h * 0.6);
      anim(c.hl, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], t - 0.05, 1.2, { ease: "inOut" });
      pulse(c.c, t - 0.05, 1.06);
      cue(t, "tick", 0.5);
    });
    Q(BL ? BL.start + 0.3 : b0 + 2, () => host.morph(BL ? BL.start + 0.3 : b0 + 2, "film"));
    Q(b1 - 1.0, () => host.morph(b1 - 1.0, "owl"));

    /* ---- sections ---- */
    let prevPg = bdPg;
    secs.forEach((sp, i) => {
      const { s, pg, sc, kb } = sp;
      const blk = T(`sec-${i}`);
      const S = blk.start;
      const Eb = blk.end;
      const tt = S + 0.25;
      cur.to(tt - 0.6, 0.5, 1840, 1010).click(tt - 0.05, "click");
      cur.to(tt, 0.85, 420, 1000);
      turn(prevPg, pg, tt, 0.85);
      prevPg = pg;
      const c0 = tt + 0.8;
      enterScaffold(sc, c0);
      kb.items.forEach((x) => x.pre && x.pre());
      kb.enter.forEach((e, k) => slam(e, c0 + 0.25 + k * 0.12, { from: 1.35, rot: k % 2 ? "4deg" : "-4deg" }));
      cue(c0 + 0.3, "pop", 0.4);
      const tLine = LINES[s.title.id];
      if (sc.tt.spans) sing(sc.tt);
      playVoice(sc, Eb + 0.3, { host, book });
      Q(tLine.start - 0.1, () => host.morph(tLine.start - 0.1, K.KIND_SHAPE[s.kind] || "star"));
      const re = kb.react !== undefined ? kb.react : K.KIND_REACT[s.kind];
      if (re) Q(c0 + 0.4, () => host.react(c0 + 0.4, re));
      // reveal items on their cue (uncued ones follow the previous one)
      const ct = cueTimes(s);
      let prevT = tLine.start + 0.6;
      kb.items.forEach((x) => {
        const cued = ct[x.key] != null;
        const t = Math.min(cued ? ct[x.key] : prevT + 0.5, Eb - 2.2);
        prevT = t;
        x.show(t);
        if (cued && x.rect && s.kind !== "twist") cur.to(t - 0.5, 0.5, x.rect.x + x.rect.w * 0.82, x.rect.y + Math.min(x.rect.h * 0.5, 90));
        if (s.kind === "people" && cued) Q(t + 0.15, () => host.hop(t + 0.15));
        if (s.kind === "numbers" && cued) K.burst(pg, x.rect.cx, x.rect.cy, t + 0.3, { n: 14, dist: 220, sound: false });
      });
      if (kb.twist) {
        const tw = ct.twist ?? tLine.end + 1;
        // blackout beat, then the slam
        flashAt(flash, tw - 0.02, 1);
        shakeEl(book, tw + 0.05, 26);
        Q(tw + 0.05, () => host.react(tw + 0.05, "wow"));
        K.burst(pg, R.x + R.w / 2, R.y + R.h / 2, tw + 1.1, { n: 30, dist: 480, colors: [ACC, YEL, CYA, "#fff"] });
        shakeEl(book, tw + 1.1, 14);
      }
      Q(Eb - 1.0, () => host.morph(Eb - 1.0, "owl"));
    });

    /* ---- recap ---- */
    const r0 = rc ? rc.start : total - 20;
    const r1 = rc ? rc.end : r0 + 10;
    cur.to(r0 - 0.4, 0.5, 1840, 1010);
    turn(prevPg, rcPg, r0 + 0.1, 0.85);
    cur.to(r0 + 0.1, 0.85, 420, 1000);
    enterScaffold(rcSc, r0 + 0.9);
    rcCol.forEach((f, k) => {
      slam(f.el, r0 + 1.1 + k * 0.2, { from: 1.8, rot: k ? "12deg" : "-12deg", to: k ? "3deg" : "-3deg" });
      kenBurns(f.img, r0, r1 - r0 + 1);
    });
    tkRows.forEach((r, k) => {
      slam(r.b, r0 + 1.0 + k * 0.15, { from: 1.3, rot: k % 2 ? "3deg" : "-3deg" });
      if (r.st) {
        sing(r.st);
        pulse(r.b, r.L.start - 0.1, 1.025);
        const rr = K.rectOf(r.b);
        cur.to(r.L.start - 0.5, 0.5, rr.x + rr.w * 0.6, rr.y + rr.h * 0.5);
      }
    });
    Q(r0 + 1.2, () => host.morph(r0 + 1.2, "check"));
    Q(r0 + 1.6, () => host.react(r0 + 1.6, "yay"));
    Q(r1 - 0.8, () => host.morph(r1 - 0.8, "owl"));

    /* ---- outro: THE END? ---- */
    const o0 = ou ? ou.start : r1;
    turn(rcPg, ouPg, o0 + 0.05, 0.85);
    Q(o0 + 0.2, () => anim(narr, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.6 }], o0 + 0.2, 0.3, { fill: "forwards" }));
    Q(o0 + 0.2, () => anim(plate, [{ opacity: 1 }, { opacity: 0 }], o0 + 0.2, 0.25, { fill: "forwards" }));
    Q(o0 + 0.5, () => host.place(o0 + 0.5, 0.6, 380, 640, 1.55, "spring"));
    anim(endCh, [{ opacity: 0, scale: 3, rotate: "-20deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], o0 + 0.9, 0.26, { stagger: 0.06, ease: "out" });
    cue(o0 + 0.9, "boom", 0.9);
    shakeEl(book, o0 + 1.2, 18);
    loop(endTx, [{ rotate: "-1.5deg" }, { rotate: "1.5deg" }], o0 + 1.6, 1.8, { direction: "alternate" });
    anim(ouBurst, [{ opacity: 0, scale: 0.2, rotate: "-40deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], o0 + 0.6, 0.45, { ease: "spring" });
    loop(ouBurst, [{ rotate: "0deg" }, { rotate: "10deg" }], o0 + 1.2, 2.5, { direction: "alternate" });
    ouPics.forEach((f, k) => {
      slam(f.el, o0 + 1.2 + k * 0.15, { from: 2, rot: k ? "20deg" : "-20deg", to: k ? "6deg" : "-6deg" });
      kenBurns(f.img, o0, total - o0);
    });
    if (qCard) {
      popIn(qCard.e, qLine.start - 0.3, { rot: "3deg" });
      sing(qCard.st);
      Q(qLine.start + 0.3, () => host.react(qLine.start + 0.3, "hmm"));
    }
    ouCaps.forEach((c) => {
      slam(c.e, c.L.start - 0.25, { from: 1.4, rot: "-3deg" });
      sing(c.st);
    });
    cur.to(o0 + 0.3, 0.9, 1500, 1040);
    const si = subLine ? subLine.tokens.findIndex((tk) => /subscri|सब्सक्राइब/i.test(tk.w)) : -1;
    const subT = subLine ? (si >= 0 ? subLine.tokens[si].e : subLine.end) : total - 2;
    slam(subBtn, (subLine ? subLine.start : subT - 1) - 0.3, { from: 1.8, rot: "-8deg" });
    cur.to(subT - 0.6, 0.6, subRect.cx + 40, subRect.cy + 10).click(subT + 0.1);
    anim(subBtn, [{ opacity: 1 }, { opacity: 0 }], subT + 0.18, 0.12, { fill: "forwards" });
    anim(subOn, [{ opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1 }], subT + 0.2, 0.35, { ease: "spring" });
    popSfx(subPow, subT + 0.2, 2.5, "chime");
    K.burst(ouPg, subRect.cx, subRect.cy, subT + 0.2, { n: 28, dist: 320 });
    Q(subT + 0.25, () => host.react(subT + 0.25, "love"));
    Q(subT + 1.2, () => host.morph(subT + 1.2, "heart"));
    Q(subT + 2.4, () => host.morph(subT + 2.4, "owl"));
    anim(endl, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], subT + 0.6, 0.4);
    void MS;

    flush();
    // ambient bob that no reaction overrides (the kit's own bob is replaced by the first reaction)
    loop(host.el.querySelector(".m-box"), [{ translate: "0 0" }, { translate: "0 -5px" }], 0, 1.3, { direction: "alternate" });
  }

  /* ================================================================== */
  /* ======================== VERTICAL (9:16) ========================= */
  /* ================================================================== */
  async function buildVertical() {
    const camEl = h("div", "cam cx-cam", stage);
    const book = h("div", "cx-book", camEl);
    const ui = h("div", "cx-ui", camEl);
    const bg = h("div", "cx-page", book);
    speed(bg, 540, 700, { period: 2.2, size: 4200 });
    dots(bg, { seed: "vbg", n: 22 });
    const flash = bx(ui, "qa-skip see-through", 0, 0, W, H);
    flash.style.cssText += ";background:#fff;z-index:90;opacity:0";
    const V = { x: 60, w: 880, hy: 228, pzY: 336, pzH: 715, bzB: 1372, nx: 60, ny: 1392, ns: 246, cz: { x: 334, y: 1418, w: 606, h: 218 } };
    const NC = { x: V.nx + V.ns / 2, y: V.ny + V.ns / 2 };
    const narr = bx(ui, "cx-narr", V.nx, V.ny, V.ns, V.ns);
    speed(narr, V.ns / 2, V.ns / 2, { size: 900, period: 3 });
    const host = K.mascot(ui, { size: 196 });
    const cur = K.cursor(ui);
    const SW = V.w;
    const SH = V.pzH;

    function group() {
      const g = h("div", "cx-vg", book);
      return g;
    }
    function head(g, html) {
      return bx(g, "cx-vhead", V.x, V.hy, null, null, html);
    }
    function pz(g) {
      return bx(g, "cx-vpz", V.x, V.pzY, SW, SH);
    }
    function slide(p) {
      return bx(p, "cx-vsl", 0, 0, SW, SH);
    }
    /* slides */
    function picSlide(p, slot, title, meta, o = {}) {
      const sl = slide(p);
      const capH = title ? o.capH || 150 : 0;
      const sz = fitAR(slot, SW - 30, SH - capH - (capH ? 34 : 20));
      const gh = sz.h + (capH ? capH + 24 : 0);
      const y0 = (SH - gh) / 2;
      const f = frame(sl, slot, (SW - sz.w) / 2, y0, sz.w, sz.h, { credit: true });
      let tt = null;
      if (title) {
        const cap = bx(sl, "cx-box yel", 0, y0 + sz.h + 24, SW - 10, capH);
        tt = bx(cap, "cx-itt", 22, 14, SW - 10 - 10 - 44, null, esc(title));
        if (meta) bx(cap, "cx-meta", 22, capH - 10 - 34, SW - 64, null, esc(meta));
        fits.push(() => K.fit(tt, { min: 22, max: 44, maxW: SW - 64, maxH: capH - 10 - 14 - (meta ? 40 : 10) }));
      }
      return { el: sl, img: f.img, show: (t) => kenBurns(f.img, t - 0.5, 12) };
    }
    function textSlide(p, big, small, fill) {
      const sl = slide(p);
      burstBox(sl, 20, 40, SW - 50, SH - 150, fill || YEL, "ts" + big, { n: 18, inner: 0.78 });
      const b = bx(sl, "cx-center cx-num", 150, 150, SW - 310, SH - 370, esc(big));
      const s = small ? bx(sl, "cx-box", 60, SH - 140, SW - 130, 110) : null;
      const st = s ? bx(s, "cx-center cx-lab", 10, 0, SW - 130 - 30, 100, esc(small)) : null;
      fits.push(() => {
        K.fit(b, { min: 40, max: 220, maxW: SW - 310, maxH: SH - 370 });
        if (st) K.fit(st, { min: 18, max: 40, maxW: SW - 160, maxH: 96 });
      });
      return {
        el: sl,
        show(t) {
          if (/\d/.test(big)) K.countUp(b, big, t, 0.9);
          slam(b, t - 0.05, { from: 2.2, rot: "-10deg" });
          K.burst(p, SW / 2, SH / 2, t + 0.2, { n: 18, dist: 300, sound: false });
          cue(t, "rise", 0.5);
        },
      };
    }
    function cardSlide(p, person, k) {
      const sl = slide(p);
      const c = tradingCard(sl, person, k, 80, 0, SW - 160 - 10, SH - 12, { scale: 1.5 });
      return { el: sl, show: (t) => c.flip(t + 0.15), card: c };
    }
    function factsSlide(p, facts) {
      const sl = slide(p);
      const n = Math.min(5, facts.length);
      const fh = (SH - 10 - (n - 1) * 18) / n;
      const rows = facts.slice(0, n).map((f, k) => {
        const b = bx(sl, "cx-box" + (k % 2 ? " yel" : ""), 0, k * (fh + 18), SW - 10, fh);
        bx(b, "cx-fl", 22, 12, SW - 60, null, esc(tr(f.label))).style.fontSize = "24px";
        const fv = bx(b, "cx-fv", 22, 44, SW - 64, null, esc(f.value));
        fits.push(() => K.fit(fv, { min: 18, max: 46, maxW: SW - 64, maxH: fh - 10 - 50 }));
        set(b, { opacity: 0 }, 0);
        return b;
      });
      return { el: sl, rows, show: () => {} };
    }
    function barsSlide(p, themes) {
      const sl = slide(p);
      const b = bx(sl, "cx-box yel cx-ht", 0, 0, SW - 10, SH - 12);
      bx(b, "cx-head inv", 24, 24, null, null, esc(tr("Buzz-o-meter"))).style.fontSize = "36px";
      const th = themes.slice(0, 5);
      const max = Math.max(1, ...th.map((x) => x.count));
      const rh = (SH - 12 - 10 - 130) / Math.max(1, th.length);
      const rows = th.map((x, k) => {
        const r = bx(b, "cx-row", 24, 120 + k * rh, SW - 70, rh - 20);
        const tm = h("span", "tm", r, esc(x.term));
        tm.style.cssText = "width:270px;font-size:34px";
        const tk = h("i", "cx-trk", r);
        tk.style.height = "44px";
        const f = h("i", "cx-fill", tk);
        f.style.width = `${(x.count / max) * 100}%`;
        f.style.background = k === 0 ? ACC : k % 2 ? CYA : "#fff";
        const nn = h("span", "n", r, "0");
        nn.style.cssText = "width:80px;font-size:44px";
        return { f, nn, count: x.count };
      });
      return {
        el: sl,
        show(t) {
          rows.forEach((r, k) => {
            anim(r.f, [{ scale: "0 1" }, { scale: "1 1" }], t + k * 0.15, 0.8);
            hook((tt) => (r.nn.textContent = Math.round(easeOut(prog(tt, t + k * 0.15, t + k * 0.15 + 0.8)) * r.count)));
          });
          cue(t, "rise", 0.5);
        },
      };
    }
    function searchSlide(p, searches) {
      const sl = slide(p);
      const b = bx(sl, "cx-box", 0, 0, SW - 10, SH - 12);
      bx(b, "cx-head inv", 24, 24, null, null, esc(tr("What people search"))).style.fontSize = "34px";
      const inp = bx(b, "cx-input", 24, 110, SW - 68, 100);
      const q = h("div", "cx-typed", inp);
      const qtx = h("span", "", q);
      h("span", "cx-caret", q);
      const query = searches[0] || B.topic.toLowerCase();
      q.style.width = px(SW - 120);
      fits.push(() => {
        qtx.textContent = query;
        const fs = K.fit(q, { min: 20, max: 46, maxW: SW - 120, maxH: 90 });
        q.style.fontSize = px(fs);
        qtx.textContent = "";
      });
      const sg = searches.slice(1, 5).map((x, k) => {
        const e = bx(b, "cx-sugg", 24 + (k % 2) * 24, 250 + k * 104, SW - 120, null, `${icon("search")} <b>${esc(x)}</b>`);
        e.style.fontSize = "32px";
        set(e, { opacity: 0 }, 0);
        return e;
      });
      return {
        el: sl,
        show(t) {
          hook((tt) => (qtx.textContent = query.slice(0, Math.floor(clamp((tt - t) / 0.04, 0, query.length)))));
          for (let k = 0; k < query.length; k += 2) cue(t + k * 0.04, "key", 0.4);
          sg.forEach((e, k) => popIn(e, t + query.length * 0.04 + 0.1 + k * 0.18, { from: 0.3 }));
        },
      };
    }
    function twistSlide(p, v) {
      const sl = slide(p);
      const dark = bx(sl, "cx-box blk", 0, 0, SW - 10, SH - 12);
      speed(dark, SW / 2, SH / 2, { color: "rgba(255,210,63,.13)", period: 1.4, size: 2400 });
      const mw = bx(dark, "cx-center cx-meanw", 0, 0, SW - 20, SH - 22, esc(tr("Meanwhile…")));
      const kb = burstBox(dark, 20, 40, SW - 60, SH - 100, ACC, "vkb", { n: 22, inner: 0.7, stroke: "#fff" });
      const kbw = sfx(dark, tr("KA-BOOM!"), (SW - 20) / 2, (SH - 22) / 2, 150, -8, YEL);
      const card = bx(dark, "cx-burst", 0, 0, SW - 20, SH - 22);
      burstBox(card, 30, 70, SW - 80, SH - 200, YEL, "vtw", { n: 20, inner: 0.8 });
      const kick = bx(card, "cx-twk", 0, 26, null, null, esc(tr(v.kicker || "Plot twist")));
      const big = bx(card, "cx-center cx-twbig", 130, 200, SW - 280, 230, esc(v.big || ""));
      const slot = pick(v.slot, "gallery-7", "story");
      let f = null;
      if (slot) {
        const sz = fitAR(slot, 380, 190);
        f = frame(card, slot, (SW - 20 - sz.w) / 2, SH - 22 - sz.h - 18, sz.w, sz.h, { credit: true });
      }
      const sm = bx(card, "cx-center cx-twsm", 120, 440, SW - 260, 54, esc(v.small || ""));
      sm.style.color = INK;
      fits.push(() => {
        K.fit(big, { min: 40, max: 120, maxW: SW - 280, maxH: 230 });
        kick.style.left = px((SW - 20 - kick.offsetWidth) / 2);
        K.fit(sm, { min: 16, max: 30, maxW: SW - 260, maxH: 54 });
      });
      set(kb, { opacity: 0 }, 0);
      set(card, { opacity: 0 }, 0);
      return {
        el: sl,
        twist: true,
        show(t) {
          anim(mw, [{ opacity: 1 }, { opacity: 0 }], t - 0.1, 0.1, { fill: "forwards" });
          anim(kb, [{ opacity: 0, scale: 0.2, rotate: "-30deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], t - 0.05, 0.35, { ease: "out" });
          anim(kb, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.6 }], t + 0.9, 0.3, { fill: "forwards" });
          popSfx(kbw, t, 0.9, "boom");
          anim(card, [{ opacity: 0, scale: 0.4, rotate: "8deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], t + 0.95, 0.45, { ease: "spring" });
          if (f) kenBurns(f.img, t + 1, 8);
          cue(t + 0.95, "boom", 0.9);
        },
      };
    }
    function listSlide(p, items, head0) {
      const sl = slide(p);
      const n = Math.max(1, Math.min(3, items.length));
      const ih = (SH - 12 - (n - 1) * 22) / n;
      const rows = items.slice(0, n).map((it, k) => {
        const b = bx(sl, "cx-box" + (k % 2 ? " yel" : ""), 0, k * (ih + 22), SW - 10, ih);
        burstBox(b, 12, (ih - 10 - 120) / 2, 130, 120, k % 2 ? "#fff" : YEL, "vl" + k, { n: 11 });
        bx(b, "cx-center cx-badge", 12, (ih - 10 - 120) / 2, 130, 120, String(k + 1));
        const tt = bx(b, "cx-itt", 165, 20, SW - 10 - 190, null, esc(it.title));
        const bd = it.body ? bx(b, "cx-itb", 165, 20, SW - 10 - 190, null, esc(it.body)) : null;
        fits.push(() => {
          K.fit(tt, { min: 20, max: 44, maxW: SW - 200, maxH: bd ? ih * 0.45 : ih - 50 });
          if (bd) {
            bd.style.top = px(20 + tt.offsetHeight + 8);
            K.fit(bd, { min: 16, max: 28, maxW: SW - 200, maxH: ih - 10 - 20 - tt.offsetHeight - 8 - 14 });
          }
        });
        return b;
      });
      void head0;
      return { el: sl, rows, show: () => {} };
    }
    function coverSlide(p, s) {
      const slot = pick("topic", "story", "gallery-0");
      if (slot) return picSlide(p, slot, null, null);
      return textSlide(p, s.label, B.topic, YEL);
    }
    /** slides for one beat; byKey maps a cue to {slide, show(t)} */
    function beatSlides(s, p) {
      const v = s.visual;
      const by = {};
      let main = null;
      const k = s.kind;
      if (k === "story") {
        const slot = pick("story", "topic", "gallery-0");
        main = slot ? picSlide(p, slot, v.lead.title, `${v.lead.source} · ${v.lead.ago}`, { capH: 170 }) : textSlide(p, v.lead.source, v.lead.title, YEL);
        by.lead = { slide: main, show: main.show };
        const cv = textSlide(p, String(v.outlets), tr("outlets"), YEL);
        by.coverage = { slide: cv, show: cv.show };
      } else if (k === "profile") {
        const slot = pick(v.image, "portrait", "topic", "logo");
        main = slot ? picSlide(p, slot, v.description || B.topic, null, { capH: 130 }) : textSlide(p, B.topic, v.description, CYA);
        const fs = factsSlide(p, v.facts || []);
        fs.rows.forEach((r, j) => (by[`fact-${j}`] = { slide: fs, show: (t) => (slam(r, t - 0.1, { from: 1.4, rot: j % 2 ? "4deg" : "-4deg" }), cue(t, "tick", 0.5)) }));
      } else if (k === "people") {
        const ppl = v.people || [];
        const firstSlot = ppl.map((x) => x.slot).find((x) => x && IMG[x]);
        main = firstSlot ? null : coverSlide(p, s);
        ppl.slice(0, 6).forEach((pp, j) => {
          const cs = cardSlide(p, pp, j);
          by[`person-${j}`] = { slide: cs, show: cs.show };
        });
        if (!main) main = by["person-0"] ? by["person-0"].slide : coverSlide(p, s);
      } else if (k === "numbers") {
        (v.stats || []).forEach((st, j) => {
          const ts = textSlide(p, st.big, tr(st.small), [YEL, CYA, "#fff"][j % 3]);
          by[`stat-${j}`] = { slide: ts, show: ts.show };
        });
        main = coverSlide(p, s);
      } else if (k === "trends") {
        const slot = pick("trends", "topic");
        main = slot ? picSlide(p, slot, null, null) : coverSlide(p, s);
        const bs = barsSlide(p, v.themes || []);
        by.bars = { slide: bs, show: bs.show };
        if ((v.searches || []).length) {
          const ss = searchSlide(p, v.searches);
          by.search = { slide: ss, show: ss.show };
        }
      } else if (k === "gallery") {
        (v.items || []).forEach((it, j) => {
          const ps = it.slot && IMG[it.slot] ? picSlide(p, it.slot, it.title, `${it.source} · ${it.ago}`, { capH: 190 }) : textSlide(p, String(j + 1), it.title, YEL);
          by[`pic-${j}`] = { slide: ps, show: ps.show };
        });
        main = by["pic-0"] ? by["pic-0"].slide : coverSlide(p, s);
      } else if (k === "drivers") {
        (v.drivers || []).forEach((d, j) => {
          const slot = IMG[`driver-${j}`] ? `driver-${j}` : null;
          const ds = slot ? picSlide(p, slot, d.title, `${d.source} · ${d.ago}`, { capH: 190 }) : textSlide(p, d.category, d.title, CYA);
          by[`driver-${j}`] = { slide: ds, show: ds.show };
        });
        main = by["driver-0"] ? by["driver-0"].slide : coverSlide(p, s);
      } else if (k === "twist") {
        main = twistSlide(p, v);
        by.twist = { slide: main, show: main.show };
      } else if (k === "watch") {
        const ls = listSlide(p, v.items || []);
        ls.rows.forEach((r, j) => (by[`watch-${j}`] = { slide: ls, show: (t) => (slam(r, t - 0.1, { from: 1.3, rot: "-3deg" }), cue(t, "tick", 0.5)) }));
        main = coverSlide(p, s);
        by.impact = { slide: main, show: () => {} };
      } else main = coverSlide(p, s);
      return { main, by };
    }
    /* caption chunks in the bubble zone */
    function captionChunks(g, line, o = {}) {
      return chunks(line, o.maxC || 30).map((ch) => ({ ch, bb: bubble(g, ch, { x: V.x, w: V.w, bottom: o.bottom || V.bzB, tail: "tb", cls: o.cls || "", head: o.head || null }) }));
    }
    function fitChunks(list, maxH, max = 86) {
      list.forEach((c) => fitBubble(c.bb, maxH, 44, max));
    }
    function playChunks(list, endT) {
      list.forEach((c, k) => {
        const s0 = c.ch.start;
        const nx = list[k + 1] ? list[k + 1].ch.start : endT;
        anim(c.bb.b, [{ opacity: 0, scale: 0.8, rotate: k % 2 ? "2deg" : "-2deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], s0 - 0.12, 0.18, { ease: "out" });
        sing(c.bb.st);
        if (nx != null) anim(c.bb.b, [{ opacity: 1 }, { opacity: 0 }], nx - 0.2, 0.07, { fill: "forwards" });
      });
    }
    function vStamp(g, line, seed) {
      const p = punchStamp(g, line, V.x + 20, 1090, V.w - 40, 290, seed);
      return p;
    }
    function nextTagV(g, line) {
      const e = bx(g, "cx-next", V.cz.x, V.cz.y + 20, V.cz.w, V.cz.h - 20);
      h("div", "cx-nhead", e, esc(tr("To be continued…")));
      const st = say(e, line, "cx-ntx");
      return { e, st };
    }
    function stripV(g, idx) {
      const st = bx(g, "cx-strip", V.cz.x, V.cz.y + 60, V.cz.w, V.cz.h - 60);
      h("div", "cx-sttl", st, `${esc(B.host || "Pip")} · ${esc(B.channel)}`).style.fontSize = "24px";
      const d = h("div", "cx-dots", st);
      for (let k = 0; k < B.sections.length; k++) h("i", k < idx ? "done" : k === idx ? "on" : "", d);
      d.querySelectorAll("i").forEach((x) => (x.style.cssText = "width:40px;height:40px"));
      return st;
    }
    const ALL = [];
    /** one beat: header, panel zone with sliding slides, caption bubbles, punch stamp, next tag */
    function beat(id, o) {
      const g = group();
      set(g, { visibility: "hidden" }, 0);
      const hd = head(g, o.head);
      const p = pz(g);
      const st = o.strip != null ? stripV(g, o.strip) : null;
      const voice = [];
      o.lines.forEach((l) => {
        const L = LINES[l.id];
        if (!L) return;
        if (l.cue === "punch") voice.push({ type: "punch", L, p: vStamp(g, L, l.id) });
        else if (l.cue === "next") voice.push({ type: "next", L, ...nextTagV(g, L) });
        else voice.push({ type: "cap", L, list: captionChunks(g, L, l.cue === "impact" ? { cls: "imp", head: tr("Why it matters to you"), maxC: 26 } : {}) });
      });
      const b = { id, g, hd, p, st, voice, o };
      ALL.push(b);
      return b;
    }

    /* ---- hook beat ---- */
    const hk = T("hook");
    const hb = beat("hook", { head: `<b>#${ISSUE}</b>${esc(B.channel)}`, lines: hk.lines.map((l) => ({ id: l.id })) });
    const hSlides = [];
    const heroSlot = pick("story", "topic", "gallery-0");
    if (heroSlot) hSlides.push(picSlide(hb.p, heroSlot, null, null));
    else hSlides.push(textSlide(hb.p, "!", B.topic, YEL));
    const f1 = (B.facts || [])[1];
    if (hk.lines[1]) hSlides.push(f1 && /\d/.test(f1.big) ? textSlide(hb.p, f1.big, f1.small, YEL) : coverSlide(hb.p, { label: B.topic }));
    if (hk.lines[2]) {
      const sl = pick(...[7, 6, 5, 4, 3].map((k) => `gallery-${k}`), "topic");
      hSlides.push(sl ? picSlide(hb.p, sl, null, null) : textSlide(hb.p, "?!", B.topic, CYA));
    }
    const hBoom = sfx(hb.g, "BOOM!", 230, 420, 120, -14, YEL);
    const hPow = sfx(hb.g, "POW!", 820, 470, 110, 12, CYA);
    const hQ = sfx(hb.g, "?!", 840, 980, 140, 10, YEL);

    /* ---- section beats ---- */
    const beats = B.sections.map((s, i) => {
      const b = beat(`sec-${i}`, { head: `<b>${i + 1}</b>${esc(s.label)}`, lines: [{ id: s.title.id }, ...s.lines], strip: i });
      b.s = s;
      b.sl = beatSlides(s, b.p);
      b.sfx = sfx(b.g, sfxWord(i + 2), 830, 400, 96, i % 2 ? 10 : -10, i % 2 ? CYA : YEL);
      return b;
    });

    /* ---- outro ---- */
    const ou = T("outro");
    const og = group();
    set(og, { visibility: "hidden" }, 0);
    const endBox = bx(og, "cx-center", 40, 214, 900, 200);
    const endTx = h("div", "cx-endtx", endBox);
    const endCh = K.letters(endTx, tr("The end?"));
    const oLines = ou ? ou.lines : [];
    const qLine = oLines.find((l) => l.tokens.some((tk) => /comment|कमेंट/i.test(tk.w))) || null;
    let qCard = null;
    if (qLine) {
      const e = bx(og, "cx-bub", V.x, 440, V.w, null);
      e.style.padding = "22px 30px 26px";
      h("div", "cx-bhead", e, `${esc(tr("Comments"))} ▼`);
      const st = say(e, qLine, "cx-btx");
      qCard = { e, st };
    }
    const ctaEl = K.cta(og, { x: V.x, y: 760, w: V.w });
    const oCaps = [];
    oLines.filter((l) => l !== qLine).forEach((L) => oCaps.push(...captionChunks(og, L, { maxC: 26 })));
    const oPow = sfx(og, "KAPOW!", 780, 1250, 96, 10, YEL);

    /* ================= measure ================= */
    await K.ready();
    K.setRoot(camEl);
    fits.forEach((f) => f());
    ALL.forEach((b) => {
      b.voice.forEach((v) => {
        if (v.type === "cap") fitChunks(v.list, V.bzB - 1080, 86);
        else if (v.type === "punch") fitPunch(v.p, 50, 130);
        else if (v.type === "next") {
          const iw = V.cz.w - 10 - 44;
          v.st.el.style.cssText += `;left:22px;top:34px;width:${iw}px`;
          K.fit(v.st.el, { min: 22, max: 50, maxW: iw, maxH: V.cz.h - 20 - 10 - 50 });
        }
      });
    });
    let cY = 760;
    if (qCard) {
      qCard.st.el.style.width = px(V.w - 10 - 60);
      K.fit(qCard.st.el, { min: 34, max: 60, maxW: V.w - 70, maxH: 220 });
      cY = 440 + qCard.e.offsetHeight + 40;
      ctaEl.el.style.top = px(cY);
    }
    const ctaBottom = cY + ctaEl.el.offsetHeight;
    fitChunks(oCaps, Math.max(140, V.bzB - ctaBottom - 40), 72);
    // buttons fly in from below: measure them where they land
    E.seek((ou ? ou.start : total - 6) + 3);
    Object.values(ctaEl.btns).forEach((bt) => (bt._r = K.rectOf(bt.el)));
    K.ctaBursts(ctaEl, og);
    E.seek(0);

    /* ================= schedule ================= */
    const beatList = [hb, ...beats];
    const span = (b) => T(b.id);
    flashAt(flash, 0.02, 1);
    Q(0, () => host.place(0, 0.001, -200, 1800, 1));
    Q(0, () => set(narr, { opacity: 0 }, 0));
    Q(0.55, () => host.assemble(0.55));
    Q(0.55, () => host.place(0.55, 0.4, 880, 1750, 1.3, "out"));
    Q(0.95, () => host.place(0.95, 0.4, 900, 1800, 1, "spring"));
    Q(0.85, () => anim(narr, [{ opacity: 0, scale: 0.3, rotate: "-12deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], 0.85, 0.4, { ease: "spring" }));
    Q(1.3, () => host.react(1.3, "wow"));
    beatList.forEach((b, i) => {
      const blk = span(b);
      const S = blk.start;
      const Eb = blk.end;
      const enter = i === 0 ? 0 : S - 0.1;
      set(b.g, { visibility: "visible" }, enter);
      if (i > 0) {
        anim(b.g, [{ translate: "0 1500px", rotate: "3deg" }, { translate: "0 0", rotate: "0deg" }], enter, 0.55, { ease: "spring" });
        cue(enter, "whoosh", 0.8);
      }
      const nextStart = beatList[i + 1] ? span(beatList[i + 1]).start : ou ? ou.start : total;
      anim(b.g, [{ translate: "0 0", rotate: "0deg" }, { translate: "0 -1700px", rotate: "-3deg" }], nextStart - 0.1, 0.5, { ease: "in", fill: "forwards" });
      set(b.g, { visibility: "hidden" }, nextStart + 0.45);
      anim(b.hd, [{ opacity: 0, translate: "-300px 0", rotate: "-8deg" }, { opacity: 1, translate: "0 0", rotate: "-2deg" }], enter + 0.15, 0.4, { ease: "spring" });
      if (b.st) anim(b.st, [{ opacity: 0, translate: "0 200px" }, { opacity: 1, translate: "0 0" }], enter + 0.3, 0.4, { ease: "spring" });
      // voice
      b.voice.forEach((v, k) => {
        const s0 = v.L.start;
        const nx = b.voice[k + 1] ? b.voice[k + 1].L.start : nextStart;
        if (v.type === "cap") playChunks(v.list, nx);
        else if (v.type === "punch") {
          anim(v.p.wrap, [{ opacity: 0, scale: 2.4, rotate: "-16deg" }, { opacity: 1, scale: 1, rotate: "-5deg" }], s0 - 0.12, 0.3, { ease: "out" });
          sing(v.p.st);
          cue(s0 - 0.08, "boom", 0.7);
          shakeEl(book, s0 + 0.12, 14);
          Q(s0, () => host.react(s0, punchReact(v.L.tokens.map((x) => x.w).join(" "), i)));
          if (nx < nextStart - 0.05) anim(v.p.wrap, [{ opacity: 1 }, { opacity: 0 }], nx - 0.22, 0.1, { fill: "forwards" });
        } else if (v.type === "next") {
          anim(v.e, [{ opacity: 0, translate: "0 300px", rotate: "8deg" }, { opacity: 1, translate: "0 0", rotate: "-2deg" }], s0 - 0.3, 0.45, { ease: "spring" });
          if (b.st) anim(b.st, [{ opacity: 1 }, { opacity: 0 }], s0 - 0.35, 0.2, { fill: "forwards" });
          sing(v.st);
          Q(s0, () => host.hop(s0));
        }
      });
    });
    /* hook slides: picture slam, number, tease */
    {
      const L = hk.lines;
      const times = [0.05, L[1] ? L[1].start - 0.2 : null, L[2] ? L[2].start - 0.2 : null];
      hSlides.forEach((sl, k) => {
        const t = times[k];
        if (t == null) return;
        if (k === 0) {
          slam(sl.el, t, { from: 2, rot: "-8deg" });
          cue(t, "boom", 1);
          shakeEl(book, t + 0.15, 20);
        } else {
          anim(sl.el, [{ translate: `0 ${SH}px` }, { translate: "0 0" }], t, 0.4, { ease: "out" });
          anim(hSlides[k - 1].el, [{ translate: "0 0" }, { translate: `0 ${-SH}px` }], t, 0.4, { ease: "out", fill: "forwards" });
          cue(t, "whoosh", 0.7);
          shakeEl(book, t + 0.3, 14);
        }
        sl.show(t + 0.2);
      });
      popSfx(hBoom, 0.2, 1.8, false);
      if (L[1]) (popSfx(hPow, L[1].start, 1.6, "boom"), Q(L[1].start + 0.2, () => host.react(L[1].start + 0.2, "money")));
      if (L[2]) (popSfx(hQ, L[2].start + 0.3, 2, "boom"), Q(L[2].start + 0.4, () => host.react(L[2].start + 0.4, "hmm")));
    }
    /* beat slides */
    beats.forEach((b, i) => {
      const s = b.s;
      const blk = T(`sec-${i}`);
      const S = blk.start;
      const { main, by } = b.sl;
      const all = [...new Set([main, ...Object.values(by).map((x) => x.slide)])];
      all.forEach((sl) => set(sl.el, { translate: sl === main ? "0 0" : `0 ${SH}px` }, 0));
      slam(main.el, S + 0.25, { from: 1.4, rot: "4deg" });
      if (main.show && !main.twist) main.show(S + 0.4);
      popSfx(b.sfx, S + 0.6, 1.0, "pop");
      Q(S + 0.2, () => host.morph(S + 0.2, K.KIND_SHAPE[s.kind] || "star"));
      const re = K.KIND_REACT[s.kind];
      if (re && s.kind !== "twist") Q(S + 0.7, () => host.react(S + 0.7, re));
      let curSl = main;
      const ct = cueTimes(s);
      Object.keys(ct)
        .sort((a, c) => ct[a] - ct[c])
        .forEach((key) => {
          const x = by[key];
          if (!x) return;
          const t = ct[key];
          if (x.slide !== curSl) {
            anim(x.slide.el, [{ translate: `0 ${SH}px` }, { translate: "0 0" }], t - 0.3, 0.38, { ease: "out" });
            anim(curSl.el, [{ translate: "0 0" }, { translate: `0 ${-SH}px` }], t - 0.3, 0.38, { ease: "out" });
            cue(t - 0.3, "whoosh", 0.5);
            curSl = x.slide;
          }
          x.show(t);
          if (key === "twist") {
            flashAt(flash, t - 0.02, 1);
            shakeEl(book, t + 0.05, 24);
            Q(t + 0.05, () => host.react(t + 0.05, "wow"));
            K.burst(b.p, SW / 2, SH / 2, t + 1.0, { n: 26, dist: 420, colors: [ACC, YEL, CYA, "#fff"] });
          } else if (/^person-|^stat-/.test(key)) Q(t + 0.2, () => host.hop(t + 0.2));
        });
      Q(blk.end - 0.8, () => host.morph(blk.end - 0.8, "owl"));
    });

    /* outro */
    if (ou) {
      const o0 = ou.start;
      set(og, { visibility: "visible" }, o0 - 0.1);
      anim(og, [{ translate: "0 1500px" }, { translate: "0 0" }], o0 - 0.1, 0.55, { ease: "spring" });
      cue(o0, "whoosh", 0.8);
      anim(endCh, [{ opacity: 0, scale: 3, rotate: "-20deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], o0 + 0.3, 0.24, { stagger: 0.05, ease: "out" });
      cue(o0 + 0.3, "boom", 0.9);
      shakeEl(book, o0 + 0.6, 16);
      loop(endTx, [{ rotate: "-2deg" }, { rotate: "2deg" }], o0 + 1, 1.6, { direction: "alternate" });
      if (qCard) {
        popIn(qCard.e, qLine.start - 0.3, { rot: "3deg" });
        sing(qCard.st);
        Q(qLine.start + 0.3, () => host.react(qLine.start + 0.3, "hmm"));
      }
      playChunks(oCaps, null);
      Q(o0, () => cur.to(o0, 0.01, 900, 1700));
      Object.entries(ctaEl.btns).forEach(([key, bt], k) => {
        if (k === 0) Q(bt.t - 0.8, () => cur.show(bt.t - 0.8));
        const r = bt._r;
        cur.to(bt.t - 0.5, 0.45, r.x + r.w * 0.6, r.y + r.h * 0.55).click(bt.t);
        Q(bt.t + 0.1, () => host.react(bt.t + 0.1, key === "subscribe" ? "love" : key === "like" ? "yay" : "fire"));
        if (key === "subscribe") popSfx(oPow, bt.t + 0.15, 2.5, false);
      });
    }

    flush();
    loop(host.el.querySelector(".m-box"), [{ translate: "0 0" }, { translate: "0 -6px" }], 0, 1.3, { direction: "alternate" });
  }

  if (K.VERTICAL) {
    document.body.classList.add("cx-v");
    await buildVertical();
  } else await buildLong();
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
