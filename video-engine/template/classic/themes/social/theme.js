/*
 * Social: a desktop social profile & feed wall on a generic platform (no real logos).
 * 16:9 — notification-storm cold open, the subject's profile page (banner, story-ring avatar, stories bar, posts
 * grid, activity rail); every section opens as a full story post. The host owl lives in its own account pod.
 * 9:16 — a full-screen reel feed: progress segments, portrait pictures, big captions, floating hearts, host pod, CTA.
 */
(async function () {
  const { anim, set, loop, hook, cue, clamp, lerp, easeOut, prog, rand } = E;
  const { B, T, LINES, total, IMG, h, esc, icon, mono, tr, tokens, image, kenBurns } = K;
  const V = K.VERTICAL;
  const stage = K.$("#stage");
  document.body.classList.add(V ? "so-v" : "so-l");

  /* ================= shared data ================= */
  const SEC = B.sections;
  const N = SEC.length;
  const TOPIC = B.topic;
  const has = (s) => !!(s && IMG[s]);
  const uniq = (a) => [...new Set(a)];
  const firstSlot = (...xs) => xs.flat().find(has) || null;
  const GAL = uniq(["gallery-0", "gallery-1", "gallery-2", "gallery-3", "gallery-4", "gallery-5", "gallery-6", "gallery-7", ...(B.gallery || [])]).filter(has);
  const SLOTS = uniq(["story", "portrait", "topic", ...GAL, "trends", "driver-0", "driver-1", "driver-2", "market", "hq", "person-0", "person-1", "person-2", "person-3", "person-4", "person-5"]).filter(has);
  const handleOf = (s) => {
    const x = String(s).toLowerCase().replace(/^the\s+/, "").replace(/[^a-z0-9]+/g, "").slice(0, 18);
    return "@" + (x || "brief");
  };
  const CH_HANDLE = handleOf(B.channel);
  const SUBJ_HANDLE = handleOf(TOPIC);
  const STATS = B.stats || {};
  const storySec = SEC.find((s) => s.kind === "story");
  const LEAD = storySec ? storySec.visual.lead : { title: TOPIC, source: B.channel, ago: "" };
  const lineOf = (id) => LINES[id];
  const pad = (x) => String(x).padStart(2, "0");
  const fmtN = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e4 ? (n / 1e3).toFixed(1) + "K" : String(Math.round(n)));

  const FEED = [];
  (B.prepFeed || []).forEach((f) => FEED.push({ source: f.source, title: f.title, ago: f.ago }));
  if (storySec) storySec.visual.related.forEach((r) => FEED.push({ source: r.source, title: r.title, ago: r.ago }));
  (B.sources || []).forEach((s) => FEED.push({ source: s, title: TOPIC, ago: "" }));
  if (!FEED.length) FEED.push({ source: B.channel, title: TOPIC, ago: "" });

  /* ================= drawn reactions (no emoji fonts) ================= */
  const RX = {
    heart: `<svg viewBox="0 0 40 40"><path d="M20 35S4 25.5 4 14.5A8.5 8.5 0 0120 10a8.5 8.5 0 0116 4.5C36 25.5 20 35 20 35z" fill="#ff2d6f"/><path d="M10.5 13a4.2 4.2 0 014-3.4" stroke="#fff" stroke-opacity=".7" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>`,
    wow: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#ffc83d"/><ellipse cx="14" cy="16" rx="2.6" ry="3.4" fill="#3b2a12"/><ellipse cx="26" cy="16" rx="2.6" ry="3.4" fill="#3b2a12"/><ellipse cx="20" cy="28" rx="4.4" ry="5.2" fill="#3b2a12"/><path d="M9.5 9.5c1.4-1.8 3.2-2.8 5.2-3M30.5 9.5c-1.4-1.8-3.2-2.8-5.2-3" stroke="#3b2a12" stroke-width="1.9" fill="none" stroke-linecap="round"/></svg>`,
    laugh: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#ffc83d"/><path d="M10 14.5l4.6 1.9L10 18.3M30 14.5l-4.6 1.9 4.6 1.9" stroke="#3b2a12" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M10.5 22.5h19a9.5 9.5 0 01-19 0z" fill="#3b2a12"/><path d="M14.5 28.6a7 3.6 0 0011 0" fill="#ff6b8a"/></svg>`,
    hmm: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#ffc83d"/><circle cx="14" cy="17" r="2.4" fill="#3b2a12"/><circle cx="26" cy="17" r="2.4" fill="#3b2a12"/><path d="M10 11.5l7-2M23.5 10.5l6 1.6" stroke="#3b2a12" stroke-width="1.9" stroke-linecap="round"/><path d="M14 28h12" stroke="#3b2a12" stroke-width="2.4" stroke-linecap="round"/></svg>`,
    fire: `<svg viewBox="0 0 40 40"><path d="M20 37c-7.5 0-12-4.6-12-11 0-6.2 4.6-9.6 6.4-15 3 2.4 4 5.4 4 8 2.2-1.5 3.6-4.4 3.6-8 4.8 3.4 10 9 10 15 0 6.4-4.5 11-12 11z" fill="#ff6a1a"/><path d="M20 37c-3.6 0-6-2.3-6-5.6 0-3.2 2.6-5 3.6-7.6 2.6 1.8 3 3.4 3 5 1.4-.8 2.2-2 2.4-3.6 2 1.8 3 4 3 6.2 0 3.3-2.4 5.6-6 5.6z" fill="#ffd23d"/></svg>`,
    thumb: `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#2f7bff"/><path d="M12.5 18.5h3.6v10h-3.6zM16.1 18.5l4-7c1.8 0 2.8 1.3 2.3 3l-.9 3.5h5.4a2 2 0 012 2.4l-1.2 5.6a2 2 0 01-2 1.5h-9.6" fill="#fff"/></svg>`,
    star: `<svg viewBox="0 0 40 40"><path d="M20 4l4.6 9.6 10.4 1.4-7.6 7.2 1.9 10.3L20 27.6l-9.3 4.9 1.9-10.3L5 15l10.4-1.4z" fill="#ffc83d"/><path d="M20 11l2.2 4.6" stroke="#fff" stroke-opacity=".7" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  };
  const VER = `<svg class="so-ver" viewBox="0 0 24 24"><path d="M12 1.5l2.6 1.9 3.2-.2 1 3 2.7 1.8-1 3 1 3-2.7 1.8-1 3-3.2-.2L12 22.5l-2.6-1.9-3.2.2-1-3L2.5 16l1-3-1-3 2.7-1.8 1-3 3.2.2z" fill="#2f8cff"/><path d="M7.5 12.3l3 3 6-6.3" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const PIN = `<svg class="so-pin" viewBox="0 0 24 24"><path d="M14.5 3.5l6 6-2.6 1-3.8 3.8.4 4.2-1.6 1.6-3.7-3.7L4.5 21 3 19.5l4.6-4.7-3.7-3.7 1.6-1.6 4.2.4 3.8-3.8z" fill="currentColor"/></svg>`;
  const EYE = `<svg class="so-eye" viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3.6" fill="currentColor"/></svg>`;
  const CHIP_OF = { love: "love", wow: "wow", fire: "fire", yay: "yay", money: "yay", hmm: "hmm", oops: "hmm" };
  const CHIP_RX = { love: "heart", wow: "wow", fire: "fire", yay: "star", hmm: "hmm" };

  /** Reactions rising forever in a lane (decorative, looped, a pure function of time). */
  function floatLane(parent, o) {
    const lane = h("div", "so-lane see-through qa-skip", parent);
    lane.style.cssText = `left:${o.x}px;top:${o.y}px;width:${o.w}px;height:${o.h}px`;
    const r = rand(K.hash(o.seed || "lane"));
    const kinds = o.kinds || ["heart", "heart", "wow", "heart", "fire", "laugh", "thumb", "heart", "star"];
    for (let i = 0; i < o.n; i++) {
      const f = h("i", "so-fl", lane, RX[kinds[i % kinds.length]]);
      const sz = (o.size || 40) * (0.7 + r() * 0.6);
      f.style.cssText = `left:${(r() * (o.w - sz)).toFixed(0)}px;top:${(o.h - sz).toFixed(0)}px;width:${sz.toFixed(0)}px;height:${sz.toFixed(0)}px`;
      const per = (o.period || 3.4) * (0.75 + r() * 0.5);
      const dx = (r() - 0.5) * (o.drift ?? 70);
      loop(
        f,
        [
          { translate: "0 0", opacity: 0, scale: 0.4, rotate: "0deg" },
          { opacity: 1, scale: 1.1, offset: 0.12 },
          { translate: `${(dx * 0.7).toFixed(0)}px ${(-(o.h - sz) * 0.5).toFixed(0)}px`, rotate: `${(dx * 0.3).toFixed(0)}deg`, offset: 0.5 },
          { opacity: 0.9, offset: 0.8 },
          { translate: `${dx.toFixed(0)}px ${(-(o.h - sz)).toFixed(0)}px`, opacity: 0, scale: 0.85, rotate: "0deg" },
        ],
        -r() * per,
        per,
        { ease: "linear" }
      );
    }
    return lane;
  }
  /** One-off fountain of reactions from (x, y). */
  function heartBurst(parent, x, y, t, o = {}) {
    const n = o.n ?? 10;
    const r = rand(K.hash("hb" + t.toFixed(2) + x));
    const wrap = h("div", "so-hb see-through qa-skip", parent);
    wrap.style.cssText = `left:${x}px;top:${y}px`;
    const kinds = o.kinds || ["heart", "heart", "wow", "fire", "heart", "laugh", "thumb", "star"];
    for (let i = 0; i < n; i++) {
      const sz = (o.size ?? 44) * (0.7 + r() * 0.6);
      const f = h("i", "so-fl", wrap, RX[kinds[i % kinds.length]]);
      f.style.cssText = `left:${-sz / 2}px;top:${-sz / 2}px;width:${sz}px;height:${sz}px`;
      const dx = (r() - 0.5) * (o.spread ?? 260);
      const dy = -(o.rise ?? 320) * (0.5 + r() * 0.7);
      anim(f, [{ opacity: 0, scale: 0.2, translate: "0 0" }, { opacity: 1, scale: 1.2, offset: 0.18 }, { opacity: 1, offset: 0.65 }, { opacity: 0, scale: 0.9, translate: `${dx.toFixed(0)}px ${dy.toFixed(0)}px` }], t + i * 0.035, 1.3 + r() * 0.6, { ease: "out" });
    }
    return wrap;
  }
  const fitFrame = (ar, mw, mh) => {
    let w = mw;
    let hh = w / ar;
    if (hh > mh) ((hh = mh), (w = hh * ar));
    return { w: Math.round(w), h: Math.round(hh) };
  };
  /** Picture of a slot in a box of exactly w×h (whole picture, blurred fill if shapes differ); placeholder if missing. */
  function pic(slot, parent, cls, w, hh, o = {}) {
    let p;
    if (has(slot)) p = image(slot, parent, cls, { credit: o.credit ?? (w >= 380 && hh >= 240) });
    else {
      const el = h("div", cls + " so-phd", parent, `<b>${esc(K.initials(o.label || TOPIC))}</b>`);
      p = { el, inner: null, bg: null, ph: true };
    }
    p.el.style.width = w + "px";
    p.el.style.height = hh + "px";
    return p;
  }
  /** Justified rows: pictures keep their shape, rows fill the width. */
  function justify(ars, W, maxH, gap, rowH) {
    const rows = [];
    let cur = [];
    ars.forEach((ar, i) => {
      cur.push(i);
      const w = cur.reduce((a, k) => a + ars[k] * rowH, 0) + gap * (cur.length - 1);
      if (w >= W) ((rows.push(cur)), (cur = []));
    });
    if (cur.length) rows.push(cur);
    const cells = [];
    let y = 0;
    rows.forEach((row, ri) => {
      const sum = row.reduce((a, k) => a + ars[k], 0);
      let hh = (W - gap * (row.length - 1)) / sum;
      const partial = ri === rows.length - 1 && hh > rowH * 1.25;
      if (partial) hh = rowH;
      const rw = sum * hh + gap * (row.length - 1);
      let x = partial ? (W - rw) / 2 : 0;
      row.forEach((k) => {
        cells[k] = { x, y, w: ars[k] * hh, h: hh };
        x += ars[k] * hh + gap;
      });
      y += hh + gap;
    });
    let H = y - gap;
    if (H > maxH) {
      const s = maxH / H;
      cells.forEach((c) => ((c.x = c.x * s + (W * (1 - s)) / 2), (c.y *= s), (c.w *= s), (c.h *= s)));
      H = maxH;
    }
    cells.forEach((c) => ((c.x = Math.round(c.x)), (c.y = Math.round(c.y)), (c.w = Math.round(c.w)), (c.h = Math.round(c.h))));
    return { cells, h: Math.round(H) };
  }
  /** A narration line as karaoke words + glide marker. */
  function kLine(parent, line, cls) {
    const el = h("div", cls, parent);
    const spans = tokens(el, line);
    const mk = h("div", "mark", el);
    return { el, spans, mk, line };
  }
  const KC = { dim: "rgba(255,255,255,0.34)", ink: "#ffffff", color: "#ff6b9a" };
  const KL = { dim: "#b9b5c6", ink: "#16141d", color: "#e8336f" };
  function kPlay(L, o) {
    L.boxes = K.wordBoxes(L.spans);
    K.karaoke(L.spans, L.boxes, L.mk, L.line, o);
  }
  /** Word-by-word slam for kinetic titles (spans must be inline-block). */
  function wordPop(spans, line, o = {}) {
    spans.forEach((sp, i) => {
      const tk = line.tokens[i];
      anim(sp, [{ opacity: 0, scale: o.from ?? 1.6, translate: "0 18px", filter: "blur(8px)" }, { opacity: 1, scale: 1, translate: "0 0", filter: "blur(0px)" }], tk.s - 0.05, 0.24, { ease: "out" });
      if (tk.em) anim(sp, [{ scale: 1 }, { scale: 1.16 }, { scale: 1 }], tk.s + 0.18, 0.4, { ease: "inOut" });
    });
  }
  /** Caption pieces that fit a big-caption box: split long lines at punctuation / every few words. */
  function chunks(line, maxChars) {
    const out = [];
    let cur = [];
    let len = 0;
    line.tokens.forEach((tk, i) => {
      cur.push(i);
      len += tk.w.length + 1;
      const brk = /[.!?,:;।]$/.test(tk.w) && len > maxChars * 0.45;
      if (len >= maxChars || brk) ((out.push(cur)), (cur = []), (len = 0));
    });
    if (cur.length) {
      if (out.length && cur.length <= 2 && out[out.length - 1].length + cur.length <= 9) out[out.length - 1].push(...cur);
      else out.push(cur);
    }
    return out.map((idx) => ({ id: line.id, start: line.tokens[idx[0]].s, end: line.tokens[idx[idx.length - 1]].e, tokens: idx.map((k) => line.tokens[k]) }));
  }

  /* ================= host (mascot) + reactions ================= */
  const host = K.mascot(stage, { size: V ? 190 : 150 });
  const chipEls = {};
  let podBurst = null;
  const reactTimes = [];
  function react(t, kind) {
    if (reactTimes.some((x) => Math.abs(x - t) < 1.2)) return;
    reactTimes.push(t);
    host.react(t, kind);
    const c = chipEls[CHIP_OF[kind] || "wow"];
    if (c) {
      anim(c, [{ scale: 1, translate: "0 0" }, { scale: 1.5, translate: "0 -8px" }, { scale: 1, translate: "0 0" }], t, 0.55, { ease: "spring" });
      anim(c.querySelector(".lit"), [{ opacity: 0 }, { opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], t, 1.6, { ease: "linear" });
    }
    if (podBurst) heartBurst(podBurst.parent, podBurst.x, podBurst.y, t + 0.05, { n: 6, kinds: [CHIP_RX[CHIP_OF[kind] || "wow"], "heart"], rise: 220, spread: 120, size: 34 });
  }
  function podChips(parent) {
    const row = h("div", "so-chips", parent);
    ["love", "wow", "fire", "yay", "hmm"].forEach((k) => {
      const c = h("div", "so-chip", row, `<i class="lit"></i>${RX[CHIP_RX[k]]}`);
      chipEls[k] = c;
    });
    return row;
  }

  /* ================= media per section kind (both orientations) ================= */
  const afterReady = [];
  function hl(el) {
    return h("div", "so-hl", el);
  }
  function backSlot(s) {
    const v = s.visual || {};
    const k = s.kind;
    const pref =
      k === "story" ? ["story", "topic"] : k === "profile" ? [v.image, "portrait", "topic"] : k === "trends" ? ["trends", "topic"] : k === "gallery" ? [(v.items || [])[0]?.slot, "gallery-0"] : k === "drivers" ? ["driver-0", "driver-1"] : k === "twist" ? [v.slot, "gallery-7", "topic"] : k === "market" ? ["market", "topic"] : k === "people" ? ["person-0", "portrait"] : ["topic", "portrait", "story"];
    return firstSlot(pref, SLOTS);
  }
  function buildMedia(s, el, W, H) {
    const v = s.visual || {};
    const items = {};
    const k = s.kind;
    const col = h("div", "so-col", el);
    col.style.width = W + "px";
    if (k === "story") {
      const head = h("div", "so-mhead", col);
      mono(v.lead.source, head, "mono round");
      h("div", "so-mh-tx", head, `<b>${esc(v.lead.source)}</b>${VER}<span>· ${esc(v.lead.ago)}</span>`);
      const rel = V ? [] : v.related.slice(0, 2);
      const picH = H - 72 - rel.length * 104 - 76 - 20;
      const slot = firstSlot("story", "topic", SLOTS);
      const fr = fitFrame(K.imageAR(slot), W, picH);
      const wrap = h("div", "so-pwrap", col);
      const p = pic(slot, wrap, "so-pic", fr.w, fr.h);
      const pHl = hl(wrap);
      const cms = rel.map((r) => {
        const c = h("div", "so-cm", col);
        mono(r.source, c, "mono round");
        const tx = h("div", "so-cm-tx", c, `<b>${esc(r.source)}</b> <span>${esc(r.title)}</span>`);
        K.clampLines(tx, 2);
        return c;
      });
      const cov = h("div", "so-cov", col);
      const av = h("div", "avs", cov);
      const avEls = uniq([v.lead.source, ...v.related.map((r) => r.source), ...(B.sources || [])]).slice(0, 5).map((src) => mono(src, av, "mono round"));
      const cnt = h("div", "so-cov-tx", cov, `<b>0</b> ${esc(tr("outlets"))} · ${esc(v.category || "")}`);
      const cHl = hl(cov);
      items.lead = {
        hl: pHl,
        reveal(t) {
          anim(p.el, [{ scale: 1.12, filter: "brightness(1.8)" }, { scale: 1, filter: "brightness(1)" }], t - 0.1, 0.5, { ease: "out" });
          if (!p.ph) kenBurns(p, t, 14);
          anim(cms, [{ opacity: 0, translate: "80px 0", scale: 0.9 }, { opacity: 1, translate: "0 0", scale: 1 }], t + 0.8, 0.45, { stagger: 0.35, ease: "spring" });
          cms.forEach((c, i) => cue(t + 0.8 + i * 0.35, "pop", 0.4));
        },
      };
      items.coverage = {
        hl: cHl,
        reveal(t) {
          const b = cnt.querySelector("b");
          hook((tt) => (b.textContent = Math.round(easeOut(prog(tt, t, t + 1.1)) * (v.outlets || 0))));
          anim(avEls, [{ opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1 }], t, 0.4, { stagger: 0.08, ease: "spring" });
          cue(t, "rise", 0.5);
        },
      };
      items.why = { hl: cHl, reveal(t) { anim(cov, [{ scale: 1 }, { scale: 1.05 }, { scale: 1 }], t, 0.5, { ease: "inOut" }); } };
    } else if (k === "profile") {
      const card = h("div", "so-bio", col);
      const slot = has(v.image) ? v.image : firstSlot("portrait", "topic", "logo");
      const side = K.imageAR(slot) < 1.05;
      const fr = side ? fitFrame(K.imageAR(slot), W * 0.44, H - 40) : fitFrame(K.imageAR(slot), W - 40, H * 0.5);
      card.classList.add(side ? "side" : "stack");
      const pw = h("div", "so-bio-pic", card);
      const p = pic(slot, pw, "so-pic", fr.w, fr.h);
      const info = h("div", "so-bio-info", card);
      if (side) info.style.width = W - fr.w - 76 + "px";
      const nm = h("div", "so-bio-name", info, `<span>${esc((B.profile && B.profile.label) || TOPIC)}</span>${VER}`);
      h("div", "so-bio-h", info, esc(SUBJ_HANDLE));
      if (v.description) K.clampLines(h("div", "so-bio-d", info, esc(v.description)), 2);
      const facts = (v.facts || []).map((f, j) => {
        const r = h("div", "so-fact", info, `<span>${esc(tr(f.label))}</span><b>${esc(f.value)}</b>`);
        items[`fact-${j}`] = {
          hl: hl(r),
          reveal(t) {
            anim(r, [{ opacity: 0.3, translate: "-30px 0" }, { opacity: 1, translate: "0 0" }], t - 0.1, 0.45, { ease: "spring" });
            cue(t, "tick", 0.5);
          },
        };
        return r;
      });
      items.photo = { reveal(t) { if (!p.ph) kenBurns(p, t, 16); } };
      afterReady.push(() => {
        const nmW = (side ? W - fr.w - 76 : W - 40) - 44;
        nm.querySelector("span").style.maxWidth = nmW + "px";
        K.fit(nm.querySelector("span"), { min: 22, max: V ? 46 : 40, maxH: 60, maxW: nmW });
        const avail = (side ? H : H - fr.h - 30) - 8;
        if (info.scrollHeight > avail) K.fitBox(info, avail, 0.6);
      });
      void facts;
    } else if (k === "people") {
      const ppl = (v.people || []).slice(0, 6);
      const cols = ppl.length <= 3 ? Math.max(1, ppl.length) : 3;
      const rows = Math.ceil(ppl.length / cols) || 1;
      const gap = 16;
      const cw = (W - gap * (cols - 1)) / cols;
      const ch = (H - gap * (rows - 1)) / rows;
      const grid = h("div", "so-ppl", col);
      grid.style.cssText = `grid-template-columns:repeat(${cols},${cw}px);gap:${gap}px`;
      ppl.forEach((pp, j) => {
        const c = h("div", "so-pcard", grid);
        c.style.height = ch + "px";
        const fr = fitFrame(has(pp.slot) ? K.imageAR(pp.slot) : 0.8, cw - 20, ch - 96);
        const p = pic(pp.slot, c, "so-pic", fr.w, fr.h, { credit: false, label: pp.name });
        const tx = h("div", "so-pc-tx", c, `<b>${esc(pp.name)}</b><span>${esc(pp.role)}</span>`);
        K.clampLines(tx.querySelector("span"), 1);
        items[`person-${j}`] = {
          hl: hl(c),
          reveal(t) {
            anim(c, [{ opacity: 0.3, scale: 0.9 }, { opacity: 1, scale: 1 }], t - 0.1, 0.45, { ease: "spring" });
            if (!p.ph) kenBurns(p, t, 8);
            cue(t, "pop", 0.4);
          },
        };
      });
    } else if (k === "numbers") {
      const st = (v.stats || []).slice(0, 6);
      const cols = st.length <= 1 ? 1 : 2;
      const rows = Math.ceil(st.length / cols) || 1;
      const gap = 18;
      const tw = (W - gap * (cols - 1)) / cols;
      const th = Math.min(V ? 300 : 280, (H - gap * (rows - 1)) / rows);
      const grid = h("div", "so-stats", col);
      grid.style.cssText = `grid-template-columns:repeat(${cols},${tw}px);gap:${gap}px`;
      st.forEach((x, j) => {
        const c = h("div", `so-stat ${x.tone || "flat"}`, grid);
        c.style.height = th + "px";
        const sk = h("div", "so-spark see-through", c);
        for (let b = 0; b < 7; b++) h("i", "", sk).style.height = `${20 + ((K.hash(x.big + b) % 70) + b * 6)}%`;
        const big = h("div", "so-big", c, esc(x.big));
        const small = h("div", "so-small", c, `${icon(x.tone === "down" ? "down" : x.tone === "up" ? "up" : "trend")}<span>${esc(tr(x.small))}</span>`);
        afterReady.push(() => {
          K.fit(big, { min: 30, max: V ? 104 : 88, maxW: tw - 48, maxH: th * 0.5 });
          K.fit(small, { min: 13, max: V ? 26 : 20, maxW: tw - 48, maxH: th * 0.3 });
        });
        items[`stat-${j}`] = {
          hl: hl(c),
          reveal(t) {
            anim(c, [{ opacity: 0.25, scale: 0.86, rotate: "-2deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], t - 0.1, 0.5, { ease: "spring" });
            K.countUp(big, x.big, t, 1.0);
            anim([...sk.children], [{ scale: "1 0" }, { scale: "1 1" }], t, 0.6, { stagger: 0.05 });
            cue(t, "rise", 0.5);
          },
          burstAt: c,
        };
      });
    } else if (k === "trends") {
      const th = (v.themes || []).slice(0, 5);
      const mx = Math.max(1, ...th.map((x) => x.count));
      const box = h("div", "so-trend", col);
      h("div", "so-tr-h", box, `${RX.fire}<b>${esc(tr("Trending"))}</b><span>${v.total || STATS.headlines || ""} ${esc(tr("posts"))}</span>`);
      const rows = th.map((x, j) => {
        const r = h("div", "so-tr-row", box);
        h("div", "so-tr-n", r, String(j + 1));
        h("div", "so-tr-t", r, `<b>#${esc(String(x.term).replace(/\s+/g, ""))}</b><span><em>0</em> ${esc(tr("posts"))}</span>`);
        const bar = h("div", "so-tr-bar", r);
        const f = h("i", "", bar);
        f.style.width = `${(x.count / mx) * 100}%`;
        return { r, f, em: r.querySelector("em"), n: x.count };
      });
      const sr = (v.searches || []).slice(0, V ? 2 : 3);
      let sq = null;
      let sugg = [];
      if (sr.length) {
        const sc = h("div", "so-srch", col);
        const bx = h("div", "so-sbox2", sc, `${icon("search")}<span class="q"></span><i class="cr"></i>`);
        sq = bx.querySelector(".q");
        sugg = sr.map((q) => h("div", "so-sugg", sc, `${icon("search")}<span>${esc(q)}</span>`));
        items.search = {
          hl: hl(sc),
          reveal(t) {
            const q = sr[0];
            const kk = Math.min(q.length, 40);
            hook((tt) => (sq.textContent = q.slice(0, Math.floor(clamp((tt - t) / 0.05, 0, kk))) + (kk < q.length && tt - t > kk * 0.05 ? "…" : "")));
            for (let j = 0; j < kk; j += 2) cue(t + j * 0.05, "key", 0.4);
            anim(sugg, [{ opacity: 0.25, translate: "0 10px" }, { opacity: 1, translate: "0 0" }], t + kk * 0.05, 0.3, { stagger: 0.12 });
          },
        };
      }
      items.bars = {
        hl: hl(box),
        reveal(t) {
          rows.forEach((x, j) => {
            anim(x.r, [{ opacity: 0, translate: "-40px 0" }, { opacity: 1, translate: "0 0" }], t + j * 0.12, 0.4, { ease: "spring" });
            anim(x.f, [{ scale: "0 1" }, { scale: "1 1" }], t + 0.1 + j * 0.12, 0.8);
            hook((tt) => (x.em.textContent = Math.round(easeOut(prog(tt, t + j * 0.12, t + j * 0.12 + 0.9)) * x.n)));
          });
          cue(t, "whoosh", 0.4);
        },
      };
      items["bar-0"] = {
        hl: null,
        reveal(t) {
          rows.slice(1, 3).forEach((x, j) => anim(x.r, [{ backgroundColor: "rgba(255,255,255,0)" }, { backgroundColor: "rgba(255,92,147,0.22)" }], t + j * 0.5, 0.3));
          cue(t, "tick", 0.5);
        },
      };
      const extra = firstSlot("trends");
      afterReady.push(() => {
        const used = col.scrollHeight;
        if (extra && H - used > 200) {
          const fr = fitFrame(K.imageAR(extra), W, Math.min(H - used - 24, V ? 260 : 300));
          const wrap = h("div", "so-pwrap", col);
          col.insertBefore(wrap, col.firstChild);
          const p = pic(extra, wrap, "so-pic", fr.w, fr.h);
          kenBurns(p, 0, total);
        }
      });
    } else if (k === "gallery") {
      const its = (v.items || []).slice(0, 6);
      const ars = its.map((it) => (has(it.slot) ? clamp(K.imageAR(it.slot), 0.55, 2.2) : 1));
      const J = justify(ars, W, H, 14, V ? 300 : 320);
      const grid = h("div", "so-grid", col);
      grid.style.height = J.h + "px";
      its.forEach((it, j) => {
        const c = J.cells[j];
        const tile = h("div", "so-tile", grid);
        tile.style.cssText = `left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px`;
        const p = pic(it.slot, tile, "so-pic", c.w, c.h, { credit: false, label: it.source });
        h("div", "so-tile-n", tile, String(j + 1));
        const tag = h("div", "so-tile-tag", tile, `<b>${esc(it.source)}</b> · ${esc(it.ago)}`);
        items[`pic-${j}`] = {
          hl: hl(tile),
          reveal(t) {
            anim(tile, [{ opacity: 0.3, scale: 0.85, rotate: j % 2 ? "4deg" : "-4deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], t - 0.15, 0.5, { ease: "spring" });
            anim(tag, [{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], t + 0.2, 0.35);
            if (!p.ph) kenBurns(p, t, 10);
            cue(t, "whoosh", 0.35);
          },
          early: true,
        };
      });
    } else if (k === "drivers") {
      const dv = (v.drivers || []).slice(0, 3);
      const meter = v.lean ? 70 : 0;
      const gap = 14;
      const chh = (H - meter - gap * dv.length) / Math.max(1, dv.length);
      dv.forEach((d, j) => {
        const c = h("div", "so-post", col);
        c.style.height = Math.min(V ? 200 : 260, chh) + "px";
        const slot = `driver-${j}`;
        const ph = Math.min(V ? 200 : 260, chh) - 28;
        const p = has(slot) ? pic(slot, c, "so-pic so-thumb", Math.round(clamp(ph * K.imageAR(slot), ph * 0.6, ph * 1.6)), ph, { credit: false }) : null;
        const body = h("div", "so-post-b", c);
        const tone = d.tone === "pressure" ? ["down", "Pressure"] : d.tone === "support" ? ["up", "Support"] : ["flat", "Unclear"];
        const top = h("div", "so-post-top", body, `<span class="so-cat">#${esc(String(d.category).replace(/\s+/g, ""))}</span>`);
        const pill = h("span", `so-tone ${tone[0]}`, top, `${icon(tone[0] === "flat" ? "flat" : tone[0])}${esc(tr(tone[1]))}`);
        const tt = h("div", "so-post-t", body, esc(d.title));
        K.clampLines(tt, V ? 2 : chh > 200 ? 3 : 2);
        h("div", "so-post-m", body, `${esc(d.source)} · ${esc(d.ago)} · ${d.outlets} ${esc(tr(d.outlets === 1 ? "outlet" : "outlets"))}`);
        items[`driver-${j}`] = {
          hl: hl(c),
          reveal(t) {
            anim(c, [{ opacity: 0.25, translate: "60px 0" }, { opacity: 1, translate: "0 0" }], t - 0.15, 0.5, { ease: "spring" });
            anim(pill, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], t + 0.5, 0.4, { ease: "spring" });
            if (p) kenBurns(p, t, 10);
            cue(t + 0.5, "tick", 0.5);
          },
          early: true,
        };
      });
      if (v.lean) {
        const m = h("div", "so-mood", col, `<span>${esc(tr("Today's news leans"))}</span><div class="so-mbar"><i></i></div><b class="${esc(v.lean)}">${esc(tr(v.lean))}</b>`);
        const ndl = m.querySelector(".so-mbar i");
        const pos = clamp(50 + (v.net || 0) * 15, 6, 94);
        items.meter = {
          hl: hl(m),
          reveal(t) {
            anim(ndl, [{ left: "50%" }, { left: pos + "%" }], t, 1.2, { ease: "springSoft" });
          },
        };
      }
    } else if (k === "twist") {
      const card = h("div", "so-alert", col);
      const slot = has(v.slot) ? v.slot : null;
      const side = W / H > 1.1;
      card.classList.add(side ? "side" : "stack");
      let p = null;
      if (slot) {
        const fr = side ? fitFrame(K.imageAR(slot), W * 0.46, H - 40) : fitFrame(K.imageAR(slot), W - 40, H * 0.46);
        const pw = h("div", "so-al-pic", card);
        p = pic(slot, pw, "so-pic", fr.w, fr.h);
      }
      const tx = h("div", "so-al-tx", card);
      h("div", "so-al-k", tx, `${RX.fire}<b>${esc(tr("Trending #1"))}</b>`);
      const big = h("div", `so-al-big ${v.tone || "flat"}`, tx, esc(v.big || "!"));
      const small = h("div", "so-al-s", tx, esc(v.small || ""));
      afterReady.push(() => {
        const tw = tx.clientWidth || W - 40;
        K.fit(big, { min: 40, max: V ? 170 : 150, maxW: tw - 10, maxH: 190 });
        K.fit(small, { min: 18, max: V ? 40 : 32, maxW: tw - 10, maxH: 120 });
      });
      items.twist = {
        hl: hl(card),
        special: true,
        el: card,
        big,
        reveal(t) {
          anim(card, [{ opacity: 0, scale: 1.7, rotate: "-6deg", filter: "blur(10px)" }, { opacity: 1, scale: 1, rotate: "0deg", filter: "blur(0px)" }], t - 0.08, 0.45, { ease: "spring" });
          if (/\d/.test(v.big || "")) K.countUp(big, v.big, t, 0.9);
          if (p && !p.ph) kenBurns(p, t, 10);
          cue(t - 0.05, "boom", 1);
        },
      };
    } else if (k === "watch") {
      const imp = s.lines.find((l) => l.cue === "impact" && lineOf(l.id));
      if (imp) {
        const pc = h("div", "so-pinned", col);
        h("div", "so-pin-h", pc, `${PIN}<b>${esc(tr("Pinned"))}</b><span>${esc(tr("Why this matters to you"))}</span>`);
        const L = kLine(pc, lineOf(imp.id), "so-pin-tx");
        items.impact = {
          hl: hl(pc),
          special: true,
          L,
          el: pc,
          reveal(t) {
            anim(pc, [{ opacity: 0, translate: "0 -40px", scale: 0.92 }, { opacity: 1, translate: "0 0", scale: 1 }], t - 0.3, 0.5, { ease: "spring" });
            cue(t - 0.25, "pop", 0.6);
          },
        };
        afterReady.push(() => {
          K.fit(L.el, { min: V ? 30 : 22, max: V ? 46 : 36, maxW: W - 56, maxH: V ? 230 : 200 });
          kPlay(L, KL);
        });
      }
      (v.items || []).slice(0, V ? 2 : 3).forEach((it, j) => {
        const c = h("div", "so-wi", col);
        h("div", "so-wi-n", c, String(j + 1));
        const tx = h("div", "so-wi-tx", c, `<b>${esc(it.title)}</b><span>${esc(it.body)}</span>`);
        K.clampLines(tx.querySelector("span"), 2);
        const ck = h("div", "so-wi-ck", c, icon("check"));
        items[`watch-${j}`] = {
          hl: hl(c),
          reveal(t) {
            anim(c, [{ opacity: 0.3, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], t - 0.15, 0.4);
            anim(ck, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], t + 0.5, 0.4, { ease: "spring" });
            cue(t + 0.5, "tick", 0.6);
          },
        };
      });
    } else {
      // markets and anything else: the shared panels, restyled as dark cards, under the section picture
      const slot = backSlot(s);
      const vis = h("div", "so-kit", col);
      const its = K.buildVisual(s, vis, { chartW: W - 60, chartH: V ? 200 : 170, heroSlot: null, driverThumbs: false });
      Object.entries(its).forEach(([key, it]) => {
        items[key] = { hl: null, reveal: (t) => K.reveal(s, key, it, t) };
      });
      afterReady.push(() => {
        if (slot && H - col.scrollHeight > 200) {
          const fr = fitFrame(K.imageAR(slot), W, Math.min(H - col.scrollHeight - 20, 300));
          const wrap = h("div", "so-pwrap", col);
          col.insertBefore(wrap, col.firstChild);
          kenBurns(pic(slot, wrap, "so-pic", fr.w, fr.h), 0, total);
        }
        if (col.scrollHeight > H) K.fitBox(col, H, 0.55);
      });
    }
    afterReady.push(() => {
      if (col.scrollHeight > H + 2) K.fitBox(col, H, 0.6);
    });
    return { items, col };
  }

  /** Cue engine: each cued item reveals once and gets a ring while its lines are spoken. */
  function playItems(s, items, fallbackT, endT, onCue) {
    const ls = s.lines.map((l) => ({ ...l, L: lineOf(l.id) })).filter((x) => x.L);
    const done = new Set();
    ls.forEach((x, j) => {
      const it = x.cue && items[x.cue];
      if (!it) return;
      let e = endT;
      for (let m = j + 1; m < ls.length; m++)
        if (ls[m].cue !== x.cue) {
          e = ls[m].L.start;
          break;
        }
      if (!done.has(x.cue)) {
        done.add(x.cue);
        if (it.reveal) it.reveal(x.L.start);
        if (onCue) onCue(x.cue, it, x.L.start);
      }
      if (it.hl) {
        anim(it.hl, [{ opacity: 0 }, { opacity: 1 }], x.L.start - 0.15, 0.3);
        anim(it.hl, [{ opacity: 1 }, { opacity: 0 }], e - 0.25, 0.3, { fill: "forwards" });
      }
    });
    Object.entries(items).forEach(([key, it]) => {
      if (!done.has(key) && it.reveal && !it.special) it.reveal(fallbackT);
    });
  }
  if (V) await vertical();
  else await long();
  K.finalize();

  /* =====================================================================================
   *  16:9 — the profile page
   * ===================================================================================== */
  async function long() {
    const bg = h("div", "so-bg", stage);
    [0, 1, 2].forEach((i) => h("div", "so-blob b" + i, bg));
    const camEl = h("div", "cam", stage);

    /* ---------- sidebar ---------- */
    const side = h("div", "so-side", camEl);
    h("div", "so-logo", side, `<div class="so-appicon">${esc(K.initials(B.channel))}</div><div class="so-brand">${esc(B.channel)}</div>`);
    const NAV = [["home", "Home"], ["search", "Search"], ["trend", "Explore"], ["play", "Reels"], ["bell", "Notifications"], ["comment", "Messages"], ["user", "Profile"]];
    const navEls = NAV.map(([ic, lab]) => h("div", "so-nav", side, `${icon(ic)}<span>${esc(tr(lab))}</span>`));
    const badge = h("div", "so-badge", navEls[4], "0");

    /* ---------- top bar ---------- */
    const top = h("div", "so-top", camEl);
    const sbox = h("div", "so-search", top, icon("search"));
    const sPh = h("div", "so-sph", sbox, esc(tr("Search")));
    const sTyped = h("div", "so-styped", sbox);
    const sText = h("span", "", sTyped);
    const sCaret = h("span", "so-caret", sTyped);
    const sRing = h("div", "so-sring", sbox);
    const sBtn = h("div", "so-sbtn", top, esc(tr("Search")));
    h("div", "so-topr", top, `<i>${icon("plus")}</i><i>${icon("bell")}</i><i class="me">${esc(K.initials(B.channel))}</i>`);
    const drop = h("div", "so-drop", camEl);
    h("div", "so-drop-h", drop, esc(tr("People also search")));
    const dropRows = (B.suggestions || []).slice(0, 4).map((q) => h("div", "so-drop-r", drop, `${icon("search")}<span>${esc(q)}</span>`));

    /* ---------- rail: activity ---------- */
    const rail = h("div", "so-rail", camEl);
    h("div", "so-rail-h", rail, `<b>${esc(tr("Activity"))}</b><span><i></i>${esc(tr("Live"))}</span>`);
    const rlist = h("div", "so-rlist", rail);

    /* ---------- comment bar (host narration outside the sections) ---------- */
    const cbar = h("div", "so-cbar", camEl);
    h("div", "so-cb-av", cbar, RX.heart);
    const cbHandle = h("div", "so-cb-h", cbar, `${esc(CH_HANDLE)}${VER}`);
    const cbSlot = h("div", "so-cb-slot", cbar);

    /* ---------- intro: the host's own account card ---------- */
    const vIntro = h("div", "so-view so-intro", camEl);
    const icard = h("div", "so-icard", vIntro);
    const icover = h("div", "so-icover", icard);
    floatLane(icover, { x: 20, y: 0, w: 660, h: 150, n: 10, seed: "icover", size: 30, period: 3 });
    const iring = h("div", "so-iring", icard);
    const iname = h("div", "so-iname", icard, `<span>${esc(B.channel)}</span>${VER}`);
    const ihandle = h("div", "so-ihandle", icard, `${esc(CH_HANDLE)} · ${esc(tr("Host"))} ${esc(B.host)}`);
    const ichips = h("div", "so-ichips", icard);
    [["news", tr("News")], ["trend", tr("Trends")], ["image", tr("Pictures")]].forEach(([ic, lb]) => h("span", "so-ichip", ichips, `${icon(ic)}${esc(lb)}`));
    const ifollow = h("div", "so-btn grad so-ifollow", icard, `${icon("plus")}<span>${esc(tr("Follow"))}</span>`);
    const itopic = h("div", "so-itopic", icard);
    const itSlot = firstSlot("portrait", "topic", "story");
    let itPic = null;
    if (itSlot) {
      const fr = fitFrame(K.imageAR(itSlot), 120, 84);
      itPic = pic(itSlot, itopic, "so-pic", fr.w, fr.h, { credit: false });
    }
    h("div", "so-itopic-tx", itopic, `<span>${esc(tr("Today"))}</span><b>${esc(TOPIC)}</b>`);

    /* ---------- explore (workspace) ---------- */
    const vEx = h("div", "so-view so-explore", camEl);
    h("div", "so-ex-h", vEx, `<b>${esc(tr("Explore"))}</b><span>${esc(tr("Trending for you"))}</span>`);
    const exChips = h("div", "so-ex-chips", vEx);
    uniq([...(B.topics || []), ...(B.suggestions || [])]).slice(0, 7).forEach((t) => h("span", "so-tag", exChips, `#${esc(String(t).replace(/\s+/g, ""))}`));
    const exGrid = h("div", "so-ex-grid", vEx);
    const exSlots = SLOTS.slice(0, 12);
    const exJ = justify(exSlots.map((s) => clamp(K.imageAR(s), 0.55, 2.2)), 1140, 640, 12, 260);
    const exTiles = exSlots.map((s, j) => {
      const c = exJ.cells[j];
      const t = h("div", "so-tile", exGrid);
      t.style.cssText = `left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px`;
      return pic(s, t, "so-pic", c.w, c.h, { credit: false });
    });

    /* ---------- prep: building the feed ---------- */
    const vPrep = h("div", "so-view so-prep", camEl);
    h("div", "so-pr-h", vPrep, `<b>${esc(tr("Building your feed"))}</b><span>${esc(TOPIC)} · ${esc(B.dateShort)}</span>`);
    const hasMarket = SEC.some((s) => s.kind === "market");
    const STEPS = [
      ...(B.stats && B.stats.headlines ? [{ b: tr("Reading headlines"), s: `${STATS.outlets || 0} ${tr("outlets, last 72 hours")}`, n: STATS.headlines || 0, shape: "news" }] : []),  // no "0 outlets" step for a script-made video
      { b: tr("Grouping stories"), s: tr("Same story, different outlets"), n: N, shape: "eye" },
      { b: tr("Checking searches"), s: tr("What people are typing"), n: Math.max((B.searches || []).length, 1), shape: "search" },
      ...(hasMarket ? [{ b: tr("Pulling market data"), s: tr("Price, range and index moves"), n: 3, shape: "chart" }] : []),
      { b: tr("Picking the pictures"), s: `${SLOTS.length} ${tr("pictures")}`, n: SLOTS.length, shape: "film" },
    ];
    const stepEls = STEPS.map((st, j) => {
      const e = h("div", "so-step", vPrep);
      e.style.top = 96 + j * 104 + "px";
      const ring = h("div", "so-st-ring", e, `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="none" stroke="#e8e6ef" stroke-width="4"/><circle class="arc" cx="20" cy="20" r="16" fill="none" stroke="url(#sograd)" stroke-width="4" stroke-linecap="round" stroke-dasharray="100.5" stroke-dashoffset="100.5" transform="rotate(-90 20 20)"/></svg><i>${icon("check")}</i>`);
      h("div", "so-st-tx", e, `<b>${esc(st.b)}</b><span>${esc(st.s)}</span>`);
      const ct = h("div", "so-st-ct", e, "–");
      return { ...st, e, arc: ring.querySelector(".arc"), ok: ring.querySelector("i"), ct };
    });
    const upGrid = h("div", "so-up-grid", vPrep);
    const upSlots = SLOTS.slice(0, 10);
    const upJ = justify(upSlots.map((s) => clamp(K.imageAR(s), 0.55, 2.2)), 680, 730, 12, 230);
    const upTiles = upSlots.map((s, j) => {
      const c = upJ.cells[j];
      const t = h("div", "so-tile", upGrid);
      t.style.cssText = `left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px`;
      const p = pic(s, t, "so-pic", c.w, c.h, { credit: false });
      const ov = h("div", "so-up-ov", t, `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="15" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="4"/><circle class="arc" cx="20" cy="20" r="15" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-dasharray="94.3" stroke-dashoffset="94.3" transform="rotate(-90 20 20)"/></svg>`);
      return { t, p, ov, arc: ov.querySelector(".arc") };
    });
    upGrid.style.height = upJ.h + "px";

    /* ---------- board: the subject's profile ---------- */
    const vBoard = h("div", "so-view so-board", camEl);
    const banner = h("div", "so-banner", vBoard);
    const banSlots = SLOTS.filter((s) => !["portrait"].includes(s)).slice(0, 8);
    let bx = 0;
    const banPics = [];
    for (const s of banSlots) {
      const w = Math.round(220 * clamp(K.imageAR(s), 0.55, 2.2));
      if (bx + w > 1140) {
        if (1140 - bx >= 150) banPics.push({ s, x: bx, w: 1140 - bx });
        break;
      }
      banPics.push({ s, x: bx, w });
      bx += w + 4;
    }
    const banEls = banPics.map((b) => {
      const p = pic(b.s, banner, "so-pic so-ban-pic", b.w, 220, { credit: b.w >= 300 });
      p.el.style.left = b.x + "px";
      return p;
    });
    const avSlot = firstSlot("portrait", "topic", "logo", "story");
    const avAR = clamp(avSlot ? K.imageAR(avSlot) : 0.8, 0.62, 1.4);
    const avH = 190;
    const avW = Math.round(avH * avAR);
    const avWrap = h("div", "so-av", vBoard);
    avWrap.style.width = avW + 18 + "px";
    avWrap.style.height = avH + 18 + "px";
    const avSpin = h("div", "so-av-ring", avWrap);
    const avIn = h("div", "so-av-in", avWrap);
    const avPic = pic(avSlot, avIn, "so-pic", avW, avH, { credit: false });
    const nameX = 30 + avW + 18 + 34;
    const pName = h("div", "so-pname", vBoard, `<span>${esc((B.profile && B.profile.label) || TOPIC)}</span>${VER}`);
    pName.style.left = nameX + "px";
    const pSub = h("div", "so-psub", vBoard, `<b>${esc(SUBJ_HANDLE)}</b>${B.profile && B.profile.description ? " · " + esc(B.profile.description) : ""}`);
    pSub.style.left = nameX + "px";
    const pStats = h("div", "so-pstats", vBoard);
    pStats.style.left = nameX + "px";
    const statDefs = [
      [STATS.headlines || 0, tr("headlines")],
      [STATS.outlets || 0, tr("outlets")],
      [N, tr("stories")],
    ].filter(([n]) => n > 0); // a script-made video has no headline/outlet counts: no "0 outlets"
    const statEls = statDefs.map(([n, l]) => ({ n, b: h("div", "so-pst", pStats, `<b>0</b><span>${esc(l)}</span>`).querySelector("b") }));
    const pFollow = h("div", "so-btn grad so-pfollow", vBoard, `<span class="off">${icon("plus")}${esc(tr("Follow"))}</span><span class="on">${icon("check")}${esc(tr("Following"))}</span>`);
    const storiesEl = h("div", "so-stories", vBoard);
    const pitch = Math.min(140, 1140 / Math.max(N, 1));
    storiesEl.style.width = pitch * N + "px";
    storiesEl.style.left = (1140 - pitch * N) / 2 + "px";
    const bubbles = SEC.map((s, i) => {
      const b = h("div", "so-bub", storiesEl);
      b.style.width = pitch + "px";
      b.style.setProperty("--c", s.color || K.ACCENT);
      const ring = h("div", "so-bub-ring", b);
      const seen = h("div", "so-bub-seen", b);
      const core = h("div", "so-bub-core", b, icon(K.KIND_ICON[s.kind] || "news"));
      const ok = h("div", "so-bub-ok", b, icon("check"));
      const lab = h("div", "so-bub-l", b, esc(s.label));
      K.clampLines(lab, 2);
      return { b, ring, seen, core, ok, lab };
    });
    const tabs = h("div", "so-tabs", vBoard, `<span class="on">${icon("grid")}${esc(tr("Posts"))}</span><span>${icon("play")}${esc(tr("Reels"))}</span><span>${icon("user")}${esc(tr("Tagged"))}</span>`);
    const pGrid = h("div", "so-pgrid", vBoard);
    const pgSlots = uniq([...GAL, "story", "topic", "trends", "driver-0", "driver-1", "driver-2", "market"]).filter(has);
    let gx = 0;
    const pgPics = [];
    for (const s of pgSlots) {
      const w = Math.round(186 * clamp(K.imageAR(s), 0.55, 2));
      if (gx + w > 1140) break;
      pgPics.push(pic(s, pGrid, "so-pic so-pg-pic", w, 186, { credit: false }));
      pgPics[pgPics.length - 1].el.style.left = gx + "px";
      gx += w + 8;
    }
    pGrid.style.width = Math.max(0, gx - 8) + "px";
    pGrid.style.left = (1140 - Math.max(0, gx - 8)) / 2 + "px";

    /* ---------- sections: story viewers ---------- */
    const viewers = SEC.map((s, i) => {
      const d = h("div", "so-viewer", camEl);
      d.style.setProperty("--c", s.color || K.ACCENT);
      const bs = backSlot(s);
      if (bs) image(bs, d, "so-vbg", { fit: "cover", credit: false });
      h("div", "so-vshade", d);
      const lane = floatLane(d, { x: 1440, y: 150, w: 110, h: 420, n: 9, seed: "v" + i, size: 40 });
      const progEl = h("div", "so-vprog", d);
      const lines = [lineOf(s.title.id), ...s.lines.map((l) => lineOf(l.id))].filter(Boolean);
      const segs = lines.map(() => h("i", "", h("div", "so-seg", progEl)));
      const head = h("div", "so-vhead", d);
      const hav = h("div", "so-vav", head, icon(K.KIND_ICON[s.kind] || "news"));
      h("div", "so-vh-tx", head, `<b>${esc(s.label)}</b>${VER}<span>${esc(SUBJ_HANDLE)} · ${esc(tr("now"))}</span>`);
      h("div", "so-vcount", d, `${pad(i + 1)} / ${pad(N)}`);
      const close = h("div", "so-vclose", d, icon("x"));
      const media = h("div", "so-media", d);
      const M = buildMedia(s, media, 740, 890);
      const cap = h("div", "so-cap", d);
      const title = kLine(cap, lineOf(s.title.id), "so-vtitle");
      const area = h("div", "so-area", cap);
      const ls = s.lines.map((l) => ({ ...l, L: lineOf(l.id) })).filter((x) => x.L);
      const shown = ls.map((x) => {
        if (x.cue === "punch") {
          const st = h("div", "so-stamp", area);
          const inner = h("div", "so-stamp-in", st);
          const spans = tokens(inner, x.L, "so-sw");
          return { x, kind: "punch", el: st, inner, spans };
        }
        if (x.cue === "next") {
          const nx = h("div", "so-next", area);
          const ns = SEC[i + 1];
          h("div", "so-next-h", nx, `<b>${esc(tr("Up next"))}</b>${ns ? `<span>${esc(ns.label)}</span>` : ""}${icon("right")}`);
          const L = kLine(nx, x.L, "so-next-tx");
          const bar = h("i", "", h("div", "so-next-bar", nx));
          return { x, kind: "next", el: nx, L, bar };
        }
        if (x.cue === "impact" && M.items.impact) return { x, kind: "impact" };
        const L = kLine(area, x.L, "so-ln");
        return { x, kind: "line", el: L.el, L };
      });
      const acts = h("div", "so-acts", d);
      const actEls = [
        ["heart", RX.heart, tr("Like")],
        ["comment", icon("comment"), tr("Comment")],
        ["share", icon("share"), tr("Share")],
        ["save", icon("flag"), tr("Save")],
      ].map(([k, ic, lb]) => h("div", "so-act so-act-" + k, acts, `<i>${ic}</i><span>${esc(lb)}</span>`));
      const covBy = h("div", "so-covby", cap);
      const srcs = storySec ? uniq([storySec.visual.lead.source, ...storySec.visual.related.map((r) => r.source)]) : B.sources || [];
      const av = h("div", "avs", covBy);
      srcs.slice(0, 3).forEach((x) => mono(x, av, "mono round"));
      h("div", "so-covby-tx", covBy, `${esc(tr("Covered by"))} <b>${esc(srcs[0] || B.channel)}</b> + ${Math.max(0, (STATS.outlets || 1) - 1)} ${esc(tr("outlets"))}`);
      // the owner's rule: the video never names or counts its sources
      covBy.style.display = "none";
      const black = h("div", "so-black", d);
      return { s, d, lane, segs, lines, head, hav, close, media, M, cap, title, area, shown, acts, actEls, covBy, black };
    });

    /* ---------- recap: saved ---------- */
    const vRecap = h("div", "so-view so-recap", camEl);
    h("div", "so-rc-h", vRecap, `${PIN}<b>${esc(tr("Saved"))}</b><span>${esc(B.takeaways.length)} ${esc(tr("things to remember"))}</span>`);
    const rcStep = Math.min(220, 720 / Math.max(1, B.takeaways.length));
    const rcCards = B.takeaways.map((tk, j) => {
      const c = h("div", "so-rc-card", vRecap);
      c.style.top = 110 + j * rcStep + "px";
      c.style.height = rcStep - 20 + "px";
      h("div", "so-rc-n", c, String(j + 1));
      const L = kLine(c, lineOf(tk.id), "so-rc-tx");
      return { c, L };
    });
    const rcGrid = h("div", "so-rc-grid", vRecap);
    const rcSlots = uniq([...GAL.slice(2), "story", "topic", "driver-0"]).filter(has).slice(0, 5);
    const rcJ = justify(rcSlots.map((s) => clamp(K.imageAR(s), 0.55, 2)), 380, 760, 12, 200);
    const rcPics = rcSlots.map((s, j) => {
      const c = rcJ.cells[j];
      const t = h("div", "so-tile", rcGrid);
      t.style.cssText = `left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px`;
      return { t, p: pic(s, t, "so-pic", c.w, c.h, { credit: false }) };
    });

    /* ---------- outro: question post + follow/subscribe card ---------- */
    const vOut = h("div", "so-view so-outro", camEl);
    const ou = T("outro");
    const qLine = ou.lines.find((l) => l.id === "outro-0") || null;
    const qCard = h("div", "so-qcard", vOut);
    h("div", "so-q-h", qCard, `<div class="so-q-av">${RX.wow}</div><b>${esc(CH_HANDLE)}</b>${VER}<span>${esc(tr("asks"))}</span>`);
    const qL = qLine ? kLine(qCard, qLine, "so-q-tx") : null;
    const qIn = h("div", "so-q-in", qCard, `<span>${esc(tr("Add a comment…"))}</span><i class="cr"></i>${icon("send")}`);
    const ctaCard = h("div", "so-cta", vOut);
    const ctaRing = h("div", "so-cta-ring", ctaCard);
    const ctaName = h("div", "so-cta-name", ctaCard, `<span>${esc(B.channel)}</span>${VER}`);
    h("div", "so-cta-h", ctaCard, `${esc(CH_HANDLE)} · ${esc(tr("New brief every weekday"))}`);
    const ctaBtns = h("div", "so-cta-btns", ctaCard);
    const fBtn = h("div", "so-btn grad", ctaBtns, `<span class="off">${icon("plus")}${esc(tr("Follow"))}</span><span class="on">${icon("check")}${esc(tr("Following"))}</span>`);
    const subBtn = h("div", "so-btn red", ctaBtns, `<span class="off">${icon("bell")}${esc(tr("Subscribe"))}</span><span class="on">${icon("check")}${esc(tr("Subscribed"))}</span>`);
    floatLane(vOut, { x: 1000, y: 470, w: 420, h: 470, n: 12, seed: "outro", size: 42, period: 3.2 });

    /* ---------- host pod (screen space) ---------- */
    const pod = h("div", "so-pod", stage);
    h("div", "so-pod-h", pod, `<i></i>${esc(tr("Your host"))}`);
    const podRing = h("div", "so-pod-ring", pod);
    h("div", "so-pod-name", pod, `<b>${esc(B.host)}</b>${VER}`);
    h("div", "so-pod-handle", pod, esc(CH_HANDLE));
    podChips(pod);
    podBurst = { parent: stage, x: 150, y: 720 };

    /* ---------- cold open + boot splash ---------- */
    const hk = buildHookLong();
    const boot = h("div", "so-boot", stage);
    const bIcon = h("div", "so-b-icon", boot, `<b>${esc(K.initials(B.channel))}</b>`);
    const bName = h("div", "so-b-name", boot);
    const bChars = K.letters(bName, B.channel, "ch");
    const bLoad = h("div", "so-b-load", boot, "<i></i>");
    const cur = K.cursor(stage);
    const fade = h("div", "so-fade", stage);

    /* ================= measure ================= */
    await K.ready();
    K.setRoot(camEl);
    sTyped.style.visibility = "hidden";
    sText.textContent = B.prompt;
    const promptSize = K.fit(sTyped, { min: 15, max: 26, maxW: 780, maxH: 44 });
    sText.textContent = "";
    sTyped.style.visibility = "";
    void promptSize;
    pName.querySelector("span").style.maxWidth = 1140 - nameX - 250 + "px";
    pSub.style.maxWidth = 1140 - nameX - 250 + "px";
    K.fit(pName.querySelector("span"), { min: 28, max: 46, maxW: 1140 - nameX - 250, maxH: 64 });
    K.fit(iname.querySelector("span"), { min: 26, max: 44, maxW: 560, maxH: 60 });
    K.fit(ctaName.querySelector("span"), { min: 26, max: 46, maxW: 600, maxH: 64 });
    if (qL) K.fit(qL.el, { min: 26, max: 46, maxW: 1000, maxH: 170 });
    rcCards.forEach((c) => K.fit(c.L.el, { min: 20, max: 36, maxW: 560, maxH: rcStep - 60 }));
    afterReady.forEach((f) => f());
    viewers.forEach((vw) => {
      K.fit(vw.title.el, { min: 34, max: 62, maxW: 620, maxH: 240 });
      const tb = vw.title.el.offsetTop + vw.title.el.offsetHeight;
      vw.area.style.top = tb + 30 + "px";
      vw.area.style.height = 800 - tb - 30 + "px";
      const ah = 800 - tb - 30;
      vw.shown.forEach((x) => {
        if (x.kind === "line") K.fit(x.L.el, { min: 22, max: 44, maxW: 620, maxH: ah });
        if (x.kind === "punch") K.fit(x.inner, { min: 40, max: 108, maxW: 540, maxH: Math.min(ah, 300) });
        if (x.kind === "next") K.fit(x.L.el, { min: 20, max: 34, maxW: 560, maxH: Math.min(ah - 110, 170) });
      });
    });
    // measure everything as laid out (views are all at their final spots)
    const R = (el) => K.rectOf(el);
    const sboxR = R(sbox);
    const sBtnR = R(sBtn);
    const bubR = bubbles.map((b) => R(b.b));
    const ringR = R(iring);
    const podR = R(podRing);
    const subR = R(subBtn);
    const fBtnR = R(fBtn);
    const ctaRingR = R(ctaRing);
    const pFollowR = R(pFollow);
    const vRect = { x: 330, y: 20, w: 1560, h: 1040 };
    viewers.forEach((vw) => {
      vw.closeR = R(vw.close);
      vw.heartR = R(vw.actEls[0]);
      vw.title.boxes = null;
      kPlay(vw.title, KC);
      vw.shown.forEach((x) => {
        if (x.kind === "line" || x.kind === "next") kPlay(x.L, KC);
      });
    });
    if (qL) kPlay(qL, KL);
    rcCards.forEach((c) => kPlay(c.L, KL));

    /* ================= schedule ================= */
    const HK = T("hook");
    const BT = T("boot");
    const IN = T("intro");
    const WS = T("workspace");
    const PR = T("prep");
    const BD = T("board");
    const RC = T("recap");
    const OU = ou;
    set(fade, { opacity: 0 }, 0);
    bg.querySelectorAll(".so-blob").forEach((b, i) => loop(b, [{ translate: "0 0", scale: 1 }, { translate: `${[120, -90, 60][i]}px ${[60, 80, -70][i]}px`, scale: 1.15 }, { translate: "0 0", scale: 1 }], 0, 13 + i * 3));
    const views = [vIntro, vEx, vPrep, vBoard, vRecap, vOut, drop, ...viewers.map((v) => v.d)];
    views.forEach((v) => set(v, { opacity: 0, visibility: "hidden" }, 0));
    [side, top, rail, cbar, pod].forEach((v) => set(v, { opacity: 0 }, 0));
    function showView(v, t, from = "0 40px") {
      set(v, { visibility: "visible" }, t);
      anim(v, [{ opacity: 0, translate: from }, { opacity: 1, translate: "0 0" }], t, 0.5, { ease: "out" });
    }
    function hideView(v, t, to = "0 -40px") {
      anim(v, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: to }], t, 0.4, { ease: "in", fill: "forwards" });
      set(v, { visibility: "hidden" }, t + 0.42);
    }

    /* ---------- hook ---------- */
    hk.schedule();
    // the host crashes in on the first beat
    host.place(0, 0.001, 960, 985, 3.2);
    host.assemble(0.2);
    host.place(0.25, 0.6, 960, 985, 140 / 150, "spring");
    react(0.9, "wow");
    cue(0.25, "whoosh", 0.8);

    /* ---------- boot: app splash ---------- */
    set(boot, { opacity: 0, visibility: "hidden" }, 0);
    set(boot, { visibility: "visible" }, BT.start - 0.35);
    anim(boot, [{ opacity: 0 }, { opacity: 1 }], BT.start - 0.35, 0.3);
    anim(bIcon, [{ scale: 0, rotate: "-30deg" }, { scale: 1, rotate: "0deg" }], BT.start - 0.1, 0.7, { ease: "spring" });
    loop(bIcon, [{ filter: "hue-rotate(0deg)" }, { filter: "hue-rotate(40deg)" }, { filter: "hue-rotate(0deg)" }], 0, 2.4);
    anim(bChars, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], BT.start + 0.3, 0.4, { stagger: 0.03, ease: "spring" });
    anim(bLoad.firstChild, [{ scale: "0 1" }, { scale: "1 1" }], BT.start + 0.2, BT.end - BT.start - 0.2, { ease: "inOut" });
    cue(BT.start, "rise", 0.6);
    anim(boot, [{ clipPath: "circle(150% at 50% 45%)", opacity: 1 }, { clipPath: "circle(0% at 50% 45%)", opacity: 1 }], BT.end - 0.1, 0.6, { ease: "in", fill: "forwards" });
    set(boot, { visibility: "hidden" }, BT.end + 0.55);
    cue(BT.end - 0.1, "whoosh", 0.7);

    /* ---------- intro: the app opens on the host's account ---------- */
    const i0 = IN.start;
    anim(side, [{ opacity: 0, translate: "-120px 0" }, { opacity: 1, translate: "0 0" }], i0, 0.6, { ease: "out" });
    anim(top, [{ opacity: 0, translate: "0 -60px" }, { opacity: 1, translate: "0 0" }], i0 + 0.1, 0.6);
    anim(rail, [{ opacity: 0, translate: "120px 0" }, { opacity: 1, translate: "0 0" }], i0 + 0.15, 0.6);
    anim(cbar, [{ opacity: 0, translate: "0 60px" }, { opacity: 1, translate: "0 0" }], i0 + 0.3, 0.5);
    anim(navEls, [{ opacity: 0, translate: "-20px 0" }, { opacity: 1, translate: "0 0" }], i0 + 0.3, 0.4, { stagger: 0.05 });
    showView(vIntro, i0 + 0.1, "0 80px");
    anim(icard, [{ scale: 0.85 }, { scale: 1 }], i0 + 0.1, 0.7, { ease: "spring" });
    host.place(i0 + 0.05, 0.8, ringR.cx, ringR.cy, 230 / 150, "springSoft");
    host.hop(IN.lines[0].start);
    react(IN.lines[0].start + 0.2, "yay");
    anim([iname, ihandle, ichips, ifollow], [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], i0 + 0.5, 0.45, { stagger: 0.1 });
    if (IN.lines[1]) {
      const l1 = IN.lines[1];
      anim(itopic, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], l1.start, 0.5, { ease: "spring" });
      if (itPic && !itPic.ph) kenBurns(itPic, l1.start, 8);
      host.morph(l1.start + 0.1, "heart").morph(l1.end + 0.1, "owl");
      react(l1.start + 0.6, "love");
    } else set(itopic, { opacity: 0 }, 0);
    if (IN.lines[2]) react(IN.lines[2].start + 0.3, "fire");
    captionsBar(IN.lines, IN.end - 0.2);

    /* ---------- workspace: type the topic in the search bar ---------- */
    const w0 = WS.start;
    hideView(vIntro, w0);
    host.place(w0 + 0.1, 0.9, podR.cx, podR.cy, 1, "springSoft");
    anim(pod, [{ opacity: 0, translate: "-60px 0" }, { opacity: 1, translate: "0 0" }], w0 + 0.1, 0.5);
    cue(w0 + 0.1, "whoosh", 0.6);
    showView(vEx, w0 + 0.3);
    exTiles.forEach((p, j) => {
      anim(p.el.parentElement, [{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }], w0 + 0.4 + j * 0.06, 0.45, { ease: "spring" });
      if (!p.ph) kenBurns(p, w0, PR.start - w0 + 1);
    });
    const typing = WS.typing || [];
    const tS = typing[0] ?? w0 + 2;
    const tE = typing[typing.length - 1] ?? tS + 1;
    cur.to(0, 0.01, 1700, 1150).show(w0 + 0.4);
    cur.to(w0 + 0.5, 0.8, sboxR.x + 200, sboxR.cy + 6).click(tS - 0.45);
    anim(sRing, [{ opacity: 0 }, { opacity: 1 }], tS - 0.4, 0.3);
    anim(sRing, [{ opacity: 1 }, { opacity: 0 }], tE + 0.7, 0.3, { fill: "forwards" });
    set(sPh, { opacity: 0 }, tS - 0.3);
    set(drop, { visibility: "visible" }, tS - 0.3);
    anim(drop, [{ opacity: 0, translate: "0 -14px" }, { opacity: 1, translate: "0 0" }], tS - 0.3, 0.35);
    anim(dropRows, [{ opacity: 0, translate: "0 8px" }, { opacity: 1, translate: "0 0" }], tS, 0.3, { stagger: 0.15 });
    typing.forEach((tt) => cue(tt, "key", 0.7));
    hook((t) => {
      let k2 = 0;
      while (k2 < typing.length && typing[k2] <= t) k2++;
      sText.textContent = B.prompt.slice(0, k2);
      sCaret.style.opacity = t < tS - 0.3 || t > PR.start + 0.3 ? 0 : t <= tE + 0.3 || Math.floor(t * 2.2) % 2 === 0 ? 1 : 0;
    });
    host.morph(tS - 0.2, "search");
    const press = cur.press(tE + 0.05, sBtnR, 0.5, 0.5, 0.45);
    anim(sBtn, [{ scale: 1 }, { scale: 0.9 }, { scale: 1 }], press - 0.05, 0.3, { ease: "inOut" });
    cue(press, "enter");
    anim(drop, [{ opacity: 1 }, { opacity: 0 }], press + 0.15, 0.3, { fill: "forwards" });
    set(drop, { visibility: "hidden" }, press + 0.5);
    captionsBar(WS.lines, PR.start - 0.1);
    let toastT = [];

    /* ---------- prep: the feed builds itself ---------- */
    const p0 = PR.start;
    const p1 = PR.end;
    hideView(vEx, p0);
    showView(vPrep, p0 + 0.2);
    const work0 = p0 + 0.6;
    const work1 = p1 - 1.2;
    const per = (work1 - work0) / stepEls.length;
    anim(stepEls.map((x) => x.e), [{ opacity: 0, translate: "-40px 0" }, { opacity: 1, translate: "0 0" }], p0 + 0.3, 0.45, { stagger: 0.08 });
    stepEls.forEach((st, j) => {
      const a = work0 + j * per;
      const b = a + per;
      anim(st.arc, [{ strokeDashoffset: 100.5 }, { strokeDashoffset: 0 }], a, per, { ease: "inOut" });
      set(st.ok, { opacity: 0, scale: 0.3 }, 0);
      anim(st.ok, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], b, 0.35, { ease: "spring" });
      anim(st.e, [{ backgroundColor: "rgba(255,255,255,0.55)" }, { backgroundColor: "rgba(255,255,255,1)" }], a, 0.3);
      cue(b, "tick", 0.6);
      host.morph(a + 0.05, st.shape);
      hook((t) => (st.ct.textContent = t < a ? "–" : `${Math.round(easeOut(prog(t, a, b)) * st.n)}`));
    });
    host.morph(work1 + 0.3, "check").morph(p1 - 0.3, "owl");
    react(work1 + 0.4, "yay");
    upTiles.forEach((u, j) => {
      const a = work0 + (j / upTiles.length) * (work1 - work0);
      anim(u.t, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], a, 0.4, { ease: "spring" });
      anim(u.arc, [{ strokeDashoffset: 94.3 }, { strokeDashoffset: 0 }], a + 0.1, 0.8, { ease: "inOut" });
      anim(u.ov, [{ opacity: 1 }, { opacity: 0 }], a + 0.95, 0.3, { fill: "forwards" });
      if (!u.p.ph) kenBurns(u.p, a, p1 - a + 1);
      if (j % 2 === 0) cue(a, "pop", 0.35);
    });
    captionsBar(PR.lines, BD.start + 0.2);

    /* ---------- board: the subject's profile ---------- */
    const b0 = BD.start;
    hideView(vPrep, b0);
    showView(vBoard, b0 + 0.2, "0 60px");
    banEls.forEach((p, j) => {
      anim(p.el, [{ opacity: 0, translate: "0 -40px" }, { opacity: 1, translate: "0 0" }], b0 + 0.25 + j * 0.08, 0.5, { ease: "spring" });
      if (!p.ph) kenBurns(p, b0, RC.start - b0);
    });
    anim(avWrap, [{ opacity: 0, scale: 0.3, rotate: "-12deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], b0 + 0.5, 0.6, { ease: "spring" });
    loop(avSpin, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 6, { ease: "linear" });
    if (!avPic.ph) kenBurns(avPic, b0, 20);
    cue(b0 + 0.5, "pop", 0.6);
    anim([pName, pSub, pStats, pFollow], [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], b0 + 0.6, 0.45, { stagger: 0.08 });
    statEls.forEach((x, j) => hook((t) => (x.b.textContent = fmtN(Math.round(easeOut(prog(t, b0 + 0.8 + j * 0.15, b0 + 2.6 + j * 0.15)) * x.n)))));
    cue(b0 + 0.8, "rise", 0.5);
    anim(bubbles.map((x) => x.b), [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], b0 + 0.8, 0.45, { stagger: 0.07, ease: "spring" });
    bubbles.forEach((x, j) => loop(x.ring, [{ rotate: "0deg" }, { rotate: "360deg" }], -j * 0.4, 5, { ease: "linear" }));
    anim(tabs, [{ opacity: 0 }, { opacity: 1 }], b0 + 1.0, 0.4);
    pgPics.forEach((p, j) => {
      anim(p.el, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], b0 + 1.1 + j * 0.07, 0.45, { ease: "spring" });
      if (!p.ph) kenBurns(p, b0, RC.start - b0);
    });
    // the cursor follows the board line and the matching story bubble pops
    const BL = BD.lines[0];
    cur.to(b0 + 0.2, 0.8, 1180, 900);
    const foll = BL ? Math.min(BL.start - 0.1, b0 + 1.9) : b0 + 2;
    cur.press(foll - 0.9, pFollowR, 0.5, 0.5, 0.7);
    set(pFollow.querySelector(".on"), { opacity: 0 }, 0);
    set(pFollow.querySelector(".on"), { opacity: 1 }, foll);
    set(pFollow.querySelector(".off"), { opacity: 0 }, foll);
    anim(pFollow, [{ scale: 1 }, { scale: 0.9 }, { scale: 1.06 }, { scale: 1 }], foll - 0.05, 0.4);
    heartBurst(camEl, pFollowR.cx, pFollowR.y, foll, { n: 8 });
    react(foll + 0.2, "love");
    (BL && BL.marks ? BL.marks : []).forEach((mk) => {
      const ci = SEC.findIndex((s) => s.id === mk.key);
      if (ci < 0) return;
      const t = (BL.tokens[mk.at] || BL.tokens[0]).s;
      const r = bubR[ci];
      cur.to(t - 0.5, 0.5, r.cx + 20, r.y + 70);
      anim(bubbles[ci].b, [{ scale: 1, translate: "0 0" }, { scale: 1.18, translate: "0 -10px" }, { scale: 1, translate: "0 0" }], t - 0.05, 0.6, { ease: "spring" });
      anim(bubbles[ci].core, [{ filter: "brightness(1)" }, { filter: "brightness(1.5)" }, { filter: "brightness(1)" }], t - 0.05, 0.8);
      cue(t, "blip", 0.45);
    });
    host.morph(BL ? BL.start + 0.2 : b0 + 1, "eye").morph(BD.end - 0.6, "owl");
    captionsBar(BD.lines, SEC.length ? T("sec-0").start + 1.0 : RC.start);
    toastT = toastT.concat(range(WS.start + 0.8, BD.end - 0.5, 1.5));

    /* ---------- sections ---------- */
    SEC.forEach((s, i) => sectionLong(s, i));

    /* ---------- recap ---------- */
    const r0 = RC.start;
    hideView(vBoard, r0);
    showView(vRecap, r0 + 0.25);
    rcCards.forEach((c, j) => {
      anim(c.c, [{ opacity: 0, translate: "-60px 0" }, { opacity: 1, translate: "0 0" }], r0 + 0.4 + j * 0.15, 0.5, { ease: "spring" });
      anim(c.c, [{ scale: 1 }, { scale: 1.02 }, { scale: 1 }], c.L.line.start - 0.1, 0.6, { ease: "inOut" });
      cue(c.L.line.start, "pop", 0.4);
    });
    rcPics.forEach((x, j) => {
      anim(x.t, [{ opacity: 0, scale: 0.7, rotate: j % 2 ? "5deg" : "-5deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], r0 + 0.5 + j * 0.12, 0.5, { ease: "spring" });
      if (!x.p.ph) kenBurns(x.p, r0, RC.end - r0 + 1);
    });
    host.morph(r0 + 0.6, "check").morph(RC.end - 0.6, "owl");
    react(r0 + 0.8, "yay");
    toastT = toastT.concat(range(r0 + 0.5, RC.end - 0.4, 1.5));
    buildToasts(toastT);
    set(cbSlot, { opacity: 0 }, r0);
    anim(cbSlot, [{ opacity: 0 }, { opacity: 1 }], OU.start, 0.3);

    /* ---------- outro ---------- */
    const o0 = OU.start;
    hideView(vRecap, o0);
    showView(vOut, o0 + 0.2);
    anim(pod, [{ opacity: 1 }, { opacity: 0.45 }], o0, 0.4, { fill: "forwards" });
    host.place(o0 + 0.1, 1.0, ctaRingR.cx, ctaRingR.cy, 200 / 150, "springSoft");
    cue(o0 + 0.15, "whoosh", 0.7);
    anim(qCard, [{ opacity: 0, translate: "0 -40px" }, { opacity: 1, translate: "0 0" }], o0 + 0.25, 0.5, { ease: "spring" });
    anim(ctaCard, [{ opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1 }], o0 + 0.4, 0.6, { ease: "spring" });
    loop(ctaRing, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 5, { ease: "linear" });
    loop(qIn.querySelector(".cr"), [{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0, offset: 0.51 }, { opacity: 0 }], 0, 1, { ease: "linear" });
    if (qLine) {
      react(qLine.start + 0.3, "hmm");
      anim(qIn, [{ boxShadow: "0 0 0 0 rgba(255,45,117,0)" }, { boxShadow: "0 0 0 4px rgba(255,45,117,0.35)" }], qLine.end - 0.8, 0.4);
    }
    const lastL = OU.lines[OU.lines.length - 1];
    const si = lastL.tokens.findIndex((tk) => /subscri|सब्सक्राइब/i.test(tk.w));
    const subT = si >= 0 ? lastL.tokens[si].s + 0.1 : lastL.end - 0.3;
    const fT = Math.max(o0 + 1.6, (OU.lines[1] || lastL).start);
    cur.to(o0 + 0.3, 0.8, 1300, 760);
    cur.press(fT - 0.8, fBtnR, 0.5, 0.5, 0.6);
    [fBtn, subBtn].forEach((b) => set(b.querySelector(".on"), { opacity: 0 }, 0));
    set(fBtn.querySelector(".on"), { opacity: 1 }, fT);
    set(fBtn.querySelector(".off"), { opacity: 0 }, fT);
    anim(fBtn, [{ scale: 1 }, { scale: 0.9 }, { scale: 1.08 }, { scale: 1 }], fT - 0.05, 0.45);
    heartBurst(camEl, fBtnR.cx, fBtnR.y, fT + 0.05, { n: 10 });
    react(fT + 0.15, "love");
    cur.to(subT - 0.75, 0.6, subR.cx, subR.cy + 4).click(subT);
    set(subBtn.querySelector(".on"), { opacity: 1 }, subT + 0.1);
    set(subBtn.querySelector(".off"), { opacity: 0 }, subT + 0.1);
    anim(subBtn, [{ scale: 1 }, { scale: 0.88 }, { scale: 1.1 }, { scale: 1 }], subT - 0.02, 0.5);
    anim(subBtn, [{ backgroundColor: "#e62117" }, { backgroundColor: "#1d1b26" }], subT + 0.1, 0.3);
    cue(subT + 0.1, "chime", 0.8);
    K.burst(stage, subR.cx, subR.cy, subT + 0.12, { n: 30, dist: 300 });
    heartBurst(stage, subR.cx, subR.y, subT + 0.15, { n: 14, rise: 420 });
    react(subT + 0.3, "yay");
    host.morph(subT + 0.9, "heart").morph(subT + 2.2, "owl");
    captionsBar(OU.lines.filter((l) => l !== qLine), null);
    cur.hide(total - 1.2);
    anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.9, 0.9, { ease: "linear", fill: "forwards" });

    /* ================= helpers (long) ================= */
    function range(a, b, step) {
      const out = [];
      for (let t = a; t < b; t += step) out.push(+t.toFixed(2));
      return out;
    }
    function captionsBar(lines, endT) {
      lines.forEach((ln, j) => {
        const L = kLine(cbSlot, ln, "so-cb-ln");
        K.fit(L.el, { min: 17, max: 27, maxW: 860, maxH: 62 });
        kPlay(L, KL);
        const nxt = lines[j + 1];
        const tIn = ln.start - 0.3;
        const tOut = nxt ? nxt.start - 0.5 : endT;
        anim(L.el, [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], tIn, 0.25);
        if (tOut != null) anim(L.el, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -16px" }], tOut, 0.2, { fill: "forwards" });
      });
    }
    function buildToasts(times) {
      times.sort((a, b) => a - b);
      const STEP = 104;
      const MAXV = 8;
      times.forEach((t, j) => {
        const d = FEED[j % FEED.length];
        const el = h("div", "so-toast", rlist);
        mono(d.source, el, "mono round");
        const tx = h("div", "so-to-tx", el, `<b>${esc(d.source)}</b><em>${esc(d.title)}</em>`);
        void tx;
        h("i", "so-to-ic", el, RX[["heart", "wow", "fire", "thumb"][j % 4]]);
        anim(el, [{ opacity: 0, translate: "0 0", scale: 0.85 }, { opacity: 1, translate: "0 0", scale: 1 }], t, 0.4, { ease: "spring" });
        for (let m = j + 1; m < times.length && m <= j + MAXV; m++) {
          const k2 = m - j;
          anim(el, [{ translate: `0 ${k2 * STEP}px` }], times[m], 0.4, { ease: "out", fill: "forwards" });
          if (k2 === MAXV) anim(el, [{ opacity: 0 }], times[m], 0.3, { fill: "forwards" });
        }
        if (j % 2 === 0) cue(t, "blip", 0.25);
      });
      hook((t) => {
        let k2 = 0;
        while (k2 < times.length && times[k2] <= t) k2++;
        badge.textContent = String(k2);
        badge.style.opacity = k2 ? 1 : 0;
      });
    }

    /* ---------- one section: tap the story, the post opens ---------- */
    function sectionLong(s, i) {
      const blk = T(`sec-${i}`);
      const S = blk.start;
      const Eend = blk.end;
      const vw = viewers[i];
      const bb = bubbles[i];
      const br = bubR[i];
      cur.to(S, 0.75, br.cx + 6, br.y + 52).click(S + 0.85);
      anim(bb.b, [{ scale: 1 }, { scale: 0.88 }, { scale: 1 }], S + 0.8, 0.3);
      const ex0 = S + 0.95;
      const ins = (r) => `inset(${r.y - vRect.y}px ${vRect.x + vRect.w - (r.x + r.w)}px ${vRect.y + vRect.h - (r.y + r.h)}px ${r.x - vRect.x}px round 60px)`;
      const bubbleBox = { x: br.cx - 52, y: br.y + 2, w: 104, h: 104 };
      set(vw.d, { visibility: "visible" }, ex0);
      anim(vw.d, [{ opacity: 0, clipPath: ins(bubbleBox) }, { opacity: 1, clipPath: ins(bubbleBox), offset: 0.12 }, { opacity: 1, clipPath: "inset(0px 0px 0px 0px round 28px)" }], ex0, 0.7, { ease: "inOut" });
      cue(ex0, "whoosh", 0.8);
      const ci0 = ex0 + 0.45;
      anim([vw.head, vw.close], [{ opacity: 0, translate: "0 -20px" }, { opacity: 1, translate: "0 0" }], ci0, 0.4, { stagger: 0.08 });
      anim(vw.hav, [{ rotate: "-90deg", scale: 0.4 }, { rotate: "0deg", scale: 1 }], ci0, 0.6, { ease: "spring" });
      // kinetic title
      const tl = vw.title.line;
      anim(vw.title.el, [{ opacity: 0 }, { opacity: 1 }], ci0 + 0.1, 0.3);
      vw.title.spans.forEach((sp, j) => {
        const tk = tl.tokens[j];
        anim(sp, [{ opacity: 0.15, translate: "0 26px", scale: 1.25 }, { opacity: 1, translate: "0 0", scale: 1 }], Math.min(tk.s - 0.08, ci0 + 0.2 + j * 0.05), 0.3, { ease: "spring" });
      });
      // the media enters differently per section
      const ENTR = [
        [{ opacity: 0, translate: "-120px 0" }, { opacity: 1, translate: "0 0" }],
        [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }],
        [{ opacity: 0, rotate: "-8deg", translate: "0 120px" }, { opacity: 1, rotate: "0deg", translate: "0 0" }],
        [{ opacity: 0, clipPath: "inset(0 100% 0 0)" }, { opacity: 1, clipPath: "inset(0 0% 0 0)" }],
        [{ opacity: 0, scale: 1.3, filter: "blur(12px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }],
      ];
      anim(vw.media, ENTR[i % ENTR.length], ci0 + 0.2, 0.6, { ease: i % 2 ? "spring" : "out" });
      anim([vw.acts, vw.covBy], [{ opacity: 0, translate: "40px 0" }, { opacity: 1, translate: "0 0" }], ci0 + 0.4, 0.5, { stagger: 0.1 });
      // progress segments: one per spoken line
      vw.lines.forEach((ln, j) => {
        const nx = vw.lines[j + 1];
        anim(vw.segs[j], [{ scale: "0 1" }, { scale: "1 1" }], ln.start, Math.max(0.3, (nx ? nx.start : ln.end + 0.3) - ln.start), { ease: "linear" });
      });
      // host: becomes the section's shape and reacts
      const fl = s.lines.map((l) => lineOf(l.id)).filter(Boolean);
      host.morph(tl.start - 0.1, K.KIND_SHAPE[s.kind] || "news");
      if (fl[0]) react(fl[0].start + 0.3, K.KIND_REACT[s.kind] || "wow");
      host.morph(Eend - 1.7, "owl");
      // lines, punchlines and the up-next teaser share the caption area
      const items = vw.M.items;
      const ls = vw.shown;
      const closeT = Eend - 1.25;
      ls.forEach((x, j) => {
        const L0 = x.x.L;
        const nx = ls[j + 1];
        const tOut = nx ? nx.x.L.start - 0.45 : null;
        if (x.kind === "line") {
          anim(x.el, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], L0.start - 0.25, 0.3, { ease: "out" });
          if (tOut) anim(x.el, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -40px" }], tOut, 0.2, { fill: "forwards" });
        } else if (x.kind === "punch") {
          punchStamp(x, L0, tOut, s, vw);
        } else if (x.kind === "next") {
          anim(x.el, [{ opacity: 0, translate: "160px 0" }, { opacity: 1, translate: "0 0" }], L0.start - 0.3, 0.45, { ease: "spring" });
          anim(x.bar, [{ scale: "0 1" }, { scale: "1 1" }], L0.start, closeT - L0.start, { ease: "linear" });
          cue(L0.start - 0.3, "whoosh", 0.5);
          if (tOut) anim(x.el, [{ opacity: 1 }, { opacity: 0 }], tOut, 0.2, { fill: "forwards" });
          // the next story bubble on the board starts pulsing
          if (bubbles[i + 1]) anim(bubbles[i + 1].b, [{ scale: 1 }, { scale: 1.12 }, { scale: 1 }], closeT + 0.6, 0.5);
        }
      });
      // twist: blackout beat, then the slam
      if (s.kind === "twist" && items.twist) {
        const tx = s.lines.find((l) => l.cue === "twist");
        const TL = tx && lineOf(tx.id);
        if (TL) {
          anim(vw.black, [{ opacity: 0 }, { opacity: 0.94 }], TL.start - 1.0, 0.25);
          anim(vw.black, [{ opacity: 0.94 }, { opacity: 0 }], TL.start - 0.06, 0.12, { fill: "forwards" });
          const fl2 = h("div", "so-flash", vw.d);
          anim(fl2, [{ opacity: 0 }, { opacity: 0.9 }, { opacity: 0 }], TL.start - 0.06, 0.5, { fill: "forwards" });
          anim(vw.d, [{ translate: "0 0" }, { translate: "16px -10px" }, { translate: "-14px 8px" }, { translate: "8px 4px" }, { translate: "0 0" }], TL.start + 0.05, 0.4, { ease: "linear" });
          K.burst(stage, vRect.x + 30 + 370, vRect.y + 118 + 445, TL.start + 0.1, { n: 40, dist: 420, size: 16 });
          heartBurst(stage, vRect.x + 400, vRect.y + 700, TL.start + 0.2, { n: 14, kinds: ["fire", "wow", "star", "heart"], rise: 520, spread: 500 });
          react(TL.start + 0.15, "wow");
          cue(TL.start - 1.0, "riser", 0.4);
        }
      }
      playItems(s, items, ci0 + 0.7, closeT, (key, it, t) => {
        if (!it.hl) return;
        const r = K.rectOf(it.hl.parentElement);
        cur.to(t - 0.45, 0.6, r.x + Math.min(r.w * 0.8, r.w - 30), r.y + Math.min(r.h * 0.5, 70));
      });
      // reactions on the like button now and then
      fl.forEach((ln, j) => {
        if (j % 2 === 1) {
          anim(vw.actEls[0].firstChild, [{ scale: 1 }, { scale: 1.4 }, { scale: 1 }], ln.start, 0.4, { ease: "spring" });
          heartBurst(stage, vw.heartR.cx, vw.heartR.y + 10, ln.start + 0.05, { n: 6, rise: 360, spread: 90, size: 36 });
        }
      });
      // close: the post folds back into its story bubble, now seen
      cur.to(closeT - 0.6, 0.5, vw.closeR.cx - 2, vw.closeR.cy - 4).click(closeT - 0.02);
      anim(vw.d, [{ clipPath: "inset(0px 0px 0px 0px round 28px)", opacity: 1 }, { clipPath: ins(bubbleBox), opacity: 1, offset: 0.85 }, { clipPath: ins(bubbleBox), opacity: 0 }], closeT, 0.6, { ease: "inOut", fill: "forwards" });
      set(vw.d, { visibility: "hidden" }, closeT + 0.62);
      cue(closeT, "whoosh", 0.5);
      anim(bb.seen, [{ opacity: 0 }, { opacity: 1 }], closeT + 0.5, 0.3);
      anim(bb.ok, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], closeT + 0.55, 0.4, { ease: "spring" });
      cue(closeT + 0.6, "tick", 0.5);
    }
    function punchStamp(x, L0, tOut, s, vw) {
      const t = L0.start - 0.08;
      anim(x.el, [{ opacity: 0, scale: 2.4, rotate: "-14deg" }, { opacity: 1, scale: 1, rotate: "-4deg" }], t, 0.32, { ease: "out" });
      x.spans.forEach((sp, j) => anim(sp, [{ opacity: 0.25 }, { opacity: 1 }], L0.tokens[j].s, 0.12));
      if (tOut) anim(x.el, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.8 }], tOut, 0.2, { fill: "forwards" });
      anim(vw.media, [{ translate: "0 0" }, { translate: "10px -6px" }, { translate: "-8px 6px" }, { translate: "0 0" }], t + 0.2, 0.3, { ease: "linear" });
      cue(t, "boom", 0.7);
      const r = K.rectOf(x.el);
      K.burst(stage, r.cx, r.cy, t + 0.15, { n: 22, dist: 260, sound: false });
      react(L0.start + 0.1, s.kind === "numbers" ? "money" : s.kind === "trends" ? "fire" : s.kind === "drivers" ? "hmm" : "wow");
    }

    /* ---------- cold open: notification storm + a viral post ---------- */
    function buildHookLong() {
      const el = h("div", "so-hook", stage);
      h("div", "so-hk-glow", el);
      const grid = h("div", "so-hk-grid", el);
      const blk = T("hook");
      const lines = blk.lines;
      const toasts = [];
      const nT = 40;
      for (let j = 0; j < nT; j++) {
        const d = FEED[j % FEED.length];
        const tt = h("div", "so-htoast", el);
        h("i", "so-ht-ic", tt, RX[["heart", "wow", "fire", "thumb", "laugh"][j % 5]]);
        mono(d.source, tt, "mono round");
        h("div", "so-ht-tx", tt, `<b>${esc(d.source)}</b><span>${esc(d.title)}</span>`);
        toasts.push(tt);
      }
      // the viral post
      const post = h("div", "so-hpost", el);
      const ph = h("div", "so-hp-head", post);
      mono(LEAD.source, ph, "mono round");
      h("div", "so-hp-tx", ph, `<b>${esc(LEAD.source)}</b>${VER}<span>${esc(LEAD.ago || tr("now"))}</span>`);
      h("div", "so-hp-live", ph, `<i></i>${esc(tr("Viral"))}`);
      const slot = firstSlot("story", "topic", SLOTS);
      const fr = fitFrame(slot ? K.imageAR(slot) : 1.6, 860, 470);
      const pw = h("div", "so-hp-pic", post);
      const hp = pic(slot, pw, "so-pic", fr.w, fr.h, { credit: true });
      const l1 = lines[0];
      const head = h("div", "so-hp-hl", post);
      const hs = l1 ? tokens(head, l1, "so-hw") : [];
      const acts = h("div", "so-hp-acts", post, `<span class="lk"><i>${RX.heart}</i>${esc(tr("Like"))}</span><span>${icon("comment")}${esc(tr("Comment"))}</span><span>${icon("share")}${esc(tr("Share"))}</span>`);
      const lk = acts.querySelector(".lk i");
      // the views counter
      const views = h("div", "so-hviews", el);
      const fact = (B.facts || [])[1] || { big: String(STATS.headlines || 0), small: tr("headlines") };
      h("div", "so-hv-k", views, `${EYE}<b>${esc(tr("Views"))}</b>`);
      const vbig = h("div", "so-hv-big", views, esc(fact.big));
      const l2 = lines[1];
      const vcap = l2 ? kLine(views, l2, "so-hv-cap") : null;
      // the promise
      const l3 = lines[2];
      const prom = h("div", "so-hprom", el);
      const outl = h("div", "so-hp-outl", prom);
      const srcs = uniq([LEAD.source, ...(storySec ? storySec.visual.related.map((r) => r.source) : []), ...(B.sources || [])]).slice(0, 10);
      const outEls = srcs.map((x) => mono(x, outl, "mono round"));
      const pr = l3 ? kLine(prom, l3, "so-hp-pr") : null;
      const flash = h("div", "so-flash", el);
      const lane1 = floatLane(el, { x: 1380, y: 120, w: 120, h: 760, n: 12, seed: "hk1", size: 46 });
      const lane2 = floatLane(el, { x: 420, y: 120, w: 120, h: 760, n: 12, seed: "hk2", size: 46 });
      return {
        el,
        schedule() {
          const t0 = blk.start;
          const t1 = blk.end;
          K.fit(head, { min: 30, max: 54, maxW: 860, maxH: 140 });
          K.fit(vbig, { min: 120, max: 260, maxW: 900, maxH: 280 });
          if (vcap) K.fit(vcap.el, { min: 30, max: 48, maxW: 900, maxH: 120 });
          if (pr) K.fit(pr.el, { min: 44, max: 84, maxW: 900, maxH: 330 });
          if (vcap) kPlay(vcap, KC);
          if (pr) kPlay(pr, { ...KC, dim: "rgba(255,255,255,0.22)" });
          loop(grid, [{ translate: "0 0" }, { translate: "-40px -40px" }], 0, 5, { ease: "linear" });
          anim(flash, [{ opacity: 0.95 }, { opacity: 0 }], t0, 0.45, { ease: "out" });
          cue(t0 + 0.02, "boom", 1);
          // toasts storm in: fast first, then steady
          const STEP = 108;
          toasts.forEach((tt, j) => {
            const t = j < 24 ? t0 + 0.08 + j * 0.13 : t0 + 3.3 + (j - 24) * 0.44;
            const slotI = j % 18;
            const sideR = slotI % 2;
            const row = Math.floor(slotI / 2);
            tt.style.left = (sideR ? 1480 : 40) + "px";
            tt.style.top = 40 + row * STEP + "px";
            anim(tt, [{ opacity: 0, translate: `${sideR ? 90 : -90}px 0`, scale: 0.8 }, { opacity: 1, translate: "0 0", scale: 1 }], t, 0.35, { ease: "spring" });
            if (toasts[j + 18]) {
              const t2 = j + 18 < 24 ? t0 + 0.08 + (j + 18) * 0.13 : t0 + 3.3 + (j + 18 - 24) * 0.44;
              anim(tt, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.9 }], t2 - 0.14, 0.12, { fill: "forwards" });
            }
            if (j % 3 === 0) cue(t, "blip", 0.35);
          });
          // the post punches in
          anim(post, [{ opacity: 0, scale: 1.6, filter: "blur(14px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], t0 + 0.05, 0.4, { ease: "out" });
          if (!hp.ph) kenBurns(hp, t0, 6);
          if (l1) wordPop(hs, l1, { from: 1.5 });
          const hb = l1 ? l1.end - 0.2 : t0 + 3;
          anim(lk, [{ scale: 1 }, { scale: 1.7 }, { scale: 1 }], hb, 0.45, { ease: "spring" });
          heartBurst(el, 700, 840, hb, { n: 26, rise: 620, spread: 700, size: 54 });
          cue(hb, "pop", 0.8);
          // the number
          const tN = l2 ? l2.start - 0.15 : t0 + 4.5;
          anim(post, [{ opacity: 1, scale: 1, rotate: "0deg" }, { opacity: 0, scale: 0.7, rotate: "-6deg" }], tN - 0.2, 0.3, { ease: "in", fill: "forwards" });
          anim(views, [{ opacity: 0, scale: 2.2, filter: "blur(16px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], tN, 0.35, { ease: "out" });
          K.countUp(vbig, fact.big, tN, 1.1);
          for (let j = 0; j < 8; j++) cue(tN + j * 0.12, "tick", 0.3);
          cue(tN, "boom", 1);
          anim(el, [{ translate: "0 0" }, { translate: "14px -8px" }, { translate: "-10px 6px" }, { translate: "0 0" }], tN + 0.25, 0.26, { ease: "linear" });
          react(tN + 0.3, "wow");
          heartBurst(el, 960, 760, tN + 0.4, { n: 18, rise: 560, spread: 800, kinds: ["wow", "fire", "heart", "star"] });
          // the promise
          const tP = l3 ? l3.start - 0.2 : t0 + 7.2;
          anim(views, [{ opacity: 1, scale: 1, translate: "0 0" }, { opacity: 0, scale: 0.6, translate: "0 -200px" }], tP - 0.1, 0.3, { ease: "in", fill: "forwards" });
          anim(prom, [{ opacity: 0 }, { opacity: 1 }], tP, 0.3);
          anim(outEls, [{ opacity: 0, scale: 0 }, { opacity: 1, scale: 1 }], tP + 0.05, 0.35, { stagger: 0.06, ease: "spring" });
          if (pr) wordPop(pr.spans.map((sp) => ((sp.style.display = "inline-block"), sp)), l3, { from: 1.4 });
          cue(tP, "boom", 0.8);
          if (l3) react(l3.end - 0.9, "fire");
          // exit into the app
          anim(el, [{ scale: 1, filter: "blur(0px)", opacity: 1 }, { scale: 1.3, filter: "blur(16px)", opacity: 0 }], t1 - 0.4, 0.45, { ease: "in", fill: "forwards" });
          cue(t1 - 0.9, "riser", 0.7);
          set(el, { visibility: "hidden" }, t1 + 0.1);
          void lane1;
          void lane2;
        },
      };
    }
  }

  /* =====================================================================================
   *  9:16 — reel feed
   * ===================================================================================== */
  async function vertical() {
    const bg = h("div", "so-bg dark", stage);
    [0, 1, 2].forEach((i) => h("div", "so-blob b" + i, bg));
    const camEl = h("div", "cam", stage);
    const progEl = h("div", "so-vp", camEl);
    const segs = SEC.map(() => h("i", "", h("div", "so-seg", progEl)));
    const lane = floatLane(camEl, { x: 948, y: 640, w: 120, h: 760, n: 12, seed: "vl", size: 48, period: 3.6 });
    const BEATW = 880;
    const beats = SEC.map((s, i) => {
      const d = h("div", "so-beat", camEl);
      d.style.setProperty("--c", s.color || K.ACCENT);
      const bs = backSlot(s);
      if (bs) image(bs, d, "so-vbg", { fit: "cover", credit: false });
      h("div", "so-vshade", d);
      const head = h("div", "so-bhead", d);
      h("div", "so-vav", head, icon(K.KIND_ICON[s.kind] || "news"));
      h("div", "so-vh-tx", head, `<b>${esc(s.label)}</b>${VER}<span>${esc(SUBJ_HANDLE)} · ${esc(tr("now"))}</span>`);
      const tLine = lineOf(s.title.id);
      const title = kLine(d, tLine, "so-btitle");
      const media = h("div", "so-bmedia", d);
      const M = buildMedia(s, media, BEATW, 600);
      const capBox = h("div", "so-bcap", d);
      const ls = s.lines.map((l) => ({ ...l, L: lineOf(l.id) })).filter((x) => x.L);
      const shown = [];
      ls.forEach((x) => {
        if (x.cue === "punch") {
          const st = h("div", "so-stamp", capBox);
          const inner = h("div", "so-stamp-in", st);
          shown.push({ x, kind: "punch", el: st, inner, spans: tokens(inner, x.L, "so-sw") });
        } else if (x.cue === "next") {
          const nx = h("div", "so-next v", capBox);
          const ns = SEC[i + 1];
          h("div", "so-next-h", nx, `<b>${esc(tr("Up next"))}</b>${ns ? `<span>${esc(ns.label)}</span>` : ""}${icon("right")}`);
          const L = kLine(nx, x.L, "so-next-tx");
          const bar = h("i", "", h("div", "so-next-bar", nx));
          shown.push({ x, kind: "next", el: nx, L, bar });
        } else if (x.cue === "impact" && M.items.impact) shown.push({ x, kind: "impact" });
        else
          chunks(x.L, 34).forEach((c) => {
            const L = kLine(capBox, c, "so-bln");
            shown.push({ x, kind: "line", el: L.el, L, c });
          });
      });
      const black = h("div", "so-black", d);
      return { s, d, head, title, media, M, capBox, shown, black };
    });

    // outro: the question as a comment, then the CTA
    const OU = T("outro");
    const vOut = h("div", "so-vout", camEl);
    const qLine = OU.lines.find((l) => l.id === "outro-0") || null;
    const qCard = h("div", "so-qcard v", vOut);
    h("div", "so-q-h", qCard, `<div class="so-q-av">${RX.wow}</div><b>${esc(CH_HANDLE)}</b>${VER}<span>${esc(tr("asks"))}</span>`);
    const qL = qLine ? kLine(qCard, qLine, "so-q-tx") : null;
    const rest = OU.lines.filter((l) => l !== qLine);
    const oCap = h("div", "so-bcap so-ocap", vOut);
    const oLines = rest.flatMap((ln) => chunks(ln, 34).map((c) => kLine(oCap, c, "so-bln")));
    const c = K.cta(stage, { x: 100, y: 760, w: 880 });
    floatLane(vOut, { x: 120, y: 700, w: 840, h: 560, n: 14, seed: "vo", size: 46, period: 3 });

    // host pod
    const pod = h("div", "so-vpod", stage);
    const podRing = h("div", "so-pod-ring v", pod);
    const ptx = h("div", "so-vpod-tx", pod, `<b>${esc(B.host)}</b>${VER}<span>${esc(CH_HANDLE)}</span>`);
    void ptx;
    podChips(pod);
    podBurst = { parent: stage, x: 170, y: 1460 };

    const hk = buildHookV();
    const cur = K.cursor(stage);
    const fade = h("div", "so-fade dark", stage);

    await K.ready();
    K.setRoot(camEl);
    afterReady.forEach((f) => f());
    beats.forEach((b) => {
      K.fit(b.title.el, { min: 44, max: 76, maxW: 880, maxH: 170 });
      b.shown.forEach((x) => {
        if (x.kind === "line") K.fit(x.L.el, { min: 48, max: 80, maxW: 880, maxH: 250 });
        if (x.kind === "punch") K.fit(x.inner, { min: 56, max: 130, maxW: 800, maxH: 240 });
        if (x.kind === "next") K.fit(x.L.el, { min: 30, max: 46, maxW: 820, maxH: 120 });
      });
      kPlay(b.title, KC);
      b.shown.forEach((x) => {
        if (x.kind === "line" || x.kind === "next") kPlay(x.L, KC);
      });
    });
    if (qL) {
      K.fit(qL.el, { min: 40, max: 64, maxW: 800, maxH: 300 });
      kPlay(qL, KL);
    }
    oLines.forEach((L) => {
      K.fit(L.el, { min: 40, max: 64, maxW: 880, maxH: 196 });
      kPlay(L, KC);
    });
    K.ctaBursts(c, stage);
    const podR = K.rectOf(podRing);

    /* ---------- schedule ---------- */
    set(fade, { opacity: 0 }, 0);
    bg.querySelectorAll(".so-blob").forEach((b, i) => loop(b, [{ translate: "0 0", scale: 1 }, { translate: `${[120, -90, 60][i]}px ${[160, 120, -170][i]}px`, scale: 1.2 }, { translate: "0 0", scale: 1 }], 0, 11 + i * 3));
    beats.forEach((b) => set(b.d, { opacity: 0, visibility: "hidden" }, 0));
    set(vOut, { opacity: 0, visibility: "hidden" }, 0);
    set(progEl, { opacity: 0 }, 0);
    set(pod, { opacity: 0 }, 0);
    set(lane, { opacity: 0 }, 0);
    hk.schedule();
    host.place(0, 0.001, podR.cx, podR.cy, 3.4);
    host.assemble(0.12);
    host.place(0.15, 0.55, podR.cx, podR.cy, 1, "spring");
    anim(pod, [{ opacity: 0, translate: "0 80px" }, { opacity: 1, translate: "0 0" }], 0.1, 0.4, { ease: "spring" });
    react(0.7, "wow");
    const HK = T("hook");
    anim(progEl, [{ opacity: 0 }, { opacity: 1 }], HK.end - 0.2, 0.3);
    anim(lane, [{ opacity: 0 }, { opacity: 1 }], 0.5, 0.4);

    beats.forEach((b, i) => {
      const blk = T(`sec-${i}`);
      const S = blk.start;
      const Ee = blk.end;
      const s = b.s;
      const nextStart = i < N - 1 ? T(`sec-${i + 1}`).start : OU.start;
      // swipe up like a reel feed
      set(b.d, { visibility: "visible" }, S - 0.25);
      anim(b.d, [{ opacity: 1, translate: "0 1920px" }, { opacity: 1, translate: "0 0" }], S - 0.25, 0.5, { ease: "out" });
      anim(b.d, [{ opacity: 1, translate: "0 0" }, { opacity: 1, translate: "0 -1920px" }], nextStart - 0.25, 0.5, { ease: "in", fill: "forwards" });
      set(b.d, { visibility: "hidden" }, nextStart + 0.3);
      cue(S - 0.25, "whoosh", 0.8);
      anim(segs[i], [{ scale: "0 1" }, { scale: "1 1" }], S, Ee - S, { ease: "linear" });
      wordPopTitle(b.title, S);
      const ENTR = [
        [{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1 }],
        [{ opacity: 0, translate: "-200px 0", rotate: "-6deg" }, { opacity: 1, translate: "0 0", rotate: "0deg" }],
        [{ opacity: 0, clipPath: "inset(0 0 100% 0)" }, { opacity: 1, clipPath: "inset(0 0 0% 0)" }],
        [{ opacity: 0, scale: 1.4, filter: "blur(14px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }],
      ];
      anim(b.media, ENTR[i % ENTR.length], S + 0.15, 0.55, { ease: i % 2 ? "spring" : "out" });
      anim(b.head, [{ opacity: 0, translate: "0 -20px" }, { opacity: 1, translate: "0 0" }], S, 0.35);
      host.morph(b.title.line.start - 0.1, K.KIND_SHAPE[s.kind] || "news").morph(Ee - 0.6, "owl");
      const fl = s.lines.map((l) => lineOf(l.id)).filter(Boolean);
      if (fl[0]) react(fl[0].start + 0.3, K.KIND_REACT[s.kind] || "wow");
      const closeT = nextStart - 0.25;
      b.shown.forEach((x, j) => {
        const nx = b.shown[j + 1];
        const startT = x.kind === "line" ? x.c.start : x.x.L.start;
        const nStart = nx ? (nx.kind === "line" ? nx.c.start : nx.x.L.start) : null;
        const tOut = nStart != null ? nStart - 0.3 : null;
        if (x.kind === "line") {
          anim(x.el, [{ opacity: 0, scale: 0.8, translate: "0 30px" }, { opacity: 1, scale: 1, translate: "0 0" }], startT - 0.15, 0.22, { ease: "spring" });
          if (tOut != null) anim(x.el, [{ opacity: 1 }, { opacity: 0 }], tOut, 0.12, { fill: "forwards" });
        } else if (x.kind === "punch") {
          const t = startT - 0.08;
          anim(x.el, [{ opacity: 0, scale: 2.4, rotate: "-14deg" }, { opacity: 1, scale: 1, rotate: "-4deg" }], t, 0.3, { ease: "out" });
          x.spans.forEach((sp, m) => anim(sp, [{ opacity: 0.25 }, { opacity: 1 }], x.x.L.tokens[m].s, 0.12));
          if (tOut != null) anim(x.el, [{ opacity: 1 }, { opacity: 0 }], tOut, 0.15, { fill: "forwards" });
          cue(t, "boom", 0.7);
          anim(b.media, [{ translate: "0 0" }, { translate: "12px -8px" }, { translate: "-10px 6px" }, { translate: "0 0" }], t + 0.2, 0.3, { ease: "linear" });
          K.burst(stage, 540, 1290, t + 0.12, { n: 24, dist: 300, sound: false });
          heartBurst(stage, 540, 1250, t + 0.15, { n: 12, rise: 600, spread: 700 });
          react(x.x.L.start + 0.1, s.kind === "numbers" ? "money" : s.kind === "trends" ? "fire" : "wow");
        } else if (x.kind === "next") {
          anim(x.el, [{ opacity: 0, translate: "200px 0" }, { opacity: 1, translate: "0 0" }], startT - 0.3, 0.4, { ease: "spring" });
          anim(x.bar, [{ scale: "0 1" }, { scale: "1 1" }], startT, Math.max(0.5, closeT - startT), { ease: "linear" });
          if (tOut != null) anim(x.el, [{ opacity: 1 }, { opacity: 0 }], tOut, 0.15, { fill: "forwards" });
        }
      });
      if (s.kind === "twist" && b.M.items.twist) {
        const tx = s.lines.find((l) => l.cue === "twist");
        const TL = tx && lineOf(tx.id);
        if (TL) {
          anim(b.black, [{ opacity: 0 }, { opacity: 0.94 }], TL.start - 0.9, 0.2);
          anim(b.black, [{ opacity: 0.94 }, { opacity: 0 }], TL.start - 0.06, 0.12, { fill: "forwards" });
          const fl2 = h("div", "so-flash", b.d);
          anim(fl2, [{ opacity: 0 }, { opacity: 0.9 }, { opacity: 0 }], TL.start - 0.06, 0.5, { fill: "forwards" });
          anim(b.media, [{ translate: "0 0" }, { translate: "16px -10px" }, { translate: "-14px 8px" }, { translate: "0 0" }], TL.start + 0.05, 0.35, { ease: "linear" });
          K.burst(stage, 540, 840, TL.start + 0.1, { n: 44, dist: 460, size: 18 });
          heartBurst(stage, 540, 1000, TL.start + 0.2, { n: 16, kinds: ["fire", "wow", "star", "heart"], rise: 640, spread: 800 });
          react(TL.start + 0.15, "wow");
          cue(TL.start - 0.9, "riser", 0.4);
        }
      }
      playItems(s, b.M.items, S + 0.6, closeT);
      if (fl[1]) heartBurst(stage, 1000, 1380, fl[1].start, { n: 8, rise: 500, spread: 80 });
    });

    /* ---------- outro ---------- */
    const o0 = OU.start;
    set(vOut, { visibility: "visible" }, o0 - 0.25);
    anim(vOut, [{ opacity: 0, translate: "0 1920px" }, { opacity: 1, translate: "0 0" }], o0 - 0.25, 0.5, { ease: "out" });
    anim(segs.map((x) => x.parentElement), [{ opacity: 1 }, { opacity: 0.35 }], o0, 0.3, { fill: "forwards" });
    anim(qCard, [{ opacity: 0, scale: 0.7, translate: "0 60px" }, { opacity: 1, scale: 1, translate: "0 0" }], o0 + 0.1, 0.5, { ease: "spring" });
    if (qLine) react(qLine.start + 0.3, "hmm");
    oLines.forEach((L, j) => {
      const nx = oLines[j + 1];
      anim(L.el, [{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }], L.line.start - 0.15, 0.22, { ease: "spring" });
      if (nx) anim(L.el, [{ opacity: 1 }, { opacity: 0 }], nx.line.start - 0.3, 0.12, { fill: "forwards" });
    });
    cur.to(0, 0.01, 900, 2100).show(o0 + 0.6);
    Object.values(c.btns).forEach((b) => {
      const r = K.rectOf(b.el);
      cur.to(b.t - 0.6, 0.5, r.x + r.w * 0.5, r.y + r.h * 0.55).click(b.t - 0.02);
      heartBurst(stage, r.x + r.w / 2, r.y, b.t + 0.1, { n: 8, rise: 360, spread: 260 });
    });
    const subB = c.btns.subscribe;
    if (subB) {
      react(subB.t + 0.2, "love");
      host.morph(subB.t + 0.8, "heart").morph(subB.t + 2.0, "owl");
    } else react(o0 + 2, "yay");
    cur.hide(total - 1.0);
    anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.7, 0.7, { ease: "linear", fill: "forwards" });

    function wordPopTitle(L, S) {
      anim(L.el, [{ opacity: 0 }, { opacity: 1 }], S, 0.2);
      L.spans.forEach((sp, j) => {
        const tk = L.line.tokens[j];
        anim(sp, [{ opacity: 0.1, translate: "0 40px", scale: 1.4 }, { opacity: 1, translate: "0 0", scale: 1 }], Math.min(tk.s - 0.08, S + 0.1 + j * 0.05), 0.28, { ease: "spring" });
      });
    }

    function buildHookV() {
      const el = h("div", "so-hook v", stage);
      h("div", "so-hk-glow", el);
      const grid = h("div", "so-hk-grid", el);
      const blk = T("hook");
      const lines = blk.lines;
      const tw = h("div", "so-vtoasts", el);
      const toasts = [];
      for (let j = 0; j < 14; j++) {
        const d = FEED[j % FEED.length];
        const tt = h("div", "so-htoast v", tw);
        h("i", "so-ht-ic", tt, RX[["heart", "wow", "fire", "thumb", "laugh"][j % 5]]);
        mono(d.source, tt, "mono round");
        h("div", "so-ht-tx", tt, `<b>${esc(d.source)}</b><span>${esc(d.title)}</span>`);
        toasts.push(tt);
      }
      const slot = firstSlot("story", "topic", SLOTS);
      const fr = fitFrame(slot ? K.imageAR(slot) : 1.6, 880, 560);
      const pw = h("div", "so-vh-pic", el);
      pw.style.cssText = `left:${540 - fr.w / 2}px;top:${560 + (560 - fr.h) / 2}px;width:${fr.w}px;height:${fr.h}px`;
      const hp = pic(slot, pw, "so-pic", fr.w, fr.h, { credit: true });
      const l1 = lines[0];
      const head = h("div", "so-vh-hl", el);
      const hs = l1 ? tokens(head, l1, "so-hw") : [];
      const views = h("div", "so-hviews v", el);
      const fact = (B.facts || [])[1] || { big: String(STATS.headlines || 0), small: tr("headlines") };
      h("div", "so-hv-k", views, `${EYE}<b>${esc(tr("Views"))}</b>`);
      const vbig = h("div", "so-hv-big", views, esc(fact.big));
      const l2 = lines[1];
      const vcap = l2 ? kLine(views, l2, "so-hv-cap") : null;
      const l3 = lines[2];
      const prom = h("div", "so-hprom v", el);
      const pr = l3 ? kLine(prom, l3, "so-hp-pr") : null;
      const flash = h("div", "so-flash", el);
      return {
        schedule() {
          const t0 = blk.start;
          const t1 = blk.end;
          K.fit(head, { min: 44, max: 72, maxW: 880, maxH: 250 });
          K.fit(vbig, { min: 140, max: 300, maxW: 880, maxH: 320 });
          if (vcap) K.fit(vcap.el, { min: 44, max: 68, maxW: 880, maxH: 220 });
          if (pr) K.fit(pr.el, { min: 60, max: 110, maxW: 880, maxH: 520 });
          if (vcap) kPlay(vcap, KC);
          if (pr) kPlay(pr, { ...KC, dim: "rgba(255,255,255,0.22)" });
          loop(grid, [{ translate: "0 0" }, { translate: "-40px -40px" }], 0, 5, { ease: "linear" });
          anim(flash, [{ opacity: 0.95 }, { opacity: 0 }], t0, 0.4);
          cue(t0 + 0.02, "boom", 1);
          const STEP = 112;
          toasts.forEach((tt, j) => {
            const t = t0 + 0.05 + j * (j < 8 ? 0.16 : 0.5);
            const later = toasts.slice(j + 1).map((_, m) => t0 + 0.05 + (j + 1 + m) * (j + 1 + m < 8 ? 0.16 : 0.5));
            anim(tt, [{ opacity: 0, translate: "0 -40px", scale: 0.85 }, { opacity: 1, translate: "0 0", scale: 1 }], t, 0.3, { ease: "spring" });
            later.slice(0, 3).forEach((t2, m) => anim(tt, [{ translate: `0 ${(m + 1) * STEP}px` }], t2, 0.3, { ease: "out", fill: "forwards" }));
            if (later[2] != null) anim(tt, [{ opacity: 0 }], later[2], 0.2, { fill: "forwards" });
            if (j % 2 === 0) cue(t, "blip", 0.35);
          });
          anim(pw, [{ opacity: 0, scale: 1.6, filter: "blur(14px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], t0 + 0.05, 0.4, { ease: "out" });
          if (!hp.ph) kenBurns(hp, t0, 6);
          if (l1) wordPop(hs, l1, { from: 1.5 });
          heartBurst(el, 540, 1140, (l1 ? l1.end : 3) - 0.3, { n: 24, rise: 700, spread: 900, size: 60 });
          const tN = l2 ? l2.start - 0.15 : t0 + 4;
          anim([pw, head], [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.7 }], tN - 0.2, 0.25, { ease: "in", fill: "forwards" });
          anim(tw, [{ opacity: 1 }, { opacity: 0.0 }], tN - 0.2, 0.25, { fill: "forwards" });
          anim(views, [{ opacity: 0, scale: 2.2, filter: "blur(16px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], tN, 0.35, { ease: "out" });
          K.countUp(vbig, fact.big, tN, 1.0);
          cue(tN, "boom", 1);
          anim(el, [{ translate: "0 0" }, { translate: "14px -8px" }, { translate: "-10px 6px" }, { translate: "0 0" }], tN + 0.25, 0.26, { ease: "linear" });
          react(tN + 0.3, "wow");
          const tP = l3 ? l3.start - 0.2 : t0 + 6.4;
          anim(views, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.6 }], tP - 0.1, 0.25, { ease: "in", fill: "forwards" });
          anim(prom, [{ opacity: 0 }, { opacity: 1 }], tP, 0.2);
          if (pr) wordPop(pr.spans.map((sp) => ((sp.style.display = "inline-block"), sp)), l3, { from: 1.4 });
          cue(tP, "boom", 0.8);
          anim(el, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.2 }], t1 - 0.3, 0.3, { ease: "in", fill: "forwards" });
          set(el, { visibility: "hidden" }, t1 + 0.05);
        },
      };
    }
  }
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
