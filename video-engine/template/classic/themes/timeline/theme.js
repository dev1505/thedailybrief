/* Timeline template: a horizontal story-line. The camera scrolls along an accent rail like reading a story left to right. */
(async function () {
  const { anim, set, loop, hook, cue, clamp, lerp, easeInOut, easeOut, prog } = E;
  const { B, T, LINES, total, IMG, h, esc, icon, mono, soft, tr, tokens, image, kenBurns } = K;
  const ACC = K.ACCENT;
  const pad2 = (n) => String(n).padStart(2, "0");

  const stage = K.$("#stage");
  const bgFar = h("div", "", stage);
  bgFar.id = "bg-far";
  const bgMid = h("div", "", stage);
  bgMid.id = "bg-mid";
  const glow = h("div", "", stage);
  glow.id = "glow";
  const camEl = h("div", "cam", stage);

  /* ================= world geometry (one long track) ================= */
  const N = B.sections.length;
  const RY = 1400; // rail y
  const X_BOOT = 960;
  const X_WS = 3900;
  const PX0 = X_WS + 1150;
  const PW = 2800;
  const PX1 = PX0 + PW;
  const SP = N >= 8 ? 560 : 640; // milestone spacing (tighter for long briefs, up to 9 milestones)
  const CW = N >= 8 ? 920 : 1060; // milestone card
  const CH = 380;
  const CG = 170; // card gap from rail
  const BX0 = PX1 + 1500;
  const NODE = B.sections.map((_, i) => BX0 + i * SP);
  const BEND = NODE[N - 1];
  const REC_X = BEND + 2100;
  const END = REC_X + 1900;
  const WORLD = END + 1400;
  camEl.style.width = WORLD + "px";
  camEl.style.height = RY * 2 + "px";

  /* keyed scalar tracks: every moving thing is a pure function of t */
  const EASES = {
    inOut: easeInOut,
    linear: (p) => p,
    out: easeOut,
    in: (p) => p * p * p,
    sine: (p) => 0.5 - Math.cos(p * Math.PI) / 2,
    back: (p) => 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2),
  };
  function track(v0) {
    const keys = [];
    const at = (t) => {
      let v = v0;
      for (const k of keys) {
        if (k.t > t) break;
        v = lerp(v, k.v, EASES[k.e](prog(t, k.t, k.t + k.d)));
      }
      return v;
    };
    return {
      at,
      to(t, d, v, e = "inOut") {
        keys.push({ t, d: Math.max(0.001, d), v, e });
        keys.sort((a, b) => a.t - b.t);
      },
      /** first time in [a,b] the (monotonic) track reaches value v */
      when(v, a, b) {
        const up = at(b) >= at(a);
        let lo = a;
        let hi = b;
        for (let i = 0; i < 40; i++) {
          const m = (lo + hi) / 2;
          if (up ? at(m) >= v : at(m) <= v) hi = m;
          else lo = m;
        }
        return hi;
      },
    };
  }

  /* camera: centre point + log zoom */
  const camX = track(X_BOOT);
  const camY = track(RY - 20);
  const camZ = track(0);
  // screen x of the camera's centre: 960, or the middle of the space left of the picture dock while it is up
  const DOCK = { x: 1200, y: 170, w: 600, h: 690 };
  const VXL = DOCK.x / 2 + 20;
  const VX = track(VXL);
  const dockWins = []; // { t0, t1, y, pool } stretches with the picture dock on screen
  const dockY = (t) => {
    const w = dockWins.find((d) => t >= d.t0 - 0.3 && t <= d.t1 + 0.4);
    return w ? w.y : null;
  };
  // the rider dodges the dock in the warm-up and the recap; in a section it perches by the label, far from it
  const riderDock = (t) => {
    const w = dockWins.find((d) => !d.free && t >= d.t0 - 0.3 && t <= d.t1 + 0.4);
    return w ? w.y : null;
  };
  const cam = {
    to(t, d, s, x, y, e = "inOut") {
      camX.to(t, d, x, e);
      camY.to(t, d, y, e);
      camZ.to(t, d, Math.log(s), e);
    },
    at(t) {
      return { s: Math.exp(camZ.at(t)), x: camX.at(t), y: camY.at(t) };
    },
    map(t, x, y) {
      const c = cam.at(t);
      return { x: VX.at(t) + (x - c.x) * c.s, y: 540 + (y - c.y) * c.s };
    },
  };

  /* world items fade out when they cross the frame edge (keeps the frame clean while scrolling) */
  const fades = [];
  function ef(parent, cls, css) {
    const o = h("div", "ef " + (cls || ""), parent);
    if (css) o.style.cssText = css;
    fades.push({ el: o });
    return o;
  }

  /* ================= rail ================= */
  const railBase = h("div", "rail-base", camEl);
  const ruler = h("div", "ruler", camEl);
  const railFill = h("div", "rail-fill", camEl);
  [railBase, ruler, railFill].forEach((e) => (e.style.left = "-6000px"));
  railBase.style.width = ruler.style.width = WORLD + 12000 + "px";
  railBase.style.top = RY - 4 + "px";
  railFill.style.top = RY - 5 + "px";
  ruler.style.top = RY + 12 + "px";
  const headDot = h("div", "rail-head", camEl);
  const headRing = h("i", "", headDot);
  const head = track(-200);

  /* ================= boot ================= */
  const bootWrap = ef(camEl, "cx", `left:${X_BOOT}px;top:${RY - 190}px`);
  const bootName = h("div", "boot-name", bootWrap);
  const nameChars = K.letters(bootName, B.channel);
  const dateWrap = ef(camEl, "cx", `left:${X_BOOT}px;top:${RY + 54}px`);
  const bootDate = h("div", "boot-date", dateWrap, `${esc(B.date)} <b>·</b> ${esc(B.topic)}`);

  /* ================= intro chips ================= */
  const CHIPS = [
    [tr("News"), "news", "news", "#265adf"],
    [tr("Trends"), "trend", "search", "#008687"],
    [tr("Market"), "chart", "chart", "#c68206"],
  ];
  const chipEls = CHIPS.map(([label, ic, , col]) => {
    const w = ef(camEl, "cx chipw");
    const stem = h("div", "chip-stem", w);
    const c = h("div", "ichip", w, `<span class="ii" style="background:${col}">${icon(ic)}</span>${esc(label)}`);
    return { w, stem, c };
  });

  /* ================= workspace: chapter title ================= */
  const WS_W = 1280;
  const WS_H = 330;
  const wsTop = RY - 250 - WS_H;
  const wsStem = h("div", "ws-stem", camEl);
  wsStem.style.cssText = `left:${X_WS - 2}px;top:${RY - 250}px;height:250px`;
  const wsNode = h("div", "ws-node", camEl);
  wsNode.style.cssText = `left:${X_WS - 16}px;top:${RY - 16}px`;
  const wsKickW = ef(camEl, "", `left:${X_WS - WS_W / 2 + 4}px;top:${wsTop - 64}px`);
  const wsKick = h("div", "ws-kick", wsKickW, `<i></i>${esc(tr("New chapter"))} · ${esc(B.dateShort)}`);
  const wsW = ef(camEl, "", `left:${X_WS - WS_W / 2}px;top:${wsTop}px;width:${WS_W}px;height:${WS_H}px`);
  const wsCard = h("div", "ws-card", wsW);
  const wsLab = h("div", "ws-lab", wsCard, esc(tr("Chapter title")));
  const wsField = h("div", "ws-field", wsCard);
  const wsPh = h("div", "ws-ph", wsField, esc(tr("Name today's chapter…")));
  const wsTyped = h("div", "ws-typed", wsField);
  const wsText = h("span", "", wsTyped);
  const wsCaret = h("span", "caret", wsTyped);
  const wsLine = h("div", "ws-line", wsCard);
  const wsLineFill = h("i", "", wsLine);
  const wsChips = h("div", "ws-chips", wsCard);
  const wsAttach = IMG.topic ? image("topic", wsChips, "ws-attach", { credit: false }) : null;
  CHIPS.forEach(([label, , , col]) => h("span", "wchip", wsChips, `<i style="background:${col}"></i>${esc(label)}`));
  const wsGo = h("div", "ws-go", wsCard, `${esc(tr("Start chapter"))} <span>↵</span>`);

  /* ================= prep: headlines land on the rail at their time ================= */
  const mins = (a) => {
    const m = /(\d+)\s*([mhd])/i.exec(String(a || ""));
    if (!m) return 30;
    return +m[1] * (m[2].toLowerCase() === "m" ? 1 : m[2].toLowerCase() === "h" ? 60 : 1440);
  };
  const feed = (B.prepFeed || []).slice(0, 24);
  const groups = {};
  feed.forEach((f) => (groups[f.ago] = (groups[f.ago] || 0) + 1));
  const seenG = {};
  const feedM = feed.map((f) => {
    const base = mins(f.ago);
    const j = (seenG[f.ago] = (seenG[f.ago] || 0) + 1) - 1;
    const span = /h/i.test(f.ago) ? 55 : /d/i.test(f.ago) ? 1300 : 0.8;
    return base + (groups[f.ago] > 1 ? (j / groups[f.ago]) * span : 0);
  });
  const maxM = Math.max(30, ...feedM);
  const RANGE = maxM <= 50 ? 60 : maxM <= 110 ? 120 : maxM <= 170 ? 180 : maxM <= 1400 ? Math.ceil((maxM * 1.05) / 60) * 60 : Math.ceil((maxM * 1.05) / 1440) * 1440;
  const xOfM = (m) => PX1 - (m / RANGE) * PW;
  const fmtAgo = (m) => {
    m = Math.round(m);
    if (m <= 0) return tr("now");
    if (m < 60) return `${m}m ago`;
    if (m < 1440) {
      const hh = Math.floor(m / 60);
      const mm = m % 60;
      return mm ? `${hh}h ${pad2(mm)}m ago` : `${hh}h ago`;
    }
    return `${Math.round(m / 1440)}d ago`;
  };
  const axisLabels = [1, 0.75, 0.5, 0.25].map((f) => {
    const x = PX0 + (1 - f) * PW;
    const w = ef(camEl, "cx", `left:${x}px;top:${RY + 36}px`);
    const l = h("div", "axl", w, esc(fmtAgo(f * RANGE)));
    const tk = h("div", "axtick", camEl);
    tk.style.cssText = `left:${x - 1}px;top:${RY - 22}px`;
    return { w, l, tk, x };
  });
  const ticks = feed.map((f, k) => {
    const x = xOfM(feedM[k]);
    const e = h("div", "ptick", camEl);
    e.style.cssText = `left:${x - 7}px;top:${RY - 7}px`;
    return { e, x, k };
  });
  const NC = Math.min(10, feed.length);
  const order = feed.map((_, k) => k).sort((a, b) => ticks[a].x - ticks[b].x);
  const pick = NC > 1 ? [...new Set(Array.from({ length: NC }, (_, j) => order[Math.round((j * (order.length - 1)) / (NC - 1))]))] : order.slice(0, NC);
  const PCW = 440;
  const PCH = 160;
  const PCG = 124;
  const pcards = pick.map((k, j) => ({ k, x: ticks[k].x, up: j % 2 === 0 }));
  [true, false].forEach((up) => {
    const side = pcards.filter((c) => c.up === up);
    const minGap = PCW + 34;
    const lo = PX0 + PCW / 2 + 20;
    const hi = PX1 - PCW / 2 + 60;
    side.forEach((c, j) => (c.cx = Math.max(c.x, j ? side[j - 1].cx + minGap : lo)));
    for (let j = side.length - 1; j >= 0; j--) side[j].cx = Math.min(side[j].cx, j < side.length - 1 ? side[j + 1].cx - minGap : hi);
  });
  const leadSvg = h("div", "leads", camEl);
  leadSvg.style.cssText = `left:${PX0 - 400}px;top:${RY - 400}px;width:${PW + 800}px;height:800px`;
  let leadHtml = "";
  pcards.forEach((c) => {
    const f = feed[c.k];
    const y = c.up ? RY - PCG - PCH : RY + PCG;
    c.w = ef(camEl, "", `left:${c.cx - PCW / 2}px;top:${y}px;width:${PCW}px;height:${PCH}px`);
    c.card = h("div", "pcard " + (c.up ? "up" : "dn"), c.w);
    const top = h("div", "pc-top", c.card);
    mono(f.source, top);
    h("b", "pc-name", top, esc(f.source));
    h("span", "pc-ago", top, esc(f.ago));
    c.ttl = h("div", "pc-ttl", c.card, esc(f.title));
    const ox = PX0 - 400;
    const oy = RY - 400;
    const y0 = (c.up ? RY - PCG : RY + PCG) - oy;
    const y1 = (c.up ? RY - 10 : RY + 10) - oy;
    leadHtml += `<path d="M${c.cx - ox} ${y0} C ${c.cx - ox} ${(y0 + y1) / 2}, ${c.x - ox} ${(y0 + y1) / 2}, ${c.x - ox} ${y1}"/>`;
  });
  leadSvg.innerHTML = `<svg width="${PW + 800}" height="800">${leadHtml}</svg>`;
  const leads = K.$$("path", leadSvg);
  const playhead = h("div", "playhead", camEl);
  camEl.insertBefore(playhead, leadSvg);
  playhead.style.top = RY - 360 + "px";
  const phBadge = h("div", "ph-badge", playhead);
  const phText = h("span", "", phBadge);
  h("div", "ph-line", playhead);
  const nowW = ef(camEl, "cx", `left:${PX1}px;top:${RY - 82}px`);
  const nowPill = h("div", "now-pill", nowW, `<i></i>${esc(tr("now"))}`);
  const nowRing = h("div", "now-ring", camEl);
  nowRing.style.cssText = `left:${PX1 - 30}px;top:${RY - 30}px`;

  /* ================= board: milestones ================= */
  /* ================= my5-v3 beats: punch stamps, Up-next cards, impact callouts, twist reveal, comment card ================= */
  const PRE = "tl";
  const V3SLOTS = (() => {
    // one picture per section, a different one for every section where the brief has enough
    const used = new Set();
    const pref = (s) => {
      const v = s.visual || {};
      return (
        {
          story: ["story", "topic"],
          trends: ["trends", "topic"],
          market: ["market", "topic"],
          drivers: ["driver-0", "driver-1", "driver-2"],
          watch: ["topic", "hq", "logo"],
          profile: ["portrait", "hq", "logo", "topic"],
          people: (v.people || []).map((p) => p.slot),
          numbers: ["gallery-1", "gallery-2", "market", "hq"],
          gallery: (v.items || []).map((p) => p.slot),
          twist: [v.slot, "gallery-7", "gallery-6"],
        }[s.kind] || []
      ).filter(Boolean);
    };
    const extra = [...(B.gallery || []), "gallery-0", "gallery-1", "gallery-2", "gallery-3", "gallery-4", "gallery-5", "gallery-6", "gallery-7"];
    return B.sections.map((s) => {
      const p = pref(s);
      const slot = p.find((k) => IMG[k] && !used.has(k)) || extra.find((k) => IMG[k] && !used.has(k)) || p.find((k) => IMG[k]) || null;
      if (slot) used.add(slot);
      return slot;
    });
  })();
  /** punch lines leave the reading body (they become stamps); "next" becomes an Up-next card, "impact" a callout */
  function v3Beats(tx) {
    const bt = { punch: [], next: null, impact: null, twist: null };
    tx.paras = tx.paras.filter((p) => {
      if (p.cue === "punch") {
        p.p.remove();
        bt.punch.push(p);
        return false;
      }
      if (p.cue === "next" || p.cue === "impact") {
        const card = h("div", `${PRE}-${p.cue}`, null);
        tx.body.insertBefore(card, p.p);
        p.kick = h("div", `${PRE}-${p.cue}-k`, card, p.cue === "next" ? `<span>${esc(tr("Up next"))}</span>${icon("right")}` : `${icon("bolt")}<span>${esc(tr("Why it matters to you"))}</span>`);
        card.appendChild(p.p);
        p.card = card;
        bt[p.cue] = p;
      }
      if (p.cue === "twist") bt.twist = p;
      return true;
    });
    return bt;
  }
  function v3Stamp(parent, p) {
    const wrap = h("div", `${PRE}-punch`, parent);
    const stk = h("div", `${PRE}-stk`, wrap);
    const spans = tokens(stk, p.line, "pw");
    p.stamp = { wrap, stk, spans };
    return p.stamp;
  }
  function v3Shake(el, t, amp = 12) {
    anim(el, [{ translate: "0 0" }, { translate: `${amp}px ${-amp * 0.6}px` }, { translate: `${-amp * 0.8}px ${amp * 0.5}px` }, { translate: `${amp * 0.45}px ${-amp * 0.3}px` }, { translate: "0 0" }], t, 0.34, { ease: "linear" });
  }
  const v3NextStart = (blk, line) => {
    const ls = blk.lines;
    const k = ls.findIndex((l) => l.id === line.id);
    return k >= 0 && ls[k + 1] ? ls[k + 1].start : blk.end;
  };
  function v3PlayStamp(st, line, until, o = {}) {
    const t0 = line.start - 0.14;
    const t1 = Math.max(line.end + 0.2, Math.min(line.end + 0.6, until - 0.15));
    set(st.wrap, { opacity: 0, visibility: "hidden" }, 0);
    set(st.wrap, { visibility: "visible" }, t0);
    anim(st.wrap, [{ opacity: 0 }, { opacity: 1 }], t0, 0.12, { ease: "linear" });
    const rot = o.rot ?? -4;
    anim(st.stk, [{ scale: 1.6, rotate: `${rot - 9}deg`, opacity: 0 }, { scale: 0.94, rotate: `${rot}deg`, opacity: 1, offset: 0.72 }, { scale: 1, rotate: `${rot}deg`, opacity: 1 }], t0, 0.3, { ease: "in" });
    anim(st.stk, [{ scale: 1 }, { scale: 1.035 }], t0 + 0.32, Math.max(0.2, t1 - t0 - 0.32), { ease: "inOut" });
    st.spans.forEach((sp, i) => anim(sp, [{ opacity: 0.22, scale: 0.55 }, { opacity: 1, scale: 1 }], Math.max(t0 + 0.08, line.tokens[i].s - 0.06), 0.22, { ease: "spring" }));
    anim(st.wrap, [{ opacity: 1 }, { opacity: 0 }], t1, 0.22, { fill: "forwards" });
    set(st.wrap, { visibility: "hidden" }, t1 + 0.23);
    cue(t0 + 0.2, "boom", 0.7);
    if (o.shake) v3Shake(o.shake, t0 + 0.22, o.amp ?? 12);
    if (o.host) o.host.react(line.start + 0.04, o.react || "wow");
    if (o.burst) K.burst(st.wrap, o.burst.x, o.burst.y, t0 + 0.24, { n: 26, dist: 380, size: 15, sound: false });
  }
  function v3ShowCard(p, t, o = {}) {
    if (!p || !p.card) return;
    set(p.card, { opacity: 0, visibility: "hidden" }, 0);
    set(p.card, { visibility: "visible" }, t);
    anim(p.card, [{ opacity: 0, translate: o.from || "-60px 0", scale: 0.96 }, { opacity: 1, translate: "0 0", scale: 1 }], t, 0.55, { ease: "springSoft" });
    anim(p.kick, [{ scale: 1 }, { scale: 1.12 }, { scale: 1 }], t + 0.45, 0.4, { ease: "inOut" });
    cue(t + 0.05, o.sound || "whoosh", 0.45);
  }
  /** the climax: blackout + heartbeat during the silence, then flash, boom, shake, burst and the host's "wow" */
  function v3Twist(parent, s, tx, bt, o = {}) {
    const tl = tx.tLine;
    const slam = bt.twist ? bt.twist.line.start : tl.end + 0.9;
    const b0 = tl.end + 0.02;
    const flash = h("div", `${PRE}-flash see-through`, parent);
    set(flash, { opacity: 0 }, 0);
    if (slam - b0 > 0.45) {
      const bo = h("div", `${PRE}-blackout`, parent);
      const ring = h("div", `${PRE}-bo-ring`, bo);
      const kick = h("div", `${PRE}-bo-k`, bo, esc(tr((s.visual && s.visual.kicker) || "Plot twist")));
      set(bo, { opacity: 0, visibility: "hidden" }, 0);
      set(bo, { visibility: "visible" }, b0);
      anim(bo, [{ opacity: 0 }, { opacity: 1 }], b0, 0.25, { ease: "in" });
      loop(ring, [{ scale: 0.5, opacity: 0 }, { scale: 0.9, opacity: 0.9, offset: 0.18 }, { scale: 1.7, opacity: 0 }], b0, 0.55, { ease: "out" });
      anim(kick, [{ opacity: 0, letterSpacing: "46px" }, { opacity: 1, letterSpacing: "16px" }], b0 + 0.1, Math.max(0.3, slam - b0 - 0.2), { ease: "out" });
      cue(b0 + 0.2, "tick", 0.6);
      cue(b0 + 0.75, "tick", 0.7);
      cue(slam - 0.45, "rise", 0.5);
      anim(bo, [{ opacity: 1 }, { opacity: 0 }], slam - 0.06, 0.12, { ease: "linear", fill: "forwards" });
      set(bo, { visibility: "hidden" }, slam + 0.08);
      if (o.host) o.host.react(b0 + 0.08, "hmm", { hold: Math.max(0.4, slam - b0 - 0.4) });
    }
    anim(flash, [{ opacity: 0 }, { opacity: 0.92 }, { opacity: 0 }], slam - 0.06, 0.6, { ease: "out", fill: "forwards" });
    cue(slam - 0.04, "boom", 1);
    if (o.shake) v3Shake(o.shake, slam + 0.02, 22);
    if (o.host) o.host.react(slam + 0.06, "wow", { hold: 1.6 });
    if (o.burst) K.burst(parent, o.burst.x, o.burst.y, slam + 0.08, { n: 36, dist: 520, size: 18, sound: false });
    return slam;
  }
  /** shape the generic category panels to the pictures they hold (tall frames for tall photos) */
  function v3Shape(s, vis, items, W) {
    vis.classList.add(`vk-${s.kind}`);
    if (s.kind === "profile" && items.photo && items.photo.img) {
      const ar = items.photo.img.ar;
      const pp = items.photo.el;
      const facts = vis.querySelector(".facts");
      if (ar < 1.25 && facts) {
        // tall portrait: a framed print sized to the photo, centred above the facts
        const ph = Math.round(Math.min(400, (W * 0.62) / ar));
        pp.style.cssText = `width:${Math.round(ph * ar)}px;height:${ph}px;flex:none;align-self:center`;
        pp.classList.add("tall");
      } else pp.style.height = Math.round(Math.max(200, Math.min(330, W / ar))) + "px";
    }
    if (s.kind === "gallery")
      Object.values(items).forEach((it) => {
        if (!it.img) return;
        const hh = 150;
        it.img.el.style.cssText = `width:${Math.round(Math.max(110, Math.min(W * 0.42, hh * it.img.ar)))}px;height:${hh}px`;
      });
    if (s.kind === "twist" && items.twist && items.twist.img) {
      const im = items.twist.img;
      const iw = W - 72;
      im.el.style.height = Math.round(Math.max(200, Math.min(380, iw / im.ar))) + "px";
    }
    if (s.kind === "people") {
      const grid = vis.querySelector(".people");
      const m = (s.visual.people || []).length;
      if (grid) grid.style.gridTemplateColumns = `repeat(${m <= 2 ? m : m === 4 ? 2 : 3}, 1fr)`;
    }
  }
  /** after fonts: big numbers and the twist headline fit their tiles */
  function v3Fit(items) {
    Object.entries(items).forEach(([k, it]) => {
      if (k.startsWith("stat-")) {
        const tile = it.el;
        const w = tile.clientWidth - 40;
        it.big.style.whiteSpace = "nowrap";
        K.fit(it.big, { min: 24, max: parseFloat(getComputedStyle(it.big).fontSize), maxW: w, maxH: 90 });
      }
      if (k === "twist") K.fit(it.big, { min: 36, max: parseFloat(getComputedStyle(it.big).fontSize), maxW: it.el.clientWidth - 72, maxH: 140 });
    });
  }
  function v3Comment(parent, line) {
    const c = h("div", `${PRE}-cmt`, parent);
    h("div", `${PRE}-cmt-h`, c, `${icon("comment")}<b>${esc(tr("Comments"))}</b><span>${esc(tr("Your take?"))}</span>`);
    const row = h("div", `${PRE}-cmt-row`, c);
    h("div", `${PRE}-cmt-av`, row, esc(K.initials(B.host || B.channel)));
    const q = h("div", `${PRE}-cmt-q`, row);
    h("div", `${PRE}-cmt-who`, q, `${esc(B.host || B.channel)} <span>· ${esc(tr("now"))}</span>`);
    const tx = h("div", `${PRE}-cmt-tx`, q);
    const spans = tokens(tx, line, "tok");
    const inp = h("div", `${PRE}-cmt-in`, c, `<span>${esc(tr("Add a comment…"))}</span>`);
    const like = h("div", `${PRE}-cmt-like`, inp, `${icon("thumb")}<b>0</b>`);
    return { c, tx, spans, inp, like, n: like.querySelector("b"), line };
  }
  function v3PlayComment(cm, tOut, o = {}) {
    const l = cm.line;
    const t0 = l.start - 0.35;
    set(cm.c, { opacity: 0, visibility: "hidden" }, 0);
    set(cm.c, { visibility: "visible" }, t0);
    anim(cm.c, [{ opacity: 0, translate: "0 60px", scale: 0.8, rotate: "3deg" }, { opacity: 1, translate: "0 0", scale: 1, rotate: "0deg" }], t0, 0.6, { ease: "spring" });
    cue(t0 + 0.05, "pop", 0.7);
    cm.spans.forEach((sp, i) => anim(sp, [{ opacity: 0.25 }, { opacity: 1 }], l.tokens[i].s, 0.12));
    const target = 120 + (K.hash(l.id + B.topic) % 800);
    hook((t) => (cm.n.textContent = String(Math.round(easeOut(prog(t, l.start + 0.6, l.end + 0.8)) * target))));
    anim(cm.like, [{ scale: 1 }, { scale: 1.3 }, { scale: 1 }], l.end - 0.2, 0.4, { ease: "spring" });
    if (o.host) o.host.react(l.start + 0.1, "hmm");
    if (tOut != null) {
      anim(cm.c, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -40px" }], tOut, 0.4, { fill: "forwards" });
      set(cm.c, { visibility: "hidden" }, tOut + 0.42);
    }
  }
  const v3IsQuestion = (l) => !!l && (/[?？]/.test(l.tokens.map((x) => x.w).join(" ")) || /comment/i.test(l.tokens.map((x) => x.w).join(" ")));
  const v3React = (s) => (s.kind === "market" && s.visual && s.visual.changePct < 0 ? "oops" : K.KIND_REACT[s.kind] || "wow");
  const slotOf = (s) => V3SLOTS[B.sections.indexOf(s)];
  const nodes = [];
  const cards = B.sections.map((s, i) => {
    const up = i % 2 === 0;
    const x = NODE[i];
    const stem = h("div", "m-stem " + (up ? "up" : "dn"), camEl);
    stem.style.cssText = `left:${x - 2}px;top:${up ? RY - CG : RY + 56}px;height:${CG - 56}px;background:${s.color}`;
    const nw = h("div", "ef", camEl);
    nw.style.cssText = `left:${x - 60}px;top:${RY - 60}px;width:120px;height:120px`;
    fades.push({ el: nw, tol: 40 });
    const node = h("div", "mnode", nw);
    node.style.setProperty("--c", s.color);
    const pulse = h("div", "pulse", node);
    const fillN = h("div", "fill", node);
    const num = h("div", "num", node, pad2(i + 1));
    const ok = h("div", "ok", node, icon("check"));
    nodes.push({ nw, node, pulse, fillN, num, ok, stem });
    const y = up ? RY - CG - CH : RY + CG;
    const w = ef(camEl, "", `left:${x - CW / 2}px;top:${y}px;width:${CW}px;height:${CH}px`);
    const card = h("div", "mcard " + (up ? "up" : "dn"), w);
    card.style.setProperty("--c", s.color);
    const slot = slotOf(s);
    const img = slot ? image(slot, card, "mc-img", { credit: false }) : null;
    if (img) card.classList.add("has-img");
    const hl = h("div", "mc-hl", card);
    const kick = h("div", "mc-kick", card, `${icon(K.KIND_ICON[s.kind])}<span>${esc(s.label)}</span>`);
    const ttl = h("div", "mc-ttl", card, esc(s.summary));
    ttl.style.width = CW - 100 - (img ? 270 : 0) + "px";
    const foot = h("div", "mc-foot", card, `<span>${esc(s.meta)}</span>`);
    const done = h("div", "mc-done", card, `${icon("check")}${esc(tr("Read"))}`);
    return { s, i, up, x, y, w, card, img, hl, kick, ttl, foot, done, rect: { x: x - CW / 2, y, w: CW, h: CH } };
  });

  /* ================= section reading panels ================= */
  const panelLayer = h("div", "players", camEl);
  const PNW = 1800;
  const PNH = 860;
  const DATA_KINDS = ["numbers", "market", "trends", "twist"];
  const COLW = 1010; // text column width inside a panel (left of the picture dock)
  const panels = B.sections.map((s, i) => {
    const c = cards[i];
    const r = { x: NODE[i] - PNW / 2, y: c.up ? RY - 70 - PNH : RY + 70, w: PNW, h: PNH };
    const el = h("div", "tp " + (c.up ? "up" : "dn"), panelLayer);
    el.style.cssText = `left:${r.x}px;top:${r.y}px;width:${PNW}px;height:${PNH}px`;
    el.style.setProperty("--c", s.color);
    el.style.setProperty("--cs", soft(s.color, 0.1));
    el.style.setProperty("--cw", soft(s.color, 0.07));
    el.style.setProperty("--mark", soft(s.color, 0.2));
    const spine = h("div", "spine", el);
    const wash = h("div", "wash", el);
    const numEl = h("div", "p-num", el, `${pad2(i + 1)} <span>/ ${pad2(N)}</span>`);
    const label = h("div", "p-label", el, `${icon(K.KIND_ICON[s.kind])}${esc(s.label)}`);
    const back = h("div", "p-back", el, `<svg class="ico" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>${esc(tr("Back to timeline"))}`);
    K.particles(el, { n: 16, min: 5, max: 14, kind: "bokeh", colors: [s.color, "#ffffff"], seed: "tl" + i, w: PNW, h: PNH, rise: 80, period: 9 });
    const tx = K.sectionText(el, s);
    const bt = v3Beats(tx);
    // owner rule 2026-12-21: the right of the panel belongs to the pictures (the screen dock); the left shows the
    // title, the line being spoken and, for number kinds only, a compact data panel without pictures
    const vis = h("div", "d-vis", el);
    const trendImg = null;
    const items = DATA_KINDS.includes(s.kind) ? K.buildVisual(s, vis, { chartW: 560, chartH: 170, noImages: true }) : {};
    if (!Object.keys(items).length) vis.remove();
    else v3Shape(s, vis, items, 620);
    bt.punch.forEach((q) => v3Stamp(el, q));
    return { s, i, el, r, spine, wash, numEl, label, back, tx, bt, vis, items, trendImg, up: c.up };
  });

  /* ================= recap flags ================= */
  const POLE = [0, 1, 2].map((k) => REC_X - 870 + k * 600);
  const recKW = ef(camEl, "", `left:${POLE[0]}px;top:${RY - 792}px`);
  const recKick = h("div", "rec-kick", recKW, esc(tr("Before you go")));
  const recTW = ef(camEl, "", `left:${POLE[0]}px;top:${RY - 760}px`);
  const recTitle = h("div", "rec-title", recTW, `${B.takeaways.length} ${esc(tr("things to remember"))}`);
  const flags = B.takeaways.slice(0, 3).map((l, k) => {
    const px = POLE[k];
    const pole = h("div", "pole", camEl);
    pole.style.cssText = `left:${px - 4}px;top:${RY - 652}px;height:652px`;
    const knob = h("div", "knob", pole);
    const w = ef(camEl, "", `left:${px + 4}px;top:${RY - 640}px;width:540px;height:380px`);
    const fl = h("div", "flag", w);
    const wave = h("div", "fl-in", fl);
    h("div", "fl-n", wave, `${pad2(k + 1)}`);
    const tx = h("div", "tx fl-tx", wave);
    const line = LINES[l.id];
    const spans = tokens(tx, line);
    const mk = h("div", "mark", tx);
    return { px, pole, knob, w, fl, wave, tx, line, spans, mk };
  });

  /* ================= outro ================= */
  const endNode = h("div", "end-node", camEl, icon("flag"));
  endNode.style.cssText = `left:${END - 70}px;top:${RY - 70}px`;
  const endRing = h("div", "end-ring", camEl);
  endRing.style.cssText = `left:${END - 70}px;top:${RY - 70}px`;
  const endBW = ef(camEl, "cx", `left:${END}px;top:${RY - 590}px`);
  const endBrand = h("div", "end-brand", endBW, esc(B.channel));
  const subW = ef(camEl, "", `left:${END - 200}px;top:${RY - 452}px;width:400px;height:96px`);
  const subBtn = h("div", "sbtn", subW, `${icon("bell")}${esc(tr("Subscribe"))}`);
  const subOn = h("div", "sbtn on", subW, `${icon("check")}${esc(tr("Subscribed"))}`);
  const endLW = ef(camEl, "cx", `left:${END}px;top:${RY - 326}px`);
  // the end scene's picture is the screen dock now (owner rule 2026-12-21), not a small framed print
  const endImgW = false && IMG.topic ? ef(camEl, "", `left:${END + 380}px;top:${RY - 560}px;width:400px;height:300px`) : null;
  const endImgC = endImgW ? h("div", "end-img", endImgW) : null;
  const endImg = endImgC ? image("topic", endImgC, "end-pic", { credit: false }) : null;
  if (endImgC) h("div", "end-cap", endImgC, `${esc(B.topic)} · ${esc(B.dateShort)}`);
  const endStem = endImgW ? h("div", "end-stem", camEl) : null;
  if (endStem) endStem.style.cssText = `left:${END + 578}px;top:${RY - 260}px;height:260px`;
  const endLine = h("div", "end-line", endLW, `${esc(tr("New brief every weekday"))}`);
  const ouL0 = T("outro").lines[0];

  /* ================= mascot rider ================= */
  const rider = h("div", "rider", camEl);
  const host = K.mascot(rider, { size: 200 });
  host.place(0, 0.001, 0, 0, 1);
  // host position: world x / world y of its feet; size is in screen terms (200px × rS) whatever the zoom,
  // and the host is always kept fully inside the frame
  const rX = track(X_BOOT + 640);
  const rY = track(RY - 8);
  const rS = track(0.9);
  const put = (t, d, x, yFeet, s, e = "inOut") => {
    rX.to(t, d, x, e);
    rY.to(t, d, yFeet, e);
    rS.to(t, d, s, e);
  };
  const onRail = (t, d, x, s, e = "inOut") => put(t, d, x, RY - 8, s, e);
  hook((t) => {
    const c = cam.at(t);
    const vx = VX.at(t);
    const sc = rS.at(t);
    const half = 100 * sc;
    const m = half + 16;
    const sy = clamp(540 + (rY.at(t) - c.y) * c.s - half, m, 1080 - m);
    // never under the picture dock
    const dy = riderDock(t);
    const right = dy != null && sy + half > dy - 10 && sy - half < dy + DOCK.h + 10 ? DOCK.x - 14 - half : 1920 - m;
    const sx = clamp(vx + (rX.at(t) - c.x) * c.s, m, right);
    rider.style.transform = `translate(${(c.x + (sx - vx) / c.s).toFixed(1)}px, ${(c.y + (sy - 540) / c.s).toFixed(1)}px) scale(${(sc / c.s).toFixed(4)})`;
  });

  /* ================= picture dock (owner rule 2026-12-21) ================= */
  // one screen-fixed frame on the right, always beside (never under) the text, showing the planned pictures
  const dock = h("div", "pdock", stage);
  dock.style.cssText = `left:${DOCK.x}px;top:0;width:${DOCK.w}px;height:${DOCK.h}px`;

  /* ================= screen UI ================= */
  const ui = h("div", "ui", stage);
  const brand = h("div", "brand", ui, `<div class="lg">${esc(K.initials(B.channel))}</div><b>${esc(B.channel)}</b><span>${esc(B.topic)} · ${esc(B.dateShort)}</span>`);
  const mm = h("div", "minimap", ui);
  const MMW = 420;
  const mmX = (x) => clamp(((x + 200) / (END + 400)) * MMW, 0, MMW);
  h("div", "mm-base", mm);
  const mmFill = h("div", "mm-fill", mm);
  const mmZone = h("div", "mm-zone", mm);
  mmZone.style.cssText = `left:${mmX(PX0)}px;width:${mmX(PX1) - mmX(PX0)}px`;
  const mmNodes = B.sections.map((s, i) => {
    const d = h("div", "mm-node", mm);
    d.style.cssText = `left:${mmX(NODE[i]) - 5}px;--c:${s.color}`;
    return d;
  });
  POLE.forEach((p) => (h("div", "mm-flag", mm).style.left = mmX(p + 270) - 1 + "px"));
  h("div", "mm-end", mm).style.left = mmX(END) - 5 + "px";
  const mmWin = h("div", "mm-win", mm);
  const hud = h("div", "hud", stage);
  const hudPrep = h("div", "hud-v", hud);
  // a script-made video has no headline/outlet counts: the warm-up counts the milestones instead of "0 headlines"
  const NOSTATS = !(B.stats && B.stats.headlines);
  const hpKick = h("div", "hud-kick", hudPrep, esc(tr(NOSTATS ? "Building the story" : "Reading the coverage")));
  const hpTitle = h("div", "hud-title", hudPrep, `<span class="cnt">0</span> ${esc(tr(NOSTATS ? "milestones" : "headlines"))}`);
  const hpCnt = K.$(".cnt", hpTitle);
  const hpSub = h("div", "hud-sub", hudPrep, NOSTATS ? esc(B.dateShort || "") : `${B.stats.outlets} ${esc(tr("outlets"))} · ${esc(fmtAgo(RANGE).replace(" ago", ""))} → ${esc(tr("now"))}`);
  const hudBoard = h("div", "hud-v", hud);
  const hbKick = h("div", "hud-kick", hudBoard, `${esc(B.topic)} · ${esc(B.dateShort)}`);
  const hbTitle = h("div", "hud-title", hudBoard, esc(tr("Today in {n} milestones").replace("{n}", N)));
  const capEl = h("div", "", stage);
  capEl.id = "cap";
  const cmt = T("outro").lines.length > 2 && v3IsQuestion(ouL0) ? v3Comment(stage, ouL0) : null;
  const cur = K.cursor(stage);
  const fade = h("div", "", stage);
  fade.id = "fade";
  K.coldOpen(stage);

  /* ================= measure ================= */
  await K.ready();
  K.setRoot(camEl);
  // boot name: letter positions for the riding reveal
  const charX = nameChars.map((c) => K.rectOf(c).cx);
  // workspace typed text: fit the full prompt
  wsText.textContent = B.prompt;
  K.fit(wsTyped, { min: 34, max: 60, maxH: 150 });
  wsText.textContent = "";
  const goRect = K.rectOf(wsGo);
  // prep card titles
  pcards.forEach((c) => K.clampLines(c.ttl, 2));
  // board cards
  cards.forEach((c) => {
    K.fit(c.ttl, { min: 36, max: 72, maxH: 200 });
    if (c.ttl.scrollHeight > 202) {
      c.ttl.style.height = "auto";
      K.clampLines(c.ttl, 3);
    }
  });
  // panels
  panels.forEach((p) => {
    // left column: title, then one spoken line at a time (all lines share one spot and one size), then data
    const tx = p.tx;
    K.fit(tx.title, { min: 40, max: 62, maxW: COLW, maxH: 150 });
    const hasVis = p.vis.isConnected;
    const VIS_H = 280;
    let visH = 0;
    if (hasVis) {
      for (const key of ["volume", "income", "range", "why"]) {
        if (p.vis.scrollHeight <= VIS_H) break;
        const it = p.items[key];
        if (it) (it.el.remove(), delete p.items[key]);
      }
      K.fitBox(p.vis, VIS_H, 0.5);
      v3Fit(p.items);
      visH = Math.min(VIS_H, p.vis.offsetHeight * (parseFloat(p.vis.style.zoom) || 1));
    }
    const bodyTop = tx.title.offsetTop + tx.title.offsetHeight + 40;
    tx.body.style.top = bodyTop + "px";
    const avail = Math.min(330, (hasVis ? PNH - 44 - visH - 40 : PNH - 70) - bodyTop);
    tx.body.style.height = avail + "px";
    const els = tx.paras.map((q) => q.card || q.p);
    let fs = 50;
    els.forEach((e) => (fs = Math.min(fs, K.fit(e, { min: 28, max: 50, maxW: COLW, maxH: avail }))));
    els.forEach((e) => (e.style.fontSize = fs + "px"));
    p.bt.punch.forEach((q) => K.fit(q.stamp.stk, { min: 50, max: 120, maxW: 900, maxH: 380 }));
    K.measureText(p.tx);
    Object.values(p.items).forEach((it) => (it.rect = K.rectOf(it.el)));
    p.backRect = K.rectOf(p.back);
    p.labelRect = K.rectOf(p.label);
  });
  // flags
  const flagFs = Math.min(...flags.map((f) => K.fit(f.tx, { min: 26, max: 46, maxH: 290 })));
  flags.forEach((f) => {
    f.tx.style.fontSize = flagFs + "px";
    f.w.style.height = Math.max(250, f.tx.offsetTop + f.tx.offsetHeight + 46) + "px";
    f.boxes = K.wordBoxes(f.spans);
  });
  const subRect = K.rectOf(subW);
  if (cmt) K.fit(cmt.tx, { min: 22, max: 32, maxH: 124 });
  const cmtLike = cmt ? cmt.like.getBoundingClientRect() : null;
  // captions are fitted as they are created (below)
  fades.forEach((f) => Object.assign(f, K.rectOf(f.el)));

  /* ================= global hooks ================= */
  hook((t) => {
    const c = cam.at(t);
    const vx = VX.at(t);
    camEl.style.transform = `translate(${(vx - c.x * c.s).toFixed(2)}px, ${(540 - c.y * c.s).toFixed(2)}px) scale(${c.s.toFixed(4)})`;
    bgFar.style.backgroundPosition = `${(-c.x * c.s * 0.12).toFixed(1)}px ${(-c.y * c.s * 0.08).toFixed(1)}px`;
    bgMid.style.backgroundPosition = `${(-c.x * c.s * 0.42).toFixed(1)}px 0px`;
    // world items fade at the frame edge, and at the picture dock's edge while it is up (no text under a picture)
    const dy = dockY(t);
    for (const f of fades) {
      const x0 = vx + (f.x - c.x) * c.s;
      const x1 = vx + (f.x + f.w - c.x) * c.s;
      const y0 = 540 + (f.y - c.y) * c.s;
      const y1 = 540 + (f.y + f.h - c.y) * c.s;
      let d = Math.min(x0, 1920 - x1, y0, 1080 - y1);
      if (dy != null && y1 > dy && y0 < dy + DOCK.h && x1 > DOCK.x - 24) d = Math.min(d, DOCK.x - 24 - x1);
      d += f.tol || 0;
      f.el.style.opacity = clamp((d + 2) / 56, 0, 1).toFixed(3);
    }
    const hx = head.at(t);
    railFill.style.width = Math.max(0, hx + 6000).toFixed(1) + "px";
    headDot.style.transform = `translate(${hx.toFixed(1)}px, ${RY}px)`;
    // minimap
    const wl = c.x - vx / c.s;
    const wr = c.x + (1920 - vx) / c.s;
    mmWin.style.left = mmX(wl).toFixed(1) + "px";
    mmWin.style.width = Math.max(6, mmX(wr) - mmX(wl)).toFixed(1) + "px";
    mmFill.style.width = mmX(hx).toFixed(1) + "px";
  });
  const curTo = (t, d, x, y) => {
    const p = cam.map(t + d, x, y);
    cur.to(t, d, p.x, p.y);
  };
  const mapCur = {
    to(t, d, x, y) {
      curTo(t, d, x, y);
      return mapCur;
    },
  };
  const caps = (blk, endT) => {
    const before = capEl.children.length;
    K.captions(capEl, blk, endT, "ln");
    [...capEl.children].slice(before).forEach((l, i) => {
      K.fit(l, { min: 26, max: 40, maxH: 106 });
      const ls = blk.lines;
      const tOut = i < ls.length - 1 ? ls[i + 1].start - 0.3 : endT;
      set(l, { visibility: "hidden" }, 0);
      set(l, { visibility: "visible" }, ls[i].start - 0.25);
      if (tOut != null) set(l, { visibility: "hidden" }, tOut + 0.32);
    });
  };

  /* ================= schedule ================= */
  set(fade, { opacity: 0 }, 0);
  loop(glow, [{ translate: "0 0", scale: 1 }, { translate: "120px 40px", scale: 1.1 }, { translate: "0 0", scale: 1 }], 0, 16);
  loop(headRing, [{ scale: 0.6, opacity: 0.7 }, { scale: 2.4, opacity: 0 }], 0, 1.6, { ease: "out" });

  /* ---------- boot: rail draws, the channel name rides in on it ---------- */
  const boot = T("boot");
  const b0 = boot.start;
  hook((t) => {
    const right = lerp(-200, 2300, easeInOut(prog(t, b0, b0 + 1.2)));
    const clip = t >= b0 + 1.25 ? "none" : `inset(0 ${(WORLD + 12000 - (right + 6000)).toFixed(0)}px 0 0)`;
    railBase.style.clipPath = clip;
    ruler.style.clipPath = clip;
  });
  const nameEnd = Math.max(...charX) + 40;
  head.to(b0 + 0.15, 1.6, nameEnd, "inOut");
  cue(b0 + 0.05, "whoosh", 0.8);
  cue(b0 + 0.2, "rise", 0.5);
  nameChars.forEach((c, k) => {
    const tt = head.when(charX[k], b0 + 0.15, b0 + 1.75) - 0.05;
    anim(c, [{ opacity: 0, translate: "0 60px", rotate: "-8deg" }, { opacity: 1, translate: "0 0", rotate: "0deg" }], tt, 0.55, { ease: "spring" });
  });
  anim(bootDate, [{ opacity: 0, translate: "0 -16px" }, { opacity: 1, translate: "0 0" }], b0 + 1.2, 0.6);
  set(ui, { opacity: 0 }, 0);
  set([ui, hud], { visibility: "hidden" }, 0);
  set(ui, { visibility: "visible" }, b0 + 1.6);
  anim(ui, [{ opacity: 0, translate: "0 -20px" }, { opacity: 1, translate: "0 0" }], b0 + 1.6, 0.7, { fill: "forwards" });
  set(rider, { opacity: 0 }, 0);

  /* ---------- intro: the host assembles on the rail and rides to the first stop ---------- */
  const it0 = T("intro");
  const i0 = it0.start;
  const il = it0.lines;
  const MX0 = nameEnd + 130;
  const MX1 = X_WS - 820;
  set(rider, { opacity: 1 }, i0 + 0.1);
  host.assemble(i0 + 0.2);
  rX.to(0, 0.001, MX0);
  cam.to(i0, 1.8, 1, 1240, RY - 140);
  if (il[0]) host.hop(il[0].start + 0.2);
  const rideA = il[1] ? il[1].start - 0.2 : i0 + 2.5;
  const rideB = il[1] ? il[1].end + 0.2 : it0.end - 1;
  onRail(rideA, rideB - rideA, MX1, 0.9);
  head.to(rideA, rideB - rideA, MX1, "inOut");
  cam.to(rideA, rideB - rideA + 0.4, 1, X_WS - 460, RY - 260); // 460, not 120: the frame's centre sits left of the picture dock
  cue(rideA, "whoosh", 0.5);
  anim([bootName, bootDate], [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -70px" }], rideA + 0.9, 1.1, { ease: "inOut", fill: "forwards" });
  // topic chips appear as the host passes them (and becomes each one)
  const words = il[1] ? il[1].tokens : [];
  const findW = (re, f) => {
    const k = words.findIndex((w) => re.test(w.w));
    return k >= 0 ? words[k].s : rideA + (rideB - rideA) * f;
  };
  const chipT = [findW(/news/i, 0.35), findW(/trend/i, 0.55), findW(/money|market/i, 0.75)];
  chipEls.forEach((c, k) => {
    const tt = clamp(chipT[k], rideA + 0.3, rideB - 0.3);
    const x = rX.at(tt + 0.35);
    c.w.style.left = x + "px";
    c.w.style.top = RY - 330 + "px";
    Object.assign(fades.find((f) => f.el === c.w), K.rectOf(c.w));
    anim(c.c, [{ opacity: 0, scale: 0.3, translate: "0 40px" }, { opacity: 1, scale: 1, translate: "0 0" }], tt - 0.1, 0.55, { ease: "spring" });
    anim(c.stem, [{ scale: "1 0" }, { scale: "1 1" }], tt - 0.15, 0.4);
    cue(tt - 0.05, "pop", 0.5);
    host.morph(tt, CHIPS[k][2]);
  });
  if (il[2]) host.morph(il[2].start - 0.25, "owl").hop(il[2].start + 0.4);
  else host.morph(rideB, "owl");
  caps(it0, it0.end - 0.1);

  /* ---------- workspace: name the chapter ---------- */
  const ws = T("workspace");
  const w0 = ws.start;
  anim(wsStem, [{ scale: "1 0" }, { scale: "1 1" }], w0 + 0.05, 0.45);
  anim(wsNode, [{ scale: 0 }, { scale: 1 }], w0, 0.45, { ease: "spring" });
  anim(wsCard, [{ opacity: 0, transform: "perspective(1800px) rotateX(-80deg)" }, { opacity: 1, transform: "perspective(1800px) rotateX(0deg)" }], w0 + 0.3, 0.9, { ease: "springSoft" });
  anim(wsKick, [{ opacity: 0, translate: "-20px 0" }, { opacity: 1, translate: "0 0" }], w0 + 0.7, 0.5);
  anim([...wsChips.children], [{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], w0 + 0.9, 0.4, { stagger: 0.07 });
  anim(wsGo, [{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }], w0 + 1.1, 0.5, { ease: "spring" });
  cue(w0 + 0.3, "pop", 0.6);
  if (wsAttach) kenBurns(wsAttach, w0, 12);
  const typing = ws.typing && ws.typing.length ? ws.typing : [w0 + 1.5];
  const tS = typing[0];
  const tE = typing[typing.length - 1];
  cam.to(tS - 0.8, 1.0, 0.8, X_WS, wsTop + WS_H / 2 + 10); // 0.8 (was 1.2): the card fits left of the picture dock
  set(wsPh, { opacity: 0 }, tS);
  anim(wsLineFill, [{ scale: "0 1" }, { scale: "1 1" }], tS, tE - tS + 0.2, { ease: "linear" });
  typing.forEach((tt) => cue(tt, "key", 0.7));
  hook((t) => {
    let k = 0;
    while (k < typing.length && typing[k] <= t) k++;
    wsText.textContent = B.prompt.slice(0, k);
    wsCaret.style.opacity = t < tS - 0.5 ? 0 : t <= tE + 0.4 || Math.floor(t * 2.2) % 2 === 0 ? 1 : 0;
  });
  host.morph(tS - 0.3, "search");
  put(tS - 1.0, 0.8, X_WS + WS_W / 2 - 120, wsTop - 2, 0.75, "back");
  host.hop(tS - 0.2);
  const press = tE + 0.5;
  cur.to(0, 0.001, 1500, 1000);
  const goScreen = cam.map(press - 0.1, goRect.cx, goRect.cy);
  cur.to(press - 1.1, 0.001, goScreen.x + 260, goScreen.y + 240).show(press - 1.1);
  cur.to(press - 1.0, 0.75, goScreen.x + 6, goScreen.y + 4).click(press);
  anim(wsGo, [{ scale: 1 }, { scale: 0.92 }, { scale: 1 }], press - 0.05, 0.3, { ease: "inOut" });
  cue(press + 0.02, "enter");
  cam.to(press + 0.25, 0.9, 1, X_WS - 460, RY - 260);
  host.morph(press + 0.2, "owl");
  onRail(press + 0.3, 0.9, MX1 + 260, 0.9);
  caps(ws, ws.end - 0.1);

  /* ---------- prep: playhead sweeps the last hours, headlines land at their time ---------- */
  const pr = T("prep");
  const p0 = pr.start;
  const p1 = pr.end;
  cur.hide(p0 + 0.2);
  const PS = 0.9;
  const cyP = RY - 40 / PS;
  const sw0 = p0 + 1.4;
  const sw1 = p1 - 1.1;
  // the sweep ends with the playhead and the "now" pill left of the picture dock
  cam.to(p0, 1.5, PS, PX0 + 500, cyP);
  cam.to(sw0 + 0.4, sw1 - sw0 + 0.2, PS, PX1 - 530, cyP, "sine");
  cue(p0, "whoosh", 0.8);
  const ph = track(PX0 - 60);
  ph.to(sw0, sw1 - sw0, PX1, "sine");
  hook((t) => {
    const x = ph.at(t);
    playhead.style.left = x.toFixed(1) + "px";
    const m = ((PX1 - x) / PW) * RANGE;
    phText.textContent = x >= PX1 - 3 ? tr("now") : fmtAgo(Math.max(1, m));
    hpCnt.textContent = Math.round(clamp((x - PX0) / PW, 0, 1) * (NOSTATS ? N : B.stats.headlines));
  });
  anim(playhead, [{ opacity: 0 }, { opacity: 1 }], sw0 - 0.2, 0.4);
  onRail(p0 + 0.1, sw0 - p0 + 0.2, PX0 - 60, 0.6);
  head.to(p0 + 0.1, sw0 - p0 + 0.2, PX0 - 60, "inOut");
  rX.to(sw0, sw1 - sw0, PX1, "sine");
  head.to(sw0, sw1 - sw0, PX1, "sine");
  axisLabels.forEach((a, k) => {
    anim(a.l, [{ opacity: 0, translate: "0 -10px" }, { opacity: 1, translate: "0 0" }], p0 + 0.7 + k * 0.1, 0.4);
    anim(a.tk, [{ scale: "1 0" }, { scale: "1 1" }], p0 + 0.6 + k * 0.1, 0.4);
  });
  ticks.forEach((tk, k) => {
    const tt = ph.when(tk.x, sw0, sw1);
    anim(tk.e, [{ scale: 0, opacity: 0 }, { scale: 1, opacity: 1 }], tt - 0.05, 0.4, { ease: "spring" });
    if (k % 3 === 0) cue(tt, "tick", 0.35);
  });
  pcards.forEach((c, j) => {
    const tt = ph.when(Math.min(c.x, c.cx) - 320, sw0, sw1) + 0.05;
    anim(leads[j], [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], tt, 0.4);
    anim(c.card, [{ opacity: 0, transform: `perspective(1400px) rotateX(${c.up ? -85 : 85}deg)` }, { opacity: 1, transform: "perspective(1400px) rotateX(0deg)" }], tt + 0.15, 0.7, { ease: "springSoft" });
    cue(tt + 0.15, "blip", 0.4);
  });
  leads.forEach((p) => {
    p.setAttribute("pathLength", "1");
    p.style.strokeDasharray = "1";
  });
  anim(nowPill, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], sw1 - 0.1, 0.5, { ease: "spring" });
  anim(nowRing, [{ opacity: 0 }, { opacity: 1 }], sw1, 0.2);
  loop(nowRing, [{ scale: 0.5 }, { scale: 1.6 }], sw1, 1.4, { ease: "out" });
  cue(sw1 + 0.05, "chime", 0.8);
  const nP = (sw1 - sw0) / 4;
  host.morph(sw0, "news").morph(sw0 + nP, "search").morph(sw0 + 2 * nP, "chart").morph(sw1, "check").morph(p1 - 0.2, "owl");
  set(hudBoard, { opacity: 0 }, 0);
  set(hud, { visibility: "visible" }, p0 + 0.6);
  anim(hud, [{ opacity: 0 }, { opacity: 1 }], p0 + 0.6, 0.4, { fill: "forwards" });
  anim([hpKick, hpTitle, hpSub], [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], p0 + 0.6, 0.5, { stagger: 0.08 });
  anim(hpTitle, [{ scale: 1 }, { scale: 1.06 }, { scale: 1 }], sw1, 0.5, { ease: "inOut" });
  caps(pr, pr.end - 0.1);

  /* ---------- board: zoom out to the milestones ---------- */
  const bd = T("board");
  const bb = bd.start;
  const BS = Math.min(0.54, 1800 / ((N - 1) * SP + CW + 60));
  const bcx = (NODE[0] + BEND) / 2;
  const bcy = RY + 5 / BS;
  const BRS = 0.52;
  const spot = (i) => (cards[i].up ? RY + 74 + (200 * BRS) / BS : RY - 72);
  cam.to(bb, 1.8, BS, bcx, bcy);
  // the warm-up (boot → prep) keeps a picture in the dock; the board takes the full frame
  dockWins.push({ t0: b0 + 0.6, t1: bb + 0.2, y: DOCK.y, pool: [] });
  VX.to(bb, 1.8, 960);
  cue(bb + 0.1, "whoosh", 0.9);
  anim(playhead, [{ opacity: 1 }, { opacity: 0 }], bb, 0.4, { fill: "forwards" });
  anim(hudPrep, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -16px" }], bb, 0.4, { fill: "forwards" });
  anim(hudBoard, [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], bb + 0.7, 0.5, { fill: "forwards" });
  head.to(bb + 0.2, 1.6, NODE[0], "inOut");
  put(bb + 0.2, 1.6, NODE[0], spot(0), BRS);
  cards.forEach((c, i) => {
    const a = bb + 0.8 + i * 0.2;
    const nd = nodes[i];
    anim(nd.node, [{ scale: 0, opacity: 0 }, { scale: 1, opacity: 1 }], a, 0.6, { ease: "spring" });
    cue(a + 0.05, "pop", 0.5);
    anim(nd.stem, [{ scale: "1 0" }, { scale: "1 1" }], a + 0.25, 0.35);
    anim(c.card, [{ opacity: 0, transform: `perspective(2200px) rotateX(${c.up ? -88 : 88}deg)` }, { opacity: 1, transform: "perspective(2200px) rotateX(0deg)" }], a + 0.4, 0.9, { ease: "springSoft" });
    anim([c.kick, c.ttl, c.foot], [{ opacity: 0, translate: "0 18px" }, { opacity: 1, translate: "0 0" }], a + 0.7, 0.5, { stagger: 0.1 });
    if (c.img) {
      anim(c.img.el, [{ clipPath: "inset(0 0 0 100%)" }, { clipPath: "inset(0 0 0 0%)" }], a + 0.8, 0.8, { ease: "inOut" });
      kenBurns(c.img, a, total - a, { from: 1.15, to: 1.0 });
    }
    set(c.done, { opacity: 0 }, 0);
    set(nd.ok, { opacity: 0 }, 0);
    set(nd.fillN, { opacity: 0 }, 0);
    set(nd.pulse, { opacity: 0 }, 0);
  });
  const L1 = bd.lines[0];
  cur.to(bb + 1.4, 0.001, 1700, 1000).show(bb + 1.5);
  (L1.marks || []).forEach((mk) => {
    const ci = B.sections.findIndex((s) => s.id === mk.key);
    if (ci < 0) return;
    const c = cards[ci];
    const t = (L1.tokens[mk.at] || L1.tokens[0]).s;
    curTo(t - 0.55, 0.6, c.x + CW * 0.18, c.up ? c.y + CH * 0.62 : c.y + CH * 0.38);
    anim(c.hl, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], t - 0.05, 1.4, { ease: "inOut" });
    anim(c.card, [{ scale: 1 }, { scale: 1.03 }, { scale: 1 }], t - 0.05, 0.7, { ease: "inOut" });
    anim(nodes[ci].node, [{ scale: 1 }, { scale: 1.25 }, { scale: 1 }], t - 0.05, 0.6, { ease: "inOut" });
    cue(t, "tick", 0.4);
  });
  host.morph(L1.start + 0.2, "eye").morph(bd.end - 0.8, "owl");
  caps(bd, bd.end - 0.1);

  /* ---------- sections: click a milestone, glide in, read, go back ---------- */
  const boardView = (t, d) => cam.to(t, d, BS, bcx, bcy);
  const lineWins = [];
  B.sections.forEach((s, i) => {
    const blk = T(`sec-${i}`);
    const S = blk.start;
    const Eend = blk.end;
    const p = panels[i];
    const c = cards[i];
    const nd = nodes[i];
    curTo(S + 0.05, 0.75, NODE[i] + 6, RY + 8);
    cur.click(S + 0.92);
    anim(nd.node, [{ scale: 1 }, { scale: 0.86 }, { scale: 1.1 }, { scale: 1 }], S + 0.86, 0.45, { ease: "inOut" });
    const z0 = S + 1.0;
    cam.to(z0, 1.2, 1, NODE[i], p.up ? RY - 460 : RY + 460);
    cue(z0, "whoosh", 0.9);
    anim(nd.pulse, [{ opacity: 0 }, { opacity: 1 }], z0, 0.3);
    loop(nd.pulse, [{ scale: 1 }, { scale: 1.5 }], z0, 1.3, { ease: "out" });
    anim(ui, [{ opacity: 1 }, { opacity: 0 }], z0, 0.4, { fill: "forwards" });
    anim(hud, [{ opacity: 1 }, { opacity: 0 }], z0, 0.4, { fill: "forwards" });
    set([ui, hud], { visibility: "hidden" }, z0 + 0.4);
    cards.forEach((o, j) => j !== i && anim(o.card, [{ opacity: 1 }, { opacity: 0.12 }], z0, 0.5, { fill: "forwards" }));
    const pr2 = p.r;
    const ins = (r) => `inset(${(r.y - pr2.y).toFixed(0)}px ${(pr2.x + pr2.w - (r.x + r.w)).toFixed(0)}px ${(pr2.y + pr2.h - (r.y + r.h)).toFixed(0)}px ${(r.x - pr2.x).toFixed(0)}px round 26px)`;
    set(p.el, { visibility: "hidden" }, 0);
    set(p.el, { visibility: "visible" }, z0 + 0.05);
    anim(p.el, [{ opacity: 0, clipPath: ins(c.rect) }, { opacity: 1, clipPath: ins(c.rect), offset: 0.15 }, { opacity: 1, clipPath: "inset(0px 0px 0px 0px round 30px)" }], z0 + 0.05, 1.05, { ease: "inOut" });
    const ci0 = z0 + 0.8;
    anim([p.numEl, p.label, p.back], [{ opacity: 0, translate: "0 -12px" }, { opacity: 1, translate: "0 0" }], ci0, 0.45, { stagger: 0.08 });
    anim(p.wash, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], ci0, 1.4);
    anim(p.spine, [{ scale: "0 1" }, { scale: "1 1" }], ci0, 0.9);
    anim(p.tx.titleSpans, [{ opacity: 0, translate: "0 26px" }, { opacity: 1, translate: "0 0" }], ci0 + 0.15, 0.55, { stagger: 0.035 });
    // one line at a time: each spoken line appears in the caption spot as it starts and gives way to the next
    const after = (l) => {
      const k = blk.lines.findIndex((x) => x.id === l.id);
      return k >= 0 && blk.lines[k + 1] ? blk.lines[k + 1].start - 0.3 : Eend - 0.8;
    };
    p.tx.paras.forEach((q) => {
      const e = q.card || q.p;
      const tin = Math.max(ci0 + 0.3, q.line.start - 0.25);
      lineWins.push(() => {
        set(e, { visibility: "hidden" }, 0);
        set(e, { visibility: "visible" }, tin);
        set(e, { visibility: "hidden" }, after(q.line));
      });
      anim(e, [{ opacity: 0, translate: "0 18px" }, { opacity: 1, translate: "0 0" }], tin, 0.35);
    });
    // the section's pictures in the dock while the panel is open
    // (it stays up while the camera pulls back to the board, so the opened card's own picture never flashes up)
    dockWins.push({ t0: z0 + 0.75, t1: Eend + 0.2, y: (p.up ? 70 : 150) + 116, pool: K.sectionSlots(s), free: true });
    anim([...p.vis.children].filter((c) => !c.classList.contains("twist-card")), [{ opacity: 0, transform: "perspective(1400px) rotateY(-30deg) translateX(60px)" }, { opacity: 1, transform: "perspective(1400px) rotateY(0deg) translateX(0px)" }], ci0 + 0.35, 0.7, { stagger: 0.12, ease: "out" });
    if (p.trendImg) kenBurns(p.trendImg, ci0, Eend - ci0, { from: 1.2, to: 1.05 });
    K.karaokeText(p.tx, s.color);
    // progress runs along the rail towards the next milestone
    const tl0 = p.tx.tLine.start;
    const nextX = i < N - 1 ? NODE[i + 1] : BEND + 560;
    head.to(tl0, Math.max(1, Eend - 1.7 - tl0), nextX, "linear");
    // host perches beside the label and becomes the section's icon
    const lr = p.labelRect;
    put(z0 + 0.12, 0.75, lr.x + lr.w + 74, lr.cy + 52, 0.6, "back");
    host.morph(tl0 - 0.1, K.KIND_SHAPE[s.kind]);
    host.react(tl0 + 0.15, v3React(s));
    host.wiggle(p.tx.paras[1] ? p.tx.paras[1].line.start : p.tx.tLine.end);
    host.morph(Eend - 1.55, "owl");
    K.playCues(s, p.tx, p.items, mapCur, Eend - 1.7, { fallbackT: ci0 + 0.8 });
    // punch lines: a sticker slaps onto the panel
    p.bt.punch.forEach((q, k) =>
      v3PlayStamp(q.stamp, q.line, v3NextStart(blk, q.line), { host, shake: p.el, rot: k % 2 ? 4 : -5, react: s.kind === "market" && s.visual.changePct < 0 ? "oops" : ["wow", "fire", "yay"][(i + k) % 3], burst: { x: PNW / 2, y: PNH / 2 } })
    );
    if (p.bt.impact) v3ShowCard(p.bt.impact, ci0 + 0.55, { from: "0 30px", sound: "pop" });
    if (p.bt.next) v3ShowCard(p.bt.next, p.bt.next.line.start - 0.3, { from: "-80px 0" });
    if (s.kind === "twist") v3Twist(p.el, s, p.tx, p.bt, { host, shake: p.el, burst: { x: PNW - 360, y: 300 } });
    // back to the timeline
    const cl = Eend - 1.5;
    const br = p.backRect;
    curTo(cl, 0.55, br.x + br.w * 0.4, br.cy + 4);
    cur.click(cl + 0.62);
    anim(p.back, [{ scale: 1 }, { scale: 0.93 }, { scale: 1 }], cl + 0.57, 0.3, { ease: "inOut" });
    const co = cl + 0.7;
    anim([p.tx.title, p.tx.body, p.vis, p.numEl, p.label, p.back], [{ opacity: 1 }, { opacity: 0 }], co, 0.22, { fill: "forwards" });
    anim(p.el, [{ clipPath: "inset(0px 0px 0px 0px round 30px)", opacity: 1 }, { clipPath: ins(c.rect), opacity: 1, offset: 0.8 }, { clipPath: ins(c.rect), opacity: 0 }], co, 0.8, { ease: "inOut", fill: "forwards" });
    set(p.el, { visibility: "hidden" }, co + 0.82);
    boardView(co, 1.1);
    cue(co, "whoosh", 0.6);
    set([ui, hud], { visibility: "visible" }, co + 0.95);
    anim(ui, [{ opacity: 0 }, { opacity: 1 }], co + 0.95, 0.4, { fill: "forwards" });
    anim(hud, [{ opacity: 0 }, { opacity: 1 }], co + 0.95, 0.4, { fill: "forwards" });
    cards.forEach((o, j) => j !== i && anim(o.card, [{ opacity: 0.12 }, { opacity: 1 }], co + 0.3, 0.5, { fill: "forwards" }));
    const ni = Math.min(i + 1, N - 1);
    put(co + 0.1, 0.9, NODE[ni], spot(ni), BRS, "inOut");
    anim(nd.pulse, [{ opacity: 1 }, { opacity: 0 }], co + 0.4, 0.3, { fill: "forwards" });
    anim(nd.fillN, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], co + 0.7, 0.45, { ease: "spring" });
    anim(nd.num, [{ color: s.color }, { color: "#ffffff" }], co + 0.7, 0.3);
    anim(nd.ok, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], co + 0.85, 0.4, { ease: "spring" });
    anim(c.done, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], co + 0.9, 0.4, { ease: "spring" });
    anim(mmNodes[i], [{ scale: 1 }, { scale: 1.6 }, { scale: 1 }], co + 0.8, 0.5, { ease: "inOut" });
    anim(mmNodes[i], [{ background: "#ffffff" }, { background: s.color }], co + 0.8, 0.3);
    cue(co + 0.85, "tick", 0.7);
  });
  lineWins.forEach((f) => f());

  /* ---------- recap: three flags at the end of the rail ---------- */
  const rc = T("recap");
  const r0 = rc.start;
  // 0.66 (was 1): the three flags fit left of the picture dock
  cam.to(r0, 1.8, 0.66, REC_X, RY - 400);
  VX.to(r0, 1.8, VXL);
  const ouBlk = T("outro");
  dockWins.push({ t0: r0 + 1.0, t1: cmt ? ouBlk.start : total, y: DOCK.y, pool: [...B.takeaways.flatMap((l) => K.lineSlots(l.id)), ...ouBlk.lines.flatMap((l) => K.lineSlots(l.id))] });
  if (cmt) VX.to(ouBlk.start, 1.8, 960);
  cue(r0, "whoosh", 0.9);
  anim(hud, [{ opacity: 1 }, { opacity: 0 }], r0, 0.4, { fill: "forwards" });
  set(hud, { visibility: "hidden" }, r0 + 0.4);
  head.to(r0, 1.5, POLE[0] - 40, "inOut");
  onRail(r0, 1.4, POLE[0] - 120, 0.75);
  anim(recKick, [{ opacity: 0 }, { opacity: 1 }], r0 + 1.0, 0.4);
  anim(recTitle, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], r0 + 1.1, 0.6);
  flags.forEach((f, k) => {
    const a = r0 + 0.9 + k * 0.22;
    anim(f.pole, [{ scale: "1 0" }, { scale: "1 1" }], a, 0.6, { ease: "out" });
    anim(f.fl, [{ opacity: 0, translate: "0 380px", scale: "1 0.2" }, { opacity: 1, translate: "0 0", scale: "1 1" }], a + 0.4, 0.9, { ease: "springSoft" });
    cue(a + 0.45, "rise", 0.4);
    loop(f.wave, [{ skew: "0deg 0deg" }, { skew: "0deg -1.2deg" }, { skew: "0deg 0.6deg" }, { skew: "0deg 0deg" }], a + 1.3, 3.2 + k * 0.4);
    K.karaoke(f.spans, f.boxes, f.mk, f.line, { color: "var(--accent-ink)" });
    const ls = f.line.start;
    anim(f.fl, [{ scale: "1 1" }, { scale: "1.03 1.03" }, { scale: "1 1" }], ls - 0.1, 0.7, { ease: "inOut" });
    anim(f.knob, [{ background: "#d8d4cc" }, { background: ACC }], ls - 0.1, 0.3);
    const fx = f.px + 270;
    head.to(ls - 0.3, 0.9, f.px + 4, "inOut");
    onRail(ls - 0.4, 1.0, fx, 0.75);
    host.hop(ls + 0.6);
    curTo(ls - 0.5, 0.6, f.px + 470, RY - 300);
  });
  host.morph(r0 + 1.0, "check").morph(rc.end - 0.8, "owl");

  /* ---------- outro: the end of the rail ---------- */
  const ou = T("outro");
  const o0 = ou.start;
  cam.to(o0, 1.8, 1, END, RY - 220);
  if (endImgC) {
    anim(endImgC, [{ opacity: 0, transform: "perspective(1600px) rotateX(-80deg)" }, { opacity: 1, transform: "perspective(1600px) rotateX(0deg)" }], o0 + 1.7, 0.9, { ease: "springSoft" });
    anim(endStem, [{ scale: "1 0" }, { scale: "1 1" }], o0 + 1.5, 0.4);
    kenBurns(endImg, o0, total - o0 + 1, { from: 1.2, to: 1.04 });
  }
  cue(o0, "whoosh", 0.8);
  head.to(o0 + 0.1, 1.7, END, "inOut");
  onRail(o0 + 0.1, 1.7, END - 220, 1.0);
  anim(endNode, [{ scale: 0, opacity: 0 }, { scale: 1, opacity: 1 }], o0 + 1.5, 0.6, { ease: "spring" });
  anim(endRing, [{ opacity: 0 }, { opacity: 1 }], o0 + 1.6, 0.3);
  loop(endRing, [{ scale: 0.8 }, { scale: 1.8 }], o0 + 1.6, 1.6, { ease: "out" });
  cue(o0 + 1.55, "pop", 0.7);
  anim(endBrand, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], o0 + 1.0, 0.6);
  caps(ou, null);
  if (cmt) {
    v3PlayComment(cmt, ou.lines[ou.lines.length - 1].start - 0.45, { host });
    cur.to(ouL0.end - 0.75, 0.6, cmtLike.left + cmtLike.width / 2, cmtLike.top + cmtLike.height / 2 + 4).click(ouL0.end - 0.1, "pop");
  }
  const last = ou.lines[ou.lines.length - 1];
  const si = last.tokens.findIndex((t) => /subscri|सब्सक्राइब/i.test(t.w));
  const subT = si >= 0 ? last.tokens[si].e : last.end;
  anim([...subW.children], [{ opacity: 0, scale: 0.6, translate: "0 30px" }, { opacity: 1, scale: 1, translate: "0 0" }], Math.min(last.start - 0.2, o0 + 1.4), 0.6, { ease: "spring" });
  set(subOn, { visibility: "hidden" }, 0);
  const sp = cam.map(subT, subRect.cx + 70, subRect.cy + 10);
  cur.to(subT - 0.65, 0.7, sp.x, sp.y).click(subT + 0.1);
  anim(subBtn, [{ opacity: 1 }, { opacity: 0 }], subT + 0.15, 0.2, { fill: "forwards" });
  set(subOn, { visibility: "visible" }, subT + 0.15);
  anim(subOn, [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], subT + 0.15, 0.35, { ease: "spring", fill: "forwards" });
  cue(subT + 0.2, "chime", 0.8);
  host.morph(subT + 0.2, "check").hop(subT + 0.3).morph(subT + 1.4, "owl");
  anim(endLine, [{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], subT + 0.6, 0.6);
  anim([camEl, ui, capEl, cur.el], [{ opacity: 1 }, { opacity: 0 }], total - 0.9, 0.9, { ease: "linear", fill: "forwards" });

  /* ---------- picture dock: planned shots, one picture every 5–7 s ---------- */
  const shots = K.planShots(dockWins);
  K.slideshow(dock, shots);
  set(dock, { visibility: "hidden", opacity: 0 }, 0);
  dockWins.forEach((w, k) => {
    set(dock, { translate: `0 ${w.y}px` }, k ? Math.max(dockWins[k - 1].t1 + 0.45, w.t0 - 0.4) : 0);
    set(dock, { visibility: "visible" }, w.t0);
    anim(dock, [{ opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1 }], w.t0, 0.4, { ease: "out" });
    if (w.t1 < total - 0.05) {
      anim(dock, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.96 }], w.t1, 0.3, { fill: "forwards" });
      set(dock, { visibility: "hidden" }, w.t1 + 0.32);
    }
  });
  anim(dock, [{ opacity: 1 }, { opacity: 0 }], total - 0.9, 0.9, { ease: "linear", fill: "forwards" });

  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
