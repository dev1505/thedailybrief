/* Deck template: a news app on a phone. Cards fly out of the phone and expand into a large detail sheet. */
(async function () {
  const { anim, set, loop, hook, cue, clamp, lerp, easeInOut, easeOut, prog } = E;
  const { B, T, LINES, total, IMG, h, esc, icon, mono, soft, tr, tokens, streamWords, image, kenBurns } = K;
  const n = B.sections.length;
  const pad = (x) => String(x).padStart(2, "0");
  const KI = (s) => K.KIND_ICON[s.kind] || "news";
  /* ================= my5-v3 beats: punch stamps, Up-next cards, impact callouts, twist reveal, comment card ================= */
  const PRE = "dk";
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

  const stage = K.$("#stage");
  const bg = h("div", "", stage);
  bg.id = "bg";
  const blobWrap = h("div", "", stage);
  blobWrap.id = "blobs";
  const blobs = [0, 1, 2, 3, 4].map((i) => h("div", `blob b${i}`, blobWrap));
  const camEl = h("div", "cam", stage);

  /* ================= right side: welcome ================= */
  const welcome = h("div", "", camEl);
  welcome.id = "welcome";
  const wKick = h("div", "w-kick", welcome, `<i></i>${esc(B.date)}`);
  const wTitle = h("div", "w-title", welcome);
  const wWords = streamWords(wTitle, tr("Welcome to {x}").replace("{x}", B.channel), "ww");
  const wSub = h("div", "w-sub", welcome, esc(tr("Pick a topic and the brief builds itself from today's coverage.")));
  const wTilesRow = h("div", "w-tiles", welcome);
  const wTiles = [
    ["news", tr("News"), "#265adf"],
    ["trend", tr("Trends"), "#008687"],
    ["chart", tr("Market"), "#c68206"],
  ].map(([ic, lb, col]) => h("div", "w-tile", wTilesRow, `<span class="ic" style="background:${col}">${icon(ic)}</span>${esc(lb)}`));

  /* ================= phone ================= */
  const phone = h("div", "", camEl);
  phone.id = "phone";
  const pfloat = h("div", "pfloat", phone);
  h("div", "bezel", pfloat);
  const screen = h("div", "screen", pfloat);
  const sbar = h(
    "div",
    "sbar",
    screen,
    `<b>9:41</b><span class="sic"><svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg><svg viewBox="0 0 16 12"><path d="M8 2.2c2.4 0 4.6.9 6.2 2.5l1.3-1.3C13.6 1.5 10.9.4 8 .4S2.4 1.5.5 3.4l1.3 1.3C3.4 3.1 5.6 2.2 8 2.2zm0 3.6c1.4 0 2.7.5 3.7 1.5L13 6c-1.3-1.3-3.1-2-5-2s-3.7.7-5 2l1.3 1.3c1-1 2.3-1.5 3.7-1.5zM8 9.4l2.2-1.1C9.6 7.8 8.8 7.6 8 7.6s-1.6.2-2.2.7z"/><circle cx="8" cy="10.6" r="1.4"/></svg><svg viewBox="0 0 27 12"><rect x="0.5" y="0.5" width="23" height="11" rx="3.5" fill="none" stroke="currentColor" opacity=".45"/><rect x="2.5" y="2.5" width="17" height="7" rx="2"/><rect x="25" y="4" width="2" height="4" rx="1" opacity=".45"/></svg></span>`
  );
  h("div", "island", screen);
  h("div", "hbar", screen);

  // splash
  const scSplash = h("div", "scr splash", screen);
  const spLogo = h("div", "sp-logo", scSplash, esc(K.initials(B.channel)));
  const spName = h("div", "sp-name", scSplash);
  const spWords = streamWords(spName, B.channel, "ww");
  const spDate = h("div", "sp-date", scSplash, esc(B.date));
  const spDots = h("div", "sp-dots", scSplash, "<i></i><i></i><i></i>");

  // home
  const scHome = h("div", "scr home", screen);
  const avatar = h("div", "avatar", scHome);
  const avIni = h("div", "av-ini", avatar, esc(K.initials(B.channel)));
  const avRing = h("div", "av-ring", avatar);
  const hmName = h("div", "hm-name", scHome, esc(B.channel));
  const hmSub = h("div", "hm-sub", scHome, `${esc(B.dateShort)} · ${esc(tr("Your daily brief"))}`);
  const hmBell = h("div", "hm-bell", scHome, icon("bell"));
  const hmGreet = h("div", "hm-greet", scHome, esc(tr("What's moving {x} right now?").replace("{x}", B.topic)));
  const search = h("div", "search", scHome, icon("search"));
  const sRing = h("div", "s-ring", search);
  const sPh = h("div", "s-ph", search, esc(tr("Type a company, a market or a theme…")));
  const sTyped = h("div", "s-typed", search);
  const sTxt = h("span", "", sTyped);
  const sCaret = h("span", "caret", sTyped);
  const hmChips = h("div", "hm-chips", scHome);
  [
    [tr("News"), "#265adf"],
    [tr("Trends"), "#008687"],
    [tr("Market"), "#c68206"],
  ].forEach(([t, c]) => h("span", "chip", hmChips, `<i style="background:${c}"></i>${esc(t)}`));
  const hmH6 = h("div", "hm-h6", scHome, esc(tr("Top stories")));
  const feed0 = B.prepFeed[0] || { title: B.title, source: B.channel, ago: "" };
  const feat = h("div", "feat", scHome);
  const featImg = IMG.topic ? image("topic", feat, "feat-img", { credit: false }) : null;
  h("div", "feat-shade", feat);
  const featT = h("div", "feat-t", feat, esc(feed0.title));
  h("div", "feat-m", feat, `${esc(feed0.source)}${feed0.ago ? " · " + esc(feed0.ago) : ""}`);
  const hRows = B.prepFeed.slice(1, 4).map((f, k) => {
    const r = h("div", "hrow", scHome);
    r.style.top = `${664 + k * 100}px`;
    mono(f.source, r);
    const t = h("div", "hr-t", r, esc(f.title));
    h("div", "hr-m", r, `${esc(f.source)} · ${esc(f.ago)}`);
    return { r, t };
  });
  const kb = h("div", "kb", scHome);
  const keys = {};
  const mkKey = (parent, label, cls = "") => {
    const k = h("div", "key " + cls, parent);
    const lit = h("i", "lit", k);
    h("span", "", k, esc(label));
    return { k, lit };
  };
  ["qwertyuiop", "asdfghjkl", "zxcvbnm"].forEach((row, r) => {
    const rw = h("div", "kr r" + r, kb);
    if (r === 2) keys.shift = mkKey(rw, "⇧", "wide");
    row.split("").forEach((ch) => (keys[ch] = mkKey(rw, ch)));
    if (r === 2) keys.del = mkKey(rw, "⌫", "wide");
  });
  const kr4 = h("div", "kr r3", kb);
  keys.num = mkKey(kr4, "123", "wide");
  keys.space = mkKey(kr4, "space", "space");
  keys.ret = mkKey(kr4, tr("Search"), "ret");

  // prep
  const scPrep = h("div", "scr prep", screen);
  h("div", "pp-t", scPrep, esc(tr("Building your brief")));
  h("div", "pp-s", scPrep, `${esc(B.topic)} · ${esc(B.dateShort)}`);
  const ppCard = h("div", "pp-card", scPrep);
  const PPC = 2 * Math.PI * 50;
  const ppRing = h(
    "div",
    "pp-ring",
    ppCard,
    `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" fill="none" stroke="#ecebf3" stroke-width="10"/><circle class="pa" cx="60" cy="60" r="50" fill="none" stroke="var(--accent)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${PPC}" stroke-dashoffset="${PPC}" transform="rotate(-90 60 60)"/></svg>`
  );
  const ppArc = K.$(".pa", ppRing);
  const ppPct = h("div", "pp-pct", ppCard, "0%");
  const ppLab = h("div", "pp-lab", ppCard, esc(tr("Preparing")));
  // a script-made video has no headline/outlet counts: never show "0 outlets"
  h("div", "pp-sub", ppCard, !(B.stats && B.stats.headlines) ? `${B.sections.length} ${esc(tr("sections"))}` : `${B.stats.headlines} ${esc(tr("headlines"))} · ${B.stats.outlets} ${esc(tr("outlets"))}`);
  const ppBar = h("div", "pp-bar", ppCard, "<i></i>").firstChild;
  const feedWrap = h("div", "feedwrap", scPrep);
  const feedList = h("div", "feedlist", feedWrap);
  const fCards = B.prepFeed.slice(0, 14).map((f, i) => {
    const c = h("div", "fc", feedList);
    c.style.top = `${i * 108}px`;
    mono(f.source, c);
    const t = h("div", "fc-t", c, esc(f.title));
    h("div", "fc-m", c, `${esc(f.source)} · ${esc(f.ago)}`);
    return { c, t };
  });

  // board (wallet stack)
  const scBoard = h("div", "scr board", screen);
  const bdK = h("div", "bd-k", scBoard, `${esc(tr("Today's brief"))} · ${esc(B.dateShort)}`);
  const bdT = h("div", "bd-t", scBoard, esc(B.topic));
  const bdPill = h("div", "bd-pill", scBoard, `${n} ${esc(tr("sections"))}`);
  const stack = h("div", "stack", scBoard);
  const STEP = Math.min(130, (930 - 170 - 300) / Math.max(1, n - 1));
  const PROT = B.sections.map((_, i) => (i % 2 ? 1 : -1) * (0.7 + (i % 3) * 0.25));
  const pcards = B.sections.map((s, i) => {
    const c = h("div", "pcard", stack);
    c.style.cssText = `top:${i * STEP}px;--c:${s.color};rotate:${PROT[i]}deg;z-index:${i + 1}`;
    h("div", "pc-h", c, `<span class="pc-ic">${icon(KI(s))}</span><b>${pad(i + 1)}</b><span>${esc(s.label)}</span>`);
    const sum = h("div", "pc-s", c, esc(s.summary));
    K.clampLines(sum, 2);
    h("div", "pc-m", c, esc(s.meta));
    const done = h("div", "pc-done", c, icon("check"));
    return { c, sum, done };
  });

  // section screens + recap screen
  const RC = 2 * Math.PI * 118;
  const ringSvg = (col) =>
    `<svg viewBox="0 0 260 260"><circle cx="130" cy="130" r="118" fill="#fff" stroke="${soft(col, 0.14)}" stroke-width="14"/><circle class="rp" cx="130" cy="130" r="118" fill="none" stroke="${col}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${RC}" stroke-dashoffset="${RC}" transform="rotate(-90 130 130)"/></svg>`;
  const secRows = (parent, cur, all) => {
    const list = h("div", "ss-list", parent);
    const rh = Math.min(50, Math.floor(240 / n));
    return B.sections.map((s2, k) => {
      const state = all ? "done" : k === cur ? "on" : k < cur ? "done" : "";
      const tail = all || k < cur ? icon("check") : k === cur ? `<em>${esc(tr("Now"))}</em>` : "";
      const r = h("div", `ss-row ${state}`, list, `<i style="background:${s2.color}"></i><span>${esc(s2.label)}</span>${tail}`);
      if (rh < 50) r.style.cssText = `height:${rh}px;font-size:${rh < 36 ? 14 : 15}px`;
      return r;
    });
  };
  const scSecs = B.sections.map((s, i) => {
    const sc = h("div", "scr sec", screen);
    sc.style.setProperty("--c", s.color);
    h("div", "ss-top", sc, `<span class="ss-back">‹ ${esc(tr("Brief"))}</span><span>${pad(i + 1)} / ${pad(n)}</span>`);
    const ring = h("div", "ss-ring", sc, ringSvg(s.color));
    h("div", "ss-lbl", sc, `<span>${icon(KI(s))}${esc(s.label)}</span>`);
    const sum = h("div", "ss-sum", sc, esc(s.summary));
    secRows(sc, i, false);
    return { sc, ring, rp: K.$(".rp", ring), sum };
  });
  const scRecap = h("div", "scr recap", screen);
  h("div", "ss-top", scRecap, `<span class="ss-back">‹ ${esc(tr("Brief"))}</span><span>${esc(tr("Recap"))}</span>`);
  const rcRing = h("div", "ss-ring", scRecap, ringSvg(K.ACCENT));
  h("div", "rc-big", scRecap, esc(tr("All caught up")));
  h("div", "rc-sub", scRecap, `${n} ${esc(tr("sections"))}` + (!(B.stats && B.stats.headlines) ? "" : ` · ${B.stats.outlets} ${esc(tr("outlets"))}`));
  const rcRows = secRows(scRecap, -1, true);

  // lock screen for the outro
  const scLock = h("div", "scr lock", screen);
  h("div", "lk-date", scLock, esc(B.date));
  h("div", "lk-time", scLock, "9:41");
  const lkNote = h("div", "lk-note", scLock, `<div class="li">${esc(K.initials(B.channel))}</div><div class="lt"><b>${esc(B.channel)}</b><span>${esc(tr("New brief every weekday"))}</span></div>`);
  const lkWid = h("div", "lk-wid", scLock, `<div class="lw-h">${esc(tr("Today's brief"))} · ${esc(B.topic)}</div>`);
  B.sections.forEach((s2) => (h("div", "lw-r", lkWid, `<i style="background:${s2.color};box-shadow:0 0 0 2px #fff"></i><span>${esc(s2.label)}</span>${icon("check")}`).style.height = Math.min(34, Math.floor(250 / n)) + "px"));
  h("div", "lk-btns", scLock, `<b>${icon("bolt")}</b><b>${icon("eye")}</b>`);
  const screens = [scSplash, scHome, scPrep, scBoard, ...scSecs.map((x) => x.sc), scRecap, scLock];

  /* ================= right side: search card ================= */
  const qcard = h("div", "", camEl);
  qcard.id = "qcard";
  h("div", "q-h", qcard, `${icon("search")}${esc(tr("Search the wire"))}`);
  const qText = h("div", "q-text", qcard);
  const qTxt = h("span", "", qText);
  const qCaret = h("span", "caret", qText);
  h("div", "q-line", qcard);
  const qChips = h("div", "q-chips", qcard);
  const qChipEls = [
    [tr("News"), "#265adf"],
    [tr("Trends"), "#008687"],
    [tr("Market"), "#c68206"],
  ].map(([t, c]) => h("span", "chip", qChips, `<i style="background:${c}"></i>${esc(t)}`));
  const qH2 = h("div", "q-h2", qcard, esc(tr("People also search")));
  const qSugg = h("div", "q-sugg", qcard);
  const qSuggEls = (B.suggestions || []).map((s) => h("span", "chip", qSugg, `${icon("search")}${esc(s)}`));
  const qStat = h("div", "q-stat", qcard, `<i></i>${B.stats.outlets} ${esc(tr("outlets, last 72 hours"))}`);
  if (!(B.stats && B.stats.headlines)) qStat.style.display = "none";
  const qGo = h("div", "q-go", qcard, `${esc(tr("Build brief"))}${icon("right")}`);

  /* ================= right side: prep ================= */
  const prepR = h("div", "", camEl);
  prepR.id = "prepR";
  const prT = h("div", "pr-t", prepR, esc(tr("Building your brief")));
  const prS = h("div", "pr-s", prepR, `${esc(B.topic)} · ${esc(B.date)}`);
  const pdial = h("div", "pdial", prepR);
  const PR = 160;
  const pcirc = 2 * Math.PI * PR;
  let ptk = "";
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2 - Math.PI / 2;
    const r2 = i % 6 === 0 ? 186 : 181;
    ptk += `<line class="pt" x1="${190 + Math.cos(a) * 175}" y1="${190 + Math.sin(a) * 175}" x2="${190 + Math.cos(a) * r2}" y2="${190 + Math.sin(a) * r2}" stroke="#d6d4e2" stroke-width="2" stroke-linecap="round"/>`;
  }
  pdial.innerHTML = `<svg viewBox="0 0 380 380">${ptk}<circle cx="190" cy="190" r="${PR}" fill="none" stroke="${soft(K.ACCENT, 0.12)}" stroke-width="16"/>
    <circle class="parc" cx="190" cy="190" r="${PR}" fill="none" stroke="var(--accent)" stroke-width="16" stroke-linecap="round" stroke-dasharray="${pcirc}" stroke-dashoffset="${pcirc}" transform="rotate(-90 190 190)"/></svg>
    <div class="pct"><span class="pv">0</span><small>%</small></div><div class="lab">${esc(tr("Preparing"))}</div>`;
  const parc = K.$(".parc", pdial);
  const pv = K.$(".pv", pdial);
  const plab = K.$(".lab", pdial);
  const ptks = K.$$(".pt", pdial);
  const stepsEl = h("div", "steps", prepR);
  const hasMarket = B.sections.some((s) => s.kind === "market");
  const STEPS = [
    ...(B.stats && B.stats.headlines ? [{ b: tr("Reading headlines"), s: `${B.stats.outlets} ${tr("outlets, last 72 hours")}`, n: B.stats.headlines, shape: "news" }] : []),  // no "0 outlets" step for a script-made video
    { b: tr("Grouping stories"), s: tr("Same story, different outlets"), n: n, shape: "eye" },
    { b: tr("Checking searches"), s: tr("What people are typing"), n: Math.max((B.searches || []).length, 1), shape: "search" },
    ...(hasMarket ? [{ b: tr("Pulling market data"), s: tr("Price, range and index moves"), n: 3, shape: "chart" }] : []),
    { b: tr("Writing the brief"), s: `${n} ${tr("sections")}`, n: n, shape: "bolt" },
  ];
  const steps = STEPS.map((st) => {
    const el = h("div", "step", stepsEl);
    const sbg = h("div", "sbg", el);
    const stI = h("div", "st", el);
    stI.innerHTML = `<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" fill="none" stroke="#e3e2ec" stroke-width="3"/></svg>
      <svg class="spin" viewBox="0 0 36 36" style="transform-origin:18px 18px"><circle cx="18" cy="18" r="15" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" stroke-dasharray="24 95"/></svg>
      <svg class="done" viewBox="0 0 36 36" style="transform-origin:18px 18px"><circle cx="18" cy="18" r="17" fill="#1f9d57"/><path d="M11 18.5l4.6 4.6 9.4-9.6" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="22" stroke-dashoffset="22"/></svg>`;
    h("div", "tx2", el, `<b>${esc(st.b)}</b><span>${esc(st.s)}</span>`);
    const ct = h("div", "ct", el, "–");
    return { ...st, el, sbg, spin: stI.querySelector(".spin"), done: stI.querySelector(".done"), donePath: stI.querySelector(".done path"), ct };
  });
  const srcRow = h("div", "srcrow", prepR);
  const srcH = h("div", "h6", srcRow, esc(tr("Sources in this brief")));
  const srcChips = h("div", "srcchips", srcRow);
  const sChips = B.sources.slice(0, 10).map((s) => {
    const c = h("span", "chip", srcChips);
    mono(s, c);
    c.appendChild(document.createTextNode(s));
    return c;
  });

  /* ================= right side: board ================= */
  const boardR = h("div", "", camEl);
  boardR.id = "boardR";
  const brK = h("div", "br-k", boardR, `${esc(tr("Daily brief"))} · ${esc(B.dateShort)}`);
  const brT = h("div", "br-t", boardR);
  const brTW = streamWords(brT, `${B.topic}, ${tr("today")}`, "ww");
  const brSt = h("div", "br-st", boardR);
  const brAvs = h("div", "avs", brSt);
  B.sources.slice(0, 5).forEach((s) => mono(s, brAvs, "mono round"));
  h("div", "pill2", brSt, `<i></i>${esc(tr("Ready"))} · ${n} ${esc(tr("sections"))}`);
  const grid = h("div", "grid", boardR);
  const GW = 1070;
  const GH = 578;
  const gap = 22;
  const rh = (GH - gap) / 2;
  const rects = [];
  if (n === 5) {
    const w3 = (GW - 2 * gap) / 3;
    rects.push([0, 0, 2 * w3 + gap, rh, true], [2 * w3 + 2 * gap, 0, w3, rh]);
    for (let i = 0; i < 3; i++) rects.push([i * (w3 + gap), rh + gap, w3, rh]);
  } else if (n === 3) {
    const w2 = (GW - gap) / 2;
    rects.push([0, 0, GW, rh, true], [0, rh + gap, w2, rh], [w2 + gap, rh + gap, w2, rh]);
  } else if (n >= 7) {
    // long briefs: three columns, the first card spans two
    const w3 = (GW - 2 * gap) / 3;
    const rows = Math.ceil((n + 1) / 3);
    const rh3 = (GH - gap * (rows - 1)) / rows;
    for (let i = 0, cell = 0; i < n; i++) {
      const wide = i === 0;
      const col = cell % 3;
      const row = Math.floor(cell / 3);
      rects.push([col * (w3 + gap), row * (rh3 + gap), wide ? 2 * w3 + gap : w3, rh3, wide]);
      cell += wide ? 2 : 1;
    }
  } else {
    const w2 = (GW - gap) / 2;
    const rows = Math.ceil(n / 2);
    const rh2 = (GH - gap * (rows - 1)) / rows;
    for (let i = 0; i < n; i++) rects.push([(i % 2) * (w2 + gap), Math.floor(i / 2) * (rh2 + gap), w2, rh2, i === 0]);
  }
  const RROT = [-1.1, 0.9, 0.8, -0.7, 1.0, -0.9];
  const rcards = B.sections.map((s, i) => {
    const [x, y, w, hh, wide] = rects[i];
    const c = h("div", "rcd", grid);
    c.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${hh}px;--c:${s.color};--cs:${soft(s.color, 0.12)};rotate:${RROT[i % 6]}deg`;
    const slot = V3SLOTS[i];
    const img = wide && slot ? image(slot, c, "rcd-img", { credit: false }) : null;
    const hl = h("div", "hl", c);
    h("div", "rcd-tag", c, `<span class="ic">${icon(KI(s))}</span><b>${pad(i + 1)}</b>${esc(s.label)}`);
    const sum = h("div", "rcd-sum", c, esc(s.summary));
    const sw = (img ? w * 0.6 : w) - 56;
    sum.style.width = sw + "px";
    const compact = hh < 190;
    sum.dataset.maxh = String(hh - 82 - (compact ? 18 : 62));
    const foot = h("div", "rcd-foot", c, esc(s.meta));
    if (compact) foot.style.display = "none";
    if (img) foot.style.right = "42%";
    const done = h("div", "rcd-done", c, icon("check"));
    return { s, c, img, hl, sum, foot, done, rot: RROT[i % 6] };
  });

  /* ================= detail sheets ================= */
  const sheets = B.sections.map((s, i) => {
    const d = h("div", "sheet", camEl);
    d.style.setProperty("--c", s.color);
    d.style.setProperty("--cs", soft(s.color, 0.12));
    d.style.setProperty("--cw", soft(s.color, 0.09));
    d.style.setProperty("--mark", soft(s.color, 0.2));
    const wash = h("div", "sh-wash", d);
    const progFill = h("div", "sh-prog", d, "<i></i>").firstChild;
    const label = h("div", "sh-label", d, `${icon(KI(s))}${esc(s.label)}`);
    const count = h("div", "sh-count", d, `${pad(i + 1)} / ${pad(n)}`);
    const last = i === n - 1;
    const next = h("div", "sh-next", d, `${esc(tr(last ? "Done" : "Next"))}${icon(last ? "check" : "right")}`);
    K.particles(d, { n: 14, min: 6, max: 16, kind: "bokeh", colors: [s.color, K.ACCENT], seed: "dk" + i, w: 1324, h: 1000, rise: 80, period: 9 });
    const tx = K.sectionText(d, s);
    const bt = v3Beats(tx);
    const vis = h("div", "d-vis", d);
    const trendImg = s.kind === "trends" && IMG.trends ? image("trends", vis, "trend-img") : null;
    const items = K.buildVisual(s, vis, { chartW: 452, chartH: 170 });
    v3Shape(s, vis, items, 500);
    bt.punch.forEach((p) => v3Stamp(d, p));
    const face = h("div", "sh-face", d, `<span class="fi">${icon(KI(s))}</span><b>${esc(s.label)}</b>`);
    return { s, d, wash, progFill, label, count, next, tx, bt, vis, items, trendImg, face };
  });

  /* ================= recap ================= */
  const recapR = h("div", "", camEl);
  recapR.id = "recapR";
  const rrK = h("div", "rr-k", recapR, esc(tr("Before you go")));
  const rrT = h("div", "rr-t", recapR);
  const rrTW = streamWords(rrT, `${B.takeaways.length} ${tr("things to remember")}`, "ww");
  const RCROT = [-1.0, 0.8, -0.5];
  const RCX = [0, 22, 8];
  const tkCards = B.takeaways.slice(0, 3).map((l, k) => {
    const r = h("div", "rcard", recapR);
    r.style.cssText = `top:${150 + k * 230}px;left:${RCX[k]}px;rotate:${RCROT[k]}deg`;
    h("div", "n", r, String(k + 1));
    const tx = h("div", "tx", r);
    const line = LINES[l.id];
    const spans = tokens(tx, line);
    const mk = h("div", "mark", tx);
    return { r, tx, spans, mk, line, rot: RCROT[k] };
  });

  /* ================= outro ================= */
  const notif = h("div", "", camEl);
  notif.id = "notif";
  h("div", "nt-ic", notif, esc(K.initials(B.channel)));
  h("div", "nt-app", notif, `${esc(B.channel)} · ${esc(tr("now"))}`);
  const ntT = h("div", "nt-t", notif, esc(tr("New brief every weekday")));
  h("div", "nt-s", notif, `${esc(B.topic)} · ${esc(tr("News"))}, ${esc(tr("Trends"))}, ${esc(tr("Market"))}`);
  const ntBtn = h("div", "nt-btn", notif);
  const subBtn = h("div", "btn", ntBtn, `${icon("bell")}${esc(tr("Subscribe"))}`);
  const subOn = h("div", "btn on", ntBtn, `${icon("check")}${esc(tr("Subscribed"))}`);
  const endline = h("div", "", camEl, `${esc(B.channel)} · ${esc(B.dateShort)}`);
  endline.id = "endline";
  const ouL0 = T("outro").lines[0];
  const cmt = T("outro").lines.length > 2 && v3IsQuestion(ouL0) ? v3Comment(camEl, ouL0) : null;

  /* ================= chat threads, mascot, cursor ================= */
  const intro = T("intro");
  const ws = T("workspace");
  const pr = T("prep");
  const bd = T("board");
  const ou = T("outro");
  const mkThread = (cls, css, lines) => {
    const el = h("div", "thread", camEl);
    el.style.cssText = css;
    return { el, items: lines.map((l) => ({ l, b: null })).map((x) => ((x.b = h("div", "bub " + cls, el)), (x.spans = tokens(x.b, x.l, "tok")), x)) };
  };
  const DOCK = { x: 824, y: 950, s: 0.66 };
  const thIntro = mkThread("big", "left:1070px;top:150px;width:770px;height:620px;z-index:61", intro.lines);
  const thDock = mkThread("small", "left:896px;top:836px;width:960px;height:190px;z-index:61", [...ws.lines, ...pr.lines, ...bd.lines]);
  const thOut = mkThread("out", "left:1140px;top:130px;width:700px;height:330px;z-index:61", ou.lines);

  const host = K.mascot(camEl, { size: 160 });
  const cur = K.cursor(camEl);
  K.coldOpen(stage);

  /* ================= measure ================= */
  await K.ready();
  K.setRoot(camEl);

  // K.fit can land a hair above a wrap boundary; step down until the box really fits
  const fit = (el, o) => {
    K.fit(el, o);
    const mw = o.maxW ?? el.clientWidth;
    let fs = parseFloat(el.style.fontSize);
    while ((el.scrollHeight > o.maxH + 1 || el.scrollWidth > mw + 1) && fs > o.min) el.style.fontSize = (fs = Math.max(o.min, fs - 0.5)) + "px";
    return fs;
  };
  fit(wTitle, { min: 52, max: 88, maxH: 200 });
  {
    const bw = 1070 - brSt.offsetWidth - 36;
    brT.style.width = bw + "px";
    fit(brT, { min: 34, max: 64, maxW: bw, maxH: 80 });
  }
  fit(spName, { min: 26, max: 42, maxH: 60 });
  fit(hmGreet, { min: 20, max: 30, maxH: 72 });
  K.clampLines(featT, 2);
  hRows.forEach((r) => K.clampLines(r.t, 2));
  fCards.forEach((f) => K.clampLines(f.t, 2));
  sTxt.textContent = B.prompt;
  fit(sTyped, { min: 14, max: 20, maxH: 72 });
  sTxt.textContent = "";
  qTxt.textContent = B.prompt;
  fit(qText, { min: 34, max: 66, maxH: 200 });
  qTxt.textContent = "";
  scSecs.forEach((x) => fit(x.sum, { min: 16, max: 24, maxH: 96 }));
  fit(ntT, { min: 22, max: 34, maxH: 44 });
  rcards.forEach((rc) => fit(rc.sum, { min: 18, max: 34, maxH: +rc.sum.dataset.maxh }));
  // drop suggestion / source chips that would run past their row
  const dropOverflow = (row, els, maxW) => {
    for (let k = els.length - 1; k > 0; k--) {
      if (els[k].offsetLeft + els[k].offsetWidth <= maxW) break;
      els[k].remove();
    }
  };
  dropOverflow(qSugg, qSuggEls, 954);
  dropOverflow(srcChips, sChips, 1070);
  if (!qSuggEls.length || !qSugg.children.length) qH2.style.display = "none";
  tkCards.forEach((r) => {
    fit(r.tx, { min: 22, max: 40, maxH: 156 });
    r.boxes = K.wordBoxes(r.spans);
  });
  // threads
  const fitThread = (th, o) =>
    th.items.forEach((x) => {
      fit(x.b, { min: o.min, max: o.max, maxH: o.H, maxW: o.W });
      x.h = x.b.offsetHeight;
    });
  fitThread(thIntro, { min: 24, max: 36, H: 300, W: 770 });
  fitThread(thDock, { min: 18, max: 27, H: 180, W: 960 });
  fitThread(thOut, { min: 22, max: 34, H: 200, W: 700 });
  // section sheets
  sheets.forEach((dt) => {
    fit(dt.tx.title, { min: 32, max: 56, maxH: 190 });
    let fs = dt.tx.paras.length <= 2 ? 44 : 36;
    dt.tx.body.style.fontSize = fs + "px";
    dt.tx.body.style.top = dt.tx.title.offsetTop + dt.tx.title.offsetHeight + 26 + "px";
    while (dt.tx.body.offsetTop + dt.tx.body.offsetHeight > 950 && fs > 18) {
      fs -= 1;
      dt.tx.body.style.fontSize = fs + "px";
    }
    for (const key of ["volume", "income", "range", "why"]) {
      if (dt.vis.scrollHeight <= 840) break;
      const it = dt.items[key];
      if (it) (it.el.remove(), delete dt.items[key]);
    }
    if (dt.vis.scrollHeight > 840 && dt.trendImg) (dt.trendImg.el.remove(), (dt.trendImg = null));
    if (dt.vis.scrollHeight > 840) K.fitBox(dt.vis, 840);
    const usedH = () => Math.max(0, ...[...dt.vis.children].map((c) => c.offsetTop + c.offsetHeight));
    let spare = 840 - usedH();
    const galFree = ["gallery-3", "gallery-4", "gallery-5", "gallery-6", "gallery-2", "topic"].find((k) => IMG[k] && !V3SLOTS.includes(k));
    const fillSlot = { market: "market", drivers: "topic", watch: "topic", story: IMG.story && !(dt.items.lead && dt.items.lead.img) ? "story" : "topic", trends: dt.trendImg ? null : "topic", people: galFree, numbers: V3SLOTS[sheets.indexOf(dt)] || galFree }[dt.s.kind];
    if (fillSlot && IMG[fillSlot] && spare > 200) {
      dt.fillImg = image(fillSlot, dt.vis, "vis-img");
      dt.fillImg.el.style.height = Math.min(spare - 14, 320) + "px";
      spare = 840 - usedH();
    }
    const growable = [...dt.vis.children].filter((c) => c.classList.contains("witem") || c.classList.contains("drv"));
    if (spare > 60 && growable.length) {
      const add = Math.min(60, (spare - 20) / growable.length);
      growable.forEach((c) => (c.style.minHeight = c.offsetHeight + add + "px"));
    }
    if (spare > 80) dt.vis.style.justifyContent = "center";
    v3Fit(dt.items);
    dt.bt.punch.forEach((p) => K.fit(p.stamp.stk, { min: 50, max: 130, maxW: 1000, maxH: 380 }));
    K.measureText(dt.tx);
    dt.rect = K.rectOf(dt.d);
    dt.nextRect = K.rectOf(dt.next);
    Object.values(dt.items).forEach((it) => (it.rect = K.rectOf(it.el)));
  });
  const avRect = K.rectOf(avatar);
  const searchRect = K.rectOf(search);
  const retRect = K.rectOf(keys.ret.k);
  const pcRects = pcards.map((p) => K.rectOf(p.c));
  const rcRects = rcards.map((r) => K.rectOf(r.c));
  const ringRect = K.rectOf(scSecs[0] ? scSecs[0].ring : rcRing);
  const rcRingRect = K.rectOf(rcRing);
  const qGoRect = K.rectOf(qGo);
  const subRect = K.rectOf(ntBtn);
  const tkRects = tkCards.map((r) => K.rectOf(r.r));
  const phoneRect = K.rectOf(phone);
  if (cmt) K.fit(cmt.tx, { min: 22, max: 34, maxH: 90 });
  const cmtLike = cmt ? K.rectOf(cmt.like) : null;

  // phone "detail" state: scaled down and nudged left so the sheet has room
  const SS = { s: 0.82, tx: -80, ty: 110 };
  const PL = phoneRect.x;
  const PT = phoneRect.y;
  const mapS = (x, y) => ({ x: PL + SS.tx + (x - PL) * SS.s, y: PT + SS.ty + (y - PT) * SS.s });
  const ringS = mapS(ringRect.cx, ringRect.cy);

  /* ================= schedule ================= */
  const cam = K.camera(camEl);
  const boot = T("boot");
  const b0 = boot.start;

  // parallax blobs: slow drift + per-scene shift + camera parallax
  const BL = [
    { x: 1180, y: -180, d: 0.35, ax: 60, ay: 40, w: 0.11, p: 0 },
    { x: -160, y: 560, d: 0.2, ax: 50, ay: 70, w: 0.09, p: 1.7 },
    { x: 1300, y: 560, d: 0.5, ax: 80, ay: 50, w: 0.07, p: 3.1 },
    { x: 620, y: -120, d: 0.28, ax: 70, ay: 40, w: 0.13, p: 4.2 },
    { x: 760, y: 760, d: 0.42, ax: 60, ay: 60, w: 0.1, p: 5.3 },
  ];
  const sceneKeys = [];
  const scene = (t, dx, dy) => sceneKeys.push({ t, dx, dy });
  const sceneAt = (t) => {
    let st = { dx: 0, dy: 0 };
    for (const k of sceneKeys) {
      if (k.t > t) break;
      const p = easeInOut(prog(t, k.t, k.t + 1.6));
      st = { dx: lerp(st.dx, k.dx, p), dy: lerp(st.dy, k.dy, p) };
    }
    return st;
  };
  hook((t) => {
    const c = cam.at(t);
    const sc = sceneAt(t);
    blobs.forEach((b, i) => {
      const p = BL[i];
      const x = p.x + Math.sin(t * p.w + p.p) * p.ax + (c.x + sc.dx) * p.d;
      const y = p.y + Math.cos(t * p.w * 1.3 + p.p) * p.ay + (c.y + sc.dy) * p.d;
      b.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${(1 + 0.08 * Math.sin(t * 0.21 + i)).toFixed(3)})`;
    });
  });

  // screen switching inside the phone
  screens.forEach((s) => s !== scSplash && set(s, { opacity: 0, visibility: "hidden" }, 0));
  let curScreen = scSplash;
  let zc = 1;
  // iOS-style push: the new screen always slides in on top, the old one drifts back and dims
  function go(to, t, dir = 1) {
    const from = curScreen;
    curScreen = to;
    set(to, { zIndex: ++zc, visibility: "visible" }, t);
    anim(to, [{ opacity: 1, translate: `${100 * dir}% 0`, scale: 1 }, { opacity: 1, translate: "0 0", scale: 1 }], t, 0.55, { ease: "out" });
    anim(from, [{ opacity: 1, translate: "0 0", scale: 1 }, { opacity: 0.3, offset: 0.12 }, { opacity: 0, translate: `${-28 * dir}% 0`, scale: 0.96 }], t, 0.5, { ease: "linear", fill: "forwards" });
    set(from, { visibility: "hidden" }, t + 0.56);
  }
  const sbarColor = (c, t) => set(sbar, { color: c }, t);
  sbarColor("#ffffff", 0);
  const haptic = (t, k = 1) => anim(pfloat, [{ scale: 1 }, { scale: 1 - 0.018 * k }, { scale: 1 + 0.008 * k }, { scale: 1 }], t, 0.42, { ease: "inOut" });
  const phoneTo = (t, state) =>
    anim(phone, [state === "S" ? { translate: `${SS.tx}px ${SS.ty}px`, scale: SS.s } : { translate: "0 0", scale: 1 }], t, 0.85, { ease: "inOut", fill: "forwards" });

  // chat threads: newest bubble at the bottom, older ones are pushed up and fade
  function playThread(th, H, endT, o = {}) {
    const g = o.gap ?? 16;
    const keep = o.keep ?? 3;
    th.items.forEach((x, j) => {
      const tIn = Math.max(o.minT ?? 0, x.l.start - 0.3);
      const ys = [];
      let y = H - x.h;
      ys[j] = y;
      for (let k = j - 1; k >= 0; k--) ys[k] = y = y - g - th.items[k].h;
      anim(x.b, [{ opacity: 0, translate: `0 ${ys[j] + 40}px`, scale: 0.85 }, { opacity: 1, translate: `0 ${ys[j]}px`, scale: 1 }], tIn, 0.55, { ease: "springSoft" });
      for (let k = 0; k < j; k++) {
        const vis = j - k < keep && ys[k] >= 0;
        anim(th.items[k].b, [{ translate: `0 ${ys[k]}px`, opacity: vis ? 0.5 : 0, scale: 1 }], tIn, 0.45, { fill: "forwards" });
      }
      x.spans.forEach((sp, i) => anim(sp, [{ opacity: 0.25 }, { opacity: 1 }], x.l.tokens[i].s, 0.12));
      cue(tIn + 0.05, "blip", 0.3);
    });
    if (endT != null) anim(th.items.map((x) => x.b), [{ opacity: 0 }], endT, 0.35, { fill: "forwards" });
  }

  /* ---------- boot: phone slides up, splash shows the channel ---------- */
  anim(phone, [{ translate: "0 1150px" }, { translate: "0 0" }], b0 - 0.2, 1.25, { ease: "springSoft" });
  anim(pfloat, [{ rotate: "-9deg" }, { rotate: "0deg" }], b0 - 0.2, 1.4, { ease: "springSoft" });
  loop(pfloat, [{ translate: "0 0" }, { translate: "0 -9px" }, { translate: "0 0" }], 0, 5.2);
  cue(b0, "whoosh", 0.9);
  anim(spLogo, [{ opacity: 0, scale: 0.3, rotate: "-20deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], b0 + 0.45, 0.7, { ease: "spring" });
  cue(b0 + 0.5, "pop", 0.7);
  anim(spWords, [{ opacity: 0, translate: "0 24px", filter: "blur(6px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], b0 + 0.7, 0.5, { stagger: 0.09 });
  anim(spDate, [{ opacity: 0 }, { opacity: 1 }], b0 + 1.0, 0.4);
  K.$$("i", spDots).forEach((d, k) => loop(d, [{ opacity: 0.35, scale: 0.8 }, { opacity: 1, scale: 1.15 }, { opacity: 0.35, scale: 0.8 }], k * 0.2, 0.9));
  anim(wKick, [{ opacity: 0, translate: "0 -14px" }, { opacity: 1, translate: "0 0" }], b0 + 0.3, 0.5);
  anim(wWords, [{ opacity: 0, translate: "0 40px", filter: "blur(8px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], b0 + 0.45, 0.6, { stagger: 0.08 });
  anim(wSub, [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], b0 + 0.9, 0.5);
  anim(wTiles, [{ opacity: 0, scale: 0.6, rotate: "-6deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], b0 + 1.05, 0.6, { stagger: 0.1, ease: "spring" });
  wTiles.forEach((tl, k) => loop(tl, [{ translate: "0 0" }, { translate: "0 -6px" }, { translate: "0 0" }], b0 + 1.8 + k * 0.4, 3.2));
  [qcard, prepR, boardR, recapR, notif, endline].forEach((el) => set(el, { opacity: 0, visibility: "hidden" }, 0));
  sheets.forEach((dt) => set(dt.d, { visibility: "hidden" }, 0));
  scene(b0, 0, 0);

  /* ---------- intro: owl appears as the app avatar, then pops out ---------- */
  const i0 = intro.start;
  const l0 = intro.lines[0];
  const pop = Math.max(i0 + 1.35, Math.min(i0 + 1.7, l0.start - 0.1));
  anim(welcome, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -50px" }], pop - 0.5, 0.4, { ease: "in", fill: "forwards" });
  set(welcome, { visibility: "hidden" }, pop - 0.08);
  anim(scSplash, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.12 }], i0 + 0.05, 0.5, { ease: "in", fill: "forwards" });
  set(scSplash, { visibility: "hidden" }, i0 + 0.6);
  set(scHome, { visibility: "visible" }, i0);
  anim(scHome, [{ opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1 }], i0 + 0.15, 0.55);
  curScreen = scHome;
  sbarColor("#17171f", i0 + 0.25);
  anim([avatar, hmName, hmSub, hmBell, hmGreet, search, hmChips, hmH6, feat, ...hRows.map((r) => r.r)], [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "0 0" }], i0 + 0.3, 0.5, { stagger: 0.05 });
  if (featImg) kenBurns(featImg, i0, 30, { from: 1.2, to: 1.04 });
  set(kb, { translate: "0 340px" }, 0);
  host.place(0, 0.001, avRect.cx, avRect.cy, 0.66);
  set(avIni, { opacity: 0 }, 0);
  host.assemble(i0 + 0.55);
  anim(avRing, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.8 }], pop - 0.05, 0.6, { fill: "forwards" });
  haptic(pop - 0.05);
  host.place(pop, 0.9, 905, 500, 1.5, "springSoft");
  host.hop(pop + 0.75);
  cue(pop, "pop", 0.9);
  cue(pop + 0.05, "whoosh", 0.6);
  anim(avIni, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], pop + 0.4, 0.45, { ease: "spring" });
  playThread(thIntro, 620, ws.start + 0.1, { keep: 3 });
  if (intro.lines[1]) {
    const L = intro.lines[1].tokens;
    host.morph(L[Math.floor(L.length * 0.35)].s, "news").morph(L[Math.floor(L.length * 0.55)].s, "search").morph(L[Math.floor(L.length * 0.75)].s, "chart");
  }
  if (intro.lines[2]) host.morph(intro.lines[2].start - 0.2, "owl").hop(intro.lines[2].start + 0.5);
  scene(i0, -60, 30);

  /* ---------- workspace: prompt typed into the app search bar ---------- */
  const w0 = ws.start;
  host.place(w0 + 0.1, 0.9, DOCK.x, DOCK.y, DOCK.s, "springSoft");
  set(qcard, { visibility: "visible" }, w0 + 0.2);
  anim(qcard, [{ opacity: 0, translate: "160px 40px", rotate: "5deg", scale: 0.92 }, { opacity: 1, translate: "0 0", rotate: "0deg", scale: 1 }], w0 + 0.3, 0.9, { ease: "springSoft" });
  cue(w0 + 0.3, "whoosh", 0.6);
  anim([qChips, qH2, qSugg, qStat, qGo], [{ opacity: 0, translate: "0 18px" }, { opacity: 1, translate: "0 0" }], w0 + 0.8, 0.5, { stagger: 0.08 });
  anim(qChipEls, [{ scale: 0.6 }, { scale: 1 }], w0 + 0.85, 0.5, { stagger: 0.06, ease: "spring" });
  const typing = ws.typing;
  const tStart = typing[0];
  const tEnd = typing[typing.length - 1];
  const tap = Math.max(w0 + 1.0, tStart - 0.75);
  cur.to(0, 0.001, 1500, 1150);
  cur.to(w0 + 0.4, 0.01, 1300, 1120).show(w0 + 0.45);
  cur.to(tap - 0.6, 0.6, searchRect.x + searchRect.w * 0.62, searchRect.cy + 6).click(tap);
  haptic(tap);
  anim(sRing, [{ opacity: 0 }, { opacity: 1 }], tap + 0.05, 0.25);
  anim(kb, [{ translate: "0 340px" }, { translate: "0 0" }], tap + 0.12, 0.5, { ease: "out" });
  cue(tap + 0.15, "whoosh", 0.4);
  cur.to(tap + 0.35, 0.7, 730, 760);
  set(sPh, { opacity: 0 }, tStart);
  const keyFor = (ch) => {
    const c = ch.toLowerCase();
    if (keys[c]) return keys[c];
    if (ch === " ") return keys.space;
    return keys.num;
  };
  Object.values(keys).forEach((kk) => set(kk.lit, { opacity: 0 }, 0));
  typing.forEach((tt, k) => {
    const ch = B.prompt[k] || " ";
    const kk = keyFor(ch);
    anim(kk.lit, [{ opacity: 0.95 }, { opacity: 0 }], tt, 0.28, { fill: "forwards" });
    anim(kk.k, [{ scale: 1 }, { scale: 1.14 }, { scale: 1 }], tt - 0.02, 0.22, { ease: "inOut" });
    if (ch !== ch.toLowerCase()) anim(keys.shift.lit, [{ opacity: 0.8 }, { opacity: 0 }], tt - 0.08, 0.25, { fill: "forwards" });
    cue(tt, "key", 0.7);
  });
  hook((t) => {
    let k = 0;
    while (k < typing.length && typing[k] <= t) k++;
    const txt = B.prompt.slice(0, k);
    sTxt.textContent = txt;
    qTxt.textContent = txt;
    const blink = t < tap ? 0 : t <= tEnd + 0.4 || Math.floor(t * 2.2) % 2 === 0 ? 1 : 0;
    sCaret.style.opacity = blink;
    qCaret.style.opacity = t < tStart - 0.3 ? 0 : blink;
  });
  host.morph(tStart - 0.3, "search");
  const press = tEnd + 0.45;
  cur.to(press - 0.6, 0.5, retRect.cx + 6, retRect.cy + 4).click(press);
  haptic(press);
  anim(keys.ret.k, [{ scale: 1 }, { scale: 0.9 }, { scale: 1 }], press - 0.04, 0.26, { ease: "inOut" });
  anim(qGo, [{ scale: 1 }, { scale: 0.92 }, { scale: 1.04 }, { scale: 1 }], press - 0.03, 0.4, { ease: "inOut" });
  anim(kb, [{ translate: "0 340px" }], press + 0.3, 0.45, { ease: "in", fill: "forwards" });
  anim(sRing, [{ opacity: 0 }], press + 0.3, 0.3, { fill: "forwards" });
  cam.to(tStart - 0.6, 0.9, 1.03, 900, 560);
  cam.to(press + 0.25, 0.9, 1, 960, 540);
  playThread(thDock, 190, T("sec-0").start + 0.9, { keep: 2 });
  scene(w0, -120, -40);

  /* ---------- prep: feed scrolls, loader fills ---------- */
  const p0 = pr.start;
  const p1 = pr.end;
  go(scPrep, p0 + 0.05);
  anim(qcard, [{ opacity: 1, translate: "0 0", scale: 1 }, { opacity: 0, translate: "0 -60px", scale: 0.96 }], p0, 0.35, { ease: "in", fill: "forwards" });
  set(qcard, { visibility: "hidden" }, p0 + 0.38);
  set(prepR, { visibility: "visible" }, p0 + 0.2);
  anim(prepR, [{ opacity: 0 }, { opacity: 1 }], p0 + 0.2, 0.3);
  anim([prT, prS], [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "0 0" }], p0 + 0.4, 0.55, { stagger: 0.1 });
  anim(pdial, [{ opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1 }], p0 + 0.4, 0.8, { ease: "springSoft" });
  anim(K.$("svg", pdial), [{ rotate: "-40deg" }, { rotate: "0deg" }], p0 + 0.4, 1.0, { ease: "springSoft" });
  const work0 = p0 + 0.7;
  const work1 = p1 - 1.3;
  const per = (work1 - work0) / steps.length;
  anim(steps.map((s) => s.el), [{ opacity: 0, translate: "40px 0" }, { opacity: 1, translate: "0 0" }], p0 + 0.45, 0.5, { stagger: 0.08 });
  steps.forEach((st, i) => {
    const a = work0 + i * per;
    const b = a + per;
    set(st.spin, { opacity: 0 }, 0);
    set(st.done, { opacity: 0 }, 0);
    anim(st.sbg, [{ opacity: 0, scale: 0.95 }, { opacity: 1, scale: 1 }], a, 0.35, { ease: "spring" });
    set(st.spin, { opacity: 1 }, a);
    loop(st.spin, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 0.8, { ease: "linear" });
    set(st.spin, { visibility: "hidden" }, b);
    anim(st.done, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], b, 0.35, { ease: "spring" });
    anim(st.donePath, [{ strokeDashoffset: 22 }, { strokeDashoffset: 0 }], b + 0.1, 0.3);
    anim(st.sbg, [{ opacity: 1 }, { opacity: 0 }], b + 0.4, 0.5);
    cue(b, "tick", 0.6);
    host.morph(a + 0.05, st.shape);
    hook((t) => (st.ct.textContent = t < a ? "–" : `${Math.round(easeOut(prog(t, a, b)) * st.n)}/${st.n}`));
  });
  host.morph(work1 + 0.35, "check").morph(p1 - 0.25, "owl");
  anim(parc, [{ strokeDashoffset: pcirc }, { strokeDashoffset: 0 }], work0, work1 - work0 + 0.4, { ease: "inOut" });
  anim(ppArc, [{ strokeDashoffset: PPC }, { strokeDashoffset: 0 }], work0, work1 - work0 + 0.4, { ease: "inOut" });
  anim(ppBar, [{ scale: "0 1" }, { scale: "1 1" }], work0, work1 - work0 + 0.4, { ease: "inOut" });
  ptks.forEach((tk, i) => anim(tk, [{ stroke: "#d6d4e2" }, { stroke: K.ACCENT }], work0 + (i / ptks.length) * (work1 - work0 + 0.4), 0.2));
  const LABS = steps.map((s) => s.b);
  hook((t) => {
    const q = easeInOut(prog(t, work0, work1 + 0.4));
    const pct = Math.round(q * 100);
    pv.textContent = pct;
    ppPct.textContent = pct + "%";
    const lab = q >= 1 ? tr("Ready") : t < work0 ? tr("Preparing") : LABS[Math.min(LABS.length - 1, Math.floor(prog(t, work0, work1) * steps.length))];
    plab.textContent = lab;
    ppLab.textContent = lab;
  });
  cue(work1 + 0.45, "chime", 0.8);
  anim(pdial, [{ scale: 1 }, { scale: 1.06 }, { scale: 1 }], work1 + 0.4, 0.5, { ease: "inOut" });
  haptic(work1 + 0.4, 0.6);
  const scrollMax = Math.max(0, fCards.length * 108 - 600);
  anim(feedList, [{ translate: "0 0" }, { translate: `0 ${-scrollMax}px` }], work0, work1 - work0 + 1.0, { ease: "inOut" });
  anim(fCards.slice(0, 6).map((f) => f.c), [{ opacity: 0, translate: "0 40px", scale: 0.92 }, { opacity: 1, translate: "0 0", scale: 1 }], p0 + 0.45, 0.5, { stagger: 0.07, ease: "springSoft" });
  fCards.forEach((f, k) => k % 3 === 0 && cue(work0 + (k / fCards.length) * (work1 - work0), "blip", 0.3));
  anim(srcH, [{ opacity: 0 }, { opacity: 1 }], p0 + 1.0, 0.4);
  anim(sChips, [{ opacity: 0, translate: "0 16px", scale: 0.8 }, { opacity: 1, translate: "0 0", scale: 1 }], p0 + 1.2, 0.45, { stagger: Math.min(0.5, (work1 - p0 - 1.5) / Math.max(1, sChips.length)), ease: "spring" });
  scene(p0, -40, 60);

  /* ---------- board: the stack fans out, big cards deal to the right ---------- */
  const bb = bd.start;
  go(scBoard, bb + 0.05);
  anim([bdK, bdT, bdPill], [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], bb + 0.2, 0.45, { stagger: 0.07 });
  pcards.forEach((p, i) => {
    anim(p.c, [{ translate: `0 ${-i * STEP}px`, rotate: "0deg", scale: 0.95 }, { translate: "0 0", rotate: `${PROT[i]}deg`, scale: 1 }], bb + 0.45 + i * 0.08, 0.75, { ease: "springSoft" });
    set(p.done, { opacity: 0 }, 0);
  });
  cue(bb + 0.5, "whoosh", 0.5);
  anim(prepR, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -60px" }], bb, 0.35, { ease: "in", fill: "forwards" });
  set(prepR, { visibility: "hidden" }, bb + 0.38);
  set(boardR, { visibility: "visible" }, bb + 0.3);
  anim(boardR, [{ opacity: 0 }, { opacity: 1 }], bb + 0.3, 0.3);
  anim(brK, [{ opacity: 0 }, { opacity: 1 }], bb + 0.42, 0.4);
  anim(brTW, [{ opacity: 0, translate: "0 36px" }, { opacity: 1, translate: "0 0" }], bb + 0.45, 0.6, { stagger: 0.09 });
  anim(brSt, [{ opacity: 0, translate: "30px 0" }, { opacity: 1, translate: "0 0" }], bb + 0.7, 0.5);
  anim([...brAvs.children], [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], bb + 0.8, 0.4, { stagger: 0.06, ease: "spring" });
  rcards.forEach((rc, i) => {
    const pr2 = pcRects[i];
    const r = rcRects[i];
    const a = bb + 0.8 + i * 0.13;
    anim(rc.c, [{ opacity: 0, translate: `${pr2.cx - r.cx}px ${pr2.cy - r.cy}px`, scale: 0.45, rotate: "-14deg" }, { opacity: 1, translate: "0 0", scale: 1, rotate: `${rc.rot}deg` }], a, 0.85, { ease: "springSoft" });
    cue(a + 0.1, "pop", 0.4);
    anim([...rc.c.children].filter((e) => e !== rc.img?.el && e !== rc.hl && e !== rc.done), [{ opacity: 0 }, { opacity: 1 }], a + 0.55, 0.35);
    set(rc.done, { opacity: 0 }, 0);
    if (rc.img) kenBurns(rc.img, a, total - a, { from: 1.15, to: 1.0 });
  });
  const L1 = bd.lines[0];
  (L1.marks || []).forEach((mk) => {
    const ci = B.sections.findIndex((s) => s.id === mk.key);
    if (ci < 0) return;
    const r = rcRects[ci];
    const t = (L1.tokens[mk.at] || L1.tokens[0]).s;
    cur.to(t - 0.55, 0.55, r.x + r.w * 0.6, r.y + r.h * 0.56);
    anim(rcards[ci].hl, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], t - 0.05, 1.3, { ease: "inOut" });
    anim(rcards[ci].c, [{ scale: 1 }, { scale: 1.035 }, { scale: 1 }], t - 0.05, 0.6, { ease: "inOut" });
    anim(pcards[ci].c, [{ translate: "0 0" }, { translate: "16px 0" }, { translate: "0 0" }], t - 0.05, 0.7, { ease: "inOut" });
    haptic(t, 0.5);
    cue(t, "tick", 0.35);
  });
  host.morph(L1.start + 0.2, "eye").morph(bd.end - 0.6, "owl");
  scene(bb, 40, -30);

  /* ---------- sections: tap a card, it flies out and expands into the sheet ---------- */
  B.sections.forEach((s, i) => {
    const blk = T(`sec-${i}`);
    const S = blk.start;
    const Eend = blk.end;
    const dt = sheets[i];
    const pc = pcards[i];
    const rc = rcards[i];
    const ss = scSecs[i];
    const cr = pcRects[i];
    const dr = dt.rect;
    // tap the card in the phone
    const tapT = S + 0.95;
    cur.to(S + 0.1, 0.75, cr.x + cr.w * 0.62, cr.y + Math.min(cr.h, STEP) * 0.5);
    cur.click(tapT);
    anim(pc.c, [{ translate: "0 0", scale: 1 }, { translate: "0 -10px", scale: 1.03 }], S + 0.65, 0.3, { ease: "out" });
    anim(rc.hl, [{ opacity: 0 }, { opacity: 1 }], S + 0.65, 0.3);
    haptic(tapT);
    const ex0 = tapT + 0.08;
    anim(pc.c, [{ opacity: 1 }, { opacity: 0 }], ex0, 0.1, { fill: "forwards" });
    set(pc.c, { translate: "0 0", scale: 1 }, ex0 + 0.12);
    // the sheet starts as the card and springs open
    set(dt.d, { visibility: "visible" }, ex0);
    anim(
      dt.d,
      [
        { translate: `${cr.cx - dr.cx}px ${cr.cy - dr.cy}px`, scale: `${cr.w / dr.w} ${cr.h / dr.h}`, rotate: `${PROT[i] - 7}deg`, borderRadius: "60px" },
        { translate: "0px 0px", scale: "1 1", rotate: "0deg", borderRadius: "48px" },
      ],
      ex0,
      0.95,
      { ease: "springSoft" }
    );
    anim(dt.face, [{ opacity: 1 }, { opacity: 0 }], ex0 + 0.5, 0.35);
    set(dt.face, { visibility: "hidden" }, ex0 + 0.9);
    cue(ex0, "whoosh", 0.9);
    cue(ex0 + 0.55, "pop", 0.4);
    // board fades back; phone shrinks and shows the section screen
    anim(boardR, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.95 }], ex0 + 0.05, 0.5, { fill: "forwards" });
    phoneTo(ex0 + 0.1, "S");
    go(ss.sc, ex0 + 0.3);
    scene(ex0, 120 + (i % 2) * 60, 40 - (i % 3) * 30);
    const ci0 = ex0 + 0.6;
    anim([dt.label, dt.count, dt.next], [{ opacity: 0, translate: "0 -14px" }, { opacity: 1, translate: "0 0" }], ci0, 0.45, { stagger: 0.07 });
    anim(dt.wash, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], ci0, 1.4);
    anim(dt.tx.titleSpans, [{ opacity: 0, translate: "0 28px" }, { opacity: 1, translate: "0 0" }], ci0 + 0.1, 0.55, { stagger: 0.035 });
    dt.tx.paras.forEach((p, k) => anim(p.p, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], ci0 + 0.4 + k * 0.1, 0.5));
    anim([...dt.vis.children].filter((c) => !c.classList.contains("twist-card")), [{ opacity: 0, translate: "60px 0", scale: 0.92 }, { opacity: 1, translate: "0 0", scale: 1 }], ci0 + 0.3, 0.7, { stagger: 0.12, ease: "springSoft" });
    [...dt.vis.children].forEach((_, k) => cue(ci0 + 0.35 + k * 0.12, "pop", 0.25));
    if (dt.trendImg) kenBurns(dt.trendImg, ci0, Eend - ci0, { from: 1.2, to: 1.05 });
    if (dt.fillImg) kenBurns(dt.fillImg, ci0, Eend - ci0, { from: 1.18, to: 1.03 });
    const tl0 = dt.tx.tLine.start;
    anim(dt.progFill, [{ scale: "0 1" }, { scale: "1 1" }], tl0, Eend - 1.6 - tl0, { ease: "linear" });
    anim(ss.rp, [{ strokeDashoffset: RC }, { strokeDashoffset: 0 }], tl0, Eend - 1.6 - tl0, { ease: "linear" });
    K.karaokeText(dt.tx, s.color);
    // the owl jumps into the phone and becomes the section icon
    host.place(ex0 + 0.35, 0.85, ringS.x, ringS.y, 0.98, "springSoft");
    host.morph(tl0 - 0.1, K.KIND_SHAPE[s.kind]);
    host.react(tl0 + 0.15, v3React(s));
    host.wiggle(dt.tx.paras[1] ? dt.tx.paras[1].line.start : dt.tx.tLine.end);
    host.morph(Eend - 1.6, "owl");
    K.playCues(s, dt.tx, dt.items, cur, Eend - 1.7, { fallbackT: ci0 + 0.8, fx: 0.86 });
    // punch lines: a sticker slaps onto the sheet, the phone buzzes
    dt.bt.punch.forEach((p, k) => {
      v3PlayStamp(p.stamp, p.line, v3NextStart(blk, p.line), { host, shake: camEl, amp: 8, rot: k % 2 ? 4 : -5, react: s.kind === "market" && s.visual.changePct < 0 ? "oops" : ["wow", "fire", "yay"][(i + k) % 3], burst: { x: 662, y: 500 } });
      haptic(p.line.start, 1.2);
    });
    if (dt.bt.impact) v3ShowCard(dt.bt.impact, ci0 + 0.55, { from: "0 30px", sound: "pop" });
    if (dt.bt.next) {
      v3ShowCard(dt.bt.next, dt.bt.next.line.start - 0.3, { from: "-80px 0" });
      anim(dt.next, [{ scale: 1 }, { scale: 1.12 }, { scale: 1 }], dt.bt.next.line.start + 0.2, 0.5, { ease: "inOut" });
    }
    if (s.kind === "twist") {
      const sl = v3Twist(dt.d, s, dt.tx, dt.bt, { host, shake: camEl, burst: { x: 1070, y: 300 } });
      haptic(sl, 2);
    }
    // "Next": the card is swiped away
    const cl = Eend - 1.5;
    cur.to(cl, 0.55, dt.nextRect.cx, dt.nextRect.cy + 4).click(cl + 0.62);
    anim(dt.next, [{ scale: 1 }, { scale: 0.9 }, { scale: 1 }], cl + 0.58, 0.25, { ease: "inOut" });
    const co = cl + 0.72;
    anim(dt.d, [{ translate: "0px 0px", rotate: "0deg", opacity: 1 }, { translate: "110px 10px", rotate: "2deg", opacity: 0.3, offset: 0.25 }, { translate: "700px 70px", rotate: "10deg", opacity: 0, offset: 0.6 }, { translate: "1300px 120px", rotate: "16deg", opacity: 0 }], co, 0.6, { ease: "in", fill: "forwards" });
    set(dt.d, { visibility: "hidden" }, co + 0.7);
    cue(co, "whoosh", 0.9);
    phoneTo(co + 0.15, "A");
    go(scBoard, co + 0.2, -1);
    host.place(co + 0.1, 0.8, DOCK.x, DOCK.y, DOCK.s, "springSoft");
    anim(pc.c, [{ opacity: 0, translate: "-80px 0" }, { opacity: 1, translate: "0 0" }], co + 0.55, 0.5, { ease: "springSoft" });
    anim(pc.done, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], co + 0.85, 0.4, { ease: "spring" });
    anim(boardR, [{ opacity: 0, scale: 0.95 }, { opacity: 1, scale: 1 }], co + 0.45, 0.55, { fill: "forwards" });
    anim(rc.hl, [{ opacity: 0 }], co, 0.01);
    anim(rc.done, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], co + 0.7, 0.4, { ease: "spring" });
    cue(co + 0.75, "tick", 0.6);
    scene(co, 40, -30);
  });

  /* ---------- recap: three stacked takeaway cards ---------- */
  const rc0 = T("recap").start;
  const rcEnd = T("recap").end;
  anim(boardR, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -60px" }], rc0, 0.35, { ease: "in", fill: "forwards" });
  set(boardR, { visibility: "hidden" }, rc0 + 0.38);
  go(scRecap, rc0 + 0.1);
  anim(K.$(".rp", rcRing), [{ strokeDashoffset: RC }, { strokeDashoffset: 0 }], rc0 + 0.4, 1.4, { ease: "inOut" });
  rcRows.forEach((r, k) => anim(r.querySelector(".ico"), [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], rc0 + 0.6 + k * 0.12, 0.35, { ease: "spring" }));
  host.place(rc0 + 0.3, 0.9, rcRingRect.cx, rcRingRect.cy, 0.98, "springSoft").morph(rc0 + 1.1, "check").morph(rcEnd - 0.8, "owl");
  set(recapR, { visibility: "visible" }, rc0 + 0.3);
  anim(recapR, [{ opacity: 0 }, { opacity: 1 }], rc0 + 0.3, 0.3);
  anim(rrK, [{ opacity: 0 }, { opacity: 1 }], rc0 + 0.42, 0.4);
  anim(rrTW, [{ opacity: 0, translate: "0 36px" }, { opacity: 1, translate: "0 0" }], rc0 + 0.45, 0.6, { stagger: 0.07 });
  tkCards.forEach((r, k) => {
    const a = rc0 + 0.7 + k * 0.2;
    anim(r.r, [{ opacity: 0, translate: "80px 120px", rotate: "9deg", scale: 0.9 }, { opacity: 1, translate: "0 0", rotate: `${r.rot}deg`, scale: 1 }], a, 0.9, { ease: "springSoft" });
    cue(a + 0.05, "whoosh", 0.4);
    K.karaoke(r.spans, r.boxes, r.mk, r.line, { color: "var(--accent-ink)" });
    anim(r.r, [{ scale: 1 }, { scale: 1.02 }, { scale: 1 }], r.line.start - 0.1, 0.6, { ease: "inOut" });
    const rr = tkRects[k];
    cur.to(r.line.start - 0.5, 0.6, rr.x + 80, rr.y + 76);
    haptic(r.line.start - 0.05, 0.5);
  });
  scene(rc0, -80, -20);

  /* ---------- outro: notification-style subscribe ---------- */
  const o0 = ou.start;
  anim(recapR, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -60px" }], o0, 0.35, { ease: "in", fill: "forwards" });
  set(recapR, { visibility: "hidden" }, o0 + 0.38);
  go(scLock, o0 + 0.15);
  sbarColor("#ffffff", o0 + 0.3);
  host.place(o0 + 0.35, 1.0, 1000, 300, 1.35, "springSoft");
  haptic(o0 + 0.35);
  cue(o0 + 0.4, "pop", 0.8);
  for (let t = o0 + 1.4; t < total - 1.2; t += 1.35) host.wiggle(t);
  cur.to(o0 + 0.3, 0.9, 1500, 960);
  playThread(thOut, 330, null, { keep: 2 });
  if (cmt) {
    v3PlayComment(cmt, ou.lines[ou.lines.length - 1].start - 0.75, { host });
    cur.to(ouL0.end - 0.75, 0.6, cmtLike.cx, cmtLike.cy + 4).click(ouL0.end - 0.1, "pop");
  }
  const last = ou.lines[ou.lines.length - 1];
  const si = last.tokens.findIndex((t) => /subscri|सब्सक्राइब/i.test(t.w));
  const subT = si >= 0 ? last.tokens[si].e : last.end;
  const nIn = Math.max(o0 + 0.8, last.start - 0.5);
  set(notif, { visibility: "visible" }, nIn);
  anim(notif, [{ opacity: 0, translate: "0 -90px", scale: 0.9 }, { opacity: 1, translate: "0 0", scale: 1 }], nIn, 0.75, { ease: "springSoft" });
  anim(lkNote, [{ opacity: 0, translate: "0 -60px", scale: 0.9 }, { opacity: 1, translate: "0 0", scale: 1 }], nIn + 0.1, 0.7, { ease: "springSoft" });
  anim(lkWid, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], o0 + 0.6, 0.6, { ease: "out" });
  anim(lkWid, [{ translate: "0 0" }, { translate: "0 14px" }], nIn + 0.1, 0.5, { ease: "out", fill: "forwards" });
  haptic(nIn + 0.1);
  cue(nIn, "chime", 0.5);
  cur.to(subT - 0.65, 0.6, subRect.cx + 30, subRect.cy + 8).click(subT + 0.1);
  anim(ntBtn, [{ scale: 1 }, { scale: 0.92 }, { scale: 1.05 }, { scale: 1 }], subT + 0.05, 0.45, { ease: "inOut" });
  anim(subBtn, [{ opacity: 1 }, { opacity: 0 }], subT + 0.15, 0.2, { fill: "forwards" });
  anim(subOn, [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], subT + 0.15, 0.35, { ease: "spring" });
  cue(subT + 0.2, "chime", 0.8);
  host.morph(subT + 0.2, "check").hop(subT + 0.3).morph(subT + 1.4, "owl");
  set(endline, { visibility: "visible" }, subT + 0.6);
  anim(endline, [{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], subT + 0.6, 0.6);
  scene(o0, 0, 0);
  anim(camEl, [{ opacity: 1, filter: "blur(0px)" }, { opacity: 0, filter: "blur(8px)" }], total - 0.9, 0.9, { ease: "linear", fill: "forwards" });
  void clamp;
  void qGoRect;

  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
