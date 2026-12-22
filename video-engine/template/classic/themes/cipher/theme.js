/* Cipher (from liftoff, owner 2026-12-23): a quantum-vault look for money-meets-tech stories (Bitcoin vs quantum computers).
   Electric-blue lattice and hash rain, gold keywords, a quantum-power meter in the rail that climbs but never reaches the break.
   Was: Liftoff: the altitude choreography re-dressed as a mission-control broadcast for "The Future Is Happening Now"
   (rockets, spaceflight, big engineering). Deep-space starfield streaming down past the camera (we are climbing),
   Earth's blue limb glowing at the bottom, a telemetry altitude tape in the left rail that flies the real mission
   profile (0 km -> orbit -> 0 km, board -> recap), flight-plan stage cards, plasma-orange keywords, "GO" mission
   stamps for punch lines, cyan telemetry numbers. Owner 2026-12-22. */
(async function () {
  const { anim, set, loop, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, LINES, total, IMG, h, esc, icon, mono, soft, tr, tokens, streamWords, image, kenBurns } = K;
  /* ================= story beats: punch stamps, up-next, impact, twist, comment card ================= */
  const V3 = (() => {
    const lineOf = (l) => (l ? LINES[l.id] : null);
    /** section without its punch / next lines (those get their own big visuals) */
    function split(s) {
      const punches = [];
      const body = [];
      let next = null;
      s.lines.forEach((l) => {
        if (l.cue === "punch" && lineOf(l)) punches.push(lineOf(l));
        else if (l.cue === "next" && lineOf(l)) next = lineOf(l);
        else body.push(l);
      });
      const tw = s.kind === "twist" ? lineOf(s.lines.find((l) => l.cue === "twist")) : null;
      return { s2: { ...s, lines: body }, punches, next, tw };
    }
    /** "why it matters to you" callout around the impact line */
    function impact(tx) {
      tx.paras.forEach((p) => {
        if (p.cue !== "impact") return;
        p.p.classList.add("v3-impact");
        const lab = h("div", "v3-impact-lab", null, `${icon("bolt")}<span>${esc(tr("Why it matters to you"))}</span>`);
        p.p.parentNode.insertBefore(lab, p.p);
        p.lab = lab;
      });
    }
    function stamp(parent, line, cls = "") {
      const sc = h("div", "v3-scrim " + cls, parent);
      const st = h("div", "v3-stamp " + cls, parent);
      h("div", "v3-stamp-tx", st, esc(line.tokens.map((tk) => tk.w).join(" ")));
      return { sc, st, line };
    }
    /** big meme-style stamp over a dimmed scene; must end before the next spoken line */
    function playStamp(p, tMax, o = {}) {
      const line = p.line;
      const t = line.start - 0.12;
      const out = Math.max(t + 0.75, Math.min(line.end + 0.85, tMax - 0.1));
      const rot = o.rot ?? -5;
      [p.sc, p.st].forEach((e) => set(e, { opacity: 0, visibility: "hidden" }, 0));
      set(p.sc, { visibility: "inherit" }, t - 0.12);
      anim(p.sc, [{ opacity: 0 }, { opacity: 1 }], t - 0.12, 0.12, { ease: "linear" });
      set(p.st, { visibility: "inherit" }, t);
      anim(p.st, [{ opacity: 0, scale: 2.4, rotate: "-18deg" }, { opacity: 1, scale: 0.93, rotate: `${rot}deg`, offset: 0.65 }, { opacity: 1, scale: 1, rotate: `${rot}deg` }], t, 0.34, { ease: "out" });
      anim(p.st, [{ scale: 1 }, { scale: 1.04 }, { scale: 1 }], t + 0.4, Math.max(0.3, out - t - 0.45), { ease: "inOut" });
      anim(p.st, [{ opacity: 1 }, { opacity: 0 }], out, 0.1, { fill: "forwards", ease: "out" });
      anim(p.sc, [{ opacity: 1 }, { opacity: 0 }], out + 0.12, 0.2, { fill: "forwards" });
      set(p.st, { visibility: "hidden" }, out + 0.1);
      set(p.sc, { visibility: "hidden" }, out + 0.32);
      cue(t + 0.04, "boom", 0.55);
      if (o.host) o.host.react(t + 0.06, o.react || "wow");
      if (o.burst) K.burst(o.burst.parent, o.burst.x, o.burst.y, t + 0.12, { n: 20, dist: 240, sound: false, z: o.burst.z ?? 96 });
      if (o.shake) shake(o.shake, t + 0.16, 10);
      return out + 0.32;
    }
    function shake(el, t, a = 12) {
      anim(el, [{ translate: "0 0" }, { translate: `${a}px ${-a * 0.6}px` }, { translate: `${-a * 0.8}px ${a * 0.5}px` }, { translate: `${a * 0.4}px ${-a * 0.2}px` }, { translate: "0 0" }], t, 0.32, { ease: "linear" });
    }
    function nextChip(parent, line, cls = "") {
      const el = h("div", "v3-next " + cls, parent);
      h("div", "v3-next-k", el, `<span>${esc(tr("Up next"))}</span>${icon("right")}`);
      const tx = h("div", "v3-next-tx", el);
      const spans = tokens(tx, line, "tok");
      return { el, tx, spans, line };
    }
    function playNext(n, tOut) {
      const t = n.line.start - 0.35;
      set(n.el, { opacity: 0, visibility: "hidden" }, 0);
      set(n.el, { visibility: "inherit" }, t);
      anim(n.el, [{ opacity: 0, translate: "140px 0", scale: 0.9 }, { opacity: 1, translate: "0 0", scale: 1 }], t, 0.5, { ease: "spring" });
      n.spans.forEach((sp, i) => anim(sp, [{ opacity: 0.32 }, { opacity: 1 }], n.line.tokens[i].s, 0.12));
      cue(t + 0.05, "whoosh", 0.45);
      if (tOut) anim(n.el, [{ opacity: 1 }, { opacity: 0 }], tOut, 0.25, { fill: "forwards" });
    }
    function comment(parent, line, cls = "") {
      const el = h("div", "v3-comment " + cls, parent);
      h("div", "v3-c-head", el, `<div class="v3-c-av">${esc(K.initials(B.channel))}</div><div class="v3-c-who"><b>${esc(B.channel)}</b><span>${esc(tr("asks you"))}</span></div>`);
      const q = h("div", "v3-c-q", el);
      const spans = tokens(q, line, "tok");
      const inp = h("div", "v3-c-in", el);
      inp.insertAdjacentHTML("beforeend", icon("comment"));
      const typing = h("span", "v3-c-typing", inp, esc(tr("Add a comment…")));
      const re = h("div", "v3-c-re", el);
      const like = h("div", "v3-c-pill", re, `${icon("heart")}<span>0</span>`);
      const rep = h("div", "v3-c-pill", re, `${icon("comment")}<span>0</span>`);
      return { el, q, spans, line, inp, typing, like: like.lastChild, rep: rep.lastChild };
    }
    function playComment(c, tOut) {
      const t = c.line.start - 0.45;
      set(c.el, { opacity: 0, visibility: "hidden" }, 0);
      set(c.el, { visibility: "inherit" }, t);
      anim(c.el, [{ opacity: 0, translate: "0 80px", scale: 0.85, rotate: "-3deg" }, { opacity: 1, translate: "0 0", scale: 1, rotate: "0deg" }], t, 0.55, { ease: "spring" });
      cue(t + 0.05, "pop", 0.6);
      c.spans.forEach((sp, i) => anim(sp, [{ opacity: 0.28 }, { opacity: 1 }], c.line.tokens[i].s, 0.12));
      K.countUp(c.like, "2,418", c.line.start + 0.3, Math.max(1, c.line.end - c.line.start));
      K.countUp(c.rep, "316", c.line.start + 0.6, Math.max(1, c.line.end - c.line.start));
      anim(c.inp, [{ scale: 1 }, { scale: 1.04 }, { scale: 1 }], c.line.end - 0.2, 0.5, { ease: "inOut" });
      if (tOut) {
        anim(c.el, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -40px" }], tOut, 0.35, { fill: "forwards", ease: "in" });
        set(c.el, { visibility: "hidden" }, tOut + 0.36);
      }
    }
    /** blackout + heartbeat in the silence before the twist line, then flash + slam */
    function twist(layer, flashParent, tw, tStart, o = {}) {
      const black = h("div", "v3-black " + (o.cls || ""), layer);
      const k = h("div", "v3-black-k", black);
      const ks = K.letters(k, "Decrypting…");
      const dots = h("div", "v3-black-dots", black, "<i></i><i></i><i></i>");
      const flash = h("div", "v3-flash", flashParent);
      return {
        black,
        play(o2 = {}) {
          const oo = { ...o, ...o2 };
          tStart = oo.tStart ?? tStart;
          const t2 = tw.start;
          const t1 = Math.min(Math.max(tStart, t2 - 1.2), t2 - 0.5);
          set(black, { opacity: 0, visibility: "hidden" }, 0);
          set(flash, { opacity: 0 }, 0);
          set(black, { visibility: "inherit" }, t1);
          anim(black, [{ opacity: 0 }, { opacity: 1 }], t1, 0.22, { ease: "linear" });
          anim(ks, [{ opacity: 0, scale: 2, filter: "blur(8px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], t1 + 0.1, 0.3, { stagger: Math.min(0.05, 0.5 / ks.length) });
          K.$$("i", dots).forEach((d, i) => loop(d, [{ opacity: 0.2, scale: 0.7 }, { opacity: 1, scale: 1.2 }, { opacity: 0.2, scale: 0.7 }], t1 + i * 0.15, 0.6));
          cue(t1 + 0.05, "rise", 0.7);
          [0.25, 0.6].forEach((d) => t1 + d < t2 - 0.1 && cue(t1 + d, "tick", 0.9));
          if (oo.host) oo.host.react(t1 + 0.1, "hmm", { hold: Math.max(0.3, t2 - t1 - 0.5) });
          anim(k, [{ opacity: 1 }, { opacity: 0 }], t2 - 0.12, 0.1, { fill: "forwards" });
          anim(dots, [{ opacity: 1 }, { opacity: 0 }], t2 - 0.12, 0.1, { fill: "forwards" });
          anim(black, [{ opacity: 1 }, { opacity: 0 }], t2, 0.3, { fill: "forwards" });
          set(black, { visibility: "hidden" }, t2 + 0.32);
          anim(flash, [{ opacity: 0 }, { opacity: 0.92, offset: 0.15 }, { opacity: 0 }], t2 - 0.04, 0.55, { ease: "out", fill: "forwards" });
          cue(t2 - 0.04, "boom", 1);
          if (oo.host) oo.host.react(t2 + 0.08, "wow", { hold: 1.6 });
          if (oo.shake) shake(oo.shake, t2 + 0.02, 16);
          if (oo.burst) {
            K.burst(oo.burst.parent, oo.burst.x, oo.burst.y, t2 + 0.1, { n: 34, dist: 380, sound: false, z: oo.burst.z ?? 96 });
            K.burst(oo.burst.parent, oo.burst.x, oo.burst.y, t2 + 0.3, { n: 18, dist: 220, kind: "spark", sound: false, z: oo.burst.z ?? 96 });
          }
          return t2;
        },
      };
    }
    /** largest box with the picture's shape inside maxW × maxH */
    function fitAR(ar, maxW, maxH) {
      let w = maxW;
      let hh = w / ar;
      if (hh > maxH) ((hh = maxH), (w = hh * ar));
      return { w: Math.round(w), h: Math.round(hh) };
    }
    /** bursts show their pieces only from their start time (the pieces would otherwise wait, visible, at the origin) */
    function fixBursts() {
      const list = [...document.querySelectorAll("#stage .burst")].map((w) => {
        const a = w.firstElementChild && w.firstElementChild.getAnimations()[0];
        const d = a ? Number(a.effect.getTiming().delay) / 1000 : 0;
        return { w, d };
      });
      hook((t) => list.forEach((b) => (b.w.style.visibility = t >= b.d - 0.01 && t <= b.d + 1.6 ? "visible" : "hidden")));
    }
    /** host reaction that matches a punchline */
    function reactFor(line, i = 0) {
      const w = line.tokens.map((tk) => tk.w).join(" ");
      if (/ouch|oof|yikes|brutal|pain|red|down|worst|ugh|harsh/i.test(w)) return "oops";
      if (/green|money|cash|\$|billion|million|rich|pay/i.test(w)) return "money";
      if (/fire|hot|buzz|internet|viral|everywhere|wild/i.test(w)) return "fire";
      if (/love|lineup|legend|icon|heart/i.test(w)) return "love";
      return ["wow", "yay", "fire"][i % 3];
    }
    return { split, impact, stamp, playStamp, shake, nextChip, playNext, comment, playComment, twist, fitAR, reactFor, fixBursts };
  })();

  /* ================= pixel kit: dot-matrix lettering, pixel wipes (cofounder-style dot art, Pip's pixels) ================= */
  // 5×7 dot-matrix glyphs, one string of 35 bits per character (row by row)
  const GLYPH = {
    A: "01110100011000111111100011000110001", B: "11110100011000111110100011000111110", C: "01110100011000010000100001000101110",
    D: "11110100011000110001100011000111110", E: "11111100001000011110100001000011111", F: "11111100001000011110100001000010000",
    G: "01110100011000010111100011000101111", H: "10001100011000111111100011000110001", I: "01110001000010000100001000010001110",
    J: "00111000100001000010000101001001100", K: "10001100101010011000101001001010001", L: "10000100001000010000100001000011111",
    M: "10001110111010110101100011000110001", N: "10001100011100110101100111000110001", O: "01110100011000110001100011000101110",
    P: "11110100011000111110100001000010000", Q: "01110100011000110001101011001001101", R: "11110100011000111110101001001010001",
    S: "01111100001000001110000010000111110", T: "11111001000010000100001000010000100", U: "10001100011000110001100011000101110",
    V: "10001100011000110001100010101000100", W: "10001100011000110101101011010101010", X: "10001100010101000100010101000110001",
    Y: "10001100010101000100001000010000100", Z: "11111000010001000100010001000011111",
    0: "01110100011001110101110011000101110", 1: "00100011000010000100001000010001110", 2: "01110100010000100010001000100011111",
    3: "11111000100010000010000011000101110", 4: "00010001100101010010111110001000010", 5: "11111100001111000001000011000101110",
    6: "00110010001000011110100011000101110", 7: "11111000010001000100010000100001000", 8: "01110100011000101110100011000101110",
    9: "01110100011000101111000010001001100", "$": "00100011111010001110001011111000100", ".": "00000000000000000000000000110001100",
    "?": "01110100010000100010001000000000100", "!": "00100001000010000100001000000000100", "-": "00000000000000011111000000000000000",
    "+": "00000001000010011111001000010000000", "#": "01010010101111101010111110101001010", ":": "00000011000110000000011000110000000",
    "%": "11001110100001000100010000101110011", ",": "00000000000000000000000000110000100", "'": "00100001000100000000000000000000000",
  };
  /**
   * Dot-matrix lettering (an LED board in Pip's dots): returns { el, lit, off, w, h }. Lit dots are SVG circles in
   * reading order (left to right), unlit ones stay as faint dots so the board reads as one panel.
   */
  function dotText(parent, text, o = {}) {
    const pitch = o.pitch ?? 14;
    const r = o.r ?? pitch * 0.36;
    const chars = String(text).toUpperCase().split("");
    const cols = chars.length * 6 - 1;
    const w = cols * pitch;
    const hh = 7 * pitch;
    const el = h("div", "dotm " + (o.cls || ""), parent);
    el.style.width = w + "px";
    el.style.height = hh + "px";
    let lit = "";
    let off = "";
    chars.forEach((ch, ci) => {
      const g = GLYPH[ch];
      for (let k = 0; k < 35; k++) {
        const x = (ci * 6 + (k % 5)) * pitch + pitch / 2;
        const y = Math.floor(k / 5) * pitch + pitch / 2;
        if (g && g[k] === "1") lit += `<circle class="dl" cx="${x}" cy="${y}" r="${r}"/>`;
        else if (o.panel !== false) off += `<circle class="do" cx="${x}" cy="${y}" r="${r * 0.55}"/>`;
      }
    });
    el.innerHTML = `<svg width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}" style="overflow:visible"><g class="offs">${off}</g><g class="lits">${lit}</g></svg>`;
    const litEls = [...el.querySelectorAll(".dl")].sort((a, b) => a.cx.baseVal.value - b.cx.baseVal.value || a.cy.baseVal.value - b.cy.baseVal.value);
    return { el, lit: litEls, off: el.querySelector(".offs"), w, h: hh };
  }
  /** Dots light up in a sweep from left to right (with a pop), between t and t + dur. */
  function dotSweep(dt, t, dur = 1.0) {
    const n = dt.lit.length;
    dt.lit.forEach((c, i) => anim(c, [{ opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1.25 }, { opacity: 1, scale: 1 }], t + (i / Math.max(1, n)) * dur, 0.32, { ease: "out" }));
    anim(dt.off, [{ opacity: 0 }, { opacity: 1 }], t - 0.1, 0.4);
  }
  /** Pixel wipe: the frame breaks into squares that flip on and off (a cut between scenes). */
  const wipeLayer = (() => {
    let layer = null;
    return () => layer || (layer = (() => { const e = h("div", "pxwipe see-through qa-skip", K.$("#stage")); return e; })());
  })();
  function pixelWipe(t, o = {}) {
    const N = o.cols ?? 16;
    const M = o.rows ?? 9;
    const sz = 1920 / N;
    const g = h("div", "pxw", wipeLayer());
    const r = rand(Math.round(t * 1000) + 7);
    set(g, { visibility: "hidden" }, 0);
    set(g, { visibility: "visible" }, t - 0.02);
    for (let y = 0; y < M; y++)
      for (let x = 0; x < N; x++) {
        const q = h("i", "", g);
        q.style.cssText = `left:${x * sz}px;top:${y * sz}px;width:${sz + 1}px;height:${sz + 1}px`;
        // a diagonal sweep with a little noise, then the squares leave in the same order
        const d = ((x / N) * 0.6 + (y / M) * 0.4) * 0.34 + r() * 0.08;
        anim(q, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], t + d, 0.12, { ease: "out" });
        anim(q, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.3 }], t + 0.5 + d, 0.14, { ease: "in", fill: "forwards" });
      }
    set(g, { visibility: "hidden" }, t + 1.1);
    cue(t, "whoosh", 0.5);
  }

  const SERIES = B.series || "The Future Is Happening Now";
  // the telemetry tape tops out at the mission's orbit (the first "275 km"-style number of the facts), else 250 km
  const ALT0 = 100; // the quantum-power meter in %: it climbs to ~72 and drops back, never "breaks"
  const fmtFt = (v) => Math.max(0, Math.round(v)).toLocaleString("en-US");
  const stage = K.$("#stage");
  const bg = h("div", "", stage);
  bg.id = "bg";
  const glow = h("div", "", stage);
  glow.id = "glow";
  const clouds = h("div", "", stage);
  clouds.id = "clouds";
  const cl1 = h("div", "cl cl1", clouds);
  const cl2 = h("div", "cl cl2", clouds);
  K.particles(stage, { n: 30, colors: [K.ACCENT, "#5fe3ff", "#ffb14a"], min: 4, max: 12, drift: 220, rise: 180, period: 8, seed: "ws-amb" });
  const camEl = h("div", "cam", stage);

  /* ---------- start dial ---------- */
  const dial = h("div", "", camEl);
  dial.id = "dial";
  const R = 262;
  let ticks = "";
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2 - Math.PI / 2;
    const major = i % 10 === 0;
    const r1 = R + 26;
    const r2 = R + (major ? 46 : 36);
    ticks += `<line class="tk" x1="${380 + Math.cos(a) * r1}" y1="${380 + Math.sin(a) * r1}" x2="${380 + Math.cos(a) * r2}" y2="${380 + Math.sin(a) * r2}" stroke="${major ? "#b9b5af" : "#d3cfca"}" stroke-width="${major ? 2 : 1.4}" stroke-linecap="round"/>`;
  }
  const circ = 2 * Math.PI * R;
  dial.innerHTML = `<svg viewBox="0 0 760 760"><g class="rot" style="transform-origin:380px 380px">${ticks}</g>
    <circle class="base" cx="380" cy="380" r="${R}" fill="none" stroke="#d8d5d1" stroke-width="1.5" stroke-dasharray="${circ}" stroke-dashoffset="${circ}" transform="rotate(-90 380 380)"/>
    <circle class="arc" cx="380" cy="380" r="${R}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${circ}" transform="rotate(-90 380 380)"/>
    <g class="orb" style="transform-origin:380px 380px"><circle cx="380" cy="${380 - R}" r="5" fill="var(--accent)"/><circle cx="380" cy="${380 + R}" r="3.5" fill="var(--accent)" opacity=".5"/></g>
    <g class="nums">${[...Array(10)].map((_, i) => { if (!i) return ""; const a = (i / 10) * Math.PI * 2 - Math.PI / 2; return `<text x="${380 + Math.cos(a) * (R + 78)}" y="${380 + Math.sin(a) * (R + 78) + 11}" text-anchor="middle">${i}</text>`; }).join("")}</g>
    <g class="needle" style="transform-origin:380px 380px"><path d="M376 384 L380 ${380 - R + 34} L384 384 Z"/><circle cx="380" cy="380" r="10"/></g></svg>`;
  const welcome = h("div", "", camEl);
  welcome.id = "welcome";
  // the channel's name on an LED board, drawn in Pip's dots (owner 2026-12-21: the channel must introduce itself)
  const logo = dotText(welcome, B.channel, { pitch: Math.min(15, Math.floor(1500 / (String(B.channel).length * 6))) });
  const welcomeSub = h("div", "", camEl, `<i></i>${esc(SERIES)}<i></i>${esc(tr("Welcome to {x}").replace("{x}", B.channel))}`);
  welcomeSub.id = "welcome-sub";

  /* ---------- app shell ---------- */
  const app = h("div", "", camEl);
  app.id = "app";
  const topbar = h("div", "", app);
  topbar.id = "topbar";
  topbar.innerHTML = `<div class="logo">${esc(K.initials(B.channel))}</div><div class="brandname">${esc(B.channel)}</div>`;
  const tickWrap = h("div", "tickwrap", topbar);
  const tickTrack = h("div", "ticktrack", tickWrap);
  K.tickerItems(tickTrack);
  h("div", "tb-right", topbar, `<span>${esc(B.dateShort)}</span><span class="live"><i></i>${tr("LIVE")}</span>`);

  const rail = h("div", "", app);
  rail.id = "rail";
  const railFull = h("div", "rail-full", rail);
  const toggle = h("div", "rail-toggle", railFull, icon("side"));
  const slot = h("div", "", railFull);
  slot.style.cssText = "position:absolute;left:85px;top:26px;width:150px;height:150px";
  h("div", "hostname", railFull, esc(B.host));
  h("div", "hostrole", railFull, `<i></i>${tr("Your daily brief")}`);
  const bubble = h("div", "bubble", railFull);
  const railMini = h("div", "rail-mini", rail);
  const miniSlot = h("div", "", railMini);
  miniSlot.style.cssText = "position:absolute;left:6px;top:14px;width:72px;height:72px";
  const miniNav = h("div", "mini-nav", railMini);
  // the altimeter: the whole story is one fall, counted down from the story's altitude to 0 ft (board → recap)
  const alt = h("div", "alti", railMini);
  const ALT_PX = 6; // tape pixels per km
  const tapeH = Math.ceil(ALT0 * ALT_PX) + 800;
  let atk = "";
  for (let f = 0; f <= ALT0; f += 5) {
    const y = tapeH - 400 - f * ALT_PX;
    const major = f % 25 === 0;
    atk += `<line x1="${major ? 46 : 60}" x2="76" y1="${y}" y2="${y}" class="${major ? "mj" : "mn"}"/>`;
    if (f % 25 === 0) atk += `<text x="40" y="${y + 5}" text-anchor="end">${f}</text>`;
  }
  const tapeWin = h("div", "alti-win", alt);
  const tape = h("div", "alti-tape", tapeWin);
  tape.innerHTML = `<svg width="84" height="${tapeH}" viewBox="0 0 84 ${tapeH}">${atk}</svg>`;
  h("div", "alti-ptr", alt);
  const altRead = h("div", "alti-read", alt, `<b>0</b><span>%</span>`);
  const altNum = altRead.firstChild;
  h("div", "alti-lab", alt, "QPU");
  h("div", "alti-tplus", alt, "RISK");
  const navs = B.sections.map((s) => {
    const m = h("div", "mn", miniNav);
    m.style.setProperty("--c", s.color);
    const bgs = h("div", "bgs", m);
    m.insertAdjacentHTML("beforeend", icon(K.KIND_ICON[s.kind]));
    const C = 2 * Math.PI * 22;
    m.insertAdjacentHTML("beforeend", `<svg class="ring" viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}" transform="rotate(-90 24 24)"/></svg>`);
    const ok = h("div", "ok", m, icon("check"));
    ok.style.background = s.color;
    return { m, bgs, ring: m.querySelector(".ring circle"), C, ok, ico: m.querySelector("svg.ico") };
  });

  const tray = h("div", "", app);
  tray.id = "tray";
  const thead = h("div", "trayhead", tray, `<div class="home">${icon("home")}</div>`);
  const crumbs = h("div", "crumbs", thead);
  const crumb = (a, b) => h("div", "", crumbs, `<span class="crumb">${esc(a)}</span>&nbsp;&nbsp;<span class="crumbsub">${esc(b)}</span>`);
  const crHome = crumb(tr("Home"), tr("Pick a topic and the brief builds itself from today's coverage."));
  const crPrep = crumb(tr("Brief"), `${tr("Building")} · ${B.topic}`);
  const crBoard = crumb(tr("Brief"), `${B.topic} · ${B.dateShort}`);
  const crRecap = crumb(tr("Brief"), tr("Recap"));

  // home
  const vHome = h("div", "view", tray);
  const greet = h("div", "greet", vHome);
  const greetWords = streamWords(greet, "Today's case");
  const greetSub = h("div", "greet-sub", vHome, esc(`${SERIES} · ${B.topic}`));
  const composer = h("div", "composer", vHome);
  const compRing = h("div", "ring", composer);
  const ph = h("div", "ph", composer, esc("Name a threat to trace…"));
  const typed = h("div", "typed", composer);
  const typedText = h("span", "", typed);
  const caret = h("span", "caret", typed);
  // Departure is monospace (0.6 em a character): size the prompt so all of it fits on one line in the box
  typed.style.fontSize = Math.max(22, Math.min(36, Math.floor(1060 / ((String(B.prompt).length + 1) * 0.62)))) + "px";
  const chips = h("div", "chips", composer);
  const attach = IMG.topic ? image("topic", chips, "attach", { credit: false }) : null;
  [
    ["Live threat", "#ff5a3c"],
    ["Checked facts", "#36a3ff"],
    ["Billions at stake", "#f5aa23"],
  ].forEach(([t, c]) => h("span", "chip", chips, `<i style="background:${c}"></i>${t}`));
  const goBtn = h("div", "go", composer, `Trace <span class="k">↵</span>`);
  const suggest = h("div", "suggest", vHome, esc(tr("People also search")));
  B.suggestions.forEach((s) => h("span", "chip", suggest, esc(s)));
  const homeImg = null;

  // prep
  const vPrep = h("div", "view", tray);
  const pTitle = h("div", "p-title", vPrep, esc("Security checks"));
  const pSub = h("div", "p-sub", vPrep, `${esc(B.topic)} · ${esc(B.date)}`);
  const stepsEl = h("div", "steps", vPrep);
  const hasMarket = B.sections.some((s) => s.kind === "market");
  void hasMarket;
  const STEPS = [
    { b: "Reading security reports", s: "Agencies, researchers, developers", n: Math.max(3, (B.sources || []).length), shape: "news" },
    { b: "Checking every time and date", s: "Each claim against its source", n: Math.max(3, B.facts.length + B.sections.length), shape: "search" },
    { b: "Separating risk from hype", s: "Said plainly, never guessed", n: 1, shape: "eye" },
    { b: "Building the case file", s: `${B.sections.length} files`, n: B.sections.length, shape: "bolt" },
  ];
  const steps = STEPS.map((st) => {
    const el = h("div", "step", stepsEl);
    const sbg = h("div", "sbg", el);
    const stI = h("div", "st", el);
    stI.innerHTML = `<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="14" fill="none" stroke="#e5e2de" stroke-width="2.5"/></svg>
      <svg class="spin" viewBox="0 0 34 34" style="transform-origin:17px 17px"><circle cx="17" cy="17" r="14" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="22 88"/></svg>
      <svg class="done" viewBox="0 0 34 34" style="transform-origin:17px 17px"><circle cx="17" cy="17" r="15.5" fill="#1f9d57"/><path d="M10.5 17.5l4.3 4.3 8.7-9" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="20" stroke-dashoffset="20"/></svg>`;
    h("div", "tx2", el, `<b>${esc(st.b)}</b><span>${esc(st.s)}</span>`);
    const ct = h("div", "ct", el, "–");
    return { ...st, el, sbg, spin: stI.querySelector(".spin"), done: stI.querySelector(".done"), donePath: stI.querySelector(".done path"), ct };
  });
  const pdial = h("div", "pdial", vPrep);
  const PR = 180;
  const pcirc = 2 * Math.PI * PR;
  let pt = "";
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2 - Math.PI / 2;
    pt += `<line class="pt" x1="${220 + Math.cos(a) * 196}" y1="${220 + Math.sin(a) * 196}" x2="${220 + Math.cos(a) * (i % 9 === 0 ? 212 : 205)}" y2="${220 + Math.sin(a) * (i % 9 === 0 ? 212 : 205)}" stroke="#d3cfca" stroke-width="1.6" stroke-linecap="round"/>`;
  }
  pdial.innerHTML = `<svg viewBox="0 0 440 440">${pt}<circle cx="220" cy="220" r="${PR}" fill="#fefdfc" stroke="#e5e2de" stroke-width="10"/>
    <circle class="parc" cx="220" cy="220" r="${PR}" fill="none" stroke="var(--accent)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${pcirc}" stroke-dashoffset="${pcirc}" transform="rotate(-90 220 220)"/></svg>
    <div class="pct"><span class="pv">0</span><small>%</small></div><div class="lab">${esc("Verifying")}</div>`;
  const parc = K.$(".parc", pdial);
  const pv = K.$(".pv", pdial);
  const plab = K.$(".lab", pdial);
  const ptks = K.$$(".pt", pdial);
  const feed = h("div", "feed", vPrep);
  if (!B.prepFeed.length) feed.style.display = "none"; // a scripted story has no live feed: no empty "Incoming" label
  h("div", "h6", feed, esc(tr("Incoming")));
  const fItems = B.prepFeed.slice(0, 12).map((f) => {
    const it = h("div", "fitem", feed);
    mono(f.source, it);
    K.clampLines(h("b", "", it, esc(f.title)), 2);
    h("span", "", it, `${esc(f.source)} · ${esc(f.ago)}`);
    return it;
  });
  const srcRow = h("div", "srcrow", vPrep);
  const srcH = h("div", "h6", srcRow, esc(tr("Sources in this brief")));
  const srcChips = h("div", "srcchips", srcRow);
  const sChips = B.sources.slice(0, 9).map((s) => {
    const c = h("span", "chip", srcChips);
    mono(s, c);
    c.appendChild(document.createTextNode(s));
    return c;
  });

  // board
  const vBoard = h("div", "view", tray);
  const bKick = h("div", "b-kicker", vBoard, `${esc(SERIES)} · ${esc(B.channel)}`);
  const bTitle = h("div", "b-title", vBoard);
  const bTitleW = streamWords(bTitle, `The story in ${B.sections.length} chapters`);
  const bStatus = h("div", "b-status", vBoard);
  const avs = h("div", "avs", bStatus);
  B.sources.slice(0, 6).forEach((s) => mono(s, avs, "mono round"));
  h("div", "pill2", bStatus, `<i></i>Case open · ${B.sections.length} files`);
  const grid = h("div", "grid", vBoard);
  const n = B.sections.length;
  const GW = 1732;
  const GH = 600; // ends above the caption bar (#cap, top 888)
  const gap = 20;
  const rects = [];
  const rh = (GH - gap) / 2;
  // two rows for any count: odd counts give the first card a double-width slot
  {
    const wideFirst = n % 2 === 1;
    const colsN = Math.max(2, Math.ceil((n + (wideFirst ? 1 : 0)) / 2));
    const cw = (GW - (colsN - 1) * gap) / colsN;
    let slotI = 0;
    for (let i = 0; i < n; i++) {
      const span = wideFirst && i === 0 ? 2 : 1;
      const col = slotI % colsN;
      const row = Math.floor(slotI / colsN);
      const w = cw * span + gap * (span - 1);
      rects.push([col * (cw + gap), row * (rh + gap), w, rh, i === 0 && w >= 640]);
      slotI += span;
    }
  }
  grid.classList.add(n >= 7 ? "dense" : "roomy");
  const cards = B.sections.map((s, i) => {
    const [x, y, w, hh, wide] = rects[i];
    const c = h("div", "card" + (wide ? " wide" : ""), grid);
    c.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${hh}px;--c:${s.color}`;
    const slotName = s.kind === "story" ? "story" : s.kind === "trends" ? "trends" : s.kind === "profile" ? ["portrait", "topic"].find((k) => IMG[k]) : null;
    const cimg = wide && slotName && IMG[slotName] ? image(slotName, c, "cimg", { credit: false }) : null;
    const hl = h("div", "hl", c);
    const tag = h("div", "tag", c, `<i></i><b>CH ${String(i + 1).padStart(2, "0")}</b>${esc(s.label)}`);
    const live = h("div", "state live2", c, "Decrypting");
    const done = h("div", "state done", c, `${icon("check")}Nominal`);
    // boarding pass: perforation and a stub with the chapter number in dots
    h("div", "bp-perf", c);
    const stub = h("div", "bp-stub", c, `<span>File</span>`);
    dotText(stub, String(i + 1).padStart(2, "0"), { pitch: 7, r: 2.6, cls: "bp-num" });
    const tw = wide && cimg ? w * 0.54 : w - 56;
    const sk = [0, 1, 2].map((k) => {
      const e = h("div", "skel", c);
      e.style.cssText += `;top:${76 + k * 30}px;width:${[tw - 30, tw - 90, tw * 0.55][k]}px`;
      return e;
    });
    const ttl = h("div", "ttl", c);
    if (!(wide && cimg)) ttl.style.right = "28px";
    const ttlW = streamWords(ttl, s.kind === "twist" ? "The part nobody expects." : (s.summary || s.label));
    const foot = h("div", "foot", c, esc(s.meta));
    const mini = h("div", "mini", c);
    if (wide && cimg) mini.style.right = "46%";
    buildMini(s, mini, (wide && cimg ? w * 0.54 : w) - 56);
    return { s, c, cimg, hl, tag, live, done, sk, ttl, ttlW, foot, mini };
  });
  function buildMini(s, el, w) {
    const v = s.visual;
    if (s.kind === "story") {
      const row = h("div", "", el);
      row.style.cssText = "position:absolute;left:0;bottom:0;display:flex;align-items:center;gap:14px";
      const av = h("div", "avs", row);
      av.style.marginLeft = "8px";
      [v.lead.source, ...v.related.map((r) => r.source)].slice(0, 5).forEach((src) => mono(src, av, "mono round"));
      h("div", "", row, `<span style="font:600 16px var(--f-text);color:var(--ink-2)">${v.outlets} ${esc(tr("outlets"))}</span>`);
    } else if (s.kind === "trends") {
      const max = Math.max(1, ...v.themes.map((t) => t.count));
      v.themes.slice(0, 3).forEach((t, k) => {
        const r = h("div", "", el);
        r.style.cssText = `position:absolute;left:0;right:0;top:${k * 30}px;height:22px;display:flex;align-items:center;gap:10px;font:600 14px var(--f-text);color:var(--ink-2)`;
        h("span", "", r, esc(t.term)).style.cssText = "width:130px;white-space:nowrap;overflow:hidden";
        const trk = h("div", "", r);
        trk.style.cssText = "flex:1;height:8px;border-radius:4px;background:#efedea;position:relative;overflow:hidden";
        const f = h("i", "mf", trk);
        f.style.cssText = `position:absolute;left:0;top:0;bottom:0;width:${(t.count / max) * 100}%;background:${s.color};border-radius:4px;transform-origin:0 50%`;
      });
    } else if (s.kind === "market") {
      const pts = v.series;
      const H = 70;
      const mn = Math.min(...pts, v.prevClose);
      const mx = Math.max(...pts, v.prevClose);
      const d = pts.map((p, k) => `${k ? "L" : "M"}${((k / (pts.length - 1)) * w).toFixed(1)},${(H - ((p - mn) / (mx - mn || 1)) * H).toFixed(1)}`).join("");
      el.innerHTML = `<svg width="${w}" height="${H + 4}" viewBox="0 -2 ${w} ${H + 4}" style="position:absolute;left:0;top:0;overflow:visible"><path class="mline" d="${d}" fill="none" stroke="${v.changePct >= 0 ? "#1f9d57" : "#d02b31"}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
      const pill = h("div", `pill ${v.changePct >= 0 ? "up" : "down"}`, el, `${icon(v.changePct >= 0 ? "up" : "down")}${K.fmtPct(v.changePct)}`);
      pill.style.cssText += ";position:absolute;right:0;top:-60px";
    } else if (s.kind === "drivers" || s.kind === "watch") {
      const list = s.kind === "drivers" ? v.drivers.map((d) => ({ dot: d.tone, label: `<b style="font-weight:650">${esc(d.category)}</b> · ${esc(d.title)}` })) : v.items.map((it) => ({ box: true, label: esc(it.title) }));
      list.forEach((it, k) => {
        const r = h("div", "", el);
        r.style.cssText = `position:absolute;left:0;right:0;top:${k * 30}px;display:flex;gap:10px;align-items:center;font:500 14px var(--f-text);color:var(--ink-2);white-space:nowrap;overflow:hidden`;
        const dot = h("i", "", r);
        dot.style.cssText = it.box
          ? `width:16px;height:16px;border-radius:5px;flex:none;border:1.8px solid ${s.color}`
          : `width:9px;height:9px;border-radius:50%;flex:none;background:${it.dot === "pressure" ? "#d02b31" : it.dot === "support" ? "#1f9d57" : "#a19e99"}`;
        h("span", "", r, it.label).style.cssText = "overflow:hidden;text-overflow:ellipsis";
      });
    } else if (s.kind === "people") {
      const row = h("div", "mrow", el);
      const ppl = v.people || [];
      const fitN = Math.max(2, Math.floor((w + 14) / 78));
      ppl.slice(0, fitN).forEach((pp) => {
        const im = pp.slot && IMG[pp.slot] ? image(pp.slot, row, "mav", { credit: false }) : null;
        if (!im) h("div", "mav ini", row, esc(K.initials(pp.name)));
      });
      if (ppl.length > fitN) h("div", "mav more", row, `+${ppl.length - fitN}`);
    } else if (s.kind === "gallery") {
      const row = h("div", "mrow", el);
      let used = 0;
      (v.items || []).forEach((it) => {
        if (!it.slot || !IMG[it.slot]) return;
        const tw = Math.round(Math.min(150, Math.max(60, 84 * K.imageAR(it.slot))));
        if (used + tw > w) return;
        used += tw + 10;
        image(it.slot, row, "mthumb", { credit: false }).el.style.width = tw + "px";
      });
    } else if (s.kind === "numbers") {
      const row = h("div", "mrow", el);
      (v.stats || []).slice(0, w > 600 ? 3 : 2).forEach((st) => {
        const c = h("div", "mstat " + (st.tone || "flat"), row);
        h("b", "", c, esc(st.big));
        h("span", "", c, esc(st.small));
      });
    } else if (s.kind === "profile") {
      (v.facts || []).slice(0, 3).forEach((f, k) => {
        const r = h("div", "mfact", el);
        r.style.top = `${k * 30}px`;
        h("span", "", r, esc(f.label));
        h("b", "", r, esc(f.value));
      });
    } else if (s.kind === "twist") {
      const row = h("div", "mrow", el);
      const tslot = v.slot && IMG[v.slot] ? v.slot : null;
      if (tslot) image(tslot, row, "mthumb mystery", { credit: false }).el.style.width = Math.round(Math.min(150, 84 * K.imageAR(tslot))) + "px";
      h("div", "mlock", row, `${icon("fire")}<span>${esc(tr("Stay to the end"))}</span>`);
    }
  }

  // detail overlays
  const details = B.sections.map((s, i) => {
    const d = h("div", "detail", tray);
    d.style.setProperty("--c", s.color);
    d.style.setProperty("--cs", soft(s.color, 0.1));
    d.style.setProperty("--cw", soft(s.color, 0.07));
    d.style.setProperty("--mark", soft(s.color, 0.2));
    const wash = h("div", "wash", d);
    const progEl = h("div", "d-prog", d);
    const progFill = h("i", "", progEl);
    const crumbEl = h("div", "d-crumb", d, `${icon("home")}<span>Case file</span><span>›</span><b>${esc(s.label)}</b>`);
    const count = h("div", "d-count", d, `${String(i + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`);
    const close = h("div", "d-close", d, icon("x"));
    const label = h("div", "d-label", d, `${icon(K.KIND_ICON[s.kind])}${esc(s.label)}`);
    const hostTag = h("div", "d-host", d, `<b>${esc(B.host)}</b><span>Chapter ${i + 1} · ${esc(s.label)}</span>`);
    K.particles(d, { n: 16, colors: [s.color, soft(s.color, 0.5)], min: 6, max: 16, kind: "bokeh", drift: 160, rise: 140, period: 9, seed: "wsd" + i, cls: "d-amb" });
    const sp = V3.split(s);
    const tx = K.sectionText(d, sp.s2);
    V3.impact(tx);
    // the picture is a feathered plate that melts into the sky (owner 2026-12-22: no thick window bezel),
    // with amber viewfinder corners beside it (outside the plate's fade mask)
    // streaming-app hero: the chapter's picture, blurred and colour-graded, fills the panel behind everything
    // and fades out to the left where the words sit (blurred ≥ 8 px, so it is a backdrop, not a picture on text)
    const hero = h("div", "d-hero", d);
    d.insertBefore(hero, d.firstChild);
    const frame = h("div", "d-frame", d);
    h("i", "win-glare", frame);
    const hud = h("div", "d-hud", d);
    const vis = h("div", "d-vis", d);
    vis.classList.add("k-" + s.kind);
    let trendImg = null;
    if (s.kind === "trends" && IMG.trends) trendImg = image("trends", vis, "trend-img");
    const items = K.buildVisual(sp.s2, vis, { profileSlot: null });
    const stamps = sp.punches.map((l) => V3.stamp(d, l));
    const nextC = sp.next ? V3.nextChip(d, sp.next) : null;
    const tw = sp.tw ? V3.twist(camEl, stage, sp.tw, 0, { host: null }) : null;
    return { s, sp, d, wash, progFill, crumbEl, count, close, label, hostTag, tx, frame, hud, hero, vis, items, trendImg, stamps, nextC, tw };
  });

  // recap
  const vRecap = h("div", "view", tray);
  const rKick = h("div", "r-kicker", vRecap, esc("Case log"));
  const rTitle = h("div", "r-title", vRecap);
  const rTitleW = streamWords(rTitle, `The whole story in ${B.takeaways.length} lines`);
  // every row on screen whatever the count (5 rows at the old 192 px pitch ran off the bottom)
  const TK0 = 215; // (view coordinates: the view itself starts ~108 px down the screen)
  const TKP = Math.min(192, Math.floor((925 - TK0) / Math.max(1, B.takeaways.length)));
  const tkRows = B.takeaways.map((l, k) => {
    const r = h("div", "tkrow", vRecap);
    r.style.top = `${TK0 + k * TKP}px`;
    if (TKP < 192) (r.style.height = `${TKP - 18}px`), (r.style.paddingTop = `${Math.max(14, Math.round((TKP - 18 - 92) / 2))}px`);
    r.style.setProperty("--mark", soft(K.ACCENT, 0.18));
    h("div", "n", r, String(k + 1));
    const tx = h("div", "tx", r);
    const line = LINES[l.id];
    const spans = tokens(tx, line);
    const mk = h("div", "mark", tx);
    return { r, tx, spans, mk, line };
  });
  const collage = h("div", "collage", vRecap);
  const cImgs = [
    // a clean stack, no picture on another picture
    ["story", "left:40px;top:0;width:480px;height:228px"],
    ["topic", "left:40px;top:246px;width:480px;height:228px"],
    ["driver-0", "left:40px;top:492px;width:480px;height:228px"],
  ]
    .filter(([s]) => IMG[s])
    .map(([s, css]) => {
      const im = image(s, collage, "", { credit: false });
      im.el.style.cssText += ";" + css;
      return im;
    });

  // dock
  const dock = h("div", "", app);
  dock.id = "dock";
  const dockItems = [["home", "#59544f"], ...B.sections.map((s) => [K.KIND_ICON[s.kind], s.color])].map(([ic, col]) => {
    const e = h("div", "dk", dock, icon(ic));
    e.style.background = `linear-gradient(160deg, ${soft(col, 0.75)}, ${col})`;
    return { e, dot: h("div", "dot", e) };
  });

  // host, captions, outro, cursor
  const host = K.mascot(camEl, { size: 150 });
  const hostBubble = h("div", "", camEl);
  hostBubble.id = "host-bubble";
  const qL0 = (T("outro").lines || []).find((l) => l.id === "outro-0");
  const cmt = qL0 ? V3.comment(camEl, qL0) : null;
  const sub = h("div", "", camEl);
  sub.id = "sub";
  const subBtn = h("div", "btn", sub, `${icon("bell")}${esc(tr("Subscribe"))}`);
  const subOn = h("div", "btn on", sub, `${icon("check")}${esc(tr("Subscribed"))}`);
  const endline = h("div", "", camEl, `${esc(SERIES)} · ${esc(B.channel)}`);
  endline.id = "endline";
  const like = h("div", "", camEl);
  like.id = "like";
  const likeBtn = h("div", "btn", like, `${icon("heart")}${esc(tr("Like"))}`);
  const likeOn = h("div", "btn on", like, `${icon("heart")}${esc(tr("Liked"))}`);
  const cur = K.cursor(camEl);
  // the channel is on screen the whole video (owner 2026-12-21): a pinned tag with Pip's dots and a live dot
  const bug = h("div", "", stage);
  bug.id = "bug";
  const bugDots = dotText(bug, K.initials(B.channel) || "DB", { pitch: 5, r: 1.9, cls: "bug-dots" });
  h("div", "bug-name", bug, esc(B.channel));
  h("i", "bug-live", bug);
  // big karaoke captions for every spoken line outside the sections (the word being said sits in a solid block)
  const capBar = h("div", "", stage);
  capBar.id = "cap";
  const capLns = [];
  function capLines(lines, endT) {
    lines.forEach((l, k) => {
      if (!l || !l.tokens || !l.tokens.length) return;
      const box = h("div", "cap-ln", capBar);
      const inner = h("div", "cap-in", box);
      const spans = K.tokens(inner, l, "cw");
      const tIn = l.start - 0.2;
      const tOut = lines[k + 1] ? lines[k + 1].start - 0.22 : endT;
      set(box, { visibility: "hidden" }, 0);
      set(box, { visibility: "visible" }, tIn);
      anim(inner, [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], tIn, 0.25, { ease: "out" });
      if (tOut != null) set(box, { visibility: "hidden" }, tOut);
      spans.forEach((sp, i) => {
        const tk = l.tokens[i];
        const nx = l.tokens[i + 1];
        // cipher captions (owner 2026-12-23: the black/orange bar looked old-fashioned): no box, words float on a soft
        // fade; the word being said lifts, turns bright and gets an electric underline that slides in and out
        const tOff = Math.max(tk.s + 0.14, nx ? nx.s : tk.e + 0.25);
        anim(sp, [{ opacity: 0.38, translate: "0 6px" }, { opacity: 1, translate: "0 0" }], tk.s - 0.02, 0.14, { ease: "out" });
        anim(sp, [{ backgroundSize: "0% 5px", textShadow: "0 2px 14px rgba(0,0,0,.8)" }, { backgroundSize: "100% 5px", textShadow: "0 0 22px rgba(54,163,255,.75), 0 2px 14px rgba(0,0,0,.8)" }], tk.s, 0.1, { ease: "out" });
        anim(sp, [{ backgroundSize: "100% 5px", textShadow: "0 0 22px rgba(54,163,255,.75), 0 2px 14px rgba(0,0,0,.8)" }, { backgroundSize: "0% 5px", textShadow: "0 2px 14px rgba(0,0,0,.8)" }], tOff, 0.12, { fill: "forwards" });
      });
      K.fit(inner, { min: 30, max: 46, maxW: 1480, maxH: 128 });
      capLns.push(inner);
    });
  }
  const fade = h("div", "", stage);
  fade.id = "fade";
  K.coldOpen(stage);
  // the cold open names the series, not a date
  const hkTag = K.$(".hook .hk-tag");
  if (hkTag) hkTag.innerHTML = `<i></i>${esc(SERIES)}`;

  /* ================= measure ================= */
  await K.ready();
  K.setRoot(camEl);
  // early phases use the wide sidebar
  tray.style.left = "332px";
  tray.style.width = "1576px";
  const composerRect = K.rectOf(composer);
  const slotRect = K.rectOf(slot);
  const toggleRect = K.rectOf(toggle);
  tray.style.left = "";
  tray.style.width = "";
  const miniRect = K.rectOf(miniSlot);
  cards.forEach((c) => {
    const avail = c.c.offsetHeight - 66 - (c.mini.childElementCount ? 168 : 60);
    K.fit(c.ttl, { min: 17, max: n >= 7 ? 27 : 30, maxH: avail });
  });
  details.forEach((dt) => {
    // frames take the shape of their pictures
    const it = dt.items;
    if (it.photo && it.photo.img) {
      const sz = V3.fitAR(it.photo.img.ar, 600, 330);
      Object.assign(it.photo.el.style, { width: sz.w + "px", height: sz.h + "px", alignSelf: "center" });
    }
    if (it.lead && it.lead.img) it.lead.img.el.style.height = Math.round(clamp(600 / it.lead.img.ar, 220, 330)) + "px";
    if (it.twist && it.twist.img) {
      const sz = V3.fitAR(it.twist.img.ar, 528, 250);
      Object.assign(it.twist.img.el.style, { width: sz.w + "px", height: sz.h + "px" });
    }
    Object.keys(it).forEach((k) => {
      if (k.startsWith("pic-") && it[k].img) it[k].img.el.style.width = Math.round(clamp(130 * it[k].img.ar, 92, 210)) + "px";
    });
    if (dt.nextC) K.fit(dt.nextC.tx, { min: 18, max: 28, maxH: 40 });
    // left column: title, then ONE spoken line at a time, big (owner 2026-12-21: live text must be easy to read)
    K.fit(dt.tx.title, { min: 38, max: 60, maxW: 960, maxH: 150 });
    const bodyTop = dt.tx.title.offsetTop + dt.tx.title.offsetHeight + 34;
    dt.tx.body.style.top = bodyTop + "px";
    const avail = Math.min(320, 690 - bodyTop);
    dt.tx.body.style.height = avail + "px";
    let fsz = 54;
    dt.tx.paras.forEach((q) => (fsz = Math.min(fsz, K.fit(q.p, { min: 30, max: 54, maxW: 960, maxH: avail }))));
    dt.tx.paras.forEach((q) => (q.p.style.fontSize = fsz + "px"));
    // right column: the picture frame on top, the section's data under it
    for (const key of ["volume", "income", "range", "why"]) {
      if (dt.vis.scrollHeight <= 330) break;
      const it = dt.items[key];
      if (it) (it.el.remove(), delete dt.items[key]);
    }
    if (dt.vis.scrollHeight > 330 && dt.trendImg) (dt.trendImg.el.remove(), (dt.trendImg = null));
    // zoom also scales the box's own top/right, so put them back where the frame layout wants them
    const vz = K.fitBox(dt.vis, 330, 0.5);
    if (vz < 1) (dt.vis.style.top = (560 / vz).toFixed(1) + "px"), (dt.vis.style.right = (56 / vz).toFixed(1) + "px");
    K.measureText(dt.tx);
    dt.rect = K.rectOf(dt.d);
    dt.closeRect = K.rectOf(dt.close);
    dt.labelRect = K.rectOf(dt.label);
    Object.values(dt.items).forEach((it) => (it.rect = K.rectOf(it.el)));
    dt.stampRects = dt.stamps.map((p) => K.rectOf(p.st));
    if (dt.items.twist) dt.twistRect = K.rectOf(dt.items.twist.el);
  });
  tkRows.forEach((r) => (r.boxes = K.wordBoxes(r.spans)));
  cards.forEach((c) => (c.rect = K.rectOf(c.c)));
  const navRects = navs.map((nv) => K.rectOf(nv.m));
  const subRect = K.rectOf(sub);
  const likeRect = K.rectOf(like);
  const rTitleRect = K.rectOf(rTitle);

  /* ================= schedule ================= */
  const cam = K.camera(camEl);
  const boot = T("boot");
  const b0 = boot.start;
  pixelWipe(b0 - 0.4);
  // the channel tag appears once the cold open hands over and stays to the end
  set(bug, { opacity: 0 }, 0);
  anim(bug, [{ opacity: 0, translate: "-20px 0" }, { opacity: 1, translate: "0 0" }], T("intro").start + 0.3, 0.5, { fill: "forwards" });
  dotSweep(bugDots, T("intro").start + 0.4, 0.5);
  loop(K.$(".bug-live", bug), [{ opacity: 1 }, { opacity: 0.25 }, { opacity: 1 }], 0, 1.6);
  set(fade, { opacity: 0 }, 0);
  anim(bg, [{ translate: "0 0" }, { translate: "-22px -22px" }], 0, total, { ease: "linear" });
  loop(glow, [{ translate: "0 0", scale: 1 }, { translate: "80px 40px", scale: 1.08 }, { translate: "0 0", scale: 1 }], 0, 14);
  anim(K.$(".base", dial), [{ strokeDashoffset: circ }, { strokeDashoffset: 0 }], b0 + 0.1, 1.4, { ease: "inOut" });
  anim(K.$(".arc", dial), [{ strokeDashoffset: circ }, { strokeDashoffset: circ * 0.02 }], b0 + 0.3, boot.end - b0 + 0.6, { ease: "inOut" });
  anim(K.$$(".tk", dial), [{ opacity: 0 }, { opacity: 1 }], b0 + 0.1, 0.25, { stagger: 0.01 });
  loop(K.$(".rot", dial), [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 90, { ease: "linear" });
  loop(K.$(".orb", dial), [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 9, { ease: "linear" });
  // altimeter needle unwinds (falling), numerals light up
  // clouds keep rising past the camera the whole video (we are falling)
  loop(cl1, [{ translate: "0 -1080px" }, { translate: "0 0" }], 0, 30, { ease: "linear" });
  loop(cl2, [{ translate: "0 -1080px" }, { translate: "0 0" }], 0, 11, { ease: "linear" });
  {
    const altA = T("board").start;
    const altB = T("recap").start + 0.6;
    hook((t) => {
      const pp = prog(t, altA, altB);
      // mission profile: climb to orbit, coast, come home (0 at the recap)
      const a = ALT0 * 0.72 * (pp < 0.3 ? easeInOut(pp / 0.3) : pp < 0.7 ? 1 : 1 - easeInOut((pp - 0.7) / 0.3));
      altNum.textContent = fmtFt(a);
      tape.style.transform = `translateY(${(320 - (tapeH - 400 - a * ALT_PX)).toFixed(1)}px)`;
      altRead.classList.toggle("ground", pp >= 1);
      altRead.classList.toggle("orbit", a >= ALT0 - 0.5);
    });
    cue(altB, "chime", 0.5);
  }
  dotSweep(logo, b0 + 0.2, 1.0);
  cue(b0 + 0.2, "blip", 0.5);
  anim(welcome, [{ scale: 1 }, { scale: 1.03 }, { scale: 1 }], b0 + 1.3, 0.5, { ease: "inOut" });
  anim(welcomeSub, [{ opacity: 0, translate: "0 10px" }, { opacity: 1, translate: "0 0" }], b0 + 1.1, 0.5);
  set(app, { opacity: 0 }, 0);
  set(sub, { opacity: 0 }, 0);
  set(endline, { opacity: 0 }, 0);

  /* ---------- intro: owl forms exactly in the ring centre ---------- */
  const normW = (x) => String(x).toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const intro = T("intro");
  // the big LED logo holds while the channel name is said ("Welcome to The Daily Brief"), then moves up for Pip
  const il = intro.lines[0];
  const chLast = normW(String(B.channel).split(/\s+/).pop());
  const chTok = il ? il.tokens.find((tk) => normW(tk.w) === chLast) : null;
  const mv = Math.min(intro.end - 0.9, Math.max(intro.start + 0.3, chTok ? chTok.e + 0.1 : il ? il.start + 1.4 : intro.start));
  anim(welcome, [{ translate: "0 0", scale: 1 }, { translate: "0 -318px", scale: 0.62 }], mv, 0.6, { ease: "inOut", fill: "forwards" });
  anim(welcomeSub, [{ translate: "0 0" }, { translate: "0 -360px" }], mv, 0.6, { ease: "inOut", fill: "forwards" });
  // the altimeter face (needle + numerals) comes up only once the LED name has moved off the dial, so no line
  // crosses the channel name; the ring stays faint behind the name while it is read
  set(K.$$(".nums text", dial), { opacity: 0 }, 0);
  set(K.$(".needle", dial), { opacity: 0 }, 0);
  set(K.$("svg", dial), { opacity: 0.25 }, 0);
  anim(K.$("svg", dial), [{ opacity: 0.25 }, { opacity: 1 }], mv, 0.6, { fill: "forwards" });
  anim(K.$(".needle", dial), [{ opacity: 0, rotate: "0deg" }, { opacity: 1, rotate: "-1500deg" }], mv + 0.3, 2.4, { ease: "out", fill: "forwards" });
  anim(K.$$(".nums text", dial), [{ opacity: 0 }, { opacity: 1 }], mv + 0.35, 0.2, { stagger: 0.05, fill: "forwards" });
  anim([welcome, welcomeSub], [{ opacity: 1 }, { opacity: 0 }], T("workspace").start, 0.4, { fill: "forwards" });
  host.place(0, 0.001, 960, 520, 1.55);
  host.assemble(mv + 0.15);
  capLines(intro.lines, intro.end - 0.1);
  host.hop(mv + 0.9);
  if (intro.lines[1]) host.morph(intro.lines[1].tokens[Math.floor(intro.lines[1].tokens.length * 0.35)].s, "news").morph(intro.lines[1].tokens[Math.floor(intro.lines[1].tokens.length * 0.55)].s, "search").morph(intro.lines[1].tokens[Math.floor(intro.lines[1].tokens.length * 0.75)].s, "chart");
  if (intro.lines[2]) host.morph(intro.lines[2].start - 0.2, "owl").hop(intro.lines[2].start + 0.5);

  /* ---------- workspace: shell opens, host moves to the sidebar, types the topic ---------- */
  const ws = T("workspace");
  const s0 = ws.start;
  anim(dial, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.7 }], s0, 1.0, { ease: "in", fill: "forwards" });
  set(app, { opacity: 1 }, s0 + 0.2);
  anim(tray, [{ left: "332px", width: "1576px" }, { left: "332px", width: "1576px" }], 0, 0.01, { fill: "both" });
  anim(railMini, [{ opacity: 0 }, { opacity: 0 }], 0, 0.01, { fill: "both" });
  anim(topbar, [{ opacity: 0, translate: "0 -20px" }, { opacity: 1, translate: "0 0" }], s0 + 0.3, 0.6);
  K.marquee(tickTrack, 55);
  anim(tray, [{ opacity: 0, translate: "0 60px", scale: 0.97 }, { opacity: 1, translate: "0 0", scale: 1 }], s0 + 0.35, 0.9);
  anim([...railFull.children].filter((c) => c !== bubble), [{ opacity: 0, translate: "-24px 0" }, { opacity: 1, translate: "0 0" }], s0 + 0.6, 0.6, { stagger: 0.06 });
  anim(dock, [{ opacity: 0, translate: "0 90px" }, { opacity: 1, translate: "0 0" }], s0 + 1.0, 0.8, { ease: "spring" });
  host.place(s0 + 0.25, 1.15, slotRect.cx, slotRect.cy, 1);
  cue(s0 + 0.3, "whoosh");
  anim(bubble, [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], s0 + 1.3, 0.5);
  [crPrep, crBoard, crRecap].forEach((c) => set(c, { opacity: 0 }, 0));
  [vPrep, vBoard, vRecap, ...details.map((d) => d.d)].forEach((v) => set(v, { opacity: 0, visibility: "hidden" }, 0));
  anim(greetWords, [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "0 0" }], s0 + 1.0, 0.6, { stagger: 0.08 });
  anim(greetSub, [{ opacity: 0 }, { opacity: 1 }], s0 + 1.3, 0.6);
  anim(composer, [{ opacity: 0, translate: "0 30px", scale: 0.97 }, { opacity: 1, translate: "0 0", scale: 1 }], s0 + 1.2, 0.8, { ease: "spring" });
  anim(suggest, [{ opacity: 0 }, { opacity: 1 }], s0 + 1.6, 0.6);
  if (homeImg) {
    anim(homeImg.el, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], s0 + 1.7, 0.8);
    kenBurns(homeImg, s0 + 1.5, ws.end - s0 + 2, { from: 1.2, to: 1.05 });
  }
  const typing = ws.typing;
  const tStart = typing[0];
  const tEnd = typing[typing.length - 1];
  cam.to(tStart - 0.7, 0.9, 1.32, composerRect.cx, composerRect.cy + 30);
  // focus: everything that the zoom would cut in half fades away
  const zoomHide = [greet, greetSub, suggest, ...(homeImg ? [homeImg.el] : [])];
  anim(zoomHide, [{ opacity: 1 }, { opacity: 0 }], tStart - 0.7, 0.5, { fill: "forwards" });
  anim(zoomHide, [{ opacity: 0 }, { opacity: 1 }], tEnd + 0.7, 0.5, { fill: "forwards" });
  anim(compRing, [{ opacity: 0 }, { opacity: 1 }], tStart - 0.4, 0.3);
  set(ph, { opacity: 0 }, tStart);
  typing.forEach((tt) => cue(tt, "key", 0.8));
  hook((t) => {
    let k = 0;
    while (k < typing.length && typing[k] <= t) k++;
    typedText.textContent = B.prompt.slice(0, k);
    caret.style.opacity = t < tStart - 0.4 ? 0 : t <= tEnd + 0.5 || Math.floor(t * 2.2) % 2 === 0 ? 1 : 0;
  });
  host.morph(tStart - 0.3, "search");
  if (attach) anim(attach.el, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], tEnd + 0.1, 0.4, { ease: "spring" });
  const press = tEnd + 0.45;
  anim(goBtn, [{ scale: 1 }, { scale: 0.93 }, { scale: 1 }], press - 0.05, 0.3, { ease: "inOut" });
  cue(press, "enter");
  cam.to(press + 0.25, 0.9, 1, 960, 540);
  capLines(ws.lines, T("prep").start + 0.2);

  /* ---------- prep: the host changes shape with each step ---------- */
  const pr = T("prep");
  const p0 = pr.start;
  const p1 = pr.end;
  anim(vHome, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -40px" }], p0, 0.5, { ease: "in", fill: "forwards" });
  set(vHome, { visibility: "hidden" }, p0 + 0.5);
  set(vPrep, { visibility: "visible" }, p0 + 0.1);
  anim(vPrep, [{ opacity: 0 }, { opacity: 1 }], p0 + 0.2, 0.4);
  anim(crHome, [{ opacity: 1 }, { opacity: 0 }], p0, 0.3, { fill: "forwards" });
  anim(crPrep, [{ opacity: 0, translate: "0 8px" }, { opacity: 1, translate: "0 0" }], p0 + 0.2, 0.4);
  anim([pTitle, pSub], [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], p0 + 0.3, 0.6, { stagger: 0.1 });
  const work0 = p0 + 0.7;
  const work1 = p1 - 1.3;
  const per = (work1 - work0) / steps.length;
  anim(steps.map((s) => s.el), [{ opacity: 0, translate: "-30px 0" }, { opacity: 1, translate: "0 0" }], p0 + 0.4, 0.5, { stagger: 0.08 });
  steps.forEach((st, i) => {
    const a = work0 + i * per;
    const b = a + per;
    set(st.spin, { opacity: 0 }, 0);
    set(st.done, { opacity: 0 }, 0);
    anim(st.sbg, [{ opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1 }], a, 0.35);
    set(st.spin, { opacity: 1 }, a);
    loop(st.spin, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 0.8, { ease: "linear" });
    set(st.spin, { visibility: "hidden" }, b);
    anim(st.done, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], b, 0.35, { ease: "spring" });
    anim(st.donePath, [{ strokeDashoffset: 20 }, { strokeDashoffset: 0 }], b + 0.1, 0.3);
    anim(st.sbg, [{ opacity: 1 }, { opacity: 0 }], b + 0.4, 0.5);
    cue(b, "tick", 0.7);
    host.morph(a + 0.05, st.shape);
    hook((t) => (st.ct.textContent = t < a ? "–" : `${Math.round(easeOut(prog(t, a, b)) * st.n)}/${st.n}`));
  });
  host.morph(work1 + 0.35, "check").morph(p1 - 0.25, "owl");
  anim(parc, [{ strokeDashoffset: pcirc }, { strokeDashoffset: 0 }], work0, work1 - work0 + 0.4, { ease: "inOut" });
  anim(pdial, [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], p0 + 0.4, 0.7, { ease: "spring" });
  ptks.forEach((tk, i) => anim(tk, [{ stroke: "#d3cfca" }, { stroke: K.ACCENT }], work0 + (i / ptks.length) * (work1 - work0 + 0.4), 0.2));
  const LABS = steps.map((s) => s.b);
  hook((t) => {
    const q = easeInOut(prog(t, work0, work1 + 0.4));
    pv.textContent = Math.round(q * 100);
    plab.textContent = q >= 1 ? "Verified" : t < work0 ? "Verifying" : LABS[Math.min(LABS.length - 1, Math.floor(prog(t, work0, work1) * steps.length))];
  });
  cue(work1 + 0.45, "chime");
  anim(pdial, [{ scale: 1 }, { scale: 1.05 }, { scale: 1 }], work1 + 0.4, 0.5, { ease: "inOut" });
  const fStep = Math.min(0.85, (work1 - work0) / Math.max(1, fItems.length));
  fItems.forEach((it, i) => {
    const ai = work0 - 0.2 + i * fStep;
    anim(it, [{ opacity: 0, translate: "0 0", scale: 0.94 }, { opacity: 1, translate: "0 0", scale: 1 }], ai + 0.42, 0.4, { ease: "spring" });
    for (let j = i + 1; j < fItems.length; j++) anim(it, [{ translate: `0 ${(j - i) * 104}px` }], work0 - 0.2 + j * fStep, 0.45);
    if (i % 3 === 0) cue(ai, "blip", 0.35);
  });
  anim(srcH, [{ opacity: 0 }, { opacity: 1 }], p0 + 1.0, 0.4);
  anim(sChips, [{ opacity: 0, translate: "0 16px", scale: 0.9 }, { opacity: 1, translate: "0 0", scale: 1 }], p0 + 1.2, 0.45, { stagger: Math.min(0.5, (work1 - p0 - 1.5) / sChips.length), ease: "spring" });
  capLines(pr.lines, T("board").start + 0.2);

  /* ---------- board: cursor collapses the sidebar, sections stream in ---------- */
  const bd = T("board");
  const bb = bd.start;
  cur.to(bb - 0.4, 0.01, 1500, 900).show(bb - 0.4);
  const tg = cur.press(bb - 0.35, toggleRect, 0.5, 0.5, 0.6);
  const col0 = tg + 0.05;
  anim(railFull, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "-60px 0" }], col0, 0.45, { ease: "in", fill: "forwards" });
  anim(railMini, [{ opacity: 0 }, { opacity: 1 }], col0 + 0.3, 0.4, { fill: "forwards" });
  anim(tray, [{ left: "332px", width: "1576px" }, { left: "96px", width: "1812px" }], col0, 0.7, { ease: "inOut", fill: "forwards" });
  anim(dock, [{ left: "1120px" }, { left: "1002px" }], col0, 0.7, { ease: "inOut" });
  host.place(col0, 0.7, miniRect.cx, miniRect.cy, 72 / 150);
  cue(col0, "whoosh", 0.6);
  anim(navs.map((n2) => n2.m), [{ opacity: 0, translate: "-20px 0" }, { opacity: 1, translate: "0 0" }], col0 + 0.4, 0.4, { stagger: 0.07 });
  anim(vPrep, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.97 }], bb, 0.5, { ease: "in", fill: "forwards" });
  set(vPrep, { visibility: "hidden" }, bb + 0.5);
  const v0 = col0 + 0.5;
  set(vBoard, { visibility: "visible" }, v0);
  anim(vBoard, [{ opacity: 0 }, { opacity: 1 }], v0, 0.3);
  anim(crPrep, [{ opacity: 1 }, { opacity: 0 }], v0, 0.3, { fill: "forwards" });
  anim(crBoard, [{ opacity: 0, translate: "0 8px" }, { opacity: 1, translate: "0 0" }], v0, 0.4);
  cam.to(bb, 0.8, 1, 960, 540);
  anim(bKick, [{ opacity: 0 }, { opacity: 1 }], v0 + 0.1, 0.4);
  anim(bTitleW, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], v0 + 0.15, 0.6, { stagger: 0.09 });
  anim(bStatus, [{ opacity: 0, translate: "20px 0" }, { opacity: 1, translate: "0 0" }], v0 + 0.4, 0.5);
  anim([...avs.children], [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], v0 + 0.5, 0.4, { stagger: 0.06, ease: "spring" });
  cards.forEach((c, i) => {
    const a = v0 + 0.2 + i * 0.14;
    anim(c.c, [{ opacity: 0, translate: "0 40px", scale: 0.96 }, { opacity: 1, translate: "0 0", scale: 1 }], a, 0.7);
    cue(a + 0.1, "pop", 0.4);
    loop(c.sk, [{ backgroundPosition: "100% 0" }, { backgroundPosition: "-100% 0" }], 0, 1.2, { ease: "linear" });
    anim(c.tag, [{ opacity: 0 }, { opacity: 1 }], a + 0.3, 0.3);
    set(c.done, { opacity: 0 }, 0);
    anim(c.live, [{ opacity: 0 }, { opacity: 1 }], a + 0.4, 0.3);
    if (c.cimg) {
      anim(c.cimg.el, [{ opacity: 0, clipPath: "inset(0 0 0 100%)" }, { opacity: 1, clipPath: "inset(0 0 0 0%)" }], a + 0.5, 0.8, { ease: "inOut" });
      kenBurns(c.cimg, a, total - a, { from: 1.15, to: 1.0 });
    }
    const ts = a + 0.7;
    anim(c.ttlW, [{ opacity: 0, filter: "blur(6px)" }, { opacity: 1, filter: "blur(0px)" }], ts, 0.3, { stagger: 0.05 });
    const te = ts + c.ttlW.length * 0.05;
    anim(c.sk, [{ opacity: 1 }, { opacity: 0 }], ts - 0.05, 0.3, { stagger: 0.08 });
    anim(c.foot, [{ opacity: 0 }, { opacity: 1 }], te, 0.4);
    anim(c.mini, [{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], te + 0.1, 0.5);
    const ml = c.mini.querySelector(".mline");
    if (ml) {
      const L = ml.getTotalLength();
      ml.style.strokeDasharray = L;
      anim(ml, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], te + 0.15, 1.2, { ease: "inOut" });
    }
    c.mini.querySelectorAll(".mf").forEach((f, k) => anim(f, [{ scale: "0 1" }, { scale: "1 1" }], te + 0.2 + k * 0.12, 0.7));
  });
  function dockActive(idx, t) {
    dockItems.forEach((d, k) => anim(d.dot, [{ opacity: k === idx ? 1 : 0 }], t, 0.2, { fill: "forwards" }));
    anim(dockItems[idx].e, [{ translate: "0 0" }, { translate: "0 -10px" }, { translate: "0 0" }], t, 0.45);
  }
  dockActive(0, v0);
  const L1 = bd.lines[0];
  (L1.marks || []).forEach((mk) => {
    const ci = B.sections.findIndex((s) => s.id === mk.key);
    if (ci < 0) return;
    const c = cards[ci];
    const t = (L1.tokens[mk.at] || L1.tokens[0]).s;
    cur.to(t - 0.55, 0.6, c.rect.x + c.rect.w * 0.62, c.rect.y + c.rect.h * 0.55);
    anim(c.hl, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], t - 0.05, 1.3, { ease: "inOut" });
    anim(c.c, [{ scale: 1 }, { scale: 1.025 }, { scale: 1 }], t - 0.05, 0.7, { ease: "inOut" });
    anim(navs[ci].bgs, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], t - 0.05, 1.2);
    dockActive(ci + 1, t);
  });
  host.morph(L1.start + 0.2, "eye").morph(bd.end - 0.6, "owl");
  capLines(bd.lines, T("sec-0") ? T("sec-0").start + 0.2 : bd.end);
  pixelWipe(bb - 0.55);

  /* ---------- sections ---------- */
  B.sections.forEach((s, i) => {
    const blk = T(`sec-${i}`);
    const S = blk.start;
    const Eend = blk.end;
    const dt = details[i];
    const c = cards[i];
    const nv = navs[i];
    anim(c.c, [{ translate: "0 0" }, { translate: "0 -6px" }], S + 0.55, 0.3);
    anim(c.hl, [{ opacity: 0 }, { opacity: 1 }], S + 0.55, 0.3);
    cur.to(S, 0.85, c.rect.x + c.rect.w * 0.5, c.rect.y + c.rect.h * 0.42).click(S + 1.0);
    dockActive(i + 1, S + 1.0);
    const ex0 = S + 1.1;
    const cr = c.rect;
    const dr = dt.rect;
    const ins = (r) => `inset(${r.y - dr.y}px ${dr.x + dr.w - (r.x + r.w)}px ${dr.y + dr.h - (r.y + r.h)}px ${r.x - dr.x}px round 22px)`;
    set(dt.d, { visibility: "visible" }, ex0);
    anim(dt.d, [{ opacity: 0, clipPath: ins(cr) }, { opacity: 1, clipPath: ins(cr), offset: 0.15 }, { opacity: 1, clipPath: "inset(0px 0px 0px 0px round 24px)" }], ex0, 0.85, { ease: "inOut" });
    cue(ex0, "whoosh", 0.8);
    anim(vBoard, [{ scale: 1, opacity: 1 }, { scale: 0.97, opacity: 0.5 }], ex0, 0.7, { ease: "inOut" });
    anim(dock, [{ translate: "0 0", opacity: 1 }, { translate: "0 120px", opacity: 0 }], ex0, 0.6, { ease: "in" });
    anim(c.c, [{ translate: "0 0" }], ex0 + 0.6, 0.01);
    anim(c.hl, [{ opacity: 0 }], ex0 + 0.6, 0.01);
    const ci0 = ex0 + 0.45;
    anim([dt.crumbEl, dt.count, dt.close], [{ opacity: 0, translate: "0 -10px" }, { opacity: 1, translate: "0 0" }], ci0, 0.4, { stagger: 0.06 });
    anim(dt.label, [{ opacity: 0, translate: "-16px 0" }, { opacity: 1, translate: "0 0" }], ci0 + 0.1, 0.45);
    anim(dt.wash, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], ci0, 1.4);
    anim(dt.tx.titleSpans, [{ opacity: 0, translate: "0 26px" }, { opacity: 1, translate: "0 0" }], ci0 + 0.15, 0.55, { stagger: 0.04 });
    // one spoken line at a time in the reading spot, each in as it starts
    dt.tx.paras.forEach((q, k) => {
      const nx = dt.tx.paras[k + 1];
      const tin = Math.max(ci0 + 0.3, q.line.start - 0.25);
      const tout = nx ? nx.line.start - 0.3 : Eend - 0.8;
      set(q.p, { visibility: "hidden" }, 0);
      set(q.p, { visibility: "visible" }, tin);
      set(q.p, { visibility: "hidden" }, tout);
      anim(q.p, [{ opacity: 0, translate: "0 18px" }, { opacity: 1, translate: "0 0" }], tin, 0.35);
    });
    // the pictures this section's lines name, whole, in a pixel frame (a new one every 5–7 s)
    const shots = K.planShots([{ t0: ci0 + 0.2, t1: Eend - 0.9, pool: K.sectionSlots(s) }]);
    // every new picture zooms in out of a soft blur, then keeps pushing in slowly until the next one
    K.slideshow(dt.frame, shots).forEach((sh) => {
      if (!sh) return;
      const tin = sh.first ? sh.t0 : sh.t0 - 0.2;
      const tEnd = (sh.last ? sh.t1 + 0.5 : sh.t1 + 0.3) - tin;
      anim(sh.img.el, [{ scale: 1.18, filter: "blur(10px) brightness(1.35)" }, { scale: 1, filter: "blur(0px) brightness(1)" }], tin, 0.9, { ease: "out" });
      anim(sh.img.el, [{ scale: 1 }, { scale: 1.08 }], tin + 0.9, Math.max(0.5, tEnd - 0.9), { ease: "linear", fill: "forwards" });
    });
    shots.forEach((sh) => {
      const im = image(sh.slot, dt.hero, "hero-pic", { fit: "cover", credit: false });
      if (!im) return;
      const tin = sh.first ? sh.t0 : sh.t0 - 0.2;
      set(im.el, { visibility: "hidden", opacity: 0 }, 0);
      set(im.el, { visibility: "visible" }, tin);
      anim(im.el, [{ opacity: 0 }, { opacity: 1 }], tin, sh.first ? 0.8 : 0.6, { ease: "inOut" });
      set(im.el, { visibility: "hidden" }, sh.last ? sh.t1 + 0.6 : sh.t1 + 0.5);
      kenBurns(im, tin, sh.t1 - tin + 0.8, { from: 1.22, to: 1.06 });
    });
    anim(dt.frame, [{ opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1 }], ci0 + 0.2, 0.5, { ease: "spring" });
    anim(dt.hud, [{ opacity: 0, scale: 1.12 }, { opacity: 1, scale: 1 }], ci0 + 0.35, 0.55, { ease: "out" });
    // people named one after another get their lineup over the data panel
    // (the data panel steps aside while they show: no panel text under a photo)
    [s.title, ...s.lines].forEach((l) => {
      const lu = K.lineup(dt.d, LINES[l.id], { x0: 1100, x1: 1760, y: 560, cardW: 200, z: 25 });
      if (!lu) return;
      const a = lu.cuts[0].t - 0.4;
      const b = LINES[l.id].end + 0.7;
      anim(dt.vis, [{ opacity: 1 }, { opacity: 0 }], a, 0.25, { fill: "forwards" });
      // (back only if it can stay ≥ 5 s: a picture never flashes up for a moment before the section ends)
      if (b + 0.3 < Eend - 5) anim(dt.vis, [{ opacity: 0 }, { opacity: 1 }], b + 0.3, 0.35, { fill: "forwards" });
    });
    anim([...dt.vis.children], [{ opacity: 0, translate: "40px 0" }, { opacity: 1, translate: "0 0" }], ci0 + 0.35, 0.6, { stagger: 0.12 });
    if (dt.trendImg) kenBurns(dt.trendImg, ci0, Eend - ci0, { from: 1.2, to: 1.05 });
    anim(dt.progFill, [{ scale: "0 1" }, { scale: "1 1" }], dt.tx.tLine.start, Eend - 1.6 - dt.tx.tLine.start, { ease: "linear" });
    K.karaokeText(dt.tx, "#ffc24a"); // keywords (**bold**) light up in cockpit amber
    // host leaves the sidebar, perches next to the section label and becomes the section's icon
    // the host gets its own corner of the panel (bottom-left), clear of text and panels
    const perchX = dt.rect.x + 56 + 66;
    const perchY = dt.rect.y + dt.rect.h - 96;
    host.place(ci0, 0.8, perchX, perchY, 132 / 150, "springSoft");
    anim(dt.hostTag, [{ opacity: 0, translate: "-20px 0" }, { opacity: 1, translate: "0 0" }], ci0 + 0.6, 0.5);
    host.morph(dt.tx.tLine.start - 0.1, (s.kind === "numbers" ? "chart" : K.KIND_SHAPE[s.kind]));
    if (s.kind !== "twist") host.react(ci0 + 0.85, s.kind === "numbers" ? "wow" : K.KIND_REACT[s.kind] || "wow");
    host.wiggle(dt.tx.paras[1] ? dt.tx.paras[1].line.start : dt.tx.tLine.end);
    // punchlines: stamp slams over the dimmed panel
    const allLines = s.lines.map((l) => LINES[l.id]).filter(Boolean);
    dt.stamps.forEach((p, k) => {
      const nx = allLines.find((l) => l.start > p.line.start + 0.05);
      const r = dt.stampRects[k];
      V3.playStamp(p, nx ? nx.start : Eend - 1.6, { host, react: V3.reactFor(p.line, k), burst: { parent: camEl, x: r.cx, y: r.cy }, shake: dt.d, rot: k % 2 ? 4 : -5 });
    });
    if (dt.nextC) {
      V3.playNext(dt.nextC);
      anim(dt.hostTag, [{ opacity: 1 }, { opacity: 0 }], dt.nextC.line.start - 0.4, 0.25, { fill: "forwards" });
    }
    if (dt.tw) {
      const tr2 = dt.twistRect;
      dt.tw.play({ tStart: dt.tx.tLine.end + 0.05, host, shake: dt.d, burst: tr2 ? { parent: camEl, x: tr2.cx, y: tr2.cy } : null });
    }
    host.morph(Eend - 1.55, "owl").place(Eend - 1.0, 0.7, miniRect.cx, miniRect.cy, 72 / 150);
    // sidebar progress
    anim(nv.bgs, [{ opacity: 0 }, { opacity: 1 }], S + 1.0, 0.3);
    anim(nv.ico, [{ color: "#6f6b66" }, { color: s.color }], S + 1.0, 0.3);
    anim(nv.ring, [{ strokeDashoffset: nv.C }, { strokeDashoffset: 0 }], dt.tx.tLine.start, Eend - 1.6 - dt.tx.tLine.start, { ease: "linear" });
    anim(nv.bgs, [{ opacity: 1 }, { opacity: 0 }], Eend - 0.4, 0.3, { fill: "forwards" });
    anim(nv.ok, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], Eend - 0.4, 0.35, { ease: "spring" });
    K.playCues(s, dt.tx, dt.items, cur, Eend - 1.7, {
      fallbackT: ci0 + 0.8,
      onCue: (key, it, ls) => {
        if (!key.startsWith("stat-")) return;
        const tone = (it.el.className.match(/\b(up|down|flat)\b/) || [])[1];
        if (tone === "up") K.burst(camEl, it.rect.cx, it.rect.cy, ls + 0.9, { n: 16, dist: 180, sound: false, z: 96 });
        if (key === "stat-0" || tone === "down") host.react(ls + 0.6, tone === "down" ? "oops" : "money", { hold: 1 });
      },
    });
    const cl = Eend - 1.5;
    cur.to(cl, 0.55, dt.closeRect.cx - 2, dt.closeRect.cy - 4).click(cl + 0.62);
    const co = cl + 0.7;
    anim(dt.d, [{ clipPath: "inset(0px 0px 0px 0px round 24px)", opacity: 1 }, { clipPath: ins(cr), opacity: 1, offset: 0.85 }, { clipPath: ins(cr), opacity: 0 }], co, 0.75, { ease: "inOut", fill: "forwards" });
    set(dt.d, { visibility: "hidden" }, co + 0.76);
    anim(vBoard, [{ scale: 0.97, opacity: 0.5 }, { scale: 1, opacity: 1 }], co + 0.1, 0.6, { ease: "inOut" });
    anim(dock, [{ translate: "0 120px", opacity: 0 }, { translate: "0 0", opacity: 1 }], co + 0.3, 0.6, { ease: "spring" });
    anim(c.live, [{ opacity: 1 }, { opacity: 0 }], co + 0.6, 0.2, { fill: "forwards" });
    anim(c.done, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], co + 0.65, 0.4, { ease: "spring" });
    cue(co + 0.7, "tick", 0.6);
  });

  /* ---------- recap ---------- */
  const rc = T("recap");
  const rc0 = rc.start;
  pixelWipe(rc0 - 0.35);
  anim(vBoard, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -50px" }], rc0, 0.6, { ease: "in", fill: "forwards" });
  set(vBoard, { visibility: "hidden" }, rc0 + 0.6);
  set(vRecap, { visibility: "visible" }, rc0 + 0.3);
  anim(vRecap, [{ opacity: 0 }, { opacity: 1 }], rc0 + 0.3, 0.3);
  anim(crBoard, [{ opacity: 1 }, { opacity: 0 }], rc0, 0.3, { fill: "forwards" });
  anim(crRecap, [{ opacity: 0 }, { opacity: 1 }], rc0 + 0.3, 0.3);
  anim(rKick, [{ opacity: 0 }, { opacity: 1 }], rc0 + 0.4, 0.4);
  anim(rTitleW, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], rc0 + 0.5, 0.6, { stagger: 0.07 });
  cImgs.forEach((im, k) => {
    anim(im.el, [{ opacity: 0, translate: "120px 40px", scale: 0.8 }, { opacity: 1, translate: "0 0", scale: 1 }], rc0 + 0.6 + k * 0.25, 0.8, { ease: "springSoft" });
    kenBurns(im, rc0, rc.end - rc0 + 1, { from: 1.2, to: 1.02 });
  });
  tkRows.forEach((r, k) => {
    anim(r.r, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], rc0 + 0.8 + k * 0.15, 0.6);
    K.karaoke(r.spans, r.boxes, r.mk, r.line, { color: "#ffc24a" });
    anim(r.r, [{ scale: 1 }, { scale: 1.015 }, { scale: 1 }], r.line.start - 0.1, 0.8, { ease: "inOut" });
    cur.to(r.line.start - 0.5, 0.7, 96 + 96 + 1020, 56 + 52 + TK0 + k * TKP + (TKP - 18) / 2);
  });
  dockActive(0, rc0 + 0.3);
  host.place(rc0 + 0.4, 0.9, rTitleRect.x + rTitleRect.w + 70, rTitleRect.cy, 90 / 150, "springSoft").morph(rc0 + 1.0, "check").morph(rc.end - 0.8, "owl");

  /* ---------- outro ---------- */
  const ou = T("outro");
  const o0 = ou.start;
  cam.to(o0, 1.0, 1, 960, 540);
  app.style.transformOrigin = "960px 540px";
  anim(app, [{ opacity: 1, scale: 1, filter: "blur(0px)" }, { opacity: 0, scale: 0.94, filter: "blur(6px)" }], o0 + 0.1, 0.9, { ease: "inOut", fill: "forwards" });
  const qLine = ou.lines.find((l) => l.id === "outro-0");
  const restLines = ou.lines.filter((l) => l !== qLine);
  cue(o0 + 0.2, "whoosh", 0.8);
  cur.to(o0 + 0.2, 1.0, 1500, 900);
  if (qLine && cmt) {
    const back = restLines.length ? restLines[0].start - 0.55 : qLine.end + 0.5;
    host.place(o0 + 0.15, 1.2, 560, 500, 1.3);
    host.react(qLine.start + 0.2, "love", { hold: 1.4 });
    V3.playComment(cmt, back);
    host.place(back, 0.9, 960, 300, 1.1);
    anim(dial, [{ opacity: 0, scale: 1.0, translate: "0 -220px" }, { opacity: 1, scale: 0.55, translate: "0 -220px" }], back + 0.1, 1.0);
  } else {
    host.place(o0 + 0.15, 1.2, 960, 300, 1.1);
    anim(dial, [{ opacity: 0, scale: 1.0, translate: "0 -220px" }, { opacity: 1, scale: 0.55, translate: "0 -220px" }], o0 + 0.3, 1.1);
  }
  capLines(restLines, null);
  restLines.forEach((l) => K.lineup(camEl, l, { y: 430, cardW: 210, endT: total - 0.8, z: 66 }));
  pixelWipe(o0 - 0.3);
  const last = ou.lines[ou.lines.length - 1];
  const si = last.tokens.findIndex((t) => /subscri|सब्सक्राइब/i.test(t.w));
  const subT = si >= 0 ? last.tokens[si].e : last.end;
  anim([like, sub], [{ opacity: 0, scale: 0.6, translate: "0 30px" }, { opacity: 1, scale: 1, translate: "0 0" }], last.start - 0.2, 0.6, { ease: "spring", stagger: 0.1 });
  // Like first (on the word "like" when it is said), then Subscribe
  const li = last.tokens.findIndex((t) => /^like/i.test(t.w));
  const likeT = li >= 0 ? last.tokens[li].s : Math.max(last.start + 0.3, subT - 1.6);
  cur.to(likeT - 0.7, 0.6, likeRect.cx + 20, likeRect.cy + 6).click(likeT + 0.05);
  anim(likeBtn, [{ opacity: 1 }, { opacity: 0 }], likeT + 0.1, 0.15, { fill: "forwards" });
  anim(likeOn, [{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }], likeT + 0.12, 0.35, { ease: "spring" });
  K.burst(camEl, likeRect.cx, likeRect.cy, likeT + 0.15, { n: 16, dist: 160, kind: "dot", z: 96 });
  cue(likeT + 0.1, "pop", 0.7);
  cur.to(subT - 0.6, 0.6, subRect.cx + 40, subRect.cy + 6).click(subT + 0.15);
  anim(subBtn, [{ opacity: 1 }, { opacity: 0 }], subT + 0.2, 0.2, { fill: "forwards" });
  anim(subOn, [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], subT + 0.42, 0.35, { ease: "spring" });
  cue(subT + 0.25, "chime", 0.8);
  host.morph(subT + 0.2, "check").hop(subT + 0.3).morph(subT + 1.4, "owl");
  anim(endline, [{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], subT + 0.7, 0.6);
  anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.9, 0.9, { ease: "linear", fill: "forwards" });

  V3.fixBursts();
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
