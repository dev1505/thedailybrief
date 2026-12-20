/* Canvas template: a whiteboard where the camera flies between frames; stickies, polaroids, multiplayer cursor. */
(async function () {
  const { anim, set, loop, hook, cue, easeOut, prog } = E;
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
  const camEl = h("div", "cam", stage);
  h("div", "dots", camEl);
  const STICKY = ["var(--y)", "var(--b)", "var(--p)", "var(--g)", "var(--v)", "var(--o)"];
  const slotFor = { story: "story", trends: "trends", market: "market", drivers: "driver-0", watch: "topic" };
  const HOME = { x: 3000, y: 3900 };
  const RES = { x: 200, y: 3100, w: 1800, h: 1000 };
  const REC = { x: 4100, y: 3100, w: 1600, h: 900 };
  const FR = [
    [300, 300],
    [2200, 300],
    [4100, 300],
    [1250, 1400],
    [3150, 1400],
  ];
  if (B.sections.length === 4) FR.splice(2, 3, [300, 1400], [2200, 1400]);

  const frameLbl = (parent, x, y, num, text, color) => {
    const l = h("div", "frame-lbl", parent, `<i></i>${num ? `<b>${num}</b>` : ""}${esc(text)}`);
    l.style.cssText = `left:${x}px;top:${y - 50}px;--c:${color}`;
    return l;
  };

  /* ---------- home: mascot + prompt sticky ---------- */
  const promptSticky = h("div", "sticky typed-sticky", camEl);
  promptSticky.style.cssText = `left:${HOME.x - 120}px;top:${HOME.y - 220}px;width:760px;min-height:360px;background:var(--y);rotate:-2deg`;
  const pTxt = h("span", "", promptSticky);
  const pCaret = h("span", "caret", promptSticky);
  const topicPol = IMG.topic ? h("div", "polaroid", camEl) : null;
  if (topicPol) {
    topicPol.style.cssText = `left:${HOME.x + 700}px;top:${HOME.y - 320}px;width:520px;height:420px;rotate:5deg`;
    topicPol._img = image("topic", topicPol, "", { credit: false });
    h("div", "cap", topicPol, esc(B.topic));
    h("div", "tape", topicPol);
  }

  /* ---------- research frame ---------- */
  const resLbl = frameLbl(camEl, RES.x, RES.y, "", `${tr("Research")} · ${B.stats.headlines} ${tr("headlines")}`, "#a1a1a6");
  const res = h("div", "frame", camEl);
  res.style.cssText = `left:${RES.x}px;top:${RES.y}px;width:${RES.w}px;height:${RES.h}px;--c:#a1a1a6`;
  const resNotes = B.prepFeed.slice(0, 9).map((f, k) => {
    const s = h("div", "sticky", res, `${esc(f.title)}<div style="margin-top:12px;font:600 18px var(--f-text);color:var(--muted)">${esc(f.ago)}</div>`);
    const col = k % 3;
    const row = Math.floor(k / 3);
    s.style.cssText = `left:${50 + col * 440}px;top:${50 + row * 310}px;width:400px;height:270px;font-size:23px;background:${STICKY[k % STICKY.length]};rotate:${((k * 47) % 7) - 3}deg`;
    return s;
  });
  const progSticky = h("div", "sticky", res);
  progSticky.style.cssText = "left:1400px;top:60px;width:340px;height:300px;background:#1d1d1f;color:#fff;rotate:2deg;text-align:center";
  const progNum = h("div", "", progSticky, "0%");
  progNum.style.cssText = "font:700 110px/1.4 var(--f-display);margin-top:20px";
  h("div", "", progSticky, esc(tr("Preparing"))).style.cssText = "font:600 24px var(--f-text);color:#a1a1a6";
  const srcSticky = h("div", "sticky", res);
  if (!(B.sources || []).length) srcSticky.style.display = "none"; // no sources on screen (owner's rule)
  srcSticky.style.cssText = "left:1400px;top:420px;width:340px;height:520px;background:var(--v);rotate:-2deg;font-size:22px;line-height:1.7";
  srcSticky.innerHTML = `<div style="font:700 18px var(--f-text);letter-spacing:1px;text-transform:uppercase;color:var(--muted);margin-bottom:8px">${esc(tr("Sources"))}</div>` + B.sources.slice(0, 8).map((s) => `<div>• ${esc(s)}</div>`).join("");
  const conn = h("div", "connector", res);
  conn.innerHTML = `<svg width="1800" height="1000"><path d="M450 190 C 520 260, 560 260, 610 330"/><path d="M890 190 C 960 260, 1000 260, 1050 330"/><path d="M450 500 C 520 570, 560 570, 610 640"/><path d="M1300 200 C 1340 220, 1360 220, 1400 210"/></svg>`;
  const connPaths = K.$$("path", conn);

  /* ---------- section frames ---------- */
  const frames = B.sections.map((s, i) => {
    const [x, y] = FR[i];
    const lbl = frameLbl(camEl, x, y, String(i + 1).padStart(2, "0") + " ·", s.label, s.color);
    const f = h("div", "frame", camEl);
    f.style.cssText = `left:${x}px;top:${y}px;--c:${s.color};--cs:${soft(s.color, 0.14)}`;
    const sel = h("div", "sel", f);
    const ok = h("div", "okst", f, "✓");
    const ov = h("div", "ov", f);
    const big = h("div", "sticky big", ov, esc(s.summary));
    big.style.background = STICKY[i % STICKY.length];
    h("div", "meta", ov, esc(s.meta));
    const slot = slotFor[s.kind];
    let pol = null;
    if (IMG[slot]) {
      pol = h("div", "polaroid", ov);
      pol.style.cssText = `left:960px;top:110px;width:580px;height:470px;rotate:${i % 2 ? 3 : -3}deg`;
      pol._img = image(slot, pol, "", { credit: false });
      h("div", "cap", pol, esc(B.topic));
      h("div", "tape", pol);
    }
    const det = h("div", "det", f);
    h("div", "chipk", det, esc(s.label));
    const tx = K.sectionText(det, s);
    const vis = h("div", "d-vis", det);
    const items = K.buildVisual(s, vis, { heroSlot: s.kind === "story" ? "story" : null });
    return { s, x, y, lbl, f, sel, ok, ov, det, tx, vis, items, pol };
  });

  /* ---------- recap frame ---------- */
  const recLbl = frameLbl(camEl, REC.x, REC.y, "", tr("Takeaways"), K.ACCENT);
  const rec = h("div", "frame recapf", camEl);
  rec.style.cssText = `left:${REC.x}px;top:${REC.y}px;--c:${K.ACCENT}`;
  const rcNotes = B.takeaways.map((l, k) => {
    const r = h("div", "rs", rec);
    r.style.cssText = `left:${60 + k * 510}px;top:${220}px;background:${STICKY[k]};rotate:${[-2, 1.5, -1][k]}deg`;
    h("div", "n", r, String(k + 1));
    const tx = h("div", "tx", r);
    const line = LINES[l.id];
    return { r, tx, line, spans: tokens(tx, line), mk: h("div", "mark", tx) };
  });
  const recTitle = h("div", "", rec, esc(tr("things to remember")));
  recTitle.style.cssText = "position:absolute;left:60px;top:70px;font:600 64px var(--f-display)";
  recTitle.textContent = `${B.takeaways.length} ${tr("things to remember")}`;

  const host = K.mascot(camEl, { size: 300 });

  /* ---------- fixed UI ---------- */
  const ui = h("div", "ui", stage);
  h("div", "filechip", ui, `<div class="lg">${esc(K.initials(B.channel))}</div>${esc(B.channel)} <span>/ ${esc(B.topic)} · ${esc(B.dateShort)}</span>`);
  const topr = h("div", "topr", ui);
  const avs = h("div", "avs", topr);
  B.sources.slice(0, 4).forEach((s) => K.mono(s, avs, "mono round"));
  const zoomEl = h("div", "zoom", topr, "100%");
  h("div", "share", topr, esc(tr("Share")));
  const tools = h("div", "tools", ui);
  const toolEls = ["play", "grid", "news", "trend", "chart"].map((ic) => {
    const t2 = h("div", "tool", tools);
    const on = h("div", "on", t2);
    t2.insertAdjacentHTML("beforeend", icon(ic));
    return { t2, on };
  });
  h("div", "tsep", tools);
  const fitBtn = h("div", "tool fit", tools, `${icon("grid")}${esc(tr("Zoom to fit"))}`);
  const capPill = h("div", "cap-pill", stage);
  const subs = h("div", "subs", stage);
  const subBtn = h("div", "btn", subs, `${icon("bell")}${esc(tr("Subscribe"))}`);
  const subOn = h("div", "btn on", subs, `${icon("check")}${esc(tr("Subscribed"))}`);
  const endl = h("div", "endl", stage, `${esc(tr("New brief every weekday"))} · ${esc(B.channel)}`);
  const cur = K.cursor(stage, { label: B.host, tagColor: K.ACCENT });
  const veil = h("div", "", camEl);
  veil.style.cssText = "position:absolute;left:-6000px;top:-6000px;width:18000px;height:16000px;background:#f5f5f2;z-index:50;pointer-events:none";
  const fade = h("div", "fade", stage);
  K.coldOpen(stage);

  /* ================= measure ================= */
  await K.ready();
  K.setRoot(camEl);
  frames.forEach((fr) => {
    K.fitSection(fr.tx, { titleMin: 32, titleMax: 54, titleMaxH: 200, bodyMin: 18, bodyMax: 30, bottom: 690, gap: 26 });
    for (const key of ["volume", "income", "range", "why"]) {
      if (fr.vis.scrollHeight <= 800) break;
      if (fr.items[key]) (fr.items[key].el.remove(), delete fr.items[key]);
    }
    K.measureText(fr.tx);
    Object.values(fr.items).forEach((it) => (it.rect = K.rectOf(it.el)));
    fr.lblRect = K.rectOf(fr.lbl);
  });
  rcNotes.forEach((r) => (r.boxes = K.wordBoxes(r.spans)));
  const fitRect = fitBtn.getBoundingClientRect();
  const subRect = subs.getBoundingClientRect();
  const stickyRect = K.rectOf(promptSticky);
  const resNoteRects = resNotes.map((n) => K.rectOf(n));

  /* ================= schedule ================= */
  const cam = K.camera(camEl, 1920, 1080, { s: 1, x: 960 - HOME.x, y: 540 - HOME.y, r: 0 });
  const go = (t, dur, s, cx, cy) => cam.to(t, dur, s, cx, cy, { clamp: false });
  const scr = (t, x, y) => cam.map(t, x, y);
  // keep the host in screen-safe spots (clear of the toolbar, captions and corner chips)
  const hostAt = (t, dur, sx, sy, px, ease = "springSoft") => {
    const st = cam.at(t + dur);
    host.place(t, dur, (sx - st.x) / st.s, (sy - st.y) / st.s, px / (300 * st.s), ease);
    return host;
  };
  hook((t) => (zoomEl.textContent = `${Math.round(cam.at(t).s * 100)}%`));
  set(fade, { opacity: 0 }, 0);
  [subs, endl].forEach((v) => set(v, { opacity: 0 }, 0));
  set(ui, { opacity: 0 }, 0);
  const toolOn = (k, t) => toolEls.forEach((te, j) => anim(te.on, [{ opacity: j === k ? 0.15 : 0 }], t, 0.2, { fill: "forwards" }));
  const OVS = { s: 0.335, x: 3000, y: 1270 };

  /* intro */
  const it0 = T("intro");
  const i0 = it0.start;
  anim(ui, [{ opacity: 0, translate: "0 -20px" }, { opacity: 1, translate: "0 0" }], T("boot").start + 0.3, 0.6, { fill: "forwards" });
  go(T("boot").start, 0.001, 1.6, HOME.x, HOME.y - 60);
  go(T("boot").start + 0.1, 2.2, 1, HOME.x, HOME.y);
  host.place(0, 0.001, HOME.x, HOME.y - 60, 1);
  host.assemble(T("boot").start + 0.8);
  set(promptSticky, { opacity: 0 }, 0);
  if (topicPol) set(topicPol, { opacity: 0 }, 0);
  K.captions(capPill, it0, it0.end, "ln", { dimOpacity: 0.3 });
  const il = it0.lines;
  if (il[1]) host.morph(il[1].start + 0.5, "news").morph(il[1].start + 1.5, "search").morph(il[1].start + 2.5, "chart");
  if (il[2]) host.morph(il[2].start - 0.2, "owl").hop(il[2].start + 0.4);

  /* typing on a sticky */
  const ws = T("workspace");
  host.place(ws.start, 0.8, HOME.x - 420, HOME.y - 20, 0.75);
  anim(promptSticky, [{ opacity: 0, scale: 0.4, rotate: "-12deg" }, { opacity: 1, scale: 1, rotate: "-2deg" }], ws.start + 0.4, 0.6, { ease: "spring" });
  cue(ws.start + 0.45, "pop", 0.7);
  if (topicPol) {
    anim(topicPol, [{ opacity: 0, translate: "200px -100px", rotate: "20deg" }, { opacity: 1, translate: "0 0", rotate: "5deg" }], ws.end - 1.3, 0.7, { ease: "springSoft" });
    kenBurns(topicPol._img, ws.start, 20);
  }
  const typing = ws.typing;
  const tEnd = typing[typing.length - 1];
  typing.forEach((tt) => cue(tt, "key", 0.8));
  go(typing[0] - 0.6, 0.9, 1.05, stickyRect.cx + 60, stickyRect.cy);
  hook((t) => {
    let k = 0;
    while (k < typing.length && typing[k] <= t) k++;
    pTxt.textContent = B.prompt.slice(0, k);
    pCaret.style.opacity = t <= tEnd + 0.4 || Math.floor(t * 2.2) % 2 === 0 ? 1 : 0;
  });
  host.morph(typing[0], "search");
  hostAt(typing[0] - 0.6, 0.9, 190, 560, 200);
  cue(tEnd + 0.4, "enter");
  go(tEnd + 0.5, 0.9, 1, HOME.x + 200, HOME.y);
  hostAt(tEnd + 0.5, 0.9, 330, 540, 260);
  K.captions(capPill, ws, T("prep").start + 0.1, "ln", { dimOpacity: 0.3 });

  /* research: the cursor drops stickies */
  const pr = T("prep");
  const p0 = pr.start;
  go(p0, 1.2, 0.84, RES.x + RES.w / 2 + 40, RES.y + RES.h / 2);
  hostAt(p0 + 0.2, 1.2, 105, 560, 160);
  resNotes.forEach((n) => set(n, { opacity: 0 }, 0));
  [progSticky, srcSticky].forEach((n) => set(n, { opacity: 0 }, 0));
  anim([progSticky, srcSticky], [{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1 }], p0 + 1.2, 0.5, { stagger: 0.2, ease: "spring" });
  const work0 = p0 + 1.3;
  const work1 = pr.end - 1.0;
  cur.to(p0 + 1.0, 0.01, 1500, 900).show(p0 + 1.0);
  toolOn(2, work0);
  resNotes.forEach((n, k) => {
    const tk = work0 + (k / resNotes.length) * (work1 - work0);
    const r = resNoteRects[k];
    const sp = scr(tk, r.cx, r.cy);
    cur.to(tk - 0.35, 0.35, sp.x + 40, sp.y + 30);
    anim(n, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], tk, 0.45, { ease: "spring" });
    cue(tk, "pop", 0.45);
  });
  connPaths.forEach((pth, k) => {
    const L = pth.getTotalLength();
    pth.style.strokeDasharray = `2 12`;
    anim(pth, [{ clipPath: "inset(0 100% 0 0)", opacity: 0 }, { clipPath: "inset(0 0 0 0)", opacity: 1 }], work0 + 1 + k * 0.6, 0.5);
    void L;
  });
  hook((t) => (progNum.textContent = `${Math.round(easeOut(prog(t, work0, work1)) * 100)}%`));
  cue(work1, "chime", 0.8);
  host.morph(work0, "news").morph(work0 + (work1 - work0) * 0.4, "search").morph(work0 + (work1 - work0) * 0.7, "chart").morph(work1, "check").morph(pr.end - 0.2, "owl");
  K.captions(capPill, pr, T("board").start + 0.1, "ln", { dimOpacity: 0.3 });

  /* overview */
  const bd = T("board");
  const bb = bd.start;
  frames.forEach((fr) => set(fr.det, { opacity: 0 }, 0));
  go(bb, 1.4, OVS.s, OVS.x, OVS.y);
  cue(bb, "whoosh", 0.8);
  hostAt(bb, 1.4, 1790, 860, 190, "inOut");
  frames.forEach((fr, k) => {
    anim([fr.f, fr.lbl], [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], bb + 0.4 + k * 0.15, 0.5);
    if (fr.pol) kenBurns(fr.pol._img, bb, total - bb, { from: 1.15, to: 1.0 });
  });
  toolOn(1, bb);
  K.captions(capPill, bd, T("sec-0").start + 0.3, "ln", { dimOpacity: 0.3 });
  const L1 = bd.lines[0];
  (L1.marks || []).forEach((mk) => {
    const k = B.sections.findIndex((s) => s.id === mk.key);
    if (k < 0) return;
    const t = (L1.tokens[mk.at] || L1.tokens[0]).s;
    const fr = frames[k];
    const sp = scr(t, fr.x + 800, fr.y + 450);
    cur.to(t - 0.5, 0.55, sp.x, sp.y);
    anim(fr.sel, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], t - 0.05, 1.2);
  });

  /* sections: fly into each frame */
  B.sections.forEach((s, i) => {
    const blk = T(`sec-${i}`);
    const S = blk.start;
    const Eend = blk.end;
    const fr = frames[i];
    const lp = scr(S, fr.lblRect.x + 60, fr.lblRect.cy);
    cur.to(S, 0.75, lp.x, lp.y).click(S + 0.9);
    anim(fr.sel, [{ opacity: 0 }, { opacity: 1 }], S + 0.6, 0.3);
    const z0 = S + 1.0;
    go(z0, 1.1, 1.18, fr.x + 800, fr.y + 450);
    cue(z0, "whoosh", 0.9);
    anim(fr.sel, [{ opacity: 1 }, { opacity: 0 }], z0 + 0.6, 0.3, { fill: "forwards" });
    anim(fr.ov, [{ opacity: 1 }, { opacity: 0 }], z0 + 0.5, 0.4, { fill: "forwards" });
    anim(fr.det, [{ opacity: 0 }, { opacity: 1 }], z0 + 0.7, 0.4, { fill: "forwards" });
    const c0 = z0 + 0.9;
    anim(fr.tx.titleSpans, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], c0, 0.45, { stagger: 0.04 });
    anim([...fr.vis.children], [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], c0 + 0.2, 0.5, { stagger: 0.15, ease: "spring" });
    [...fr.vis.children].forEach((_, k) => cue(c0 + 0.2 + k * 0.15, "pop", 0.35));
    K.karaokeText(fr.tx, s.color);
    toolOn(Math.min(4, 2 + (i % 3)), z0);
    host.place(z0 + 0.6, 0.8, fr.x + 130, fr.y + 790, 150 / 300, "springSoft").morph(fr.tx.tLine.start, K.KIND_SHAPE[s.kind]).morph(Eend - 1.6, "owl");
    // pointer works in screen space while the camera holds still on the frame
    const mapCur = {
      to: (t, d, x, y) => {
        const p = scr(t + d, x, y);
        cur.to(t, d, p.x, p.y);
        return mapCur;
      },
    };
    K.playCues(s, fr.tx, fr.items, mapCur, Eend - 1.6, { fallbackT: c0 + 0.6 });
    const ft = cur.press(Eend - 1.5, { x: fitRect.left, y: fitRect.top, w: fitRect.width, h: fitRect.height }, 0.5, 0.5, 0.5);
    go(ft + 0.05, 1.0, OVS.s, OVS.x, OVS.y);
    anim(fr.det, [{ opacity: 1 }, { opacity: 0 }], ft + 0.1, 0.4, { fill: "forwards" });
    anim(fr.ov, [{ opacity: 0 }, { opacity: 1 }], ft + 0.3, 0.4, { fill: "forwards" });
    anim(fr.ok, [{ opacity: 0, scale: 2 }, { opacity: 1, scale: 1 }], ft + 0.9, 0.35, { ease: "spring" });
    cue(ft + 0.95, "boom", 0.35);
    hostAt(ft + 0.05, 1.0, 1790, 860, 190, "inOut");
  });

  /* takeaways frame */
  const rc = T("recap");
  const r0 = rc.start;
  rcNotes.forEach((r) => set(r.r, { opacity: 0 }, 0));
  anim([rec, recLbl], [{ opacity: 0 }, { opacity: 1 }], 0, 0.01);
  go(r0, 1.2, 1.18, REC.x + 800, REC.y + 450);
  cue(r0, "whoosh", 0.8);
  host.place(r0 + 0.3, 1.0, REC.x + 1460, REC.y + 780, 0.55).morph(r0 + 1.0, "check").morph(rc.end - 0.4, "owl");
  rcNotes.forEach((r, k) => {
    anim(r.r, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], r0 + 1.0 + k * 0.2, 0.5, { ease: "spring" });
    cue(r0 + 1.0 + k * 0.2, "pop", 0.4);
    K.karaoke(r.spans, r.boxes, r.mk, r.line, { color: "var(--accent-ink)", dim: "#9a9a9f" });
    const p = scr(r.line.start, REC.x + 60 + k * 510 + 400, REC.y + 220 + 360);
    cur.to(r.line.start - 0.5, 0.6, p.x, p.y);
  });

  /* outro */
  const ou = T("outro");
  const o0 = ou.start;
  go(o0, 1.6, 0.26, 3000, 2000);
  set(veil, { opacity: 0 }, 0);
  anim(veil, [{ opacity: 0 }, { opacity: 0.82 }], o0 + 1.4, 0.8, { fill: "forwards" });
  host.place(o0, 1.4, 3000, 1900, 3.2);
  cue(o0, "whoosh", 0.9);
  K.captions(capPill, ou, null, "ln", { dimOpacity: 0.3 });
  const last = ou.lines[ou.lines.length - 1];
  const si = last.tokens.findIndex((t) => /subscri|सब्सक्राइब/i.test(t.w));
  const subT = si >= 0 ? last.tokens[si].e : last.end;
  anim(subs, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], last.start - 0.2, 0.5, { ease: "spring" });
  cur.to(subT - 0.6, 0.65, subRect.left + subRect.width / 2 + 60, subRect.top + subRect.height / 2 + 8).click(subT + 0.1);
  anim(subBtn, [{ opacity: 1 }, { opacity: 0 }], subT + 0.15, 0.2, { fill: "forwards" });
  anim(subOn, [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], subT + 0.15, 0.35, { ease: "spring" });
  cue(subT + 0.2, "chime", 0.8);
  host.morph(subT + 0.2, "check").hop(subT + 0.3).morph(subT + 1.3, "owl");
  anim(endl, [{ opacity: 0 }, { opacity: 1 }], subT + 0.6, 0.6);
  anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.9, 0.9, { ease: "linear", fill: "forwards" });
  void loop;
  void resLbl;

  V3.fixBursts();
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
