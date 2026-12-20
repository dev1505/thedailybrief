/*
 * Expo template: a product-launch keynote / brand expo. A huge LED wall with flowing light, sweeping beams,
 * pedestals and booths. The pixel owl is the tour guide, hovering on its own glowing drone pad.
 * 16:9: lights-out cold open → stage boot → check-in kiosk → booth set-up → expo floor map → one booth per section
 * (drone dive from the map) → exit hall → confetti finale. 9:16: vertical launch stage with fast booth beats.
 */
(async function () {
  const { anim, set, loop, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, LINES, total, IMG, h, esc, icon, mono, soft, tr, tokens, image, kenBurns } = K;
  const V = K.VERTICAL;
  const W = K.W;
  const H = K.H;
  const F = V ? 1.3 : 1;

  /* ---------- colour: a bright neon variant of the accent for the dark stage ---------- */
  function neonOf(hex) {
    const n = parseInt(String(hex || "#2258e5").replace("#", "").padEnd(6, "0").slice(0, 6), 16);
    const r = ((n >> 16) & 255) / 255;
    const g = ((n >> 8) & 255) / 255;
    const b = (n & 255) / 255;
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const l = (mx + mn) / 2;
    let hh = 0.6;
    let s = 0;
    if (mx !== mn) {
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      hh /= 6;
    }
    const toHex = (H2, S, L) => {
      const f = (p, q, t) => {
        t = ((t % 1) + 1) % 1;
        return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
      };
      const q = L < 0.5 ? L * (1 + S) : L + S - L * S;
      const p = 2 * L - q;
      return "#" + [f(p, q, H2 + 1 / 3), f(p, q, H2), f(p, q, H2 - 1 / 3)].map((x) => Math.round(clamp(x, 0, 1) * 255).toString(16).padStart(2, "0")).join("");
    };
    const S2 = Math.max(s, 0.72);
    const L2 = clamp(Math.max(l, 0.58), 0.5, 0.66);
    return [toHex(hh, S2, L2), toHex(hh + 0.11, S2, 0.6), toHex(hh - 0.09, S2, 0.55)];
  }
  const NEON = neonOf(K.ACCENT);
  const rootEl = document.documentElement;
  rootEl.style.setProperty("--neon", NEON[0]);
  rootEl.style.setProperty("--neon2", NEON[1]);
  rootEl.style.setProperty("--neon3", NEON[2]);
  rootEl.style.setProperty("--neon-a", soft(NEON[0], 0.4));
  rootEl.style.setProperty("--neon-b", soft(NEON[0], 0.16));
  rootEl.style.setProperty("--neon-c", soft(NEON[1], 0.3));
  rootEl.style.setProperty("--mark", soft(NEON[0], 0.26));

  /* ---------- helpers ---------- */
  const FITS = [];
  const pad2 = (n) => String(n).padStart(2, "0");
  const slotOr = (...ss) => ss.find((s) => s && IMG[s]) || null;
  const NAME = (B.vars && B.vars.name) || (B.profile && B.profile.label) || B.topic;
  function box(parent, cls, x, y, w, hh, html) {
    const e = h("div", "xa " + cls, parent, html);
    if (x != null) e.style.left = Math.round(x) + "px";
    if (y != null) e.style.top = Math.round(y) + "px";
    if (w != null) e.style.width = Math.round(w) + "px";
    if (hh != null) e.style.height = Math.round(hh) + "px";
    return e;
  }
  function fitBox(slot, mw, mh, arFallback = 1.5) {
    const ar = slot && IMG[slot] ? K.imageAR(slot) : arFallback;
    let w = mw;
    let hh = mw / ar;
    if (hh > mh) {
      hh = mh;
      w = mh * ar;
    }
    return { w: Math.max(10, Math.round(w)), h: Math.max(10, Math.round(hh)) };
  }
  function placeholder(f, label, ic) {
    const p = h("div", "xp-ph", f);
    h("div", "xp-ph-ic", p, icon(ic || "image"));
    h("div", "xp-ph-ini", p, esc(K.initials(label || NAME)));
    return p;
  }
  function framePic(parent, slot, x, y, w, hh, o = {}) {
    const f = box(parent, "xp-frame" + (o.cls ? " " + o.cls : ""), x, y, w, hh);
    let img = null;
    if (slot && IMG[slot]) img = image(slot, f, "xp-fimg", { credit: o.credit !== false });
    else placeholder(f, o.label, o.icon);
    h("div", "xp-ring see-through", f);
    return { el: f, img, x, y, w, h: hh };
  }
  function pedestal(parent, cx, top, w, hh = 110) {
    const p = box(parent, "xp-ped see-through qa-skip", cx - w / 2, top, w, hh);
    const body = h("div", "xp-ped-body", p);
    h("div", "xp-ped-top", p);
    h("div", "xp-ped-glow", p);
    loop(body, [{ backgroundPosition: "0px 0" }, { backgroundPosition: `${Math.round(w)}px 0` }], 0, 4.5, { ease: "linear" });
    return p;
  }
  function cone(parent, x, y, w, hh) {
    const c = box(parent, "xp-cone see-through qa-skip", x, y, w, hh);
    return c;
  }
  function kblock(parent, line, cls) {
    const el = h("div", "xp-kt " + cls, parent);
    const spans = tokens(el, line);
    const mk = h("div", "mark", el);
    return { el, spans, mk, line };
  }
  function kplay(kb, o = {}) {
    kb.boxes = K.wordBoxes(kb.spans);
    K.karaoke(kb.spans, kb.boxes, kb.mk, kb.line, { color: o.color || "var(--neon)", dim: o.dim || "var(--dim)", ink: o.ink || "#ffffff" });
  }
  /** One line at a time, each fitted to the box and centred vertically. */
  function capSeq(parent, lines, endT, o) {
    return lines.map((l, i) => {
      const kb = kblock(parent, l, o.cls);
      kb.tIn = l.start - 0.25;
      kb.tOut = i < lines.length - 1 ? lines[i + 1].start - 0.28 : endT;
      FITS.push(() => {
        K.fit(kb.el, { min: o.min, max: o.max, maxH: o.maxH, maxW: o.maxW });
        if (o.boxH) kb.el.style.top = Math.max(0, Math.round((o.boxH - kb.el.offsetHeight) / 2)) + "px";
      });
      return kb;
    });
  }
  function capPlay(seq, o = {}) {
    seq.forEach((kb) => {
      set(kb.el, { opacity: 0, visibility: "hidden" }, 0);
      set(kb.el, { visibility: "visible" }, kb.tIn);
      anim(kb.el, [{ opacity: 0, translate: "0 18px" }, { opacity: 1, translate: "0 0" }], kb.tIn, 0.3, { fill: "forwards" });
      if (kb.tOut != null) {
        anim(kb.el, [{ opacity: 1 }, { opacity: 0 }], kb.tOut, 0.22, { fill: "forwards" });
        set(kb.el, { visibility: "hidden" }, kb.tOut + 0.24);
      }
      kplay(kb, o);
    });
  }
  function hideAt0(els) {
    [].concat(els).forEach((e) => e && set(e, { opacity: 0, visibility: "hidden" }, 0));
  }
  function showView(el, tIn, tOut, o = {}) {
    set(el, { opacity: 0, visibility: "hidden" }, 0);
    set(el, { visibility: "visible" }, tIn);
    anim(el, [{ opacity: 0, scale: o.s0 ?? 1.04, filter: "blur(8px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], tIn, o.d ?? 0.5, { fill: "forwards" });
    if (tOut != null) {
      anim(el, [{ opacity: 1, scale: 1, filter: "blur(0px)" }, { opacity: 0, scale: o.s1 ?? 0.96, filter: "blur(8px)" }], tOut, o.d2 ?? 0.45, { fill: "forwards", ease: "in" });
      set(el, { visibility: "hidden" }, tOut + (o.d2 ?? 0.45) + 0.02);
    }
  }
  function ringOn(el, t, t2) {
    const r = el.querySelector(":scope > .xp-ring");
    if (!r) return;
    anim(r, [{ opacity: 0, scale: 1.06 }, { opacity: 1, scale: 1 }], t - 0.1, 0.35, { fill: "forwards" });
    if (t2) anim(r, [{ opacity: 1 }, { opacity: 0 }], t2 - 0.2, 0.3, { fill: "forwards" });
  }
  function shake(el, t, amp = 12) {
    anim(el, [{ translate: "0 0" }, { translate: `${amp}px ${-amp * 0.6}px` }, { translate: `${-amp}px ${amp * 0.5}px` }, { translate: `${amp * 0.5}px ${-amp * 0.3}px` }, { translate: "0 0" }], t, 0.34, { ease: "linear", fill: "none" });
  }
  const isNum = (s) => /\d/.test(String(s)) && String(s).length <= 16;

  /* ===================== stage environment ===================== */
  const stage = K.$("#stage");
  const bgEl = h("div", "", stage);
  bgEl.id = "bg";
  const camEl = h("div", "cam xp-world", stage);
  const env = h("div", "xp-env see-through qa-skip", camEl);
  const LEDR = V ? { x: 18, y: 26, w: 1044, h: 1290 } : { x: 24, y: 24, w: 1872, h: 846 };
  const led = box(env, "xp-led", LEDR.x, LEDR.y, LEDR.w, LEDR.h);
  const blobs = [0, 1, 2, 3].map((k) => h("div", `xp-blob b${k}`, led));
  h("div", "xp-pix", led);
  const sweep = h("div", "xp-sweep", led);
  const fh0 = H - LEDR.y - LEDR.h;
  const floorEl = box(env, "xp-floor", 0, LEDR.y + LEDR.h, W, fh0);
  {
    let s = "";
    const vx = W / 2;
    for (let k = -16; k <= 16; k++) s += `<line x1="${(vx + k * (W / 70)).toFixed(1)}" y1="0" x2="${(vx + k * (W / 9)).toFixed(1)}" y2="${fh0}"/>`;
    for (let k = 1; k < 10; k++) {
      const y = fh0 * Math.pow(k / 10, 1.7);
      s += `<line x1="0" y1="${y.toFixed(1)}" x2="${W}" y2="${y.toFixed(1)}"/>`;
    }
    floorEl.innerHTML = `<svg width="${W}" height="${fh0}" viewBox="0 0 ${W} ${fh0}">${s}</svg>`;
  }
  const floorShine = h("div", "xp-floor-shine", floorEl);
  const refl = box(env, "xp-refl", LEDR.x, LEDR.y + LEDR.h, LEDR.w, Math.min(220, fh0));
  const truss = box(env, "xp-truss", 0, 0, W, 18);
  const NL = V ? 7 : 12;
  const lamps = [];
  for (let k = 0; k < NL; k++) lamps.push(box(truss, "xp-lamp", ((k + 0.5) / NL) * W - 9, 4, 18, 18));
  const NB = V ? 4 : 6;
  const beams = [];
  for (let k = 0; k < NB; k++) {
    const b = box(env, "xp-beam" + (k % 2 ? " alt" : ""), ((k + 0.5) / NB) * W - (V ? 120 : 150), 0, V ? 240 : 300, H * 0.98);
    beams.push(b);
  }
  K.particles(env, { n: V ? 26 : 34, kind: "bokeh", colors: [NEON[0], "#ffffff", NEON[1]], min: 3, max: 11, seed: "expo-dust", rise: 170, drift: 200 });
  const dimmer = h("div", "xp-dimmer see-through qa-skip", camEl);
  const views = h("div", "xp-views", camEl);
  const hud = h("div", "xp-hud", stage);
  const flash = h("div", "xp-flash see-through qa-skip", stage);

  // ambient loops: the stage never stops moving
  blobs.forEach((b, k) => {
    const r = rand(77 + k);
    loop(b, [{ translate: "0 0", scale: 1 }, { translate: `${Math.round((r() - 0.5) * W * 0.5)}px ${Math.round((r() - 0.5) * H * 0.3)}px`, scale: 1.25 + r() * 0.4 }], 0, 7 + k * 2.3, { direction: "alternate" });
  });
  loop(sweep, [{ translate: `${-W}px 0` }, { translate: `${W * 1.4}px 0` }], 0, 6.5, { ease: "inOut" });
  beams.forEach((b, k) => loop(b, [{ rotate: `${k % 2 ? 16 : -16}deg` }, { rotate: `${k % 2 ? -12 : 12}deg` }], 0, 5 + (k % 3) * 1.3, { direction: "alternate" }));
  loop(floorShine, [{ translate: `${-W}px 0` }, { translate: `${W}px 0` }], 0, 9, { ease: "linear" });
  loop(refl, [{ opacity: 0.55 }, { opacity: 1 }], 0, 3.2, { direction: "alternate" });

  /* ===================== host: the tour guide on its drone pad ===================== */
  const MS = V ? 190 : 150;
  const host = K.mascot(hud, { size: MS });
  const padEl = h("div", "xp-pad", host.el);
  h("div", "xp-pad-beam", padEl);
  h("div", "xp-pad-disc", padEl);
  const padRing = h("div", "xp-pad-ring", padEl);
  [0, 1].forEach((k) => h("i", "xp-prop p" + k, padEl));
  loop(padRing, [{ scale: 0.9, opacity: 0.9 }, { scale: 1.12, opacity: 0.35 }], 0, 1.4, { direction: "alternate" });
  loop(padEl, [{ translate: "0 0" }, { translate: "0 4px" }], 0, 1.3, { direction: "alternate" });
  const bob = host.el.querySelector(".m-bob");
  if (bob) loop(bob, [{ top: "0px" }, { top: `${-Math.round(MS * 0.05)}px` }], 0, 1.3, { direction: "alternate" });
  const reactTimes = [];
  function react(t, kind, force) {
    if (!force && reactTimes.some((x) => Math.abs(x - t) < 1.3)) return;
    reactTimes.push(t);
    host.react(t, kind);
  }
  const cur = K.cursor(hud, { fill: "#0b0d14", stroke: "#ffffff" });

  /* ===================== exhibits (shared by 16:9 and 9:16) ===================== */
  function exStory(s, ex, EW, EH) {
    const v = s.visual;
    const items = {};
    const slot = slotOr("story", "topic", "gallery-0");
    const srcs = [v.lead.source, ...(v.related || []).map((r) => r.source)].filter(Boolean).slice(0, 6);
    let covEl;
    let cnt;
    let avEls = [];
    let pts = [];
    let whyEl;
    if (!V) {
      const colW = 360;
      const lw = EW - colW - 40;
      const pedH = 116;
      const pedTop = EH - pedH;
      const fb = fitBox(slot, lw - 10, pedTop - 8);
      const cn = cone(ex, lw / 2 - fb.w * 0.65, -120, fb.w * 1.3, pedTop + 120);
      pedestal(ex, lw / 2, pedTop, Math.min(lw, fb.w + 170), pedH);
      const fr = framePic(ex, slot, (lw - fb.w) / 2, pedTop + 18 - fb.h, fb.w, fb.h, { label: NAME });
      items.lead = { el: fr.el, fire: (t) => (anim(cn, [{ opacity: 0 }, { opacity: 1 }], t - 0.2, 0.5, { fill: "forwards" }), fr.img && kenBurns(fr.img, t - 1, 16), cue(t, "rise", 0.4)) };
      const x0 = EW - colW;
      covEl = box(ex, "xp-glass xp-cov", x0, 0, colW, 300);
      h("div", "xp-h6", covEl, `${icon("news")}${esc(tr("Coverage"))}`);
      const row = h("div", "xp-cov-row", covEl);
      cnt = h("div", "xp-cov-n", row, "0");
      h("div", "xp-cov-l", row, esc(tr("outlets")));
      const av = h("div", "avs xp-avs", covEl);
      avEls = srcs.map((src) => mono(src, av, "mono round"));
      const axis = h("div", "xp-axis", covEl);
      h("i", "xp-axis-base", axis);
      pts = (v.timeline || []).map((p) => {
        const e = h("i", "xp-axis-pt", axis);
        e.style.left = `${(1 - p) * 100}%`;
        return e;
      });
      h("span", "xp-axis-l", axis, esc(tr("72h ago")));
      h("span", "xp-axis-r", axis, esc(tr("now")));
      whyEl = box(ex, "xp-glass xp-why", x0, 318, colW, 150);
      h("div", "xp-why-ic", whyEl, icon(K.CAT_ICON[v.categoryKey || v.category] || "news"));
      h("div", "xp-why-tx", whyEl, `<b>${esc(v.category || tr("News"))}</b><span>${esc(tr("Story type"))} · ${v.outlets} ${esc(tr("outlets"))}</span>`);
      h("div", "xp-ring see-through", whyEl);
      const also = box(ex, "xp-glass xp-also", x0, 486, colW, EH - 486);
      h("div", "xp-h6", also, esc(tr("Also reporting")));
      (v.related || []).slice(0, 2).forEach((r) => {
        const rw = h("div", "xp-rel", also);
        mono(r.source, rw);
        const tx = h("div", "xp-rel-tx", rw, `<b>${esc(r.title)}</b><span>${esc(r.source)} · ${esc(r.ago)}</span>`);
        K.clampLines(tx.querySelector("b"), 2);
      });
    } else {
      const barH = 150;
      const pedH = 96;
      const fb = fitBox(slot, EW, EH - barH - pedH - 24);
      const cn = cone(ex, EW / 2 - fb.w * 0.6, -160, fb.w * 1.2, fb.h + 200);
      pedestal(ex, EW / 2, fb.h - 6, Math.min(EW, fb.w + 120), pedH);
      const fr = framePic(ex, slot, (EW - fb.w) / 2, 0, fb.w, fb.h, { label: NAME });
      items.lead = { el: fr.el, fire: (t) => (anim(cn, [{ opacity: 0 }, { opacity: 1 }], t - 0.2, 0.5, { fill: "forwards" }), fr.img && kenBurns(fr.img, t - 1, 12)) };
      anim(cn, [{ opacity: 0.6 }], 0, 0.01);
      covEl = box(ex, "xp-glass xp-covbar", 0, EH - barH, EW, barH);
      const row = h("div", "xp-cov-row", covEl);
      cnt = h("div", "xp-cov-n", row, "0");
      h("div", "xp-cov-l", row, esc(tr("outlets")));
      const av = h("div", "avs xp-avs", covEl);
      avEls = srcs.slice(0, 5).map((src) => mono(src, av, "mono round"));
      whyEl = covEl;
    }
    h("div", "xp-ring see-through", covEl);
    let covDone = false;
    items.coverage = {
      el: covEl,
      fire: (t) => {
        if (covDone) return;
        covDone = true;
        hook((tt) => (cnt.textContent = Math.round(easeOut(prog(tt, t, t + 1.1)) * (v.outlets || 0))));
        anim(avEls, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], t + 0.1, 0.4, { stagger: 0.08, ease: "spring" });
        if (pts.length) anim(pts, [{ opacity: 0, scale: 0 }, { opacity: 1, scale: 1 }], t + 0.2, 0.3, { stagger: Math.min(0.1, 1.2 / pts.length), ease: "spring" });
        cue(t, "blip", 0.5);
      },
    };
    items.why = {
      el: whyEl,
      fire: (t) => {
        const ic = whyEl.querySelector(".xp-why-ic");
        if (ic) anim(ic, [{ rotate: "-20deg", scale: 0.6 }, { rotate: "0deg", scale: 1 }], t, 0.6, { ease: "spring" });
        cue(t, "tick", 0.5);
      },
    };
    return items;
  }

  function exProfile(s, ex, EW, EH) {
    const v = s.visual;
    const items = {};
    const slot = slotOr(v.image, "hq", "logo", "topic", "portrait", "story");
    const cued = new Set(s.lines.map((l) => l.cue));
    let facts = (v.facts || []).map((f, k) => ({ ...f, k }));
    const maxN = V ? 4 : 7;
    if (facts.length > maxN) facts = [...facts.filter((f) => cued.has("fact-" + f.k)), ...facts.filter((f) => !cued.has("fact-" + f.k))].slice(0, maxN).sort((a, b) => a.k - b.k);
    const P = V ? { x: 0, y: 0, w: EW, h: 330 } : { x: 0, y: 0, w: 410, h: EH };
    const Q = V ? { x: 0, y: 356, w: EW, h: EH - 356 } : { x: 446, y: 0, w: EW - 446, h: EH };
    const plateH = V ? 0 : 64;
    const fb = fitBox(slot, P.w - (V ? 0 : 10), P.h - plateH - (V ? 0 : 70));
    const fx = P.x + (P.w - fb.w) / 2;
    const fy = V ? 0 : (P.h - plateH - 20 - fb.h) / 2 + 20;
    const cn = cone(ex, fx - 50, fy - 150, fb.w + 100, fb.h + 170);
    const fr = framePic(ex, slot, fx, fy, fb.w, fb.h, { label: NAME, icon: "building" });
    items.photo = { el: fr.el, fire: (t) => (anim(cn, [{ opacity: 0 }, { opacity: 1 }], t, 0.6, { fill: "forwards" }), fr.img && kenBurns(fr.img, t - 1, 20)) };
    if (!V) {
      const pl = box(ex, "xp-glass xp-plate", P.x + 10, fy + fb.h + 20, P.w - 20, plateH);
      const pt = h("div", "xp-plate-tx", pl, esc((B.profile && B.profile.label) || NAME));
      FITS.push(() => K.fit(pt, { min: 14, max: 26, maxH: plateH - 12, maxW: P.w - 52 }));
      const desc = box(ex, "xp-desc", Q.x, 0, Q.w, null, `${icon("building")}<span>${esc(v.description || (B.profile && B.profile.description) || tr("Company snapshot"))}</span>`);
      FITS.push(() => K.fit(desc, { min: 14, max: 24, maxH: 56, maxW: Q.w }));
    }
    const top0 = Q.y + (V ? 0 : 76);
    const avail = Q.h - (V ? 0 : 76);
    const n = Math.max(1, facts.length);
    const gap = V ? 14 : 10;
    const rh = Math.min(V ? 118 : 104, (avail - gap * (n - 1)) / n);
    facts.forEach((f, j) => {
      const r = box(ex, "xp-glass xp-fact", Q.x, top0 + j * (rh + gap), Q.w, rh);
      const lw = V ? 250 : 176;
      const lit = h("div", "xp-fact-lit see-through", r);
      const fl = box(r, "xp-fl", 22, rh / 2, lw - 34, null, esc(tr(f.label)));
      const fv = box(r, "xp-fv", lw, rh / 2, Q.w - lw - 22, null, esc(f.value));
      h("div", "xp-ring see-through", r);
      FITS.push(() => {
        K.fit(fl, { min: 11, max: 15 * F, maxH: rh - 14, maxW: lw - 34 });
        K.fit(fv, { min: 15, max: 30 * F, maxH: rh - 14, maxW: Q.w - lw - 22 });
      });
      let done = false;
      items["fact-" + f.k] = {
        el: r,
        fire: (t, t2, quiet) => {
          if (done) return;
          done = true;
          anim(r, [{ opacity: 0.4, translate: "-18px 0" }, { opacity: 1, translate: "0 0" }], t - 0.1, 0.45, { ease: "spring" });
          if (!quiet) {
            anim(lit, [{ opacity: 0 }, { opacity: 1 }], t - 0.1, 0.3);
            cue(t, "tick", 0.5);
          }
        },
        pre: (t) => anim(r, [{ opacity: 0.4 }], t, 0.01, { fill: "both" }),
      };
    });
    return items;
  }

  function exPeople(s, ex, EW, EH) {
    const ppl = (s.visual.people || []).slice(0, V ? 4 : 6);
    const items = {};
    const n = Math.max(1, ppl.length);
    const cols = V ? Math.min(n, 2) : n <= 4 ? n : 3;
    const rows = Math.ceil(n / cols);
    const head = V ? 0 : 50;
    const plateH = V ? 112 : 86;
    const gapX = 34;
    const gapY = 22;
    if (!V) box(ex, "xp-wallk", 0, 0, EW, 36, `${icon("star")}<span>${esc(tr("Hall of fame"))}</span>`);
    const colW = (EW - (cols - 1) * gapX) / cols;
    const rowH = (EH - head - rows * (plateH + 12) - (rows - 1) * gapY) / rows;
    ppl.forEach((p, k) => {
      const r = Math.floor(k / cols);
      const c = k % cols;
      const m = Math.min(cols, n - r * cols);
      const x0 = (EW - (m * colW + (m - 1) * gapX)) / 2 + c * (colW + gapX);
      const y0 = head + r * (rowH + plateH + 12 + gapY);
      const slot = p.slot && IMG[p.slot] ? p.slot : null;
      const fb = fitBox(slot, colW, rowH, 0.78);
      const fx = x0 + (colW - fb.w) / 2;
      const fy = y0 + rowH - fb.h;
      const ct = Math.max(-140, fy - 220);
      const cn = cone(ex, fx - 40, ct, fb.w + 80, fb.h + (fy - ct) + 10);
      const fr = framePic(ex, slot, fx, fy, fb.w, fb.h, { label: p.name, icon: "user", credit: !V });
      const pl = box(ex, "xp-glass xp-nplate", x0, y0 + rowH + 12, colW, plateH);
      const lit = h("div", "xp-fact-lit see-through", pl);
      const nm = h("div", "xp-nm", pl, esc(p.name));
      const rl = h("div", "xp-rl", pl, esc(p.role || ""));
      FITS.push(() => {
        K.fit(nm, { min: 14, max: 26 * F, maxH: plateH * 0.56, maxW: colW - 24 });
        K.fit(rl, { min: 11, max: 16 * F, maxH: plateH * 0.32, maxW: colW - 24 });
      });
      let done = false;
      items["person-" + k] = {
        el: fr.el,
        fire: (t, t2, quiet) => {
          if (done) return;
          done = true;
          anim(cn, [{ opacity: 0 }, { opacity: 1 }], t - 0.15, 0.4, { fill: "forwards" });
          anim(fr.el, [{ opacity: 0.35, scale: 0.9 }, { opacity: 1, scale: 1 }], t - 0.1, 0.5, { ease: "spring" });
          anim(pl, [{ opacity: 0.35 }, { opacity: 1 }], t - 0.1, 0.4);
          if (fr.img) kenBurns(fr.img, t - 0.4, 10);
          if (!quiet) {
            anim(lit, [{ opacity: 0 }, { opacity: 1 }], t, 0.3);
            K.burst(ex, fx + fb.w / 2, fy + 10, t + 0.05, { n: 12, dist: 140, kind: "spark", sound: false, z: 8 });
            cue(t, "pop", 0.5);
          }
        },
        pre: (t) => (anim(fr.el, [{ opacity: 0.35 }], t, 0.01, { fill: "both" }), anim(pl, [{ opacity: 0.35 }], t, 0.01, { fill: "both" })),
      };
    });
    return items;
  }

  function exMarket(s, ex, EW, EH) {
    const v = s.visual;
    const items = {};
    const up = v.changePct >= 0;
    const hdH = V ? 140 : 108;
    const chH = V ? 300 : 330;
    const gap = 16;
    const hd = box(ex, "xp-mkhd", 0, 0, EW, hdH);
    h("div", "xp-sym", hd, `<b>${esc(v.symbol)}</b><span>${esc(tr(v.seriesLabel || ""))}${v.currency ? " · " + esc(v.currency) : ""}</span>`);
    const price = h("div", "xp-price", hd, esc(K.fmtMoney(v.price, v.currency)));
    const pill = h("div", `xp-pill ${up ? "up" : "down"}`, hd, `${icon(up ? "up" : "down")}<span>${K.fmtPct(v.changePct)}</span>`);
    const pc = pill.querySelector("span");
    FITS.push(() => K.fit(price, { min: 28, max: 68 * F, maxH: hdH - 10, maxW: EW - 520 * (V ? 0.95 : 0.8) }));
    const ch = box(ex, "xp-glass xp-chart", 0, hdH + gap, EW, chH);
    const cw = EW - 56;
    const chh = chH - 64;
    const pts = v.series && v.series.length > 1 ? v.series : [v.prevClose, v.price];
    const mn = Math.min(...pts, v.prevClose);
    const mx = Math.max(...pts, v.prevClose);
    const X = (k) => (k / (pts.length - 1)) * cw;
    const Y = (p) => chh - ((p - mn) / (mx - mn || 1)) * chh;
    const d = pts.map((p, k) => `${k ? "L" : "M"}${X(k).toFixed(1)},${Y(p).toFixed(1)}`).join("");
    const gid = "xpg" + K.hash(s.id + EW);
    const col = up ? "#3ddc84" : "#ff4d5e";
    let grid = "";
    for (let k = 0; k <= 4; k++) grid += `<line class="xp-gl" x1="0" x2="${cw}" y1="${((k / 4) * chh).toFixed(1)}" y2="${((k / 4) * chh).toFixed(1)}"/>`;
    const svgw = box(ch, "xp-chsvg", 28, 34, cw, chh);
    svgw.innerHTML = `<svg width="${cw}" height="${chh}" viewBox="0 0 ${cw} ${chh}" style="overflow:visible"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".45"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>${grid}
      <line class="xp-prev" x1="0" x2="${cw}" y1="${Y(v.prevClose).toFixed(1)}" y2="${Y(v.prevClose).toFixed(1)}"/>
      <path class="xp-area" d="${d}L${cw},${chh}L0,${chh}Z" fill="url(#${gid})"/>
      <path class="xp-line" d="${d}" fill="none" stroke="${col}" stroke-width="${V ? 6 : 5}" stroke-linejoin="round" stroke-linecap="round" style="filter:drop-shadow(0 0 10px ${col})"/>
      <circle class="xp-end" cx="${X(pts.length - 1).toFixed(1)}" cy="${Y(pts[pts.length - 1]).toFixed(1)}" r="${V ? 11 : 9}" fill="${col}"/></svg>`;
    h("div", "xp-pix see-through", ch);
    h("div", "xp-ring see-through", ch);
    const line = svgw.querySelector(".xp-line");
    const area = svgw.querySelector(".xp-area");
    const end = svgw.querySelector(".xp-end");
    let chDone = false;
    items.chart = {
      el: ch,
      fire: (t) => {
        if (chDone) return;
        chDone = true;
        const L = line.getTotalLength();
        line.style.strokeDasharray = L;
        anim(line, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], t, 1.8, { ease: "inOut" });
        anim(area, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], t, 1.8, { ease: "inOut" });
        end.style.transformBox = "fill-box";
        end.style.transformOrigin = "center";
        anim(end, [{ opacity: 0, scale: 0 }, { opacity: 1, scale: 1 }], t + 1.7, 0.35, { ease: "spring" });
        loop(end, [{ scale: 1 }, { scale: 1.5 }], t + 2.1, 0.7, { direction: "alternate", fill: "forwards" });
        hook((tt) => {
          const q = easeInOut(prog(tt, t, t + 1.8));
          price.textContent = K.fmtMoney(lerp(v.prevClose, v.price, q), v.currency);
          pc.textContent = (v.changePct >= 0 ? "+" : "−") + Math.abs(lerp(0, v.changePct, q)).toFixed(2) + "%";
        });
        cue(t + 0.1, "rise", 0.6);
      },
    };
    const y0 = hdH + gap + chH + gap + 2;
    const bh = EH - y0;
    const cand = [];
    if (v.indices && v.indices.length) cand.push("compare");
    cand.push("range");
    if (v.volume && v.avgVolume) cand.push("volume");
    if (v.quarters && v.quarters.length >= 4) cand.push("income");
    const cuedKeys = s.lines.map((l) => l.cue);
    const pickK = [...cand.filter((k) => cuedKeys.includes(k)), ...cand.filter((k) => !cuedKeys.includes(k))].slice(0, V ? 2 : 3);
    const keys = cand.filter((k) => pickK.includes(k));
    const mslot = !V && keys.length < 3 ? slotOr("market") : null;
    const m = keys.length + (mslot ? 1 : 0);
    const pw = (EW - (m - 1) * 18) / m;
    keys.forEach((key, j) => {
      const p = box(ex, "xp-glass xp-mp", j * (pw + 18), y0, pw, bh);
      h("div", "xp-ring see-through", p);
      if (key === "compare") {
        h("div", "xp-h6", p, esc(tr("Today vs the market")));
        const rowsD = [{ name: v.symbol, changePct: v.changePct }, ...v.indices].slice(0, 3);
        const mxA = Math.max(...rowsD.map((r) => Math.abs(r.changePct)), 0.5);
        const fills = rowsD.map((r) => {
          const e = h("div", "xp-cmp", p);
          h("span", "xp-cmp-n", e, esc(r.name));
          const trk = h("div", "xp-cmp-t", e);
          h("i", "xp-cmp-mid", trk);
          const f = h("i", "xp-cmp-f " + (r.changePct >= 0 ? "pos" : "neg"), trk);
          f.style.width = `${(Math.abs(r.changePct) / mxA) * 50}%`;
          h("span", "xp-cmp-v " + (r.changePct >= 0 ? "pos" : "neg"), e, K.fmtPct(r.changePct));
          return f;
        });
        anim(fills, [{ scale: "0 1" }], 0, 0.01, { fill: "both" });
        items.compare = { el: p, fire: (t) => (anim(fills, [{ scale: "0 1" }, { scale: "1 1" }], t, 0.7, { stagger: 0.18 }), cue(t, "tick", 0.4)) };
      } else if (key === "range") {
        const has52 = v.low52 && v.high52;
        const lo = has52 ? v.low52 : v.dayLow;
        const hi = has52 ? v.high52 : v.dayHigh;
        h("div", "xp-h6", p, esc(tr(has52 ? "52-week range" : "Today's range")));
        const rr = h("div", "xp-range", p);
        h("i", "xp-range-t", rr);
        const mk = h("i", "xp-range-m", rr);
        const left = `${clamp(((v.price - lo) / (hi - lo || 1)) * 100, 2, 98)}%`;
        h("span", "xp-range-lo", rr, esc(K.fmtMoney(lo, v.currency)));
        h("span", "xp-range-hi", rr, esc(K.fmtMoney(hi, v.currency)));
        anim(mk, [{ left: "50%", opacity: 0 }], 0, 0.01, { fill: "both" });
        items.range = { el: p, fire: (t) => (anim(mk, [{ left: "50%", opacity: 0 }, { opacity: 1, offset: 0.2 }, { left, opacity: 1 }], t, 1.1, { ease: "springSoft" }), cue(t, "tick", 0.4)) };
      } else if (key === "volume") {
        h("div", "xp-h6", p, esc(tr("Volume")));
        const fmtV = (x) => (x >= 1e9 ? (x / 1e9).toFixed(1) + "B" : x >= 1e6 ? (x / 1e6).toFixed(x >= 1e7 ? 0 : 1) + "M" : Math.round(x / 1e3) + "K");
        const big = h("div", "xp-vol-n", p, esc(fmtV(v.volume)));
        h("div", "xp-vol-s", p, `${esc(tr("30-day avg"))} ${esc(fmtV(v.avgVolume))}`);
        const bars = h("div", "xp-vol-b", p);
        const mxv = Math.max(v.volume, v.avgVolume);
        const b1 = h("i", "", bars);
        b1.style.width = `${(v.volume / mxv) * 100}%`;
        const b2 = h("i", "avg", bars);
        b2.style.width = `${(v.avgVolume / mxv) * 100}%`;
        anim([b1, b2], [{ scale: "0 1" }], 0, 0.01, { fill: "both" });
        items.volume = { el: p, fire: (t) => (anim([b1, b2], [{ scale: "0 1" }, { scale: "1 1" }], t, 0.8, { stagger: 0.2 }), K.countUp(big, fmtV(v.volume), t, 0.9), cue(t, "tick", 0.4)) };
      } else if (key === "income") {
        h("div", "xp-h6", p, esc(tr("Quarterly revenue")));
        const row = h("div", "xp-qb", p);
        const mxq = Math.max(...v.quarters.map((q) => q.revenue || 0)) || 1;
        const qb = v.quarters.slice(-6).map((q) => {
          const b = h("i", "", row);
          b.style.height = `${((q.revenue || 0) / mxq) * 100}%`;
          return b;
        });
        anim(qb, [{ scale: "1 0" }], 0, 0.01, { fill: "both" });
        items.income = { el: p, fire: (t) => anim(qb, [{ scale: "1 0" }, { scale: "1 1" }], t, 0.6, { stagger: 0.1 }) };
      }
    });
    if (mslot) {
      const x = keys.length * (pw + 18);
      const fb = fitBox(mslot, pw, bh);
      framePic(ex, mslot, x + (pw - fb.w) / 2, y0 + (bh - fb.h) / 2, fb.w, fb.h, { credit: false });
    }
    return items;
  }

  function exNumbers(s, ex, EW, EH) {
    const stats = (s.visual.stats || []).slice(0, 6);
    const items = {};
    const n = Math.max(1, stats.length);
    const BW = V ? 300 : 380;
    const roof = V ? 120 : 130;
    const baseY = EH - 26;
    const fh = Math.min(V ? 118 : 104, (baseY - roof) / n);
    const fx0 = 18;
    const fw = BW * 0.58;
    const sw = BW * 0.26;
    const sk = sw * 0.55;
    const topY = baseY - n * fh;
    let svg = "";
    let lit = "";
    const nwin = 4;
    for (let k = 0; k < n; k++) {
      const y2 = baseY - k * fh;
      const y1 = y2 - fh;
      svg += `<polygon class="xp-bf" points="${fx0},${y1} ${fx0 + fw},${y1} ${fx0 + fw},${y2} ${fx0},${y2}"/>`;
      svg += `<polygon class="xp-bs" points="${fx0 + fw},${y1} ${fx0 + fw + sw},${y1 - sk} ${fx0 + fw + sw},${y2 - sk} ${fx0 + fw},${y2}"/>`;
      let wins = "";
      for (let j = 0; j < nwin; j++) {
        const ww = fw / (nwin * 1.6);
        const gx = (fw - nwin * ww) / (nwin + 1);
        wins += `<rect x="${(fx0 + gx + j * (ww + gx)).toFixed(1)}" y="${(y1 + fh * 0.24).toFixed(1)}" width="${ww.toFixed(1)}" height="${(fh * 0.5).toFixed(1)}" rx="2"/>`;
      }
      for (let j = 0; j < 2; j++) {
        const xa = fx0 + fw + sw * (0.18 + j * 0.42);
        const xb = xa + sw * 0.28;
        const ya = y1 + fh * 0.24 - (sk * (xa - fx0 - fw)) / sw;
        const yb = y1 + fh * 0.24 - (sk * (xb - fx0 - fw)) / sw;
        wins += `<polygon points="${xa.toFixed(1)},${ya.toFixed(1)} ${xb.toFixed(1)},${yb.toFixed(1)} ${xb.toFixed(1)},${(yb + fh * 0.5).toFixed(1)} ${xa.toFixed(1)},${(ya + fh * 0.5).toFixed(1)}"/>`;
      }
      svg += `<g class="xp-win">${wins}</g>`;
      lit += `<g class="xp-lit xp-lit-${k} ${stats[k] ? stats[k].tone || "flat" : "flat"}"><polygon class="xp-litf" points="${fx0},${y1} ${fx0 + fw},${y1} ${fx0 + fw},${y2} ${fx0},${y2}"/>${wins}</g>`;
    }
    svg += `<polygon class="xp-roof" points="${fx0},${topY} ${fx0 + fw},${topY} ${fx0 + fw + sw},${topY - sk} ${fx0 + sw},${topY - sk}"/>`;
    const ax = fx0 + fw * 0.5 + sw * 0.5;
    const ay = topY - sk * 0.5;
    svg += `<line class="xp-ant" x1="${ax}" y1="${ay}" x2="${ax}" y2="${ay - 70}"/>`;
    const bsv = box(ex, "xp-bld see-through", 0, 0, EW, EH);
    bsv.innerHTML = `<svg width="${EW}" height="${EH}" viewBox="0 0 ${EW} ${EH}" style="overflow:visible"><ellipse class="xp-bglow" cx="${fx0 + fw * 0.7}" cy="${baseY + 4}" rx="${BW * 0.62}" ry="22"/>${svg}${lit}<circle class="xp-beacon" cx="${ax}" cy="${ay - 72}" r="7"/><g class="xp-conns"></g></svg>`;
    const beacon = bsv.querySelector(".xp-beacon");
    loop(beacon, [{ opacity: 1 }, { opacity: 0.15 }], 0, 0.9, { direction: "alternate" });
    const sg = h("div", "xp-sign", ex);
    sg.style.cssText = `left:${fx0}px;top:${Math.round(topY - sk - 64)}px;width:${Math.round(fw + sw)}px;height:50px`;
    if (IMG.logo) {
      const fb = fitBox("logo", fw + sw - 20, 46);
      framePic(sg, "logo", (fw + sw - fb.w) / 2, 2, fb.w, fb.h, { credit: false, cls: "xp-logo" });
    } else h("div", "xp-sign-tx", sg, esc(K.initials(NAME)) + " · HQ");
    const conns = bsv.querySelector(".xp-conns");
    const x0 = BW + 44;
    const pw = EW - x0;
    stats.forEach((st, k) => {
      const yc = baseY - (k + 0.5) * fh;
      const ph = fh - 12;
      const ln = document.createElementNS("http://www.w3.org/2000/svg", "line");
      ln.setAttribute("x1", fx0 + fw + sw + 8);
      ln.setAttribute("y1", yc - sk * 0.5);
      ln.setAttribute("x2", x0 - 6);
      ln.setAttribute("y2", yc);
      ln.setAttribute("class", "xp-conn");
      conns.appendChild(ln);
      const p = box(ex, `xp-glass xp-plq ${st.tone || "flat"}`, x0, yc - ph / 2, pw, ph);
      const lt = h("div", "xp-fact-lit see-through", p);
      const big = h("div", "xp-plq-big", p, esc(st.big));
      const sm = h("div", "xp-plq-s", p, esc(tr(st.small)));
      h("div", "xp-ring see-through", p);
      FITS.push(() => {
        K.fit(big, { min: 20, max: Math.min(56 * F, ph * 0.62), maxH: ph - 8, maxW: pw * 0.58 });
        K.fit(sm, { min: 11, max: 17 * F, maxH: ph - 12, maxW: pw - big.offsetWidth - 60 });
      });
      const litG = bsv.querySelector(".xp-lit-" + k);
      let done = false;
      items["stat-" + k] = {
        el: p,
        fire: (t, t2, quiet) => {
          if (done) return;
          done = true;
          anim(litG, [{ opacity: 0 }, { opacity: 0.4, offset: 0.3 }, { opacity: 0.1, offset: 0.5 }, { opacity: 1 }], t - 0.1, 0.5, { ease: "linear" });
          anim(p, [{ opacity: 0.3, translate: "26px 0" }, { opacity: 1, translate: "0 0" }], t - 0.1, 0.5, { ease: "spring" });
          const L = Math.hypot(x0 - 6 - (fx0 + fw + sw + 8), sk * 0.5);
          ln.style.strokeDasharray = L;
          anim(ln, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], t - 0.1, 0.4);
          if (isNum(st.big)) K.countUp(big, st.big, t, 1.0);
          if (!quiet) {
            anim(lt, [{ opacity: 0 }, { opacity: 1 }], t, 0.3);
            cue(t, "rise", 0.45);
            if (st.tone === "up") K.burst(ex, x0 + 60, yc, t + 0.4, { n: 14, dist: 150, sound: false, z: 8 });
          }
        },
        tone: st.tone,
        pre: (t) => {
          anim(litG, [{ opacity: 0 }], t, 0.01, { fill: "both" });
          anim(p, [{ opacity: 0.3 }], t, 0.01, { fill: "both" });
        },
      };
    });
    return items;
  }

  function exTrends(s, ex, EW, EH) {
    const v = s.visual;
    const items = {};
    const th = (v.themes || []).slice(0, V ? 4 : 5);
    const bH = V ? 360 : 350;
    const bp = box(ex, "xp-glass xp-bars", 0, 0, EW, bH);
    h("div", "xp-h6", bp, `${icon("trend")}${esc(tr("Mentions across {n} headlines").replace("{n}", v.total))}`);
    h("div", "xp-ring see-through", bp);
    const max = Math.max(1, ...th.map((t) => t.count));
    const rowH = (bH - 84) / Math.max(1, th.length);
    const rows = th.map((t, j) => {
      const r = box(bp, "xp-bar", 24, 66 + j * rowH, EW - 48, rowH);
      const lb = h("span", "xp-bar-l", r, esc(t.term));
      const trk = h("div", "xp-bar-t", r);
      const f = h("i", "xp-bar-f", trk);
      f.style.width = `${(t.count / max) * 100}%`;
      f.style.opacity = j === 0 ? 1 : 0.7;
      const nn = h("span", "xp-bar-n", r, "0");
      void lb;
      return { f, nn, count: t.count };
    });
    anim(rows.map((r) => r.f), [{ scale: "0 1" }], 0, 0.01, { fill: "both" });
    let bDone = false;
    items.bars = {
      el: bp,
      fire: (t) => {
        if (bDone) return;
        bDone = true;
        rows.forEach((r, k) => {
          anim(r.f, [{ scale: "0 1" }, { scale: "1 1" }], t + k * 0.15, 0.8);
          hook((tt) => (r.nn.textContent = Math.round(easeOut(prog(tt, t + k * 0.15, t + k * 0.15 + 0.8)) * r.count)));
        });
        cue(t, "rise", 0.4);
      },
    };
    items["bar-0"] = items.bars;
    const y0 = bH + 18;
    const kw = V ? EW : 620;
    const kh = EH - y0;
    const kp = box(ex, "xp-glass xp-kiosk", 0, y0, kw, kh);
    h("div", "xp-h6", kp, `${icon("search")}${esc(tr("What people search"))}`);
    h("div", "xp-ring see-through", kp);
    const sbH = Math.round(62 * F);
    const sb = box(kp, "xp-sbox", 20, 54, kw - 40, sbH, icon("search"));
    const sq = h("span", "xp-sq", sb);
    const caret = h("span", "xp-scaret", sb);
    const query = String((v.searches && v.searches[0]) || B.topic).toLowerCase();
    sq.textContent = query;
    FITS.push(() => {
      K.fit(sq, { min: 14, max: 26 * F, maxH: sbH - 8, maxW: kw - 40 - 90 });
      sq.style.whiteSpace = "pre";
    });
    const sugN = Math.max(0, Math.min((v.searches || []).length - 1, Math.floor((kh - 54 - sbH - 20) / (46 * F))));
    const sugg = (v.searches || []).slice(1, 1 + sugN).map((q, j) => {
      const r = box(kp, "xp-sugg", 20, 54 + sbH + 12 + j * 46 * F, kw - 40, 42 * F, icon("search"));
      const tx = h("span", "", r, esc(q));
      void tx;
      return r;
    });
    anim(sugg, [{ opacity: 0.2 }], 0, 0.01, { fill: "both" });
    let sDone = false;
    items.search = {
      el: kp,
      fire: (t) => {
        if (sDone) return;
        sDone = true;
        const dt = Math.min(0.07, 1.6 / Math.max(1, query.length));
        hook((tt) => {
          sq.textContent = query.slice(0, Math.floor(clamp((tt - t) / dt, 0, query.length)));
          caret.style.opacity = tt < t - 0.2 || (tt > t + query.length * dt + 0.6 && Math.floor(tt * 2.2) % 2) ? 0 : 1;
        });
        for (let k = 0; k < query.length; k += 2) cue(t + k * dt, "key", 0.4);
        anim(sugg, [{ opacity: 0.2, translate: "0 10px" }, { opacity: 1, translate: "0 0" }], t + query.length * dt + 0.15, 0.35, { stagger: 0.12 });
      },
    };
    if (!V) {
      const slot = slotOr("trends", "gallery-1", "topic");
      if (slot) {
        const fb = fitBox(slot, EW - 650, kh);
        framePic(ex, slot, 650 + (EW - 650 - fb.w) / 2, y0 + (kh - fb.h) / 2, fb.w, fb.h, { credit: true });
      } else box(ex, "xp-glass", 650, y0, EW - 650, kh, `<div class="xp-bigic">${icon("fire")}</div>`);
    }
    return items;
  }

  function exGallery(s, ex, EW, EH) {
    const its = (s.visual.items || []).slice(0, 6);
    const items = {};
    const capH = V ? 210 : 168;
    const bigW = V ? EW : EW * 0.62;
    const bigH = EH - capH - 26;
    const sideW = EW * 0.19;
    const sideH = bigH * 0.55;
    const capW = V ? EW : EW * 0.86;
    const cards = its.map((it, k) => {
      const slot = it.slot && IMG[it.slot] ? it.slot : null;
      const fb = fitBox(slot, bigW, bigH);
      const fr = framePic(ex, slot, (EW - fb.w) / 2, (bigH - fb.h) / 2, fb.w, fb.h, { label: it.source, credit: false });
      const sc = Math.min(sideW / fb.w, sideH / fb.h, 1);
      const cap = box(ex, "xp-glass xp-gcap", (EW - capW) / 2, EH - capH, capW, capH);
      h("div", "xp-gnum", cap, `${pad2(k + 1)} / ${pad2(its.length)}`);
      const tt = h("div", "xp-gt", cap, esc(it.title));
      h("div", "xp-gs", cap, `${esc(it.source)} · ${esc(it.ago)}`);
      FITS.push(() => K.fit(tt, { min: 16, max: 34 * F, maxH: capH - 92 * (V ? 1.15 : 1), maxW: capW - 48 }));
      return { fr, cap, sc, fb };
    });
    const stateAt = (j, a) => {
      const d = j - a;
      if (d === 0) return { translate: "0px 0px", scale: 1, opacity: 1, zIndex: 3 };
      if (V) return { translate: `${d < 0 ? -EW : EW}px 0px`, scale: 0.6, opacity: 0, zIndex: 1 };
      const dir = d < 0 ? -1 : 1;
      const far = Math.abs(d) > 1;
      const dx = dir * (EW / 2 - sideW / 2 + (far ? sideW : 0));
      return { translate: `${Math.round(dx)}px 40px`, scale: cards[j].sc * (far ? 0.6 : 1), opacity: far ? 0 : 0.5, zIndex: 1 };
    };
    let active = 0;
    cards.forEach((c, j) => {
      set(c.fr.el, stateAt(j, 0), 0);
      set(c.cap, { opacity: j === 0 ? 1 : 0, visibility: j === 0 ? "visible" : "hidden" }, 0);
    });
    cards.forEach((c, k) => {
      let done = false;
      items["pic-" + k] = {
        el: c.fr.el,
        fire: (t, t2, quiet) => {
          if (done || quiet) return;
          done = true;
          if (k !== active) {
            const prev = active;
            active = k;
            cards.forEach((c2, j) => anim(c2.fr.el, [stateAt(j, k)], t - 0.2, 0.6, { ease: "out", fill: "forwards" }));
            anim(cards[prev].cap, [{ opacity: 1 }, { opacity: 0 }], t - 0.2, 0.2, { fill: "forwards" });
            set(cards[prev].cap, { visibility: "hidden" }, t);
            set(c.cap, { visibility: "visible" }, t - 0.05);
            anim(c.cap, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], t - 0.05, 0.35, { fill: "forwards" });
            cue(t - 0.2, "whoosh", 0.4);
          }
          if (c.fr.img) kenBurns(c.fr.img, t - 0.3, 6);
        },
      };
    });
    return items;
  }

  function exTwist(s, ex, EW, EH) {
    const v = s.visual;
    const items = {};
    const tone = v.tone || "flat";
    const kick = box(ex, "xp-twk", 0, 0, EW, null, `<span>${esc(tr("And one more…"))}</span>`);
    const bigTop = V ? 84 : 70;
    const bigH = V ? 250 : 230;
    const big = box(ex, "xp-twbig " + tone, 0, bigTop, EW, null, esc(v.big));
    const small = box(ex, "xp-twsm", 0, bigTop + bigH + 8, EW, null, esc(v.small));
    FITS.push(() => {
      K.fit(kick, { min: 22, max: 50 * F, maxH: 70, maxW: EW });
      K.fit(big, { min: 60, max: 210 * F, maxH: bigH, maxW: EW - 20 });
      K.fit(small, { min: 18, max: 34 * F, maxH: 90, maxW: EW - 40 });
    });
    const slot = slotOr(v.slot, "gallery-7", "gallery-6", "story", "topic");
    const pTop = bigTop + bigH + (V ? 110 : 90);
    const pedH = 90;
    const fb = fitBox(slot, EW * 0.62, EH - pTop - pedH + 14);
    pedestal(ex, EW / 2, EH - pedH, Math.min(EW, fb.w + 160), pedH);
    const fr = framePic(ex, slot, (EW - fb.w) / 2, EH - pedH + 16 - fb.h, fb.w, fb.h, { label: NAME });
    const curtain = box(ex, "xp-curtain", -10, -10, EW + 20, EH + 20);
    const cl = h("div", "xp-cl", curtain);
    const cr = h("div", "xp-cr", curtain);
    const q = h("div", "xp-q", curtain, "?");
    loop(q, [{ scale: 1, opacity: 0.85 }, { scale: 1.08, opacity: 1 }], 0, 0.8, { direction: "alternate" });
    const parts = [kick, big, small, fr.el];
    hideAt0(parts);
    let done = false;
    items.twist = {
      el: big,
      fire: (t) => {
        if (done) return;
        done = true;
        anim(cl, [{ translate: "0 0" }, { translate: "-105% 0" }], t - 0.12, 0.5, { ease: "in" });
        anim(cr, [{ translate: "0 0" }, { translate: "105% 0" }], t - 0.12, 0.5, { ease: "in" });
        anim(q, [{ opacity: 1 }, { opacity: 0, scale: 3 }], t - 0.12, 0.35, { fill: "forwards" });
        set(curtain, { visibility: "hidden" }, t + 0.45);
        parts.forEach((p) => set(p, { visibility: "visible" }, t - 0.1));
        anim(kick, [{ opacity: 0, translate: "0 -30px", letterSpacing: "30px" }, { opacity: 1, translate: "0 0", letterSpacing: "4px" }], t - 0.1, 0.5, { fill: "forwards" });
        anim(big, [{ opacity: 0, scale: 2.6, filter: "blur(18px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], t, 0.4, { ease: "out", fill: "forwards" });
        if (isNum(v.big)) K.countUp(big, v.big, t, 0.9);
        anim(small, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], t + 0.45, 0.4, { fill: "forwards" });
        anim(fr.el, [{ opacity: 0, translate: "0 140px", scale: 0.8 }, { opacity: 1, translate: "0 0", scale: 1 }], t + 0.3, 0.7, { ease: "spring", fill: "forwards" });
        if (fr.img) kenBurns(fr.img, t, 8);
        shake(ex, t + 0.08, 16);
        anim(flash, [{ opacity: 0 }, { opacity: 0.8 }, { opacity: 0 }], t - 0.05, 0.45, { fill: "forwards" });
        K.burst(ex, EW / 2, bigTop + bigH / 2, t + 0.1, { n: 30, dist: 420, size: 16, sound: false, z: 9 });
        cue(t - 0.05, "boom", 1);
      },
    };
    return items;
  }

  function exWatch(s, ex, EW, EH) {
    const v = s.visual;
    const items = {};
    const impLine = s.lines.find((l) => l.cue === "impact");
    let y0 = 0;
    if (impLine) {
      const ih = V ? 320 : 250;
      const ip = box(ex, "xp-glass xp-impact", 0, 0, EW, ih);
      h("div", "xp-imp-h", ip, `<i>${icon("heart")}</i><span>${esc(tr("What it means for you"))}</span>`);
      const txt = (B.engage && B.engage.impact) || String(impLine.text).replace(/\*\*/g, "").replace(/^why should you care\?\s*/i, "");
      const tx = box(ip, "xp-imp-tx", 28, V ? 96 : 82, EW - 56, null, esc(txt));
      FITS.push(() => K.fit(tx, { min: 18, max: 36 * F, maxH: ih - (V ? 116 : 100), maxW: EW - 56 }));
      h("div", "xp-ring see-through", ip);
      hideAt0(ip);
      let done = false;
      items.impact = {
        el: ip,
        fire: (t) => {
          if (done) return;
          done = true;
          set(ip, { visibility: "visible" }, t - 0.15);
          anim(ip, [{ opacity: 0, scale: 1.25, rotate: "-3deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], t - 0.15, 0.45, { ease: "spring", fill: "forwards" });
          cue(t - 0.1, "boom", 0.55);
        },
      };
      y0 = ih + 18;
    }
    const sp = box(ex, "xp-glass xp-sched", 0, y0, EW, EH - y0);
    h("div", "xp-h6", sp, `${icon("clock")}${esc(tr("Coming up on stage"))}`);
    const cued = new Set(s.lines.map((l) => l.cue));
    const rowMin = V ? 124 : 100;
    const maxRows = Math.max(1, Math.floor((EH - y0 - 64) / rowMin));
    let list = (v.items || []).map((it, k) => ({ ...it, k }));
    if (list.length > maxRows) list = [...list.filter((x) => cued.has("watch-" + x.k)), ...list.filter((x) => !cued.has("watch-" + x.k))].slice(0, maxRows).sort((a, b) => a.k - b.k);
    const rh = Math.min(V ? 170 : 150, (EH - y0 - 64) / Math.max(1, list.length));
    list.forEach((it, j) => {
      const r = box(sp, "xp-wrow", 18, 56 + j * rh, EW - 36, rh - 10);
      const lt = h("div", "xp-fact-lit see-through", r);
      const bd = box(r, "xp-wn", 14, (rh - 10 - 56 * F) / 2, 56 * F, 56 * F, String(it.k + 1));
      const ck = box(r, "xp-wck", 14, (rh - 10 - 56 * F) / 2, 56 * F, 56 * F, icon("check"));
      const tb = box(r, "xp-wtx", 56 * F + 34, (rh - 10) / 2, EW - 36 - 56 * F - 54, null);
      const tt = h("b", "", tb, esc(it.title));
      const bb = h("span", "", tb, esc(it.body));
      K.clampLines(bb, 1);
      h("div", "xp-ring see-through", r);
      FITS.push(() => {
        K.fit(tt, { min: 15, max: 27 * F, maxH: (rh - 10) * 0.5, maxW: EW - 36 - 56 * F - 54 });
      });
      void bd;
      anim(ck, [{ opacity: 0 }], 0, 0.01, { fill: "both" });
      let done = false;
      items["watch-" + it.k] = {
        el: r,
        fire: (t, t2, quiet) => {
          if (done) return;
          done = true;
          anim(r, [{ opacity: 0.4, translate: "24px 0" }, { opacity: 1, translate: "0 0" }], t - 0.1, 0.45, { ease: "spring" });
          if (!quiet) {
            anim(lt, [{ opacity: 0 }, { opacity: 1 }], t, 0.3);
            anim(ck, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], t + 0.5, 0.4, { ease: "spring" });
            cue(t + 0.5, "tick", 0.6);
          }
        },
        pre: (t) => anim(r, [{ opacity: 0.4 }], t, 0.01, { fill: "both" }),
      };
    });
    return items;
  }

  function exDrivers(s, ex, EW, EH) {
    const v = s.visual;
    const items = {};
    const ds = (v.drivers || []).slice(0, 3);
    const n = Math.max(1, ds.length);
    const meterH = V ? 150 : 130;
    const cardsH = EH - meterH - 18;
    const ch = (cardsH - (n - 1) * 14) / n;
    ds.forEach((dv, k) => {
      const c = box(ex, "xp-glass xp-drv", 0, k * (ch + 14), EW, ch);
      const slot = IMG["driver-" + k] ? "driver-" + k : null;
      let tx0 = 24;
      let fr = null;
      if (slot) {
        const fb = fitBox(slot, Math.min(280, ch * 1.8), ch - 20);
        fr = framePic(c, slot, 10, (ch - fb.h) / 2, fb.w, fb.h, { credit: false });
        tx0 = fb.w + 30;
      }
      const body = box(c, "xp-drv-b", tx0, 14, EW - tx0 - 20, ch - 28);
      const top = h("div", "xp-drv-top", body);
      h("span", "xp-drv-cat", top, esc(dv.category));
      const tone = dv.tone === "pressure" ? ["down", "Pressure"] : dv.tone === "support" ? ["up", "Support"] : ["flat", "Unclear"];
      const tp = h("span", `xp-pill sm ${tone[0]}`, top, `${icon(tone[0] === "flat" ? "flat" : tone[0])}${esc(tr(tone[1]))}`);
      const tt = h("b", "xp-drv-t", body, esc(dv.title));
      K.clampLines(tt, 2);
      h("span", "xp-drv-m", body, `${esc(dv.source)} · ${esc(dv.ago)}`);
      h("div", "xp-ring see-through", c);
      anim(tp, [{ opacity: 0 }], 0, 0.01, { fill: "both" });
      items["driver-" + k] = { el: c, fire: (t) => (anim(tp, [{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1 }], t + 0.5, 0.4, { ease: "spring" }), fr && fr.img && kenBurns(fr.img, t - 0.5, 10), cue(t + 0.5, "tick", 0.5)) };
    });
    const g = box(ex, "xp-glass xp-meter", 0, EH - meterH, EW, meterH);
    h("div", "xp-h6", g, `${esc(tr("Today's news leans"))} <b class="${esc(v.lean || "mixed")}">${esc(tr(v.lean || "mixed"))}</b>`);
    const tr2 = h("div", "xp-meter-t", g);
    const nd = h("i", "xp-meter-n", tr2);
    const left = `${50 + clamp((v.net || 0) / 3, -1, 1) * 45}%`;
    anim(nd, [{ left: "50%" }], 0, 0.01, { fill: "both" });
    h("div", "xp-ring see-through", g);
    items.meter = { el: g, fire: (t) => anim(nd, [{ left: "50%" }, { left }], t, 1.2, { ease: "springSoft" }) };
    return items;
  }

  const BUILD = { story: exStory, profile: exProfile, people: exPeople, market: exMarket, numbers: exNumbers, trends: exTrends, gallery: exGallery, twist: exTwist, watch: exWatch, drivers: exDrivers };

  /** Every cue gets a visible reaction exactly when its line starts. */
  function runCues(sc, enterT, tEnd, o = {}) {
    const lines = sc.s.lines.map((l) => ({ l, L: LINES[l.id] })).filter((x) => x.L);
    const fired = new Set();
    Object.values(sc.items).forEach((it) => it.pre && it.pre(enterT - 0.2));
    lines.forEach((x, k) => {
      const t = x.L.start;
      const t2 = k < lines.length - 1 ? lines[k + 1].L.start : tEnd;
      const key = x.l.cue;
      if (!key || key === "next") return;
      if (key === "punch") return punchAt(sc, x, t, t2);
      const it = sc.items[key];
      if (!it) return;
      if (!fired.has(it)) {
        fired.add(it);
        it.fire(t, t2);
      }
      ringOn(it.el, t, t2);
      if (o.cursor && it.rect) cur.to(t - 0.45, 0.6, it.rect.x + it.rect.w * 0.78, it.rect.y + Math.min(it.rect.h * 0.5, 90));
      host.hop(t);
      if (key === "twist") react(t + 0.05, "wow", true);
      else if (key === "impact") react(t, "hmm");
      else if (key === "chart") react(t + 1.8, sc.s.visual.changePct >= 0 ? "money" : "oops");
      else if (key.startsWith("stat-") && it.tone) react(t + 0.6, it.tone === "up" ? "money" : it.tone === "down" ? "oops" : "wow");
      else if (key.startsWith("person-")) react(t, "love");
      else if (key === "coverage" || key === "bars") react(t + 0.5, "fire");
    });
    Object.entries(sc.items).forEach(([key, it]) => {
      if (!fired.has(it)) {
        fired.add(it);
        it.fire(enterT + 0.6 + Object.keys(sc.items).indexOf(key) * 0.08, null, true);
      }
    });
  }
  function punchAt(sc, x, t, t2) {
    const st = sc.stamps[x.l.id];
    if (!st) return;
    const tOut = Math.min(t2 - 0.12, x.L.end + 1.4);
    set(st.el, { visibility: "visible" }, t - 0.15);
    anim(st.el, [{ opacity: 0, scale: 2.6, rotate: "-16deg" }, { opacity: 1, scale: 1, rotate: "-5deg" }], t - 0.15, 0.32, { ease: "out", fill: "forwards" });
    anim(st.el, [{ opacity: 1 }, { opacity: 0, scale: 0.85 }], tOut, 0.22, { fill: "forwards" });
    set(st.el, { visibility: "hidden" }, tOut + 0.24);
    anim(sc.ex, [{ opacity: 1 }, { opacity: 0.18 }], t - 0.2, 0.2, { fill: "forwards" });
    anim(sc.ex, [{ opacity: 0.18 }, { opacity: 1 }], tOut, 0.3, { fill: "forwards" });
    shake(sc.shk, t, 10);
    cue(t - 0.12, "boom", 0.7);
    if (stripFlash) anim(stripFlash, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0.2 }, { opacity: 1 }, { opacity: 0 }], t - 0.1, 0.9, { ease: "linear" });
    const tone = toneOf(sc.s);
    react(t, tone === "down" ? "oops" : tone === "up" ? "fire" : "wow", true);
  }
  function toneOf(s) {
    const v = s.visual || {};
    if (s.kind === "market") return v.changePct >= 0 ? "up" : "down";
    if (s.kind === "twist") return v.tone || "flat";
    if (s.kind === "numbers") return ((v.stats || [])[0] || {}).tone || "flat";
    if (s.kind === "story") {
      const f = (B.facts || [])[1];
      return f ? f.tone : "flat";
    }
    return "flat";
  }
  function makeStamps(sc, parent, rect) {
    sc.stamps = {};
    sc.s.lines.filter((l) => l.cue === "punch" && LINES[l.id]).forEach((l) => {
      const el = box(parent, "xp-stamp", rect.x, rect.y, rect.w, null);
      const kb = kblock(el, LINES[l.id], "xp-stamp-tx");
      FITS.push(() => {
        K.fit(kb.el, { min: 48, max: 150 * (V ? 1.05 : 1), maxH: rect.h, maxW: rect.w - 60 });
        el.style.top = Math.round(rect.y + (rect.h - el.offsetHeight) / 2) + "px";
      });
      hideAt0(el);
      sc.stamps[l.id] = { el, kb };
    });
  }

  let stripFlash = null;

  /* ===================== cold open: lights out, beam, pedestal, LED headline ===================== */
  function buildHook() {
    const blk = T("hook");
    if (!blk || !blk.lines.length) return null;
    const hk = h("div", "hook xp-hook", stage);
    const hl = blk.lines;
    const G = V
      ? { led: { x: 40, y: 230, w: 1000, h: 400 }, pic: { cx: 540, bottom: 1330, mw: 920, mh: 600 }, num: { x: 60, y: 720, w: 960, h: 330 }, sm: { x: 60, y: 1060, w: 960 } }
      : { led: { x: 110, y: 40, w: 1700, h: 300 }, pic: { cx: 960, bottom: 850, mw: 760, mh: 440 }, num: { x: 380, y: 380, w: 1100, h: 300 }, sm: { x: 380, y: 690, w: 1100 } };
    const hbg = h("div", "xp-hk-bg", hk);
    const beam = box(hk, "xp-hk-beam", W / 2 - (V ? 500 : 700), -40, V ? 1000 : 1400, H + 200);
    const beam2 = box(hk, "xp-hk-beam b2", W / 2 - (V ? 400 : 600), -40, V ? 800 : 1200, H + 200);
    K.particles(hk, { n: 22, kind: "spark", colors: [NEON[0], "#ffffff"], min: 2, max: 6, seed: "hk", rise: 220 });
    const ledP = box(hk, "xp-hk-led", G.led.x, G.led.y, G.led.w, G.led.h);
    h("div", "xp-pix see-through", ledP);
    const slot = slotOr("story", "topic", "gallery-0");
    const fb = fitBox(slot, G.pic.mw, G.pic.mh);
    const pedW = Math.min(W - 40, fb.w + 200);
    const ped = pedestal(hk, G.pic.cx, G.pic.bottom - 20, pedW, V ? 120 : 130);
    const fr = framePic(hk, slot, G.pic.cx - fb.w / 2, G.pic.bottom - fb.h, fb.w, fb.h, { label: NAME });
    const kbs = hl.map((l) => {
      const kb = kblock(ledP, l, "xp-hk-txt");
      FITS.push(() => {
        K.fit(kb.el, { min: 40, max: V ? 96 : 92, maxH: G.led.h - 50, maxW: G.led.w - 70 });
        kb.el.style.top = Math.round((G.led.h - kb.el.offsetHeight) / 2) + "px";
      });
      return kb;
    });
    const nf = (B.facts || [])[1];
    const showNum = nf && nf.big && String(nf.big).length <= 14;
    let numEl = null;
    let smEl = null;
    if (showNum) {
      numEl = box(hk, "xp-hk-num " + (nf.tone || "flat"), G.num.x, G.num.y, G.num.w, null, esc(nf.big));
      smEl = box(hk, "xp-hk-sm", G.sm.x, G.sm.y, G.sm.w, null, esc(nf.small || ""));
      FITS.push(() => {
        K.fit(numEl, { min: 80, max: V ? 250 : 260, maxH: G.num.h, maxW: G.num.w });
        numEl.style.top = Math.round(G.num.y + (G.num.h - numEl.offsetHeight) / 2) + "px";
        K.fit(smEl, { min: 18, max: V ? 44 : 38, maxH: 70, maxW: G.sm.w });
      });
    }
    const tease = box(hk, "xp-hk-tease", W / 2 - (V ? 220 : 200), V ? 760 : 400, V ? 440 : 400, V ? 440 : 400, `<b>?</b><span>${esc(tr("The twist"))}</span>`);
    return { blk, hk, hbg, beam, beam2, ledP, ped, fr, kbs, numEl, smEl, nf, tease, G };
  }
  function playHook(o) {
    if (!o) return;
    const { blk, hk, beam, beam2, ledP, ped, fr, kbs, numEl, smEl, nf, tease } = o;
    const t0 = blk.start;
    const t1 = blk.end;
    const l = blk.lines;
    cue(t0 + 0.02, "boom", 1);
    anim(beam, [{ rotate: "-55deg", opacity: 0 }, { rotate: "-10deg", opacity: 1, offset: 0.5 }, { rotate: "30deg", opacity: 0.55 }], t0 + 0.02, 1.0, { ease: "inOut" });
    loop(beam, [{ rotate: "30deg" }, { rotate: "-25deg" }], t0 + 1.02, 3.2, { direction: "alternate", fill: "forwards" });
    anim(beam2, [{ rotate: "50deg", opacity: 0 }, { rotate: "-20deg", opacity: 0.45 }], t0 + 0.2, 1.1, { ease: "inOut" });
    cue(t0 + 0.05, "whoosh", 0.8);
    anim(ledP, [{ opacity: 0, scale: "1 0.02" }, { opacity: 1, scale: "1 0.06", offset: 0.4 }, { opacity: 1, scale: "1 1" }], t0 + 0.15, 0.5, { ease: "out" });
    anim(ped, [{ opacity: 0, translate: "0 160px" }, { opacity: 1, translate: "0 0" }], t0 + 0.1, 0.7, { ease: "out" });
    anim(fr.el, [{ opacity: 0, translate: "0 260px", scale: 0.7 }, { opacity: 1, translate: "0 0", scale: 1 }], t0 + 0.25, 0.85, { ease: "spring" });
    if (fr.img) kenBurns(fr.img, t0, t1 - t0 + 0.5);
    cue(t0 + 0.3, "rise", 0.7);
    // headline slams in word by word, then each next line swaps in on the LED wall
    kbs.forEach((kb, i) => {
      const ln = kb.line;
      const tIn = i === 0 ? t0 + 0.05 : ln.start - 0.2;
      const tOut = i < kbs.length - 1 ? kbs[i + 1].line.start - 0.25 : t1 - 0.4;
      set(kb.el, { opacity: 0, visibility: "hidden" }, 0);
      set(kb.el, { visibility: "visible", opacity: 1 }, tIn);
      if (i === 0) {
        kb.spans.forEach((sp, k) => {
          const tk = ln.tokens[k];
          anim(sp, [{ opacity: 0, scale: 1.7, filter: "blur(10px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], tk.s - 0.05, 0.22, { ease: "out" });
          if (k % 2 === 0) cue(tk.s - 0.03, k === 0 ? "boom" : "pop", k === 0 ? 0.9 : 0.25);
        });
      } else anim(kb.el, [{ opacity: 0, translate: "0 40px", filter: "blur(10px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], tIn, 0.3, { fill: "forwards" });
      anim(kb.el, [{ opacity: 1 }, { opacity: 0 }], tOut, 0.22, { fill: "forwards" });
      set(kb.el, { visibility: "hidden" }, tOut + 0.24);
      kplay(kb);
    });
    // the guide zooms in and reacts
    const spot = V ? { x: 178, y: 1545, s: 1 } : { x: 1640, y: 650, s: 1.4 };
    host.place(0, 0.001, W / 2, H / 2, 0.05);
    host.assemble(t0 + 0.55);
    host.place(t0 + 0.55, 0.65, spot.x, spot.y, spot.s, "out");
    cue(t0 + 0.55, "whoosh", 0.6);
    react(t0 + 1.2, "wow", true);
    // the number
    const l2 = l[1];
    if (l2 && numEl) {
      const tn = l2.start - 0.12;
      hideAt0([numEl, smEl]);
      set([numEl, smEl], { visibility: "visible" }, tn);
      anim(numEl, [{ opacity: 0, scale: 2.4, filter: "blur(18px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], tn, 0.36, { ease: "out", fill: "forwards" });
      if (isNum(nf.big)) K.countUp(numEl, nf.big, tn, 0.8);
      anim(smEl, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], tn + 0.35, 0.35, { fill: "forwards" });
      anim(fr.el, [{ filter: "brightness(1)" }, { filter: "brightness(0.28) saturate(0.4)" }], tn, 0.3, { fill: "forwards" });
      anim(flash, [{ opacity: 0 }, { opacity: 0.7 }, { opacity: 0 }], tn, 0.35);
      shake(hk, tn + 0.15, 16);
      cue(tn, "boom", 1);
      react(l2.start + 0.25, nf.tone === "down" ? "oops" : nf.tone === "up" ? "money" : "wow", true);
      const out = l[2] ? l[2].start - 0.25 : t1 - 0.5;
      anim([numEl, smEl], [{ opacity: 1, translate: "0 0", scale: 1 }, { opacity: 0, translate: "0 -200px", scale: 0.6 }], out, 0.3, { ease: "in", fill: "forwards" });
    } else if (l2) {
      anim(fr.el, [{ scale: 1 }, { scale: 1.06 }], l2.start, 0.4, { fill: "forwards" });
      react(l2.start + 0.25, "wow", true);
    }
    // the promise of a twist
    const l3 = l[l.length - 1];
    if (l.length >= 3) {
      const idx = l3.tokens.findIndex((tk, i) => i > 0 && /[.!?।]$/.test(l3.tokens[i - 1].w));
      const tt = idx > 0 ? l3.tokens[idx].s - 0.1 : l3.start + 0.1;
      hideAt0(tease);
      set(tease, { visibility: "visible" }, tt);
      anim(tease, [{ opacity: 0, scale: 0.2, rotate: "-20deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], tt, 0.45, { ease: "spring", fill: "forwards" });
      loop(tease.querySelector("b"), [{ scale: 1 }, { scale: 1.12 }], tt + 0.45, 0.5, { direction: "alternate", fill: "forwards" });
      anim(fr.el, [{ opacity: 1 }, { opacity: 0.15 }], tt, 0.3, { fill: "forwards" });
      cue(tt, "boom", 0.8);
      react(tt + 0.2, "hmm", true);
    }
    cue(t1 - 0.9, "riser", 0.8);
    anim(hk, [{ opacity: 1, scale: 1, filter: "blur(0px)" }, { opacity: 0, scale: 1.3, filter: "blur(16px)" }], t1 - 0.35, 0.45, { ease: "in", fill: "forwards" });
    anim(flash, [{ opacity: 0 }, { opacity: 0.85 }, { opacity: 0 }], t1 - 0.3, 0.6, { ease: "out" });
    cue(t1 - 0.32, "whoosh", 1);
    set(hk, { visibility: "hidden" }, t1 + 0.15);
  }

  const hookO = buildHook();

  if (!V) await buildLong();
  else await buildVertical();
  K.finalize();

  /* =====================================================================================
   * 16:9 long video
   * ===================================================================================== */
  async function buildLong() {
    const n = B.sections.length;
    const PL = { x: 60, y: 120, w: 700, h: 734 };
    const EX = { x: 800, y: 120, w: 1060, h: 734 };
    const SPOT = { x: 172, y: 950 };
    const STRIP = { x: 310, y: 900, w: 1550, h: 104 };

    /* ---------- hud: ticker strip, caption bar ---------- */
    const strip = box(hud, "xp-strip", STRIP.x, STRIP.y, STRIP.w, STRIP.h);
    h("div", "xp-strip-b", strip, `<i></i>${esc(tr("Live"))} · ${esc(tr("Expo"))}`);
    const tkw = h("div", "xp-tkw", strip);
    const tkr = h("div", "tkr xp-tkr", tkw);
    K.tickerItems(tkr);
    B.sections.forEach((s) => h("span", "tk-topic", tkr, `★ ${esc(s.label)}`));
    stripFlash = h("div", "xp-strip-flash see-through", strip);
    const capbar = box(hud, "xp-capbar", STRIP.x, STRIP.y, STRIP.w, STRIP.h);
    const capInner = box(capbar, "xp-capin", 28, 0, STRIP.w - 56, STRIP.h);
    const capOpt = { cls: "xp-cap", min: 18, max: 34, maxH: STRIP.h - 14, maxW: STRIP.w - 56, boxH: STRIP.h };

    /* ---------- boot + intro: the stage powers up ---------- */
    const vIntro = h("div", "xp-view", views);
    const brand = box(vIntro, "xp-brand", 160, 150, 1600, 260);
    const brandName = h("div", "xp-brand-n", brand);
    const bChars = K.letters(brandName, B.channel);
    h("div", "xp-brand-s", brand, `${esc(tr("Live from the expo floor"))} · ${esc(B.date || B.dateShort || "")}`);
    const introB = T("intro");
    const ledTxt = box(vIntro, "xp-ledtxt", 160, 90, 1600, 260);
    const introSeq = introB ? capSeq(ledTxt, introB.lines, introB.end - 0.2, { cls: "xp-ledline", min: 40, max: 84, maxH: 240, maxW: 1600, boxH: 260 }) : [];
    const ipics = [slotOr("topic", "logo", "gallery-0"), slotOr("hq", "gallery-1", "story")].map((slot, k) => {
      const cx = k ? 1490 : 430;
      const fb = fitBox(slot, 420, 320);
      const pd = pedestal(vIntro, cx, 752, Math.min(560, fb.w + 140), 110);
      const fr = framePic(vIntro, slot, cx - fb.w / 2, 770 - fb.h, fb.w, fb.h, { label: NAME });
      return { pd, fr };
    });

    /* ---------- workspace: visitor check-in kiosk ---------- */
    const vKiosk = h("div", "xp-view", views);
    const kioskIn = h("div", "xp-camin", vKiosk);
    const kcam = K.camera(kioskIn);
    const bannerL = (() => {
      const slot = slotOr("topic", "logo", "gallery-2");
      const fb = fitBox(slot, 330, 560);
      return framePic(kioskIn, slot, 70 + (330 - fb.w) / 2, 160 + (560 - fb.h) / 2, fb.w, fb.h, { label: NAME });
    })();
    const bannerR = (() => {
      const slot = slotOr("story", "hq", "gallery-3");
      const fb = fitBox(slot, 330, 560);
      return framePic(kioskIn, slot, 1520 + (330 - fb.w) / 2, 160 + (560 - fb.h) / 2, fb.w, fb.h, { label: NAME });
    })();
    const kiosk = box(kioskIn, "xp-glass xp-kio", 460, 160, 1000, 610);
    box(kiosk, "xp-kio-k", 40, 34, 920, 30, `${icon("user")}<span>${esc(tr("Visitor check-in"))}</span>`);
    const kTitle = box(kiosk, "xp-kio-t", 40, 76, 920, null, esc(tr("Where do you want to go today?")));
    const kInput = box(kiosk, "xp-kio-in", 40, 196, 920, 96);
    h("div", "xp-kio-ic", kInput, icon("search"));
    const typed = box(kInput, "xp-typed", 76, null, 560, null);
    const typedText = h("span", "", typed);
    const caret = h("span", "xp-caret", typed);
    const goBtn = box(kInput, "xp-go", 920 - 22 - 240, 14, 240, 68, `${esc(tr("Start tour"))} ${icon("right")}`);
    const kChipsL = box(kiosk, "xp-kio-l", 40, 330, 920, 24, esc(tr("People also search")));
    const kChips = box(kiosk, "xp-kio-chips", 40, 366, 920, 120);
    (B.suggestions || []).slice(0, 6).forEach((s) => h("span", "xp-chip", kChips, esc(s)));
    const kInfo = box(kiosk, "xp-kio-info", 40, 530, 920, 40, `${icon("clock")}<span>${esc(B.dateShort || "")}</span><i></i>${icon("news")}<span>${(B.stats && B.stats.headlines) || ""} ${esc(tr("headlines"))}</span><i></i>${icon("people")}<span>${(B.stats && B.stats.outlets) || ""} ${esc(tr("outlets"))}</span>`);

    /* ---------- prep: setting up the booths ---------- */
    const vPrep = h("div", "xp-view", views);
    box(vPrep, "xp-vk-k", 60, 38, 1200, 30, `${icon("bolt")}<span>${esc(tr("Setting up the booths"))}</span>`);
    const pTitle = box(vPrep, "xp-vk-t", 60, 72, 1800, null, `${esc(tr("Building your expo"))} · <b>${esc(B.topic)}</b>`);
    const chk = box(vPrep, "xp-glass xp-chk", 60, 160, 700, 694);
    const hasMarket = B.sections.some((s) => s.kind === "market");
    const STEPS = [
      ...(B.stats && B.stats.headlines ? [{ b: tr("Reading headlines"), s: `${(B.stats && B.stats.outlets) || 0} ${tr("outlets, last 72 hours")}`, n: (B.stats && B.stats.headlines) || 0, shape: "news" }] : []),  // no "0 outlets" step for a script-made video
      { b: tr("Grouping stories"), s: tr("Same story, different outlets"), n: n, shape: "eye" },
      { b: tr("Checking searches"), s: tr("What people are typing"), n: Math.max((B.searches || []).length, 1), shape: "search" },
      ...(hasMarket ? [{ b: tr("Pulling market data"), s: tr("Price, range and index moves"), n: 3, shape: "chart" }] : []),
      { b: tr("Building the booths"), s: `${n} ${tr("booths")}`, n: n, shape: "star" },
    ];
    const steps = STEPS.map((st, k) => {
      const el = box(chk, "xp-step", 24, 30 + k * 128, 652, 112);
      const sbg = h("div", "xp-step-bg see-through", el);
      const sI = h("div", "xp-step-i", el);
      sI.innerHTML = `<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="14" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="2.5"/></svg>
        <svg class="spin" viewBox="0 0 34 34" style="transform-origin:17px 17px"><circle cx="17" cy="17" r="14" fill="none" stroke="var(--neon)" stroke-width="3" stroke-linecap="round" stroke-dasharray="22 88"/></svg>
        <svg class="done" viewBox="0 0 34 34" style="transform-origin:17px 17px"><circle cx="17" cy="17" r="15.5" fill="#22c55e"/><path d="M10.5 17.5l4.3 4.3 8.7-9" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      h("div", "xp-step-tx", el, `<b>${esc(st.b)}</b><span>${esc(st.s)}</span>`);
      const ct = h("div", "xp-step-n", el, "–");
      return { ...st, el, sbg, spin: sI.querySelector(".spin"), done: sI.querySelector(".done"), ct };
    });
    const dock = box(vPrep, "xp-glass xp-dock", 800, 160, 1060, 360);
    h("div", "xp-h6", dock, `${icon("grid")}${esc(tr("Loading dock"))}`);
    const belt = box(dock, "xp-belt", 0, 300, 1060, 24);
    const crateLayer = box(dock, "xp-crates", 0, 60, 1060, 236);
    const feed = (B.prepFeed || []).slice(0, 10);
    const gal = (B.gallery || []).filter((g) => IMG[g]);
    const crates = [];
    let gi = 0;
    feed.forEach((f, k) => {
      if (k % 3 === 1 && gi < gal.length) {
        const slot = gal[gi++];
        const fb = fitBox(slot, 300, 220);
        const fr = framePic(crateLayer, slot, 0, (236 - fb.h) / 2, fb.w, fb.h, { credit: false, cls: "xp-crate-pic" });
        crates.push({ el: fr.el, w: fb.w });
      }
      const c = box(crateLayer, "xp-crate", 0, 8, 300, 220);
      mono(f.source, c);
      const b = h("b", "", c, esc(f.title));
      K.clampLines(b, 3);
      h("span", "", c, `${esc(f.source)} · ${esc(f.ago)}`);
      crates.push({ el: c, w: 300 });
    });
    const counters = box(vPrep, "xp-glass xp-counters", 800, 540, 1060, 314);
    const CN = [
      [(B.stats && B.stats.headlines) || 0, tr("headlines")],
      [(B.stats && B.stats.outlets) || 0, tr("outlets")],
      [n, tr("booths")],
    ].map(([num, lab], k) => {
      const c = box(counters, "xp-cnt", 30 + k * 340, 30, 320, 150);
      const nn = h("div", "xp-cnt-n", c, "0");
      h("div", "xp-cnt-l", c, esc(lab));
      return { nn, num: Number(num) || 0 };
    });
    const srcRow = box(counters, "xp-srcs", 30, 200, 1000, 90);
    const sChips = (B.sources || []).slice(0, 8).map((s) => {
      const c = h("span", "xp-chip", srcRow);
      mono(s, c);
      c.appendChild(document.createTextNode(s));
      return c;
    });

    /* ---------- board: the expo floor map ---------- */
    const vMap = h("div", "xp-view xp-mapv", views);
    const mapIn = h("div", "xp-camin", vMap);
    const mcam = K.camera(mapIn);
    box(mapIn, "xp-vk-k", 330, 38, 900, 30, `${icon("grid")}<span>${esc(tr("Expo floor map"))}</span>`);
    const mTitle = box(mapIn, "xp-vk-t", 330, 72, 1200, null, `${esc(B.topic)} · <b>${esc(B.dateShort || "")}</b>`);
    box(mapIn, "xp-mleg", 1560, 70, 300, 50, `${icon("star")}<span>${n} ${esc(tr("booths"))}</span>`);
    const plan = box(mapIn, "xp-plan", 330, 140, 1530, 714);
    const cols = n <= 3 ? n : n <= 6 ? 3 : n <= 8 ? 4 : 5;
    const rowsN = Math.ceil(n / cols);
    const bw = (1530 - 100 - (cols - 1) * 44) / cols;
    const bh = (714 - 90 - (rowsN - 1) * 64) / rowsN;
    const pathSvg = box(plan, "xp-path see-through", 0, 0, 1530, 714);
    const BOOTH_SLOT = { story: ["story"], profile: ["hq", "logo", "topic"], people: ["person-0", "person-1", "person-2", "portrait"], market: ["market"], numbers: ["hq", "gallery-2"], trends: ["trends"], gallery: ["gallery-0", "gallery-1"], drivers: ["driver-0", "driver-1"], watch: ["topic", "gallery-3"], twist: [] };
    const booths = B.sections.map((s, i) => {
      const r = Math.floor(i / cols);
      const cc = r % 2 === 0 ? i % cols : cols - 1 - (i % cols);
      const m = Math.min(cols, n - r * cols);
      const offX = r % 2 === 0 ? 0 : (cols - m) * (bw + 44);
      const x = 50 + offX + cc * (bw + 44) - (r % 2 === 0 ? 0 : 0);
      const y = 45 + r * (bh + 64);
      const c = box(plan, "xp-booth", x, y, bw, bh);
      c.style.setProperty("--c", s.color || NEON[0]);
      const thH = bh * 0.52;
      const th = box(c, "xp-bth", 10, 10, bw - 20, thH);
      const slot = s.kind === "twist" ? null : slotOr(...(BOOTH_SLOT[s.kind] || []), `gallery-${(i + 4) % 8}`);
      let fr = null;
      if (s.kind === "twist") h("div", "xp-bq", th, "?");
      else if (slot) {
        const fb = fitBox(slot, bw - 20, thH);
        fr = framePic(th, slot, (bw - 20 - fb.w) / 2, (thH - fb.h) / 2, fb.w, fb.h, { credit: false });
      } else h("div", "xp-bq ic", th, icon(K.KIND_ICON[s.kind] || "grid"));
      const num = box(c, "xp-bnum", 18, 18, null, null, pad2(i + 1));
      const lab = box(c, "xp-blab", 18, thH + 22, bw - 36, null, esc(s.label));
      FITS.push(() => K.fit(lab, { min: 14, max: 26, maxH: bh - thH - 76, maxW: bw - 36 }));
      const foot = box(c, "xp-bfoot", 18, bh - 42, bw - 36, 28);
      h("span", "xp-bic", foot, icon(K.KIND_ICON[s.kind] || "grid"));
      const st1 = h("span", "xp-bst", foot, esc(tr("Open")));
      const st2 = h("span", "xp-bst ok", foot, `${icon("check")}${esc(tr("Visited"))}`);
      const hl = h("div", "xp-bhl see-through", c);
      void num;
      return { c, fr, hl, st1, st2, x, y, cx: 330 + x + bw / 2, cy: 140 + y + bh / 2 };
    });
    {
      const pts = booths.map((b) => [b.cx - 330, b.cy - 140]);
      const d = pts.map((p, k) => `${k ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");
      pathSvg.innerHTML = `<svg width="1530" height="714" viewBox="0 0 1530 714"><path class="xp-pathbg" d="${d}"/><path class="xp-pathfl" d="${d}"/></svg>`;
    }
    const pathFl = pathSvg.querySelector(".xp-pathfl");
    const pin = box(mapIn, "xp-pin see-through qa-skip", 0, 0, 60, 60, `<i></i>`);

    /* ---------- sections: one booth each ---------- */
    const scenes = B.sections.map((s, i) => {
      const el = h("div", "xp-view xp-scene", views);
      el.style.setProperty("--c", s.color || NEON[0]);
      const shk = h("div", "xp-shk", el);
      const hdr = box(shk, "xp-hdr", 60, 38, 1200, 56);
      h("span", "xp-tag", hdr, `${esc(tr("Booth"))} ${pad2(i + 1)}`);
      h("span", "xp-lab", hdr, `${icon(K.KIND_ICON[s.kind] || "grid")}<span>${esc(s.label)}</span>`);
      const dots = box(shk, "xp-dots", 1460, 46, 400, 40);
      h("span", "xp-dots-n", dots, `${pad2(i + 1)} / ${pad2(n)}`);
      B.sections.forEach((_, k) => h("i", k < i ? "done" : k === i ? "on" : "", dots));
      const pl = box(shk, "xp-glass xp-plaque", PL.x, PL.y, PL.w, PL.h);
      h("div", "xp-plaque-bar see-through", pl);
      const title = kblock(pl, LINES[s.title.id], "xp-ttl");
      const body = box(pl, "xp-body", 36, 200, PL.w - 72, null);
      const paras = s.lines.filter((l) => l.cue !== "punch" && l.cue !== "next" && LINES[l.id]).map((l) => kblock(body, LINES[l.id], "xp-p"));
      const ex = box(shk, "xp-ex", EX.x, EX.y, EX.w, EX.h);
      const items = (BUILD[s.kind] || (() => ({})))(s, ex, EX.w, EX.h);
      const sc = { s, i, el, shk, hdr, dots, pl, title, body, paras, ex, items };
      makeStamps(sc, shk, { x: EX.x + 20, y: EX.y + 120, w: EX.w - 40, h: 420 });
      const nx = s.lines.find((l) => l.cue === "next" && LINES[l.id]);
      if (nx) {
        const sign = box(hud, "xp-next", STRIP.x, STRIP.y, STRIP.w, STRIP.h);
        h("div", "xp-next-b", sign, `<span>${esc(tr("Next booth"))}</span>${icon("right")}`);
        const kb = kblock(sign, LINES[nx.id], "xp-next-tx");
        FITS.push(() => {
          K.fit(kb.el, { min: 18, max: 40, maxH: STRIP.h - 16, maxW: STRIP.w - 330 });
          kb.el.style.top = Math.round((STRIP.h - kb.el.offsetHeight) / 2) + "px";
        });
        sc.next = { sign, kb, line: LINES[nx.id] };
      }
      FITS.push(() => {
        K.fit(title.el, { min: 32, max: 58, maxH: 214, maxW: PL.w - 72 });
        const top = 36 + title.el.offsetHeight + 26;
        body.style.top = top + "px";
        K.fit(body, { min: 17, max: 32, maxH: PL.h - top - 34, maxW: PL.w - 72 });
      });
      return sc;
    });

    /* ---------- recap: the exit hall ---------- */
    const vRecap = h("div", "xp-view", views);
    const rc = T("recap");
    box(vRecap, "xp-vk-k", 60, 38, 1100, 30, `${icon("check")}<span>${esc(tr("Before you leave the expo"))}</span>`);
    const rTitle = box(vRecap, "xp-vk-t", 60, 72, 1100, null, esc(`${(rc && rc.lines.length) || 3} ${tr("things to remember")}`));
    const rLines = rc ? rc.lines : [];
    const rn = Math.max(1, rLines.length);
    const rRowH = Math.min(196, (690 - (rn - 1) * 18) / rn);
    const rRows = rLines.map((l, k) => {
      const r = box(vRecap, "xp-glass xp-tkrow", 60, 170 + k * (rRowH + 18), 1120, rRowH);
      h("div", "xp-tkn", r, String(k + 1));
      const kb = kblock(r, l, "xp-tktx");
      FITS.push(() => {
        K.fit(kb.el, { min: 20, max: 42, maxH: rRowH - 30, maxW: 1120 - 150 });
        kb.el.style.top = Math.round((rRowH - kb.el.offsetHeight) / 2) + "px";
      });
      return { r, kb };
    });
    const rPics = [slotOr("story", "topic"), slotOr("gallery-4", "hq", "gallery-0"), slotOr("gallery-5", "market", "gallery-1")].filter(Boolean);
    const rFr = [...new Set(rPics)].slice(0, 3).map((slot, k, arr) => {
      const hh = (690 - (arr.length - 1) * 24) / arr.length;
      const fb = fitBox(slot, 620, hh);
      return framePic(vRecap, slot, 1240 + (620 - fb.w) / 2, 170 + k * (hh + 24) + (hh - fb.h) / 2, fb.w, fb.h, { credit: k === 0 });
    });

    /* ---------- outro: confetti finale ---------- */
    const vOut = h("div", "xp-view", views);
    const ou = T("outro");
    const qLine = ou && ou.lines.find((l) => /^outro-0/.test(l.id) || /\?/.test(l.tokens.map((t) => t.w).join(" ")));
    const bubble = box(vOut, "xp-glass xp-bubble", 360, 60, 1200, 270);
    h("div", "xp-bub-h", bubble, `${icon("comment")}<span>${esc(tr("Tell us in the comments"))}</span>`);
    const qkb = qLine ? kblock(bubble, qLine, "xp-bub-tx") : null;
    if (qkb)
      FITS.push(() => {
        K.fit(qkb.el, { min: 26, max: 58, maxH: 170, maxW: 1120 });
      });
    const oPics = [slotOr("gallery-6", "topic", "story"), slotOr("gallery-7", "hq", "gallery-1")].map((slot, k) => {
      const cx = k ? 1610 : 310;
      const fb = fitBox(slot, 400, 300);
      const pd = pedestal(vOut, cx, 720, Math.min(520, fb.w + 130), 110);
      const fr = framePic(vOut, slot, cx - fb.w / 2, 738 - fb.h, fb.w, fb.h, { label: NAME });
      return { pd, fr };
    });
    const sub = box(vOut, "xp-sub", 760, 730, 400, 96);
    const subOff = h("div", "xp-sub-b", sub, `${icon("bell")}<span>${esc(tr("Subscribe"))}</span>`);
    const subOn = h("div", "xp-sub-b on", sub, `${icon("check")}<span>${esc(tr("Subscribed"))}</span>`);
    const endline = box(vOut, "xp-endline", 560, 842, 800, 40, `${esc(tr("New brief every weekday"))} · ${esc(B.channel)}`);
    const otherOut = ou ? ou.lines.filter((l) => l !== qLine) : [];

    const fade = h("div", "xp-fade", stage);

    /* ================= measure ================= */
    await K.ready();
    K.setRoot(camEl);
    FITS.forEach((f) => f());
    typedText.textContent = B.prompt || "";
    K.fit(typed, { min: 16, max: 34, maxH: 90, maxW: 540 });
    typedText.textContent = "";
    K.fit(kTitle, { min: 30, max: 54, maxH: 120, maxW: 920 });
    K.fit(pTitle, { min: 28, max: 52, maxH: 70, maxW: 1800 });
    K.fit(mTitle, { min: 26, max: 46, maxH: 64, maxW: 1200 });
    K.fit(rTitle, { min: 30, max: 54, maxH: 70, maxW: 1100 });
    scenes.forEach((sc) => {
      Object.values(sc.items).forEach((it) => (it.rect = K.rectOf(it.el)));
    });
    rRows.forEach((r) => (r.rect = K.rectOf(r.r)));
    const goRect = K.rectOf(goBtn);
    const inRect = K.rectOf(kInput);
    const subRect = K.rectOf(sub);
    K.marquee(tkr, 70);

    /* ================= schedule ================= */
    if (!hookO) host.place(0, 0.001, 960, 640, 1.6);
    playHook(hookO);
    const hookEnd = hookO ? hookO.blk.end : 0;
    // environment powers up
    const boot = T("boot");
    const b0 = boot ? boot.start : hookEnd;
    set(env, { opacity: 0.25 }, 0);
    anim(env, [{ opacity: 0.25 }, { opacity: 1 }], b0, 1.2, { fill: "forwards" });
    lamps.forEach((l, k) => {
      set(l, { opacity: 0.15 }, 0);
      anim(l, [{ opacity: 0.15 }, { opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }], b0 + 0.1 + k * 0.08, 0.3, { ease: "linear", fill: "forwards" });
      if (k % 3 === 0) cue(b0 + 0.1 + k * 0.08, "tick", 0.4);
    });
    anim(blobs, [{ opacity: 0 }, { opacity: 1 }], b0 + 0.3, 1.2, { fill: "forwards" });
    set(dimmer, { opacity: 0 }, 0);
    hideAt0([strip, capbar]);
    cue(b0 + 0.1, "rise", 0.8);
    hideAt0(fade);

    // ----- boot / intro
    const iEnd = introB ? introB.end : b0 + 3;
    showView(vIntro, b0 + 0.1, iEnd - 0.3, { s0: 1.1 });
    set(brand, { opacity: 1 }, 0);
    anim(bChars, [{ opacity: 0, translate: "0 50px", filter: "blur(12px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], b0 + 0.3, 0.5, { stagger: 0.035 });
    cue(b0 + 0.3, "boom", 0.7);
    const l0 = introB && introB.lines[0];
    if (l0) anim(brand, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -60px" }], l0.start - 0.5, 0.35, { fill: "forwards" });
    capPlay(introSeq);
    ipics.forEach((p, k) => {
      const ta = (introB ? introB.start : b0) + 0.4 + k * 0.25;
      anim(p.pd, [{ opacity: 0, translate: "0 120px" }, { opacity: 1, translate: "0 0" }], ta, 0.6);
      anim(p.fr.el, [{ opacity: 0, translate: "0 200px", scale: 0.7 }, { opacity: 1, translate: "0 0", scale: 1 }], ta + 0.1, 0.8, { ease: "spring" });
      if (p.fr.img) kenBurns(p.fr.img, ta, iEnd - ta + 1);
      cue(ta + 0.1, "rise", 0.4);
    });
    host.place(hookEnd - 0.1, 0.9, 960, 640, 1.6, "inOut");
    if (introB) {
      const L = introB.lines;
      if (L[0]) host.hop(L[0].start);
      if (L[1]) {
        const tk = L[1].tokens;
        host.morph(tk[Math.floor(tk.length * 0.3)].s, "news").morph(tk[Math.floor(tk.length * 0.55)].s, "search").morph(tk[Math.floor(tk.length * 0.8)].s, "chart");
      }
      if (L[2]) {
        host.morph(L[2].start - 0.2, "owl");
        react(L[2].start + 0.4, "wow", true);
      }
    }

    // ----- workspace: kiosk
    const ws = T("workspace");
    const s0 = ws.start;
    const pr = T("prep");
    showView(vKiosk, s0 + 0.1, pr.start, { s0: 0.92 });
    host.place(s0 + 0.1, 0.9, SPOT.x, SPOT.y, 1, "inOut");
    cue(s0 + 0.15, "whoosh", 0.7);
    anim([bannerL.el, bannerR.el], [{ opacity: 0, translate: "0 80px" }, { opacity: 1, translate: "0 0" }], s0 + 0.4, 0.6, { stagger: 0.15 });
    [bannerL, bannerR].forEach((b) => b.img && kenBurns(b.img, s0, pr.start - s0 + 1));
    anim(kiosk, [{ opacity: 0, translate: "0 60px", scale: 0.96 }, { opacity: 1, translate: "0 0", scale: 1 }], s0 + 0.3, 0.7, { ease: "spring" });
    anim([...kChips.children], [{ opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1 }], s0 + 0.9, 0.35, { stagger: 0.07, ease: "spring" });
    const typing = ws.typing || [];
    const tStart = typing.length ? typing[0] : s0 + 2;
    const tEnd = typing.length ? typing[typing.length - 1] : s0 + 3;
    kcam.to(tStart - 0.7, 0.8, 1.28, inRect.cx, inRect.cy + 40);
    const zoomHide = [bannerL.el, bannerR.el, kChipsL, kChips, kInfo];
    anim(zoomHide, [{ opacity: 1 }, { opacity: 0 }], tStart - 0.7, 0.4, { fill: "forwards" });
    anim(zoomHide, [{ opacity: 0 }, { opacity: 1 }], tEnd + 0.8, 0.5, { fill: "forwards" });
    typing.forEach((tt, k) => k % 2 === 0 && cue(tt, "key", 0.7));
    hook((t) => {
      let k = 0;
      while (k < typing.length && typing[k] <= t) k++;
      typedText.textContent = (B.prompt || "").slice(0, k);
      caret.style.opacity = t < tStart - 0.4 ? 0 : t <= tEnd + 0.5 || Math.floor(t * 2.2) % 2 === 0 ? 1 : 0;
    });
    host.morph(tStart - 0.3, "search");
    cur.to(s0 + 0.8, 0.01, 1700, 980).show(s0 + 0.9);
    const press = tEnd + 0.45;
    cur.to(press - 0.75, 0.6, goRect.cx + 30, goRect.cy + 10).click(press);
    anim(goBtn, [{ scale: 1 }, { scale: 0.92 }, { scale: 1.04 }, { scale: 1 }], press - 0.05, 0.35, { ease: "inOut" });
    cue(press, "enter");
    kcam.reset(press + 0.3, 0.8);
    host.morph(press + 0.2, "owl");
    react(press + 0.3, "yay");
    const wsCap = capSeq(capInner, [...ws.lines], pr.start, capOpt);
    capPlay(wsCap);
    set(capbar, { visibility: "visible" }, s0);
    anim(capbar, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], s0 + 0.3, 0.5, { fill: "forwards" });

    // ----- prep
    const p0 = pr.start;
    const p1 = pr.end;
    const bd = T("board");
    showView(vPrep, p0 + 0.1, bd.start + 0.1, { s0: 1.06 });
    anim(chk, [{ opacity: 0, translate: "-60px 0" }, { opacity: 1, translate: "0 0" }], p0 + 0.3, 0.6);
    anim([dock, counters], [{ opacity: 0, translate: "60px 0" }, { opacity: 1, translate: "0 0" }], p0 + 0.4, 0.6, { stagger: 0.15 });
    loop(belt, [{ backgroundPosition: "0 0" }, { backgroundPosition: "-80px 0" }], 0, 0.6, { ease: "linear" });
    const work0 = p0 + 0.8;
    const work1 = p1 - 1.3;
    const per = (work1 - work0) / steps.length;
    steps.forEach((st, k) => {
      const a = work0 + k * per;
      const b = a + per;
      set(st.spin, { opacity: 0 }, 0);
      set(st.done, { opacity: 0 }, 0);
      anim(st.sbg, [{ opacity: 0 }, { opacity: 1 }], a, 0.3);
      set(st.spin, { opacity: 1 }, a);
      loop(st.spin, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 0.8, { ease: "linear" });
      set(st.spin, { visibility: "hidden" }, b);
      anim(st.done, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], b, 0.35, { ease: "spring" });
      anim(st.sbg, [{ opacity: 1 }, { opacity: 0 }], b + 0.3, 0.4);
      cue(b, "tick", 0.6);
      host.morph(a + 0.05, st.shape);
      hook((t) => (st.ct.textContent = t < a ? "–" : `${Math.round(easeOut(prog(t, a, b)) * st.n)}`));
    });
    host.morph(work1 + 0.35, "check").morph(p1 - 0.2, "owl");
    react(work1 + 0.4, "yay");
    let cx0 = 0;
    const speed = 300;
    crates.forEach((c, k) => {
      const ta = p0 + 0.3 + cx0 / speed;
      const dist = 1060 + c.w + 40;
      anim(c.el, [{ translate: "1080px 0" }, { translate: `${-c.w - 20}px 0` }], ta, dist / speed, { ease: "linear" });
      cx0 += c.w + 40;
      if (k % 3 === 0) cue(ta + 0.5, "blip", 0.25);
    });
    CN.forEach((c, k) => hook((t) => (c.nn.textContent = Math.round(easeOut(prog(t, work0 + k * 0.4, work1)) * c.num))));
    anim(sChips, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], p0 + 1.0, 0.4, { stagger: Math.min(0.5, (work1 - p0 - 1.2) / Math.max(1, sChips.length)), ease: "spring" });
    capPlay(capSeq(capInner, pr.lines, bd.start + 0.2, capOpt));

    // ----- board: the floor map
    const v0 = bd.start + 0.2;
    showView(vMap, v0, null, { s0: 1.12 });
    anim(plan, [{ opacity: 0, rotate: "x 40deg", translate: "0 80px" }, { opacity: 1, rotate: "x 0deg", translate: "0 0" }], v0 + 0.1, 0.8);
    cue(v0 + 0.1, "whoosh", 0.7);
    booths.forEach((b, k) => {
      const a = v0 + 0.35 + k * 0.1;
      anim(b.c, [{ opacity: 0, translate: "0 50px", scale: 0.85 }, { opacity: 1, translate: "0 0", scale: 1 }], a, 0.55, { ease: "spring" });
      if (k % 2 === 0) cue(a, "pop", 0.3);
      set(b.st2, { opacity: 0 }, 0);
      if (b.fr && b.fr.img) kenBurns(b.fr.img, a, 30);
    });
    const PL0 = pathFl.getTotalLength();
    pathFl.style.strokeDasharray = `${PL0}`;
    anim(pathFl, [{ strokeDashoffset: PL0 }], 0, 0.01, { fill: "both" });
    set(pin, { opacity: 0 }, 0);
    const pinTo = (t, k, dur = 0.5) => anim(pin, [{ translate: `${booths[k].cx - 30}px ${booths[k].cy - (bh / 2) - 56}px`, opacity: 1 }], t, dur, { ease: "inOut", fill: "forwards" });
    const L1 = bd.lines[0];
    const marks = (L1 && L1.marks) || [];
    capPlay(capSeq(capInner, bd.lines, B.sections.length ? T("sec-0").start - 0.1 : bd.end, capOpt));
    host.morph(bd.start + 0.4, "eye");
    marks.forEach((mk) => {
      const ci = B.sections.findIndex((s) => s.id === mk.key);
      if (ci < 0) return;
      const b = booths[ci];
      const t = (L1.tokens[mk.at] || L1.tokens[0]).s;
      cur.to(t - 0.5, 0.5, b.cx + bw * 0.25, b.cy + 20);
      anim(b.hl, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], t - 0.05, 1.2, { ease: "inOut" });
      anim(b.c, [{ scale: 1 }, { scale: 1.05 }, { scale: 1 }], t - 0.05, 0.6, { ease: "inOut" });
      cue(t, "blip", 0.35);
    });
    host.morph(bd.end - 0.8, "owl");
    if (booths[0]) pinTo(bd.end - 1.2, 0, 0.6);

    // ----- sections
    const ENTER = ["dive", "whip", "rise", "zoom", "drop", "flip"];
    scenes.forEach((sc, i) => {
      const blk = T(`sec-${i}`);
      const S = blk.start;
      const Eend = blk.end;
      const b = booths[i];
      const enterT = S + 1.05;
      const exitT = Eend - 1.35;
      // click the booth, the drone dives in
      cur.to(S + 0.05, 0.65, b.cx + 10, b.cy + 10).click(S + 0.8);
      anim(b.c, [{ scale: 1 }, { scale: 0.94 }, { scale: 1.06 }], S + 0.75, 0.3, { ease: "inOut", fill: "forwards" });
      pinTo(S + 0.1, i, 0.6);
      if (i > 0) {
        const L = pathFl.getTotalLength();
        const segFrac = i / Math.max(1, n - 1);
        anim(pathFl, [{ strokeDashoffset: L * (1 - segFrac) }], S + 0.1, 0.6, { fill: "forwards" });
      }
      mcam.to(S + 0.9, 0.75, 2.6, b.cx, b.cy);
      cue(S + 0.9, "whoosh", 0.9);
      anim(vMap, [{ opacity: 1 }, { opacity: 0 }], S + 1.25, 0.3, { fill: "forwards" });
      set(vMap, { visibility: "hidden" }, S + 1.6);
      // the booth scene
      const style = ENTER[i % ENTER.length];
      sc.el.style.transformOrigin = `${b.cx}px ${b.cy}px`;
      set(sc.el, { opacity: 0, visibility: "hidden" }, 0);
      set(sc.el, { visibility: "visible" }, enterT);
      const from = {
        dive: { opacity: 0, scale: 0.2, filter: "blur(14px)" },
        whip: { opacity: 0, translate: "1500px 0", filter: "blur(22px)" },
        rise: { opacity: 0, translate: "0 500px", scale: 0.9 },
        zoom: { opacity: 0, scale: 1.7, filter: "blur(16px)" },
        drop: { opacity: 0, translate: "0 -900px" },
        flip: { opacity: 0, rotate: "y 70deg", scale: 0.9 },
      }[style];
      const to = { opacity: 1, translate: "0 0", scale: 1, filter: "blur(0px)", rotate: "y 0deg" };
      const fromFull = { translate: "0 0", scale: 1, filter: "blur(0px)", rotate: "y 0deg", ...from };
      anim(sc.el, [fromFull, to], enterT, 0.6, { ease: style === "drop" ? "spring" : "out", fill: "forwards" });
      anim(sc.hdr, [{ opacity: 0, translate: "0 -40px" }, { opacity: 1, translate: "0 0" }], enterT + 0.2, 0.4);
      anim(sc.pl, [{ opacity: 0, translate: "-80px 0" }, { opacity: 1, translate: "0 0" }], enterT + 0.15, 0.5, { ease: "out" });
      anim(sc.ex, [{ opacity: 0, translate: "80px 0" }, { opacity: 1, translate: "0 0" }], enterT + 0.2, 0.5);
      anim(sc.title.spans, [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "0 0" }], enterT + 0.25, 0.45, { stagger: 0.03 });
      if (i === 0) {
        set(strip, { visibility: "visible" }, enterT);
        anim(strip, [{ opacity: 0, translate: "0 60px" }, { opacity: 1, translate: "0 0" }], enterT, 0.5, { fill: "forwards" });
      }
      cue(enterT, "pop", 0.4);
      if (sc.s.kind === "twist") {
        anim(dimmer, [{ opacity: 0 }, { opacity: 0.8 }], S + 0.9, 0.6, { fill: "forwards" });
        anim(dimmer, [{ opacity: 0.8 }, { opacity: 0 }], exitT, 0.6, { fill: "forwards" });
      }
      kplay(sc.title);
      sc.paras.forEach((p) => {
        p.boxes = null;
        kplay(p);
      });
      // the guide reacts and wears the booth's shape
      host.morph(enterT + 0.3, K.KIND_SHAPE[sc.s.kind] || "owl");
      const tl = LINES[sc.s.title.id];
      if (sc.s.kind !== "twist") react(tl.start + 0.1, K.KIND_REACT[sc.s.kind] || "yay");
      else host.wiggle(tl.start);
      host.morph(Eend - 1.7, "owl");
      runCues(sc, enterT, exitT, { cursor: true });
      // next booth sign
      if (sc.next) {
        const t = sc.next.line.start - 0.3;
        hideAt0(sc.next.sign);
        set(sc.next.sign, { visibility: "visible" }, t);
        anim(sc.next.sign, [{ opacity: 0, translate: "110% 0" }, { opacity: 1, translate: "0 0" }], t, 0.45, { ease: "spring", fill: "forwards" });
        anim(sc.next.sign, [{ opacity: 1 }, { opacity: 0, translate: "-30% 0" }], Eend - 0.9, 0.35, { fill: "forwards" });
        set(sc.next.sign, { visibility: "hidden" }, Eend - 0.5);
        anim(tkw, [{ opacity: 1 }, { opacity: 0 }], t, 0.2, { fill: "forwards" });
        anim(tkw, [{ opacity: 0 }, { opacity: 1 }], Eend - 0.6, 0.3, { fill: "forwards" });
        kplay(sc.next.kb);
        cue(t, "whoosh", 0.5);
        host.wiggle(t + 0.2);
        const sr = K.rectOf(sc.next.sign);
        cur.to(t + 0.1, 0.6, sr.x + 200, sr.y + sr.h / 2 + 8);
      }
      // back to the map; the booth is ticked off
      anim(sc.el, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.25 }], exitT, 0.5, { ease: "in", fill: "forwards" });
      set(sc.el, { visibility: "hidden" }, exitT + 0.52);
      cue(exitT, "whoosh", 0.6);
      if (i < n - 1 || !rc) {
        set(vMap, { visibility: "visible" }, exitT + 0.05);
        anim(vMap, [{ opacity: 0 }, { opacity: 1 }], exitT + 0.05, 0.4, { fill: "forwards" });
        mcam.reset(exitT + 0.05, 0.8);
      }
      anim(b.st1, [{ opacity: 1 }, { opacity: 0 }], exitT + 0.6, 0.2, { fill: "forwards" });
      anim(b.st2, [{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1 }], exitT + 0.7, 0.35, { ease: "spring", fill: "forwards" });
      anim(b.c, [{ scale: 1.06 }, { scale: 1 }], exitT + 0.6, 0.4, { fill: "forwards" });
      cue(exitT + 0.75, "tick", 0.5);
    });

    // ----- recap
    if (rc) {
      const r0 = rc.start;
      anim(strip, [{ opacity: 1 }, { opacity: 0, translate: "0 60px" }], r0, 0.4, { fill: "forwards" });
      showView(vRecap, r0 + 0.3, ou ? ou.start + 0.1 : total, { s0: 1.08 });
      anim(rRows.map((r) => r.r), [{ opacity: 0, translate: "-60px 0" }, { opacity: 1, translate: "0 0" }], r0 + 0.5, 0.5, { stagger: 0.15 });
      rFr.forEach((fr, k) => {
        anim(fr.el, [{ opacity: 0, translate: "120px 0", rotate: "6deg" }, { opacity: 1, translate: "0 0", rotate: "0deg" }], r0 + 0.6 + k * 0.2, 0.7, { ease: "springSoft" });
        if (fr.img) kenBurns(fr.img, r0, rc.end - r0 + 1);
      });
      rRows.forEach((r, k) => {
        kplay(r.kb);
        anim(r.r, [{ scale: 1 }, { scale: 1.02 }, { scale: 1 }], r.kb.line.start - 0.1, 0.6, { ease: "inOut" });
        const rr = r.rect;
        cur.to(r.kb.line.start - 0.5, 0.6, rr.x + rr.w - 60, rr.cy + 10);
        cue(r.kb.line.start, "tick", 0.4);
        host.hop(r.kb.line.start);
      });
      host.morph(r0 + 0.6, "check").morph(rc.end - 0.8, "owl");
      react(r0 + 1.2, "yay");
    }

    // ----- outro
    if (ou) {
      const o0 = ou.start;
      showView(vOut, o0 + 0.2, null, { s0: 1.1 });
      host.place(o0 + 0.1, 1.0, 960, 530, 1.5, "springSoft");
      cue(o0 + 0.15, "whoosh", 0.8);
      anim(bubble, [{ opacity: 0, scale: 0.6, translate: "0 40px" }, { opacity: 1, scale: 1, translate: "0 0" }], o0 + 0.4, 0.5, { ease: "spring" });
      if (qkb) kplay(qkb);
      oPics.forEach((p, k) => {
        anim(p.pd, [{ opacity: 0, translate: "0 120px" }, { opacity: 1, translate: "0 0" }], o0 + 0.5 + k * 0.2, 0.6);
        anim(p.fr.el, [{ opacity: 0, translate: "0 200px" }, { opacity: 1, translate: "0 0" }], o0 + 0.6 + k * 0.2, 0.7, { ease: "spring" });
        if (p.fr.img) kenBurns(p.fr.img, o0, total - o0);
      });
      K.burst(views, 960, 330, o0 + 0.5, { n: 30, dist: 520, size: 16, z: 30 });
      if (qLine) react(qLine.start + 0.3, "hmm", true);
      capPlay(capSeq(capInner, otherOut, null, capOpt));
      const last = ou.lines[ou.lines.length - 1];
      const si = last.tokens.findIndex((t) => /subscri|सब्सक्राइब/i.test(t.w));
      const subT = si >= 0 ? last.tokens[si].e : last.end;
      anim(sub, [{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1 }], (otherOut[0] ? otherOut[0].start : o0 + 2) - 0.2, 0.5, { ease: "spring" });
      loop(sub, [{ boxShadow: "0 0 0 0 var(--neon-a)" }, { boxShadow: "0 0 0 18px rgba(0,0,0,0)" }], o0 + 1, 1.2, { ease: "out" });
      cur.to(subT - 0.7, 0.6, subRect.cx + 40, subRect.cy + 10).click(subT + 0.1);
      set(subOn, { opacity: 0 }, 0);
      anim(subOff, [{ opacity: 1 }, { opacity: 0 }], subT + 0.15, 0.2, { fill: "forwards" });
      anim(subOn, [{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }], subT + 0.25, 0.35, { ease: "spring", fill: "forwards" });
      cue(subT + 0.2, "chime", 0.9);
      [0, 0.35, 0.7].forEach((d, k) => K.burst(views, [960, 520, 1400][k], [770, 300, 300][k], subT + 0.2 + d, { n: 34, dist: 420, size: 15, z: 30, sound: k === 0 }));
      react(subT + 0.25, "yay", true);
      host.morph(subT + 1.0, "heart").morph(subT + 2.4, "owl");
      anim(endline, [{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], subT + 0.6, 0.5);
      set(endline, { opacity: 0 }, 0);
      anim(endline, [{ opacity: 0 }, { opacity: 1 }], subT + 0.6, 0.5, { fill: "forwards" });
      anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.8, 0.8, { ease: "linear", fill: "forwards" });
      set(fade, { visibility: "visible" }, total - 0.85);
    }
  }

  /* =====================================================================================
   * 9:16 Shorts / Reels
   * ===================================================================================== */
  async function buildVertical() {
    document.body.classList.add("xp-v");
    const n = B.sections.length;
    const VK = { x: 60, y: 226, w: 880, h: 170 };
    const VX = { x: 60, y: 424, w: 880, h: 756 };
    const VC = { x: 60, y: 1204, w: 880, h: 232 };
    const VS = { x: 178, y: 1545 };
    const VT = { x: 310, y: 1486, w: 630, h: 118 };
    const capBox = box(hud, "xp-vcapbox", VC.x, VC.y, VC.w, VC.h);
    const capOpt = { cls: "xp-vcap", min: 40, max: 72, maxH: VC.h - 10, maxW: VC.w - 40, boxH: VC.h };
    const stinger = h("div", "stinger xp-sting", stage);
    const stNum = h("div", "xp-sting-n", stinger);
    const stPics = (B.gallery || []).filter((g) => IMG[g]).slice(0, 4).map((g) => {
      const fb = fitBox(g, 420, 320);
      const fr = framePic(stinger, g, 0, 0, fb.w, fb.h, { credit: false });
      return fr;
    });

    const scenes = B.sections.map((s, i) => {
      const el = h("div", "xp-view xp-vscene", views);
      const shk = h("div", "xp-shk", el);
      const kick = box(shk, "xp-vk", VK.x, VK.y, VK.w, VK.h);
      h("div", "xp-pix see-through", kick);
      const title = kblock(kick, LINES[s.title.id], "xp-vk-tx");
      FITS.push(() => {
        K.fit(title.el, { min: 40, max: 84, maxH: VK.h - 24, maxW: VK.w - 50 });
        title.el.style.top = Math.round((VK.h - title.el.offsetHeight) / 2) + "px";
      });
      const ex = box(shk, "xp-ex", VX.x, VX.y, VX.w, VX.h);
      const items = (BUILD[s.kind] || (() => ({})))(s, ex, VX.w, VX.h);
      const tag = box(shk, "xp-vtag", VT.x, VT.y, VT.w, VT.h);
      h("div", "xp-vtag-k", tag, `<b>${esc(tr("Booth"))} ${i + 1}/${n}</b><span>${esc(s.label)}</span>`);
      const bar = h("div", "xp-vtag-bar", tag);
      const barF = h("i", "", bar);
      const sc = { s, i, el, shk, kick, title, ex, items, tag, barF };
      makeStamps(sc, shk, { x: VX.x, y: VX.y + 160, w: VX.w, h: 400 });
      const blk = T(`sec-${i}`);
      const lines = s.lines.map((l) => LINES[l.id]).filter(Boolean);
      sc.caps = capSeq(capBox, lines, blk.end - 0.3, capOpt);
      return sc;
    });

    // outro: comment bubble + call to action
    const ou = T("outro");
    const vOut = h("div", "xp-view", views);
    const qLine = ou && ou.lines.find((l) => /^outro-0/.test(l.id));
    let qkb = null;
    if (qLine) {
      const bub = box(vOut, "xp-glass xp-bubble v", 60, 236, 880, 360);
      h("div", "xp-bub-h", bub, `${icon("comment")}<span>${esc(tr("Tell us in the comments"))}</span>`);
      qkb = kblock(bub, qLine, "xp-bub-tx");
      FITS.push(() => K.fit(qkb.el, { min: 34, max: 66, maxH: 250, maxW: 820 }));
    } else {
      const sign = box(vOut, "xp-vk", 60, 236, 880, 220);
      h("div", "xp-vk-tx static", sign, esc(B.channel));
    }
    const c = K.cta(vOut, { x: 60, y: qLine ? 640 : 520, w: 880 });
    const caps = ou ? capSeq(capBox, ou.lines.filter((l) => l !== qLine), null, capOpt) : [];

    await K.ready();
    K.setRoot(camEl);
    FITS.forEach((f) => f());
    scenes.forEach((sc) => Object.values(sc.items).forEach((it) => (it.rect = K.rectOf(it.el))));
    K.ctaBursts(c, views);
    Object.values(c.btns).forEach((b) => (b.rect = K.rectOf(b.el)));

    /* ---------- schedule ---------- */
    if (!hookO) host.place(0, 0.001, VS.x, VS.y, 1);
    playHook(hookO);
    const hookEnd = hookO ? hookO.blk.end : 0;
    set(env, { opacity: 0.2 }, 0);
    anim(env, [{ opacity: 0.2 }, { opacity: 1 }], hookEnd - 0.4, 0.8, { fill: "forwards" });
    lamps.forEach((l, k) => anim(l, [{ opacity: 0.2 }, { opacity: 1 }], hookEnd - 0.4 + k * 0.05, 0.2, { fill: "both" }));
    set(dimmer, { opacity: 0 }, 0);
    hideAt0(stinger);
    const ENTER = ["zoom", "whip", "drop", "flip", "rise"];
    scenes.forEach((sc, i) => {
      const blk = T(`sec-${i}`);
      const S = blk.start;
      const Eend = blk.end;
      const enterT = S - 0.05;
      const exitT = Eend - 0.3;
      // stinger: booth number sweeps across with pictures
      set(stinger, { visibility: "visible", opacity: 1 }, S - 0.25);
      set(stinger, { visibility: "hidden" }, S + 0.4);
      hook((t) => {
        if (t >= S - 0.3 && t < S + 0.45) stNum.textContent = `${tr("Booth")} ${pad2(i + 1)}`;
      });
      anim(stNum, [{ translate: "-1200px 0", opacity: 0 }, { translate: "0 0", opacity: 1, offset: 0.45 }, { translate: "1200px 0", opacity: 0 }], S - 0.25, 0.65, { ease: "linear" });
      stPics.forEach((p, k) => {
        if ((k + i) % 2) return;
        const y = 300 + ((k * 431 + i * 293) % 1100);
        anim(p.el, [{ translate: `1200px ${y}px`, rotate: "8deg" }, { translate: `-600px ${y}px`, rotate: "-6deg" }], S - 0.25, 0.6, { ease: "linear" });
      });
      cue(S - 0.25, "whoosh", 0.8);
      const style = ENTER[i % ENTER.length];
      const from = {
        zoom: { opacity: 0, scale: 1.6, filter: "blur(14px)" },
        whip: { opacity: 0, translate: "1100px 0", filter: "blur(20px)" },
        drop: { opacity: 0, translate: "0 -1200px" },
        flip: { opacity: 0, rotate: "y 70deg" },
        rise: { opacity: 0, translate: "0 700px", scale: 0.9 },
      }[style];
      set(sc.el, { opacity: 0, visibility: "hidden" }, 0);
      set(sc.el, { visibility: "visible" }, enterT);
      anim(sc.el, [{ translate: "0 0", scale: 1, filter: "blur(0px)", rotate: "y 0deg", ...from }, { opacity: 1, translate: "0 0", scale: 1, filter: "blur(0px)", rotate: "y 0deg" }], enterT, 0.42, { ease: style === "drop" ? "spring" : "out", fill: "forwards" });
      anim(sc.kick, [{ scale: "1 0.05" }, { scale: "1 1" }], enterT + 0.05, 0.3);
      anim(sc.title.spans, [{ opacity: 0, scale: 1.6 }, { opacity: 1, scale: 1 }], LINES[sc.s.title.id].start - 0.05, 0.22, { stagger: 0.06 });
      kplay(sc.title);
      anim(sc.barF, [{ scale: "0 1" }, { scale: "1 1" }], S, Eend - S, { ease: "linear" });
      if (sc.s.kind === "twist") {
        anim(dimmer, [{ opacity: 0 }, { opacity: 0.82 }], S, 0.4, { fill: "forwards" });
        anim(dimmer, [{ opacity: 0.82 }, { opacity: 0 }], exitT, 0.4, { fill: "forwards" });
      }
      capPlay(sc.caps);
      host.morph(S + 0.1, K.KIND_SHAPE[sc.s.kind] || "owl");
      const tl = LINES[sc.s.title.id];
      if (sc.s.kind !== "twist") react(tl.start, K.KIND_REACT[sc.s.kind] || "yay");
      runCues(sc, enterT + 0.2, exitT, { cursor: false });
      host.morph(Eend - 0.45, "owl", { dur: 0.4 });
      anim(sc.el, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.8 }], exitT, 0.3, { ease: "in", fill: "forwards" });
      set(sc.el, { visibility: "hidden" }, exitT + 0.32);
    });

    if (ou) {
      const o0 = ou.start;
      showView(vOut, o0 - 0.05, null, { s0: 1.15, d: 0.45 });
      cue(o0, "whoosh", 0.8);
      K.burst(views, 540, 420, o0 + 0.3, { n: 30, dist: 480, size: 16, z: 30 });
      if (qkb) {
        kplay(qkb);
        react(qLine.start + 0.2, "hmm", true);
      }
      capPlay(caps);
      host.morph(o0 + 0.2, "heart");
      cur.to(o0, 0.01, 900, 1700).show(o0 + 0.3);
      Object.entries(c.btns).forEach(([k, b], j) => {
        const r = b.rect;
        cur.to(b.t - 0.55, 0.5, r.x + r.w * 0.6, r.cy - 60 + 8).click(b.t);
        if (j % 2 === 0) host.hop(b.t);
        react(b.t + 0.1, k === "subscribe" ? "yay" : k === "like" ? "love" : "wow");
      });
      const subB = c.btns.subscribe;
      const tEnd = subB ? subB.t : ou.end - 1;
      host.morph(tEnd + 0.4, "star").morph(tEnd + 1.6, "owl");
      K.burst(views, 540, 900, tEnd + 0.5, { n: 40, dist: 520, size: 18, z: 30, sound: false });
      K.burst(views, 300, 500, tEnd + 0.8, { n: 26, dist: 360, size: 14, z: 30, sound: false });
      K.burst(views, 800, 520, tEnd + 1.0, { n: 26, dist: 360, size: 14, z: 30 });
      anim(flash, [{ opacity: 0 }, { opacity: 0.35 }, { opacity: 0 }], tEnd + 0.15, 0.4);
    }
  }
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
