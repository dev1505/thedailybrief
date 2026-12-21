/* Fanpulse: movie fan reactions cut like a live esports / match broadcast.
   The screen is an arena with two team colours (one per film, or fans vs critics). A scoreboard runs along the
   top: team A | the FAN PULSE tug-of-war meter | team B. The meter swings toward whichever side the narration is
   talking about. The big "jumbotron" in the middle shows the pictures, player cards for the cast, score dials for
   the numbers, post-style cards for the headlines (real sources only, no made-up posts or counts), a leaderboard
   for lists, "ROUND 0X" cards for each section, a slam card for the twist and a VERDICT card at the end.
   Reactions (hearts, flames, wow faces, drawn in SVG) stream up the jumbotron edge and burst when the host reacts.
   Captions run as karaoke in the lower strip; the host is the commentator in its booth in the bottom corner.
   Shorts/Reels run on the shared vertical engine in the "fanpulse" skin (themes/vertical). */
(async function () {
  const { anim, set, loop, hook, cue, clamp } = E;
  const { B, T, LINES, total, IMG, h, esc, icon } = K;
  const HI_TR = { Round: "राउंड", rounds: "राउंड", "Fan pulse": "फैन पल्स", Fans: "फैंस", Critics: "क्रिटिक्स", "The verdict": "फैसला", "Your call": "आप बताइए", Live: "लाइव", "Plot twist": "प्लॉट ट्विस्ट", Matchday: "मैच डे", "Final whistle": "फाइनल सीटी", Comment: "कमेंट" };
  const tr = (s) => (B.lang === "hi" && HI_TR[s] ? HI_TR[s] : K.tr(s));
  const stage = K.$("#stage");
  const has = (s) => !!(s && IMG[s]);
  const pad2 = (n) => String(n).padStart(2, "0");
  const plain = (s) => String(s ?? "").replace(/\*\*/g, "").replace(/~/g, "");

  /* ---------- per-video look ---------- */
  const PAL = K.pick("fp-pal", [
    ["#ff3d5a", "#21d4fd"],
    ["#ff8a00", "#8a6bff"],
    ["#c6ff00", "#ff2bd6"],
    ["#ffcf00", "#00e0a4"],
  ]);
  const ARENA = K.pick("fp-arena", ["grid", "rays", "dots"]);
  const CARD = K.pick("fp-card", ["glass", "solid", "outline"]);
  const MIR = !!K.S.mirror; // host booth on the left, captions on the right
  document.documentElement.classList.add(`fp-arena-${ARENA}`, `fp-card-${CARD}`, MIR ? "fp-host-l" : "fp-host-r");
  const [CA, CB] = PAL;
  document.documentElement.style.setProperty("--fa", CA);
  document.documentElement.style.setProperty("--fb", CB);
  const INK = "#f6f7fb";
  const DIM = "rgba(246,247,251,0.42)";

  /* ---------- brief lines by id ---------- */
  const BL = {};
  (function walk(o) {
    if (!o || typeof o !== "object") return;
    if (Array.isArray(o)) return o.forEach(walk);
    if (typeof o.id === "string" && typeof o.text === "string" && !BL[o.id]) BL[o.id] = o;
    Object.values(o).forEach(walk);
  })(B);
  const slotsOf = (id) => [].concat(BL[id]?.slot ?? []).map(String).filter(has);
  const POOL = Object.keys(IMG);
  const poolPic = (k) => (POOL.length ? POOL[(k + Math.floor(K.vr("pool") * POOL.length)) % POOL.length] : null);
  const lineText = (l) => plain(BL[l.id]?.text ?? l.tokens.map((t) => t.w).join(" ")).replace(/,(?=\d)/g, "");
  const numKey = (big) => (String(big).replace(/,(?=\d)/g, "").match(/\d+(\.\d+)?/) || [null])[0];
  function says(l, big) {
    const k = numKey(big);
    const txt = lineText(l);
    if (k) return new RegExp(`(^|[^\\d.])${k.replace(".", "\\.")}(?![\\d])`).test(txt);
    const w = plain(big).trim();
    return w.length >= 4 && txt.toLowerCase().includes(w.toLowerCase());
  }
  function saidAt(l, big) {
    const k = numKey(big) || plain(big).split(/\s+/)[0];
    const tk = l.tokens.find((x) => x.w.replace(/,(?=\d)/g, "").toLowerCase().includes(String(k).toLowerCase()));
    return tk ? tk.s : l.start;
  }
  const isCount = (big) => /\d/.test(String(big)) && String(big).length <= 12;
  /** a share for the score dial: "87%" → .87, "8.1/10" → .81; null when the number is not a share */
  function shareOf(big) {
    const s = String(big).replace(/,/g, "");
    let m = s.match(/(\d+(\.\d+)?)\s*%/);
    if (m) return clamp(+m[1] / 100, 0, 1);
    m = s.match(/(\d+(\.\d+)?)\s*\/\s*(\d+)/);
    if (m && +m[3] > 0) return clamp(+m[1] / +m[3], 0, 1);
    return null;
  }

  /* ---------- reaction icons (drawn, no emoji font, no platform logos) ---------- */
  const EMO = {
    heart: `<svg viewBox="0 0 32 32"><path d="M16 28 4.5 16.6A7 7 0 0 1 16 7.4a7 7 0 0 1 11.5 9.2Z" fill="#ff3d6e"/><path d="M9 11a3 3 0 0 1 3-2" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7"/></svg>`,
    fire: `<svg viewBox="0 0 32 32"><path d="M16 3c1 6 8 8 8 16a8 8 0 0 1-16 0c0-4 2-6 3-8 1 3 2 4 3 4 0-5 0-8 2-12Z" fill="#ff7a1a"/><path d="M16 15c1 3 4 4 4 8a4 4 0 0 1-8 0c0-2 1-3 2-4 .5 1.5 1 2 1.6 2 0-2.4-.4-4 .4-6Z" fill="#ffd23d"/></svg>`,
    wow: `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#ffd23d"/><circle cx="11" cy="13" r="2.2" fill="#2a1a00"/><circle cx="21" cy="13" r="2.2" fill="#2a1a00"/><ellipse cx="16" cy="22" rx="3.2" ry="4" fill="#2a1a00"/></svg>`,
    lol: `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#ffd23d"/><path d="M8.5 13.5q2.5-3 5 0M18.5 13.5q2.5-3 5 0" stroke="#2a1a00" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M9 18h14a7 7 0 0 1-14 0Z" fill="#2a1a00"/><path d="M11.5 21.5h9" stroke="#ff6b6b" stroke-width="2"/></svg>`,
    star: `<svg viewBox="0 0 32 32"><path d="m16 3 3.9 8.2 8.9 1.1-6.6 6.1 1.8 8.8L16 22.8l-8 4.4 1.8-8.8-6.6-6.1 8.9-1.1Z" fill="#ffe14d"/></svg>`,
    skull: `<svg viewBox="0 0 32 32"><path d="M16 4C9 4 5 9 5 14.5c0 3.4 1.6 5.6 3.5 7V26h15v-4.5c1.9-1.4 3.5-3.6 3.5-7C27 9 23 4 16 4Z" fill="#eef0f6"/><circle cx="11.5" cy="15" r="3" fill="#1a1c24"/><circle cx="20.5" cy="15" r="3" fill="#1a1c24"/><path d="M14.5 21h3l-1.5-2.4Z" fill="#1a1c24"/></svg>`,
  };
  const EMO_KEYS = Object.keys(EMO);

  await K.ready();

  /* ---------- teams ("A vs B" in the topic, else fans vs critics) + the fan meter: swings toward the side the
     narration talks about (shared with the 9:16 skin: K.fanPulse in kit.js) ---------- */
  const FP = K.fanPulse({ tr, lineText });
  const { TEAMS, meterAt } = FP;


  /* =====================================================================================
     layers
     ===================================================================================== */
  const AX = 60, AY = 150, AW = 1800, AH = 700; // the jumbotron (arena screen)
  const bg = h("div", "fp-bg see-through qa-skip", stage);
  h("div", "fp-half a", bg);
  h("div", "fp-half b", bg);
  h("div", "fp-pattern", bg);
  h("div", "fp-floor", bg);
  // scoreboard
  const sb = h("div", "fp-score", stage);
  const tA = h("div", "fp-team a", sb);
  const tB = h("div", "fp-team b", sb);
  h("i", "fp-crest", tA);
  h("i", "fp-crest", tB);
  const nA = h("div", "fp-tn", tA, esc(TEAMS[0]));
  const nB = h("div", "fp-tn", tB, esc(TEAMS[1]));
  const mid = h("div", "fp-mid", sb);
  const midLab = h("div", "fp-midlab", mid);
  const live = h("div", "fp-live", midLab, `<i></i>${esc(tr("Live"))}`);
  const round = h("div", "fp-round", midLab);
  const meter = h("div", "fp-meter", mid);
  const mA = h("div", "fp-mfill a", meter);
  const mB = h("div", "fp-mfill b", meter);
  const knot = h("div", "fp-knot", meter);
  h("div", "fp-mtick see-through qa-skip", meter);
  // arena screen
  const arena = h("div", "fp-arena", stage);
  const shots = h("div", "fp-shots", arena);
  const fx = h("div", "fp-fx see-through qa-skip", arena);
  const stream = h("div", "fp-stream see-through qa-skip", arena);
  const flash = h("div", "fp-flash", fx);
  h("div", "fp-scan", fx);
  // captions + host booth
  const subs = h("div", "fp-subs", stage);
  const booth = h("div", "fp-booth see-through qa-skip", stage);
  const hostLayer = h("div", "fp-hostlayer", stage);
  const host = K.mascot(hostLayer, { size: 150 });
  const pops = h("div", "fp-pops see-through qa-skip", stage);
  K.setRoot(stage);
  K.fit(nA, { maxW: 430, maxH: 72, max: 38, min: 18 });
  K.fit(nB, { maxW: 430, maxH: 72, max: 38, min: 18 });

  /* ---------- time gates + fx as pure functions of time ---------- */
  const GATE = new Map();
  const gate = (el, a, b) => {
    if (!GATE.has(el)) GATE.set(el, []);
    GATE.get(el).push([a, b]);
  };
  const FL = [];
  const flashAt = (t, peak = 0.6, d = 0.25) => FL.push([t, peak, d]);
  function transition(t, o = {}) {
    flashAt(t - 0.02, o.peak ?? 0.5, 0.28);
    if (o.sound !== false) cue(t - 0.05, "whoosh", o.gain ?? 0.45);
  }
  const CH = [];
  const HQ = [];
  const H_ = (t, fn) => HQ.push({ t, fn });

  /* =====================================================================================
     building blocks
     ===================================================================================== */
  function shotEl(cls, a, b) {
    const el = h("div", "fp-shot " + cls, shots);
    gate(el, a, b);
    return el;
  }
  /* owner rule 2026-12-21: the main picture changes every 5–7 s, never sooner: a shot that would bring a new picture
     less than 5 s after the last change keeps the one on screen (the build runs in time order) */
  const HERO_SLOTS = String(B.hero || "").split("|")[1]?.split(",").map((x) => x.trim()).filter(has) || [];
  let MAIN = { slot: null, since: -99 };
  const LAST_ON = new Map(); // slot → when it last became the main picture
  function mainSlot(want, a) {
    if (!has(want)) return want;
    if (MAIN.slot && want !== MAIN.slot && a - MAIN.since < 5) return MAIN.slot;
    // the same picture asked for again after 5 s or more: another one takes over (one not shown in the last 30 s)
    if (want === MAIN.slot && a - MAIN.since >= 5) {
      const alt = [...new Set([...HERO_SLOTS, ...POOL])].find((p) => p !== want && has(p) && !(a - (LAST_ON.get(p) ?? -99) < 30));
      if (alt) want = alt;
    }
    if (want !== MAIN.slot) {
      MAIN = { slot: want, since: a };
      LAST_ON.set(want, a);
    }
    return want;
  }
  /** a picture in a box: close to the box's shape → fills it (upper-biased), else shown whole over a blurred copy */
  function photo(parent, slot, a, b, o = {}) {
    if (!has(slot)) return null;
    if (o.main) slot = mainSlot(slot, a);
    const ar = K.imageAR(slot);
    const bw = o.w || AW;
    const bh = o.h || AH;
    const bar = bw / bh;
    const cover = o.cover ?? Math.min(ar, bar) / Math.max(ar, bar) >= (o.coverAt ?? 0.62);
    const im = K.image(slot, parent, "fp-ph" + (o.cls ? " " + o.cls : ""), cover ? { fit: "cover", position: o.pos || "50% 28%" } : {});
    const dir = K.vr("dir" + slot + a.toFixed(1)) < 0.5 ? -1 : 1;
    const d = Math.max(1, b - a + 0.4);
    anim(im.inner, [{ scale: 1.02, translate: `${-dir}% 0` }, { scale: 1.12, translate: `${dir}% 0` }], a, d, { ease: "linear" });
    if (im.bg) anim(im.bg, [{ scale: 1.3 }, { scale: 1.45 }], a, d, { ease: "linear" });
    return im;
  }
  function words(parent, toks, cls = "fp-w") {
    return toks.map((tk, i) => {
      const sp = h("span", cls + (tk.em ? " em" : ""), parent);
      sp.textContent = tk.w;
      if (i < toks.length - 1) parent.appendChild(document.createTextNode(" "));
      return sp;
    });
  }
  function landWords(spans, toks, o = {}) {
    spans.forEach((sp, i) => {
      const tk = toks[i];
      sp.style.transformOrigin = "0 70%";
      anim(sp, [{ opacity: 0, scale: o.from ?? 1.25, translate: "0 18px" }, { opacity: 1, scale: 1, translate: "0 0" }], Math.max(o.min ?? 0, tk.s - 0.06), o.dur ?? 0.26, { ease: "out" });
    });
  }

  /* ---------- karaoke captions in the lower strip ---------- */
  const SUBW = 1520;
  function subtitle(toks, a, b) {
    if (!toks || !toks.length || !(b > a)) return;
    const el = h("div", "fp-sub", subs);
    const spans = words(el, toks, "w");
    const mk = h("div", "mark", el);
    K.fit(el, { maxW: SUBW - 40, maxH: 128, max: 46, min: 26 });
    el.style.top = Math.round((150 - el.offsetHeight) / 2) + "px";
    const boxes = K.wordBoxes(spans);
    K.karaoke(spans, boxes, mk, { tokens: toks, start: toks[0].s, end: toks[toks.length - 1].e }, { color: "var(--hl)", dim: DIM, ink: INK });
    gate(el, a, b);
    anim(el, [{ opacity: 0, translate: "0 10px" }, { opacity: 1, translate: "0 0" }], a, 0.18);
  }
  const subFor = (l, nextStart) => subtitle(l.tokens, l.start - 0.15, Math.min(nextStart - 0.17, l.end + 0.9));

  /* ---------- reaction stream: icons float up the jumbotron edge (decorative) ---------- */
  const STREAMS = [];
  function reactionStream(a, b, n = null) {
    const k = n ?? Math.max(3, Math.round((b - a) * 2.2));
    for (let i = 0; i < k; i++) {
      const t = a + 0.3 + ((b - a - 0.6) * i) / k;
      if (t + 0.4 > b) break;
      STREAMS.push([t, EMO_KEYS[Math.floor(K.vr("em" + t.toFixed(2)) * EMO_KEYS.length)], K.vr("ex" + t.toFixed(2)), b]);
    }
  }
  /** a burst of reaction icons from a point (stage coordinates) */
  function emojiBurst(x, y, t, n = 7, kinds = null) {
    for (let i = 0; i < n; i++) {
      const e = h("i", "fp-pop", pops, EMO[(kinds || EMO_KEYS)[i % (kinds || EMO_KEYS).length]]);
      const ang = -Math.PI / 2 + (i / (n - 1 || 1) - 0.5) * 2.0;
      const d = 120 + K.vr("bd" + t + i) * 90;
      e.style.left = x - 26 + "px";
      e.style.top = y - 26 + "px";
      anim(e, [
        { opacity: 0, translate: "0 0", scale: 0.3 },
        { opacity: 1, scale: 1.15, offset: 0.2 },
        { opacity: 1, offset: 0.65 },
        { opacity: 0, translate: `${(Math.cos(ang) * d).toFixed(0)}px ${(Math.sin(ang) * d - 40).toFixed(0)}px`, scale: 0.9 },
      ], t + i * 0.04, 1.1, { ease: "out" });
      gate(e, t, t + 1.3);
    }
  }

  /** a picture box held longer than ~8 s takes turns with more pictures (the hero's first), one every ~6 s */
  function photoRun(parent, slot, a, b, o = {}) {
    const n = Math.max(1, Math.floor((b - a) / 5.2));
    if (n === 1) return photo(parent, slot, a, b, o);
    const extra = [...new Set([...HERO_SLOTS, ...POOL])].filter((p) => p !== slot);
    const off = Math.floor(K.vr("run" + a.toFixed(1)) * Math.max(1, extra.length));
    let first = null;
    for (let k = 0; k < n; k++) {
      const ta = a + ((b - a) * k) / n;
      const tb = k === n - 1 ? b : a + ((b - a) * (k + 1)) / n;
      const sl = k === 0 ? slot : extra[(off + k - 1) % extra.length];
      const im = photo(parent, sl, ta, tb, o);
      if (!im) continue;
      first = first || im;
      gate(im.el, ta, tb);
    }
    return first;
  }
  /** text shots keep their picture beside the text (a player card on one side, the text on the other), never under it */
  function sidePhoto(el, slot, a, b) {
    if (!has(slot)) return false;
    el.classList.add("fp-side");
    if (MIR) el.classList.add("flip");
    const pc = h("div", "fp-pcard", el);
    photoRun(pc, slot, a, b, { w: 620, h: 620, pos: "50% 22%", main: true });
    anim(pc, [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], a, 0.35, { ease: "out" }); // grows in place: never past the safe edge
    return true;
  }

  /* ---------- picture shot: one or more pictures, a new one every ~6 s, reactions stream up the edge ---------- */
  function pictureShot(slots, a, b, o = {}) {
    const list = slots.filter(has);
    if (!list.length) return null;
    const n = Math.max(1, Math.floor((b - a) / 5.2));
    const more = POOL.filter((p) => !list.includes(p));
    const pics = list.concat(more.slice(Math.floor(K.vr("more" + a.toFixed(1)) * more.length)), more);
    const per = (b - a) / n;
    let last = null;
    for (let k = 0; k < n; k++) {
      const ta = a + k * per;
      const tb = k === n - 1 ? b : ta + per;
      const el = shotEl("fp-picshot", ta, tb);
      photo(el, pics[k % pics.length], ta, tb, { main: true });
      if (o.lower && k === 0) lowerThird(el, o.lower, ta);
      if (k > 0) (flashAt(ta, 0.3, 0.14), cue(ta, "whoosh", 0.2));
      last = el;
    }
    reactionStream(a, b);
    return last;
  }
  function lowerThird(el, lt, t) {
    const box = h("div", "fp-lt", el);
    h("div", "fp-lt-tag", box, esc(tr("Live")));
    const n = h("div", "fp-lt-h", box, esc(lt.title));
    if (lt.by) h("div", "fp-lt-r", box, esc(lt.by));
    K.fit(n, { maxW: 1180, maxH: 104, max: 40, min: 22 });
    anim(box, [{ opacity: 0, translate: "-40px 0" }, { opacity: 1, translate: "0 0" }], t + 0.25, 0.4);
  }

  /* ---------- slam card: the spoken words big, over a split team-colour field ---------- */
  function cardShot(toks, a, b, o = {}) {
    const el = shotEl("fp-cardshot" + (o.cls ? " " + o.cls : ""), a, b);
    h("div", "fp-split see-through qa-skip", el);
    const side = sidePhoto(el, o.slot, a, b);
    const card = h("div", "fp-card", el);
    const kick = o.kicker ? h("div", "fp-kick", card, o.kicker) : null;
    const tx = h("div", "fp-card-tx", card);
    const spans = words(tx, toks);
    K.fit(tx, { maxW: side ? 900 : 1500, maxH: o.maxH || 440, max: side ? Math.min(96, o.max || 112) : o.max || 112, min: 40 });
    landWords(spans, toks, { from: side ? 1.12 : o.slam ? 1.7 : 1.2, dur: o.slam ? 0.22 : 0.28, min: a });
    if (kick && toks[0]) anim(kick, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], Math.max(a, toks[0].s - 0.25), 0.3, { ease: "spring" });
    if (o.boom !== false && toks[0]) cue(Math.max(a, toks[0].s - 0.03), "boom", o.slam ? 0.8 : 0.5);
    return { el, tx, spans };
  }

  /* ---------- score dial: the big number with a ring gauge, the picture as a player card ---------- */
  function infoShot(d, a, b, o = {}) {
    const el = shotEl("fp-info" + (MIR ? " flip" : ""), a, b);
    const at = Math.max(a, o.at ?? a + 0.1);
    const slot = has(d.slot) ? d.slot : null;
    const pc = h("div", "fp-pcard", el);
    if (slot) photoRun(pc, slot, a, b, { w: 620, h: 620, pos: "50% 22%", main: true });
    else pc.style.display = "none";
    const side = h("div", "fp-dial" + (slot ? "" : " wide"), el);
    const share = shareOf(d.big);
    const ring = h("div", "fp-ring see-through qa-skip", side, `<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="88" class="trk"/><circle cx="100" cy="100" r="88" class="arc" pathLength="100"/></svg>`);
    const arc = ring.querySelector(".arc");
    const kick = d.kicker ? h("div", "fp-kick", side, esc(d.kicker)) : null;
    const count = o.count !== false && isCount(d.big);
    const big = h("div", "fp-big" + (d.tone ? " " + d.tone : "") + (count ? " num" : " word"), side, esc(d.big));
    const small = d.small ? h("div", "fp-small", side, esc(d.small)) : null;
    const detail = d.detail ? h("div", "fp-detail", side, esc(d.detail)) : null;
    const sw = slot ? 980 : 1600;
    K.fit(big, { maxW: sw, maxH: count ? 260 : 220, max: count ? 230 : 140, min: 48 });
    if (small) K.fit(small, { maxW: sw, maxH: 96, max: 38, min: 20 });
    if (detail) K.fit(detail, { maxW: sw, maxH: 66, max: 26, min: 16 });
    K.fitBox(side, AH - 70);
    if (kick) anim(kick, [{ opacity: 0, translate: "0 -14px" }, { opacity: 1, translate: "0 0" }], at - 0.15, 0.35);
    anim(big, [{ opacity: 0, scale: 1.5 }, { opacity: 1, scale: 1 }], at, 0.3, { ease: "out" });
    if (count) K.countUp(big, d.big, at, 0.9);
    set(arc, { strokeDashoffset: 100 }, 0);
    anim(arc, [{ strokeDashoffset: 100 }, { strokeDashoffset: 100 - 100 * (share ?? 1) }], at, 1.0, { ease: "out" });
    if (share == null) loop(ring, [{ rotate: "0deg" }, { rotate: "360deg" }], at, 6, { ease: "linear" });
    if (small) anim(small, [{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], at + 0.4, 0.35);
    if (detail) anim(detail, [{ opacity: 0 }, { opacity: 1 }], at + 0.7, 0.35);
    anim(pc, [{ opacity: 0, translate: MIR ? "60px 0" : "-60px 0", rotate: MIR ? "3deg" : "-3deg" }, { opacity: 1, translate: "0 0", rotate: "0deg" }], a, 0.4, { ease: "out" });
    cue(at, "boom", 0.6);
    flashAt(at, 0.25, 0.18);
    return el;
  }

  /* ---------- player cards: 2–3 people side by side, name plates, the one being talked about lit ---------- */
  function playersShot(items, a, b, o = {}) {
    const list = items.filter((it) => has(it.slot)).slice(0, 3);
    if (list.length < 2) return null;
    const n = list.length;
    const el = shotEl("fp-players n" + n, a, b);
    const gap = n === 2 ? 120 : 48;
    const cw = Math.min(n === 2 ? 600 : 520, Math.round((AW - 120 - gap * (n - 1)) / n));
    const ch = AH - 70;
    const x0 = Math.round((AW - (cw * n + gap * (n - 1))) / 2);
    const cells = list.map((it, k) => {
      const s = h("div", "fp-player " + (k % 2 ? "b" : "a"), el);
      s.style.left = x0 + k * (cw + gap) + "px";
      s.style.width = cw + "px";
      s.style.height = ch + "px";
      const ph = h("div", "fp-pl-ph", s);
      photo(ph, it.slot, a, b, { w: cw - 20, h: ch - 150, pos: "50% 18%", coverAt: 0.5, main: k === 0 });
      const plate = h("div", "fp-plate", s);
      h("b", "fp-pl-no", plate, pad2(k + 1));
      const tx = h("div", "fp-pl-tx", plate);
      const nm = h("div", "fp-pl-n", tx, esc(it.name || ""));
      if (it.role) {
        const r = h("div", "fp-pl-r", tx, esc(it.role));
        K.fit(r, { maxW: cw - 140, maxH: 34, max: 24, min: 14 });
      }
      K.fit(nm, { maxW: cw - 140, maxH: it.role ? 58 : 100, max: 40, min: 18 });
      anim(s, [{ opacity: 0, translate: `0 ${k % 2 ? -60 : 60}px`, scale: 0.92 }, { opacity: 1, translate: "0 0", scale: 1 }], a + k * 0.1, 0.42, { ease: "out" });
      return s;
    });
    cue(a + 0.05, "whoosh", 0.4);
    if (o.vs) {
      const vs = h("div", "fp-vs", el, "VS");
      vs.style.left = Math.round(AW / 2 - 70) + "px";
      anim(vs, [{ opacity: 0, scale: 2.6, rotate: "-20deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], a + 0.45, 0.3, { ease: "out" });
      cue(a + 0.45, "boom", 0.6);
    }
    if (o.active && o.active.length) {
      cells.forEach((s, k) => {
        let lit = null;
        o.active.forEach(([t, j]) => {
          const on = j === k;
          if (lit === on) return;
          anim(s, [{ filter: `brightness(${on ? 0.45 : 1}) saturate(${on ? 0.5 : 1})` }, { filter: `brightness(${on ? 1 : 0.45}) saturate(${on ? 1 : 0.5})` }], t, lit === null ? 0.01 : 0.3);
          lit = on;
        });
      });
    }
    return el;
  }

  /* ---------- post card: a real headline as a feed post (the outlet is the poster) ---------- */
  function postShot(q, a, b, o = {}) {
    const el = shotEl("fp-postshot", a, b);
    const side = sidePhoto(el, o.slot, a, b);
    const card = h("div", "fp-post", el);
    const head = h("div", "fp-post-h", card);
    h("div", "fp-ava", head, esc(K.initials ? K.initials(o.src || "?") : String(o.src || "?").slice(0, 2)));
    const who = h("div", "fp-who", head);
    const nm = h("div", "fp-who-n", who, esc(o.src || ""));
    if (o.meta) h("div", "fp-who-m", who, esc(o.meta));
    if (o.kicker) h("div", "fp-post-tag", head, esc(o.kicker));
    K.fit(nm, { maxW: side ? 520 : 700, maxH: 44, max: 30, min: 16 });
    const tx = h("div", "fp-post-tx", card, esc(plain(q)));
    K.fit(tx, { maxW: side ? 900 : 1160, maxH: 300, max: 62, min: 28 });
    const row = h("div", "fp-post-r see-through qa-skip", card, ["heart", "fire", "wow", "lol"].map((k) => `<i>${EMO[k]}</i>`).join(""));
    anim(card, [{ opacity: 0, translate: "0 50px", scale: 0.95 }, { opacity: 1, translate: "0 0", scale: 1 }], a + 0.1, 0.4, { ease: "out" });
    anim([...row.children], [{ opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1 }], a + 0.7, 0.3, { stagger: 0.08, ease: "spring" });
    cue(a + 0.1, "pop", 0.4);
    return el;
  }
  /* ---------- leaderboard (trends, searches, the rounds) ---------- */
  function boardShot(kicker, rows, a, b, o = {}) {
    const el = shotEl("fp-listshot", a, b);
    sidePhoto(el, o.slot, a, b);
    const inn = h("div", "fp-list", el);
    if (kicker) h("div", "fp-kick", inn, esc(kicker));
    const rs = rows.slice(0, 6).map((r, k) => {
      const row = h("div", "fp-row " + (k % 2 ? "b" : "a"), inn);
      h("b", "", row, esc(r.n != null ? r.n : pad2(k + 1)));
      h("span", "", row, esc(r.t));
      return row;
    });
    K.fitBox(inn, AH - 60);
    anim(rs, [{ opacity: 0, translate: "-40px 0" }, { opacity: 1, translate: "0 0" }], a + 0.2, 0.35, { stagger: 0.14 });
    rs.forEach((_, k) => cue(a + 0.2 + k * 0.14, "tick", 0.3));
    return { el, rows: rs };
  }
  /* ---------- round card ---------- */
  function roundShot(i, s, tLine, a, b) {
    const el = shotEl("fp-roundshot", a, b);
    const la = h("div", "fp-door a see-through qa-skip", el);
    const lb = h("div", "fp-door b see-through qa-skip", el);
    const inn = h("div", "fp-round-in", el);
    const k = h("div", "fp-round-k", inn, `${esc(tr("Round"))} ${pad2(i + 1)}`);
    const t = h("div", "fp-round-t", inn);
    const toks = tLine ? tLine.tokens : [{ w: plain(s.label), s: a + 0.4, e: a + 1, em: false }];
    const spans = words(t, toks);
    K.fit(t, { maxW: 1500, maxH: 300, max: 120, min: 44 });
    anim(la, [{ translate: "-101% 0" }, { translate: "0 0" }], a, 0.35, { ease: "out" });
    anim(lb, [{ translate: "101% 0" }, { translate: "0 0" }], a, 0.35, { ease: "out" });
    anim(k, [{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1 }], a + 0.2, 0.3, { ease: "spring" });
    landWords(spans, toks, { from: 1.3, dur: 0.3, min: a + 0.3 });
    cue(a + 0.2, "boom", 0.45);
    return el;
  }

  function chunks(tokens, maxChars = 24, maxWords = 4) {
    const sents = [];
    let cur = [];
    tokens.forEach((tk) => {
      cur.push(tk);
      if (/[.!?…]["”’')]*$/.test(tk.w) && !/^(jr|sr|dr|mr|mrs|ms|st|vs|[a-z])\.$/i.test(tk.w)) (sents.push(cur), (cur = []));
    });
    if (cur.length) sents.push(cur);
    const width = (g) => g.reduce((s, t) => s + t.w.length, 0) + g.length - 1;
    const out = [];
    sents.forEach((sn) => {
      let rest = sn;
      let k = Math.max(Math.ceil(rest.length / (maxWords + 1)), Math.ceil(width(rest) / maxChars));
      while (k > 1 && rest.length > 1) {
        const target = width(rest) / k;
        let best = 1;
        let bestScore = Infinity;
        for (let j = 1; j < rest.length; j++) {
          let score = Math.abs(width(rest.slice(0, j)) - target) - (/[,;:]$/.test(rest[j - 1].w) ? maxChars * 0.3 : 0);
          if (/^(a|an|the|just|even|of|to|and|or|but|in|on|at|for|with|is|was|my|your|its|their|this|that)$/i.test(rest[j - 1].w)) score += maxChars * 0.4;
          if (j > maxWords + 1) score += 1000;
          if (score < bestScore) ((bestScore = score), (best = j));
        }
        out.push(rest.slice(0, best));
        rest = rest.slice(best);
        k--;
      }
      out.push(rest);
    });
    return out;
  }

  /* =====================================================================================
     the show
     ===================================================================================== */
  const ORDER = ["hook", "boot", "intro", "workspace", "prep", "board", ...B.sections.map((_, i) => `sec-${i}`), "recap", "outro"];
  const nextStart = (id) => {
    const k = ORDER.indexOf(id);
    for (let j = k + 1; j < ORDER.length; j++) if (T(ORDER[j])) return T(ORDER[j]).start;
    return total;
  };
  const HX = MIR ? 150 : 1920 - 150;
  const HY = 962;

  /* ---------- cold open ---------- */
  const HK = T("hook");
  const factsUsed = new Set();
  if (HK && HK.lines.length) {
    const t1 = nextStart("hook");
    HK.lines.forEach((l, k) => {
      const a = k === 0 ? HK.start : l.start - 0.12;
      const b = k + 1 < HK.lines.length ? HK.lines[k + 1].start - 0.12 : t1;
      const own = slotsOf(l.id);
      const sl = own.length ? own : [poolPic(k)].filter(Boolean);
      const fact = (B.facts || []).find((f, j) => !factsUsed.has(j) && numKey(f.big) && says(l, f.big));
      if (k === 0) {
        const groups = chunks(l.tokens, 24, 4);
        groups.forEach((g, j) => {
          const ga = j === 0 ? a : g[0].s - 0.1;
          const gb = j + 1 < groups.length ? groups[j + 1][0].s - 0.1 : b;
          cardShot(g, ga, gb, { slot: sl[j % sl.length], slam: true, max: 128, maxH: 420 });
          if (j > 0) flashAt(ga, 0.4, 0.14);
        });
        return;
      }
      if (fact) {
        factsUsed.add((B.facts || []).indexOf(fact));
        infoShot({ big: fact.big, small: fact.small, slot: sl[0], tone: fact.tone }, a, b, { at: saidAt(l, fact.big) - 0.05 });
        subFor(l, b + 0.12);
        return;
      }
      pictureShot(sl, a, b);
      subFor(l, b + 0.12);
    });
    transition(t1, { peak: 0.7, gain: 0.6 });
  }

  /* ---------- boot: 3-2-1 go live ---------- */
  const BT = T("boot");
  if (BT) {
    const a = BT.start;
    const b = nextStart("boot");
    const el = shotEl("fp-count", a, b);
    h("div", "fp-split see-through qa-skip", el);
    const num = h("div", "fp-count-n", el, "3");
    const per = Math.max(0.45, (b - a - 0.3) / 3);
    hook((t) => {
      if (t < a || t >= b) return;
      const k = clamp(Math.floor((t - a) / per), 0, 2);
      const s = String(3 - k);
      if (num.textContent !== s) num.textContent = s;
      num.style.scale = (1.25 - 0.25 * clamp(((t - a - k * per) / per) * 3, 0, 1)).toFixed(3);
    });
    [0, 1, 2].forEach((k) => cue(a + k * per, "tick", 0.7));
    cue(a + 3 * per, "blip", 0.9);
  }

  /* ---------- intro: matchday card, team A vs team B ---------- */
  const IN = T("intro");
  if (IN) {
    const a = IN.start;
    const b = nextStart("intro");
    const el = shotEl("fp-match", a, b);
    const l0 = IN.lines[0];
    const bgSlot = (l0 && slotsOf(l0.id)[0]) || poolPic(3);
    h("div", "fp-split see-through qa-skip", el);
    const side = sidePhoto(el, bgSlot, a, b);
    const inn = h("div", "fp-match-in", el);
    const k = h("div", "fp-kick", inn, `${esc(B.channel)} · ${esc(tr("Matchday"))}`);
    const row = h("div", "fp-match-row", inn);
    const ta = h("div", "fp-mt a", row, esc(TEAMS[0]));
    const vs = h("div", "fp-mvs", row, "VS");
    const tb = h("div", "fp-mt b", row, esc(TEAMS[1]));
    const dt = h("div", "fp-date", inn, esc(B.dateShort || ""));
    K.fit(ta, { maxW: side ? 380 : 700, maxH: 240, max: 104, min: 36 });
    K.fit(tb, { maxW: side ? 380 : 700, maxH: 240, max: 104, min: 36 });
    anim(k, [{ opacity: 0 }, { opacity: 1 }], a + 0.1, 0.4);
    anim(ta, [{ opacity: 0, translate: "-200px 0" }, { opacity: 1, translate: "0 0" }], a + 0.3, 0.4, { ease: "out" });
    anim(tb, [{ opacity: 0, translate: "200px 0" }, { opacity: 1, translate: "0 0" }], a + 0.3, 0.4, { ease: "out" });
    anim(vs, [{ opacity: 0, scale: 3 }, { opacity: 1, scale: 1 }], a + 0.65, 0.28, { ease: "out" });
    anim(dt, [{ opacity: 0 }, { opacity: 1 }], a + 0.9, 0.4);
    cue(a + 0.65, "boom", 0.9);
    flashAt(a + 0.65, 0.45, 0.22);
    IN.lines.forEach((l, j) => subFor(l, IN.lines[j + 1] ? IN.lines[j + 1].start : b));
  }
  H_(0, () => host.place(0, 0.001, HX, HY, 1));
  H_(0.4, () => host.assemble(0.4));

  /* ---------- workspace: highlights montage ---------- */
  const WS = T("workspace");
  const PR = T("prep");
  if (WS) {
    const a = WS.start;
    const b = nextStart("workspace");
    const pics = POOL.slice().sort((x, y) => K.vr("mont" + x) - K.vr("mont" + y)).slice(0, 7);
    const n = Math.max(1, Math.min(pics.length, Math.round((b - a) / 6)));
    const per = (b - a) / n;
    for (let k = 0; k < n; k++) {
      const ta = a + k * per;
      const el = shotEl("fp-picshot", ta, k === n - 1 ? b : ta + per);
      photo(el, pics[k % pics.length], ta, ta + per, { main: true });
      if (k > 0) (flashAt(ta, 0.3, 0.12), cue(ta, "click", 0.35));
    }
    reactionStream(a, b);
    WS.lines.forEach((l, k) => subFor(l, WS.lines[k + 1] ? WS.lines[k + 1].start : b));
    transition(a);
  }

  /* ---------- prep: the promise as a slam card ---------- */
  const BD = T("board");
  let boardFrom = BD ? BD.start : null;
  if (PR) {
    const a = PR.start;
    const l0 = PR.lines[0];
    const b = l0 ? Math.min(nextStart("prep"), l0.end + 1.6) : nextStart("prep");
    if (BD && b < BD.start) boardFrom = b;
    if (l0) {
      cardShot(l0.tokens, a, b, { slot: slotsOf(l0.id)[0] || poolPic(5), slam: true, max: 116 });
      PR.lines.slice(1).forEach((l, k) => subFor(l, PR.lines[k + 2] ? PR.lines[k + 2].start : b));
    }
    transition(a);
  }

  /* ---------- board: tonight's rounds ---------- */
  if (BD) {
    const a = boardFrom ?? BD.start;
    const b = nextStart("board");
    const l0 = BD.lines[0];
    const { rows } = boardShot(`${B.sections.length} ${tr("rounds")}`, B.sections.map((s) => ({ t: plain(s.title.text) })), a, b, { slot: (l0 && slotsOf(l0.id)[0]) || poolPic(7) });
    const lit = [];
    if (l0) {
      (l0.marks || []).forEach((mk) => {
        const ci = B.sections.findIndex((s) => s.id === mk.key);
        if (ci >= 0) lit.push([ci, (l0.tokens[mk.at] || l0.tokens[0]).s]);
      });
    }
    lit.forEach(([ci, t]) => {
      if (!rows[ci]) return;
      anim(rows[ci], [{ scale: 1 }, { scale: 1.04 }], t, 0.3, { ease: "out" });
      cue(t, "tick", 0.5);
    });
    BD.lines.forEach((l, k) => subFor(l, BD.lines[k + 1] ? BD.lines[k + 1].start : b));
    if (!PR) transition(a);
  }

  /* ---------- sections ---------- */
  B.sections.forEach((s, i) => buildSection(s, i));

  function buildSection(s, i) {
    const blk = T(`sec-${i}`);
    if (!blk) return;
    const S = blk.start;
    const E1 = nextStart(`sec-${i}`);
    const v = s.visual || {};
    const tLine = LINES[s.title.id];
    const xs = (s.lines || []).map((l) => ({ l: LINES[l.id], b: BL[l.id] || l, cue: l.cue || "", mood: l.mood || BL[l.id]?.mood || "" })).filter((x) => x.l && x.l.tokens.length);
    const first = xs.length ? xs[0].l.start : E1;
    let chapEnd = xs.length ? clamp((tLine ? tLine.end : S + 1.2) + 0.45, S + 1.3, first - 0.12) : E1;
    if (s.kind === "twist" && xs.length) chapEnd = Math.max(S + 1.2, Math.min(chapEnd, first - 0.6));
    roundShot(i, s, tLine, S, chapEnd);
    transition(S);
    CH.push([S, E1, `${tr("Round")} ${pad2(i + 1)} · ${plain(s.label)}`]);
    H_(S + 0.25, () => host.hop(S + 0.25));

    const ppl = (v.people || []).map((p, k) => ({ ...p, k, slot: String(p.slot) })).filter((p) => has(p.slot));
    const groups = [];
    if (ppl.length >= 2) {
      const g = Math.ceil(ppl.length / 3);
      const size = Math.ceil(ppl.length / g);
      for (let j = 0; j < ppl.length; j += size) groups.push(ppl.slice(j, j + size));
      if (groups.length > 1 && groups[groups.length - 1].length < 2) groups[groups.length - 2].push(...groups.pop());
    }
    const groupOf = (k) => groups.findIndex((gr) => gr.some((p) => p.k === k));
    const usedStats = new Set();
    let twistDone = false;
    let twistBig = false;

    const plan = xs.map((x, k) => {
      const own = slotsOf(x.b.id);
      const ctext = x.cue;
      const m = /^(stat|person|fact|watch|pic|driver)-(\d+)$/.exec(ctext) || [];
      const ci = m[2] != null ? +m[2] : -1;
      const fallback = own.length ? own : [poolPic(i * 7 + k)].filter(Boolean);
      if (s.kind === "twist" && !twistDone && (ctext === "twist" || k === 0)) {
        twistDone = true;
        return { type: "twist", x, slot: fallback[0] };
      }
      if (ctext === "punch" || x.mood === "punch") return { type: "punch", x, slot: fallback[0] };
      if (s.kind === "twist" && twistDone && !twistBig && v.big) {
        twistBig = true;
        return { type: "info", x, d: { kicker: v.kicker ? tr(v.kicker) : null, big: v.big, small: v.small, detail: v.detail && v.detail.length < 60 ? v.detail : null, tone: v.tone, slot: has(v.slot) ? String(v.slot) : fallback[0] }, at: x.l.start + 0.2 };
      }
      if (s.kind === "numbers") {
        const stats = v.stats || [];
        let j = m[1] === "stat" && stats[ci] && !usedStats.has(ci) && says(x.l, stats[ci].big) ? ci : -1;
        if (j < 0) j = stats.findIndex((st, q) => !usedStats.has(q) && says(x.l, st.big));
        if (j >= 0) {
          usedStats.add(j);
          const st = stats[j];
          return { type: "info", x, d: { big: st.big, small: tr(st.small), tone: st.tone, slot: fallback[0] }, at: saidAt(x.l, st.big) - 0.05, count: isCount(st.big) };
        }
      }
      if (x.b.vs && own.length >= 2) return { type: "players", x, key: "vs" + k, items: own.slice(0, 2).map((sl, q) => ({ slot: sl, name: [].concat(x.b.vs)[q] })), vs: true };
      if (s.kind === "people" && m[1] === "person" && groups.length) {
        const p = ppl.find((pp) => pp.k === ci);
        const gi = p ? groupOf(ci) : -1;
        if (p && (!own.length || own.includes(p.slot))) return { type: "players", x, key: "g" + gi, items: groups[gi], active: groups[gi].indexOf(p) };
      }
      if (s.kind === "watch" && m[1] === "watch" && (v.items || [])[ci]) {
        const it = v.items[ci];
        return { type: "info", x, d: { kicker: pad2(ci + 1), big: it.title, small: it.body, slot: fallback[0] }, at: x.l.start + 0.1, count: false };
      }
      if (s.kind === "profile" && m[1] === "fact" && (v.facts || [])[ci]) {
        const f = v.facts[ci];
        return { type: "info", x, d: { kicker: tr(f.label), big: f.value, slot: has(v.image) ? String(v.image) : fallback[0] }, at: x.l.start + 0.1, count: false };
      }
      if (s.kind === "profile" && k === 0 && !(v.facts || []).length && v.description) return { type: "info", x, d: { kicker: plain(B.topic), big: v.description, slot: has(v.image) ? String(v.image) : fallback[0] }, at: x.l.start + 0.1, count: false };
      if (s.kind === "story" && (ctext === "lead" || k === 0) && v.lead) return { type: "post", x, q: v.lead.title, src: v.lead.source, meta: v.lead.ago, kicker: tr("Top stories"), slot: own[0] || (has("story") ? "story" : fallback[0]) };
      if (s.kind === "story" && ctext === "coverage" && v.outlets) return { type: "info", x, d: { big: String(v.outlets), small: tr("outlets"), slot: fallback[0] }, at: x.l.start + 0.1 };
      if (s.kind === "drivers" && m[1] === "driver" && (v.drivers || [])[ci]) {
        const dv = v.drivers[ci];
        return { type: "post", x, q: dv.title, src: dv.source, meta: dv.ago, kicker: dv.category, slot: own[0] || (has(`driver-${ci}`) ? `driver-${ci}` : fallback[0]) };
      }
      if (s.kind === "gallery" && m[1] === "pic" && (v.items || [])[ci]) {
        const it = v.items[ci];
        const sl = own[0] || (has(it.slot) ? String(it.slot) : fallback[0]);
        return { type: "pics", x, key: "p" + sl, slots: [sl], lower: { title: it.title, by: [it.source, it.ago].filter(Boolean).join(" · ") } };
      }
      if (s.kind === "trends" && (ctext === "searches" || ctext === "bars" || k === 0)) {
        if (ctext === "searches" && (v.searches || []).length) return { type: "list", x, kicker: tr("What people search"), rows: v.searches.map((q) => ({ t: `“${q}”` })), slot: fallback[0] };
        if ((v.themes || []).length) return { type: "list", x, kicker: tr("Trends"), rows: v.themes.map((t) => ({ n: t.count, t: t.label || t.name || t.theme })), slot: fallback[0] };
      }
      if (s.kind === "market" && k === 0 && v.price != null) return { type: "info", x, d: { kicker: v.symbol, big: K.fmtMoney(v.price, v.currency), small: K.fmtPct(v.changePct || 0), tone: (v.changePct || 0) >= 0 ? "up" : "down", slot: fallback[0] }, at: x.l.start + 0.1, count: false };
      if (own.length >= 2 && own.length <= 3 && own.every((sl) => K.imageAR(sl) < 0.95)) return { type: "players", x, key: "own" + k, items: own.map((sl) => ({ slot: sl })) };
      return { type: "pics", x, key: "p" + fallback.join("+"), slots: fallback };
    });
    const runs = [];
    plan.forEach((p, k) => {
      const a = k === 0 ? chapEnd : p.x.l.start - 0.12;
      const prev = runs[runs.length - 1];
      if (prev && ((p.type === "players" && prev.type === "players" && p.key === prev.key && !p.vs) || (p.type === "pics" && prev.type === "pics" && p.key === prev.key && p.slots.length === 1))) {
        prev.lines.push(p);
        return;
      }
      runs.push({ ...p, a, lines: [p] });
    });
    runs.forEach((r, k) => (r.b = k + 1 < runs.length ? runs[k + 1].a : E1));
    runs.forEach((r) => {
      const { a, b } = r;
      const ls = r.lines.map((p) => p.x.l);
      const next = (l) => {
        const q = xs.findIndex((x) => x.l === l);
        return xs[q + 1] ? xs[q + 1].l.start : E1;
      };
      const subsAll = () => ls.forEach((l) => subFor(l, next(l)));
      if (r.type === "twist") {
        const l = r.x.l;
        cardShot(l.tokens, a, b, { slot: r.slot, slam: true, max: 108, maxH: 430, kicker: esc(v.kicker ? tr(v.kicker) : tr("Plot twist")), cls: "fp-twist" });
        cue(Math.max(a, l.start - 0.3), "thump", 0.9);
        H_(l.start + 0.1, () => host.react(l.start + 0.1, "wow"));
        emojiBurst(HX, HY - 70, l.start + 0.1, 7, ["wow", "skull", "fire"]);
        return;
      }
      if (r.type === "punch") {
        cardShot(r.x.l.tokens, a, b, { slot: r.slot, slam: true, max: 108, maxH: 430 });
        transition(a, { sound: false, peak: 0.35 });
        return;
      }
      if (r.type === "info") {
        infoShot(r.d, a, b, { at: r.at, count: r.count });
        subsAll();
        return;
      }
      if (r.type === "players") {
        const active = r.lines.filter((p) => p.active != null && p.active >= 0).map((p, q) => [q === 0 ? a : p.x.l.start - 0.1, p.active]);
        const ok = playersShot(r.items, a, b, { active, vs: r.vs });
        if (!ok) pictureShot(r.items.map((it) => it.slot), a, b);
        subsAll();
        return;
      }
      if (r.type === "post") {
        postShot(r.q, a, b, { src: r.src, meta: r.meta, kicker: r.kicker, slot: r.slot });
        subsAll();
        return;
      }
      if (r.type === "list") {
        boardShot(r.kicker, r.rows, a, b, { slot: r.slot });
        subsAll();
        return;
      }
      if (!pictureShot(r.slots, a, b, { lower: r.lower })) {
        r.lines.forEach((p, q) => cardShot(p.x.l.tokens, q === 0 ? a : p.x.l.start - 0.12, r.lines[q + 1] ? r.lines[q + 1].x.l.start - 0.12 : b, {}));
        return;
      }
      subsAll();
    });
  }

  /* ---------- recap: final whistle, takeaways as slam cards ---------- */
  const RC = T("recap");
  if (RC && RC.lines.length) {
    const a0 = RC.start;
    const b0 = nextStart("recap");
    const f0 = RC.lines[0].start - 0.12;
    if (f0 - a0 > 0.5) roundShot(-1, { label: tr("Final whistle") }, null, a0, f0).querySelector(".fp-round-k").textContent = tr("Recap");
    transition(a0);
    CH.push([a0, b0, tr("Final whistle")]);
    RC.lines.forEach((l, k) => {
      const a = l.start - 0.12;
      const b = RC.lines[k + 1] ? RC.lines[k + 1].start - 0.12 : b0;
      cardShot(l.tokens, a, b, { slot: slotsOf(l.id)[0] || poolPic(20 + k), max: 100, maxH: 420, kicker: pad2(k + 1) });
      flashAt(a, 0.3, 0.16);
      H_(l.start + 0.15, () => host.hop(l.start + 0.15));
    });
  }

  /* ---------- outro: the verdict card (question, subscribe) ---------- */
  const OU = T("outro");
  if (OU) {
    const a = OU.start;
    const b = total;
    const el = shotEl("fp-verdict", a, b + 1);
    const ql = OU.lines.find((l) => /\?/.test(lineText(l))) || null;
    const bgSlot = (OU.lines[0] && slotsOf(OU.lines[0].id)[0]) || poolPic(9);
    h("div", "fp-split see-through qa-skip", el);
    const side = sidePhoto(el, bgSlot, a, b);
    const inn = h("div", "fp-v-in", el);
    const vk = h("div", "fp-kick", inn, esc(tr("The verdict")));
    const vt = h("div", "fp-v-t", inn, esc(tr("Your call")));
    let qtx = null;
    let qspans = null;
    if (ql) {
      const qb = h("div", "fp-qbox", inn);
      h("div", "fp-qk", qb, `${icon("comment")}<span>${esc(tr("Comment"))}</span>`);
      qtx = h("div", "fp-qtx", qb);
      qspans = words(qtx, ql.tokens, "w");
      h("div", "mark", qtx);
      K.fit(qtx, { maxW: side ? 880 : 1200, maxH: 150, max: 46, min: 24 });
    }
    const btnRow = h("div", "fp-btnrow", inn);
    const btn = h("div", "fp-subbtn", btnRow, `<span class="lbl"><span class="off">${esc(tr("Subscribe"))}</span><span class="on">${icon("check")} ${esc(tr("Subscribed"))}</span></span><i class="bell">${icon("bellring")}</i>`);
    K.fitBox(inn, AH - 40);
    anim(vk, [{ opacity: 0 }, { opacity: 1 }], a + 0.15, 0.4);
    anim(vt, [{ opacity: 0, scale: 1.6 }, { opacity: 1, scale: 1 }], a + 0.3, 0.32, { ease: "out" });
    cue(a + 0.3, "boom", 0.7);
    transition(a);
    if (ql) {
      anim(qtx.parentElement, [{ opacity: 0, translate: "0 26px" }, { opacity: 1, translate: "0 0" }], ql.start - 0.35, 0.4);
      K.karaoke(qspans, K.wordBoxes(qspans), qtx.querySelector(".mark"), ql, { color: "var(--hl)", dim: DIM, ink: INK });
      H_(ql.start + 0.3, () => host.react(ql.start + 0.3, "hmm"));
    }
    OU.lines.forEach((l, k) => {
      if (l === ql) return;
      subFor(l, OU.lines[k + 1] ? OU.lines[k + 1].start : b + 1);
    });
    const lastL = OU.lines[OU.lines.length - 1];
    const si = lastL.tokens.findIndex((t) => /subscri|सब्सक्राइब/i.test(t.w));
    const subT = si >= 0 ? lastL.tokens[si].s : lastL.end - 0.6;
    const br = K.rectOf(btn);
    anim(btnRow, [{ opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1 }], Math.min(subT - 1.2, lastL.start), 0.4, { ease: "spring" });
    const on = K.$(".on", btn);
    const off = K.$(".off", btn);
    set(on, { opacity: 0 }, 0);
    set(on, { opacity: 1 }, subT + 0.12);
    set(off, { opacity: 1 }, 0);
    set(off, { opacity: 0 }, subT + 0.12);
    anim(btn, [{ scale: 1 }, { scale: 0.88, offset: 0.3 }, { scale: 1.08, offset: 0.65 }, { scale: 1 }], subT, 0.5);
    loop(K.$(".bell", btn), [{ rotate: "0deg" }, { rotate: "18deg" }, { rotate: "-14deg" }, { rotate: "0deg" }], subT + 0.3, 0.9, { iterations: 3 });
    cue(subT + 0.1, "chime", 0.9);
    emojiBurst(br.cx, br.y, subT + 0.15, 8, ["heart", "star", "fire"]);
    H_(subT + 0.15, () => host.react(subT + 0.15, "love"));
  }

  /* ---------- scoreboard: round label + the meter ---------- */
  set(sb, { opacity: 0 }, 0);
  const sbIn = IN ? IN.start : HK ? HK.end : 0;
  anim(sb, [{ opacity: 0, translate: "0 -40px" }, { opacity: 1, translate: "0 0" }], sbIn, 0.45, { fill: "forwards" });
  hook((t) => {
    const c = CH.find(([a, b]) => t >= a && t < b);
    const s = c ? c[2] : tr("Fan pulse");
    if (round.textContent !== s) round.textContent = s;
    const m = meterAt(t);
    const p = 50 + m * 46; // knot position, % from the left (m < 0 → team A ahead: knot moves right, A's bar grows)
    const pa = 100 - p;
    mA.style.width = pa.toFixed(2) + "%";
    mB.style.width = (100 - pa).toFixed(2) + "%";
    knot.style.left = pa.toFixed(2) + "%";
  });
  loop(K.$("i", live), [{ opacity: 1 }, { opacity: 0.25 }, { opacity: 1 }], 0, 1.1, { ease: "linear" });

  /* ---------- reaction stream + gates + flash ---------- */
  // an icon never outlives its picture shot (the next shot may carry text at that edge)
  STREAMS.forEach(([t, k, r, end]) => {
    const e = h("i", "fp-st", stream, EMO[k]);
    e.style.left = Math.round(20 + r * 90) + "px";
    anim(e, [{ opacity: 0, translate: "0 0", scale: 0.6 }, { opacity: 0.95, translate: "0 -90px", scale: 1, offset: 0.15 }, { opacity: 0.85, offset: 0.7 }, { opacity: 0, translate: `${Math.round((r - 0.5) * 60)}px -520px`, scale: 0.9 }], t, 2.2, { ease: "linear" });
    gate(e, t, Math.min(t + 2.25, end));
  });
  hook((t) => {
    for (const [el, ws] of GATE) {
      const d = ws.some(([a, b]) => t >= a && t < b) ? "" : "none";
      if (el.style.display !== d) el.style.display = d;
    }
    let f = 0;
    for (const [a, p, d] of FL) if (t >= a && t < a + d) f = Math.max(f, p * (1 - (t - a) / d));
    flash.style.opacity = f.toFixed(3);
  });
  void booth;
  void tB;

  HQ.sort((x, y) => x.t - y.t).forEach((x) => x.fn());
  K.finalize();
})();
