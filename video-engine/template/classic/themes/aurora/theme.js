/* Aurora template: frosted glass over a drifting aurora — glass-orb host, command bar, radial scan, tilted glass cards that flip open. */
(async function () {
  const { anim, set, loop, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, LINES, total, IMG, h, esc, icon, mono, soft, tr, tokens, streamWords, image, kenBurns } = K;

  const mix = (a, b, p) => {
    const x = parseInt(a.slice(1), 16);
    const y = parseInt(b.slice(1), 16);
    return "#" + [16, 8, 0].map((s) => Math.round(((x >> s) & 255) * (1 - p) + ((y >> s) & 255) * p).toString(16).padStart(2, "0")).join("");
  };
  const light = (c, p = 0.42) => mix(c, "#ffffff", p);
  const pad2 = (v) => String(v).padStart(2, "0");
  const A = K.ACCENT;
  const VIO = "#8b5cf6";
  const CYA = "#22d3ee";
  const AL = light(A, 0.38);
  document.documentElement.style.setProperty("--al", AL);
  const n = B.sections.length;
  const stage = K.$("#stage");
  /* ================= my5-v3 beats: punch stamps, Up-next cards, impact callouts, twist reveal, comment card ================= */
  const PRE = "au";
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

  /* ---------- aurora sky (outside the camera; follows it with parallax) ---------- */
  const sky = h("div", "au-sky", stage);
  const curtain = h("div", "au-curtain", sky);
  const BLOBS = [
    [A, 1250, -120, -260, 0.62, [260, 140], 1.22, 19],
    [VIO, 1350, 980, -200, 0.7, [-240, 160], 1.18, 23],
    [CYA, 1150, -220, 560, 0.42, [220, -120], 1.25, 17],
    [mix(A, VIO, 0.5), 1050, 1180, 600, 0.55, [-200, -150], 1.2, 21],
    [CYA, 760, 760, 260, 0.22, [160, 120], 1.3, 15],
  ];
  const blobEls = BLOBS.map(([c, s, x, y, o, d, sc, per]) => {
    const b = h("div", "au-blob", sky);
    b.style.cssText = `width:${s}px;height:${s}px;left:${x}px;top:${y}px;opacity:${o};background:radial-gradient(circle, ${soft(c, 0.95)} 0%, ${soft(c, 0.45)} 32%, ${soft(c, 0)} 68%)`;
    return { b, d, sc, per };
  });
  const dust = h("div", "au-dust", stage);
  const rr = rand(7);
  const motes = Array.from({ length: 44 }, () => {
    const m = h("i", "", dust);
    const s = 4 + rr() * 9;
    m.style.cssText = `left:${(rr() * 2100).toFixed(0)}px;top:${(rr() * 1260).toFixed(0)}px;width:${s.toFixed(1)}px;height:${s.toFixed(1)}px`;
    return { m, dx: (rr() - 0.5) * 120, dy: -40 - rr() * 140, per: 9 + rr() * 10, ph: rr(), o: 0.25 + rr() * 0.55 };
  });
  h("div", "au-vign", stage);
  const camEl = h("div", "cam", stage);

  /* ---------- small helpers ---------- */
  function sheen(parent) {
    const w = h("div", "sheen-w", parent);
    return h("i", "sheen", w);
  }
  function sweep(sh, t, dur = 1.1) {
    anim(sh, [{ translate: "-130% 0" }, { translate: "280% 0" }], t, dur, { ease: "inOut" });
  }
  function row(parent, cls, html) {
    const r = h("div", "au-row " + cls, parent);
    const inner = h("div", "glass-chip", r, html);
    return { r, inner };
  }

  /* ---------- boot ---------- */
  const bootEl = h("div", "au-boot", camEl);
  const bName = h("div", "au-bname", bootEl);
  const bChars = K.letters(bName, B.channel);
  const streak = h("div", "au-streak", bootEl);
  const bSub = row(bootEl, "au-bsub", `<i class="dot"></i>${esc(B.date)}`);

  /* ---------- host orb ---------- */
  const host = K.mascot(camEl, {
    size: 200,
    colors: {
      B: ["#a78bfa", "#b69cfc"],
      L: ["#ede9fe", "#ddd6fe"],
      W: ["#fef3c7", "#fde68a"],
      P: ["#1e1b4b", "#1e1b4b"],
      A: ["#fbbf24", "#f59e0b"],
      X: ["#f5f3ff", "#ddd6fe"],
      H: ["#67e8f9", "#a5f3fc"],
      K: ["#312e81", "#3730a3"],
    },
  });
  const orbGlow = h("div", "orb-glow", null);
  host.el.insertBefore(orbGlow, host.el.firstChild);
  const orbit = h("div", "au-orbit", host.el);
  const orbDots = Array.from({ length: 14 }, (_, k) => ({
    d: h("i", "", orbit),
    a0: (k / 14) * Math.PI * 2 * 3.1,
    ring: k % 2,
    w: k % 2 ? -0.55 : 0.75,
  }));
  const introTag = row(camEl, "au-itag", `<i class="dot"></i><b>${esc(B.host)}</b><span>· ${esc(tr("Your daily brief"))}</span>`);

  /* ---------- workspace: glass command bar ---------- */
  const wsEl = h("div", "au-ws", camEl);
  const greet = h("div", "au-greet", wsEl);
  const greetW = streamWords(greet, tr("Today's brief"));
  const greetSub = h("div", "au-gsub", wsEl, esc(tr("What's moving {x} right now?").replace("{x}", B.topic)));
  const bar = h("div", "au-bar glass blur", wsEl);
  const barGlow = h("div", "bar-glow", bar);
  const barSlot = h("div", "bar-slot", bar);
  const ph = h("div", "bar-ph", bar, esc(tr("Type a company, a market or a theme…")));
  const typed = h("div", "bar-typed", bar);
  const typedText = h("span", "", typed);
  const caret = h("span", "caret", typed);
  const go = h("div", "bar-go", bar, `${esc(tr("Build brief"))} <span class="k">↵</span>`);
  const barSh = sheen(bar);
  const chipRow = h("div", "au-row au-chips", wsEl);
  const kindChips = [
    [tr("News"), "#60a5fa"],
    [tr("Trends"), "#2dd4bf"],
    [tr("Market"), "#fbbf24"],
  ].map(([t, c]) => h("span", "glass-chip chip-g", chipRow, `<i style="background:${c};box-shadow:0 0 10px ${c}"></i>${esc(t)}`));
  const attach = IMG.topic ? image("topic", chipRow, "attach", { credit: false }) : null;
  const sugRow = h("div", "au-row au-sugg", wsEl, `<span class="lab">${esc(tr("People also search"))}</span>`);
  const sugChips = B.suggestions.slice(0, 3).map((s) => h("span", "glass-chip chip-g", sugRow, `${icon("search")}${esc(s)}`));

  /* ---------- prep: radial scan ---------- */
  const prepEl = h("div", "au-prep", camEl);
  const pHead = row(prepEl, "p-head", `<i class="dot"></i><b>${esc(tr("Building your brief"))}</b><span>· ${esc(B.topic)}</span>`);
  const radar = h("div", "au-radar", prepEl);
  const PRC = 2 * Math.PI * 112;
  let tks = "";
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const r2 = i % 10 === 0 ? 300 : 292;
    tks += `<line x1="${300 + Math.cos(a) * 284}" y1="${300 + Math.sin(a) * 284}" x2="${300 + Math.cos(a) * r2}" y2="${300 + Math.sin(a) * r2}" stroke="rgba(255,255,255,${i % 10 === 0 ? 0.45 : 0.18})" stroke-width="1.5" stroke-linecap="round"/>`;
  }
  radar.innerHTML = `<svg viewBox="0 0 600 600"><g class="tkr" style="transform-origin:300px 300px">${tks}</g>
    <circle cx="300" cy="300" r="270" fill="rgba(255,255,255,0.025)" stroke="rgba(255,255,255,0.16)" stroke-width="1.5"/>
    <circle cx="300" cy="300" r="205" fill="none" stroke="rgba(255,255,255,0.11)" stroke-width="1.5" stroke-dasharray="3 7"/>
    <circle cx="300" cy="300" r="160" fill="none" stroke="rgba(255,255,255,0.09)" stroke-width="1.5"/>
    <path d="M300 30V570M30 300H570" stroke="rgba(255,255,255,0.06)" stroke-width="1.5"/>
    <circle cx="300" cy="300" r="112" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="6"/>
    <circle class="parc" cx="300" cy="300" r="112" fill="none" stroke="var(--al)" stroke-width="6" stroke-linecap="round" stroke-dasharray="${PRC}" stroke-dashoffset="${PRC}" transform="rotate(-90 300 300)"/></svg>`;
  const sweepEl = h("div", "sweep", radar);
  const pulses = [0, 1, 2].map(() => h("div", "pulse", radar));
  const br = rand(21);
  const blips = Array.from({ length: 26 }, () => {
    const b = h("i", "blip", radar);
    const a = br() * Math.PI * 2;
    const r = 130 + br() * 130;
    b.style.left = `${300 + Math.cos(a) * r}px`;
    b.style.top = `${300 + Math.sin(a) * r}px`;
    return b;
  });
  const pct = h("div", "au-pct", prepEl, `<span class="pv">0</span><small>%</small>`);
  const pv = K.$(".pv", pct);
  const pLab = h("div", "au-plab", prepEl);
  const srcChips = B.sources.slice(0, 10).map((s) => {
    const c = h("div", "au-src glass-chip", prepEl);
    mono(s, c);
    h("span", "", c, esc(s));
    return { el: c };
  });

  /* ---------- board: floating glass cards ---------- */
  const boardEl = h("div", "au-board", camEl);
  const bKick = h("div", "b-kick", boardEl, `${esc(tr("Daily brief"))} · ${esc(B.dateShort)}`);
  const bTitle = h("div", "b-title", boardEl);
  const bTitleW = streamWords(bTitle, `${B.topic}, ${tr("today")}`);
  const bStat = h("div", "b-stat", boardEl);
  const bAvs = h("div", "avs", bStat);
  B.sources.slice(0, 5).forEach((s) => mono(s, bAvs, "mono round"));
  h("div", "pill2 glass-chip", bStat, `<i></i>${esc(tr("Ready"))} · ${n} ${esc(tr("sections"))}`);
  const deck = h("div", "au-deck", boardEl);
  const GW = 1746;
  const GAP = 28;
  const CW = (GW - GAP * (n - 1)) / n;
  const CH = 600;
  const cards = B.sections.map((s, i) => {
    const x = i * (CW + GAP);
    const slot = h("div", "c-slot", deck);
    slot.style.cssText = `left:${x}px;top:0;width:${CW}px;height:${CH}px;perspective-origin:${(GW / 2 - x).toFixed(0)}px 300px`;
    const k = i - (n - 1) / 2;
    const tilt = -k * (n >= 5 ? 7 : 8);
    const c = h("div", "card", slot);
    const cl = light(s.color, 0.45);
    c.style.setProperty("--cl", cl);
    const head = h("div", "c-head", c);
    head.style.background = `linear-gradient(135deg, ${soft(s.color, 0.95)}, ${soft(VIO, 0.75)} 62%, ${soft(CYA, 0.55)})`;
    const sl = V3SLOTS[i];
    const img = sl ? image(sl, head, "c-img", { credit: false }) : null;
    if (!img) h("div", "c-art", head, icon(K.KIND_ICON[s.kind]));
    h("div", "c-shade", head);
    h("div", "c-num", head, pad2(i + 1));
    const done = h("div", "c-done", head, `${icon("check")}${esc(tr("Covered"))}`);
    const lab = h("div", "c-lab", c, `${icon(K.KIND_ICON[s.kind])}<span>${esc(s.label)}</span>`);
    const ttl = h("div", "c-ttl", c, esc(s.summary));
    const mini = h("div", "c-mini", c);
    buildMini(s, mini, CW - 52, cl);
    const foot = h("div", "c-foot", c, esc(s.meta));
    const hl = h("div", "c-hl", c);
    const sh = sheen(c);
    return { s, slot, c, tilt, img, done, lab, ttl, mini, foot, hl, sh, cl };
  });
  function buildMini(s, el, w, cl) {
    const v = s.visual;
    if (s.kind === "story") {
      el.classList.add("m-row");
      const av = h("div", "avs", el);
      [v.lead.source, ...v.related.map((r) => r.source)].slice(0, 4).forEach((src) => mono(src, av, "mono round"));
      h("div", "mini-t", el, `${v.outlets} ${esc(tr("outlets"))}`);
    } else if (s.kind === "trends") {
      const max = Math.max(1, ...v.themes.map((t) => t.count));
      v.themes.slice(0, 3).forEach((t) => {
        const r = h("div", "m-line", el);
        h("span", "m-term", r, esc(t.term));
        const tr2 = h("div", "mb", r);
        h("i", "", tr2).style.width = `${(t.count / max) * 100}%`;
        h("span", "m-n", r, String(t.count));
      });
    } else if (s.kind === "market") {
      const up = v.changePct >= 0;
      h("div", `pill ${up ? "up" : "down"} m-pill`, el, `${icon(up ? "up" : "down")}${K.fmtPct(v.changePct)}`);
      const pts = v.series.length > 1 ? v.series : [v.prevClose, v.price];
      const H = 76;
      const mn = Math.min(...pts);
      const mx = Math.max(...pts);
      const d = pts.map((p, k) => `${k ? "L" : "M"}${((k / (pts.length - 1)) * w).toFixed(1)},${(H - ((p - mn) / (mx - mn || 1)) * H).toFixed(1)}`).join("");
      const col = up ? "#4ade80" : "#fb7185";
      el.insertAdjacentHTML("beforeend", `<svg class="m-spark" width="${w}" height="${H + 6}" viewBox="0 -3 ${w} ${H + 6}" style="overflow:visible"><path class="mline" d="${d}" fill="none" stroke="${col}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" style="filter:drop-shadow(0 0 6px ${col})"/></svg>`);
    } else if (s.kind === "drivers") {
      v.drivers.slice(0, 3).forEach((dv) => {
        const tone = dv.tone === "pressure" ? "down" : dv.tone === "support" ? "up" : "flat";
        const r = h("div", "m-line", el);
        h("div", `m-tone ${tone}`, r, icon(tone));
        h("span", "m-term wide", r, esc(dv.category));
      });
    } else if (s.kind === "watch") {
      v.items.slice(0, 3).forEach((it, k) => {
        const r = h("div", "m-line", el);
        h("div", "m-box", r, String(k + 1));
        h("span", "m-term wide", r, esc(it.title));
      });
    } else if (s.kind === "profile") {
      (v.facts || []).slice(0, 3).forEach((f) => {
        const r = h("div", "m-line", el);
        h("div", "m-box", r, icon("check"));
        h("span", "m-term wide", r, esc(f.value));
      });
    } else if (s.kind === "people") {
      el.classList.add("m-row");
      const av = h("div", "avs m-faces", el);
      (v.people || []).slice(0, 4).forEach((pp) => {
        if (pp.slot && IMG[pp.slot]) image(pp.slot, av, "m-face", { credit: false });
        else mono(pp.name, av, "mono round");
      });
      h("div", "mini-t", el, `${(v.people || []).length}`);
    } else if (s.kind === "numbers") {
      (v.stats || []).slice(0, 2).forEach((st) => h("div", `m-big ${st.tone || "flat"}`, el, esc(st.big)));
    } else if (s.kind === "gallery") {
      el.classList.add("m-row");
      (v.items || []).slice(0, 3).forEach((it) => (it.slot && IMG[it.slot] ? image(it.slot, el, "m-thumb", { credit: false }) : null));
    } else if (s.kind === "twist") {
      h("div", "m-big m-q", el, "?");
    }
    void cl;
  }

  /* ---------- section panels (flip open from the cards) ---------- */
  const dstage = h("div", "au-dstage", camEl);
  const details = B.sections.map((s, i) => {
    const d = h("div", "detail", dstage);
    const cl = light(s.color, 0.42);
    d.style.setProperty("--c", cl);
    d.style.setProperty("--cs", soft(s.color, 0.24));
    d.style.setProperty("--mark", soft(cl, 0.26));
    const wash = h("div", "wash", d);
    wash.style.background = `radial-gradient(circle, ${soft(s.color, 0.42)}, ${soft(s.color, 0)} 66%)`;
    const wash2 = h("div", "wash2", d);
    const inner = h("div", "d-in", d);
    const label = h("div", "d-label", inner, `${icon(K.KIND_ICON[s.kind])}${esc(s.label)}`);
    const count = h("div", "d-count", inner, `${pad2(i + 1)} / ${pad2(n)}`);
    const close = h("div", "d-close", inner, icon("x"));
    const tx = K.sectionText(inner, s);
    const bt = v3Beats(tx);
    const vis = h("div", "d-vis", inner);
    const trendImg = s.kind === "trends" && IMG.trends ? image("trends", vis, "trend-img") : null;
    const items = K.buildVisual(s, vis, { chartW: 570, chartH: 160 });
    v3Shape(s, vis, items, 620);
    const progEl = h("div", "d-prog", d);
    const progFill = h("i", "", progEl);
    const sh = sheen(d);
    bt.punch.forEach((p) => v3Stamp(d, p));
    return { s, d, cl, wash, wash2, inner, label, count, close, tx, bt, vis, trendImg, items, progFill, sh };
  });

  /* ---------- recap ---------- */
  const recEl = h("div", "au-recap", camEl);
  const rKick = h("div", "r-kick", recEl, esc(tr("Before you go")));
  const rTitle = h("div", "r-title", recEl);
  const rTitleW = streamWords(rTitle, `${B.takeaways.length} ${tr("things to remember")}`);
  const RH = 200;
  const RG = 24;
  const tkRows = B.takeaways.map((l, k) => {
    const r = h("div", "tk glass", recEl);
    r.style.top = `${250 + k * (RH + RG)}px`;
    r.style.height = RH + "px";
    const glow = h("div", "tk-glow", r);
    const num = h("div", "tk-n", r, String(k + 1));
    const tx = h("div", "tk-tx", r);
    const line = LINES[l.id];
    const spans = tokens(tx, line);
    const mk = h("div", "mark", tx);
    const sh = sheen(r);
    return { r, glow, num, tx, line, spans, mk, sh };
  });

  /* ---------- outro ---------- */
  const outEl = h("div", "au-out", camEl);
  const subWrap = h("div", "au-sub", outEl);
  const subGlow = h("div", "glowb", subWrap);
  const subBtn = h("div", "btn", subWrap, `${icon("bell")}${esc(tr("Subscribe"))}`);
  const subOn = h("div", "btn on", subWrap, `${icon("check")}${esc(tr("Subscribed"))}`);
  const subSh = sheen(subBtn);
  const endl = h("div", "au-endl", outEl, `${esc(tr("New brief every weekday"))} · ${esc(B.channel)}`);
  const ouL0 = T("outro").lines[0];
  const cmt = T("outro").lines.length > 2 && v3IsQuestion(ouL0) ? v3Comment(camEl, ouL0) : null;

  const cur = K.cursor(camEl, { fill: "#ffffff", stroke: "#2e1065" });
  const cap = h("div", "au-cap glass blur", stage);
  const capIn = h("div", "cap-in", cap);
  const capSh = sheen(cap);
  const fade = h("div", "au-fade", stage);
  K.coldOpen(stage);

  /* ================= measure ================= */
  await K.ready();
  K.setRoot(camEl);
  const bnR = K.rectOf(bName);
  const charX = bChars.map((c) => K.rectOf(c).cx);
  const slotR = K.rectOf(barSlot);
  typedText.textContent = B.prompt;
  K.fit(typed, { min: 22, max: 40, maxH: 124 });
  typedText.textContent = "";
  K.fit(ph, { min: 20, max: 36, maxH: 124 });
  const goR = K.rectOf(go);
  srcChips.forEach((c) => ((c.w = c.el.offsetWidth), (c.h = c.el.offsetHeight)));
  cards.forEach((c) => {
    c.c.style.rotate = `y ${c.tilt}deg`;
    const th = CH - 62 - c.mini.offsetHeight - 22 - 238;
    c.ttl.style.height = th + "px";
    K.fit(c.ttl, { min: 19, max: n >= 5 ? 38 : 42, maxH: th });
  });
  cards.forEach((c) => (c.rect = K.rectOf(c.c)));
  const bTitleR = K.rectOf(bTitle);
  details.forEach((dt) => {
    K.fit(dt.tx.title, { min: 34, max: 62, maxH: 196 });
    dt.tx.body.style.top = dt.tx.title.offsetTop + dt.tx.title.offsetHeight + 30 + "px";
    const bottom = () => dt.tx.body.offsetTop + dt.tx.body.offsetHeight;
    let fs = 30;
    dt.tx.body.style.fontSize = fs + "px";
    while (bottom() > 926 && fs > 20) dt.tx.body.style.fontSize = --fs + "px";
    while (fs < (dt.tx.paras.length <= 2 ? 46 : 38)) {
      dt.tx.body.style.fontSize = fs + 1 + "px";
      if (bottom() > 880) {
        dt.tx.body.style.fontSize = fs + "px";
        break;
      }
      fs++;
    }
    // a short section: centre the reading block in the space below the label
    const slack = 900 - bottom();
    if (slack > 80) {
      const dy = Math.round(Math.min(slack / 2, 140));
      dt.tx.title.style.top = dt.tx.title.offsetTop + dy + "px";
      dt.tx.body.style.top = dt.tx.body.offsetTop + dy + "px";
    }
    for (const key of ["volume", "income", "range", "why"]) {
      if (dt.vis.scrollHeight <= 816) break;
      const it = dt.items[key];
      if (it) (it.el.remove(), delete dt.items[key]);
    }
    if (dt.vis.scrollHeight > 816 && dt.trendImg) (dt.trendImg.el.remove(), (dt.trendImg = null));
    if (dt.vis.scrollHeight > 816) K.fitBox(dt.vis, 816);
    const used = [...dt.vis.children].reduce((a, ch) => a + ch.offsetHeight + 16, -16);
    if (used < 690) dt.vis.style.justifyContent = "center";
    [...dt.vis.children].forEach((ch) => (ch.querySelector(":scope > .sheen-w") ? null : (ch._sh = sheen(ch))));
    v3Fit(dt.items);
    dt.bt.punch.forEach((p) => K.fit(p.stamp.stk, { min: 50, max: 140, maxW: 1100, maxH: 400 }));
    K.measureText(dt.tx);
    dt.rect = K.rectOf(dt.d);
    dt.closeRect = K.rectOf(dt.close);
    dt.labelRect = K.rectOf(dt.label);
    Object.values(dt.items).forEach((it) => (it.rect = K.rectOf(it.el)));
  });
  tkRows.forEach((r) => {
    K.fit(r.tx, { min: 24, max: 46, maxH: RH - 44 });
    r.tx.style.top = Math.round((RH - r.tx.offsetHeight) / 2) + "px";
    r.boxes = K.wordBoxes(r.spans);
  });
  const rTitleR = K.rectOf(rTitle);
  const subR = K.rectOf(subWrap);
  if (cmt) K.fit(cmt.tx, { min: 22, max: 32, maxH: 124 });
  const cmtLike = cmt ? K.rectOf(cmt.like) : null;

  /* ================= schedule ================= */
  const cam = K.camera(camEl);
  hook((t) => {
    const st = cam.at(t);
    sky.style.transform = `translate(${(st.x * 0.07).toFixed(2)}px, ${(st.y * 0.07).toFixed(2)}px) scale(${(1 + (st.s - 1) * 0.18).toFixed(4)})`;
    dust.style.transform = `translate(${(st.x * 0.3).toFixed(2)}px, ${(st.y * 0.3).toFixed(2)}px) scale(${(1 + (st.s - 1) * 0.5).toFixed(4)})`;
  });
  blobEls.forEach(({ b, d, sc, per }, k) =>
    loop(b, [{ translate: "0 0", scale: 1 }, { translate: `${d[0]}px ${d[1]}px`, scale: sc }, { translate: "0 0", scale: 1 }], -k * 3.7, per)
  );
  loop(curtain, [{ translate: "-260px 0", scale: "1 1" }, { translate: "220px 40px", scale: "1.1 1.25" }, { translate: "-260px 0", scale: "1 1" }], 0, 26);
  motes.forEach((m) => {
    loop(m.m, [{ translate: "0 0", opacity: 0 }, { opacity: m.o, offset: 0.25 }, { opacity: m.o, offset: 0.75 }, { translate: `${m.dx.toFixed(0)}px ${m.dy.toFixed(0)}px`, opacity: 0 }], -m.ph * m.per, m.per, { ease: "linear" });
  });
  set(fade, { opacity: 0 }, 0);
  [wsEl, prepEl, boardEl, recEl, outEl, ...details.map((d) => d.d)].forEach((v) => set(v, { opacity: 0, visibility: "hidden" }, 0));
  set(cap, { opacity: 0 }, 0);
  set(introTag.r, { opacity: 0 }, 0);
  set(orbit, { opacity: 0 }, 0);
  set(orbGlow, { opacity: 0 }, 0);
  const show = (v, t, d = 0.4) => (set(v, { visibility: "visible" }, t), anim(v, [{ opacity: 0 }, { opacity: 1 }], t, d));
  const capIn2 = (blk, next) => K.captions(capIn, blk, next ? next.lines[0].start - 0.3 : null);

  // orbiting particles around the orb (pure function of time)
  hook((t) => {
    orbDots.forEach((o) => {
      const a = o.a0 + t * o.w;
      const R = o.ring ? 150 : 128;
      const tilt = o.ring ? -0.42 : 0.3;
      const x0 = Math.cos(a) * R;
      const y0 = Math.sin(a) * R * 0.3;
      const x = x0 * Math.cos(tilt) - y0 * Math.sin(tilt);
      const y = x0 * Math.sin(tilt) + y0 * Math.cos(tilt);
      const z = Math.sin(a);
      o.d.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${(0.75 + 0.35 * z).toFixed(3)})`;
      o.d.style.opacity = (z > 0 ? 1 : 0.35).toFixed(2);
    });
  });

  /* ---------- boot: the name rises through a light streak ---------- */
  const boot = T("boot");
  const b0 = boot.start;
  anim(sky, [{ opacity: 0.35 }, { opacity: 1 }], b0 - 0.2, 1.6, { ease: "outSoft" });
  const sx = bnR.x - 320;
  const ex = bnR.x + bnR.w + 320;
  const st0 = b0 + 0.12;
  const stD = 1.25;
  hook((t) => {
    const p = prog(t, st0, st0 + stD);
    streak.style.transform = `translate(${lerp(sx, ex, easeInOut(p)).toFixed(1)}px, 0)`;
    streak.style.opacity = (p <= 0 || p >= 1 ? 0 : Math.min(1, p * 6, (1 - p) * 5)).toFixed(3);
  });
  const invEase = (y) => {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 28; i++) {
      const m = (lo + hi) / 2;
      if (easeInOut(m) < y) lo = m;
      else hi = m;
    }
    return lo;
  };
  bChars.forEach((ch, k) => {
    const tc = st0 + invEase(clamp((charX[k] - sx) / (ex - sx), 0, 1)) * stD - 0.06;
    anim(ch, [{ opacity: 0, translate: "0 40px", filter: "blur(10px)", color: "#a5f3fc" }, { opacity: 1, translate: "0 0", filter: "blur(0px)", color: "#ffffff" }], tc, 0.7, { ease: "out" });
  });
  cue(st0, "rise", 0.6);
  anim(bSub.r, [{ opacity: 0, translate: "0 18px" }, { opacity: 1, translate: "0 0" }], b0 + 1.05, 0.6);
  sweep(sheen(bSub.inner), b0 + 1.3, 0.9);
  cue(st0 + stD, "chime", 0.5);

  /* ---------- intro: the host forms inside a glass orb ---------- */
  const intro = T("intro");
  const i0 = intro.start;
  const ws = T("workspace");
  const s0 = ws.start;
  anim(bootEl, [{ opacity: 1, translate: "0 0", scale: 1 }, { opacity: 0, translate: "0 -80px", scale: 0.96 }], i0, 0.4, { ease: "inOut" });
  set(bootEl, { visibility: "hidden" }, i0 + 0.6);
  host.place(0, 0.001, 960, 440, 2);
  host.assemble(i0 + 0.3);
  anim(orbGlow, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], i0 + 0.15, 1.0, { fill: "forwards" });
  loop(orbGlow, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 30, { ease: "linear" });
  anim(orbit, [{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1 }], i0 + 0.7, 0.9, { fill: "forwards", ease: "springSoft" });
  anim(introTag.r, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], i0 + 1.0, 0.6, { fill: "forwards" });
  anim(cap, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], intro.lines[0].start - 0.55, 0.7, { fill: "forwards", ease: "springSoft" });
  sweep(capSh, i0 + 0.5);
  capIn2(intro, ws);
  host.hop(intro.lines[0].start);
  const il = intro.lines;
  if (il[1]) {
    const tk = il[1].tokens;
    host.morph(tk[Math.floor(tk.length * 0.35)].s, "news").morph(tk[Math.floor(tk.length * 0.55)].s, "search").morph(tk[Math.floor(tk.length * 0.75)].s, "chart");
  }
  if (il[2]) host.morph(il[2].start - 0.2, "owl").hop(il[2].start + 0.5);
  cam.to(i0, intro.end - i0, 1.05, 960, 470);

  /* ---------- workspace: orb docks into the command bar, prompt is typed ---------- */
  anim(introTag.r, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -20px" }], s0, 0.4, { fill: "forwards" });
  anim(orbit, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.4 }], s0, 0.5, { fill: "forwards" });
  anim(orbGlow, [{ opacity: 1 }, { opacity: 0 }], s0, 0.5, { fill: "forwards" });
  cam.to(s0, 0.9, 1, 960, 540);
  show(wsEl, s0 + 0.15, 0.3);
  host.place(s0 + 0.2, 1.1, slotR.cx, slotR.cy, slotR.w / 200, "inOut");
  cue(s0 + 0.25, "whoosh", 0.7);
  anim(greetW, [{ opacity: 0, translate: "0 40px", filter: "blur(8px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], s0 + 0.3, 0.7, { stagger: 0.09 });
  anim(greetSub, [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], s0 + 0.6, 0.6);
  anim(bar, [{ opacity: 0, translate: "0 60px", scale: 0.9 }, { opacity: 1, translate: "0 0", scale: 1 }], s0 + 0.4, 0.9, { ease: "springSoft" });
  sweep(barSh, s0 + 1.1, 1.2);
  anim(kindChips, [{ opacity: 0, translate: "0 24px", scale: 0.8 }, { opacity: 1, translate: "0 0", scale: 1 }], s0 + 0.9, 0.6, { stagger: 0.08, ease: "spring" });
  anim(sugRow.firstChild, [{ opacity: 0 }, { opacity: 1 }], s0 + 1.1, 0.5);
  anim(sugChips, [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "0 0" }], s0 + 1.2, 0.6, { stagger: 0.08 });
  const typing = ws.typing;
  const tStart = typing[0];
  const tEnd = typing[typing.length - 1];
  cam.to(tStart - 0.7, 1.0, 1.12, 960, 520);
  anim(barGlow, [{ opacity: 0 }, { opacity: 1 }], tStart - 0.4, 0.4);
  set(ph, { opacity: 0 }, tStart);
  typing.forEach((tt) => cue(tt, "key", 0.8));
  hook((t) => {
    let k = 0;
    while (k < typing.length && typing[k] <= t) k++;
    typedText.textContent = B.prompt.slice(0, k);
    caret.style.opacity = t < tStart - 0.4 ? 0 : t <= tEnd + 0.4 || Math.floor(t * 2.2) % 2 === 0 ? 1 : 0.15;
  });
  host.morph(tStart - 0.3, "search");
  if (attach) {
    anim(attach.el, [{ opacity: 0, scale: 0.3, rotate: "-12deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], tEnd + 0.1, 0.5, { ease: "spring" });
    kenBurns(attach, tEnd, 6, { from: 1.25, to: 1.05 });
    cue(tEnd + 0.1, "pop", 0.5);
  }
  const press = tEnd + 0.55;
  cur.to(tEnd - 0.9, 0.01, 1560, 900).show(tEnd - 0.85);
  cur.to(tEnd - 0.8, 0.75, goR.x + goR.w * 0.5, goR.y + goR.h * 0.55).click(press);
  anim(go, [{ scale: 1 }, { scale: 0.9 }, { scale: 1.04 }, { scale: 1 }], press - 0.05, 0.45, { ease: "inOut" });
  cam.to(press + 0.25, 0.9, 1, 960, 540);
  host.morph(press + 0.3, "owl");
  capIn2(ws, T("prep"));

  /* ---------- prep: radial scan, sources orbit into place ---------- */
  const pr = T("prep");
  const p0 = pr.start;
  const p1 = pr.end;
  const bd = T("board");
  const bb = bd.start;
  anim(wsEl, [{ opacity: 1, scale: 1, filter: "blur(0px)" }, { opacity: 0, scale: 0.92, filter: "blur(10px)" }], p0, 0.45, { ease: "inOut", fill: "forwards" });
  set(wsEl, { visibility: "hidden" }, p0 + 0.6);
  cur.hide(p0 + 0.2);
  show(prepEl, p0 + 0.15, 0.3);
  anim(pHead.r, [{ opacity: 0, translate: "0 -20px" }, { opacity: 1, translate: "0 0" }], p0 + 0.25, 0.5);
  anim(radar, [{ opacity: 0, scale: 0.4, rotate: "-40deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], p0 + 0.2, 1.0, { ease: "springSoft" });
  cue(p0 + 0.2, "whoosh", 0.6);
  host.place(p0 + 0.1, 0.9, 960, 430, 0.8, "inOut");
  loop(sweepEl, [{ rotate: "0deg" }, { rotate: "360deg" }], p0, 2.6, { ease: "linear" });
  loop(K.$(".tkr", radar), [{ rotate: "0deg" }, { rotate: "-360deg" }], 0, 60, { ease: "linear" });
  pulses.forEach((pl, k) => loop(pl, [{ scale: 0.2, opacity: 0.9 }, { scale: 1.05, opacity: 0 }], p0 + 0.4 + k * 0.85, 2.55, { ease: "out" }));
  const work0 = p0 + 0.9;
  const work1 = p1 - 1.2;
  anim(K.$(".parc", radar), [{ strokeDashoffset: PRC }, { strokeDashoffset: 0 }], work0, work1 - work0 + 0.4, { ease: "inOut" });
  anim(pct, [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "0 0" }], p0 + 0.5, 0.6);
  anim(pLab, [{ opacity: 0 }, { opacity: 1 }], p0 + 0.7, 0.5);
  const hasMarket = B.sections.some((s) => s.kind === "market");
  const STEPS = [
    ...(B.stats && B.stats.headlines ? [{ b: tr("Reading headlines"), s: `${B.stats.outlets} ${tr("outlets, last 72 hours")}`, shape: "news" }] : []),  // no "0 outlets" step for a script-made video
    { b: tr("Grouping stories"), s: tr("Same story, different outlets"), shape: "eye" },
    { b: tr("Checking searches"), s: tr("What people are typing"), shape: "search" },
    ...(hasMarket ? [{ b: tr("Pulling market data"), s: tr("Price, range and index moves"), shape: "chart" }] : []),
    { b: tr("Writing the brief"), s: `${n} ${tr("sections")}`, shape: "bolt" },
  ];
  const per = (work1 - work0) / STEPS.length;
  STEPS.forEach((st, i) => {
    host.morph(work0 + i * per + 0.05, st.shape);
    cue(work0 + (i + 1) * per, "tick", 0.6);
  });
  host.morph(work1 + 0.35, "check").morph(p1 - 0.3, "owl");
  let labK = -2;
  hook((t) => {
    const q = easeInOut(prog(t, work0, work1 + 0.4));
    pv.textContent = Math.round(q * 100);
    const k = q >= 1 ? -1 : Math.min(STEPS.length - 1, Math.max(0, Math.floor(prog(t, work0, work1) * STEPS.length)));
    if (k !== labK) {
      labK = k;
      pLab.innerHTML = k < 0 ? `<b>${esc(tr("Ready"))}</b> · <span>${n} ${esc(tr("sections"))}</span>` : `<b>${esc(STEPS[k].b)}</b> · <span>${esc(STEPS[k].s)}</span>`;
    }
  });
  anim(pct, [{ scale: 1 }, { scale: 1.12 }, { scale: 1 }], work1 + 0.35, 0.5, { ease: "inOut" });
  cue(work1 + 0.4, "chime", 0.8);
  blips.forEach((b, k) => {
    const tb = work0 + (k / blips.length) * (work1 - work0);
    anim(b, [{ opacity: 0, scale: 0 }, { opacity: 1, scale: 1.4, offset: 0.2 }, { opacity: 0.6, scale: 1, offset: 0.5 }, { opacity: 0, scale: 0.6 }], tb, 1.8, { ease: "out" });
  });
  const RX = 700;
  const RY = 290;
  const CX = 960;
  const CY = 430;
  const NS = srcChips.length;
  const order = [];
  for (let a = 0, b = NS - 1; a <= b; a++, b--) (order.push(a), a !== b && order.push(b));
  srcChips.forEach((c, k) => {
    const ang = ((125 + (300 * (order[k] + 0.5)) / NS) * Math.PI) / 180;
    const ta = work0 - 0.3 + (k * (work1 - work0 - 0.6)) / Math.max(1, NS - 1);
    if (k % 2 === 0) cue(ta + 0.2, "blip", 0.4);
    hook((t) => {
      if (t < ta || t > bb + 1) {
        c.el.style.opacity = 0;
        return;
      }
      const q = easeOut(prog(t, ta, ta + 1.2));
      const a = ang - (1 - q) * 1.6;
      const rf = lerp(0.2, 1, q);
      const fl = Math.sin(t * 0.9 + k * 1.7) * 6;
      const x = CX + Math.cos(a) * RX * rf;
      const y = CY + Math.sin(a) * RY * rf + fl;
      c.el.style.translate = `${(x - c.w / 2).toFixed(1)}px ${(y - c.h / 2).toFixed(1)}px`;
      c.el.style.scale = (0.55 + 0.45 * q).toFixed(3);
      c.el.style.opacity = (clamp(q * 1.5, 0, 1) * (1 - prog(t, bb, bb + 0.45))).toFixed(3);
    });
  });
  cam.to(p0 + 0.4, p1 - p0 - 0.4, 1.035, 960, 470);
  capIn2(pr, bd);

  /* ---------- board: glass cards float in a gentle arc ---------- */
  anim(prepEl, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.18 }], bb, 0.5, { ease: "inOut", fill: "forwards" });
  set(prepEl, { visibility: "hidden" }, bb + 0.65);
  cam.to(bb, 1.0, 1, 960, 540);
  const v0 = bb + 0.3;
  show(boardEl, v0, 0.3);
  anim(bKick, [{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], v0 + 0.1, 0.5);
  anim(bTitleW, [{ opacity: 0, translate: "0 40px", filter: "blur(8px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], v0 + 0.15, 0.7, { stagger: 0.09 });
  anim(bStat, [{ opacity: 0, translate: "30px 0" }, { opacity: 1, translate: "0 0" }], v0 + 0.4, 0.6);
  anim([...bAvs.children], [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], v0 + 0.5, 0.45, { stagger: 0.06, ease: "spring" });
  host.place(bb + 0.2, 1.0, bTitleR.x + bTitleR.w + 84, bTitleR.cy, 0.52, "springSoft");
  cards.forEach((c, i) => {
    const a = v0 + 0.3 + i * 0.14;
    loop(c.slot, [{ translate: "0 0" }, { translate: "0 -14px" }, { translate: "0 0" }], -i * 1.3, 5.6 + i * 0.6);
    anim(c.c, [{ opacity: 0, translate: "0 180px", rotate: `y ${c.tilt - 38}deg`, scale: 0.86 }, { opacity: 1, translate: "0 0", rotate: `y ${c.tilt}deg`, scale: 1 }], a, 1.1, { ease: "springSoft" });
    cue(a + 0.1, "pop", 0.4);
    sweep(c.sh, a + 0.7, 1.1);
    if (c.img) kenBurns(c.img, a, total - a, { from: 1.2, to: 1.02 });
    anim([c.lab, c.ttl, c.mini, c.foot], [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], a + 0.5, 0.5, { stagger: 0.08 });
    const ml = c.mini.querySelector(".mline");
    if (ml) {
      const L = ml.getTotalLength();
      ml.style.strokeDasharray = L;
      anim(ml, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], a + 0.8, 1.3, { ease: "inOut" });
    }
    c.mini.querySelectorAll(".mb i").forEach((f, k) => anim(f, [{ scale: "0 1" }, { scale: "1 1" }], a + 0.8 + k * 0.12, 0.8));
  });
  cur.to(v0 + 0.8, 0.01, 1700, 1000).show(v0 + 0.8);
  const L1 = bd.lines[0];
  (L1.marks || []).forEach((mk) => {
    const ci = B.sections.findIndex((s) => s.id === mk.key);
    if (ci < 0) return;
    const c = cards[ci];
    const t = (L1.tokens[mk.at] || L1.tokens[0]).s;
    cur.to(t - 0.55, 0.6, c.rect.x + c.rect.w * 0.55, c.rect.y + c.rect.h * 0.5);
    anim(c.hl, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], t - 0.05, 1.4, { ease: "inOut" });
    anim(c.c, [{ scale: 1 }, { scale: 1.045 }, { scale: 1 }], t - 0.05, 0.8, { ease: "inOut" });
    sweep(c.sh, t - 0.05, 0.9);
    cue(t, "blip", 0.45);
  });
  host.morph(L1.start + 0.2, "eye").morph(bd.end - 0.6, "owl");
  const S0 = T("sec-0").start;
  K.captions(capIn, bd, S0 + 0.05);
  anim(cap, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 40px" }], S0 + 0.1, 0.5, { fill: "forwards", ease: "in" });
  const boardHome = { x: bTitleR.x + bTitleR.w + 84, y: bTitleR.cy };

  /* ---------- sections: click a card, it flips toward the camera and becomes the panel ---------- */
  B.sections.forEach((s, i) => {
    const blk = T(`sec-${i}`);
    const S = blk.start;
    const Eend = blk.end;
    const c = cards[i];
    const dt = details[i];
    const cr = c.rect;
    const D = dt.rect;
    const dx = cr.cx - D.cx;
    const dy = cr.cy - D.cy;
    const sc = `${(cr.w / D.w).toFixed(4)} ${(cr.h / D.h).toFixed(4)}`;
    cur.to(S, 0.8, cr.cx, cr.y + cr.h * 0.45).click(S + 0.95);
    anim(c.hl, [{ opacity: 0 }, { opacity: 1 }], S + 0.6, 0.3);
    const f0 = S + 1.02;
    anim(c.c, [{ rotate: `y ${c.tilt}deg`, scale: 1 }, { rotate: "y -90deg", scale: 1.12 }], f0, 0.3, { ease: "in" });
    set(c.c, { opacity: 0 }, f0 + 0.3);
    anim(c.hl, [{ opacity: 1 }, { opacity: 0 }], f0 + 0.3, 0.05);
    anim(boardEl, [{ opacity: 1, scale: 1 }, { opacity: 0.16, scale: 0.95 }], f0, 0.8, { ease: "inOut" });
    set(dt.d, { visibility: "visible" }, f0 + 0.29);
    anim(dt.d, [{ opacity: 1, translate: `${dx.toFixed(1)}px ${dy.toFixed(1)}px`, scale: sc, rotate: "y 90deg" }, { opacity: 1, translate: "0px 0px", scale: "1 1", rotate: "y 0deg" }], f0 + 0.3, 0.85, { ease: "cubic-bezier(.22,1.16,.42,1)" });
    cue(f0 + 0.3, "whoosh", 0.8);
    sweep(dt.sh, f0 + 0.95, 1.3);
    anim(dt.wash, [{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1 }], f0 + 0.6, 1.6);
    loop(dt.wash2, [{ translate: "0 0", scale: 1 }, { translate: "-120px 60px", scale: 1.2 }, { translate: "0 0", scale: 1 }], f0, 9);
    const c0 = f0 + 0.85;
    anim([dt.label, dt.count, dt.close], [{ opacity: 0, translate: "0 -14px" }, { opacity: 1, translate: "0 0" }], c0, 0.45, { stagger: 0.07 });
    anim(dt.tx.titleSpans, [{ opacity: 0, translate: "0 30px", filter: "blur(6px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], c0 + 0.1, 0.6, { stagger: 0.035 });
    dt.tx.paras.forEach((p, k) => anim(p.p, [{ opacity: 0, translate: "0 22px" }, { opacity: 1, translate: "0 0" }], c0 + 0.4 + k * 0.1, 0.55));
    [...dt.vis.children].filter((ch) => !ch.classList.contains("twist-card")).forEach((ch, k) => {
      anim(ch, [{ opacity: 0, translate: "70px 0", scale: 0.94 }, { opacity: 1, translate: "0 0", scale: 1 }], c0 + 0.3 + k * 0.13, 0.8, { ease: "springSoft" });
      if (ch._sh) sweep(ch._sh, c0 + 0.8 + k * 0.13, 1.0);
    });
    if (dt.trendImg) kenBurns(dt.trendImg, c0, Eend - c0, { from: 1.2, to: 1.04 });
    anim(dt.progFill, [{ scale: "0 1" }, { scale: "1 1" }], dt.tx.tLine.start, Math.max(0.5, Eend - 1.6 - dt.tx.tLine.start), { ease: "linear" });
    K.karaokeText(dt.tx, dt.cl);
    const perchX = dt.labelRect.x + dt.labelRect.w + 84;
    host.place(c0, 0.8, perchX, dt.labelRect.cy + 6, 0.6, "springSoft");
    host.morph(dt.tx.tLine.start - 0.1, K.KIND_SHAPE[s.kind]);
    host.react(dt.tx.tLine.start + 0.15, v3React(s));
    // punch lines: a neon sticker over the frosted panel
    dt.bt.punch.forEach((p, k) =>
      v3PlayStamp(p.stamp, p.line, v3NextStart(blk, p.line), { host, shake: camEl, amp: 10, rot: k % 2 ? 3 : -4, react: s.kind === "market" && s.visual.changePct < 0 ? "oops" : ["wow", "fire", "yay"][(i + k) % 3], burst: { x: 912, y: 492 } })
    );
    if (dt.bt.impact) v3ShowCard(dt.bt.impact, c0 + 0.55, { from: "0 30px", sound: "pop" });
    if (dt.bt.next) v3ShowCard(dt.bt.next, dt.bt.next.line.start - 0.3, { from: "-80px 0" });
    if (s.kind === "twist") v3Twist(dt.d, s, dt.tx, dt.bt, { host, shake: camEl, burst: { x: 1460, y: 360 } });
    host.wiggle(dt.tx.paras[1] ? dt.tx.paras[1].line.start : dt.tx.tLine.end);
    host.morph(Eend - 1.55, "owl").place(Eend - 0.95, 0.75, boardHome.x, boardHome.y, 0.52, "springSoft");
    // search suggestions wait as faint ghost rows until the search line types them in
    dt.vis.querySelectorAll(".sugg").forEach((sg) => set(sg, { opacity: 0.2, translate: "0 0" }, 0));
    K.playCues(s, dt.tx, dt.items, cur, Eend - 1.7, { fallbackT: c0 + 0.5 });
    const ct = cur.press(Eend - 1.5, dt.closeRect, 0.5, 0.5, 0.55);
    anim(dt.close, [{ scale: 1 }, { scale: 0.85 }, { scale: 1 }], ct - 0.05, 0.3, { ease: "inOut" });
    anim(dt.d, [{ translate: "0px 0px", scale: "1 1", rotate: "y 0deg" }, { translate: `${dx.toFixed(1)}px ${dy.toFixed(1)}px`, scale: sc, rotate: "y -90deg" }], ct + 0.08, 0.45, { ease: "in" });
    anim(dt.inner, [{ opacity: 1 }, { opacity: 0 }], ct + 0.04, 0.16, { fill: "forwards" });
    set(dt.d, { opacity: 0, visibility: "hidden" }, ct + 0.53);
    cue(ct + 0.1, "whoosh", 0.6);
    set(c.c, { opacity: 1 }, ct + 0.53);
    anim(c.c, [{ rotate: "y 90deg", scale: 1.12 }, { rotate: `y ${c.tilt}deg`, scale: 1 }], ct + 0.53, 0.7, { ease: "springSoft" });
    anim(boardEl, [{ opacity: 0.16, scale: 0.95 }, { opacity: 1, scale: 1 }], ct + 0.2, 0.8, { ease: "inOut" });
    anim(c.done, [{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1 }], ct + 1.0, 0.45, { ease: "spring" });
    sweep(c.sh, ct + 1.0, 0.9);
    cue(ct + 1.0, "tick", 0.6);
  });

  /* ---------- recap: three glowing statements ---------- */
  const rc = T("recap");
  const r0 = rc.start;
  anim(boardEl, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -60px" }], r0, 0.45, { ease: "inOut", fill: "forwards" });
  set(boardEl, { visibility: "hidden" }, r0 + 0.65);
  cur.hide(r0 + 0.1);
  show(recEl, r0 + 0.4, 0.3);
  anim(rKick, [{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], r0 + 0.5, 0.5);
  anim(rTitleW, [{ opacity: 0, translate: "0 40px", filter: "blur(8px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], r0 + 0.55, 0.7, { stagger: 0.08 });
  host.place(r0 + 0.3, 1.0, rTitleR.x + rTitleR.w + 80, rTitleR.cy, 0.5, "springSoft").morph(r0 + 1.0, "check").morph(rc.end - 0.8, "owl");
  tkRows.forEach((r, k) => {
    const a = r0 + 0.75 + k * 0.16;
    anim(r.r, [{ opacity: 0, translate: "-120px 0", scale: 0.95 }, { opacity: 1, translate: "0 0", scale: 1 }], a, 0.9, { ease: "springSoft" });
    anim(r.num, [{ opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1 }], a + 0.3, 0.6, { ease: "spring" });
    cue(a + 0.3, "pop", 0.4);
    K.karaoke(r.spans, r.boxes, r.mk, r.line, { color: AL, ink: "#ffffff", dim: "rgba(236,233,255,0.3)" });
    const ls = r.line.start;
    anim(r.glow, [{ opacity: 0 }, { opacity: 1 }], ls - 0.2, 0.4);
    anim(r.glow, [{ opacity: 1 }, { opacity: 0 }], r.line.end + 0.2, 0.6, { fill: "forwards" });
    anim(r.r, [{ scale: 1 }, { scale: 1.02 }, { scale: 1 }], ls - 0.15, 0.9, { ease: "inOut" });
    anim(r.num, [{ scale: 1 }, { scale: 1.18 }, { scale: 1 }], ls - 0.1, 0.6, { ease: "inOut" });
    sweep(r.sh, ls - 0.1, 1.1);
    cue(ls - 0.1, "rise", 0.35);
  });
  cam.to(r0, 1.0, 1, 960, 540);

  /* ---------- outro: orb returns, glowing Subscribe ---------- */
  const ou = T("outro");
  const o0 = ou.start;
  anim(recEl, [{ opacity: 1, scale: 1, filter: "blur(0px)" }, { opacity: 0, scale: 0.94, filter: "blur(8px)" }], o0, 0.5, { ease: "inOut", fill: "forwards" });
  set(recEl, { visibility: "hidden" }, o0 + 0.75);
  show(outEl, o0 + 0.2, 0.3);
  host.place(o0 + 0.2, 1.2, 960, 400, 1.8, "inOut");
  anim(orbit, [{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1 }], o0 + 0.9, 0.9, { fill: "forwards", ease: "springSoft" });
  anim(orbGlow, [{ opacity: 0 }, { opacity: 1 }], o0 + 0.6, 0.8, { fill: "forwards" });
  cue(o0 + 0.2, "whoosh", 0.7);
  cam.to(o0 + 0.3, ou.end - o0, 1.04, 960, 470);
  anim(cap, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], Math.max(o0 + 0.1, ou.lines[0].start - 0.55), 0.6, { fill: "forwards", ease: "springSoft" });
  capIn2(ou, null);
  if (cmt) {
    v3PlayComment(cmt, ou.lines[ou.lines.length - 1].start - 0.45, { host });
    cur.to(ouL0.start, 0.01, 1700, 1000).show(ouL0.start + 0.05);
    cur.to(ouL0.end - 0.75, 0.6, cmtLike.cx, cmtLike.cy + 4).click(ouL0.end - 0.1, "pop");
  }
  const last = ou.lines[ou.lines.length - 1];
  const si = last.tokens.findIndex((tk) => /subscri|सब्सक्राइब/i.test(tk.w));
  const subT = si >= 0 ? last.tokens[si].e : last.end;
  anim(subWrap, [{ opacity: 0, scale: 0.5, translate: "0 40px" }, { opacity: 1, scale: 1, translate: "0 0" }], last.start - 0.3, 0.8, { ease: "spring" });
  loop(subGlow, [{ scale: 0.95, opacity: 0.9 }, { scale: 1.15, opacity: 0.35 }, { scale: 0.95, opacity: 0.9 }], last.start, 1.8);
  sweep(subSh, last.start + 0.3, 1.0);
  if (!cmt) cur.to(last.start - 0.4, 0.01, 1560, 980).show(last.start - 0.35);
  cur.to(subT - 0.65, 0.7, subR.cx + 50, subR.cy + 10).click(subT + 0.1);
  anim(subBtn, [{ opacity: 1 }, { opacity: 0 }], subT + 0.15, 0.2, { fill: "forwards" });
  anim(subOn, [{ opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1 }], subT + 0.15, 0.45, { ease: "spring" });
  cue(subT + 0.2, "chime", 0.8);
  host.morph(subT + 0.2, "check").hop(subT + 0.3).morph(subT + 1.4, "owl");
  anim(endl, [{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], subT + 0.6, 0.6);
  anim(host.el, [{ opacity: 1 }, { opacity: 0 }], total - 0.95, 0.5, { fill: "forwards" });
  anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.9, 0.9, { ease: "linear", fill: "forwards" });

  /* captions: fit every line into the pill and centre it vertically */
  K.$$(".ln", capIn).forEach((l) => {
    K.fit(l, { min: 22, max: 36, maxH: 100 });
    l.style.top = Math.max(0, Math.round((100 - l.offsetHeight) / 2)) + "px";
  });

  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
