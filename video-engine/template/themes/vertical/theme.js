/*
 * Vertical: the shared 9:16 "hype reel" for YouTube Shorts and Reels. It renders the vertical editions of every
 * template that has no 9:16 layout of its own, in the brief's accent colour. Built for K.VERTICAL editions only.
 * Zones (1080×1920, fix plan step 3; numbers from K.zones("short") = config/design-gates.json zones.short):
 *   top margin 0–220      progress bar + beat chip only (centred)
 *   picture zone 220–1080 the picture, whole and sharp, x 60–1020 (its blurred copy stays inside the picture's box)
 *   text zone 1080–1450   one solid panel; captions, the hook headline, the number sticker and stamps sit on it,
 *                         centred in x 140–940 (symmetric, and clear of the right button strip)
 *   mascot zone 1450–1650 the owl, centred (K.mascotSpot)
 *   bottom 1650–1920 and the right 140 px from y=900 stay clear of text, faces and the owl.
 * Text-bearing beat visuals (number tiles, fact cards, lists) use the centred column x 140–940 inside the picture
 * zone; nothing with text ever sits on a picture.
 */
(async function () {
  const { anim, set, loop, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, LINES, IMG, h, esc, icon, tr, image, kenBurns } = K;
  // vertical-only template: a long edition never reaches it, but keep the page in 9:16 if it ever does
  if (!K.VERTICAL) document.body.classList.add("v");
  const TOTAL = K.total;
  const Z = K.zones("short");
  const PZ = Z.picture; // the picture zone (60, 220, 960×860)
  const TZ = Z.text_col; // the centred text column of the text zone (140–940, 1080–1450)
  const X0 = TZ.x; // text-bearing visuals: the centred column
  const X1 = TZ.x + TZ.w;
  const VW = X1 - X0;
  const CX = Z.frame.w / 2;
  // fanpulse: its scoreboard sits at the top of the picture zone (bottom edge y 308), so beat visuals and pictures
  // start under it instead of being covered by it
  const SB_BOTTOM = 308;
  const FP_TOP = B.theme && B.theme.skin === "fanpulse" ? SB_BOTTOM + 14 : 0;
  const VY = FP_TOP || PZ.y + 12;
  const VB = PZ.y + PZ.h - 12;
  const PX0 = PZ.x; // pictures: the full picture zone
  const PW = PZ.w;
  const CAP = { y: TZ.y + 16, h: TZ.h - 32 };
  const MS = Math.min(230, Z.mascot.h - 16); // the owl (with its halo) fits the 200 px mascot zone
  const POD = K.mascotSpot([PZ, Z.text], { format: "short", size: 200 });

  /* ---------- colours from the brief's accent ---------- */
  const rgb = (hex) => {
    const n = parseInt(String(hex).replace("#", "").slice(0, 6), 16) || 0x2258e5;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const lum = (c) => {
    const f = (x) => ((x /= 255) <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4));
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const mix = (a, b, p) => a.map((v, i) => Math.round(v + (b[i] - v) * p));
  const css = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
  // the trailer skin keeps its own gold instead of the brief accent (pink bars and bokeh broke the film look)
  // the championship skin keeps its stage gold too
  const ACC = rgb(B.theme && B.theme.skin === "trailer" ? "#f4c867" : B.theme && B.theme.skin === "championship" ? "#f5c542" : K.ACCENT);
  let HI = ACC;
  for (let p = 0.05; p <= 0.8 && lum(HI) < 0.3; p += 0.05) HI = mix(ACC, [255, 255, 255], p);
  const rs = document.documentElement.style;
  rs.setProperty("--acc", css(ACC));
  rs.setProperty("--acc-hi", css(HI));
  rs.setProperty("--acc-deep", css(mix(ACC, [0, 0, 0], 0.55)));
  rs.setProperty("--acc-rgb", ACC.join(","));

  /* ---------- skin: the look of the template this video came from (see SKINS in theme.css) ---------- */
  const SKIN_OF = {
    comic: "paper", magazine: "paper", canvas: "paper", timeline: "paper", dossier: "paper",
    newsroom: "broadcast", broadcast: "broadcast", arena: "broadcast",
    terminal: "terminal", trader: "terminal",
    aurora: "glass", keynote: "glass", deck: "glass", workspace: "glass", expo: "glass", social: "glass", cover: "glass",
    atlas: "neon", premiere: "neon", streamer: "neon",
    trailer: "trailer",
    fanpulse: "fanpulse",
    firstday: "firstday",
    championship: "championship",
  };
  const SKIN = (B.theme && B.theme.skin && SKIN_OF[B.theme.skin]) || K.pick("skin", ["neon", "glass", "broadcast", "paper", "terminal"]);
  document.documentElement.classList.add("skin-" + SKIN);

  const pick = (...slots) => slots.find((k) => k && IMG[k]) || null;
  /* pictures per spoken line: line.pics from the pipeline (src/shortpics.ts: own picture numbers first, then the run's
     matching pictures, a new one every ~3 s), else the line's own [n] */
  const PICS = {};
  [...(B.hook || []), ...B.sections.flatMap((s) => s.lines || []), ...(B.outro || [])].forEach((l) => {
    PICS[l.id] = [].concat(l.pics && l.pics.length ? l.pics : l.slot || []).filter((k) => k && IMG[k]);
  });
  const picsOf = (id) => PICS[id] || [];
  /** where a cover crop keeps the subject: portraits keep the head (upper part), wide shots stay a little above centre */
  const focusPos = (slot) => {
    const ar = K.imageAR(slot);
    return ar < 0.95 ? "50% 18%" : ar < 1.25 ? "50% 28%" : "50% 40%";
  };
  const place = (el, x, y, w, hh) => {
    if (x != null) el.style.left = Math.round(x) + "px";
    if (y != null) el.style.top = Math.round(y) + "px";
    if (w != null) el.style.width = Math.round(w) + "px";
    if (hh != null) el.style.height = Math.round(hh) + "px";
    return el;
  };
  function words(parent, line, cls) {
    return line.tokens.map((tk, i) => {
      const sp = h("span", cls + (tk.em ? " em" : ""), parent);
      sp.textContent = tk.w;
      if (i < line.tokens.length - 1) parent.appendChild(document.createTextNode(" "));
      return sp;
    });
  }
  /** a picture frame shaped like the picture (whole picture, never cropped) */
  function frame(slot, parent, maxW, maxH, cls = "", o = {}) {
    const ar = K.imageAR(slot);
    let w = maxW;
    let hh = w / ar;
    if (hh > maxH) ((hh = maxH), (w = hh * ar));
    if (w < maxW * (o.minW ?? 0.5)) w = maxW * (o.minW ?? 0.5);
    if (hh < maxH * (o.minH ?? 0.42)) hh = maxH * (o.minH ?? 0.42);
    const el = h("div", "vt-frame " + cls, parent);
    el.style.width = Math.round(w) + "px";
    el.style.height = Math.round(hh) + "px";
    const img = image(slot, el, "vt-fimg", { credit: o.credit });
    return { el, img, w: Math.round(w), h: Math.round(hh) };
  }
  function initialsTile(parent, name, cls = "") {
    return h("div", "vt-ini " + cls, parent, `<b>${esc(K.initials(name || B.topic))}</b>`);
  }
  /** count a number in el ("$45 billion", "+4.2%") — several runs allowed (the hook counts twice) */
  function counter(el, text, runs) {
    const m = String(text).match(/^([^\d]*)([\d,]*\.?\d+)(.*)$/);
    if (!m) {
      el.textContent = text;
      return false;
    }
    const target = parseFloat(m[2].replace(/,/g, ""));
    const dec = (m[2].split(".")[1] || "").length;
    const comma = m[2].includes(",");
    const fmt = (v) => {
      let s2 = v.toFixed(dec);
      if (comma) s2 = Number(s2).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
      return m[1] + s2 + m[3];
    };
    hook((t) => {
      let run = null;
      for (const r of runs) if (t >= r[0]) run = r;
      el.textContent = fmt(run ? target * easeOut(prog(t, run[0], run[0] + run[1])) : 0);
    });
    return true;
  }

  /* ================= layers ================= */
  const stage = K.$("#stage");
  const bg = h("div", "vt-bg", stage);
  const glowA = h("div", "vt-glow ga", bg);
  const glowB = h("div", "vt-glow gb", bg);
  const redGlow = h("div", "vt-glow gr", bg);
  const bdLayer = h("div", "vt-bdl", stage);
  const floor = h("div", "vt-floor see-through qa-skip", stage);
  K.particles(stage, { n: 26, kind: "bokeh", min: 8, max: 26, colors: [css(ACC), "#ffffff", css(HI)], period: 9, drift: 220, rise: 260, seed: "vt-bokeh" });
  K.particles(stage, { n: 30, kind: "spark", min: 3, max: 7, colors: ["#ffffff", css(HI)], period: 5, drift: 120, rise: 420, seed: "vt-spark" });
  const shakeEl = h("div", "vt-shake", stage);
  // the text zone's solid panel: every caption, the hook headline, the number sticker and the stamps sit on it
  place(h("div", "vt-panel", shakeEl), Z.text.x, Z.text.y + 10, Z.text.w, Z.text.h - 16);
  const visLayer = h("div", "vt-visl", shakeEl);
  const picLayer = h("div", "vt-picl", shakeEl);
  const stampLayer = h("div", "vt-stl", shakeEl);
  const tcLayer = h("div", "vt-tcl", shakeEl);
  const capLayer = h("div", "vt-capl", shakeEl);
  const topLayer = h("div", "vt-top", shakeEl);
  const pod = h("div", "vt-pod see-through qa-skip", shakeEl);
  pod.innerHTML = `<div class="vt-floorglow"></div><div class="vt-podglow"></div>
    <svg class="vt-ring r1" viewBox="0 0 340 340"><circle cx="170" cy="170" r="160" fill="none" stroke-width="5" stroke-dasharray="18 14" stroke-linecap="round"/></svg>
    <svg class="vt-ring r2" viewBox="0 0 340 340"><circle cx="170" cy="170" r="146" fill="none" stroke-width="2.5" stroke-dasharray="3 9" stroke-linecap="round"/></svg>`;
  const podRing1 = K.$(".r1", pod);
  const podRing2 = K.$(".r2", pod);
  const podGlow = K.$(".vt-podglow", pod);
  const mwrap = h("div", "vt-mwrap", shakeEl);
  const host = K.mascot(mwrap, { size: MS });
  const flash = h("div", "vt-flash see-through qa-skip", stage);
  const cur = K.cursor(stage, { x: 1000, y: 2050, fill: "#ffffff", stroke: "#111111" });

  /* progress bar: one segment per block (retention cue) */
  const HK = T("hook");
  const OU = T("outro");
  const secBlocks = B.sections.map((s, i) => T(`sec-${i}`));
  const blocks = [HK, ...secBlocks, OU].filter(Boolean);
  const progEl = h("div", "vt-prog", topLayer);
  const span0 = blocks[0].start;
  const span1 = TOTAL;
  const segs = blocks.map((b) => {
    const sg = h("div", "seg", progEl);
    sg.style.flex = `${Math.max(0.5, b.end - b.start)} 1 0`;
    return { b, f: h("i", "", sg) };
  });

  /* beat chip (top-left, under the progress bar) */
  function chip(label, ic, count) {
    const c = h("div", "vt-chip", topLayer);
    h("i", "vt-chip-ic", c, icon(ic));
    const lb = h("span", "vt-chip-lb", c, esc(label));
    if (count) h("em", "vt-chip-n", c, esc(count));
    return { c, lb };
  }

  /* ================= captions: big centred karaoke for every spoken word ================= */
  const caps = [];
  function chunkTokens(toks, maxC = 26) {
    const out = [];
    let curC = [];
    let len = 0;
    toks.forEach((tk, i) => {
      const wl = tk.w.length;
      if (curC.length && len + 1 + wl > maxC) {
        out.push(curC);
        curC = [];
        len = 0;
      }
      len += (curC.length ? 1 : 0) + wl;
      curC.push(i);
      if (/[.!?;:,।]$/.test(tk.w) && len >= maxC * 0.42 && i < toks.length - 1) {
        out.push(curC);
        curC = [];
        len = 0;
      }
    });
    if (curC.length) out.push(curC);
    // no lonely last word
    if (out.length > 1) {
      const last = out[out.length - 1];
      const prev = out[out.length - 2];
      const lenOf = (c) => c.reduce((a, i) => a + toks[i].w.length + 1, 0);
      if (last.length === 1 && lenOf(prev) + lenOf(last) <= maxC + 10) out.splice(out.length - 2, 2, prev.concat(last));
    }
    return out;
  }
  function captionLine(line) {
    chunkTokens(line.tokens).forEach((idx, c) => {
      const box = h("div", "vt-cap", capLayer);
      place(box, X0, CAP.y, VW, CAP.h);
      const inn = h("div", "vt-cap-in", box);
      const hl = h("div", "vt-cap-hl see-through", inn);
      const toks = idx.map((i) => line.tokens[i]);
      const spans = toks.map((tk, k) => {
        const sp = h("span", "vt-w" + (tk.em ? " em" : ""), inn);
        sp.textContent = tk.w;
        if (k < toks.length - 1) inn.appendChild(document.createTextNode(" "));
        return sp;
      });
      caps.push({ box, inn, hl, spans, toks, line, tIn: c === 0 ? line.start - 0.14 : toks[0].s - 0.06 });
    });
  }
  /** a highlight pill that glides from word to word as it is spoken */
  function glide(hl, spans, toks, tA, tB, pad = [12, 2]) {
    const bx = spans.map((sp) => ({ x: sp.offsetLeft - pad[0], y: sp.offsetTop - pad[1], w: sp.offsetWidth + pad[0] * 2, h: sp.offsetHeight + pad[1] * 2 }));
    hook((t) => {
      if (t < tA || t > tB) {
        hl.style.opacity = 0;
        return;
      }
      let k = -1;
      for (let i = 0; i < toks.length; i++) if (toks[i].s - 0.03 <= t) k = i;
      if (k < 0 || t > toks[toks.length - 1].e + 0.35) {
        hl.style.opacity = 0;
        return;
      }
      const a = bx[k];
      const nx = bx[k + 1];
      const nt = toks[k + 1];
      let b = a;
      if (nx && nt && Math.abs(nx.y - a.y) < 6) {
        const p = easeInOut(prog(t, nt.s - 0.1, nt.s - 0.03));
        b = { x: lerp(a.x, nx.x, p), y: a.y, w: lerp(a.w, nx.w, p), h: a.h };
      }
      hl.style.opacity = 1;
      hl.style.left = b.x.toFixed(1) + "px";
      hl.style.top = b.y.toFixed(1) + "px";
      hl.style.width = b.w.toFixed(1) + "px";
      hl.style.height = b.h.toFixed(1) + "px";
    });
  }
  /* ================= motion helpers ================= */
  function shake(t, amp = 16, dur = 0.42) {
    const r = rand(K.hash("shake" + t.toFixed(3)));
    const kf = [{ translate: "0px 0px" }];
    for (let k = 1; k < 8; k++) {
      const a = amp * (1 - k / 8);
      kf.push({ translate: `${((r() - 0.5) * 2 * a).toFixed(1)}px ${((r() - 0.5) * 2 * a).toFixed(1)}px` });
    }
    kf.push({ translate: "0px 0px" });
    anim(shakeEl, kf, t, dur, { ease: "linear" });
  }
  function flashAt(t, o = 0.85, d = 0.45) {
    anim(flash, [{ opacity: 0 }, { opacity: o, offset: 0.12 }, { opacity: 0 }], t, d, { ease: "out" });
  }
  let lastReact = -9;
  function react(t, kind, force) {
    if (!force && t - lastReact < 1.05) {
      host.hop(t);
      return;
    }
    lastReact = t;
    host.react(t, kind);
    anim(podGlow, [{ opacity: 0.55, scale: 1 }, { opacity: 1, scale: 1.25 }, { opacity: 0.55, scale: 1 }], t, 0.6, { ease: "out" });
  }
  const sadWords = /\b(ouch|red|yikes|bad|down|fell|fall|drop|not the|oops|worst|loss|lost|crash|sink)/i;

  /* ================= scenes ================= */
  const scenes = [];
  function scene(cls) {
    const e = h("div", "vt-scene " + cls, visLayer);
    scenes.push(e);
    return e;
  }
  // no full-frame blurred backdrop any more (fix plan step 3: a blurred copy only fills the rest of its own
  // picture's box); the frame shows the skin's background
  function backdrop() {
    return null;
  }

  /* ---------- hook: flash, hero punch-in, headline slam, number sticker, owl bursts in ---------- */
  const hk = scene("vt-hook");
  // the hero's pictures (brief "hero: Name | 1, 14"): the Short opens on one when the first line names it
  const HERO_SLOTS = new Set(
    String(B.hero || "")
      .split("|")[1]
      ?.split(",")
      .map((x) => x.trim())
      .filter((k) => k && IMG[k]) || []
  );
  const firstPics = HK.lines[0] ? picsOf(HK.lines[0].id) : [];
  const heroSlot = pick(firstPics.find((k) => HERO_SLOTS.has(k)) || firstPics[0] || null, "story", "topic", "portrait", "gallery-0", "trends");
  const L1 = HK.lines[0];
  const L2 = HK.lines[1];
  const L3 = HK.lines[2];
  const headBox = place(h("div", "vt-head", hk), X0, CAP.y, VW, CAP.h); // on the text panel, never on the picture
  const headIn = h("div", "vt-head-in", headBox);
  const headHl = h("div", "vt-head-hl see-through", headIn);
  const headSpans = L1 ? words(headIn, L1, "vt-hw") : [];
  // the number sticker shows the fact the second hook line says ("moved to 31 December" → "31 Dec"), else facts[1]
  const lineSays = (L, big) => {
    const n = (String(big).replace(/,(?=\d)/g, "").match(/\d+(\.\d+)?/) || [])[0];
    const txt = L ? L.tokens.map((x) => x.w).join(" ").replace(/,(?=\d)/g, "") : "";
    return !!n && new RegExp(`(^|[^\\d.])${n.replace(".", "\\.")}(?![\\d])`).test(txt);
  };
  const fact = (B.facts || []).find((f) => f && f.big && lineSays(L2, f.big)) || (B.facts || [])[1];
  let stk = null;
  if (fact && fact.big) {
    stk = h("div", "vt-stk " + (fact.tone || "flat"), hk);
    place(stk, CX - 360, TZ.y + 14, 720, 168); // top of the text panel while the number is spoken
    stk.innerHTML = `<div class="vt-stk-big"></div><div class="vt-stk-small">${esc(fact.small || "")}</div>`;
  }
  const stkBig = stk && K.$(".vt-stk-big", stk);
  const stkSmall = stk && K.$(".vt-stk-small", stk);
  if (stkBig) stkBig.textContent = fact.big;
  const tape = h("div", "vt-tape see-through qa-skip", hk);
  const tapeTxt = `⚡ ${tr("Plot twist").toUpperCase()} ⚡ ${tr("Plot twist").toUpperCase()} `.repeat(4);
  tape.innerHTML = `<svg width="1400" height="120" viewBox="0 0 1400 120"><g class="tp"><text x="0" y="82">${esc(tapeTxt)}</text><text x="1400" y="82">${esc(tapeTxt)}</text></g></svg>`;
  const hookChip = chip(`${tr("LIVE")} · ${B.dateShort || ""}`.replace(/ · $/, ""), "bolt");
  hookChip.c.classList.add("live");

  /* ---------- fanpulse skin: a compact match scoreboard in the chip row (team A | LIVE · beat + FAN PULSE meter |
     team B), the meter swinging toward the team each line names (K.fanPulse, same logic as the 16:9 fanpulse);
     opens with a VS beat. The beat chip moves into the scoreboard's centre. No numbers, no scores. ---------- */
  const FPV = SKIN === "fanpulse" ? K.fanPulse() : null;
  const CHIP_LB_W = 560; // fanpulse too: its chip sits centred in the top margin, above the scoreboard
  const VS_END = 1.3; // the VS beat in the scoreboard's centre, then the LIVE chip + meter take over
  let fpb = null;
  if (FPV) {
    const sbx = place(h("div", "vt-fp", topLayer), X0, SB_BOTTOM - 86, VW, 86);
    const team = (k) => {
      const el = h("div", "vt-fp-team " + (k ? "b" : "a"), sbx);
      h("i", "vt-fp-crest see-through qa-skip", el);
      const n = h("div", "vt-fp-tn", el, esc(FPV.SHORT[k]));
      return { el, n };
    };
    const A = team(0);
    const Bt = team(1);
    const live = h("div", "vt-fp-live see-through qa-skip", sbx);
    const liveDot = h("i", "", live);
    const meter = h("div", "vt-fp-meter see-through qa-skip", sbx);
    const mA = h("div", "vt-fp-mfill a", meter);
    const mB = h("div", "vt-fp-mfill b", meter);
    const knot = h("div", "vt-fp-knot", meter);
    h("div", "vt-fp-mtick", meter);
    const vs = h("div", "vt-fp-vs", sbx, "VS");
    fpb = { sbx, A, B: Bt, live, liveDot, meter, mA, mB, knot, vs };
  }
  /** fanpulse scoreboard geometry: both team names whole (one line, else two lines, else the team's short code),
   *  both chips as wide as the wider name, the meter / VS / LIVE dot in the room left between them */
  function layoutScoreboard() {
    const { sbx, A, B: Bt, live, meter, vs } = fpb;
    const GAP = 16;
    const METER_MIN = 140;
    const PADX = 16 * 2 + 18 + 12; // chip padding + crest + gap
    const TMAX = Math.floor((VW - METER_MIN - 2 * GAP) / 2 - PADX);
    const code = (name) => {
      const ws = String(name).trim().split(/\s+/).filter(Boolean);
      return (ws.length > 1 ? ws.map((w) => w[0]).join("") : ws[0].slice(0, 3)).toUpperCase();
    };
    const textW = (el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return Math.ceil(r.getBoundingClientRect().width);
    };
    const fitName = (tm, k) => {
      const n = tm.n;
      n.style.maxWidth = "none";
      n.style.width = "auto";
      n.style.whiteSpace = "nowrap";
      K.fit(n, { min: 42, max: 44, maxH: 56, maxW: TMAX });
      if (n.scrollWidth <= TMAX + 1) return { w: textW(n), lines: 1 };
      n.style.whiteSpace = "normal";
      n.style.lineHeight = "1";
      n.style.width = TMAX + "px";
      K.fit(n, { min: 42, max: 44, maxH: 92, maxW: TMAX });
      if (n.scrollWidth <= TMAX + 1 && n.scrollHeight <= 93) {
        // shrink the box to the longest line so the chip hugs the name
        let w = 0;
        const r = document.createRange();
        r.selectNodeContents(n);
        for (const q of r.getClientRects()) w = Math.max(w, Math.ceil(q.width));
        n.style.width = Math.min(TMAX, w) + "px";
        return { w: Math.min(TMAX, w), lines: 2 };
      }
      n.textContent = code(FPV.TEAMS[k]);
      n.style.whiteSpace = "nowrap";
      n.style.lineHeight = "";
      n.style.width = "auto";
      K.fit(n, { min: 42, max: 44, maxH: 56, maxW: TMAX });
      return { w: textW(n), lines: 1 };
    };
    const fa = fitName(A, 0);
    const fb = fitName(Bt, 1);
    const bw = Math.max(200, Math.max(fa.w, fb.w) + PADX + 2);
    const bh = Math.max(86, Math.max(A.n.offsetHeight, Bt.n.offsetHeight) + 7 + 18);
    [A.el, Bt.el].forEach((el) => place(el, null, null, bw, bh));
    place(sbx, null, SB_BOTTOM - bh, null, bh); // a taller (two-line) board grows upward, never over the pictures
    const mx = bw + GAP;
    const mw = VW - 2 * mx;
    place(meter, mx, Math.round(bh / 2 - 7), mw);
    place(vs, mx, 0, mw, bh);
    place(live, mx, Math.round(bh / 2 - 36));
  }
  if (heroSlot) backdrop(heroSlot);

  /* ---------- beats ---------- */
  const BUILD = {};

  /* every other beat (story, coverage, profile, people, numbers, twist, watch, drivers, gallery) puts its numbers,
     names and facts on cards in the text panel (vt-card, top half; the caption moves under it meanwhile) while the
     picture track keeps a picture in the picture zone: text never sits on a picture, and the picture never gives way
     to a text card. Each card is shown when the line carrying its cue starts, else the beat's cards take turns. */
  function cardsOf(s) {
    const v = s.visual || {};
    const out = [];
    const tone = (t) => (t === "up" || t === "down" ? t : "flat");
    if (s.kind === "numbers") (v.stats || []).slice(0, 4).forEach((st, k) => out.push({ key: `stat-${k}`, big: st.big, small: tr(st.small || ""), tone: tone(st.tone), count: true, react: st.tone === "down" ? "oops" : k === 0 ? "money" : "fire" }));
    else if (s.kind === "twist") out.push({ key: "twist", kicker: tr(v.kicker || "Plot twist"), big: v.big || "", small: v.small || "", tone: tone(v.tone), count: true, slot: v.slot, twist: true });
    else if (s.kind === "people") (v.people || []).slice(0, 6).forEach((p, k) => out.push({ key: `person-${k}`, big: p.name, small: p.role || "", slot: p.slot, react: k === 0 ? "love" : "yay" }));
    else if (s.kind === "profile") (v.facts || []).slice(0, 5).forEach((f, k) => out.push({ key: `fact-${k}`, kicker: tr(f.label || ""), big: f.value, slot: k === 0 ? v.image : null }));
    else if (s.kind === "watch") (v.items || []).slice(0, 3).forEach((it, k) => out.push({ key: `watch-${k}`, kicker: `${k + 1}`, big: it.title || "", react: "hmm" }));
    else if (s.kind === "drivers")
      (v.drivers || []).slice(0, 3).forEach((d, k) => out.push({ key: `driver-${k}`, kicker: d.category || "", big: d.title || "", tone: d.tone === "pressure" ? "down" : d.tone === "support" ? "up" : "flat", slot: K.anySlot(`driver-${k}`, k + 1), react: "hmm" }));
    else if (s.kind === "gallery")
      (v.items || [])
        .filter((it) => it.slot && IMG[it.slot])
        .slice(0, 6)
        .forEach((it, k) => out.push({ key: `pic-${k}`, big: it.title || "", small: [it.source, it.ago].filter(Boolean).join(" · "), slot: it.slot, quiet: !it.title }));
    else {
      const lead = v.lead || {};
      if (v.outlets) out.push({ key: "coverage", kicker: lead.source || "", big: String(v.outlets), small: tr("outlets"), count: true, react: "wow" });
      else if (lead.title) out.push({ key: "lead", kicker: tr("Top story"), big: lead.title, small: [lead.source, lead.ago].filter(Boolean).join(" · ") });
    }
    return out.filter((c) => c.quiet || c.big || c.small);
  }

  BUILD.market = (s, sc) => {
    const v = s.visual || {};
    const o = { backdrop: pick("market", "story", "topic"), reveal: {}, fits: [], bursts: [] };
    const up = (v.changePct || 0) >= 0;
    const card = place(h("div", `vt-mkt ${up ? "up" : "down"}`, sc), X0, VY + 4, VW, 716);
    const head = h("div", "vt-mhead", card);
    h("div", "vt-sym", head, esc(v.symbol || B.topic));
    const pill = h("div", `vt-chg ${up ? "up" : "down"}`, head, `${icon(up ? "up" : "down")}<span>0.00%</span>`);
    const pcEl = K.$("span", pill);
    h("div", "vt-msub", card, esc(tr(v.seriesLabel || "3 months")));
    const price = h("div", "vt-price", card, K.fmtMoney(v.price || 0, v.currency));
    const CWd = 800;
    const CHt = 270;
    const pts = v.series && v.series.length > 1 ? v.series : [v.prevClose || 0, v.price || 0];
    const mn = Math.min(...pts, v.prevClose || pts[0]);
    const mx = Math.max(...pts, v.prevClose || pts[0]);
    const X = (k) => (k / (pts.length - 1)) * CWd;
    const Y = (p) => CHt - ((p - mn) / (mx - mn || 1)) * CHt;
    const d = pts.map((p, k) => `${k ? "L" : "M"}${X(k).toFixed(1)},${Y(p).toFixed(1)}`).join("");
    const gid = "vtg" + K.hash(s.id);
    const chart = h("div", "vt-chart", card);
    chart.innerHTML = `<svg width="${CWd}" height="${CHt}" viewBox="0 0 ${CWd} ${CHt}" style="overflow:visible">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${up ? "#3ddc84" : "#ff4d5e"}" stop-opacity=".45"/><stop offset="1" stop-color="${up ? "#3ddc84" : "#ff4d5e"}" stop-opacity="0"/></linearGradient></defs>
      <line x1="0" x2="${CWd}" y1="${Y(v.prevClose || pts[0]).toFixed(1)}" y2="${Y(v.prevClose || pts[0]).toFixed(1)}" class="prev"/>
      <path class="area" d="${d}L${CWd},${CHt}L0,${CHt}Z" fill="url(#${gid})"/>
      <path class="ln" d="${d}" fill="none"/>
      <circle class="dot" cx="${X(pts.length - 1).toFixed(1)}" cy="${Y(pts[pts.length - 1]).toFixed(1)}" r="11"/>
      <circle class="dotp" cx="${X(pts.length - 1).toFixed(1)}" cy="${Y(pts[pts.length - 1]).toFixed(1)}" r="11"/></svg>`;
    const ln = K.$(".ln", chart);
    const area = K.$(".area", chart);
    const dot = K.$(".dot", chart);
    const dotp = K.$(".dotp", chart);
    const has52 = v.low52 && v.high52;
    const lo = has52 ? v.low52 : v.dayLow || mn;
    const hi = has52 ? v.high52 : v.dayHigh || mx;
    const rg = h("div", "vt-range", card);
    h("div", "vt-rl", rg, esc(tr(has52 ? "52-week range" : "Today's range")));
    const tr2 = h("div", "vt-rtrack", rg);
    const mk = h("i", "vt-rmk", tr2);
    const mkLeft = clamp(((v.price - lo) / (hi - lo || 1)) * 100, 2, 98);
    h("div", "vt-rlo", rg, K.fmtMoney(lo, v.currency));
    h("div", "vt-rhi", rg, K.fmtMoney(hi, v.currency));
    o.fits.push(() => K.fit(price, { min: 60, max: 132, maxH: 150, maxW: 800 }));
    let drawn = false;
    o.reveal.chart = (t) => {
      if (drawn) return;
      drawn = true;
      const L = ln.getTotalLength();
      ln.style.strokeDasharray = L;
      anim(ln, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], t, 1.6, { ease: "inOut" });
      anim(area, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], t, 1.6, { ease: "inOut" });
      [dot, dotp].forEach((c) => ((c.style.transformBox = "fill-box"), (c.style.transformOrigin = "center")));
      anim(dot, [{ opacity: 0, scale: 0 }, { opacity: 1, scale: 1 }], t + 1.5, 0.3, { ease: "spring" });
      set(dotp, { opacity: 0 }, 0);
      loop(dotp, [{ scale: 1, opacity: 0.9 }, { scale: 3.4, opacity: 0 }], t + 1.7, 1.2, { ease: "out", fill: "forwards" });
      const p0 = v.prevClose || v.price;
      hook((tt) => {
        const q = easeInOut(prog(tt, t, t + 1.6));
        price.textContent = K.fmtMoney(lerp(p0, v.price || 0, q), v.currency);
        pcEl.textContent = (up ? "+" : "−") + Math.abs(lerp(0, v.changePct || 0, q)).toFixed(2) + "%";
      });
      cue(t + 0.1, "rise", 0.8);
      cue(t + 1.55, "boom", 0.5);
      shake(t + 1.6, 8, 0.3);
      react(t + 1.6, up ? "money" : "oops", true);
    };
    let ranged = false;
    o.reveal.range = (t) => {
      if (ranged) return;
      ranged = true;
      anim(mk, [{ left: "50%", opacity: 0 }, { opacity: 1, offset: 0.2 }, { left: mkLeft + "%", opacity: 1 }], t, 1.0, { ease: "springSoft" });
      cue(t, "tick", 0.6);
    };
    ["compare", "volume", "income"].forEach((k) => (o.reveal[k] = (t) => anim(card, [{ scale: 1 }, { scale: 1.025 }, { scale: 1 }], t, 0.5, { ease: "inOut" })));
    o.enter = (tV, tEnd, cued) => {
      set(mk, { left: mkLeft + "%", opacity: 0 }, 0);
      anim(card, [{ opacity: 0, translate: "0 300px", rotate: "6deg" }, { opacity: 1, translate: "0 0", rotate: "0deg" }], tV, 0.5, { ease: "out" });
      cue(tV, "whoosh", 0.8);
      if (!cued.has("chart")) o.reveal.chart(tV + 0.3);
      if (!cued.has("range")) o.reveal.range(tV + 2.0);
      price.textContent = K.fmtMoney(v.prevClose || v.price || 0, v.currency);
    };
    return o;
  };

  BUILD.trends = (s, sc) => {
    const v = s.visual || {};
    const o = { backdrop: pick("trends", "topic", "story"), reveal: {}, fits: [], bursts: [] };
    const q = String((v.searches || [])[0] || B.topic).toLowerCase();
    const sb = place(h("div", "vt-search", sc), X0, VY + 6, VW, 106);
    sb.insertAdjacentHTML("beforeend", icon("search"));
    const sq = h("span", "vt-sq", sb, esc(q));
    const caret = h("i", "vt-caret", sb);
    const themes = (v.themes || []).slice(0, 5);
    const max = Math.max(1, ...themes.map((x) => x.count || 0));
    const rows = themes.map((th, k) => {
      const r = place(h("div", "vt-bar" + (k === 0 ? " top" : ""), sc), X0, VY + 140 + k * 114, VW, 96);
      const f = h("i", "vt-bfill", r);
      f.style.width = `${Math.max(18, ((th.count || 0) / max) * 100)}%`;
      const lb = h("span", "vt-bl", r, (k === 0 ? icon("fire") : "") + `<em>${esc(th.term)}</em>`);
      const nn = h("b", "vt-bn", r, String(th.count || 0));
      o.fits.push(() => K.fit(K.$("em", lb), { min: 42, max: 44, maxH: 60, maxW: VW - 200 - (k === 0 ? 52 : 0) }));
      return { r, f, nn, count: th.count || 0 };
    });
    o.fits.push(() => K.fit(sq, { min: 42, max: 48, maxH: 64, maxW: VW - 140 }));
    let typed = false;
    o.reveal.search = (t) => {
      if (typed) return;
      typed = true;
      const step = Math.min(0.07, 1.1 / Math.max(1, q.length));
      hook((tt) => (sq.textContent = q.slice(0, Math.floor(clamp((tt - t) / step, 0, q.length)))));
      for (let k = 0; k < q.length; k += 2) cue(t + k * step, "key", 0.5);
      anim(sb, [{ scale: 1 }, { scale: 1.03 }, { scale: 1 }], t + q.length * step, 0.4, { ease: "out" });
    };
    let barsOn = false;
    o.reveal.bars = (t) => {
      if (barsOn) return;
      barsOn = true;
      rows.forEach((r, k) => {
        const a = t + k * 0.16;
        anim(r.r, [{ opacity: 0, translate: "-160px 0" }, { opacity: 1, translate: "0 0" }], a, 0.35, { ease: "out" });
        anim(r.f, [{ scale: "0 1" }, { scale: "1 1" }], a + 0.1, 0.8, { ease: "out" });
        counter(r.nn, String(r.count), [[a + 0.1, 0.8]]);
        cue(a, "tick", 0.45);
      });
      if (rows[0]) {
        o.bursts.push([t + 0.9, rows[0].r]);
        react(t + 0.9, "fire");
      }
    };
    o.reveal["bar-0"] = (t) => {
      o.reveal.bars(t);
      if (rows[0]) anim(rows[0].r, [{ scale: 1 }, { scale: 1.05 }, { scale: 1 }], t + 0.2, 0.5, { ease: "out" });
    };
    o.enter = (tV, tEnd, cued) => {
      rows.forEach((r) => set(r.r, { opacity: 0 }, 0));
      anim(sb, [{ opacity: 0, scale: 0.7, translate: "0 -60px" }, { opacity: 1, scale: 1, translate: "0 0" }], tV, 0.4, { ease: "spring" });
      loop(caret, [{ opacity: 1 }, { opacity: 0 }], 0, 0.9, { ease: "linear" });
      hook((tt) => (tt < tV ? (sq.textContent = "") : null));
      if (!cued.has("search")) o.reveal.search(tV + 0.2);
      if (!cued.has("bars") && !cued.has("bar-0")) o.reveal.bars(tV + 0.7);
    };
    return o;
  };

  const TC = { x: Z.text.x, y: Z.text.y + 10, w: Z.text.w, h: Z.text.h - 16 }; // the text panel's box
  const beats = B.sections.map((s, i) => {
    const sc = scene("vt-beat vt-" + s.kind);
    const bt = BUILD[s.kind] ? BUILD[s.kind](s, sc) : { backdrop: null, reveal: {}, fits: [], bursts: [], enter() {}, cards: cardsOf(s) };
    bt.s = s;
    bt.i = i;
    bt.sc = sc;
    bt.blk = secBlocks[i];
    const secPic = s.lines.map((l) => picsOf(l.id)[0]).find(Boolean);
    bt.bd = secPic || bt.backdrop ? backdrop(secPic || bt.backdrop) : null;
    bt.chip = chip(s.label || s.kind, K.KIND_ICON[s.kind] || "news", `${i + 1}/${B.sections.length}`);
    // title card: the spoken kicker slams in on a wipe over the text panel (the picture above stays on screen)
    const tc = place(h("div", `vt-tc vt-tc${i % 4}` + (s.kind === "twist" ? " vt-tc-twist" : ""), tcLayer), TC.x, TC.y, TC.w, TC.h);
    h("div", "vt-tc-stripes see-through", tc);
    tc.insertAdjacentHTML("beforeend", `<svg class="vt-tc-num" viewBox="0 0 1080 700"><text x="540" y="560" text-anchor="middle">${String(i + 1).padStart(2, "0")}</text></svg>`);
    const tt = place(h("div", "vt-tt", tc), X0 - TC.x, 12, VW, TC.h - 24);
    const ttIn = h("div", "vt-tt-in", tt);
    const ttHl = h("div", "vt-tt-hl see-through", ttIn);
    const tl = LINES[s.title.id];
    bt.tc = tc;
    bt.tl = tl;
    bt.ttIn = ttIn;
    bt.ttHl = ttHl;
    bt.ttSpans = words(ttIn, tl, "vt-tw");
    return bt;
  });

  /* ---------- outro: the shared CTA in this look ---------- */
  const ouSc = scene("vt-out");
  /* every Short sends viewers on to the long video (owner rule 2026-12-21): a "watch the full video" card over the
     CTA buttons, its arrow pointing down-left at the related-video link YouTube shows under the Short */
  const endHead = h("div", "vt-endhead vt-fullvid", ouSc);
  const fvArrow = h("i", "vt-fv-arrow see-through qa-skip", endHead, `<svg viewBox="0 0 64 64"><path d="M50 14 18 46M18 22v24h24" fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
  const fvTx = h("div", "vt-fv-tx", endHead);
  const fvTitle = h("div", "vt-fv-t", fvTx, esc(tr("Watch the full video")));
  const fvSub = h("div", "vt-fv-s", fvTx, esc(tr("Full video on the channel")));
  h("i", "vt-fv-play see-through qa-skip", endHead, icon("play"));
  const CTA_X = X0;
  const cta = K.cta(ouSc, { x: CTA_X, y: 470, w: VW });
  const outChip = chip(B.channel, "play");

  /* ---------- captions for every spoken line not already shown as big type ---------- */
  const skip = new Set();
  if (L1) skip.add(L1.id);
  B.sections.forEach((s) => {
    skip.add(s.title.id);
    s.lines.forEach((l) => (l.cue === "punch" || l.cue === "next") && skip.add(l.id));
  });
  [HK, ...secBlocks, OU].forEach((b) => b && b.lines.forEach((l) => !skip.has(l.id) && captionLine(l)));

  /* punch stamps (and "up next" cards) */
  const stamps = [];
  B.sections.forEach((s, i) =>
    s.lines.forEach((l, k) => {
      if (l.cue !== "punch" && l.cue !== "next") return;
      const L = LINES[l.id];
      const st = place(h("div", "vt-stamp " + l.cue, stampLayer), X0, CAP.y, VW, CAP.h); // on the text panel
      const inn = h("div", "vt-stamp-in", st);
      if (l.cue === "next") h("div", "vt-stamp-k", inn, esc(tr("Up next")));
      const tx = h("div", "vt-stamp-tx", inn);
      const spans = words(tx, L, "vt-sw");
      const nextL = s.lines[k + 1] ? LINES[s.lines[k + 1].id] : null;
      stamps.push({ st, inn, tx, spans, L, i, s, cue: l.cue, tEnd: nextL ? nextL.start - 0.15 : null });
    })
  );

  /* beat cards: when each shows (its cue line, else the beat's cards in turn), never over a punch / up-next stamp */
  const beatTimes = (s) => {
    const tl = LINES[s.title.id];
    return { tl, tOut: tl.end + 0.12, tV: s.kind === "twist" ? tl.end + 0.25 : tl.end + 0.14 };
  };
  const stampWin = stamps.map((p) => [p.L.start - 0.1, p.tEnd != null ? p.tEnd : beats[p.i].blk.end + 0.2]);
  const cards = [];
  const picHints = []; // { t, slot }: a card's own picture, wanted on screen while it shows
  beats.forEach((bt) => {
    if (!bt.cards || !bt.cards.length) return;
    const { s, blk } = bt;
    const { tV } = beatTimes(s);
    const end = blk.end - 0.12;
    const cuedAt = new Map();
    s.lines.forEach((l) => l.cue && !cuedAt.has(l.cue) && cuedAt.set(l.cue, Math.max(tV + 0.05, LINES[l.id].start - 0.1)));
    const step = Math.max(2.4, (end - tV) / bt.cards.length);
    const list = bt.cards.map((c, k) => ({ ...c, bt, t0: cuedAt.has(c.key) ? cuedAt.get(c.key) : tV + 0.05 + k * step }));
    list.sort((a, b) => a.t0 - b.t0);
    for (let k = 1; k < list.length; k++) list[k].t0 = Math.max(list[k].t0, list[k - 1].t0 + 1.6);
    list.forEach((c) => c.slot && IMG[c.slot] && c.t0 < end && picHints.push({ t: c.t0, slot: c.slot }));
    const shown = list.filter((c) => !c.quiet && c.t0 < end - 1.0);
    shown.forEach((c, k) => {
      c.t1 = Math.min(shown[k + 1] ? shown[k + 1].t0 - 0.06 : end, end, c.t0 + 7);
      stampWin.forEach(([a, b]) => {
        if (a < c.t1 && b > c.t0) {
          if (a > c.t0) c.t1 = Math.min(c.t1, a - 0.06);
          else c.t0 = b + 0.05;
        }
      });
      if (c.t1 - c.t0 < 1.0) return;
      c.el = h("div", "vt-stk vt-card " + (c.tone || "flat"), stampLayer);
      c.kEl = c.kicker ? h("div", "vt-card-k", c.el, esc(c.kicker)) : null;
      c.bigEl = c.big ? h("div", "vt-stk-big", c.el, esc(c.big)) : null;
      c.smEl = c.small ? h("div", "vt-stk-small", c.el, esc(c.small)) : null;
      cards.push(c);
    });
  });

  /* ================= measure ================= */
  await K.ready();
  K.setRoot(stage);

  K.fit(headIn, { min: 54, max: 96, maxH: CAP.h - 10, maxW: VW - 140 });
  // the sticker's small line: one line if it fits at the font floor, else two lines with a smaller number, and the
  // sticker (and the caption under it) grow to hold them
  let stkBottom = TZ.y + 182;
  if (stk) {
    const SW = 660;
    K.fit(stkSmall, { min: 42, max: 44, maxH: 52, maxW: SW });
    const two = stkSmall.scrollWidth > SW + 1;
    if (two) {
      stkSmall.style.whiteSpace = "normal";
      stkSmall.style.lineHeight = "1.05";
      K.fit(stkSmall, { min: 42, max: 44, maxH: 96, maxW: SW });
    }
    K.fit(stkBig, { min: 60, max: two ? 84 : 104, maxH: two ? 84 : 104, maxW: SW });
    const hh = Math.max(168, stkBig.offsetHeight + 10 + stkSmall.offsetHeight + 26);
    stk.style.height = Math.round(hh) + "px";
    stkBottom = TZ.y + 14 + hh;
  }
  beats.forEach((bt) => {
    bt.fits.forEach((f) => f());
    K.fit(bt.ttIn, { min: 56, max: 120, maxH: TC.h - 24 - 80, maxW: VW - 80 });
    K.fit(bt.chip.lb, { min: 42, max: 44, maxH: 56, maxW: CHIP_LB_W });
  });
  K.fit(hookChip.lb, { min: 42, max: 44, maxH: 56, maxW: 640 });
  K.fit(outChip.lb, { min: 42, max: 44, maxH: 56, maxW: 640 });
  if (fpb) layoutScoreboard();
  // the hook's second line shares the panel with the number sticker: it takes the panel's lower half
  // beat cards: kicker / number or name / small line, each line at the font floor or above; long names and facts
  // wrap to two lines at a smaller size; the card grows to hold them
  const SW = 660;
  const fitLine = (el, max, maxH2) => {
    el.style.whiteSpace = "nowrap";
    K.fit(el, { min: 42, max, maxH: max * 1.25, maxW: SW });
    if (el.scrollWidth <= SW + 1) return;
    el.style.whiteSpace = "normal";
    el.style.lineHeight = "1.12";
    K.fit(el, { min: 42, max: Math.min(max, 64), maxH: maxH2, maxW: SW });
  };
  cards.forEach((c) => {
    place(c.el, CX - 360, TZ.y + 14, 720, null);
    if (c.kEl) fitLine(c.kEl, 44, 100);
    if (c.smEl) fitLine(c.smEl, 44, 100);
    if (c.bigEl) fitLine(c.bigEl, c.kEl || (c.smEl && c.smEl.offsetHeight > 60) ? 84 : 104, c.kEl && c.smEl ? 116 : 150);
    const innerH = () => [c.kEl, c.bigEl, c.smEl].filter((e) => e && e.style.display !== "none").reduce((a, e) => a + e.offsetHeight + 8, 0) + 30;
    // the caption under the card keeps at least ~120 px: a tall card drops its kicker, then takes a smaller number
    if (innerH() > 212 && c.kEl) {
      c.kEl.style.display = "none";
      if (c.bigEl) fitLine(c.bigEl, c.smEl && c.smEl.offsetHeight > 60 ? 84 : 104, 116);
    }
    if (innerH() > 212 && c.bigEl) fitLine(c.bigEl, 64, 80);
    const hh = Math.max(150, innerH());
    c.el.style.height = Math.round(hh) + "px";
    c.bottom = TZ.y + 14 + hh;
  });
  // a caption chunk spoken while the hook sticker or a beat card is up takes the panel's lower part, smaller
  const stkWin = stk && L2 ? [L2.start - 0.12, L3 ? L3.start - 0.2 : HK.end - 0.3, stkBottom] : null;
  const lowTop = (c) => {
    const a = c.tIn;
    const b = c.toks[c.toks.length - 1].e + 0.7;
    let y = 0;
    if (stkWin && (c.line === L2 || (stkWin[0] < b && stkWin[1] > a))) y = stkWin[2];
    cards.forEach((k) => k.t0 < b && k.t1 > a && (y = Math.max(y, k.bottom)));
    return y;
  };
  caps.forEach((c) => {
    const y = lowTop(c);
    if (y) place(c.box, X0, y + 8, VW, TZ.y + TZ.h - 10 - (y + 8));
    K.fit(c.inn, { min: 46, max: y ? 64 : 80, maxH: y ? TZ.y + TZ.h - 14 - (y + 8) : CAP.h, maxW: VW - 40 }); // room for the highlight padding inside the column
  });
  stamps.forEach((p) => K.fit(p.tx, { min: 46, max: p.cue === "next" ? 76 : 96, maxH: p.cue === "next" ? CAP.h - 120 : CAP.h - 70, maxW: VW - 100 }));
  // outro layout: header + CTA stack at the bottom of the picture zone, the outro's pictures above it (the header
  // gives way when the pictures would get too small)
  K.fit(fvTitle, { min: 42, max: 54, maxH: 64, maxW: VW - 2 * 96 });
  K.fit(fvSub, { min: 42, max: 42, maxH: 56, maxW: VW - 2 * 96 });
  if (fvSub.scrollWidth > VW - 2 * 96 + 1) fvSub.style.display = "none";
  // the full-video card always stays; a crowded outro takes slimmer buttons first
  if (VB - VY - (endHead.offsetHeight + 34 + cta.el.offsetHeight) - 24 < 300) cta.el.classList.add("slim");
  const ehH = endHead.offsetHeight;
  const ctaH = cta.el.offsetHeight;
  const blockTop = VB - (ehH + 34 + ctaH);
  const OUT_PIC = { y: VY, h: Math.max(240, blockTop - 24 - VY) };
  place(endHead, X0, null, VW);
  endHead.style.top = blockTop + "px";
  cta.el.style.top = blockTop + ehH + 34 + "px";
  const ctaTop = blockTop + ehH + 34;
  const btnCenter = (b) => ({ x: CTA_X + b.el.offsetLeft + b.el.offsetWidth / 2, y: ctaTop + b.el.offsetTop + b.el.offsetHeight / 2 });

  /* ================= schedule ================= */
  // ambient motion
  loop(glowA, [{ translate: "-120px -60px", scale: 1 }, { translate: "160px 120px", scale: 1.25 }], 0, 9, { direction: "alternate" });
  loop(glowB, [{ translate: "140px 80px", scale: 1.15 }, { translate: "-160px -140px", scale: 0.9 }], 0, 11, { direction: "alternate" });
  set(redGlow, { opacity: 0 }, 0);
  loop(floor, [{ backgroundPosition: "0px 0px" }, { backgroundPosition: "0px 120px" }], 0, 2.4, { ease: "linear" });
  loop(podRing1, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 14, { ease: "linear" });
  loop(podRing2, [{ rotate: "360deg" }, { rotate: "0deg" }], 0, 9, { ease: "linear" });
  loop(podGlow, [{ opacity: 0.45, scale: 0.94 }, { opacity: 0.8, scale: 1.06 }], 0, 1.6, { direction: "alternate" });
  hook((t) => (pod.style.setProperty("--talk", K.talking(t) ? 1 : 0)));

  // progress bar fills with time
  segs.forEach((sg) => {
    set(sg.f, { scale: "0 1" }, 0);
    anim(sg.f, [{ scale: "0 1" }, { scale: "1 1" }], sg.b.start, Math.max(0.1, sg.b.end - sg.b.start), { ease: "linear" });
  });
  void span0;
  void span1;
  set(progEl, { opacity: 0 }, 0);
  anim(progEl, [{ opacity: 0 }, { opacity: 1 }], 0.15, 0.3);

  // scene + chip visibility per block
  const blockOf = (sc) => (sc === hk ? HK : sc === ouSc ? OU : beats.find((b) => b.sc === sc).blk);
  scenes.forEach((sc) => {
    const b = blockOf(sc);
    set(sc, { visibility: "hidden" }, 0);
    set(sc, { visibility: "visible" }, sc === hk ? 0 : b.start + (sc === ouSc ? 0 : 0.28));
    const nb = blocks[blocks.indexOf(b) + 1];
    if (nb) set(sc, { visibility: "hidden" }, nb.start + (nb === OU ? 0.4 : 0.3));
  });
  // hard cut-off: a scene is display:none outside its block (children cannot override that, unlike visibility),
  // so nothing from an earlier beat can ever sit under the next one
  const sceneWin = scenes.map((sc) => {
    const b = blockOf(sc);
    const nb = blocks[blocks.indexOf(b) + 1];
    return { sc, a: sc === hk ? -1 : b.start, z: nb ? nb.start + (nb === OU ? 0.4 : 0.3) : 1e9 };
  });
  hook((t) => sceneWin.forEach((w) => (w.sc.style.display = t >= w.a && t < w.z ? "" : "none")));
  const chips = [[hookChip, HK], ...beats.map((bt) => [bt.chip, bt.blk]), [outChip, OU]];
  chips.forEach(([c, b], k) => {
    // fanpulse: the chip sits between the team names, so it drops in (never slides over team A) after the VS beat
    const st = FPV && k === 0 ? Math.max(b.start + 0.05, VS_END) : b.start + 0.05;
    set(c.c, { visibility: "hidden" }, 0);
    set(c.c, { visibility: "visible" }, st);
    anim(c.c, [{ opacity: 0, translate: FPV ? "0 -22px" : "-60px 0", scale: 0.8 }, { opacity: 1, translate: "0 0", scale: 1 }], st, 0.35, { ease: "spring" });
    const nx = chips[k + 1];
    if (nx) set(c.c, { visibility: "hidden" }, nx[1].start + 0.05);
  });
  /* fanpulse scoreboard: teams slide in from their sides, VS slams in the centre, then LIVE + the meter */
  if (fpb) {
    const { A, B: Bt, live, liveDot, meter, mA, mB, knot, vs } = fpb;
    set(A.el, { opacity: 0 }, 0);
    set(Bt.el, { opacity: 0 }, 0);
    anim(A.el, [{ opacity: 0, translate: "-180px 0" }, { opacity: 1, translate: "0 0" }], 0.08, 0.34, { ease: "out" });
    anim(Bt.el, [{ opacity: 0, translate: "180px 0" }, { opacity: 1, translate: "0 0" }], 0.08, 0.34, { ease: "out" });
    set(vs, { opacity: 0 }, 0);
    anim(vs, [{ opacity: 0, scale: 2.6 }, { opacity: 1, scale: 1 }], 0.36, 0.24, { ease: "out" });
    anim(vs, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.6 }], VS_END - 0.22, 0.2, { ease: "in", fill: "forwards" });
    cue(0.38, "pop", 0.5);
    [live, meter].forEach((el) => {
      set(el, { opacity: 0 }, 0);
      anim(el, [{ opacity: 0, translate: "0 10px" }, { opacity: 1, translate: "0 0" }], VS_END, 0.3, { ease: "out" });
    });
    loop(liveDot, [{ opacity: 1 }, { opacity: 0.25 }, { opacity: 1 }], VS_END, 1.1, { ease: "linear" });
    hook((t) => {
      const d = t < VS_END ? "" : "none";
      if (vs.style.display !== d) vs.style.display = d;
      const m = FPV.meterAt(t);
      const pa = 100 - (50 + m * 46); // m < 0 → team A ahead: A's bar grows, knot moves toward B
      mA.style.width = pa.toFixed(2) + "%";
      mB.style.width = (100 - pa).toFixed(2) + "%";
      knot.style.left = pa.toFixed(2) + "%";
      const lead = t < VS_END || Math.abs(m) < 0.2 ? "" : m < 0 ? "a" : "b";
      A.el.classList.toggle("lead", lead === "a");
      Bt.el.classList.toggle("lead", lead === "b");
    });
  }
  // backdrops crossfade
  const ouBd = OU.lines[0] ? backdrop(picsOf(OU.lines[0].id)[0]) : null;
  const bdOf = [{ b: HK, el: bdLayer.children[0] && heroSlot ? bdLayer.children[0] : null }, ...beats.map((bt) => ({ b: bt.blk, el: bt.bd ? bt.bd.el : null })), { b: OU, el: ouBd ? ouBd.el : null }];
  bdOf.forEach((x, k) => {
    if (!x.el) return;
    set(x.el, { opacity: 0 }, 0);
    anim(x.el, [{ opacity: 0 }, { opacity: 1 }], x.b.start + (k === 0 ? 0 : 0.25), 0.5);
    const nx = bdOf[k + 1];
    if (nx) anim(x.el, [{ opacity: 1 }, { opacity: 0 }], nx.b.start + 0.3, 0.5, { fill: "forwards" });
  });

  /* ---------- mascot: bursts in, lives in its pod ---------- */
  host.place(0, 0.001, K.mascotSpot([PZ, Z.text], { format: "short", size: 200 }).x, POD.y, 1);
  place(pod, POD.x - 170, POD.y - 170);
  set(pod, { opacity: 0 }, 0);
  anim(pod, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], 0.2, 0.45, { ease: "spring" });
  host.assemble(0.18);
  mwrap.style.transformOrigin = `${POD.x}px ${POD.y}px`;
  anim(mwrap, [{ scale: 0.2, rotate: "-40deg" }, { scale: 1.25, rotate: "8deg", offset: 0.6 }, { scale: 1, rotate: "0deg" }], 0.18, 0.6, { ease: "out" });
  react(0.62, "wow", true);

  /* ---------- the host stays centred in the mascot zone (fix plan step 3: K.mascotSpot; a 9:16 row with the owl
   * alone must be centred). Moving around is the step-6 mascot solver's job; until then the owl hops, reacts and
   * morphs in place. The twist still gets its spin. */
  beats.forEach((bt) => {
    if (bt.s && bt.s.kind === "twist") anim(host.el, [{ rotate: "0deg" }, { rotate: "360deg" }], bt.blk.start + 0.95, 0.7, { ease: "inOut" });
  });

  /* ---------- captions ---------- */
  caps.sort((a, b) => a.tIn - b.tIn);
  caps.forEach((c, k) => {
    const nx = caps[k + 1];
    const lastE = c.toks[c.toks.length - 1].e;
    c.tOut = nx ? Math.min(nx.tIn, lastE + 0.7) : lastE + 0.9;
    set(c.box, { visibility: "hidden" }, 0);
    set(c.box, { visibility: "visible" }, c.tIn);
    set(c.box, { visibility: "hidden" }, c.tOut);
    anim(c.box, [{ opacity: 0, scale: 0.82, translate: "0 24px" }, { opacity: 1, scale: 1, translate: "0 0" }], c.tIn, 0.16, { ease: "out" });
    c.spans.forEach((sp, i) => {
      const tk = c.toks[i];
      anim(sp, [{ opacity: 0.74 }, { opacity: 1 }], tk.s - 0.03, 0.08, { ease: "linear" });
      anim(sp, [{ scale: 1 }, { scale: 1.08 }, { scale: 1 }], tk.s - 0.03, 0.24, { ease: "out" });
    });
    glide(c.hl, c.spans, c.toks, c.tIn, c.tOut);
  });

  /* ---------- hook choreography ---------- */
  flashAt(0, 1, 0.55);
  cue(0.02, "boom", 1);
  shake(0.05, 18, 0.45);
  if (L1) {
    headSpans.forEach((sp, i) => {
      const tk = L1.tokens[i];
      // slam-in size scales down for long hooks so a word mid-slam never leaves the frame
      const slam = 1.12; // small: a word mid-slam stays inside the text column (zones)
      anim(sp, [{ opacity: 0, scale: slam, filter: "blur(10px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], tk.s - 0.06, 0.2, { ease: "out" });
      if (tk.em) cue(tk.s, "pop", 0.4);
    });
    glide(headHl, headSpans, L1.tokens, L1.start - 0.1, L2 ? L2.start - 0.25 : HK.end, [10, 0]);
    const outT = L2 ? L2.start - 0.24 : HK.end - 0.3;
    anim(headBox, [{ opacity: 1, scale: 1, translate: "0 0" }, { opacity: 0, scale: 0.7, translate: "0 -30px" }], outT, 0.3, { ease: "in", fill: "forwards" });
  }
  if (stk) {
    // the number lands on the text panel when the line that says it starts (the headline has left the panel)
    const t1 = L2 ? L2.start - 0.12 : 0.5;
    set(stk, { opacity: 0 }, 0);
    anim(stk, [{ opacity: 0, scale: 0.4, rotate: "-14deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], t1, 0.3, { ease: "out" }); // grows inside its own box: never over the picture
    cue(t1, "pop", 0.8);
    const runs = [[t1 + 0.05, 0.9]];
    if (L2) {
      const t2 = t1;
      flashAt(t2, 0.5, 0.4);
      shake(t2 + 0.18, 22, 0.45);
      cue(t2, "boom", 1);
      react(t2 + 0.1, fact.tone === "down" ? "oops" : fact.tone === "up" ? "money" : "fire", true);
      const outT = L3 ? L3.start - 0.2 : HK.end - 0.3;
      anim(stk, [{ opacity: 0, translate: "0 20px", scale: 0.8, rotate: "-6deg" }], outT, 0.3, { ease: "in", fill: "forwards" });
    }
    counter(stkBig, fact.big, runs);
  }
  set(tape, { opacity: 0 }, 0);
  if (L3) {
    const tp = K.$(".tp", tape);
    anim(tape, [{ opacity: 0, scale: "0.2 1" }, { opacity: 1, scale: "1 1" }], L3.start - 0.12, 0.25, { ease: "out" });
    loop(tp, [{ translate: "0px 0px" }, { translate: "-1400px 0px" }], 0, 5, { ease: "linear" });
    shake(L3.start + 0.05, 12, 0.3);
    cue(L3.start - 0.1, "whoosh", 0.9);
    react(L3.start + 0.1, "hmm", true);
    anim(tape, [{ opacity: 1 }, { opacity: 0 }], HK.end - 0.15, 0.2, { fill: "forwards" });
  }

  /* ---------- picture track: a picture on screen the whole video, a new one every 5–7 s (owner rule). A shot shows
     the pictures its spoken lines name (or a beat card's own picture), else the beat's other pictures in turn. The
     picture is shown whole (contain) in a card shaped like it over its blurred copy, centred in x 140–940 (clear of
     the right button strip); in the outro it shares the picture zone with the CTA (picture above, buttons below). */
  const PICX = TZ.x; // 140
  const PICW = TZ.w; // 800
  const blockAt = (t) => blocks.find((b) => t >= b.start && t < b.end) || blocks[blocks.length - 1];
  const poolOf = new Map();
  const addPool = (b, ks) => {
    if (!b) return;
    const arr = poolOf.get(b) || [];
    ks.forEach((k) => k && IMG[k] && !arr.includes(k) && arr.push(k));
    poolOf.set(b, arr);
  };
  addPool(HK, HK.lines.flatMap((l) => picsOf(l.id)));
  B.sections.forEach((s, i) => {
    const v = s.visual || {};
    addPool(secBlocks[i], [
      ...s.lines.flatMap((l) => picsOf(l.id)),
      ...(beats[i].cards || []).map((c) => c.slot),
      v.slot,
      v.image,
      ...(v.people || []).map((p) => p.slot),
      ...(v.items || []).map((it) => it.slot),
    ]);
  });
  addPool(OU, OU.lines.flatMap((l) => picsOf(l.id)));
  const GLOBAL = [...new Set([...(B.gallery || []), ...Object.keys(IMG)])].filter((k) => IMG[k]);
  // what asks for a picture when: every spoken line's pictures from its start, a card's picture from its show time
  const asks = [];
  blocks.forEach((b) => b.lines.forEach((L) => picsOf(L.id).length && asks.push({ t: L.start, end: L.end, pics: picsOf(L.id) })));
  picHints.forEach((x) => asks.push({ t: x.t, end: x.t + 2, pics: [x.slot] }));
  asks.sort((a, b) => a.t - b.t);
  // cut points: 5–7 s apart, on a line start (or a card) when one falls in that window; the outro starts a new shot
  const BLOCK_STARTS = new Set(blocks.map((b) => b.start));
  const CANDS = [...new Set([...blocks.map((b) => b.start), ...asks.map((x) => Math.max(0, x.t - 0.1))])].sort((a, b) => a - b);
  const cutSpan = (t0, t1) => {
    const out = [t0];
    let t = t0;
    for (;;) {
      const rest = t1 - t;
      if (rest <= 8.5) break;
      let ideal = t + 6;
      let lo = t + 5;
      let hi = Math.min(t + 7.5, t1 - 5);
      if (rest < 12) {
        ideal = t + rest / 2;
        lo = Math.max(t + 5, ideal - 1);
        hi = Math.min(t1 - 5, ideal + 1.5);
        if (hi < lo) break;
      }
      // a new beat is the best place for a new picture, then a new line
      const score = (x) => Math.abs(x - ideal) - (BLOCK_STARTS.has(x) ? 1.2 : 0);
      const c = CANDS.filter((x) => x >= lo && x <= hi).sort((a, b) => score(a) - score(b))[0];
      t = c != null ? c : ideal;
      out.push(t);
    }
    return out;
  };
  const cutsAt = [...cutSpan(0, OU.start), ...(TOTAL - OU.start > 0.5 ? cutSpan(OU.start, TOTAL) : [])];
  const MAX_DISTINCT = 8; // news plan §7: a Short shows at most 8 different pictures
  const usedAt = new Map(); // slot → when it was last on screen
  const shots = [];
  cutsAt.forEach((a, k) => {
    const b = cutsAt[k + 1] != null ? cutsAt[k + 1] : TOTAL;
    const prev = shots[k - 1];
    const prev2 = shots[k - 2];
    const ok = (p) => p && (!prev || p !== prev.slot) && !(prev2 && p === prev2.slot && a - prev2.b < 15) && (usedAt.has(p) || usedAt.size < MAX_DISTINCT);
    const named = [];
    if (k === 0 && heroSlot) named.push(heroSlot);
    // the line still being spoken at the cut (for 1.5 s or more) first, then the lines that start in the shot
    const ongoing = asks.filter((x) => x.t < a - 0.3 && x.end > a);
    ongoing.filter((x) => x.end - a >= 1.5).forEach((x) => named.push(...x.pics));
    asks.filter((x) => x.t >= a - 0.3 && x.t < b - 1.0).forEach((x) => named.push(...x.pics));
    ongoing.forEach((x) => named.push(...x.pics));
    const pool = poolOf.get(blockAt((a + b) / 2)) || [];
    const fresh = (p) => !usedAt.has(p) || HERO_SLOTS.has(p); // the hero's pictures may come back (news plan §7: hero ≥ 40 %)
    const lru = (arr) => [...arr].sort((p, q) => (usedAt.get(p) ?? -1) - (usedAt.get(q) ?? -1));
    const heroFirst = (arr) => [...arr.filter((p) => HERO_SLOTS.has(p)), ...arr.filter((p) => !HERO_SLOTS.has(p))];
    const slot = heroFirst(named).find((p) => ok(p) && fresh(p)) || heroFirst(named).find(ok) || pool.find((p) => ok(p) && fresh(p)) || lru(pool).find(ok) || GLOBAL.find((p) => ok(p) && fresh(p)) || lru(GLOBAL).find(ok) || (prev ? prev.slot : heroSlot);
    if (!slot) return;
    usedAt.set(slot, b);
    shots.push({ slot, a, b, outro: a >= OU.start - 0.05 });
  });
  // market / trends beats keep their chart or bars in the picture zone for a moment: the picture steps aside then
  const holdsAll = [];
  beats.forEach((bt) => {
    if (bt.cards) return;
    const { tV } = beatTimes(bt.s);
    holdsAll.push([tV - 0.3, tV + 3.2]);
  });
  const picShot = (shot, k) => {
    const { slot, a: t0, b: t1 } = shot;
    const R = shot.outro ? OUT_PIC : { y: VY, h: VB - VY };
    const box = place(h("div", "vt-frame vt-picbox", picLayer), PICX, R.y, PICW, R.h);
    image(slot, box, "vt-picbg", { fit: "cover", credit: false });
    // contain: the whole picture in a card shaped like it, a little inside the box so the slow push-in never crops it
    const ar = K.imageAR(slot);
    let w = PICW * 0.97;
    let hh = w / ar;
    if (hh > R.h * 0.97) ((hh = R.h * 0.97), (w = hh * ar));
    const card = place(h("div", "vt-piccard", box), (PICW - w) / 2, (R.h - hh) / 2, w, hh);
    image(slot, card, "vt-fimg", { fit: "cover", credit: false });
    set(box, { visibility: "hidden" }, 0);
    set(box, { visibility: "visible" }, k === 0 ? 0 : t0);
    if (k === 0) anim(box, [{ scale: 1.25, filter: "brightness(1.8) saturate(1.3)" }, { scale: 1, filter: "brightness(1) saturate(1)" }], 0, 0.5, { ease: "out" });
    else anim(box, [{ scale: 1.05, filter: "brightness(1.35)" }, { scale: 1, filter: "brightness(1)" }], t0, 0.3, { ease: "out" });
    anim(card, [{ scale: 1 }, { scale: 1.028 }], t0, Math.max(0.5, t1 - t0), { ease: "linear" });
    set(box, { visibility: "hidden" }, t1);
    holdsAll.forEach(([h0, h1]) => {
      if (h0 >= t1 || h1 <= t0) return;
      set(box, { visibility: "hidden" }, Math.max(t0, h0));
      if (h1 < t1) set(box, { visibility: "visible" }, h1);
    });
    if (k > 0) cue(t0, "whoosh", 0.25);
  };
  shots.forEach(picShot);

  /* ---------- beats ---------- */
  const burstAt = (t, el, tone) => {
    if (!el) return;
    const x = el.offsetLeft + el.offsetWidth / 2;
    const y = el.offsetTop + el.offsetHeight / 2;
    const colors = tone === "down" ? ["#ff4d5e", "#ffffff", "#ffb020"] : tone === "up" ? ["#3ddc84", "#ffffff", "#ffd24d"] : [css(ACC), css(HI), "#ffd24d", "#ffffff"];
    K.burst(stage, x, y, t, { n: 26, dist: 300, size: 16, colors, sound: false });
  };
  const wipes = [
    { in: [{ clipPath: `circle(0px at ${POD.x - TC.x}px ${POD.y - TC.y}px)` }, { clipPath: `circle(1100px at ${POD.x - TC.x}px ${POD.y - TC.y}px)` }], out: [{ clipPath: "inset(0px 0px 0% 0px)" }, { clipPath: "inset(0px 0px 100% 0px)" }] },
    { in: [{ clipPath: "polygon(-60% 0%, -60% 0%, -100% 100%, -100% 100%)" }, { clipPath: "polygon(-60% 0%, 160% 0%, 120% 100%, -100% 100%)" }], out: [{ clipPath: "polygon(-60% 0%, 160% 0%, 120% 100%, -100% 100%)" }, { clipPath: "polygon(160% 0%, 160% 0%, 120% 100%, 120% 100%)" }] },
    { in: [{ clipPath: "inset(0px 50% 0px 50%)" }, { clipPath: "inset(0px 0% 0px 0%)" }], out: [{ clipPath: "inset(0% 0px 0% 0px)" }, { clipPath: "inset(50% 0px 50% 0px)" }] },
    { in: [{ clipPath: "inset(100% 0px 0px 0px)" }, { clipPath: "inset(0% 0px 0px 0px)" }], out: [{ clipPath: "inset(0px 0% 0px 0px)" }, { clipPath: "inset(0px 100% 0px 0px)" }] },
  ];
  beats.forEach((bt) => {
    const { s, blk, sc, tc, tl } = bt;
    const S = blk.start;
    const Eend = blk.end;
    const twist = s.kind === "twist";
    const tOut = tl.end + 0.12;
    // title card
    set(tc, { visibility: "hidden" }, 0);
    set(tc, { visibility: "visible" }, S);
    if (twist) {
      anim(tc, [{ opacity: 0 }, { opacity: 1 }], S, 0.18, { ease: "linear" });
      cue(S, "boom", 0.6);
    } else {
      const w = wipes[bt.i % wipes.length];
      anim(tc, w.in, S, 0.34, { ease: "inOut" });
      anim(tc, w.out, tOut, 0.36, { ease: "inOut", fill: "forwards" });
      set(tc, { visibility: "hidden" }, tOut + 0.4);
      cue(S, "whoosh", 1);
    }
    const stripes = K.$(".vt-tc-stripes", tc);
    loop(stripes, [{ backgroundPosition: "0px 0px" }, { backgroundPosition: "160px 0px" }], 0, 1.2, { ease: "linear" });
    const num = K.$(".vt-tc-num", tc);
    anim(num, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], S + 0.1, 0.5, { ease: "out" });
    anim(num, [{ translate: "0 0" }, { translate: "0 -40px" }], S, Math.max(0.5, tOut - S), { ease: "linear" });
    bt.ttSpans.forEach((sp, k) => {
      const tk = tl.tokens[k];
      anim(sp, [{ opacity: 0, scale: 1.15, translate: "0 30px" }, { opacity: 1, scale: 1, translate: "0 0" }], tk.s - 0.06, 0.2, { ease: "out" });
    });
    glide(bt.ttHl, bt.ttSpans, tl.tokens, tl.start - 0.1, tOut, [12, 0]);
    if (twist) {
      // blackout beat: title slams, silence, then the reveal
      const twL = s.lines.find((l) => l.cue === "twist");
      const tR = twL ? LINES[twL.id].start : tl.end + 0.75;
      anim(tc, [{ opacity: 1 }, { opacity: 0 }], tR - 0.05, 0.12, { fill: "forwards" });
      set(tc, { visibility: "hidden" }, tR + 0.1);
      shake(tl.start + 0.05, 20, 0.5);
      flashAt(tl.start, 0.5, 0.3);
      anim(bt.ttIn, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.85 }], tl.end + 0.3, 0.3, { fill: "forwards" });
      anim(num, [{ opacity: 1 }, { opacity: 0 }], tl.end + 0.3, 0.3, { fill: "forwards" });
    }
    shake(tl.start + 0.02, 10, 0.3);
    cue(tl.start, "boom", 0.55);
    // the owl jumps into the transition, wears the beat's shape, then back to itself to react
    host.hop(S + 0.02);
    host.morph(S + 0.1, K.KIND_SHAPE[s.kind] || "news");
    const firstL = s.lines[0] ? LINES[s.lines[0].id] : null;
    const owlBack = twist ? tl.end + 0.25 : (s.lines[1] ? LINES[s.lines[1].id].start : firstL ? firstL.end : Eend) - 0.35;
    host.morph(Math.max(S + 1.2, owlBack), "owl");
    if (twist) react(tl.end + 0.3, "hmm", true);
    // visual
    const tV = twist ? tl.end + 0.25 : tOut + 0.02;
    if (!twist) {
      anim(sc, [{ scale: 1 }, { scale: 1.035 }], tV, Math.max(1, Eend - tV + 0.3), { ease: "linear" });
      react(tV + 0.15, K.KIND_REACT[s.kind] || "yay");
    }
    sc.style.transformOrigin = `${CX}px 700px`;
    const cued = new Map();
    const keys = new Set(Object.keys(bt.reveal));
    s.lines.forEach((l) => l.cue && keys.has(l.cue) && !cued.has(l.cue) && cued.set(l.cue, Math.max(tV + 0.05, LINES[l.id].start)));
    bt.enter(tV, Eend - 0.2, cued);
    let last = null;
    s.lines.forEach((l) => {
      const L = LINES[l.id];
      if (l.cue && keys.has(l.cue) && l.cue !== last) bt.reveal[l.cue](Math.max(tV + 0.05, L.start));
      last = l.cue;
    });
    bt.bursts.forEach((b) => burstAt(b[0], b[1], b[2]));
  });

  /* ---------- beat cards on the text panel ---------- */
  cards.forEach((c) => {
    set(c.el, { visibility: "hidden" }, 0);
    set(c.el, { visibility: "visible" }, c.t0);
    anim(c.el, [{ opacity: 0, scale: 0.4, rotate: "-10deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], c.t0, 0.28, { ease: "out" });
    if (c.count && c.bigEl && /\d/.test(c.big)) counter(c.bigEl, c.big, [[c.t0 + 0.05, 0.8]]);
    anim(c.el, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 20px", scale: 0.85 }], c.t1 - 0.2, 0.2, { ease: "in", fill: "forwards" });
    set(c.el, { visibility: "hidden" }, c.t1);
    cue(c.t0, c.twist ? "boom" : "pop", c.twist ? 1 : 0.55);
    burstAt(c.t0 + 0.12, c.el, c.tone);
    if (c.twist) {
      flashAt(c.t0 + 0.06, 0.6, 0.4);
      shake(c.t0 + 0.08, 22, 0.5);
      react(c.t0 + 0.15, "wow", true);
      anim(redGlow, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], c.t0, 1.6);
    } else react(c.t0 + 0.1, c.react || "yay");
  });

  /* ---------- punch stamps ---------- */
  stamps.forEach((p) => {
    const L = p.L;
    const bt = beats[p.i];
    const end = p.tEnd != null ? p.tEnd : bt.blk.end + 0.2;
    const t0 = L.start - 0.1;
    set(p.st, { visibility: "hidden" }, 0);
    set(p.st, { visibility: "visible" }, t0);
    anim(p.inn, [{ opacity: 0, scale: 0.4, rotate: "-16deg" }, { opacity: 1, scale: 1, rotate: p.cue === "next" ? "-2deg" : "-5deg" }], t0, 0.22, { ease: "out" });
    set(p.st, { visibility: "hidden" }, end);
    // (the stamp sits on the text panel; the beat above stays as it is: no blur, no dimming)
    p.spans.forEach((sp, k) => {
      const tk = L.tokens[k];
      anim(sp, [{ opacity: 0.74 }, { opacity: 1 }], tk.s - 0.03, 0.08, { ease: "linear" });
      anim(sp, [{ scale: 1 }, { scale: 1.15 }, { scale: 1 }], tk.s - 0.03, 0.25, { ease: "out" });
    });
    if (p.cue === "punch") {
      shake(L.start + 0.1, 20, 0.45);
      flashAt(L.start + 0.02, 0.35, 0.3);
      cue(L.start, "boom", 0.9);
      K.burst(stage, CX, CAP.y + CAP.h / 2, L.start + 0.12, { n: 30, dist: 380, size: 18, sound: false });
      react(L.start + 0.1, sadWords.test(L.tokens.map((x) => x.w).join(" ")) || p.s.visual.tone === "down" ? "oops" : "fire", true);
    } else {
      cue(L.start, "whoosh", 0.8);
      react(L.start + 0.1, "hmm");
    }
    loop(p.tx, [{ translate: "0 0" }, { translate: "0 -8px" }], t0 + 0.4, 1.2, { direction: "alternate" });
  });

  /* ---------- outro: CTA tapped on each word, the owl cheering ---------- */
  const o0 = OU.start;
  anim(ouSc, [{ opacity: 0, scale: 1.25, filter: "blur(14px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], o0, 0.45, { ease: "out" });
  ouSc.style.transformOrigin = `${CX}px 700px`;
  cue(o0, "whoosh", 1);
  flashAt(o0, 0.5, 0.35);
  anim(endHead, [{ opacity: 0, translate: "0 -50px" }, { opacity: 1, translate: "0 0" }], o0 + 0.1, 0.4, { ease: "spring" });
  cue(o0 + 0.15, "pop", 0.6);
  loop(fvArrow, [{ translate: "0 0" }, { translate: "-10px 10px" }], o0 + 0.6, 0.5, { direction: "alternate" });
  host.morph(o0 + 0.1, "heart").morph(o0 + 1.0, "owl");
  const btns = Object.entries(cta.btns)
    .map(([k, b]) => ({ k, b, t: b.t, c: btnCenter(b) }))
    .sort((a, b) => a.t - b.t);
  if (btns.length) {
    cur.to(0, 0.001, 980, 2050);
    cur.show(o0 + 0.3);
    let prevT = o0 + 0.3;
    btns.forEach((x) => {
      const mv = clamp(x.t - prevT - 0.12, 0.2, 0.5);
      cur.to(x.t - mv - 0.05, mv, x.c.x - 10, x.c.y + 4);
      cur.click(x.t);
      prevT = x.t;
      const kind = { like: "love", share: "yay", comment: "hmm", follow: "yay", channel: "wow", subscribe: "yay" }[x.k] || "yay";
      react(x.t + 0.05, kind, x.k === "subscribe");
      if (x.k === "subscribe") {
        host.morph(x.t + 0.1, "check").morph(x.t + 1.3, "owl");
        flashAt(x.t + 0.05, 0.3, 0.3);
        shake(x.t + 0.1, 10, 0.35);
        const glow = h("div", "vt-subglow see-through qa-skip", ouSc);
        place(glow, x.c.x - 420, x.c.y - 120, 840, 240);
        set(glow, { opacity: 0 }, 0);
        anim(glow, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], x.t + 0.1, 0.4);
        loop(glow, [{ scale: 1 }, { scale: 1.08 }], x.t + 0.5, 0.9, { direction: "alternate" });
      }
    });
    cur.to(prevT + 0.5, 0.6, 980, 1250);
  }
  const lastTok = OU.lines.length ? OU.lines[OU.lines.length - 1].tokens.slice(-1)[0] : null;
  const fin = lastTok ? lastTok.e + 0.35 : TOTAL - 2;
  [[260, 520], [760, 440], [500, 900]].forEach(([x, y], k) => K.burst(stage, x, y, fin + k * 0.28, { n: 30, dist: 340, size: 18, sound: k === 0 }));
  host.hop(fin + 0.4);
  react(Math.min(TOTAL - 1.2, fin + 0.9), "love", true);
  host.hop(Math.min(TOTAL - 0.6, fin + 1.6));

  // bursts from the CTA buttons (measured at rest, at the end of the timeline)
  E.seek(TOTAL - 0.05);
  K.ctaBursts(cta, stage);
  E.seek(0);

  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
