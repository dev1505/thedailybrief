/* Chain: the video is a blockchain the camera travels along. A genesis block carries the channel intro; every
   chapter is a new block that is mined (its hash scrambles, then locks with leading zeros), the camera dives into
   it and the chapter plays full-screen over edge-to-edge pictures that wipe in like appended blocks. Points are
   linked nodes in a row, numbers count up huge, the twist slams a giant figure. On the way out the camera pulls back,
   the block is confirmed (✓) and the link to the next block lights up. Captions write themselves word by word with
   an acid block caret, like a chain being appended. Palette: violet-black, acid green, white. */
(async function () {
  const { anim, set, loop, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, LINES, total, IMG, h, esc, tr, tokens, image, kenBurns } = K;
  const stage = K.$("#stage");
  const n = B.sections.length;
  const pad2 = (k) => String(k).padStart(2, "0");
  const HEX = "0123456789abcdef";
  const scr = (seed, len) => {
    let x = seed >>> 0 || 7;
    let s = "";
    for (let i = 0; i < len; i++) {
      x = Math.imul(x ^ (x >>> 15), 2246822507) >>> 0;
      x = (x ^ (x >>> 13)) >>> 0;
      x = Math.imul(x, 3266489909) >>> 0;
      s += HEX[(x >>> 7) & 15];
    }
    return s;
  };
  const finalHash = (key, len) => "0000" + scr(K.hash(key), len - 4);
  /** hash text: dots before t0, scrambling between t0 and t1, then locked to its final value */
  function hashText(el, key, len, t0, t1, o = {}) {
    const fin = finalHash(key, len);
    const pre = o.pre ?? "·".repeat(len);
    hook((t) => {
      if (t < t0) el.innerHTML = esc(pre);
      else if (t < t1) {
        const s = scr(K.hash(key) + Math.floor(t * 30), len);
        const lock = Math.floor(prog(t, t0, t1) * 4);
        el.innerHTML = `<b>${"0".repeat(lock)}</b>${s.slice(lock)}`;
      } else el.innerHTML = `<b>0000</b>${fin.slice(4)}`;
    });
    return fin;
  }

  let host;

  /* ================= 9:16 (Shorts / Reels): the chain runs downwards ================= */
  // Safe area: nothing important above y 120, below y 1560 or right of x 980 (the app's own buttons sit there).
  async function vertical() {
    document.body.classList.add("ch-v");
    const HK = T("hook");
    const OU = T("outro");
    const X = B.sections.map((s, i) => {
      const b = T(`sec-${i}`);
      const tl = b.lines.find((l) => s.title && l.id === s.title.id) || b.lines[0];
      const body = b.lines.filter((l) => l !== tl);
      const in0 = (body[0] ? body[0].start : tl.end + 0.4) - 0.3;
      return { s, i, b, tl, body, S: b.start, E: b.end, in0 };
    });
    const layer = (cls, a, b, z) => {
      const el = h("div", "ch-layer " + cls, stage);
      if (z) el.style.zIndex = z;
      hook((t) => {
        const o = Math.min(a <= 0 ? 1 : prog(t, a, a + 0.25), 1 - prog(t, b, b + 0.25));
        el.style.opacity = o.toFixed(3);
        el.style.visibility = o > 0.002 ? "visible" : "hidden";
      });
      return el;
    };
    h("div", "ch-bg", stage);
    const pics = h("div", "ch-pics", stage);
    h("div", "ch-grade see-through", stage);

    /* pictures: full screen, one per spoken beat, a new one drops in from below like the next block */
    const pw = [{ t0: 0, t1: HK.end, pool: HK.lines.flatMap((l) => K.lineSlots(l.id)) }];
    X.forEach((x) => pw.push({ t0: x.in0 - 0.1, t1: x.E, pool: K.sectionSlots(x.s) }));
    pw.push({ t0: OU.start, t1: total, pool: OU.lines.flatMap((l) => K.lineSlots(l.id)) });
    K.planShots(pw, { min: 2.6, want: 4 }).forEach((sh) => {
      const img = image(sh.slot, pics, "ch-pic", { fit: "cover", credit: false });
      if (!img) return;
      const tin = sh.first ? Math.max(0, sh.t0 - 0.2) : sh.t0 - 0.3;
      set(img.el, { visibility: "hidden" }, 0);
      set(img.el, { visibility: "visible" }, tin);
      if (sh.first) {
        if (tin > 0) anim(img.el, [{ opacity: 0 }, { opacity: 1 }], tin, 0.3);
      } else {
        anim(img.el, [{ clipPath: "inset(100% 0 0 0)" }, { clipPath: "inset(0% 0 0 0)" }], tin, 0.55, { ease: "inOut" });
        cue(tin + 0.05, "whoosh", 0.35);
      }
      if (sh.last && sh.t1 < total - 0.1) anim(img.el, [{ opacity: 1 }, { opacity: 0 }], sh.t1, 0.3, { fill: "forwards" });
      set(img.el, { visibility: "hidden" }, sh.t1 + 0.6);
      kenBurns(img, tin, sh.t1 - tin + 0.6, { from: 1.2, to: 1.04 });
    });

    /* channel name + chain progress, always on */
    const hud = h("div", "ch-hud", stage);
    h("div", "ch-brand", hud, `<i></i><span>${esc(B.channel)}</span>`);
    const pg = h("div", "ch-prog", hud);
    [HK, ...X.map((x) => x.b), OU].forEach((b, i) => {
      if (i) h("b", "", pg);
      const c = h("i", "", pg);
      anim(c, [{ background: "rgba(196,255,61,0)" }, { background: "rgba(196,255,61,1)" }], b.start + 0.05, 0.3);
    });

    /* the chain: a block per chapter, linked downwards */
    const GAPV = 1080;
    const chain = h("div", "ch-chain", stage);
    h("div", "ch-scrim see-through", chain);
    const track = h("div", "ch-track", chain);
    const BYV = (i) => 780 + i * GAPV;
    const wins = X.map((x) => [x.S - 0.1, x.in0]);
    hook((t) => {
      let o = 0;
      for (const [a, b] of wins) o = Math.max(o, Math.min(prog(t, a, a + 0.25), 1 - prog(t, b, b + 0.25)));
      chain.style.opacity = o.toFixed(3);
      chain.style.visibility = o > 0.002 ? "visible" : "hidden";
    });
    const cam = K.camera(track, 1080, 1920, { s: 1, x: 0, y: 960 - 780 - 0.35 * GAPV, r: 0 });
    X.forEach((x, i) => {
      const lk = h("div", "lnk-v", track);
      lk.style.top = BYV(i) - 220 - GAPV + 440 + "px";
      lk.style.height = GAPV - 440 + "px";
      const fill = h("i", "", lk);
      const el = h("div", "blk", track);
      el.style.cssText = `left:390px;top:${BYV(i) - 150}px`;
      h("div", "b-top", el);
      h("div", "b-side", el);
      const face = h("div", "b-face", el);
      h("div", "b-k", face, "BLOCK");
      const num = h("div", "b-num", face, pad2(i + 1));
      const hs = h("div", "b-hash", face);
      const name = String((x.s.title && x.s.title.text) || x.s.label).replace(/^\d+\.\s*/, "");
      x.lab = h("div", "b-lab", el, esc(name));
      const m0 = x.S + 0.25;
      const m1 = Math.min(x.S + 1.05, x.in0 - 0.6);
      cam.to(x.S - 0.1, 0.55, 1, 540, BYV(i) + 60, { clamp: false });
      cam.to(x.in0 - 0.25, 0.5, 4.6, 540, BYV(i), { clamp: false });
      anim(fill, [{ scale: "1 0" }, { scale: "1 1" }], x.S, 0.45, { ease: "inOut" });
      hashText(hs, "v" + i + B.topic, 16, m0, m1);
      anim(face, [{ boxShadow: "0 0 0 2px rgba(196,255,61,0), 0 0 0px rgba(196,255,61,0)" }, { boxShadow: "0 0 0 4px rgba(196,255,61,1), 0 0 90px rgba(196,255,61,.5)" }], m0, 0.3);
      anim(num, [{ color: "#3b2a66" }, { color: "#ffffff" }], m1 - 0.1, 0.2);
      anim(el, [{ scale: 1.15 }, { scale: 1.3 }, { scale: 1.2 }], m1 - 0.05, 0.4);
      for (let k = 0; k < 4; k++) cue(m0 + (k * (m1 - m0)) / 4, "tick", 0.35);
      cue(m1, "chime", 0.5);
      cue(x.in0 - 0.2, "whoosh", 0.7);
    });

    /* captions: short groups of words, written as they are spoken */
    const caps = [];
    const capBox = h("div", "ch-caps", stage);
    function sayV(line, tEnd) {
      const groups = [];
      let g = [];
      line.tokens.forEach((tk, i) => {
        g.push(i);
        const len = g.reduce((a, j) => a + line.tokens[j].w.length + 1, 0);
        const left = line.tokens.length - i - 1;
        if ((len >= 25 && left > 1) || (/[,.:?!]["”]?$/.test(tk.w) && len >= 12 && left > 0)) (groups.push(g), (g = []));
      });
      if (g.length) groups.push(g);
      groups.forEach((ix, q) => {
        const el = h("div", "cap-ln", capBox);
        const tx = h("div", "cap-tx", el);
        const part = { ...line, tokens: ix.map((i) => line.tokens[i]) };
        const spans = tokens(tx, part, "cw");
        const a = part.tokens[0].s - 0.08;
        const b = q < groups.length - 1 ? line.tokens[groups[q + 1][0]].s - 0.1 : tEnd;
        set(el, { visibility: "hidden" }, 0);
        set(el, { visibility: "visible" }, a);
        set(el, { visibility: "hidden" }, b);
        spans.forEach((sp, i) => anim(sp, [{ opacity: 0, translate: "0 0.3em" }, { opacity: 1, translate: "0 0" }], part.tokens[i].s - 0.05, 0.16));
        caps.push({ tx, spans, caret: h("i", "cap-caret", tx), part });
      });
    }

    /* hook: the question, huge */
    const hkL = layer("ch-hook", 0, HK.end - 0.15);
    const hks = HK.lines.map((l, k) => {
      const tx = h("div", "vh-tx", hkL);
      const spans = tokens(tx, l, "hw");
      const nx = HK.lines[k + 1];
      if (k) {
        set(tx, { visibility: "hidden" }, 0);
        set(tx, { visibility: "visible" }, l.start - 0.1);
      }
      // the first line is fully readable from frame 0 (it is the Short's still); the spoken word lights up
      spans.forEach((sp, i) => anim(sp, k ? [{ opacity: 0, scale: 1.4 }, { opacity: 1, scale: 1 }] : [{ opacity: 0.8 }, { opacity: 1 }], l.tokens[i].s - 0.05, 0.2));
      if (nx) set(tx, { visibility: "hidden" }, nx.start - 0.1);
      cue(k ? l.start - 0.1 : 0.05, "boom", 0.8);
      return tx;
    });

    /* chapters: figure in the upper half, captions under it */
    const figs = [];
    X.forEach((x) => {
      const d = layer("ch-sec", x.in0, x.E - 0.15);
      const hd = h("div", "vx-hd", d, `<b>#${pad2(x.i + 1)}</b><span>${esc(String((x.s.title && x.s.title.text) || x.s.label).replace(/^\d+\.\s*/, ""))}</span>`);
      anim(hd, [{ translate: "-60px 0" }, { translate: "0 0" }], x.in0, 0.4);
      const vv = x.s.visual || {};
      const cueT = (c, d0) => {
        const l = (x.s.lines || []).find((q) => q.cue === c);
        return l && LINES[l.id] ? LINES[l.id].start : d0;
      };
      const fs = x.s.kind === "twist" ? [{ big: vv.big, small: vv.small, tone: "up" }] : vv.stats || [];
      fs.slice(0, 2).forEach((f, k) => {
        const f0 = h("div", "vf st " + (f.tone || "flat"), d);
        const big = h("div", "st-big", f0, esc(f.big));
        h("div", "st-sm", f0, esc(f.small));
        // the figure lands on the word that says it
        const c = x.s.kind === "twist" ? "twist" : "stat-" + k;
        const ln = (x.s.lines || []).find((q) => q.cue === c);
        const em = ln && LINES[ln.id] && LINES[ln.id].tokens.find((tk) => tk.em);
        const a = Math.max(x.in0 + 0.1, (em ? em.s : cueT(c, x.in0 + 0.4)) - 0.1);
        anim(f0, [{ opacity: 0, scale: 2, filter: "blur(14px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], a, 0.35);
        if (parseFloat(f.big)) K.countUp(big, f.big, a, 0.9);
        const nx = fs[k + 1] && cueT("stat-" + (k + 1), null);
        if (nx) anim(f0, [{ opacity: 1 }, { opacity: 0 }], nx - 0.3, 0.2, { fill: "forwards" });
        cue(a, "boom", 0.9);
        host.react(a + 0.1, f.tone === "down" ? "oops" : "wow", { hold: 1.1 });
        figs.push(big);
      });
      x.body.forEach((l, k) => sayV(l, x.body[k + 1] ? x.body[k + 1].start - 0.15 : x.E - 0.1));
      host.morph(x.in0, x.s.kind === "numbers" ? "chart" : "bolt").morph(x.in0 + 3, "owl");
    });

    /* outro */
    const ouL = layer("ch-outro", OU.start, total + 1);
    const wrap = h("div", "ou-cta", ouL);
    const cta = K.cta(wrap);
    const last = OU.lines[OU.lines.length - 1];
    anim(wrap, [{ opacity: 0, translate: "0 60px" }, { opacity: 1, translate: "0 0" }], last.start - 0.5, 0.4);
    OU.lines.forEach((l, k) => sayV(l, OU.lines[k + 1] ? OU.lines[k + 1].start - 0.15 : total + 1));

    await K.ready();
    hks.forEach((e) => K.fit(e, { min: 70, max: 132, maxW: 960, maxH: 640 }));
    figs.forEach((e) => K.fit(e, { min: 90, max: e.textContent.length < 3 ? 420 : 190, maxW: 920, maxH: 430 }));
    X.forEach((x) => K.fit(x.lab, { min: 40, max: 66, maxW: 760, maxH: 170 }));
    caps.forEach((c) => {
      K.fit(c.tx, { min: 50, max: 82, maxW: 900, maxH: 300 });
      const bx = c.spans.map((sp) => [sp.offsetLeft + sp.offsetWidth, sp.offsetTop, sp.offsetHeight]);
      hook((t) => {
        let k = -1;
        c.part.tokens.forEach((tk, i) => tk.s - 0.05 <= t && (k = i));
        c.caret.style.opacity = k < 0 ? 0 : 1;
        if (k >= 0) c.caret.style.cssText = `opacity:1;left:${bx[k][0] + 10}px;top:${bx[k][1] + bx[k][2] * 0.16}px;height:${bx[k][2] * 0.7}px`;
      });
    });
    host.place(0, 0.001, 540, 1440, 0.62);
    host.hop(0.4);
    host.morph(cta.btns.subscribe ? cta.btns.subscribe.t + 0.1 : last.end, "check").morph(last.end - 0.3, "owl");
    K.ctaBursts(cta, wrap);
    K.finalize();
  }
  if (K.VERTICAL) {
    host = K.mascot(stage, { size: 300 });
    host.el.classList.add("ch-host");
    return vertical();
  }

  /* ================= time plan ================= */
  const HK = T("hook");
  const BT = T("boot");
  const IT = T("intro");
  const WS = T("workspace");
  const PR = T("prep");
  const BD = T("board");
  const RC = T("recap");
  const OU = T("outro");
  const SEC = B.sections.map((s, i) => {
    const b = T(`sec-${i}`);
    const m0 = b.start + (i === 0 ? 0.4 : 0.05); // the block is mined
    const m1 = m0 + 0.75; // hash locked
    const dive = m1 + 0.05; // the camera dives into the block
    const in0 = dive + 0.3; // chapter screen fades in
    const out0 = b.end - 1.3; // chapter screen leaves, the chain comes back
    return { s, i, b, S: b.start, E: b.end, m0, m1, dive, in0, out0 };
  });

  /* ================= layers ================= */
  const bg = h("div", "ch-bg", stage);
  const pool = h("div", "ch-pool", bg);
  {
    const r = rand(4242);
    for (let k = 0; k < 46; k++) {
      const q = h("i", "", pool);
      const sz = 6 + Math.round(r() * 16);
      q.style.cssText = `left:${Math.round(r() * 1920)}px;top:${Math.round(r() * 1080)}px;width:${sz}px;height:${sz}px;opacity:${(0.12 + r() * 0.4).toFixed(2)}`;
      loop(q, [{ translate: "0 0" }, { translate: `${-140 - r() * 220}px ${(r() - 0.5) * 60}px` }], -r() * 20, 14 + r() * 14, { ease: "linear", direction: "alternate" });
    }
  }
  const pics = h("div", "ch-pics", stage);
  h("div", "ch-grade see-through", stage);
  const chainL = h("div", "ch-chain", stage);
  h("div", "ch-scrim see-through", chainL);
  const track = h("div", "ch-track", chainL);
  const hookL = h("div", "ch-layer ch-hook", stage);
  const wsL = h("div", "ch-layer ch-ws", stage);
  const prL = h("div", "ch-layer ch-prep", stage);
  const rcL = h("div", "ch-layer ch-recap", stage);
  const ouL = h("div", "ch-layer ch-outro", stage);
  const capL = h("div", "ch-caps", stage); // captions of the non-chapter blocks
  const hud = h("div", "ch-hud", stage);

  /** opacity + visibility of a layer from time windows [a, b] (fade fi in, fo out); a pure function of t */
  function windows(el, wins, fi = 0.35, fo = 0.35) {
    hook((t) => {
      let o = 0;
      for (const [a, b, i2, o2] of wins) o = Math.max(o, Math.min(prog(t, a, a + (i2 ?? fi)), 1 - prog(t, b, b + (o2 ?? fo))));
      el.style.opacity = o.toFixed(3);
      el.style.visibility = o > 0.002 ? "visible" : "hidden";
    });
  }

  /* ================= HUD: channel name always on screen, series, chain progress ================= */
  const brand = h("div", "ch-brand", hud, `<i></i><span>${esc(B.channel)}</span>`);
  const series = h("div", "ch-series", hud, esc(B.series || "The Future Is Happening Now"));
  const prog6 = h("div", "ch-prog", hud);
  const progCells = B.sections.map((s, i) => {
    if (i) h("b", "", prog6);
    return h("i", "", prog6);
  });

  /* ================= pictures: edge to edge, each new one wipes in like an appended block ================= */
  const pw = [];
  pw.push({ t0: 0, t1: HK.end, pool: HK.lines.flatMap((l) => K.lineSlots(l.id)) });
  pw.push({ t0: IT.start, t1: BD.start, pool: [...IT.lines, ...WS.lines, ...PR.lines].flatMap((l) => K.lineSlots(l.id)) });
  SEC.forEach((x) => pw.push({ t0: x.in0 - 0.2, t1: x.out0 + 0.2, pool: K.sectionSlots(x.s) }));
  pw.push({ t0: RC.start, t1: RC.end, pool: [] });
  pw.push({ t0: OU.start, t1: total, pool: OU.lines.flatMap((l) => K.lineSlots(l.id)) });
  const shots = K.planShots(pw, { min: 4.6, want: 5.6 });
  shots.forEach((sh) => {
    const img = image(sh.slot, pics, "ch-pic", { fit: "cover", credit: false });
    if (!img) return;
    const tin = sh.first ? sh.t0 - 0.25 : sh.t0 - 0.35;
    set(img.el, { visibility: "hidden", opacity: 0, clipPath: "inset(0 0 0 0%)" }, 0);
    set(img.el, { visibility: "visible" }, tin);
    if (sh.first) anim(img.el, [{ opacity: 0 }, { opacity: 1 }], tin, 0.5, { ease: "out" });
    else {
      set(img.el, { opacity: 1 }, tin);
      anim(img.el, [{ clipPath: "inset(0 0 0 100%)" }, { clipPath: "inset(0 0 0 0%)" }], tin, 0.7, { ease: "inOut" });
      const seam = h("div", "ch-seam see-through", pics);
      set(seam, { opacity: 0 }, 0);
      anim(seam, [{ opacity: 1, translate: "1920px 0" }, { opacity: 1, translate: "0px 0", offset: 0.85 }, { opacity: 0, translate: "0px 0" }], tin, 0.82, { ease: "inOut" });
      cue(tin + 0.05, "whoosh", 0.35);
    }
    const tEnd = sh.last ? sh.t1 + 0.3 : sh.t1 + 0.5;
    if (sh.last) anim(img.el, [{ opacity: 1 }, { opacity: 0 }], sh.t1, 0.4, { fill: "forwards" });
    set(img.el, { visibility: "hidden" }, tEnd + 0.05);
    kenBurns(img, tin, tEnd - tin + 0.2, { from: 1.14, to: 1.02 });
  });

  /* ================= the chain ================= */
  const GAP = 640;
  const BS = 300;
  const BX = (i) => 960 + i * GAP;
  const BY = 500;
  const blocks = [];
  for (let i = 0; i <= n; i++) {
    const s = i ? B.sections[i - 1] : null;
    const el = h("div", "blk" + (i ? "" : " genesis"), track);
    el.style.cssText = `left:${BX(i) - BS / 2}px;top:${BY - BS / 2}px`;
    h("div", "b-top", el);
    h("div", "b-side", el);
    const face = h("div", "b-face", el);
    h("div", "b-k", face, i ? `BLOCK` : `GENESIS`);
    const num = h("div", "b-num", face, pad2(i));
    const hs = h("div", "b-hash", face);
    const ok = h("div", "b-ok", el, `<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg>`);
    const lab = h("div", "b-lab", el, esc(i ? s.label : B.channel));
    let link = null;
    if (i) {
      link = h("div", "lnk", track);
      const x0 = BX(i - 1) + BS / 2 + 46;
      link.style.cssText = `left:${x0}px;top:${BY - 4}px;width:${BX(i) - BS / 2 - x0}px`;
      link.fill = h("i", "", link);
      link.pulse = h("b", "", link);
    }
    blocks.push({ i, el, face, num, hs, ok, lab, link });
  }
  const cam = K.camera(track, 1920, 1080, { s: 1.1, x: 960 - BX(0) * 1.1, y: 540 - BY * 1.1, r: 0 });
  const camTo = (t, dur, s, cx, cy = BY) => cam.to(t, dur, s, cx, cy, { clamp: false });

  /** a block is mined: glow, hash scrambles and locks, sound */
  function mine(bk, t0, t1) {
    hashText(bk.hs, "blk" + bk.i + B.topic, 16, t0, t1);
    set(bk.el, { "--live": 0 }, 0);
    anim(bk.face, [{ boxShadow: "0 0 0 2px rgba(196,255,61,.0), 0 0 0px rgba(196,255,61,0)" }, { boxShadow: "0 0 0 3px rgba(196,255,61,.95), 0 0 70px rgba(196,255,61,.45)" }], t0, 0.3, { ease: "out" });
    anim(bk.num, [{ color: "#3b2a66" }, { color: "#ffffff" }], t1 - 0.1, 0.25);
    anim(bk.el, [{ scale: 1 }, { scale: 1.06 }, { scale: 1 }], t1 - 0.05, 0.4, { ease: "out" });
    for (let k = 0; k < 4; k++) cue(t0 + k * ((t1 - t0) / 4), "tick", 0.35);
    cue(t1, "chime", 0.55);
  }
  /** a block is confirmed: ✓, the face calms down */
  function confirm(bk, t) {
    set(bk.ok, { opacity: 0, scale: 0.3 }, 0);
    anim(bk.ok, [{ opacity: 0, scale: 0.3, rotate: "-30deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], t, 0.45, { ease: "spring" });
    anim(bk.face, [{ boxShadow: "0 0 0 3px rgba(196,255,61,.95), 0 0 70px rgba(196,255,61,.45)" }, { boxShadow: "0 0 0 2px rgba(196,255,61,.55), 0 0 26px rgba(196,255,61,.18)" }], t, 0.5, { fill: "forwards" });
    cue(t + 0.05, "pop", 0.5);
  }
  function linkUp(bk, t, dur = 0.55) {
    if (!bk.link) return;
    set(bk.link.fill, { scale: "0 1" }, 0);
    anim(bk.link.fill, [{ scale: "0 1" }, { scale: "1 1" }], t, dur, { ease: "inOut" });
    set(bk.link.pulse, { opacity: 0 }, 0);
    anim(bk.link.pulse, [{ left: "0%", opacity: 1 }, { left: "100%", opacity: 1 }, { left: "100%", opacity: 0 }], t, dur + 0.2, { ease: "inOut" });
    loop(bk.link.pulse, [{ left: "0%", opacity: 0.0 }, { left: "50%", opacity: 0.9 }, { left: "100%", opacity: 0 }], t + dur + 0.3, 1.6, { ease: "linear" });
    cue(t, "blip", 0.4);
  }
  // the blocks exist from the board on (genesis from the boot)
  blocks.forEach((bk) => set(bk.el, { opacity: bk.i ? 0 : 1 }, 0));
  blocks.forEach((bk) => set(bk.ok, { opacity: 0 }, 0));

  /* ================= captions: words write themselves, an acid caret follows ================= */
  const capJobs = [];
  /** one caption line inside `parent`; visible from tIn to tOut */
  function say(parent, line, tIn, tOut, o = {}) {
    const el = h("div", "cap-ln " + (o.cls || ""), parent);
    const tx = h("div", "cap-tx", el);
    const spans = tokens(tx, line, "cw");
    const caret = h("i", "cap-caret", tx);
    set(el, { opacity: 0, visibility: "hidden" }, 0);
    set(el, { visibility: "visible" }, tIn);
    anim(el, [{ opacity: 0 }, { opacity: 1 }], tIn, 0.18, { ease: "linear" });
    spans.forEach((sp, i) => {
      const tk = line.tokens[i];
      anim(sp, [{ opacity: 0, translate: "0 0.32em", filter: "blur(6px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], tk.s - 0.05, 0.2, { ease: "out" });
    });
    if (tOut != null) {
      anim(el, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -14px" }], tOut, 0.25, { fill: "forwards" });
      set(el, { visibility: "hidden" }, tOut + 0.26);
    }
    capJobs.push({ el, tx, spans, caret, line, max: o.max ?? 54, min: o.min ?? 32, maxW: o.maxW ?? 1480, maxH: o.maxH ?? 150 });
    return el;
  }
  function sayBlock(parent, blk, endT, o = {}) {
    blk.lines.forEach((l, k) => say(parent, l, l.start - 0.2, k < blk.lines.length - 1 ? blk.lines[k + 1].start - 0.3 : endT, o));
  }
  function caretHooks() {
    capJobs.forEach((j) => {
      K.fit(j.tx, { min: j.min, max: j.max, maxW: j.maxW, maxH: j.maxH });
      const boxes = j.spans.map((sp) => ({ x: sp.offsetLeft, y: sp.offsetTop, w: sp.offsetWidth, h: sp.offsetHeight }));
      const L = j.line;
      hook((t) => {
        let k = -1;
        for (let i = 0; i < L.tokens.length; i++) if (L.tokens[i].s - 0.05 <= t) k = i;
        if (k < 0) {
          j.caret.style.opacity = 0;
          return;
        }
        const b = boxes[k];
        const done = t > L.end + 0.1;
        j.caret.style.left = (b.x + b.w + 10).toFixed(1) + "px";
        j.caret.style.top = (b.y + b.h * 0.16).toFixed(1) + "px";
        j.caret.style.height = (b.h * 0.7).toFixed(1) + "px";
        j.caret.style.opacity = done ? (Math.floor(t * 2.4) % 2 ? 0.0 : 0.85) : 1;
      });
    });
  }

  /* ================= cold open: each line slams in huge over its picture ================= */
  const hkLines = HK.lines.map((l, k) => {
    const el = h("div", "hk-line", hookL);
    const tx = h("div", "hk-tx", el);
    const spans = tokens(tx, l, "hw");
    return { l, k, el, tx, spans };
  });
  const hkTag = h("div", "ch-tag", hookL, `<i></i>${esc(B.dateShort)} · ${esc(B.topic)}`);

  /* ================= workspace: the question is typed as a query to the chain ================= */
  h("div", "ws-k", wsL, `<i></i>${esc(tr("Query the chain"))}`);
  const wsQ = h("div", "ws-q", wsL);
  const wsTxt = h("span", "", wsQ);
  const wsCaret = h("i", "ws-caret", wsQ);
  const wsHash = h("div", "ws-hash", wsL);

  /* ================= prep: mining the brief ================= */
  h("div", "pr-k", prL, `<i></i>${esc(tr("Mining the brief"))}`);
  const prNonce = h("div", "pr-nonce", prL);
  const prHash = h("div", "pr-hash", prL);
  const prFound = h("div", "pr-found", prL, `${esc(tr("Block found"))} · ${n} ${esc(tr("blocks ready"))}`);
  const prSteps = h("div", "pr-steps", prL);

  /* ================= chapters ================= */
  const secs = SEC.map((x) => {
    const { s, i } = x;
    const d = h("div", "ch-layer ch-sec k-" + s.kind, stage);
    const hd = h("div", "sx-hd", d);
    const no = h("div", "sx-no", hd, `<span>#</span>${pad2(i + 1)}`);
    const meta = h("div", "sx-meta", hd);
    const kk = h("div", "sx-k", meta, `${esc(tr("Block"))} ${pad2(i + 1)} / ${pad2(n)} · <span>${esc(s.label)}</span>`);
    const blkLines = x.b.lines;
    const tl = blkLines.find((l) => s.title && l.id === s.title.id) || blkLines[0];
    const ttl = h("div", "sx-ttl", meta);
    const ttlSpans = tokens(ttl, tl, "tw");
    const hs = h("div", "sx-hash", meta);
    const vis = h("div", "sx-vis", d);
    const cap = h("div", "sx-cap", d);
    const pun = h("div", "sx-punch", d);
    const v = s.visual || {};
    const cueOf = {};
    (s.lines || []).forEach((l) => {
      if (l.cue && cueOf[l.cue] == null && LINES[l.id]) cueOf[l.cue] = LINES[l.id].start;
    });
    let nodes = [];
    let stats = [];
    let tw = null;
    if (s.kind === "watch" || s.kind === "drivers" || s.kind === "profile") {
      const items = s.kind === "profile" ? (v.facts || []).map((f) => ({ title: f.label, body: f.value })) : v.items || [];
      const row = h("div", "nd-row", vis);
      nodes = items.slice(0, 4).map((it, k) => {
        if (k) {
          const ln = h("div", "nd-link", row);
          ln.fill = h("i", "", ln);
        }
        const nd = h("div", "nd", row);
        const cube = h("div", "nd-cube", nd, `<b></b><span>${pad2(k + 1)}</span>`);
        const t = h("div", "nd-t", nd, esc(it.title));
        const bd = h("div", "nd-b", nd, esc(it.body));
        return { nd, cube, t, bd, link: row.children[row.children.length - 2] };
      });
      const key = s.kind === "profile" ? "fact-" : "watch-";
      const first = blkLines.find((l) => l !== tl);
      nodes.forEach((nd, k) => (nd.at = cueOf[key + k] ?? (first ? first.start + k * 2.2 : x.in0 + 1 + k * 2)));
    } else if (s.kind === "numbers") {
      const row = h("div", "st-row", vis);
      stats = (v.stats || []).slice(0, 3).map((st, k) => {
        if (k) h("div", "st-arrow", row, `<svg viewBox="0 0 120 40"><path d="M4 20 H108 M90 6 L110 20 L90 34"/></svg>`);
        const c = h("div", "st " + (st.tone || "flat"), row);
        const big = h("div", "st-big", c, esc(st.big));
        const sm = h("div", "st-sm", c, esc(st.small));
        return { c, big, sm, st, at: cueOf["stat-" + k] ?? x.in0 + 1 + k * 4 };
      });
    } else if (s.kind === "twist") {
      tw = {};
      tw.k = h("div", "tw-k", vis, esc(v.kicker || tr("Plot twist")));
      tw.big = h("div", "tw-big", vis, esc(v.big || ""));
      tw.sm = h("div", "tw-sm", vis, esc(v.small || ""));
      tw.at = cueOf.twist ?? x.in0 + 1.2;
      tw.crack = h("div", "tw-crack see-through", d);
    }
    // captions for the spoken lines (the title line is written in the header, punch lines slam in the middle)
    const punchIds = new Set((s.lines || []).filter((l) => l.mood === "punch").map((l) => l.id));
    const body = blkLines.filter((l) => l !== tl);
    const punches = [];
    body.forEach((l, k) => {
      const nx = body[k + 1];
      const tOut = nx ? nx.start - 0.3 : x.out0 - 0.1;
      if (punchIds.has(l.id)) {
        const p = h("div", "pn", pun);
        const ptx = h("div", "pn-tx", p);
        const spans = tokens(ptx, l, "pw");
        punches.push({ l, p, ptx, spans, tOut });
      } else say(cap, l, l.start - 0.2, tOut, { max: 54, min: 38, maxW: 1380, maxH: 196 });
    });
    return { x, s, i, d, hd, no, kk, meta, ttl, ttlSpans, tl, hs, vis, cap, pun, nodes, stats, tw, punches };
  });

  /* ================= recap ================= */
  const rcK = h("div", "rc-k", rcL, `<i></i>${esc(tr("Chain confirmed"))} · ${B.takeaways.length} ${esc(tr("things to keep"))}`);
  const rcRows = B.takeaways.map((tk, k) => {
    const line = LINES[tk.id];
    const el = h("div", "rc-ln", rcL);
    const num = h("div", "rc-n", el, pad2(k + 1));
    const tx = h("div", "rc-tx", el);
    const spans = line ? tokens(tx, line, "rw") : [];
    return { el, num, tx, spans, line };
  });

  /* ================= outro ================= */
  const ctaWrap = h("div", "ou-cta", ouL);
  const cta = K.cta(ctaWrap);
  const ouCap = h("div", "ou-cap", ouL);
  const endc = h("div", "ou-end", ouL, `<i></i><span>${esc(B.channel)}</span><em>${esc(tr("New block every weekday"))}</em>`);

  /* ================= host ================= */
  host = K.mascot(stage, { size: 300 });
  host.el.classList.add("ch-host");

  /* ================= measure ================= */
  await K.ready();
  await Promise.all(["600 60px Clash", "700 60px Clash", "500 30px Text", "700 30px Text", "500 30px Mono"].map((f) => document.fonts.load(f).catch(() => null)));
  await E.frame();
  hkLines.forEach((x) => K.fit(x.tx, { min: 72, max: 124, maxW: 1600, maxH: 480 }));
  wsTxt.textContent = B.prompt;
  K.fit(wsQ, { min: 40, max: 84, maxW: 1560, maxH: 210 });
  wsTxt.textContent = "";
  secs.forEach((sx) => {
    K.fit(sx.ttl, { min: 40, max: 66, maxW: 1420, maxH: 160 });
    sx.nodes.forEach((nd) => {
      K.fit(nd.t, { min: 26, max: 42, maxW: nd.nd.clientWidth, maxH: 104 });
      K.fit(nd.bd, { min: 22, max: 32, maxW: nd.nd.clientWidth, maxH: 140 });
    });
    sx.stats.forEach((st) => K.fit(st.big, { min: 70, max: 168, maxW: sx.stats.length > 1 ? 620 : 1200, maxH: 190 }));
    sx.punches.forEach((p) => K.fit(p.ptx, { min: 50, max: 100, maxW: 1540, maxH: 440 }));
  });
  rcRows.forEach((r) => K.fit(r.tx, { min: 36, max: 70, maxW: 1360, maxH: 260 }));
  caretHooks();

  /* ================= schedule ================= */
  // layer windows
  windows(hookL, [[-1, HK.end - 0.35, 0, 0.3]]);
  windows(wsL, [[WS.start + 0.15, PR.start - 0.1]]);
  windows(prL, [[PR.start + 0.1, BD.start - 0.15]]);
  windows(rcL, [[RC.start + 0.5, OU.start - 0.1]]);
  windows(ouL, [[OU.start + 0.2, total + 1]]);
  windows(capL, [[-1, total + 1, 0, 0]]);
  const cw = [[HK.end - 0.5, WS.start + 0.05, 0.4, 0.3], [BD.start - 0.2, SEC[0].dive + 0.35, 0.35, 0.3]];
  SEC.forEach((x, k) => {
    const nx = SEC[k + 1];
    cw.push([x.out0 - 0.05, nx ? nx.dive + 0.35 : OU.start - 0.1, 0.35, nx ? 0.3 : 0.5]);
  });
  windows(chainL, cw);
  secs.forEach((sx) => windows(sx.d, [[sx.x.in0, sx.x.out0, 0.4, 0.35]]));
  // the background "mempool" drifts the whole time; pictures dim while the chain is in front
  hook((t) => {
    let o = 0;
    for (const [a, b] of cw) o = Math.max(o, Math.min(prog(t, a, a + 0.35), 1 - prog(t, b, b + 0.3)));
    pics.style.filter = `brightness(${(1 - o * 0.55).toFixed(3)}) saturate(${(1 - o * 0.4).toFixed(3)})`;
  });

  // HUD
  set(brand, { opacity: 0 }, 0);
  anim(brand, [{ opacity: 0, translate: "-20px 0" }, { opacity: 1, translate: "0 0" }], 0.2, 0.5);
  set(series, { opacity: 0 }, 0);
  anim(series, [{ opacity: 0, translate: "20px 0" }, { opacity: 1, translate: "0 0" }], 0.35, 0.5);
  set(prog6, { opacity: 0 }, 0);
  anim(prog6, [{ opacity: 0, translate: "0 -14px" }, { opacity: 1, translate: "0 0" }], BD.start + 0.3, 0.5);

  /* ---------- cold open ---------- */
  hkLines.forEach((x, k) => {
    const l = x.l;
    const nx = hkLines[k + 1];
    const tIn = l.start - 0.12;
    const tOut = nx ? nx.l.start - 0.22 : HK.end - 0.4;
    set(x.el, { opacity: 0, visibility: "hidden" }, 0);
    set(x.el, { visibility: "visible", opacity: 1 }, tIn);
    x.spans.forEach((sp, i) => {
      const tk = l.tokens[i];
      anim(sp, [{ opacity: 0, scale: 1.45, filter: "blur(12px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], tk.s - 0.06, 0.24, { ease: "out" });
      if (tk.em) cue(tk.s, "blip", 0.25);
    });
    anim(x.el, [{ opacity: 1, translate: "0 0", filter: "blur(0px)" }, { opacity: 0, translate: "0 -70px", filter: "blur(10px)" }], tOut, 0.28, { ease: "in", fill: "forwards" });
    set(x.el, { visibility: "hidden" }, tOut + 0.3);
    cue(tIn, k ? "whoosh" : "boom", k ? 0.5 : 0.9);
  });
  set(hkTag, { opacity: 0 }, 0);
  anim(hkTag, [{ opacity: 0, letterSpacing: "14px" }, { opacity: 1, letterSpacing: "5px" }], 0.25, 0.7);
  // the last hook line ends in a glitch: the picture tears into the chain
  {
    const g = h("div", "hk-glitch see-through", stage);
    set(g, { opacity: 0 }, 0);
    const t = HK.end - 0.45;
    anim(g, [{ opacity: 0, translate: "0 0" }, { opacity: 0.9, translate: "-30px 0", offset: 0.2 }, { opacity: 0.6, translate: "26px 0", offset: 0.5 }, { opacity: 0, translate: "0 0" }], t, 0.5, { ease: "linear" });
    anim(pics, [{ translate: "0 0" }, { translate: "18px -6px" }, { translate: "-14px 4px" }, { translate: "0 0" }], t, 0.3, { ease: "linear" });
    cue(t, "riser", 0.6);
  }

  /* ---------- boot: the genesis block is mined with the channel's name ---------- */
  const G = blocks[0];
  const b0 = Math.min(BT.start, HK.end - 0.3);
  mine(G, b0 + 0.05, b0 + 0.85);
  anim(G.el, [{ opacity: 0, scale: 0.4, rotate: "-8deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], b0 - 0.25, 0.6, { ease: "springSoft" });
  set(G.lab, { opacity: 0 }, 0);
  anim(G.lab, [{ opacity: 0, letterSpacing: "26px" }, { opacity: 1, letterSpacing: "4px" }], b0 + 0.6, 0.7, { ease: "out" });
  cue(b0 - 0.1, "boom", 0.7);

  /* ---------- intro: Pip forms beside the genesis block ---------- */
  camTo(IT.start - 0.2, 1.2, 0.92, BX(0) + 430);
  confirm(G, IT.start + 0.2);
  host.place(0, 0.001, 1320, 470, 1.0);
  // hidden until he forms (his speaking rings would show during the cold open)
  set(host.el, { opacity: 0 }, 0);
  set(host.el, { opacity: 1 }, IT.start + 0.25);
  host.assemble(IT.start + 0.35);
  host.hop(IT.lines[0].start + 0.1);
  if (IT.lines[1]) {
    const tk = IT.lines[1].tokens;
    host.morph(tk[Math.floor(tk.length * 0.3)].s, "search").morph(tk[Math.floor(tk.length * 0.7)].s, "bolt").morph(IT.end - 0.5, "owl");
  }
  sayBlock(capL, IT, IT.end - 0.15);

  /* ---------- workspace ---------- */
  host.place(WS.start - 0.1, 0.8, 1780, 930, 0.48, "springSoft");
  sayBlock(capL, WS, PR.start - 0.2);
  const typing = WS.typing && WS.typing.length ? WS.typing : [WS.start + 0.8, WS.start + 2.4];
  const tA = typing[0];
  const tZ = typing[typing.length - 1];
  typing.forEach((tt, k) => k % 2 === 0 && cue(tt, "key", 0.55));
  hook((t) => {
    let k = 0;
    if (WS.typing && WS.typing.length) while (k < typing.length && typing[k] <= t) k++;
    else k = Math.round(prog(t, tA, tZ) * B.prompt.length);
    wsTxt.textContent = B.prompt.slice(0, k);
    wsCaret.style.opacity = t <= tZ + 0.3 || Math.floor(t * 2.4) % 2 === 0 ? 1 : 0;
  });
  hashText(wsHash, "ws" + B.topic, 32, tZ + 0.2, tZ + 1.0);
  host.morph(tA - 0.3, "search").morph(PR.start - 0.3, "owl");

  /* ---------- prep: the nonce runs, the hash locks, block found ---------- */
  const p0 = PR.start + 0.3;
  const p1 = PR.end - 1.3;
  const NONCE = 2948331;
  hook((t) => {
    const v = Math.round(easeInOut(prog(t, p0, p1)) * NONCE);
    prNonce.innerHTML = `<span>nonce</span>${v.toLocaleString("en-US")}`;
  });
  hashText(prHash, "prep" + B.topic, 40, p0, p1);
  set(prFound, { opacity: 0 }, 0);
  anim(prFound, [{ opacity: 0, scale: 1.6, rotate: "-4deg" }, { opacity: 1, scale: 1, rotate: "-2deg" }], p1 + 0.05, 0.3, { ease: "out" });
  cue(p1 + 0.05, "boom", 0.6);
  const STEPS = [tr("Security warnings"), tr("Blockchain data"), tr("Developer proposals"), tr("Checked")];
  hook((t) => {
    const k = Math.min(STEPS.length - 1, Math.floor(prog(t, p0, p1 + 0.01) * (STEPS.length - 1) + (t >= p1 ? 1 : 0)));
    prSteps.innerHTML = STEPS.map((s2, j) => `<span class="${j < k ? "done" : j === k ? "on" : ""}">${esc(s2)}</span>`).join("<b>—</b>");
  });
  host.morph(p0, "bolt").morph(p1 + 0.1, "check").morph(PR.end - 0.2, "owl");
  sayBlock(capL, PR, BD.start - 0.15);

  /* ---------- board: the whole chain appears ---------- */
  const OVS = 0.41;
  const MID = BX(n / 2);
  set(track, { opacity: 1 }, 0);
  camTo(BD.start - 0.3, 0.01, 0.5, BX(0) + 200);
  camTo(BD.start - 0.2, 1.4, OVS, MID);
  blocks.forEach((bk) => {
    if (!bk.i) return;
    const a = BD.start + 0.25 + bk.i * 0.16;
    anim(bk.el, [{ opacity: 0, scale: 0.3, translate: "0 120px" }, { opacity: 1, scale: 1, translate: "0 0" }], a, 0.6, { ease: "springSoft" });
    anim(bk.link, [{ opacity: 0 }, { opacity: 1 }], a - 0.1, 0.4);
    cue(a, "pop", 0.3);
  });
  sayBlock(capL, BD, SEC[0].S + 0.2);
  {
    const L = BD.lines[0];
    const k = L ? L.tokens.findIndex((tk) => /^last/i.test(tk.w)) : -1;
    if (k >= 0) {
      const bl = blocks[n];
      anim(bl.face, [{ boxShadow: "0 0 0 2px rgba(255,79,139,0)" }, { boxShadow: "0 0 0 5px rgba(255,79,139,1), 0 0 90px rgba(255,79,139,.6)" }, { boxShadow: "0 0 0 2px rgba(255,79,139,0)" }], L.tokens[k].s, 1.6, { ease: "inOut" });
      anim(bl.el, [{ scale: 1 }, { scale: 1.12 }, { scale: 1 }], L.tokens[k].s, 0.9, { ease: "inOut" });
      host.react(L.tokens[k].s + 0.1, "hmm", { hold: 1.2 });
    }
  }

  /* ---------- chapters ---------- */
  secs.forEach((sx, k) => {
    const x = sx.x;
    const bk = blocks[k + 1];
    // into the block
    camTo(x.S - 0.1, k === 0 ? 0.6 : 0.5, 1, BX(k + 1));
    linkUp(bk, x.m0 - 0.2, 0.45);
    mine(bk, x.m0, x.m1);
    camTo(x.dive, 0.55, 4.6, BX(k + 1), BY);
    cue(x.dive + 0.05, "whoosh", 0.8);
    // the chapter screen
    const c0 = x.in0;
    anim(sx.no, [{ opacity: 0, scale: 1.8, filter: "blur(10px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], c0 + 0.05, 0.45, { ease: "out" });
    anim(sx.kk, [{ opacity: 0, translate: "-24px 0" }, { opacity: 1, translate: "0 0" }], c0 + 0.15, 0.4);
    hashText(sx.hs, "blk" + (k + 1) + B.topic, 40, c0 + 0.1, c0 + 0.7);
    sx.ttlSpans.forEach((sp, i) => {
      const tk = sx.tl.tokens[i];
      anim(sp, [{ opacity: 0, translate: "0 26px" }, { opacity: 1, translate: "0 0" }], Math.max(c0 + 0.1, tk.s - 0.06), 0.24, { ease: "out" });
    });
    // progress row
    anim(progCells[k], [{ background: "rgba(196,255,61,0)", scale: 1 }, { background: "rgba(196,255,61,.35)", scale: 1.25 }], x.m0, 0.3, { fill: "forwards" });
    anim(progCells[k], [{ background: "rgba(196,255,61,.35)", scale: 1.25 }, { background: "rgba(196,255,61,1)", scale: 1 }], x.E - 0.6, 0.3, { fill: "forwards" });
    // Pip in the corner
    host.place(c0 + 0.1, 0.7, 1784, 944, 0.46, "springSoft");
    const shape = sx.s.kind === "numbers" ? "chart" : K.KIND_SHAPE[sx.s.kind] || "eye";
    host.morph(sx.tl.start, shape).morph(x.out0 - 0.2, "owl");
    // nodes: each lights when it is spoken, a link pulses to it from the previous one
    sx.nodes.forEach((nd, j) => {
      const a = Math.max(c0 + 0.5, nd.at - 0.25);
      set(nd.nd, { opacity: 0 }, 0);
      anim(nd.nd, [{ opacity: 0, translate: "0 50px", filter: "blur(8px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], a, 0.5, { ease: "springSoft" });
      anim(nd.cube, [{ scale: 0.3, rotate: "-45deg" }, { scale: 1, rotate: "0deg" }], a, 0.5, { ease: "spring" });
      if (j && nd.link && nd.link.fill) {
        set(nd.link.fill, { scale: "0 1" }, 0);
        anim(nd.link.fill, [{ scale: "0 1" }, { scale: "1 1" }], a - 0.3, 0.35, { ease: "inOut" });
      }
      const nx = sx.nodes[j + 1];
      if (nx) anim(nd.nd, [{ opacity: 1 }, { opacity: 0.5 }], Math.max(c0 + 0.6, nx.at - 0.35), 0.35, { fill: "forwards" });
      cue(a, "pop", 0.45);
    });
    // stats count up
    sx.stats.forEach((st, j) => {
      const a = Math.max(c0 + 0.5, st.at - 0.2);
      set(st.c, { opacity: 0 }, 0);
      anim(st.c, [{ opacity: 0, scale: 0.6, filter: "blur(14px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], a, 0.5, { ease: "out" });
      K.countUp(st.big, st.st.big, a, 1.3);
      cue(a, "boom", 0.6);
      const arrow = st.c.previousElementSibling;
      if (arrow) {
        set(arrow, { opacity: 0 }, 0);
        anim(arrow, [{ opacity: 0, translate: "-40px 0" }, { opacity: 1, translate: "0 0" }], a - 0.25, 0.35);
        anim(sx.stats[j - 1].c, [{ opacity: 1 }, { opacity: 0.75 }], a, 0.4, { fill: "forwards" });
      }
      host.react(a + 0.15, st.st.tone === "down" ? "oops" : "money", { hold: 1 });
    });
    // twist: the screen tears, then the figure slams in
    if (sx.tw) {
      const tw = sx.tw;
      const a = Math.max(c0 + 0.6, tw.at - 0.1);
      [tw.k, tw.big, tw.sm].forEach((e) => set(e, { opacity: 0 }, 0));
      set(tw.crack, { opacity: 0 }, 0);
      anim(tw.crack, [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 0.7, offset: 0.5 }, { opacity: 0 }], a - 0.5, 0.7, { ease: "linear" });
      anim(pics, [{ translate: "0 0" }, { translate: "-22px 8px" }, { translate: "18px -6px" }, { translate: "0 0" }], a - 0.45, 0.35, { ease: "linear" });
      cue(a - 0.5, "riser", 0.5);
      anim(tw.k, [{ opacity: 0, letterSpacing: "40px" }, { opacity: 1, letterSpacing: "10px" }], a - 0.3, 0.5, { ease: "out" });
      anim(tw.big, [{ opacity: 0, scale: 2.6, filter: "blur(18px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], a, 0.35, { ease: "out" });
      anim(tw.sm, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], a + 0.35, 0.4);
      anim(sx.d, [{ translate: "0 0" }, { translate: "16px -8px" }, { translate: "-12px 6px" }, { translate: "0 0" }], a + 0.05, 0.3, { ease: "linear" });
      cue(a, "boom", 1);
      host.react(a + 0.1, "wow", { hold: 1.4 });
    }
    // punch lines take the middle of the screen; the header and visuals step back
    sx.punches.forEach((p, j) => {
      const a = p.l.start - 0.12;
      set(p.p, { opacity: 0, visibility: "hidden" }, 0);
      set(p.p, { visibility: "visible" }, a);
      anim(p.p, [{ opacity: 0, scale: 1.25 }, { opacity: 1, scale: 1 }], a, 0.3, { ease: "out" });
      p.spans.forEach((sp, i) => anim(sp, [{ opacity: 0 }, { opacity: 1 }], p.l.tokens[i].s - 0.04, 0.14));
      anim([sx.vis, sx.hd], [{ opacity: 1, filter: "blur(0px)" }, { opacity: 0.12, filter: "blur(6px)" }], a - 0.15, 0.35, { fill: "forwards" });
      anim(p.p, [{ opacity: 1 }, { opacity: 0 }], p.tOut, 0.3, { fill: "forwards" });
      cue(a + 0.05, "boom", 0.55);
      host.react(p.l.start + 0.1, ["wow", "hmm", "fire"][(k + j) % 3], { hold: 1.1 });
    });
    // out of the block: pull back, confirm, move on
    camTo(x.out0 - 0.06, 0.01, 4.6, BX(k + 1), BY);
    camTo(x.out0, 0.65, 1, BX(k + 1), BY);
    cue(x.out0 + 0.05, "whoosh", 0.6);
    confirm(bk, x.E - 0.6);
  });

  /* ---------- recap: the chain rises to a strip, the takeaways land one by one ---------- */
  const R0 = RC.start;
  const STRIP = 0.27;
  camTo(R0 - 0.2, 1.1, STRIP, MID, BY + (540 - 210) / STRIP);
  host.place(R0 + 0.2, 0.8, 1784, 944, 0.46, "springSoft").morph(R0 + 0.6, "check").morph(RC.end - 0.6, "owl");
  set(rcK, { opacity: 0 }, 0);
  anim(rcK, [{ opacity: 0, letterSpacing: "16px" }, { opacity: 1, letterSpacing: "5px" }], R0 + 0.6, 0.6);
  rcRows.forEach((r, k) => {
    if (!r.line) return;
    const nx = rcRows[k + 1];
    const a = Math.max(R0 + 0.7, r.line.start - 0.3);
    const b = nx && nx.line ? nx.line.start - 0.35 : null;
    set(r.el, { opacity: 0, visibility: "hidden" }, 0);
    set(r.el, { visibility: "visible" }, a);
    anim(r.el, [{ opacity: 0, translate: "0 60px" }, { opacity: 1, translate: "0 0" }], a, 0.45, { ease: "springSoft" });
    anim(r.num, [{ scale: 0.3, rotate: "-20deg" }, { scale: 1, rotate: "0deg" }], a + 0.05, 0.5, { ease: "spring" });
    r.spans.forEach((sp, i) => anim(sp, [{ opacity: 0.16 }, { opacity: 1 }], r.line.tokens[i].s - 0.04, 0.14));
    if (b != null) {
      anim(r.el, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -50px" }], b, 0.3, { fill: "forwards" });
      set(r.el, { visibility: "hidden" }, b + 0.32);
    }
    const bk = blocks[Math.min(n, 1 + Math.round((k * (n - 1)) / Math.max(1, rcRows.length - 1)))];
    if (bk) anim(bk.face, [{ scale: 1 }, { scale: 1.14 }, { scale: 1 }], a, 0.6, { ease: "inOut" });
    cue(a, "pop", 0.5);
  });

  /* ---------- outro: picture, big lines, Like / Share / Subscribe, the channel ---------- */
  const O0 = OU.start;
  host.place(O0 + 0.1, 0.9, 960, 300, 0.78, "springSoft");
  host.hop(O0 + 0.9);
  OU.lines.forEach((l, k) => {
    const nx = OU.lines[k + 1];
    say(ouCap, l, l.start - 0.2, nx ? nx.start - 0.3 : null, { max: 60, min: 34, maxW: 1500, maxH: 170 });
  });
  const last = OU.lines[OU.lines.length - 1];
  set(ctaWrap, { opacity: 0 }, 0);
  anim(ctaWrap, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], last.start - 0.4, 0.5, { ease: "springSoft" });
  const subT = (cta.btns.subscribe && cta.btns.subscribe.t) || last.end;
  host.morph(subT + 0.1, "check").hop(subT + 0.25).morph(subT + 1.3, "owl");
  set(endc, { opacity: 0 }, 0);
  anim(endc, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], Math.min(total - 1.2, last.end + 0.2), 0.5);
  const fade = h("div", "ch-fade", stage);
  set(fade, { opacity: 0 }, 0);
  anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.8, 0.8, { ease: "linear", fill: "forwards" });

  K.ctaBursts(cta, ctaWrap);
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
