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
  const VY = PZ.y + 12;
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
  const ACC = rgb(B.theme && B.theme.skin === "trailer" ? "#f4c867" : K.ACCENT);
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
  const heroSlot = pick((HK.lines[0] && picsOf(HK.lines[0].id)[0]) || null, "story", "topic", "portrait", "gallery-0", "trends");
  const hero = heroSlot ? image(heroSlot, hk, "vt-hero", { position: "center 34%" }) : null;
  const heroMark = h("div", "vt-hero-end", hk); // later hook pictures go in before this (the old shade's place)
  const L1 = HK.lines[0];
  const L2 = HK.lines[1];
  const L3 = HK.lines[2];
  const headBox = place(h("div", "vt-head", hk), X0, CAP.y, VW, CAP.h); // on the text panel, never on the picture
  const headIn = h("div", "vt-head-in", headBox);
  const headHl = h("div", "vt-head-hl see-through", headIn);
  const headSpans = L1 ? words(headIn, L1, "vt-hw") : [];
  const fact = (B.facts || [])[1];
  let stk = null;
  if (fact && fact.big) {
    stk = h("div", "vt-stk " + (fact.tone || "flat"), hk);
    place(stk, CX - 320, TZ.y + 14, 640, 168); // top of the text panel while the number is spoken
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
  const CHIP_LB_W = FPV ? 236 : 560;
  const VS_END = 1.3; // the VS beat in the scoreboard's centre, then the LIVE chip + meter take over
  let fpb = null;
  if (FPV) {
    const sbx = place(h("div", "vt-fp", topLayer), X0, 222, VW, 86);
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
  if (heroSlot) backdrop(heroSlot);

  /* ---------- beats ---------- */
  const BUILD = {};

  BUILD.story = (s, sc) => {
    const v = s.visual || {};
    const lead = v.lead || {};
    const slot = pick("story", "topic", "gallery-0", "portrait", "trends", "market");
    const o = { backdrop: slot, reveal: {}, fits: [], bursts: [] };
    let fr = null;
    let card = null;
    let bottom;
    if (slot) {
      fr = frame(slot, sc, VW, 520, "vt-hero-frame");
      place(fr.el, CX - fr.w / 2, 352);
      bottom = 352 + fr.h;
      h("div", "vt-tag", fr.el, `<i></i>${esc(tr("Top story"))}`);
    } else {
      card = place(h("div", "vt-leadcard", sc), X0, 372, VW, 440);
      const tx = h("div", "vt-leadtx", card, esc(lead.title || B.topic));
      o.fits.push(() => K.fit(tx, { min: 34, max: 68, maxH: 360 }));
      bottom = 812;
    }
    const src = place(h("div", "vt-src", sc), X0, bottom + 26, VW);
    if (lead.source) {
      K.mono(lead.source, src, "mono vt-mono");
      h("b", "", src, esc(lead.source));
      if (lead.ago) h("span", "", src, esc(lead.ago));
    }
    const srcs = [...new Set((v.related || []).map((r) => r.source).filter((x) => x && x !== lead.source))].slice(0, 5);
    const avs = place(h("div", "vt-avs", sc), X0, bottom + 112, VW);
    const avEls = srcs.map((x) => K.mono(x, avs, "mono vt-av"));
    const nOut = v.outlets || 0;
    const more = nOut > srcs.length + 1 ? h("div", "vt-more", avs, `+${nOut - srcs.length - 1}`) : null;
    let cov = null;
    let covN = null;
    if (nOut) {
      cov = h("div", "vt-cov", sc);
      const right = fr ? CX + fr.w / 2 : X1;
      place(cov, Math.min(right - 150, X1 - 214), (fr ? 352 + fr.h : bottom) - 180, 214, 214);
      covN = h("b", "", cov, String(nOut));
      h("span", "", cov, esc(tr("outlets")));
    }
    o.enter = (tV, tEnd, cued) => {
      const main = fr ? fr.el : card;
      anim(main, [{ opacity: 0, translate: "780px 80px", rotate: "16deg", scale: 1.2 }, { opacity: 1, translate: "0px 0px", rotate: "-1.2deg", scale: 1 }], tV, 0.55, { ease: "out" });
      cue(tV, "whoosh", 0.9);
      if (fr) kenBurns(fr.img, tV, tEnd - tV + 1);
      const tag = fr && K.$(".vt-tag", fr.el);
      if (tag) anim(tag, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], tV + 0.4, 0.35, { ease: "spring" });
      anim(src, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], tV + 0.3, 0.4);
      anim([...avEls, ...(more ? [more] : [])], [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], tV + 0.5, 0.35, { stagger: 0.07, ease: "spring" });
      if (cov) set(cov, { opacity: 0 }, 0);
      if (cov && !cued.has("coverage")) o.reveal.coverage(tV + 1.3);
    };
    o.reveal.lead = (t) => {
      const main = fr ? fr.el : card;
      anim(main, [{ scale: 1 }, { scale: 1.04 }, { scale: 1 }], t, 0.5, { ease: "inOut" });
    };
    o.reveal.coverage = (t) => {
      if (!cov) return;
      anim(cov, [{ opacity: 0, scale: 2.6, rotate: "-30deg" }, { opacity: 1, scale: 1, rotate: "8deg" }], t, 0.32, { ease: "out" });
      loop(cov, [{ scale: 1 }, { scale: 1.06 }, { scale: 1 }], t + 0.5, 1.4);
      counter(covN, String(nOut), [[t, 1.0]]);
      cue(t, "boom", 0.7);
      shake(t + 0.08, 10);
      o.bursts.push([t + 0.1, cov]);
      react(t + 0.1, "wow");
    };
    o.reveal.why = (t) => o.reveal.lead(t);
    return o;
  };

  BUILD.profile = (s, sc) => {
    const v = s.visual || {};
    const slot = pick(v.image, "portrait", "topic", "logo", "gallery-0");
    const o = { backdrop: slot, reveal: {}, fits: [], bursts: [] };
    const facts = (v.facts || []).slice(0, 5);
    const ar = slot ? K.imageAR(slot) : 0.75;
    const side = ar < 1.15 && facts.length;
    let fr = null;
    let tile = null;
    let colX = X0;
    let colY = VY + 8;
    let colW = VW;
    if (side) {
      if (slot) {
        fr = frame(slot, sc, 420, 700, "vt-portrait", { minW: 0.8 });
        place(fr.el, X0, VY + 6 + (712 - fr.h) / 2);
      } else {
        tile = initialsTile(sc, B.vars && B.vars.name, "vt-portrait");
        place(tile, X0, VY + 76, 420, 560);
      }
      colX = X0 + 450;
      colW = VW - 450;
    } else if (slot) {
      fr = frame(slot, sc, VW, facts.length ? 330 : 640, "vt-portrait");
      place(fr.el, CX - fr.w / 2, VY + 8);
      colY = VY + 8 + fr.h + 26;
    }
    const n = Math.max(1, facts.length);
    const gap = 16;
    const avail = VB - colY;
    const ch = Math.min(190, (avail - gap * (n - 1)) / n);
    const startY = colY + (avail - (ch * n + gap * (n - 1))) / 2;
    const cards = facts.map((f, k) => {
      const c = place(h("div", "vt-fact", sc), colX, startY + k * (ch + gap), colW, ch);
      const lb = h("div", "vt-fl", c, esc(tr(f.label)));
      const val = h("div", "vt-fv", c, esc(f.value));
      o.fits.push(() => {
        K.fit(lb, { min: 42, max: 44, maxH: 54 });
        K.fit(val, { min: 42, max: side ? 50 : 56, maxH: ch - 30 - lb.offsetHeight - 6 });
      });
      return c;
    });
    if (!facts.length && v.description) {
      const d = place(h("div", "vt-fact vt-desc", sc), X0, Math.min(VB - 170, colY + 10), VW, 160);
      const dv = h("div", "vt-fv", d, esc(v.description));
      o.fits.push(() => K.fit(dv, { min: 24, max: 52, maxH: 120 }));
      cards.push(d);
    }
    o.enter = (tV, tEnd) => {
      const main = fr ? fr.el : tile;
      if (main) {
        anim(main, [{ opacity: 0, scale: 1.5, filter: "brightness(2.2)" }, { opacity: 1, scale: 1, filter: "brightness(1)" }], tV, 0.45, { ease: "out" });
        if (fr) kenBurns(fr.img, tV, tEnd - tV + 1);
        cue(tV, "boom", 0.5);
      }
      cards.forEach((c, k) => {
        anim(c, [{ opacity: 0, translate: "120px 0" }, { opacity: 0.62, translate: "0 0" }], tV + 0.25 + k * 0.12, 0.4, { ease: "out" });
        cue(tV + 0.25 + k * 0.12, "tick", 0.3);
      });
    };
    facts.forEach((f, k) => {
      o.reveal[`fact-${k}`] = (t) => {
        const c = cards[k];
        anim(c, [{ opacity: 0.62 }, { opacity: 1 }], t - 0.1, 0.2);
        anim(c, [{ scale: 1 }, { scale: 1.06 }, { scale: 1 }], t - 0.1, 0.45, { ease: "out" });
        anim(c, [{ boxShadow: `0 0 0 0px rgba(${ACC.join(",")},0)` }, { boxShadow: `0 0 0 5px rgba(${ACC.join(",")},1)` }], t - 0.1, 0.25);
        cue(t, "pop", 0.5);
      };
    });
    return o;
  };

  BUILD.people = (s, sc) => {
    const v = s.visual || {};
    const ppl = (v.people || []).slice(0, 6);
    const o = { backdrop: pick(...ppl.map((p) => p.slot), "topic"), reveal: {}, fits: [], bursts: [] };
    const CW = 430;
    const CH = 574;
    const cy = 680;
    const cards = ppl.map((p) => {
      const c = place(h("div", "vt-pcard", sc), CX - CW / 2, cy - CH / 2, CW, CH);
      const im = p.slot && IMG[p.slot] ? image(p.slot, c, "vt-pimg", { credit: false }) : null;
      if (!im) initialsTile(c, p.name, "vt-pini");
      const capEl = h("div", "vt-pcap", c);
      const nm = h("b", "", capEl, esc(p.name));
      const rl = h("span", "", capEl, esc(p.role || ""));
      o.fits.push(() => {
        K.fit(nm, { min: 42, max: 52, maxH: 110 });
        K.fit(rl, { min: 42, max: 44, maxH: 54 });
      });
      return { c, im, capEl };
    });
    const posOf = (d) => {
      const a = Math.abs(d);
      if (a === 0) return { translate: "0px 0px", scale: 1, rotate: "0deg", opacity: 1, filter: "brightness(1)" };
      if (a === 1) return { translate: `${d * 285}px 40px`, scale: 0.72, rotate: `${d * 7}deg`, opacity: 1, filter: "brightness(0.5)" };
      return { translate: `${Math.sign(d) * 420}px 70px`, scale: 0.5, rotate: `${d * 6}deg`, opacity: 0, filter: "brightness(0.4)" };
    };
    const focus = (f, t, dur = 0.5) => {
      cards.forEach((cd, j) => {
        const d = j - f;
        anim(cd.c, [posOf(d)], t, dur, { ease: "out", fill: "forwards" });
        set(cd.c, { zIndex: 20 - Math.abs(d) }, t + (Math.abs(d) === 0 ? 0 : 0.12));
        anim(cd.capEl, [{ opacity: d === 0 ? 1 : 0 }], t + (d === 0 ? 0.2 : 0), 0.2, { fill: "forwards" });
      });
    };
    let cuedAny = false;
    o.enter = (tV, tEnd, cued) => {
      cuedAny = ppl.some((p, k) => cued.has(`person-${k}`));
      cards.forEach((cd, j) => {
        set(cd.c, { translate: `${(j - 0) * 120}px 1300px`, scale: 0.6, rotate: `${(j % 2 ? 1 : -1) * 20}deg`, opacity: 1, filter: "brightness(1)" }, 0);
        set(cd.capEl, { opacity: 0 }, 0);
      });
      focus(0, tV, 0.6);
      cue(tV, "whoosh", 0.8);
      cards.forEach((cd) => cd.im && kenBurns(cd.im, tV, tEnd - tV + 1));
      if (!cuedAny && cards.length > 1) {
        const step = Math.max(1.1, (tEnd - 1 - tV) / cards.length);
        for (let k = 1; k < cards.length && tV + k * step < tEnd - 0.8; k++) {
          focus(k, tV + k * step);
          cue(tV + k * step, "whoosh", 0.4);
        }
      }
    };
    ppl.forEach((p, k) => {
      o.reveal[`person-${k}`] = (t) => {
        focus(k, t - 0.15);
        cue(t - 0.1, "whoosh", 0.5);
        anim(cards[k].c, [{ outlineColor: "rgba(255,255,255,0)" }, { outlineColor: "rgba(255,255,255,1)" }], t, 0.2);
        o.bursts.push([t + 0.15, cards[k].c]);
        react(t + 0.1, k === 0 ? "love" : "yay");
      };
    });
    return o;
  };

  BUILD.numbers = (s, sc) => {
    const v = s.visual || {};
    const stats = (v.stats || []).slice(0, 4);
    const o = { backdrop: pick("gallery-1", "gallery-2", "topic", "story"), reveal: {}, fits: [], bursts: [] };
    const n = stats.length;
    const G = 30;
    const rects = [];
    const top = VY + 14;
    const HH = VB - top - 10;
    if (n === 1) rects.push([X0, top + 120, VW, 440]);
    else if (n === 2) [0, 1].forEach((k) => rects.push([X0, top + k * ((HH - G) / 2 + G), VW, (HH - G) / 2]));
    else if (n === 3) {
      const h1 = HH * 0.46;
      rects.push([X0, top, VW, h1]);
      const w2 = (VW - G) / 2;
      [0, 1].forEach((k) => rects.push([X0 + k * (w2 + G), top + h1 + G, w2, HH - h1 - G]));
    } else {
      const w2 = (VW - G) / 2;
      const h2 = (HH - G) / 2;
      for (let k = 0; k < 4; k++) rects.push([X0 + (k % 2) * (w2 + G), top + Math.floor(k / 2) * (h2 + G), w2, h2]);
    }
    const tiles = stats.map((st, k) => {
      const [x, y, w, hh] = rects[k];
      const c = place(h("div", `vt-num ${st.tone || "flat"}`, sc), x, y, w, hh);
      const big = h("div", "vt-nbig", c, esc(st.big));
      const small = h("div", "vt-nsmall", c, esc(tr(st.small || "")));
      o.fits.push(() => {
        K.fit(big, { min: 44, max: Math.min(190, hh * 0.5), maxH: hh * 0.56, maxW: w - 56 });
        K.fit(small, { min: 42, max: 48, maxH: Math.max(56, hh * 0.3), maxW: w - 56 });
      });
      return { c, big, st, rot: `${k % 2 ? 1.6 : -1.6}deg` };
    });
    const revealed = new Set();
    const slam = (k, t) => {
      if (revealed.has(k)) return;
      revealed.add(k);
      const tl = tiles[k];
      set(tl.c, { visibility: "visible" }, t - 0.06);
      anim(tl.c, [{ opacity: 0, scale: 1.9, rotate: "-12deg" }, { opacity: 1, scale: 1, rotate: tl.rot }], t - 0.06, 0.3, { ease: "out" });
      if (/\d/.test(tl.st.big)) counter(tl.big, tl.st.big, [[t, 0.9]]);
      cue(t, "boom", 0.55);
      shake(t + 0.1, 9, 0.3);
      o.bursts.push([t + 0.12, tl.c, tl.st.tone]);
      react(t + 0.05, tl.st.tone === "down" ? "oops" : k === 0 ? "money" : "fire");
    };
    o.enter = (tV, tEnd, cued) => {
      tiles.forEach((tl) => set(tl.c, { visibility: "hidden" }, 0));
      const un = stats.map((_, k) => k).filter((k) => !cued.has(`stat-${k}`));
      un.forEach((k, j) => slam(k, tV + 0.15 + j * 0.55));
    };
    stats.forEach((_, k) => (o.reveal[`stat-${k}`] = (t) => slam(k, t)));
    return o;
  };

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

  BUILD.gallery = (s, sc) => {
    const v = s.visual || {};
    let items = (v.items || []).filter((it) => it.slot && IMG[it.slot]).slice(0, 6);
    const extra = (B.gallery || []).filter((g) => IMG[g] && !items.some((it) => it.slot === g)).slice(0, Math.max(0, 4 - items.length));
    items = items.concat(extra.map((g) => ({ slot: g, title: "", extra: true })));
    const o = { backdrop: items[0] ? items[0].slot : pick("topic"), reveal: {}, fits: [], bursts: [] };
    const r = rand(K.hash(s.id + "pile"));
    const pics = items.map((it, k) => {
      const fr = frame(it.slot, sc, 800, 560, "vt-polaroid", { credit: true });
      const rot = (r() - 0.5) * 12;
      place(fr.el, CX - fr.w / 2 + (r() - 0.5) * 50, 640 - fr.h / 2 + (r() - 0.5) * 30);
      const lb = it.title ? place(h("div", "vt-glabel", sc), X0, 944, VW, 120) : null;
      if (lb) {
        const t2 = h("div", "vt-gt", lb, esc(it.title));
        const m = h("div", "vt-gm", lb, esc([it.source, it.ago].filter(Boolean).join(" · ")));
        void m;
        K.clampLines(t2, 2);
      }
      return { fr, lb, k, rot };
    });
    items.forEach((it, k) => {
      if (!it.extra) o.reveal[`pic-${k}`] = () => {};
    });
    o.enter = (tV, tEnd, cued) => {
      const n = pics.length;
      if (!n) return;
      const hit = {};
      items.forEach((it, k) => !it.extra && cued.has(`pic-${k}`) && (hit[k] = cued.get(`pic-${k}`)));
      const step = clamp((tEnd - 0.9 - tV) / n, 0.7, 2.2);
      const times = pics.map((p, k) => (hit[k] != null ? hit[k] - 0.15 : tV + k * step));
      for (let k = 1; k < n; k++) times[k] = Math.max(times[k], times[k - 1] + 0.6);
      pics.forEach((p, k) => {
        const t = times[k];
        const side = k % 2 ? 1 : -1;
        set(p.fr.el, { visibility: "hidden" }, 0);
        if (p.lb) set(p.lb, { visibility: "hidden" }, 0);
        if (t > tEnd - 0.4) return;
        set(p.fr.el, { visibility: "visible", zIndex: 10 + k }, t);
        anim(p.fr.el, [{ opacity: 0, translate: `${side * 760}px ${-120 + k * 20}px`, rotate: `${side * 28}deg`, scale: 1.15 }, { opacity: 1, translate: "0px 0px", rotate: p.rot.toFixed(1) + "deg", scale: 1 }], t, 0.42, { ease: "out" });
        kenBurns(p.fr.img, t, tEnd - t + 1);
        cue(t, k % 2 ? "whoosh" : "pop", 0.6);
        shake(t + 0.36, 6, 0.25);
        const nt = times[k + 1];
        if (nt != null && nt < tEnd - 0.4) {
          anim(p.fr.el, [{ filter: "brightness(1)" }, { filter: "brightness(0.42)" }], nt, 0.3, { fill: "forwards" });
          if (k + 3 < n) set(p.fr.el, { visibility: "hidden" }, times[k + 3] + 0.5);
        }
        if (p.lb) {
          set(p.lb, { visibility: "visible" }, t + 0.1);
          anim(p.lb, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], t + 0.1, 0.3);
          if (nt != null && nt < tEnd - 0.4) set(p.lb, { visibility: "hidden" }, nt + 0.05);
        }
        if (k === 0) react(t + 0.2, "yay");
      });
    };
    return o;
  };

  BUILD.drivers = (s, sc) => {
    const v = s.visual || {};
    const drv = (v.drivers || []).slice(0, 3);
    const o = { backdrop: pick("driver-0", "driver-1", "topic", "story"), reveal: {}, fits: [], bursts: [] };
    const cards = drv.map((dv, k) => {
      const slot = K.anySlot(`driver-${k}`, k + 1); // always a picture (falls back to another of this run)
      const ih = slot ? clamp(VW / K.imageAR(slot), 280, 390) : 0;
      const bodyH = 310;
      const chh = ih + bodyH;
      const c = place(h("div", "vt-drv", sc), X0, VY + 6 + (712 - chh) / 2, VW, chh);
      const im = slot ? image(slot, place(h("div", "vt-dimg", c), 0, 0, VW, ih), "vt-dimgi") : null;
      const body = place(h("div", "vt-dbody", c), 0, ih, VW, bodyH);
      const top = h("div", "vt-dtop", body);
      h("span", "vt-dcat", top, esc(dv.category || ""));
      const tone = dv.tone === "pressure" ? ["down", "down", "Pressure"] : dv.tone === "support" ? ["up", "up", "Support"] : ["flat", "flat", "Unclear"];
      h("span", `vt-dtone ${tone[0]}`, top, `${icon(tone[1])}${esc(tr(tone[2]))}`);
      const tt = h("div", "vt-dtitle", body, esc(dv.title || ""));
      h("div", "vt-dmeta", body, esc([dv.source, dv.ago].filter(Boolean).join(" · ")));
      o.fits.push(() => K.fit(tt, { min: 26, max: 46, maxH: 140, maxW: VW - 64 }));
      return { c, im };
    });
    drv.forEach((_, k) => (o.reveal[`driver-${k}`] = () => {}));
    o.reveal.meter = () => {};
    o.enter = (tV, tEnd, cued) => {
      const hit = {};
      drv.forEach((_, k) => cued.has(`driver-${k}`) && (hit[k] = cued.get(`driver-${k}`)));
      const n = cards.length;
      const step = clamp((tEnd - 0.8 - tV) / Math.max(1, n), 1.0, 3);
      const times = cards.map((c, k) => (hit[k] != null ? Math.max(tV, hit[k] - 0.2) : tV + k * step));
      times[0] = tV;
      for (let k = 1; k < n; k++) times[k] = Math.max(times[k], times[k - 1] + 0.9);
      cards.forEach((cd, k) => {
        const t = times[k];
        set(cd.c, { visibility: "hidden" }, 0);
        if (t > tEnd - 0.4) return;
        set(cd.c, { visibility: "visible", zIndex: 10 + k }, t);
        anim(cd.c, [{ opacity: 0, translate: "1100px 60px", rotate: "14deg" }, { opacity: 1, translate: "0px 0px", rotate: "0deg" }], t, 0.45, { ease: "out" });
        cue(t, "whoosh", 0.7);
        if (cd.im) kenBurns(cd.im, t, tEnd - t + 1);
        const nt = times[k + 1];
        if (nt != null && nt < tEnd - 0.4) {
          anim(cd.c, [{ opacity: 0, translate: "-1100px 40px", rotate: "-14deg" }], nt, 0.42, { ease: "in", fill: "forwards" });
          set(cd.c, { visibility: "hidden" }, nt + 0.45);
        }
        if (k === 0) react(t + 0.2, "hmm");
      });
    };
    return o;
  };

  BUILD.watch = (s, sc) => {
    const v = s.visual || {};
    const items = (v.items || []).slice(0, 3);
    const hasImpact = s.lines.some((l) => l.cue === "impact");
    const o = { backdrop: pick("topic", "story", "gallery-3"), reveal: {}, fits: [], bursts: [] };
    let imp = null;
    let y0 = VY + 10;
    if (hasImpact) {
      imp = place(h("div", "vt-impact", sc), X0, VY + 6, VW, 250);
      h("div", "vt-impic", imp, icon("bolt"));
      const it = h("div", "vt-imptx", imp, esc(tr("Why it matters to you")));
      o.fits.push(() => K.fit(it, { min: 40, max: 74, maxH: 190, maxW: VW - 230 }));
      y0 = VY + 6 + 250 + 30;
    }
    const n = Math.max(1, items.length);
    const gap = 22;
    const rh = Math.min(190, (VB - y0 - gap * (n - 1)) / n);
    const rows = items.map((it, k) => {
      const r = place(h("div", "vt-witem", sc), X0, y0 + k * (rh + gap), VW, rh);
      h("div", "vt-wn", r, String(k + 1));
      const ck = h("div", "vt-wck", r, icon("check"));
      const tt = h("div", "vt-wt", r, esc(it.title || ""));
      const bd = h("div", "vt-wb", r, esc(it.body || ""));
      o.fits.push(() => {
        K.fit(tt, { min: 26, max: 44, maxH: rh * 0.42, maxW: VW - 170 });
        K.fit(bd, { min: 42, max: 44, maxH: Math.max(54, rh - 36 - tt.offsetHeight), maxW: VW - 170 });
      });
      return { r, ck };
    });
    o.reveal.impact = (t) => {
      if (!imp) return;
      set(imp, { visibility: "visible" }, t - 0.1);
      anim(imp, [{ opacity: 0, scale: 1.6, rotate: "-6deg" }, { opacity: 1, scale: 1, rotate: "-1.5deg" }], t - 0.1, 0.32, { ease: "out" });
      cue(t, "boom", 0.6);
      shake(t + 0.1, 10, 0.3);
      o.bursts.push([t + 0.12, imp]);
      react(t + 0.1, "wow", true);
    };
    const tick = (k, t) => {
      anim(rows[k].ck, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], t + 0.3, 0.35, { ease: "spring" });
      anim(rows[k].r, [{ scale: 1 }, { scale: 1.04 }, { scale: 1 }], t, 0.45, { ease: "out" });
      cue(t + 0.3, "tick", 0.6);
    };
    items.forEach((_, k) => (o.reveal[`watch-${k}`] = (t) => tick(k, t)));
    o.enter = (tV, tEnd, cued) => {
      if (imp) set(imp, { visibility: "hidden" }, 0);
      rows.forEach((rw, k) => {
        set(rw.ck, { opacity: 0 }, 0);
        const a = (hasImpact && cued.has("impact") ? Math.max(tV, firstCueAfter(s, "impact") + 0.9) : tV) + k * 0.14;
        anim(rw.r, [{ opacity: 0, translate: "0 80px" }, { opacity: 1, translate: "0 0" }], a, 0.4, { ease: "out" });
        if (!cued.has(`watch-${k}`)) tick(k, a + 0.3 + k * 0.1);
      });
      if (imp && !cued.has("impact")) o.reveal.impact(tV);
      cue(tV, "whoosh", 0.6);
    };
    return o;
  };

  BUILD.twist = (s, sc) => {
    const v = s.visual || {};
    const o = { backdrop: null, reveal: {}, fits: [], bursts: [] };
    h("div", "vt-twbg", sc);
    const slot = v.slot && IMG[v.slot] ? v.slot : null;
    let fr = null;
    let bigY = 520;
    if (slot) {
      fr = frame(slot, sc, 720, 360, "vt-twpic", { credit: true });
      place(fr.el, CX - fr.w / 2, VY + 8);
      bigY = VY + 8 + fr.h + 30;
    }
    const box = place(h("div", `vt-twbox ${v.tone || "flat"}`, sc), X0, bigY, VW, VB - bigY);
    h("div", "vt-twk", box, esc(tr(v.kicker || "Plot twist")));
    const big = h("div", "vt-twbig", box, esc(v.big || ""));
    const small = h("div", "vt-twsmall", box, esc(v.small || ""));
    o.fits.push(() => {
      const bh = VB - bigY;
      K.fit(big, { min: 50, max: slot ? 170 : 220, maxH: bh * 0.5, maxW: VW - 60 });
      K.fit(small, { min: 42, max: 48, maxH: Math.max(110, bh * 0.28), maxW: VW - 40 });
    });
    let done = false;
    o.reveal.twist = (t) => {
      if (done) return;
      done = true;
      flashAt(t - 0.04, 0.95, 0.5);
      shake(t + 0.02, 26, 0.6);
      if (fr) {
        anim(fr.el, [{ opacity: 0, scale: 1.7, rotate: "8deg" }, { opacity: 1, scale: 1, rotate: "-2.5deg" }], t - 0.04, 0.35, { ease: "out" });
        kenBurns(fr.img, t, 10);
      }
      anim(box, [{ opacity: 0, scale: 2.4 }, { opacity: 1, scale: 1 }], t, 0.3, { ease: "out" });
      if (/\d/.test(v.big || "")) counter(big, v.big, [[t + 0.05, 0.9]]);
      cue(t - 0.03, "boom", 1);
      o.bursts.push([t + 0.12, box, v.tone], [t + 0.35, fr ? fr.el : box, "flat"]);
      react(t + 0.05, "wow", true);
      anim(redGlow, [{ opacity: 0 }, { opacity: 1 }], t, 0.4);
      // a cued reveal is created after enter(): re-add the fade-out so it stays the later (winning) animation
      if (glowOff != null) anim(redGlow, [{ opacity: 1 }, { opacity: 0 }], glowOff, 0.5, { fill: "forwards" });
    };
    let glowOff = null;
    o.enter = (tV, tEnd, cued) => {
      if (fr) set(fr.el, { opacity: 0 }, 0);
      set(box, { opacity: 0 }, 0);
      if (!cued.has("twist")) o.reveal.twist(tV + 0.5);
      glowOff = tEnd - 0.2;
      anim(redGlow, [{ opacity: 1 }, { opacity: 0 }], glowOff, 0.5, { fill: "forwards" });
    };
    return o;
  };

  BUILD.coverage = BUILD.story;
  const firstCueAfter = (s, key) => {
    const l = s.lines.find((x) => x.cue === key);
    return l ? LINES[l.id].start : 0;
  };

  const beats = B.sections.map((s, i) => {
    const sc = scene("vt-beat vt-" + s.kind);
    const bt = (BUILD[s.kind] || BUILD.story)(s, sc);
    bt.s = s;
    bt.i = i;
    bt.sc = sc;
    bt.blk = secBlocks[i];
    const secPic = s.lines.map((l) => picsOf(l.id)[0]).find(Boolean);
    bt.bd = secPic || bt.backdrop ? backdrop(secPic || bt.backdrop) : null;
    bt.chip = chip(s.label || s.kind, K.KIND_ICON[s.kind] || "news", `${i + 1}/${B.sections.length}`);
    // title card: the spoken kicker slams in on a full-screen wipe
    const tc = h("div", `vt-tc vt-tc${i % 4}` + (s.kind === "twist" ? " vt-tc-twist" : ""), tcLayer);
    h("div", "vt-tc-stripes see-through", tc);
    tc.insertAdjacentHTML("beforeend", `<svg class="vt-tc-num" viewBox="0 0 1080 700"><text x="540" y="560" text-anchor="middle">${String(i + 1).padStart(2, "0")}</text></svg>`);
    const tt = place(h("div", "vt-tt", tc), X0, 380, VW, 560);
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
  const endHead = h("div", "vt-endhead", ouSc, `<i>${icon("bellring")}</i><span>${esc(tr("New brief every weekday"))}</span>`);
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

  /* ================= measure ================= */
  await K.ready();
  K.setRoot(stage);

  K.fit(headIn, { min: 54, max: 96, maxH: CAP.h - 10, maxW: VW - 140 });
  if (stk) {
    K.fit(stkBig, { min: 60, max: 104, maxH: 104, maxW: 600 });
    K.fit(stkSmall, { min: 42, max: 44, maxH: 52, maxW: 600 });
  }
  beats.forEach((bt) => {
    bt.fits.forEach((f) => f());
    K.fit(bt.ttIn, { min: 64, max: 130, maxH: 560 - 80, maxW: VW - 80 });
    K.fit(bt.chip.lb, { min: 42, max: 44, maxH: 56, maxW: CHIP_LB_W });
  });
  K.fit(hookChip.lb, { min: 42, max: 44, maxH: 56, maxW: FPV ? CHIP_LB_W + 50 : 640 });
  K.fit(outChip.lb, { min: 42, max: 44, maxH: 56, maxW: FPV ? CHIP_LB_W + 50 : 640 });
  if (fpb) [fpb.A, fpb.B].forEach((tm) => K.fit(tm.n, { min: 42, max: 44, maxH: 56, maxW: 178 }));
  // the hook's second line shares the panel with the number sticker: it takes the panel's lower half
  const stkCap = (c) => stk && L2 && c.line === L2;
  caps.forEach((c) => {
    if (stkCap(c)) place(c.box, X0, TZ.y + 190, VW, TZ.h - 200);
    K.fit(c.inn, { min: 46, max: stkCap(c) ? 64 : 80, maxH: stkCap(c) ? TZ.h - 204 : CAP.h, maxW: VW - 40 }); // room for the highlight padding inside the column
  });
  stamps.forEach((p) => K.fit(p.tx, { min: 46, max: p.cue === "next" ? 76 : 96, maxH: p.cue === "next" ? CAP.h - 120 : CAP.h - 70, maxW: VW - 100 }));
  // outro layout: header + CTA stack centred in the visual zone
  const ehH = endHead.offsetHeight;
  const ctaH = cta.el.offsetHeight;
  const blockTop = VY + Math.max(0, (VB - VY - (ehH + 34 + ctaH)) / 2);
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
  if (hero) {
    anim(hero.el, [{ scale: 1.35, filter: "brightness(1.8) saturate(1.3)" }, { scale: 1, filter: "brightness(1) saturate(1)" }], 0, 0.5, { ease: "out" });
    kenBurns(hero, 0, HK.end + 0.6);
  }
  shake(0.05, 18, 0.45);
  // every hook line brings its own picture (full-bleed like the hero; dimmed while the number sticker is up)
  {
    const stkOn = stk && L2 ? [L2.start - 0.12, L3 ? L3.start - 0.2 : HK.end] : null;
    let lastHero = heroSlot;
    const heroShot = (slot, t0) => {
      const im = image(slot, hk, "vt-hero vt-herox", { position: focusPos(slot) });
      if (!im) return;
      hk.insertBefore(im.el, heroMark);
      set(im.el, { visibility: "hidden" }, 0);
      set(im.el, { visibility: "visible" }, t0 - 0.02);
      const dim = "brightness(1) saturate(1)"; // never darkened (the sticker sits on the text panel, not on the picture)
      anim(im.el, [{ opacity: 0, scale: 1.12, filter: dim }, { opacity: 1, scale: 1, filter: dim }], t0, 0.35, { ease: "out" });
      if (stkOn && t0 < stkOn[1] && dim !== "brightness(1) saturate(1)") anim(im.el, [{ filter: dim }, { filter: "brightness(1) saturate(1)" }], stkOn[1], 0.35, { fill: "forwards" });
      kenBurns(im, t0, HK.end - t0 + 0.6);
      cue(t0, "whoosh", 0.3);
    };
    HK.lines.forEach((L, i) => {
      const nx = HK.lines[i + 1];
      const a = L.start - 0.08;
      const b = nx ? nx.start - 0.1 : HK.end;
      const pics = picsOf(L.id).filter((p, k) => !(k === 0 && p === lastHero));
      const n = Math.min(pics.length, Math.max(i === 0 ? 0 : 1, Math.round((b - a) / 3.2) - (i === 0 ? 1 : 0)));
      for (let k = 0; k < n; k++) {
        const t0 = i === 0 ? a + ((k + 1) * (b - a)) / (n + 1) : a + (k * (b - a)) / n;
        heroShot(pics[k], t0);
        lastHero = pics[k];
      }
    });
  }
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
    anim(headBox, [{ opacity: 1, scale: 1, translate: "0 0" }, { opacity: 0, scale: 0.7, translate: "0 -240px" }], outT, 0.3, { ease: "in", fill: "forwards" });
  }
  if (stk) {
    // the number lands on the text panel when the line that says it starts (the headline has left the panel)
    const t1 = L2 ? L2.start - 0.12 : 0.5;
    set(stk, { opacity: 0 }, 0);
    anim(stk, [{ opacity: 0, scale: 2.4, rotate: "-14deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], t1, 0.3, { ease: "out" });
    cue(t1, "pop", 0.8);
    const runs = [[t1 + 0.05, 0.9]];
    if (L2) {
      const t2 = t1;
      flashAt(t2, 0.5, 0.4);
      shake(t2 + 0.18, 22, 0.45);
      cue(t2, "boom", 1);
      react(t2 + 0.1, fact.tone === "down" ? "oops" : fact.tone === "up" ? "money" : "fire", true);
      const outT = L3 ? L3.start - 0.2 : HK.end - 0.3;
      anim(stk, [{ opacity: 0, translate: "0 -120px", scale: 0.8, rotate: "-6deg" }], outT, 0.3, { ease: "in", fill: "forwards" });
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

  /* ---------- picture track: one shot = the picture cover-cropped (head kept) in a card shaped like it, over a
     blurred copy filling the whole visual zone (so the beat underneath never peeks out), gentle Ken Burns ---------- */
  const PIC_IN = [
    [{ opacity: 0, scale: 1.08 }, { opacity: 1, scale: 1 }],
    [{ opacity: 0, translate: "0 60px" }, { opacity: 1, translate: "0 0" }],
    [{ opacity: 0, translate: "90px 0" }, { opacity: 1, translate: "0 0" }],
    [{ opacity: 0, translate: "-90px 0" }, { opacity: 1, translate: "0 0" }],
  ];
  let picN = 0;
  const picShot = (slot, t0, t1) => {
    // the picture zone: a blurred copy of the picture fills it (inside the zone only, < 50% of the frame) and the
    // picture itself, sharp, sits in a card shaped like it; nothing is drawn over it
    const PH = PZ.h;
    const box = place(h("div", "vt-frame vt-picbox", picLayer), PX0, PZ.y, PW, PH);
    image(slot, box, "vt-picbg", { fit: "cover", credit: false });
    const ZA = PW / PH;
    const ar = clamp(K.imageAR(slot), 0.75, 1.8);
    let w = PW;
    let hh = w / ar;
    if (hh > PH) ((hh = PH), (w = hh * ar));
    if (Math.abs(Math.log(ar / ZA)) < 0.2) ((w = PW), (hh = PH));
    const card = place(h("div", "vt-piccard", box), (PW - w) / 2, (PH - hh) / 2, w, hh);
    const im = image(slot, card, "vt-fimg", { fit: "cover", position: focusPos(slot), credit: false });
    set(box, { visibility: "hidden" }, 0);
    set(box, { visibility: "visible" }, t0 - 0.02);
    anim(box, PIC_IN[picN++ % PIC_IN.length], t0, 0.32, { ease: "out" });
    if (im) kenBurns(im, t0, t1 - t0 + 0.6, { from: 1.12, to: 1.04, dx: 1, dy: 0.6 });
    anim(box, [{ opacity: 1 }, { opacity: 0 }], t1, 0.22, { fill: "forwards" });
    set(box, { visibility: "hidden" }, t1 + 0.24);
    if (picN > 1) cue(t0, "whoosh", 0.25);
  };
  /** the line's pictures over [a, b), a new one every ~3 s (never shorter than ~1.6 s each) */
  const picRun = (pics, a, b) => {
    if (!pics.length || b - a < 1.4) return 0;
    const n = Math.min(pics.length, Math.max(1, Math.round((b - a) / 3)), Math.max(1, Math.floor((b - a) / 1.6)));
    const per = (b - a) / n;
    for (let k = 0; k < n; k++) picShot(pics[k], a + k * per, k === n - 1 ? b : a + (k + 1) * per + 0.12);
    return n;
  };

  /* ---------- beats ---------- */
  const burstAt = (t, el, tone) => {
    if (!el) return;
    const x = el.offsetLeft + el.offsetWidth / 2;
    const y = el.offsetTop + el.offsetHeight / 2;
    const colors = tone === "down" ? ["#ff4d5e", "#ffffff", "#ffb020"] : tone === "up" ? ["#3ddc84", "#ffffff", "#ffd24d"] : [css(ACC), css(HI), "#ffd24d", "#ffffff"];
    K.burst(stage, x, y, t, { n: 26, dist: 300, size: 16, colors, sound: false });
  };
  const wipes = [
    { in: [{ clipPath: `circle(0px at ${POD.x}px ${POD.y}px)` }, { clipPath: `circle(2300px at ${POD.x}px ${POD.y}px)` }], out: [{ clipPath: "inset(0px 0px 0% 0px)" }, { clipPath: "inset(0px 0px 100% 0px)" }] },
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
    // picture track: every spoken line shows its pictures, except while the beat's own visual lands (entrance and
    // cued reveals keep ~1.9 s on screen), on punch / up-next stamp lines, and in beats that are pictures already
    if (s.kind !== "gallery" && s.kind !== "people") {
      const holds = [[tV - 0.3, tV + 1.9], ...[...cued.values()].map((t) => [t - 0.1, t + 1.9])];
      s.lines.forEach((l, k) => {
        if (l.cue === "punch" || l.cue === "next") return;
        const L = LINES[l.id];
        const nx = s.lines[k + 1] ? LINES[s.lines[k + 1].id] : null;
        const b = nx ? nx.start - 0.12 : Eend - 0.1;
        let a = L.start - 0.08;
        for (let pass = 0; pass < 2; pass++) holds.forEach(([h0, h1]) => h0 < b && h1 > a && (a = Math.max(a, h1)));
        // the beat's own picture (twist / profile frame) was just on screen: never show it again right after
        const own = [(s.visual || {}).slot, (s.visual || {}).image].filter(Boolean);
        const ps = picsOf(l.id).filter((p) => !own.includes(p));
        picRun(ps.length ? ps : picsOf(l.id), a, b);
      });
    }
  });

  /* ---------- punch stamps ---------- */
  stamps.forEach((p) => {
    const L = p.L;
    const bt = beats[p.i];
    const end = p.tEnd != null ? p.tEnd : bt.blk.end + 0.2;
    const t0 = L.start - 0.1;
    set(p.st, { visibility: "hidden" }, 0);
    set(p.st, { visibility: "visible" }, t0);
    anim(p.inn, [{ opacity: 0, scale: 3.2, rotate: "-16deg" }, { opacity: 1, scale: 1, rotate: p.cue === "next" ? "-2deg" : "-5deg" }], t0, 0.22, { ease: "out" });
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
  const bell = K.$("i", endHead);
  loop(bell, [{ rotate: "0deg" }, { rotate: "16deg" }, { rotate: "-12deg" }, { rotate: "0deg" }], o0 + 0.6, 1.2);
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
