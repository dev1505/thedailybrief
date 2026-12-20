/* Terminal template: console boot, shell prompt, log stream + meters, tiling panes that maximise into sections. */
(async function () {
  const { anim, set, loop, hook, cue, easeOut, easeInOut, prog, clamp } = E;
  const { B, T, LINES, total, IMG, h, esc, icon, soft, tr, tokens, image, kenBurns } = K;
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
  h("div", "grid-bg", stage);
  const camEl = h("div", "cam", stage);
  const A = K.ACCENT;
  const mixHex = (hex, to, p) => {
    const a = parseInt(hex.slice(1), 16);
    const b = parseInt(to.slice(1), 16);
    return "#" + [16, 8, 0].map((s) => Math.round(((a >> s) & 255) * (1 - p) + ((b >> s) & 255) * p).toString(16).padStart(2, "0")).join("");
  };
  const mcol = { B: [A, mixHex(A, "#ffffff", 0.25)], X: [A, mixHex(A, "#ffffff", 0.25)], L: ["#1b2a22", "#22342a"], W: ["#e8ffe9", "#cdf5d6"], P: ["#050806", "#050806"], A: ["#e6c27a", "#d9b062"], H: ["#e6c27a", "#f0d39a"], K: ["#050806", "#0b110e"] };
  const slotFor = { story: "story", trends: "trends", market: "market", drivers: "driver-0", watch: "topic" };
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9\u0900-\u097F]+/g, "-").replace(/^-|-$/g, "");

  /* ---------- boot console ---------- */
  const consoleEl = h("div", "console", camEl);
  const bootLines = [
    `<span class="acc">${esc(B.channel)}</span> — terminal edition`,
    `[<span class="ok"> ok </span>] sources ............ ${B.stats.outlets}`,
    `[<span class="ok"> ok </span>] headlines .......... ${B.stats.headlines}`,
    `[<span class="ok"> ok </span>] topic .............. ${esc(B.topic)}`,
    `[<span class="ok"> ok </span>] host ............... ${esc(B.host)}`,
  ].map((l) => h("div", "", consoleEl, l));
  const bigname = h("div", "bigname glow", camEl);
  const bnChars = K.letters(bigname, B.channel);
  const bnBlk = h("span", "blk", bigname);

  /* ---------- host window ---------- */
  const hostWin = h("div", "win", camEl);
  hostWin.style.cssText = "left:660px;top:180px;width:600px;height:560px";
  h("div", "bar", hostWin, `<i></i><i></i><i></i><span class="t">${esc(B.host.toLowerCase())}@daily-brief:~</span>`);
  const out = h("div", "out", camEl);

  /* ---------- shell ---------- */
  const shell = h("div", "win", camEl);
  shell.style.cssText = "left:160px;top:330px;width:1600px;height:300px";
  h("div", "bar", shell, `<i></i><i></i><i></i><span class="t">~/brief — zsh</span>`);
  const shBody = h("div", "body", shell);
  const pr = h("div", "prompt", shBody);
  pr.innerHTML = `<span class="ps">~/brief $ </span><span class="cmd">brief --topic </span><span class="str">"</span><span class="str typed"></span><span class="str q2">"</span><span class="blk"></span>`;
  const typedEl = K.$(".typed", pr);
  const q2 = K.$(".q2", pr);
  const shBlk = K.$(".blk", pr);

  /* ---------- prep: logs + meters ---------- */
  const logWin = h("div", "win", camEl);
  logWin.style.cssText = "left:40px;top:40px;width:1120px;height:950px";
  h("div", "bar", logWin, `<i></i><i></i><i></i><span class="t">fetch.log — tail -f</span>`);
  const logBody = h("div", "body logs", logWin);
  const logLines = [];
  B.prepFeed.slice(0, 12).forEach((f) => logLines.push(`<span class="ltag">[fetch]</span> <span class="lsrc">${esc(f.source)}</span>  ${esc(f.title)}`));
  B.sections.forEach((s) => logLines.push(`<span class="ltag">[group]</span> ${esc(s.label)} → ${esc(s.summary)}`));
  B.searches.slice(0, 4).forEach((q) => logLines.push(`<span class="ltag">[search]</span> "${esc(q)}"`));
  const logEls = logLines.map((l) => h("div", "lg", logBody, l));
  const metWin = h("div", "win", camEl);
  metWin.style.cssText = "left:1190px;top:40px;width:690px;height:950px";
  h("div", "bar", metWin, `<i></i><i></i><i></i><span class="t">progress</span>`);
  const metBody = h("div", "body", metWin);
  const pctBig = h("div", "pct-big glow", metBody, "0%");
  const meters = h("div", "meters", metBody);
  const hasMarket = B.sections.some((s) => s.kind === "market");
  const MET = [
    [tr("headlines"), B.stats.headlines],
    [tr("stories"), B.sections.length],
    [tr("searches"), Math.max(1, B.searches.length)],
    ...(hasMarket ? [[tr("market"), 3]] : []),
    [tr("sections"), B.sections.length],
  ];
  const metEls = MET.map(() => h("div", "", meters));

  /* ---------- panes ---------- */
  const board = h("div", "", camEl);
  board.style.cssText = "position:absolute;inset:0";
  const n = B.sections.length;
  const PL = [
    [40, 40, 1100, 460],
    [1160, 40, 720, 460],
    [40, 520, 600, 470],
    [660, 520, 600, 470],
    [1280, 520, 600, 470],
  ];
  if (n === 4) PL.splice(2, 3, [40, 520, 900, 470], [980, 520, 900, 470]);
  const panes = B.sections.map((s, i) => {
    const [x, y, w, hh] = PL[i];
    const p = h("div", "pane", board);
    p.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${hh}px;--c:${s.color}`;
    h("div", "bar", p, `<b>${String(i + 1).padStart(2, "0")}</b> ${esc(slug(s.label))}.md`);
    const sel = h("div", "sel", p);
    const done = h("div", "done", p, "✓ done");
    const slot = slotFor[s.kind];
    let th = null;
    if (w > 900 && IMG[slot]) {
      const wrap = h("div", "thumb duo-wrap", p);
      th = image(slot, wrap, "duo", { credit: false });
      th.el.style.cssText = "position:absolute;inset:0";
    }
    const pb = h("div", "pb", p);
    if (th) pb.style.right = "44%";
    const head = h("div", "h", pb, esc(s.summary));
    h("div", "m", pb, esc(s.meta));
    return { p, sel, done, th, pb, head };
  });

  /* ---------- maximised windows ---------- */
  const maxes = B.sections.map((s, i) => {
    const m = h("div", "win max", camEl);
    m.style.setProperty("--c", s.color);
    m.style.setProperty("--cs", soft(s.color, 0.14));
    h("div", "bar", m, `<i></i><i></i><i></i><span class="t">${String(i + 1).padStart(2, "0")} ${esc(slug(s.label))}.md — ${esc(B.topic)}</span><span class="x">[x]</span>`);
    const body = h("div", "body", m);
    const tx = K.sectionText(body, s);
    const vis = h("div", "d-vis", body);
    const slot = s.kind === "story" ? "story" : null;
    const items = K.buildVisual(s, vis, { heroSlot: slot, chartW: 630, chartH: 170 });
    Object.values(items).forEach((it) => {
      if (it.img) {
        it.img.el.classList.add("duo-wrap");
        it.img.inner.classList.add("duo");
      }
    });
    const progEl = h("div", "prog", m);
    const progFill = h("i", "", progEl);
    return { s, m, body, tx, vis, items, progFill, x: K.$(".x", m) };
  });

  /* ---------- recap ---------- */
  const rcWin = h("div", "win", camEl);
  rcWin.style.cssText = "left:160px;top:120px;width:1600px;height:760px";
  h("div", "bar", rcWin, `<i></i><i></i><i></i><span class="t">~/brief — takeaways.txt</span>`);
  const rcBody = h("div", "body", rcWin);
  const rcCmd = h("div", "prompt", rcBody, `<span class="ps">~/brief $ </span><span class="cmd">cat takeaways.txt</span>`);
  const rcRows = B.takeaways.map((l, k) => {
    const r = h("div", "", rcBody);
    r.style.cssText = `position:absolute;left:26px;right:26px;top:${110 + k * 190}px;font:500 38px/1.4 var(--f-text);padding-left:110px`;
    h("div", "", r, String(k + 1).padStart(2, "0")).style.cssText = `position:absolute;left:0;top:0;color:${A};font-weight:800`;
    const tx = h("div", "tx", r);
    const line = LINES[l.id];
    return { r, tx, line, spans: tokens(tx, line), mk: h("div", "mark", tx) };
  });

  /* ---------- host, status, cursor ---------- */
  const host = K.mascot(camEl, { size: 300, colors: mcol });
  const sub = h("div", "subb", camEl);
  const subBtn = h("div", "btn", sub, `${icon("bell")}[ ${esc(tr("Subscribe"))} ]`);
  const subOn = h("div", "btn on", sub, `${icon("check")}${esc(tr("Subscribed"))}`);
  const endl = h("div", "endl", camEl, `${esc(tr("New brief every weekday"))} · ${esc(B.channel)}`);
  const cur = K.cursor(camEl, { fill: "#e8ffe9", stroke: "#050806" });
  const status = h("div", "status", stage);
  h("div", "sess", status, "[brief]");
  const wins = h("div", "wins", status);
  const WN = ["boot", "host", "search", "fetch", "board", ...B.sections.map((s) => ({ story: "story", trends: "trends", market: "market", drivers: "drivers", watch: "watch" })[s.kind] || "sec"), "recap"];
  const wnEls = WN.map((w, k) => {
    const e = h("div", "wn", wins);
    const on = h("div", "on", e);
    h("span", "", e, `${k}:${esc(w)}`);
    return { e, on, span: e.lastChild };
  });
  const rt = h("div", "rt", status);
  K.tickerItems(rt);
  [...rt.querySelectorAll(".tk-topic")].forEach((e) => e.remove());
  rt.querySelectorAll("em").forEach((e) => (e.style.color = "#050806"));
  h("span", "", rt, esc(B.dateShort));
  h("div", "vign", stage);
  h("div", "scan", stage);
  const fade = h("div", "fade", stage);
  K.coldOpen(stage);

  /* ================= measure ================= */
  await K.ready();
  K.setRoot(camEl);
  maxes.forEach((mx) => {
    K.fitSection(mx.tx, { titleMin: 32, titleMax: 54, titleMaxH: 200, bodyMin: 18, bodyMax: 30, bottom: 770, gap: 28 });
    for (const key of ["volume", "income", "range", "why"]) {
      if (mx.vis.scrollHeight <= 860) break;
      if (mx.items[key]) (mx.items[key].el.remove(), delete mx.items[key]);
    }
    K.measureText(mx.tx);
    Object.values(mx.items).forEach((it) => (it.rect = K.rectOf(it.el)));
    mx.rect = K.rectOf(mx.m);
    mx.xRect = K.rectOf(mx.x);
  });
  const paneRects = panes.map((p) => K.rectOf(p.p));
  rcRows.forEach((r) => (r.boxes = K.wordBoxes(r.spans)));
  const subRect = K.rectOf(sub);
  const shellRect = K.rectOf(shell);
  const hostWinRect = K.rectOf(hostWin);

  /* ================= schedule ================= */
  const cam = K.camera(camEl);
  set(fade, { opacity: 0 }, 0);
  const all = [hostWin, shell, logWin, metWin, board, rcWin, ...maxes.map((m) => m.m)];
  all.forEach((v) => set(v, { opacity: 0, visibility: "hidden" }, 0));
  [sub, endl].forEach((v) => set(v, { opacity: 0 }, 0));
  const show = (v, t, d = 0.3) => (set(v, { visibility: "visible" }, t), anim(v, [{ opacity: 0, scale: 0.97 }, { opacity: 1, scale: 1 }], t, d));
  const hide = (v, t, d = 0.25) => (anim(v, [{ opacity: 1 }, { opacity: 0 }], t, d, { fill: "forwards" }), set(v, { visibility: "hidden" }, t + d));
  let curWin = -1;
  const win = (k, t) => {
    if (curWin >= 0) anim(wnEls[curWin].on, [{ opacity: 1 }, { opacity: 0 }], t, 0.15, { fill: "forwards" });
    anim(wnEls[k].on, [{ opacity: 0 }, { opacity: 1 }], t, 0.15, { fill: "forwards" });
    anim(wnEls[k].span, [{ color: "#050806" }, { color: A }], t, 0.15, { fill: "forwards" });
    if (curWin >= 0) anim(wnEls[curWin].span, [{ color: A }, { color: "#050806" }], t, 0.15, { fill: "forwards" });
    curWin = k;
  };
  loop(bnBlk, [{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0, offset: 0.51 }, { opacity: 0 }], 0, 1, { ease: "linear" });

  /* boot */
  const bt = T("boot");
  const b0 = bt.start;
  win(0, b0);
  bootLines.forEach((l, k) => {
    anim(l, [{ opacity: 0, clipPath: "inset(0 100% 0 0)" }, { opacity: 1, clipPath: "inset(0 0% 0 0)" }], b0 + 0.1 + k * 0.22, 0.25, { ease: "linear" });
    cue(b0 + 0.1 + k * 0.22, "tick", 0.4);
  });
  anim(bnChars, [{ opacity: 0 }, { opacity: 1 }], b0 + 1.2, 0.02, { stagger: 0.04 });
  bnChars.forEach((_, k) => k % 2 === 0 && cue(b0 + 1.2 + k * 0.04, "key", 0.5));

  /* intro */
  const it0 = T("intro");
  const i0 = it0.start;
  win(1, i0);
  anim([consoleEl, bigname], [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -60px" }], i0, 0.35, { fill: "forwards" });
  show(hostWin, i0 + 0.1);
  host.place(0, 0.001, hostWinRect.cx, hostWinRect.cy + 18, 1);
  host.assemble(i0 + 0.35);
  K.captions(out, it0, it0.end, "ln", { dimOpacity: 0.25 });
  const il = it0.lines;
  if (il[1]) host.morph(il[1].start + 0.5, "news").morph(il[1].start + 1.5, "chart").morph(il[1].start + 2.5, "search");
  if (il[2]) host.morph(il[2].start - 0.2, "owl").hop(il[2].start + 0.4);

  /* shell */
  const ws = T("workspace");
  win(2, ws.start);
  hide(hostWin, ws.start);
  host.place(ws.start + 0.05, 0.8, 1780, 130, 110 / 300);
  show(shell, ws.start + 0.25);
  const typing = ws.typing;
  const tEnd = typing[typing.length - 1];
  typing.forEach((tt) => cue(tt, "key", 0.9));
  cam.to(typing[0] - 0.6, 0.9, 1.18, shellRect.cx, shellRect.cy);
  hook((t) => {
    let k = 0;
    while (k < typing.length && typing[k] <= t) k++;
    typedEl.textContent = B.prompt.slice(0, k);
    q2.style.opacity = k >= typing.length ? 1 : 0;
    shBlk.style.opacity = t <= tEnd + 0.4 || Math.floor(t * 2.2) % 2 === 0 ? 1 : 0;
  });
  host.morph(typing[0], "search");
  host.place(typing[0] - 0.6, 0.9, shellRect.x + shellRect.w - 110, shellRect.y - 95, 120 / 300, "springSoft");
  cue(tEnd + 0.4, "enter");
  cam.to(tEnd + 0.5, 0.8, 1, 960, 540);
  K.captions(out, ws, T("prep").start + 0.1, "ln", { dimOpacity: 0.25 });

  /* prep */
  const p = T("prep");
  const p0 = p.start;
  win(3, p0);
  hide(shell, p0);
  show(logWin, p0 + 0.15);
  show(metWin, p0 + 0.25);
  anim(out, [{ opacity: 1 }, { opacity: 0 }], p0, 0.2, { fill: "forwards" });
  const work0 = p0 + 0.4;
  const work1 = p.end - 1.0;
  const LH = 30.4;
  const maxVis = Math.floor(860 / LH);
  logEls.forEach((el, k) => {
    const tk = work0 + (k / logEls.length) * (work1 - work0);
    set(el, { opacity: 0 }, 0);
    set(el, { opacity: 1 }, tk);
    if (k % 2 === 0) cue(tk, "tick", 0.25);
  });
  hook((t) => {
    const shown = Math.floor(prog(t, work0, work1) * logEls.length);
    const off = Math.max(0, shown - maxVis);
    logEls.forEach((el, k) => (el.style.top = `${22 + (k - off) * LH}px`));
  });
  hook((t) => {
    const q = easeInOut(prog(t, work0, work1));
    pctBig.textContent = `${Math.round(q * 100)}%`;
    MET.forEach(([name, total2], k) => {
      const a = work0 + (k / MET.length) * (work1 - work0) * 0.6;
      const qq = easeOut(prog(t, a, a + (work1 - work0) * 0.45));
      const nfill = Math.round(qq * 20);
      metEls[k].innerHTML = `${esc(String(name).padEnd(10))} <span class="bar2">${"█".repeat(nfill)}</span><span class="dimtx">${"░".repeat(20 - nfill)}</span> ${String(Math.round(qq * total2)).padStart(3)}/${total2}`;
    });
  });
  cue(work1, "chime", 0.8);
  host.place(p0 + 0.2, 0.6, 1535, 640, 180 / 300);
  host.morph(work0, "news").morph(work0 + (work1 - work0) * 0.35, "search").morph(work0 + (work1 - work0) * 0.65, "chart").morph(work1, "check").morph(p.end - 0.2, "owl");

  /* board */
  const bd = T("board");
  const bb = bd.start;
  win(4, bb);
  hide(logWin, bb);
  hide(metWin, bb);
  set(board, { visibility: "visible", opacity: 1 }, bb + 0.2);
  panes.forEach((pn, k) => {
    anim(pn.p, [{ opacity: 0, clipPath: "inset(0 0 100% 0)" }, { opacity: 1, clipPath: "inset(0 0 0% 0)" }], bb + 0.25 + k * 0.12, 0.45, { ease: "out" });
    anim(pn.head, [{ opacity: 0 }, { opacity: 1 }], bb + 0.6 + k * 0.12, 0.3);
    if (pn.th) kenBurns(pn.th, bb, total - bb, { from: 1.15, to: 1.0 });
    cue(bb + 0.25 + k * 0.12, "blip", 0.4);
  });
  host.place(bb + 0.2, 0.7, 1830, 1010 - 40, 70 / 300);
  cur.to(bb + 0.6, 0.01, 1500, 900).show(bb + 0.6);
  const L1 = bd.lines[0];
  (L1.marks || []).forEach((mk) => {
    const k = B.sections.findIndex((s) => s.id === mk.key);
    if (k < 0) return;
    const t = (L1.tokens[mk.at] || L1.tokens[0]).s;
    cur.to(t - 0.5, 0.55, paneRects[k].x + paneRects[k].w * 0.6, paneRects[k].y + 90);
    anim(panes[k].sel, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], t - 0.05, 1.2);
  });

  /* sections */
  B.sections.forEach((s, i) => {
    const blk = T(`sec-${i}`);
    const S = blk.start;
    const Eend = blk.end;
    const mx = maxes[i];
    const pr2 = paneRects[i];
    cur.to(S, 0.8, pr2.x + pr2.w * 0.5, pr2.y + 18).click(S + 0.95);
    anim(panes[i].sel, [{ opacity: 0 }, { opacity: 1 }], S + 0.6, 0.3);
    win(5 + i, S + 0.95);
    const ex = S + 1.05;
    const dr = mx.rect;
    const ins = (r) => `inset(${r.y - dr.y}px ${dr.x + dr.w - (r.x + r.w)}px ${dr.y + dr.h - (r.y + r.h)}px ${r.x - dr.x}px round 8px)`;
    set(mx.m, { visibility: "visible" }, ex);
    anim(mx.m, [{ opacity: 1, clipPath: ins(pr2) }, { opacity: 1, clipPath: "inset(0px 0px 0px 0px round 8px)" }], ex, 0.6, { ease: "inOut" });
    cue(ex, "whoosh", 0.7);
    anim(panes[i].sel, [{ opacity: 1 }, { opacity: 0 }], ex + 0.6, 0.01, { fill: "forwards" });
    const c0 = ex + 0.45;
    anim(mx.tx.titleSpans, [{ opacity: 0 }, { opacity: 1 }], c0, 0.05, { stagger: 0.05 });
    mx.tx.titleSpans.forEach((_, k) => k % 2 === 0 && cue(c0 + k * 0.05, "key", 0.4));
    mx.tx.paras.forEach((pp, k) => anim(pp.p, [{ opacity: 0, translate: "-20px 0" }, { opacity: 1, translate: "0 0" }], c0 + 0.4 + k * 0.08, 0.35));
    anim([...mx.vis.children], [{ opacity: 0, clipPath: "inset(0 0 100% 0)" }, { opacity: 1, clipPath: "inset(0 0 0% 0)" }], c0 + 0.3, 0.45, { stagger: 0.12 });
    anim(mx.progFill, [{ scale: "0 1" }, { scale: "1 1" }], mx.tx.tLine.start, Eend - 1.5 - mx.tx.tLine.start, { ease: "linear" });
    K.karaokeText(mx.tx, s.color);
    Object.values(mx.items).forEach((it) => it.img && kenBurns(it.img, c0, Eend - c0, { from: 1.15, to: 1.02 }));
    host.place(c0, 0.7, 160, 900, 130 / 300, "springSoft").morph(mx.tx.tLine.start, K.KIND_SHAPE[s.kind]).morph(Eend - 1.6, "owl");
    K.playCues(s, mx.tx, mx.items, cur, Eend - 1.6, { fallbackT: c0 + 0.6 });
    const ct = cur.press(Eend - 1.45, mx.xRect, 0.5, 0.5, 0.5);
    anim(mx.m, [{ clipPath: "inset(0px 0px 0px 0px round 8px)", opacity: 1 }, { clipPath: ins(pr2), opacity: 1, offset: 0.85 }, { clipPath: ins(pr2), opacity: 0 }], ct + 0.08, 0.6, { ease: "inOut", fill: "forwards" });
    set(mx.m, { visibility: "hidden" }, ct + 0.7);
    anim(panes[i].done, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], ct + 0.6, 0.3, { ease: "spring" });
    cue(ct + 0.6, "tick", 0.5);
    host.place(ct + 0.2, 0.5, 1830, 970, 70 / 300);
    win(4, ct + 0.3);
  });

  /* recap */
  const rc = T("recap");
  const r0 = rc.start;
  win(WN.length - 1, r0);
  hide(board, r0);
  show(rcWin, r0 + 0.2);
  anim(rcCmd, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], r0 + 0.4, 0.5, { ease: "linear" });
  rcRows.forEach((r, k) => {
    anim(r.r, [{ opacity: 0 }, { opacity: 1 }], r0 + 0.9 + k * 0.12, 0.2);
    K.karaoke(r.spans, r.boxes, r.mk, r.line, { color: A, dim: "#3c4d44", ink: "#d4e4da" });
    cur.to(r.line.start - 0.4, 0.6, 1640, 160 + 38 + 110 + k * 190 + 40);
  });
  host.place(r0 + 0.3, 0.7, 1640, 210, 110 / 300).morph(r0 + 0.8, "check").morph(rc.end - 0.4, "owl");

  /* outro */
  const ou = T("outro");
  const o0 = ou.start;
  hide(rcWin, o0);
  show(hostWin, o0 + 0.2);
  host.place(o0 + 0.2, 0.9, hostWinRect.cx, hostWinRect.cy + 18, 1);
  anim(out, [{ opacity: 0 }, { opacity: 1 }], o0 + 0.2, 0.3, { fill: "forwards" });
  K.captions(out, ou, null, "ln", { dimOpacity: 0.25 });
  const last = ou.lines[ou.lines.length - 1];
  const si = last.tokens.findIndex((t) => /subscri|सब्सक्राइब/i.test(t.w));
  const subT = si >= 0 ? last.tokens[si].e : last.end;
  anim(sub, [{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }], last.start - 0.2, 0.35);
  cur.to(subT - 0.6, 0.65, subRect.cx + 60, subRect.cy + 8).click(subT + 0.1);
  anim(subBtn, [{ opacity: 1 }, { opacity: 0 }], subT + 0.15, 0.15, { fill: "forwards" });
  anim(subOn, [{ opacity: 0 }, { opacity: 1 }], subT + 0.15, 0.2);
  cue(subT + 0.2, "chime", 0.8);
  host.morph(subT + 0.2, "check").hop(subT + 0.3).morph(subT + 1.3, "owl");
  anim(endl, [{ opacity: 0 }, { opacity: 1 }], subT + 0.6, 0.5);
  anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.9, 0.9, { ease: "linear", fill: "forwards" });
  void clamp;

  V3.fixBursts();
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
