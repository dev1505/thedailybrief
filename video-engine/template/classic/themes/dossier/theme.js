/* Dossier: a corporate intelligence file on a detective's desk — manila folders, rubber stamps,
   redaction bars, a cork board with red string, and the pixel owl as the detective under the lamp. */
(async function () {
  const { anim, set, loop, hook, cue, clamp, lerp, easeOut, prog } = E;
  const { B, T, LINES, total, IMG, h, esc, tr, image, kenBurns } = K;
  const VERT = K.VERTICAL;
  const stage = K.$("#stage");
  document.body.classList.add(VERT ? "ds-v" : "ds-l");
  const secs = B.sections;
  const N = secs.length;
  const LET = "ABCDEFGHIJKLMNOPQRSTUV";
  const pick = (...a) => a.find((x) => x && IMG[x]) || null;
  const mkt = secs.find((s) => s.kind === "market");
  const NAME = (B.profile && B.profile.label) || (B.vars && B.vars.name) || B.topic;
  const CASE_NO = 1000 + (K.hash(B.topic + B.date) % 9000);
  const SKIP = ["punch", "next", "impact"];
  const lineOf = (s, c) => {
    const l = s.lines.find((x) => x.cue === c);
    return l ? LINES[l.id] : null;
  };
  const up = (s) => String(s).toUpperCase();

  /* ---------- time-ordered scheduling for shared elements (fill-forward animations must be created in time order) ---------- */
  const QUEUE = [];
  const Q = (t, fn) => QUEUE.push([t, QUEUE.length, fn]);
  const flushQ = () => QUEUE.sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach((q) => q[2]());

  let shakeEl = null;
  let flashEl = null;
  function shake(t, a = 8) {
    Q(t, () => anim(shakeEl, [{ translate: "0 0" }, { translate: `${a}px ${-a * 0.6}px` }, { translate: `${-a * 0.8}px ${a * 0.5}px` }, { translate: `${a * 0.4}px ${-a * 0.2}px` }, { translate: "0 0" }], t, 0.32, { ease: "linear" }));
  }
  function flash(t, a = 0.85, d = 0.5) {
    Q(t, () => anim(flashEl, [{ opacity: 0 }, { opacity: a, offset: 0.12 }, { opacity: 0 }], t, d, { ease: "out" }));
  }
  const hid = (el) => set(el, { opacity: 0, visibility: "hidden" }, 0);
  const show = (el, t, d = 0.35, from = {}) => {
    set(el, { visibility: "visible" }, t);
    anim(el, [{ opacity: 0, ...from }, { opacity: 1, ...Object.fromEntries(Object.keys(from).map((k) => [k, k === "scale" ? 1 : k === "filter" ? "blur(0px)" : k === "rotate" ? "0deg" : "0 0"])) }], t, d);
  };
  const hide = (el, t, d = 0.3, to = {}) => {
    anim(el, [{ opacity: 1 }, { opacity: 0, ...to }], t, d, { fill: "forwards", ease: "in" });
    set(el, { visibility: "hidden" }, t + d);
  };

  /* ---------- pictures: prints shaped to the photo ---------- */
  function fitAR(slot, mw, mh) {
    const ar = K.imageAR(slot);
    let w = mw;
    let hh = mw / ar;
    if (hh > mh) ((hh = mh), (w = mh * ar));
    return { w: Math.round(w), h: Math.round(hh) };
  }
  function print(parent, slot, mw, mh, o = {}) {
    const pad = o.pad ?? 12;
    const padB = o.padB ?? pad;
    const f = fitAR(slot, mw - 2 * pad, mh - pad - padB);
    const el = h("div", "ds-print " + (o.cls || ""), parent);
    el.style.width = f.w + 2 * pad + "px";
    el.style.height = f.h + pad + padB + "px";
    const im = image(slot, el, "ds-pic", { credit: !!o.credit });
    im.el.style.cssText = `position:absolute;left:${pad}px;top:${pad}px;width:${f.w}px;height:${f.h}px`;
    return { el, img: im, w: f.w + 2 * pad, h: f.h + pad + padB, pw: f.w, ph: f.h, pad };
  }
  function textW(el) {
    const r = document.createRange();
    r.selectNodeContents(el);
    return r.getBoundingClientRect().width;
  }
  /** a red marker ring around a (centred) number element, in its parent's coordinates */
  function ringAround(el, parent, padX = 26, padY = 14) {
    const w = Math.min(textW(el), parent.clientWidth - 20);
    const x = el.offsetLeft + (el.clientWidth - w) / 2;
    return ring(parent, x - padX, el.offsetTop - padY, w + padX * 2, el.offsetHeight + padY * 2);
  }
  function tape(parent, cls = "") {
    return h("i", "ds-tape " + cls, parent);
  }
  function pin(parent, cls = "") {
    return h("i", "ds-pin " + cls, parent);
  }

  /* ---------- stamps, rings, typing ---------- */
  function stamp(parent, text, cls = "") {
    return h("div", "ds-stamp " + cls, parent, `<span>${esc(text)}</span>`);
  }
  function thud(el, t, o = {}) {
    const r = o.rot ?? -8;
    set(el, { visibility: "visible" }, t);
    anim(el, [{ opacity: 0, scale: o.from ?? 2.5, rotate: `${r + 9}deg` }, { opacity: 1, scale: 0.93, rotate: `${r}deg`, offset: 0.72 }, { opacity: 1, scale: 1, rotate: `${r}deg` }], t, o.dur ?? 0.34, { ease: "in" });
    cue(t + 0.24, o.sound || "boom", o.gain ?? 0.6);
    if (o.shake !== false) shake(t + 0.25, o.amp ?? 7);
  }
  function ring(parent, x, y, w, hh, cls = "") {
    const el = h("div", "ds-ring " + cls, parent);
    el.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${hh}px`;
    const P = (fx, fy) => `${(fx * w).toFixed(1)},${(fy * hh).toFixed(1)}`;
    const d = `M${P(0.14, 0.22)} C${P(0.36, 0.0)} ${P(0.8, 0.03)} ${P(0.95, 0.36)} C${P(1.03, 0.62)} ${P(0.8, 0.97)} ${P(0.48, 0.96)} C${P(0.17, 0.95)} ${P(0.0, 0.76)} ${P(0.03, 0.5)} C${P(0.05, 0.25)} ${P(0.27, 0.08)} ${P(0.56, 0.08)}`;
    el.innerHTML = `<svg width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}"><path d="${d}"/></svg>`;
    const p = el.querySelector("path");
    const L = p.getTotalLength() + 2;
    p.style.strokeDasharray = L;
    p.style.strokeDashoffset = L;
    return { el, p, L };
  }
  function drawRing(r, t, d = 0.55) {
    anim(r.p, [{ strokeDashoffset: r.L }, { strokeDashoffset: 0 }], t, d, { ease: "inOut" });
    cue(t, "tick", 0.35);
  }
  /** words appear like a typewriter strikes them (per token, clipped from the left) */
  function typeWords(spans, line, o = {}) {
    spans.forEach((sp, i) => {
      const tk = line.tokens[i];
      const d = clamp((tk.e - tk.s) * 0.8, 0.06, 0.24);
      anim(sp, [{ clipPath: "inset(-20% 100% -20% 0)", opacity: 1 }, { clipPath: "inset(-20% -6% -20% 0)", opacity: 1 }], tk.s - 0.03, d, { ease: "linear" });
      if (o.keys !== false && i % 2 === 0) cue(tk.s, "key", 0.5);
    });
  }
  /** words punch in (kinetic) */
  function popWords(spans, line, o = {}) {
    spans.forEach((sp, i) => {
      const tk = line.tokens[i];
      anim(sp, [{ opacity: 0, scale: tk.em ? 1.9 : 1.5, translate: "0 26px", filter: "blur(8px)" }, { opacity: 1, scale: 1, translate: "0 0", filter: "blur(0px)" }], tk.s - 0.05, 0.24, { ease: "out" });
      if (tk.em && o.boom !== false) cue(tk.s, "pop", 0.45);
    });
  }
  /** title + body narration text (karaoke) */
  function textBlock(container, s, lines, o = {}) {
    const tLine = LINES[s.title.id];
    const title = h("div", o.titleCls || "ds-title", container);
    const titleSpans = K.tokens(title, tLine);
    const tMark = h("div", "mark", title);
    const body = h("div", o.bodyCls || "ds-body", container);
    const paras = lines.map((l) => {
      const p = h("p", "", body);
      const line = LINES[l.id];
      const spans = K.tokens(p, line);
      const mk = h("div", "mark", p);
      return { p, line, spans, mk, cue: l.cue };
    });
    return { title, titleSpans, tMark, tLine, body, paras };
  }
  /** one line at a time, hard switches (no cross-fade overlap) */
  function strip(parent, lines, cls = "ds-cap") {
    return lines.map((line) => {
      const el = h("div", cls, parent);
      const spans = K.tokens(el, line, "tok");
      return { el, line, spans };
    });
  }
  function playStrip(caps, endT) {
    caps.forEach((c, k) => {
      const t0 = c.line.start - 0.2;
      const t1 = k < caps.length - 1 ? caps[k + 1].line.start - 0.22 : endT;
      hid(c.el);
      set(c.el, { visibility: "visible" }, t0);
      anim(c.el, [{ opacity: 0, translate: "0 10px" }, { opacity: 1, translate: "0 0" }], t0, 0.16);
      c.spans.forEach((sp, i) => anim(sp, [{ opacity: 0.28 }, { opacity: 1 }], c.line.tokens[i].s, 0.1));
      if (t1 != null) {
        anim(c.el, [{ opacity: 1 }, { opacity: 0 }], t1, 0.12, { fill: "forwards" });
        set(c.el, { visibility: "hidden" }, t1 + 0.12);
      }
    });
  }
  function hatFor(host) {
    const size = host.size;
    const box = host.el.querySelector(".m-box");
    const c = (size * 0.72) / 16;
    const HAT = ["......KKKK......", "....KHHHHHHK....", "...KHHKHHKHHK...", "..KRRRRRRRRRRK..", ".KHHHHHHHHHHHHK."];
    const COL = { K: "#3b2716", H: "#8b6a43", R: "#b8141b" };
    const hat = h("div", "ds-hat", box);
    hat.style.cssText = `position:absolute;left:0;top:${(-2.5 * c).toFixed(1)}px;width:${16 * c}px;height:${5 * c}px`;
    HAT.forEach((row, r) =>
      row.split("").forEach((ch, col) => {
        if (ch === ".") return;
        const d = h("i", "", hat);
        d.style.cssText = `position:absolute;left:${(col * c).toFixed(1)}px;top:${(r * c).toFixed(1)}px;width:${(c + 0.6).toFixed(1)}px;height:${(c + 0.6).toFixed(1)}px;background:${COL[ch]}`;
      })
    );
    return hat;
  }
  /** the detective: mascot + deerstalker hat, every call time-ordered */
  function detective(parent, size) {
    const wrap = h("div", "ds-mwrap", parent);
    const host = K.mascot(wrap, { size });
    loop(wrap, [{ translate: "0 0" }, { translate: `0 ${-size * 0.045}px` }, { translate: "0 0" }], 0, 2.3);
    const hat = hatFor(host);
    set(hat, { opacity: 0 }, 0);
    const c = (size * 0.72) / 16;
    let shape = "owl";
    return {
      host,
      wrap,
      size,
      place: (t, d, x, y, s = 1, e) => Q(t, () => host.place(t, d, x, y, s, e)),
      morph: (t, sh) =>
        Q(t, () => {
          host.morph(t, sh);
          if ((sh === "owl") !== (shape === "owl")) anim(hat, [{ opacity: sh === "owl" ? 1 : 0 }], t + (sh === "owl" ? 0.4 : 0), 0.25, { fill: "forwards" });
          shape = sh;
        }),
      react: (t, k, o) => Q(t, () => host.react(t, k, o)),
      hop: (t) => Q(t, () => host.hop(t)),
      wiggle: (t) => Q(t, () => host.wiggle(t)),
      assemble: (t) =>
        Q(t, () => {
          host.assemble(t);
          anim(hat, [{ opacity: 0, translate: `0 ${-c * 7}px` }, { opacity: 1, translate: "0 0" }], t + 0.75, 0.45, { ease: "spring" });
        }),
    };
  }

  /* =====================================================================================
     shared scene builders: per-kind evidence visuals (long: 980×900 area, vertical: 880×~800)
     each returns { items: { key: { el, go(t) } }, keys: [...] }
     ===================================================================================== */
  function buildEvidence(s, vis, VW, VH, o = {}) {
    const v = s.visual || {};
    const items = {};
    const add = (key, el, go) => (items[key] = { el, go, done: false });
    const big = o.big || 1;
    if (s.kind === "story") {
      const heroSlot = pick("story", "topic", "hq");
      const wide = heroSlot && K.imageAR(heroSlot) >= 1.2;
      const lead = v.lead || {};
      let hero = null;
      const col = h("div", "ds-col", vis);
      if (heroSlot) {
        const mw = wide || VERT ? VW : VW * 0.58;
        const mh = VERT ? VH - 140 : wide ? VH * 0.6 : VH - 20;
        hero = print(vis, heroSlot, mw, mh, { pad: 16, padB: 60, credit: true, cls: "ds-hero" });
        h("div", "ds-print-cap", hero.el, `${esc(lead.source || "")} · ${esc(lead.ago || "")}`);
        tape(hero.el, "tl");
        tape(hero.el, "tr");
        hero.el.style.left = (wide || VERT ? (VW - hero.w) / 2 : 0) + "px";
        hero.el.style.top = "0px";
        const lens = h("div", "ds-lens see-through", hero.el);
        hid(lens);
        add("lead", hero.el, (t) => {
          kenBurns(hero.img, t - 1, 14);
          flash(t - 0.05, 0.5, 0.4);
          cue(t, "click", 0.8);
          show(lens, t + 0.2, 0.3, { scale: 0.4 });
          anim(lens, [{ left: "8%", top: "20%" }, { left: "55%", top: "36%" }, { left: "30%", top: "55%" }], t + 0.2, 3.2, { ease: "inOut" });
          hide(lens, t + 3.4, 0.3);
        });
      } else {
        const clip = h("div", "ds-clip ds-bigclip", vis, `<b>${esc(lead.source || "")}</b><div class="ds-bigclip-t">${esc(lead.title || s.title.text)}</div>`);
        clip.style.cssText = `left:0;top:0;width:${VW}px;height:${Math.round(VH * 0.5)}px`;
        add("lead", clip, (t) => {
          anim(clip, [{ rotate: "-2deg", scale: 1.05 }, { rotate: "0deg", scale: 1 }], t, 0.5, { ease: "spring" });
          cue(t, "whoosh", 0.4);
        });
      }
      // lower part: related clippings + coverage box
      const topY = hero ? (wide || VERT ? hero.h + 24 : 0) : Math.round(VH * 0.5) + 24;
      const left = hero && !wide && !VERT ? hero.w + 28 : 0;
      col.style.cssText = `left:${left}px;top:${topY}px;width:${VW - left}px;height:${VH - topY}px`;
      const twoCols = (wide || VERT || !hero) && VW - left > 700;
      const rel = (v.related || []).slice(0, VERT ? 0 : 2);
      const clips = h("div", "ds-clips", col);
      rel.forEach((r) => {
        const c = h("div", "ds-clip", clips, `<b>${esc(r.source)}</b><span class="ds-clip-t">${esc(r.title)}</span><i>${esc(r.ago)}</i>`);
        K.clampLines(c.querySelector(".ds-clip-t"), 2);
      });
      const cov = h("div", "ds-cov", col);
      h("div", "ds-lbl", cov, tr("COVERAGE"));
      const cvn = h("div", "ds-cov-n", cov, "0");
      h("div", "ds-cov-s", cov, tr("outlets on it"));
      const av = h("div", "ds-cov-av", cov);
      const avs = [lead.source, ...(v.related || []).map((r) => r.source)].filter(Boolean).slice(0, 5).map((src) => K.mono(src, av, "mono round"));
      const why = h("div", "ds-why", cov, `<span>${esc(v.category || tr("News"))}</span>`);
      if (twoCols) col.classList.add("two");
      else if (rel.length && VH - topY < 420 && !VERT) clips.children[1] && clips.children[1].remove();
      add("coverage", cov, (t) => {
        hook((tt) => (cvn.textContent = Math.round(easeOut(prog(tt, t, t + 1.1)) * (v.outlets || 0))));
        anim(avs, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], t + 0.2, 0.35, { stagger: 0.08, ease: "spring" });
        anim([...clips.children], [{ opacity: 0.25, translate: "30px 0" }, { opacity: 1, translate: "0 0" }], t, 0.45, { stagger: 0.15 });
        cue(t, "rise", 0.4);
      });
      hid(why);
      add("why", why, (t) => thud(why, t, { rot: -4, from: 1.8, gain: 0.4, amp: 4 }));
      return { items, hero };
    }
    if (s.kind === "profile") {
      const card = h("div", "ds-filecard", vis);
      card.style.cssText = `left:0;top:0;width:${VW}px;height:${VH}px`;
      const pslot = pick(v.image, "hq", "logo", "portrait", "topic");
      let ph = null;
      const phW = VERT ? 300 : 330;
      if (pslot) {
        ph = print(card, pslot, phW, VERT ? 260 : 270, { pad: 10, cls: "ds-fc-photo" });
        ph.el.style.right = "30px";
        ph.el.style.top = "28px";
        h("i", "ds-clipper", ph.el);
      }
      const headW = VW - (ph ? ph.w + 70 : 60);
      const head = h("div", "ds-fc-head", card);
      head.style.width = headW + "px";
      h("div", "ds-lbl red", head, `${tr("SUBJECT FILE")} · № ${CASE_NO}`);
      const nm = h("div", "ds-fc-name", head, esc((B.profile && B.profile.label) || B.topic));
      const ds = h("div", "ds-fc-desc", head, esc(v.description || ""));
      const facts = (v.facts || []).slice(0, VERT ? 5 : 7);
      const topF = ph ? Math.max(ph.h + 50, 230) : 230;
      const list = h("div", "ds-facts", card);
      list.style.top = topF + "px";
      const rowH = Math.min(VERT ? 110 : 96, Math.floor((VH - topF - 24) / Math.max(1, facts.length)));
      const rows = facts.map((f, k) => {
        const r = h("div", "ds-fact", list);
        r.style.height = rowH + "px";
        h("span", "ds-fact-l", r, esc(up(tr(f.label))));
        const val = h("span", "ds-fact-v", r);
        const tx = h("b", "", val, esc(f.value));
        const bar = h("i", "ds-redact", val);
        add(`fact-${k}`, r, (t) => {
          anim(bar, [{ scale: "1 1" }, { scale: "0 1" }], t, 0.45, { ease: "inOut" });
          anim(tx, [{ opacity: 0.2 }, { opacity: 1 }], t + 0.1, 0.3);
          anim(r, [{ backgroundColor: "rgba(255,214,0,0)" }, { backgroundColor: "rgba(255,214,0,0.32)" }, { backgroundColor: "rgba(255,214,0,0)" }], t, 1.6);
          cue(t, "whoosh", 0.25);
          cue(t + 0.3, "key", 0.6);
        });
        return { r, tx, val };
      });
      return { items, fit: () => {
        K.fit(nm, { min: 30, max: VERT ? 54 : 50, maxH: 70 });
        K.fit(ds, { min: 16, max: 24, maxH: 34 });
        rows.forEach((r) => K.fit(r.tx, { min: 16, max: VERT ? 34 : 30, maxH: rowH - 12, maxW: r.val.clientWidth }));
      } };
    }
    if (s.kind === "people") {
      const ppl = (v.people || []).slice(0, 6);
      const n = Math.max(1, ppl.length);
      const rows = n <= 3 ? 1 : 2;
      const per = Math.ceil(n / rows);
      const gap = 40;
      const cw = (VW - (per - 1) * gap) / per;
      const chh = (VH - (rows - 1) * gap) / rows;
      const svg = h("div", "ds-strings", vis);
      const pins = [];
      ppl.forEach((p, k) => {
        const r = Math.floor(k / per);
        const inRow = Math.min(per, n - r * per);
        const c = k - r * per;
        const x0 = (VW - (inRow * cw + (inRow - 1) * gap)) / 2 + c * (cw + gap);
        const y0 = r * (chh + gap);
        const cell = h("div", "ds-person", vis);
        const tagH = 96;
        let fr;
        if (p.slot && IMG[p.slot]) {
          fr = print(cell, p.slot, cw, chh - tagH, { pad: 12, cls: "ds-pp" });
        } else {
          fr = { el: h("div", "ds-print ds-noface", cell), w: Math.min(cw, (chh - tagH) * 0.8), h: chh - tagH };
          fr.el.style.width = fr.w + "px";
          fr.el.style.height = fr.h + "px";
          h("div", "ds-noface-i", fr.el, esc(K.initials(p.name)));
          h("div", "ds-noface-s", fr.el, tr("NO PHOTO ON FILE"));
        }
        const fx = x0 + (cw - fr.w) / 2;
        const fy = y0 + (chh - tagH - fr.h) / 2;
        fr.el.style.left = fx + "px";
        fr.el.style.top = fy + "px";
        const rot = [-2.5, 1.8, -1.2, 2.4, -1.8, 1.2][k % 6];
        fr.el.style.rotate = rot + "deg";
        pin(fr.el);
        const tag = h("div", "ds-nametag", cell, `<b>${esc(p.name)}</b><span>${esc(p.role || "")}</span>`);
        tag.style.cssText = `left:${x0 + 10}px;top:${fy + fr.h + 14}px;width:${cw - 20}px`;
        pins.push([fx + fr.w / 2, fy + 8]);
        hid(fr.el);
        hid(tag);
        add(`person-${k}`, fr.el, (t) => {
          show(fr.el, t - 0.15, 0.4, { scale: 1.35, translate: "0 -40px" });
          show(tag, t + 0.15, 0.3, { translate: "0 14px" });
          flash(t, 0.35, 0.35);
          cue(t, "click", 0.7);
          if (fr.img) kenBurns(fr.img, t, 9);
          if (k > 0) anim(svg.querySelectorAll("path")[k - 1], [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], t + 0.2, 0.6, { ease: "inOut" });
        });
        void c;
      });
      svg.innerHTML = `<svg width="${VW}" height="${VH}" viewBox="0 0 ${VW} ${VH}">${pins
        .slice(1)
        .map((p, k) => {
          const a = pins[k];
          const mx = (a[0] + p[0]) / 2;
          const my = Math.min(a[1], p[1]) - 46;
          return `<path pathLength="1" d="M${a[0]},${a[1]} Q${mx},${my} ${p[0]},${p[1]}"/>`;
        })
        .join("")}</svg>`;
      return { items, fit: () => K.$$(".ds-nametag b", vis).forEach((b) => K.fit(b, { min: 16, max: VERT ? 32 : 28, maxH: 40 })) };
    }
    if (s.kind === "numbers") {
      const st = (v.stats || []).slice(0, VERT ? 4 : 6);
      const n = Math.max(1, st.length);
      const cols = VERT ? (n <= 1 ? 1 : 2) : n <= 2 ? n : n <= 4 ? 2 : 3;
      const rows = Math.ceil(n / cols);
      const gap = 30;
      const cw = (VW - (cols - 1) * gap) / cols;
      const chh = Math.min(VERT ? 330 : 400, (VH - (rows - 1) * gap) / rows);
      const y0 = (VH - (rows * chh + (rows - 1) * gap)) / 2;
      const cards = st.map((x, k) => {
        const c = h("div", `ds-index ${x.tone || "flat"}`, vis);
        const r = Math.floor(k / cols);
        const inRow = Math.min(cols, n - r * cols);
        const cc = k - r * cols;
        const x0 = (VW - (inRow * cw + (inRow - 1) * gap)) / 2 + cc * (cw + gap);
        c.style.cssText = `left:${x0}px;top:${y0 + r * (chh + gap)}px;width:${cw}px;height:${chh}px;rotate:${[-1.5, 1.2, -0.8, 1.6, -1.2, 0.9][k % 6]}deg`;
        h("div", "ds-lbl", c, `${tr("EXHIBIT")} ${LET[k]}`);
        const bigEl = h("div", "ds-index-n", c, esc(x.big));
        h("div", "ds-index-s", c, esc(up(tr(x.small))));
        return { c, bigEl, x };
      });
      cards.forEach((cd, k) => {
        hid(cd.c);
        add(`stat-${k}`, cd.c, (t) => {
          show(cd.c, t - 0.15, 0.32, { scale: 1.5, rotate: "8deg" });
          cue(t, "pop", 0.5);
          K.countUp(cd.bigEl, cd.x.text || cd.x.big, t, 0.9);
          if (cd.ring) drawRing(cd.ring, t + 0.7, 0.5);
        });
      });
      return { items, fit: () => cards.forEach((cd) => {
        K.fit(cd.bigEl, { min: 28, max: (VERT ? 96 : 84) * big, maxH: chh * 0.45, maxW: cw - 60 });
        cd.ring = ringAround(cd.bigEl, cd.c, 22, 12);
      }) };
    }
    if (s.kind === "twist") {
      const tslot = pick(v.slot, "gallery-7", "gallery-6", "story", "topic");
      const bag = h("div", "ds-bag", vis);
      let ph = null;
      const bw = VERT ? VW * 0.92 : VW * 0.56;
      const bh = VERT ? VH * 0.5 : VH * 0.76;
      if (tslot) ph = print(bag, tslot, bw - 40, bh - 70, { pad: 10 });
      const BW = ph ? ph.w + 40 : bw;
      const BH = ph ? ph.h + 70 : bh * 0.6;
      bag.style.cssText = `left:${VERT ? (VW - BW) / 2 : 0}px;top:${VERT ? 0 : (VH - BH) / 2 + 30}px;width:${BW}px;height:${BH}px;rotate:-2deg`;
      if (ph) ((ph.el.style.left = "20px"), (ph.el.style.top = "50px"));
      h("div", "ds-bag-zip", bag);
      h("div", "ds-bag-lbl", bag, `${tr("EVIDENCE")} #${String(N).padStart(2, "0")}`);
      const tag = h("div", `ds-tag ${v.tone || "flat"}`, vis);
      const tw = VERT ? VW * 0.86 : VW - BW - 40;
      tag.style.cssText = VERT ? `left:${(VW - tw) / 2}px;top:${BH + 40}px;width:${tw}px` : `left:${BW + 40}px;top:${VH * 0.22}px;width:${tw}px`;
      h("div", "ds-lbl red", tag, esc(up(tr(v.kicker || "Plot twist"))));
      const bigEl = h("div", "ds-tag-n", tag, esc(v.big || "?"));
      h("div", "ds-tag-s", tag, esc(v.small || ""));
      const st = stamp(vis, tr("NEW EVIDENCE"), "ds-newev");
      st.style.left = (VERT ? VW / 2 - 260 : BW / 2 - 250) + "px";
      st.style.top = (VERT ? 20 : VH * 0.08) + "px";
      hid(st);
      hid(bag);
      hid(tag);
      const it = { bag, tag, st, bigEl, ph };
      add("twist", bag, (t) => {
        flash(t - 0.08, 0.95, 0.6);
        show(bag, t - 0.1, 0.3, { scale: 1.3, rotate: "-10deg" });
        thud(st, t + 0.15, { rot: -7, gain: 0.9, amp: 14 });
        show(tag, t + 0.35, 0.35, { translate: "60px 0" });
        if (/\d/.test(v.big || "")) K.countUp(bigEl, v.big, t + 0.35, 1.0);
        if (ph) kenBurns(ph.img, t, 10);
        if (it.ring) drawRing(it.ring, t + 1.4, 0.6);
        Q(t, () => K.burst(vis, VERT ? VW / 2 : BW / 2, VERT ? 120 : VH * 0.2, t + 0.3, { n: 26, dist: 300, colors: ["#d81e25", "#ffd24d", "#ffffff"], sound: false }));
      });
      return { items, fit: () => {
        K.fit(bigEl, { min: 40, max: VERT ? 150 : 132, maxH: 170, maxW: tw - 70 });
        it.ring = ringAround(bigEl, tag, 24, 12);
      } };
    }
    if (s.kind === "watch") {
      const imp = lineOf(s, "impact");
      let memoH = 0;
      if (imp) {
        const memo = h("div", "ds-memo", vis);
        memoH = VERT ? Math.round(VH * 0.52) : 380;
        memo.style.cssText = `left:0;top:0;width:${VW}px;height:${memoH}px`;
        h("div", "ds-memo-h", memo, `<b>${tr("MEMO")}</b> — ${tr("WHY IT MATTERS TO YOU")}`);
        h("div", "ds-memo-to", memo, `${tr("TO")}: ${tr("YOU")} &nbsp;·&nbsp; ${tr("FROM")}: ${tr("DET.")} ${esc(up(B.host))}`);
        const mt = h("div", "ds-memo-t", memo);
        const spans = K.tokens(mt, imp);
        const mk = h("div", "mark", mt);
        hid(memo);
        items.__impact = { memo, mt, spans, mk, line: imp };
      }
      const pad = h("div", "ds-pad", vis);
      const py = imp ? memoH + 28 : 0;
      pad.style.cssText = `left:${VERT ? 0 : 40}px;top:${py}px;width:${VERT ? VW : VW - 40}px;height:${VH - py}px`;
      h("div", "ds-pad-h", pad, tr("NEXT LEADS"));
      const list = h("div", "ds-pad-l", pad);
      (v.items || []).slice(0, VERT ? 3 : 4).forEach((it, k) => {
        const r = h("div", "ds-lead", list);
        const ck = h("i", "ds-ck", r);
        const m = h("i", "ds-ckm", r, "✓");
        h("b", "", r, esc(it.title));
        const sp = h("span", "", r, esc(it.body || ""));
        K.clampLines(sp, VERT ? 1 : 2);
        void ck;
        add(`watch-${k}`, r, (t) => {
          anim(m, [{ opacity: 0, scale: 2.2, rotate: "-20deg" }, { opacity: 1, scale: 1, rotate: "-8deg" }], t + 0.2, 0.3, { ease: "in" });
          anim(r, [{ translate: "0 0" }, { translate: "10px 0" }, { translate: "0 0" }], t, 0.5);
          cue(t + 0.4, "tick", 0.7);
        });
      });
      return { items, fit: () => {
        if (items.__impact) {
          const it = items.__impact;
          K.fit(it.mt, { min: 20, max: VERT ? 50 : 40, maxH: it.memo.clientHeight - it.mt.offsetTop - 26 });
          it.boxes = K.wordBoxes(it.spans);
        }
        K.fitBox(list, pad.clientHeight - 90, 0.6);
      } };
    }
    if (s.kind === "gallery") {
      const its = (v.items || []).slice(0, 8);
      const pileW = VERT ? VW : VW * 0.66;
      const pileH = VERT ? VH * 0.74 : VH;
      const pile = h("div", "ds-pile", vis);
      pile.style.cssText = `left:0;top:0;width:${pileW}px;height:${pileH}px`;
      const capBox = h("div", "ds-pilecap", vis);
      capBox.style.cssText = VERT ? `left:0;top:${pileH + 20}px;width:${VW}px;height:${VH - pileH - 20}px` : `left:${pileW + 30}px;top:0;width:${VW - pileW - 30}px;height:${VH}px`;
      const prev = [];
      its.forEach((it, k) => {
        const slot = it.slot && IMG[it.slot] ? it.slot : null;
        let el;
        if (slot) {
          const p = print(pile, slot, pileW - 40, pileH - 40, { pad: 14, padB: 14 });
          el = p.el;
          el.style.left = (pileW - p.w) / 2 + "px";
          el.style.top = (pileH - p.h) / 2 + "px";
          el._img = p.img;
        } else {
          el = h("div", "ds-clip ds-bigclip", pile, `<b>${esc(it.source)}</b><div class="ds-bigclip-t">${esc(it.title)}</div>`);
          el.style.cssText = `left:20px;top:${pileH * 0.25}px;width:${pileW - 40}px;height:${pileH * 0.5}px`;
        }
        el.style.zIndex = k + 1;
        const cap = h("div", "ds-pilecap-i", capBox, `<span>${String(k + 1).padStart(2, "0")}</span><b>${esc(it.title)}</b><i>${esc(it.source)} · ${esc(it.ago)}</i>`);
        K.clampLines(cap.querySelector("b"), VERT ? 2 : 4);
        hid(el);
        hid(cap);
        add(`pic-${k}`, el, (t) => {
          const rot = [-5, 4, -3, 6, -6, 3, -2, 5][k % 8];
          set(el, { visibility: "visible" }, t - 0.2);
          anim(el, [{ opacity: 0, translate: "520px 380px", rotate: `${rot + 30}deg`, scale: 1.1 }, { opacity: 1, translate: "0 0", rotate: `${rot}deg`, scale: 1 }], t - 0.2, 0.45, { ease: "out" });
          cue(t - 0.1, "whoosh", 0.45);
          if (el._img) kenBurns(el._img, t, 6);
          prev.forEach((p) => anim(p.cap, [{ opacity: 1 }, { opacity: 0 }], t - 0.2, 0.2, { fill: "forwards" }));
          prev.forEach((p) => set(p.cap, { visibility: "hidden" }, t));
          show(cap, t, 0.3, { translate: "0 16px" });
          prev.push({ cap });
        });
      });
      return { items };
    }
    // market, trends, drivers: kit panels restyled as printouts
    const wrap = h("div", `ds-kit ds-kit-${s.kind}`, vis);
    wrap.style.cssText = `left:0;top:0;width:${VW}px`;
    let side = null;
    if (s.kind === "trends" && IMG.trends && !VERT) {
      side = print(vis, "trends", 380, VH - 40, { pad: 12, padB: 50, cls: "ds-side" });
      side.el.style.right = "0px";
      side.el.style.top = "10px";
      h("div", "ds-print-cap", side.el, esc(tr("The buzz")));
      tape(side.el, "tl");
      wrap.style.width = VW - side.w - 30 + "px";
    }
    const kitItems = K.buildVisual(s, wrap, { chartW: VERT ? VW - 70 : VW - 80, chartH: VERT ? 210 : 250, driverThumbs: !VERT });
    Object.entries(kitItems).forEach(([key, it]) => {
      add(key, it.el, (t) => {
        K.reveal(s, key, it, t);
        anim(it.el, [{ translate: "0 0" }, { translate: "0 -6px" }, { translate: "0 0" }], t - 0.1, 0.5);
      });
      items[key].kit = it;
    });
    return { items, fit: () => {
      if (VERT) {
        // vertical: keep only what fits
        for (const key of ["income", "volume", "compare", "range", "search", "meter"]) {
          if (wrap.scrollHeight <= VH) break;
          if (items[key]) (items[key].el.remove(), delete items[key]);
        }
      } else {
        for (const key of ["income", "volume"]) {
          if (wrap.scrollHeight <= VH) break;
          if (items[key]) (items[key].el.remove(), delete items[key]);
        }
      }
      K.fitBox(wrap, VH, 0.6);
      if (side) side.img && kenBurns(side.img, 0, total);
    } };
  }

  /** schedule cues for a section's visual: run each item when its line starts; fall back for the rest */
  function runCues(s, ev, paras, fallbackT, onCue) {
    const items = ev.items;
    let last = fallbackT;
    paras.forEach((p) => {
      const it = p.cue && items[p.cue];
      if (it && !it.done) {
        it.done = true;
        it.go(p.line.start);
        last = p.line.start;
        if (onCue) onCue(p.cue, it, p.line.start);
      }
    });
    // items without their own line: right after the previous one of the same family, else at the fallback time
    const keys = Object.keys(items).filter((k) => !k.startsWith("__"));
    keys.forEach((k, idx) => {
      const it = items[k];
      if (it.done) return;
      it.done = true;
      let t = fallbackT;
      const prevK = keys[idx - 1];
      const m = k.match(/^(.*)-(\d+)$/);
      if (prevK && items[prevK].t != null && m && prevK.startsWith(m[1])) t = items[prevK].t + 0.7;
      else if (/^(fact|stat|person|watch|pic)-/.test(k)) t = Math.max(fallbackT, last + 0.8);
      it.t = t;
      it.go(t);
    });
    paras.forEach((p) => p.cue && items[p.cue] && (items[p.cue].t = p.line.start));
  }

  /* ===================================================================================== */
  if (VERT) await vertical();
  else await long();
  flushQ();
  K.finalize();

  /* ===================================================================================== LONG 16:9 */
  async function long() {
    const desk = h("div", "ds-desk", stage);
    void desk;
    const fan = h("div", "ds-fan see-through qa-skip", stage);
    const lamp = h("div", "ds-lamp see-through qa-skip", stage);
    K.particles(stage, { n: 30, colors: ["#ffe2b0", "#fff4dc"], min: 2, max: 6, period: 10, drift: 140, rise: 110, cls: "ds-dust", seed: "dust" });
    const camEl = h("div", "cam ds-cam", stage);
    shakeEl = camEl;
    const hud = h("div", "ds-hud", stage);

    /* ---- header, exhibit index, detective pod ---- */
    const head = h("div", "ds-head", hud);
    h("div", "ds-tab", head, `<b>${tr("CASE FILE")}</b> № ${CASE_NO}`);
    const wire = h("div", "ds-wire", head);
    const track = h("div", "ticktrack", wire);
    K.tickerItems(track);
    h("div", "ds-chan", head, esc(B.channel));
    const rail = h("div", "ds-rail", hud);
    h("div", "ds-rail-h", rail, `${tr("EXHIBITS")} <span>${N}</span>`);
    const rowH = Math.min(70, Math.floor(560 / N));
    const rows = secs.map((s, i) => {
      const r = h("div", "ds-row", rail);
      r.style.height = rowH + "px";
      h("b", "", r, LET[i]);
      h("span", "ds-row-l", r, esc(s.label));
      const ck = h("i", "ds-row-ck", r, K.icon("check"));
      const hl = h("div", "ds-row-hl", r);
      return { r, ck, hl };
    });
    const pod = h("div", "ds-pod", hud);
    h("div", "ds-pod-glow", pod);
    h("div", "ds-plate", pod, `${tr("DET.")} ${esc(up(B.host))}`);
    const POD = { x: 159, y: 880 };

    /* ---- the detective ---- */
    const det = detective(stage, 150);
    const cur = K.cursor(stage, { fill: "#1d1a16" });
    flashEl = h("div", "ds-flash", stage);
    const fade = h("div", "ds-fade", stage);

    /* ---- cold open ---- */
    const hk = h("div", "hook ds-hook", stage);
    const hb = T("hook");
    const [HL1, HL2, HL3] = hb.lines;
    const f1 = (B.facts || [])[1];
    const folder = h("div", "ds-folder", hk);
    h("div", "ds-folder-tab", folder, esc(up(NAME)));
    const flapL = h("div", "ds-flap l", folder);
    const flapR = h("div", "ds-flap r", folder);
    const heroSlot = pick("story", "topic", "hq", "logo");
    const hkHero = heroSlot ? print(flapL, heroSlot, 660, 700, { pad: 16, padB: 16, credit: true, cls: "ds-hk-hero" }) : null;
    if (hkHero) {
      hkHero.el.style.left = (700 - hkHero.w) / 2 + "px";
      hkHero.el.style.top = (780 - hkHero.h) / 2 + "px";
      tape(hkHero.el, "tl");
      tape(hkHero.el, "br");
    }
    const hkPaper = h("div", "ds-paper ds-hk-paper", flapR);
    h("div", "ds-lbl red", hkPaper, `${tr("INTELLIGENCE REPORT")} · ${esc(up(B.dateShort))}`);
    const hkHead = h("div", "ds-hk-head", hkPaper);
    const hkSpans = HL1 ? K.tokens(hkHead, HL1, "ds-tw") : [];
    const brk = stamp(hkPaper, tr("BREAKING"), "ds-brk");
    const card2 = h("div", "ds-index ds-hk-card " + (f1 ? f1.tone : "flat"), hk);
    h("div", "ds-lbl", card2, `${tr("EXHIBIT")} 1 — ${tr("THE NUMBER")}`);
    const big2 = h("div", "ds-index-n ds-hk-big", card2, esc(f1 ? f1.big : (HL2 && HL2.tokens.find((x) => x.em) || { w: "!" }).w));
    const cap2 = h("div", "ds-hk-cap", card2);
    const cap2Spans = HL2 ? K.tokens(cap2, HL2) : [];
    const cap2Mark = h("div", "mark", cap2);
    const story = secs.find((s) => s.kind === "story");
    const srcs = [...new Set([story && story.visual.lead && story.visual.lead.source, ...(story ? story.visual.related.map((r) => r.source) : []), ...B.sources].filter(Boolean))].slice(0, 7);
    const SPOTS = [[380, 150], [780, 130], [1180, 150], [1540, 136], [420, 836], [820, 856], [1200, 836]];
    const hkClips = srcs.map((src, k) => {
      const c = h("div", "ds-clip ds-hk-clip", hk, `<b>${esc(src)}</b><i>${tr("REPORTING")}</i>`);
      c.style.cssText = `left:${SPOTS[k][0]}px;top:${SPOTS[k][1]}px;rotate:${[-4, 3, -2, 5, 3, -3, 2][k]}deg`;
      return c;
    });
    const hk3 = h("div", "ds-hk3", hk);
    const hk3Spans = HL3 ? K.tokens(hk3, HL3, "ds-kw") : [];
    const unsolved = stamp(hk, tr("UNSOLVED"), "ds-hk-open");

    /* ---- boot cover + intro ---- */
    const cover = h("div", "ds-cover", camEl);
    h("div", "ds-folder-tab", cover, esc(up(NAME)));
    h("div", "ds-cover-k", cover, tr("CASE FILE"));
    const coverName = h("div", "ds-cover-n", cover, esc(NAME));
    h("div", "ds-cover-m", cover, `№ ${CASE_NO} · ${tr("OPENED")} ${esc(up(B.dateShort))} · ${tr("DET.")} ${esc(up(B.host))}`);
    const conf = stamp(cover, tr("CONFIDENTIAL"), "ds-conf");
    const introPics = [pick("gallery-0", "topic"), pick("gallery-1", "hq"), pick("gallery-2", "trends", "market")].filter((x, i, a) => x && a.indexOf(x) === i);
    const iPics = introPics.map((sl, k) => {
      const p = print(camEl, sl, 270, 230, { pad: 10, padB: 34, cls: "ds-ipic" });
      p.el.style.left = 1000 + k * 300 + (270 - p.w) / 2 + "px";
      p.el.style.top = 690 + (230 - p.h) / 2 + "px";
      p.el.style.rotate = [-4, 3, -2][k] + "deg";
      pin(p.el);
      return p;
    });
    const spot = h("div", "ds-spot see-through qa-skip", camEl);
    const transcript = h("div", "ds-transcript", stage);

    /* ---- workspace: request form ---- */
    const form = h("div", "ds-paper ds-form", camEl);
    h("div", "ds-form-h", form, tr("REQUEST FOR INVESTIGATION"));
    h("div", "ds-form-s", form, `${tr("FORM")} DB-27 · ${esc(up(B.date))} · ${tr("FILED BY")} ${tr("DET.")} ${esc(up(B.host))}`);
    h("div", "ds-form-l", form, tr("SUBJECT OF INQUIRY"));
    const field = h("div", "ds-field", form);
    const typed = h("span", "ds-typed", field);
    const caret = h("i", "ds-caret", field);
    const goBtn = h("div", "ds-go", form, `<span>${tr("OPEN CASE")}</span> <b>↵</b>`);
    h("div", "ds-form-l ds-leads-l", form, tr("LEADS"));
    const leads = h("div", "ds-leads", form);
    (B.suggestions || []).slice(0, 3).forEach((sg) => h("span", "ds-chip", leads, esc(sg)));
    const formPics = [pick("topic", "story"), pick("gallery-3", "hq"), pick("gallery-4", "logo", "trends")].filter((x, i, a) => x && a.indexOf(x) === i);
    const fPics = formPics.map((sl, k) => {
      const p = print(form, sl, k === 0 ? 380 : 280, k === 0 ? 290 : 190, { pad: 10, cls: "ds-fpic" });
      if (k === 0) ((p.el.style.left = 1000 + (380 - p.w) / 2 + "px"), (p.el.style.top = 400 + "px"), (p.el.style.rotate = "3deg"), h("i", "ds-clipper", p.el));
      else ((p.el.style.left = 56 + (k - 1) * 310 + (280 - p.w) / 2 + "px"), (p.el.style.top = 560 + (190 - p.h) / 2 + "px"), (p.el.style.rotate = (k === 1 ? -2 : 2) + "deg"), tape(p.el, "tl"));
      return p;
    });
    const filed = stamp(form, tr("FILED"), "ds-filed");

    /* ---- prep: evidence log + clippings ---- */
    const log = h("div", "ds-paper ds-log", camEl);
    h("div", "ds-log-h", log, tr("EVIDENCE LOG"));
    h("div", "ds-lbl", log, `${tr("CASE FILE")} № ${CASE_NO} · ${esc(up(NAME))}`);
    const hasMarket = !!mkt;
    const STEPS = [
      ...(B.stats && B.stats.headlines ? [{ b: tr("Reading headlines"), s: `${B.stats.outlets} ${tr("outlets, last 72 hours")}`, n: B.stats.headlines, shape: "news" }] : []),  // no "0 outlets" step for a script-made video
      { b: tr("Grouping stories"), s: tr("Same story, different outlets"), n: N, shape: "eye" },
      { b: tr("Checking searches"), s: tr("What people are typing"), n: Math.max((B.searches || []).length, 1), shape: "search" },
      ...(hasMarket ? [{ b: tr("Pulling market data"), s: tr("Price, range and index moves"), n: 3, shape: "chart" }] : []),
      { b: tr("Writing the brief"), s: `${N} ${tr("sections")}`, n: N, shape: "bolt" },
    ];
    const steps = STEPS.map((st, k) => {
      const el = h("div", "ds-step", log);
      el.style.top = 150 + k * 130 + "px";
      const box = h("i", "ds-step-box", el);
      h("div", "ds-step-t", el, `<b>${esc(st.b)}</b><span>${esc(st.s)}</span>`);
      const ct = h("div", "ds-step-c", el, "–");
      const ok = stamp(el, "✓", "ds-step-ok");
      return { ...st, el, box, ct, ok };
    });
    const feedWrap = h("div", "ds-feed", camEl);
    const feed = (B.prepFeed || []).slice(0, 9).map((f, k) => {
      const c = h("div", "ds-clip ds-fclip", feedWrap, `<b>${esc(f.source)}</b><span class="ds-clip-t">${esc(f.title)}</span><i>${esc(f.ago)}</i>`);
      K.clampLines(c.querySelector(".ds-clip-t"), 4);
      c.style.cssText = `left:${(k % 3) * 312}px;top:${Math.floor(k / 3) * 262}px;rotate:${[-2, 1.5, -1, 2, -1.5, 1, -2.5, 1.8, -0.8][k]}deg`;
      return c;
    });

    /* ---- board ---- */
    const board = h("div", "ds-board", camEl);
    const bTitle = h("div", "ds-board-t", board, `${tr("THE CASE BOARD")} · <b>${esc(NAME)}</b>`);
    void bTitle;
    h("div", "ds-board-n", board, `${N} ${tr("EXHIBITS")}`);
    const BX = 30;
    const BY = 92;
    const BW = 1510;
    const BH = 700;
    const cols = N <= 3 ? N : N <= 4 ? 2 : N <= 6 ? 3 : N <= 8 ? 4 : 5;
    const brows = Math.ceil(N / cols);
    const gx = 36;
    const gy = 34;
    const cw = (BW - (cols - 1) * gx) / cols;
    const chh = Math.min(400, (BH - (brows - 1) * gy) / brows);
    const strings = h("div", "ds-strings ds-bstr", board);
    const cards = secs.map((s, i) => {
      const r = Math.floor(i / cols);
      const inRow = Math.min(cols, N - r * cols);
      const c = i - r * cols;
      const x = BX + (BW - (inRow * cw + (inRow - 1) * gx)) / 2 + c * (cw + gx);
      const y = BY + r * (chh + gy) + (BH - (brows * chh + (brows - 1) * gy)) / 2;
      const card = h("div", `ds-bcard k-${s.kind}`, board);
      const rot = [-1.6, 1.2, -0.8, 1.8, -1.2, 0.9, -1.9, 1.4, -0.6][i % 9];
      card.style.cssText = `left:${x}px;top:${y}px;width:${cw}px;height:${chh}px;rotate:${rot}deg`;
      pin(card);
      h("div", "ds-lbl red", card, `${tr("EXHIBIT")} ${LET[i]}`);
      const lb = h("div", "ds-bcard-l", card, esc(s.label));
      const media = h("div", "ds-bcard-m", card);
      const mw = cw - 36;
      const mh = chh - 168;
      media.style.cssText = `width:${mw}px;height:${mh}px`;
      const v = s.visual || {};
      const slot = s.kind === "story" ? pick("story", "topic") : s.kind === "profile" ? pick(v.image, "hq", "logo", "topic") : s.kind === "people" ? pick(...(v.people || []).map((p) => p.slot)) : s.kind === "trends" ? pick("trends") : s.kind === "gallery" ? pick(...(v.items || []).map((x) => x.slot)) : s.kind === "drivers" ? pick("driver-0", "driver-1") : null;
      let pr = null;
      if (s.kind === "twist") {
        media.classList.add("ds-classified");
        media.innerHTML = `<i style="width:86%"></i><i style="width:64%"></i><i style="width:76%"></i>`;
        stamp(media, tr("CLASSIFIED"), "ds-cls");
      } else if (s.kind === "numbers" && v.stats && v.stats[0]) {
        h("div", `ds-bcard-big ${v.stats[0].tone || ""}`, media, esc(v.stats[0].big));
      } else if (s.kind === "market" && v.series && v.series.length > 1) {
        const pts = v.series;
        const mn = Math.min(...pts);
        const mx = Math.max(...pts);
        const dd = pts.map((p, k) => `${k ? "L" : "M"}${((k / (pts.length - 1)) * mw).toFixed(1)},${(mh - 10 - ((p - mn) / (mx - mn || 1)) * (mh - 20)).toFixed(1)}`).join("");
        media.innerHTML = `<svg width="${mw}" height="${mh}"><path d="${dd}" fill="none" stroke="${v.changePct >= 0 ? "#1d7a46" : "#c8161d"}" stroke-width="3"/></svg><span class="ds-bcard-pct ${v.changePct >= 0 ? "up" : "down"}">${K.fmtPct(v.changePct)}</span>`;
      } else if (slot) {
        pr = print(media, slot, mw, mh, { pad: 7 });
        pr.el.style.left = (mw - pr.w) / 2 + "px";
        pr.el.style.top = (mh - pr.h) / 2 + "px";
      } else {
        media.classList.add("ds-bcard-ico");
        media.innerHTML = K.icon(K.KIND_ICON[s.kind] || "news");
      }
      const sm = h("div", "ds-bcard-s", card, esc(s.summary || s.title.text));
      K.clampLines(sm, 2);
      const filedSt = stamp(card, tr("FILED"), "ds-cfiled");
      const ringEl = ring(board, x - 18, y - 16, cw + 36, chh + 32, "ds-bring");
      return { s, card, x, y, w: cw, h: chh, lb, filedSt, ringEl, pr, rot };
    });
    strings.innerHTML = `<svg width="1570" height="820" viewBox="0 0 1570 820">${cards
      .slice(1)
      .map((c, k) => {
        const a = cards[k];
        const ax = a.x + a.w / 2;
        const ay = a.y + 10;
        const bx = c.x + c.w / 2;
        const by = c.y + 10;
        return `<path pathLength="1" d="M${ax},${ay} Q${(ax + bx) / 2},${Math.max(ay, by) + 60} ${bx},${by}"/>`;
      })
      .join("")}</svg>`;

    /* ---- section documents ---- */
    const dark = h("div", "ds-dark see-through qa-skip", camEl);
    const docs = secs.map((s, i) => {
      const d = h("div", `ds-doc k-${s.kind}`, camEl);
      const notes = h("div", "ds-paper ds-notes", d);
      h("i", "ds-clipper big", notes);
      h("div", "ds-lbl red ds-notes-k", notes, `${tr("EXHIBIT")} ${LET[i]} · ${esc(up(s.label))}`);
      const bodyLines = s.lines.filter((l) => !SKIP.includes(l.cue));
      const tx = textBlock(notes, s, bodyLines);
      const visOuter = h("div", "ds-vis", d);
      const vis = h("div", "ds-vis-in", visOuter);
      const ev = buildEvidence(s, vis, 980, 900);
      const punchL = lineOf(s, "punch");
      const nextL = lineOf(s, "next");
      let punch = null;
      let next = null;
      if (punchL) {
        punch = h("div", "ds-punch", visOuter);
        const pt = h("div", "ds-punch-t", punch);
        const spans = K.tokens(pt, punchL, "ds-kw");
        h("div", "ds-lbl ds-punch-l", punch, tr("NOTED"));
        punch._t = pt;
        punch._spans = spans;
      }
      if (nextL) {
        next = h("div", "ds-next", visOuter);
        h("div", "ds-next-h", next, tr("UP NEXT"));
        const nt = h("div", "ds-next-t", next);
        next._spans = K.tokens(nt, nextL, "tok");
        next._t = nt;
        tape(next, "tc");
      }
      return { s, d, notes, tx, visOuter, vis, ev, punch, next, punchL, nextL };
    });

    /* ---- recap ---- */
    const rc = T("recap");
    const report = h("div", "ds-paper ds-report", camEl);
    h("div", "ds-report-h", report, tr("CASE SUMMARY"));
    h("div", "ds-lbl", report, `${tr("FINDINGS")} · № ${CASE_NO} · ${esc(up(NAME))}`);
    const tkRows = rc.lines.map((line, k) => {
      const r = h("div", "ds-find", report);
      r.style.top = 200 + k * 236 + "px";
      const num = h("div", "ds-find-n", r, String(k + 1));
      const tx = h("div", "ds-find-t", r);
      const spans = K.tokens(tx, line);
      const mk = h("div", "mark", tx);
      const ok = stamp(r, tr("CONFIRMED"), "ds-find-ok");
      return { r, num, tx, spans, mk, line, ok };
    });
    const colSlots = [pick("story", "topic"), pick("person-0", "hq", "logo"), pick("gallery-5", "market", "trends", "gallery-1")].filter((x, i, a) => x && a.indexOf(x) === i);
    const colPics = colSlots.map((sl, k) => {
      const p = print(camEl, sl, 560, 262, { pad: 10, cls: "ds-cpic" });
      p.el.style.left = 1250 + (560 - p.w) / 2 + "px";
      p.el.style.top = 140 + k * 296 + (262 - p.h) / 2 + "px";
      p.el.style.rotate = [-2.5, 2, -1.5][k] + "deg";
      pin(p.el);
      return p;
    });

    /* ---- outro ---- */
    const ou = T("outro");
    const qLine = ou.lines.find((l) => l.id === "outro-0" && /\?/.test(l.tokens.map((x) => x.w).join(" ")));
    const capLines = ou.lines.filter((l) => l !== qLine);
    let qCard = null;
    if (qLine) {
      qCard = h("div", "ds-paper ds-qcard", camEl);
      h("div", "ds-qcard-h", qCard, `<b>${tr("YOUR VERDICT?")}</b>`);
      const qt = h("div", "ds-qcard-t", qCard);
      qCard._spans = K.tokens(qt, qLine);
      qCard._mk = h("div", "mark", qt);
      qCard._t = qt;
      qCard._bub = h("div", "ds-bubble", qCard, `${K.icon("comment")}<span>${tr("Comment")}</span>`);
    }
    const closed = h("div", "ds-cover ds-closed " + (qLine ? "" : "solo"), camEl);
    h("div", "ds-folder-tab", closed, esc(up(NAME)));
    h("div", "ds-cover-k", closed, tr("CASE FILE"));
    const closedName = h("div", "ds-cover-n", closed, esc(NAME));
    h("div", "ds-cover-m", closed, `№ ${CASE_NO} · ${esc(up(B.dateShort))}`);
    const caseClosed = stamp(closed, tr("CASE CLOSED"), "ds-cc");
    const sub = h("div", "ds-sub", camEl);
    const subOff = h("div", "ds-subbtn", sub, `${K.icon("bell")}<span>${tr("Subscribe")}</span>`);
    const subOn = h("div", "ds-subbtn on", sub, `${K.icon("check")}<span>${tr("Subscribed")}</span>`);
    const endline = h("div", "ds-endline", camEl, `${tr("New brief every weekday")} · ${esc(B.channel)}`);

    /* ---- transcript captions for the narrated non-section scenes ---- */
    const capBlocks = ["intro", "workspace", "prep", "board", "outro"].map((id) => [id, strip(transcript, id === "outro" ? capLines : T(id).lines)]);

    /* ===================== measure ===================== */
    await K.ready();
    K.setRoot(camEl);
    K.fit(hkHead, { min: 34, max: 74, maxH: 470 });
    K.fit(cap2, { min: 22, max: 38, maxH: 110 });
    const cap2Boxes = K.wordBoxes(cap2Spans);
    K.fit(big2, { min: 60, max: 210, maxH: 240, maxW: 800 });
    const ring2 = ringAround(big2, card2, 34, 10);
    K.fit(hk3, { min: 40, max: 104, maxH: 430 });
    K.fit(coverName, { min: 40, max: 92, maxH: 120 });
    K.fit(closedName, { min: 34, max: 80, maxH: 110 });
    typed.textContent = B.prompt;
    K.fit(typed, { min: 20, max: 44, maxH: 70, maxW: 860 });
    typed.textContent = "";
    capBlocks.forEach(([, caps]) => caps.forEach((c) => K.fit(c.el, { min: 19, max: 33, maxH: 84 })));
    cards.forEach((c) => K.fit(c.lb, { min: 18, max: 28, maxH: 36 }));
    docs.forEach((dc) => {
      K.fitSection(dc.tx, { titleMin: 34, titleMax: 56, titleMaxH: 200, bodyMin: 20, bodyMax: 31, bottom: 868, gap: 26 });
      if (dc.ev.fit) dc.ev.fit();
      if (dc.punch) K.fit(dc.punch._t, { min: 40, max: 110, maxH: 250 });
      if (dc.next) K.fit(dc.next._t, { min: 26, max: 48, maxH: 150 });
    });
    tkRows.forEach((r) => {
      K.fit(r.tx, { min: 24, max: 40, maxH: 180 });
      r.boxes = K.wordBoxes(r.spans);
      r.rect = K.rectOf(r.r);
    });
    if (qCard) {
      K.fit(qCard._t, { min: 24, max: 40, maxH: 150 });
      qCard._boxes = K.wordBoxes(qCard._spans);
    }
    docs.forEach((dc) => {
      K.measureText(dc.tx);
      Object.values(dc.ev.items).forEach((it) => it.el && (it.rect = K.rectOf(it.el)));
    });
    const goRect = K.rectOf(goBtn);
    const fieldRect = K.rectOf(field);
    const subRect = K.rectOf(sub);

    /* ===================== schedule ===================== */
    loop(lamp, [{ opacity: 1 }, { opacity: 0.82 }, { opacity: 0.97 }, { opacity: 0.88 }, { opacity: 1 }], 0, 5.3);
    loop(fan, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 26, { ease: "linear" });
    K.marquee(track, 50);
    hid(dark);

    // --- hook ---
    const t0 = hb.start;
    const t1 = hb.end;
    det.place(0, 0.001, POD.x, POD.y, 1);
    det.assemble(t0 + 0.55);
    anim(folder, [{ opacity: 0, scale: 1.7, rotate: "-7deg", translate: "0 -60px" }, { opacity: 1, scale: 1, rotate: "-1deg", translate: "0 0" }], t0 + 0.06, 0.3, { ease: "in" });
    cue(t0 + 0.3, "boom", 1);
    shake(t0 + 0.34, 14);
    flash(t0 + 0.5, 0.9, 0.55);
    cue(t0 + 0.5, "click", 1);
    if (hkHero) {
      anim(hkHero.el, [{ opacity: 0, scale: 1.25, rotate: "6deg" }, { opacity: 1, scale: 1, rotate: "-2deg" }], t0 + 0.45, 0.4, { ease: "out" });
      kenBurns(hkHero.img, t0, t1 - t0 + 1, { from: 1.2, to: 1.02 });
    }
    anim(hkPaper, [{ opacity: 0, translate: "120px 30px", rotate: "4deg" }, { opacity: 1, translate: "0 0", rotate: "1deg" }], t0 + 0.55, 0.45);
    if (HL1) typeWords(hkSpans, HL1);
    hid(brk);
    const brkT = HL1 ? Math.min(HL1.end + 0.05, (HL2 ? HL2.start : t1) - 0.6) : t0 + 1.5;
    thud(brk, brkT, { rot: -9, gain: 0.8, amp: 10 });
    det.react(brkT + 0.2, "hmm", { hold: 1.0 });
    hid(card2);
    if (HL2) {
      const a = HL2.start - 0.18;
      anim(folder, [{ opacity: 1, filter: "blur(0px)", scale: 1 }, { opacity: 0.16, filter: "blur(4px)", scale: 0.96 }], a, 0.3, { fill: "forwards" });
      set(card2, { visibility: "visible" }, a);
      anim(card2, [{ opacity: 0, scale: 2.1, rotate: "10deg" }, { opacity: 1, scale: 1, rotate: "-2deg" }], a, 0.32, { ease: "in" });
      cue(a + 0.26, "boom", 1);
      shake(a + 0.3, 16);
      flash(a + 0.28, 0.5, 0.35);
      K.countUp(big2, f1 ? f1.big : big2.textContent, a + 0.1, 0.9);
      drawRing(ring2, HL2.start + 0.95, 0.5);
      K.karaoke(cap2Spans, cap2Boxes, cap2Mark, HL2, { dim: "#b9ad97", ink: "#1d1a16", color: "#c8161d" });
      det.react(HL2.start + 0.25, "wow");
    }
    hid(unsolved);
    hkClips.forEach((c) => hid(c));
    if (HL3) {
      const a = HL3.start - 0.25;
      anim(card2, [{ opacity: 1, translate: "0 0", rotate: "-2deg" }, { opacity: 0, translate: "0 -700px", rotate: "-14deg" }], a, 0.35, { ease: "in", fill: "forwards" });
      anim(folder, [{ opacity: 0.16 }, { opacity: 0 }], a, 0.3, { fill: "forwards" });
      cue(a, "whoosh", 0.8);
      hkClips.forEach((c, k) => {
        const tt = HL3.start + 0.05 + k * Math.min(0.16, (HL3.end - HL3.start) / (hkClips.length * 2.5));
        show(c, tt, 0.3, { scale: 1.8 });
        cue(tt, "blip", 0.5);
      });
      popWords(hk3Spans, HL3);
      const idx = HL3.tokens.findIndex((tk, i) => i > 0 && /[.!?]$/.test(HL3.tokens[i - 1].w));
      const st = idx > 0 ? HL3.tokens[idx].s : HL3.start + 1;
      thud(unsolved, Math.min(HL3.end - 0.3, st + 1.0), { rot: -10, gain: 0.9, amp: 12 });
      det.react(st, "hmm", { hold: 1.1 });
    } else hid(hk3);
    cue(t1 - 0.9, "riser", 0.8);
    anim(hk, [{ scale: 1, filter: "blur(0px)", opacity: 1 }, { scale: 1.3, filter: "blur(16px)", opacity: 0 }], t1 - 0.35, 0.42, { ease: "in", fill: "forwards" });
    flash(t1 - 0.3, 0.85, 0.6);
    cue(t1 - 0.32, "whoosh", 1);
    set(hk, { visibility: "hidden" }, t1 + 0.1);

    // --- boot ---
    const bt = T("boot");
    const b0 = bt.start;
    hid(head);
    hid(rail);
    hid(pod);
    show(head, b0 + 0.1, 0.5, { translate: "0 -40px" });
    show(pod, b0 + 0.2, 0.5, { scale: 0.6 });
    hid(cover);
    show(cover, b0, 0.35, { scale: 1.3, rotate: "4deg" });
    cue(b0 + 0.25, "boom", 0.6);
    shake(b0 + 0.3, 6);
    hid(conf);
    thud(conf, b0 + 0.8, { rot: -12, gain: 0.8 });
    det.hop(b0 + 0.9);

    // --- intro ---
    const it = T("intro");
    const i0 = it.start;
    anim(cover, [{ translate: "0 0", scale: 1 }, { translate: "330px -90px", scale: 0.74 }], i0, 0.8, { ease: "inOut" });
    det.place(i0 + 0.1, 0.9, 640, 470, 1.75, "springSoft");
    anim(pod, [{ opacity: 1 }, { opacity: 0.35 }], i0 + 0.1, 0.4);
    hid(spot);
    show(spot, i0 + 0.3, 0.6);
    iPics.forEach((p, k) => {
      hid(p.el);
      show(p.el, i0 + 0.8 + k * 0.25, 0.4, { scale: 1.5, translate: "0 -60px" });
      cue(i0 + 0.9 + k * 0.25, "click", 0.4);
      kenBurns(p.img, i0, 20);
    });
    det.react(it.lines[0] ? it.lines[0].start + 0.3 : i0 + 1, "yay");
    const L2i = it.lines[1];
    if (L2i) {
      const tk = L2i.tokens;
      det.morph(tk[Math.floor(tk.length * 0.3)].s, "news");
      det.morph(tk[Math.floor(tk.length * 0.55)].s, "search");
      det.morph(tk[Math.floor(tk.length * 0.8)].s, "chart");
    }
    if (it.lines[2]) {
      det.morph(it.lines[2].start - 0.2, "owl");
      det.react(it.lines[2].start + 0.4, "hmm");
    } else det.morph(it.end - 0.8, "owl");

    // --- workspace ---
    const ws = T("workspace");
    const w0 = ws.start;
    anim(cover, [{ opacity: 1, translate: "330px -90px", scale: 0.74 }, { opacity: 0, translate: "900px -90px", scale: 0.74 }], w0, 0.5, { ease: "in", fill: "forwards" });
    set(cover, { visibility: "hidden" }, w0 + 0.5);
    iPics.forEach((p) => hide(p.el, w0 + 0.05, 0.35, { translate: "0 200px" }));
    hide(spot, w0, 0.4);
    det.place(w0 + 0.1, 0.8, POD.x, POD.y, 1, "springSoft");
    anim(pod, [{ opacity: 0.35 }, { opacity: 1 }], w0 + 0.5, 0.4);
    show(rail, w0 + 0.4, 0.5, { translate: "-60px 0" });
    hid(form);
    show(form, w0 + 0.3, 0.6, { translate: "0 80px", rotate: "2deg" });
    cue(w0 + 0.35, "whoosh", 0.6);
    fPics.forEach((p, k) => {
      hid(p.el);
      show(p.el, w0 + 0.9 + k * 0.2, 0.35, { scale: 1.4 });
      kenBurns(p.img, w0, ws.end - w0 + 2);
    });
    const typing = ws.typing || [];
    const tS = typing[0] ?? w0 + 1.5;
    const tE = typing[typing.length - 1] ?? w0 + 2;
    typing.forEach((tt) => cue(tt, "key", 0.8));
    hook((t) => {
      let k = 0;
      while (k < typing.length && typing[k] <= t) k++;
      typed.textContent = B.prompt.slice(0, k);
      caret.style.opacity = t < tS - 0.5 ? 0 : t <= tE + 0.4 || Math.floor(t * 2.4) % 2 === 0 ? 1 : 0;
    });
    det.morph(tS - 0.3, "search");
    cur.to(w0 + 0.6, 0.01, 1500, 1000).show(w0 + 0.7);
    cur.to(w0 + 0.8, 0.8, fieldRect.x + 120, fieldRect.cy + 20);
    const press = tE + 0.45;
    cur.to(press - 0.75, 0.6, goRect.cx, goRect.cy);
    Q(press, () => cur.click(press, "enter"));
    anim(goBtn, [{ scale: 1 }, { scale: 0.9 }, { scale: 1.04 }, { scale: 1 }], press - 0.04, 0.35, { ease: "inOut" });
    hid(filed);
    thud(filed, press + 0.25, { rot: -14, gain: 0.7 });
    det.morph(press + 0.3, "owl");
    det.react(press + 0.5, "yay");

    // --- prep ---
    const pr = T("prep");
    const p0 = pr.start;
    const p1 = pr.end;
    hide(form, p0, 0.45, { translate: "0 -120px" });
    hid(log);
    show(log, p0 + 0.2, 0.5, { translate: "-100px 0", rotate: "-2deg" });
    const work0 = p0 + 0.7;
    const work1 = p1 - 1.2;
    const per = (work1 - work0) / steps.length;
    steps.forEach((st, k) => {
      const a = work0 + k * per;
      const b = a + per;
      hid(st.ok);
      anim(st.el, [{ opacity: 0.35 }, { opacity: 1 }], a - 0.1, 0.3);
      anim(st.box, [{ backgroundColor: "rgba(255,214,0,0)" }, { backgroundColor: "rgba(255,214,0,0.5)" }], a, 0.3);
      thud(st.ok, b - 0.1, { rot: -10, from: 2, gain: 0.35, shake: false, sound: "tick" });
      det.morph(a + 0.05, st.shape);
      hook((t) => (st.ct.textContent = t < a ? "–" : `${Math.round(easeOut(prog(t, a, b)) * st.n)}`));
    });
    det.morph(work1 + 0.3, "check");
    det.morph(p1 - 0.2, "owl");
    hid(feedWrap);
    set(feedWrap, { visibility: "visible" }, p0 + 0.3);
    anim(feedWrap, [{ opacity: 0 }, { opacity: 1 }], p0 + 0.3, 0.2);
    const fStep = Math.min(0.7, (work1 - work0) / Math.max(1, feed.length));
    feed.forEach((c, k) => {
      const a = work0 - 0.3 + k * fStep;
      anim(c, [{ opacity: 0, translate: `${300 - (k % 3) * 120}px -500px`, scale: 1.3 }, { opacity: 1, translate: "0 0", scale: 1 }], a, 0.45, { ease: "out" });
      cue(a + 0.35, "blip", 0.4);
    });

    // --- board ---
    const bd = T("board");
    const bb = bd.start;
    hide(log, bb, 0.4, { translate: "-200px 0" });
    hide(feedWrap, bb, 0.4, { translate: "300px 0" });
    hid(board);
    show(board, bb + 0.2, 0.5, { scale: 1.06 });
    cue(bb + 0.25, "whoosh", 0.7);
    const sPaths = K.$$("path", strings);
    cards.forEach((c, i) => {
      const a = bb + 0.45 + i * 0.16;
      anim(c.card, [{ opacity: 0, translate: "0 -120px", scale: 1.25 }, { opacity: 1, translate: "0 0", scale: 1 }], a, 0.4, { ease: "out" });
      cue(a + 0.3, "pop", 0.35);
      if (c.pr) kenBurns(c.pr.img, a, total - a);
      hid(c.filedSt);
    });
    sPaths.forEach((p, k) => anim(p, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], bb + 0.9 + k * 0.18, 0.5, { ease: "inOut" }));
    cur.to(bb + 0.3, 0.7, 1300, 700);
    const BL1 = bd.lines[0];
    const mk = (BL1 && BL1.marks) || [];
    const rect = (c) => ({ x: 300 + c.x, y: 110 + c.y, w: c.w, h: c.h });
    mk.forEach((m) => {
      const ci = secs.findIndex((s) => s.id === m.key);
      if (ci < 0) return;
      const c = cards[ci];
      const t = (BL1.tokens[m.at] || BL1.tokens[0]).s;
      const r = rect(c);
      cur.to(t - 0.5, 0.5, r.x + r.w * 0.66, r.y + r.h * 0.6);
      drawRing(c.ringEl, t - 0.05, 0.45);
      anim(c.ringEl.el, [{ opacity: 1 }, { opacity: 0 }], t + 1.0, 0.4, { fill: "forwards" });
      anim(c.card, [{ scale: 1 }, { scale: 1.04 }, { scale: 1 }], t - 0.05, 0.6, { ease: "inOut" });
      anim(rows[ci].hl, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], t - 0.05, 1.1);
    });
    det.morph(bd.lines[0] ? bd.lines[0].start + 0.2 : bb + 1, "eye");
    det.morph(bd.end - 0.7, "owl");
    if (bd.lines[1]) det.react(bd.lines[1].start, "fire");

    // --- sections ---
    const ENTER = ["slide", "drop", "flip", "whip"];
    docs.forEach((dc, i) => {
      const s = dc.s;
      const blk = T(`sec-${i}`);
      const S = blk.start;
      const Ee = blk.end;
      const c = cards[i];
      const r = rect(c);
      hid(dc.d);
      // click the card on the board
      cur.to(S + 0.05, 0.6, r.x + r.w * 0.5, r.y + r.h * 0.45);
      Q(S + 0.75, () => cur.click(S + 0.75));
      anim(c.card, [{ scale: 1 }, { scale: 0.95 }, { scale: 1.06 }], S + 0.72, 0.25);
      const o0 = S + 0.95;
      anim(board, [{ opacity: 1, scale: 1, filter: "blur(0px)" }, { opacity: 0, scale: 1.08, filter: "blur(6px)" }], o0, 0.45, { fill: "forwards", ease: "in" });
      set(board, { visibility: "hidden" }, o0 + 0.45);
      anim(c.card, [{ scale: 1.06 }, { scale: 1 }], o0 + 0.5, 0.01);
      // rail
      anim(rows[i].hl, [{ opacity: 0 }, { opacity: 1 }], o0, 0.3);
      anim(rows[i].r, [{ translate: "0 0" }, { translate: "8px 0" }], o0, 0.3);
      // document entrance
      set(dc.d, { visibility: "visible", opacity: 1 }, o0);
      const kind = ENTER[i % ENTER.length];
      const nFrom = kind === "slide" ? { translate: "-700px 0", rotate: "-4deg" } : kind === "drop" ? { translate: "0 -1100px", rotate: "6deg" } : kind === "flip" ? { rotate: "y 80deg", translate: "-200px 0" } : { translate: "-1500px 0", filter: "blur(14px)" };
      const vFrom = kind === "slide" ? { translate: "900px 0", rotate: "4deg" } : kind === "drop" ? { translate: "0 -1100px", rotate: "-5deg" } : kind === "flip" ? { rotate: "y -80deg", translate: "200px 0" } : { translate: "1500px 0", filter: "blur(14px)" };
      const toOf = (f) => Object.fromEntries(Object.keys(f).map((k) => [k, k === "translate" ? "0 0" : k === "filter" ? "blur(0px)" : k === "rotate" ? (String(f[k]).startsWith("y") ? "y 0deg" : "0deg") : 1]));
      anim(dc.notes, [{ opacity: 0, ...nFrom }, { opacity: 1, ...toOf(nFrom) }], o0 + 0.05, 0.55, { ease: kind === "drop" ? "in" : "out" });
      anim(dc.visOuter, [{ opacity: 0, ...vFrom }, { opacity: 1, ...toOf(vFrom) }], o0 + 0.15, 0.6, { ease: kind === "drop" ? "in" : "out" });
      cue(o0 + 0.1, "whoosh", 0.8);
      if (kind === "drop") {
        cue(o0 + 0.6, "boom", 0.6);
        shake(o0 + 0.62, 8);
      }
      K.karaokeText(dc.tx, "#c8161d");
      dc.tx.paras.forEach((p, k) => anim(p.p, [{ opacity: 0 }, { opacity: 1 }], o0 + 0.5 + k * 0.08, 0.4));
      // detective
      det.morph(dc.tx.tLine.start - 0.1, K.KIND_SHAPE[s.kind] || "owl");
      det.react(dc.tx.tLine.start + 0.5, K.KIND_REACT[s.kind] || "hmm");
      const backOwl = dc.tx.paras[0] ? dc.tx.paras[0].line.start + 0.2 : dc.tx.tLine.end + 0.3;
      det.morph(backOwl, "owl");
      // twist: lights out, spotlight on the evidence
      if (s.kind === "twist") {
        const tl = lineOf(s, "twist") || (dc.tx.paras[0] && dc.tx.paras[0].line);
        const dk = dc.tx.tLine.start - 0.2;
        set(dark, { visibility: "visible" }, dk);
        anim(dark, [{ opacity: 0 }, { opacity: 1 }], dk, 0.5);
        cue(dk, "boom", 0.5);
        anim(lamp, [{ filter: "brightness(1)" }, { filter: "brightness(0.2)" }], dk, 0.4, { fill: "forwards" });
        anim(hud, [{ opacity: 1 }, { opacity: 0.3 }], dk, 0.4, { fill: "forwards" });
        anim(dc.notes, [{ filter: "brightness(1)" }, { filter: "brightness(0.78)" }], dk, 0.4, { fill: "forwards" });
        if (tl) {
          cue(tl.start - 0.9, "tick", 0.6);
          cue(tl.start - 0.45, "tick", 0.7);
          det.react(tl.start + 0.1, "wow", { hold: 1.6 });
          const off = (dc.nextL ? dc.nextL.start : Ee - 1.2) - 0.1;
          anim(dark, [{ opacity: 1 }, { opacity: 0 }], off, 0.5, { fill: "forwards" });
          set(dark, { visibility: "hidden" }, off + 0.5);
          anim(lamp, [{ filter: "brightness(0.2)" }, { filter: "brightness(1)" }], off, 0.5, { fill: "forwards" });
          anim(hud, [{ opacity: 0.3 }, { opacity: 1 }], off, 0.5, { fill: "forwards" });
          anim(dc.notes, [{ filter: "brightness(0.78)" }, { filter: "brightness(1)" }], off, 0.5, { fill: "forwards" });
        }
      }
      // evidence cues (cursor points at what's being talked about)
      runCues(s, dc.ev, dc.tx.paras, dc.tx.tLine.start + 0.9, (key, item, t) => {
        if (item.rect) cur.to(t - 0.45, 0.6, Math.min(1800, item.rect.x + item.rect.w * 0.8), item.rect.y + Math.min(item.rect.h * 0.5, 90));
      });
      if (s.kind === "watch" && dc.ev.items.__impact) {
        const im = dc.ev.items.__impact;
        show(im.memo, im.line.start - 0.35, 0.45, { translate: "0 -60px", rotate: "-3deg" });
        cue(im.line.start - 0.3, "whoosh", 0.6);
        K.karaoke(im.spans, im.boxes, im.mk, im.line, { dim: "#bcb09a", ink: "#1d1a16", color: "#c8161d" });
        det.react(im.line.start + 0.3, "hmm");
      }
      // punchline stamp
      if (dc.punch && dc.punchL) {
        const pl = dc.punchL;
        const a = pl.start - 0.15;
        const z = pl.end + 0.35;
        anim(dc.vis, [{ opacity: 1, filter: "blur(0px)" }, { opacity: 0.14, filter: "blur(3px)" }], a - 0.05, 0.2);
        hid(dc.punch);
        thud(dc.punch, a, { rot: -5, from: 2.4, gain: 1, amp: 12 });
        dc.punch._spans.forEach((sp, k) => anim(sp, [{ opacity: 0.25 }, { opacity: 1 }], pl.tokens[k].s - 0.05, 0.12));
        det.react(pl.start + 0.1, ["wow", "fire", "oops", "yay"][i % 4]);
        flash(a + 0.22, 0.3, 0.3);
        anim(dc.punch, [{ opacity: 1, translate: "0 0", scale: 1 }, { opacity: 0, translate: "0 -80px", scale: 0.8 }], z, 0.3, { fill: "forwards", ease: "in" });
        set(dc.punch, { visibility: "hidden" }, z + 0.3);
        anim(dc.vis, [{ opacity: 0.14, filter: "blur(3px)" }, { opacity: 1, filter: "blur(0px)" }], z, 0.3);
      }
      // up next sticky note
      if (dc.next && dc.nextL) {
        const nl = dc.nextL;
        const a = nl.start - 0.3;
        anim(dc.vis, [{ opacity: 1, filter: "blur(0px)" }, { opacity: 0.16, filter: "blur(3px)" }], a, 0.3, { fill: "forwards" });
        hid(dc.next);
        set(dc.next, { visibility: "visible" }, a);
        anim(dc.next, [{ opacity: 0, translate: "700px 60px", rotate: "18deg" }, { opacity: 1, translate: "0 0", rotate: "3deg" }], a, 0.45, { ease: "out" });
        cue(a, "whoosh", 0.7);
        dc.next._spans.forEach((sp, k) => anim(sp, [{ opacity: 0.28 }, { opacity: 1 }], nl.tokens[k].s, 0.1));
        det.react(nl.start + 0.2, "hmm", { hold: 0.9 });
      }
      // exit
      const x0 = Ee - 0.85;
      anim(dc.d, [{ opacity: 1, translate: "0 0", scale: 1 }, { opacity: 0, translate: i % 2 ? "0 -160px" : "-260px 0", scale: 0.94 }], x0, 0.4, { ease: "in", fill: "forwards" });
      set(dc.d, { visibility: "hidden" }, x0 + 0.4);
      cue(x0, "whoosh", 0.5);
      set(board, { visibility: "visible" }, x0 + 0.2);
      anim(board, [{ opacity: 0, scale: 0.94, filter: "blur(6px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], x0 + 0.2, 0.45, { fill: "forwards" });
      thud(c.filedSt, Ee - 0.2, { rot: -12, from: 2, gain: 0.45, amp: 3 });
      anim(rows[i].hl, [{ opacity: 1 }, { opacity: 0 }], Ee - 0.2, 0.3);
      anim(rows[i].r, [{ translate: "8px 0" }, { translate: "0 0" }], Ee - 0.2, 0.3);
      anim(rows[i].ck, [{ opacity: 0, scale: 2 }, { opacity: 1, scale: 1 }], Ee - 0.2, 0.3, { ease: "in" });
    });

    // --- recap ---
    const rc0 = rc.start;
    hide(board, rc0, 0.45, { translate: "0 -80px" });
    hid(report);
    show(report, rc0 + 0.25, 0.55, { translate: "-160px 0", rotate: "-3deg" });
    cue(rc0 + 0.3, "whoosh", 0.6);
    colPics.forEach((p, k) => {
      hid(p.el);
      show(p.el, rc0 + 0.6 + k * 0.25, 0.4, { scale: 1.4, rotate: "8deg" });
      cue(rc0 + 0.7 + k * 0.25, "click", 0.4);
      kenBurns(p.img, rc0, rc.end - rc0 + 1);
    });
    tkRows.forEach((r) => {
      hid(r.ok);
      K.karaoke(r.spans, r.boxes, r.mk, r.line, { dim: "#bcb09a", ink: "#1d1a16", color: "#c8161d" });
      thud(r.ok, r.line.end - 0.1, { rot: -10, from: 2, gain: 0.5, amp: 4 });
      anim(r.num, [{ backgroundColor: "#1d1a16" }, { backgroundColor: "#c8161d" }], r.line.start, 0.3);
      cur.to(r.line.start - 0.5, 0.6, r.rect.x + r.rect.w - 120, r.rect.y + 70);
    });
    det.morph(rc0 + 0.8, "check");
    det.morph(rc.end - 0.8, "owl");

    // --- outro ---
    const o0 = ou.start;
    hide(report, o0, 0.45, { translate: "-200px 0" });
    colPics.forEach((p) => hide(p.el, o0, 0.4, { translate: "200px 0" }));
    hide(rail, o0, 0.4, { translate: "-80px 0" });
    anim(pod, [{ opacity: 1 }, { opacity: 0 }], o0, 0.4, { fill: "forwards" });
    det.place(o0 + 0.1, 1.0, 560, 470, 1.6, "springSoft");
    set(spot, { translate: "-80px 0" }, o0 + 0.2);
    show(spot, o0 + 0.3, 0.6);
    hid(closed);
    show(closed, o0 + 0.4, 0.5, { translate: "300px 0", rotate: "6deg" });
    hid(caseClosed);
    const ccT = (ou.lines.find((l) => l !== qLine) || ou.lines[0]).start;
    thud(caseClosed, ccT + 0.15, { rot: -12, gain: 1, amp: 12 });
    det.react(ccT + 0.4, "yay");
    if (qCard) {
      hid(qCard);
      show(qCard, qLine.start - 0.4, 0.45, { translate: "0 -100px", rotate: "-4deg" });
      K.karaoke(qCard._spans, qCard._boxes, qCard._mk, qLine, { dim: "#bcb09a", ink: "#1d1a16", color: "#c8161d" });
      const cm = qLine.tokens.find((x) => /^comment/i.test(x.w));
      anim(qCard._bub, [{ scale: 1 }, { scale: 1.2 }, { scale: 1 }], (cm ? cm.s : qLine.end) - 0.05, 0.4, { ease: "inOut" });
      cue(cm ? cm.s : qLine.end, "pop", 0.6);
      det.react(qLine.start + 0.3, "hmm");
    }
    const last = ou.lines[ou.lines.length - 1];
    const si = last.tokens.findIndex((x) => /subscri|सब्सक्राइब/i.test(x.w));
    const subT = si >= 0 ? last.tokens[si].s : last.start + 0.6;
    hid(sub);
    show(sub, Math.min(subT - 0.9, last.start), 0.45, { scale: 0.6 });
    cur.to(subT - 0.75, 0.6, subRect.cx + 30, subRect.cy + 8);
    Q(subT, () => cur.click(subT));
    anim(subOff, [{ opacity: 1 }, { opacity: 0 }], subT + 0.05, 0.15, { fill: "forwards" });
    hid(subOn);
    thud(subOn, subT + 0.05, { rot: -3, from: 1.8, gain: 0.5, amp: 5, sound: "chime" });
    Q(subT + 0.1, () => K.burst(camEl, subRect.cx, subRect.cy, subT + 0.1, { n: 26, dist: 240, colors: ["#c8161d", "#ffd24d", "#f3ecdb"] }));
    det.morph(subT + 0.15, "check");
    det.react(subT + 0.3, "love");
    det.morph(subT + 1.4, "owl");
    hid(endline);
    show(endline, subT + 0.6, 0.5, { translate: "0 12px" });
    set(fade, { opacity: 0 }, 0);
    anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.9, 0.9, { ease: "linear", fill: "forwards" });

    // transcripts
    capBlocks.forEach(([id, caps]) => playStrip(caps, id === "outro" ? null : T(id).end - 0.1));
  }

  /* ===================================================================================== VERTICAL 9:16 */
  async function vertical() {
    h("div", "ds-desk", stage);
    const lamp = h("div", "ds-lamp see-through qa-skip", stage);
    const fan = h("div", "ds-fan see-through qa-skip", stage);
    K.particles(stage, { n: 30, w: 1080, h: 1920, colors: ["#ffe2b0", "#fff4dc"], min: 2, max: 7, period: 10, drift: 140, rise: 140, cls: "ds-dust", seed: "dustv" });
    const camEl = h("div", "cam ds-cam", stage);
    shakeEl = camEl;
    const hud = h("div", "ds-hud", stage);
    const head = h("div", "ds-vhead", hud);
    h("div", "ds-tab", head, `<b>${tr("CASE FILE")}</b> № ${CASE_NO}`);
    const counter = h("div", "ds-vcount", head);
    const pod = h("div", "ds-pod ds-vpod", hud);
    h("div", "ds-pod-glow", pod);
    h("div", "ds-plate", pod, `${tr("DET.")} ${esc(up(B.host))}`);
    const tray = h("div", "ds-vtray", hud);
    const POD = { x: 175, y: 1505 };
    const det = detective(stage, 200);
    const cur = K.cursor(stage, { fill: "#1d1a16" });
    flashEl = h("div", "ds-flash", stage);
    const fade = h("div", "ds-fade", stage);
    const caps = h("div", "ds-vcaps", stage);
    const DOC = { x: 60, y: 310, w: 880, h: 840 };

    /* chunked captions (2–3 lines, big) */
    function chunks(line) {
      const out = [];
      let cur2 = [];
      let len = 0;
      line.tokens.forEach((tk, i) => {
        const L = tk.w.length + 1;
        if (cur2.length && (len + L > 34 || cur2.length >= 7)) (out.push(cur2), (cur2 = []), (len = 0));
        cur2.push(i);
        len += L;
        if (/[.!?]$/.test(tk.w) && len > 14 && i < line.tokens.length - 1) (out.push(cur2), (cur2 = []), (len = 0));
      });
      if (cur2.length) out.push(cur2);
      return out;
    }
    const capEls = [];
    function capLine(line, endT) {
      const parts = chunks(line);
      parts.forEach((idx, k) => {
        const el = h("div", "ds-vcap", caps);
        const spans = idx.map((i, j) => {
          const tk = line.tokens[i];
          const sp = h("span", "tok" + (tk.em ? " em" : ""), el);
          sp.textContent = tk.w;
          if (j < idx.length - 1) el.appendChild(document.createTextNode(" "));
          return sp;
        });
        const a = line.tokens[idx[0]].s - 0.12;
        const nextStart = k < parts.length - 1 ? line.tokens[parts[k + 1][0]].s - 0.12 : endT;
        capEls.push({ el, spans, idx, line, a, b: nextStart });
      });
    }
    const allLines = [];
    const hb = T("hook");
    hb.lines.forEach((l) => allLines.push(l));
    secs.forEach((s, i) => T(`sec-${i}`).lines.forEach((l) => allLines.push(l)));
    T("outro").lines.forEach((l) => allLines.push(l));
    allLines.forEach((l, k) => capLine(l, allLines[k + 1] ? Math.min(allLines[k + 1].start - 0.12, l.end + 0.9) : total - 0.3));

    /* hook */
    const hk = h("div", "ds-vhook", camEl);
    const [HL1, HL2, HL3] = hb.lines;
    const f1 = (B.facts || [])[1];
    const hfold = h("div", "ds-vfold", hk);
    h("div", "ds-folder-tab", hfold, esc(up(NAME)));
    const heroSlot = pick("story", "topic", "hq", "logo");
    const hHero = heroSlot ? print(hfold, heroSlot, 820, 640, { pad: 14, credit: true }) : null;
    if (hHero) {
      hHero.el.style.left = (880 - hHero.w) / 2 + "px";
      hHero.el.style.top = 60 + (660 - hHero.h) / 2 + "px";
      tape(hHero.el, "tl");
      tape(hHero.el, "tr");
    }
    const hBrk = stamp(hfold, tr("BREAKING"), "ds-brk v");
    const hCard = h("div", "ds-index ds-vhcard " + (f1 ? f1.tone : "flat"), hk);
    h("div", "ds-lbl", hCard, `${tr("EXHIBIT")} 1 — ${tr("THE NUMBER")}`);
    const hBig = h("div", "ds-index-n", hCard, esc(f1 ? f1.big : (HL2 && HL2.tokens.find((x) => x.em) || { w: "!" }).w));
    h("div", "ds-index-s", hCard, esc(up(f1 ? f1.small : "")));
    const hTwist = stamp(hk, tr("TWIST?"), "ds-vtw");

    /* beats */
    const dark = h("div", "ds-dark see-through qa-skip", camEl);
    const beats = secs.map((s, i) => {
      const d = h("div", `ds-paper ds-vdoc k-${s.kind}`, camEl);
      h("i", "ds-clipper big", d);
      h("div", "ds-lbl red ds-vdoc-k", d, `${tr("EXHIBIT")} ${LET[i]} · ${esc(up(s.label))}`);
      const title = h("div", "ds-vdoc-t", d);
      const tLine = LINES[s.title.id];
      const tSpans = K.tokens(title, tLine);
      const tMark = h("div", "mark", title);
      const vis = h("div", "ds-vvis", d);
      const ev = buildEvidence(s, vis, 800, 610, { big: 1.1 });
      const punchL = lineOf(s, "punch");
      let punch = null;
      if (punchL) {
        punch = h("div", "ds-punch v", camEl);
        const pt = h("div", "ds-punch-t", punch);
        punch._spans = K.tokens(pt, punchL, "ds-kw");
        punch._t = pt;
        h("div", "ds-lbl ds-punch-l", punch, tr("NOTED"));
      }
      return { s, d, title, tLine, tSpans, tMark, vis, ev, punch, punchL };
    });

    /* evidence tray beside the detective: fresh photos every beat */
    const pool = ["gallery-0", "gallery-1", "gallery-2", "gallery-3", "gallery-4", "gallery-5", "gallery-6", "topic", "hq", "trends", "person-0", "person-1", "person-2", "story"].filter((x) => IMG[x]);
    const trayGroups = pool.length
      ? [-1, ...secs.map((_, i) => i)].map((gi, k) => {
          const g = h("div", "ds-vtray-g", tray);
          const sl = [pool[(2 * k) % pool.length], pool[(2 * k + 1) % pool.length]].filter((x, j, a) => a.indexOf(x) === j);
          const ps = sl.map((x, j) => {
            const p = print(g, x, sl.length > 1 ? 290 : 600, 188, { pad: 8 });
            p.el.style.left = (sl.length > 1 ? j * 320 + (290 - p.w) / 2 : (600 - p.w) / 2) + "px";
            p.el.style.top = (192 - p.h) / 2 + "px";
            p.el.style.rotate = (j ? 3 : -3) + "deg";
            pin(p.el);
            return p;
          });
          return { gi, g, ps };
        })
      : [];

    /* outro: case closed + CTA */
    const ou = T("outro");
    const closed = h("div", "ds-cover ds-vclosed", camEl);
    h("div", "ds-folder-tab", closed, esc(up(NAME)));
    h("div", "ds-cover-k", closed, tr("CASE FILE"));
    const closedName = h("div", "ds-cover-n", closed, esc(NAME));
    const cc = stamp(closed, tr("CASE CLOSED"), "ds-cc v");
    const ctaC = K.cta(stage, { x: 90, y: 860, w: 800 });

    /* ===================== measure ===================== */
    await K.ready();
    K.setRoot(camEl);
    capEls.forEach((c) => {
      K.fit(c.el, { min: 46, max: 76, maxH: 262 });
      c.el.style.top = Math.max(0, (262 - c.el.offsetHeight) / 2) + "px";
    });
    K.fit(hBig, { min: 60, max: 190, maxH: 220, maxW: 720 });
    const hRing = ringAround(hBig, hCard, 30, 10);
    K.fit(closedName, { min: 40, max: 86, maxH: 110 });
    beats.forEach((b) => {
      K.fit(b.title, { min: 44, max: 70, maxH: 90 });
      b.tBoxes = K.wordBoxes(b.tSpans);
      if (b.ev.fit) b.ev.fit();
      if (b.punch) K.fit(b.punch._t, { min: 50, max: 120, maxH: 300 });
    });
    K.ctaBursts(ctaC, stage);

    /* ===================== schedule ===================== */
    loop(lamp, [{ opacity: 1 }, { opacity: 0.8 }, { opacity: 0.96 }, { opacity: 0.86 }, { opacity: 1 }], 0, 5.3);
    loop(fan, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 26, { ease: "linear" });
    hid(dark);
    capEls.forEach((c) => {
      hid(c.el);
      set(c.el, { visibility: "visible" }, c.a);
      anim(c.el, [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], c.a, 0.14);
      c.spans.forEach((sp, j) => anim(sp, [{ opacity: 0.32 }, { opacity: 1 }], c.line.tokens[c.idx[j]].s - 0.02, 0.08));
      anim(c.el, [{ opacity: 1 }, { opacity: 0 }], c.b, 0.1, { fill: "forwards" });
      set(c.el, { visibility: "hidden" }, c.b + 0.1);
    });
    det.place(0, 0.001, POD.x, POD.y, 1);
    det.assemble(0.25);
    hid(head);
    show(head, 0.3, 0.4, { translate: "0 -30px" });

    // hook
    const h0 = hb.start;
    const h1 = hb.end;
    anim(hfold, [{ opacity: 0, scale: 1.6, rotate: "-8deg" }, { opacity: 1, scale: 1, rotate: "-1deg" }], h0 + 0.02, 0.28, { ease: "in" });
    cue(h0 + 0.25, "boom", 1);
    shake(h0 + 0.28, 16);
    flash(h0 + 0.4, 0.9, 0.5);
    cue(h0 + 0.42, "click", 1);
    if (hHero) kenBurns(hHero.img, h0, h1 - h0 + 1, { from: 1.2, to: 1.02 });
    hid(hBrk);
    thud(hBrk, HL1 ? Math.min(HL1.start + 0.8, (HL2 ? HL2.start : h1) - 0.5) : h0 + 1, { rot: -10, gain: 0.9, amp: 12 });
    det.react(HL1 ? HL1.start + 0.4 : 0.6, "wow");
    hid(hCard);
    if (HL2) {
      const a = HL2.start - 0.15;
      anim(hfold, [{ opacity: 1, filter: "blur(0px)" }, { opacity: 0.2, filter: "blur(4px)" }], a, 0.3, { fill: "forwards" });
      set(hCard, { visibility: "visible" }, a);
      anim(hCard, [{ opacity: 0, scale: 2.1, rotate: "10deg" }, { opacity: 1, scale: 1, rotate: "-2deg" }], a, 0.3, { ease: "in" });
      cue(a + 0.25, "boom", 1);
      shake(a + 0.28, 16);
      K.countUp(hBig, f1 ? f1.big : hBig.textContent, a + 0.1, 0.8);
      drawRing(hRing, HL2.start + 0.8, 0.45);
      det.react(HL2.start + 0.2, "money");
    }
    hid(hTwist);
    if (HL3) {
      thud(hTwist, HL3.start + 0.2, { rot: -8, gain: 1, amp: 14 });
      det.react(HL3.start + 0.3, "hmm");
    }
    anim(hk, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -900px" }], h1 - 0.3, 0.35, { ease: "in", fill: "forwards" });
    set(hk, { visibility: "hidden" }, h1 + 0.1);
    cue(h1 - 0.3, "whoosh", 1);

    // tray photos
    trayGroups.forEach((tg) => {
      const a = tg.gi < 0 ? 0.6 : T(`sec-${tg.gi}`).start + 0.35;
      const z = tg.gi < 0 ? hb.end - 0.25 : T(`sec-${tg.gi}`).end - 0.3;
      hid(tg.g);
      set(tg.g, { visibility: "visible", opacity: 1 }, a);
      tg.ps.forEach((p, j) => {
        anim(p.el, [{ opacity: 0, translate: "260px 0", rotate: "25deg" }, { opacity: 1, translate: "0 0", rotate: `${j ? 3 : -3}deg` }], a + j * 0.15, 0.4, { ease: "out" });
        kenBurns(p.img, a, z - a + 0.5);
      });
      cue(a + 0.1, "click", 0.35);
      anim(tg.g, [{ opacity: 1 }, { opacity: 0 }], z, 0.2, { fill: "forwards" });
      set(tg.g, { visibility: "hidden" }, z + 0.2);
    });

    // beats: one document per beat sliding up
    beats.forEach((b, i) => {
      const s = b.s;
      const blk = T(`sec-${i}`);
      const S = blk.start;
      const Ee = blk.end;
      hid(b.d);
      set(b.d, { visibility: "visible" }, S - 0.05);
      const from = i % 2 ? { translate: "0 1400px", rotate: "5deg" } : { translate: "0 1400px", rotate: "-5deg" };
      anim(b.d, [{ opacity: 1, ...from }, { opacity: 1, translate: "0 0", rotate: `${i % 2 ? 0.8 : -0.8}deg` }], S - 0.05, 0.45, { ease: "out" });
      cue(S, "whoosh", 0.8);
      hook((t) => {
        if (t >= S - 0.05 && t < Ee) counter.textContent = `${tr("EXHIBIT")} ${String(i + 1).padStart(2, "0")} / ${String(N).padStart(2, "0")}`;
      });
      K.karaoke(b.tSpans, b.tBoxes, b.tMark, b.tLine, { dim: "#bcb09a", ink: "#1d1a16", color: "#c8161d" });
      det.morph(b.tLine.start - 0.05, K.KIND_SHAPE[s.kind] || "owl");
      det.react(b.tLine.start + 0.3, K.KIND_REACT[s.kind] || "hmm");
      const firstL = s.lines[0] ? LINES[s.lines[0].id] : null;
      det.morph(firstL ? firstL.start + 0.3 : b.tLine.end + 0.3, "owl");
      const paras = s.lines.map((l) => ({ cue: l.cue, line: LINES[l.id] }));
      if (s.kind === "twist") {
        const dk = b.tLine.start - 0.2;
        set(dark, { visibility: "visible" }, dk);
        anim(dark, [{ opacity: 0 }, { opacity: 1 }], dk, 0.4);
        anim(lamp, [{ filter: "brightness(1)" }, { filter: "brightness(0.2)" }], dk, 0.4, { fill: "forwards" });
        cue(dk, "boom", 0.5);
        const tl = lineOf(s, "twist");
        if (tl) det.react(tl.start + 0.1, "wow", { hold: 1.5 });
        anim(dark, [{ opacity: 1 }, { opacity: 0 }], Ee - 0.4, 0.4, { fill: "forwards" });
        set(dark, { visibility: "hidden" }, Ee);
        anim(lamp, [{ filter: "brightness(0.2)" }, { filter: "brightness(1)" }], Ee - 0.4, 0.4, { fill: "forwards" });
      }
      runCues(s, b.ev, paras, b.tLine.end + 0.1);
      if (s.kind === "watch" && b.ev.items.__impact) {
        const im = b.ev.items.__impact;
        show(im.memo, im.line.start - 0.3, 0.4, { translate: "0 -60px", rotate: "-3deg" });
        K.karaoke(im.spans, im.boxes, im.mk, im.line, { dim: "#bcb09a", ink: "#1d1a16", color: "#c8161d" });
        det.react(im.line.start + 0.3, "hmm");
      }
      if (b.punch && b.punchL) {
        const pl = b.punchL;
        const a = pl.start - 0.12;
        const z = Math.min(pl.end + 0.4, Ee - 0.3);
        anim(b.vis, [{ opacity: 1 }, { opacity: 0.15 }], a, 0.2);
        hid(b.punch);
        thud(b.punch, a, { rot: -6, from: 2.4, gain: 1, amp: 14 });
        b.punch._spans.forEach((sp, k) => anim(sp, [{ opacity: 0.25 }, { opacity: 1 }], pl.tokens[k].s - 0.05, 0.12));
        det.react(pl.start + 0.1, ["wow", "fire", "oops", "yay"][i % 4]);
        anim(b.punch, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.8 }], z, 0.25, { fill: "forwards" });
        set(b.punch, { visibility: "hidden" }, z + 0.25);
        anim(b.vis, [{ opacity: 0.15 }, { opacity: 1 }], z, 0.25);
      }
      const xo = Ee - 0.3;
      anim(b.d, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -1300px" }], xo, 0.35, { ease: "in", fill: "forwards" });
      set(b.d, { visibility: "hidden" }, xo + 0.35);
    });

    // outro
    const o0 = ou.start;
    hid(closed);
    show(closed, o0 - 0.05, 0.4, { translate: "0 1200px" });
    hid(cc);
    thud(cc, o0 + 0.45, { rot: -12, gain: 1, amp: 14 });
    det.react(o0 + 0.6, "yay");
    Object.entries(ctaC.btns).forEach(([k, bt]) => {
      const r = K.rectOf(bt.el);
      cur.to(bt.t - 0.55, 0.45, r.cx + 30, r.cy + 10);
      Q(bt.t, () => cur.click(bt.t, "click"));
      if (k === "subscribe") {
        det.morph(bt.t + 0.1, "check");
        det.react(bt.t + 0.3, "love");
        det.morph(bt.t + 1.3, "owl");
      } else det.hop(bt.t + 0.1);
    });
    cur.to(o0, 0.01, 900, 1700).show(o0 + 0.3);
    set(fade, { opacity: 0 }, 0);
    anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.5, 0.5, { ease: "linear", fill: "forwards" });
  }
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
