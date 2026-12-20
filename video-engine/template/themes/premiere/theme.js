/* Premiere: red-carpet premiere night. A trailer cold open, velvet curtains, a marquee of chasing bulbs,
   sections that play as reels on the big screen, cinema tickets as the program, and end credits.
   Vertical editions (K.VERTICAL) become a trailer-style movie poster. */
(async function () {
  const { anim, set, loop, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, LINES, total, IMG, h, esc, icon, tr } = K;
  const stage = K.$("#stage");
  const GOLD = "#f5c96a";
  const INK = "#fff4e2";
  const DIM = "rgba(255,232,205,0.3)";
  const pad2 = (n) => String(n).padStart(2, "0");
  const has = (s) => !!(s && IMG[s]);
  const pick = (...c) => c.find(has) || null;
  /** pictures a brief line asks for (line.slot: "person-5" or ["person-5", "gallery-0"]) so the face on screen matches who is named */
  /** the brief's own line object (slot, vs, …) for a timeline line */
  const briefLine = (l) => {
    if (!l) return null;
    let found = null;
    const walk = (o) => {
      if (found || !o || typeof o !== "object") return;
      if (o.id === l.id && typeof o.text === "string") return void (found = o);
      Object.values(o).forEach(walk);
    };
    walk(B);
    return found;
  };
  const lineSlots = (l) => [].concat(briefLine(l)?.slot || []).filter(has);
  /** a big number only appears while the voice is saying it (never "$270M" over a line about an actor) */
  const saysNum = (l, big) => { const d = (String(big).match(/\d+(\.\d+)?/) || [""])[0]; return !!d && lineText(l).replace(/,/g, "").includes(d); };
  /** picture screens for every narration line that names pictures (line.slot): each line's photos take the whole
   *  visual box while it is spoken (K.photoScreen: shown whole, animated, cross-faded) */
  function linePhotos(box, lines, endT, startT = null) {
    // Viewers lost the thread when the screen ping-ponged scene → photo → scene → photo every second. So:
    //  1. a picture that would show for under MIN joins the picture before it (one layer, no extra cut);
    //  2. between two pictures the scene never flashes back for under GAP: the next picture enters over this one;
    //  3. a section opens on its own scene for OPEN s (a clear new chapter, not a 0.1 s flash between two photos);
    //  4. anything still under 1 s is skipped.
    const MIN = 1.8;
    const GAP = 1.4;
    const OPEN = 1.2;
    const wins = [];
    lines.forEach((x, k) => {
      const sl = x.shown ? [] : lineSlots(x.line); // already the section's own picture for this line
      if (!sl.length) return;
      const nx = lines[k + 1];
      // a line that points at a number board keeps the board in front, the picture dimmed behind it
      wins.push({ a: x.line.start - 0.15, b: nx ? nx.line.start - 0.1 : endT - 0.3, sl: [...sl], bl: briefLine(x.line), back: /^stat-/.test(x.cue || x.line.cue || "") });
    });
    for (let i = 1; i < wins.length; i++) {
      const w = wins[i];
      const p = wins[i - 1];
      if (w.b - w.a >= MIN || w.a - p.b >= GAP) continue;
      // a short picture joins the one before it (it keeps that one's look: dimmed behind a board or full);
      // after a VS split there's no room for a third face, so the split simply stays up a little longer
      if (!w.bl?.vs && !p.bl?.vs) w.sl.forEach((sl) => p.sl.includes(sl) || p.sl.push(sl));
      if (!w.bl?.vs) { p.b = w.b; wins.splice(i--, 1); }
    }
    wins.forEach((w, i) => {
      const n = wins[i + 1];
      // the next picture is fully in (0.5 s entrance) before this one starts to fade: no scene peeking through
      if (n && n.a - w.b < GAP) w.b = n.a + 0.6;
    });
    if (startT !== null && wins[0]) wins[0].a = Math.max(wins[0].a, startT + OPEN);
    wins.filter((w) => w.b - w.a >= 1).forEach((w) => {
      // comparison lines ("vs": ["Dune 3", "Avatar 3"]) put both pictures side by side with a VS badge
      if (w.bl?.vs && w.sl.length >= 2) K.versusScreen(box, w.sl, w.a, w.b, { names: [].concat(w.bl.vs) });
      else K.photoScreen(box, w.sl, w.a, w.b, { frame: K.GENRE?.frame, back: w.back });
    });
  }
  /** the line's own pictures first, then the generic pool */
  const picsFor = (l, pool) => { const own = lineSlots(l); return own.length ? own : pool; };
  const FILM = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#2a0a0e" stroke="#f5c96a" stroke-width="4"/><circle cx="50" cy="50" r="8" fill="#f5c96a"/>' +
    [0, 1, 2, 3, 4].map((k) => { const a = (k / 5) * Math.PI * 2; return `<circle cx="${(50 + Math.cos(a) * 26).toFixed(1)}" cy="${(50 + Math.sin(a) * 26).toFixed(1)}" r="11" fill="#0b0507" stroke="#d9a441" stroke-width="2"/>`; }).join("") + "</svg>";
  const PLAY = '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z"/></svg>';

  /* ---------- shared helpers ---------- */
  const ALL_PICS = ["story", "topic", "gallery-0", "gallery-1", "gallery-2", "gallery-3", "gallery-4", "gallery-5", "gallery-6", "gallery-7", "person-2", "person-3", "person-4", "person-5", "person-0", "person-1", "trends", "driver-0", "driver-1", "driver-2", "hq", "portrait", "market"].filter(has);
  /** gold frame shaped to the picture (never cropped); a designed placeholder when the slot is missing */
  function frame(parent, slot, maxW, maxH, o = {}) {
    const ar = has(slot) ? clamp(K.imageAR(slot), 0.45, 2.8) : o.ar || 0.75;
    let w = maxW;
    let hh = w / ar;
    if (hh > maxH) ((hh = maxH), (w = hh * ar));
    w = Math.round(w);
    hh = Math.round(hh);
    const el = h("div", "pr-frame " + K.frame(slot || o.label || "x") + " " + (o.cls || ""), parent);
    el.style.width = w + "px";
    el.style.height = hh + "px";
    let img = null;
    if (has(slot)) img = K.image(slot, el, "pr-img", { credit: o.credit ?? false });
    else h("div", "pr-ph", el, o.label ? esc(K.initials(o.label)) : icon(o.icon || "film")).style.fontSize = Math.round(Math.min(72, w * 0.3, hh * 0.3)) + "px";
    const gl = h("div", "pr-glint see-through qa-skip", el);
    const glint = h("i", "", gl);
    return { el, img, w, h: hh, glint };
  }
  /** split a narration line into short caption chunks (trailer cards / vertical captions) */
  /* Caption cards. A card never holds the end of one sentence and the start of the next ("AHEAD? PUSHPA 2." read as
     one thought), and a sentence is cut into even pieces (breaks after commas preferred), not 4 words + a stray 1. */
  function chunks(tokens, maxChars = 24, maxWords = 5) {
    const toks = tokens.map((tk, i) => ({ ...tk, i }));
    const sents = [];
    let cur = [];
    toks.forEach((tk) => {
      cur.push(tk);
      // "Jr." and a list number ("4. One film…") don't end a sentence
      if (/[.!?…]["”’')]*$/.test(tk.w) && !/(^|\s)(jr|sr|dr|mr|mrs|ms|st|vs|[a-z])\.$/i.test(tk.w) && !/^\d{1,2}\.$/.test(tk.w)) ((sents.push(cur), (cur = [])));
    });
    if (cur.length) sents.push(cur);
    const width = (g) => g.reduce((s, t) => s + t.w.length, 0) + g.length - 1;
    const out = [];
    sents.forEach((sn) => {
      let rest = sn;
      // a short sentence of maxWords + 1 words stays whole ("So is it a flop?"); width decides the rest
      let k = Math.max(Math.ceil(rest.length / (maxWords + 1)), Math.ceil(width(rest) / maxChars));
      while (k > 1 && rest.length > 1) {
        const target = width(rest) / k;
        let best = 1;
        let bestScore = Infinity;
        for (let j = 1; j < rest.length; j++) {
          const w = width(rest.slice(0, j));
          let score = Math.abs(w - target) - (/[,;:]$/.test(rest[j - 1].w) ? maxChars * 0.3 : 0);
          if (j > maxWords + 1 || w > maxChars + 4) score += 1000;
          if (rest.length - j > (maxWords + 1) * (k - 1)) score += 500;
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
  function sentenceSplit(line) {
    return line.tokens.findIndex((tk, i) => i > 0 && /[.!?]$/.test(line.tokens[i - 1].w));
  }
  function wordPop(spans, toks, o = {}) {
    spans.forEach((sp, i) => {
      const tk = toks[i];
      anim(sp, [{ opacity: 0, scale: o.from ?? 1.9, filter: `blur(${o.blur ?? 10}px)`, translate: "0 20px" }, { opacity: 1, scale: 1, filter: "blur(0px)", translate: "0 0" }], tk.s - 0.05, o.dur ?? 0.24, { ease: "out" });
    });
  }
  function punchKind(text) {
    if (/ouch|yikes|oof|brutal|hurts|harsh/i.test(text)) return "oops";
    if (/again|wow|whoa|didn|coming|spoken|believe/i.test(text)) return "wow";
    if (/lineup|love|stars/i.test(text)) return "love";
    return "fire";
  }
  const lineText = (l) => l.tokens.map((t) => t.w).join(" ");
  /** the 8 variant transitions as projector-style entrances (m = -1 when the layout is mirrored) */
  function enterKF(name, m = 1) {
    const O = "-240px";
    const A = {
      slide: [{ opacity: 0, translate: `${160 * m}px 0`, filter: "blur(14px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }],
      zoom: [{ opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1 }],
      flip: [{ opacity: 0, rotate: "y 70deg" }, { opacity: 1, rotate: "y 0deg" }],
      // clip entrances end with room around the box (O): an end state of inset(0) kept clipping the frame's gold
      // border and the name plate that hangs past a narrow portrait ("ROBERT DOWNEY JR." lost its edges)
      wipe: [{ opacity: 1, clipPath: m > 0 ? `inset(${O} ${O} ${O} 100%)` : `inset(${O} 100% ${O} ${O})` }, { opacity: 1, clipPath: `inset(${O} ${O} ${O} ${O})` }],
      whip: [{ opacity: 0, translate: `${-420 * m}px 0`, filter: "blur(26px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }],
      drop: [{ opacity: 0, translate: "0 -180px" }, { opacity: 1, translate: "0 0" }],
      iris: [{ opacity: 0, clipPath: "circle(0% at 50% 50%)" }, { opacity: 1, clipPath: "circle(150% at 50% 50%)" }],
      split: [{ opacity: 0, clipPath: `inset(50% ${O} 50% ${O})` }, { opacity: 1, clipPath: `inset(${O} ${O} ${O} ${O})` }],
    };
    return A[name] || A.slide;
  }
  // the host's animations must be created in time order (later-created animations win)
  const HQ = [];
  const H_ = (t, fn) => HQ.push({ t, fn });
  // confetti bursts only exist while they fly (the kit's particles otherwise rest visibly at their origin)
  const gateBursts = () => {
    for (const w of document.querySelectorAll("#stage .burst")) {
      const ts = [...w.children].flatMap((p) => p.getAnimations()).map((a) => a.effect.getTiming());
      if (!ts.length) continue;
      const a = Math.min(...ts.map((x) => x.delay)) / 1000;
      const b = Math.max(...ts.map((x) => x.delay + x.duration)) / 1000;
      set(w, { visibility: "hidden" }, 0);
      set(w, { visibility: "visible" }, a);
      set(w, { visibility: "hidden" }, b + 0.05);
    }
  };
  const runHQ = () => (HQ.sort((a, b) => a.t - b.t).forEach((x) => x.fn()), gateBursts());

  if (K.VERTICAL) return verticalEdition();

  /* =====================================================================================
     LONG EDITION (1920×1080)
     ===================================================================================== */
  const bg = h("div", "pr-bg", stage);
  const world = h("div", "cam pr-world", stage);
  const leaks = h("div", "pr-leaks see-through qa-skip", world);
  const leakEls = [0, 1, 2].map((k) => h("i", "pr-leak l" + k, leaks));
  h("div", "pr-proscenium", world);
  const screen = h("div", "pr-screen", world);
  h("div", "pr-screen-glow see-through qa-skip", screen);
  const beams = h("div", "pr-beams see-through qa-skip", world);
  const beamEls = [330, 1590].map((x) => {
    const b = h("i", "pr-beam", beams);
    b.style.left = x + "px";
    return b;
  });

  /* ---------- scenes on the screen ---------- */
  const SW = 1588;
  // box office (workspace)
  const vBox = h("div", "pr-scene pr-box", screen);
  h("div", "pr-bo-k", vBox, `★ ${esc(tr("Box office"))} · ${esc(tr("Now open"))} ★`);
  const boT = h("div", "pr-bo-t", vBox);
  const boWords = K.streamWords(boT, B.topic);
  const input = h("div", "pr-input", vBox, icon("search", "ico lead"));
  const inPh = h("div", "pr-in-ph", input, esc(tr("Type a movie, a series or a star…")));
  const inTxt = h("div", "pr-in-txt", input);
  const inTyped = h("span", "", inTxt);
  const inCaret = h("span", "caret", inTxt);
  const goBtn = h("div", "pr-btn", input, `${icon("film")}${esc(tr("Get tickets"))}`);
  const posters = h("div", "pr-posters", vBox);
  const posterSlots = ["topic", "story", "gallery-0", "gallery-1", "person-2", "gallery-2", "gallery-3"].filter(has).slice(0, 6);
  const posterEls = [];
  {
    let ws = posterSlots.map((s) => 240 * clamp(K.imageAR(s), 0.55, 1.8));
    let sum = ws.reduce((a, b) => a + b, 0) + (ws.length - 1) * 30;
    while (sum > 1480 && ws.length > 2) (ws.pop(), (sum = ws.reduce((a, b) => a + b, 0) + (ws.length - 1) * 30));
    let x = (SW - sum) / 2;
    ws.forEach((w, k) => {
      const f = frame(posters, posterSlots[k], w, 240, { cls: "pr-pst" });
      f.el.style.left = x + "px";
      f.el.style.top = (240 - f.h) / 2 + "px";
      x += f.w + 30;
      posterEls.push(f);
    });
  }

  // projection room (prep)
  const vProj = h("div", "pr-scene pr-proj", screen);
  const pjReel = h("div", "pr-pj-reel", vProj);
  const R0 = 190;
  const RC = 2 * Math.PI * R0;
  pjReel.innerHTML = `<svg viewBox="0 0 420 420"><circle cx="210" cy="210" r="${R0}" fill="none" stroke="rgba(245,201,106,.15)" stroke-width="14"/>
    <circle class="arc" cx="210" cy="210" r="${R0}" fill="none" stroke="#f5c96a" stroke-width="14" stroke-linecap="round" stroke-dasharray="${RC}" stroke-dashoffset="${RC}" transform="rotate(-90 210 210)"/>
    <g class="spin" style="transform-origin:210px 210px">${[0, 1, 2, 3, 4, 5].map((k) => { const a = (k / 6) * Math.PI * 2; return `<circle cx="${(210 + Math.cos(a) * 118).toFixed(1)}" cy="${(210 + Math.sin(a) * 118).toFixed(1)}" r="34" fill="none" stroke="rgba(245,201,106,.35)" stroke-width="5"/>`; }).join("")}</g></svg>`;
  const pjPct = h("div", "pr-pj-pct", vProj, "0%");
  const pjLab = h("div", "pr-pj-lab", vProj, esc(tr("Preparing")));
  const pjBeam = h("div", "pr-pj-beam see-through qa-skip", vProj);
  const stepsEl = h("div", "pr-steps", vProj);
  const hasMarket = B.sections.some((s) => s.kind === "market");
  const STEPS = [
    { b: tr("Reading today's news"), s: tr("Last 3 days"), n: B.stats?.headlines || 0, shape: "news" },
    { b: tr("Cutting what you know"), s: tr("Only the new stuff"), n: B.sections.length, shape: "eye" },
    { b: tr("Checking searches"), s: tr("What people are typing"), n: Math.max((B.searches || []).length, 1), shape: "search" },
    ...(hasMarket ? [{ b: tr("Pulling market data"), s: tr("Price, range and index moves"), n: 3, shape: "chart" }] : [{ b: tr("Finding the pictures"), s: tr("Posters, stills and the cast"), n: ALL_PICS.length, shape: "film" }]),
    { b: tr("Writing the brief"), s: `${B.sections.length} ${tr("sections")}`, n: B.sections.length, shape: "star" },
  ];
  const steps = STEPS.map((st) => {
    const el = h("div", "pr-step", stepsEl);
    const sbg = h("div", "sbg", el);
    const sti = h("div", "st", el);
    sti.innerHTML = `<svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="18" fill="none" stroke="rgba(245,201,106,.25)" stroke-width="3"/></svg>
      <svg class="spin" viewBox="0 0 44 44" style="transform-origin:22px 22px"><circle cx="22" cy="22" r="18" fill="none" stroke="#f5c96a" stroke-width="3" stroke-linecap="round" stroke-dasharray="28 86"/></svg>
      <svg class="done" viewBox="0 0 44 44" style="transform-origin:22px 22px"><circle cx="22" cy="22" r="20" fill="#3ddc84"/><path d="M13 22.5l6 6 12-12" fill="none" stroke="#062" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    h("div", "tx", el, `<b>${esc(st.b)}</b><span>${esc(st.s)}</span>`);
    const ct = h("div", "ct", el, "–");
    return { ...st, el, sbg, spin: K.$(".spin", sti), done: K.$(".done", sti), ct };
  });
  const feedWin = h("div", "pr-feed-win", vProj);
  const feed = h("div", "pr-feed", feedWin);
  (B.prepFeed || []).slice(0, 10).forEach((f) => {
    const it = h("div", "pr-fi", feed);
    K.mono(f.source, it);
    K.clampLines(h("b", "", it, esc(f.title)), 2);
    h("span", "", it, `${esc(f.ago)}`);
  });

  // program (board): a row of cinema tickets
  const vBoard = h("div", "pr-scene pr-board", screen);
  const bKick = h("div", "pr-bkick", vBoard, `★ ${esc(tr("Tonight's program"))} ★`);
  const bTitle = h("div", "pr-btitle", vBoard, esc(B.topic));
  const tkWrap = h("div", "pr-tickets", vBoard);
  const NS = B.sections.length;
  // the program's arrangement changes per video (grid / hero / mosaic / stack, mirrored, staggered)
  const TBH = NS <= 4 ? 320 : 420;
  tkWrap.style.top = (NS <= 4 ? 240 : 206) + "px";
  const BOARD = { even: "grid", hero: "hero", mosaic: "brick", stack: "arc" }[K.S.grid] || "grid";
  const tooSmall = (cs) => Math.min(...cs.map((c) => c.h)) < 120 || Math.min(...cs.map((c) => c.w)) < 260;
  let tcells = K.layout(NS, { x: 0, y: 0, w: 1440, h: TBH }, { cellRatio: 2.1, gap: 26 });
  if (tooSmall(tcells)) tcells = K.layout(NS, { x: 0, y: 0, w: 1440, h: TBH }, { cellRatio: 2.1, gap: 26, grid: "even" });
  if (BOARD === "hero" && NS >= 4) {
    // the opening reel gets a wide headline ticket, the rest line up below
    const hA = Math.round(TBH * 0.3);
    const heroW = 860;
    const rest = K.layout(NS - 1, { x: 0, y: hA + 24, w: 1440, h: TBH - hA - 24 }, { cellRatio: 2.1, gap: 24, grid: "even" });
    const hc = [{ x: K.mx(290, heroW, 1440), y: 0, w: heroW, h: hA }, ...rest];
    if (!tooSmall(hc.slice(1))) tcells = hc;
  } else if (BOARD === "brick" && NS >= 4) {
    // two rows of tickets laid like bricks (the second row shifted by half a ticket)
    const per = Math.ceil(NS / 2);
    const w = (1440 - (per - 1) * 24) / (per + 0.5);
    const hh = (TBH - 26) / 2;
    const bc = B.sections.map((_, i) => {
      const r = i < per ? 0 : 1;
      const c = r ? i - per : i;
      return { x: K.mx((r ? w / 2 : 0) + c * (w + 24), w, 1440), y: r * (hh + 26), w, h: hh };
    });
    if (!tooSmall(bc)) tcells = bc;
  }
  const arc = BOARD === "arc";
  const stagger = arc ? 0 : K.pick("tk-stagger", [0, 0, 18, 26]);
  const tilt = arc ? 0 : K.pick("tk-tilt", [0.8, 1.6, 0, 2.2]);
  const tickets = B.sections.map((s, i) => {
    const cl = { ...tcells[i] };
    if (stagger) {
      cl.h -= stagger;
      if (Math.round(cl.x / 50) % 2) cl.y += stagger;
    }
    const TKW = cl.w;
    const TKH = cl.h - (arc ? 22 : 0);
    const el = h("div", "pr-ticket", tkWrap);
    let rot = ((i % 3) - 1) * tilt;
    if (arc) {
      // a fanned arc: tickets tilt away from the centre of each row
      const rowY = tcells.filter((c) => Math.abs(c.y - tcells[i].y) < 4);
      const k = rowY.indexOf(tcells[i]);
      const mid = (rowY.length - 1) / 2;
      rot = (k - mid) * 2.4;
      cl.h -= 22;
      cl.y += Math.round(Math.abs(k - mid) * Math.abs(k - mid) * 8);
    }
    el.style.cssText = `left:${cl.x}px;top:${cl.y}px;width:${TKW}px;height:${cl.h}px;rotate:${rot}deg`;
    const glow = h("div", "pr-tk-glow see-through", el);
    const stubW = Math.round(clamp(TKW * 0.18, 58, 96));
    const main = h("div", "pr-tk-main", el);
    main.style.right = stubW + "px";
    h("div", "pr-tk-no", main, `${esc(tr("Reel"))} ${pad2(i + 1)}`);
    h("div", "pr-tk-ico", main, icon(K.KIND_ICON[s.kind] || "film"));
    const lab = h("div", "pr-tk-label", main, esc(s.label));
    const sum = h("div", "pr-tk-sum", main, esc(s.summary || s.meta || ""));
    const stub = h("div", "pr-tk-stub", el, `${TKH >= 170 ? `<span>${esc(tr("Admit one"))}</span>` : ""}<b>${pad2(i + 1)}</b>`);
    stub.style.width = stubW + "px";
    const seen = h("div", "pr-tk-seen", el, icon("check"));
    seen.style.right = (stubW - 46) / 2 + "px";
    return { s, el, glow, main, lab, sum, stub, seen, stubW, TKH };
  });
  const leader = h("div", "pr-leader", screen);
  leader.innerHTML = `<svg viewBox="0 0 600 600"><circle cx="300" cy="300" r="270" fill="none" stroke="#f4ead8" stroke-width="5"/><circle cx="300" cy="300" r="225" fill="none" stroke="#f4ead8" stroke-width="3"/>
    <path d="M300 0V600M0 300H600" stroke="#f4ead8" stroke-width="3" opacity=".6"/><g class="sweep" style="transform-origin:300px 300px"><path d="M300 300 L300 30 A270 270 0 0 1 491 109 Z" fill="rgba(0,0,0,.35)"/></g></svg>`;
  const leaderN = h("div", "pr-leader-n", leader, "3");
  const leaderSweep = K.$(".sweep", leader);

  /* ---------- section reels ---------- */
  const secs = B.sections.map((s, i) => buildSection(s, i));

  // recap: poster + credits block
  const vRecap = h("div", "pr-scene pr-recapv", screen);
  const rcSlot = pick("topic", "story", "gallery-0", "portrait");
  const rcPoster = frame(vRecap, rcSlot, 520, 640, { cls: "pr-rc-poster", label: B.topic, credit: true });
  rcPoster.el.style.left = 60 + (520 - rcPoster.w) / 2 + "px";
  rcPoster.el.style.top = (744 - rcPoster.h) / 2 + "px";
  const rcPre = h("div", "pr-rc-pre", vRecap, `${esc(B.channel)} ${esc(tr("presents"))}`);
  const rcTitle = h("div", "pr-rc-title v-title", vRecap, esc(B.topic));
  const rcStars = h("div", "pr-rc-stars", vRecap, "★★★★★");
  const rcRows = h("div", "pr-rc-rows", vRecap);
  const ROMAN = ["I.", "II.", "III.", "IV.", "V.", "VI."];
  const tkRows = (B.takeaways || []).map((l, k) => {
    const r = h("div", "pr-rc-row", rcRows);
    h("div", "n", r, ROMAN[k] || k + 1 + ".");
    const tx = h("div", "tx", r);
    const line = LINES[l.id];
    const spans = line ? K.tokens(tx, line) : [];
    const mk = h("div", "mark", tx);
    return { r, tx, spans, mk, line };
  }).filter((r) => r.line);
  const rcBill = h("div", "pr-rc-bill", vRecap, `${esc(tr("Hosted by"))} ${esc(B.host)} · ${esc(tr("A"))} ${esc(B.channel)} ${esc(tr("production"))}${(B.sources || []).length ? ` · ${esc(tr("Sources"))}: ${esc(B.sources.slice(0, 8).join(" · "))}` : ""}`);
  K.clampLines(rcBill, 2);

  // outro: end credits
  const vOut = h("div", "pr-scene pr-outv", screen);
  const rollWin = h("div", "pr-roll-win", vOut);
  const roll = h("div", "pr-roll", rollWin);
  const credit = (a, b) => h("div", "r", roll, `<span>${esc(a)}</span><b>${esc(b)}</b>`);
  h("h4", "", roll, esc(tr("Credits")));
  credit(tr("Hosted by"), B.host);
  credit(tr("Produced by"), B.channel);
  credit(tr("Starring"), B.topic);
  const srcs = B.sources || [];
  for (let k = 0; k < srcs.length; k += 3) credit(k ? "" : tr("Reporting"), srcs.slice(k, k + 3).join(" · "));
  credit(tr("Pictures"), tr("see the description"));
  credit(tr("Music & sound"), B.channel);
  h("h4", "", roll, "★");
  const ou = T("outro");
  const qLine = ou.lines.find((l) => l.id === "outro-0") || (ou.lines.length > 2 ? ou.lines[0] : null);
  const cmt = h("div", "pr-cmt", vOut);
  h("div", "pr-cmt-k", cmt, `${icon("comment")}${esc(tr("Tell me in the comments"))}`);
  const cmtQ = h("div", "pr-cmt-q", cmt);
  const cmtSpans = qLine ? K.tokens(cmtQ, qLine) : [];
  const cmtMk = h("div", "mark", cmtQ);
  const cmtIn = h("div", "pr-cmt-in", cmt, `${esc(tr("Add a comment…"))}`);
  const dots = [0, 1, 2].map(() => h("i", "", cmtIn));
  const subs = h("div", "pr-subs", vOut);
  if (!qLine) cmt.style.display = "none";
  const subOff = h("div", "btn off", subs, `${icon("bell")}${esc(tr("Subscribe"))}`);
  const subOn = h("div", "btn on", subs, `${icon("check")}${esc(tr("Subscribed"))}`);
  const subBulbA = h("div", "pr-bulbs sm see-through qa-skip", subs);
  const subBulbB = h("div", "pr-bulbs sm b see-through qa-skip", subs);
  const oLines = ou.lines.filter((l) => l !== qLine);
  const oCaps = oLines.map((l) => {
    const el = h("div", "pr-ocap", vOut);
    const spans = K.tokens(el, l);
    const mk = h("div", "mark", el);
    return { el, spans, mk, line: l };
  });

  /* ---------- theatre architecture (in front of the screen) ---------- */
  const curL = h("div", "pr-curtain left", world);
  const curR = h("div", "pr-curtain right", world);
  const theEnd = h("div", "pr-theend", world, esc(tr("The End")));
  const valance = h("div", "pr-valance", world);
  h("div", "pr-fringe see-through", world);
  const marquee = h("div", "pr-marquee", world);
  const mqA = h("div", "pr-bulbs see-through qa-skip", marquee);
  const mqB = h("div", "pr-bulbs b see-through qa-skip", marquee);
  const mqText = h("div", "pr-mq-text", marquee, `<span>${esc(B.channel)}</span><i>★</i><em>${esc(tr("Now showing"))}</em><i>★</i><span>${esc(B.topic)}</span>`);
  const seats = h("div", "pr-seats", world);
  {
    let svg = `<svg viewBox="0 0 1920 230"><defs><linearGradient id="prs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a070d"/><stop offset="1" stop-color="#070203"/></linearGradient>
      <linearGradient id="prs2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a0408"/><stop offset="1" stop-color="#030102"/></linearGradient></defs>`;
    for (let x = -40; x < 1960; x += 104) svg += `<rect x="${x}" y="40" width="92" height="160" rx="30" fill="url(#prs)" stroke="rgba(245,201,106,.18)" stroke-width="2"/>`;
    for (let x = -92; x < 1960; x += 120) svg += `<rect x="${x}" y="112" width="108" height="140" rx="34" fill="url(#prs2)" stroke="rgba(245,201,106,.12)" stroke-width="2"/>`;
    seats.innerHTML = svg + "</svg>";
  }
  // zones: the host's booth sits in the declared 16:9 mascot zone (K.zones("long").mascot), not a fixed corner
  const BOOTH = K.mascotSpot([], { format: "long", size: 236 });
  const boothEl = h("div", "pr-booth", world);
  boothEl.style.left = BOOTH.x - 118 + "px";
  boothEl.style.top = BOOTH.y - 86 + "px";
  /** a host spot from the zones API: inside zone z (default the mascot zone), clear of the used rects */
  const hostSpot = (z, size = 140, used = []) => { const p = K.mascotSpot(used, { format: "long", size, zone: z }); return [p.x, p.y]; };
  const STAGE = { x: 760, y: 300, w: 400, h: 340 }; // centre stage (intro, outro bow): the screen is empty then
  const lamps = [14, 206].map((x) => {
    const l = h("div", "pr-lamp see-through", world);
    l.style.left = BOOTH.x - 118 + x + "px";
    l.style.top = BOOTH.y - 74 + "px";
    return l;
  });
  h("div", "pr-plate", world, `${esc(B.host)} · ${esc(tr("Host"))}`).style.left = K.mx(34, 212) + "px";
  const badge = h("div", "pr-badge", world, FILM);
  badge.style.left = K.mx(1640, 252) + "px";
  const badgeReel = K.$("svg", badge);
  const badgeN = h("div", "pr-badge-n", badge, "");
  const badgeL = h("div", "pr-badge-l", badge, "");

  // boot sign + intro cone
  const sign = h("div", "pr-sign", world);
  const signA = h("div", "pr-bulbs see-through qa-skip", sign);
  const signB = h("div", "pr-bulbs b see-through qa-skip", sign);
  const signTop = h("div", "pr-sign-top", sign, `★ ${esc(tr("Premiere night"))} ★`);
  const signName = h("div", "pr-sign-name", sign);
  const signChars = K.letters(signName, B.channel);
  h("div", "pr-sign-rule", sign);
  const signTopic = h("div", "pr-sign-topic", sign, esc(B.topic));
  const signDate = h("div", "pr-sign-date", sign, esc(B.date));
  const cone = h("div", "pr-cone see-through qa-skip", world);
  const subbar = h("div", "pr-subbar", world);
  const blackout = h("div", "pr-blackout see-through qa-skip", world);
  const twCone = h("div", "pr-tw-cone see-through qa-skip", world);
  const twConeHost = h("div", "pr-tw-cone host see-through qa-skip", world);

  const host = K.mascot(world, { size: 140 });
  const HOSTX = BOOTH.x;
  twConeHost.style.left = HOSTX + "px";
  twConeHost.style.top = BOOTH.y - 302 + "px";
  const cur = K.cursor(world, { fill: "#1a0508", stroke: GOLD });
  const grain = h("div", "pr-grain see-through qa-skip", stage);
  h("div", "pr-vign see-through qa-skip", stage);
  const scratches = [0, 1].map(() => h("div", "pr-scratch see-through qa-skip", stage));
  const hk = buildHookLong();
  const flash = h("div", "pr-flash see-through qa-skip", stage);
  const fade = h("div", "pr-fade see-through qa-skip", stage);

  // captions for intro / box office / projection / program
  const subLines = ["intro", "workspace", "prep", "board"].flatMap((id) => {
    const b = T(id);
    return b ? b.lines.map((l, k) => ({ l, b, k })) : [];
  }).map(({ l, b, k }) => {
    const el = h("div", "pr-sub", subbar);
    const spans = K.tokens(el, l);
    const mk = h("div", "mark", el);
    return { el, spans, mk, line: l, next: b.lines[k + 1], blk: b };
  });

  /* ================= measure ================= */
  await K.ready();
  K.setRoot(world);
  K.fit(signName, { maxW: 1020, maxH: 140, max: 118, min: 48 });
  K.fit(signTopic, { maxW: 980, maxH: 76, max: 56, min: 26 });
  K.fit(mqText, { maxW: 920, maxH: 70, max: 30, min: 14 });
  K.fit(boT, { maxW: 1400, maxH: 100, max: 78, min: 34 });
  K.fit(bTitle, { maxW: 1400, maxH: 110, max: 84, min: 34 });
  // typed prompt: measured once at its full length so it never runs under the button
  inTyped.textContent = B.prompt;
  K.fit(inTxt, { maxW: 740, maxH: 100, max: 40, min: 18 });
  inTyped.textContent = "";
  inPh.style.fontSize = inTxt.style.fontSize;
  tickets.forEach((tk) => {
    const mw = tk.main.clientWidth - 44;
    const TKH = tk.TKH;
    K.fit(tk.lab, { maxW: mw, maxH: TKH < 220 ? Math.max(34, TKH - 120) : 100, max: (TKH < 220 ? 28 : 34) * K.S.titleScale, min: 15 });
    // zones: at the 36 px floor a ticket holds one row (number + label); the summary is said by the narration
    tk.sum.style.display = "none";
  });
  subLines.forEach((sl) => {
    K.fit(sl.el, { maxW: 1400, maxH: 90, max: 38, min: 22 });
    sl.boxes = K.wordBoxes(sl.spans);
  });
  secs.forEach((sc) => sc.measure());
  // recap
  K.fit(rcTitle, { maxW: 890, maxH: 170, max: 76, min: 34 });
  const rcTop = rcTitle.offsetTop + rcTitle.offsetHeight + 18;
  rcStars.style.top = rcTop + "px";
  const rowsTop = rcTop + 58;
  rcRows.style.top = rowsTop + "px";
  {
    const avail = 636 - rowsTop;
    const per = (avail - (tkRows.length - 1) * 16) / Math.max(1, tkRows.length);
    let y = 0;
    tkRows.forEach((r) => {
      r.r.style.top = y + "px";
      K.fit(r.tx, { maxW: 820, maxH: per, max: 34, min: 18 });
      r.boxes = K.wordBoxes(r.spans);
      y += r.r.offsetHeight + 16;
    });
  }
  // outro
  K.fit(cmtQ, { maxW: 418, maxH: 170, max: 36, min: 18 });
  const cmtBoxes = K.wordBoxes(cmtSpans);
  oCaps.forEach((c) => {
    K.fit(c.el, { maxW: 900, maxH: 96, max: 36, min: 20 });
    c.boxes = K.wordBoxes(c.spans);
  });
  const subRect = K.rectOf(subs);
  const inputRect = K.rectOf(input);
  const btnRect = K.rectOf(goBtn);
  const tkRects = tickets.map((t) => K.rectOf(t.el));
  if (hk) hk.measure();

  /* ================= schedule ================= */
  const HOOK = T("hook");
  const boot = T("boot");
  const intro = T("intro");
  const ws = T("workspace");
  const pr = T("prep");
  const bd = T("board");
  const rc = T("recap");
  const b0 = boot ? boot.start : HOOK ? HOOK.end : 0;

  // ambient motion that never stops
  leakEls.forEach((l, k) => loop(l, [{ translate: "0 0", opacity: 0.25, scale: 1 }, { translate: `${[160, -140, 120][k]}px ${[60, -80, -60][k]}px`, opacity: 0.55, scale: 1.2 }], 0, [11, 14, 9][k], { direction: "alternate" }));
  beamEls.forEach((b, k) => loop(b, [{ rotate: k ? "-28deg" : "28deg" }, { rotate: k ? "-2deg" : "2deg" }], 0, k ? 7.5 : 6.2, { direction: "alternate" }));
  loop(grain, [{ translate: "0 0" }, { translate: "-40px 30px" }, { translate: "30px -20px" }, { translate: "-20px -40px" }, { translate: "0 0" }], 0, 0.5, { ease: "steps(4)" });
  scratches.forEach((sc, k) => {
    sc.style.left = [520, 1380][k] + "px";
    loop(sc, [{ opacity: 0, translate: "0 0" }, { opacity: 0.7, translate: `${k ? -60 : 80}px 0`, offset: 0.04 }, { opacity: 0, translate: `${k ? -90 : 120}px 0`, offset: 0.08 }, { opacity: 0 }], k * 2.3, k ? 5.3 : 3.7, { ease: "linear" });
  });
  [mqA, signA, subBulbA].forEach((b) => loop(b, [{ opacity: 1 }, { opacity: 0.15 }], 0, 0.42, { direction: "alternate", ease: "steps(1)" }));
  [mqB, signB, subBulbB].forEach((b) => loop(b, [{ opacity: 0.15 }, { opacity: 1 }], 0, 0.42, { direction: "alternate", ease: "steps(1)" }));
  lamps.forEach((l, k) => loop(l, [{ opacity: 1, scale: 1 }, { opacity: 0.6, scale: 0.85 }], k * 0.3, 1.6, { direction: "alternate" }));
  loop(badgeReel, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 4, { ease: "linear" });
  loop(K.$(".spin", pjReel), [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 3, { ease: "linear" });
  loop(pjBeam, [{ opacity: 0.5 }, { opacity: 1 }], 0, 0.16, { direction: "alternate", ease: "steps(2)" });
  loop(leaderSweep, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 0.36, { ease: "linear" });
  posterEls.forEach((f, k) => loop(f.glint, [{ translate: "-120% 0" }, { translate: "520% 0" }], k * 0.7, 4.2, { ease: "inOut" }));
  loop(cmt, [{ translate: "0 0" }, { translate: "0 -8px" }], 0, 2.4, { direction: "alternate" });
  dots.forEach((d, k) => loop(d, [{ opacity: 0.25 }, { opacity: 1 }], k * 0.2, 0.6, { direction: "alternate" }));

  // badge text follows the show (pure function of time)
  const phaseOf = (t) => {
    for (let i = 0; i < NS; i++) {
      const b = T(`sec-${i}`);
      if (t >= b.start && t < b.end) return [`${tr("Reel")} ${pad2(i + 1)}/${pad2(NS)}`, B.sections[i].label];
    }
    if (rc && t >= rc.start && t < rc.end) return [tr("Recap"), tr("Before you go")];
    if (ou && t >= ou.start) return [tr("The End"), tr("Credits")];
    if (bd && t >= bd.start) return [tr("Program"), `${NS} ${tr("reels")}`];
    if (pr && t >= pr.start) return [tr("Projection"), tr("Loading")];
    if (ws && t >= ws.start) return [tr("Box office"), tr("Now open")];
    return [tr("Premiere"), tr("Tonight")];
  };
  hook((t) => {
    const [a, b] = phaseOf(t);
    if (badgeN.textContent !== a) badgeN.textContent = a;
    if (badgeL.textContent !== b) badgeL.textContent = b;
  });

  /* ---------- hidden states ---------- */
  [vBox, vProj, vBoard, leader, vRecap, vOut, ...secs.map((s) => s.sc)].forEach((v) => set(v, { opacity: 0, visibility: "hidden" }, 0));
  set(cone, { opacity: 0 }, 0);
  set(theEnd, { opacity: 0, visibility: "hidden" }, 0);
  set(flash, { opacity: 0 }, 0);
  set(fade, { opacity: 0 }, 0);
  set(blackout, { opacity: 0 }, 0);
  set(twCone, { opacity: 0 }, 0);
  set(twConeHost, { opacity: 0 }, 0);
  const showV = (v, t, d = 0.4, from = {}) => {
    set(v, { visibility: "visible" }, t);
    anim(v, [{ opacity: 0, ...from }, { opacity: 1, translate: "0 0", scale: 1 }], t, d, { fill: "forwards" });
  };
  const hideV = (v, t, d = 0.4, to = {}) => {
    anim(v, [{ opacity: 1 }, { opacity: 0, ...to }], t, d, { fill: "forwards", ease: "in" });
    set(v, { visibility: "hidden" }, t + d + 0.01);
  };
  const flashAt = (t, a = 0.85, d = 0.35) => anim(flash, [{ opacity: a }, { opacity: 0 }], t, d, { ease: "out", fill: "forwards" });

  /* ---------- curtains + sign: boot / intro ---------- */
  const OPEN = 158 / 962;
  set(curL, { scale: "1 1" }, 0);
  set(curR, { scale: "1 1" }, 0);
  set(sign, { opacity: 0, visibility: "hidden" }, 0);
  set(marquee, { opacity: 0 }, 0);
  set(badge, { opacity: 0 }, 0);
  if (boot || intro) {
    set(sign, { visibility: "visible" }, b0);
    anim(sign, [{ opacity: 0, scale: 0.6, translate: "0 60px" }, { opacity: 1, scale: 1, translate: "0 0" }], b0 + 0.05, 0.7, { ease: "spring", fill: "forwards" });
    anim(signChars, [{ opacity: 0, rotate: "x 90deg" }, { opacity: 1, rotate: "x 0deg" }], b0 + 0.25, 0.35, { stagger: 0.05, ease: "out" });
    signChars.forEach((c, k) => k % 2 === 0 && cue(b0 + 0.25 + k * 0.05, "tick", 0.35));
    anim([signTop, signTopic, signDate], [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], b0 + 0.8, 0.5, { stagger: 0.15 });
    cue(b0 + 0.05, "boom", 0.6);
    cue(b0 + 0.1, "rise", 0.5);
    flashAt(b0 + 0.05, 0.5);
  }
  const iS = intro ? intro.start : b0 + 2;
  hideV(sign, iS + 0.1, 0.6, { scale: 0.35, translate: "0 -330px" });
  anim(marquee, [{ opacity: 0, translate: "0 -40px" }, { opacity: 1, translate: "0 0" }], iS + 0.45, 0.6, { ease: "spring", fill: "forwards" });
  anim(badge, [{ opacity: 0, translate: "40px 0" }, { opacity: 1, translate: "0 0" }], iS + 0.6, 0.5, { fill: "forwards" });
  cue(iS + 0.2, "whoosh", 0.6);
  anim(cone, [{ opacity: 0 }, { opacity: 1 }], iS, 0.6, { fill: "forwards" });
  H_(0, () => host.place(0, 0.001, ...hostSpot(STAGE, 240), 240 / 140));
  H_(iS + 0.35, () => host.assemble(iS + 0.35));
  if (intro) {
    intro.lines.forEach((l, k) => {
      if (k === 0) H_(l.start, () => host.hop(l.start));
      if (k === 1) {
        const tt = l.tokens[Math.floor(l.tokens.length * 0.4)].s;
        H_(tt, () => host.morph(tt, "star"));
        H_(l.end, () => host.morph(l.end - 0.1, "film"));
      }
      if (k === 2) {
        H_(l.start - 0.2, () => host.morph(l.start - 0.2, "owl"));
        const tw = l.tokens.find((x) => /twist/i.test(x.w));
        H_((tw || l).s ?? l.start, () => host.react((tw ? tw.s : l.start + 0.6), "wow"));
      }
    });
  }

  /* ---------- box office (workspace) ---------- */
  const s0 = ws ? ws.start : iS + 8;
  anim(cone, [{ opacity: 1 }, { opacity: 0 }], s0, 0.6, { fill: "forwards" });
  anim(curL, [{ scale: "1 1" }, { scale: `${OPEN} 1` }], s0 + 0.2, 1.4, { ease: "inOut", fill: "forwards" });
  anim(curR, [{ scale: "1 1" }, { scale: `${OPEN} 1` }], s0 + 0.2, 1.4, { ease: "inOut", fill: "forwards" });
  cue(s0 + 0.2, "whoosh", 1);
  cue(s0 + 0.5, "rise", 0.6);
  H_(s0 + 0.25, () => host.place(s0 + 0.25, 1.1, ...hostSpot(null), 1, "inOut"));
  H_(s0 + 1.4, () => host.hop(s0 + 1.4));
  showV(vBox, s0 + 0.4, 0.5);
  anim(boWords, [{ opacity: 0, translate: "0 40px", scale: 1.3 }, { opacity: 1, translate: "0 0", scale: 1 }], s0 + 0.8, 0.5, { stagger: 0.08, ease: "spring" });
  anim(input, [{ opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1 }], s0 + 1.0, 0.6, { ease: "spring" });
  posterEls.forEach((f, k) => {
    anim(f.el, [{ opacity: 0, translate: "0 80px", rotate: `${(k % 2 ? 1 : -1) * 6}deg` }, { opacity: 1, translate: "0 0", rotate: `${(k % 2 ? 1 : -1) * 1.2}deg` }], s0 + 1.2 + k * 0.12, 0.6, { ease: "spring" });
    if (f.img) K.kenBurns(f.img, s0, (pr ? pr.start : s0 + 8) - s0 + 1);
  });
  const typing = ws && ws.typing && ws.typing.length ? ws.typing : [s0 + 2.5];
  const tStart = typing[0];
  const tEnd = typing[typing.length - 1];
  set(inPh, { opacity: 1 }, 0);
  set(inPh, { opacity: 0 }, tStart);
  typing.forEach((tt) => cue(tt, "key", 0.8));
  hook((t) => {
    let k = 0;
    while (k < typing.length && typing[k] <= t) k++;
    const s = B.prompt.slice(0, k);
    if (inTyped.textContent !== s) inTyped.textContent = s;
    inCaret.style.opacity = t < tStart - 0.4 ? 0 : t <= tEnd + 0.5 || Math.floor(t * 2.2) % 2 === 0 ? 1 : 0;
  });
  H_(tStart - 0.3, () => host.morph(tStart - 0.3, "search"));
  cur.to(0, 0.01, 1700, 1180);
  cur.show(tStart - 1.2);
  cur.to(tStart - 1.2, 0.8, inputRect.x + 300, inputRect.y + 70);
  const press = tEnd + 0.45;
  cur.to(press - 0.75, 0.6, btnRect.x + btnRect.w * 0.55, btnRect.y + btnRect.h * 0.55).click(press);
  anim(goBtn, [{ scale: 1 }, { scale: 0.92 }, { scale: 1.06 }, { scale: 1 }], press - 0.05, 0.4, { ease: "inOut" });
  cue(press + 0.05, "chime", 0.5);
  H_(press + 0.1, () => host.react(press + 0.1, "yay"));

  /* ---------- projection room (prep) ---------- */
  const p0 = pr ? pr.start : press + 1;
  const p1 = pr ? pr.end : p0 + 8;
  hideV(vBox, p0, 0.4, { scale: 1.08 });
  showV(vProj, p0 + 0.3, 0.4);
  flashAt(p0 + 0.3, 0.35);
  cue(p0 + 0.2, "whoosh", 0.7);
  const work0 = p0 + 0.8;
  const work1 = p1 - 1.2;
  const per = (work1 - work0) / steps.length;
  anim(steps.map((s) => s.el), [{ opacity: 0, translate: "-40px 0" }, { opacity: 1, translate: "0 0" }], p0 + 0.4, 0.5, { stagger: 0.08 });
  steps.forEach((st, i) => {
    const a = work0 + i * per;
    const b = a + per;
    set(st.spin, { opacity: 0 }, 0);
    set(st.done, { opacity: 0 }, 0);
    anim(st.sbg, [{ opacity: 0 }, { opacity: 1 }], a, 0.3);
    set(st.spin, { opacity: 1 }, a);
    loop(st.spin, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 0.8, { ease: "linear" });
    set(st.spin, { visibility: "hidden" }, b);
    anim(st.done, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], b, 0.35, { ease: "spring" });
    anim(st.sbg, [{ opacity: 1 }, { opacity: 0 }], b + 0.3, 0.4);
    cue(b, "tick", 0.7);
    H_(a + 0.05, () => host.morph(a + 0.05, st.shape));
    hook((t) => {
      const s = t < a ? "–" : `${Math.round(easeOut(prog(t, a, b)) * st.n)}/${st.n}`;
      if (st.ct.textContent !== s) st.ct.textContent = s;
    });
  });
  H_(work1 + 0.35, () => host.morph(work1 + 0.35, "check"));
  H_(p1 - 0.3, () => host.morph(p1 - 0.3, "owl"));
  const parc = K.$(".arc", pjReel);
  anim(parc, [{ strokeDashoffset: RC }, { strokeDashoffset: 0 }], work0, work1 - work0 + 0.4, { ease: "inOut" });
  hook((t) => {
    const q = easeInOut(prog(t, work0, work1 + 0.4));
    const s = Math.round(q * 100) + "%";
    if (pjPct.textContent !== s) pjPct.textContent = s;
    const l = q >= 1 ? tr("Ready") : t < work0 ? tr("Preparing") : steps[Math.min(steps.length - 1, Math.floor(prog(t, work0, work1) * steps.length))].b;
    if (pjLab.textContent !== l) pjLab.textContent = l;
  });
  cue(work1 + 0.45, "chime", 0.8);
  anim(feed, [{ translate: "1600px 0" }, { translate: `${-Math.max(0, feed.scrollWidth - 400)}px 0` }], p0 + 0.6, p1 - p0, { ease: "linear" });

  /* ---------- program (board) + section reels ---------- */
  const bb = bd ? bd.start : p1;
  hideV(vProj, bb, 0.4, { scale: 0.94 });
  // the board is shown between reels; its opacity animations are created in time order
  const boardOn = [[bb + 0.3, secs.length ? secs[0].S + 1.25 : rc.start]];
  secs.forEach((sc, i) => boardOn.push([sc.E - 0.55, i + 1 < secs.length ? secs[i + 1].S + 1.25 : (rc ? rc.start : sc.E + 1)]));
  boardOn.forEach(([a, b], k) => {
    showV(vBoard, a, 0.4, k ? { scale: 0.94 } : { translate: "0 40px" });
    hideV(vBoard, b, 0.3, { scale: 1.06 });
  });
  anim(bKick, [{ opacity: 0 }, { opacity: 1 }], bb + 0.4, 0.4);
  anim(bTitle, [{ opacity: 0, scale: 1.4, filter: "blur(10px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], bb + 0.5, 0.5, { ease: "out" });
  cue(bb + 0.5, "boom", 0.5);
  tickets.forEach((tk, i) => {
    const a = bb + 0.7 + i * 0.12;
    anim(tk.el, [{ opacity: 0, translate: "0 120px", rotate: `${(i % 2 ? 1 : -1) * 14}deg` }, { opacity: 1, translate: "0 0", rotate: `${((i % 3) - 1) * 0.8}deg` }], a, 0.6, { ease: "spring" });
    cue(a + 0.1, "pop", 0.35);
    set(tk.seen, { opacity: 0, scale: 0.3 }, 0);
  });
  // ticket states in time order: named on the board line, torn when opened, checked when seen
  const L1 = bd && bd.lines[0];
  const ticketEvents = tickets.map(() => []);
  (L1 && L1.marks ? L1.marks : []).forEach((mk) => {
    const ci = B.sections.findIndex((s) => s.id === mk.key);
    if (ci < 0) return;
    const t = (L1.tokens[mk.at] || L1.tokens[0]).s;
    ticketEvents[ci].push(["mark", t]);
    const r = tkRects[ci];
    cur.to(t - 0.5, 0.45, r.x + r.w * 0.45, r.y + r.h * 0.6);
  });
  secs.forEach((sc, i) => ticketEvents[i].push(["open", sc.S], ["seen", sc.E - 0.4]));
  ticketEvents.forEach((evs, i) => {
    const tk = tickets[i];
    evs.sort((a, b) => a[1] - b[1]).forEach(([kind, t]) => {
      if (kind === "mark") {
        anim(tk.glow, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], t - 0.05, 1.1, { ease: "inOut" });
        anim(tk.el, [{ translate: "0 0", scale: 1 }, { translate: "0 -16px", scale: 1.05 }, { translate: "0 0", scale: 1 }], t - 0.05, 0.7, { ease: "inOut" });
        cue(t, "tick", 0.5);
      } else if (kind === "open") {
        anim(tk.glow, [{ opacity: 0 }, { opacity: 1 }], t + 0.55, 0.25);
        anim(tk.el, [{ translate: "0 0", scale: 1 }, { translate: "0 -14px", scale: 1.06 }], t + 0.55, 0.3);
        anim(tk.stub, [{ rotate: "0deg", translate: "0 0", opacity: 1 }, { rotate: "24deg", translate: "40px 150px", opacity: 0 }], t + 1.02, 0.55, { ease: "in" });
        cue(t + 1.02, "whoosh", 0.5);
      } else {
        anim(tk.glow, [{ opacity: 1 }, { opacity: 0 }], t, 0.2);
        anim(tk.el, [{ translate: "0 -14px", scale: 1.06, opacity: 1 }, { translate: "0 0", scale: 1, opacity: 0.6 }], t, 0.4);
        anim(tk.seen, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], t + 0.2, 0.4, { ease: "spring" });
        cue(t + 0.25, "tick", 0.5);
      }
    });
  });
  if (bd) {
    H_(bd.lines[0] ? bd.lines[0].start : bb + 1, () => host.morph(bd.lines[0] ? bd.lines[0].start : bb + 1, "film"));
    H_(bd.end - 0.8, () => host.morph(bd.end - 0.8, "owl"));
    const last = bd.lines[bd.lines.length - 1];
    if (last && bd.lines.length > 1) H_(last.start, () => host.react(last.start, "yay"));
  }
  // sub bar captions
  subLines.forEach((sl) => {
    const tIn = sl.line.start - 0.2;
    const tOut = sl.next ? sl.next.start - 0.42 : sl.blk.end - 0.35;
    set(sl.el, { opacity: 0, visibility: "hidden" }, 0);
    set(sl.el, { visibility: "visible" }, tIn);
    anim(sl.el, [{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], tIn, 0.3, { fill: "forwards" });
    anim(sl.el, [{ opacity: 1 }, { opacity: 0, translate: "0 -10px" }], tOut, 0.22, { fill: "forwards" });
    set(sl.el, { visibility: "hidden" }, tOut + 0.23);
    K.karaoke(sl.spans, sl.boxes, sl.mk, sl.line, { color: GOLD, dim: DIM, ink: INK });
  });

  secs.forEach((sc, i) => sc.play(i));

  /* ---------- recap ---------- */
  if (rc) {
    const r0 = rc.start;
    showV(vRecap, r0 + 0.25, 0.5, { scale: 0.92 });
    flashAt(r0 + 0.25, 0.4);
    cue(r0 + 0.2, "whoosh", 0.7);
    anim(rcPoster.el, [{ opacity: 0, translate: "-120px 0", rotate: "-6deg" }, { opacity: 1, translate: "0 0", rotate: "-1.5deg" }], r0 + 0.4, 0.8, { ease: "spring" });
    if (rcPoster.img) K.kenBurns(rcPoster.img, r0, rc.end - r0 + 1);
    loop(rcPoster.glint, [{ translate: "-120% 0" }, { translate: "520% 0" }], r0 + 1, 3.2);
    anim(rcPre, [{ opacity: 0, letterSpacing: "20px" }, { opacity: 1, letterSpacing: "6px" }], r0 + 0.5, 0.8);
    anim(rcTitle, [{ opacity: 0, scale: 1.3, filter: "blur(12px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], r0 + 0.7, 0.5);
    cue(r0 + 0.7, "boom", 0.6);
    anim(rcStars, [{ opacity: 0, clipPath: "inset(0 100% 0 0)" }, { opacity: 1, clipPath: "inset(0 0% 0 0)" }], r0 + 1.1, 0.8);
    anim(rcBill, [{ opacity: 0 }, { opacity: 1 }], r0 + 1.3, 0.6);
    tkRows.forEach((r, k) => {
      anim(r.r, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], Math.min(r.line.start - 0.3, r0 + 1.2 + k * 0.15), 0.5);
      K.karaoke(r.spans, r.boxes, r.mk, r.line, { color: GOLD, dim: DIM, ink: INK });
      H_(r.line.start, () => host.hop(r.line.start));
    });
    H_(r0 + 0.8, () => host.morph(r0 + 0.8, "check"));
    H_(rc.end - 0.8, () => host.morph(rc.end - 0.8, "owl"));
  }

  /* ---------- outro: end credits, the host takes a bow ---------- */
  if (ou) {
    const o0 = ou.start;
    if (rc) hideV(vRecap, o0, 0.4, { scale: 1.05 });
    showV(vOut, o0 + 0.3, 0.5);
    cue(o0 + 0.2, "whoosh", 0.8);
    anim(roll, [{ translate: "0 700px" }, { translate: `0 ${-roll.scrollHeight + 200}px` }], o0 + 0.3, total - o0, { ease: "linear" });
    anim(cmt, [{ opacity: 0, scale: 0.6, rotate: "-8deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], (qLine ? qLine.start : o0 + 1) - 0.4, 0.5, { ease: "spring" });
    if (qLine) {
      K.karaoke(cmtSpans, cmtBoxes, cmtMk, qLine, { color: "#c8102e", dim: "rgba(42,10,14,.72)", ink: "#2a0a0e" });
      H_(qLine.start + 0.3, () => host.react(qLine.start + 0.3, "hmm"));
      cue(qLine.start - 0.3, "pop", 0.6);
    }
    oCaps.forEach((c, k) => {
      const nx = oCaps[k + 1];
      set(c.el, { opacity: 0, visibility: "hidden" }, 0);
      set(c.el, { visibility: "visible" }, c.line.start - 0.2);
      anim(c.el, [{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], c.line.start - 0.2, 0.3, { fill: "forwards" });
      if (nx) {
        anim(c.el, [{ opacity: 1 }, { opacity: 0 }], nx.line.start - 0.42, 0.22, { fill: "forwards" });
        set(c.el, { visibility: "hidden" }, nx.line.start - 0.19);
      }
      K.karaoke(c.spans, c.boxes, c.mk, c.line, { color: GOLD, dim: DIM, ink: INK });
    });
    H_(o0 + 0.3, () => host.place(o0 + 0.3, 1.1, ...hostSpot(STAGE, 230), 230 / 140, "springSoft"));
    H_(o0 + 1.5, () => host.hop(o0 + 1.5));
    const lastL = ou.lines[ou.lines.length - 1];
    const si = lastL.tokens.findIndex((t) => /subscri|सब्सक्राइब/i.test(t.w));
    const subT = si >= 0 ? lastL.tokens[si].e : lastL.end - 0.5;
    set(subs, { opacity: 0 }, 0);
    anim(subs, [{ opacity: 0, scale: 0.5, translate: "0 40px" }, { opacity: 1, scale: 1, translate: "0 0" }], lastL.start - 0.3, 0.6, { ease: "spring", fill: "forwards" });
    cur.to(subT - 0.75, 0.65, subRect.cx + 30, subRect.cy + 8).click(subT + 0.1);
    anim(subOff, [{ opacity: 1 }, { opacity: 0 }], subT + 0.15, 0.2, { fill: "forwards" });
    anim(subOn, [{ opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1 }], subT + 0.3, 0.35, { ease: "spring" });
    K.burst(world, subRect.cx, subRect.cy, subT + 0.2, { n: 30, dist: 260, colors: [GOLD, "#fff3cf", "#e8233f", "#ffffff"] });
    cue(subT + 0.2, "chime", 0.9);
    H_(subT + 0.2, () => host.react(subT + 0.2, "love"));
    // the bow
    const box = K.$(".m-box", host.el);
    const bowT = subT + 1.0;
    H_(bowT, () => anim(box, [{ rotate: "0deg", translate: "0 0" }, { rotate: "22deg", translate: "10px 18px", offset: 0.45 }, { rotate: "22deg", translate: "10px 18px", offset: 0.65 }, { rotate: "0deg", translate: "0 0" }], bowT, 1.1, { ease: "inOut" }));
    cue(bowT + 0.5, "chime", 0.4);
    const cl = Math.max(bowT + 0.9, total - 3.4);
    // zones: the screen's text leaves before the curtains close over it (no half-covered words)
    anim(vOut, [{ opacity: 1 }, { opacity: 0 }], cl - 0.35, 0.35, { fill: "forwards" });
    anim(curL, [{ scale: `${OPEN} 1` }, { scale: "1 1" }], cl, 1.3, { ease: "inOut", fill: "forwards" });
    anim(curR, [{ scale: `${OPEN} 1` }, { scale: "1 1" }], cl, 1.3, { ease: "inOut", fill: "forwards" });
    cue(cl, "whoosh", 0.8);
    set(theEnd, { visibility: "visible" }, cl + 1.0);
    anim(theEnd, [{ opacity: 0, scale: 1.4, filter: "blur(10px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], cl + 1.0, 0.6, { fill: "forwards" });
    H_(cl + 0.1, () => host.place(cl + 0.1, 1.0, ...hostSpot({ x: 760, y: 480, w: 400, h: 320 }, 196), 1.4, "inOut"));
    H_(cl + 1.2, () => host.react(cl + 1.2, "yay"));
    anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.9, 0.9, { ease: "linear", fill: "forwards" });
  }

  runHQ();
  K.finalize();
  return;

  /* =====================================================================================
     section reels (long)
     ===================================================================================== */
  function buildSection(s, i) {
    const blk = T(`sec-${i}`);
    const sc = h("div", `pr-scene pr-sec k-${s.kind}`, screen);
    const lines = (s.lines || []).map((l) => ({ cue: l.cue, line: LINES[l.id], id: l.id })).filter((x) => x.line);
    const tLine = LINES[s.title.id];
    const isTwist = s.kind === "twist";
    const o = { s, i, blk, S: blk.start, E: blk.end, sc, lines, tLine };
    if (isTwist) return buildTwist(o);
    const left = h("div", "pr-left", sc);
    left.classList.add("lay-" + K.S.layout);
    const kick = h("div", "pr-kick", left, `<b>${esc(tr("Reel"))} ${pad2(i + 1)}</b><span>${esc(s.label)}</span>`);
    const title = h("div", "pr-title v-title", left);
    const tSpans = K.tokens(title, tLine);
    // case the whole title at once so joining words ("and", "of") stay small in the middle
    {
      const words = K.titleCase(tSpans.map((sp) => sp.firstChild.textContent).join(" ")).split(" ");
      if (words.length === tSpans.length) tSpans.forEach((sp, k) => (sp.firstChild.textContent = words[k]));
    }
    const tMark = h("div", "mark", title);
    const rule = h("div", "pr-rule", left);
    const zone = h("div", "pr-capzone", left);
    const prg = h("div", "pr-prog", sc);
    const prgFill = h("i", "", prg);
    const items = lines.map((x) => buildLineItem(zone, x));
    const Vw = h("div", "pr-viswrap", sc);
    const V = h("div", "pr-vis", Vw);
    const KIND = { story: vStory, profile: vProfile, people: vPeople, numbers: vNumbers, trends: vTrends, gallery: vGallery, drivers: vDrivers, watch: vWatch };
    const vis = (KIND[s.kind] || vFallback)(s, V, lines);
    linePhotos(V, lines, blk.end, blk.start);
    Object.assign(o, { left, kick, title, tSpans, tMark, rule, zone, items, V, Vw, vis, prgFill });
    o.measure = () => {
      // three arrangement families (K.S.layout), mirrored per video:
      // a = text column | big screen visual, b = title banner across + visual and captions side by side, c = wide text | smaller visual
      const L = K.S.layout;
      // "side" captions alternate the text column from reel to reel (zig-zag); otherwise the variant's mirror holds
      const M = K.S.mirror !== (K.S.captions === "side" && i % 2 === 1);
      const CW = 1490;
      const place = (x, w) => (M ? CW - x - w : x);
      let TW, tx, vs, vx, vy, zx, zw;
      if (L === "b") {
        title.style.width = CW + "px";
        title.style.left = "0px";
        K.fit(title, { maxW: CW, maxH: 140, max: 64 * K.S.titleScale, min: 30 });
        const tb = title.offsetTop + title.offsetHeight;
        rule.style.left = place(0, 120) + "px";
        rule.style.top = tb + 18 + "px";
        const top = tb + 44;
        vs = Math.min(0.82, (684 - top) / 684);
        const vw = 910 * vs;
        vx = place(CW - vw, vw);
        vy = top;
        zw = CW - vw - 50;
        zx = place(0, zw);
        TW = zw;
        zone.style.setProperty("--tw", TW + "px");
        zone.style.left = zx + "px";
        zone.style.width = TW + "px";
        zone.style.top = top + "px";
        zone.style.height = 684 - top + "px";
        kick.style.left = place(0, 0) === 0 ? "0px" : "auto";
        if (M) kick.style.right = "0px";
      } else {
        TW = L === "c" ? 700 : 540;
        vs = L === "c" ? 0.8 : 1;
        const vw = 910 * vs;
        tx = place(0, TW);
        vx = place(CW - vw, vw);
        vy = L === "c" ? ((684 - 684 * vs) * K.pick("pr-vy", [0, 0.5, 1, 0.5])) : 0;
        left.style.setProperty("--tw", TW + "px");
        [kick, title, rule, zone].forEach((e) => (e.style.left = tx + "px"));
        K.fit(title, { maxW: TW, maxH: L === "c" ? 200 : 236, max: (L === "c" ? 64 : 66) * K.S.titleScale, min: 32 });
        const tb = title.offsetTop + title.offsetHeight;
        rule.style.top = tb + 22 + "px";
        const zt = tb + 50;
        zone.style.top = zt + "px";
        zone.style.height = 684 - zt + "px";
      }
      Vw.style.left = 50 + vx + "px";
      Vw.style.top = 30 + vy + "px";
      Vw.style.scale = String(vs);
      o.tBoxes = K.wordBoxes(tSpans);
      const zh = parseFloat(zone.style.height);
      items.forEach((it) => {
        it.fit(zh, TW);
        // bottom-anchored captions for "bottom" variants (lower-third feel), top-anchored otherwise
        if (K.S.captions === "bottom" && it.cue !== "punch") it.el.style.top = Math.max(0, zh - it.el.offsetHeight - 10) + "px";
      });
      vis.measure && vis.measure();
      o.targets = {};
      Object.entries(vis.targets || {}).forEach(([k, el]) => (o.targets[k] = K.rectOf(el)));
      o.zoneRect = K.rectOf(zone);
      o.visRect = K.rectOf(Vw);
    };
    o.play = () => playSection(o);
    return o;
  }

  /** one narration line in the left column: caption, critic stamp (punch), UP NEXT (next) or WHY IT MATTERS (impact) */
  function buildLineItem(zone, x) {
    const c = x.cue || "";
    const it = { x, cue: c };
    if (c === "punch") {
      const el = h("div", "pr-stamp", zone);
      h("div", "pr-stamp-stars", el, "★★★★★");
      const q = h("div", "pr-stamp-q", el, `“${esc(lineText(x.line))}”`);
      h("div", "pr-stamp-by", el, `— ${esc(B.host)}, ${esc(B.channel)}`);
      it.el = el;
      it.fit = (zh, tw = 540) => K.fit(q, { maxW: tw - 92, maxH: Math.max(80, Math.min(zh - 120, 260)), max: 72, min: 30 });
      return it;
    }
    let el;
    let tx;
    if (c === "next") {
      el = h("div", "pr-next", zone);
      h("div", "pr-next-k", el, `${PLAY}${esc(tr("Up next"))}`);
      tx = h("div", "pr-next-t", el);
    } else if (c === "impact") {
      el = h("div", "pr-impact", zone);
      h("div", "pr-impact-k", el, `${icon("heart")}${esc(tr("Why it matters to you"))}`);
      tx = h("div", "pr-impact-t", el);
    } else {
      el = h("div", "pr-cap", zone);
      tx = el;
    }
    it.el = el;
    it.spans = K.tokens(tx, x.line);
    it.mk = h("div", "mark", tx);
    it.fit = (zh, tw = 540) => {
      if (c === "next") K.fit(tx, { maxW: tw - 48, maxH: Math.min(zh - 70, 200), max: 40, min: 20 });
      else if (c === "impact") K.fit(tx, { maxW: tw - 48, maxH: Math.min(zh - 80, 300), max: 38, min: 18 });
      else K.fit(tx, { maxW: tw, maxH: zh - 6, max: tw > 600 ? 58 : 50, min: 22 });
      it.boxes = K.wordBoxes(it.spans);
    };
    return it;
  }

  function playSection(o) {
    const { s, i, S, E: E1, sc, lines, tLine, items, vis } = o;
    const tk = tickets[i];
    const r = tkRects[i];
    // the cursor picks the ticket; the stub tears; the projector counts down
    cur.to(S + 0.05, 0.8, r.x + r.w * 0.42, r.y + r.h * 0.55).click(S + 0.95);
    const L0 = S + 1.25;
    set(leader, { visibility: "visible" }, L0);
    anim(leader, [{ opacity: 0 }, { opacity: 1 }], L0, 0.12, { fill: "forwards" });
    ["3", "2", "1"].forEach((n, k) => {
      const t = L0 + k * 0.33;
      set(leaderN, { opacity: 1 }, t);
      hook((tt) => {
        if (tt >= t && tt < t + 0.33 && leaderN.textContent !== n) leaderN.textContent = n;
      });
      cue(t, "tick", 0.6);
    });
    anim(leader, [{ opacity: 1 }, { opacity: 0 }], L0 + 1.0, 0.15, { fill: "forwards" });
    set(leader, { visibility: "hidden" }, L0 + 1.16);
    const c0 = S + 2.3;
    flashAt(c0 - 0.06, 0.55, 0.3);
    cue(c0, "boom", 0.55);
    const TRN = K.transition(i);
    const ENTER = enterKF(TRN, K.S.mirror ? -1 : 1);
    set(sc, { visibility: "visible" }, S + 1.2);
    anim(sc, [{ opacity: 0 }, { opacity: 1 }], c0 - 0.1, 0.2, { fill: "forwards" });
    anim(o.V, ENTER, c0, TRN === "whip" ? 0.4 : 0.7, { ease: K.ease(TRN === "zoom" || TRN === "drop" ? "pop" : "in") });
    anim(o.kick, [{ opacity: 0, translate: "-40px 0" }, { opacity: 1, translate: "0 0" }], c0 + 0.1, 0.45);
    anim(o.tSpans, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], c0 + 0.15, 0.45, { stagger: 0.035 });
    anim(o.rule, [{ scale: "0 1" }, { scale: "1 1" }], c0 + 0.5, 0.6);
    K.karaoke(o.tSpans, o.tBoxes, o.tMark, tLine, { color: GOLD, dim: "var(--dim-title)", ink: INK });
    anim(o.prgFill, [{ scale: "0 1" }, { scale: "1 1" }], tLine.start, Math.max(1, E1 - 1.2 - tLine.start), { ease: "linear" });
    cue(c0 + 0.1, "whoosh", 0.6);

    // narration items, one at a time
    items.forEach((it, k) => {
      const ls = it.x.line.start;
      const nx = items[k + 1];
      const tIn = it.cue === "punch" ? ls - 0.1 : ls - 0.2;
      const tOut = nx ? nx.x.line.start - 0.42 : E1 - 1.0;
      set(it.el, { opacity: 0, visibility: "hidden" }, 0);
      set(it.el, { visibility: "visible" }, tIn);
      if (it.cue === "punch") {
        anim(it.el, [{ opacity: 0, scale: 2.6, rotate: "-2deg", filter: "blur(10px)" }, { opacity: 1, scale: 1, rotate: "-2deg", filter: "blur(0px)" }], tIn, 0.32, { ease: "out", fill: "forwards" });
        cue(ls - 0.02, "boom", 0.8);
        anim(sc, [{ translate: "0 0" }, { translate: "10px -6px" }, { translate: "-8px 5px" }, { translate: "0 0" }], ls + 0.12, 0.25, { ease: "linear" });
        H_(ls, () => host.react(ls, punchKind(lineText(it.x.line))));
        K.burst(world, o.zoneRect.x + o.zoneRect.w / 2, o.zoneRect.y + 90, ls + 0.1, { n: 16, dist: 220, colors: [GOLD, "#fff3cf", "#e8233f"], sound: false });
      } else if (it.cue === "next") {
        anim(it.el, [{ opacity: 0, translate: "-120px 0", clipPath: "inset(0 100% 0 0)" }, { opacity: 1, translate: "0 0", clipPath: "inset(0 0% 0 0)" }], tIn, 0.5, { ease: "out", fill: "forwards" });
        cue(tIn, "whoosh", 0.5);
        H_(ls + 0.2, () => host.hop(ls + 0.2));
      } else if (it.cue === "impact") {
        anim(it.el, [{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }], tIn, 0.45, { ease: "spring", fill: "forwards" });
        cue(ls, "rise", 0.6);
        H_(ls + 0.2, () => host.react(ls + 0.2, "love"));
      } else {
        anim(it.el, [{ opacity: 0, translate: "0 26px" }, { opacity: 1, translate: "0 0" }], tIn, 0.32, { fill: "forwards" });
      }
      if (it.spans) K.karaoke(it.spans, it.boxes, it.mk, it.x.line, { color: GOLD, dim: DIM, ink: INK });
      anim(it.el, [{ opacity: 1 }, { opacity: 0 }], tOut, 0.2, { fill: "forwards" });
      set(it.el, { visibility: "hidden" }, tOut + 0.21);
    });

    // cues: each cued thing reacts when its line starts (and the cursor points at it)
    const cueTimes = {};
    lines.forEach((x) => {
      if (x.cue && cueTimes[x.cue] === undefined) cueTimes[x.cue] = x.line.start;
    });
    const fb = c0 + 0.9;
    let lastKey = null;
    lines.forEach((x) => {
      const rr = x.cue && o.targets[x.cue];
      if (rr && x.cue !== lastKey) cur.to(x.line.start - 0.5, 0.6, rr.x + rr.w * 0.85, rr.y + Math.min(rr.h * 0.5, 80));
      lastKey = x.cue;
    });
    vis.play && vis.play({ S, E: E1, c0, cueTimes, at: (k) => cueTimes[k] ?? fb, lines, vc: { x: o.visRect.cx, y: o.visRect.cy } });

    // host: becomes the section's shape and reacts
    H_(tLine.start - 0.1, () => host.morph(tLine.start - 0.1, K.KIND_SHAPE[s.kind] || "film"));
    H_(c0 + 0.3, () => host.react(c0 + 0.3, K.KIND_REACT[s.kind] || "wow"));
    H_(E1 - 1.5, () => host.morph(E1 - 1.5, "owl"));
    // exit
    anim(sc, [{ opacity: 1, scale: 1, filter: "blur(0px)" }, { opacity: 0, scale: 0.94, filter: "blur(8px)" }], E1 - 0.75, 0.35, { ease: "in", fill: "forwards" });
    set(sc, { visibility: "hidden" }, E1 - 0.39);
    cue(E1 - 0.75, "whoosh", 0.5);
  }

  /* ---------- per-kind visuals on the big screen (V = 910 × 684) ---------- */
  function vStory(s, V) {
    const v = s.visual;
    const slot = pick("story", "topic", "gallery-0");
    const capH = 128;
    const covH = 104;
    const picH = 684 - capH - covH - 36;
    const fr = slot ? frame(V, slot, 910, picH, { credit: true }) : null;
    if (fr) ((fr.el.style.left = (910 - fr.w) / 2 + "px"), (fr.el.style.top = (picH - fr.h) / 2 + "px"));
    const lead = h("div", "pr-lead", V);
    lead.style.top = (fr ? picH + 18 : 0) + "px";
    lead.style.height = (fr ? capH : picH + capH + 18) + "px";
    const src = h("div", "src", lead);
    K.mono(v.lead.source, src);
    h("div", "", src, `<span>${esc(v.lead.ago)}</span>`);
    const lt = h("div", "pr-lead-t", lead, esc(v.lead.title));
    const rels = !fr ? (v.related || []).slice(0, 3).map((r) => h("div", "pr-rel", lead, `${esc(r.title)}${r.source ? ` <span style="color:var(--muted)">· ${esc(r.source)}</span>` : ""}`)) : [];
    const cov = h("div", "pr-cov", V);
    cov.style.top = 684 - covH + "px";
    const cn = h("div", "pr-cov-n", cov, "0");
    h("div", "pr-cov-l", cov, esc(tr("Outlets on it")));
    const av = h("div", "avs", cov);
    const avEls = [v.lead.source, ...(v.related || []).map((r) => r.source)].slice(0, 5).map((x) => K.mono(x, av, "mono round"));
    const dotsW = h("div", "pr-cov-dots", cov);
    h("div", "base", dotsW);
    const pts = (v.timeline || []).slice(0, 14).map((p) => {
      const e = h("div", "pt", dotsW);
      e.style.left = `${(1 - p) * 100}%`;
      return e;
    });
    const why = v.category ? h("div", "pr-why", cov, `${icon(K.CAT_ICON[v.categoryKey || v.category] || "news")}${esc(v.category)}`) : null;
    return {
      targets: { lead: fr ? fr.el : lead, coverage: cov, ...(why ? { why } : {}) },
      measure() {
        if (fr) K.fit(lt, { maxW: 866, maxH: capH - 64, max: 26, min: 16 });
        else K.fit(lead, { maxW: 910, maxH: picH + capH + 18, max: 34, min: 14 });
      },
      play({ c0, at, E: E1 }) {
        if (fr) {
          anim(fr.el, [{ scale: 1.12, opacity: 0.4 }, { scale: 1, opacity: 1 }], c0, 0.7);
          K.kenBurns(fr.img, c0, E1 - c0);
          loop(fr.glint, [{ translate: "-120% 0" }, { translate: "520% 0" }], c0 + 0.5, 3.4);
        }
        const tl = at("lead");
        anim(lead, [{ opacity: 0.35, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], tl - 0.1, 0.5, { ease: "spring" });
        if (fr) anim(fr.el, [{ scale: 1 }, { scale: 1.03 }, { scale: 1 }], tl, 0.6, { ease: "inOut" });
        anim(rels, [{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], tl + 0.3, 0.4, { stagger: 0.15 });
        cue(tl, "click", 0.5);
        const tc = at("coverage");
        const n = v.outlets || avEls.length;
        anim(cov, [{ opacity: 0.35 }, { opacity: 1 }], tc - 0.1, 0.3);
        hook((t) => {
          const x = String(Math.round(easeOut(prog(t, tc, tc + 1.1)) * n));
          if (cn.textContent !== x) cn.textContent = x;
        });
        anim(avEls, [{ opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1 }], tc + 0.1, 0.35, { stagger: 0.08, ease: "spring" });
        anim(pts, [{ opacity: 0, scale: 0 }, { opacity: 1, scale: 1 }], tc + 0.2, 0.3, { stagger: 0.06, ease: "spring" });
        cue(tc, "rise", 0.5);
        if (why) {
          const tw = at("why");
          anim(why, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], tw, 0.4, { ease: "spring" });
          cue(tw, "pop", 0.5);
        }
      },
    };
  }

  function vProfile(s, V) {
    const v = s.visual;
    const slot = pick(v.image, "portrait", "topic", "logo", "story");
    const pf = frame(V, slot, 400, 684, { credit: true, label: B.topic });
    pf.el.style.left = "0px";
    pf.el.style.top = (684 - pf.h) / 2 + "px";
    const fx = pf.w + 40;
    const facts = h("div", "pr-facts", V);
    facts.style.left = fx + "px";
    facts.style.width = 910 - fx + "px";
    const desc = v.description ? h("div", "pr-desc", facts, esc(v.description)) : null;
    const rowsF = (v.facts || []).slice(0, 7).map((f) => {
      const r = h("div", "pr-fact", facts);
      const bar = h("i", "bar", r);
      h("span", "fl", r, esc(tr(f.label)));
      h("b", "fv", r, esc(f.value));
      return { r, bar };
    });
    const tg = {};
    rowsF.forEach((r, k) => (tg[`fact-${k}`] = r.r));
    return {
      targets: tg,
      measure() {
        if (desc) K.clampLines(desc, 2);
        const z = K.fitBox(facts, 684, 0.6);
        facts.style.top = Math.max(0, (684 - facts.scrollHeight * z) / 2 / z) + "px";
      },
      play({ c0, at, E: E1 }) {
        anim(pf.el, [{ opacity: 0, rotate: "-8deg", translate: "-60px 0" }, { opacity: 1, rotate: "-1.5deg", translate: "0 0" }], c0, 0.7, { ease: "spring" });
        if (pf.img) K.kenBurns(pf.img, c0, E1 - c0);
        loop(pf.glint, [{ translate: "-120% 0" }, { translate: "520% 0" }], c0 + 0.6, 3);
        if (desc) anim(desc, [{ opacity: 0 }, { opacity: 1 }], c0 + 0.4, 0.5);
        rowsF.forEach((r, k) => {
          const t = at(`fact-${k}`);
          set(r.bar, { scale: "1 0" }, 0);
          anim(r.r, [{ opacity: 0.38, translate: "30px 0" }, { opacity: 0.38, translate: "30px 0" }], 0, 0.01, { fill: "both" });
          anim(r.r, [{ opacity: 0.38, translate: "30px 0" }, { opacity: 1, translate: "0 0" }], t - 0.1, 0.45, { ease: "spring" });
          anim(r.bar, [{ scale: "1 0" }, { scale: "1 1" }], t, 0.35);
          anim(r.r, [{ backgroundColor: "rgba(245,201,106,0.2)" }, { backgroundColor: "rgba(245,201,106,0.05)" }], t, 1.4);
          cue(t, "tick", 0.5);
        });
      },
    };
  }

  function vPeople(s, V) {
    const ppl = (s.visual.people || []).slice(0, 6);
    const cued = new Set(s.lines.map((l) => (/^person-(\d+)$/.exec(l.cue || "") || [])[1]).filter((x) => x !== undefined).map(Number));
    const groups = [];
    ppl.forEach((p, k) => {
      const g = groups[groups.length - 1];
      if (!g || cued.has(k) || g.members.length >= 2) groups.push({ key: `person-${k}`, members: [k] });
      else g.members.push(k);
    });
    h("div", "pr-carpet", V);
    const ropes = [0, 1].map((k) => {
      const rp = h("div", "pr-rope", V);
      rp.style.left = (k ? 640 : -10) + "px";
      rp.innerHTML = `<svg viewBox="0 0 280 140"><path d="M20 30 Q140 ${k ? 90 : 90} 260 30" fill="none" stroke="#b0142c" stroke-width="9" stroke-linecap="round"/>
        <rect x="12" y="20" width="16" height="120" rx="6" fill="#d9a441"/><rect x="252" y="20" width="16" height="120" rx="6" fill="#d9a441"/><circle cx="20" cy="18" r="13" fill="#f5c96a"/><circle cx="260" cy="18" r="13" fill="#f5c96a"/></svg>`;
      return rp;
    });
    const stars = groups.map((g) => {
      const st = h("div", "pr-star", V);
      const H0 = g.members.length > 1 ? 350 : 384;
      const ws = g.members.map((k) => H0 * clamp(has(ppl[k].slot) ? K.imageAR(ppl[k].slot) : 0.75, 0.55, 1.5));
      const gap = 44;
      let sc = Math.min(1, 860 / (ws.reduce((a, b) => a + b, 0) + gap * (ws.length - 1)));
      let x = (910 - (ws.reduce((a, b) => a + b, 0) * sc + gap * (ws.length - 1))) / 2;
      const parts = g.members.map((k, j) => {
        const p = ppl[k];
        const f = frame(st, p.slot, ws[j] * sc, H0 * sc, { label: p.name, credit: true });
        f.el.style.left = x + (ws[j] * sc - f.w) / 2 + "px";
        f.el.style.top = 14 + (H0 * sc - f.h) + "px";
        const plate = h("div", "pr-plateN", st, `<b>${esc(p.name)}</b><span>${esc(p.role || "")}</span>`);
        const pw = g.members.length > 1 ? ws[j] * sc + gap - 8 : Math.max(ws[j] * sc + 60, 460);
        plate.style.width = pw + "px";
        plate.style.left = x + (ws[j] * sc) / 2 - pw / 2 + "px";
        plate.style.top = 14 + H0 * sc + 16 + "px";
        x += ws[j] * sc + gap;
        return { f, plate, pw };
      });
      return { g, st, parts };
    });
    // lineup of everyone who walked the carpet
    const lu = h("div", "pr-lineup", V);
    const tws = ppl.map((p) => 150 * clamp(has(p.slot) ? K.imageAR(p.slot) : 0.75, 0.55, 1.5));
    const tsc = Math.min(1, (910 - 18 * (ppl.length - 1)) / tws.reduce((a, b) => a + b, 1));
    let tx = (910 - (tws.reduce((a, b) => a + b, 0) * tsc + 18 * (ppl.length - 1))) / 2;
    const thumbs = ppl.map((p, k) => {
      const th = h("div", "pr-thumb", lu);
      th.style.left = tx + "px";
      th.style.width = tws[k] * tsc + "px";
      th.style.height = 150 * tsc + "px";
      th.style.top = (150 - 150 * tsc) / 2 + "px";
      tx += tws[k] * tsc + 18;
      const f = frame(th, p.slot, tws[k] * tsc, 150 * tsc, { label: p.name });
      f.el.style.left = "0px";
      f.el.style.top = "0px";
      return th;
    });
    const paps = Array.from({ length: 8 }, (_, k) => {
      const e = h("div", "pr-pap see-through qa-skip", V);
      const r = rand(K.hash("pap" + k));
      e.style.left = (k % 2 ? 640 + r() * 250 : 20 + r() * 250) + "px";
      e.style.top = 40 + r() * 420 + "px";
      return e;
    });
    const tg = {};
    stars.forEach((st) => st.g.members.forEach((k) => (tg[`person-${k}`] = st.parts[0].f.el)));
    return {
      targets: tg,
      measure() {
        stars.forEach((st) => st.parts.forEach((p) => K.fit(p.plate, { maxW: p.pw, maxH: 80, max: 28, min: 13 })));
      },
      play({ c0, at, E: E1, vc }) {
        anim(ropes, [{ opacity: 0, translate: "0 60px" }, { opacity: 1, translate: "0 0" }], c0 + 0.2, 0.5, { stagger: 0.1, ease: "spring" });
        let pi = 0;
        const times = stars.map((st) => at(st.g.key));
        stars.forEach((st, k) => {
          const t = times[k];
          const nxt = times[k + 1];
          set(st.st, { opacity: 0, visibility: "hidden" }, 0);
          set(st.st, { visibility: "visible" }, t - 0.15);
          anim(st.st, [{ opacity: 0, scale: 0.5, translate: "0 90px" }, { opacity: 1, scale: 1, translate: "0 0" }], t - 0.15, 0.55, { ease: "springSoft", fill: "forwards" });
          st.parts.forEach((p) => p.f.img && K.kenBurns(p.f.img, t - 0.2, (nxt ?? E1) - t + 0.4));
          anim(st.parts.map((p) => p.plate), [{ opacity: 0, translate: "0 24px", scale: 0.8 }, { opacity: 1, translate: "0 0", scale: 1 }], t + 0.2, 0.4, { ease: "spring", stagger: 0.12 });
          if (nxt !== undefined) {
            anim(st.st, [{ opacity: 1, translate: "0 0", scale: 1 }, { opacity: 0, translate: "-160px 0", scale: 0.8 }], nxt - 0.42, 0.25, { ease: "in", fill: "forwards" });
            set(st.st, { visibility: "hidden" }, nxt - 0.16);
          }
          // paparazzi
          for (let j = 0; j < 7; j++) {
            const e = paps[pi++ % paps.length];
            anim(e, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1.2, offset: 0.25 }, { opacity: 0, scale: 0.9 }], t + j * 0.11, 0.26, { ease: "out", fill: "forwards" });
            if (j % 2 === 0) cue(t + j * 0.11, "click", 0.4);
          }
          st.g.members.forEach((m) => anim(thumbs[m], [{ opacity: 0, translate: "0 60px", scale: 0.5 }, { opacity: 1, translate: "0 0", scale: 1 }], t + 0.5, 0.45, { ease: "spring" }));
          K.burst(world, vc.x, vc.y - 120, t + 0.05, { n: 14, dist: 260, colors: [GOLD, "#fff3cf", "#ffffff"], sound: false, kind: "dot" });
        });
      },
    };
  }

  function vNumbers(s, V) {
    const stats = (s.visual.stats || []).slice(0, 6);
    const n = Math.max(1, stats.length);
    const cols = n <= 2 ? n : n <= 4 ? 2 : 3;
    const rowsN = Math.ceil(n / cols);
    const bw = (910 - (cols - 1) * 26) / cols;
    const bh = Math.min(330, (684 - (rowsN - 1) * 26) / rowsN);
    const y0 = (684 - (rowsN * bh + (rowsN - 1) * 26)) / 2;
    const boards = stats.map((st, k) => {
      const el = h("div", "pr-board-n", V);
      el.style.cssText = `left:${(k % cols) * (bw + 26)}px;top:${y0 + Math.floor(k / cols) * (bh + 26)}px;width:${bw}px;height:${bh}px`;
      const ba = h("div", "pr-bulbs sm see-through qa-skip", el);
      const bb2 = h("div", "pr-bulbs sm b see-through qa-skip", el);
      const m = String(st.big).match(/^([^\d]*)([\d,]*\.?\d+)(.*)$/);
      // a word ("Bengaluru") stays whole on the board; only long text is split onto a second line
      const fitsWord = !m && String(st.big).length <= 10;
      const main = m ? m[1] + m[2] : fitsWord ? String(st.big) : String(st.big).slice(0, 8);
      const suf = m ? m[3].trim() : !fitsWord && String(st.big).length > 8 ? String(st.big).slice(8).trim() : "";
      const chars = main.split("");
      const fs = Math.min(bh * 0.36, (bw - 60) / chars.length / 0.74);
      const flaps = h("div", "pr-flaps", el);
      flaps.style.top = bh * 0.13 + "px";
      const tiles = chars.map((c) => {
        const t = h("div", "pr-flap" + (/\d/.test(c) ? " gold" : ""), flaps, "·");
        t.style.cssText = `width:${fs * 0.7}px;height:${fs * 1.18}px;font-size:${fs * 0.92}px`;
        return { t, c };
      });
      const sufEl = suf ? h("div", "pr-bn-suf", el, esc(suf)) : null;
      if (sufEl) sufEl.style.top = bh * 0.13 + fs * 1.18 + 12 + "px";
      const lab = h("div", "pr-bn-l", el, esc(tr(st.small)));
      lab.style.bottom = "22px";
      const tone = h("div", "pr-bn-tone " + (st.tone || "flat"), el, icon(st.tone === "up" ? "up" : st.tone === "down" ? "down" : "star"));
      return { el, ba, bb: bb2, tiles, sufEl, lab, tone, fs, st };
    });
    const tg = {};
    boards.forEach((b, k) => (tg[`stat-${k}`] = b.el));
    return {
      targets: tg,
      measure() {
        boards.forEach((b) => {
          K.fit(b.lab, { maxW: bw - 40, maxH: 48, max: 17, min: 11 });
          if (b.sufEl) K.fit(b.sufEl, { maxW: bw - 40, maxH: 40, max: 30, min: 14 });
          b.rc = K.rectOf(b.el);
        });
      },
      play({ c0, at }) {
        const DIG = "0123456789$%+★";
        boards.forEach((b, k) => {
          const t = at(`stat-${k}`);
          anim(b.el, [{ opacity: 0, rotate: "x 80deg" }, { opacity: 1, rotate: "x 0deg" }], c0 + k * 0.12, 0.6, { ease: "spring" });
          set([b.ba, b.bb], { opacity: 0.15 }, 0);
          loop(b.ba, [{ opacity: 1 }, { opacity: 0.12 }], t, 0.3, { direction: "alternate", ease: "steps(1)" });
          loop(b.bb, [{ opacity: 0.12 }, { opacity: 1 }], t, 0.3, { direction: "alternate", ease: "steps(1)" });
          if (b.sufEl) anim(b.sufEl, [{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], t + 0.7, 0.35);
          b.tiles.forEach((tl, j) => {
            const settle = t + 0.45 + j * 0.13;
            hook((tt) => {
              let ch = "·";
              if (tt >= settle) ch = tl.c;
              else if (tt >= t) ch = DIG[(K.hash(`${k}-${j}-${Math.floor(tt * 22)}`) >>> 3) % 10];
              if (tl.t.textContent !== ch) tl.t.textContent = ch;
            });
            anim(tl.t, [{ scale: "1 1" }, { scale: "1 0.1" }, { scale: "1 1" }], t, 0.09, { iterations: Math.max(1, Math.round((settle - t) / 0.09)), ease: "linear" });
            cue(settle, "tick", 0.35);
          });
          anim(b.el, [{ scale: 1 }, { scale: 1.05 }, { scale: 1 }], t + 0.45 + b.tiles.length * 0.13, 0.4, { ease: "inOut" });
          anim(b.tone, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], t + 0.5, 0.4, { ease: "spring" });
          cue(t, "rise", 0.45);
          const rr = b.rc;
          K.burst(world, rr.x + rr.w / 2, rr.y + rr.h * 0.4, t + 0.5 + b.tiles.length * 0.13, { n: 16, dist: 200, colors: [GOLD, "#fff3cf", "#ffffff"], sound: false });
          if (k === boards.length - 1) H_(t + 0.6, () => host.react(t + 0.6, "money"));
        });
      },
    };
  }

  function vTrends(s, V) {
    const v = s.visual;
    const pslot = pick("trends", "gallery-3", "topic");
    const pf = pslot ? frame(V, pslot, 320, 684, { credit: true }) : null;
    if (pf) ((pf.el.style.left = 910 - pf.w + "px"), (pf.el.style.top = (684 - pf.h) / 2 + "px"));
    const LW = pf ? 910 - pf.w - 34 : 910;
    const ch = h("div", "pr-charts", V);
    ch.style.width = LW + "px";
    h("div", "pr-ch-h", ch, `★ ${esc(tr("Top of the charts"))}`);
    const max = Math.max(1, ...(v.themes || []).map((t) => t.count));
    const rowsT = (v.themes || []).slice(0, 5).map((t, k) => {
      const r = h("div", "pr-row", ch);
      h("span", "rk", r, "#" + (k + 1));
      h("span", "tm", r, esc(t.term));
      const trk = h("div", "tr", r);
      const f = h("i", "", trk);
      f.style.width = (t.count / max) * 100 + "%";
      const ct = h("span", "ct", r, "0");
      return { r, f, ct, n: t.count };
    });
    const sr = h("div", "pr-srch", V);
    sr.style.width = LW + "px";
    sr.style.top = 46 + rowsT.length * 66 + 22 + "px";
    const sbox = h("div", "pr-sbox", sr, icon("search"));
    const sq = h("span", "", sbox);
    h("span", "caret", sbox);
    const q = (v.searches && v.searches[0]) || B.topic.toLowerCase();
    const sugg = (v.searches || []).slice(1, 4).map((x) => h("div", "pr-sugg", sr, `${icon("trend")}<span>${esc(x)}</span>`));
    return {
      targets: { bars: rowsT[0] ? rowsT[0].r : ch, "bar-0": rowsT[1] ? rowsT[1].r : ch, search: sbox },
      measure() {
        const room = 684 - parseFloat(sr.style.top) - 72;
        while (sugg.length && sugg.length * 56 > room) sugg.pop().remove();
      },
      play({ c0, at, E: E1 }) {
        if (pf) {
          anim(pf.el, [{ opacity: 0, translate: "80px 0", rotate: "6deg" }, { opacity: 1, translate: "0 0", rotate: "1.5deg" }], c0 + 0.2, 0.7, { ease: "spring" });
          if (pf.img) K.kenBurns(pf.img, c0, E1 - c0);
          loop(pf.glint, [{ translate: "-120% 0" }, { translate: "520% 0" }], c0 + 0.6, 3.6);
        }
        anim(rowsT.map((r) => r.r), [{ opacity: 0, translate: "-40px 0" }, { opacity: 1, translate: "0 0" }], c0 + 0.2, 0.4, { stagger: 0.08 });
        const tb = at("bars");
        rowsT.forEach((r, k) => {
          anim(r.f, [{ scale: "0 1" }, { scale: "1 1" }], tb + k * 0.15, 0.8);
          hook((t) => {
            const x = String(Math.round(easeOut(prog(t, tb + k * 0.15, tb + k * 0.15 + 0.8)) * r.n));
            if (r.ct.textContent !== x) r.ct.textContent = x;
          });
        });
        cue(tb, "rise", 0.5);
        const t0b = at("bar-0");
        rowsT.slice(0, 3).forEach((r, k) => anim(r.r, [{ backgroundColor: "rgba(245,201,106,0.06)" }, { backgroundColor: "rgba(245,201,106,0.3)" }, { backgroundColor: "rgba(245,201,106,0.06)" }], t0b + k * 0.25, 0.9));
        cue(t0b, "tick", 0.5);
        const ts = at("search");
        anim(sr, [{ opacity: 0.3 }, { opacity: 1 }], ts - 0.2, 0.3);
        hook((t) => {
          const x = q.slice(0, Math.floor(clamp((t - ts) / 0.06, 0, q.length)));
          if (sq.textContent !== x) sq.textContent = x;
        });
        for (let k = 0; k < q.length; k += 2) cue(ts + k * 0.06, "key", 0.4);
        anim(sugg, [{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], ts + q.length * 0.06 + 0.1, 0.35, { stagger: 0.12 });
      },
    };
  }

  function vGallery(s, V) {
    const items = (s.visual.items || []).slice(0, 6);
    const used = new Set(items.map((it) => it.slot));
    const extras = (B.gallery || []).filter((g) => has(g) && !used.has(g));
    const pool = extras.length ? extras : ALL_PICS.filter((p) => !used.has(p));
    const seq = [];
    let e = 0;
    const nextExtra = () => (pool.length ? { slot: pool[e++ % pool.length] } : { slot: null });
    seq.push(nextExtra());
    items.forEach((it, k) => (seq.push({ slot: it.slot, item: k, title: it.title }), seq.push(nextExtra())));
    for (let k = 0; k < 4; k++) seq.push(nextExtra());
    const win = h("div", "pr-strip-win", V);
    const strip = h("div", "pr-strip", win);
    let x = 30;
    const frames = seq.map((q) => {
      const ar = has(q.slot) ? clamp(K.imageAR(q.slot), 0.55, 1.7) : 1.2;
      const w = 328 * ar;
      const wrap = h("div", "pr-sf", strip);
      wrap.style.left = x + "px";
      wrap.style.width = w + "px";
      const f = frame(wrap, q.slot, w, 328, { label: q.title || B.topic, credit: q.item !== undefined });
      f.el.style.left = (w - f.w) / 2 + "px";
      f.el.style.top = (328 - f.h) / 2 + "px";
      const fr2 = { ...q, wrap, f, x, w };
      x += w + 30;
      return fr2;
    });
    strip.style.width = x + 400 + "px";
    const intro0 = h("div", "pr-hl", V, `<div class="pr-hl-n">★ ${esc(tr("Rapid fire"))}</div><div class="pr-hl-t">${items.length} ${esc(tr("headlines, one after another"))}</div>`);
    const cards = items.map((it, k) => {
      const c = h("div", "pr-hl", V);
      h("div", "pr-hl-n", c, `#${k + 1} · ${esc(tr("Rapid fire"))}`);
      const t = h("div", "pr-hl-t", c, esc(it.title));
      h("div", "pr-hl-s", c, `${esc(it.ago)}`);
      return { c, t };
    });
    return {
      targets: {},
      measure() {
        cards.forEach((c) => K.fit(c.t, { maxW: 858, maxH: 130, max: 36, min: 18 }));
      },
      play({ c0, at, E: E1 }) {
        const speed = 26;
        const keys = items.map((it, k) => {
          const f = frames.find((q) => q.item === k);
          return { t: at(`pic-${k}`), x: 455 - (f.x + f.w / 2), f };
        });
        const X0 = 700;
        hook((t) => {
          let xx = X0;
          let tt = c0 - 0.4;
          let v = null;
          for (const k of keys) {
            if (t < k.t) break;
            const from = xx - speed * (k.t - tt);
            if (t < k.t + 0.7) {
              v = lerp(from, k.x, easeInOut((t - k.t) / 0.7));
              break;
            }
            xx = k.x;
            tt = k.t + 0.7;
          }
          if (v === null) v = xx - speed * (t - tt);
          strip.style.translate = `${v.toFixed(1)}px 0`;
        });
        frames.forEach((f) => f.f.img && K.kenBurns(f.f.img, c0, E1 - c0));
        set(intro0, { opacity: 0 }, 0);
        anim(intro0, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], c0 + 0.3, 0.4, { fill: "forwards" });
        const tFirst = keys.length ? keys[0].t : E1;
        anim(intro0, [{ opacity: 1 }, { opacity: 0 }], tFirst - 0.42, 0.2, { fill: "forwards" });
        set(intro0, { visibility: "hidden" }, tFirst - 0.2);
        keys.forEach((k, j) => {
          const c = cards[j];
          const nx = keys[j + 1];
          set(c.c, { opacity: 0, visibility: "hidden" }, 0);
          set(c.c, { visibility: "visible" }, k.t - 0.1);
          anim(c.c, [{ opacity: 0, translate: "0 40px", scale: 0.95 }, { opacity: 1, translate: "0 0", scale: 1 }], k.t - 0.1, 0.4, { ease: "spring", fill: "forwards" });
          if (nx) {
            anim(c.c, [{ opacity: 1 }, { opacity: 0 }], nx.t - 0.42, 0.2, { fill: "forwards" });
            set(c.c, { visibility: "hidden" }, nx.t - 0.2);
          }
          anim(k.f.wrap, [{ scale: 1 }, { scale: 1.06 }], k.t + 0.5, 0.3);
          if (nx) anim(k.f.wrap, [{ scale: 1.06 }, { scale: 1 }], nx.t, 0.3);
          anim(k.f.f.el, [{ boxShadow: "0 0 0 2px #3a2a20" }, { boxShadow: "0 0 0 5px #f5c96a, 0 0 40px rgba(255,196,90,.6)" }], k.t + 0.5, 0.3);
          if (nx) anim(k.f.f.el, [{ boxShadow: "0 0 0 5px #f5c96a, 0 0 40px rgba(255,196,90,.6)" }, { boxShadow: "0 0 0 2px #3a2a20" }], nx.t, 0.3);
          cue(k.t, "whoosh", 0.5);
          cue(k.t + 0.7, "click", 0.5);
          flashAt(k.t + 0.65, 0.25, 0.25);
        });
      },
    };
  }

  function vDrivers(s, V) {
    const v = s.visual;
    const ds = (v.drivers || []).slice(0, 3);
    const hasMeter = s.lines.some((l) => l.cue === "meter");
    const PH = hasMeter ? 566 : 684;
    const n = Math.max(1, ds.length);
    const w = (910 - (n - 1) * 24) / n;
    const posts = ds.map((d, k) => {
      const p = h("div", "pr-post", V);
      p.style.cssText = `left:${k * (w + 24)}px;width:${w}px;height:${PH}px`;
      const slot = has(`driver-${k}`) ? `driver-${k}` : null;
      const f = frame(p, slot, w - 28, Math.min(PH * 0.46, 300), { label: d.source });
      f.el.style.left = (w - f.w) / 2 + "px";
      f.el.style.top = "14px";
      const y1 = 14 + f.h + 16;
      const tag = h("div", "pr-post-tag", p, esc(d.category));
      tag.style.top = y1 + "px";
      const tone = d.tone === "pressure" ? ["down", "down", "Pressure"] : d.tone === "support" ? ["up", "up", "Support"] : ["flat", "eye", "Watch"];
      const tp = h("div", `pr-post-tone ${tone[0]}`, p, `${icon(tone[1])}${esc(tr(tone[2]))}`);
      tp.style.top = y1 + "px";
      const tt = h("div", "pr-post-t", p, esc(d.title));
      tt.style.top = y1 + 46 + "px";
      h("div", "pr-post-s", p, `${esc(d.ago)}`);
      return { p, f, tp, tt, avail: PH - (y1 + 46) - 48 };
    });
    let meter = null;
    if (hasMeter) {
      const m = h("div", "pr-meter", V);
      m.style.top = 684 - 96 + "px";
      h("div", "pr-meter-l", m, esc(tr("Today's news leans")));
      h("div", "pr-meter-v", m, esc(tr(v.lean || "mixed")));
      h("div", "pr-meter-tr", m);
      const kn = h("div", "pr-meter-k", m);
      kn.style.left = `calc(22px + ${(clamp((v.net || 0) / 3, -1, 1) * 0.45 + 0.5) * 100}% * (866 / 910))`;
      meter = { m, kn };
    }
    const tg = {};
    posts.forEach((p, k) => (tg[`driver-${k}`] = p.p));
    if (meter) tg.meter = meter.m;
    return {
      targets: tg,
      measure() {
        posts.forEach((p) => K.fit(p.tt, { maxW: w - 32, maxH: p.avail, max: 25, min: 14 }));
      },
      play({ c0, at, E: E1 }) {
        posts.forEach((p, k) => {
          anim(p.p, [{ opacity: 0, translate: "0 80px", rotate: `${(k - 1) * 5}deg` }, { opacity: 1, translate: "0 0", rotate: "0deg" }], c0 + k * 0.12, 0.6, { ease: "spring" });
          if (p.f.img) K.kenBurns(p.f.img, c0, E1 - c0);
          const t = at(`driver-${k}`);
          anim(p.p, [{ scale: 1, translate: "0 0" }, { scale: 1.04, translate: "0 -10px" }], t - 0.1, 0.35, { ease: "spring" });
          anim(p.p, [{ boxShadow: "inset 0 0 0 2px rgba(245,201,106,.45), 0 18px 40px rgba(0,0,0,.6)" }, { boxShadow: "inset 0 0 0 4px #f5c96a, 0 0 50px rgba(255,196,90,.45)" }], t - 0.1, 0.3);
          const nx = [0, 1, 2].map((j) => at(`driver-${j}`)).filter((x) => x > t).sort((a, b) => a - b)[0] ?? at("meter");
          if (nx > t) {
            anim(p.p, [{ scale: 1.04, translate: "0 -10px" }, { scale: 1, translate: "0 0" }], nx - 0.2, 0.3);
            anim(p.p, [{ boxShadow: "inset 0 0 0 4px #f5c96a, 0 0 50px rgba(255,196,90,.45)" }, { boxShadow: "inset 0 0 0 2px rgba(245,201,106,.45), 0 18px 40px rgba(0,0,0,.6)" }], nx - 0.2, 0.3);
          }
          anim(p.tp, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], t + 0.5, 0.4, { ease: "spring" });
          cue(t + 0.5, "tick", 0.5);
        });
        if (meter) {
          const tm = at("meter");
          anim(meter.m, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], c0 + 0.5, 0.4);
          anim(meter.kn, [{ left: "50%", opacity: 0 }, { opacity: 1, offset: 0.2 }, { left: meter.kn.style.left, opacity: 1 }], tm, 1.1, { ease: "springSoft" });
          cue(tm, "rise", 0.5);
        }
      },
    };
  }

  function vWatch(s, V) {
    const v = s.visual;
    const its = (v.items || []).slice(0, 3);
    const pslot = pick("topic", "gallery-6", "story");
    const pf = pslot ? frame(V, pslot, 320, 684, { credit: true }) : null;
    if (pf) ((pf.el.style.left = 910 - pf.w + "px"), (pf.el.style.top = (684 - pf.h) / 2 + "px"));
    const CW = pf ? 910 - pf.w - 34 : 910;
    const n = Math.max(1, its.length);
    const ch = Math.min(230, (684 - (n - 1) * 18) / n);
    const y0 = (684 - (n * ch + (n - 1) * 18)) / 2;
    const cards = its.map((it, k) => {
      const c = h("div", "pr-soon", V);
      c.style.cssText = `top:${y0 + k * (ch + 18)}px;width:${CW}px;height:${ch}px`;
      h("div", "pr-soon-n", c, pad2(k + 1));
      const ck = h("div", "pr-soon-ck", c, icon("check"));
      h("div", "pr-soon-k", c, esc(tr("Coming soon")));
      const t = h("div", "pr-soon-t", c, esc(it.title));
      const b = h("div", "pr-soon-b", c, esc(it.body || ""));
      return { c, ck, t, b };
    });
    const tg = {};
    cards.forEach((c, k) => (tg[`watch-${k}`] = c.c));
    return {
      targets: tg,
      measure() {
        cards.forEach((c) => {
          K.fit(c.t, { maxW: CW - 122, maxH: Math.max(40, (ch - 70) * 0.5), max: 32, min: 16 });
          K.clampLines(c.b, ch > 180 ? 2 : 1);
        });
      },
      play({ c0, at, E: E1 }) {
        if (pf) {
          anim(pf.el, [{ opacity: 0, scale: 0.6, rotate: "8deg" }, { opacity: 1, scale: 1, rotate: "1.5deg" }], c0 + 0.2, 0.7, { ease: "spring" });
          if (pf.img) K.kenBurns(pf.img, c0, E1 - c0);
          loop(pf.glint, [{ translate: "-120% 0" }, { translate: "520% 0" }], c0 + 0.6, 3);
        }
        cards.forEach((c, k) => {
          anim(c.c, [{ opacity: 0, translate: "-60px 0" }, { opacity: 1, translate: "0 0" }], c0 + 0.2 + k * 0.12, 0.5, { ease: "spring" });
          const t = at(`watch-${k}`);
          set(c.ck, { opacity: 0 }, 0);
          anim(c.ck, [{ opacity: 0, scale: 0.3, rotate: "-40deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], t + 0.4, 0.4, { ease: "spring" });
          anim(c.c, [{ boxShadow: "inset 0 0 0 2px rgba(245,201,106,.4)" }, { boxShadow: "inset 0 0 0 4px #f5c96a, 0 0 40px rgba(255,196,90,.35)" }], t, 0.3);
          cue(t + 0.4, "tick", 0.6);
        });
      },
    };
  }

  function vFallback(s, V, lines) {
    const box = h("div", "pr-kit", V);
    box.style.cssText = "position:absolute;left:0;top:0;width:910px";
    let items = {};
    try {
      items = K.buildVisual(s, box, { chartW: 860, chartH: 200 });
    } catch (e) {
      items = {};
    }
    return {
      targets: Object.fromEntries(Object.entries(items).map(([k, it]) => [k, it.el])),
      measure() {
        for (const key of ["volume", "income", "range", "why", "compare"]) {
          if (box.scrollHeight <= 684) break;
          if (items[key]) (items[key].el.remove(), delete items[key]);
        }
        K.fitBox(box, 684, 0.6);
      },
      play({ c0, at }) {
        anim([...box.children], [{ opacity: 0, translate: "40px 0" }, { opacity: 1, translate: "0 0" }], c0 + 0.1, 0.5, { stagger: 0.1 });
        Object.entries(items).forEach(([k, it]) => {
          const t = at(k);
          K.reveal(s, k, it, t);
          const f = it.el.querySelector(":scope > .focus");
          if (f) anim(f, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], t - 0.1, 2.2);
        });
        void lines;
      },
    };
  }

  /* ---------- the twist: lights out, one spotlight, the reveal slams in ---------- */
  /** width of the twist's picture box on the screen: the larger part, leaving a ≥ 560 px text column */
  function pic0W(sw) {
    return Math.min(860, sw - 80 - 40 - 560);
  }
  function buildTwist(o) {
    const { s, sc, lines, tLine } = o;
    const v = s.visual || {};
    const tw = h("div", `pr-tw ${v.tone || "flat"}`, sc);
    const slot = pick(v.slot, "gallery-7", "story");
    // zones (fix plan step 3): the picture whole and undimmed on the left of the screen, the reveal (kicker, title,
    // big number, captions) in a column beside it, never over the picture
    const PWX = pic0W(SW);
    const RX = PWX + 80;
    const RW = SW - RX - 40;
    const pic = slot ? frame(tw, slot, PWX, 664, { cls: "pr-tw-pic", credit: false }) : null;
    if (pic) ((pic.el.style.left = 40 + (PWX - pic.w) / 2 + "px"), (pic.el.style.top = (744 - pic.h) / 2 + "px"));
    const col = (el) => ((el.style.left = (pic ? RX : 94) + "px"), (el.style.width = (pic ? RW : SW - 188) + "px"), el);
    const kick = col(h("div", "pr-tw-k", tw, `★ ${esc(tr(v.kicker || s.label || "Plot twist"))} ★`));
    const ttl = col(h("div", "pr-tw-ttl", tw));
    const tSpans = K.tokens(ttl, tLine);
    const tMark = h("div", "mark", ttl);
    const big = col(h("div", "pr-tw-big", tw, esc(v.big || "")));
    const small = col(h("div", "pr-tw-small", tw, esc(v.small || "")));
    const zone = col(h("div", "", tw));
    zone.style.position = "absolute";
    zone.style.top = "400px";
    zone.style.height = "320px";
    const ZW = pic ? RW : SW - 188;
    const items = lines.map((x) => {
      if (x.cue === "punch" || x.cue === "next") {
        const it = buildLineItem(zone, x);
        it.el.style.left = Math.max(0, (ZW - 540) / 2) + "px";
        return it;
      }
      const el = h("div", "pr-tw-cap", zone);
      el.style.left = "0px";
      el.style.width = ZW + "px";
      const it = { x, cue: x.cue, el, spans: K.tokens(el, x.line), mk: null };
      it.mk = h("div", "mark", el);
      it.fit = () => {
        K.fit(el, { maxW: ZW, maxH: 300, max: 44, min: 36 });
        it.boxes = K.wordBoxes(it.spans);
      };
      return it;
    });
    Object.assign(o, { tw, pic, kick, ttl, tSpans, tMark, big, small, zone, items });
    o.measure = () => {
      K.fit(ttl, { maxW: ZW, maxH: 420, max: 96, min: 40 });
      o.tBoxes = K.wordBoxes(tSpans);
      ttl.style.top = (744 - ttl.offsetHeight) / 2 - 40 + "px";
      K.fit(big, { maxW: ZW, maxH: 190, max: 170, min: 60 });
      items.forEach((it) => it.fit(300));
      o.targets = {};
    };
    o.play = () => playTwist(o);
    return o;
  }
  function playTwist(o) {
    const { i, S, E: E1, sc, lines, tLine, items, pic, big, small, kick, ttl, tSpans } = o;
    const r = tkRects[i];
    cur.to(S + 0.05, 0.8, r.x + r.w * 0.42, r.y + r.h * 0.55).click(S + 0.95);
    // lights cut to black
    const d0 = S + 1.3;
    anim(blackout, [{ opacity: 0 }, { opacity: 0.93 }], d0, 0.25, { ease: "in", fill: "forwards" });
    cue(d0, "boom", 0.4);
    set(sc, { visibility: "visible" }, d0 + 0.1);
    anim(sc, [{ opacity: 0 }, { opacity: 1 }], d0 + 0.1, 0.1, { fill: "forwards" });
    // the screen scene must sit above the blackout: lift the whole screen while the twist plays
    set(screen, { zIndex: "auto" }, 0);
    set(screen, { zIndex: 102 }, d0);
    set(screen, { zIndex: "auto" }, E1 - 0.2);
    anim(twCone, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }], d0 + 0.5, 0.6, { ease: "linear", fill: "forwards" });
    anim(twConeHost, [{ opacity: 0 }, { opacity: 1 }], d0 + 0.8, 0.4, { fill: "forwards" });
    cue(d0 + 0.5, "click", 0.7);
    // tease: the title in the spotlight
    const ts = tLine.start;
    anim(kick, [{ opacity: 0, letterSpacing: "30px" }, { opacity: 1, letterSpacing: "10px" }], d0 + 0.6, 0.8, { fill: "forwards" });
    anim(tSpans, [{ opacity: 0, filter: "blur(12px)" }, { opacity: 1, filter: "blur(0px)" }], ts - 0.1, 0.35, { stagger: 0.06 });
    K.karaoke(tSpans, o.tBoxes, o.tMark, tLine, { color: GOLD, dim: "rgba(255,240,220,.72)", ink: INK });
    loop(ttl, [{ opacity: 1 }, { opacity: 0.82 }, { opacity: 1 }], ts, 0.23, { ease: "steps(2)" });
    H_(ts, () => host.react(ts, "hmm"));
    // the reveal
    const twl = lines.find((x) => x.cue === "twist") || lines[0];
    const tr0 = twl ? twl.line.start : tLine.end + 1;
    anim(ttl, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.7 }], tr0 - 0.3, 0.2, { fill: "forwards" });
    set(ttl, { visibility: "hidden" }, tr0 - 0.08);
    set(big, { opacity: 0 }, 0);
    anim(big, [{ opacity: 0, scale: 3.2, filter: "blur(20px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], tr0 - 0.05, 0.3, { ease: "out", fill: "forwards" });
    anim(small, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], tr0 + 0.4, 0.4);
    if (/\d/.test(big.textContent)) K.countUp(big, big.textContent, tr0, 0.9);
    flashAt(tr0 - 0.02, 1, 0.5);
    cue(tr0 - 0.05, "boom", 1);
    anim(world, [{ translate: "0 0" }, { translate: "22px -14px" }, { translate: "-18px 12px" }, { translate: "12px 6px" }, { translate: "0 0" }], tr0 + 0.05, 0.4, { ease: "linear" });
    anim(blackout, [{ opacity: 0.93 }, { opacity: 0.72 }], tr0, 0.4, { fill: "forwards" });
    K.burst(world, 960, 330, tr0 + 0.05, { n: 40, dist: 520, size: 16, colors: [GOLD, "#fff3cf", "#e8233f", "#ffffff"], sound: false });
    K.burst(world, 960, 330, tr0 + 0.25, { n: 24, dist: 360, kind: "spark", colors: [GOLD, "#ffffff"], sound: false });
    H_(tr0 + 0.05, () => host.react(tr0 + 0.05, "wow", { hold: 1.8 }));
    H_(tr0 + 0.1, () => host.morph(tr0 + 0.1, "bolt"));
    if (pic) {
      set(pic.el, { opacity: 0 }, 0);
      anim(pic.el, [{ opacity: 0, scale: 1.3 }, { opacity: 1, scale: 1 }], tr0, 0.6, { fill: "forwards" });
      K.kenBurns(pic.img, tr0, E1 - tr0);
    }
    items.forEach((it, k) => {
      const ls = it.x.line.start;
      const nx = items[k + 1];
      const tIn = it.cue === "punch" ? ls - 0.1 : ls - 0.15;
      const tOut = nx ? nx.x.line.start - 0.42 : E1 - 1.0;
      set(it.el, { opacity: 0, visibility: "hidden" }, 0);
      set(it.el, { visibility: "visible" }, tIn);
      if (it.cue === "punch") {
        anim(it.el, [{ opacity: 0, scale: 2.6, rotate: "-2deg", filter: "blur(10px)" }, { opacity: 1, scale: 1, rotate: "-2deg", filter: "blur(0px)" }], tIn, 0.32, { fill: "forwards" });
        cue(ls, "boom", 0.7);
        H_(ls, () => host.react(ls, "fire"));
      } else if (it.cue === "next") {
        anim(it.el, [{ opacity: 0, translate: "0 60px" }, { opacity: 1, translate: "0 0" }], tIn, 0.45, { ease: "spring", fill: "forwards" });
        cue(tIn, "whoosh", 0.5);
      } else anim(it.el, [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "0 0" }], tIn, 0.3, { fill: "forwards" });
      if (it.spans) K.karaoke(it.spans, it.boxes, it.mk, it.x.line, { color: GOLD, dim: DIM, ink: INK });
      anim(it.el, [{ opacity: 1 }, { opacity: 0 }], tOut, 0.2, { fill: "forwards" });
      set(it.el, { visibility: "hidden" }, tOut + 0.21);
    });
    // lights back on
    const up = E1 - 1.1;
    anim(blackout, [{ opacity: 0.72 }, { opacity: 0 }], up, 0.6, { fill: "forwards" });
    anim(twCone, [{ opacity: 1 }, { opacity: 0 }], up, 0.5, { fill: "forwards" });
    anim(twConeHost, [{ opacity: 1 }, { opacity: 0 }], up, 0.5, { fill: "forwards" });
    H_(E1 - 1.5, () => host.morph(E1 - 1.5, "owl"));
    anim(sc, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.08 }], E1 - 0.75, 0.35, { ease: "in", fill: "forwards" });
    set(sc, { visibility: "hidden" }, E1 - 0.39);
  }

  /* ---------- trailer cold open (long) ---------- */
  function buildHookLong() {
    const blk = T("hook");
    if (!blk || !blk.lines.length) return null;
    const t0 = blk.start;
    const t1 = blk.end;
    const el = h("div", "hook pr-hook", stage);
    const HZ = K.zones("long");
    const [l1, l2, l3] = blk.lines;
    const facts = B.facts || [];
    const pics = ["story", "gallery-0", "topic", "gallery-1", "person-2", "gallery-2", "gallery-3", "trends", "gallery-4"].filter(has);
    if (!pics.length) pics.push(...ALL_PICS);
    const cuts = [];
    const mkCut = (slot) => {
      const c = h("div", "pr-hk-cut", el);
      if (slot) {
        // zones (fix plan step 3): the picture whole and sharp in the picture zone, its blurred copy only inside
        // that box, the headline beside it on a solid panel in the text zone (never over the picture)
        const PZ = HZ.picture;
        const box = h("div", "pr-hk-pbox", c);
        box.style.cssText = `left:${PZ.x}px;top:${PZ.y}px;width:${PZ.w}px;height:${PZ.h}px`;
        const back = K.image(slot, box, "pr-hk-back", { fit: "cover", credit: false });
        const ar = clamp(K.imageAR(slot), 0.45, 2.6);
        let w = PZ.w;
        let hh = w / ar;
        if (hh > PZ.h) ((hh = PZ.h), (w = hh * ar));
        const fr = K.image(slot, box, "pr-hk-frame", { credit: false });
        fr.el.style.cssText = `left:${(PZ.w - w) / 2}px;top:${(PZ.h - hh) / 2}px;width:${w}px;height:${hh}px`;
        return { c, back, fr, pic: true };
      }
      const rays = h("div", "pr-hk-rays see-through qa-skip", c);
      return { c, rays };
    };
    // 1: the headline as trailer title cards over slam-cut pictures
    const groups = l1 ? chunks(l1.tokens, 22, 4) : [];
    groups.forEach((g, k) => {
      const pl = picsFor(l1, pics);
      const cut = mkCut(pl.length ? pl[k % pl.length] : null);
      if (cut.pic) {
        const pn = h("div", "pr-hk-panel", cut.c);
        pn.style.cssText = `left:${HZ.text.x}px;top:${HZ.text.y}px;width:${HZ.text.w}px;height:${HZ.text.h}px`;
      }
      const tx = h("div", "pr-hk-txt" + (k % 2 ? " alt" : "") + (cut.pic ? " side" : ""), cut.c);
      const spans = g.map((tk) => {
        const sp = h("span", "pr-hk-w" + (tk.em ? " em" : ""), tx, esc(tk.w));
        tx.appendChild(document.createTextNode(" "));
        return sp;
      });
      cuts.push({ ...cut, tx, spans, g, a: g[0].s - 0.12, b: groups[k + 1] ? groups[k + 1][0].s - 0.12 : (l2 ? l2.start - 0.2 : l1.end + 0.3) });
    });
    // 2: the number
    let num = null;
    const f1 = facts[1];
    if (l2) {
      const c = mkCut(null);
      const hasNum = f1 && /\d/.test(String(f1.big)) && String(f1.big).length <= 10 && saysNum(l2, f1.big);
      const big = hasNum ? h("div", "pr-hk-num", c.c, esc(f1.big)) : null;
      const lab = hasNum ? h("div", "pr-hk-lab", c.c, esc(f1.small || "")) : null;
      const sub = h("div", "pr-hk-sub", c.c);
      const sspans = K.tokens(sub, l2, "w");
      if (!hasNum) ((sub.style.top = "380px"), (sub.style.fontSize = "90px"));
      num = { ...c, big, lab, sub, sspans, a: l2.start - 0.2, b: l3 ? l3.start - 0.2 : t1 - 0.3, hasNum };
    }
    // 3: the owl bursts through the curtain with the promise
    let cur3 = null;
    if (l3) {
      const c = h("div", "pr-hk-cut", el);
      const gapEl = h("div", "pr-hk-gap see-through", c);
      const cl = h("div", "pr-hk-cur l", c);
      const cr = h("div", "pr-hk-cur r", c);
      const idx = sentenceSplit(l3);
      const top = h("div", "pr-hk-top", c);
      const bot = h("div", "pr-hk-bot", c);
      const tTop = idx > 0 ? l3.tokens.slice(0, idx) : l3.tokens;
      const tBot = idx > 0 ? l3.tokens.slice(idx) : [];
      const mk = (parent, toks) => toks.map((tk) => {
        const sp = h("span", "pr-hk-w" + (tk.em ? " em" : ""), parent, esc(tk.w));
        parent.appendChild(document.createTextNode(" "));
        return sp;
      });
      const sTop = mk(top, tTop);
      const sBot = mk(bot, tBot);
      const owl = K.mascot(c, { size: 280 });
      cur3 = { c, gapEl, cl, cr, top, bot, sTop, sBot, tTop, tBot, owl, a: l3.start - 0.3, b: t1 };
    }
    const tag = h("div", "pr-hk-tag", el, `${esc(B.channel)} ${esc(tr("presents"))}`);
    const brand = h("div", "pr-hk-brand", el, esc(B.dateShort || ""));
    const barT = h("div", "pr-hk-bar", el);
    const barB = h("div", "pr-hk-bar", el);
    barT.style.top = "0";
    barB.style.bottom = "0";
    const hflash = h("div", "pr-hk-flash see-through qa-skip", el);
    return {
      measure() {
        cuts.forEach((c) => {
          if (c.pic) {
            const T = HZ.text;
            c.tx.style.left = T.x + 30 + "px";
            c.tx.style.width = T.w - 60 + "px";
            K.fit(c.tx, { maxW: T.w - 60, maxH: T.h - 60, max: 110, min: 44 });
            c.tx.style.top = T.y + (T.h - c.tx.offsetHeight) / 2 + "px";
            return;
          }
          K.fit(c.tx, { maxW: 1600, maxH: 420, max: 150, min: 60 });
          c.tx.style.top = 540 - c.tx.offsetHeight / 2 + "px";
        });
        if (num) {
          K.fit(num.sub, { maxW: 1400, maxH: num.hasNum ? 110 : 320, max: num.hasNum ? 44 : 96, min: 36 });
          num.sboxes = K.wordBoxes(num.sspans);
          if (num.big) K.fit(num.big, { maxW: 1920, maxH: 360, max: 340, min: 120 });
        }
        if (cur3) {
          K.fit(cur3.top, { maxW: 1600, maxH: cur3.tBot.length ? 250 : 260, max: 104, min: 44 });
          if (cur3.tBot.length) K.fit(cur3.bot, { maxW: 1600, maxH: 250, max: 104, min: 44 });
        }
        this.schedule();
      },
      schedule() {
        set(el, { opacity: 1 }, 0);
        cue(t0 + 0.02, "boom", 1);
        anim(hflash, [{ opacity: 1 }, { opacity: 0 }], t0, 0.4, { fill: "forwards" });
        anim([barT, barB], [{ scale: "1 3" }, { scale: "1 1" }], t0, 0.5, { ease: "out" });
        anim(tag, [{ opacity: 0, letterSpacing: "20px" }, { opacity: 1, letterSpacing: "6px" }], t0 + 0.2, 0.8);
        anim(brand, [{ opacity: 0 }, { opacity: 1 }], t0 + 0.4, 0.5);
        const allCuts = [...cuts.map((c) => ({ ...c, kind: "txt" })), ...(num ? [{ ...num, kind: "num" }] : []), ...(cur3 ? [{ ...cur3, kind: "cur" }] : [])];
        allCuts.forEach((c, k) => {
          const a = k === 0 ? t0 : c.a;
          set(c.c, { opacity: 0, visibility: "hidden" }, 0);
          set(c.c, { opacity: 1, visibility: "visible" }, a);
          set(c.c, { visibility: "hidden" }, c.b);
          if (k > 0) {
            anim(hflash, [{ opacity: 0.9 }, { opacity: 0 }], a, 0.22, { fill: "forwards" });
            cue(a, "whoosh", 0.6);
          }
          if (c.fr) {
            anim(c.fr.el, [{ scale: 1.22 }, { scale: 1 }], a, 0.6, { ease: "out" });
            anim(c.fr.inner, [{ scale: 1 }, { scale: 1.04 }], a + 0.6, c.b - a, { ease: "linear" });
            anim(c.back.el, [{ scale: 1.1 }, { scale: 1.25 }], a, c.b - a + 0.3, { ease: "linear" });
          }
        });
        cuts.forEach((c) => {
          wordPop(c.spans, c.g, c.pic ? { from: 1.15, blur: 0, dur: 0.16 } : { from: 2.2 }); // on the side panel: a small, sharp pop (readable mid-way)
          c.g.forEach((tk, j) => cue(tk.s - 0.03, j === 0 ? "boom" : "click", j === 0 ? 0.8 : 0.45));
        });
        if (num) {
          const ta = l2.start;
          loop(num.rays, [{ rotate: "0deg" }, { rotate: "360deg" }], ta - 0.2, 14, { ease: "linear" });
          if (num.big) {
            anim(num.big, [{ opacity: 0, scale: 2.6, filter: "blur(20px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], ta - 0.15, 0.35, { ease: "out" });
            K.countUp(num.big, f1.big, ta - 0.1, 1.0);
            anim(num.lab, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], ta + 0.5, 0.4);
            anim(el, [{ translate: "0 0" }, { translate: "16px -10px" }, { translate: "-12px 8px" }, { translate: "0 0" }], ta + 0.7, 0.26, { ease: "linear" });
            anim(hflash, [{ opacity: 0.7 }, { opacity: 0 }], ta + 0.7, 0.25, { fill: "forwards" });
            cue(ta + 0.7, "boom", 0.9);
            K.burst(el, 960, 420, ta + 0.75, { n: 30, dist: 480, size: 16, colors: [GOLD, "#fff3cf", "#e8233f"], sound: false });
          }
          anim(num.sub, [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], ta - 0.1, 0.3);
          K.karaoke(num.sspans, num.sboxes, null, l2, { color: GOLD, dim: "rgba(255,255,255,.95)", ink: "#fff" });
        }
        if (cur3) {
          const ta = l3.start;
          set(cur3.cl, { scale: "1 1" }, 0);
          set(cur3.cr, { scale: "1 1" }, 0);
          anim([cur3.cl, cur3.cr], [{ scale: "1 1" }, { scale: "0.86 1" }], ta + 0.05, 0.35, { ease: "out" });
          anim(cur3.gapEl, [{ opacity: 0, scale: "1 1" }, { opacity: 1, scale: "8 1" }], ta + 0.05, 0.35);
          cur3.owl.place(0, 0.001, ...hostSpot({ x: 760, y: 400, w: 400, h: 320 }, 200), 1);
          cur3.owl.assemble(ta - 0.2);
          anim(cur3.owl.el, [{ scale: 0.2, opacity: 0 }, { scale: 1.15, opacity: 1, offset: 0.7 }, { scale: 1, opacity: 1 }], ta + 0.05, 0.5, { ease: "out" });
          cur3.owl.react(ta + 0.35, "wow", { hold: 2 });
          K.burst(cur3.c, 960, 560, ta + 0.15, { n: 30, dist: 420, colors: [GOLD, "#fff3cf", "#e8233f", "#fff"], sound: false });
          cue(ta + 0.05, "boom", 1);
          wordPop(cur3.sTop, cur3.tTop, { from: 2 });
          wordPop(cur3.sBot, cur3.tBot, { from: 2.4, dur: 0.28 });
          cur3.tBot.forEach((tk, j) => j % 2 === 0 && cue(tk.s, j === 0 ? "boom" : "click", j === 0 ? 0.9 : 0.4));
          if (cur3.tBot.length) cur3.owl.react(cur3.tBot[0].s + 0.2, "fire");
          cue(t1 - 1.0, "rise", 0.8);
        }
        // out: flash and zoom into the theatre
        anim(el, [{ scale: 1, filter: "blur(0px)", opacity: 1 }, { scale: 1.3, filter: "blur(16px)", opacity: 0 }], t1 - 0.35, 0.45, { ease: "in", fill: "forwards" });
        cue(t1 - 0.3, "whoosh", 1);
        set(el, { visibility: "hidden" }, t1 + 0.15);
      },
    };
  }

  /* =====================================================================================
     VERTICAL EDITION (1080×1920): trailer-style movie poster
     ===================================================================================== */
  async function verticalEdition() {
    h("div", "pr-bg", stage);
    const vw = h("div", "cam pr-world", stage);
    const vleaks = h("div", "pr-leaks see-through qa-skip", vw);
    const vleakEls = [0, 1, 2].map((k) => h("i", "pr-leak l" + k, vleaks));
    const vbeams = h("div", "pr-beams see-through qa-skip", vw);
    const vbeamEls = [200, 880].map((x) => {
      const b = h("i", "pr-beam", vbeams);
      b.style.left = x + "px";
      b.style.height = "2300px";
      return b;
    });
    h("div", "pv-drape l", vw);
    h("div", "pv-drape r", vw);
    h("div", "pv-val", vw);
    const mq = h("div", "pv-mq", vw);
    const mqa = h("div", "pr-bulbs see-through qa-skip", mq);
    const mqb = h("div", "pr-bulbs b see-through qa-skip", mq);
    const mqt = h("div", "pv-mq-t", mq, `<span>${esc(B.channel)}</span><i>★</i><span>${esc(B.topic)}</span>`);
    const region = h("div", "pv-region", vw);
    const capWrap = h("div", "", vw);
    capWrap.style.cssText = "position:absolute;left:0;top:0;width:1080px;height:1920px;pointer-events:none";
    const chair = h("div", "pv-chair", vw);
    chair.innerHTML = `<svg viewBox="0 0 250 240"><path d="M40 150 L210 236 M210 150 L40 236" stroke="#8a5a1c" stroke-width="12" stroke-linecap="round"/>
      <rect x="18" y="128" width="214" height="22" rx="8" fill="#b8862f"/><rect x="26" y="20" width="16" height="140" rx="6" fill="#8a5a1c"/><rect x="208" y="20" width="16" height="140" rx="6" fill="#8a5a1c"/>
      <rect x="34" y="34" width="182" height="52" rx="6" fill="#7a0f1d" stroke="#d9a441" stroke-width="3"/></svg>`;
    const clap = h("div", "pv-clap", vw);
    const clapArm = h("div", "pv-clap-arm", clap);
    h("div", "pv-clap-body", clap);
    const hookClap = h("div", "pv-clap-tx", clap, `<div class="pv-clap-a">${esc(B.channel)} · ${esc(tr("Premiere"))} · ${esc(B.dateShort || "")}</div><div class="pv-clap-b">${esc(B.topic)}</div>`);
    const black = h("div", "pv-black see-through qa-skip", vw);
    const vcone = h("div", "pv-cone see-through qa-skip", vw);
    const vhost = K.mascot(vw, { size: 200 });
    const vcur = K.cursor(vw, { fill: "#1a0508", stroke: GOLD });
    const vgrain = h("div", "pr-grain see-through qa-skip", stage);
    h("div", "pr-vign see-through qa-skip", stage);
    const vflash = h("div", "pr-flash see-through qa-skip", stage);
    const vfade = h("div", "pr-fade see-through qa-skip", stage);
    const RW = 920;
    const RH = 640; // visual zone 360–1000: keeps captions + host clear of the Shorts UI (title, handle, subscribe)
    const vFlash = (t, a = 0.85, d = 0.3) => anim(vflash, [{ opacity: a }, { opacity: 0 }], t, d, { ease: "out", fill: "forwards" });

    /* picture shots: one frame per (beat, slot), whole picture in a gold frame */
    const shots = [];
    function shot(slot, o = {}) {
      const wrap = h("div", "pv-fr", region);
      const f = frame(wrap, slot, o.w || RW, o.h || RH, { credit: true, label: o.label || B.topic });
      // always centred: on a 9:16 stage the captions sit below the picture, so a portrait pushed to one side
      // only left an empty half beside it (the owner saw it as "the Short is left-sided")
      const x = (RW - f.w) / 2;
      const y = o.top !== undefined ? o.top : (RH - f.h) / 2;
      wrap.style.cssText = `left:${x}px;top:${y}px;width:${f.w}px;height:${f.h}px`;
      f.el.style.left = "0px";
      f.el.style.top = "0px";
      const s = { wrap, f, x, y };
      shots.push(s);
      return s;
    }
    /* caption chunks (big, bold, 2–3 lines, centred) */
    const capItems = [];
    function capChunks(line, o = {}) {
      const gs = chunks(line.tokens, o.max || 22, o.words || 4);
      return gs.map((g) => {
        const el = h("div", "pv-cap" + (o.title ? " title" : ""), capWrap);
        const inner = h("div", "", el);
        const spans = g.map((tk) => {
          const sp = h("span", "pv-w", inner, esc(tk.w));
          inner.appendChild(document.createTextNode(" "));
          return sp;
        });
        const it = { el, inner, spans, g, line, title: !!o.title };
        capItems.push(it);
        return it;
      });
    }
    function stamp(line) {
      const el = h("div", "pv-stamp", capWrap);
      h("div", "s1", el, "★★★★★");
      const q = h("div", "q", el, `“${esc(lineText(line))}”`);
      h("div", "by", el, `— ${esc(B.host)}, ${esc(B.channel)}`);
      // keep the whole card above the clapboard/mascot band (starts ~1270) and never let the quote spill
      K.fit(q, { maxW: 680, maxH: 112, max: 52, min: 30 });
      // bottom-anchored in CSS (fonts may not be loaded yet, so height can't be measured here)
      return { el, q, line };
    }

    /* ---------- hook ---------- */
    const HB = T("hook");
    const hk2 = { cuts: [], caps: [] };
    if (HB && HB.lines.length) {
      const [l1, l2, l3] = HB.lines;
      const pics = ["story", "gallery-0", "topic", "gallery-1", "person-2", "gallery-2"].filter(has);
      if (l1) {
        const gs = capChunks(l1, { max: 20, words: 4 });
        const pl = picsFor(l1, pics);
        // "[vs: A | B]" on the first line: the split screen IS the hook (two famous faces in the first second)
        const b1 = briefLine(l1);
        if (b1?.vs && lineSlots(l1).length >= 2) hk2.vs = { slots: lineSlots(l1), names: [].concat(b1.vs) };
        gs.forEach((g, k) => hk2.cuts.push({ shot: !hk2.vs && pl.length ? shot(pl[k % pl.length]) : null, cap: g }));
      }
      if (l2) {
        const f1 = (B.facts || [])[1];
        const hasNum = f1 && /\d/.test(String(f1.big)) && String(f1.big).length <= 9 && saysNum(l2, f1.big);
        const own2 = lineSlots(l2);
        const sh = own2.length ? shot(own2[0]) : pics.length ? shot(pics[(hk2.cuts.length + 1) % pics.length]) : null;
        let numEl = null;
        let labEl = null;
        let dimEl = null;
        if (hasNum) {
          dimEl = h("div", "pv-dim see-through qa-skip", region);
          numEl = h("div", "pv-num", region, esc(f1.big));
          labEl = h("div", "pv-numlab", region, esc(f1.small || ""));
        }
        hk2.num = { shot: sh, numEl, labEl, dimEl, f1, caps: capChunks(l2, { max: 20 }), line: l2 };
      }
      if (l3) {
        // the open-loop line gets its own picture too (an empty stage here is where people swipe away)
        const own3 = lineSlots(l3);
        const sh3 = own3.length ? shot(own3[0]) : pics.length ? shot(pics[(hk2.cuts.length + 2) % pics.length]) : null;
        hk2.l3 = { caps: capChunks(l3, { max: 20, title: true }), line: l3, shot: sh3 };
      }
    }

    /* ---------- beats ---------- */
    const beats = B.sections.map((s, i) => {
      const blk = T(`sec-${i}`);
      if (!blk) return null;
      const v = s.visual || {};
      const lines = (s.lines || []).map((l) => ({ cue: l.cue || "", line: LINES[l.id] })).filter((x) => x.line);
      const tLine = LINES[s.title.id];
      const kick = h("div", "pv-kick", vw, `<b>${esc(tr("Scene"))} ${i + 1}</b><span>${esc(s.label)}</span>`);
      const clapTx = h("div", "pv-clap-tx", clap, `<div class="pv-clap-a">${esc(B.channel)} · ${esc(tr("Scene"))} ${pad2(i + 1)} · ${esc(tr("Take"))} 1</div><div class="pv-clap-b">${esc(s.label)}</div>`);
      const bt = { s, i, blk, S: blk.start, E: blk.end, lines, tLine, kick, clapTx, parts: [] };
      const defSlot = { story: "story", profile: v.image || "topic", people: (v.people || [])[0]?.slot, gallery: (v.items || [])[0]?.slot, twist: v.slot, trends: "trends", drivers: "driver-0", watch: "topic" }[s.kind];
      const slotFor = (c) => {
        let m;
        if ((m = /^person-(\d+)$/.exec(c))) return { slot: (v.people || [])[+m[1]]?.slot, person: (v.people || [])[+m[1]] };
        if ((m = /^pic-(\d+)$/.exec(c))) return { slot: (v.items || [])[+m[1]]?.slot };
        if ((m = /^driver-(\d+)$/.exec(c))) return { slot: `driver-${m[1]}` };
        if (c === "lead") return { slot: "story" };
        return null;
      };
      // title card first
      if (tLine) bt.title = capChunks(tLine, { max: 18, title: true });
      const fallbackPic = pick(defSlot, "story", "topic", ...ALL_PICS);
      if (s.kind === "numbers") {
        const stats = (v.stats || []).slice(0, 4);
        const cols = stats.length <= 1 ? 1 : 2;
        const rowsN = Math.ceil(stats.length / cols);
        const bw = (RW - (cols - 1) * 30) / cols;
        const bh = Math.min(330, (RH - (rowsN - 1) * 30) / rowsN);
        const y0 = (RH - (rowsN * bh + (rowsN - 1) * 30)) / 2;
        bt.boards = stats.map((st, k) => {
          const el = h("div", "pv-board", region);
          el.style.cssText = `left:${(k % cols) * (bw + 30)}px;top:${y0 + Math.floor(k / cols) * (bh + 30)}px;width:${bw}px;height:${bh}px`;
          const ba = h("div", "pr-bulbs sm see-through qa-skip", el);
          const bb2 = h("div", "pr-bulbs sm b see-through qa-skip", el);
          const m = String(st.big).match(/^([^\d]*)([\d,]*\.?\d+)(.*)$/);
          // short units stay on the board ("$270M", "96%", "₹17.5 Cr", "3.42 lakh"); only long words go to the label
          const unit = m ? m[3].trim() : "";
          const keepUnit = unit && unit.length <= 5 && !/\s/.test(unit);
          const main = m ? (m[1].replace(/[≈~]\s*/g, "") + m[2] + (keepUnit ? m[3].replace(/\s+/, " ").trimEnd() : "")) : String(st.big).slice(0, 7);
          const chars = main.split("");
          const fs = Math.min(bh * 0.42, (bw - 50) / chars.length / 0.74);
          const fl = h("div", "pr-flaps", el);
          fl.style.top = bh * 0.12 + "px";
          const tiles = chars.map((c) => {
            const t = h("div", "pr-flap" + (/\d/.test(c) ? " gold" : ""), fl, "·");
            t.style.cssText = `width:${fs * 0.7}px;height:${fs * 1.18}px;font-size:${fs * 0.92}px`;
            return { t, c };
          });
          const lab = h("div", "pr-bn-l", el, esc(((m && unit && !keepUnit ? unit + " " : "") + tr(st.small)).trim()));
          lab.style.cssText += ";bottom:20px;font-size:24px";
          return { el, ba, bb: bb2, tiles, lab, bw };
        });
      } else if (s.kind === "gallery") {
        const items = (v.items || []).slice(0, 5);
        const strip = h("div", "pv-strip", region);
        const track = h("div", "pv-strack", strip);
        let y = 30;
        const slots = [...items.map((it) => it.slot), ...(B.gallery || []).filter((g) => has(g) && !items.some((it) => it.slot === g)).slice(0, 3)];
        bt.sframes = slots.map((sl, k) => {
          const ar = has(sl) ? clamp(K.imageAR(sl), 0.5, 2) : 1.2;
          const hh = Math.min(540 / ar, 560);
          const w = hh * ar;
          const wrap = h("div", "pv-sf", track);
          wrap.style.top = y + "px";
          wrap.style.height = hh + "px";
          const f = frame(wrap, sl, w, hh, { label: B.topic, credit: k < items.length });
          f.el.style.left = (540 - f.w) / 2 + "px";
          f.el.style.top = "0px";
          const r = { wrap, f, y, hh };
          y += hh + 34;
          return r;
        });
        bt.strip = { strip, track, items };
      } else if (s.kind === "trends") {
        const sh = shot(pick("trends", fallbackPic), { h: 380, top: 0 });
        bt.parts.push({ cue: "*", shot: sh });
        const max = Math.max(1, ...(v.themes || []).map((t) => t.count));
        bt.rows = (v.themes || []).slice(0, 3).map((t, k) => {
          const r = h("div", "pv-row", region);
          r.style.top = 410 + k * 108 + "px";
          h("span", "rk", r, "#" + (k + 1));
          h("span", "tm", r, esc(t.term));
          const ct = h("span", "ct", r, "0");
          return { r, ct, n: t.count, max };
        });
      } else {
        // ONE picture system per section, cut like a trailer: each line shows its own picture (the one the script
        // names for it) for the whole line, with the person's name plate when the picture is someone on the board.
        // These lines are not laid over again by linePhotos (that double layer flipped shot → photo → shot and hid
        // the plates). Only a VS line or a line with several pictures still gets a picture screen on top.
        const twist = s.kind === "twist";
        const dims = (person) => (twist ? { h: RH - 170, top: 160 } /* below the big number, inside the region */ : { h: person ? RH - 20 : RH });
        const personOf = (x, sl) => {
          const sf = slotFor(x.cue);
          if (sf?.person && (!sl || sf.slot === sl)) return sf.person;
          return (v.people || []).find((p) => p.slot && p.slot === sl) || null;
        };
        const ownOf = (x) => {
          const own = lineSlots(x.line);
          return own.length === 1 && !briefLine(x.line)?.vs ? own[0] : null;
        };
        const plateOn = (sh, person) => (person ? h("div", "pv-plate", sh.wrap, `<b>${esc(person.name)}</b><span>${esc(person.role || "")}</span>`) : null);
        // the title already shows the first line's picture, so line 1 doesn't cut away from it
        const x0 = lines[0];
        // (a VS first line: its first face, so the title isn't an empty stage before the split comes in)
        const firstSlot = (x0 && ownOf(x0)) || (x0 && lineSlots(x0.line)[0]) || fallbackPic;
        const p0 = x0 && ownOf(x0) ? personOf(x0, firstSlot) : null;
        const first = shot(firstSlot, { label: p0 ? p0.name : s.label, ...dims(p0) });
        bt.parts.push({ cue: twist && lines.some((x) => x.cue === "twist") && !(x0 && ownOf(x0)) ? "twist" : "*", shot: first, slot: firstSlot, plate: plateOn(first, p0) });
        if (x0 && ownOf(x0)) x0.shown = true;
        lines.forEach((x, k) => {
          const own = ownOf(x);
          const sf = slotFor(x.cue);
          const sl = own || (sf && has(sf.slot) ? sf.slot : null);
          if (own) x.shown = true;
          if (!sl || (k === 0 && own)) return;
          const person = personOf(x, sl);
          if (sl === bt.parts[bt.parts.length - 1].slot) return; // the same picture just stays up
          const sh = shot(sl, { label: person ? person.name : s.label, ...dims(person) });
          bt.parts.push({ cue: x.cue, shot: sh, slot: sl, plate: plateOn(sh, person), line: x.line });
        });
        if (s.kind === "people") {
          bt.paps = Array.from({ length: 6 }, (_, k) => {
            const e = h("div", "pr-pap see-through qa-skip", region);
            e.style.left = (k % 2 ? 760 + (k * 37) % 140 : 30 + (k * 53) % 140) + "px";
            e.style.top = 60 + ((k * 131) % 560) + "px";
            return e;
          });
        }
        if (s.kind === "story" && v.lead) bt.chip = h("div", "pv-chip", first.wrap, `${icon("news")}${esc(v.lead.ago)}`);
        if (s.kind === "twist") {
          bt.twBig = h("div", "pv-twbig", region, esc(v.big || tr("Plot twist")));
          bt.twBig.style.top = "10px";
        }
      }
      // narration lines → captions or stamps
      bt.lineItems = lines.map((x) => (x.cue === "punch" ? { x, stamp: stamp(x.line) } : { x, caps: capChunks(x.line) }));
      bt.impacts = lines.filter((x) => x.cue === "impact").map((x) => ({ x, el: h("div", "pv-clap-tx pv-clap-impact", clap, `<div class="pv-clap-a">${icon("heart")} ${esc(tr("Why it matters"))}</div><div class="pv-clap-b">${esc(tr("To you"))}</div>`) }));
      return bt;
    }).filter(Boolean);

    // picture screens over the region for lines that name pictures
    beats.forEach((bt) => linePhotos(region, bt.lines, bt.E, bt.S));
    if (hk2.vs) {
      const [, hl2] = HB.lines;
      K.versusScreen(region, hk2.vs.slots, 0, Math.max(1, hl2 ? hl2.start - 0.2 : HB.end - 0.2), { names: hk2.vs.names });
    }
    /* ---------- outro: end card with marquee buttons ---------- */
    const OB = T("outro");
    let endShot = null;
    let outCaps = [];
    let ctaObj = null;
    if (OB) {
      const endWrap = h("div", "pv-end", vw);
      // the end card shows what the question is about (its own picture: "Can Doom catch Pushpa?" → Pushpa),
      // not the generic topic photo
      const es = OB.lines.map((l) => lineSlots(l)[0]).find(Boolean) || pick("topic", "story", "gallery-0");
      const f = frame(endWrap, es, 920, 400, { credit: true, label: B.topic });
      f.el.style.left = (920 - f.w) / 2 + "px";
      f.el.style.top = (400 - f.h) / 2 + "px";
      endShot = { endWrap, f, next: [] };
      // a later outro line with its own, different picture crossfades to it on the card ("Subscribe…" → Doom)
      let lastSlot = es;
      OB.lines.forEach((l, i) => {
        const sl = lineSlots(l)[0];
        if (!i || !sl || sl === lastSlot) return;
        lastSlot = sl;
        const g = frame(endWrap, sl, 920, 400, { credit: true, label: B.topic });
        g.el.style.left = (920 - g.w) / 2 + "px";
        g.el.style.top = (400 - g.h) / 2 + "px";
        endShot.next.push({ f: g, line: l });
      });
      OB.lines.forEach((l) => outCaps.push(...capChunks(l, { max: 22, words: 5 }).map((c) => ((c.outro = true), c))));
      ctaObj = K.cta(vw, { x: 110, y: 1290, w: 860 }); // clapboard band (hidden in the outro): below the captions, above the platform UI
      Object.values(ctaObj.btns).forEach((b) => {
        h("div", "pr-bulbs sm see-through qa-skip", b.el);
        h("div", "pr-bulbs sm b see-through qa-skip", b.el);
      });
    }

    /* ---------- measure ---------- */
    await K.ready();
    K.setRoot(vw);
    K.fit(mqt, { maxW: 832, maxH: 80, max: 34, min: 16 });
    K.$$(".pv-clap-b", clap).forEach((e) => K.fit(e, { maxW: 512, maxH: 60, max: 44, min: 18 }));
    K.$$(".pv-clap-a", clap).forEach((e) => K.fit(e, { maxW: 512, maxH: 26, max: 18, min: 11 }));
    capItems.forEach((it) => {
      if (it.outro) {
        it.el.style.top = "1000px";
        it.el.style.height = "170px";
        K.fit(it.inner, { maxW: 860, maxH: 170, max: 72, min: 40 });
      } else K.fit(it.inner, { maxW: 860, maxH: 270, max: it.title ? 96 * K.S.titleScale : 90, min: 50 });
    });
    beats.forEach((bt) => {
      bt.lineItems.forEach((li) => li.stamp && K.fit(li.stamp.q, { maxW: 680, maxH: 112, max: 52, min: 30 }));
      // the name plate may hang a little past a narrow portrait, never cut ("ROBERT DOWNEY JR." lost its end)
      bt.parts.forEach((p) => p.plate && K.fit(p.plate, { maxW: Math.min(860, p.shot.f.w + 160), maxH: 130, max: 44, min: 22 }));
      (bt.boards || []).forEach((b) => K.fit(b.lab, { maxW: b.bw - 40, maxH: 64, max: 26, min: 14 }));
      if (bt.twBig) {
        K.fit(bt.twBig, { maxW: 920, maxH: 170, max: 150, min: 50 });
        // below the "Scene N · label" tag (both live on the 9:16 stage); it used to sit 16 px into it
        const kickBottom = bt.kick ? bt.kick.offsetTop + bt.kick.offsetHeight : 0;
        bt.twBig.style.top = Math.max(10, kickBottom - region.offsetTop + 14) + "px";
      }
    });
    if (hk2.num && hk2.num.numEl) {
      // one line, sized to its text, with room for the 1.2x pop-in (a wide "₹131 Cr" used to wrap and leave the frame)
      K.fit(hk2.num.numEl, { maxW: 780, maxH: 280, max: 260, min: 90 });
      hk2.num.numEl.style.top = RH / 2 - hk2.num.numEl.offsetHeight / 2 - 50 + "px";
      hk2.num.labEl.style.top = RH / 2 + hk2.num.numEl.offsetHeight / 2 - 20 + "px";
      K.fit(hk2.num.labEl, { maxW: 920, maxH: 90, max: 36, min: 18 });
    }
    const ctaRects = ctaObj ? Object.fromEntries(Object.entries(ctaObj.btns).map(([k, b]) => [k, K.rectOf(b.el)])) : {};

    /* ---------- schedule ---------- */
    // sits on the director's chair (which swaps sides with the clapboard when the layout is mirrored); never in the
    // right rail (like/comment buttons, x > 940) or the bottom caption area
    const HOST = K.mascotSpot([], { format: "short", size: 200, zone: { x: K.S.mirror ? 716 : 100, y: 1245, w: 200, h: 200 } });
    const vSpot = (p) => [p.x, p.y]; // a spot from the zones API (K.mascotSpot)
    const CAPTOP = K.S.captions === "top";
    chair.style.left = (K.S.mirror ? 695 : 76) + "px";
    clap.style.left = (K.S.mirror ? 80 : 360) + "px";
    vleakEls.forEach((l, k) => loop(l, [{ translate: "0 0", opacity: 0.25, scale: 1 }, { translate: `${[120, -100, 80][k]}px ${[160, -120, -80][k]}px`, opacity: 0.55, scale: 1.25 }], 0, [10, 13, 8][k], { direction: "alternate" }));
    vbeamEls.forEach((b, k) => loop(b, [{ rotate: k ? "-24deg" : "24deg" }, { rotate: k ? "-4deg" : "4deg" }], 0, k ? 6.8 : 5.6, { direction: "alternate" }));
    loop(vgrain, [{ translate: "0 0" }, { translate: "-40px 30px" }, { translate: "30px -20px" }, { translate: "-20px -40px" }, { translate: "0 0" }], 0, 0.5, { ease: "steps(4)" });
    loop(mqa, [{ opacity: 1 }, { opacity: 0.15 }], 0, 0.42, { direction: "alternate", ease: "steps(1)" });
    loop(mqb, [{ opacity: 0.15 }, { opacity: 1 }], 0, 0.42, { direction: "alternate", ease: "steps(1)" });
    set(vflash, { opacity: 0 }, 0);
    set(vfade, { opacity: 0 }, 0);
    set(clapArm, { rotate: "0deg" }, 0);
    if (hookClap) {
      set(hookClap, { opacity: 1, visibility: "visible" }, 0);
      const hb = beats.length ? beats[0].S : total;
      set(hookClap, { opacity: 0, visibility: "hidden" }, hb);
    }
    set(black, { opacity: 0 }, 0);
    set(vcone, { opacity: 0 }, 0);
    shots.forEach((s) => set(s.wrap, { opacity: 0, visibility: "hidden" }, 0));
    capItems.forEach((c) => set(c.el, { opacity: 0, visibility: "hidden" }, 0));
    beats.forEach((bt) => {
      set(bt.kick, { opacity: 0, visibility: "hidden" }, 0);
      set(bt.clapTx, { opacity: 0, visibility: "hidden" }, 0);
      bt.lineItems.forEach((li) => li.stamp && set(li.stamp.el, { opacity: 0, visibility: "hidden" }, 0));
      (bt.boards || []).forEach((b) => set(b.el, { opacity: 0, visibility: "hidden" }, 0));
      (bt.rows || []).forEach((r) => set(r.r, { opacity: 0, visibility: "hidden" }, 0));
      if (bt.strip) set(bt.strip.strip, { opacity: 0, visibility: "hidden" }, 0);
      if (bt.twBig) set(bt.twBig, { opacity: 0, visibility: "hidden" }, 0);
    });
    const ENTER = K.S.transitions.map((n) => enterKF(n, K.S.mirror ? -1 : 1));
    function showShot(s, a, b, k = 0, hold = 0) {
      set(s.wrap, { visibility: "visible" }, a);
      anim(s.wrap, ENTER[k % ENTER.length], a, 0.45, { ease: K.ease("in"), fill: "forwards" });
      if (s.f.img) K.kenBurns(s.f.img, a, b - a + 0.5 + hold);
      if (b !== null) {
        // hold: the next shot is entering on top, so this one stays until it's in (no empty stage between two)
        anim(s.wrap, [{ opacity: 1 }, { opacity: 0 }], b + hold, 0.15, { fill: "forwards" });
        set(s.wrap, { visibility: "hidden" }, b + hold + 0.16);
      }
    }
    function showCaps(list, endT) {
      list.forEach((c, k) => {
        const a = c.g[0].s - 0.12;
        const nx = list[k + 1];
        const b = nx ? nx.g[0].s - 0.2 : endT;
        set(c.el, { visibility: "visible" }, a);
        anim(c.el, [{ opacity: 0, scale: 0.86 }, { opacity: 1, scale: 1 }], a, 0.16, { fill: "forwards", ease: "out" });
        c.spans.forEach((sp, j) => {
          const tk = c.g[j];
          // the word pop grows a word by at most ~16 px in total, so it never eats the space to its neighbours
          // ("BAAHUBALI 2AND") or pushes a wide kept-together name past the curtains
          const pop = 1 + Math.max(0.02, Math.min(0.14, 16 / Math.max(1, sp.offsetWidth)));
          anim(sp, [{ color: "rgba(255,247,230,.42)", scale: 1 }, { color: tk.em || c.title ? GOLD : "#fff7e6", scale: pop, offset: 0.4 }, { color: tk.em || c.title ? GOLD : "#fff7e6", scale: 1 }], tk.s, 0.26, { ease: "out" });
          K.stretchFx(sp, tk);
        });
        anim(c.el, [{ opacity: 1 }, { opacity: 0 }], b, 0.1, { fill: "forwards" });
        set(c.el, { visibility: "hidden" }, b + 0.11);
      });
    }
    const allCapEnd = (lst, nextT) => showCaps(lst, nextT);

    // host in its director's chair spot
    H_(0, () => vhost.place(0, 0.001, ...vSpot(HOST), 1));
    H_(0.15, () => vhost.assemble(0.15));
    anim(chair, [{ opacity: 0, translate: "0 80px" }, { opacity: 1, translate: "0 0" }], 0.05, 0.4, { ease: "spring" });
    anim(clap, [{ opacity: 0, translate: "0 80px" }, { opacity: 1, translate: "0 0" }], 0.15, 0.45, { ease: "spring" });
    anim(mq, [{ opacity: 0, translate: "0 -60px" }, { opacity: 1, translate: "0 0" }], 0.1, 0.5, { ease: "spring" });

    // hook
    if (HB && HB.lines.length) {
      const [l1, l2, l3] = HB.lines;
      cue(0.02, "boom", 1);
      vFlash(0, 1, 0.45);
      H_(0.45, () => vhost.react(0.45, "wow", { hold: 1.6 }));
      K.burst(vw, HOST.x, HOST.y - 40, 0.4, { n: 22, dist: 260, colors: [GOLD, "#fff3cf", "#e8233f"], sound: false });
      hk2.cuts.forEach((c, k) => {
        const a = k === 0 ? 0 : c.cap.g[0].s - 0.12;
        const nx = hk2.cuts[k + 1];
        const b = nx ? nx.cap.g[0].s - 0.12 : l2 ? l2.start - 0.2 : HB.end - 0.2;
        if (c.shot) showShot(c.shot, a, b, k + 1);
        if (k > 0) (vFlash(a, 0.8, 0.2), cue(a, "whoosh", 0.5));
        cue(c.cap.g[0].s - 0.02, "boom", 0.7);
        c.cap.g.slice(1).forEach((tk) => cue(tk.s, "click", 0.35));
      });
      showCaps(hk2.cuts.map((c) => c.cap), l2 ? l2.start - 0.2 : HB.end - 0.2);
      if (hk2.num) {
        const n = hk2.num;
        const a = l2.start - 0.2;
        const b = l3 ? l3.start - 0.2 : HB.end - 0.1;
        if (n.shot) showShot(n.shot, a, b, 1);
        vFlash(a, 0.9, 0.25);
        if (n.numEl) {
          [n.dimEl, n.numEl, n.labEl].forEach((e) => set(e, { opacity: 0, visibility: "hidden" }, 0));
          [n.dimEl, n.numEl, n.labEl].forEach((e) => set(e, { visibility: "visible" }, a));
          anim(n.dimEl, [{ opacity: 0 }, { opacity: 1 }], a, 0.2, { fill: "forwards" });
          anim(n.numEl, [{ opacity: 0, scale: 2.6, filter: "blur(18px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], a + 0.05, 0.35, { fill: "forwards" });
          K.countUp(n.numEl, n.f1.big, a + 0.1, 1.0);
          anim(n.labEl, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], a + 0.6, 0.35, { fill: "forwards" });
          [n.dimEl, n.numEl, n.labEl].forEach((e) => (anim(e, [{ opacity: 1 }, { opacity: 0 }], b, 0.15, { fill: "forwards" }), set(e, { visibility: "hidden" }, b + 0.16)));
          cue(a + 1.1, "boom", 0.9);
          vFlash(a + 1.1, 0.5, 0.3);
          anim(region, [{ translate: "0 0" }, { translate: "14px -10px" }, { translate: "-12px 8px" }, { translate: "0 0" }], a + 1.1, 0.26, { ease: "linear" });
          K.burst(vw, 540, (CAPTOP ? 690 : 410) + 360, a + 1.15, { n: 26, dist: 420, colors: [GOLD, "#fff3cf", "#e8233f"], sound: false });
          H_(a + 1.15, () => vhost.react(a + 1.15, "money"));
        }
        showCaps(n.caps, b);
      }
      if (hk2.l3) {
        const a = l3.start - 0.15;
        if (hk2.l3.shot) showShot(hk2.l3.shot, a, HB.end - 0.1, 2);
        vFlash(a, 0.7, 0.25);
        cue(a, "boom", 0.9);
        showCaps(hk2.l3.caps, HB.end - 0.1);
        H_(l3.start + 0.1, () => vhost.react(l3.start + 0.1, "fire"));
      }
    }

    // beats
    let lastClap = null;
    beats.forEach((bt, bi) => {
      const { S, E: E1, lines, s } = bt;
      const nextT = E1 - 0.05;
      // clapper + kicker
      set(bt.kick, { visibility: "visible" }, S);
      anim(bt.kick, [{ opacity: 0, translate: "-60px 0" }, { opacity: 1, translate: "0 0" }], S, 0.35, { fill: "forwards" });
      anim(bt.kick, [{ opacity: 1 }, { opacity: 0 }], E1 - 0.2, 0.15, { fill: "forwards" });
      set(bt.kick, { visibility: "hidden" }, E1 - 0.04);
      set(bt.clapTx, { visibility: "visible" }, S);
      anim(bt.clapTx, [{ opacity: 0 }, { opacity: 1 }], S + 0.05, 0.15, { fill: "forwards" });
      anim(bt.clapTx, [{ opacity: 1 }, { opacity: 0 }], E1 - 0.15, 0.1, { fill: "forwards" });
      set(bt.clapTx, { visibility: "hidden" }, E1 - 0.04);
      bt.impacts.forEach((im) => {
        const ls = im.x.line.start;
        const k = lines.indexOf(im.x);
        const le = lines[k + 1] ? lines[k + 1].line.start - 0.2 : E1 - 0.15;
        set(im.el, { opacity: 0, visibility: "hidden" }, 0);
        set(im.el, { visibility: "visible" }, ls - 0.15);
        anim(im.el, [{ opacity: 0, scale: 1.25 }, { opacity: 1, scale: 1 }], ls - 0.15, 0.3, { ease: "spring", fill: "forwards" });
        anim(bt.clapTx, [{ opacity: 1 }, { opacity: 0 }], ls - 0.15, 0.1, { fill: "forwards" });
        anim(im.el, [{ opacity: 1 }, { opacity: 0 }], le, 0.1, { fill: "forwards" });
        set(im.el, { visibility: "hidden" }, le + 0.11);
        if (le < E1 - 0.3) anim(bt.clapTx, [{ opacity: 0 }, { opacity: 1 }], le, 0.1, { fill: "forwards" });
        anim(clapArm, [{ rotate: "0deg" }, { rotate: "-10deg" }, { rotate: "0deg" }], ls - 0.3, 0.3);
        cue(ls - 0.1, "rise", 0.6);
        H_(ls + 0.1, () => vhost.react(ls + 0.1, "love"));
      });
      anim(clapArm, [{ rotate: "0deg" }, { rotate: "-10deg" }], S - 0.3, 0.2, { ease: "out" });
      anim(clapArm, [{ rotate: "-10deg" }, { rotate: "0deg" }], S + 0.02, 0.16, { ease: "in" });
      cue(S + 0.22, "click", 0.9);
      lastClap = S;
      vFlash(S, 0.75, 0.25);
      cue(S + 0.02, "whoosh", 0.6);
      H_(S + 0.25, () => vhost.morph(S + 0.25, K.KIND_SHAPE[s.kind] || "film"));
      H_(S + 0.5, () => vhost.react(S + 0.5, K.KIND_REACT[s.kind] || "wow"));
      H_(E1 - 0.9, () => vhost.morph(E1 - 0.9, "owl"));
      // title card then line captions / stamps
      const firstLine = lines[0] ? lines[0].line.start - 0.2 : nextT;
      if (bt.title) showCaps(bt.title, firstLine);
      if (bt.title) cue(bt.tLine.start, "boom", 0.6);
      bt.lineItems.forEach((li, k) => {
        const nx = bt.lineItems[k + 1];
        const endT = nx ? nx.x.line.start - 0.2 : nextT;
        if (li.stamp) {
          const st = li.stamp;
          const ls = li.x.line.start;
          set(st.el, { visibility: "visible" }, ls - 0.1);
          anim(st.el, [{ opacity: 0, scale: 2.6, rotate: "-2deg", filter: "blur(10px)" }, { opacity: 1, scale: 1, rotate: "-2deg", filter: "blur(0px)" }], ls - 0.1, 0.3, { fill: "forwards" });
          anim(st.el, [{ opacity: 1 }, { opacity: 0 }], endT, 0.12, { fill: "forwards" });
          set(st.el, { visibility: "hidden" }, endT + 0.13);
          cue(ls, "boom", 0.8);
          vFlash(ls, 0.4, 0.2);
          H_(ls + 0.05, () => vhost.react(ls + 0.05, punchKind(lineText(li.x.line))));
          K.burst(vw, 540, CAPTOP ? 520 : 1300, ls + 0.1, { n: 18, dist: 300, colors: [GOLD, "#fff3cf", "#e8233f"], sound: false });
        } else showCaps(li.caps, endT);
      });
      // pictures
      if (bt.parts.length) {
        const pts = bt.parts.map((p) => ({ ...p, t: p.line ? p.line.start : p.cue === "*" ? S : (lines.find((x) => x.cue === p.cue) || {}).line?.start ?? S }));
        pts.sort((a, b) => a.t - b.t);
        pts.forEach((p, k) => {
          const a = p.cue === "*" ? S : p.t - 0.12;
          const b = pts[k + 1] ? pts[k + 1].t - 0.12 : nextT - 0.15;
          showShot(p.shot, a, b, bi + k, pts[k + 1] ? 0.45 : 0);
          if (k > 0) (vFlash(a, 0.6, 0.18), cue(a, "whoosh", 0.4));
          if (p.plate) {
            anim(p.plate, [{ opacity: 0, translate: "-50% 40px", scale: 0.8 }, { opacity: 1, translate: "-50% 0", scale: 1 }], a + 0.25, 0.4, { ease: "spring" });
            (bt.paps || []).forEach((e, j) => {
              anim(e, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1.2, offset: 0.25 }, { opacity: 0, scale: 0.9 }], a + 0.1 + j * 0.1, 0.24, { fill: "forwards" });
              if (j % 2 === 0) cue(a + 0.1 + j * 0.1, "click", 0.4);
            });
          }
        });
        if (bt.chip) anim(bt.chip, [{ opacity: 0, translate: "-30px 0" }, { opacity: 1, translate: "0 0" }], S + 0.5, 0.35);
      }
      if (bt.rows) {
        bt.rows.forEach((r, k) => {
          set(r.r, { visibility: "visible" }, S + 0.3 + k * 0.12);
          anim(r.r, [{ opacity: 0, translate: "-80px 0" }, { opacity: 1, translate: "0 0" }], S + 0.3 + k * 0.12, 0.4, { ease: "spring", fill: "forwards" });
          const tb = (lines.find((x) => x.cue === "bars") || lines[0] || { line: { start: S + 1 } }).line.start;
          hook((t) => {
            const x = String(Math.round(easeOut(prog(t, tb + k * 0.15, tb + k * 0.15 + 0.8)) * r.n));
            if (r.ct.textContent !== x) r.ct.textContent = x;
          });
          anim(r.r, [{ opacity: 1 }, { opacity: 0 }], nextT - 0.15, 0.12, { fill: "forwards" });
          set(r.r, { visibility: "hidden" }, nextT - 0.02);
        });
      }
      if (bt.boards) {
        bt.boards.forEach((b, k) => {
          set(b.el, { visibility: "visible" }, S + 0.1 + k * 0.1);
          anim(b.el, [{ opacity: 0, rotate: "x 80deg" }, { opacity: 1, rotate: "x 0deg" }], S + 0.1 + k * 0.1, 0.5, { ease: "spring", fill: "forwards" });
          const x = lines.find((l) => l.cue === `stat-${k}`);
          const t = x ? x.line.start : S + 0.8 + k * 0.6;
          set([b.ba, b.bb], { opacity: 0.15 }, 0);
          loop(b.ba, [{ opacity: 1 }, { opacity: 0.12 }], t, 0.3, { direction: "alternate", ease: "steps(1)" });
          loop(b.bb, [{ opacity: 0.12 }, { opacity: 1 }], t, 0.3, { direction: "alternate", ease: "steps(1)" });
          b.tiles.forEach((tl, j) => {
            const settle = t + 0.35 + j * 0.12;
            hook((tt) => {
              let ch = "·";
              if (tt >= settle) ch = tl.c;
              else if (tt >= t) ch = "0123456789"[(K.hash(`${k}-${j}-${Math.floor(tt * 22)}`) >>> 3) % 10];
              if (tl.t.textContent !== ch) tl.t.textContent = ch;
            });
            anim(tl.t, [{ scale: "1 1" }, { scale: "1 0.1" }, { scale: "1 1" }], t, 0.09, { iterations: Math.max(1, Math.round((settle - t) / 0.09)), ease: "linear" });
            cue(settle, "tick", 0.35);
          });
          anim(b.el, [{ opacity: 1 }, { opacity: 0 }], nextT - 0.15, 0.12, { fill: "forwards" });
          set(b.el, { visibility: "hidden" }, nextT - 0.02);
        });
      }
      if (bt.strip) {
        const st = bt.strip;
        set(st.strip, { visibility: "visible" }, S);
        anim(st.strip, ENTER[bi % ENTER.length], S, 0.45, { fill: "forwards" });
        anim(st.strip, [{ opacity: 1 }, { opacity: 0 }], nextT - 0.15, 0.12, { fill: "forwards" });
        set(st.strip, { visibility: "hidden" }, nextT - 0.02);
        const keys = st.items.map((it, k) => {
          const x = lines.find((l) => l.cue === `pic-${k}`);
          const fr = bt.sframes[k];
          return { t: x ? x.line.start : S + 0.6 + k * 1.5, y: RH / 2 - (fr.y + fr.hh / 2) };
        });
        hook((t) => {
          let yy = 200;
          let tt = S;
          let v = null;
          for (const k of keys) {
            if (t < k.t) break;
            const from = yy - 30 * (k.t - tt);
            if (t < k.t + 0.55) {
              v = lerp(from, k.y, easeInOut((t - k.t) / 0.55));
              break;
            }
            yy = k.y;
            tt = k.t + 0.55;
          }
          if (v === null) v = yy - 30 * (t - tt);
          st.track.style.translate = `0 ${v.toFixed(1)}px`;
        });
        bt.sframes.forEach((f) => f.f.img && K.kenBurns(f.f.img, S, E1 - S));
        keys.forEach((k) => (cue(k.t, "whoosh", 0.4), vFlash(k.t + 0.5, 0.3, 0.2)));
      }
      if (s.kind === "twist") {
        // blackout, one spotlight, then the slam
        const tw = lines.find((x) => x.cue === "twist") || lines[0];
        const tr0 = tw ? tw.line.start : S + 1.5;
        anim(black, [{ opacity: 0 }, { opacity: 0.9 }], S + 0.05, 0.25, { fill: "forwards" });
        anim(vcone, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }], S + 0.4, 0.5, { ease: "linear", fill: "forwards" });
        set(region, { zIndex: 0 }, 0);
        set(capWrap, { zIndex: 0 }, 0);
        set(region, { zIndex: 102 }, S);
        set(capWrap, { zIndex: 102 }, S);
        set(region, { zIndex: 0 }, E1);
        set(capWrap, { zIndex: 0 }, E1);
        anim(black, [{ opacity: 0.9 }, { opacity: 0.55 }], tr0, 0.4, { fill: "forwards" });
        anim(black, [{ opacity: 0.55 }, { opacity: 0 }], E1 - 0.4, 0.35, { fill: "forwards" });
        anim(vcone, [{ opacity: 1 }, { opacity: 0 }], E1 - 0.4, 0.35, { fill: "forwards" });
        if (bt.twBig) {
          set(bt.twBig, { visibility: "visible" }, tr0 - 0.05);
          anim(bt.twBig, [{ opacity: 0, scale: 3, filter: "blur(18px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], tr0 - 0.05, 0.3, { fill: "forwards" });
          anim(bt.twBig, [{ opacity: 1 }, { opacity: 0 }], nextT - 0.15, 0.12, { fill: "forwards" });
        }
        vFlash(tr0, 1, 0.5);
        cue(tr0 - 0.03, "boom", 1);
        anim(vw, [{ translate: "0 0" }, { translate: "18px -12px" }, { translate: "-14px 10px" }, { translate: "0 0" }], tr0 + 0.05, 0.3, { ease: "linear" });
        K.burst(vw, 540, CAPTOP ? 880 : 600, tr0 + 0.05, { n: 40, dist: 520, size: 16, colors: [GOLD, "#fff3cf", "#e8233f", "#fff"], sound: false });
        H_(tr0 + 0.05, () => vhost.react(tr0 + 0.05, "wow", { hold: 1.8 }));
      }
    });

    // outro
    if (OB && ctaObj) {
      const o0 = OB.start;
      set(endShot.endWrap, { opacity: 0, visibility: "hidden" }, 0);
      set(endShot.endWrap, { visibility: "visible" }, o0);
      anim(endShot.endWrap, [{ opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1 }], o0, 0.5, { ease: "spring", fill: "forwards" });
      if (endShot.f.img) K.kenBurns(endShot.f.img, o0, total - o0);
      endShot.next.forEach(({ f: g, line: l }) => {
        const t = Math.max(o0 + 0.6, l.start - 0.1);
        set(g.el, { opacity: 0 }, 0);
        anim(g.el, [{ opacity: 0 }, { opacity: 1 }], t, 0.4, { fill: "forwards" });
        if (g.img) K.kenBurns(g.img, t, total - t);
      });
      loop(endShot.f.glint, [{ translate: "-120% 0" }, { translate: "520% 0" }], o0 + 0.5, 2.6);
      vFlash(o0, 0.6, 0.3);
      cue(o0, "whoosh", 0.8);
      anim([clap, chair], [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 120px" }], o0, 0.4, { ease: "in", fill: "forwards" });
      H_(o0 + 0.1, () => vhost.place(o0 + 0.1, 0.8, ...vSpot(K.mascotSpot([], { format: "short", size: 220, zone: { x: 430, y: 760, w: 220, h: 220 } })), 1.1, "springSoft"));
      showCaps(outCaps, total);
      Object.entries(ctaObj.btns).forEach(([k, b]) => {
        const r = ctaRects[k];
        if (!r) return;
        vcur.to(b.t - 0.55, 0.45, r.x + r.w * 0.5, r.y + r.h * 0.55).click(b.t);
        H_(b.t + 0.05, () => vhost.react(b.t + 0.05, k === "subscribe" ? "love" : k === "comment" ? "hmm" : "yay"));
      });
      vcur.to(0, 0.01, 900, 2100);
      vcur.show(o0 + 0.4);
      vcur.to(o0 + 0.4, 0.6, 700, 1300);
      K.ctaBursts(ctaObj, vw);
      const sb = ctaObj.btns.subscribe;
      if (sb) {
        const box = K.$(".m-box", vhost.el);
        const bowT = sb.t + 0.8;
        if (bowT < total - 0.6) H_(bowT, () => anim(box, [{ rotate: "0deg" }, { rotate: "22deg", offset: 0.45 }, { rotate: "22deg", offset: 0.65 }, { rotate: "0deg" }], bowT, 1.0, { ease: "inOut" }));
      }
      anim(vfade, [{ opacity: 0 }, { opacity: 1 }], total - 0.5, 0.5, { ease: "linear", fill: "forwards" });
    }
    void lastClap;
    void allCapEnd;
    runHQ();
    K.finalize();
  }
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
