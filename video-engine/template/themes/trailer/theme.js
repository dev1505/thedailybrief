/* Trailer: the video is cut like a modern film trailer / featurette, not a stage.
   A 2.39:1 letterbox (black bars top and bottom) frames full-bleed pictures with slow push-ins and parallax; shots
   change with hard cuts, white flashes and light leaks. The cold open slams title cards over pictures, a film
   countdown leader (3-2-1 with sweep) rolls, then "THE DAILY BRIEF PRESENTS" → the topic. Every section opens on a
   chapter card; narration runs as clean subtitles in the lower bar or as trailer title cards; numbers are one giant
   numeral over a blurred picture; people are vertical split slices with name lower-thirds; the twist is a black beat
   then the line slams in. It ends on a "coming soon" end card (question + subscribe) and the bars close.
   The host sits small in the lower letterbox bar (never over the pictures) and only leaves it for the subscribe.
   Shorts/Reels run on the shared vertical engine in the "trailer" skin (themes/vertical). */
(async function () {
  const { anim, set, loop, hook, cue, clamp, easeOut, prog } = E;
  const { B, T, LINES, total, IMG, h, esc, icon } = K;
  // trailer words the shared dictionary does not have yet
  const HI_TR = { presents: "पेश करता है", "Coming soon": "जल्द आ रहा है", Chapter: "चैप्टर", chapters: "चैप्टर", Comment: "कमेंट", "Critics' score": "क्रिटिक्स स्कोर" };
  const tr = (s) => (B.lang === "hi" && HI_TR[s] ? HI_TR[s] : K.tr(s));
  const stage = K.$("#stage");
  const has = (s) => !!(s && IMG[s]);
  const W = 1920;
  const BAR = 138; // 1080 − 1920 / 2.39 ≈ 2 × 138
  const PH = 1080 - 2 * BAR; // picture height 804
  const pad2 = (n) => String(n).padStart(2, "0");
  const plain = (s) => String(s ?? "").replace(/\*\*/g, "").replace(/~/g, "");

  /* ---------- per-video look (same template, different trailer) ---------- */
  const GRADE = K.pick("tr-grade", ["teal", "cold", "warm", "noir"]);
  const TYPE = K.pick("tr-type", ["serif", "sans", "serif"]);
  const ALIGN = K.pick("tr-align", ["center", "left", "center"]);
  const CUTFX = K.pick("tr-cut", ["flash", "leak", "dip"]);
  const HOST_LEFT = !!K.S.mirror;
  document.documentElement.classList.add(`tr-grade-${GRADE}`, `tr-type-${TYPE}`, `tr-align-${ALIGN}`, HOST_LEFT ? "tr-host-l" : "tr-host-r");
  const HI = { teal: "#f4c867", cold: "#a8dcff", warm: "#ffb35c", noir: "#ff5b4f" }[GRADE];
  document.documentElement.style.setProperty("--tr-hi", HI);
  const INK = "#f5f3ee";
  const DIM = "rgba(245,243,238,0.36)";

  /* ---------- brief lines by id (slot, vs, cue, mood live on the brief's own line objects) ---------- */
  const BL = {};
  (function walk(o) {
    if (!o || typeof o !== "object") return;
    if (Array.isArray(o)) return o.forEach(walk);
    if (typeof o.id === "string" && typeof o.text === "string" && !BL[o.id]) BL[o.id] = o;
    Object.values(o).forEach(walk);
  })(B);
  const slotsOf = (id) => [].concat(BL[id]?.slot ?? []).map(String).filter(has);
  const POOL = Object.keys(IMG);
  const poolPic = (k) => (POOL.length ? POOL[(k + Math.floor(K.vr("pool") * POOL.length)) % POOL.length] : null);
  const lineText = (l) => plain(BL[l.id]?.text ?? l.tokens.map((t) => t.w).join(" ")).replace(/,(?=\d)/g, "");
  /** the digits of a big number ("$72M" → "72", "₹17.5 Cr" → "17.5"); null for words ("Bengaluru") */
  const numKey = (big) => (String(big).replace(/,(?=\d)/g, "").match(/\d+(\.\d+)?/) || [null])[0];
  /** does the line say this number / word? (a big number only shows while the voice says it) */
  function says(l, big) {
    const k = numKey(big);
    const txt = lineText(l);
    if (k) return new RegExp(`(^|[^\\d.])${k.replace(".", "\\.")}(?![\\d])`).test(txt);
    const w = plain(big).trim();
    return w.length >= 4 && txt.toLowerCase().includes(w.toLowerCase());
  }
  /** time the number is spoken (its token), else the line start */
  function saidAt(l, big) {
    const k = numKey(big) || plain(big).split(/\s+/)[0];
    const tk = l.tokens.find((x) => x.w.replace(/,(?=\d)/g, "").toLowerCase().includes(String(k).toLowerCase()));
    return tk ? tk.s : l.start;
  }
  const isCount = (big) => /\d/.test(String(big)) && String(big).length <= 12;

  await K.ready();

  /* =====================================================================================
     layers: picture area (shots + film fx) between two letterbox bars; the host above the bars
     ===================================================================================== */
  const pic = h("div", "tr-pic", stage);
  const shots = h("div", "tr-shots", pic);
  const fx = h("div", "tr-fx see-through qa-skip", pic);
  h("div", "tr-tint", fx);
  const grain = h("div", "tr-grain", fx);
  h("div", "tr-vign", fx);
  const leak = h("div", "tr-leak", fx);
  const dip = h("div", "tr-dip", fx);
  const flash = h("div", "tr-flash", fx);
  const barT = h("div", "tr-bar top", stage);
  const barB = h("div", "tr-bar bot", stage);
  const brand = h("div", "tr-brand", barT, esc(B.channel));
  const chapLab = h("div", "tr-chlab", barT);
  const subs = h("div", "tr-subs", barB);
  const hostLayer = h("div", "tr-hostlayer", stage);
  const host = K.mascot(hostLayer, { size: 120 });
  const blackout = h("div", "tr-blackout see-through qa-skip", stage);
  K.setRoot(stage);

  /* ---------- time gates: a shot exists only inside its windows (display:none otherwise) ---------- */
  const GATE = new Map();
  const gate = (el, a, b) => {
    if (!GATE.has(el)) GATE.set(el, []);
    GATE.get(el).push([a, b]);
  };
  /* ---------- film fx as pure functions of time (no animation-order traps) ---------- */
  const FL = [];
  const LK = [];
  const DP = [];
  const SHK = [];
  const flashAt = (t, peak = 0.9, d = 0.3) => FL.push([t, peak, d]);
  const leakAt = (t, d = 1.1) => LK.push([t, d]);
  const dipAt = (t, d = 0.5) => DP.push([t, d]);
  const shakeAt = (t, d = 0.3, amp = 10) => SHK.push([t, d, amp]);
  /** the variant's section transition: white flash, light leak or a dip to black (with a whoosh) */
  function transition(t, o = {}) {
    const kind = o.kind || CUTFX;
    if (kind === "flash") flashAt(t - 0.02, 0.85, 0.32);
    else if (kind === "leak") (leakAt(t - 0.35, 1.2), flashAt(t - 0.02, 0.35, 0.22));
    else dipAt(t, 0.55);
    if (o.sound !== false) cue(t - 0.05, "whoosh", o.gain ?? 0.5);
  }
  // chapter label in the top bar follows the show
  const CH = [];
  // host animations must be created in time order (later-created animations win)
  const HQ = [];
  const H_ = (t, fn) => HQ.push({ t, fn });

  /* =====================================================================================
     building blocks
     ===================================================================================== */
  function shotEl(cls, a, b) {
    const el = h("div", "tr-shot " + cls, shots);
    gate(el, a, b);
    return el;
  }
  /** a picture filling a box: wide enough → full bleed (cover, upper-biased so heads stay), else shown whole over
   *  its own blurred copy. Slow push-in on the picture, the blurred copy drifts the other way (parallax). */
  function photo(parent, slot, a, b, o = {}) {
    if (!has(slot)) return null;
    const ar = K.imageAR(slot);
    const bw = o.w || W;
    const bh = o.h || PH;
    const bar = bw / bh;
    const cover = o.cover ?? Math.min(ar, bar) / Math.max(ar, bar) >= (o.coverAt ?? 0.55);
    const im = K.image(slot, parent, "tr-ph" + (o.cls ? " " + o.cls : ""), cover ? { fit: "cover", position: o.pos || "50% 30%" } : {});
    const dir = K.vr("dir" + slot + a.toFixed(1)) < 0.5 ? -1 : 1;
    const d = Math.max(1, b - a + 0.4);
    const pull = o.pull || false;
    if (cover) anim(im.inner, [{ scale: pull ? 1.16 : 1.03, translate: `${-dir * 1.2}% 0` }, { scale: pull ? 1.03 : 1.16, translate: `${dir * 1.2}% 0` }], a, d, { ease: "linear" });
    else {
      anim(im.inner, [{ scale: 0.97, translate: `${-dir * 1.4}% 0` }, { scale: 1.03, translate: `${dir * 1.4}% 0` }], a, d, { ease: "linear" });
      if (im.bg) anim(im.bg, [{ scale: 1.25, translate: `${dir * 3}% 0` }, { scale: 1.42, translate: `${-dir * 3}% 0` }], a, d, { ease: "linear" });
    }
    return im;
  }
  /** words as spans (spoken tokens) in a text block */
  function words(parent, toks, cls = "tr-w") {
    return toks.map((tk, i) => {
      const sp = h("span", cls + (tk.em ? " em" : ""), parent);
      sp.textContent = tk.w;
      if (i < toks.length - 1) parent.appendChild(document.createTextNode(" "));
      return sp;
    });
  }
  /** each word lands as it is spoken */
  function landWords(spans, toks, o = {}) {
    spans.forEach((sp, i) => {
      const tk = toks[i];
      // grow from the left edge: the word before is already on screen, the word after is not yet, so the landing
      // overshoot only ever spills into empty space (from the centre it covered the gap: "IN CHINA" read "INCHINA")
      sp.style.transformOrigin = "0 60%";
      anim(sp, [{ opacity: 0, scale: o.from ?? 1.12, filter: `blur(${o.blur ?? 10}px)`, translate: "0 12px" }, { opacity: 1, scale: 1, filter: "blur(0px)", translate: "0 0" }], Math.max(o.min ?? 0, tk.s - 0.06), o.dur ?? 0.3, { ease: "out" });
    });
  }

  /* ---------- subtitles in the lower letterbox bar (karaoke) ---------- */
  function subtitle(toks, a, b) {
    if (!toks || !toks.length || !(b > a)) return;
    const el = h("div", "tr-sub", subs);
    const spans = words(el, toks, "w");
    const mk = h("div", "mark", el);
    K.fit(el, { maxW: 1400, maxH: 100, max: 38, min: 24 });
    el.style.top = Math.round((BAR - el.offsetHeight) / 2) + "px";
    const boxes = K.wordBoxes(spans);
    K.karaoke(spans, boxes, mk, { tokens: toks, start: toks[0].s, end: toks[toks.length - 1].e }, { color: "var(--tr-hi)", dim: DIM, ink: INK });
    gate(el, a, b);
    anim(el, [{ opacity: 0, translate: "0 8px" }, { opacity: 1, translate: "0 0" }], a, 0.2);
  }
  // the next subtitle appears at its start - 0.15: this one is gone by then, so two never share the bar
  const subFor = (l, nextStart) => subtitle(l.tokens, l.start - 0.15, Math.min(nextStart - 0.17, l.end + 0.9));

  /* ---------- picture shot: one or more pictures, hard cuts between them ---------- */
  function pictureShot(slots, a, b, o = {}) {
    const list = slots.filter(has);
    if (!list.length) return null;
    const n = Math.max(1, Math.min(list.length, Math.floor((b - a) / 1.6)));
    const per = (b - a) / n;
    let last = null;
    for (let k = 0; k < n; k++) {
      const ta = a + k * per;
      const tb = k === n - 1 ? b : ta + per;
      const el = shotEl("tr-picshot", ta, tb);
      photo(el, list[k], ta, tb, { pull: o.pull ?? K.vr("pull" + ta.toFixed(1)) < 0.3 });
      if (o.lower && k === 0) lowerThird(el, o.lower, ta);
      if (k > 0) (flashAt(ta - 0.01, 0.4, 0.14), cue(ta, "whoosh", 0.22));
      last = el;
    }
    return last;
  }
  /** a small lower-third inside the picture (gallery headlines) */
  function lowerThird(el, lt, t) {
    h("div", "tr-lt-shade", el);
    const box = h("div", "tr-lt tr-lt-wide", el);
    const n = h("div", "tr-lt-h", box, esc(lt.title));
    if (lt.by) h("div", "tr-lt-r", box, esc(lt.by));
    K.fit(n, { maxW: 1300, maxH: 110, max: 44, min: 24 });
    anim(box, [{ opacity: 0, translate: "-30px 0" }, { opacity: 1, translate: "0 0" }], t + 0.25, 0.45);
  }

  /* ---------- trailer title card: the spoken words, big and centred, landing as they are said ---------- */
  function cardShot(toks, a, b, o = {}) {
    const el = shotEl("tr-cardshot" + (o.cls ? " " + o.cls : ""), a, b);
    if (o.slot && has(o.slot)) photo(el, o.slot, a, b, { pull: true, cls: "tr-dim" });
    const card = h("div", "tr-card", el);
    const kick = o.kicker ? h("div", "tr-kick", card, o.kicker) : null;
    const tx = h("div", "tr-card-tx" + (o.quote ? " tr-quote" : ""), card);
    const spans = words(tx, toks);
    K.fit(tx, { maxW: 1500, maxH: o.maxH || 500, max: o.max || 116, min: 40 });
    landWords(spans, toks, { from: o.slam ? 1.9 : 1.1, blur: o.slam ? 16 : 8, dur: o.slam ? 0.24 : 0.32, min: a });
    if (kick && toks[0]) anim(kick, [{ opacity: 0, letterSpacing: "0.9em" }, { opacity: 1, letterSpacing: "0.5em" }], Math.max(a, toks[0].s - 0.1), 0.5);
    if (o.boom !== false && toks[0]) cue(Math.max(a, toks[0].s - 0.03), "boom", o.slam ? 0.85 : 0.55);
    return { el, tx, spans };
  }

  /* ---------- giant numeral / info card over a blurred picture ---------- */
  function infoShot(d, a, b, o = {}) {
    const el = shotEl("tr-info", a, b);
    const at = Math.max(a, o.at ?? a + 0.1);
    const slot = has(d.slot) ? d.slot : null;
    const im = slot ? photo(el, slot, a, b) : null;
    if (im) {
      // the picture plays sharp until the number is said, then blurs back so the numeral owns the frame
      if (at - a > 0.6) anim(im.el, [{ filter: "blur(0px) brightness(1)" }, { filter: "blur(16px) brightness(0.42)" }], at - 0.2, 0.35, { ease: "inOut" });
      else set(im.el, { filter: "blur(16px) brightness(0.42)" }, 0);
    }
    const shade = h("div", "tr-shade", el);
    anim(shade, [{ opacity: 0 }, { opacity: 1 }], at - 0.2, 0.3);
    const wrap = h("div", "tr-info-in", el);
    const kick = d.kicker ? h("div", "tr-kick", wrap, esc(d.kicker)) : null;
    const count = o.count !== false && isCount(d.big);
    const big = h("div", "tr-big" + (d.tone ? " " + d.tone : "") + (count ? " num" : " word"), wrap, esc(d.big));
    const small = d.small ? h("div", "tr-small", wrap, esc(d.small)) : null;
    const detail = d.detail ? h("div", "tr-detail", wrap, esc(d.detail)) : null;
    K.fit(big, { maxW: 1560, maxH: count ? 360 : 300, max: count ? 330 : 190, min: 60 });
    if (small) K.fit(small, { maxW: 1300, maxH: 92, max: 32, min: 18 });
    if (detail) K.fit(detail, { maxW: 1300, maxH: 64, max: 24, min: 16 });
    if (kick) anim(kick, [{ opacity: 0, letterSpacing: "0.9em" }, { opacity: 1, letterSpacing: "0.5em" }], at - 0.1, 0.6);
    anim(big, [{ opacity: 0, scale: 1.7, filter: "blur(20px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], at, 0.34, { ease: "out" });
    if (count) K.countUp(big, d.big, at, 1.0);
    if (small) anim(small, [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], at + 0.45, 0.4);
    if (detail) anim(detail, [{ opacity: 0 }, { opacity: 1 }], at + 0.8, 0.4);
    cue(at, "boom", 0.7);
    flashAt(at, 0.35, 0.2);
    return el;
  }

  /* ---------- vertical split slices: 2–3 faces side by side, names as lower-thirds ---------- */
  function slicesShot(items, a, b, o = {}) {
    const list = items.filter((it) => has(it.slot)).slice(0, 3);
    if (list.length < 2) return null;
    const n = list.length;
    const el = shotEl("tr-slices n" + n, a, b);
    const gap = 8;
    const sw = Math.round((W - gap * (n - 1)) / n);
    const cells = list.map((it, k) => {
      const s = h("div", "tr-slice", el);
      s.style.left = k * (sw + gap) + "px";
      s.style.width = sw + "px";
      photo(s, it.slot, a, b, { w: sw, h: PH, pos: "50% 20%", coverAt: 0.45 });
      h("div", "tr-slice-shade", s);
      if (it.name) {
        const lt = h("div", "tr-lt", s);
        const nm = h("div", "tr-lt-n", lt, esc(it.name));
        if (it.role) h("div", "tr-lt-r", lt, esc(it.role));
        K.fit(nm, { maxW: sw - 96, maxH: 104, max: n === 3 ? 44 : 54, min: 24 });
        anim(lt, [{ opacity: 0, translate: "0 18px" }, { opacity: 1, translate: "0 0" }], a + 0.4 + k * 0.12, 0.45);
      }
      anim(s, [{ clipPath: k % 2 ? "inset(100% 0 0 0)" : "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0 0)" }], a + k * 0.1, 0.5, { ease: "out" });
      return s;
    });
    cue(a + 0.05, "whoosh", 0.4);
    if (o.vs) {
      const vs = h("div", "tr-vs", el, "VS");
      anim(vs, [{ opacity: 0, scale: 2.4 }, { opacity: 1, scale: 1 }], a + 0.5, 0.3, { ease: "out" });
      cue(a + 0.5, "boom", 0.6);
    }
    // the person being talked about is lit, the others step back
    if (o.active && o.active.length) {
      cells.forEach((s, k) => {
        let lit = null;
        o.active.forEach(([t, j]) => {
          const on = j === k;
          if (lit === on) return;
          anim(s, [{ filter: `brightness(${on ? 0.38 : 1})` }, { filter: `brightness(${on ? 1 : 0.38})` }], t, lit === null ? 0.01 : 0.35);
          lit = on;
        });
      });
    }
    return el;
  }

  /* ---------- press quote card (story headlines, drivers) ---------- */
  function quoteShot(q, a, b, o = {}) {
    const el = shotEl("tr-quoteshot", a, b);
    if (has(o.slot)) photo(el, o.slot, a, b, { cls: "tr-dim" });
    const card = h("div", "tr-card", el);
    if (o.kicker) h("div", "tr-kick", card, esc(o.kicker));
    const tx = h("div", "tr-q", card, `“${esc(plain(q))}”`);
    const by = o.by ? h("div", "tr-q-by", card, `— ${esc(o.by)}`) : null;
    K.fit(tx, { maxW: 1400, maxH: 380, max: 76, min: 32 });
    anim(tx, [{ opacity: 0, translate: "0 24px", filter: "blur(8px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], a + 0.15, 0.6);
    if (by) anim(by, [{ opacity: 0 }, { opacity: 1 }], a + 0.7, 0.5);
    return el;
  }
  /* ---------- list card (trends, searches) ---------- */
  function listShot(kicker, rows, a, b, o = {}) {
    const el = shotEl("tr-listshot", a, b);
    if (has(o.slot)) photo(el, o.slot, a, b, { cls: "tr-dim" });
    const inn = h("div", "tr-list", el);
    if (kicker) h("div", "tr-kick", inn, esc(kicker));
    const rs = rows.slice(0, 5).map((r) => {
      const row = h("div", "tr-row", inn);
      if (r.n != null) h("b", "", row, esc(r.n));
      h("span", "", row, esc(r.t));
      return row;
    });
    K.fitBox(inn, PH - 60);
    anim(rs, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], a + 0.2, 0.4, { stagger: 0.16 });
    rs.forEach((_, k) => cue(a + 0.2 + k * 0.16, "tick", 0.35));
    return { el, rows: rs };
  }

  /* ---------- chapter card ---------- */
  function chapterShot(i, s, tLine, a, b) {
    const el = shotEl("tr-chapter", a, b);
    h("div", "tr-chap-glow see-through qa-skip", el);
    const inn = h("div", "tr-chap-in", el);
    const k = h("div", "tr-chap-k", inn, `${esc(tr("Chapter"))} ${pad2(i + 1)}`);
    const rule = h("div", "tr-chap-rule", inn);
    const t = h("div", "tr-chap-t", inn);
    const toks = tLine ? tLine.tokens : [{ w: s.label, s: a + 0.4, e: a + 1, em: false }];
    const spans = words(t, toks);
    K.fit(t, { maxW: 1500, maxH: 300, max: 124, min: 48 });
    anim(k, [{ opacity: 0, letterSpacing: "1.1em" }, { opacity: 1, letterSpacing: "0.6em" }], a + 0.15, 0.7);
    anim(rule, [{ scale: "0 1" }, { scale: "1 1" }], a + 0.3, 0.7, { ease: "inOut" });
    landWords(spans, toks, { from: 1.15, blur: 14, dur: 0.4, min: a + 0.3 });
    if (toks[0]) cue(toks[0].s - 0.03, "boom", 0.45);
    return el;
  }

  /* split a token list into short trailer-card groups (never across a sentence end) */
  function chunks(tokens, maxChars = 22, maxWords = 4) {
    const sents = [];
    let cur = [];
    tokens.forEach((tk) => {
      cur.push(tk);
      if (/[.!?…]["”’')]*$/.test(tk.w) && !/^(jr|sr|dr|mr|mrs|ms|st|vs|[a-z])\.$/i.test(tk.w)) (sents.push(cur), (cur = []));
    });
    if (cur.length) sents.push(cur);
    const width = (g) => g.reduce((s, t) => s + t.w.length, 0) + g.length - 1;
    const out = [];
    sents.forEach((sn) => {
      let rest = sn;
      let k = Math.max(Math.ceil(rest.length / (maxWords + 1)), Math.ceil(width(rest) / maxChars));
      while (k > 1 && rest.length > 1) {
        const target = width(rest) / k;
        let best = 1;
        let bestScore = Infinity;
        for (let j = 1; j < rest.length; j++) {
          let score = Math.abs(width(rest.slice(0, j)) - target) - (/[,;:]$/.test(rest[j - 1].w) ? maxChars * 0.3 : 0);
          // never end a card on "a / the / just…"; a card may start on "even / but / before…"
          if (/^(a|an|the|just|even|of|to|and|or|but|in|on|at|for|with|is|was|my|your|its|their|this|that)$/i.test(rest[j - 1].w)) score += maxChars * 0.4;
          if (/^(even|but|and|before|after|because|so|then|while|when|which|who|nobody|only)$/i.test(rest[j].w)) score -= maxChars * 0.3;
          if (j > maxWords + 1) score += 1000;
          if (score < bestScore) ((bestScore = score), (best = j));
        }
        out.push(rest.slice(0, best));
        rest = rest.slice(best);
        k--;
      }
      out.push(rest);
    });
    return out;
  }
  const lastSentence = (toks) => {
    let idx = -1;
    toks.forEach((tk, i) => {
      if (i > 0 && i < toks.length - 1 && /[.!?]["”’)]*$/.test(toks[i - 1].w)) idx = i;
    });
    return idx;
  };

  /* =====================================================================================
     the show
     ===================================================================================== */
  const ORDER = ["hook", "boot", "intro", "workspace", "prep", "board", ...B.sections.map((_, i) => `sec-${i}`), "recap", "outro"];
  const nextStart = (id) => {
    const k = ORDER.indexOf(id);
    for (let j = k + 1; j < ORDER.length; j++) if (T(ORDER[j])) return T(ORDER[j]).start;
    return total;
  };
  const HX = HOST_LEFT ? 96 : W - 96;
  const HY = 1080 - BAR / 2;

  /* ---------- cold open: title cards slam over pictures, the number, then the catch on black ---------- */
  const HK = T("hook");
  const factsUsed = new Set();
  if (HK && HK.lines.length) {
    const t1 = nextStart("hook");
    HK.lines.forEach((l, k) => {
      const a = k === 0 ? HK.start : l.start - 0.12;
      const b = k + 1 < HK.lines.length ? HK.lines[k + 1].start - 0.12 : t1;
      const own = slotsOf(l.id);
      const sl = own.length ? own : [poolPic(k)].filter(Boolean);
      const fact = (B.facts || []).find((f, j) => !factsUsed.has(j) && numKey(f.big) && says(l, f.big));
      if (k === 0) {
        // the headline, a few words per card, alternating picture and black
        const groups = chunks(l.tokens, 22, 4);
        groups.forEach((g, j) => {
          const ga = j === 0 ? a : g[0].s - 0.1;
          const gb = j + 1 < groups.length ? groups[j + 1][0].s - 0.1 : b;
          cardShot(g, ga, gb, { slot: j % 2 === 0 ? sl[(j / 2) % sl.length] : null, slam: true, max: 130, maxH: 420 });
          if (j > 0) flashAt(ga, 0.55, 0.16);
        });
        return;
      }
      if (fact) {
        factsUsed.add((B.facts || []).indexOf(fact));
        infoShot({ big: fact.big, small: fact.small, slot: sl[0], tone: fact.tone }, a, b, { at: saidAt(l, fact.big) - 0.05 });
        subFor(l, b + 0.12);
        return;
      }
      const cut = k === HK.lines.length - 1 ? lastSentence(l.tokens) : -1;
      if (cut > 0) {
        // the setup with pictures, then a black beat and the catch slams in
        const t2 = l.tokens[cut].s - 0.45;
        pictureShot(sl, a, t2);
        subtitle(l.tokens.slice(0, cut), l.start - 0.15, t2);
        cardShot(l.tokens.slice(cut), t2, b, { slam: true, max: 112, maxH: 420 });
        cue(t2, "thump", 0.8);
        return;
      }
      pictureShot(sl, a, b);
      subFor(l, b + 0.12);
    });
    transition(t1, { kind: "flash", gain: 0.7 });
  }

  /* ---------- boot: film countdown leader 3-2-1 with the sweep ---------- */
  const BT = T("boot");
  if (BT) {
    const a = BT.start;
    const b = nextStart("boot");
    const el = shotEl("tr-leader", a, b);
    const sweep = h("div", "tr-ld-sweep", el);
    h("div", "tr-ld-cross h", el);
    h("div", "tr-ld-cross v", el);
    h("div", "tr-ld-ring r1", el);
    h("div", "tr-ld-ring r2", el);
    const num = h("div", "tr-ld-n", el, "3");
    const per = Math.max(0.45, (b - a - 0.3) / 3);
    hook((t) => {
      if (t < a || t >= b) return;
      const k = clamp(Math.floor((t - a) / per), 0, 2);
      const s = String(3 - k);
      if (num.textContent !== s) num.textContent = s;
      const deg = clamp(((t - a - k * per) / per) * 360, 0, 360);
      sweep.style.background = `conic-gradient(from 0deg, rgba(20,18,14,.55) 0deg ${deg.toFixed(1)}deg, rgba(255,255,255,0) ${deg.toFixed(1)}deg 360deg)`;
    });
    [0, 1, 2].forEach((k) => cue(a + k * per, "tick", 0.7));
    cue(a + 3 * per, "blip", 0.9);
    flashAt(b - 0.02, 0.9, 0.3);
  }

  /* ---------- intro: THE DAILY BRIEF PRESENTS → the topic ---------- */
  const IN = T("intro");
  if (IN) {
    const a = IN.start;
    const b = nextStart("intro");
    const el = shotEl("tr-titlecard", a, b);
    const l0 = IN.lines[0];
    const bgSlot = (l0 && slotsOf(l0.id)[0]) || poolPic(3);
    if (bgSlot) photo(el, bgSlot, a, b, { cls: "tr-dim tr-soft", pull: true });
    const pre = h("div", "tr-pre", el, `<b>${esc(B.channel)}</b><span>${esc(tr("presents"))}</span>`);
    const tt = h("div", "tr-topic", el, esc(B.topic));
    const dt = h("div", "tr-date", el, esc(B.dateShort || ""));
    K.fit(tt, { maxW: 1640, maxH: 360, max: 168, min: 64 });
    const mid = a + Math.min(1.9, (b - a) * 0.42);
    anim(pre, [{ opacity: 0, letterSpacing: "0.9em" }, { opacity: 1, letterSpacing: "0.5em" }], a + 0.2, 1.0);
    anim(pre, [{ opacity: 1 }, { opacity: 0 }], mid - 0.25, 0.25, { fill: "forwards" });
    anim(tt, [{ opacity: 0, scale: 1.25, filter: "blur(20px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], mid, 0.5, { ease: "out" });
    anim(tt, [{ scale: 1 }, { scale: 1.06 }], mid + 0.5, Math.max(1, b - mid), { ease: "linear" });
    anim(dt, [{ opacity: 0 }, { opacity: 1 }], mid + 0.6, 0.5);
    cue(mid - 0.9, "riser", 0.5);
    cue(mid, "boom", 0.9);
    leakAt(mid - 0.3, 1.4);
    flashAt(mid, 0.5, 0.25);
    IN.lines.forEach((l, k) => subFor(l, IN.lines[k + 1] ? IN.lines[k + 1].start : b));
  }
  // the host assembles in its corner of the lower bar as the cold open starts, and lives there
  H_(0, () => host.place(0, 0.001, HX, HY, 1));
  H_(0.45, () => host.assemble(0.45));

  /* ---------- workspace: a fast montage with the scale of the coverage ---------- */
  const WS = T("workspace");
  const PR = T("prep");
  if (WS) {
    const a = WS.start;
    const b = nextStart("workspace");
    const pics = POOL.slice().sort((x, y) => K.vr("mont" + x) - K.vr("mont" + y)).slice(0, 7);
    const n = Math.max(1, Math.min(pics.length, Math.round((b - a) / 0.95)));
    const per = (b - a) / n;
    for (let k = 0; k < n; k++) {
      const ta = a + k * per;
      const el = shotEl("tr-picshot", ta, k === n - 1 ? b : ta + per);
      photo(el, pics[k % pics.length], ta, ta + per, { pull: k % 2 === 1 });
      if (k > 0) (flashAt(ta, 0.5, 0.12), cue(ta, "click", 0.4));
    }
    const st = B.stats || {};
    const beats = [
      st.headlines ? `${st.headlines} ${tr("headlines")}` : null,
      st.outlets ? `${st.outlets} ${tr("outlets")}` : null,
      st.searches ? `${st.searches} ${tr("searches")}` : null,
    ].filter(Boolean);
    const quiet = WS.lines.map((l) => [l.start - 0.3, l.end + 0.2]);
    const free = [];
    for (let t = a + 0.3; t + 1.3 <= b - 0.2 && free.length < beats.length; t += 0.2) {
      if (quiet.some(([qa, qb]) => t + 1.3 > qa && t < qb)) continue;
      if (free.length && t < free[free.length - 1] + 1.5) continue;
      free.push(t);
    }
    beats.slice(0, free.length).forEach((txt, k) => {
      const t = free[k];
      const el = shotEl("tr-beat", t, t + 1.3);
      el.style.background = "transparent";
      const tx = h("div", "tr-beat-tx", el, esc(txt));
      K.fit(tx, { maxW: 1500, maxH: 160, max: 104, min: 40 });
      anim(tx, [{ opacity: 0, scale: 1.4, filter: "blur(12px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], t, 0.28, { ease: "out" });
      cue(t, "boom", 0.5);
    });
    WS.lines.forEach((l, k) => subFor(l, WS.lines[k + 1] ? WS.lines[k + 1].start : b));
    transition(a, { kind: "flash", gain: 0.4 });
  }

  /* ---------- prep: the promise as a trailer card ---------- */
  const BD = T("board");
  let boardFrom = BD ? BD.start : null;
  if (PR) {
    const a = PR.start;
    const l0 = PR.lines[0];
    const b = l0 ? Math.min(nextStart("prep"), l0.end + 1.6) : nextStart("prep");
    if (BD && b < BD.start) boardFrom = b;
    if (l0) {
      cardShot(l0.tokens, a, b, { slot: slotsOf(l0.id)[0] || poolPic(5), slam: true, max: 124 });
      PR.lines.slice(1).forEach((l, k) => subFor(l, PR.lines[k + 2] ? PR.lines[k + 2].start : b));
    }
    transition(a);
  }

  /* ---------- board: the chapters, listed like a trailer's beats ---------- */
  if (BD) {
    const a = boardFrom ?? BD.start;
    const b = nextStart("board");
    const el = shotEl("tr-board", a, b);
    const l0 = BD.lines[0];
    const bgSlot = (l0 && slotsOf(l0.id)[0]) || poolPic(7);
    if (bgSlot) photo(el, bgSlot, a, b, { cls: "tr-dim tr-soft" });
    const inn = h("div", "tr-board-in", el);
    h("div", "tr-kick", inn, `${B.sections.length} ${esc(tr("chapters"))}`);
    const rows = B.sections.map((s, i) => {
      const r = h("div", "tr-brow", inn);
      h("b", "", r, pad2(i + 1));
      h("span", "", r, esc(plain(s.title.text)));
      return r;
    });
    K.fitBox(inn, PH - 70);
    anim(rows, [{ opacity: 0, translate: "0 22px", filter: "blur(6px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], a + 0.35, 0.45, { stagger: 0.17 });
    rows.forEach((_, k) => cue(a + 0.35 + k * 0.17, "tick", 0.35));
    // rows light up when the line names them ("the last one…" lights the last chapter)
    const lit = [];
    if (l0) {
      (l0.marks || []).forEach((mk) => {
        const ci = B.sections.findIndex((s) => s.id === mk.key);
        if (ci >= 0) lit.push([ci, (l0.tokens[mk.at] || l0.tokens[0]).s]);
      });
      const lastTk = l0.tokens.find((x) => /^(last|final|आखिरी)/i.test(x.w));
      if (lastTk && !lit.length) lit.push([rows.length - 1, lastTk.s]);
    }
    lit.forEach(([ci, t]) => {
      anim(rows[ci], [{ color: "rgba(255,255,255,.86)", scale: 1 }, { color: HI, scale: 1.06 }], t, 0.35, { ease: "out" });
      cue(t, "tick", 0.6);
    });
    BD.lines.forEach((l, k) => subFor(l, BD.lines[k + 1] ? BD.lines[k + 1].start : b));
    if (!PR) transition(a);
  }

  /* ---------- sections: chapter card, then one shot per narration line ---------- */
  const usedFacts = new Set();
  B.sections.forEach((s, i) => buildSection(s, i));

  function buildSection(s, i) {
    const blk = T(`sec-${i}`);
    if (!blk) return;
    const S = blk.start;
    const E1 = nextStart(`sec-${i}`);
    const v = s.visual || {};
    const tLine = LINES[s.title.id];
    const xs = (s.lines || []).map((l) => ({ l: LINES[l.id], b: BL[l.id] || l, cue: l.cue || "", mood: l.mood || BL[l.id]?.mood || "" })).filter((x) => x.l && x.l.tokens.length);
    const first = xs.length ? xs[0].l.start : E1;
    let chapEnd = xs.length ? clamp((tLine ? tLine.end : S + 1.2) + 0.5, S + 1.4, first - 0.12) : E1;
    // the twist opens on a black beat of its own: the chapter card gives way at least 0.8 s before the line
    if (s.kind === "twist" && xs.length) chapEnd = Math.max(S + 1.2, Math.min(chapEnd, first - 0.8));
    chapterShot(i, s, tLine, S, chapEnd);
    transition(S);
    CH.push([chapEnd, E1, `${tr("Chapter")} ${pad2(i + 1)}  ·  ${plain(s.label)}`]);
    H_(S + 0.2, () => host.hop(S + 0.2));

    // the people of this section, grouped two or three to a split screen
    const ppl = (v.people || []).map((p, k) => ({ ...p, k, slot: String(p.slot) })).filter((p) => has(p.slot));
    const groups = [];
    if (ppl.length >= 2) {
      const g = Math.ceil(ppl.length / 3);
      const size = Math.ceil(ppl.length / g);
      for (let j = 0; j < ppl.length; j += size) groups.push(ppl.slice(j, j + size));
      if (groups.length > 1 && groups[groups.length - 1].length < 2) groups[groups.length - 2].push(...groups.pop());
    }
    const groupOf = (k) => groups.findIndex((gr) => gr.some((p) => p.k === k));
    const usedStats = new Set();
    let twistDone = false;
    let twistBig = false;

    // plan every line, then merge neighbours that share one split screen / one picture
    const plan = xs.map((x, k) => {
      const own = slotsOf(x.b.id);
      const ctext = x.cue;
      const m = /^(stat|person|fact|watch|pic|driver)-(\d+)$/.exec(ctext) || [];
      const ci = m[2] != null ? +m[2] : -1;
      const fallback = own.length ? own : [poolPic(i * 7 + k)].filter(Boolean);
      if (s.kind === "twist" && !twistDone && (ctext === "twist" || k === 0)) {
        twistDone = true;
        return { type: "twist", x };
      }
      if (ctext === "punch" || x.mood === "punch") return { type: "punch", x, slot: fallback[0] };
      if (s.kind === "twist" && twistDone && !twistBig && v.big) {
        twistBig = true;
        return { type: "info", x, sub: true, d: { kicker: v.kicker ? tr(v.kicker) : null, big: v.big, small: v.small, detail: v.detail && v.detail.length < 60 ? v.detail : null, tone: v.tone, slot: has(v.slot) ? String(v.slot) : fallback[0] }, at: x.l.start + 0.2 };
      }
      if (s.kind === "numbers") {
        const stats = v.stats || [];
        let j = m[1] === "stat" && stats[ci] && !usedStats.has(ci) && says(x.l, stats[ci].big) ? ci : -1;
        if (j < 0) j = stats.findIndex((st, q) => !usedStats.has(q) && says(x.l, st.big));
        if (j >= 0) {
          usedStats.add(j);
          const st = stats[j];
          return { type: "info", x, sub: true, d: { big: st.big, small: tr(st.small), tone: st.tone, slot: fallback[0] }, at: saidAt(x.l, st.big) - 0.05, count: isCount(st.big) };
        }
      }
      if (x.b.vs && own.length >= 2) return { type: "slices", x, key: "vs" + k, items: own.slice(0, 2).map((sl, q) => ({ slot: sl, name: [].concat(x.b.vs)[q] })), vs: true };
      if (s.kind === "people" && m[1] === "person" && groups.length) {
        const p = ppl.find((pp) => pp.k === ci);
        const gi = p ? groupOf(ci) : -1;
        if (p && (!own.length || own.includes(p.slot))) return { type: "slices", x, key: "g" + gi, items: groups[gi], active: groups[gi].indexOf(p) };
      }
      if (s.kind === "watch" && m[1] === "watch" && (v.items || [])[ci]) {
        const it = v.items[ci];
        return { type: "info", x, sub: true, d: { kicker: pad2(ci + 1), big: it.title, small: it.body, slot: fallback[0] }, at: x.l.start + 0.1, count: false };
      }
      if (s.kind === "profile" && m[1] === "fact" && (v.facts || [])[ci]) {
        const f = v.facts[ci];
        return { type: "info", x, sub: true, d: { kicker: tr(f.label), big: f.value, slot: has(v.image) ? String(v.image) : fallback[0] }, at: x.l.start + 0.1, count: false };
      }
      if (s.kind === "profile" && k === 0 && !(v.facts || []).length && v.description) return { type: "info", x, sub: true, d: { kicker: plain(B.topic), big: v.description, slot: has(v.image) ? String(v.image) : fallback[0] }, at: x.l.start + 0.1, count: false };
      if (s.kind === "story" && (ctext === "lead" || k === 0) && v.lead) return { type: "quote", x, q: v.lead.title, by: `${v.lead.source} · ${v.lead.ago}`, kicker: tr("Top stories"), slot: own[0] || (has("story") ? "story" : fallback[0]) };
      if (s.kind === "story" && ctext === "coverage" && v.outlets) return { type: "info", x, sub: true, d: { big: String(v.outlets), small: tr("outlets"), slot: fallback[0] }, at: x.l.start + 0.1 };
      if (s.kind === "drivers" && m[1] === "driver" && (v.drivers || [])[ci]) {
        const dv = v.drivers[ci];
        return { type: "quote", x, q: dv.title, by: `${dv.source} · ${dv.ago}`, kicker: dv.category, slot: own[0] || (has(`driver-${ci}`) ? `driver-${ci}` : fallback[0]) };
      }
      if (s.kind === "gallery" && m[1] === "pic" && (v.items || [])[ci]) {
        const it = v.items[ci];
        const sl = own[0] || (has(it.slot) ? String(it.slot) : fallback[0]);
        return { type: "pics", x, key: "p" + sl, slots: [sl], lower: { title: it.title, by: [it.source, it.ago].filter(Boolean).join(" · ") } };
      }
      if (s.kind === "trends" && (ctext === "searches" || ctext === "bars" || k === 0)) {
        if (ctext === "searches" && (v.searches || []).length) return { type: "list", x, kicker: tr("What people search"), rows: v.searches.map((q) => ({ t: `“${q}”` })), slot: fallback[0] };
        if ((v.themes || []).length) return { type: "list", x, kicker: tr("Trends"), rows: v.themes.map((t) => ({ n: t.count, t: t.label || t.name || t.theme })), slot: fallback[0] };
      }
      if (s.kind === "market" && k === 0 && v.price != null) return { type: "info", x, sub: true, d: { kicker: v.symbol, big: K.fmtMoney(v.price, v.currency), small: K.fmtPct(v.changePct || 0), tone: (v.changePct || 0) >= 0 ? "up" : "down", slot: fallback[0] }, at: x.l.start + 0.1, count: false };
      // two or three tall pictures named in one line → split slices; otherwise full-bleed pictures
      if (own.length >= 2 && own.length <= 3 && own.every((sl) => K.imageAR(sl) < 0.95)) return { type: "slices", x, key: "own" + k, items: own.map((sl) => ({ slot: sl })) };
      return { type: "pics", x, key: "p" + fallback.join("+"), slots: fallback };
    });
    // merge: the same split screen (or the same single picture) across neighbouring lines stays up, no re-cut
    const runs = [];
    plan.forEach((p, k) => {
      const a = k === 0 ? chapEnd : p.x.l.start - 0.12;
      const prev = runs[runs.length - 1];
      if (prev && ((p.type === "slices" && prev.type === "slices" && p.key === prev.key && !p.vs) || (p.type === "pics" && prev.type === "pics" && p.key === prev.key && p.slots.length === 1))) {
        prev.lines.push(p);
        return;
      }
      runs.push({ ...p, a, lines: [p] });
    });
    runs.forEach((r, k) => (r.b = k + 1 < runs.length ? runs[k + 1].a : E1));
    runs.forEach((r) => {
      const { a, b } = r;
      const ls = r.lines.map((p) => p.x.l);
      const next = (l) => {
        const q = xs.findIndex((x) => x.l === l);
        return xs[q + 1] ? xs[q + 1].l.start : E1;
      };
      const subsAll = () => ls.forEach((l) => subFor(l, next(l)));
      if (r.type === "twist") {
        // a black beat, then the line slams in
        const l = r.x.l;
        const beat = Math.max(a + Math.min(0.6, Math.max(0, l.start - 0.1 - a)), l.start - 0.7);
        const el = shotEl("tr-black", a, beat + 0.01);
        void el;
        cardShot(l.tokens, beat, b, { slam: true, max: 112, maxH: 470, kicker: v.kicker ? esc(tr(v.kicker)) : null });
        cue(beat, "thump", 0.9);
        shakeAt(l.tokens[0].s + 0.05, 0.3, 12);
        H_(l.start + 0.1, () => host.react(l.start + 0.1, "wow"));
        return;
      }
      if (r.type === "punch") {
        cardShot(r.x.l.tokens, a, b, { slot: r.slot, slam: true, max: 110, maxH: 460 });
        transition(a, { kind: "flash", sound: false });
        return;
      }
      if (r.type === "info") {
        infoShot(r.d, a, b, { at: r.at, count: r.count });
        subsAll();
        return;
      }
      if (r.type === "slices") {
        const active = r.lines.filter((p) => p.active != null && p.active >= 0).map((p, q) => [q === 0 ? a : p.x.l.start - 0.1, p.active]);
        const ok = slicesShot(r.items, a, b, { active, vs: r.vs });
        if (!ok) pictureShot(r.items.map((it) => it.slot), a, b);
        subsAll();
        return;
      }
      if (r.type === "quote") {
        quoteShot(r.q, a, b, { by: r.by, kicker: r.kicker, slot: r.slot });
        subsAll();
        return;
      }
      if (r.type === "list") {
        listShot(r.kicker, r.rows, a, b, { slot: r.slot });
        subsAll();
        return;
      }
      // pictures (or, with no picture at all, the line itself as a card: never an empty frame)
      if (!pictureShot(r.slots, a, b, { lower: r.lower })) {
        r.lines.forEach((p, q) => cardShot(p.x.l.tokens, q === 0 ? a : p.x.l.start - 0.12, r.lines[q + 1] ? r.lines[q + 1].x.l.start - 0.12 : b, {}));
        return;
      }
      subsAll();
    });
  }

  /* ---------- recap: the takeaways as a run of trailer title cards ---------- */
  const RC = T("recap");
  if (RC && RC.lines.length) {
    const a0 = RC.start;
    const b0 = nextStart("recap");
    const f0 = RC.lines[0].start - 0.12;
    const el = shotEl("tr-chapter", a0, f0);
    h("div", "tr-chap-glow see-through qa-skip", el);
    const inn = h("div", "tr-chap-in", el);
    const k0 = h("div", "tr-chap-k", inn, esc(tr("Recap")));
    h("div", "tr-chap-rule", inn);
    const t0 = h("div", "tr-chap-t", inn, esc(tr("Before you go")));
    K.fit(t0, { maxW: 1500, maxH: 300, max: 110, min: 48 });
    anim([k0, t0], [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], a0 + 0.2, 0.6, { stagger: 0.2 });
    transition(a0);
    CH.push([a0, b0, tr("Recap")]);
    RC.lines.forEach((l, k) => {
      const a = l.start - 0.12;
      const b = RC.lines[k + 1] ? RC.lines[k + 1].start - 0.12 : b0;
      const sl = slotsOf(l.id)[0] || poolPic(20 + k);
      cardShot(l.tokens, a, b, { slot: sl, max: 104, maxH: 420 });
      flashAt(a, 0.45, 0.18);
      H_(l.start + 0.15, () => host.hop(l.start + 0.15));
    });
  }

  /* ---------- outro: the coming-soon end card (question, subscribe, billing block), the bars close ---------- */
  const OU = T("outro");
  let barsOut = null;
  if (OU) {
    const a = OU.start;
    const b = total;
    const el = shotEl("tr-end", a, b + 1);
    const ql = OU.lines.find((l) => /\?/.test(lineText(l))) || null;
    const bgSlot = (OU.lines[0] && slotsOf(OU.lines[0].id)[0]) || poolPic(9);
    if (bgSlot) photo(el, bgSlot, a, b, { cls: "tr-dim tr-soft" });
    h("div", "tr-shade", el);
    const inn = h("div", "tr-end-in", el);
    const soonK = h("div", "tr-kick", inn, esc(B.channel));
    const soon = h("div", "tr-soon", inn, esc(tr("Coming soon")));
    const every = h("div", "tr-every", inn, esc(tr("New brief every weekday")));
    let qtx = null;
    let qspans = null;
    if (ql) {
      const qb = h("div", "tr-qbox", inn);
      h("div", "tr-qk", qb, `${icon("comment")}<span>${esc(tr("Comment"))}</span>`);
      qtx = h("div", "tr-qtx", qb);
      qspans = words(qtx, ql.tokens, "w");
      h("div", "mark", qtx);
      K.fit(qtx, { maxW: 1300, maxH: 150, max: 50, min: 26 });
    }
    const btnRow = h("div", "tr-btnrow", inn);
    const btn = h("div", "tr-subbtn", btnRow, `<span class="lbl"><span class="off">${esc(tr("Subscribe"))}</span><span class="on">${icon("check")} ${esc(tr("Subscribed"))}</span></span><i class="bell">${icon("bellring")}</i>`);
    const facts = (B.profile?.facts || []).filter((f) => /direct|star|cast|creat|music|writ/i.test(f.key + " " + f.label)).slice(0, 3);
    const bill = facts.length ? h("div", "tr-billing", inn, facts.map((f) => `<span><i>${esc(tr(f.label))}</i> ${esc(f.value)}</span>`).join("")) : null;
    if (bill) K.fit(bill, { maxW: 1500, maxH: 70, max: 19, min: 12 });
    K.fitBox(inn, PH - 40);
    // timing
    anim(soonK, [{ opacity: 0, letterSpacing: "0.9em" }, { opacity: 1, letterSpacing: "0.5em" }], a + 0.2, 0.7);
    anim(soon, [{ opacity: 0, scale: 1.2, filter: "blur(14px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], a + 0.35, 0.6, { ease: "out" });
    anim(every, [{ opacity: 0 }, { opacity: 1 }], a + 0.9, 0.5);
    cue(a + 0.35, "boom", 0.7);
    transition(a);
    if (ql) {
      const qbx = qtx.parentElement;
      anim(qbx, [{ opacity: 0, translate: "0 26px" }, { opacity: 1, translate: "0 0" }], ql.start - 0.35, 0.45);
      K.karaoke(qspans, K.wordBoxes(qspans), qtx.querySelector(".mark"), ql, { color: "var(--tr-hi)", dim: DIM, ink: INK });
      H_(ql.start + 0.3, () => host.react(ql.start + 0.3, "hmm"));
    }
    if (bill) anim(bill, [{ opacity: 0 }, { opacity: 1 }], a + 1.4, 0.8);
    OU.lines.forEach((l, k) => {
      if (l === ql) return;
      subFor(l, OU.lines[k + 1] ? OU.lines[k + 1].start : b + 1);
    });
    // subscribe: pressed on the word, the host flies up from its bar to the button
    const lastL = OU.lines[OU.lines.length - 1];
    const si = lastL.tokens.findIndex((t) => /subscri|सब्सक्राइब/i.test(t.w));
    const subT = si >= 0 ? lastL.tokens[si].s : lastL.end - 0.6;
    const br = K.rectOf(btn); // measured before its pop-in scale exists
    anim(btnRow, [{ opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1 }], Math.min(subT - 1.2, lastL.start), 0.45, { ease: "spring" });
    const on = K.$(".on", btn);
    const off = K.$(".off", btn);
    set(on, { opacity: 0 }, 0);
    set(on, { opacity: 1 }, subT + 0.12);
    set(off, { opacity: 1 }, 0);
    set(off, { opacity: 0 }, subT + 0.12);
    anim(btn, [{ scale: 1 }, { scale: 0.88, offset: 0.3 }, { scale: 1.08, offset: 0.65 }, { scale: 1 }], subT, 0.5);
    set(btn, { "--lit": 0 }, 0);
    anim(btn, [{ "--lit": 0 }, { "--lit": 1 }], subT + 0.1, 0.25);
    loop(K.$(".bell", btn), [{ rotate: "0deg" }, { rotate: "18deg" }, { rotate: "-14deg" }, { rotate: "0deg" }], subT + 0.3, 0.9, { iterations: 3 });
    cue(subT + 0.1, "chime", 0.9);
    K.burst(stage, br.cx, br.cy, subT + 0.15, { n: 26, dist: 240, colors: [HI, "#ffffff", "#ff4d4d"], sound: false });
    const hx = HOST_LEFT ? br.x - 140 : br.x + br.w + 140;
    const upY = Math.min(br.cy, 1080 - BAR - 90);
    H_(subT - 1.3, () => host.place(subT - 1.3, 0.45, HX, upY, 1.1, "inOut"));
    H_(subT - 0.8, () => host.place(subT - 0.8, 0.6, hx, br.cy + 6, 1.1, "inOut"));
    H_(subT + 0.15, () => host.react(subT + 0.15, "love"));
    // the end: the bars close in, the host stays a beat on black, then out
    const cl = Math.max(subT + 1.4, total - 1.25);
    barsOut = cl - 0.4;
    anim(barT, [{ translate: "0 0" }, { translate: "0 402px" }], cl, 0.6, { ease: "inOut", fill: "forwards" });
    anim(barB, [{ translate: "0 0" }, { translate: "0 -402px" }], cl, 0.6, { ease: "inOut", fill: "forwards" });
    cue(cl, "whoosh", 0.6);
    set(blackout, { opacity: 0 }, 0);
    anim(blackout, [{ opacity: 0 }, { opacity: 1 }], total - 0.7, 0.7, { ease: "linear", fill: "forwards" });
  }

  /* ---------- top bar: brand + chapter, hidden in the cold open ---------- */
  const showBarsAt = IN ? IN.start + 0.4 : HK ? HK.end : 0;
  set([brand, chapLab], { opacity: 0 }, 0);
  anim([brand, chapLab], [{ opacity: 0 }, { opacity: 1 }], showBarsAt, 0.6, { fill: "forwards" });
  if (barsOut) anim([brand, chapLab], [{ opacity: 1 }, { opacity: 0 }], barsOut, 0.3, { fill: "forwards" });
  hook((t) => {
    const c = CH.find(([a, b]) => t >= a && t < b);
    const s = c ? c[2] : "";
    if (chapLab.textContent !== s) chapLab.textContent = s;
  });

  /* ---------- ambient: grain, gates, fx ---------- */
  loop(grain, [{ translate: "0 0" }, { translate: "-60px 40px" }, { translate: "40px -30px" }, { translate: "-30px -50px" }, { translate: "0 0" }], 0, 0.42, { ease: "steps(4)" });
  hook((t) => {
    for (const [el, ws] of GATE) {
      const d = ws.some(([a, b]) => t >= a && t < b) ? "" : "none";
      if (el.style.display !== d) el.style.display = d;
    }
    let f = 0;
    for (const [a, p, d] of FL) if (t >= a && t < a + d) f = Math.max(f, p * (1 - (t - a) / d));
    flash.style.opacity = f.toFixed(3);
    let l = 0;
    let lx = 0;
    for (const [a, d] of LK) if (t >= a && t < a + d) ((l = Math.max(l, Math.sin(Math.PI * ((t - a) / d)))), (lx = (t - a) / d));
    leak.style.opacity = (l * 0.85).toFixed(3);
    leak.style.translate = `${(-25 + 50 * lx).toFixed(1)}% 0`;
    let dp = 0;
    for (const [a, d] of DP) if (t >= a - d / 2 && t < a + d / 2) dp = Math.max(dp, 1 - Math.abs(t - a) / (d / 2));
    dip.style.opacity = dp.toFixed(3);
    let sx = 0;
    let sy = 0;
    for (const [a, d, amp] of SHK) if (t >= a && t < a + d) {
      const q = 1 - (t - a) / d;
      sx = Math.sin((t - a) * 90) * amp * q;
      sy = Math.cos((t - a) * 70) * amp * 0.6 * q;
    }
    shots.style.translate = `${sx.toFixed(1)}px ${sy.toFixed(1)}px`;
  });

  HQ.sort((x, y) => x.t - y.t).forEach((x) => x.fn());
  // confetti bursts exist only while they fly
  for (const w of document.querySelectorAll("#stage .burst")) {
    const ts = [...w.children].flatMap((p) => p.getAnimations()).map((an) => an.effect.getTiming());
    if (!ts.length) continue;
    const a = Math.min(...ts.map((x) => x.delay)) / 1000;
    const b = Math.max(...ts.map((x) => x.delay + x.duration)) / 1000;
    set(w, { visibility: "hidden" }, 0);
    set(w, { visibility: "visible" }, a);
    set(w, { visibility: "hidden" }, b + 0.05);
  }
  void easeOut;
  void prog;
  K.finalize();
})();
