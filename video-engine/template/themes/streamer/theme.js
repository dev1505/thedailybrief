/*
 * Streamer template: a dark, glossy streaming-app UI (generic brand).
 * Long 16:9: autoplay hero preview (cold open) → brand sting → "Who's watching?" → search → result rows loading →
 * the "Episodes" list → one episode per section (title card, skip intro, player view, next-episode card) →
 * "Previously on" recap → continue watching + subscribe. The host owl lives in a profile-avatar pod, top right.
 * Vertical 9:16: a trailer feed of swipe-up story cards with big captions and app-style buttons.
 */
(async function () {
  const { anim, set, loop, hook, cue, clamp, lerp, easeInOut, easeOut, prog } = E;
  const { B, T, LINES, total, IMG, h, esc, icon, tr, tokens, image, kenBurns } = K;
  const stage = K.$("#stage");
  const V = K.VERTICAL;
  const RED = "#e5203a";
  const HOT = "#ff5468";
  document.body.classList.add(V ? "sr-vert" : "sr-long");

  /* ================= shared helpers ================= */
  const strip = (s) => String(s ?? "").replace(/\*\*/g, "");
  const pad2 = (n) => String(n).padStart(2, "0");
  const mmss = (sec) => `${Math.floor(Math.max(0, sec) / 60)}:${pad2(Math.floor(Math.max(0, sec) % 60))}`;
  const GAL = Object.keys(IMG)
    .filter((k) => /^gallery-\d+$/.test(k))
    .sort((a, b) => +a.split("-")[1] - +b.split("-")[1]);
  const ALL = [...new Set(["story", "topic", "trends", "market", "hq", "portrait", ...GAL, ...[0, 1, 2, 3, 4, 5].map((k) => `person-${k}`), "driver-0", "driver-1", "driver-2", ...Object.keys(IMG)])].filter((k) => IMG[k] && k !== "logo");
  if (!ALL.length && IMG.logo) ALL.push("logo");
  const nSec = B.sections.length;
  const TS = K.S.titleScale || 1;
  const MIR = !!K.S.mirror;
  document.body.classList.add("sr-lay-" + (K.S.layout || "a"), "sr-bg-" + (K.S.bg || 0), "sr-cap-" + (K.S.captions || "bottom"), MIR ? "sr-mir" : "sr-nomir");

  function boxFor(slot, maxW, maxH, minAR = 0.5, maxAR = 2.4) {
    const ar = clamp(K.imageAR(slot), minAR, maxAR);
    let w = maxW;
    let hh = maxW / ar;
    if (hh > maxH) {
      hh = maxH;
      w = maxH * ar;
    }
    return { w: Math.round(w), h: Math.round(hh) };
  }
  /** picture in a frame shaped like the picture (fits inside maxW × maxH) */
  function pic(slot, parent, cls, maxW, maxH, o = {}) {
    if (!slot || !IMG[slot]) return null;
    if (o.frame) {
      // variant picture frame (rounded / sharp / polaroid / tilted / organic) around the whole picture
      const fr = K.frame(slot);
      const pol = /polaroid/.test(fr);
      const px = pol ? 24 : 0;
      const py = pol ? 56 : 0;
      const b = boxFor(slot, maxW - px, maxH - py, o.minAR, o.maxAR);
      const wrap = h("div", `${cls} sr-fr ${fr}`, parent);
      wrap.style.width = b.w + px + "px";
      wrap.style.height = b.h + py + "px";
      const im = image(slot, wrap, "sr-fr-in", o);
      return Object.assign(im, { wrap, w: b.w + px, h: b.h + py, el: im.el, outer: wrap });
    }
    const im = image(slot, parent, cls, o);
    const b = boxFor(slot, maxW, maxH, o.minAR, o.maxAR);
    im.el.style.width = b.w + "px";
    im.el.style.height = b.h + "px";
    return Object.assign(im, b, { outer: im.el });
  }
  /** designed stand-in when a picture is missing: initials on a glossy gradient */
  function placeholder(parent, cls, name, w, hh) {
    const el = h("div", cls + " sr-ph", parent, `<b>${esc(K.initials(name || B.topic))}</b>${icon("film")}`);
    if (w) el.style.width = w + "px";
    if (hh) el.style.height = hh + "px";
    el.style.setProperty("--c", K.PALETTE[K.hash(String(name)) % K.PALETTE.length]);
    return { el, w, h: hh };
  }
  const logoHTML = (cls = "sr-logo") => `<div class="${cls}"><i>${icon("play")}</i><b>${esc(B.channel)}</b></div>`;

  /* one "episode picture" per section, as distinct as possible */
  const used = new Set();
  const take = (list) => {
    for (const s of list) if (s && IMG[s] && !used.has(s)) return used.add(s), s;
    return null;
  };
  const EP = {};
  B.sections.forEach((s) => {
    const v = s.visual || {};
    const pref = {
      story: ["story"],
      trends: ["trends"],
      market: ["market", "hq"],
      gallery: (v.items || []).map((x) => x.slot),
      twist: [v.slot],
      drivers: ["driver-0", "driver-1", "driver-2"],
      people: (v.people || []).map((p) => p.slot),
      profile: [v.image, "portrait", "topic", "hq"],
    }[s.kind];
    EP[s.id] = pref ? take(pref) : null;
  });
  B.sections.forEach((s, i) => {
    if (!EP[s.id]) EP[s.id] = take([...(s.kind === "watch" ? ["topic", "hq", "story"] : []), ...GAL, ...ALL]) || ALL[i % Math.max(1, ALL.length)] || null;
  });

  function reactFor(kind, text) {
    if (/ouch|oof|yikes|hurt|bad|worst|brutal|rough/i.test(text || "")) return "oops";
    if (kind === "twist") return "wow";
    if (kind === "numbers" || kind === "market") return "money";
    if (kind === "people") return "love";
    if (kind === "trends") return "fire";
    return "wow";
  }

  /** section reading text without the punch / next lines (they get their own sticker and card) */
  function secText(container, s) {
    const tLine = LINES[s.title.id];
    const title = h("div", "d-title sr-title v-title", container);
    const titleSpans = tokens(title, tLine);
    const tMark = h("div", "mark", title);
    const body = h("div", "d-body sr-body", container);
    const paras = [];
    const punches = [];
    let next = null;
    s.lines.forEach((l) => {
      const line = LINES[l.id];
      if (!line) return;
      if (l.cue === "punch") return void punches.push({ line });
      if (l.cue === "next") return void (next = { line });
      let parent = body;
      if (l.cue === "impact") {
        parent = h("div", "sr-impact", body);
        h("div", "sr-impact-k", parent, `${icon("bolt")}<span>${esc(tr("Why it matters to you"))}</span>`);
      }
      const p = h("p", "", parent);
      const spans = tokens(p, line);
      const mk = h("div", "mark", p);
      paras.push({ p, line, spans, mk, cue: l.cue === "impact" ? null : l.cue });
    });
    return { title, titleSpans, tMark, tLine, body, paras, punches, next };
  }

  /** words grouped into short caption chunks (2–3 lines when big) */
  function chunksOf(line, max = 6) {
    const out = [];
    let curr = [];
    line.tokens.forEach((tk, i) => {
      curr.push(i);
      if (curr.length >= max || (/[.!?,:;]$/.test(tk.w) && curr.length >= 3)) (out.push(curr), (curr = []));
    });
    if (curr.length) {
      if (curr.length <= 2 && out.length) out[out.length - 1].push(...curr);
      else out.push(curr);
    }
    return out;
  }
  /** chunked karaoke caption: one chunk on screen at a time, words light up as spoken */
  function chunkCaption(parent, line, cls, until, o = {}) {
    const groups = chunksOf(line, o.max || 6);
    return groups.map((g, k) => {
      const el = h("div", cls, parent);
      const spans = g.map((ti, j) => {
        const tk = line.tokens[ti];
        const sp = h("span", "tok" + (tk.em ? " em" : ""), el);
        sp.textContent = tk.w;
        if (j < g.length - 1) el.appendChild(document.createTextNode(" "));
        return sp;
      });
      const a = k === 0 ? line.start - 0.15 : line.tokens[g[0]].s - 0.03;
      const b = k < groups.length - 1 ? line.tokens[groups[k + 1][0]].s - 0.03 : until ?? line.end + 0.35;
      return { el, spans, g, a, b, line };
    });
  }
  function playChunks(chs) {
    chs.forEach((c) => {
      set(c.el, { opacity: 0, visibility: "hidden" }, 0);
      set(c.el, { visibility: "visible" }, c.a);
      anim(c.el, [{ opacity: 0, scale: 0.86 }, { opacity: 1, scale: 1 }], c.a, 0.22, { ease: "spring" });
      set(c.el, { visibility: "hidden" }, c.b);
      c.spans.forEach((sp, j) => {
        const tk = c.line.tokens[c.g[j]];
        anim(sp, [{ opacity: 0.38 }, { opacity: 1 }], tk.s, 0.08);
        anim(sp, [{ scale: 1 }, { scale: 1.12 }, { scale: 1 }], tk.s, 0.28, { ease: "out" });
      });
    });
  }

  if (V) await buildVertical();
  else await buildLong();

  /* ================================================================
   * LONG 16:9
   * ================================================================ */
  async function buildLong() {
    const LAY = K.S.layout || "a";
    const B_KINDS = new Set(["story", "profile", "people", "numbers", "trends", "gallery", "drivers", "watch"]);
    const POD = { x: K.mx(1790), y: 114 };
    const bg = h("div", "", stage);
    bg.id = "bg";
    bgRows(stage, [96, 404, 712], 220);
    K.particles(stage, { n: 26, colors: [RED, "#ffffff", "#ff9f43"], kind: "bokeh", min: 5, max: 14, seed: "streamer", drift: 220, rise: 140 });
    const camEl = h("div", "cam", stage);
    const ccEl = h("div", "sr-cc", stage);
    const podEl = h("div", "sr-pod pod-" + K.pick("pod", ["sq", "round", "tv"]), stage, `<i class="sr-pod-glow"></i><i class="sr-pod-caret">${icon("chev")}</i>`);
    const host = K.mascot(stage, { size: 140 });

    /* ---------- cold open: autoplay hero preview ---------- */
    const HB = T("hook");
    const L0 = HB.lines[0];
    const L1 = HB.lines[1];
    const L2 = HB.lines[2];
    const hkEl = h("div", "hook sr-hook", stage);
    const hkHeroWrap = h("div", "sr-hk-hero", hkEl);
    const hkSlot = IMG.story ? "story" : ALL[0];
    const hkHero = hkSlot ? image(hkSlot, hkHeroWrap, "sr-hk-img") : null;
    h("div", "sr-hk-vig", hkEl);
    const hkTop = h("div", "sr-hk-top", hkEl, `${logoHTML()}<span class="sr-hk-prev"><i></i>${esc(tr("Autoplay preview"))}</span>`);
    const hkRate = h("div", "sr-hk-rate", hkEl, `<span class="r">13+</span><span>HD</span><span>${icon("bellring")}</span>`);
    const hkBox = h("div", "sr-hk-box", hkEl);
    const hkKick = h("div", "sr-hk-kick", hkBox, `<span class="sr-top10"><small>TOP</small><b>10</b></span><span>${esc(tr("#1 in briefs today"))}</span>`);
    const hkHead = h("div", "sr-hk-head v-title", hkBox);
    const hkHeadSpans = L0 ? tokens(hkHead, L0, "hk-w") : [];
    const f1 = (B.facts || [])[1];
    const numOK = !!(L1 && f1 && /\d/.test(f1.big) && String(f1.big).length <= 12);
    const hkNum = h("div", "sr-hk-num " + (f1 ? f1.tone || "" : ""), hkEl);
    const hkBig = h("div", "sr-hk-big", hkNum, esc(numOK ? f1.big : ""));
    const hkSmall = h("div", "sr-hk-small", hkNum, esc(numOK ? f1.small : ""));
    const hkL1 = h("div", "sr-hk-cc", hkEl);
    const hkL1Spans = L1 ? tokens(hkL1, L1, "tok") : [];
    const hkProm = h("div", "sr-hk-prom v-title", hkEl);
    const hkPromSpans = L2 ? tokens(hkProm, L2, "hk-w") : [];
    const hkBtns = h("div", "sr-hk-btns", hkEl, `<span class="play">${icon("play")}${esc(tr("Play"))}</span><span class="info">${icon("plus")}${esc(tr("My List"))}</span>`);
    const hkBar = h("div", "sr-hk-bar", hkEl, `<i class="fill"></i><i class="knob"></i>`);
    const hkTime = h("div", "sr-hk-time", hkEl);
    const hkRing = h("div", "sr-hk-ring see-through", hkEl);
    const hkFlash = h("div", "sr-flash see-through qa-skip", hkEl);

    /* ---------- nav + scenes ---------- */
    const nav = h("div", "sr-nav", camEl);
    nav.innerHTML = `${logoHTML()}<div class="sr-links"><span class="on">${esc(tr("Home"))}</span><span>${esc(tr("Series"))}</span><span>${esc(tr("Films"))}</span><span>${esc(tr("New & Popular"))}</span><span>${esc(tr("My List"))}</span></div><div class="sr-navr">${icon("search")}${icon("bell")}</div>`;

    // brand sting
    const boot = h("div", "sr-scene sr-boot", camEl);
    const bootRing = h("div", "sr-boot-ring see-through", boot);
    const bootLogo = h("div", "sr-boot-logo", boot, icon("play"));
    const bootWord = h("div", "sr-boot-word", boot);
    const bootChars = K.letters(bootWord, B.channel, "sr-ch");
    const bootSweep = h("div", "sr-boot-sweep see-through", boot);

    // profile picker
    const pick = h("div", "sr-scene sr-pick", camEl);
    const pickTitle = h("div", "sr-pick-title v-title", pick, esc(K.titleCase(tr("Who's watching?"))));
    const pickRow = h("div", "sr-pick-row", pick);
    const PROF = [
      [tr("Kids"), "#2f7cf6"],
      [tr("Films"), "#14a85a"],
      [B.host, null],
      [tr("Series"), "#f59e0b"],
      [tr("Guest"), "#8b5cf6"],
    ];
    const tiles = PROF.map(([name, col]) => {
      const t = h("div", "sr-prof" + (col ? "" : " me"), pickRow);
      const face = h("div", "sr-prof-face", t);
      if (col) {
        face.style.background = `linear-gradient(150deg, ${col}, ${K.soft(col, 0.45)})`;
        face.innerHTML = `<i class="e1"></i><i class="e2"></i><i class="mo"></i>`;
      }
      const nm = h("div", "sr-prof-name", t, esc(name));
      return { t, face, nm };
    });
    const meTile = tiles[2];
    const spot = h("div", "sr-spot", pick);
    const spotSlot = IMG.topic ? "topic" : EP[B.sections[0].id];
    const spotPicBox = h("div", "sr-spot-pic", spot);
    const spotPic = pic(spotSlot, spotPicBox, "sr-spot-img", 300, 196, { credit: false });
    if (!spotPic) placeholder(spotPicBox, "sr-spot-img", B.topic, 300, 196);
    const spotTx = h("div", "sr-spot-tx", spot, `<div class="k">${esc(tr("Today's spotlight"))}</div>`);
    const spotTitle = h("div", "sr-spot-title", spotTx, esc(B.topic));
    const ST = B.stats || {};
    h("div", "sr-spot-meta", spotTx, `<span class="new">${esc(tr("New"))}</span>${ST.headlines ?? ""} ${esc(tr("headlines"))} · ${ST.outlets ?? ""} ${esc(tr("outlets"))}`);

    // search
    const srch = h("div", "sr-scene sr-search", camEl);
    const sbar = h("div", "sr-sbar", srch, icon("search"));
    const sPh = h("div", "sr-sph", sbar, esc(tr("Titles, people, topics")));
    const sText = h("div", "sr-stext", sbar);
    const sTyped = h("span", "", sText);
    const sCaret = h("span", "sr-caret", sText);
    h("div", "sr-sclear", sbar, icon("x"));
    const sBtn = h("div", "sr-sbtn", srch, `${icon("search")}<span>${esc(tr("Search"))}</span>`);
    const tops = h("div", "sr-tops", srch, `<div class="sr-h6">${esc(tr("Top searches"))}</div>`);
    const suggs = [...new Set([B.topic, ...(B.suggestions || []), ...(B.searches || []), ...(B.topics || [])].map((x) => String(x || "").trim()).filter(Boolean))].slice(0, 4);
    const topRows = suggs.map((sg, k) => {
      const r = h("div", "sr-top-row", tops);
      const th = h("div", "sr-top-th", r);
      const slot = ALL.length ? ALL[(k * 2 + 1) % ALL.length] : null;
      if (!pic(slot, th, "sr-top-img", 176, 99, { credit: false })) placeholder(th, "sr-top-img", sg, 176, 99);
      const tx = h("div", "sr-top-tx", r, esc(sg));
      K.clampLines(tx, 2);
      h("div", "sr-top-play", r, icon("play"));
      return r;
    });
    const trendBox = h("div", "sr-trend", srch, `<div class="sr-h6">${esc(tr("Trending now"))}</div>`);
    const trendTracks = [0, 1].map((r) => {
      const row = h("div", "sr-trow", trendBox);
      const track = h("div", "sr-ttrack", row);
      let x = 0;
      const list = [];
      for (let k = 0; ALL.length && (x < 1800 || k < 4); k++) {
        const slot = ALL[(k + r * 3) % ALL.length];
        const b = boxFor(slot, 420, 250, 0.6, 1.9);
        list.push([slot, b]);
        x += b.w + 18;
        if (k > 30) break;
      }
      [...list, ...list].forEach(([slot, b]) => {
        const im = image(slot, track, "sr-ttile", { credit: false });
        im.el.style.width = b.w + "px";
        im.el.style.height = b.h + "px";
      });
      return { track, half: x };
    });

    // prep: result rows loading
    const prep = h("div", "sr-scene sr-prep", camEl);
    const prHead = h("div", "sr-pr-head", prep, `${esc(tr("Results for"))} <b>“${esc(B.prompt)}”</b>`);
    const prStat = h("div", "sr-pr-stat", prep);
    const prSpin = h("div", "sr-spin", prStat, `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="4"/><circle cx="20" cy="20" r="16" fill="none" stroke="${RED}" stroke-width="4" stroke-linecap="round" stroke-dasharray="30 100"/></svg>`);
    const prStep = h("div", "sr-pr-step", prStat);
    const prCount = h("div", "sr-pr-count", prStat);
    const PROWS = [];
    const mkRow = (label, top, hh) => {
      const row = h("div", "sr-prow", prep);
      row.style.top = top + "px";
      h("div", "sr-h6", row, esc(label));
      const tw = h("div", "sr-ptrackw", row);
      tw.style.height = hh + "px";
      const track = h("div", "sr-ptrack", tw);
      const r = { row, track, tiles: [] };
      PROWS.push(r);
      return r;
    };
    const rowA = mkRow(tr("Headlines"), 252, 170);
    (B.prepFeed || []).slice(0, 10).forEach((f) => {
      const t = h("div", "sr-ptile sr-ptxt", rowA.track);
      const in_ = h("div", "sr-pin", t);
      const src = h("div", "sr-psrc", in_);
      K.mono(f.source, src);
      h("span", "", src, esc(f.source));
      K.clampLines(h("b", "", in_, esc(f.title)), 3);
      h("div", "sr-skel", t);
      rowA.tiles.push({ t, in_ });
    });
    const rowB = mkRow(tr("Pictures"), 490, 210);
    ALL.slice(0, 12).forEach((slot) => {
      const b = boxFor(slot, 380, 210, 0.6, 2);
      const t = h("div", "sr-ptile sr-ppic", rowB.track);
      t.style.width = b.w + "px";
      t.style.height = b.h + "px";
      const im = image(slot, t, "sr-pimg", { credit: false });
      h("div", "sr-skel", t);
      rowB.tiles.push({ t, in_: im.el });
    });
    const rowC = mkRow(tr("Sources"), 770, 74);
    if (!(B.sources || []).length) rowC.row.style.display = "none"; // no sources on screen
    (B.sources || []).slice(0, 14).forEach((src) => {
      const t = h("div", "sr-ptile sr-psrcpill", rowC.track);
      const in_ = h("div", "sr-pin", t);
      K.mono(src, in_, "mono round");
      h("span", "", in_, esc(src));
      h("div", "sr-skel", t);
      rowC.tiles.push({ t, in_ });
    });

    // board: the Episodes page
    const board = h("div", "sr-scene sr-board", camEl);
    const bh = h("div", "sr-bh", board);
    const bhSlot = IMG.topic ? "topic" : EP[B.sections[0].id];
    const bhPicBox = h("div", "sr-bh-pic", bh);
    const bhPic = pic(bhSlot, bhPicBox, "sr-bh-img", 720, 380, { frame: true });
    if (!bhPic) placeholder(bhPicBox, "sr-bh-img", B.topic, 600, 340);
    const bhTitle = h("div", "sr-bh-title v-title", bh, esc(K.titleCase(B.topic)));
    const bhMeta = h("div", "sr-bh-meta", bh, `<span class="new">${esc(tr("New"))}</span><span>${esc(B.dateShort)}</span><span>${nSec} ${esc(tr("episodes"))}</span><span class="box">HD</span><span class="box">CC</span>`);
    const bhBtns = h("div", "sr-bh-btns", bh, `<span class="play">${icon("play")}${esc(tr("Play"))}</span><span class="list">${icon("plus")}${esc(tr("My List"))}</span>`);
    const story0 = B.sections.find((s) => s.kind === "story");
    const descTxt = [B.profile && B.profile.description, story0 && story0.visual && story0.visual.lead && story0.visual.lead.title].filter(Boolean).map(strip).join(". ");
    const bhDesc = h("div", "sr-bh-desc", bh, esc(descTxt || B.topic));
    K.clampLines(bhDesc, 3);
    const eps = h("div", "sr-eps", board);
    const epsHead = h("div", "sr-eps-head", eps, `<b>${esc(tr("Episodes"))}</b><span class="sr-season">${esc(tr("Today's brief"))} · ${esc(B.dateShort)} ${icon("chev")}</span>`);
    const epsList = h("div", "sr-eps-list", eps);
    const rowH = Math.min(132, Math.floor(((MIR ? 624 : 716) - (nSec - 1) * 8) / nSec));
    const TW = Math.round((rowH - 14) * 1.6);
    const epRows = B.sections.map((s, i) => {
      const blk = T(`sec-${i}`);
      const r = h("div", "sr-ep", epsList);
      r.style.height = rowH + "px";
      const hl = h("div", "sr-ep-hl", r);
      h("div", "sr-ep-n", r, String(i + 1));
      const th = h("div", "sr-ep-th", r);
      th.style.width = TW + "px";
      th.style.height = rowH - 14 + "px";
      const im = pic(EP[s.id], th, "sr-ep-img", TW, rowH - 14, { credit: false });
      if (!im) placeholder(th, "sr-ep-img", s.label, TW, rowH - 14);
      const play = h("div", "sr-ep-play", th, icon("play"));
      const tx = h("div", "sr-ep-tx", r);
      h("b", "", tx, esc(s.label));
      const sm = h("span", "", tx, esc(strip(s.summary || s.title.text)));
      K.clampLines(sm, rowH > 100 ? 2 : 1);
      const du = h("div", "sr-ep-du", r, `<span>${mmss(blk.end - blk.start)}</span><i><u></u></i>`);
      return { r, hl, th, im, play, du, fill: K.$("u", du) };
    });

    // sections
    const secs = B.sections.map((s, i) => (s.kind === "twist" ? buildTwist(s, i) : buildSection(s, i)));

    // recap: "Previously on"
    const RB = T("recap");
    const rec = h("div", "sr-scene sr-recap", camEl);
    h("div", "sr-rec-head", rec, `<span>${esc(tr("Previously on"))}</span><b>${esc(B.channel)}</b>`);
    const recRow = h("div", "sr-rec-row", rec);
    const recLines = RB ? RB.lines : [];
    const nR = Math.max(1, recLines.length);
    const RCW = Math.floor((1728 - (nR - 1) * 32) / nR);
    const recSlots = [...new Set([EP[B.sections[0].id], ...B.sections.map((s) => EP[s.id]).reverse(), ...ALL])].filter(Boolean);
    const recCards = recLines.map((l, k) => {
      const c = h("div", "sr-rc", recRow);
      c.style.width = RCW + "px";
      const pb = h("div", "sr-rc-pic", c);
      const slot = recSlots[k % Math.max(1, recSlots.length)];
      const im = pic(slot, pb, "sr-rc-img", RCW - 36, 300, { credit: false, frame: true });
      if (!im) placeholder(pb, "sr-rc-img", B.topic, RCW - 36, 300);
      h("div", "sr-rc-n", c, `<b>${k + 1}</b>`);
      const tx = h("div", "sr-rc-tx", c);
      const p = h("p", "", tx);
      const line = LINES[l.id];
      const spans = tokens(p, line);
      const mk = h("div", "mark", p);
      return { c, im, tx, p, spans, mk, line };
    });

    // outro: continue watching + subscribe
    const OB = T("outro");
    const out = h("div", "sr-scene sr-outro", camEl);
    h("div", "sr-out-head v-title", out, esc(K.titleCase(tr("Continue watching"))));
    const cwWrap = h("div", "sr-cw", out);
    const cwTrack = h("div", "sr-cw-track", cwWrap);
    let cwHalf = 0;
    const cwTiles = [];
    for (let rep = 0; rep < 2; rep++)
      B.sections.forEach((s, i) => {
        const t = h("div", "sr-cw-t", cwTrack);
        const th = h("div", "sr-cw-th", t);
        const im = pic(EP[s.id], th, "sr-cw-img", 290, 163, { credit: false });
        if (!im) placeholder(th, "sr-cw-img", s.label, 290, 163);
        h("div", "sr-cw-bar", t, "<i></i>");
        h("div", "sr-cw-lab", t, `<b>E${i + 1}</b> ${esc(s.label)}`);
        if (!rep) cwHalf += 290 + 24;
        cwTiles.push(t);
      });
    const qLine = OB ? OB.lines.find((l) => /^outro-0/.test(l.id)) || null : null;
    const cmt = h("div", "sr-cmt", out);
    h("div", "sr-cmt-top", cmt, `<div class="mono round" style="background:${RED}">${esc(K.initials(B.channel))}</div><div><b>${esc(B.channel)}</b><span>${icon("flag")} ${esc(tr("Pinned"))}</span></div>`);
    const cmtTx = h("div", "sr-cmt-tx", cmt);
    const cmtP = h("p", "", cmtTx);
    const cmtSpans = qLine ? tokens(cmtP, qLine) : [];
    const cmtMk = h("div", "mark", cmtP);
    if (!qLine) cmtP.textContent = tr("Tell me in the comments.");
    const cmtIn = h("div", "sr-cmt-in", cmt, `<span>${esc(tr("Add a comment…"))}</span><i>${icon("send")}</i>`);
    const chan = h("div", "sr-chan", out);
    const chanAv = h("div", "sr-chan-av", chan);
    const chanTx = h("div", "sr-chan-tx", chan, `<b>${esc(B.channel)}</b><span>${esc(B.host)} · ${esc(tr("New brief every day"))}</span>`);
    const chanBtns = h("div", "sr-chan-btns", chanTx);
    const subWrap = h("div", "sr-sub", chanBtns);
    const subOff = h("div", "sr-sub-b off", subWrap, `${icon("bell")}${esc(tr("Subscribe"))}`);
    const subOn = h("div", "sr-sub-b on", subWrap, `${icon("check")}${esc(tr("Subscribed"))}`);
    h("div", "sr-like", chanBtns, `${icon("thumb")}`);

    const cur = K.cursor(camEl, { fill: "#ffffff", stroke: "#111" });
    const flash = h("div", "sr-flash see-through qa-skip", stage);
    const fade = h("div", "sr-fade", stage);

    /* ---------- section builders ---------- */
    function buildCtrl(parent, s, i) {
      const c = h("div", "sr-ctrl", parent);
      c.innerHTML = `<div class="sr-track"><i class="fill"></i><i class="knob"></i></div><div class="sr-crow"><div class="l">${icon("play")}${icon("clock")}${icon("right")}</div><div class="c"><b>E${i + 1}</b><span>${esc(s.label)}</span></div><div class="r"><span class="time"></span>${icon("comment")}${icon("grid")}</div></div>`;
      return { el: c, fill: K.$(".fill", c), knob: K.$(".knob", c), time: K.$(".time", c) };
    }
    function buildTC(parent, s, i, slot) {
      const tc = h("div", "sr-tc", parent);
      const im = slot ? image(slot, tc, "sr-tc-img") : null;
      if (!im) placeholder(tc, "sr-tc-img", s.label);
      h("div", "sr-tc-shade", tc);
      const txt = h("div", "sr-tc-txt", tc);
      const kick = h("div", "sr-tc-kick", txt, `<span class="sr-top10"><small>EP</small><b>${i + 1}</b></span><span>${esc(tr("Episode"))} ${i + 1} · ${esc(B.topic)}</span>`);
      const lab = h("div", "sr-tc-lab v-title", txt, esc(K.titleCase(s.label)));
      const sum = h("div", "sr-tc-sum", txt, esc(strip(s.summary || s.title.text)));
      K.clampLines(sum, 2);
      const skip = h("div", "sr-tc-skip", tc, `<span>${esc(tr("Skip intro"))}</span>${icon("right")}`);
      const bar = h("div", "sr-tc-bar", tc, "<i></i>");
      return { tc, im, kick, lab, sum, skip, bar: K.$("i", bar) };
    }
    function buildNext(parent, line, i) {
      const ns = B.sections[i + 1];
      const nx = h("div", "sr-next", parent);
      const top = h("div", "sr-nx-top", nx);
      const th = h("div", "sr-nx-th", top);
      const nslot = ns ? EP[ns.id] : EP[B.sections[0].id];
      if (!pic(nslot, th, "sr-nx-img", 220, 124, { credit: false })) placeholder(th, "sr-nx-img", ns ? ns.label : B.topic, 220, 124);
      h("i", "sr-nx-play", th, icon("play"));
      h("div", "sr-nx-meta", top, `<span>${esc(tr(ns ? "Next episode" : "Up next"))}</span><b>${ns ? `E${i + 2} · ${esc(ns.label)}` : esc(tr("Recap"))}</b>`);
      const ln = h("div", "sr-nx-line", nx);
      const spans = tokens(ln, line);
      const mk = h("div", "mark", ln);
      const foot = h("div", "sr-nx-foot", nx);
      const ringC = 2 * Math.PI * 17;
      foot.innerHTML = `<svg class="sr-nx-ring" viewBox="0 0 44 44"><circle cx="22" cy="22" r="17" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="4"/><circle class="arc" cx="22" cy="22" r="17" fill="none" stroke="${RED}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${ringC}" stroke-dashoffset="${ringC}" transform="rotate(-90 22 22)"/></svg><span class="sr-nx-cd"></span>`;
      const btn = h("div", "sr-nx-btn", foot, `${icon("play")}<span>${esc(tr("Play now"))}</span>`);
      return { nx, th, ln, spans, mk, line, cd: K.$(".sr-nx-cd", foot), arc: K.$(".arc", foot), ringC, btn };
    }
    function buildSticker(parent, line, cx, cy, w, hh) {
      const wrap = h("div", "sr-st-wrap", parent);
      wrap.style.cssText = `left:${cx - w / 2}px;top:${cy - hh / 2}px;width:${w}px;height:${hh}px`;
      const st = h("div", "sr-sticker", wrap);
      h("div", "sr-st-ic", st, icon("fire"));
      const tx = h("div", "sr-st-tx", st);
      const spans = tokens(tx, line, "tok");
      return { wrap, st, tx, spans, line };
    }

    /** section geometry for the variant's layout family (a: text | visual, b: visual band on top + text below, c: backdrop + glass text card) */
    function geo(kind) {
      const lay = LAY === "b" && !B_KINDS.has(kind) ? "a" : LAY;
      if (lay === "b") return { lay, tx: { x: 96, y: 672, w: 1728, h: 262 }, vis: { x: 96, y: 236, w: 1728, h: 410 } };
      if (lay === "c") return { lay, tx: { x: K.mx(1060, 800), y: 236, w: 800, h: 698 }, vis: { x: K.mx(96, 900), y: 236, w: 900, h: 698 } };
      return { lay, tx: { x: K.mx(96, 830), y: 140, w: 830, h: 800 }, vis: { x: K.mx(980, 880), y: 222, w: 880, h: 712 } };
    }

    function buildVis(s, vis, slot, g) {
      const v = s.visual || {};
      const VW = g.vis.w;
      const VH = g.vis.h;
      const isB = g.lay === "b";
      let items = {};
      if (s.kind === "story") {
        const hs = IMG.story ? "story" : slot;
        items = K.buildVisual(s, vis, { heroSlot: hs || null });
        if (items.lead && items.lead.img) {
          const b = isB ? boxFor(hs, 720, VH) : boxFor(hs, VW, 390);
          items.lead.el.style.width = b.w + "px";
          items.lead.el.style.height = b.h + "px";
          items.lead.el.classList.add(K.frame(hs));
        }
        const row = h("div", "sr-vrow", vis);
        ["related", "coverage"].forEach((k) => {
          const p = vis.querySelector(`:scope > [data-key="${k}"]`);
          if (p) row.appendChild(p);
        });
        const why = vis.querySelector(':scope > [data-key="why"]');
        if (why) why.remove(), delete items.why;
      } else if (s.kind === "profile") {
        items = K.buildVisual(s, vis, { profileSlot: slot || null });
        if (items.photo) {
          const b = boxFor(slot, isB ? 420 : 360, VH);
          items.photo.el.style.width = b.w + "px";
          items.photo.el.style.height = b.h + "px";
          items.photo.el.classList.add(K.frame(slot));
        }
      } else if (s.kind === "people") {
        if (!isB) h("div", "sr-h6", vis, `${icon("star")}${esc(tr("Cast & crew"))}`);
        items = K.buildVisual(s, vis);
        const n = (v.people || []).length;
        const grid = K.$(".people", vis);
        const GH = isB ? VH : VH - 52;
        const cells = K.layout(n, { x: 0, y: 0, w: VW, h: GH }, isB ? { grid: "even", cellRatio: 0.7, gap: 18 } : { cellRatio: 0.72, gap: 18 });
        if (grid) grid.style.cssText = `display:block;position:relative;width:${VW}px;height:${GH}px`;
        (v.people || []).forEach((pp, k) => {
          const it = items[`person-${k}`];
          if (!it) return;
          K.place(it.el, cells[k]);
          it.cell = cells[k];
          if (!it.img) K.$(".person-ini", it.el).insertAdjacentHTML("beforeend", icon("user"));
        });
      } else if (s.kind === "numbers") {
        if (!isB) h("div", "sr-h6", vis, `${icon("rocket")}${esc(tr("Top 10 · by the numbers"))}`);
        items = K.buildVisual(s, vis);
        const stats = v.stats || [];
        const n = stats.length;
        const GH = isB ? VH : VH - 52;
        const grid = K.$(".stat-grid", vis);
        const cells = K.layout(n, { x: 0, y: 0, w: VW, h: GH }, isB ? { grid: "even", cellRatio: 1.05, gap: 20 } : { grid: K.S.grid === "hero" ? "mosaic" : K.S.grid, cellRatio: 1.4, gap: 20 });
        if (grid) grid.style.cssText = `display:block;position:relative;width:${VW}px;height:${GH}px`;
        const nslots = [...GAL.filter((x) => !Object.values(EP).includes(x)), ...GAL, ...ALL];
        stats.forEach((st, k) => {
          const it = items[`stat-${k}`];
          if (!it) return;
          const c = cells[k];
          const el = it.el;
          K.place(el, c);
          const rk = Math.round(Math.min(118, c.w * 0.28));
          const rank = h("div", "sr-rank", el);
          rank.style.width = Math.round(rk * 1.45) + "px";
          rank.innerHTML = `<svg viewBox="0 0 160 260" preserveAspectRatio="xMinYMax meet"><text x="6" y="250">${k + 1}</text></svg>`;
          const poster = h("div", "sr-poster", el);
          poster.style.left = rk + "px";
          const pp = h("div", "sr-poster-pic", poster);
          const ph = Math.max(50, Math.min(190, c.h - 165));
          pp.style.height = ph + "px";
          const sl = nslots[k % Math.max(1, nslots.length)];
          if (!pic(sl, pp, "sr-poster-img", c.w - rk - 32, ph, { credit: false })) placeholder(pp, "sr-poster-img", st.small, Math.min(160, c.w - rk - 32), ph);
          poster.appendChild(it.big);
          const sm = K.$(".small", el);
          poster.appendChild(sm);
          K.clampLines(sm, 2);
          it.poster = poster;
        });
      } else if (s.kind === "trends") {
        const col = h("div", "sr-vcol", vis);
        items = K.buildVisual(s, col);
        const ts = IMG.trends ? "trends" : slot;
        const pb = h("div", "sr-trend-pic", vis);
        const im = pic(ts, pb, "sr-tp-img", isB ? 420 : 300, VH, { frame: true });
        if (!im) pb.remove();
        else items._pic = { el: pb, img: im };
      } else if (s.kind === "gallery") {
        if (!isB) h("div", "sr-h6", vis, `${icon("image")}${esc(tr("More like this"))}`);
        items = K.buildVisual(s, vis);
        const n = (v.items || []).length || 1;
        const cw = Math.floor((VW - (n - 1) * 18) / n);
        (v.items || []).forEach((it, k) => {
          const e = items[`pic-${k}`];
          if (e && e.img) {
            const b = isB ? boxFor(it.slot, cw - 24, 250) : boxFor(it.slot, 300, Math.min(190, Math.floor((VH - 52) / n) - 24));
            e.img.el.style.width = b.w + "px";
            e.img.el.style.height = b.h + "px";
            e.img.el.classList.add(K.frame(it.slot));
          }
          if (e) K.clampLines(K.$(".pic-body b", e.el), isB ? 2 : 3);
        });
      } else if (s.kind === "drivers") {
        items = K.buildVisual(s, vis);
        (v.drivers || []).forEach((d, k) => {
          const e = items[`driver-${k}`];
          if (e && e.img) {
            const b = boxFor(`driver-${k}`, isB ? 300 : 170, isB ? 190 : 140);
            e.img.el.style.width = b.w + "px";
            e.img.el.style.height = b.h + "px";
          }
          if (e) K.clampLines(K.$("b", e.el), 2);
        });
      } else if (s.kind === "watch") {
        const pb = h("div", "sr-wbanner", vis);
        const im = pic(slot, pb, "sr-wb-img", isB ? 640 : VW, isB ? VH : 330, { frame: true });
        if (!im) pb.remove();
        const col = h("div", "sr-wcol", vis);
        h("div", "sr-h6", col, `${icon("eye")}${esc(tr("Coming up"))}`);
        items = K.buildVisual(s, col);
        if (im) items._pic = { el: pb, img: im };
      } else {
        items = K.buildVisual(s, vis, { chartW: 520, chartH: 170 });
      }
      return items;
    }

    function buildSection(s, i) {
      const g = geo(s.kind);
      const sec = h("div", `sr-scene sr-sec k-${s.kind} sl-${g.lay}`, camEl);
      sec.style.setProperty("--c", s.color || RED);
      const slot = EP[s.id];
      const bd = g.lay === "c" && slot ? image(slot, sec, "sr-sec-bd", { fit: "cover", credit: false }) : null;
      if (bd) h("div", "sr-sec-bdshade", sec);
      const content = h("div", "sr-content", sec);
      const ptop = h("div", "sr-ptop", content, `<i class="sr-back">${icon("right")}</i><div><span>${esc(tr("Episode"))} ${i + 1} · ${esc(B.topic)}</span><b>${esc(s.label)}</b></div>`);
      let glass = null;
      if (g.lay === "c") {
        glass = h("div", "sr-glass", content);
        glass.style.cssText = `left:${g.tx.x}px;top:${g.tx.y}px;width:${g.tx.w}px;height:${g.tx.h}px`;
      }
      const txWrap = h("div", "sr-tx", content);
      const pad = g.lay === "c" ? 40 : 0;
      txWrap.style.cssText = `left:${g.tx.x + pad}px;top:${g.tx.y + pad}px;width:${g.tx.w - 2 * pad}px;height:${g.tx.h - 2 * pad}px`;
      const tx = secText(txWrap, s);
      const vis = h("div", `sr-vis vk-${s.kind}${g.lay === "b" ? " vb" : ""}`, content);
      vis.style.cssText = `left:${g.vis.x}px;top:${g.vis.y}px;width:${g.vis.w}px;height:${g.vis.h}px`;
      const items = buildVis(s, vis, slot, g);
      const ctrl = buildCtrl(sec, s, i);
      const next = tx.next ? buildNext(sec, tx.next.line, i) : null;
      const stc = { cx: g.vis.x + g.vis.w / 2, cy: g.vis.y + g.vis.h / 2, w: Math.min(g.vis.w, 1100), h: g.vis.h };
      const stickers = tx.punches.map((p) => buildSticker(sec, p.line, stc.cx, stc.cy, stc.w, stc.h));
      const tc = buildTC(sec, s, i, slot);
      return { s, i, g, sec, slot, bd, content, ptop, glass, txWrap, tx, vis, items, ctrl, next, stickers, stc, tc };
    }

    function buildTwist(s, i) {
      const v = s.visual || {};
      const sec = h("div", "sr-scene sr-sec sr-twist k-twist", camEl);
      const slot = v.slot && IMG[v.slot] ? v.slot : EP[s.id];
      const bdrop = slot ? image(slot, sec, "sr-tw-bd", { fit: "cover", credit: false }) : null;
      h("div", "sr-tw-shade", sec);
      const content = h("div", "sr-content", sec);
      // phase A: the cliff-hanger end card with a countdown
      const A = h("div", "sr-twA", content);
      const aKick = h("div", "sr-tw-kick", A, `${icon("bolt")}<span>${esc(tr(v.kicker || "Plot twist"))}</span>`);
      const tLine = LINES[s.title.id];
      const aTitle = h("div", "d-title sr-twA-title v-title", A);
      const aSpans = tokens(aTitle, tLine);
      const aMark = h("div", "mark", aTitle);
      const C = 2 * Math.PI * 76;
      const cd = h("div", "sr-cd", A, `<svg viewBox="0 0 180 180"><circle cx="90" cy="90" r="76" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="8"/><circle class="arc" cx="90" cy="90" r="76" fill="none" stroke="${RED}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}" transform="rotate(-90 90 90)"/></svg><b class="sr-cd-n">3</b>`);
      const cdTx = h("div", "sr-cd-tx", A);
      // blackout
      const black = h("div", "sr-tw-black", sec, `<i></i>`);
      // phase B: the reveal
      const Bp = h("div", "sr-twB", content);
      const bL = h("div", "sr-twB-l", Bp);
      h("div", "sr-tw-kick", bL, `${icon("bolt")}<span>${esc(tr(v.kicker || "Plot twist"))}</span>`);
      const big = h("div", "sr-tw-big " + (v.tone || "flat"), bL, esc(v.big || ""));
      const small = h("div", "sr-tw-small", bL, esc(v.small || ""));
      const twL = s.lines.find((l) => l.cue === "twist") || s.lines.find((l) => l.cue !== "punch" && l.cue !== "next");
      const twLine = twL ? LINES[twL.id] : null;
      const detail = h("div", "sr-tw-detail", bL);
      const dp = h("p", "", detail);
      const dSpans = twLine ? tokens(dp, twLine) : [];
      const dMark = h("div", "mark", dp);
      const bR = h("div", "sr-twB-r", Bp);
      const im = pic(slot, bR, "sr-tw-img", 800, 560, { frame: true });
      const pill = h("div", `sr-tw-pill ${v.tone || "flat"}`, bR, `${icon(v.tone === "down" ? "down" : v.tone === "up" ? "up" : "flat")}<span>${esc(v.small || tr("Plot twist"))}</span>`);
      // other plain lines (rare): shown under the detail
      const extra = s.lines.filter((l) => l !== twL && l.cue !== "punch" && l.cue !== "next").map((l) => {
        const p = h("p", "", detail);
        const line = LINES[l.id];
        return { p, line, spans: tokens(p, line), mk: h("div", "mark", p) };
      });
      const punches = s.lines.filter((l) => l.cue === "punch").map((l) => ({ line: LINES[l.id] }));
      const nl = s.lines.find((l) => l.cue === "next");
      const ctrl = buildCtrl(sec, s, i);
      const next = nl ? buildNext(sec, LINES[nl.id], i) : null;
      const stc = { cx: K.mx(1420), cy: 520, w: 860, h: 560 };
      const stickers = punches.map((p) => buildSticker(sec, p.line, stc.cx, stc.cy, stc.w, stc.h));
      return { s, i, twist: true, stc, sec, slot, bdrop, content, A, aKick, aTitle, aSpans, aMark, tLine, cd, cdArc: K.$(".arc", cd), cdN: K.$(".sr-cd-n", cd), C, cdTx, black, Bp, bL, big, small, detail, dp, dSpans, dMark, twLine, extra, bR, im, pill, ctrl, next, stickers, tx: { tLine, paras: [] } };
    }

    /* ================= measure & fit ================= */
    await K.ready();
    K.setRoot(camEl);
    // hook text
    if (L0) K.fit(hkHead, { min: 50, max: 118 * TS, maxW: 1250, maxH: 420 });
    if (L2) K.fit(hkProm, { min: 50, max: 104 * TS, maxW: 1250, maxH: 450 });
    if (numOK) K.fit(hkBig, { min: 120, max: 300, maxW: 1250, maxH: 330 });
    if (L1) K.fit(hkL1, { min: 26, max: 40, maxW: 1250, maxH: 110 });
    K.fit(spotTitle, { min: 30, max: 56 * TS, maxH: 136 });
    // the typed prompt keeps the size at which the WHOLE prompt fits before the clear icon
    sTyped.textContent = B.prompt;
    K.fit(sText, { min: 22, max: 44, maxW: sText.clientWidth, maxH: 64 });
    sTyped.textContent = "";
    K.fit(prHead, { min: 26, max: 46, maxW: 1540, maxH: 64 });
    K.fit(bhTitle, { min: 36, max: 66 * TS, maxW: 720, maxH: 150 });
    // board left column must end above the subtitles
    if (bh.offsetHeight > 820 && bhPic) {
      const b2 = boxFor(bhSlot, 720, Math.max(200, 380 - (bh.offsetHeight - 820)));
      bhPic.el.style.width = b2.w + "px";
      bhPic.el.style.height = b2.h + "px";
    }
    // sections
    secs.forEach((d) => {
      if (d.twist) {
        K.fit(d.aTitle, { min: 60, max: 130 * TS, maxW: 1500, maxH: 300 });
        K.fit(d.big, { min: 70, max: 190, maxW: 860, maxH: 300 });
        K.fit(d.detail, { min: 24, max: 40, maxW: 860, maxH: 930 - 220 - d.big.offsetHeight - d.small.offsetHeight - 120 });
        d.aBoxes = K.wordBoxes(d.aSpans);
        d.dBoxes = K.wordBoxes(d.dSpans);
        d.extra.forEach((x) => (x.boxes = K.wordBoxes(x.spans)));
        d.stickers.forEach((st) => K.fit(st.tx, { min: 50, max: 124, maxW: 700, maxH: 300 }));
        if (d.next) (K.fit(d.next.ln, { min: 20, max: 30, maxH: 84 }), (d.next.boxes = K.wordBoxes(d.next.spans)));
        d.nextRect = d.next ? K.rectOf(d.next.th) : null;
        return;
      }
      const zf = K.fitBox(d.vis, d.g.vis.h);
      // CSS zoom also scales the offsets: keep the zoomed panel column anchored in its slot
      if (zf < 1) d.vis.style.cssText += `;left:${(d.g.vis.x / zf).toFixed(1)}px;top:${(d.g.vis.y / zf).toFixed(1)}px;width:${(d.g.vis.w / zf).toFixed(1)}px`;
      if (d.g.lay === "b") {
        // title column left, narration column right
        const tw = 600;
        d.tx.title.style.width = tw + "px";
        K.fit(d.tx.title, { min: 34, max: 60 * TS, maxW: tw, maxH: d.g.tx.h });
        d.tx.body.style.cssText += `;left:${tw + 50}px;top:0;width:${d.g.tx.w - tw - 50}px`;
        K.fit(d.tx.body, { min: 18, max: 32, maxH: d.g.tx.h });
        if (MIR) (d.tx.title.style.left = d.g.tx.w - tw + "px"), (d.tx.body.style.left = "0px");
        K.measureText(d.tx);
      } else {
        const wTx = d.txWrap.clientWidth;
        d.tx.title.style.width = d.tx.body.style.width = wTx + "px";
        K.fitSection(d.tx, { titleMin: 36, titleMax: 64 * TS, titleMaxH: d.g.lay === "c" ? 200 : 230, bodyMin: 19, bodyMax: d.g.lay === "c" ? 31 : 34, bottom: d.txWrap.clientHeight - 6, gap: 26 });
      }
      d.vis.querySelectorAll(".person-tx").forEach((pt) => {
        const bn = K.$("b", pt);
        bn.style.whiteSpace = "nowrap";
        K.fit(bn, { min: 13, max: 22, maxW: pt.clientWidth - 28, maxH: 30 });
      });
      Object.values(d.items).forEach((it) => it && it.el && (it.rect = K.rectOf(it.el)));
      d.stickers.forEach((st) => K.fit(st.tx, { min: 44, max: 124, maxW: Math.min(700, d.stc.w - 140), maxH: Math.min(300, d.stc.h - 120) }));
      if (d.next) (K.fit(d.next.ln, { min: 20, max: 30, maxH: 84 }), (d.next.boxes = K.wordBoxes(d.next.spans)));
      K.fit(d.tc.lab, { min: 60, max: 140 * TS, maxW: 1300, maxH: 170 });
      d.nextRect = d.next ? K.rectOf(d.next.th) : null;
      d.skipRect = K.rectOf(d.tc.skip);
      d.nextBtnRect = d.next ? K.rectOf(d.next.btn) : null;
      // numbers: fit the big values in their poster
      if (d.s.kind === "numbers")
        Object.keys(d.items).forEach((k) => {
          const it = d.items[k];
          if (it && it.big && it.poster) K.fit(it.big, { min: 28, max: 66, maxW: it.big.clientWidth, maxH: 80 });
        });
    });
    secs.forEach((d) => d.next && (d.nextBtnRect = K.rectOf(d.next.btn)));
    recCards.forEach((r) => {
      K.fit(r.tx, { min: 24, max: 40, maxW: RCW - 48, maxH: 270 });
      r.boxes = K.wordBoxes(r.spans);
    });
    if (qLine) {
      K.fit(cmtTx, { min: 26, max: 46, maxW: 760, maxH: 170 });
      cmt.boxes = K.wordBoxes(cmtSpans);
    }
    const ccLines = [];
    const mkCC = (lines, endT) =>
      lines.forEach((l, k) => {
        const el = h("div", "sr-ccl", ccEl);
        const spans = tokens(el, l, "tok");
        K.fit(el, { min: 22, max: 34, maxW: 1500, maxH: 96 });
        ccLines.push({ el, spans, l, a: l.start - 0.2, b: k < lines.length - 1 ? lines[k + 1].start - 0.25 : endT });
      });
    const meRect = K.rectOf(meTile.face);
    const sbarRect = K.rectOf(sbar);
    const sBtnRect = K.rectOf(sBtn);
    const epRects = epRows.map((r) => ({ row: K.rectOf(r.r), th: K.rectOf(r.th) }));
    const chanAvRect = K.rectOf(chanAv);
    const subRect = K.rectOf(subWrap);
    const recRects = recCards.map((r) => K.rectOf(r.c));

    /* ================= schedule ================= */
    set(fade, { opacity: 0 }, 0);
    set(flash, { opacity: 0 }, 0);
    const hide = (el, t) => set(el, { opacity: 0, visibility: "hidden" }, t);
    [boot, pick, srch, prep, board, rec, out, ...secs.map((d) => d.sec)].forEach((sc) => hide(sc, 0));
    hide(nav, 0);
    hide(podEl, 0);
    const scIn = (sc, t) => set(sc, { opacity: 1, visibility: "visible" }, t);

    /* ---------- hook ---------- */
    const t0 = HB.start;
    const t1 = HB.end;
    anim(hkHeroWrap, [{ scale: 0.2, translate: "540px 300px", opacity: 0 }, { opacity: 1, offset: 0.15 }, { scale: 1, translate: "0px 0px", opacity: 1 }], t0, 0.55, { ease: "out" });
    if (hkHero) kenBurns(hkHero, t0 + 0.3, t1 - t0 + 0.4, { dx: 3, dy: 1 });
    cue(t0 + 0.02, "whoosh", 1);
    cue(t0 + 0.32, "boom", 1);
    anim(hkFlash, [{ opacity: 0.85 }, { opacity: 0 }], t0 + 0.3, 0.45, { ease: "out" });
    anim([hkTop, hkRate], [{ opacity: 0, translate: "0 -20px" }, { opacity: 1, translate: "0 0" }], t0 + 0.4, 0.4, { stagger: 0.1 });
    anim(hkKick, [{ opacity: 0, translate: "-40px 0" }, { opacity: 1, translate: "0 0" }], t0 + 0.35, 0.4, { ease: "spring" });
    hkHeadSpans.forEach((sp, k) => {
      const tk = L0.tokens[k];
      anim(sp, [{ opacity: 0, scale: 1.9, filter: "blur(10px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], tk.s - 0.06, 0.22, { ease: "out" });
      if (k % 2 === 0) cue(tk.s - 0.04, "tick", 0.45);
    });
    anim(hkBar.firstChild, [{ scale: "0 1" }, { scale: "1 1" }], t0, t1 - t0, { ease: "linear" });
    hook((t) => {
      const q = prog(t, t0, t1);
      hkBar.lastChild.style.left = (q * 100).toFixed(2) + "%";
      hkTime.textContent = "-" + mmss(Math.ceil((t1 - t) * 1) + 0);
    });
    // host bursts out of the screen
    host.place(0, 0.001, K.mx(1640), 1240, 0.3);
    host.assemble(t0 + 0.15);
    host.place(t0 + 0.2, 0.55, K.mx(1640), 640, 1.75, "spring");
    anim(hkRing, [{ opacity: 0.9, scale: 0.2 }, { opacity: 0, scale: 2.4 }], t0 + 0.42, 0.7, { ease: "out" });
    K.burst(hkEl, K.mx(1640), 640, t0 + 0.45, { n: 22, dist: 280, kind: "spark", sound: false });
    host.react(t0 + 0.7, "wow");
    if (L1) {
      const o1 = L1.start - 0.25;
      anim(hkBox, [{ opacity: 1, scale: 1, filter: "blur(0px)" }, { opacity: 0, scale: 0.85, filter: "blur(10px)" }], o1, 0.28, { ease: "in", fill: "forwards" });
      hide(hkBox, o1 + 0.3);
      set(hkL1, { opacity: 0 }, 0);
      anim(hkL1, [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], L1.start - 0.1, 0.3);
      hkL1Spans.forEach((sp, k) => anim(sp, [{ opacity: 0.35 }, { opacity: 1 }], L1.tokens[k].s, 0.1));
      if (numOK) {
        anim(hkNum, [{ opacity: 0, scale: 2.4, filter: "blur(18px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], L1.start - 0.12, 0.38, { ease: "out" });
        K.countUp(hkBig, f1.big, L1.start - 0.1, 0.9);
        anim(hkSmall, [{ opacity: 0, translate: "0 18px" }, { opacity: 1, translate: "0 0" }], L1.start + 0.3, 0.35);
        K.burst(hkEl, K.mx(520), 520, L1.start + 0.1, { n: 26, dist: 360, sound: false });
      } else set(hkNum, { opacity: 0 }, 0);
      cue(L1.start - 0.1, "boom", 1);
      anim(hkEl, [{ translate: "0 0" }, { translate: "16px -10px" }, { translate: "-12px 8px" }, { translate: "6px -4px" }, { translate: "0 0" }], L1.start + 0.15, 0.32, { ease: "linear" });
      anim(hkFlash, [{ opacity: 0.6 }, { opacity: 0 }], L1.start - 0.1, 0.35, { ease: "out" });
      if (hkHero) anim(hkHero.el, [{ filter: "saturate(1) brightness(1)" }, { filter: "saturate(0.35) brightness(0.55)" }], L1.start - 0.1, 0.4);
      host.react(L1.start + 0.1, f1 && f1.tone === "down" ? "oops" : "money");
      const o2 = L2 ? L2.start - 0.25 : t1 - 0.4;
      anim([hkNum, hkL1], [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.7 }], o2, 0.25, { ease: "in", fill: "forwards" });
      hide(hkL1, o2 + 0.3);
    } else set(hkNum, { opacity: 0 }, 0);
    if (L2) {
      set(hkProm, { opacity: 1 }, 0);
      hkPromSpans.forEach((sp, k) => {
        const tk = L2.tokens[k];
        anim(sp, [{ opacity: 0, translate: "0 50px", filter: "blur(8px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], tk.s - 0.06, 0.24);
      });
      cue(L2.start - 0.08, "boom", 0.8);
      anim(hkBtns, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], L2.start + 0.25, 0.45, { ease: "spring" });
      const tw = L2.tokens.find((tk) => /twist|really|missed/i.test(tk.w));
      host.react(tw ? tw.s : L2.start + 0.4, "wow", { hold: 1.0 });
    } else set(hkBtns, { opacity: 0 }, 0);
    cue(t1 - 0.9, "riser", 0.8);
    anim(hkEl, [{ scale: 1, opacity: 1, filter: "blur(0px)" }, { scale: 1.3, opacity: 0, filter: "blur(16px)" }], t1 - 0.32, 0.42, { ease: "in", fill: "forwards" });
    host.place(t1 - 0.35, 0.3, 960, 540, 0.05, "in");
    set(host.el, { opacity: 0 }, t1 + 0.05);
    anim(flash, [{ opacity: 0 }, { opacity: 0.9 }, { opacity: 0 }], t1 - 0.25, 0.6, { ease: "out", fill: "forwards" });
    cue(t1 - 0.3, "whoosh", 1);
    set(hkEl, { visibility: "hidden" }, t1 + 0.2);

    /* ---------- boot: brand sting ---------- */
    const BT = T("boot");
    const b0 = BT ? BT.start : t1;
    const IN = T("intro");
    const i0 = IN ? IN.start : b0 + 2.4;
    scIn(boot, b0);
    anim(bootLogo, [{ opacity: 0, scale: 3, filter: "blur(20px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], b0 + 0.05, 0.45, { ease: "out" });
    cue(b0 + 0.1, "boom", 0.9);
    anim(bootRing, [{ opacity: 0.9, scale: 0.3 }, { opacity: 0, scale: 2.6 }], b0 + 0.2, 1.0, { ease: "out" });
    anim(bootChars, [{ opacity: 0, translate: "0 40px", filter: "blur(8px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], b0 + 0.45, 0.4, { stagger: 0.03 });
    anim(bootSweep, [{ translate: "-700px 0", opacity: 0 }, { opacity: 1, offset: 0.3 }, { translate: "700px 0", opacity: 0 }], b0 + 0.9, 0.9, { ease: "inOut" });
    cue(b0 + 1.0, "chime", 0.6);
    loop(bootLogo, [{ scale: 1 }, { scale: 1.06 }, { scale: 1 }], b0 + 0.6, 1.2);
    anim(boot, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.85 }], i0 - 0.05, 0.4, { ease: "in", fill: "forwards" });
    set(boot, { visibility: "hidden" }, i0 + 0.4);

    /* ---------- intro: who's watching? ---------- */
    const WS = T("workspace");
    const w0 = WS ? WS.start : i0 + 7;
    scIn(pick, i0);
    anim(pickTitle, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], i0 + 0.15, 0.5);
    anim(tiles.map((x) => x.t), [{ opacity: 0, translate: "0 60px", scale: 0.8 }, { opacity: 1, translate: "0 0", scale: 1 }], i0 + 0.25, 0.55, { stagger: 0.08, ease: "spring" });
    tiles.forEach((x, k) => k !== 2 && loop(x.face, [{ translate: "0 0" }, { translate: "0 -6px" }, { translate: "0 0" }], i0 + k * 0.3, 2.4 + k * 0.3));
    cue(i0 + 0.3, "whoosh", 0.6);
    host.place(i0 + 0.2, 0.01, meRect.cx, meRect.cy, 0.05);
    set(host.el, { opacity: 1 }, i0 + 0.4);
    host.place(i0 + 0.45, 0.5, meRect.cx, meRect.cy, 1.25, "spring");
    host.react(i0 + 1.0, "yay");
    const IL = IN ? IN.lines : [];
    cur.to(0, 0.01, 1500, 1000);
    cur.show(i0 + 0.8).to(i0 + 0.8, 0.8, 1300, 470);
    const selT = IL[1] ? IL[1].start + 0.1 : i0 + 3;
    cur.to(selT - 0.9, 0.7, meRect.x + meRect.w * 0.8, meRect.y + meRect.h * 0.82).click(selT);
    anim(meTile.t, [{ scale: 1 }, { scale: 1.1 }], selT + 0.05, 0.45, { ease: "spring" });
    anim(meTile.face, [{ boxShadow: "0 0 0 0 rgba(229,32,58,0)" }, { boxShadow: "0 0 0 6px #fff, 0 0 60px 10px rgba(229,32,58,.7)" }], selT + 0.05, 0.4);
    host.place(selT + 0.05, 0.45, meRect.cx, meRect.cy - 8, 1.38, "spring");
    anim(tiles.filter((_, k) => k !== 2).map((x) => x.t), [{ opacity: 1 }, { opacity: 0.35 }], selT + 0.1, 0.4);
    host.react(selT + 0.2, "love");
    anim(spot, [{ opacity: 0, translate: "0 50px", scale: 0.94 }, { opacity: 1, translate: "0 0", scale: 1 }], selT + 0.3, 0.55, { ease: "spring" });
    if (spotPic) kenBurns(spotPic, selT, w0 - selT + 1);
    cue(selT + 0.35, "pop", 0.6);
    if (IL[2]) host.hop(IL[2].start + 0.1).wiggle(IL[2].start + 0.6);
    cur.to(selT + 0.6, 0.8, 1500, 900);
    mkCC(IL, w0 - 0.1);
    anim(pick, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.12 }], w0, 0.45, { ease: "in", fill: "forwards" });
    set(pick, { visibility: "hidden" }, w0 + 0.5);

    /* ---------- workspace: search ---------- */
    const PR = T("prep");
    const p0 = PR ? PR.start : w0 + 7;
    host.place(w0 + 0.1, 0.75, POD.x, POD.y, 1, "springSoft");
    cue(w0 + 0.15, "whoosh", 0.8);
    set(podEl, { visibility: "visible" }, w0 + 0.2);
    anim(podEl, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], w0 + 0.2, 0.55, { ease: "spring" });
    loop(K.$(".sr-pod-glow", podEl), [{ opacity: 0.45, scale: 1 }, { opacity: 0.9, scale: 1.06 }, { opacity: 0.45, scale: 1 }], w0, 2.2);
    set(nav, { visibility: "visible" }, w0 + 0.2);
    anim(nav, [{ opacity: 0, translate: "0 -40px" }, { opacity: 1, translate: "0 0" }], w0 + 0.2, 0.5);
    scIn(srch, w0 + 0.25);
    anim(sbar, [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], w0 + 0.35, 0.5, { ease: "spring" });
    anim(sBtn, [{ opacity: 0, translate: "40px 0" }, { opacity: 1, translate: "0 0" }], w0 + 0.45, 0.45);
    anim([...tops.children], [{ opacity: 0, translate: "-30px 0" }, { opacity: 1, translate: "0 0" }], w0 + 0.5, 0.45, { stagger: 0.08 });
    anim(trendBox, [{ opacity: 0, translate: "60px 0" }, { opacity: 1, translate: "0 0" }], w0 + 0.6, 0.6);
    trendTracks.forEach((tt, r) => loop(tt.track, r ? [{ translate: `${-tt.half}px 0` }, { translate: "0 0" }] : [{ translate: "0 0" }, { translate: `${-tt.half}px 0` }], 0, Math.max(8, tt.half / 40), { ease: "linear" }));
    const typing = (WS && WS.typing) || [];
    const tS = typing[0] ?? w0 + 2;
    const tE = typing[typing.length - 1] ?? w0 + 3;
    cur.to(w0 + 0.6, 0.8, sbarRect.x + 300, sbarRect.cy + 10).click(tS - 0.45);
    anim(sbar, [{ boxShadow: "0 0 0 0 rgba(229,32,58,0)" }, { boxShadow: "0 0 0 3px rgba(229,32,58,.9), 0 0 50px rgba(229,32,58,.35)" }], tS - 0.4, 0.3);
    set(sPh, { opacity: 0 }, tS);
    typing.forEach((tt, k) => k % 2 === 0 && cue(tt, "key", 0.7));
    hook((t) => {
      let k = 0;
      while (k < typing.length && typing[k] <= t) k++;
      sTyped.textContent = B.prompt.slice(0, k);
      sCaret.style.opacity = t < tS - 0.45 ? 0 : t <= tE + 0.4 || Math.floor(t * 2.4) % 2 === 0 ? 1 : 0;
    });
    host.morph(tS - 0.3, "search");
    const press = tE + 0.5;
    cur.to(tE - 0.4, 0.6, sBtnRect.cx, sBtnRect.cy + 6).click(press);
    anim(sBtn, [{ scale: 1 }, { scale: 0.9 }, { scale: 1 }], press - 0.05, 0.3, { ease: "inOut" });
    cue(press, "enter", 0.8);
    host.react(press + 0.1, "yay");
    if (WS) mkCC(WS.lines, p0 + 0.2);
    anim(srch, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -60px" }], p0, 0.4, { ease: "in", fill: "forwards" });
    set(srch, { visibility: "hidden" }, p0 + 0.45);

    /* ---------- prep: rows load with shimmer ---------- */
    const BD = T("board");
    const bd0 = BD ? BD.start : p0 + 9;
    const p1 = PR ? PR.end : bd0;
    scIn(prep, p0 + 0.15);
    anim([prHead, prStat], [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "0 0" }], p0 + 0.2, 0.45, { stagger: 0.1 });
    loop(K.$("svg", prSpin), [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 0.9, { ease: "linear" });
    const work0 = p0 + 0.7;
    const work1 = p1 - 1.1;
    const STEPS = [
      [tr("Reading headlines"), "news"],
      [tr("Grouping stories"), "eye"],
      [tr("Loading pictures"), "film"],
      [tr("Writing the brief"), "bolt"],
    ];
    const per = (work1 - work0) / STEPS.length;
    STEPS.forEach((st, k) => {
      host.morph(work0 + k * per, st[1]);
      cue(work0 + k * per, "tick", 0.6);
    });
    host.morph(work1 + 0.1, "check").morph(p1 - 0.2, "owl");
    hook((t) => {
      const q = prog(t, work0, work1);
      prStep.textContent = q >= 1 ? tr("Ready") : STEPS[Math.min(STEPS.length - 1, Math.floor(q * STEPS.length))][0] + "…";
      const e = easeOut(q);
      prCount.textContent = `${Math.round(e * (ST.headlines || 0))} ${tr("headlines")} · ${Math.round(e * (ST.outlets || 0))} ${tr("outlets")}`;
    });
    cue(work1 + 0.1, "chime", 0.7);
    PROWS.forEach((r, ri) => {
      anim(r.row, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], p0 + 0.3 + ri * 0.12, 0.5);
      const shift = ri % 2 ? 1 : -1;
      anim(r.track, shift < 0 ? [{ translate: "0 0" }, { translate: "-260px 0" }] : [{ translate: "-260px 0" }, { translate: "0 0" }], p0, p1 - p0 + 1, { ease: "linear" });
      const span = work1 - work0 - 0.4;
      r.tiles.forEach((tl, k) => {
        const tt = work0 + ri * 0.35 + (k / Math.max(1, r.tiles.length)) * span;
        const sk = K.$(".sr-skel", tl.t);
        loop(sk, [{ backgroundPosition: "160% 0" }, { backgroundPosition: "-60% 0" }], 0, 1.1, { ease: "linear" });
        anim(sk, [{ opacity: 1 }, { opacity: 0 }], tt, 0.3, { fill: "forwards" });
        anim(tl.in_, [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], tt + 0.05, 0.35, { ease: "spring" });
        if (k % 3 === 0) cue(tt, "blip", 0.3);
      });
    });
    if (PR) mkCC(PR.lines, bd0 + 0.3);
    anim(prep, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.96 }], bd0, 0.45, { ease: "in", fill: "forwards" });
    set(prep, { visibility: "hidden" }, bd0 + 0.5);

    /* ---------- board: the Episodes list ---------- */
    const S0 = T("sec-0").start;
    scIn(board, bd0 + 0.2);
    anim(bhPicBox, [{ opacity: 0, translate: "-60px 0", scale: 0.95 }, { opacity: 1, translate: "0 0", scale: 1 }], bd0 + 0.25, 0.6, { ease: "spring" });
    if (bhPic) kenBurns(bhPic, bd0, S0 - bd0 + 1);
    anim([bhTitle, bhMeta, bhBtns, bhDesc], [{ opacity: 0, translate: "0 26px" }, { opacity: 1, translate: "0 0" }], bd0 + 0.45, 0.45, { stagger: 0.09 });
    anim(epsHead, [{ opacity: 0 }, { opacity: 1 }], bd0 + 0.4, 0.4);
    epRows.forEach((r, k) => {
      anim(r.r, [{ opacity: 0, translate: "80px 0" }, { opacity: 1, translate: "0 0" }], bd0 + 0.5 + k * 0.07, 0.45, { ease: "spring" });
      if (r.im) kenBurns(r.im, bd0, S0 - bd0 + 1);
      set(r.play, { opacity: 0 }, 0);
    });
    cue(bd0 + 0.5, "whoosh", 0.6);
    host.morph(bd0 + 0.6, "film");
    const BL = BD ? BD.lines[0] : null;
    cur.to(bd0 + 0.3, 0.8, 1450, 880);
    if (BL)
      (BL.marks || []).forEach((mk) => {
        const ci = B.sections.findIndex((s) => s.id === mk.key);
        if (ci < 0) return;
        const t = (BL.tokens[mk.at] || BL.tokens[0]).s;
        const r = epRows[ci];
        const rr = epRects[ci].row;
        cur.to(t - 0.5, 0.5, rr.x + rr.w * 0.72, rr.cy + 6);
        anim(r.hl, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0.0 }], t - 0.05, 1.2, { ease: "inOut" });
        anim(r.r, [{ scale: 1 }, { scale: 1.025 }, { scale: 1 }], t - 0.05, 0.6, { ease: "inOut" });
        anim(r.play, [{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1 }, { opacity: 0, scale: 1 }], t, 1.1);
        anim(r.fill, [{ scale: "0 1" }, { scale: "1 1" }], t, 0.8);
        cue(t, "tick", 0.4);
      });
    host.morph(S0 - 1.2, "owl");
    if (BD) mkCC(BD.lines, S0 - 0.15);
    // press play on episode 1
    const r0 = epRects[0];
    cur.to(S0 - 0.75, 0.6, r0.th.cx, r0.th.cy).click(S0 - 0.1);
    set(epRows[0].play, { opacity: 1 }, S0 - 0.35);
    anim(nav, [{ opacity: 1 }, { opacity: 0 }], S0 + 0.3, 0.3, { fill: "forwards" });

    /* ---------- sections ---------- */
    const ins = (r) => `inset(${r.y.toFixed(1)}px ${(1920 - r.x - r.w).toFixed(1)}px ${(1080 - r.y - r.h).toFixed(1)}px ${r.x.toFixed(1)}px round 14px)`;
    const FULL = "inset(0px 0px 0px 0px round 0px)";
    /** the variant's episode transition (8 kinds), played on a full-screen layer */
    function enterFx(el, kind, t, from) {
      const sgn = MIR ? -1 : 1;
      if (kind === "slide") anim(el, [{ translate: `${sgn * 1920}px 0` }, { translate: "0 0" }], t, 0.6, { ease: K.ease("in") });
      else if (kind === "flip") anim(el, [{ rotate: "y 80deg", scale: 0.85 }, { rotate: "y 0deg", scale: 1 }], t, 0.7, { ease: "out" });
      else if (kind === "wipe") anim(el, [{ clipPath: MIR ? "inset(0px 0px 0px 100% round 0px)" : "inset(0px 100% 0px 0px round 0px)" }, { clipPath: FULL }], t, 0.6, { ease: "inOut" });
      else if (kind === "whip") anim(el, [{ translate: `${-sgn * 1920}px 0`, filter: "blur(40px)" }, { translate: "0 0", filter: "blur(0px)" }], t, 0.42, { ease: "out" });
      else if (kind === "drop") anim(el, [{ translate: "0 -1080px" }, { translate: "0 0" }], t, 0.7, { ease: "spring" });
      else if (kind === "iris") anim(el, [{ clipPath: "circle(0% at 50% 50%)" }, { clipPath: "circle(120% at 50% 50%)" }], t, 0.65, { ease: "inOut" });
      else if (kind === "split") anim(el, [{ clipPath: "inset(50% 0px 50% 0px round 0px)" }, { clipPath: FULL }], t, 0.6, { ease: "inOut" });
      else anim(el, [{ clipPath: from ? ins(from) : "inset(40% 40% 40% 40% round 30px)" }, { clipPath: FULL }], t, 0.6, { ease: "inOut" });
      cue(t + 0.05, kind === "whip" || kind === "slide" ? "whoosh" : kind === "drop" ? "boom" : "whoosh", 0.9);
    }
    secs.forEach((d, i) => {
      const s = d.s;
      const blk = T(`sec-${i}`);
      const S = blk.start;
      const Eend = blk.end;
      const prev = i > 0 ? secs[i - 1] : null;
      const from = i === 0 ? r0.th : prev && prev.nextRect;
      scIn(d.sec, S - 0.12);
      if (i === 0) set(board, { visibility: "hidden" }, S + 0.7);
      if (prev) set(prev.sec, { visibility: "hidden" }, S + 0.7);
      // control bar: the episode plays
      const ctrlIn = d.twist ? (d.twLine ? d.twLine.start - 0.1 : S + 3) : 0;
      const tT = d.tx.tLine.start;
      const nxt = d.next;
      const endPlay = nxt ? nxt.line.start - 0.3 : Eend - 0.6;
      hook((t) => {
        if (t < S || t > Eend + 0.5) return;
        const q = prog(t, tT, Eend);
        d.ctrl.knob.style.left = (q * 100).toFixed(2) + "%";
        d.ctrl.time.textContent = `${mmss(t - tT)} / ${mmss(Eend - tT)}`;
      });
      anim(d.ctrl.fill, [{ scale: "0 1" }, { scale: "1 1" }], tT, Eend - tT, { ease: "linear" });
      if (d.twist) return scheduleTwist(d, i, S, Eend, from);
      const tc = d.tc;
      enterFx(tc.tc, K.transition(i), S - 0.1, from);
      if (tc.im) kenBurns(tc.im, S - 0.1, 3.4, { dx: 4, dy: 2 });
      anim(tc.kick, [{ opacity: 0, translate: "-40px 0" }, { opacity: 1, translate: "0 0" }], S + 0.35, 0.4);
      anim(tc.lab, [{ opacity: 0, scale: 1.5, filter: "blur(12px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], S + 0.45, 0.4, { ease: "out" });
      cue(S + 0.48, "boom", 0.7);
      anim(tc.sum, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], S + 0.7, 0.4);
      const skipT = clamp(S + 2.0, S + 1.1, tT - 0.8);
      anim(tc.skip, [{ opacity: 0, translate: "40px 0" }, { opacity: 1, translate: "0 0" }], S + 0.8, 0.4, { ease: "spring" });
      anim(tc.bar, [{ scale: "0 1" }, { scale: "1 1" }], S, skipT - S, { ease: "linear" });
      host.hop(S + 0.5);
      cur.to(S + 0.75, Math.max(0.3, skipT - S - 0.95), d.skipRect.cx - 20, d.skipRect.cy + 4).click(skipT);
      anim(tc.skip, [{ scale: 1 }, { scale: 0.9 }, { scale: 1 }], skipT - 0.05, 0.25);
      const v = Math.floor(K.vr("tcx" + i) * 4) % 4;
      const exitKF = [
        [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.18 }],
        [{ translate: "0 0" }, { translate: "-1920px 0" }],
        [{ clipPath: "inset(0px 0px 0px 0px round 0px)" }, { clipPath: "inset(0px 0px 100% 0px round 0px)" }],
        [{ opacity: 1, filter: "blur(0px)", scale: 1 }, { opacity: 0, filter: "blur(18px)", scale: 0.92 }],
      ][v];
      anim(tc.tc, exitKF, skipT + 0.1, 0.5, { ease: "in", fill: "forwards" });
      set(tc.tc, { visibility: "hidden" }, skipT + 0.62);
      cue(skipT + 0.12, "whoosh", 0.7);
      // player view enters
      const c0 = skipT + 0.15;
      anim(d.ptop, [{ opacity: 0, translate: "0 -20px" }, { opacity: 1, translate: "0 0" }], c0, 0.4);
      anim(d.tx.titleSpans, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], c0 + 0.1, 0.45, { stagger: 0.035, ease: "spring" });
      anim(d.tx.body, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], c0 + 0.35, 0.5);
      const visKids = [...d.vis.children];
      const enterV = [
        [{ opacity: 0, translate: "120px 0" }, { opacity: 1, translate: "0 0" }],
        [{ opacity: 0, translate: "0 120px" }, { opacity: 1, translate: "0 0" }],
        [{ opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1 }],
        [{ opacity: 0, rotate: "-6deg", translate: "80px 60px" }, { opacity: 1, rotate: "0deg", translate: "0 0" }],
      ][Math.floor(K.vr("vin" + s.kind) * 4) % 4];
      anim(visKids, enterV, c0 + 0.2, 0.55, { stagger: 0.1, ease: K.ease("pop") });
      if (d.bd) kenBurns(d.bd, S, Eend - S + 1);
      if (d.glass) anim(d.glass, [{ opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1 }], c0, 0.5, { ease: K.ease("pop") });
      anim(d.ctrl.el, [{ opacity: 0, translate: "0 60px" }, { opacity: 1, translate: "0 0" }], c0 + 0.3, 0.45);
      K.karaokeText(d.tx, HOT);
      // the host becomes the section's shape and reacts
      host.morph(tT - 0.1, K.KIND_SHAPE[s.kind] || "film");
      host.react(tT + 0.25, K.KIND_REACT[s.kind] || "wow");
      if (d.tx.paras[1]) host.wiggle(d.tx.paras[1].line.start);
      // pictures inside the player keep moving
      Object.values(d.items).forEach((it) => it && it.img && kenBurns(it.img, c0, Eend - c0 + 1));
      // cast / numbers / gallery get extra life on their cues
      const onCue = (key, it, ls, endT2) => {
        if (key.startsWith("person-")) {
          anim(it.el, [{ translate: "0 0", boxShadow: "0 0 0 0 rgba(229,32,58,0)" }, { translate: "0 -14px", boxShadow: "0 18px 50px rgba(229,32,58,.55), 0 0 0 3px #ff5468" }], ls - 0.1, 0.35, { ease: "spring" });
          anim(it.el, [{ translate: "0 0", boxShadow: "0 0 0 0 rgba(229,32,58,0)" }], endT2 - 0.15, 0.35, { fill: "forwards" });
          host.react(ls + 0.1, "love", { hold: 0.8 });
        } else if (key.startsWith("stat-")) {
          K.burst(d.sec, it.rect.cx, it.rect.cy, ls + 0.3, { n: 16, dist: 180, sound: false });
          cue(ls + 0.3, "pop", 0.4);
        } else if (key.startsWith("pic-")) {
          anim(it.el, [{ scale: 1, boxShadow: "0 0 0 0 rgba(0,0,0,0)" }, { scale: 1.035, boxShadow: "0 20px 60px rgba(0,0,0,.6), 0 0 0 2px rgba(255,255,255,.5)" }], ls - 0.1, 0.35);
          anim(it.el, [{ scale: 1, boxShadow: "0 0 0 0 rgba(0,0,0,0)" }], endT2 - 0.15, 0.3, { fill: "forwards" });
        }
      };
      K.playCues(s, d.tx, d.items, cur, endPlay, { fallbackT: c0 + 0.6, onCue, lift: s.kind !== "people" && s.kind !== "gallery" });
      // punchlines: reaction stickers
      d.stickers.forEach((st) => {
        const t = st.line.start;
        set(st.wrap, { opacity: 0, visibility: "hidden" }, 0);
        set(st.wrap, { opacity: 1, visibility: "visible" }, t - 0.1);
        anim(st.st, [{ opacity: 0, scale: 2.8, rotate: "-20deg" }, { opacity: 1, scale: 1, rotate: "-5deg" }], t - 0.1, 0.34, { ease: "spring" });
        st.spans.forEach((sp, k) => anim(sp, [{ opacity: 0.4 }, { opacity: 1 }], st.line.tokens[k].s, 0.1));
        const so = Math.min(st.line.end + 0.35, d.next ? d.next.line.start - 0.75 : Infinity);
        anim(st.st, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.6 }], so, 0.25, { ease: "in", fill: "forwards" });
        set(st.wrap, { visibility: "hidden" }, so + 0.27);
        anim(d.vis, [{ opacity: 1, filter: "blur(0px)" }, { opacity: 0.12, filter: "blur(3px)" }], t - 0.2, 0.2);
        anim(d.vis, [{ opacity: 0.12, filter: "blur(3px)" }, { opacity: 1, filter: "blur(0px)" }], so + 0.3, 0.3, { fill: "forwards" });
        anim(d.content, [{ translate: "0 0" }, { translate: "12px -8px" }, { translate: "-10px 6px" }, { translate: "0 0" }], t + 0.05, 0.3, { ease: "linear" });
        cue(t - 0.08, "boom", 0.8);
        K.burst(d.sec, d.stc.cx, d.stc.cy, t + 0.05, { n: 24, dist: 380, sound: false });
        host.react(t, reactFor(s.kind, st.line.tokens.map((x) => x.w).join(" ")));
      });
      // "next episode" card + credits mode
      if (nxt) scheduleNext(d, i, Eend);
      else {
        anim(d.content, [{ opacity: 1 }, { opacity: 0 }], Eend - 0.5, 0.4, { fill: "forwards" });
        anim(d.ctrl.el, [{ opacity: 1 }, { opacity: 0 }], Eend - 0.5, 0.4, { fill: "forwards" });
      }
      host.morph(nxt ? nxt.line.start - 0.2 : Eend - 1.0, "owl");
    });

    function scheduleNext(d, i, Eend) {
      const nx = d.next;
      const tn = nx.line.start;
      anim(d.content, [{ scale: 1, opacity: 1 }, { scale: 0.58, opacity: 0.9 }], tn - 0.8, 0.45, { ease: "out" });
      set(nx.nx, { opacity: 0, visibility: "hidden" }, 0);
      set(nx.nx, { visibility: "visible" }, tn - 0.3);
      set(nx.nx, { visibility: "hidden" }, Eend + 0.6);
      anim(nx.nx, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], tn - 0.3, 0.5, { ease: "spring" });
      cue(tn - 0.25, "whoosh", 0.7);
      K.karaoke(nx.spans, nx.boxes, nx.mk, nx.line, { color: HOT });
      const cdEnd = Eend - 0.45;
      anim(nx.arc, [{ strokeDashoffset: nx.ringC }, { strokeDashoffset: 0 }], tn, cdEnd - tn, { ease: "linear" });
      hook((t) => {
        if (t < tn - 0.4 || t > Eend + 0.2) return;
        nx.cd.textContent = `${tr("Playing in")} ${Math.max(0, Math.ceil(cdEnd - t))}`;
      });
      const br = d.nextBtnRect;
      cur.to(Math.max(tn + 0.1, cdEnd - 0.85), 0.6, br.cx, br.cy + 4).click(cdEnd);
      anim(nx.btn, [{ scale: 1 }, { scale: 0.9 }, { scale: 1 }], cdEnd - 0.05, 0.25);
      host.hop(tn + 0.2);
      if (i === secs.length - 1) {
        // nothing follows: the card fades with the episode
        anim([d.content, nx.nx, d.ctrl.el], [{ opacity: 1 }, { opacity: 0 }], Eend - 0.3, 0.3, { fill: "forwards" });
      }
    }

    function scheduleTwist(d, i, S, Eend, from) {
      const tl = d.tLine;
      const tw = d.twLine;
      const tT = tl.start;
      const twS = tw ? tw.start : tl.end + 1.2;
      enterFx(d.sec, K.transition(i), S - 0.1, from);
      if (d.bdrop) kenBurns(d.bdrop, S, Eend - S + 1);
      anim(d.aKick, [{ opacity: 0, scale: 1.6 }, { opacity: 1, scale: 1 }], S + 0.3, 0.35, { ease: "spring" });
      loop(d.aKick, [{ opacity: 1 }, { opacity: 0.55 }, { opacity: 1 }], S + 0.7, 0.9);
      cue(S + 0.3, "boom", 0.6);
      anim(d.aSpans, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], S + 0.5, 0.45, { stagger: 0.05, ease: "spring" });
      K.karaoke(d.aSpans, d.aBoxes, d.aMark, tl, { color: HOT, dim: "var(--dim-title)" });
      const cd0 = S + 0.7;
      const cd1 = Math.max(cd0 + 1.2, twS - 1.15);
      const step = (cd1 - cd0) / 3;
      anim([d.cd, d.cdTx], [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], cd0 - 0.1, 0.4, { ease: "spring" });
      anim(d.cdArc, [{ strokeDashoffset: d.C }, { strokeDashoffset: 0 }], cd0, cd1 - cd0, { ease: "linear" });
      for (let k = 0; k < 3; k++) {
        anim(d.cdN, [{ scale: 1.6, opacity: 0.2 }, { scale: 1, opacity: 1 }], cd0 + k * step, 0.3, { ease: "spring" });
        cue(cd0 + k * step, "tick", 0.8);
      }
      hook((t) => {
        if (t < S || t > twS + 0.5) return;
        const n = clamp(3 - Math.floor((t - cd0) / step), 1, 3);
        d.cdN.textContent = String(n);
        d.cdTx.textContent = `${tr("Next episode in")} ${n}…`;
      });
      host.morph(tT - 0.1, "bolt").react(tT + 0.2, "hmm", { hold: 1.4 });
      // blackout — the audio holds a beat of silence here
      const bo = twS - 1.0;
      set(d.black, { opacity: 0, visibility: "hidden" }, 0);
      set(d.black, { visibility: "visible" }, bo);
      anim(d.black, [{ opacity: 0 }, { opacity: 1 }], bo, 0.14, { ease: "linear" });
      loop(K.$("i", d.black), [{ scale: "0.2 1", opacity: 0.3 }, { scale: "1 1", opacity: 1 }, { scale: "0.6 1", opacity: 0.5 }], bo, 0.35);
      anim(d.A, [{ opacity: 1 }, { opacity: 0 }], bo, 0.1, { fill: "forwards" });
      set(d.A, { visibility: "hidden" }, bo + 0.12);
      // SLAM
      const sl = twS - 0.06;
      anim(d.black, [{ opacity: 1 }, { opacity: 0 }], sl, 0.25, { fill: "forwards" });
      set(d.black, { visibility: "hidden" }, sl + 0.3);
      set(d.Bp, { opacity: 0 }, 0);
      set(d.Bp, { opacity: 1 }, sl);
      anim(d.big, [{ opacity: 0, scale: 0.2, filter: "blur(14px)" }, { opacity: 1, scale: 1.1, filter: "blur(0px)", offset: 0.7 }, { opacity: 1, scale: 1, filter: "blur(0px)" }], sl, 0.4, { ease: "out" });
      if (/\d/.test(d.big.textContent)) K.countUp(d.big, d.big.textContent, sl, 0.8);
      anim(flash, [{ opacity: 0.95 }, { opacity: 0 }], sl, 0.5, { ease: "out" });
      cue(sl, "boom", 1);
      anim(d.content, [{ translate: "0 0" }, { translate: "22px -14px" }, { translate: "-18px 10px" }, { translate: "8px -4px" }, { translate: "0 0" }], sl + 0.05, 0.4, { ease: "linear" });
      K.burst(d.sec, K.mx(520), 420, sl + 0.1, { n: 30, dist: 420, sound: false });
      host.react(sl + 0.05, "wow", { hold: 1.6 });
      anim([...d.bL.children].slice(0, 1), [{ opacity: 0, translate: "-40px 0" }, { opacity: 1, translate: "0 0" }], sl + 0.1, 0.35);
      anim(d.small, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], sl + 0.35, 0.35);
      anim(d.detail, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], sl + 0.25, 0.4);
      anim(d.bR, [{ opacity: 0, translate: "200px 0", rotate: "8deg" }, { opacity: 1, translate: "0 0", rotate: "0deg" }], sl + 0.25, 0.6, { ease: "spring" });
      if (d.im) kenBurns(d.im, sl, Eend - sl + 1);
      anim(d.pill, [{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1 }], sl + 0.8, 0.4, { ease: "spring" });
      anim(d.ctrl.el, [{ opacity: 0, translate: "0 60px" }, { opacity: 1, translate: "0 0" }], sl + 0.4, 0.45);
      if (tw) K.karaoke(d.dSpans, d.dBoxes, d.dMark, tw, { color: HOT });
      d.extra.forEach((x) => K.karaoke(x.spans, x.boxes, x.mk, x.line, { color: HOT }));
      d.stickers.forEach((st) => {
        const t = st.line.start;
        set(st.wrap, { opacity: 0, visibility: "hidden" }, 0);
        set(st.wrap, { opacity: 1, visibility: "visible" }, t - 0.1);
        anim(st.st, [{ opacity: 0, scale: 2.8, rotate: "-20deg" }, { opacity: 1, scale: 1, rotate: "-5deg" }], t - 0.1, 0.34, { ease: "spring" });
        st.spans.forEach((sp, k) => anim(sp, [{ opacity: 0.4 }, { opacity: 1 }], st.line.tokens[k].s, 0.1));
        const so = Math.min(st.line.end + 0.35, d.next ? d.next.line.start - 0.75 : Infinity);
        anim(st.st, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.6 }], so, 0.25, { ease: "in", fill: "forwards" });
        set(st.wrap, { visibility: "hidden" }, so + 0.27);
        anim(d.bR, [{ opacity: 1 }, { opacity: 0.12 }], t - 0.2, 0.2);
        anim(d.bR, [{ opacity: 0.12 }, { opacity: 1 }], so + 0.3, 0.3, { fill: "forwards" });
        cue(t - 0.08, "boom", 0.7);
        K.burst(d.sec, d.stc.cx, d.stc.cy, t + 0.05, { n: 22, dist: 360, sound: false });
        host.react(t, "fire");
      });
      if (d.next) scheduleNext(d, i, Eend);
      else anim(d.content, [{ opacity: 1 }, { opacity: 0 }], Eend - 0.5, 0.4, { fill: "forwards" });
      host.morph(d.next ? d.next.line.start - 0.2 : Eend - 1, "owl");
    }

    /* ---------- recap: previously on ---------- */
    const lastSec = secs[secs.length - 1];
    const rc0 = RB ? RB.start : Eof(lastSec);
    function Eof(d) {
      return T(`sec-${d.i}`).end;
    }
    scIn(rec, rc0);
    set(lastSec.sec, { visibility: "hidden" }, rc0 + 0.6);
    set(nav, { visibility: "visible" }, rc0);
    anim(nav, [{ opacity: 0 }, { opacity: 1 }], rc0 + 0.1, 0.4, { fill: "forwards" });
    anim(K.$(".sr-rec-head", rec), [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], rc0 + 0.1, 0.5);
    cue(rc0 + 0.1, "whoosh", 0.8);
    recCards.forEach((r, k) => {
      anim(r.c, [{ opacity: 0, translate: "0 120px", rotate: `${k % 2 ? 4 : -4}deg` }, { opacity: 1, translate: "0 0", rotate: "0deg" }], rc0 + 0.25 + k * 0.14, 0.6, { ease: "spring" });
      if (r.im) kenBurns(r.im, rc0, (RB ? RB.end : rc0 + 8) - rc0 + 1);
      K.karaoke(r.spans, r.boxes, r.mk, r.line, { color: HOT });
      anim(r.c, [{ scale: 1, boxShadow: "0 0 0 0 rgba(229,32,58,0)" }, { scale: 1.03, boxShadow: "0 0 0 3px rgba(255,84,104,.9), 0 30px 70px rgba(229,32,58,.35)" }], r.line.start - 0.15, 0.35);
      anim(r.c, [{ scale: 1, boxShadow: "0 0 0 0 rgba(229,32,58,0)" }], r.line.end + 0.2, 0.35, { fill: "forwards" });
      const rr = recRects[k];
      cur.to(r.line.start - 0.5, 0.5, rr.x + rr.w * 0.8, rr.y + 120);
      cue(r.line.start, "tick", 0.5);
    });
    host.morph(rc0 + 0.6, "check").react(rc0 + 1.0, "yay").morph((RB ? RB.end : rc0 + 6) - 0.8, "owl");

    /* ---------- outro: continue watching + subscribe ---------- */
    const o0 = OB ? OB.start : total - 10;
    anim(rec, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -60px" }], o0, 0.4, { ease: "in", fill: "forwards" });
    set(rec, { visibility: "hidden" }, o0 + 0.45);
    scIn(out, o0 + 0.2);
    anim(K.$(".sr-out-head", out), [{ opacity: 0, translate: "-30px 0" }, { opacity: 1, translate: "0 0" }], o0 + 0.25, 0.45);
    anim(cwTiles, [{ opacity: 0, translate: "0 50px" }, { opacity: 1, translate: "0 0" }], o0 + 0.3, 0.45, { stagger: 0.05, ease: "spring" });
    loop(cwTrack, [{ translate: "0 0" }, { translate: `${-cwHalf}px 0` }], 0, Math.max(10, cwHalf / 55), { ease: "linear" });
    anim(cmt, [{ opacity: 0, translate: "0 60px" }, { opacity: 1, translate: "0 0" }], o0 + 0.45, 0.5, { ease: "spring" });
    anim(chan, [{ opacity: 0, translate: "0 60px" }, { opacity: 1, translate: "0 0" }], o0 + 0.55, 0.5, { ease: "spring" });
    if (qLine) {
      K.karaoke(cmtSpans, cmt.boxes, cmtMk, qLine, { color: HOT });
      anim(cmt, [{ boxShadow: "0 0 0 0 rgba(229,32,58,0)" }, { boxShadow: "0 0 0 3px rgba(255,84,104,.85), 0 30px 70px rgba(229,32,58,.3)" }], qLine.start - 0.1, 0.4);
      anim(cmt, [{ boxShadow: "0 0 0 0 rgba(229,32,58,0)" }], qLine.end + 0.3, 0.4, { fill: "forwards" });
      anim(cmtIn, [{ scale: 1 }, { scale: 1.04 }, { scale: 1 }], qLine.end - 0.3, 0.5);
      cue(qLine.start, "pop", 0.6);
      host.react(qLine.start + 0.2, "hmm");
    }
    // the host leaves its pod and becomes the channel avatar
    anim(podEl, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.5 }], o0 + 0.3, 0.4, { fill: "forwards" });
    host.place(o0 + 0.5, 0.8, chanAvRect.cx, chanAvRect.cy, 1.42, "springSoft");
    anim(chanAv, [{ scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1 }], o0 + 0.75, 0.5, { ease: "spring" });
    const outLines = OB ? OB.lines : [];
    mkCC(outLines.filter((l) => l !== qLine), total - 0.2);
    let subT = null;
    for (const l of outLines) {
      const tk = l.tokens.find((x) => /subscri|सब्सक्राइब/i.test(x.w));
      if (tk) {
        subT = tk.e;
        break;
      }
    }
    if (subT == null) subT = outLines.length ? outLines[outLines.length - 1].end : total - 2;
    cur.to(subT - 0.75, 0.65, subRect.cx, subRect.cy + 6).click(subT + 0.05);
    set(subOn, { opacity: 0 }, 0);
    anim(subOff, [{ opacity: 1 }, { opacity: 0 }], subT + 0.12, 0.15, { fill: "forwards" });
    anim(subOn, [{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }], subT + 0.15, 0.35, { ease: "spring" });
    anim(subWrap, [{ scale: 1 }, { scale: 0.92 }, { scale: 1.06 }, { scale: 1 }], subT, 0.5);
    cue(subT + 0.15, "chime", 0.9);
    K.burst(out, subRect.cx, subRect.cy, subT + 0.12, { n: 30, dist: 300, sound: false });
    host.react(subT + 0.2, "yay").morph(subT + 0.9, "heart").morph(subT + 2.2, "owl");
    anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.9, 0.9, { ease: "linear", fill: "forwards" });

    // subtitles
    ccLines.forEach((c) => {
      set(c.el, { opacity: 0, visibility: "hidden" }, 0);
      set(c.el, { visibility: "visible" }, c.a);
      const tx0 = K.S.captions === "side" ? "0px" : "-50%";
      anim(c.el, [{ opacity: 0, translate: `${tx0} 12px` }, { opacity: 1, translate: `${tx0} 0px` }], c.a, 0.25);
      c.spans.forEach((sp, k) => anim(sp, [{ opacity: 0.45 }, { opacity: 1 }], c.l.tokens[k].s, 0.1));
      set(c.el, { visibility: "hidden" }, c.b);
    });

    K.finalize();
  }

  /** background: rows of picture tiles drifting sideways (very dim) */
  function bgRows(parent, tops, th, o = {}) {
    const wrap = h("div", "sr-bgrows see-through qa-skip", parent);
    if (!ALL.length) return wrap;
    const FW = o.w || 1920;
    tops.forEach((top, r) => {
      const row = h("div", "sr-bgrow", wrap);
      row.style.top = top + "px";
      row.style.height = th + "px";
      const track = h("div", "sr-bgtrack", row);
      let x = 0;
      let k = r * 3;
      const items = [];
      while (x < FW + 300 && items.length < 24) {
        const slot = ALL[k++ % ALL.length];
        const w = Math.round(th * clamp(K.imageAR(slot), 0.6, 2.2));
        items.push([slot, w]);
        x += w + 22;
      }
      [...items, ...items].forEach(([slot, w]) => {
        const im = image(slot, track, "sr-bgtile", { credit: false });
        im.el.style.width = w + "px";
        im.el.style.height = th + "px";
      });
      const speed = 24 + r * 10;
      loop(track, r % 2 ? [{ translate: `${-x}px 0` }, { translate: "0 0" }] : [{ translate: "0 0" }, { translate: `${-x}px 0` }], 0, x / speed, { ease: "linear" });
    });
    return wrap;
  }

  /* ================================================================
   * VERTICAL 9:16 (Shorts / Reels)
   * ================================================================ */
  async function buildVertical() {
    const POD = { x: K.mx(842), y: 342 };
    // variant geometry: picture zone and caption block share y 470–1620; layout sets their sizes, captions their order
    const VLAY = { a: { zh: 700, ch: 380, cmax: 84 }, b: { zh: 820, ch: 270, cmax: 70 }, c: { zh: 600, ch: 470, cmax: 92 } }[K.S.layout] || { zh: 700, ch: 380, cmax: 84 };
    const capTop = K.S.captions === "top";
    const VG = { zoneY: capTop ? 470 + VLAY.ch + 40 : 470, zoneH: VLAY.zh, capY: capTop ? 470 : 470 + VLAY.zh + 40, capH: VLAY.ch, cmax: VLAY.cmax };
    const bg = h("div", "", stage);
    bg.id = "bg";
    bgRows(stage, [120, 560, 1000, 1440], 300, { w: 1080 });
    K.particles(stage, { n: 26, w: 1080, h: 1920, colors: [RED, "#ffffff", "#ff9f43"], kind: "bokeh", min: 6, max: 16, seed: "streamer-v", drift: 200, rise: 160 });
    const HB = T("hook");
    const OB = T("outro");
    const beats = [];
    // fixed chrome
    const segWrap = h("div", "vt-segs", stage);
    const segBlocks = [HB, ...B.sections.map((_, i) => T(`sec-${i}`)), OB].filter(Boolean);
    const segs = segBlocks.map((b) => ({ b, el: h("div", "vt-seg", segWrap, "<i></i>") }));
    const podEl = h("div", "vt-pod pod-" + K.pick("pod", ["sq", "round", "tv"]), stage, `<i class="sr-pod-glow"></i>`);
    const host = K.mascot(stage, { size: 150 });
    const cur = K.cursor(stage, { fill: "#ffffff", stroke: "#111" });
    const flash = h("div", "sr-flash see-through qa-skip", stage);
    const fade = h("div", "sr-fade", stage);

    /* ---------- hook ---------- */
    const hk = h("div", "hook vt-hook", stage);
    const hkSlot = IMG.story ? "story" : ALL[0];
    if (hkSlot) image(hkSlot, hk, "vt-backdrop", { fit: "cover", credit: false });
    h("div", "vt-shade", hk);
    const hkBrand = h("div", "vt-brand", hk, `${logoHTML()}`);
    const hkCard = h("div", "vt-hcard", hk);
    const hkPic = pic(hkSlot, hkCard, "vt-hpic", 840, 700, { frame: true });
    if (!hkPic) placeholder(hkCard, "vt-hpic", B.topic, 700, 700);
    const hkBadge = h("div", "vt-badge", hkPic ? hkPic.outer : hkCard, `<span class="sr-top10"><small>TOP</small><b>10</b></span><span>${esc(tr("#1 today"))}</span>`);
    const f1 = (B.facts || [])[1];
    const L = HB ? HB.lines : [];
    const numOK = !!(L[1] && f1 && /\d/.test(f1.big) && String(f1.big).length <= 10);
    const hkNum = h("div", "vt-hnum " + (f1 ? f1.tone || "" : ""), hk);
    const hkBig = h("div", "vt-hbig", hkNum, esc(numOK ? f1.big : ""));
    const hkSmall = h("div", "vt-hsmall", hkNum, esc(numOK ? f1.small : ""));
    const hkBar = h("div", "vt-hbar", hk, "<i></i>");
    const hkCap = h("div", "vt-cap", hk);
    const hkChunks = L.map((l, k) => chunkCaption(hkCap, l, "vt-chunk", k < L.length - 1 ? L[k + 1].start - 0.2 : HB.end - 0.15, { max: 5 })).flat();

    /* ---------- beats ---------- */
    B.sections.forEach((s, i) => beats.push(buildBeat(s, i)));

    function frameCard(parent, slot, maxW, maxH, chip, name, o = {}) {
      const wrap = h("div", "vt-card", parent);
      const im = pic(slot, wrap, "vt-cpic", maxW, maxH, { frame: true });
      const ph = im ? null : placeholder(wrap, "vt-cpic", name || B.topic, Math.min(maxW, 640), Math.min(maxH, 640));
      const w = im ? im.w : ph.w;
      const hh = im ? im.h : ph.h;
      wrap.style.cssText = `width:${w}px;height:${hh}px` + (o.flow ? "" : `;left:${Math.round((880 - w) / 2)}px;top:${Math.round((o.boxH ?? VG.zoneH) / 2 - hh / 2 + (o.dy || 0))}px`);
      const chipEl = chip ? h("div", "vt-chip", wrap, chip) : null;
      return { el: wrap, im, w, h: hh, chip: chipEl };
    }

    function buildBeat(s, i) {
      const v = s.visual || {};
      const el = h("div", "vt-beat k-" + s.kind, stage);
      const slot = EP[s.id];
      if (slot) image(slot, el, "vt-backdrop", { fit: "cover", credit: false });
      h("div", "vt-shade", el);
      const kick = h("div", "vt-kick", el);
      h("div", "vt-lab", kick, `<b>E${i + 1}</b><span>${esc(K.titleCase(s.label))}</span>`);
      const tLine = LINES[s.title.id];
      const title = h("div", "vt-title v-title", kick);
      const tSpans = tokens(title, tLine, "tok");
      const zone = h("div", "vt-zone", el);
      const cap = h("div", "vt-cap", el);
      zone.style.cssText = `top:${VG.zoneY}px;height:${VG.zoneH}px`;
      cap.style.cssText = `top:${VG.capY}px;height:${VG.capH}px`;
      const lines = s.lines.map((l) => ({ l, line: LINES[l.id] })).filter((x) => x.line && x.l.cue !== "next");
      const plain = lines.filter((x) => x.l.cue !== "punch");
      const punches = lines.filter((x) => x.l.cue === "punch");
      const blk = T(`sec-${i}`);
      const chunks = plain.map((x, k) => chunkCaption(cap, x.line, "vt-chunk", k < plain.length - 1 ? plain[k + 1].line.start - 0.2 : blk.end - 0.3)).flat();
      const parts = { cards: [], extras: [] };
      const cueT = (key) => {
        const x = lines.find((y) => y.l.cue === key);
        return x ? x.line.start : null;
      };
      const ZW = 840;
      const ZH = VG.zoneH;
      if (s.kind === "people") {
        const ppl = v.people || [];
        const track = h("div", "vt-ctrack", zone);
        const chh = Math.min(560, ZH - 130);
        const cw = Math.round(chh * 0.7);
        const cards = ppl.map((pp, k) => {
          const c = h("div", "vt-person", track);
          c.style.cssText = `left:${k * (cw + 26)}px;width:${cw}px;height:${chh}px`;
          const pb = h("div", "vt-person-pic", c);
          if (!pic(pp.slot, pb, "vt-ppic", cw, chh - 110, { credit: false })) placeholder(pb, "vt-ppic", pp.name, cw, chh - 110);
          const tx = h("div", "vt-person-tx", c, `<b>${esc(pp.name)}</b><span>${esc(pp.role)}</span>`);
          K.clampLines(K.$("b", tx), 1);
          return { c, k, t: cueT(`person-${k}`) };
        });
        h("div", "vt-zh", zone, `${icon("star")}${esc(tr("Cast & crew"))}`);
        parts.people = { track, cards, cw };
      } else if (s.kind === "numbers") {
        h("div", "vt-zh", zone, `${icon("rocket")}${esc(tr("Top 10 · by the numbers"))}`);
        const grid = h("div", "vt-stats", zone);
        grid.style.cssText = `height:${ZH - 70}px;grid-auto-rows:${Math.floor((ZH - 90) / 2)}px`;
        const stats = (v.stats || []).slice(0, 4);
        parts.stats = stats.map((st, k) => {
          const c = h("div", `vt-stat ${st.tone || "flat"}`, grid);
          h("div", "sr-rank", c, `<svg viewBox="0 0 160 260" preserveAspectRatio="xMinYMax meet"><text x="6" y="250">${k + 1}</text></svg>`);
          const bx = h("div", "vt-stat-b", c);
          const big = h("div", "vt-stat-big", bx, esc(st.big));
          const sm = h("div", "vt-stat-sm", bx, esc(tr(st.small)));
          K.clampLines(sm, 2);
          return { c, big, text: st.big, t: cueT(`stat-${k}`) };
        });
      } else if (s.kind === "twist") {
        const tw = h("div", "vt-twist", zone);
        const kk = h("div", "sr-tw-kick", tw, `${icon("bolt")}<span>${esc(tr(v.kicker || "Plot twist"))}</span>`);
        const C = 2 * Math.PI * 76;
        const cd = h("div", "sr-cd", tw, `<svg viewBox="0 0 180 180"><circle cx="90" cy="90" r="76" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="8"/><circle class="arc" cx="90" cy="90" r="76" fill="none" stroke="${RED}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}" transform="rotate(-90 90 90)"/></svg><b class="sr-cd-n">3</b>`);
        const cdTx = h("div", "sr-cd-tx", tw);
        const rev = h("div", "vt-tw-rev", zone);
        const tslot = v.slot && IMG[v.slot] ? v.slot : slot;
        const card = frameCard(rev, tslot, 840, ZH - 250, null, s.label, { flow: true });
        const big = h("div", "sr-tw-big vt-tw-big " + (v.tone || "flat"), rev, esc(v.big || ""));
        const small = h("div", "sr-tw-small", rev, esc(v.small || ""));
        const black = h("div", "sr-tw-black vt-black", el, "<i></i>");
        parts.twist = { tw, kk, cd, cdTx, C, cdArc: K.$(".arc", cd), cdN: K.$(".sr-cd-n", cd), rev, card, big, small, black, t: cueT("twist") };
      } else {
        // picture card(s) that swap on their cues
        const add = (sl, chip, t, name) => parts.cards.push({ ...frameCard(zone, sl, ZW, s.kind === "trends" ? ZH - 310 : ZH - 10, chip, name, s.kind === "trends" ? { boxH: ZH - 290 } : {}), t });
        if (s.kind === "story") {
          const lead = v.lead || {};
          add(IMG.story ? "story" : slot, `<b>${esc(lead.source || "")}</b> · ${esc(lead.ago || "")}`, null, s.label);
          h("div", "vt-badge", parts.cards[0].el, `<span class="sr-top10"><small>TOP</small><b>10</b></span><span>${esc(tr("#1 today"))}</span>`);
          const tc = cueT("coverage");
          if (tc != null) {
            const cv = h("div", "vt-count", parts.cards[0].el, `<b>0</b><span>${esc(tr("outlets"))}</span>`);
            parts.extras.push({ el: cv, t: tc, count: [K.$("b", cv), v.outlets || 0] });
          }
        } else if (s.kind === "gallery") {
          (v.items || []).forEach((it, k) => {
            const t = cueT(`pic-${k}`);
            if (k === 0 || t != null) add(it.slot && IMG[it.slot] ? it.slot : slot, `${esc(it.ago)}`, k === 0 ? null : t, it.title);
          });
        } else if (s.kind === "drivers") {
          (v.drivers || []).forEach((dv, k) => {
            const t = cueT(`driver-${k}`);
            const sl = IMG[`driver-${k}`] ? `driver-${k}` : GAL[k] || slot;
            if (k === 0 || t != null) add(sl, `<b>${esc(dv.category)}</b> · ${esc(dv.source)}`, k === 0 ? null : t, dv.title);
          });
        } else if (s.kind === "trends") {
          add(IMG.trends ? "trends" : slot, `${icon("trend")} <b>${esc(tr("Trending now"))}</b>`, null, s.label);
          const rank = h("div", "vt-rank", zone);
          rank.style.top = ZH - 270 + "px";
          const th = (v.themes || []).slice(0, 3);
          const mx = Math.max(1, ...th.map((x) => x.count));
          parts.rank = th.map((x, k) => {
            const r = h("div", "vt-rrow", rank, `<b>${k + 1}</b><span>${esc(x.term)}</span><i><u style="width:${((x.count / mx) * 100).toFixed(0)}%"></u></i><em>${x.count}</em>`);
            return { r, u: K.$("u", r) };
          });
          parts.rankEl = rank;
          parts.rankT = cueT("bars") ?? cueT("bar-0");
        } else if (s.kind === "profile") {
          add(slot, null, null, s.label);
          (v.facts || []).forEach((f, k) => {
            const t = cueT(`fact-${k}`);
            if (t == null) return;
            const fe = h("div", "vt-fact", parts.cards[0].el, `<span>${esc(tr(f.label))}</span><b>${esc(f.value)}</b>`);
            parts.extras.push({ el: fe, t, swap: "fact" });
          });
        } else if (s.kind === "watch") {
          add(slot, null, null, s.label);
          const ti = cueT("impact");
          if (ti != null) parts.extras.push({ el: h("div", "vt-impact", parts.cards[0].el, `${icon("bolt")}<span>${esc(tr("Why it matters to you"))}</span>`), t: ti });
          (v.items || []).forEach((it, k) => {
            const t = cueT(`watch-${k}`);
            if (t == null) return;
            parts.extras.push({ el: h("div", "vt-fact", parts.cards[0].el, `<span>${icon("check")} ${esc(tr("Up next"))}</span><b>${esc(it.title)}</b>`), t, swap: "fact" });
          });
        } else if (s.kind === "market") {
          const up = (v.changePct || 0) >= 0;
          add(slot, `<b>${esc(v.symbol || "")}</b> <span class="${up ? "pos" : "neg"}">${K.fmtPct(v.changePct || 0)}</span>`, null, s.label);
        } else add(slot, null, null, s.label);
      }
      const stickers = punches.map((x) => {
        const wrap = h("div", "sr-st-wrap vt-st-wrap", el);
        wrap.style.cssText = `top:${VG.zoneY}px;height:${VG.zoneH}px`;
        const st = h("div", "sr-sticker", wrap);
        h("div", "sr-st-ic", st, icon("fire"));
        const tx = h("div", "sr-st-tx", st);
        return { wrap, st, tx, spans: tokens(tx, x.line, "tok"), line: x.line };
      });
      return { s, i, el, kick, title, tLine, tSpans, zone, cap, chunks, parts, stickers, blk };
    }

    /* ---------- outro ---------- */
    const ob = h("div", "vt-beat vt-out", stage);
    const oSlot = IMG.topic ? "topic" : ALL[0];
    if (oSlot) image(oSlot, ob, "vt-backdrop", { fit: "cover", credit: false });
    h("div", "vt-shade", ob);
    const oKick = h("div", "vt-kick", ob);
    h("div", "vt-lab", oKick, `<b>${icon("check")}</b><span>${esc(tr("Thanks for watching"))}</span>`);
    const oTitle = h("div", "vt-title v-title", oKick, esc(B.channel));
    const oZone = h("div", "vt-zone vt-ozone", ob);
    const oCard = h("div", "vt-cw", oZone);
    const oPicBox = h("div", "vt-cw-pic", oCard);
    if (!pic(oSlot, oPicBox, "vt-cw-img", 820, 300, { credit: false })) placeholder(oPicBox, "vt-cw-img", B.topic, 480, 300);
    const oBar = h("div", "vt-cw-bar", oCard, "<i></i>");
    h("div", "vt-cw-lab", oCard, `<span>${esc(tr("Continue watching"))}</span><b>${esc(B.topic)}</b>`);
    const oCap = h("div", "vt-cap vt-ocap", ob);
    const oLines = OB ? OB.lines : [];
    const oChunks = oLines.map((l, k) => chunkCaption(oCap, l, "vt-chunk", k < oLines.length - 1 ? oLines[k + 1].start - 0.2 : total - 0.2)).flat();
    const c = K.cta(ob, { x: 70, y: 1200, w: 860 });

    /* ---------- measure ---------- */
    await K.ready();
    K.setRoot(stage);
    const fitChunks = (chs, o = {}) => chs.forEach((ch) => K.fit(ch.el, { min: o.min || 46, max: o.max || VG.cmax, maxW: 880, maxH: o.maxH || VG.capH - 16 }));
    fitChunks(hkChunks, { max: 84, maxH: 360 });
    if (numOK) K.fit(hkBig, { min: 120, max: 280, maxW: 880, maxH: 300 });
    beats.forEach((b) => {
      K.fit(b.title, { min: 44, max: 84 * TS, maxW: b.title.clientWidth, maxH: 170 });
      fitChunks(b.chunks);
      b.stickers.forEach((st) => K.fit(st.tx, { min: 50, max: 120, maxW: 680, maxH: 300 }));
      if (b.parts.twist) (K.fit(b.parts.twist.big, { min: 60, max: 150, maxW: 860, maxH: 170 }));
      if (b.parts.stats) b.parts.stats.forEach((x) => K.fit(x.big, { min: 36, max: 92, maxW: x.big.clientWidth, maxH: 110 }));
    });
    K.fit(oTitle, { min: 44, max: 84 * TS, maxW: oTitle.clientWidth, maxH: 170 });
    fitChunks(oChunks, { max: 64, maxH: 210 });
    // CTA buttons in layout coordinates (their entrance transform is ignored)
    const lay = (el) => {
      let x = 0;
      let y = 0;
      for (let e = el; e && e !== stage; e = e.offsetParent) (x += e.offsetLeft), (y += e.offsetTop);
      return { x, y, w: el.offsetWidth, h: el.offsetHeight, cx: x + el.offsetWidth / 2, cy: y + el.offsetHeight / 2 };
    };
    const ctaRects = Object.fromEntries(Object.entries(c.btns).map(([k, b]) => [k, lay(b.el)]));
    K.ctaBursts(c, ob);

    /* ---------- schedule ---------- */
    set(flash, { opacity: 0 }, 0);
    set(fade, { opacity: 0 }, 0);
    const t0 = HB.start;
    const t1 = HB.end;
    // progress segments (story style)
    segs.forEach((sg) => anim(sg.el.firstChild, [{ scale: "0 1" }, { scale: "1 1" }], sg.b.start, sg.b.end - sg.b.start, { ease: "linear" }));
    // pod + host
    host.place(0, 0.001, POD.x, POD.y + 400, 0.2);
    host.assemble(t0 + 0.1);
    host.place(t0 + 0.12, 0.5, POD.x, POD.y, 1.2, "spring");
    anim(podEl, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], t0 + 0.1, 0.45, { ease: "spring" });
    loop(K.$(".sr-pod-glow", podEl), [{ opacity: 0.45, scale: 1 }, { opacity: 0.95, scale: 1.07 }, { opacity: 0.45, scale: 1 }], 0, 2.2);
    host.react(t0 + 0.55, "wow");
    // hook
    anim(hkCard, [{ opacity: 0, scale: 0.4, translate: "0 300px" }, { opacity: 1, scale: 1, translate: "0 0" }], t0, 0.5, { ease: "out" });
    if (hkPic) kenBurns(hkPic, t0, t1 - t0 + 1);
    anim(flash, [{ opacity: 0.85 }, { opacity: 0 }], t0 + 0.25, 0.4);
    cue(t0 + 0.02, "whoosh", 1);
    cue(t0 + 0.28, "boom", 1);
    anim(hkBadge, [{ opacity: 0, scale: 2, rotate: "-12deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], t0 + 0.45, 0.35, { ease: "spring" });
    anim(hkBrand, [{ opacity: 0, translate: "0 -20px" }, { opacity: 1, translate: "0 0" }], t0 + 0.3, 0.4);
    anim(K.$("i", hkBar), [{ scale: "0 1" }, { scale: "1 1" }], t0, t1 - t0, { ease: "linear" });
    playChunks(hkChunks);
    if (L[1]) {
      if (numOK) {
        set(hkNum, { opacity: 0 }, 0);
        anim(hkNum, [{ opacity: 0, scale: 2.4, filter: "blur(16px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], L[1].start - 0.1, 0.35, { ease: "out" });
        K.countUp(hkBig, f1.big, L[1].start - 0.1, 0.8);
        anim(hkNum, [{ opacity: 1 }, { opacity: 0 }], (L[2] ? L[2].start : t1) - 0.25, 0.2, { fill: "forwards" });
        if (hkPic) anim(hkPic.el, [{ filter: "brightness(1)" }, { filter: "brightness(0.4)" }], L[1].start - 0.1, 0.3);
        if (hkPic && L[2]) anim(hkPic.el, [{ filter: "brightness(0.4)" }, { filter: "brightness(1)" }], L[2].start - 0.2, 0.3, { fill: "forwards" });
      } else set(hkNum, { opacity: 0 }, 0);
      cue(L[1].start - 0.08, "boom", 1);
      anim(hk, [{ translate: "0 0" }, { translate: "14px -10px" }, { translate: "-12px 8px" }, { translate: "0 0" }], L[1].start + 0.1, 0.3, { ease: "linear" });
      anim(flash, [{ opacity: 0.6 }, { opacity: 0 }], L[1].start - 0.08, 0.35);
      K.burst(hk, 500, 820, L[1].start, { n: 26, dist: 380, sound: false });
      host.react(L[1].start + 0.1, f1 && f1.tone === "down" ? "oops" : "money");
    } else set(hkNum, { opacity: 0 }, 0);
    if (L[2]) {
      host.react(L[2].start + 0.2, "wow");
      cue(L[2].start - 0.05, "boom", 0.7);
      anim(hkCard, [{ rotate: "0deg" }, { rotate: "-3deg" }, { rotate: "2deg" }, { rotate: "0deg" }], L[2].start, 0.4);
    }
    set(hk, { visibility: "hidden" }, t1 + 0.6);

    // beats: swipe up from one to the next
    const swipeIn = (el, t, kind = "slide") => {
      set(el, { visibility: "hidden" }, 0);
      set(el, { visibility: "visible" }, t - 0.02);
      const FULLV = "inset(0px 0px 0px 0px)";
      if (kind === "zoom") anim(el, [{ scale: 1.6, filter: "blur(20px)" }, { scale: 1, filter: "blur(0px)" }], t, 0.5, { ease: "out" });
      else if (kind === "flip") anim(el, [{ rotate: "x -75deg", scale: 0.85 }, { rotate: "x 0deg", scale: 1 }], t, 0.6, { ease: "out" });
      else if (kind === "wipe") anim(el, [{ clipPath: "inset(100% 0px 0px 0px)" }, { clipPath: FULLV }], t, 0.5, { ease: "inOut" });
      else if (kind === "whip") anim(el, [{ translate: `${MIR ? -1080 : 1080}px 0`, filter: "blur(30px)" }, { translate: "0 0", filter: "blur(0px)" }], t, 0.4, { ease: "out" });
      else if (kind === "drop") anim(el, [{ translate: "0 -1920px" }, { translate: "0 0" }], t, 0.65, { ease: "spring" });
      else if (kind === "iris") anim(el, [{ clipPath: "circle(0% at 50% 45%)" }, { clipPath: "circle(120% at 50% 45%)" }], t, 0.55, { ease: "inOut" });
      else if (kind === "split") anim(el, [{ clipPath: "inset(0px 50% 0px 50%)" }, { clipPath: FULLV }], t, 0.5, { ease: "inOut" });
      else anim(el, [{ translate: "0 1920px" }, { translate: "0 0" }], t, 0.55, { ease: "out" });
      cue(t, kind === "drop" ? "boom" : "whoosh", 0.9);
    };
    const swipeOut = (el, t) => {
      anim(el, [{ translate: "0 0", opacity: 1 }, { translate: "0 -1300px", opacity: 0.3 }], t, 0.55, { ease: "out", fill: "forwards" });
      set(el, { visibility: "hidden" }, t + 0.6);
    };
    swipeOut(hk, t1);
    beats.forEach((b, i) => {
      const S = b.blk.start;
      const Eend = b.blk.end;
      const s = b.s;
      swipeIn(b.el, S, K.transition(i));
      swipeOut(b.el, Eend);
      const tT = b.tLine.start;
      anim(b.kick.firstChild, [{ opacity: 0, translate: "-40px 0" }, { opacity: 1, translate: "0 0" }], S + 0.3, 0.35);
      b.tSpans.forEach((sp, k) => {
        const tk = b.tLine.tokens[k];
        anim(sp, [{ opacity: 0, scale: 1.6 }, { opacity: 1, scale: 1 }], Math.min(tk.s - 0.05, S + 0.4 + k * 0.05), 0.25, { ease: "out" });
        anim(sp, [{ color: "rgba(255,255,255,.55)" }, { color: tk.em ? HOT : "#ffffff" }], tk.s, 0.12);
      });
      playChunks(b.chunks);
      host.morph(tT - 0.1, K.KIND_SHAPE[s.kind] || "film");
      host.react(tT + 0.3, K.KIND_REACT[s.kind] || "wow");
      host.morph(Eend - 0.7, "owl");
      const p = b.parts;
      // picture cards: first slams in, later ones swipe in on their cue
      p.cards.forEach((cd, k) => {
        const tin = k === 0 ? S + 0.35 : cd.t - 0.1;
        set(cd.el, { opacity: 0 }, 0);
        if (k === 0) anim(cd.el, [{ opacity: 0, scale: 0.6, rotate: "-6deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], tin, 0.5, { ease: "spring" });
        else anim(cd.el, [{ opacity: 0, translate: "0 500px", rotate: "5deg" }, { opacity: 1, translate: "0 0", rotate: "0deg" }], tin, 0.45, { ease: "out" });
        if (cd.im) kenBurns(cd.im, tin, Eend - tin + 1);
        const nx = p.cards[k + 1];
        if (nx) anim(cd.el, [{ opacity: 1, translate: "0 0", scale: 1 }, { opacity: 0, translate: "0 -300px", scale: 0.85 }], nx.t - 0.1, 0.4, { ease: "in", fill: "forwards" });
        if (cd.chip) anim(cd.chip, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], tin + 0.35, 0.35);
        if (k) cue(tin, "whoosh", 0.5);
      });
      const facts = p.extras.filter((x) => x.swap === "fact");
      p.extras.forEach((x) => {
        set(x.el, { opacity: 0 }, 0);
        anim(x.el, [{ opacity: 0, scale: 0.6, translate: "0 30px" }, { opacity: 1, scale: 1, translate: "0 0" }], x.t - 0.05, 0.4, { ease: "spring" });
        cue(x.t, "pop", 0.5);
        if (x.count) K.countUp(x.count[0], String(x.count[1]), x.t, 0.9);
        if (x.swap === "fact") {
          const nf = facts[facts.indexOf(x) + 1];
          if (nf) anim(x.el, [{ opacity: 1 }, { opacity: 0 }], nf.t - 0.15, 0.15, { fill: "forwards" });
        }
      });
      if (p.rank) {
        const rt = p.rankT ?? tT + 0.5;
        anim(p.rankEl, [{ opacity: 0, translate: "0 60px" }, { opacity: 1, translate: "0 0" }], S + 0.5, 0.45, { ease: "spring" });
        p.rank.forEach((r, k) => anim(r.u, [{ scale: "0 1" }, { scale: "1 1" }], rt + k * 0.15, 0.7));
      }
      if (p.people) {
        const pc = p.people;
        anim(pc.track, [{ opacity: 0, translate: "400px 0" }, { opacity: 1, translate: "0 0" }], S + 0.35, 0.5, { ease: "out" });
        const zoneCx = 440;
        let lastX = 0;
        pc.cards.forEach((cd) => {
          if (cd.t == null) return;
          const x = -(cd.k * (pc.cw + 26) + pc.cw / 2 - zoneCx);
          anim(pc.track, [{ translate: `${x}px 0` }], cd.t - 0.35, 0.45, { ease: "inOut", fill: "forwards" });
          anim(cd.c, [{ scale: 1, boxShadow: "0 0 0 0 rgba(229,32,58,0)" }, { scale: 1.06, boxShadow: "0 0 0 4px #ff5468, 0 30px 80px rgba(229,32,58,.5)" }], cd.t - 0.1, 0.35, { ease: "spring" });
          anim(cd.c, [{ scale: 1, boxShadow: "0 0 0 0 rgba(229,32,58,0)" }], cd.t + 1.6, 0.3, { fill: "forwards" });
          host.react(cd.t + 0.1, "love", { hold: 0.7 });
          lastX = x;
        });
        void lastX;
      }
      if (p.stats) {
        p.stats.forEach((st, k) => {
          const t = st.t ?? S + 0.6 + k * 0.3;
          set(st.c, { opacity: 0.25 }, 0);
          anim(st.c, [{ opacity: 0.25, scale: 0.85 }, { opacity: 1, scale: 1 }], t - 0.1, 0.4, { ease: "spring" });
          K.countUp(st.big, st.text, t, 0.9);
          cue(t, "rise", 0.5);
        });
      }
      if (p.twist) {
        const tw = p.twist;
        const twS = tw.t ?? tT + 2;
        const cd0 = S + 0.5;
        const cd1 = Math.max(cd0 + 0.9, twS - 1.1);
        const step = (cd1 - cd0) / 3;
        anim(tw.kk, [{ opacity: 0, scale: 1.6 }, { opacity: 1, scale: 1 }], S + 0.3, 0.35, { ease: "spring" });
        anim(tw.cdArc, [{ strokeDashoffset: tw.C }, { strokeDashoffset: 0 }], cd0, cd1 - cd0, { ease: "linear" });
        for (let k = 0; k < 3; k++) {
          anim(tw.cdN, [{ scale: 1.6, opacity: 0.2 }, { scale: 1, opacity: 1 }], cd0 + k * step, 0.3, { ease: "spring" });
          cue(cd0 + k * step, "tick", 0.8);
        }
        hook((t) => {
          if (t < S || t > twS + 0.5) return;
          const n = clamp(3 - Math.floor((t - cd0) / step), 1, 3);
          tw.cdN.textContent = String(n);
          tw.cdTx.textContent = `${tr("Next episode in")} ${n}…`;
        });
        const bo = twS - 1.0;
        set(tw.black, { opacity: 0, visibility: "hidden" }, 0);
        set(tw.black, { visibility: "visible" }, bo);
        anim(tw.black, [{ opacity: 0 }, { opacity: 1 }], bo, 0.12, { ease: "linear" });
        loop(K.$("i", tw.black), [{ scale: "0.2 1", opacity: 0.3 }, { scale: "1 1", opacity: 1 }, { scale: "0.6 1", opacity: 0.5 }], bo, 0.35);
        set(tw.tw, { visibility: "hidden" }, bo + 0.1);
        const sl = twS - 0.06;
        anim(tw.black, [{ opacity: 1 }, { opacity: 0 }], sl, 0.25, { fill: "forwards" });
        set(tw.black, { visibility: "hidden" }, sl + 0.3);
        set(tw.rev, { opacity: 0 }, 0);
        set(tw.rev, { opacity: 1 }, sl);
        anim(tw.big, [{ opacity: 0, scale: 0.2, filter: "blur(12px)" }, { opacity: 1, scale: 1.08, filter: "blur(0px)", offset: 0.7 }, { opacity: 1, scale: 1, filter: "blur(0px)" }], sl, 0.4, { ease: "out" });
        anim(tw.card.el, [{ opacity: 0, translate: "0 300px" }, { opacity: 1, translate: "0 0" }], sl + 0.15, 0.45, { ease: "spring" });
        if (tw.card.im) kenBurns(tw.card.im, sl, Eend - sl + 1);
        anim(tw.small, [{ opacity: 0 }, { opacity: 1 }], sl + 0.4, 0.3);
        anim(flash, [{ opacity: 0.95 }, { opacity: 0 }], sl, 0.5);
        cue(sl, "boom", 1);
        anim(b.el, [{ translate: "0 0" }, { translate: "18px -12px" }, { translate: "-14px 8px" }, { translate: "0 0" }], sl + 0.05, 0.35, { ease: "linear" });
        K.burst(b.el, 540, 900, sl + 0.1, { n: 30, dist: 420, sound: false });
        host.react(sl + 0.05, "wow", { hold: 1.5 });
      }
      b.stickers.forEach((st) => {
        const t = st.line.start;
        set(st.wrap, { opacity: 0, visibility: "hidden" }, 0);
        set(st.wrap, { opacity: 1, visibility: "visible" }, t - 0.1);
        anim(st.st, [{ opacity: 0, scale: 2.8, rotate: "-20deg" }, { opacity: 1, scale: 1, rotate: "-5deg" }], t - 0.1, 0.34, { ease: "spring" });
        st.spans.forEach((sp, k) => anim(sp, [{ opacity: 0.4 }, { opacity: 1 }], st.line.tokens[k].s, 0.1));
        anim(st.st, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.6 }], st.line.end + 0.3, 0.25, { ease: "in", fill: "forwards" });
        set(st.wrap, { visibility: "hidden" }, st.line.end + 0.58);
        anim(b.zone, [{ opacity: 1 }, { opacity: 0.12 }], t - 0.2, 0.2);
        anim(b.zone, [{ opacity: 0.12 }, { opacity: 1 }], st.line.end + 0.6, 0.3, { fill: "forwards" });
        cue(t - 0.08, "boom", 0.8);
        K.burst(b.el, 500, 820, t + 0.05, { n: 24, dist: 380, sound: false });
        host.react(t, reactFor(s.kind, st.line.tokens.map((x) => x.w).join(" ")));
      });
    });

    // outro
    const o0 = OB ? OB.start : total - 6;
    swipeIn(ob, o0);
    anim(oKick, [{ opacity: 0, translate: "-40px 0" }, { opacity: 1, translate: "0 0" }], o0 + 0.3, 0.4);
    anim(oCard, [{ opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1 }], o0 + 0.35, 0.5, { ease: "spring" });
    anim(K.$("i", oBar), [{ scale: "0 1" }, { scale: "1 1" }], o0 + 0.5, 1.2, { ease: "inOut" });
    playChunks(oChunks);
    host.morph(o0 + 0.3, "heart").morph(o0 + 1.6, "owl");
    cur.to(0, 0.01, 900, 1900);
    cur.show(o0 + 0.5);
    Object.entries(c.btns).forEach(([k, bt]) => {
      const r = ctaRects[k];
      cur.to(bt.t - 0.6, 0.5, r.x + Math.min(r.w * 0.5, 140), r.cy + 6).click(bt.t);
      host.react(bt.t + 0.05, k === "subscribe" ? "yay" : k === "like" ? "love" : k === "comment" ? "hmm" : "wow", { hold: 0.8 });
    });
    anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.7, 0.7, { ease: "linear", fill: "forwards" });

    K.finalize();
  }
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
