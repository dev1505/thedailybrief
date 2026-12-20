/* Newsroom template: station ident, monitor wall, rundown + preview monitor, full-bleed segments, stingers. */
(async function () {
  const { anim, set, loop, hook, cue, clamp, easeOut, easeInOut, prog } = E;
  const { B, T, LINES, total, IMG, h, esc, icon, mono, soft, tr, tokens, image, kenBurns } = K;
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
      const ks = K.letters(k, tr("Plot twist"));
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
  const stage = K.$("#stage");
  const slotFor = { story: "story", trends: "trends", market: "market", drivers: "driver-0", watch: "topic" };

  // background image wall (very dim, slow drift)
  const wall = h("div", "wall", stage);
  const wallSlots = Object.keys(IMG);
  for (let i = 0; i < 24 && wallSlots.length; i++) image(wallSlots[i % wallSlots.length], wall, "", { credit: false });
  loop(wall, [{ translate: "0 0" }, { translate: "-120px -60px" }, { translate: "0 0" }], 0, 40);
  const camEl = h("div", "cam", stage);

  /* ---------- ident ---------- */
  const ident = h("div", "ident", camEl);
  const bars = h("div", "bars", ident);
  const barEls = [300, 470, 640, 810].map((y, i) => {
    const b = h("i", "", bars);
    b.style.top = y + "px";
    b.style.opacity = [1, 0.6, 0.35, 0.8][i];
    return b;
  });
  const idName = h("div", "idname", ident);
  const idChars = K.letters(idName, B.channel);
  const idSub = h("div", "idsub", ident, esc(B.date));
  const air = h("div", "airframe", camEl);
  const ringText = `${B.channel.toUpperCase()} • ${tr("On air").toUpperCase()} • ${B.topic.toUpperCase()} • `;
  air.innerHTML = `<svg viewBox="0 0 520 520"><defs><path id="ap" d="M260,260 m-230,0 a230,230 0 1,1 460,0 a230,230 0 1,1 -460,0"/></defs>
    <circle cx="260" cy="260" r="200" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="2"/>
    <circle class="arc" cx="260" cy="260" r="200" fill="none" stroke="var(--accent)" stroke-width="4" stroke-linecap="round" stroke-dasharray="1257" stroke-dashoffset="1257" transform="rotate(-90 260 260)"/>
    <g class="rt" style="transform-origin:260px 260px"><text><textPath href="#ap">${esc(ringText.repeat(2))}</textPath></text></g></svg>`;

  /* ---------- search the wire ---------- */
  const wire = h("div", "wire", camEl);
  h("div", "lab", wire, esc(tr("Search the wire")));
  wire.insertAdjacentHTML("beforeend", icon("search"));
  const wq = h("div", "q", wire);
  const wqText = h("span", "", wq);
  const wqCaret = h("span", "caret", wq);
  const wGo = h("div", "go", wire, `${esc(tr("Go live"))} ▸`);

  /* ---------- monitor wall ---------- */
  const feedLbl = h("div", "feedlbl", camEl, esc(tr("Gathering feeds")));
  const mwall = h("div", "mwall", camEl);
  const feedItems = B.prepFeed.slice(0, 8);
  const mons = [];
  for (let i = 0; i < 9; i++) {
    if (i === 4) {
      const c = h("div", "mon center", mwall);
      const inner = h("div", "", c);
      const big = h("div", "big", inner, "0");
      h("div", "sm", inner, esc(tr("Feeds")));
      const bar = h("div", "bar", c);
      mons.push({ el: c, big, bar, center: true });
      continue;
    }
    const f = feedItems[i > 4 ? i - 1 : i];
    const c = h("div", "mon", mwall);
    if (f) {
      const src = h("div", "src", c);
      mono(f.source, src);
      h("div", "", src, `${esc(f.source)} <span>· ${esc(f.ago)}</span>`);
      h("b", "", c, esc(f.title));
    }
    mons.push({ el: c, glow: h("div", "glow", c) });
  }

  /* ---------- rundown + monitor ---------- */
  const board = h("div", "", camEl);
  board.style.cssText = "position:absolute;inset:0";
  const rundown = h("div", "rundown", board);
  h("div", "rd-h", rundown, `<span>${esc(tr("Rundown"))}</span><span>${esc(B.dateShort)}</span>`);
  const fmtDur = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
  const RH = Math.min(118, Math.floor((640 - (B.sections.length - 1) * 10) / B.sections.length));
  if (RH < 100) rundown.classList.add("compact");
  const rows = B.sections.map((s, i) => {
    const blk = T(`sec-${i}`);
    const r = h("div", "rd", rundown);
    r.style.height = RH + "px";
    r.style.setProperty("--c", s.color);
    const sel = h("div", "sel", r);
    h("div", "num", r, String(i + 1).padStart(2, "0"));
    h("div", "lab", r, esc(s.label));
    K.clampLines(h("b", "", r, esc(s.kind === "twist" ? tr("One twist most people missed.") : s.summary)), RH < 100 ? 1 : 2);
    h("div", "dur", r, fmtDur(blk.end - blk.start));
    const ok = h("div", "ok", r, `✓ ${esc(tr("Done"))}`);
    return { r, sel, ok };
  });
  const monitor = h("div", "monitor", board);
  h("div", "live", monitor, esc(tr("LIVE")));
  const screens = B.sections.map((s) => {
    const scr = h("div", "scr", monitor);
    scr.style.setProperty("--c", s.color);
    const im = image(slotFor[s.kind], scr, "");
    if (!im) h("div", "noimg", scr).style.cssText = `position:absolute;inset:0;background:radial-gradient(circle at 30% 30%, ${soft(s.color, 0.45)}, #0f1524 70%)`;
    h("div", "shade", scr);
    const tx = h("div", "tx", scr, `<span class="lab">${esc(s.label)}</span><b>${esc(s.title.text.replace(/\*\*/g, ""))}</b>`);
    return { scr, im, tx };
  });

  /* ---------- segments ---------- */
  const segs = B.sections.map((s, i) => {
    const seg = h("div", "seg", camEl);
    seg.style.setProperty("--c", s.color);
    seg.style.setProperty("--cs", soft(s.color, 0.16));
    const side = h("div", "imgside", seg);
    const im = image(slotFor[s.kind], side, "");
    if (!im) h("div", "noimg", side);
    h("div", "shade", side);
    const progEl = h("div", "prog", seg);
    const progFill = h("i", "", progEl);
    const tag = h("div", "segtag", seg, `<span class="lab">${esc(s.label)}</span><span class="cnt">${esc(tr("Segment"))} ${i + 1}/${B.sections.length}</span>`);
    K.particles(seg, { n: 14, colors: [s.color, "#ffffff"], min: 4, max: 10, drift: 200, rise: 220, period: 7, seed: "nrs" + i, cls: "seg-amb" });
    const sp = V3.split(s);
    const tx = K.sectionText(seg, sp.s2);
    V3.impact(tx);
    const vis = h("div", "d-vis", seg);
    vis.classList.add("k-" + s.kind);
    const items = K.buildVisual(sp.s2, vis, { heroSlot: null, driverThumbs: true });
    const next = h("div", "next", seg, `${esc(tr("Rundown"))} ${icon("right")}`);
    const stamps = sp.punches.map((l) => V3.stamp(seg, l));
    const nextC = sp.next ? V3.nextChip(seg, sp.next) : null;
    const tw = sp.tw ? V3.twist(camEl, stage, sp.tw, 0) : null;
    return { s, sp, seg, im, progFill, tag, tx, vis, items, next, stamps, nextC, tw };
  });

  /* ---------- recap ---------- */
  const recap = h("div", "recap", camEl);
  const rcTitle = h("div", "rc-title", recap, `${esc(tr("Headlines"))}<span>.</span>`);
  const rcRows = B.takeaways.map((l, k) => {
    const r = h("div", "rc-row", recap);
    r.style.top = `${320 + k * 180}px`;
    h("div", "n", r, String(k + 1));
    const tx = h("div", "tx", r);
    const line = LINES[l.id];
    return { r, tx, line, spans: tokens(tx, line), mk: h("div", "mark", tx) };
  });

  /* ---------- host, outro, chrome ---------- */
  const host = K.mascot(camEl, { size: 220 });
  const sub = h("div", "subbtn", camEl);
  const subBtn = h("div", "btn", sub, `${icon("bell")}${esc(tr("Subscribe"))}`);
  const subOn = h("div", "btn on", sub, `${icon("check")}${esc(tr("Subscribed"))}`);
  const endl = h("div", "endl", camEl, `${esc(tr("New brief every weekday"))} · ${esc(B.channel)}`);
  const qL0 = (T("outro").lines || []).find((l) => l.id === "outro-0");
  const cmt = qL0 ? V3.comment(camEl, qL0) : null;
  const cur = K.cursor(camEl, { fill: "#fff", stroke: "#070910" });

  const bug = h("div", "bug", stage, `<div class="logo">${esc(B.channel)}</div><div class="onair"><i></i>${esc(tr("LIVE"))}</div>`);
  h("div", "clock", bug, esc(B.dateShort));
  const chip = h("div", "topic-chip", stage, `${esc(B.topic)}`);
  const crawl = h("div", "crawl", stage);
  h("div", "lbl", crawl, esc(tr("Top stories")));
  const trk = h("div", "trk", crawl);
  B.prepFeed.slice(0, 10).forEach((f) => h("span", "", trk, `<b>${esc(f.source)}</b>${esc(f.title)}`));
  const tkr = h("div", "tkr", crawl);
  K.tickerItems(tkr);
  [...tkr.querySelectorAll(".tk-topic")].forEach((e) => e.remove());
  const l3 = h("div", "l3", stage);
  h("div", "name", l3, `${esc(B.host)} · ${esc(tr("Host"))}`);
  const l3box = h("div", "box", l3);
  const stinger = h("div", "stinger", stage);
  h("div", "vign", stage);
  h("div", "scan", stage);
  const fade = h("div", "fade", stage);
  K.coldOpen(stage);

  /* ================= measure ================= */
  await K.ready();
  K.setRoot(camEl);
  const wireRect = K.rectOf(wire);
  // the typed prompt keeps one size that fits the whole prompt before the button
  wqText.textContent = B.prompt;
  K.fit(wq, { min: 24, max: 46, maxH: 64 });
  wqText.textContent = "";
  const rowRects = rows.map((r) => K.rectOf(r.r));
  segs.forEach((sg) => {
    const it = sg.items;
    if (it.photo && it.photo.img) {
      const sz = V3.fitAR(it.photo.img.ar, 640, 340);
      Object.assign(it.photo.el.style, { width: sz.w + "px", height: sz.h + "px", alignSelf: "center" });
    }
    if (it.twist && it.twist.img) {
      const sz = V3.fitAR(it.twist.img.ar, 580, 260);
      Object.assign(it.twist.img.el.style, { width: sz.w + "px", height: sz.h + "px" });
    }
    Object.keys(it).forEach((k) => {
      if (k.startsWith("pic-") && it[k].img) it[k].img.el.style.width = Math.round(clamp(130 * it[k].img.ar, 92, 220)) + "px";
    });
    if (sg.nextC) K.fit(sg.nextC.tx, { min: 18, max: 28, maxH: 40 });
    K.fitSection(sg.tx, { titleMin: 40, titleMax: 70, titleMaxH: 230, bodyMin: 21, bodyMax: sg.s.kind === "twist" ? 48 : 36, bottom: 790 });
    for (const key of ["volume", "income", "range", "why"]) {
      if (sg.vis.scrollHeight <= 800) break;
      if (sg.items[key]) (sg.items[key].el.remove(), delete sg.items[key]);
    }
    K.measureText(sg.tx);
    Object.values(sg.items).forEach((it) => (it.rect = K.rectOf(it.el)));
    sg.nextRect = K.rectOf(sg.next);
    sg.stampRects = sg.stamps.map((p) => K.rectOf(p.st));
    if (it.twist) sg.twistRect = K.rectOf(it.twist.el);
  });
  rcRows.forEach((r) => (r.boxes = K.wordBoxes(r.spans)));
  const subRect = K.rectOf(sub);

  /* ================= schedule ================= */
  const cam = K.camera(camEl);
  set(fade, { opacity: 0 }, 0);
  // chrome appears after the ident
  const views = [wire, feedLbl, mwall, board, recap, air, ...segs.map((s) => s.seg)];
  views.forEach((v) => set(v, { opacity: 0, visibility: "hidden" }, 0));
  [sub, endl].forEach((v) => set(v, { opacity: 0 }, 0));
  set(l3, { opacity: 0 }, 0);
  [bug, chip, crawl].forEach((v) => set(v, { opacity: 0 }, 0));
  const show = (v, t, d = 0.4) => (set(v, { visibility: "visible" }, t), anim(v, [{ opacity: 0 }, { opacity: 1 }], t, d));
  const hide = (v, t, d = 0.35) => (anim(v, [{ opacity: 1 }, { opacity: 0 }], t, d, { fill: "forwards" }), set(v, { visibility: "hidden" }, t + d));

  // stinger: three skewed bars sweep across; returns the time the screen is fully covered
  function sting(t, color) {
    const cols = [color, "#ffffff", "#0f1524"];
    cols.forEach((c, k) => {
      const b = h("i", "", stinger);
      b.style.background = c;
      b.style.left = `${-1100 - k * 140}px`;
      anim(b, [{ translate: "0 0" }, { translate: "3600px 0" }], t + k * 0.07, 0.8, { ease: "inOut", fill: "forwards" });
      set(b, { opacity: 0 }, 0);
      set(b, { opacity: 1 }, t + k * 0.07);
    });
    cue(t, "whoosh", 0.9);
    return t + 0.42;
  }

  /* ---------- ident ---------- */
  const b0 = T("boot").start;
  barEls.forEach((b, k) => {
    anim(b, [{ scale: "0 1" }, { scale: "1 1" }], b0 + k * 0.08, 0.45, { ease: "out" });
    anim(b, [{ translate: "0 0" }, { translate: "110% 0" }], b0 + 0.9 + k * 0.06, 0.5, { ease: "in", fill: "forwards" });
  });
  anim(idChars, [{ opacity: 0, translate: "0 80px", filter: "blur(8px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], b0 + 0.5, 0.5, { stagger: 0.035 });
  anim(idSub, [{ opacity: 0, letterSpacing: "20px" }, { opacity: 1, letterSpacing: "6px" }], b0 + 1.1, 0.7);
  cue(b0 + 0.05, "boom", 0.7);

  /* ---------- intro ---------- */
  const it0 = T("intro");
  const i0 = it0.start;
  anim([idName, idSub], [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -120px" }], i0, 0.5, { ease: "in", fill: "forwards" });
  show(air, i0 + 0.1, 0.5);
  anim(K.$(".arc", air), [{ strokeDashoffset: 1257 }, { strokeDashoffset: 0 }], i0 + 0.1, 1.4, { ease: "inOut" });
  loop(K.$(".rt", air), [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 24, { ease: "linear" });
  host.place(0, 0.001, 960, 470, 1);
  host.assemble(i0 + 0.3);
  [bug, chip].forEach((v, k) => anim(v, [{ opacity: 0, translate: "0 -20px" }, { opacity: 1, translate: "0 0" }], i0 + 0.4 + k * 0.1, 0.5));
  anim(crawl, [{ opacity: 0, translate: "0 62px" }, { opacity: 1, translate: "0 0" }], i0 + 0.6, 0.6);
  K.marquee(trk, 90);
  anim(l3, [{ opacity: 0, translate: "-40px 0" }, { opacity: 1, translate: "0 0" }], i0 + 0.8, 0.5, { fill: "forwards" });
  const capBlocks = ["intro", "workspace", "prep", "board"];
  capBlocks.forEach((id, k) => K.captions(l3box, T(id), k < capBlocks.length - 1 ? T(capBlocks[k + 1]).start + 0.2 : T("sec-0").start + 0.6, "ln", { dimOpacity: 0.35 }));
  const il = it0.lines;
  if (il[1]) host.morph(il[1].start + 0.6, "news").morph(il[1].start + 1.5, "chart").morph(il[1].start + 2.4, "search");
  if (il[2]) host.morph(il[2].start - 0.2, "owl").hop(il[2].start + 0.4);

  /* ---------- search the wire ---------- */
  const ws = T("workspace");
  hide(air, ws.start, 0.4);
  host.place(ws.start + 0.1, 0.9, 530, 80, 82 / 220);
  show(wire, ws.start + 0.4, 0.5);
  anim(wire, [{ scale: 0.9 }, { scale: 1 }], ws.start + 0.4, 0.6, { ease: "spring" });
  const typing = ws.typing;
  const tEnd = typing[typing.length - 1];
  typing.forEach((tt) => cue(tt, "key", 0.8));
  cam.to(typing[0] - 0.6, 0.9, 1.22, wireRect.cx, wireRect.cy);
  hook((t) => {
    let k = 0;
    while (k < typing.length && typing[k] <= t) k++;
    wqText.textContent = B.prompt.slice(0, k);
    wqCaret.style.opacity = t <= tEnd + 0.4 || Math.floor(t * 2.2) % 2 === 0 ? 1 : 0;
  });
  host.morph(typing[0], "search");
  host.place(typing[0] - 0.6, 0.9, wireRect.x + wireRect.w - 120, wireRect.y - 110, 120 / 220, "springSoft");
  host.place(tEnd + 0.6, 0.8, 530, 80, 82 / 220);
  anim(wGo, [{ scale: 1 }, { scale: 0.92 }, { scale: 1 }], tEnd + 0.4, 0.3);
  cue(tEnd + 0.45, "enter");
  cam.to(tEnd + 0.6, 0.8, 1, 960, 540);

  /* ---------- monitor wall ---------- */
  const pr = T("prep");
  const p0 = pr.start;
  hide(wire, p0, 0.35);
  show(feedLbl, p0 + 0.2);
  show(mwall, p0 + 0.1, 0.2);
  const work0 = p0 + 0.5;
  const work1 = pr.end - 1.2;
  mons.forEach((m, i) => {
    const tt = m.center ? p0 + 0.2 : work0 + (i < 4 ? i : i - 1) * ((work1 - work0) / 8);
    anim(m.el, [{ opacity: 0, rotate: "x 90deg" }, { opacity: 1, rotate: "x 0deg" }], tt, 0.5, { ease: "out" });
    if (!m.center) {
      cue(tt, "blip", 0.5);
      anim(m.glow, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0.0 }], tt + 0.2, 1.0);
    }
  });
  const cen = mons[4];
  hook((t) => (cen.big.textContent = Math.round(easeOut(prog(t, work0, work1)) * B.stats.headlines)));
  anim(cen.bar, [{ scale: "0 1" }, { scale: "1 1" }], work0, work1 - work0, { ease: "inOut" });
  cue(work1, "chime", 0.8);
  cam.to(p0 + 0.3, pr.end - p0, 1.04, 960, 560);
  host.morph(work0, "news").morph(work0 + (work1 - work0) * 0.4, "search").morph(work0 + (work1 - work0) * 0.7, "chart").morph(work1, "check").morph(pr.end - 0.2, "owl");

  /* ---------- rundown ---------- */
  const bd = T("board");
  const bb = bd.start;
  hide(mwall, bb, 0.35);
  hide(feedLbl, bb, 0.3);
  cam.to(bb, 0.6, 1, 960, 540);
  show(board, bb + 0.25, 0.3);
  anim(rows.map((r) => r.r), [{ opacity: 0, translate: "-60px 0" }, { opacity: 1, translate: "0 0" }], bb + 0.35, 0.5, { stagger: 0.1 });
  anim(monitor, [{ opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1 }], bb + 0.4, 0.6);
  screens.forEach((sc, k) => {
    set(sc.scr, { opacity: 0 }, 0);
    if (sc.im) kenBurns(sc.im, bb, total - bb, { from: 1.18, to: 1.02 });
  });
  set(screens[0].scr, { opacity: 1 }, bb + 0.4);
  let shown = 0;
  const switchTo = (k, t) => {
    if (k === shown) return;
    anim(screens[shown].scr, [{ opacity: 1 }, { opacity: 0 }], t, 0.35, { fill: "forwards" });
    anim(screens[k].scr, [{ opacity: 0, scale: 1.05 }, { opacity: 1, scale: 1 }], t, 0.45, { fill: "forwards" });
    anim(screens[k].tx, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], t + 0.1, 0.4);
    cue(t, "blip", 0.4);
    shown = k;
  };
  cur.to(bb + 0.8, 0.01, 1700, 980).show(bb + 0.8);
  const L1 = bd.lines[0];
  (L1.marks || []).forEach((mk) => {
    const k = B.sections.findIndex((s) => s.id === mk.key);
    if (k < 0) return;
    const t = (L1.tokens[mk.at] || L1.tokens[0]).s;
    cur.to(t - 0.5, 0.55, rowRects[k].x + rowRects[k].w * 0.7, rowRects[k].cy);
    anim(rows[k].sel, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], t - 0.05, 1.2);
    switchTo(k, t);
  });

  /* ---------- segments ---------- */
  B.sections.forEach((s, i) => {
    const blk = T(`sec-${i}`);
    const S = blk.start;
    const Eend = blk.end;
    const sg = segs[i];
    const rr = rowRects[i];
    cur.to(S, 0.8, rr.x + rr.w * 0.55, rr.cy).click(S + 0.95);
    anim(rows[i].sel, [{ opacity: 0 }, { opacity: 1 }], S + 0.6, 0.3);
    switchTo(i, S + 0.3);
    const cover = sting(S + 1.05, s.color);
    set(board, { visibility: "hidden" }, cover);
    set(sg.seg, { visibility: "visible", opacity: 1 }, cover);
    anim(rows[i].sel, [{ opacity: 1 }, { opacity: 0 }], cover, 0.01, { fill: "forwards" });
    if (i === 0) anim(l3, [{ opacity: 1 }, { opacity: 0 }], cover, 0.2, { fill: "forwards" });
    if (sg.im) kenBurns(sg.im, cover, Eend - cover + 0.5, { from: 1.22, to: 1.04 });
    const c0 = cover + 0.3;
    anim(sg.tag, [{ opacity: 0, translate: "-30px 0" }, { opacity: 1, translate: "0 0" }], c0, 0.4);
    anim(sg.tx.titleSpans, [{ opacity: 0, translate: "0 40px", filter: "blur(6px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], c0 + 0.1, 0.45, { stagger: 0.035 });
    sg.tx.paras.forEach((p, k) => anim(p.p, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], c0 + 0.4 + k * 0.08, 0.45));
    anim([...sg.vis.children], [{ opacity: 0, translate: "60px 0" }, { opacity: 1, translate: "0 0" }], c0 + 0.3, 0.55, { stagger: 0.1 });
    anim(sg.next, [{ opacity: 0 }, { opacity: 1 }], c0 + 0.8, 0.4);
    anim(sg.progFill, [{ scale: "0 1" }, { scale: "1 1" }], sg.tx.tLine.start, Eend - 1.6 - sg.tx.tLine.start, { ease: "linear" });
    K.karaokeText(sg.tx, "#ffffff");
    host.place(c0, 0.8, 160, 890, 140 / 220, "springSoft").morph(sg.tx.tLine.start, K.KIND_SHAPE[s.kind]).morph(Eend - 1.6, "owl");
    if (s.kind !== "twist") host.react(c0 + 0.85, K.KIND_REACT[s.kind] || "wow");
    const allLines = s.lines.map((l) => LINES[l.id]).filter(Boolean);
    sg.stamps.forEach((p, k) => {
      const nx = allLines.find((l) => l.start > p.line.start + 0.05);
      const r = sg.stampRects[k];
      V3.playStamp(p, nx ? nx.start : Eend - 1.6, { host, react: V3.reactFor(p.line, k), burst: { parent: camEl, x: r.cx, y: r.cy }, shake: sg.seg, rot: k % 2 ? 4 : -5 });
    });
    if (sg.nextC) V3.playNext(sg.nextC);
    if (sg.tw) sg.tw.play({ tStart: sg.tx.tLine.end + 0.05, host, shake: sg.seg, burst: sg.twistRect ? { parent: camEl, x: sg.twistRect.cx, y: sg.twistRect.cy } : null });
    K.playCues(s, sg.tx, sg.items, cur, Eend - 1.7, {
      fallbackT: c0 + 0.6,
      onCue: (key, it, ls) => {
        if (!key.startsWith("stat-")) return;
        const tone = (it.el.className.match(/\b(up|down|flat)\b/) || [])[1];
        if (tone === "up") K.burst(camEl, it.rect.cx, it.rect.cy, ls + 0.9, { n: 16, dist: 180, sound: false, z: 96 });
        if (key === "stat-0" || tone === "down") host.react(ls + 0.6, tone === "down" ? "oops" : "money", { hold: 1 });
      },
    });
    const nt = cur.press(Eend - 1.5, sg.nextRect, 0.4, 0.5, 0.55);
    const back = sting(nt + 0.05, s.color);
    set(sg.seg, { visibility: "hidden" }, back);
    set(board, { visibility: "visible" }, back);
    anim(rows[i].ok, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], back + 0.2, 0.4, { ease: "spring" });
    host.place(back, 0.5, 530, 80, 82 / 220);
  });

  /* ---------- headlines recap ---------- */
  const rc = T("recap");
  const r0 = rc.start;
  hide(board, r0, 0.3);
  show(recap, r0 + 0.2, 0.3);
  anim(rcTitle, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], r0 + 0.3, 0.5);
  rcRows.forEach((r, k) => {
    anim(r.r, [{ opacity: 0, translate: "-200px 0" }, { opacity: 1, translate: "0 0" }], r0 + 0.6 + k * 0.15, 0.55);
    K.karaoke(r.spans, r.boxes, r.mk, r.line, { color: "var(--accent)", dim: "#59606f", ink: "#ffffff" });
    cur.to(r.line.start - 0.4, 0.6, 1700, 320 + k * 180 + 75);
    cue(r.line.start - 0.1, "tick", 0.5);
  });
  host.place(r0 + 0.3, 0.8, 1720, 190, 120 / 220, "springSoft").morph(r0 + 0.9, "check").morph(rc.end - 0.5, "owl");

  /* ---------- outro ---------- */
  const ou = T("outro");
  const o0 = ou.start;
  hide(recap, o0, 0.4);
  show(air, o0 + 0.3, 0.5);
  host.place(o0 + 0.2, 1.0, 960, 430, 1);
  const qLine = ou.lines.find((l) => l.id === "outro-0");
  const restLines = ou.lines.filter((l) => l !== qLine);
  anim(l3, [{ opacity: 0 }, { opacity: 1 }], qLine && cmt && restLines.length ? restLines[0].start - 0.4 : o0 + 0.3, 0.4, { fill: "forwards" });
  if (qLine && cmt) {
    const back = restLines.length ? restLines[0].start - 0.5 : qLine.end + 0.5;
    host.react(qLine.start + 0.2, "love", { hold: 1.4 });
    V3.playComment(cmt, back);
  }
  K.captions(l3box, { lines: restLines }, null, "ln", { dimOpacity: 0.35 });
  const last = ou.lines[ou.lines.length - 1];
  const si = last.tokens.findIndex((t) => /subscri|सब्सक्राइब/i.test(t.w));
  const subT = si >= 0 ? last.tokens[si].e : last.end;
  anim(sub, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], last.start - 0.2, 0.5, { ease: "spring" });
  cur.to(subT - 0.6, 0.65, subRect.cx + 50, subRect.cy + 8).click(subT + 0.1);
  anim(subBtn, [{ opacity: 1 }, { opacity: 0 }], subT + 0.15, 0.2, { fill: "forwards" });
  anim(subOn, [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], subT + 0.15, 0.35, { ease: "spring" });
  cue(subT + 0.2, "chime", 0.8);
  host.morph(subT + 0.2, "check").hop(subT + 0.3).morph(subT + 1.3, "owl");
  anim(endl, [{ opacity: 0 }, { opacity: 1 }], subT + 0.6, 0.6);
  anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.9, 0.9, { ease: "linear", fill: "forwards" });
  void clamp;
  void easeInOut;

  V3.fixBursts();
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
