/*
 * Design probe for `video-maker design-check` (src/designcheck.ts). Injected into a built edition page
 * (index.html?capture=1) after it is ready; never part of a render. It only reads the page:
 *   __dp.still()   text boxes (rect, rendered font size, colour), pictures (shown rect, blur, which file), the mascot
 *   __dp.sample()  a cheap per-moment read for the timeline sweep: mascot box + pose, which pictures are on screen
 *   __dp.hideText(on)  makes every glyph transparent (layout unchanged) so the frame behind the text can be measured
 * Kept independent of kit.js internals so it also works on pages built by older engine versions.
 */
(() => {
  if (window.__dp) return;
  const W = window.innerWidth;
  const H = window.innerHeight;
  const stage = document.getElementById("stage") || document.body;
  const SEE_THROUGH = ".scan, .vign, .grid-bg, .dots, .paper, #bg, #glow, .hk-grid, .focus, .mark, .ripple, .wash, .glow-layer, .see-through, .stinger, .stinger *, .qa-skip";
  const MASCOT_SKIP = ".m-halo, .m-ring, .m-emote, .m-lids, .m-mouth";

  const style = document.createElement("style");
  style.textContent =
    "html.dc-notext #stage *, html.dc-notext #stage *::before, html.dc-notext #stage *::after { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; -webkit-text-stroke-width: 0 !important; caret-color: transparent !important; text-decoration-color: transparent !important; }" +
    " html.dc-notext #stage svg text { fill: transparent !important; stroke: transparent !important; }" +
    " html.dc-pe #stage * { pointer-events: auto !important; } html.dc-pe .cursor, html.dc-pe .cursor *, html.dc-pe .ripple { pointer-events: none !important; }";
  document.head.appendChild(style);

  function visibleOpacity(el) {
    let o = 1;
    for (let e = el; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.visibility === "hidden" || cs.display === "none") return 0;
      o *= parseFloat(cs.opacity);
      if (o < 0.02) return 0;
    }
    return o;
  }
  const clipRect = (r) => ({ left: Math.max(0, r.left), top: Math.max(0, r.top), right: Math.min(W, r.right), bottom: Math.min(H, r.bottom) });
  const area = (r) => Math.max(0, r.right - r.left) * Math.max(0, r.bottom - r.top);
  const R = (r) => [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v * 10) / 10);
  function ancestorsClip(el, r) {
    let L = r.left, T = r.top, Rt = r.right, Bt = r.bottom;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const ov = getComputedStyle(a);
      if (/(hidden|clip)/.test(ov.overflowX + ov.overflowY)) {
        const ar = a.getBoundingClientRect();
        L = Math.max(L, ar.left); T = Math.max(T, ar.top); Rt = Math.min(Rt, ar.right); Bt = Math.min(Bt, ar.bottom);
      }
    }
    return { left: L, top: T, right: Rt, bottom: Bt };
  }
  function describe(el) {
    let d = el.tagName.toLowerCase();
    if (el.className && typeof el.className === "string" && el.className.trim()) d += "." + el.className.trim().split(/\s+/).slice(0, 3).join(".");
    const p = el.parentElement;
    if (p && p.className && typeof p.className === "string" && p.className.trim()) d = p.className.trim().split(/\s+/)[0] + " > " + d;
    return d;
  }
  function isSolid(e) {
    if (e.matches && e.matches(SEE_THROUGH)) return false;
    if (visibleOpacity(e) < 0.3) return false;
    if (/^(IMG|CANVAS|VIDEO)$/.test(e.tagName)) return true;
    const cs = getComputedStyle(e);
    // a gradient with see-through stops (vignette, shade, haze) hides nothing: text under it is still on screen
    if (cs.backgroundImage && cs.backgroundImage !== "none" && (urlOf(cs.backgroundImage) || !/transparent|rgba\([^)]*,\s*0?\.\d+\)|rgba\([^)]*,\s*0\)/.test(cs.backgroundImage))) return true;
    const m = cs.backgroundColor.match(/rgba?\(([^)]+)\)/);
    if (!m) return false;
    const parts = m[1].split(",").map((x) => parseFloat(x));
    return (parts.length < 4 ? 1 : parts[3]) > 0.5;
  }
  /** fully opaque layer (another scene's backdrop or picture), not a tint, shade or gradient haze */
  function isOpaque(e) {
    if (e.matches && e.matches(SEE_THROUGH)) return false;
    if (visibleOpacity(e) < 0.95) return false;
    if (/^(IMG|CANVAS|VIDEO)$/.test(e.tagName)) return true;
    const cs = getComputedStyle(e);
    if (urlOf(cs.backgroundImage)) return true;
    // a full gradient layer (sunburst, colour wash) hides what is under it unless it has see-through stops
    if (/gradient/.test(cs.backgroundImage) && !/transparent|rgba\([^)]*,\s*0?\.\d+\)|rgba\([^)]*,\s*0\)/.test(cs.backgroundImage)) return true;
    const m = cs.backgroundColor.match(/rgba?\(([^)]+)\)/);
    if (!m) return false;
    const parts = m[1].split(",").map((x) => parseFloat(x));
    return (parts.length < 4 ? 1 : parts[3]) >= 0.95;
  }
  /** sum of blur radii and product of brightness() along the element and its ancestors */
  function filterOf(el) {
    let blur = 0, bright = 1;
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const f = getComputedStyle(e).filter;
      if (!f || f === "none") continue;
      for (const m of f.matchAll(/blur\(([\d.]+)px\)/g)) blur += parseFloat(m[1]);
      for (const m of f.matchAll(/brightness\(([\d.]+)(%?)\)/g)) bright *= parseFloat(m[1]) / (m[2] ? 100 : 1);
    }
    return { blur, bright };
  }

  /* ---------- pictures ---------- */
  const NAT = new Map(); // url -> {w, h}
  const urlOf = (bg) => {
    const m = /url\(["']?([^"')]+)["']?\)/.exec(bg || "");
    return m ? m[1] : null;
  };
  function natural(url) {
    if (NAT.has(url)) return NAT.get(url);
    const im = new Image();
    im.src = url;
    const v = im.complete && im.naturalWidth ? { w: im.naturalWidth, h: im.naturalHeight } : null;
    if (v) NAT.set(url, v);
    return v;
  }
  async function preload(urls) {
    await Promise.all(
      urls.map(
        (u) =>
          new Promise((res) => {
            if (NAT.has(u)) return res();
            const im = new Image();
            im.onload = () => (NAT.set(u, { w: im.naturalWidth, h: im.naturalHeight }), res());
            im.onerror = () => res();
            im.src = u;
          })
      )
    );
  }
  let PICS = null; // elements that can show a picture (the DOM is built once, styles change over time)
  function pictureElements() {
    if (PICS) return PICS;
    PICS = [];
    for (const el of stage.querySelectorAll("*")) {
      if (el.closest(".mascot, .cursor")) continue;
      if (el.tagName === "IMG") {
        PICS.push(el);
        continue;
      }
      if (urlOf(getComputedStyle(el).backgroundImage)) PICS.push(el);
    }
    return PICS;
  }
  /** the rectangle the picture itself covers (background-size contain/cover/explicit, position %, object-fit) */
  function shownRect(el, url, r) {
    const nat = natural(url);
    if (!nat) return r;
    const cs = getComputedStyle(el);
    const ew = r.right - r.left, eh = r.bottom - r.top;
    const sizeMode = el.tagName === "IMG" ? cs.objectFit : cs.backgroundSize;
    let s;
    if (/contain/.test(sizeMode)) s = Math.min(ew / nat.w, eh / nat.h);
    else if (/cover/.test(sizeMode)) s = Math.max(ew / nat.w, eh / nat.h);
    else if (el.tagName === "IMG" && (sizeMode === "fill" || !sizeMode)) return r;
    else {
      const m = /([\d.]+)(px|%)\s*([\d.]+)?(px|%)?/.exec(sizeMode || "");
      if (!m) return r;
      const w = m[2] === "%" ? (ew * parseFloat(m[1])) / 100 : parseFloat(m[1]);
      s = w / nat.w;
    }
    const pw = nat.w * s, ph = nat.h * s;
    const pos = (el.tagName === "IMG" ? cs.objectPosition : cs.backgroundPosition) || "50% 50%";
    const [px, py] = pos.split(/\s+/);
    const off = (v, free) => (!v ? free / 2 : v.endsWith("%") ? (free * parseFloat(v)) / 100 : parseFloat(v));
    const x0 = r.left + off(px, ew - pw);
    const y0 = r.top + off(py, eh - ph);
    return { left: x0, top: y0, right: x0 + pw, bottom: y0 + ph };
  }
  /** a picture under a full-screen opaque layer (another scene) is not on screen */
  function covered(el, v) {
    const pts = [];
    for (const fx of [0.25, 0.5, 0.75]) for (const fy of [0.25, 0.5, 0.75]) pts.push([v.left + (v.right - v.left) * fx, v.top + (v.bottom - v.top) * fy]);
    let hidden = 0;
    for (const [x, y] of pts) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      for (const e of document.elementsFromPoint(x, y)) {
        if (e === el || el.contains(e) || e.contains(el)) break;
        if (!isOpaque(e)) continue;
        const q = e.getBoundingClientRect();
        if (area(clipRect(q)) > W * H * 0.6) {
          hidden++;
          break;
        }
        // a smaller opaque element over the picture does not hide it (panels, text: those are what the checks are for)
      }
    }
    return hidden / pts.length;
  }
  function pictures(light) {
    const out = [];
    document.documentElement.classList.add("dc-pe");
    try {
      for (const el of pictureElements()) {
        const op = visibleOpacity(el);
        if (op < 0.1) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 8 || r.height < 8) continue;
        const url = el.tagName === "IMG" ? el.currentSrc || el.src : urlOf(getComputedStyle(el).backgroundImage);
        if (!url || /^data:image\/svg/.test(url) || /^#|#[\w-]*$/.test(url)) continue; // SVG filter / mask refs are not pictures
        const shown = shownRect(el, url, r);
        const vis = clipRect(ancestorsClip(el, shown));
        const a = area(vis);
        if (a < W * H * 0.003) continue;
        const holder = el.closest(".img");
        const f = filterOf(el);
        const cov = covered(el, vis);
        if (cov >= 0.99) continue;
        const p = {
          zone: zoneOf(el),
          poster: !!(el.closest("[data-poster]") || /poster/i.test(url) || (holder && /poster/i.test(holder.dataset.slot || ""))),
          box: R(r),
          url,
          file: decodeURIComponent(new URL(url, location.href).pathname),
          slot: holder ? holder.dataset.slot || null : null,
          rect: R(shown),
          vis: R(vis),
          area: a / (W * H),
          opacity: Math.round(op * 100) / 100,
          blur: f.blur,
          bright: Math.round(f.bright * 100) / 100,
          backdropClass: el.classList.contains("img-bg"),
          covered: cov,
        };
        if (!light) p.el = describe(el);
        out.push(p);
      }
    } finally {
      document.documentElement.classList.remove("dc-pe");
    }
    // a blurred picture with a sharp copy of the same file on screen is a backdrop, not the picture
    for (const p of out) p.backdrop = p.blur >= 8 && out.some((q) => q !== p && q.url === p.url && q.blur < 8 && q.opacity >= 0.3);
    return out;
  }

  /* ---------- text ---------- */
  function texts(withTypo) {
    const out = [];
    for (const el of stage.querySelectorAll("*")) {
      if (el.closest("svg, .mascot, .cursor, .ripple")) continue;
      const cs = getComputedStyle(el);
      if (cs.display.startsWith("inline") || cs.display === "none") continue;
      let own = "";
      let blockChild = false;
      let inlineOp = 0;
      let inlineCount = 0;
      let minFont = parseFloat(cs.fontSize);
      for (const c of el.childNodes) {
        if (c.nodeType === 3) {
          if (c.textContent.trim()) ((own += c.textContent), (inlineOp = Math.max(inlineOp, 1)), inlineCount++);
        } else if (c.nodeType === 1) {
          const ccs = getComputedStyle(c);
          if (ccs.display.startsWith("inline")) {
            if (c.textContent.trim()) {
              own += c.textContent;
              inlineCount++;
              inlineOp = Math.max(inlineOp, parseFloat(ccs.opacity));
              minFont = Math.min(minFont, parseFloat(ccs.fontSize));
            }
          } else if (c.textContent.trim()) blockChild = true;
        }
      }
      if (!own.trim() || blockChild) continue;
      const op = visibleOpacity(el) * (inlineCount ? inlineOp : 1);
      if (op < 0.1) continue;
      const range = document.createRange();
      range.selectNodeContents(el);
      const rr = range.getBoundingClientRect();
      const r = ancestorsClip(el, rr);
      if (r.right - r.left < 4 || r.bottom - r.top < 4) continue;
      if (r.right < 0 || r.bottom < 0 || r.left > W || r.top > H) continue;
      // rendered size: CSS font size times the element's scale (transforms)
      const br = el.getBoundingClientRect();
      const sx = el.offsetWidth ? br.width / el.offsetWidth : 1;
      const sy = el.offsetHeight ? br.height / el.offsetHeight : 1;
      const scale = Math.min(sx, sy) || 1;
      out.push({
        el,
        zone: zoneOf(el),
        typo: withTypo ? typo(el) : undefined,
        desc: describe(el),
        // innerText keeps the spaces between word spans ("Marvel pre-sold", not "Marvelpre-sold")
        text: ((inlineCount > 1 ? el.innerText : own) || own).replace(/\s+/g, " ").trim().slice(0, 120),
        rect: R(r),
        font: Math.round(minFont * scale * 10) / 10,
        opacity: Math.round(op * 100) / 100,
        ticker: !!el.closest(".ticktrack, .trk, .tkr, .ticker, .marquee"),
        color: cs.color,
      });
    }
    // drop text hidden under an opaque layer (another scene): the topmost solid element at a few points must be the text's
    document.documentElement.classList.add("dc-pe");
    const seen = out.filter((b) => {
      const [l, t, r, bt] = b.rect;
      const pts = [[l + (r - l) * 0.25, (t + bt) / 2], [(l + r) / 2, (t + bt) / 2], [l + (r - l) * 0.75, (t + bt) / 2]];
      return pts.some(([x, y]) => {
        if (x < 0 || y < 0 || x > W || y > H) return true;
        for (const e of document.elementsFromPoint(x, y)) {
          if (b.el === e || b.el.contains(e)) return true;
          if (e.closest && e.closest(".mascot")) continue;
          if (out.some((o) => o !== b && o.el.contains(e))) continue;
          if (isSolid(e)) return false;
        }
        return true;
      });
    });
    document.documentElement.classList.remove("dc-pe");
    return seen.map(({ el, ...rest }) => ({ ...rest, solidBehind: panelBehind(el) }));
  }
  /** is the text on its own panel (an ancestor with a mostly opaque background colour)? */
  function panelBehind(el) {
    for (let a = el; a && a !== stage; a = a.parentElement) {
      const cs = getComputedStyle(a);
      const m = cs.backgroundColor.match(/rgba?\(([^)]+)\)/);
      if (m) {
        const p = m[1].split(",").map(parseFloat);
        if ((p.length < 4 ? 1 : p[3]) * visibleOpacity(a) >= 0.85) return true;
      }
    }
    return false;
  }

  /* ---------- mascot ---------- */
  function mascot() {
    let best = null;
    for (const m of document.querySelectorAll(".mascot")) {
      const op = visibleOpacity(m);
      if (op < 0.3) continue;
      let L = Infinity, T = Infinity, Rt = -Infinity, Bt = -Infinity, n = 0;
      for (const e of m.querySelectorAll("*")) {
        if (e.children.length || e.closest(MASCOT_SKIP)) continue;
        const r = e.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) continue;
        if (visibleOpacity(e) < 0.3) continue;
        const cs = getComputedStyle(e);
        if (parseFloat(cs.scale) === 0) continue;
        L = Math.min(L, r.left); T = Math.min(T, r.top); Rt = Math.max(Rt, r.right); Bt = Math.max(Bt, r.bottom);
        n++;
      }
      if (!n) continue;
      const box = clipRect({ left: L, top: T, right: Rt, bottom: Bt });
      if (area(box) < 4) continue;
      const poseEl = m.matches("[data-pose]") ? m : m.querySelector("[data-pose]");
      const dots = m.querySelectorAll(".m-dot");
      const pose = poseEl ? poseEl.dataset.pose : dots.length ? "dots-" + Math.round([...dots].filter((d) => visibleOpacity(d) > 0.5 && parseFloat(getComputedStyle(d).scale || 1) > 0.3).length / 6) : "unknown";
      const face = m.querySelector('[data-part~="face"]');
      const c = { rect: R(box), h: (box.bottom - box.top) / H, cx: (box.left + box.right) / 2 / W, cy: (box.top + box.bottom) / 2 / H, pose, parts: n, face: face ? visibleOpacity(face) >= 0.5 : null, faceRect: face ? R(face.getBoundingClientRect()) : null, frame: R(m.getBoundingClientRect()) };
      if (!best || c.h > best.h) best = c;
    }
    return best;
  }


  /* ---------- news plan §5.4 / §6.3: zones and typography (for `video-maker check-layout`) ---------- */
  const zoneOf = (el) => {
    const z = el && el.closest ? el.closest("[data-zone]") : null;
    return z ? z.dataset.zone : null;
  };
  let CANVAS = null;
  function canvasFont(cs) {
    return `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  }
  /** §6.3: space width / average glyph width in the element's real font, the closest gap between two adjacent words
   *  on one line (em of the rendered size), letter-spacing, text-stroke, case, fonts loaded */
  function typo(el) {
    const cs = getComputedStyle(el);
    CANVAS = CANVAS || document.createElement("canvas").getContext("2d");
    CANVAS.font = canvasFont(cs);
    const text = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
    const glyphs = text.replace(/\s/g, "");
    const ls = parseFloat(cs.letterSpacing) || 0;
    const ws = parseFloat(cs.wordSpacing) || 0;
    const fsz = parseFloat(cs.fontSize) || 16;
    const avg = glyphs.length ? CANVAS.measureText(glyphs).width / glyphs.length + ls : 0;
    const space = CANVAS.measureText(" ").width + ws + ls;
    // per-word rects (Range.getClientRects): words split by whitespace across every text node of the element
    const words = [];
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      const s = n.textContent;
      const re = /\S+/g;
      let m;
      while ((m = re.exec(s))) {
        const r = document.createRange();
        r.setStart(n, m.index);
        r.setEnd(n, m.index + m[0].length);
        const rects = [...r.getClientRects()].filter((q) => q.width > 0.5 && q.height > 0.5);
        if (!rects.length) continue;
        // a word that starts right where the previous text node's word ended (no whitespace between) is one word
        const joined = m.index === 0 && words.length && !/\s$/.test(words[words.length - 1].tail);
        const w = { w: m[0], first: rects[0], last: rects[rects.length - 1], tail: s.slice(m.index + m[0].length) };
        if (joined) {
          const prev = words[words.length - 1];
          prev.w += m[0];
          prev.last = w.last;
          prev.tail = w.tail;
        } else words.push(w);
      }
    }
    // the rendered em: font size × scale
    const br = el.getBoundingClientRect();
    const scale = el.offsetWidth ? br.width / el.offsetWidth || 1 : 1;
    const em = fsz * scale;
    let minGap = null, gapAt = "";
    for (let i = 1; i < words.length; i++) {
      const a = words[i - 1].last, b = words[i].first;
      const sameLine = Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2) < Math.min(a.height, b.height) * 0.5;
      if (!sameLine || b.left < a.left) continue;
      const g = (b.left - a.right) / em;
      if (minGap === null || g < minGap) (minGap = g), (gapAt = words[i - 1].w + " " + words[i].w);
    }
    const shown = cs.textTransform === "uppercase" ? text.toUpperCase() : text;
    const letters = shown.replace(/[^A-Za-z]/g, "");
    const caps = letters.length >= 3 && letters === letters.toUpperCase();
    const fam = cs.fontFamily.split(",")[0].trim();
    let fontOk = true;
    try {
      fontOk = document.fonts.check(`${cs.fontWeight} ${cs.fontSize} ${fam}`, glyphs.slice(0, 20) || "A");
    } catch {}
    return {
      spaceRatio: avg ? Math.round((space / avg) * 1000) / 1000 : null,
      minGapEm: minGap === null ? null : Math.round(minGap * 1000) / 1000,
      gapAt,
      words: words.length,
      letterSpacing: ls,
      wordSpacing: ws,
      stroke: parseFloat(cs.webkitTextStrokeWidth || cs.getPropertyValue("-webkit-text-stroke-width")) || 0,
      caps,
      family: fam,
      fontOk,
    };
  }
  function layout() {
    const tx = texts(true);
    const pics = pictures(false).map((p) => p);
    const zones = [...stage.querySelectorAll("[data-zone]")]
      .filter((z) => visibleOpacity(z) >= 0.1)
      .map((z) => {
        const cs = getComputedStyle(z);
        return { zone: z.dataset.zone, recipe: z.dataset.recipe || null, poster: z.dataset.poster === "1", rect: R(z.getBoundingClientRect()), overflow: cs.overflowX + " " + cs.overflowY };
      });
    const fitFails = [...stage.querySelectorAll("[data-fit-fail]")].filter((e) => visibleOpacity(e) >= 0.1).map((e) => ({ text: (e.textContent || "").trim().slice(0, 80), reason: e.dataset.fitFail, zone: zoneOf(e) }));
    const broken = [...stage.querySelectorAll("img")].filter((i) => visibleOpacity(i) >= 0.1 && i.complete && !i.naturalWidth).map((i) => ({ src: i.getAttribute("src"), zone: zoneOf(i) }));
    return { W, H, texts: tx, pictures: pics, mascot: mascot(), zones, fitFails, broken, fonts: window.__fonts || null };
  }

  window.__dp = {
    W,
    H,
    async init() {
      const urls = [...new Set(Object.values((window.__DATA && window.__DATA.images) || {}).map((i) => i.src))];
      for (const el of pictureElements()) {
        const u = el.tagName === "IMG" ? el.src : urlOf(getComputedStyle(el).backgroundImage);
        if (u) urls.push(u);
      }
      await preload([...new Set(urls)]);
      return { W, H, pictures: PICS.length, images: NAT.size };
    },
    still() {
      return { W, H, texts: texts(), pictures: pictures(false), mascot: mascot() };
    },
    sample() {
      return { pictures: pictures(true).map((p) => ({ file: p.file, slot: p.slot, zone: p.zone, poster: p.poster, area: Math.round(p.area * 1000) / 1000, opacity: p.opacity, blur: p.blur, backdrop: p.backdrop || p.backdropClass })), mascot: mascot() };
    },
    layout() {
      return layout();
    },
    hideText(on) {
      document.documentElement.classList.toggle("dc-notext", !!on);
      return true;
    },
  };
})();
