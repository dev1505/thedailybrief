/*
 * Shared building blocks for every template: data access, DOM helpers, narration karaoke,
 * cursor, camera, the pixel mascot (with shape morphing), images, data panels and the cold open.
 * Templates only decide layout and choreography.
 */
(function () {
  const { anim, set, loop, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const D = window.__DATA;
  const B = D.brief;
  const TL = D.timeline;
  const blocks = TL.blocks;
  const LINES = {};
  Object.values(blocks).forEach((b) => (b.lines || []).forEach((l) => (LINES[l.id] = l)));
  const T = (id) => blocks[id];
  const total = TL.duration;
  const IMG = D.images || {};
  /* format: long = 1920×1080; short (YouTube Short) and reel (Instagram/Facebook Reel) = 1080×1920 */
  const FORMAT = B.format || "long";
  const VERTICAL = FORMAT === "short" || FORMAT === "reel";
  const W = VERTICAL ? 1080 : 1920;
  const H = VERTICAL ? 1920 : 1080;
  const ACCENT = (B.theme && B.theme.accent) || "#2258e5";
  const ACCENT_INK = (B.theme && B.theme.accentInk) || ACCENT;
  document.documentElement.style.setProperty("--accent", ACCENT);
  document.documentElement.style.setProperty("--accent-ink", ACCENT_INK);

  /* ================= per-video style (same template, different video) ================= */
  const S = Object.assign(
    { seed: 1, variant: "v-0", mirror: false, layout: "a", grid: "even", density: "regular", emphasis: "underline", titleCase: "none",
      titleWeight: 700, titleScale: 1, titleAlign: "left", frame: "rounded", captions: "bottom", motion: "smooth",
      transitions: ["slide", "zoom", "flip", "wipe", "whip", "drop", "iris", "split"], hue: 0, accent2: ACCENT, bg: 0, reveal: "word" },
    B.style || {}
  );
  {
    const ds = document.documentElement.style;
    ds.setProperty("--accent-2", S.accent2);
    ds.setProperty("--title-weight", S.titleWeight);
    ds.setProperty("--title-scale", S.titleScale);
    ds.setProperty("--title-align", S.titleAlign);
    ds.setProperty("--hue", S.hue + "deg");
    ds.setProperty("--gap", { airy: "34px", regular: "24px", packed: "16px" }[S.density] || "24px");
    const cls = [`emph-${S.emphasis}`, `case-${S.titleCase}`, `frame-${S.frame}`, `grid-${S.grid}`, `lay-${S.layout}`, `dens-${S.density}`, `cap-${S.captions}`, `motion-${S.motion}`, `bg-${S.bg}`, S.mirror ? "mirror" : "no-mirror"];
    document.documentElement.classList.add(...cls);
  }
  /* ================= layout zones (fix plan step 3) =================
   * The zone numbers live in config/design-gates.json → zones (project.ts writes them into data.js as __DATA.zones);
   * the copy below is only the fallback for a page built without them. Every rect is {x, y, w, h} in frame pixels.
   *   K.zones(fmt)              → { frame, picture, text, mascot, … } for "short"/"reel" (9:16) or "long" (16:9)
   *   K.freeRects(used, o)      → the rects of the format's free area (o.area, default the whole frame minus the
   *                               margins) left after subtracting `used` (rects or elements: picture and text placed)
   *   K.mascotSpot(used, o)     → {x, y} centre for the host: the mascot zone when it is free, else the centre of
   *                               the largest free rect that holds o.size (the step-6 solver replaces this)
   * Kits (step 7) and the mascot solver (step 6) build on these; a theme never hard-codes a zone number. */
  const ZONES_DEFAULT = {
    short: {
      frame: { w: 1080, h: 1920 }, top: { x: 0, y: 0, w: 1080, h: 220 }, picture: { x: 60, y: 220, w: 960, h: 860 },
      text: { x: 90, y: 1080, w: 900, h: 370 }, text_col: { x: 140, y: 1080, w: 800, h: 370 }, mascot: { x: 140, y: 1450, w: 800, h: 200 },
      bottom: { x: 0, y: 1650, w: 1080, h: 270 }, right_strip: { x: 940, y: 900, w: 140, h: 1020 }, text_max_w: 900, min_font_px: 42,
    },
    long: {
      frame: { w: 1920, h: 1080 }, safe: { x: 60, y: 60, w: 1800, h: 960 }, picture: { x: 80, y: 120, w: 1180, h: 810 },
      text: { x: 1300, y: 120, w: 540, h: 610 }, mascot: { x: 1300, y: 760, w: 540, h: 260 }, min_picture_share: 0.45, min_font_px: 36,
    },
  };
  const ZONES = { short: { ...ZONES_DEFAULT.short, ...((D.zones || {}).short || {}) }, long: { ...ZONES_DEFAULT.long, ...((D.zones || {}).long || {}) } };
  const zkey = (fmt) => (fmt === "short" || fmt === "reel" || fmt === "vertical" || fmt === "9x16" ? "short" : fmt === "long" || fmt === "16x9" ? "long" : VERTICAL ? "short" : "long");
  /** the zone rects of a format (copies: callers may change them) */
  function zones(fmt = FORMAT) {
    return JSON.parse(JSON.stringify(ZONES[zkey(fmt)]));
  }
  const asRect = (r) => {
    if (!r) return null;
    if (r.getBoundingClientRect) {
      const b = r.getBoundingClientRect();
      const st = document.getElementById("stage");
      const s = st ? st.getBoundingClientRect() : { left: 0, top: 0 };
      const k = st && st.offsetWidth ? s.width / st.offsetWidth || 1 : 1;
      return { x: (b.left - s.left) / k, y: (b.top - s.top) / k, w: b.width / k, h: b.height / k };
    }
    return { x: r.x ?? r.left ?? 0, y: r.y ?? r.top ?? 0, w: r.w ?? r.width ?? 0, h: r.h ?? r.height ?? 0 };
  };
  /** the usable area of a format: 9:16 = between the top and bottom margins, minus the right button strip from
   *  its y down (kept as two rects); 16:9 = the safe rect */
  function usable(fmt = FORMAT) {
    const z = ZONES[zkey(fmt)];
    if (zkey(fmt) === "long") return [{ ...z.safe }];
    const top = z.top.y + z.top.h;
    const bot = z.bottom.y;
    const sy = z.right_strip.y;
    return [{ x: 0, y: top, w: z.frame.w, h: sy - top }, { x: 0, y: sy, w: z.right_strip.x, h: bot - sy }];
  }
  /** rect a minus rect b → up to four rects (guillotine split: full-width bands above/below, side pieces between) */
  function subRect(a, b) {
    const ax2 = a.x + a.w, ay2 = a.y + a.h, bx2 = b.x + b.w, by2 = b.y + b.h;
    if (b.x >= ax2 || bx2 <= a.x || b.y >= ay2 || by2 <= a.y) return [a];
    const out = [];
    if (b.y > a.y) out.push({ x: a.x, y: a.y, w: a.w, h: b.y - a.y });
    if (by2 < ay2) out.push({ x: a.x, y: by2, w: a.w, h: ay2 - by2 });
    const y0 = Math.max(a.y, b.y), y1 = Math.min(ay2, by2);
    if (b.x > a.x) out.push({ x: a.x, y: y0, w: b.x - a.x, h: y1 - y0 });
    if (bx2 < ax2) out.push({ x: bx2, y: y0, w: ax2 - bx2, h: y1 - y0 });
    return out.filter((r) => r.w > 0 && r.h > 0);
  }
  /** free rects left in the format's usable area (or o.area) once `used` (rects or elements) are taken; pieces
   *  thinner than o.min px (default 40) are dropped; biggest first */
  function freeRects(used = [], o = {}) {
    let free = (o.area ? [].concat(o.area).map(asRect) : usable(o.format)).map((r) => ({ ...r }));
    for (const u of [].concat(used).map(asRect).filter(Boolean)) free = free.flatMap((r) => subRect(r, u));
    const min = o.min ?? 40;
    return free.filter((r) => r.w >= min && r.h >= min).sort((p, q) => q.w * q.h - p.w * p.h);
  }
  /** where the host stands: the centre of the mascot zone if nothing in `used` covers it, else the centre of the
   *  largest free rect that holds a box of o.size (default 200) px; returns {x, y, rect} (x, y = box centre) */
  function mascotSpot(used = [], o = {}) {
    const z = ZONES[zkey(o.format)];
    const size = o.size ?? 200;
    const mz = o.zone ? asRect(o.zone) : z.mascot;
    const inZone = freeRects(used, { area: mz, format: o.format, min: 1 });
    const fitsZone = inZone.find((r) => r.w >= Math.min(size, mz.w) && r.h >= Math.min(size, mz.h));
    const r = fitsZone || freeRects(used, { format: o.format }).find((q) => q.w >= size && q.h >= size) || mz;
    return { x: Math.round(r.x + r.w / 2), y: Math.round(r.y + r.h / 2), rect: r };
  }
  {
    // the zones as CSS variables too (--z-picture-y …) so a stylesheet never repeats a zone number
    const ds = document.documentElement.style;
    for (const [k, v] of Object.entries(ZONES[zkey(FORMAT)])) {
      if (v && typeof v === "object") for (const [p, n] of Object.entries(v)) ds.setProperty(`--z-${k.replace(/_/g, "-")}-${p}`, n + "px");
      else if (typeof v === "number") ds.setProperty(`--z-${k.replace(/_/g, "-")}`, String(v));
    }
  }
  /** the smallest text allowed on screen (fix plan: 42 px in 9:16, 36 px in 16:9; the kids channel keeps its own) */
  const KIDS = (B.theme && B.theme.template) === "kids";
  const FONT_FLOOR = KIDS ? 0 : ZONES[zkey(FORMAT)].min_font_px || 0;
  /* ================= layout recipes + text fitting (news plan §5, §6) =================
   * The numbers live in config/design-gates.json → recipes / text_fit / typography (project.ts writes them into
   * data.js as __DATA.layout). A scene names a recipe; it never writes coordinates.
   *   K.recipe(name, fmt)          → { name, format, centred, zones: { image, image2?, sign, pip, brand, caption?, … } }
   *                                  every zone {x, y, w, h} in frame px; 9:16 recipes all use the tower zones (§10.2);
   *                                  throws for an unknown recipe or one the format forbids (face-off in a Short)
   *   K.recipes(fmt)               → the recipe names of a format
   *   K.zoneBox(parent, rcp, zone) → an absolutely placed div[data-zone][data-recipe] at the zone rect, overflow
   *                                  hidden (pictures inside use object-fit: contain); parent must sit at the frame origin
   *   K.fitText(el, zone, size)    → steps the font from the preferred size down by 4 px to the minimum (size = "big" |
   *                                  "small" | {pref, min, max_words, line_height}); fails (data-fit-fail, ok: false)
   *                                  when the text is still too big at the minimum or has too many words. Never
   *                                  shrinks below the minimum, never overflows, never ellipsis. The layout check
   *                                  fails every scene with a data-fit-fail element.
   *   K.revealLine(el, t)          → the whole line fades in rising 12 px over 250 ms (§6.2)
   *   K.revealWords(spans, toks)   → per word by opacity only; the line is laid out first so nothing re-flows
   *   K.fontsCheck()               → { family: document.fonts.check() } for the self-hosted faces (run by K.ready)
   */
  /* recipes:begin (pure; test/recipes.test.mjs evaluates this block on its own) */
  const LAYOUT = D.layout || null;
  const zr = (z) => ({ x: z.x[0], y: z.y[0], w: z.x[1] - z.x[0], h: z.y[1] - z.y[0] });
  function recipeNames(fmt = FORMAT) {
    if (!LAYOUT) return [];
    const L = LAYOUT.recipes;
    const all = Object.keys(L.long.list);
    return zkey(fmt) === "long" ? all : all.filter((n) => !(L.short.not_allowed || {})[n]);
  }
  function recipe(name, fmt = FORMAT) {
    if (!LAYOUT) throw new Error("K.recipe: __DATA.layout is missing (build the page with project.ts)");
    const L = LAYOUT.recipes;
    const k = zkey(fmt);
    if (!L.long.list[name]) throw new Error(`K.recipe: unknown recipe "${name}" (${Object.keys(L.long.list).join(", ")})`);
    const out = { name, format: k, centred: false, zones: {}, meta: {} };
    const add = (zn, z) => {
      out.zones[zn] = zr(z);
      const extra = Object.fromEntries(Object.entries(z).filter(([p]) => p !== "x" && p !== "y"));
      if (Object.keys(extra).length) out.meta[zn] = extra;
    };
    if (k === "long") {
      for (const [zn, z] of Object.entries(L.long.list[name])) add(zn, z);
      for (const [zn, z] of Object.entries(L.long.common || {})) add(zn, z);
      out.centred = (L.long.centred || []).includes(name);
    } else {
      const no = (L.short.not_allowed || {})[name];
      if (no) throw new Error(`K.recipe: "${name}" is not allowed in a Short: ${no}`);
      const noPic = (L.short.no_picture || []).includes(name);
      for (const [zn, z] of Object.entries(L.short.tower)) if (!(noPic && zn === "image")) add(zn, z);
      for (const [zn, z] of Object.entries(L.short.common || {})) add(zn, z);
      const src = L.long.list[name];
      for (const zn of Object.keys(out.zones)) if (src[zn]) out.meta[zn] = { ...(out.meta[zn] || {}), ...Object.fromEntries(Object.entries(src[zn]).filter(([p]) => p !== "x" && p !== "y")) };
      out.centred = true;
    }
    return out;
  }
  function textSize(size, fmt = FORMAT) {
    if (size && typeof size === "object") return { line_height: 1.2, max_words: 99, ...size };
    const tf = LAYOUT && LAYOUT.text_fit;
    if (!tf) throw new Error("K.fitText: __DATA.layout.text_fit is missing");
    const s = tf[zkey(fmt)][size || "big"];
    if (!s) throw new Error(`K.fitText: unknown size "${size}"`);
    return { ...s, step: tf.step_px || 4 };
  }
  /* recipes:end */
  function zoneBox(parent, rcp, zone, cls = "") {
    const r = rcp.zones[zone];
    if (!r) throw new Error(`K.zoneBox: recipe ${rcp.name} has no zone "${zone}"`);
    const el = h("div", ("zone zone-" + zone + " " + cls).trim(), parent);
    el.dataset.zone = zone;
    el.dataset.recipe = rcp.name;
    if (rcp.meta[zone] && rcp.meta[zone].poster) el.dataset.poster = "1";
    Object.assign(el.style, { position: "absolute", left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px", overflow: "hidden", boxSizing: "border-box" });
    return el;
  }
  const FIT_FAILS = (window.__fitFails = window.__fitFails || []);
  function fitText(el, zone, size = "big", o = {}) {
    const s = textSize(size, o.format);
    const step = s.step || 4;
    const pad = o.pad ?? (VERTICAL && LAYOUT ? LAYOUT.recipes.short.sign_pad || 0 : 0);
    const zw = (zone && zone.getBoundingClientRect ? zone.clientWidth : zone.w) - 2 * pad;
    const zh = (zone && zone.getBoundingClientRect ? zone.clientHeight : zone.h) - (o.padY ?? 0) * 2;
    el.dataset.fontFloor = "off"; // the plan's §5.3 minimums, not the older floor, apply to a fitted sign
    el.dataset.fitSize = typeof size === "string" ? size : "custom";
    Object.assign(el.style, { lineHeight: String(s.line_height), textWrap: "balance", wordSpacing: "normal", overflowWrap: "normal", maxWidth: zw + "px" });
    const words = (el.textContent || "").trim().split(/\s+/).filter(Boolean).length;
    const fits = () => el.scrollWidth <= zw + 0.5 && el.offsetWidth <= zw + 0.5 && el.scrollHeight <= zh + 0.5;
    let px = s.pref;
    let ok = false;
    for (; px >= s.min; px -= step) {
      el.style.fontSize = px + "px";
      if (fits()) {
        ok = true;
        break;
      }
    }
    if (!ok) px = s.min, (el.style.fontSize = px + "px");
    let reason = "";
    if (words > s.max_words) reason = `${words} words, max ${s.max_words} for ${el.dataset.fitSize} text: shorten the line`;
    else if (!ok) reason = `does not fit ${Math.round(zw)}×${Math.round(zh)} px at the ${s.min} px minimum: shorten the line`;
    if (reason) {
      el.dataset.fitFail = reason;
      FIT_FAILS.push({ text: (el.textContent || "").trim().slice(0, 80), reason });
    } else delete el.dataset.fitFail;
    return { ok: !reason, size: px, words, reason };
  }
  function revealLine(el, t, o = {}) {
    const R = (LAYOUT && LAYOUT.typography && LAYOUT.typography.reveal) || { rise_px: 12, ms: 250 };
    anim(el, [{ opacity: 0, translate: `0 ${R.rise_px}px` }, { opacity: 1, translate: "0 0" }], t, (o.ms ?? R.ms) / 1000, { ease: "out" });
  }
  function revealWords(spans, toks, o = {}) {
    // the whole line is laid out already; each word only changes opacity, so the line never re-flows
    spans.forEach((sp, i) => anim(sp, [{ opacity: o.from ?? 0 }, { opacity: 1 }], Math.max(o.min ?? 0, (toks[i] || toks[toks.length - 1]).s - 0.04), o.dur ?? 0.12));
  }
  const FONT_FACES = ["Display", "Text", "Serif", "Clash", "Satoshi", "Mono", "Deva", "DevaSerif", "Bricolage", "Fraunces", "Sora", "SpaceGrotesk", "Baloo2", "Manrope"];
  function fontsCheck() {
    const out = {};
    for (const f of FONT_FACES) out[f] = document.fonts.check(`400 40px "${f}"`, "Aa");
    return out;
  }
  /** deterministic 0..1 for a key (same video ⇒ same value; new variant ⇒ new value) */
  const vr = (key) => {
    let x = (S.seed ^ 2166136261) >>> 0;
    for (const ch of String(key)) x = Math.imul(x ^ ch.charCodeAt(0), 16777619);
    x ^= x >>> 15;
    x = Math.imul(x, 2246822507);
    x ^= x >>> 13;
    return (x >>> 0) / 4294967296;
  };
  /** pick one of options for a key, e.g. K.pick("board", ["grid", "carousel", "stack"]) */
  const pick = (key, options) => options[Math.floor(vr(key) * options.length) % options.length];
  /** x mirrored when the variant flips the layout (pass x of the left edge and the element width) */
  const mx = (x, w = 0, frameW = null) => (S.mirror ? (frameW ?? (B.format === "short" || B.format === "reel" ? 1080 : 1920)) - x - w : x);
  /** section transition for the i-th section (cycles through the variant's shuffled list) */
  const transition = (i) => S.transitions[i % S.transitions.length];
  const EASES = { snappy: { in: "out", pop: "spring" }, smooth: { in: "outSoft", pop: "springSoft" }, bouncy: { in: "spring", pop: "spring" } };
  const ease = (kind = "in") => (EASES[S.motion] || EASES.smooth)[kind] || "out";
  /** title text in the variant's case */
  const titleCase = (t) =>
    S.titleCase === "upper" ? String(t).toUpperCase() : S.titleCase === "title" ? titleWords(t) : t;
  // proper title case: every word capitalised except short joining words in the middle (first and last always)
  const SMALL = /^(a|an|the|and|but|or|nor|of|in|on|at|to|for|by|as|vs\.?)$/i;
  function titleWords(t) {
    return String(t).replace(/(^|[\s(“"'-])([a-z][\w']*)/g, (m, pre, w, off, all) => (off > 0 && SMALL.test(w) && /[a-z]/i.test(all.slice(off + m.length)) ? m : pre + w[0].toUpperCase() + w.slice(1)));
  }
  /**
   * Split a box into n cells with a variant-chosen arrangement, so panels/pictures land in different places
   * every video while always filling the box. Returns [{x, y, w, h}] (in box coordinates, gap applied).
   * o.grid overrides the variant ("even" | "hero" | "mosaic" | "stack"); o.weights favours some cells.
   */
  function layout(n, box, o = {}) {
    const gap = o.gap ?? { airy: 30, regular: 22, packed: 14 }[S.density] ?? 22;
    const mode = o.grid || S.grid;
    const X = box.x || 0, Y = box.y || 0, Wb = box.w, Hb = box.h;
    if (n <= 0) return [];
    if (n === 1) return [{ x: X, y: Y, w: Wb, h: Hb }];
    const cells = [];
    const rowsOf = (items, x, y, w, hh, rows) => {
      const per = Math.ceil(items / rows);
      let k = 0;
      for (let r = 0; r < rows && k < items; r++) {
        const inRow = Math.min(per, items - k);
        const rh = (hh - gap * (rows - 1)) / rows;
        const cw = (w - gap * (inRow - 1)) / inRow;
        for (let c = 0; c < inRow; c++, k++) cells.push({ x: x + c * (cw + gap), y: y + r * (rh + gap), w: cw, h: rh });
      }
    };
    if (mode === "stack") {
      const horizontal = Wb > Hb * 1.6 && n <= 4;
      if (horizontal) rowsOf(n, X, Y, Wb, Hb, 1);
      else rowsOf(n, X, Y, Wb, Hb, n <= 3 ? n : Math.ceil(n / 2));
    } else if (mode === "hero" && n >= 3) {
      // one big cell + the rest around it (side chosen by the variant)
      const side = vr("hero-side" + n) < 0.5;
      const hw = Wb > Hb ? (Wb - gap) * 0.55 : Wb;
      const hh2 = Wb > Hb ? Hb : (Hb - gap) * 0.5;
      const hx = Wb > Hb ? (side ? X : X + Wb - hw) : X;
      const hy = Wb > Hb ? Y : side ? Y : Y + Hb - hh2;
      cells.push({ x: hx, y: hy, w: hw, h: hh2 });
      const rx = Wb > Hb ? (side ? X + hw + gap : X) : X;
      const ry = Wb > Hb ? Y : side ? Y + hh2 + gap : Y;
      const rw = Wb > Hb ? Wb - hw - gap : Wb;
      const rh = Wb > Hb ? Hb : Hb - hh2 - gap;
      const m = n - 1;
      rowsOf(m, rx, ry, rw, rh, Wb > Hb ? Math.min(m, m <= 2 ? m : Math.ceil(m / 2)) : Math.ceil(m / 2));
    } else if (mode === "mosaic" && n >= 3) {
      // two columns/rows of unequal sizes, split points varied
      const cols = Wb > Hb ? 2 : 1;
      const split = 0.42 + vr("mosaic" + n) * 0.16;
      if (cols === 2) {
        const a = Math.ceil(n / 2);
        const w1 = (Wb - gap) * split;
        rowsOf(a, X, Y, w1, Hb, a);
        rowsOf(n - a, X + w1 + gap, Y, Wb - w1 - gap, Hb, n - a);
      } else {
        const a = Math.ceil(n / 2);
        const h1 = (Hb - gap) * split;
        rowsOf(a, X, Y, Wb, h1, 1);
        rowsOf(n - a, X, Y + h1 + gap, Wb, Hb - h1 - gap, 1);
      }
    } else {
      const ratio = Wb / Hb;
      let best = 1;
      for (let rws = 1; rws <= n; rws++) {
        const cols = Math.ceil(n / rws);
        const cellR = (Wb / cols) / (Hb / rws);
        if (Math.abs(Math.log(cellR / (o.cellRatio || 1.5))) < Math.abs(Math.log(((Wb / Math.ceil(n / best)) / (Hb / best)) / (o.cellRatio || 1.5)))) best = rws;
      }
      rowsOf(n, X, Y, Wb, Hb, best);
      void ratio;
    }
    // mirrored variants read right-to-left
    if (S.mirror && o.mirror !== false) cells.forEach((c) => (c.x = X + Wb - (c.x - X) - c.w));
    // variant order of filling: the first item does not always take the first cell
    if (o.shuffle) {
      for (let i = cells.length - 1; i > 0; i--) {
        const j = Math.floor(vr("cell" + i + n) * (i + 1));
        [cells[i], cells[j]] = [cells[j], cells[i]];
      }
    }
    return cells.map((c) => ({ x: Math.round(c.x), y: Math.round(c.y), w: Math.round(c.w), h: Math.round(c.h) }));
  }
  /** place an element into a cell (absolute) */
  const place = (el, c) => (el.style.cssText += `;position:absolute;left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px`);
  /** frame class for a picture, varied per variant (and per slot so a wall is not uniform) */
  const frame = (slot) => "fr-" + (S.frame === "tilted" ? (vr(slot) < 0.5 ? "tilt-l" : "tilt-r") : S.frame);

  /* ================= language ================= */
  const LANG = B.lang || "en";
  document.documentElement.lang = LANG;
  const HI = {
    "Welcome to {x}": "{x} में आपका स्वागत है", LIVE: "लाइव", "Your daily brief": "आपकी डेली ब्रीफ", Home: "होम",
    "Pick a topic and the brief builds itself from today's coverage.": "टॉपिक चुनिए, ब्रीफ आज की खबरों से खुद बन जाएगी।",
    Brief: "ब्रीफ", Building: "तैयार हो रही है", Recap: "रीकैप", "Today's brief": "आज की ब्रीफ",
    "What's moving {x} right now?": "{x} में अभी क्या चल रहा है?", "Type a company, a market or a theme…": "कंपनी, मार्केट या कोई टॉपिक लिखिए…",
    News: "खबरें", Trends: "ट्रेंड्स", Market: "मार्केट", "Build brief": "ब्रीफ बनाएं", "People also search": "लोग ये भी सर्च कर रहे हैं",
    "Building your brief": "आपकी ब्रीफ तैयार हो रही है", "Reading headlines": "हेडलाइंस पढ़ रहे हैं", "outlets, last 72 hours": "आउटलेट्स, पिछले 72 घंटे",
    "Grouping stories": "स्टोरीज़ ग्रुप कर रहे हैं", "Reading today's news": "आज की खबरें पढ़ रहे हैं", "Last 3 days": "पिछले 3 दिन", "Cutting what you know": "जो आप जानते हैं, वो हटा रहे हैं", "Only the new stuff": "सिर्फ़ नई बातें", "Same story, different outlets": "एक स्टोरी, कई आउटलेट्स", "Checking searches": "सर्च देख रहे हैं",
    "What people are typing": "लोग क्या टाइप कर रहे हैं", "Pulling market data": "मार्केट डेटा ला रहे हैं", "Price, range and index moves": "कीमत, रेंज और इंडेक्स",
    "Writing the brief": "ब्रीफ लिख रहे हैं", sections: "हिस्से", Preparing: "तैयारी", Ready: "तैयार", Incoming: "आ रही खबरें",
    "Sources in this brief": "इस ब्रीफ के सोर्स", "Daily brief": "डेली ब्रीफ", today: "आज", Live: "लाइव", Covered: "पूरा हुआ", outlets: "आउटलेट्स",
    "Before you go": "जाने से पहले", "things to remember": "बातें याद रखें", Subscribe: "सब्सक्राइब", Subscribed: "सब्सक्राइब्ड",
    "New brief every weekday": "हर वर्किंग डे नई ब्रीफ", "Watch the full video": "पूरा वीडियो देखिए", "Full video on the channel": "पूरा वीडियो चैनल पर", "Also reporting": "और कौन रिपोर्ट कर रहा है", "Also in the news": "खबरों में और", Coverage: "कवरेज", "72h ago": "72 घंटे पहले", now: "अभी",
    "Why it matters": "क्यों ज़रूरी है", "Story type": "स्टोरी टाइप", "Mentions across {n} headlines": "{n} हेडलाइंस में ज़िक्र", "What people search": "लोग क्या सर्च कर रहे हैं",
    "Today vs the market": "आज बनाम मार्केट", "52-week range": "52 हफ्तों की रेंज", "Today's range": "आज की रेंज", "Prev close": "पिछला क्लोज़",
    Volume: "वॉल्यूम", "30-day avg": "30 दिन का औसत", "Quarterly revenue": "तिमाही रेवेन्यू", Pressure: "दबाव", Support: "सपोर्ट", Unclear: "साफ नहीं",
    outlet: "आउटलेट", "Today's news leans": "आज की खबरों का रुख", negative: "नेगेटिव", positive: "पॉज़िटिव", mixed: "मिला-जुला", "outlets, one story": "आउटलेट्स, एक स्टोरी",
    Today: "आज", "3 months": "3 महीने", "Issue": "अंक", "In this issue": "इस अंक में", "Cover story": "कवर स्टोरी", "Read": "पढ़ें", "Continue": "आगे",
    "Up next": "आगे", "On air": "ऑन एयर", "Rundown": "रनडाउन", "Feeds": "फीड्स", "Gathering feeds": "फीड्स जुटा रहे हैं", "Segment": "सेगमेंट",
    "Going to press": "छपने जा रहा है", "Search the wire": "वायर पर सर्च", "Go live": "लाइव जाएं", "Top stories": "मुख्य खबरें", Host: "होस्ट", Headlines: "सुर्खियाँ",
    "Today's subject": "आज का विषय", stories: "स्टोरीज़", Research: "रिसर्च", Takeaways: "मुख्य बातें", Share: "शेयर", "Zoom to fit": "पूरा देखें", searches: "सर्च", market: "मार्केट", headlines: "हेडलाइंस", Contents: "सूची", "In brief": "संक्षेप में", "Pages set": "पेज तैयार",
    "New issue every weekday": "हर वर्किंग डे नया अंक", "Notes": "नोट्स", "Sources": "सोर्स", "Done": "हो गया", "Map": "मैप", "Frames": "फ्रेम्स",
  };
  // genre themes (theme.json "labels") rename the base theme's words: "Reel" → "Episode", "Scene" → "Round"…
  const GENRE = D.genre || null;
  const tr = (s) => (LANG === "hi" ? (HI[s] ? HI[s] : s) : (GENRE?.labels?.[s] ?? s));

  /* ================= DOM helpers ================= */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  function h(tag, cls, parent, html) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (html !== undefined) el.innerHTML = html;
    if (parent) parent.appendChild(el);
    return el;
  }
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const ICON = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
    bell: '<path d="M6 16V11a6 6 0 1112 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 004 0"/>',
    news: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M7.5 9h9M7.5 12.5h9M7.5 16h5"/>',
    trend: '<path d="M3.5 17l5.5-5.5 4 4 7.5-8"/><path d="M15 7.5h5.5V13"/>',
    chart: '<path d="M4 20V5"/><path d="M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
    bolt: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    up: '<path d="M12 19V5M5.5 11.5L12 5l6.5 6.5"/>',
    down: '<path d="M12 5v14M5.5 12.5L12 19l6.5-6.5"/>',
    flat: '<path d="M5 12h14M14 7l5 5-5 5"/>',
    chev: '<path d="M6 9l6 6 6-6"/>',
    right: '<path d="M9 6l6 6-6 6"/>',
    send: '<path d="M12 19V6M6 11.5L12 5.5l6 6"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    people: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3 19c1-3.2 3.3-4.8 6-4.8s5 1.6 6 4.8"/><circle cx="17" cy="9.5" r="2.5"/><path d="M16.5 14.4c2 .3 3.6 1.7 4.5 4.6"/>',
    deal: '<path d="M3 12l4-4 4 3 3-3 4 1 3 3-6 6-3-2-3 2z"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    side: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M9.5 4.5v15"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20c1.2-3.8 4-5.6 7.5-5.6s6.3 1.8 7.5 5.6"/>',
    film: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M3.5 9.5h17M8 5l2 4.5M13 5l2 4.5"/>',
    image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
    rocket: '<path d="M12 3c3 2 4.5 5.5 4.5 9.5L14 17h-4l-2.5-4.5C7.5 8.5 9 5 12 3z"/><circle cx="12" cy="10" r="1.6"/><path d="M10 17l-1 3.5M14 17l1 3.5"/>',
    fire: '<path d="M12 21c-4 0-6.5-2.6-6.5-6.2 0-3.4 2.6-5.3 3.6-8.3 1.6 1.3 2.2 3 2.2 4.4 1.2-.8 2-2.4 2-4.4 2.6 1.9 5.2 5 5.2 8.3 0 3.6-2.5 6.2-6.5 6.2z"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0112 7.6 4.2 4.2 0 0119.5 10c0 5.4-7.5 10-7.5 10z"/>',
    thumb: '<path d="M7.5 10.5V20H4.5v-9.5zM7.5 10.5l4-7c1.6 0 2.6 1.2 2.2 2.8L13 9.5h5.2a2 2 0 012 2.3l-1.2 6.5a2 2 0 01-2 1.7H7.5"/>',
    share: '<path d="M14 5l6 6-6 6M20 11H10a6 6 0 00-6 6v1.5"/>',
    comment: '<path d="M4.5 5.5h15v10h-8l-4.5 4v-4h-2.5z"/>',
    bellring: '<path d="M6 16V11a6 6 0 1112 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 004 0M3 8.5c.4-2 1.4-3.6 3-4.8M21 8.5c-.4-2-1.4-3.6-3-4.8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    building: '<path d="M4.5 20.5V5.5l8-2v17M12.5 8.5h7v12M7.5 8.5h2M7.5 12h2M7.5 15.5h2M15.5 12h1.5M15.5 15.5h1.5M3 20.5h18"/>',
    trophy: '<path d="M7.5 4h9v5a4.5 4.5 0 01-9 0z"/><path d="M7.5 6H4.5c0 3 1.3 4.6 3.4 4.9M16.5 6h3c0 3-1.3 4.6-3.4 4.9"/><path d="M12 13.5V17M8.5 20h7l-1-3h-5z"/>',
  };
  const icon = (n, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24">${ICON[n] || ""}</svg>`;
  const KIND_ICON = { story: "news", trends: "trend", market: "chart", drivers: "bolt", watch: "eye", coverage: "news", profile: "user", people: "star", numbers: "rocket", gallery: "image", twist: "fire" };
  const KIND_SHAPE = { story: "news", trends: "search", market: "chart", drivers: "bolt", watch: "eye", coverage: "news", profile: "person", people: "star", numbers: "rocket", gallery: "film", twist: "bolt" };
  /** how the host reacts when a section opens (templates may override) */
  const KIND_REACT = { story: "wow", twist: "wow", numbers: "money", people: "love", market: "money", trends: "fire", gallery: "yay", drivers: "hmm", watch: "hmm", profile: "yay" };
  const TOPIC_CAT = String((B.theme && B.theme.category) || B.category || "").toLowerCase();
  const MONEY_TOPIC = /^(stock|stocks|company|markets?|finance|business|economy|crypto)$/.test(TOPIC_CAT) || !!(B.vars && B.vars.hasMarket);
  const SPORTS_TOPIC = /^(sports?|cricket|football|soccer|tennis|f1|racing)$/.test(TOPIC_CAT);
  const CAT_ICON = { Policy: "flag", Results: "chart", Deals: "deal", Rivals: "people", Product: "grid", People: "people", Market: "trend" };
  const PALETTE = ["#265adf", "#008687", "#c68206", "#d03275", "#0083be", "#d86105", "#596571", "#d02b31", "#6b4fd8"];

  function hash(s) {
    let x = 2166136261;
    for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
    return x >>> 0;
  }
  function initials(s) {
    const w = String(s).replace(/^the\s+/i, "").replace(/[^A-Za-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
    if (!w.length) return "•";
    if (w.length === 1) return w[0].slice(0, 2).replace(/^./, (c) => c.toUpperCase());
    return (w[0][0] + w[1][0]).toUpperCase();
  }
  function mono(source, parent, cls = "mono") {
    // the owner's rule: no outlet chips. The page's data has no outlet names (project.ts onScreen), so an outlet chip
    // has nothing to show: it stays in the layout (animations target it) but is never drawn.
    if (!String(source ?? "").trim()) {
      const none = h("div", cls + " mono-none", parent, "");
      none.style.display = "none";
      return none;
    }
    const el = h("div", cls, parent, esc(initials(source)));
    el.style.background = PALETTE[hash(source) % PALETTE.length];
    return el;
  }
  function soft(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  const CUR = { USD: "$", EUR: "€", GBP: "£", INR: "₹", JPY: "¥" };
  const fmtMoney = (v, cur) => (CUR[cur || "USD"] ?? "") + Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtPct = (v) => (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(2) + "%";

  function tokens(parent, line, cls = "w") {
    const spans = [];
    line.tokens.forEach((tk, i) => {
      const sp = h("span", cls + (tk.em ? " em" : ""), parent);
      sp.textContent = tk.w;
      if (tk.em && cls === "w") h("span", "ul", sp);
      spans.push(sp);
      if (i < line.tokens.length - 1) parent.appendChild(document.createTextNode(" "));
    });
    return spans;
  }
  /** Split text into animatable units: letters for Latin, whole words for Devanagari (keeps ligatures intact). */
  function letters(parent, text, cls = "ch") {
    const units = /[\u0900-\u097F]/.test(text) ? String(text).split(/(\s+)/) : String(text).split("");
    return units.filter((u) => u !== "").map((u) => h("span", cls, parent, /^\s+$/.test(u) ? " " : esc(u)));
  }
  function streamWords(parent, text, cls = "tok") {
    const out = [];
    String(text)
      .split(/\s+/)
      .filter(Boolean)
      .forEach((w, i, arr) => {
        const sp = h("span", cls, parent);
        sp.textContent = w;
        out.push(sp);
        if (i < arr.length - 1) parent.appendChild(document.createTextNode(" "));
      });
    return out;
  }

  /** Image slot → element with an inner layer for Ken Burns motion and a credit tag. */
  /**
   * Image slot → element. The whole picture is always shown (contain), over a blurred copy of itself that
   * fills the rest of the box, so tall and wide pictures both fit any frame without being cut.
   * When the box and the picture have nearly the same shape the picture simply fills the box.
   * opts.fit = "cover" only for decorative full-bleed backdrops.
   */
  function image(slot, parent, cls = "img", opts = {}) {
    const im = IMG[slot];
    if (!im) return null;
    const el = h("div", cls + " img", parent);
    const url = `url("${im.src}")`;
    const bg = opts.fit === "cover" ? null : h("div", "img-bg", el);
    if (bg) bg.style.backgroundImage = url;
    const inner = h("div", "img-in", el);
    inner.style.backgroundImage = url;
    el.dataset.fit = opts.fit || "contain";
    el.dataset.ar = imageAR(slot);
    el.dataset.slot = slot; // for checks: which picture is on screen when
    if (opts.position) inner.style.backgroundPosition = opts.position;
    // no credit text on screen (owner: "these mistakes cannot be afforded"): picture credits go in the description
    return { el, inner, bg, ar: imageAR(slot) };
  }
  /** width / height of a slot's picture (1.6 when unknown). */
  /**
   * A filled picture slot for when the wanted one is empty: pictures are a must on every screen. Prefers the
   * wanted slot, then story/topic/gallery/people pictures, cycling by k so neighbouring cards differ.
   */
  function anySlot(want, k = 0) {
    if (want && IMG[want]) return want;
    const pool = Object.keys(IMG).filter((s) => /^(story|topic|trends|gallery-\d+|person-\d+|driver-\d+)$/.test(s));
    if (!pool.length) return null;
    return pool[(k + Math.floor(vr("any" + (want || "")) * pool.length)) % pool.length];
  }
  function imageAR(slot) {
    const im = IMG[slot];
    return im && im.w && im.h ? +(im.w / im.h).toFixed(3) : 1.6;
  }
  const isTall = (slot) => imageAR(slot) < 0.95;
  function kenBurns(img, t0, dur, o = {}) {
    if (!img) return;
    const r = rand(hash(String(t0)));
    const dx = o.dx ?? (r() - 0.5) * 6;
    const dy = o.dy ?? (r() - 0.5) * 4;
    if (img.bg) anim(img.bg, [{ scale: 1.25, translate: `${dx}% ${dy}%` }, { scale: 1.1, translate: `${-dx}% ${-dy}%` }], t0, dur, { ease: "linear", fill: o.fill || "both" });
    // contained pictures drift and breathe but never grow past the box, so nothing is cut
    if (img.el.dataset.fit === "contain") anim(img.inner, [{ scale: 0.95, translate: `${-dx * 0.3}% ${-dy * 0.3}%` }, { scale: 1, translate: "0% 0%" }], t0, dur, { ease: "linear", fill: o.fill || "both" });
    else anim(img.inner, [{ scale: o.from ?? 1.1, translate: `${-dx}% ${-dy}%` }, { scale: o.to ?? 1.02, translate: `${dx}% ${dy}%` }], t0, dur, { ease: "linear", fill: o.fill || "both" });
  }
  /* ================= picture screens: a line's photos, full-box, animated, never cropped =================
   * photoScreen(parent, slots, a, b, o) fills `parent` (inset 0) with each picture in turn between a and b.
   * Every picture is shown whole (blurred copy fills the box), enters with an effect, drifts while on screen and
   * cross-fades into the next one, so there is never a hard cut or a cropped face. Effects rotate per video
   * (K.vr) and can be forced with o.effects. Returns the layer (z-index above the section's own visual).
   */
  const PS_EFFECTS = {
    zoom: [{ opacity: 0, scale: 1.18 }, { opacity: 1, scale: 1 }],
    punch: [{ opacity: 0, scale: 1.45, filter: "blur(14px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }],
    drop: [{ opacity: 0, translate: "0 -115%", rotate: "-9deg" }, { opacity: 1, translate: "0 4%", rotate: "1.5deg", offset: 0.7 }, { opacity: 1, translate: "0 0", rotate: "0deg" }],
    slide: [{ opacity: 0.4, translate: "105% 0" }, { opacity: 1, translate: "0 0" }],
    slideBack: [{ opacity: 0.4, translate: "-105% 0" }, { opacity: 1, translate: "0 0" }],
    iris: [{ opacity: 1, clipPath: "circle(0% at 50% 45%)" }, { opacity: 1, clipPath: "circle(80% at 50% 45%)" }],
    shutter: [{ opacity: 1, clipPath: "inset(0 50% 0 50%)" }, { opacity: 1, clipPath: "inset(0 0% 0 0%)" }],
    blinds: [{ opacity: 1, clipPath: "inset(50% 0 50% 0)" }, { opacity: 1, clipPath: "inset(0% 0 0% 0)" }],
    wipe: [{ opacity: 1, clipPath: "inset(0 100% 0 0)" }, { opacity: 1, clipPath: "inset(0 0% 0 0)" }],
    flip: [{ opacity: 0, transform: "perspective(1400px) rotateY(80deg)" }, { opacity: 1, transform: "perspective(1400px) rotateY(0deg)" }],
    rise: [{ opacity: 0, translate: "0 18%", scale: 0.92 }, { opacity: 1, translate: "0 0", scale: 1 }],
  };
  const PS_ORDER = ["zoom", "iris", "slide", "drop", "shutter", "punch", "flip", "wipe", "rise", "blinds", "slideBack"];
  const PS_CALM = ["zoom", "rise", "slide", "wipe", "iris", "slideBack"];
  let psCount = 0;
  function photoScreen(parent, slots, a, b, o = {}) {
    // every picture stays up long enough to take in (≥ 2 s on a phone, 1.6 s on 16:9); extras are left out, not flashed
    const list = [].concat(slots || []).filter((sl) => IMG[sl]).slice(0, Math.max(1, Math.floor((b - a) / (VERTICAL ? 2 : 1.6))));
    if (!list.length || !(b > a)) return null;
    // zones (fix plan step 3): text never sits on a picture, so the old "back" mode (picture dimmed behind the
    // section's number boards) is gone: the picture comes to the front for its line, the board returns after it
    const layer = h("div", "ps-layer" + (o.cls ? " " + o.cls : ""), parent);
    set(layer, { visibility: "hidden" }, 0);
    set(layer, { visibility: "visible" }, a - 0.05);
    const per = (b - a) / list.length;
    // 9:16 gets the calm entrances only (flips, drops and blur punches on a phone read as glitches)
    const order = o.effects || (VERTICAL ? PS_CALM : PS_ORDER);
    const off = Math.floor(vr("ps-order") * order.length);
    const enter = o.enter ?? 0.5;
    list.forEach((sl, k) => {
      const t0 = a + k * per;
      const t1 = k === list.length - 1 ? b : t0 + per;
      const im = image(sl, layer, "ps-img", { credit: o.credit !== false });
      if (!im) return;
      if (o.frame) im.el.classList.add("ps-" + o.frame);
      const fx = order[(off + psCount++) % order.length];
      anim(im.el, [{ opacity: 0 }, { opacity: 0 }], 0, 0.01, { fill: "forwards" });
      anim(im.el, (PS_EFFECTS[fx] || PS_EFFECTS.zoom).map((k) => ({ opacity: 1, ...k })), t0, enter, { ease: fx === "drop" ? "out" : K_EASE_IN(), fill: "forwards" });
      kenBurns(im, t0, t1 - t0 + 0.6);
      // the next picture enters on top of this one; this one only fades once that entrance is done, so the
      // scene never peeks through between two pictures (the last one fades with the layer)
      anim(im.el, [{ opacity: 1 }, { opacity: 0 }], k === list.length - 1 ? t1 - 0.2 : t1 + enter - 0.1, 0.3, { fill: "forwards" });
      if (o.sound !== false && k > 0) cue(t0, "whoosh", 0.35);
    });
    anim(layer, [{ opacity: 1 }, { opacity: 0 }], b, 0.15, { fill: "forwards" });
    set(layer, { visibility: "hidden" }, b + 0.2);
    return layer;
  }
  /** Comparison split screen: two pictures side by side (stacked on 9:16), names on each half, a VS badge that
   *  slams in between. o.names = ["Dune", "Avatar"], o.stack forces top/bottom. */
  function versusScreen(parent, slots, a, b, o = {}) {
    const list = [].concat(slots || []).filter((sl) => IMG[sl]).slice(0, 2);
    if (list.length < 2 || !(b > a)) return photoScreen(parent, list, a, b, o);
    const stack = o.stack ?? VERTICAL;
    const layer = h("div", "ps-layer vs-layer" + (stack ? " vs-stack" : ""), parent);
    set(layer, { visibility: "hidden" }, 0);
    set(layer, { visibility: "visible" }, a - 0.05);
    list.forEach((sl, k) => {
      const half = h("div", "vs-half vs-" + (k ? "b" : "a"), layer);
      const im = image(sl, half, "ps-img", { credit: o.credit !== false });
      if (!im) return;
      const from = stack ? { translate: `0 ${k ? 100 : -100}%` } : { translate: `${k ? 100 : -100}% 0` };
      anim(half, [{ ...from, opacity: 0 }, { translate: "0 0", opacity: 1 }], a + k * 0.18, 0.5, { ease: "out", fill: "both" });
      kenBurns(im, a, b - a + 0.6);
      const nm = (o.names || [])[k];
      if (nm) {
        const tag = h("div", "vs-name", half, esc(nm));
        anim(tag, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], a + 0.45 + k * 0.15, 0.35, { ease: "out", fill: "both" });
      }
    });
    const badge = h("div", "vs-badge", layer, "VS");
    anim(badge, [{ opacity: 0, scale: 3, rotate: "-20deg" }, { opacity: 1, scale: 0.9, rotate: "4deg", offset: 0.7 }, { opacity: 1, scale: 1, rotate: "0deg" }], a + 0.55, 0.4, { ease: "out", fill: "both" });
    loop(badge, [{ scale: 1 }, { scale: 1.07 }, { scale: 1 }], a + 1, 1.2);
    cue(a + 0.55, "pop", 0.6);
    cue(a + 0.05, "whoosh", 0.35);
    anim(layer, [{ opacity: 1 }, { opacity: 0 }], b, 0.15, { fill: "forwards" });
    set(layer, { visibility: "hidden" }, b + 0.2);
    return layer;
  }
  function K_EASE_IN() {
    return { snappy: "out", smooth: "inOut", bouncy: "spring" }[S.motion] || "out";
  }
  /** After layout: boxes whose shape matches the picture (within ~8%) show it edge to edge. */
  function settleImages() {
    for (const el of document.querySelectorAll(".img[data-fit='contain']")) {
      const w = el.offsetWidth;
      const hh = el.offsetHeight;
      const ar = parseFloat(el.dataset.ar) || 1.6;
      if (w > 0 && hh > 0 && Math.abs(Math.log(w / hh / ar)) < 0.08) {
        el.dataset.fit = "fill";
        el.classList.add("img-fill");
      }
    }
  }

  /* ================= ambient motion ================= */
  /** Drifting particles (dots, sparks, bokeh) that never stop moving. Decorative: QA ignores them. */
  function particles(parent, o = {}) {
    const n = o.n ?? 26;
    const PW = o.w ?? W;
    const PH = o.h ?? H;
    const r = rand(hash(o.seed || "particles" + n));
    const colors = o.colors || [ACCENT, "#ffffff"];
    const wrap = h("div", "particles see-through qa-skip " + (o.cls || ""), parent);
    const out = [];
    for (let i = 0; i < n; i++) {
      const p = h("i", "pt " + (o.kind || "dot"), wrap);
      const sz = (o.min ?? 4) + r() * ((o.max ?? 14) - (o.min ?? 4));
      p.style.cssText = `left:${(r() * PW).toFixed(0)}px;top:${(r() * PH).toFixed(0)}px;width:${sz.toFixed(1)}px;height:${sz.toFixed(1)}px;background:${colors[i % colors.length]};opacity:${(0.25 + r() * 0.55).toFixed(2)}`;
      const per = (o.period ?? 7) * (0.6 + r() * 0.8);
      const dx = (r() - 0.5) * (o.drift ?? 160);
      const dy = -(o.rise ?? 120) * (0.4 + r());
      loop(p, [{ translate: "0 0", scale: 1 }, { translate: `${dx.toFixed(0)}px ${dy.toFixed(0)}px`, scale: 0.6 + r() * 0.8 }], o.t0 ?? 0, per, { direction: "alternate", ease: "inOut" });
      out.push(p);
    }
    return { el: wrap, dots: out };
  }
  /** One-off burst of confetti / sparks from (x, y) at time t. */
  function burst(parent, x, y, t, o = {}) {
    const n = o.n ?? 18;
    const r = rand(hash("burst" + t + x));
    const colors = o.colors || [ACCENT, "#ffd24d", "#ffffff", "#3ddc84"];
    const wrap = h("div", "burst see-through qa-skip", parent);
    wrap.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:0;height:0;z-index:${o.z ?? 40};pointer-events:none`;
    for (let i = 0; i < n; i++) {
      const p = h("i", "bp " + (o.kind || "confetti"), wrap);
      const a = (i / n) * Math.PI * 2 + r() * 0.4;
      const d = (o.dist ?? 220) * (0.55 + r() * 0.6);
      const sz = (o.size ?? 12) * (0.6 + r() * 0.8);
      p.style.cssText = `position:absolute;left:${-sz / 2}px;top:${-sz / 2}px;width:${sz}px;height:${o.kind === "spark" ? sz * 0.3 : sz * (r() > 0.5 ? 1 : 0.45)}px;background:${colors[i % colors.length]};border-radius:${o.kind === "dot" ? "50%" : "2px"};opacity:0`;
      // starts invisible: the animation back-fills its first frame, so an opaque first keyframe would leave every
      // particle sitting at the origin for the whole video before the burst
      anim(p, [
        { opacity: 0, translate: "0 0", rotate: "0deg", scale: 1 },
        { opacity: 1, translate: "0 0", offset: 0.02 },
        { opacity: 1, offset: 0.6 },
        { opacity: 0, translate: `${(Math.cos(a) * d).toFixed(0)}px ${(Math.sin(a) * d + (o.gravity ?? 90)).toFixed(0)}px`, rotate: `${(r() - 0.5) * 720}deg`, scale: 0.6 },
      ], t, o.dur ?? 1.1, { ease: "out" });
    }
    if (o.sound !== false) cue(t, "pop", 0.5);
    return wrap;
  }
  /** Count a number up inside el ("$45 billion", "112", "+4.2%") from t over dur seconds. */
  function countUp(el, text, t, dur = 1.2) {
    const m = String(text).match(/^([^\d]*)([\d,]*\.?\d+)(.*)$/);
    if (!m) {
      el.textContent = text;
      return;
    }
    const target = parseFloat(m[2].replace(/,/g, ""));
    const dec = (m[2].split(".")[1] || "").length;
    const comma = m[2].includes(",");
    hook((tt) => {
      const v = target * easeOut(prog(tt, t, t + dur));
      let s2 = v.toFixed(dec);
      if (comma) s2 = Number(s2).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
      el.textContent = m[1] + s2 + m[3];
    });
  }

  /* ================= measurement ================= */
  let root = null;
  function setRoot(el) {
    root = el.getBoundingClientRect();
  }
  function rectOf(el) {
    const r = el.getBoundingClientRect();
    const x = r.left - (root ? root.left : 0);
    const y = r.top - (root ? root.top : 0);
    return { x, y, w: r.width, h: r.height, cx: x + r.width / 2, cy: y + r.height / 2 };
  }
  function wordBoxes(spans) {
    return spans.map((sp) => ({ x: sp.offsetLeft - 6, y: sp.offsetTop - 1, w: sp.offsetWidth + 12, h: sp.offsetHeight + 2 }));
  }

  /* ================= narration ================= */
  const talk = [];
  Object.values(LINES).forEach((l) => l.tokens.forEach((tk) => talk.push([tk.s, tk.e])));
  talk.sort((a, b) => a[0] - b[0]);
  function talking(t) {
    let lo = 0;
    let hi = talk.length - 1;
    while (lo <= hi) {
      const m = (lo + hi) >> 1;
      if (talk[m][1] + 0.04 < t) lo = m + 1;
      else if (talk[m][0] > t) hi = m - 1;
      else return true;
    }
    return false;
  }

  /** Spoken words light up; emphasis gets colour + an underline; a marker glides under the current word. */
  /** A drawn-out word ("whaaaat", from "~what~" in the script) visibly stretches while it is spoken. */
  const STRETCHED = /([a-z])\1{3,}/i;
  function stretchFx(sp, tk) {
    if (!tk || !STRETCHED.test(tk.w || sp.textContent || "")) return false;
    sp.style.display = "inline-block";
    sp.style.transformOrigin = "50% 60%";
    const d = Math.max(0.35, (tk.e || tk.s + 0.6) - tk.s);
    anim(sp, [{ scale: "1 1" }, { scale: "1.22 0.92", offset: 0.55 }, { scale: "1.12 0.96", offset: 0.85 }, { scale: "1 1" }], tk.s, d + 0.15, { ease: "inOut" });
    return true;
  }
  function karaoke(spans, boxes, mark, line, o = {}) {
    const dim = o.dim || "var(--dim)";
    const ink = o.ink || "var(--ink)";
    const color = o.color || "var(--accent-ink)";
    spans.forEach((sp, i) => {
      const tk = line.tokens[i];
      anim(sp, [{ color: dim }, { color: tk.em || STRETCHED.test(tk.w || "") ? color : ink }], tk.s, 0.14);
      stretchFx(sp, tk);
      const ul = sp.querySelector(".ul");
      if (ul) anim(ul, [{ scale: "0 1" }, { scale: "1 1" }], tk.s + 0.05, 0.4);
    });
    if (!mark) return;
    hook((t) => {
      if (t < line.start - 0.05 || t > line.end + 0.25) {
        mark.style.opacity = 0;
        return;
      }
      let k = -1;
      for (let i = 0; i < line.tokens.length; i++) if (line.tokens[i].s <= t) k = i;
      if (k < 0) {
        mark.style.opacity = 0;
        return;
      }
      const a = boxes[k];
      const nx = boxes[k + 1];
      const nt = line.tokens[k + 1];
      let b = a;
      if (nx && nt && Math.abs(nx.y - a.y) < 4) {
        const p = easeInOut(prog(t, nt.s - 0.09, nt.s));
        b = { x: lerp(a.x, nx.x, p), y: a.y, w: lerp(a.w, nx.w, p), h: a.h };
      }
      mark.style.opacity = (0.95 * (1 - prog(t, line.end + 0.05, line.end + 0.25))).toFixed(3);
      mark.style.left = b.x.toFixed(1) + "px";
      mark.style.top = b.y.toFixed(1) + "px";
      mark.style.width = b.w.toFixed(1) + "px";
      mark.style.height = b.h.toFixed(1) + "px";
    });
  }

  /** Caption line: words light up as spoken. */
  function caption(parent, line, tIn, tOut, cls = "ln", o = {}) {
    const el = h("div", cls, parent);
    const spans = tokens(el, line, "tok");
    anim(el, [{ opacity: 0, translate: "0 10px" }, { opacity: 1, translate: "0 0" }], tIn, 0.35);
    spans.forEach((sp, i) => {
      const tk = line.tokens[i];
      anim(sp, [{ opacity: o.dimOpacity ?? 0.22 }, { opacity: 1 }], tk.s, 0.12);
      if (tk.em) sp.classList.add("em");
    });
    if (tOut != null) anim(el, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -10px" }], tOut, 0.3, { fill: "forwards" });
    return el;
  }

  /** Sequential captions for a block's lines, one visible at a time. */
  function captions(parent, block, endT, cls = "ln", o = {}) {
    block.lines.forEach((l, i) => caption(parent, l, l.start - 0.25, i < block.lines.length - 1 ? block.lines[i + 1].start - 0.3 : endT, cls, o));
  }

  /* ================= camera ================= */
  function camera(el, CW = W, CH = H, init = { s: 1, x: 0, y: 0, r: 0 }) {
    const keys = [];
    const at = (t) => {
      let st = { ...init };
      for (const k of keys) {
        if (k.t > t) break;
        const p = easeInOut(prog(t, k.t, k.t + k.dur));
        st = { s: lerp(st.s, k.s, p), x: lerp(st.x, k.x, p), y: lerp(st.y, k.y, p), r: lerp(st.r, k.r, p) };
      }
      return st;
    };
    hook((t) => {
      const st = at(t);
      el.style.transform = `translate(${st.x.toFixed(2)}px, ${st.y.toFixed(2)}px) scale(${st.s.toFixed(4)}) rotate(${st.r.toFixed(3)}deg)`;
    });
    return {
      at,
      /** canvas point → screen point at time t */
      map(t, x, y) {
        const st = at(t);
        return { x: st.x + x * st.s, y: st.y + y * st.s };
      },
      to(t, dur, s, cx, cy, o = {}) {
        let x = CW / 2 - cx * s;
        let y = CH / 2 - cy * s;
        if (o.clamp !== false && s >= 1) {
          x = clamp(x, CW - CW * s, 0);
          y = clamp(y, CH - CH * s, 0);
        }
        if (s === 1 && cx === undefined) ((x = 0), (y = 0));
        keys.push({ t, dur, s, x, y, r: o.rotate || 0 });
        keys.sort((a, b) => a.t - b.t);
      },
      reset(t, dur) {
        keys.push({ t, dur, s: 1, x: 0, y: 0, r: 0 });
        keys.sort((a, b) => a.t - b.t);
      },
    };
  }

  /* ================= cursor ================= */
  function cursor(parent, o = {}) {
    const el = h("div", "cursor", parent);
    el.innerHTML = `<svg viewBox="0 0 34 34"><path d="M7 3.5 L7 27.5 L13.2 21.6 L17.6 31 L21.8 29 L17.5 19.8 L25.8 19.8 Z" fill="${o.fill || "#1b1916"}" stroke="${o.stroke || "#fff"}" stroke-width="2" stroke-linejoin="round"/></svg>`;
    if (o.label) {
      const tag = h("div", "cursor-tag", el, esc(o.label));
      tag.style.background = o.tagColor || ACCENT;
    }
    const path = [{ t: 0, dur: 0, x: o.x ?? 1780, y: o.y ?? 1200 }];
    function pos(t) {
      let p = { x: path[0].x, y: path[0].y, _end: 0 };
      for (let i = 1; i < path.length; i++) {
        const k = path[i];
        if (k.t > t) break;
        const from = { ...p };
        const q = easeInOut(prog(t, k.t, k.t + k.dur));
        const dx = k.x - from.x;
        const dy = k.y - from.y;
        const dist = Math.hypot(dx, dy);
        const bend = Math.min(80, dist * 0.18);
        const nx = -dy / (dist || 1);
        const ny = dx / (dist || 1);
        const cx = from.x + dx / 2 + nx * bend;
        const cy = from.y + dy / 2 + ny * bend;
        const u = 1 - q;
        p = { x: u * u * from.x + 2 * u * q * cx + q * q * k.x, y: u * u * from.y + 2 * u * q * cy + q * q * k.y, _end: k.t + k.dur };
      }
      return p;
    }
    hook((t) => {
      const p = pos(t);
      const rest = clamp((t - p._end - 0.25) / 0.6, 0, 1);
      const wx = Math.sin(t * 1.3) * 2.2 + Math.sin(t * 2.9) * 1.1;
      const wy = Math.cos(t * 1.1) * 1.8 + Math.sin(t * 2.3) * 0.9;
      el.style.transform = `translate(${(p.x + wx * rest).toFixed(2)}px, ${(p.y + wy * rest).toFixed(2)}px)`;
    });
    set(el, { opacity: 0 }, 0);
    const api = {
      el,
      pos,
      to(t, dur, x, y) {
        path.push({ t, dur, x, y });
        path.sort((a, b) => a.t - b.t);
        return api;
      },
      show(t) {
        anim(el, [{ opacity: 0 }, { opacity: 1 }], t, 0.3, { fill: "forwards" });
        return api;
      },
      hide(t) {
        anim(el, [{ opacity: 1 }, { opacity: 0 }], t, 0.3, { fill: "forwards" });
        return api;
      },
      click(t, sound = "click") {
        const p = pos(t);
        const rip = h("div", "ripple", parent);
        rip.style.left = p.x + 6 + "px";
        rip.style.top = p.y + 4 + "px";
        anim(rip, [{ opacity: 0.9, scale: 0.2 }, { opacity: 0, scale: 1.4 }], t, 0.55, { fill: "forwards" });
        anim(el.firstChild, [{ scale: 1 }, { scale: 0.82 }, { scale: 1 }], t - 0.06, 0.22, { ease: "inOut" });
        cue(t, sound);
        return api;
      },
      /** move onto an element's measured rect and click it */
      press(t, r, fx = 0.5, fy = 0.5, move = 0.8) {
        api.to(t, move, r.x + r.w * fx, r.y + r.h * fy);
        api.click(t + move + 0.12);
        return t + move + 0.12;
      },
    };
    return api;
  }

  /* ================= pixel mascot with shape morphing ================= */
  const SHAPES = {
    owl: [
      "...B........B...",
      "...BB......BB...",
      "...BBBBBBBBBB...",
      "..BBBBBBBBBBBB..",
      "..BWWWBBBBWWWB..",
      ".BWWWWWBBWWWWWB.",
      ".BWWPPWBBWWPPWB.",
      ".BWWPPWAAWWPPWB.",
      ".BBWWWBAABWWWBB.",
      ".BBBBBBBBBBBBBB.",
      ".BBLLLLLLLLLLBB.",
      ".BBLLLLLLLLLLBB.",
      "..BLLLLLLLLLLB..",
      "..BBLLLLLLLLBB..",
      "...BBBBBBBBBB...",
      "....AA....AA....",
    ],
    search: [
      "................",
      "....XXXXXX......",
      "...XX....XX.....",
      "..XX..HH..XX....",
      "..X..H.....X....",
      "..X.H......X....",
      "..X........X....",
      "..X........X....",
      "..XX......XX....",
      "...XX....XX.....",
      "....XXXXXXX.....",
      "..........XXX...",
      "...........XXX..",
      "............XXX.",
      ".............XX.",
      "................",
    ],
    news: [
      "................",
      ".XXXXXXXXXXXX...",
      ".XLLLLLLLLLLXX..",
      ".XLHHHHLLLLLXLX.",
      ".XLHHHHLKKKLXLX.",
      ".XLHHHHLLLLLXLX.",
      ".XLHHHHLKKKLXLX.",
      ".XLLLLLLLLLLXLX.",
      ".XLKKKKKKKKLXLX.",
      ".XLLLLLLLLLLXLX.",
      ".XLKKKKKKKKLXLX.",
      ".XLLLLLLLLLLXLX.",
      ".XLKKKKKKLLLXLX.",
      ".XLLLLLLLLLLXXX.",
      "..XXXXXXXXXXXX..",
      "................",
    ],
    chart: [
      "................",
      ".X..........HH..",
      ".X.........HHHH.",
      ".X..........XX..",
      ".X..........XX..",
      ".X.......XX.XX..",
      ".X.......XX.XX..",
      ".X...XX..XX.XX..",
      ".X...XX..XX.XX..",
      ".X...XX..XX.XX..",
      ".X.XXXX..XX.XX..",
      ".X.XXXX..XX.XX..",
      ".X.XXXX..XX.XX..",
      ".XXXXXXXXXXXXXX.",
      "................",
      "................",
    ],
    bolt: [
      "..........XXX...",
      ".........XXX....",
      "........XXX.....",
      ".......XXX......",
      "......XXXH......",
      ".....XXXHH......",
      "....XXXXXXXXXX..",
      "...XXXXXXXXXX...",
      "........HXXX....",
      ".......HXXX.....",
      "......XXXX......",
      ".....XXX........",
      "....XXX.........",
      "...XX...........",
      "..X.............",
      "................",
    ],
    eye: [
      "................",
      "................",
      "................",
      ".....XXXXXX.....",
      "...XXLLLLLLXX...",
      "..XLLLLHHLLLLX..",
      ".XLLLLHHHHLLLLX.",
      "XLLLLHHKKHHLLLLX",
      "XLLLLHHKKHHLLLLX",
      ".XLLLLHHHHLLLLX.",
      "..XLLLLHHLLLLX..",
      "...XXLLLLLLXX...",
      ".....XXXXXX.....",
      "................",
      "................",
      "................",
    ],
    check: [
      "................",
      "................",
      "..............XX",
      ".............XXX",
      "............XXX.",
      "...........XXX..",
      "XX........XXX...",
      "XXX......XXX....",
      ".XXX....XXX.....",
      "..XXX..XXX......",
      "...XXXXXX.......",
      "....XXXX........",
      ".....XX.........",
      "................",
      "................",
      "................",
    ],
  };
  Object.assign(SHAPES, {
    star: [
      "................",
      ".......XX.......",
      ".......XX.......",
      "......XHHX......",
      "......XHHX......",
      "XXXXXXXHHXXXXXXX",
      ".XHHHHHHHHHHHHX.",
      "..XHHHHHHHHHHX..",
      "...XHHHHHHHHX...",
      "....XHHHHHHX....",
      "....XHHHHHHX....",
      "...XHHHXXHHHX...",
      "...XHHX..XHHX...",
      "..XHX......XHX..",
      "..XX........XX..",
      "................",
    ],
    person: [
      "................",
      "......XXXX......",
      ".....XLLLLX.....",
      "....XLLLLLLX....",
      "....XLLLLLLX....",
      "....XLLLLLLX....",
      ".....XLLLLX.....",
      "......XXXX......",
      "................",
      "....XXXXXXXX....",
      "...XHHHHHHHHX...",
      "..XHHHHHHHHHHX..",
      "..XHHHHHHHHHHX..",
      "..XHHHHHHHHHHX..",
      "..XXXXXXXXXXXX..",
      "................",
    ],
    film: [
      "................",
      ".XXXXXXXXXXXXXX.",
      ".XLLKKLLKKLLKKX.",
      ".XXXXXXXXXXXXXX.",
      "................",
      ".XXXXXXXXXXXXXX.",
      ".XKKLLKKLLKKLLX.",
      ".XXXXXXXXXXXXXX.",
      ".XLLLLLLLLLLLLX.",
      ".XLLLLLLLLLLLLX.",
      ".XLLHHHHHHHHLLX.",
      ".XLLLLLLLLLLLLX.",
      ".XLLHHHHHHLLLLX.",
      ".XLLLLLLLLLLLLX.",
      ".XXXXXXXXXXXXXX.",
      "................",
    ],
    rocket: [
      ".......XX.......",
      "......XLLX......",
      ".....XLLLLX.....",
      ".....XLLLLX.....",
      ".....XLKKLX.....",
      ".....XLKKLX.....",
      ".....XLLLLX.....",
      ".....XLLLLX.....",
      "....XXLLLLXX....",
      "...XXXLLLLXXX...",
      "...XX.XLLX.XX...",
      "......XXXX......",
      "......HAAH......",
      ".......HH.......",
      ".......AA.......",
      "................",
    ],
    heart: [
      "................",
      "................",
      "..XXXX....XXXX..",
      ".XHHHHX..XHHHHX.",
      "XHHLLHHXXHHHHHHX",
      "XHLLHHHHHHHHHHHX",
      "XHHHHHHHHHHHHHHX",
      "XHHHHHHHHHHHHHHX",
      ".XHHHHHHHHHHHHX.",
      "..XHHHHHHHHHHX..",
      "...XHHHHHHHHX...",
      "....XHHHHHHX....",
      ".....XHHHHX.....",
      "......XHHX......",
      ".......XX.......",
      "................",
    ],
  });
  /* ---------- kids: the owlet (same owl family, younger), its poses and the pup ---------- */
  const edit = (rows, ed) => {
    const g = rows.map((r) => r.split(""));
    ed.forEach(([r, c, ch]) => {
      if (g[r] && c >= 0 && c < 16) g[r][c] = ch;
    });
    return g.map((r) => r.join(""));
  };
  const span = (r, c0, c1, ch) => {
    const o = [];
    for (let c = c0; c <= c1; c++) o.push([r, c, ch]);
    return o;
  };
  const OWLET = [
    "..BB........BB..",
    "..BBBBBBBBBBBB..",
    ".BBBBBBBBBBBBBB.",
    ".BBEEEBBBBEEEBB.",
    ".BEPPPEBBEPPPEB.",
    ".BEPSPEBBEPSPEB.",
    ".BEPPPEBBEPPPEB.",
    ".BEPPPEAAEPPPEB.",
    ".BBEEEBBBBEEEBB.",
    "..BCBBBBBBBBCB..",
    ".BBBLLLLLLLLBBB.",
    ".BBBLLLLLLLLBBB.",
    "..BBLLLLLLLLBB..",
    "...BBBBBBBBBB...",
    "...AAA....AAA...",
    "................",
  ];
  const noWings = [...span(10, 1, 3, "."), ...span(11, 1, 3, "."), ...span(10, 12, 14, "."), ...span(11, 12, 14, ".")];
  const KID_SHAPES = {
    owlet: OWLET,
    // cheer: both wings straight up beside the head
    "owlet-up": edit(OWLET, [...noWings, ...[2, 3, 4, 5, 6, 7, 8, 9].flatMap((r) => [[r, 0, "F"], [r, 15, "F"]]), [1, 0, "L"], [1, 15, "L"], [0, 0, "L"], [0, 15, "L"], [10, 1, "F"], [10, 14, "F"]]),
    // think: the right wing comes up to the chin, one eye looks up
    "owlet-think": edit(OWLET, [...span(10, 12, 14, "."), ...span(11, 12, 14, "."), ...span(10, 9, 11, "F"), ...span(9, 8, 10, "F"), [9, 8, "L"], [8, 9, "L"]]),
    // wave: the right wing is up (wave2: a little more tilted, the tip higher)
    "owlet-wave": edit(OWLET, [...span(10, 12, 14, "."), ...span(11, 12, 14, "."), ...[2, 3, 4, 5, 6, 7, 8, 9].map((r) => [r, 15, "F"]), [1, 15, "L"], [0, 15, "L"], [10, 14, "F"]]),
    "owlet-wave2": edit(OWLET, [...span(10, 12, 14, "."), ...span(11, 12, 14, "."), ...[3, 4, 5, 6, 7, 8, 9].map((r) => [r, 15, "F"]), [2, 15, "L"], [1, 15, "L"], [10, 14, "F"], [11, 14, "F"]]),
    // clap: both wings meet in front of the tummy
    "owlet-clap": edit(OWLET, [...noWings, ...span(10, 5, 10, "F"), ...span(11, 6, 9, "F"), [10, 4, "F"], [10, 11, "F"]]),
    // point: the right wing sticks out sideways (mirror the box for the other side)
    "owlet-point": edit(OWLET, [...span(10, 12, 14, "."), ...span(11, 12, 14, "."), ...span(10, 12, 14, "F"), [10, 15, "L"], [11, 12, "F"], [11, 13, "F"]]),
    // ooh / gasp: eyes a size bigger, tiny round "o" mouth
    "owlet-ooh": [
      "..BB........BB..",
      "..BBBBBBBBBBBB..",
      ".BBBBBBBBBBBBBB.",
      ".BBEEEBBBBEEEBB.",
      ".BEPPPEBBEPPPEB.",
      ".BEPSPEBBEPSPEB.",
      ".BEPPPEBBEPPPEB.",
      ".BEPPPEBBEPPPEB.",
      ".BEPPPEAAEPPPEB.",
      ".BBEEEBAABEEEBB.",
      ".BBBBBBBBBBBBBB.",
      ".BBBLLLLLLLLBBB.",
      "..BBLLLLLLLLBB..",
      "...BBBBBBBBBB...",
      "...AAA....AAA...",
      "................",
    ],
  };
  Object.assign(SHAPES, KID_SHAPES);
  const KID_NAMES = new Set(Object.keys(KID_SHAPES));
  const KID_COLORS = {
    E: ["#ffffff", "#f3f6ff"],
    S: ["#ffffff", "#ffffff"],
    C: ["#ff9db5", "#ffb3c6"],
    F: ["#8fb0ff", "#a6c0ff"],
    P: ["#1b1916", "#1b1916"],
    A: ["#ffb02e", "#ffc24d"],
  };
  const PUP_COLORS = {
    B: ["#cf8d4c", "#dc9e60"],
    L: ["#fff1d6", "#f7e3bd"],
    D: ["#8a5527", "#9b6431"],
    E: ["#ffffff", "#f3f6ff"],
    S: ["#ffffff", "#ffffff"],
    P: ["#1b1916", "#1b1916"],
    N: ["#2b2340", "#2b2340"],
    T: ["#ff6f8e", "#ff86a0"],
    K: ["#2b2340", "#3b3158"],
    W: ["#8fd3ff", "#b4e4ff"],
    X: ["#cf8d4c", "#dc9e60"],
  };
  const PUP_BASE = [
    "................",
    "...BBBBBBBBBB...",
    "..BBBBBBBBBBBB..",
    "DDBBEEEBBBEEEBBB",
    "DDBEPPPEBEPPPEBB",
    "DDBEPSPEBEPSPEBB",
    "DDBEPPPEBEPPPEBB",
    "DDBBEEEBBBEEEBBB",
    "DDBBBLLNNLLBBBBB",
    "DDBBBLLLLLLBBBBB",
    "...BBBBBBBBBB...",
    "...BBLLLLLLBB...",
    "...BBLLLLLLBB...",
    "...BBBBBBBBBB...",
    "..LLL......LLL..",
    "................",
  ];
  const shiftRow = (row, n) => (n > 0 ? ".".repeat(n) + row.slice(0, 16 - n) : row.slice(-n) + ".".repeat(-n));
  const PUP_SHAPES = {
    pup: PUP_BASE,
    // guess: head tilted, tongue out, one eye looking up
    "pup-guess": edit(PUP_BASE.map((r, i) => (i >= 1 && i <= 3 ? shiftRow(r, 1) : i >= 7 && i <= 9 ? shiftRow(r, -1) : r)), [[10, 7, "T"], [10, 8, "T"], [11, 7, "T"], [11, 8, "T"]]),
    // oops: eyes squeezed shut, ear flat, sweat drop
    "pup-oops": edit(PUP_BASE, [...span(4, 3, 7, "B"), ...span(5, 3, 7, "B"), ...span(6, 3, 7, "K"), ...span(4, 9, 13, "B"), ...span(5, 9, 13, "B"), ...span(6, 9, 13, "K"), ...span(7, 4, 6, "B"), ...span(7, 10, 12, "B"), ...span(3, 4, 6, "B"), ...span(3, 10, 12, "B"), [2, 15, "W"], [3, 15, "W"], [3, 14, "W"]]),
  };
  const pupPx = (name) => {
    const out = [];
    PUP_SHAPES[name].forEach((row, r) => row.split("").forEach((ch, c) => ch !== "." && out.push({ r, c, ch, color: (PUP_COLORS[ch] || PUP_COLORS.X)[(r + c) % 2] })));
    return out;
  };
  const MASCOT_COLORS = {
    B: ["#2f62e6", "#4a78ee"],
    L: ["#dbe5ff", "#c3d3fc"],
    W: ["#ffd24d", "#ffdf7a"],
    P: ["#1b1916", "#1b1916"],
    A: ["#f2a93b", "#e8962a"],
    X: ["#2f62e6", "#4a78ee"],
    H: ["#ffb020", "#ffc54d"],
    K: ["#1b1916", "#33302c"],
  };
  /** Accessories drawn over the owl (same 16-cell grid; dy/dx shift the rows, negative dy = above the head). */
  const ACCESSORIES = {
    // movie: a director's beret with a little stalk
    beret: { dy: -3, rows: [
      "........R.......",
      "....RRRRRRR.....",
      "..RRRRRRRRRRR...",
      "...DDDDDDDDD....",
    ] },
    // web series: over-ear headphones (band over the head, cups on the ears)
    headphones: { dy: -1, rows: [
      "....GGGGGGGG....",
      "...G........G...",
      "..G..........G..",
      ".G............G.",
      ".G............G.",
      "GG............GG",
      "GGR..........RGG",
      "GGR..........RGG",
      "GG............GG",
    ] },
    // comparison: a fighter's headband and two boxing gloves
    gloves: { dy: 2, rows: [
      "..RRRRRRRRRRRR..",
      "..............RR",
      "................",
      "................",
      "................",
      "................",
      "................",
      "RR............RR",
      "RRR..........RRR",
      "RRR..........RRR",
      ".D............D.",
    ] },
    // trailer: a small clapperboard held up between the ear tufts (striped arm open over the slate)
    clapper: { dy: -4, rows: [
      "...WWKKWWKKW....",
      "....KKKKKKKK....",
      "....KWWWWWWK....",
      "....KKKKKKKK....",
    ] },
    // fanpulse: a two-tone team cap with the brim out to the side
    cap: { dy: -3, rows: [
      ".....RRRRRR.....",
      "....RRRWWRRR....",
      "...RRRRRRRRRR...",
      "...DDDDDDDDDDDDD",
    ] },
    // championship: a small gold crown with a magenta jewel, sitting between the ear tufts
    crown: { dy: -4, rows: [
      "....Y..Y..Y.....",
      "....YY.YY.YY....",
      "....YYYMMYYY....",
      "....YYYYYYYY....",
    ] },
    // firstday (Bollywood single screen): mirrored aviators pushed up on the head (eyes stay free) and a
    // two-tone filmy muffler round the neck, its end flying out to the side
    filmy: { dy: 1, rows: [
      "...YYYYYYYYYY...",
      "..YSWSSYYSWSSY..",
      "...SSSS..SSSS...",
      "................",
      "................",
      "................",
      "................",
      "................",
      ".MMMMMMMMMMMMMM.",
      "..NNNNNNNNNNNNN.",
      "...........MMNN.",
      "............NMMN",
      ".............NM.",
      "..............MN",
    ] },
  };
  const ACC_COLORS = {
    S: ["#141628", "#262a44"],
    Y: ["#ffc23a", "#ffd36b"],
    M: ["#ff2e88", "#ff5aa5"],
    N: ["#ffb020", "#ffc94d"],
    R: ["#e2384d", "#f0566a"],
    D: ["#8d1c2c", "#a3283a"],
    G: ["#2a2d38", "#3a3e4c"],
    W: ["#f4f2ec", "#ffffff"],
    K: ["#2b2e37", "#343843"],
  };
  function shapePixels(name, colors) {
    const out = [];
    SHAPES[name].forEach((row, r) =>
      row.split("").forEach((ch, c) => {
        if (ch === ".") return;
        const pair = colors[ch] || colors.X;
        out.push({ r, c, ch, color: pair[(r + c) % 2] });
      })
    );
    return out;
  }

  function mascot(parent, o = {}) {
    const size = o.size || 160;
    const kid = !!o.kid;
    const base = kid ? "owlet" : "owl";
    const colors = { ...MASCOT_COLORS, ...(kid ? KID_COLORS : {}), ...(GENRE?.mascot?.colors || {}), ...(o.colors || {}) };
    const cell = size / 16;
    const el = h("div", kid ? "mascot mascot-kid" : "mascot", parent);
    el.style.width = el.style.height = size + "px";
    const halo = o.halo !== false ? h("div", "m-halo", el) : null;
    // speaking rings: two soft accent rings breathe outward while the host talks
    const rings = [h("div", "m-ring", el), h("div", "m-ring", el)];
    const bob = h("div", "m-bob", el);
    const box = h("div", "m-box", bob);
    box.style.cssText = `position:absolute;left:${(size - size * 0.72) / 2}px;top:${(size - size * 0.72) / 2}px;width:${size * 0.72}px;height:${size * 0.72}px`;
    const c2 = (size * 0.72) / 16;
    const pool = Math.max(...Object.keys(SHAPES).filter((k) => kid || !KID_NAMES.has(k)).map((k) => shapePixels(k, colors).length));
    const dots = [];
    for (let i = 0; i < pool; i++) {
      const d = h("i", "m-dot", box);
      d.style.cssText = `width:${c2 * (kid ? 0.95 : 0.86)}px;height:${c2 * (kid ? 0.95 : 0.86)}px`;
      dots.push(d);
    }
    // owl extras: eyelids for blinking and an open beak for talking
    const lids = h("div", "m-lids", box);
    lids.innerHTML = kid
      ? `<i style="left:${c2 * 2}px;top:${c2 * 3.3}px;width:${c2 * 5}px;height:${c2 * 5.4}px;border-radius:${c2 * 1.6}px"></i><i style="left:${c2 * 9}px;top:${c2 * 3.3}px;width:${c2 * 5}px;height:${c2 * 5.4}px;border-radius:${c2 * 1.6}px"></i>`
      : `<i style="left:${c2 * 1.6}px;top:${c2 * 6.2}px;width:${c2 * 5}px;height:${c2 * 0.7}px"></i><i style="left:${c2 * 9.4}px;top:${c2 * 6.2}px;width:${c2 * 5}px;height:${c2 * 0.7}px"></i>`;
    const mouth = h("div", "m-mouth", box);
    mouth.style.cssText = kid ? `left:${c2 * 7}px;top:${c2 * 8}px;width:${c2 * 2}px;height:${c2 * 1.4}px;border-radius:${c2 * 0.7}px` : `left:${c2 * 7}px;top:${c2 * 8.6}px;width:${c2 * 2}px;height:${c2 * 1.3}px`;
    // genre accessory (theme.json mascot.acc): the same owl, dressed for the show (shown only in owl form)
    const accName = o.acc ?? GENRE?.mascot?.acc;
    const acc = accName && ACCESSORIES[accName] ? h("div", "m-acc m-acc-" + accName, box) : null;
    if (acc) {
      const A = ACCESSORIES[accName];
      const pal = { ...ACC_COLORS, ...(GENRE?.mascot?.accColors || {}) };
      A.rows.forEach((row, r) =>
        row.split("").forEach((ch, c) => {
          if (ch === ".") return;
          const pair = pal[ch] || pal.R;
          const d = h("i", "", acc);
          d.style.cssText = `left:${((c + (A.dx || 0)) * c2 + c2 * 0.07).toFixed(2)}px;top:${((r + A.dy) * c2 + c2 * 0.07).toFixed(2)}px;width:${(c2 * 0.86).toFixed(2)}px;height:${(c2 * 0.86).toFixed(2)}px;background:${pair[(r + c) % 2]}`;
        })
      );
    }
    const timeline = [{ t: -1, shape: base, until: -1 }];
    let bornAt = null; // assemble() time: until the pixels have flown in, nothing of the owl (accessory included) shows
    const events = []; // every scheduled reaction / morph / hop, so the director never stacks on the template's own
    const pos = (p) => `${(p.c * c2 + c2 * 0.07).toFixed(2)}px ${(p.r * c2 + c2 * 0.07).toFixed(2)}px`;
    const center = `${(7.5 * c2).toFixed(2)}px ${(7.5 * c2).toFixed(2)}px`;

    function order(px) {
      // distribute targets so the morph sweeps diagonally
      return [...px].sort((a, b) => a.r + a.c - (b.r + b.c) || a.r - b.r);
    }
    // kid: a pose change keeps every pixel that is already in the right place and moves only the nearest spare ones
    // (the owl's diagonal sweep would shuffle all 150 pixels for a raised wing); computed in scheduling order
    let lastPos = null;
    function stable(shape) {
      const want = shapePixels(shape, colors);
      const byKey = new Map(want.map((p) => [p.r * 16 + p.c, p]));
      const res = new Array(dots.length).fill(null);
      const used = new Set();
      lastPos.forEach((q, i) => {
        if (q && byKey.has(q.r * 16 + q.c) && !used.has(q.r * 16 + q.c)) {
          res[i] = byKey.get(q.r * 16 + q.c);
          used.add(q.r * 16 + q.c);
        }
      });
      const rest = want.filter((p) => !used.has(p.r * 16 + p.c));
      rest.forEach((p) => {
        let best = -1, bd = 1e9;
        for (let i = 0; i < dots.length; i++) {
          if (res[i]) continue;
          const q = lastPos[i] || { r: 7.5, c: 7.5 };
          const d = (q.r - p.r) ** 2 + (q.c - p.c) ** 2 + (lastPos[i] ? 0 : 4);
          if (d < bd) (bd = d), (best = i);
        }
        if (best >= 0) res[best] = p;
      });
      lastPos = res;
      return res;
    }
    function apply(t, shape, dur = 0.65, stagger = 0.0028) {
      if (kid) {
        stable(shape).forEach((p, i) => {
          const d = dots[i];
          if (p) anim(d, [{ translate: pos(p), scale: 1, backgroundColor: p.color, opacity: 1 }], t + i * stagger * 0.4, dur, { ease: "springSoft", fill: "forwards" });
          else anim(d, [{ translate: center, scale: 0, opacity: 0 }], t + i * stagger * 0.4, dur * 0.7, { fill: "forwards" });
        });
        return;
      }
      const px = order(shapePixels(shape, colors));
      dots.forEach((d, i) => {
        const p = px[i];
        if (p) anim(d, [{ translate: pos(p), scale: 1, backgroundColor: p.color, opacity: 1 }], t + i * stagger, dur, { ease: "springSoft", fill: "forwards" });
        else anim(d, [{ translate: center, scale: 0, opacity: 0 }], t + i * stagger, dur * 0.7, { fill: "forwards" });
      });
    }
    // starting state: owl, hidden until assemble()
    const owl = order(shapePixels(base, colors));
    if (kid) lastPos = dots.map((_, i) => owl[i] || null);
    dots.forEach((d, i) => {
      const p = owl[i];
      d.style.translate = p ? pos(p) : center;
      d.style.backgroundColor = p ? p.color : "transparent";
      if (!p) d.style.scale = 0;
    });
    hook((t) => {
      let cur = timeline[0];
      for (const k of timeline) if (k.t <= t) cur = k;
      const settled = cur.shape === base && t > cur.t + (kid ? 0.45 : 0.7);
      const blink = (t % 3.9 > 3.74 || (t % 11.3 > 11.05 && t % 11.3 < 11.17)) && settled;
      lids.style.opacity = blink ? 1 : 0;
      if (acc) acc.style.opacity = cur.shape === base && t > cur.t + 0.45 && (bornAt === null || t > bornAt + 0.9) ? 1 : 0;
      const speaking = talking(t);
      mouth.style.opacity = settled && speaking && Math.sin(t * Math.PI * 2 * 5.2) > -0.15 ? 1 : 0;
      rings.forEach((rg, k) => {
        const ph = ((t * 0.9 + k * 0.5) % 1 + 1) % 1;
        rg.style.opacity = speaking ? (0.55 * (1 - ph)).toFixed(3) : "0";
        rg.style.scale = (1 + ph * 0.28).toFixed(3);
      });
    });
    loop(bob, [{ translate: "0 0" }, { translate: `0 ${-size * 0.035}px` }, { translate: "0 0" }], 0, 2.6);

    const api = {
      el,
      halo,
      size,
      kid,
      /** rest shape ("owl", or "owlet" for the kid owl) */
      base,
      /** pixels fly in from random spots and form the owl */
      assemble(t) {
        bornAt = t;
        const r = rand(11);
        dots.forEach((d, i) => {
          if (!owl[i]) return;
          const dx = (r() - 0.5) * size * 1.6;
          const dy = (r() - 0.5) * size * 1.6;
          anim(d, [{ opacity: 0, scale: 0.2, translate: `${(owl[i].c * c2 + dx).toFixed(1)}px ${(owl[i].r * c2 + dy).toFixed(1)}px` }, { opacity: 1, scale: 1, translate: pos(owl[i]) }], t + r() * 0.6, 0.7, { ease: "springSoft" });
        });
        if (halo) anim(halo, [{ scale: 0, opacity: 0 }, { scale: 1, opacity: 1 }], t - 0.1, 0.7, { ease: "spring" });
        cue(t, "pop");
        return api;
      },
      events,
      timeline,
      /** is something already happening around t (± win seconds)? */
      busy(t, win = 1.1) {
        return events.some((e) => Math.abs(e - t) < win);
      },
      /** shape the host has at time t */
      shapeAt(t) {
        let cur = timeline[0];
        for (const k of timeline) if (k.t <= t) cur = k;
        return cur.shape;
      },
      morph(t, shape, o2 = {}) {
        if (!SHAPES[shape]) return api;
        events.push(t);
        apply(t, shape, o2.dur, o2.stagger);
        timeline.push({ t, shape });
        timeline.sort((a, b) => a.t - b.t);
        cue(t + 0.05, "morph", 0.7);
        if (halo) anim(halo, [{ scale: 1 }, { scale: 1.08 }, { scale: 1 }], t, 0.5, { ease: "inOut" });
        return api;
      },
      /** centre the mascot at (cx, cy) with a given scale */
      place(t, dur, cx, cy, scale = 1, ease = "inOut") {
        anim(el, [{ translate: `${cx - size / 2}px ${cy - size / 2}px`, scale }], t, dur, { ease, fill: "forwards" });
        return api;
      },
      hop(t) {
        events.push(t);
        anim(bob, [{ scale: 1 }, { scale: "1.08 0.92" }, { scale: "0.95 1.06" }, { scale: 1 }], t, 0.5, { ease: "inOut" });
        return api;
      },
      wiggle(t) {
        events.push(t);
        anim(box, [{ rotate: "0deg" }, { rotate: "-8deg" }, { rotate: "7deg" }, { rotate: "-4deg" }, { rotate: "0deg" }], t, 0.8, { ease: "inOut" });
        return api;
      },
      /**
       * Emotional reaction — the host is a character, not a logo. kind: "wow" (jump + "!"), "yay" (double hop +
       * sparkles), "hmm" (tilt + "?"), "oops" (squash + sweat drop), "love" (heart), "money" ("$"), "fire" (flame burst).
       */
      react(t, kind = "wow", o2 = {}) {
        events.push(t);
        if (KID_REACT[kind]) return KID_REACT[kind](t, o2), api;
        // "$" only where money is the story (markets, companies) or the spoken word is a currency amount (o2.cash);
        // a sports run gets a trophy, anything else a star
        let sym = { wow: "!", yay: "★", hmm: "?", oops: "!?", love: "♥", money: "$", fire: "!!" }[kind] || "!";
        let emote = kind;
        if (kind === "money" && !o2.cash && !MONEY_TOPIC) {
          sym = SPORTS_TOPIC ? icon("trophy", "ico m-emote-ico") : "★";
          emote = SPORTS_TOPIC ? "trophy" : "yay";
        }
        const bub = h("div", `m-emote m-emote-${emote}`, el, `<b>${sym}</b>`);
        bub.style.cssText = `left:${size * 0.74}px;top:${-size * 0.18}px;width:${Math.max(44, size * 0.36)}px;height:${Math.max(44, size * 0.36)}px;font-size:${Math.max(24, size * 0.22)}px`;
        set(bub, { opacity: 0, visibility: "hidden" }, 0);
        set(bub, { visibility: "visible" }, t);
        const hold = o2.hold ?? 1.3;
        anim(bub, [{ opacity: 0, scale: 0.2, rotate: "-30deg" }, { opacity: 1, scale: 1.15, rotate: "6deg", offset: 0.6 }, { opacity: 1, scale: 1, rotate: "0deg" }], t, 0.35, { ease: "out" });
        anim(bub, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -24px" }], t + hold, 0.3, { fill: "forwards" });
        if (kind === "wow" || kind === "oops") {
          anim(bob, [{ translate: "0 0", scale: 1 }, { translate: `0 ${-size * 0.28}px`, scale: "0.92 1.1", offset: 0.35 }, { translate: "0 0", scale: "1.12 0.88", offset: 0.75 }, { translate: "0 0", scale: 1 }], t, 0.6, { ease: "out" });
          anim(box, [{ rotate: "0deg" }, { rotate: "-6deg" }, { rotate: "6deg" }, { rotate: "0deg" }], t + 0.45, 0.4, { ease: "inOut" });
          cue(t, kind === "wow" ? "pop" : "blip", 0.6);
        } else if (kind === "yay" || kind === "money" || kind === "fire") {
          anim(bob, [{ translate: "0 0" }, { translate: `0 ${-size * 0.2}px`, offset: 0.25 }, { translate: "0 0", offset: 0.5 }, { translate: `0 ${-size * 0.14}px`, offset: 0.75 }, { translate: "0 0" }], t, 0.8, { ease: "inOut" });
          burst(el, size / 2, size * 0.2, t + 0.1, { n: 12, dist: size * 0.9, size: Math.max(6, size * 0.06), sound: false, kind: "dot" });
          cue(t, "chime", 0.35);
        } else if (kind === "hmm") {
          anim(box, [{ rotate: "0deg" }, { rotate: "-12deg" }], t, 0.4, { ease: "spring" });
          anim(box, [{ rotate: "-12deg" }, { rotate: "0deg" }], t + hold, 0.4, { ease: "inOut", fill: "forwards" });
          cue(t, "blip", 0.4);
        } else if (kind === "love") {
          anim(bob, [{ scale: 1 }, { scale: 1.12 }, { scale: 1 }, { scale: 1.08 }, { scale: 1 }], t, 0.8, { ease: "inOut" });
          cue(t, "pop", 0.4);
        }
        return api;
      },
    };
    /* ---------- kid reactions and moves (time-seeked, deterministic; poses only change the pixels on the owlet) ---------- */
    const half = (v) => `${(v * size).toFixed(1)}px`;
    /** quick pose change (no sound, no halo pulse); the news owl keeps its own shape */
    const pose = (t, shape, dur = 0.26) => {
      if (!kid) return;
      apply(t, shape, dur, 0.002);
      timeline.push({ t, shape });
      timeline.sort((a, b) => a.t - b.t);
    };
    const bubble = (t, sym, hold, o3 = {}) => {
      const bub = h("div", `m-emote m-emote-${o3.cls || "kid"}`, el, `<b>${sym}</b>`);
      const bs = Math.max(48, size * 0.34);
      bub.style.cssText = `left:${size * (o3.x ?? 0.7)}px;top:${-size * (o3.y ?? 0.14)}px;width:${bs}px;height:${bs}px;font-size:${Math.max(24, size * (o3.fs ?? 0.2))}px`;
      set(bub, { opacity: 0, visibility: "hidden" }, 0);
      set(bub, { visibility: "visible" }, t);
      anim(bub, [{ opacity: 0, scale: 0.2, rotate: "-30deg" }, { opacity: 1, scale: 1.15, rotate: "6deg", offset: 0.6 }, { opacity: 1, scale: 1, rotate: "0deg" }], t, 0.35, { ease: "out" });
      anim(bub, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -24px" }], t + hold, 0.3, { fill: "forwards" });
      return bub;
    };
    const KID_REACT = {
      // wonder: eyes grow, "ooh" and a few sparkles
      ooh(t, o2) {
        const hold = o2.hold ?? 1.4;
        pose(t, "owlet-ooh", 0.22);
        pose(t + hold, "owlet", 0.4);
        bubble(t, "ooh", hold, { fs: 0.15, x: 0.68 });
        anim(bob, [{ scale: 1 }, { scale: 1.1, offset: 0.4 }, { scale: 1.04 }], t, 0.4, { ease: "spring", fill: "forwards" });
        anim(bob, [{ scale: 1.04 }, { scale: 1 }], t + hold, 0.4, { ease: "inOut", fill: "forwards" });
        burst(el, size * 0.5, size * 0.12, t + 0.1, { n: 8, dist: size * 0.75, size: Math.max(7, size * 0.05), sound: false, kind: "spark", colors: ["#fff6a8", "#ffd24d", "#ffffff"], gravity: 0, z: 70 });
        cue(t, "sparkle", 0.8);
      },
      // thinking pause: wing to the chin, head tilted, "?" bubble; breathes while it holds (o.hold, ~3 s)
      think(t, o2) {
        const hold = o2.hold ?? 3;
        pose(t, "owlet-think", 0.3);
        pose(t + hold, "owlet", 0.4);
        anim(box, [{ rotate: "0deg" }, { rotate: "-9deg" }], t, 0.45, { ease: "spring", fill: "forwards" });
        anim(box, [{ rotate: "-9deg" }, { rotate: "0deg" }], t + hold, 0.4, { ease: "inOut", fill: "forwards" });
        const beat = 1.5;
        const n = Math.max(1, Math.round((hold - 0.5) / beat));
        anim(bob, [{ scale: 1 }, { scale: "1.035 1.045" }, { scale: 1 }], t + 0.45, beat, { ease: "inOut", iterations: n, fill: "forwards" });
        bubble(t + 0.15, "?", hold - 0.15, { cls: "think" });
        // a slow second "?" sways beside it so a 3 s hold never looks frozen
        cue(t, "ticktock", 0.5);
      },
      // small shakes
      giggle(t, o2) {
        const hold = o2.hold ?? 1.0;
        anim(box, [{ rotate: "0deg" }, { rotate: "-5deg" }, { rotate: "5deg" }, { rotate: "-4deg" }, { rotate: "4deg" }, { rotate: "-2deg" }, { rotate: "0deg" }], t, hold, { ease: "linear", fill: "forwards" });
        anim(bob, [{ translate: "0 0", scale: 1 }, { translate: `0 ${-size * 0.03}px`, scale: "1.03 0.97" }, { translate: "0 0", scale: 1 }, { translate: `0 ${-size * 0.03}px`, scale: "1.03 0.97" }, { translate: "0 0", scale: 1 }], t, hold * 0.8, { ease: "inOut", fill: "forwards" });
        bubble(t + 0.1, "hehe", hold, { fs: 0.1, x: 0.72 });
        cue(t, "pop", 0.35);
        cue(t + hold * 0.4, "pop", 0.3);
      },
      // arms up, jump, confetti
      cheer(t, o2) {
        const hold = o2.hold ?? 1.8;
        pose(t, "owlet-up", 0.25);
        pose(t + hold, "owlet", 0.4);
        anim(bob, [{ translate: "0 0", scale: 1 }, { translate: "0 0", scale: "1.1 0.88", offset: 0.15 }, { translate: `0 ${-size * 0.3}px`, scale: "0.93 1.1", offset: 0.4 }, { translate: "0 0", scale: "1.1 0.9", offset: 0.65 }, { translate: "0 0", scale: 1 }], t, 0.9, { ease: "out", fill: "forwards" });
        anim(bob, [{ translate: "0 0" }, { translate: `0 ${-size * 0.12}px`, offset: 0.5 }, { translate: "0 0" }], t + 1.0, 0.7, { ease: "inOut", fill: "forwards" });
        burst(el, size * 0.5, size * 0.1, t + 0.25, { n: 26, dist: size * 1.3, size: Math.max(9, size * 0.07), sound: false, gravity: size * 0.5, colors: ["#ff6b8a", "#ffd24d", "#4cc9f0", "#7bd88f", "#b388ff", "#ffffff"], z: 70 });
        cue(t, "cheer", 0.9);
      },
      // quick squash + "!"
      gasp(t, o2) {
        const hold = o2.hold ?? 1.0;
        pose(t, "owlet-ooh", 0.15);
        pose(t + hold, "owlet", 0.35);
        anim(bob, [{ translate: "0 0", scale: 1 }, { translate: "0 0", scale: "1.18 0.8", offset: 0.35 }, { translate: `0 ${-size * 0.06}px`, scale: "0.94 1.1", offset: 0.7 }, { translate: "0 0", scale: 1 }], t, 0.35, { ease: "out", fill: "forwards" });
        bubble(t, "!", hold, { cls: "gasp", fs: 0.24 });
        cue(t, "pop", 0.6);
      },
      // wing up, swaying 2-3 times
      wave(t, o2) {
        const hold = o2.hold ?? 1.9;
        const beat = 0.34;
        const n = Math.max(2, Math.round((hold - 0.3) / beat));
        for (let i = 0; i < n; i++) pose(t + 0.05 + i * beat, i % 2 ? "owlet-wave2" : "owlet-wave", 0.2);
        pose(t + hold, "owlet", 0.4);
        const sway = [{ rotate: "0deg" }];
        for (let i = 0; i < 3; i++) sway.push({ rotate: "-5deg" }, { rotate: "5deg" });
        sway.push({ rotate: "0deg" });
        anim(box, sway, t, hold, { ease: "inOut", fill: "forwards" });
        cue(t, "whoosh", 0.25);
      },
      // wings together, alternating with open; one clap sound each
      clap(t, o2) {
        const n = o2.n ?? 3;
        const gap = o2.gap ?? 0.42;
        for (let i = 0; i < n; i++) {
          const ti = t + i * gap;
          pose(ti, "owlet-clap", 0.12);
          pose(ti + gap * 0.5, "owlet", 0.14);
          cue(ti + 0.08, "clap", 0.85);
          anim(bob, [{ scale: 1 }, { scale: "1.06 0.95" }, { scale: 1 }], ti, gap * 0.8, { ease: "inOut", fill: "forwards" });
        }
      },
    };
    Object.assign(api, {
      /** slides in from behind the edge of its own box (the box edge clips it), tilts, holds, slides back */
      peek(t, side = "left", dur = 1.2) {
        events.push(t);
        const sgn = side === "right" ? 1 : -1;
        const inT = Math.min(0.45, dur * 0.35);
        const outT = Math.min(0.4, dur * 0.3);
        const clip = side === "right" ? "inset(-60% 0% -60% -60%)" : "inset(-60% -60% -60% 0%)";
        const wide = "inset(-100% -100% -100% -100%)";
        set(el, { clipPath: clip }, t - 0.02);
        set(el, { clipPath: wide }, t + dur + 0.05);
        anim(box, [{ translate: `${half(sgn * 0.62)} 0`, rotate: "0deg" }, { translate: `${half(sgn * 0.08)} 0`, rotate: `${-sgn * 10}deg` }], t, inT, { ease: "spring", fill: "forwards" });
        anim(box, [{ translate: `${half(sgn * 0.08)} 0`, rotate: `${-sgn * 10}deg` }, { translate: `${half(sgn * 0.08)} 0`, rotate: `${-sgn * 14}deg`, offset: 0.5 }, { translate: `${half(sgn * 0.08)} 0`, rotate: `${-sgn * 10}deg` }], t + inT, Math.max(0.2, dur - inT - outT), { ease: "inOut", fill: "forwards" });
        anim(box, [{ translate: `${half(sgn * 0.08)} 0`, rotate: `${-sgn * 10}deg` }, { translate: "0 0", rotate: "0deg" }], t + dur - outT, outT, { ease: "inOut", fill: "forwards" });
        cue(t, "whoosh", 0.4);
        return api;
      },
      /** lean toward (dx, dy) with a wing out; the pose is mirrored for the left */
      point(t, dx = 1, dy = 0, hold = 1.4) {
        events.push(t);
        const m = Math.hypot(dx, dy) || 1;
        const ux = dx / m, uy = dy / m;
        const flip = ux < 0 ? "-1 1" : "1 1";
        const lean = `${(ux * size * 0.07).toFixed(1)}px ${(uy * size * 0.05).toFixed(1)}px`;
        const rot = `${(ux * 9 + (ux < 0 ? 0 : 0)).toFixed(1)}deg`;
        pose(t, "owlet-point", 0.25);
        pose(t + hold, "owlet", 0.4);
        anim(box, [{ scale: "1 1", rotate: "0deg", translate: "0 0" }, { scale: flip, rotate: rot, translate: lean }], t, 0.35, { ease: "spring", fill: "forwards" });
        anim(box, [{ scale: flip, rotate: rot, translate: lean }, { scale: "1 1", rotate: "0deg", translate: "0 0" }], t + hold, 0.4, { ease: "inOut", fill: "forwards" });
        cue(t, "pop", 0.3);
        return api;
      },
      /** the big reveal jump: squash, stretch up, land squash, settle (about 1 s) */
      jump(t) {
        events.push(t);
        anim(box, [{ translate: "0 0" }, { translate: "0 0", offset: 0.2 }, { translate: `0 ${-size * 0.34}px`, offset: 0.48 }, { translate: "0 0", offset: 0.78 }, { translate: "0 0" }], t, 1.0, { ease: "inOut", fill: "forwards" });
        anim(bob, [{ scale: 1 }, { scale: "1.2 0.78", offset: 0.18 }, { scale: "0.86 1.2", offset: 0.4 }, { scale: "0.95 1.06", offset: 0.62 }, { scale: "1.16 0.84", offset: 0.8 }, { scale: 1 }], t, 1.0, { ease: "out", fill: "forwards" });
        cue(t + 0.18, "boing", 0.9);
        return api;
      },
      /** left-right bounce for dur seconds, then stops; the pose swaps arms-up / rest on the beat */
      dance(t, dur = 2) {
        events.push(t);
        const beat = 0.5;
        const n = Math.max(1, Math.round(dur / beat));
        anim(box, [{ translate: "0 0", rotate: "0deg" }, { translate: `${half(-0.06)} ${half(-0.04)}`, rotate: "-6deg", offset: 0.25 }, { translate: "0 0", rotate: "0deg", offset: 0.5 }, { translate: `${half(0.06)} ${half(-0.04)}`, rotate: "6deg", offset: 0.75 }, { translate: "0 0", rotate: "0deg" }], t, beat * 2, { ease: "inOut", iterations: Math.max(1, Math.round(n / 2)), fill: "forwards" });
        anim(bob, [{ scale: 1 }, { scale: "1.06 0.94" }, { scale: 1 }], t, beat, { ease: "inOut", iterations: n, fill: "forwards" });
        for (let i = 0; i < n; i++) pose(t + i * beat, i % 2 ? "owlet" : "owlet-up", 0.2);
        pose(t + n * beat, "owlet", 0.35);
        return api;
      },
    });
    // initial placement (hidden off-stage until a template places it)
    set(el, { translate: `-400px -400px` }, 0);
    // the first full-size mascot of the page is the host the director animates (o.director === false opts out)
    if (o.director !== false && size >= 110 && !HOSTS.length) HOSTS.push(api);
    return api;
  }
  const HOSTS = [];

  /* ================= Pip actor (news plan §9): the same pixel owl, posed on its own dot grid ================= *
   * K.pipActor(parent, {height, outfit, colors}) draws Pip (the owl of SHAPES.owl, MASCOT_COLORS, round dots at 0.86
   * of a cell, two-tone checker) once per pose as an SVG of dots, and shows one pose per frame. Poses (§9.2): idle
   * (look left/right, blink, breathe), walk (4 frames), hop, point-left, point-right, hold-sign, think, surprised, cheer,
   * wave, sit-on-sign; the beak opens while the narration speaks. `height` is the drawn height in px (outfit included),
   * so the layout check's measured box is the plan's 220–300 (long) / 260–340 (short). K.pipDirector(actor, plan) is
   * the deterministic state machine (§9.3) that schedules it. Every frame is a function of t (E.hook).            */
  const PIP_R0 = 3, PIP_C0 = 3, PIP_W = 22, PIP_H = 20;
  const PIP_OUTFITS = {
    // sports: India-blue cricket cap, brim out to the right (covers the ear tufts)
    cricketcap: { dy: -2, dx: 0, rows: ["...CCCCCCCCC....", "..CCCCVVCCCCC...", "..CCCCCCCCCCCCCC"] },
    // movie / box office: striped popcorn bucket held at the side
    popcorn: { dy: 8, dx: 14, rows: [".YYYY.", "YYYYYY", "RWRWRW", ".RWRW.", ".RWRW.", ".RWRW."] },
    // business: a tie on the chest
    tie: { dy: 9, dx: 6, rows: [".RR.", ".RR.", "RRRR", ".RR.", ".RR."] },
    // tech: over-ear headphones
    headphones: { dy: -1, dx: 0, rows: ["....GGGGGGGG....", "...G........G...", "..G..........G..", ".G............G.", "GG............GG", "GG............GG"] },
    // rain / winter: a scarf with a flying end
    scarf: { dy: 9, dx: 0, rows: [".MMMMMMMMMMMMMM.", "..NNNNNNNNNNNN..", "...........MMN..", "............NM.."] },
    none: null,
  };
  const PIP_OUTFIT_COLORS = {
    C: ["#13306e", "#1b3d85"], V: ["#ff9f1c", "#ffb54d"], Y: ["#fff1b8", "#ffe28a"], R: ["#e2384d", "#f0566a"], W: ["#ffffff", "#f4f2ec"],
    G: ["#2a2d38", "#3a3e4c"], M: ["#e2384d", "#f0566a"], N: ["#ffb020", "#ffc94d"], D: ["#7a4b26", "#8d5a2f"], K: ["#1b1916", "#33302c"],
    S: ["#fff8e6", "#ffffff"],
  };
  function pipGrid(pose, outfit) {
    const g = new Map();
    const put = (r, c, ch) => (ch === "." ? g.delete(r + "," + c) : g.set(r + "," + c, ch));
    const get = (r, c) => g.get(r + "," + c);
    SHAPES.owl.forEach((row, r) => row.split("").forEach((ch, c) => ch !== "." && put(r + PIP_R0, c + PIP_C0, ch)));
    const O = (r, c, ch) => put(r + PIP_R0, c + PIP_C0, ch); // owl coordinates
    const pupils = (dc, dr = 0) => {
      for (const [r, c] of [[6, 4], [6, 5], [7, 4], [7, 5], [6, 11], [6, 12], [7, 11], [7, 12]]) O(r, c, "W");
      for (const [r, c] of [[6, 4], [6, 5], [7, 4], [7, 5], [6, 11], [6, 12], [7, 11], [7, 12]]) O(r + dr, c + dc, "P");
    };
    const wingR = (cells) => cells.forEach(([r, c]) => O(r, c, "B"));
    const footless = (side) => side === "l" ? (O(15, 4, "."), O(15, 5, ".")) : (O(15, 10, "."), O(15, 11, "."));
    const P = pose;
    if (P === "look-l") pupils(-1);
    else if (P === "look-r") pupils(1);
    else if (P === "blink") {
      for (let r = 4; r <= 8; r++) for (let c = 1; c <= 14; c++) if (/[WP]/.test(get(r + PIP_R0, c + PIP_C0) || "")) O(r, c, "B");
      for (const c of [2, 3, 4, 5, 6, 9, 10, 11, 12, 13]) O(7, c, "P");
    } else if (P === "walk1") (footless("r"), O(11, 0, "B"), O(12, 0, "B"));
    else if (P === "walk3") (footless("l"), O(11, 15, "B"), O(12, 15, "B"));
    else if (P === "point-r") (pupils(1), wingR([[9, 15], [9, 16], [9, 17], [10, 15], [10, 16], [9, 18]]));
    else if (P === "point-l") (pupils(-1), wingR([[9, 0], [9, -1], [9, -2], [10, 0], [10, -1], [9, -3]]));
    else if (P === "cheer") wingR([[9, 15], [8, 16], [7, 16], [6, 17], [5, 17], [9, 0], [8, -1], [7, -1], [6, -2], [5, -2]]);
    else if (P === "wave-a") (pupils(0), wingR([[9, 15], [8, 16], [7, 16], [6, 17], [5, 17]]));
    else if (P === "wave-b") (pupils(0), wingR([[9, 15], [8, 16], [7, 17], [6, 18], [5, 18]]));
    else if (P === "surprised") {
      for (const [r, c] of [[6, 4], [6, 5], [7, 4], [7, 5], [6, 11], [6, 12], [7, 11], [7, 12]]) O(r, c, "W");
      O(6, 4, "P"), O(6, 12, "P");
      O(8, 7, "K"), O(8, 8, "K"), O(9, 7, "A"), O(9, 8, "A");
      wingR([[10, 0], [9, -1], [10, 15], [9, 16]]);
    } else if (P === "think") {
      pupils(1, -1);
      for (const [r, c] of [[10, 9], [10, 10], [11, 8], [11, 9], [11, 10], [9, 10]]) O(r, c, "X");
    } else if (P === "hold-sign") {
      // a small blank placard in front of the chest with a pixel star on it (pixel art, not text)
      for (let r = 9; r <= 14; r++) for (let c = 2; c <= 13; c++) O(r, c, r === 9 || r === 14 || c === 2 || c === 13 ? "D" : "S");
      for (const [r, c] of [[10, 7], [10, 8], [11, 5], [11, 6], [11, 7], [11, 8], [11, 9], [11, 10], [12, 6], [12, 7], [12, 8], [12, 9], [13, 6], [13, 9]]) O(r, c, "V");
      wingR([[10, 1], [11, 1], [10, 14], [11, 14]]);
    } else if (P === "sit") {
      // sits on a little sign plank: the body keeps its rows, the legs fold (feet forward on row 14) and the plank
      // takes the feet's row 15, so the sitting owl never reaches below its standing feet (the safe area / zone floor)
      const cells = [...g.entries()];
      g.clear();
      for (const [k, ch] of cells) {
        const [r, c] = k.split(",").map(Number);
        if (r - PIP_R0 < 14) put(r, c, ch);
      }
      for (const c of [3, 4, 5, 10, 11, 12]) O(14, c, "A");
      for (let c = -1; c <= 16; c++) O(15, c, "D");
    }
    // kids plan §8 poses: listen (wing to the ear), laugh (happy squint, beak open), roar (big open beak, wings out),
    // flap-a/flap-b (wing beats), confused (eyes up, the director tilts it and shows "?")
    else if (P === "listen") (pupils(1), wingR([[9, 15], [8, 16], [7, 16], [6, 16], [5, 15], [4, 15]]));
    else if (P === "laugh" || P === "roar") {
      for (let r = 4; r <= 8; r++) for (let c = 1; c <= 14; c++) if (/[WP]/.test(get(r + PIP_R0, c + PIP_C0) || "")) O(r, c, P === "laugh" ? "B" : get(r + PIP_R0, c + PIP_C0));
      if (P === "laugh") for (const [r, c] of [[6, 3], [5, 4], [5, 5], [6, 6], [6, 10], [5, 11], [5, 12], [6, 13]]) O(r, c, "P");
      else pupils(0, -1);
      for (const [r, c] of [[8, 6], [8, 9], [9, 6], [9, 9], [10, 7], [10, 8]]) O(r, c, "A");
      for (const [r, c] of [[8, 7], [8, 8], [9, 7], [9, 8]]) O(r, c, "K");
      if (P === "roar") wingR([[9, 15], [9, 16], [8, 17], [9, 0], [9, -1], [8, -2]]);
    } else if (P === "flap-a") wingR([[9, 15], [9, 16], [9, 17], [10, 16], [9, 0], [9, -1], [9, -2], [10, -1]]);
    else if (P === "flap-b") wingR([[9, 15], [8, 16], [7, 17], [9, 0], [8, -1], [7, -2]]);
    else if (P === "confused") pupils(-1, -1);
    const acc = PIP_OUTFITS[outfit];
    if (acc) {
      const sit = 0;
      acc.rows.forEach((row, r) => row.split("").forEach((ch, c) => ch !== "." && O(r + acc.dy + sit, c + acc.dx, "o" + ch)));
    }
    return g;
  }
  const PIP_POSES = ["idle", "look-l", "look-r", "blink", "walk1", "walk3", "point-l", "point-r", "cheer", "wave-a", "wave-b", "surprised", "think", "hold-sign", "sit", "listen", "laugh", "roar", "flap-a", "flap-b", "confused"];
  function pipActor(parent, o = {}) {
    const outfit = PIP_OUTFITS[o.outfit] ? o.outfit : "none";
    const colors = { ...MASCOT_COLORS, S: PIP_OUTFIT_COLORS.S, D: PIP_OUTFIT_COLORS.D, V: PIP_OUTFIT_COLORS.V, ...(o.colors || {}) };
    // rows the drawn owl uses (outfit above the head included) → cell size from the wanted drawn height
    const idle = pipGrid("idle", outfit);
    const rows = [...idle.keys()].map((k) => +k.split(",")[0]);
    const top = Math.min(...rows), bot = Math.max(...rows);
    const cell = (o.height || 240) / (bot - top + 1);
    const W = PIP_W * cell, Hh = PIP_H * cell;
    const el = h("div", "mascot pip", parent);
    Object.assign(el.style, { width: W + "px", height: Hh + "px", left: "0px", top: "0px", position: "absolute", zIndex: 60 });
    const body = h("div", "pip-body", el);
    Object.assign(body.style, { position: "absolute", left: 0, top: 0, width: W + "px", height: Hh + "px", transformOrigin: `50% ${((bot + 1) * cell).toFixed(1)}px` });
    const svgs = {};
    for (const p of PIP_POSES) {
      const g = pipGrid(p, outfit);
      let dots = "";
      for (const [k, ch0] of g) {
        const [r, c] = k.split(",").map(Number);
        const ch = ch0[0] === "o" ? ch0.slice(1) : ch0;
        const pair = (ch0[0] === "o" ? PIP_OUTFIT_COLORS[ch] : colors[ch]) || colors.B;
        dots += `<circle cx="${((c + 0.5) * cell).toFixed(2)}" cy="${((r + 0.5) * cell).toFixed(2)}" r="${(cell * 0.43).toFixed(2)}" fill="${pair[(r + c) % 2]}"/>`;
      }
      // the open beak (shown while the narration speaks)
      const bx = (PIP_C0 + 7) * cell, by = (PIP_R0 + 8) * cell;
      const mouth = p === "surprised" || p === "laugh" || p === "roar" ? "" : `<g class="pip-mouth m-mouth" style="opacity:0"><rect x="${(bx + cell * 0.1).toFixed(1)}" y="${(by + cell * 0.15).toFixed(1)}" width="${(cell * 1.8).toFixed(1)}" height="${(cell * 1.1).toFixed(1)}" rx="${(cell * 0.4).toFixed(1)}" fill="#8a3d12"/></g>`;
      const s = h("div", "pip-pose", body, `<svg width="${W.toFixed(1)}" height="${Hh.toFixed(1)}" viewBox="0 0 ${W.toFixed(1)} ${Hh.toFixed(1)}">${dots}${mouth}</svg>`);
      s.dataset.pose = p;
      Object.assign(s.style, { position: "absolute", left: 0, top: 0, display: p === "idle" ? "block" : "none" });
      svgs[p] = s;
    }
    const bubble = (sym, cls) => {
      const b = h("div", `m-emote m-emote-${cls}`, el, `<b>${sym}</b>`);
      const bs = Math.max(56, cell * 4.2);
      Object.assign(b.style, { left: (PIP_C0 + 13) * cell + "px", top: (top - 1) * cell - bs * 0.6 + "px", width: bs + "px", height: bs + "px", fontSize: bs * 0.56 + "px", opacity: 0 });
      return b;
    };
    const bubbles = { "?": bubble("?", "think"), "!": bubble("!", "wow") };
    // the drawn owl's own box inside the element: feet bottom, centre x
    const footY = (bot + 1) * cell, midX = (PIP_C0 + 8) * cell;
    let cur = "idle";
    const api = {
      el, cell, outfit, height: o.height || 240, footY, midX, W, H: Hh,
      /** place: the owl's feet centre at (x, y) on the stage, scaled about the feet */
      draw(t, st) {
        const pose = st.pose || "idle";
        if (pose !== cur) {
          svgs[cur].style.display = "none";
          svgs[pose].style.display = "block";
          cur = pose;
        }
        el.dataset.pose = st.label || pose;
        const sc = st.scale ?? 1;
        el.style.translate = `${(st.x - midX).toFixed(1)}px ${(st.y - footY + (st.dy || 0)).toFixed(1)}px`;
        body.style.transform = `rotate(${(st.rot || 0).toFixed(2)}deg) scale(${(sc * (st.sx || 1)).toFixed(4)}, ${(sc * (st.sy || 1)).toFixed(4)})`;
        el.style.opacity = st.hidden ? 0 : 1;
        const m = svgs[cur].querySelector(".pip-mouth");
        if (m) m.style.opacity = st.talk ? 1 : 0;
        bubbles["?"].style.opacity = st.bubble === "?" ? 1 : 0;
        bubbles["!"].style.opacity = st.bubble === "!" ? 1 : 0;
      },
    };
    return api;
  }

  /**
   * The Pip director (§9.3): a deterministic state machine fed by the scene plan.
   *   plan.stations: [{ t0, t1, x, y, look: -1|1, kind, lines: [{ s, e, names, numberAt, question, fresh, punch }] }]
   *   plan.moves:    [{ t0, t1, from: {x,y}, to: {x,y}, lane: {y, scale} | null }]   (camera pans: Pip walks)
   *   plan.outro:    { wave: t, exit: { t0, t1, x } } (wave, then walk off screen)
   * States: walk (during a move; steps down into the front lane, walks, steps up), then at a station: idle (looks at
   * the picture, blinks, breathes) with actions laid on top without overlap, in priority order: think on a question
   * line (≤ 3 s), hold-sign / surprised on the emphasised number word, point at the picture when the line names it,
   * one small hop on the first NEW line of the station, cheer on a punchline, sit-on-sign in a long quiet stretch.
   * Returns the action list (for tests); draws every frame through a hook.
   */
  function pipDirector(actor, plan, o = {}) {
    const walkFps = o.walkFps || 8;
    const actions = [];
    const free = (a, b) => !actions.some((x) => x.t0 < b && a < x.t1);
    const add = (a) => (free(a.t0, a.t1) ? (actions.push(a), true) : false);
    for (const st of plan.stations) {
      const lines = st.lines || [];
      for (const l of lines) if (l.question) add({ t0: l.s, t1: Math.min(l.e, l.s + (o.thinkMax || 3)), pose: "think", bubble: "?", kind: "think" });
      lines.forEach((l, i) => {
        if (l.numberAt == null) return;
        const sign = (i + Math.round(st.t0)) % 2 === 0;
        add({ t0: l.numberAt, t1: l.numberAt + 1.4, pose: sign ? "hold-sign" : "surprised", bubble: sign ? null : "!", kind: sign ? "hold-sign" : "surprised" });
      });
      for (const l of lines) if (l.names && st.look) add({ t0: l.s + 0.15, t1: l.s + 1.75, pose: st.look < 0 ? "point-l" : "point-r", kind: st.look < 0 ? "point-left" : "point-right" });
      const nf = lines.find((l) => l.fresh);
      if (nf) add({ t0: nf.s, t1: nf.s + 0.55, pose: "idle", hop: true, kind: "hop" });
      for (const l of lines) if (l.punch) add({ t0: l.s + 0.2, t1: l.s + 1.4, pose: "cheer", hop: true, kind: "cheer" });
      // a long quiet stretch: Pip sits on its little sign
      const busy = actions.filter((a) => a.t0 < st.t1 && a.t1 > st.t0).sort((a, b) => a.t0 - b.t0);
      let at = st.t0 + 0.6;
      for (const a of [...busy, { t0: st.t1, t1: st.t1 }]) {
        if (a.t0 - at >= (o.sitAfter || 7)) add({ t0: at + 2, t1: a.t0 - 0.6, pose: "sit", kind: "sit-on-sign" });
        at = Math.max(at, a.t1);
      }
    }
    if (plan.outro && plan.outro.wave != null) add({ t0: plan.outro.wave, t1: plan.outro.wave + 2, pose: "wave", kind: "wave" });
    actions.sort((a, b) => a.t0 - b.t0);
    const moves = [...(plan.moves || [])].sort((a, b) => a.t0 - b.t0);
    if (plan.outro && plan.outro.exit) moves.push({ ...plan.outro.exit, exit: true });
    const stations = [...plan.stations].sort((a, b) => a.t0 - b.t0);
    const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
    function stateAt(t) {
      for (const m of moves) {
        if (t < m.t0 || t >= m.t1) continue;
        const u = (t - m.t0) / (m.t1 - m.t0);
        const fr = Math.floor((t - m.t0) * walkFps) % 4;
        const pose = fr === 0 ? "walk1" : fr === 2 ? "walk3" : "idle";
        const bobY = fr % 2 ? -actor.cell * 0.4 : 0;
        const rot = fr === 0 ? -4 : fr === 2 ? 4 : 0;
        if (m.exit) return { pose, label: "walk", x: m.from.x + (m.to.x - m.from.x) * u, y: m.from.y, dy: bobY, rot };
        const lane = m.lane;
        const k = lane ? 0.18 : 0;
        let y = m.from.y, sc = 1;
        let x;
        if (lane && u < k) (y = m.from.y + (lane.y - m.from.y) * ease(u / k)), (sc = 1 + (lane.scale - 1) * ease(u / k)), (x = m.from.x);
        else if (lane && u > 1 - k) (y = lane.y + (m.to.y - lane.y) * ease((u - 1 + k) / k)), (sc = lane.scale + (1 - lane.scale) * ease((u - 1 + k) / k)), (x = m.to.x);
        else {
          const v = lane ? (u - k) / (1 - 2 * k) : u;
          x = m.from.x + (m.to.x - m.from.x) * ease(v);
          if (lane) (y = lane.y), (sc = lane.scale);
          else y = m.from.y + (m.to.y - m.from.y) * ease(v);
        }
        return { pose, label: "walk", x, y, dy: bobY, rot, scale: sc };
      }
      // after the exit move Pip is gone
      const ex = moves.find((m) => m.exit);
      if (ex && t >= ex.t1) return { pose: "idle", x: ex.to.x, y: ex.from.y, hidden: true };
      let st = stations[0];
      for (const s of stations) if (s.t0 - 0.001 <= t) st = s;
      const base = { x: st.x, y: st.y };
      const a = actions.find((q) => t >= q.t0 && t < q.t1);
      const breathe = 1 - 0.012 * (0.5 + 0.5 * Math.sin(t * Math.PI * 2 / 2.6)); // breathes downward only: never taller than its box
      if (a) {
        const u = (t - a.t0) / (a.t1 - a.t0);
        let pose = a.pose, dy = 0;
        if (pose === "wave") pose = Math.floor((t - a.t0) / 0.3) % 2 ? "wave-b" : "wave-a";
        let sy = breathe;
        if (a.hop) {
          // a hop that never leaves the pip zone: crouch, spring up as far as the zone allows (o.hopRoom px), land
          const k = Math.min(1, u * (a.kind === "cheer" ? 2 : 1));
          const room = Math.max(0, o.hopRoom ?? actor.cell * 2.2);
          dy = -Math.sin(Math.min(1, Math.max(0, (k - 0.2) / 0.6)) * Math.PI) * room;
          if (k < 0.2 || k > 0.8) sy = 1 - 0.1 * Math.sin(((k < 0.2 ? k : k - 0.8) / 0.2) * Math.PI);
        }
        return { ...base, pose, label: a.kind, dy, sy, bubble: a.bubble || null, talk: pose !== "surprised" && talking(t) && Math.sin(t * Math.PI * 2 * 5.2) > -0.15 };
      }
      const blink = t % 3.9 > 3.76 || (t % 11.3 > 11.05 && t % 11.3 < 11.17);
      const pose = blink ? "blink" : st.look < 0 ? "look-l" : st.look > 0 ? "look-r" : "idle";
      return { ...base, pose, label: "idle", sy: breathe, talk: !blink && talking(t) && Math.sin(t * Math.PI * 2 * 5.2) > -0.15 };
    }
    hook((t) => actor.draw(t, stateAt(t)));
    return { actions, stateAt };
  }

  /* ================= Pip's kids director (kids plan §8) ================= *
   * K.kidDirector(actor, plan): plan.spots [{t0, x, y, room}] = where Pip stands (feet centre) from t0 on, with `room`
   * px of headroom inside its zone for hops; Pip WALKS (walk1/idle/walk3 cycle) from one spot to the next over
   * plan.walk s. plan.beats [{t0, t1, act}] lay actions on top: listen, think, cheer, wave, dance, confused, point-l/r,
   * surprised, laugh, imitate-<verb>. Imitations: flap/fly → wing beats; waddle/strut/walk/stomp → waddle; roar/toot
   * and sound verbs (moo, quack…) → open beak + bob; swim → side wobble; gallop/trot/hop/jump/leap/kick → bounce;
   * climb/swing → swing; chew/nibble/sniff/peck → nod; anything else → dance. Returns {stateAt} for tests.     */
  const KID_SOUNDS = /^(moo|quack|cluck|baa|neigh|oink|maa|woof|meow|gobble|ribbit|hee-haw|ooh-ooh|purr|buzz|tweet|honk|beep|choo-choo|vroom)$/;
  function imitateState(verb, u, t, room, cell) {
    const ph = t * Math.PI * 2;
    if (/^(flap|fly)$/.test(verb)) return { pose: Math.floor(t * 8) % 2 ? "flap-a" : "flap-b", dy: -Math.abs(Math.sin(ph * 2)) * Math.min(room, cell * 1.5), label: "imitate-" + verb };
    if (/^(waddle|strut|walk|stomp)$/.test(verb)) {
      const fr = Math.floor(t * 6) % 4;
      return { pose: fr === 0 ? "walk1" : fr === 2 ? "walk3" : "idle", rot: fr === 0 ? -8 : fr === 2 ? 8 : 0, sy: verb === "stomp" && fr % 2 ? 0.94 : 1, label: "imitate-" + verb };
    }
    if (/^(roar|toot)$/.test(verb)) return { pose: "roar", dx: Math.sin(ph * 6) * cell * 0.35, label: "imitate-" + verb };
    if (KID_SOUNDS.test(verb)) return { pose: "roar", dy: -Math.abs(Math.sin(ph * 1.5)) * Math.min(room, cell), sy: 1 - 0.03 * Math.abs(Math.sin(ph * 1.5)), label: "imitate-" + verb };
    if (/^(swim)$/.test(verb)) return { pose: "flap-a", rot: Math.sin(ph * 1.2) * 12, dx: Math.sin(ph * 1.2) * cell * 0.6, label: "imitate-" + verb };
    if (/^(gallop|trot|hop|jump|leap|kick)$/.test(verb)) {
      const k = (t * (verb === "gallop" || verb === "trot" ? 2.6 : 1.8)) % 1;
      const up = Math.sin(Math.min(1, Math.max(0, (k - 0.15) / 0.7)) * Math.PI);
      return { pose: up > 0.2 ? "cheer" : "idle", dy: -up * room, sy: k < 0.15 ? 0.92 : 1, label: "imitate-" + verb };
    }
    if (/^(climb|swing)$/.test(verb)) return { pose: "cheer", rot: Math.sin(ph * 0.9) * 14, label: "imitate-" + verb };
    if (/^(chew|nibble|sniff|peck|nod)$/.test(verb)) return { pose: "laugh", rot: Math.sin(ph * 2.4) * 6, label: "imitate-" + verb };
    return { pose: Math.floor(t * 3) % 2 ? "cheer" : "laugh", rot: Math.sin(ph) * 8, label: "imitate-" + verb };
  }
  function kidDirector(actor, plan, o = {}) {
    const spots = [...(plan.spots || [])].sort((a, b) => a.t0 - b.t0);
    const beats = [...(plan.beats || [])].sort((a, b) => a.t0 - b.t0);
    const walk = plan.walk || 0.9;
    const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
    function stateAt(t) {
      let i = 0;
      for (let k = 0; k < spots.length; k++) if (spots[k].t0 <= t + 1e-6) i = k;
      const sp = spots[i];
      if (!sp) return { pose: "idle", x: -999, y: 0, hidden: true };
      if (sp.hidden) return { pose: "idle", x: sp.x, y: sp.y, hidden: true };
      const prev = spots[i - 1];
      // walking in from the previous spot (or in from the edge on the first)
      if (prev && !prev.hidden && t < sp.t0 + walk && (prev.x !== sp.x || prev.y !== sp.y)) {
        const u = ease((t - sp.t0) / walk);
        const fr = Math.floor((t - sp.t0) * 8) % 4;
        return { pose: fr === 0 ? "walk1" : fr === 2 ? "walk3" : "idle", label: "walk", x: prev.x + (sp.x - prev.x) * u, y: prev.y + (sp.y - prev.y) * u, dy: fr % 2 ? -actor.cell * 0.4 : 0, rot: fr === 0 ? -4 : fr === 2 ? 4 : 0, talk: false };
      }
      const room = Math.max(0, sp.room ?? 0);
      const base = { x: sp.x, y: sp.y };
      const talk = talking(t) && Math.sin(t * Math.PI * 2 * 5.2) > -0.15;
      const b = beats.find((q) => t >= q.t0 && t < q.t1);
      const breathe = 1 - 0.012 * (0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 2.6));
      if (b) {
        const u = (t - b.t0) / Math.max(0.01, b.t1 - b.t0);
        const a = b.act;
        let st;
        if (a.startsWith("imitate-")) st = imitateState(a.slice(8), u, t - b.t0, room, actor.cell);
        else if (a === "wave") st = { pose: Math.floor((t - b.t0) / 0.3) % 2 ? "wave-b" : "wave-a", label: "wave" };
        else if (a === "dance") st = { pose: Math.floor((t - b.t0) * 2.5) % 2 ? "cheer" : "wave-a", rot: Math.sin((t - b.t0) * Math.PI * 2.5) * 9, dy: -Math.abs(Math.sin((t - b.t0) * Math.PI * 2.5)) * Math.min(room, actor.cell * 1.5), label: "dance" };
        else if (a === "cheer") {
          const up = Math.sin(Math.min(1, u * 2) * Math.PI);
          st = { pose: "cheer", dy: -Math.max(0, up) * room, label: "cheer" };
        } else if (a === "confused") st = { pose: "confused", rot: -9 * Math.min(1, u * 4), bubble: "?", label: "confused" };
        else if (a === "think") st = { pose: "think", bubble: "?", label: "think" };
        else if (a === "listen") st = { pose: "listen", rot: 5 * Math.min(1, u * 4), label: "listen" };
        else if (a === "surprised") st = { pose: "surprised", bubble: "!", label: "surprised" };
        else st = { pose: a, label: a };
        return { ...base, sy: breathe, ...st, x: base.x + (st.dx || 0), talk: talk && st.pose !== "roar" && st.pose !== "laugh" && st.pose !== "surprised" };
      }
      const blink = t % 3.9 > 3.76;
      return { ...base, pose: blink ? "blink" : sp.look < 0 ? "look-l" : sp.look > 0 ? "look-r" : "idle", label: "idle", sy: breathe, talk: !blink && talk };
    }
    hook((t) => actor.draw(t, stateAt(t)));
    return { stateAt, spots, beats };
  }

  /* kids plan §8 (2026-12-20): the pup side character was deleted. Pip is the only character. */
  /* ================= mascot director: the host is always alive and reacts to the story =================
   * Runs in finalize(), after the template scheduled its own choreography, and only fills the gaps:
   *   section starts  → morph into the section's symbol (news, chart, person, star, bolt, eye…) and back
   *   punchlines      → "oops" for bad news, "yay" for good news, "wow" otherwise
   *   the twist       → eye shape + "hmm" tilt, then a "wow"
   *   money / numbers → "money" reaction on the word
   *   "up next"       → hop toward the next scene
   *   call to action  → heart + "love"
   *   quiet stretches → a hop / wiggle / glance every few seconds so the host never freezes
   * Every reaction carries its own sound (pop, chime, blip, morph), which the audio mix syncs to the frame.
   */
  const SECTION_SHAPE = { story: "news", trends: "bolt", market: "chart", drivers: "search", watch: "eye", coverage: "news", profile: "person", people: "person", numbers: "chart", gallery: "star", twist: "eye" };
  const NEG = /ouch|sting|not the headline|red on|down|fall|drop|loss|crash|उफ़|चुभ|लाल|गिर/i;
  const POS = /win|statement|momentum|green on|record|surge|jump|जीत|हरी|रिकॉर्ड|उछाल/i;
  const MONEY_W = /^[₹$€£]|%$|crore|करोड़|lakh|लाख|billion|million|अरब/i;
  function mascotDirector(host) {
    if (!host || B.director === false) return;
    const lineInfo = {};
    const put = (ls, block, kind) => (ls || []).forEach((l, i) => (lineInfo[l.id] = { l, block, kind, first: i === 0 }));
    put(B.hook, "hook");
    put(B.outro, "outro");
    (B.sections || []).forEach((s, i) => put([s.title, ...s.lines], "sec-" + i, s.kind));
    const timed = Object.values(blocks).flatMap((b) => b.lines || []).sort((a, b) => a.start - b.start);
    const morphBack = (t, hold) => {
      const back = t + hold;
      if (!host.timeline.some((k) => k.t > t && k.t <= back + 0.4)) host.morph(back, "owl", { dur: 0.55 });
    };
    let lastAct = 0;
    const act = (t, fn, win = 1.1) => {
      if (t < 0.3 || t > total - 0.8 || host.busy(t, win)) return false;
      fn(t);
      lastAct = t;
      return true;
    };
    for (const tl of timed) {
      const info = lineInfo[tl.id];
      if (!info || !tl.tokens || !tl.tokens.length) continue;
      const { l, block, kind, first } = info;
      const t0 = tl.tokens[0].s;
      if (block.startsWith("sec-") && first) {
        const shape = SECTION_SHAPE[kind];
        if (shape && host.shapeAt(t0) === "owl") act(t0 - 0.15, (t) => (host.morph(t, shape), morphBack(t, 2.2)), 1.4);
        continue;
      }
      if (l.cue === "punch") {
        act(t0, (t) => host.react(t, NEG.test(l.text) ? "oops" : POS.test(l.text) ? "yay" : "wow"), 0.8);
        continue;
      }
      if (l.cue === "twist" || (kind === "twist" && !first)) {
        if (host.shapeAt(t0) === "owl") act(t0 - 0.4, (t) => (host.morph(t, "eye"), morphBack(t, 1.6)), 1.2);
        act(t0 + 1.9, (t) => host.react(t, "wow"), 0.9);
        continue;
      }
      if (l.cue === "next") {
        act(t0, (t) => host.hop(t), 0.9);
        continue;
      }
      if (block === "outro" && tl === timed.filter((x) => lineInfo[x.id] && lineInfo[x.id].block === "outro").slice(-1)[0]) {
        if (host.shapeAt(t0) === "owl") act(t0, (t) => (host.morph(t, "heart"), morphBack(t, 2.4)), 1.0);
        continue;
      }
      const money = tl.tokens.find((tk) => MONEY_W.test(tk.w));
      if (money) act(money.s, (t) => host.react(t, "money", { hold: 1.0, cash: /^[₹$€£¥]/.test(money.w) }), 1.4);
    }
    // never frozen: small life every ~5 s when nothing else happens
    const idle = ["hop", "wiggle", "hop", "wiggle"]; // silent: sounds are kept for reactions that mean something
    let k = 0;
    for (let t = 3; t < total - 2; t += 0.5) {
      const recent = Math.max(lastAct, ...host.events.filter((e) => e <= t));
      if (t - recent < 5.2 || host.busy(t, 1.6)) continue;
      const kind2 = idle[k++ % idle.length];
      host[kind2](t);
      lastAct = t;
    }
  }

  /* ================= data panels (shared markup, styled by each template) ================= */
  function panel(vis, key, cls = "panel") {
    const p = h("div", cls, vis);
    h("div", "focus", p);
    p.dataset.key = key;
    return p;
  }

  function buildVisual(s, vis, o = {}) {
    const v = s.visual;
    const items = {};
    if (s.kind === "story") {
      const heroSlot = o.heroSlot === undefined ? "story" : o.heroSlot;
      const hero = heroSlot && IMG[heroSlot] ? panel(vis, "lead", "panel hero") : null;
      if (hero) {
        const img = image(heroSlot, hero, "hero-img");
        const cap = h("div", "hero-cap", hero);
        const src = h("div", "src", cap);
        h("div", "", src, `<span>${esc(v.lead.ago)}</span>`);
        items.lead = { el: hero, rels: [], img };
      }
      const lead = panel(vis, hero ? "related" : "lead");
      if (!hero) {
        const src = h("div", "src", lead);
        h("div", "", src, `<span>${esc(v.lead.ago)}</span>`);
        h("div", "lead-title", lead, esc(v.lead.title));
      } else h("h6", "", lead, tr("Also in the news"));
      const rels = v.related.slice(0, hero ? 2 : 3).map((r) => {
        const row = h("div", "rel", lead);
        h("div", "", row, `${esc(r.title)}<div class="rel-m">${esc(r.ago)}</div>`);
        return row;
      });
      if (hero) items.lead.rels = rels;
      else items.lead = { el: lead, rels };
      const cov = panel(vis, "coverage");
      h("h6", "", cov, tr("Coverage"));
      const top = h("div", "row-between", cov);
      const num = h("div", "bignum", top, `<span class="cv">0</span><small>${tr("outlets")}</small>`);
      const av = h("div", "avs", top);
      const avEls = [v.lead.source, ...v.related.map((r) => r.source)].slice(0, 5).map((src) => mono(src, av, "mono round"));
      const axis = h("div", "axis", cov);
      h("div", "base", axis);
      const pts = v.timeline.map((p) => {
        const e = h("div", "pt", axis);
        e.style.left = `${(1 - p) * 100}%`;
        return e;
      });
      h("div", "lb", axis, tr("72h ago")).style.left = "0";
      h("div", "lb", axis, tr("now")).style.right = "0";
      items.coverage = { el: cov, cv: $(".cv", num), avEls, pts, n: v.outlets };
      const why = panel(vis, "why");
      h("h6", "", why, tr("Why it matters"));
      h("div", "catrow", why, `<div class="caticon">${icon(CAT_ICON[v.categoryKey || v.category] || "news")}</div><div class="cattext"><b>${esc(v.category)}</b><span>${tr("Story type")} · ${v.outlets} ${tr("outlets")}</span></div>`);
      items.why = { el: why };
    } else if (s.kind === "trends") {
      const bars = panel(vis, "bars");
      h("h6", "", bars, tr("Mentions across {n} headlines").replace("{n}", v.total));
      const max = Math.max(1, ...v.themes.map((t) => t.count));
      const rows = v.themes.map((t, k) => {
        const r = h("div", "barrow", bars);
        h("span", "bl", r, esc(t.term));
        const tr = h("div", "track", r);
        const f = h("i", "fill", tr);
        f.style.width = `${(t.count / max) * 100}%`;
        f.style.opacity = k === 0 ? 1 : 0.55;
        const nn = h("span", "n", r, "0");
        return { r, f, nn, count: t.count };
      });
      items.bars = { el: bars, rows };
      items["bar-0"] = items.bars;
      const sp = panel(vis, "search");
      h("h6", "", sp, tr("What people search"));
      const box = h("div", "sbox", sp, `${icon("search")}<span class="sq"></span><span class="scaret"></span>`);
      const list = h("div", "slist", sp);
      const q = B.topic.toLowerCase();
      const sugg = v.searches.slice(0, 5).map((t) => {
        const r = h("div", "sugg", list);
        h("div", "sel", r);
        r.insertAdjacentHTML("beforeend", icon("search"));
        const lower = t.toLowerCase();
        h("span", "", r, lower.startsWith(q) ? `${esc(t.slice(0, q.length))}<b>${esc(t.slice(q.length))}</b>` : `<b>${esc(t)}</b>`);
        return r;
      });
      items.search = { el: sp, sq: $(".sq", box), sugg, q };
    } else if (s.kind === "market") {
      const up = v.changePct >= 0;
      const col = up ? "var(--up)" : "var(--down)";
      const ch = panel(vis, "chart", "panel chart");
      const head = h("div", "row-between", ch);
      h("div", "", head, `<div class="sym">${esc(v.symbol)}</div><div class="symsub">${esc(tr(v.seriesLabel))}</div>`);
      const pill = h("div", `pill ${up ? "up" : "down"}`, head, `${icon(up ? "up" : "down")}<span class="pc">0.00%</span>`);
      const big = h("div", "bignum price", ch, `<span class="pr">${fmtMoney(v.prevClose, v.currency)}</span>`);
      const W = o.chartW || 460;
      const H = o.chartH || 190;
      const pts = v.series.length > 1 ? v.series : [v.prevClose, v.price];
      const mn = Math.min(...pts, v.prevClose) * 0.998;
      const mx = Math.max(...pts, v.prevClose) * 1.002;
      const X = (k) => (k / (pts.length - 1)) * W;
      const Y = (p) => H - ((p - mn) / (mx - mn || 1)) * H;
      const dpath = pts.map((p, k) => `${k ? "L" : "M"}${X(k).toFixed(1)},${Y(p).toFixed(1)}`).join("");
      const gid = "g" + hash(s.id + W);
      const svgWrap = h("div", "chartwrap", ch);
      svgWrap.style.height = H + 26 + "px";
      svgWrap.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="overflow:visible">
        <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${up ? "#1f9d57" : "#d02b31"}" stop-opacity=".25"/><stop offset="1" stop-color="${up ? "#1f9d57" : "#d02b31"}" stop-opacity="0"/></linearGradient></defs>
        <line x1="0" x2="${W}" y1="${Y(v.prevClose)}" y2="${Y(v.prevClose)}" class="prevline"/>
        <path class="area" d="${dpath}L${W},${H}L0,${H}Z" fill="url(#${gid})"/>
        <path class="line" d="${dpath}" fill="none" stroke="${col}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
        <circle class="end" cx="${X(pts.length - 1)}" cy="${Y(pts[pts.length - 1])}" r="6" fill="${col}"/>
        <circle class="endp" cx="${X(pts.length - 1)}" cy="${Y(pts[pts.length - 1])}" r="6" fill="none" stroke="${col}" stroke-width="2"/>
      </svg><div class="chartnote">${tr("Prev close")} ${fmtMoney(v.prevClose, v.currency)}</div>`;
      items.chart = { el: ch, line: $(".line", svgWrap), area: $(".area", svgWrap), end: $(".end", svgWrap), endp: $(".endp", svgWrap), pr: $(".pr", big), pc: $(".pc", pill), v };
      if (v.indices && v.indices.length) {
        const cp = panel(vis, "compare");
        h("h6", "", cp, tr("Today vs the market"));
        const rows = [{ name: v.symbol, changePct: v.changePct }, ...v.indices];
        const mxA = Math.max(...rows.map((r) => Math.abs(r.changePct)), 0.5);
        const crow = rows.map((r) => {
          const e = h("div", "cmp", cp);
          h("span", "", e, esc(r.name));
          const tr = h("div", "track", e);
          h("div", "mid", tr);
          const f = h("div", "fill " + (r.changePct >= 0 ? "pos" : "neg"), tr);
          f.style.width = `${(Math.abs(r.changePct) / mxA) * 50}%`;
          h("span", "v " + (r.changePct >= 0 ? "pos" : "neg"), e, fmtPct(r.changePct));
          return { e, f };
        });
        items.compare = { el: cp, crow };
      }
      const rg = panel(vis, "range");
      const has52 = v.low52 && v.high52;
      const lo = has52 ? v.low52 : v.dayLow;
      const hi = has52 ? v.high52 : v.dayHigh;
      h("h6", "", rg, tr(has52 ? "52-week range" : "Today's range"));
      const rr = h("div", "range", rg);
      h("div", "tr", rr);
      const mk = h("div", "mk", rr);
      mk.dataset.left = `${clamp(((v.price - lo) / (hi - lo || 1)) * 100, 1, 99)}%`;
      mk.style.left = mk.dataset.left;
      h("div", "lo", rr, fmtMoney(lo, v.currency));
      h("div", "hi", rr, fmtMoney(hi, v.currency));
      items.range = { el: rg, mk };
      if (v.volume && v.avgVolume) {
        const st = panel(vis, "volume");
        h("div", "stats", st, `<div class="stat"><span>${tr("Volume")}</span><b>${(v.volume / 1e6).toFixed(0)}M</b></div><div class="stat"><span>${tr("30-day avg")}</span><b>${(v.avgVolume / 1e6).toFixed(0)}M</b></div>`);
        items.volume = { el: st };
      }
      if (v.quarters && v.quarters.length >= 4) {
        const qp = panel(vis, "income");
        h("h6", "", qp, tr("Quarterly revenue"));
        const mxq = Math.max(...v.quarters.map((q) => q.revenue || 0));
        const row = h("div", "qbars", qp);
        const qb = v.quarters.map((q) => {
          const b = h("div", "qb", row);
          b.style.height = `${((q.revenue || 0) / mxq) * 100}%`;
          return b;
        });
        items.income = { el: qp, qb };
      }
    } else if (s.kind === "drivers") {
      v.drivers.forEach((dv, k) => {
        const c = panel(vis, `driver-${k}`, "drv");
        const th = IMG[`driver-${k}`] && o.driverThumbs !== false ? image(`driver-${k}`, c, "drv-img", { credit: false }) : null;
        const body = h("div", "drv-body", c);
        const top = h("div", "top", body);
        h("span", "cat", top, `${esc(dv.category)}`);
        const tone = dv.tone === "pressure" ? ["down", "down", "Pressure"] : dv.tone === "support" ? ["up", "up", "Support"] : ["flat", "flat", "Unclear"];
        const tp = h("span", `pill tone ${tone[0]}`, top, `${icon(tone[1])}${tr(tone[2])}`);
        h("b", "", body, esc(dv.title));
        h("span", "m", body, `${esc(dv.ago)} · ${dv.outlets} ${tr(dv.outlets === 1 ? "outlet" : "outlets")}`);
        if (th) c.classList.add("has-img");
        items[`driver-${k}`] = { el: c, tone: tp, img: th };
      });
      const g = panel(vis, "meter", "gauge");
      const gid = "gg" + hash(s.id);
      g.insertAdjacentHTML(
        "beforeend",
        `<svg viewBox="0 0 240 130"><defs><linearGradient id="${gid}" x1="0" x2="1"><stop offset="0" stop-color="#d02b31"/><stop offset=".5" stop-color="#bdb9b3"/><stop offset="1" stop-color="#1f9d57"/></linearGradient></defs>
        <path d="M20 120 A100 100 0 0 1 220 120" fill="none" stroke="url(#${gid})" stroke-width="16" stroke-linecap="round"/>
        <g class="needle" style="transform-origin:120px 120px"><path d="M120 120 L120 34" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></g>
        <circle cx="120" cy="120" r="11" fill="currentColor"/></svg><div class="gl">${tr("Today's news leans")} <span class="${v.lean}">${esc(tr(v.lean))}</span></div>`
      );
      items.meter = { el: g, needle: $(".needle", g), net: v.net };
    } else if (s.kind === "profile") {
      const pslot = o.profileSlot !== undefined ? o.profileSlot : ["portrait", "topic", "logo"].find((k) => IMG[k]);
      if (pslot && IMG[pslot]) {
        const pp = panel(vis, "photo", "panel pphoto");
        items.photo = { el: pp, img: image(pslot, pp, "pp-img") };
      }
      const fp = h("div", "panel facts", vis);
      if (v.description) h("div", "pdesc", fp, esc(v.description));
      (v.facts || []).forEach((f, k) => {
        const r = panel(fp, `fact-${k}`, "fact");
        h("span", "fl", r, esc(tr(f.label)));
        h("b", "fv", r, esc(f.value));
        items[`fact-${k}`] = { el: r };
      });
    } else if (s.kind === "people") {
      const grid = h("div", "people", vis);
      (v.people || []).forEach((pp, k) => {
        const c = panel(grid, `person-${k}`, "person");
        const ph = pp.slot && IMG[pp.slot] ? image(pp.slot, c, "person-img", { credit: false }) : null;
        if (!ph) h("div", "person-ini", c, esc(initials(pp.name)));
        const tx = h("div", "person-tx", c);
        h("b", "", tx, esc(pp.name));
        h("span", "", tx, esc(pp.role));
        items[`person-${k}`] = { el: c, img: ph };
      });
    } else if (s.kind === "numbers") {
      const grid = h("div", "stat-grid", vis);
      (v.stats || []).forEach((st, k) => {
        const c = panel(grid, `stat-${k}`, `stat-tile ${st.tone || "flat"}`);
        const big = h("div", "big", c, esc(st.big));
        h("div", "small", c, esc(tr(st.small)));
        items[`stat-${k}`] = { el: c, big, text: st.big };
      });
    } else if (s.kind === "gallery") {
      (v.items || []).forEach((it, k) => {
        const c = panel(vis, `pic-${k}`, "pic");
        const im = it.slot && IMG[it.slot] && o.picImages !== false ? image(it.slot, c, "pic-img", { credit: false }) : null;
        if (im) c.classList.add("has-img");
        const body = h("div", "pic-body", c);
        h("b", "", body, esc(it.title));
        h("span", "", body, `${esc(it.ago)}`);
        items[`pic-${k}`] = { el: c, img: im };
      });
    } else if (s.kind === "twist") {
      const tp = panel(vis, "twist", `panel twist-card ${v.tone || "flat"}`);
      h("div", "tw-kicker", tp, esc(tr(v.kicker || "Plot twist")));
      const big = h("div", "tw-big", tp, esc(v.big));
      h("div", "tw-small", tp, esc(v.small));
      const tslot = v.slot && IMG[v.slot] ? v.slot : null;
      const im = tslot ? image(tslot, tp, "tw-img", { credit: false }) : null;
      items.twist = { el: tp, big, text: v.big, img: im };
    } else if (s.kind === "watch") {
      v.items.forEach((it, k) => {
        const c = panel(vis, `watch-${k}`, "witem");
        h("div", "n", c, String(k + 1));
        h("div", "ck", c, `<svg viewBox="0 0 24 24" width="26" height="26"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
        h("b", "", c, esc(it.title));
        h("span", "", c, esc(it.body));
        items[`watch-${k}`] = { el: c, ck: $(".ck", c) };
      });
    }
    return items;
  }

  function reveal(s, key, it, t) {
    if (!it || it._revealed) return;
    it._revealed = true;
    if (key === "coverage") {
      hook((tt) => (it.cv.textContent = Math.round(easeOut(prog(tt, t, t + 1.2)) * it.n)));
      anim(it.avEls, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], t, 0.4, { stagger: 0.08, ease: "spring" });
      anim(it.pts, [{ opacity: 0, scale: 0 }, { opacity: 1, scale: 1 }], t + 0.2, 0.35, { stagger: Math.min(0.12, 1.4 / Math.max(1, it.pts.length)), ease: "spring" });
    } else if (key === "lead") {
      if (it.img) kenBurns(it.img, t - 2, 30, { from: 1.18, to: 1.04 });
      anim(it.rels, [{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], t + 0.3, 0.4, { stagger: 0.15 });
    } else if (key === "why") {
      const ic = it.el.querySelector(".caticon");
      anim(ic, [{ rotate: "-12deg", scale: 0.7 }, { rotate: "0deg", scale: 1 }], t, 0.6, { ease: "spring" });
    } else if (key === "bars" || key === "bar-0") {
      it.rows.forEach((r, k) => {
        anim(r.f, [{ scale: "0 1" }, { scale: "1 1" }], t + k * 0.15, 0.8);
        hook((tt) => (r.nn.textContent = Math.round(easeOut(prog(tt, t + k * 0.15, t + k * 0.15 + 0.8)) * r.count)));
      });
      it._revealed = true;
    } else if (key === "search") {
      const q = it.q;
      hook((tt) => (it.sq.textContent = q.slice(0, Math.floor(clamp((tt - t) / 0.07, 0, q.length)))));
      for (let k = 0; k < q.length; k++) cue(t + k * 0.07, "key", 0.5);
      const t2 = t + q.length * 0.07 + 0.2;
      anim(it.sugg, [{ opacity: 0.28, translate: "0 0" }, { opacity: 1, translate: "0 0" }], t2, 0.3, { stagger: 0.1 });
      it.sugg.slice(0, 2).forEach((sg, k) => {
        const sel = sg.querySelector(".sel");
        anim(sel, [{ opacity: 0 }, { opacity: 1 }], t2 + 0.6 + k * 1.4, 0.25);
        anim(sel, [{ opacity: 1 }, { opacity: 0 }], t2 + 0.6 + (k + 1) * 1.4, 0.25, { fill: "forwards" });
      });
    } else if (key === "chart") {
      const L = it.line.getTotalLength();
      it.line.style.strokeDasharray = L;
      anim(it.line, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], t, 1.8, { ease: "inOut" });
      anim(it.area, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], t, 1.8, { ease: "inOut" });
      [it.end, it.endp].forEach((c) => ((c.style.transformBox = "fill-box"), (c.style.transformOrigin = "center")));
      anim(it.end, [{ opacity: 0, scale: 0 }, { opacity: 1, scale: 1 }], t + 1.7, 0.3, { ease: "spring" });
      anim(it.endp, [{ opacity: 0 }], 0, 0.01, { fill: "forwards" });
      loop(it.endp, [{ scale: 1, opacity: 0.8 }, { scale: 3.2, opacity: 0 }], t + 1.9, 1.4, { ease: "out", fill: "forwards" });
      const vv = it.v;
      hook((tt) => {
        const q = easeInOut(prog(tt, t, t + 1.8));
        it.pr.textContent = fmtMoney(lerp(vv.prevClose, vv.price, q), vv.currency);
        it.pc.textContent = (vv.changePct >= 0 ? "+" : "−") + Math.abs(lerp(0, vv.changePct, q)).toFixed(2) + "%";
      });
      cue(t + 0.1, "rise", 0.6);
    } else if (key === "compare") {
      it.crow.forEach((r, k) => anim(r.f, [{ scale: "0 1" }, { scale: "1 1" }], t + k * 0.18, 0.7));
    } else if (key === "range") {
      anim(it.mk, [{ left: "50%", opacity: 0 }, { opacity: 1, offset: 0.2 }, { left: it.mk.dataset.left, opacity: 1 }], t, 1.1, { ease: "springSoft" });
    } else if (key === "income") {
      anim(it.qb, [{ scale: "1 0" }, { scale: "1 1" }], t, 0.6, { stagger: 0.1 });
    } else if (key.startsWith("driver-")) {
      if (it.img) kenBurns(it.img, t - 1, 12, { from: 1.15, to: 1.02 });
      anim(it.tone, [{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1 }], t + 0.6, 0.4, { ease: "spring" });
      cue(t + 0.6, "tick", 0.5);
    } else if (key === "meter") {
      const ang = clamp(it.net / 3, -1, 1) * 70;
      anim(it.needle, [{ rotate: "0deg" }, { rotate: `${ang}deg` }], t, 1.3, { ease: "springSoft" });
    } else if (key.startsWith("watch-")) {
      anim(it.ck, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], t + 0.5, 0.4, { ease: "spring" });
      cue(t + 0.5, "tick", 0.6);
    } else if (key === "twist") {
      anim(it.el, [{ opacity: 0, scale: 1.4, rotate: "-4deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], t - 0.05, 0.45, { ease: "spring" });
      if (/\d/.test(it.text)) countUp(it.big, it.text, t, 0.9);
      if (it.img) kenBurns(it.img, t, 8);
      cue(t, "boom", 0.8);
    } else if (key === "photo") {
      if (it.img) kenBurns(it.img, t - 1, 20);
    } else if (key.startsWith("fact-")) {
      anim(it.el, [{ opacity: 0.35, translate: "-14px 0" }, { opacity: 1, translate: "0 0" }], t - 0.1, 0.45, { ease: "spring" });
      cue(t, "tick", 0.4);
    } else if (key.startsWith("person-")) {
      anim(it.el, [{ opacity: 0.3, scale: 0.92 }, { opacity: 1, scale: 1 }], t - 0.1, 0.5, { ease: "spring" });
      if (it.img) kenBurns(it.img, t - 0.5, 8);
      cue(t, "pop", 0.4);
    } else if (key.startsWith("stat-")) {
      anim(it.el, [{ opacity: 0.3, scale: 0.85 }, { opacity: 1, scale: 1 }], t - 0.1, 0.5, { ease: "spring" });
      countUp(it.big, it.text, t, 1.0);
      cue(t, "rise", 0.4);
    } else if (key.startsWith("pic-")) {
      if (it.img) kenBurns(it.img, t - 0.5, 10);
      anim(it.el, [{ opacity: 0.35, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], t - 0.1, 0.45);
      cue(t, "whoosh", 0.3);
    }
  }

  /** Section reading view text: label, title and paragraphs as narration tokens. */
  function sectionText(container, s, o = {}) {
    const tLine = LINES[s.title.id];
    const title = h("div", o.titleCls || "d-title", container);
    const titleSpans = tokens(title, tLine);
    const tMark = h("div", "mark", title);
    const body = h("div", o.bodyCls || "d-body", container);
    const paras = s.lines.map((l) => {
      const p = h("p", "", body);
      const line = LINES[l.id];
      const spans = tokens(p, line);
      const mk = h("div", "mark", p);
      return { p, line, spans, mk, cue: l.cue };
    });
    return { title, titleSpans, tMark, tLine, body, paras };
  }
  function measureText(tx) {
    tx.titleBoxes = wordBoxes(tx.titleSpans);
    tx.paras.forEach((p) => (p.boxes = wordBoxes(p.spans)));
  }
  function fitBody(tx, maxBottom, minSize = 20) {
    let fs = parseFloat(getComputedStyle(tx.body).fontSize);
    while (tx.body.offsetTop + tx.body.offsetHeight > maxBottom && fs > minSize) {
      fs -= 1;
      tx.body.style.fontSize = fs + "px";
    }
  }
  function karaokeText(tx, color) {
    karaoke(tx.titleSpans, tx.titleBoxes, tx.tMark, tx.tLine, { color, dim: "var(--dim-title)" });
    tx.paras.forEach((p) => karaoke(p.spans, p.boxes, p.mk, p.line, { color }));
  }

  /** Point at each cued panel while its line is spoken, reveal its data, and highlight it. */
  function playCues(s, tx, items, cur, endT, o = {}) {
    let lastKey = null;
    tx.paras.forEach((p, k) => {
      const key = p.cue;
      const it = key && items[key];
      const ls = p.line.start;
      if (it && key !== lastKey) {
        const r = it.rect;
        if (cur && r) cur.to(ls - 0.45, 0.7, r.x + r.w * (o.fx ?? 0.82), r.y + Math.min(r.h * 0.5, 70));
        let endT2 = tx.paras[k + 1] ? tx.paras[k + 1].line.start : endT;
        for (let j = k + 1; j < tx.paras.length && tx.paras[j].cue === key; j++) endT2 = tx.paras[j + 1] ? tx.paras[j + 1].line.start : endT;
        const focus = it.el.querySelector(":scope > .focus");
        if (focus) {
          anim(focus, [{ opacity: 0 }, { opacity: 1 }], ls - 0.15, 0.3);
          anim(focus, [{ opacity: 1 }, { opacity: 0 }], endT2 - 0.2, 0.3, { fill: "forwards" });
        }
        if (o.lift !== false) {
          anim(it.el, [{ scale: 1 }, { scale: 1.015 }], ls - 0.15, 0.4);
          anim(it.el, [{ scale: 1.015 }, { scale: 1 }], endT2 - 0.2, 0.4, { fill: "forwards" });
        }
        if (o.onCue) o.onCue(key, it, ls, endT2);
        reveal(s, key, it, ls);
      }
      lastKey = key;
    });
    Object.entries(items).forEach(([key, it]) => {
      if (!tx.paras.some((p) => p.cue === key)) reveal(s, key, it, o.fallbackT ?? tx.tLine.start);
    });
  }

  /* ================= ticker marquee ================= */
  function tickerItems(parent) {
    const out = [];
    (B.ticker || []).forEach((t) => {
      const e = h("span", "tk-item", parent, `<b>${esc(t.label)}</b>${t.value ? ` ${esc(t.value)}` : ""}${t.change != null ? ` <em class="${t.change >= 0 ? "pos" : "neg"}">${t.change >= 0 ? "▲" : "▼"} ${Math.abs(t.change).toFixed(2)}%</em>` : ""}`);
      out.push(e);
    });
    (B.topics || []).forEach((t) => out.push(h("span", "tk-topic", parent, `#${esc(String(t).replace(/\s+/g, ""))}`)));
    return out;
  }
  /** Infinite marquee: content duplicated, shifted at a constant speed. */
  function marquee(track, speed = 60) {
    const w = track.scrollWidth;
    track.innerHTML += track.innerHTML;
    loop(track, [{ translate: "0 0" }, { translate: `${-w}px 0` }], 0, w / speed, { ease: "linear" });
  }

  /* ================= cold open ================= */
  function coldOpen(stage, o = {}) {
    const blk = T("hook");
    if (!blk || !blk.lines.length) return;
    const t0 = blk.start;
    const t1 = blk.end;
    const el = h("div", "hook", stage);
    const bgImg = image(anySlot("story"), el, "hk-img");
    if (bgImg) kenBurns(bgImg, t0, t1 - t0 + 0.6, { from: 1.25, to: 1.05, dx: 2, dy: 1 });
    h("div", "hk-shade", el);
    const grid = h("div", "hk-grid", el);
    loop(grid, [{ translate: "0 0" }, { translate: "-40px -40px" }], 0, 6, { ease: "linear" });
    const tag = h("div", "hk-tag", el, `<i></i>${esc(B.dateShort)} · ${esc(B.topic)}`);
    const brand = h("div", "hk-brand", el, esc(B.channel));
    const center = h("div", "hk-center", el);
    const sub = h("div", "hk-sub", el);
    const lines = blk.lines;
    const facts = B.facts || [];

    anim(el, [{ opacity: 0 }, { opacity: 1 }], t0, 0.25, { ease: "linear" });
    anim([tag, brand], [{ opacity: 0, translate: "0 -14px" }, { opacity: 1, translate: "0 0" }], t0 + 0.15, 0.4, { stagger: 0.1 });
    cue(t0 + 0.05, "boom", 0.9);

    // 1: headline slams in word by word, exactly as it is spoken
    const l1 = lines[0];
    const head = h("div", "hk-head", center);
    const hs = tokens(head, l1, "hk-w");
    hs.forEach((sp, i) => {
      const tk = l1.tokens[i];
      anim(sp, [{ opacity: 0, scale: 1.5, filter: "blur(10px)", translate: "0 24px" }, { opacity: 1, scale: 1, filter: "blur(0px)", translate: "0 0" }], tk.s - 0.04, 0.22, { ease: "out" });
    });
    const l2 = lines[1];
    const out1 = l2 ? l2.start - 0.25 : l1.end + 0.4;
    anim(head, [{ opacity: 1, scale: 1, filter: "blur(0px)" }, { opacity: 0, scale: 0.86, filter: "blur(12px)" }], out1, 0.3, { ease: "in", fill: "forwards" });

    // 2: the number
    if (l2 && facts[1]) {
      const f = facts[1];
      const box = h("div", "hk-fact " + f.tone, center);
      const big = h("div", "hk-big", box, esc(f.big));
      const small = h("div", "hk-small", box, esc(f.small));
      const mkt = B.sections.find((s) => s.kind === "market");
      if (mkt && mkt.visual.series.length > 2) {
        const pts = mkt.visual.series;
        const mn = Math.min(...pts);
        const mx = Math.max(...pts);
        const d = pts.map((p, k) => `${k ? "L" : "M"}${((k / (pts.length - 1)) * 1920).toFixed(1)},${(820 - ((p - mn) / (mx - mn || 1)) * 420).toFixed(1)}`).join("");
        const sv = h("div", "hk-spark", el);
        sv.innerHTML = `<svg width="1920" height="1080" viewBox="0 0 1920 1080"><path d="${d}" fill="none" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
        const p = $("path", sv);
        const L = p.getTotalLength();
        p.style.strokeDasharray = L;
        anim(p, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], l2.start - 0.1, 1.3, { ease: "inOut" });
        anim(sv, [{ opacity: 0.9 }, { opacity: 0 }], (lines[2] ? lines[2].start : l2.end) - 0.1, 0.4, { fill: "forwards" });
        sv.classList.add(f.tone);
      }
      anim(box, [{ opacity: 0, scale: 2.2, filter: "blur(16px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], l2.start - 0.12, 0.35, { ease: "out" });
      anim(el, [{ translate: "0 0" }, { translate: "14px -8px" }, { translate: "-10px 6px" }, { translate: "0 0" }], l2.start + 0.18, 0.26, { ease: "linear" });
      cue(l2.start - 0.1, "boom", 1);
      anim(small, [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], l2.start + 0.3, 0.35);
      // (the picture is no longer darkened under the number: the number sits on its own panel beside it)
      caption(sub, l2, l2.start - 0.15, lines[2] ? lines[2].start - 0.25 : null, "hk-ln");
      const l3s = lines[2] ? lines[2].start - 0.25 : t1;
      anim(box, [{ opacity: 1, scale: 1, translate: "0 0" }, { opacity: 0, scale: 0.6, translate: "0 -260px" }], l3s, 0.35, { ease: "in", fill: "forwards" });
      void big;
    }

    // 3: the outlets swarm in, then the promise
    const l3 = lines[2];
    if (l3) {
      const ring = h("div", "hk-ring", center);
      const story = B.sections.find((s) => s.kind === "story");
      const srcs = [...new Set([...(story ? [story.visual.lead.source, ...story.visual.related.map((r) => r.source)] : []), ...B.sources])].filter(Boolean).slice(0, 12);
      const n = srcs.length;
      srcs.forEach((src, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        const m = mono(src, ring, "mono hk-mono");
        m.style.left = `${Math.cos(a) * 470}px`;
        m.style.top = `${Math.sin(a) * 300}px`;
        const tt = l3.start + 0.05 + i * Math.min(0.09, (l3.end - l3.start) / (n * 3));
        anim(m, [{ opacity: 0, scale: 0 }, { opacity: 1, scale: 1 }], tt, 0.35, { ease: "spring" });
        if (i % 2 === 0) cue(tt, "blip", 0.5);
      });
      loop(ring, [{ rotate: "0deg" }, { rotate: "8deg" }, { rotate: "0deg" }], l3.start, 4);
      const cnt = h("div", "hk-count", center);
      hook((tt) => (cnt.textContent = Math.round(easeOut(prog(tt, l3.start, l3.start + 1.0)) * (facts[2] ? Number(facts[2].big) || 0 : 0))));
      const lab = h("div", "hk-countlab", center, tr("outlets, one story"));
      anim([cnt, lab], [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], l3.start - 0.1, 0.35, { ease: "spring", stagger: 0.12 });
      cue(l3.start - 0.05, "boom", 0.8);
      // the second sentence ("Here's what's really going on.") lands big
      const idx = l3.tokens.findIndex((tk, i) => i > 0 && /[.!?।]$/.test(l3.tokens[i - 1].w));
      if (idx > 0) {
        const t2 = l3.tokens[idx].s;
        anim([cnt, lab], [{ opacity: 1 }, { opacity: 0, scale: 0.8 }], t2 - 0.15, 0.25, { fill: "forwards" });
        anim(ring, [{ scale: 1, opacity: 1 }, { scale: 1.6, opacity: 0.25 }], t2 - 0.15, 0.6, { fill: "forwards" });
        const pr = h("div", "hk-promise", center);
        l3.tokens.slice(idx).forEach((tk) => {
          const sp = h("span", "hk-w", pr, esc(tk.w));
          pr.appendChild(document.createTextNode(" "));
          anim(sp, [{ opacity: 0, translate: "0 40px", filter: "blur(8px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], tk.s - 0.05, 0.25);
        });
      }
      caption(sub, l3, l3.start - 0.15, null, "hk-ln");
      anim(sub, [{ opacity: 1 }, { opacity: 0 }], l3.end, 0.3, { fill: "forwards" });
    }
    // exit: flash + zoom blur into the show
    const flash = h("div", "hk-flash", stage);
    cue(t1 - 0.9, "riser", 0.8);
    anim(el, [{ scale: 1, filter: "blur(0px)", opacity: 1 }, { scale: 1.35, filter: "blur(18px)", opacity: 0 }], t1 - 0.35, 0.45, { ease: "in", fill: "forwards" });
    anim(flash, [{ opacity: 0 }, { opacity: 0.85 }, { opacity: 0 }], t1 - 0.3, 0.6, { ease: "out", fill: "forwards" });
    cue(t1 - 0.32, "whoosh", 1);
    set(el, { visibility: "hidden" }, t1 + 0.2);
    void o;
  }

  /* ================= fitting ================= */
  /**
   * Largest font-size (between min and max px) at which el's content fits inside maxW × maxH.
   * Call after fonts are ready and before scheduling animations.
   */
  function fit(el, o = {}) {
    const maxH = o.maxH ?? el.clientHeight;
    const maxW = o.maxW ?? el.clientWidth;
    // never below the format's font floor (42 px in 9:16, 36 px in 16:9), whatever the caller asked: the text then
    // wraps or the caller's box grows; o.scale = the element's own scale (a scaled-down wrapper) so the rendered
    // size, not the CSS size, meets the floor
    const floor = o.floor === false ? 0 : FONT_FLOOR / (o.scale || 1);
    let lo = Math.max(o.min ?? 12, floor);
    let hi = Math.max(o.max ?? parseFloat(getComputedStyle(el).fontSize), lo);
    const ok = () => el.scrollHeight <= maxH + 1 && el.scrollWidth <= maxW + 1;
    el.style.fontSize = hi + "px";
    if (ok()) return hi;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      el.style.fontSize = mid + "px";
      if (ok()) lo = mid;
      else hi = mid;
    }
    el.style.fontSize = lo.toFixed(1) + "px";
    // the search can land a hair too big when line wrapping jumps; step down until it truly fits
    while (!ok() && lo > Math.max(o.min ?? 12, floor)) {
      lo -= 0.5;
      el.style.fontSize = lo.toFixed(1) + "px";
    }
    return lo;
  }
  /**
   * Size a section's reading text to its space: title gets the biggest size that fits titleMaxH,
   * the body sits below it and grows/shrinks to fill down to `bottom` (container coordinates).
   */
  function fitSection(tx, o = {}) {
    fit(tx.title, { min: o.titleMin ?? 34, max: o.titleMax ?? 64, maxH: o.titleMaxH ?? 230 });
    tx.body.style.top = tx.title.offsetTop + tx.title.offsetHeight + (o.gap ?? 30) + "px";
    const avail = (o.bottom ?? 900) - tx.body.offsetTop;
    fit(tx.body, { min: o.bodyMin ?? 19, max: o.bodyMax ?? 36, maxH: avail });
    measureText(tx);
  }
  /** Clamp text to n lines with an ellipsis (for cards and list rows). */
  function clampLines(el, n) {
    el.style.display = "-webkit-box";
    el.style.webkitBoxOrient = "vertical";
    el.style.webkitLineClamp = String(n);
    el.style.overflow = "hidden";
  }
  /** Shrink a whole block (CSS zoom) until its content height fits maxH. */
  function fitBox(el, maxH, minZoom = 0.62) {
    el.style.zoom = 1;
    const hgt = el.scrollHeight;
    if (hgt <= maxH) return 1;
    const z = Math.max(minZoom, maxH / hgt);
    el.style.zoom = z.toFixed(3);
    return z;
  }

  /* ================= layout QA (used by the render check) ================= */
  function visibleOpacity(el) {
    let o = 1;
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.visibility === "hidden" || cs.display === "none") return 0;
      o *= parseFloat(cs.opacity);
      if (o < 0.05) return 0;
    }
    return o;
  }
  const SEE_THROUGH = ".scan, .vign, .grid-bg, .dots, .paper, #bg, #glow, .hk-grid, .focus, .mark, .ripple, .wash, .glow-layer, .see-through, .stinger, .stinger *";
  function isSolid(e) {
    if (e.matches && e.matches(SEE_THROUGH)) return false;
    if (visibleOpacity(e) < 0.3) return false;
    if (/^(IMG|CANVAS|VIDEO)$/.test(e.tagName)) return true;
    const cs = getComputedStyle(e);
    if (cs.backgroundImage && cs.backgroundImage !== "none") return true;
    const m = cs.backgroundColor.match(/rgba?\(([^)]+)\)/);
    if (!m) return false;
    const parts = m[1].split(",").map((x) => parseFloat(x));
    return (parts.length < 4 ? 1 : parts[3]) > 0.5;
  }
  function inFlow(e) {
    const cs = getComputedStyle(e);
    return (cs.position === "static" || cs.position === "relative") && !/^-/.test(cs.marginTop) && !/^-/.test(cs.marginBottom) && !/^-/.test(cs.marginLeft) && !/^-/.test(cs.marginRight);
  }
  function textBlocks() {
    const out = [];
    const all = document.querySelectorAll("#stage *");
    for (const el of all) {
      if (el.closest(".hk-img, .img, svg, .mascot, .cursor, .ripple, .ticktrack, .trk, .tkr, .wall, .mono, .avs, .qa-skip")) continue;
      const cs = getComputedStyle(el);
      if (cs.display.startsWith("inline")) continue;
      let own = "";
      let blockChild = false;
      let inlineOp = 0;
      let inlineCount = 0;
      for (const c of el.childNodes) {
        if (c.nodeType === 3) {
          if (c.textContent.trim()) ((own += c.textContent), (inlineOp = Math.max(inlineOp, 1)), inlineCount++);
        } else if (c.nodeType === 1) {
          const d = getComputedStyle(c).display;
          if (d.startsWith("inline")) {
            if (c.textContent.trim()) {
              own += c.textContent;
              inlineCount++;
              const co = parseFloat(getComputedStyle(c).opacity);
              inlineOp = Math.max(inlineOp, co);
            }
          } else if (c.textContent.trim()) blockChild = true;
        }
      }
      if (!own.trim() || blockChild) continue;
      const op = visibleOpacity(el) * (inlineCount ? inlineOp : 1);
      if (op < 0.35) continue;
      // tight box around the glyphs (not the padded element), so rotated or padded boxes don't false-alarm
      const range = document.createRange();
      range.selectNodeContents(el);
      const rr = range.getBoundingClientRect();
      // clip to ancestors that hide overflow (text cut off on purpose is not an overlap)
      let L = rr.left, Tp = rr.top, R = rr.right, Bt = rr.bottom;
      for (let a = el; a && a.id !== "stage"; a = a.parentElement) {
        const ov = getComputedStyle(a);
        if (/(hidden|clip)/.test(ov.overflowX + ov.overflowY)) {
          const ar = a.getBoundingClientRect();
          L = Math.max(L, ar.left); Tp = Math.max(Tp, ar.top); R = Math.min(R, ar.right); Bt = Math.min(Bt, ar.bottom);
        }
      }
      const r = { left: L, top: Tp, right: R, bottom: Bt, width: R - L, height: Bt - Tp };
      if (r.width < 4 || r.height < 4) continue;
      out.push({ el, r, text: own.trim().slice(0, 60) });
    }
    // drop blocks hidden under an opaque layer: the topmost element at a few points must belong to the block
    const style = document.createElement("style");
    style.textContent = "#stage * { pointer-events: auto !important; } .cursor, .ripple, .cursor * { pointer-events: none !important; }";
    document.head.appendChild(style);
    const seen = out.filter((b) => {
      const pts = [
        [b.r.left + b.r.width * 0.25, b.r.top + b.r.height * 0.5],
        [b.r.left + b.r.width * 0.5, b.r.top + b.r.height * 0.5],
        [b.r.left + b.r.width * 0.75, b.r.top + b.r.height * 0.5],
      ];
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
    style.remove();
    return seen;
  }
  function describe(el) {
    let d = el.tagName.toLowerCase();
    if (el.className && typeof el.className === "string") d += "." + el.className.trim().split(/\s+/).join(".");
    const p = el.parentElement;
    if (p && p.className && typeof p.className === "string") d = p.className.trim().split(/\s+/)[0] + " > " + d;
    return d;
  }
  /** Report text that overlaps other text, spills out of the frame, or is cut off by its box. */
  function qa() {
    const issues = [];
    const blocks = textBlocks();
    for (const b of blocks) {
      const r = b.r;
      const cut = r.left < -2 || r.top < -2 || r.right > W + 2 || r.bottom > H + 2;
      const fullyOut = r.right < 0 || r.bottom < 0 || r.left > W || r.top > H;
      if (cut && !fullyOut) issues.push({ type: "offscreen", el: describe(b.el), text: b.text, rect: [r.left, r.top, r.right, r.bottom].map(Math.round) });
      const el = b.el;
      if (el.scrollHeight > el.clientHeight + 3 && ["hidden", "clip"].includes(getComputedStyle(el).overflowY) && !el.style.webkitLineClamp)
        issues.push({ type: "clipped", el: describe(el), text: b.text, need: el.scrollHeight, have: el.clientHeight });
      // 9:16: a one-line label cut off at its side ("SRI LANK", "LIVE · MO…") is clipped text too, ellipsis or not
      else if (VERTICAL && el.scrollWidth > el.clientWidth + 3 && ["hidden", "clip"].includes(getComputedStyle(el).overflowX))
        issues.push({ type: "clipped", el: describe(el), text: b.text, need: el.scrollWidth, have: el.clientWidth });
    }
    // text spilling out of the box it sits in (a typed prompt running under the button, a title past its card)
    for (const b of blocks) {
      let box = null;
      for (let a = b.el.parentElement, k = 0; a && a.id !== "stage" && k < 4; a = a.parentElement, k++) {
        const cs = getComputedStyle(a);
        const bgA = (cs.backgroundColor.match(/rgba?\(([^)]+)\)/) || [, "0,0,0,0"])[1].split(",").map(parseFloat);
        const hasBg = (bgA.length < 4 ? 1 : bgA[3]) > 0.15 || (cs.backgroundImage !== "none" && !cs.backgroundImage.startsWith("url"));
        const hasBorder = parseFloat(cs.borderTopWidth) >= 1 && cs.borderTopStyle !== "none" && parseFloat(cs.borderLeftWidth) >= 1;
        if (hasBg || hasBorder) {
          box = a;
          break;
        }
      }
      if (!box || box.matches(".qa-skip, .see-through") || visibleOpacity(box) < 0.3) continue;
      const br = box.getBoundingClientRect();
      if (br.width > W * 0.88 || br.height > H * 0.88) continue;
      const r = b.r;
      const over = Math.max(br.left - r.left, r.right - br.right, br.top - r.top, r.bottom - br.bottom);
      if (over > 6 && r.width < br.width * 3) issues.push({ type: "spill", el: describe(b.el), box: describe(box), text: b.text, by: Math.round(over) });
    }
    for (let i = 0; i < blocks.length; i++) {
      for (let j = i + 1; j < blocks.length; j++) {
        const a = blocks[i];
        const c = blocks[j];
        if (a.el.contains(c.el) || c.el.contains(a.el)) continue;
        // flow siblings (same parent, not positioned, no negative margins) were laid out by the browser and cannot
        // collide; their boxes only appear to when an ancestor is rotated
        if (a.el.parentElement === c.el.parentElement && inFlow(a.el) && inFlow(c.el)) continue;
        const x = Math.min(a.r.right, c.r.right) - Math.max(a.r.left, c.r.left);
        const y = Math.min(a.r.bottom, c.r.bottom) - Math.max(a.r.top, c.r.top);
        if (x <= 2 || y <= 2) continue;
        const small = Math.min(a.r.width * a.r.height, c.r.width * c.r.height);
        if ((x * y) / small < 0.12) continue;
        issues.push({ type: "overlap", el: describe(a.el), other: describe(c.el), text: a.text, otherText: c.text });
      }
    }
    // the host is the star: it must be on screen, big enough and never covered
    const style = document.createElement("style");
    style.textContent = "#stage * { pointer-events: auto !important; } .cursor, .ripple, .cursor * { pointer-events: none !important; }";
    document.head.appendChild(style);
    const hookEl = document.querySelector(".hook");
    const hookOn = hookEl && visibleOpacity(hookEl) > 0.5;
    for (const m of document.querySelectorAll(".mascot")) {
      if (hookOn || visibleOpacity(m) < 0.5) continue;
      if ([...m.querySelectorAll(".m-dot")].filter((d) => parseFloat(getComputedStyle(d).opacity) > 0.5).length < 20) continue;
      const r = m.getBoundingClientRect();
      if (r.right < 0 || r.bottom < 0 || r.left > W || r.top > H) continue;
      if (r.left < -4 || r.top < -4 || r.right > W + 4 || r.bottom > H + 4) issues.unshift({ type: "mascot-offscreen", rect: [r.left, r.top, r.right, r.bottom].map(Math.round) });
      if (r.width < 64) issues.unshift({ type: "mascot-small", size: Math.round(r.width) });
      let covered = 0;
      const pts = [[0.5, 0.5], [0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]];
      let by = "";
      for (const [fx, fy] of pts) {
        const x = r.left + r.width * fx;
        const y = r.top + r.height * fy;
        if (x < 0 || y < 0 || x > W || y > H) continue;
        for (const e of document.elementsFromPoint(x, y)) {
          if (m.contains(e)) break;
          const hasText = [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) && visibleOpacity(e) > 0.3;
          if (isSolid(e) || hasText) {
            covered++;
            by = describe(e);
            break;
          }
        }
      }
      if (covered >= 2) issues.unshift({ type: "mascot-covered", by, points: covered });
      // the host owns its spot: no text and no picture may sit under or on top of it
      const core = { left: r.left + r.width * 0.12, top: r.top + r.height * 0.12, right: r.right - r.width * 0.12, bottom: r.bottom - r.height * 0.12 };
      const hit = (q) => Math.min(core.right, q.right) - Math.max(core.left, q.left) > 4 && Math.min(core.bottom, q.bottom) - Math.max(core.top, q.top) > 4;
      const txt = blocks.find((b) => !m.contains(b.el) && hit(b.r));
      if (txt) issues.unshift({ type: "mascot-crowded", by: describe(txt.el), text: txt.text });
      else {
        const pic = [...document.querySelectorAll("#stage .img")].find((im) => {
          if (im.closest(".hook") || visibleOpacity(im) < 0.3) return false;
          const q = im.getBoundingClientRect();
          return q.width * q.height < W * H * 0.4 && hit(q);
        });
        if (pic) issues.unshift({ type: "mascot-crowded", by: describe(pic) });
      }
    }
    style.remove();
    return issues.slice(0, 40);
  }
  window.__qa = qa;

  /* ================= Shorts / Reels call to action ================= */
  /**
   * Animated end card for vertical editions. YouTube Short: Like → Share → Subscribe. Reel: Follow → go to the
   * channel → Subscribe. Each button reacts on the word that names it (and "comment" when asked to comment).
   * Returns the buttons with the time their word is spoken, so the template can send the cursor / mascot there.
   */
  function cta(parent, o = {}) {
    const blk = T("outro");
    const el = h("div", "cta " + (FORMAT === "reel" ? "cta-reel" : "cta-short"), parent);
    if (o.x !== undefined) el.style.left = o.x + "px";
    if (o.y !== undefined) el.style.top = o.y + "px";
    if (o.w !== undefined) el.style.width = o.w + "px";
    const toks = blk ? blk.lines.flatMap((l) => l.tokens) : [];
    const when = (re, fallback) => {
      const tk = toks.find((x) => re.test(x.w.replace(/[^\p{L}]/gu, "")));
      return tk ? tk.s : fallback;
    };
    const t0 = blk ? blk.start + 0.15 : total - 4;
    const btns = {};
    const mk = (key, cls, html) => {
      const b = h("div", "cta-btn " + cls, el, html);
      btns[key] = { el: b };
      return b;
    };
    if (toks.some((x) => /^comment/i.test(x.w))) mk("comment", "cta-comment", `<i>${icon("comment")}</i><span>${tr("Comment")}</span>`);
    if (FORMAT === "reel") {
      mk("follow", "cta-follow", `<i>${icon("plus")}</i><span class="lbl"><span class="off">${tr("Follow")}</span><span class="on">${tr("Following")}</span></span>`);
      mk("channel", "cta-channel", `<div class="cta-av">${esc(initials(B.channel))}</div><div class="cta-ch"><b>${esc(B.channel)}</b><span>${icon("play")} ${tr("YouTube channel")}</span></div><i class="cta-go">${icon("right")}</i>`);
      mk("subscribe", "cta-sub", `<span class="lbl"><span class="off">${tr("Subscribe")}</span><span class="on">${icon("check")} ${tr("Subscribed")}</span></span><i class="bell">${icon("bellring")}</i>`);
    } else {
      mk("like", "cta-like", `<i>${icon("thumb")}</i><span>${tr("Like")}</span>`);
      mk("share", "cta-share", `<i>${icon("share")}</i><span>${tr("Share")}</span>`);
      mk("subscribe", "cta-sub", `<span class="lbl"><span class="off">${tr("Subscribe")}</span><span class="on">${icon("check")} ${tr("Subscribed")}</span></span><i class="bell">${icon("bellring")}</i>`);
    }
    const keys = Object.keys(btns);
    // the button is pressed on the word that names it (English or Hindi narration)
    const re = { comment: /^(comment|कमेंट)/i, like: /^(like|लाइक)/i, share: /^(share|शेयर)/i, subscribe: /^(subscri|सब्सक्राइब)/i, follow: /^(follow|फॉलो)/i, channel: /^(channel|चैनल)/i };
    keys.forEach((k, i) => {
      const b = btns[k];
      b.t = when(re[k], t0 + 0.8 + i * 0.9);
      anim(b.el, [{ opacity: 0, translate: "0 60px", scale: 0.7 }, { opacity: 1, translate: "0 0", scale: 1 }], t0 + i * 0.12, 0.5, { ease: "spring" });
      // the moment it is named: press, light up, burst
      anim(b.el, [{ scale: 1 }, { scale: 0.88, offset: 0.25 }, { scale: 1.12, offset: 0.6 }, { scale: 1 }], b.t, 0.55, { ease: "out" });
      b.el.classList.add("cta-" + k);
      const on = b.el.querySelector(".on");
      const off = b.el.querySelector(".off");
      if (on && off) {
        set(on, { opacity: 0 }, 0);
        set(off, { opacity: 1 }, 0);
        set(on, { opacity: 1 }, b.t + 0.15);
        set(off, { opacity: 0 }, b.t + 0.15);
      }
      set(b.el, { "--lit": 0 }, 0);
      anim(b.el, [{ "--lit": 0 }, { "--lit": 1 }], b.t + 0.1, 0.3);
      b.el.style.setProperty("--lit", "0");
      const ico = b.el.querySelector("i");
      if (ico) anim(ico, [{ rotate: "0deg" }, { rotate: k === "like" ? "-18deg" : k === "share" ? "0deg" : "-12deg", translate: k === "share" ? "10px -6px" : "0 0" }, { rotate: "0deg", translate: "0 0" }], b.t + 0.05, 0.6, { ease: "spring" });
      const bell = b.el.querySelector(".bell");
      if (bell) loop(bell, [{ rotate: "0deg" }, { rotate: "18deg" }, { rotate: "-14deg" }, { rotate: "0deg" }], b.t + 0.4, 0.9, { iterations: 3 });
      cue(b.t, k === "subscribe" ? "chime" : "pop", 0.7);
    });
    return { el, btns, t0 };
  }
  /** After K.ready(): fire bursts from the CTA buttons at their moments (needs layout). */
  function ctaBursts(c, parent) {
    const pr = parent.getBoundingClientRect();
    Object.entries(c.btns).forEach(([k, b]) => {
      const r = b.el.getBoundingClientRect();
      burst(parent, r.left - pr.left + r.width / 2, r.top - pr.top + r.height / 2, b.t + 0.12, { n: k === "subscribe" ? 26 : 14, dist: k === "subscribe" ? 260 : 170, sound: false, kind: k === "like" ? "dot" : "confetti" });
    });
  }

  /* ================= finish ================= */
  async function ready() {
    // load every face up front so measurements never use a fallback font
    const fams = FONT_FACES;
    await Promise.all(fams.flatMap((f) => ["400", "500", "600", "700"].map((w) => document.fonts.load(`${w} 40px "${f}"`, "Aa१").catch(() => null))));
    await document.fonts.ready;
    // news plan §6.1: every self-hosted face is checked before the first frame is captured (the layout check reads it)
    window.__fonts = fontsCheck();
    await Promise.all(
      Object.values(IMG).map(
        (im) =>
          new Promise((res) => {
            const i = new Image();
            i.onload = i.onerror = () => (i.decode ? i.decode().then(res, res) : res());
            i.src = im.src;
          })
      )
    );
    await E.frame();
  }
  /** The font floor for text a theme sized in CSS (labels, chips, kickers): every element with its own text whose
   *  rendered size (CSS size × the static scale of it and its ancestors) is under the format's floor is raised to
   *  it. Runs once after layout; animation transforms are not counted (a pop-in from scale 0 is not small text).
   *  Elements marked .qa-skip / [data-font-floor="off"] and the mascot are left alone. */
  function fontFloor(rootEl = document.getElementById("stage")) {
    if (!FONT_FLOOR || !rootEl) return 0;
    let n = 0;
    const staticScale = (el) => {
      let k = 1;
      for (let e = el; e && e !== rootEl; e = e.parentElement) {
        const sc = parseFloat(e.style.scale);
        if (sc > 0 && sc < 1) k *= sc;
        const m = /scale\(([\d.]+)/.exec(e.style.transform || "");
        if (m && +m[1] > 0 && +m[1] < 1) k *= +m[1];
      }
      return k;
    };
    for (const el of rootEl.querySelectorAll("*")) {
      if (el.closest("svg, .mascot, .cursor, .qa-skip, [data-font-floor=off]")) continue;
      let own = false;
      for (const c of el.childNodes) if (c.nodeType === 3 && c.textContent.trim()) own = true;
      if (!own) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      const k = staticScale(el);
      if (fs * k < FONT_FLOOR - 0.5) {
        el.style.fontSize = (FONT_FLOOR / k).toFixed(1) + "px";
        n++;
      }
    }
    return n;
  }
  /**
   * The owl never blends into what is behind it (owner rule 2026-12-21). Sampled along the timeline: the colour just
   * outside the owl's halo (the mascot itself and see-through / decorative layers ignored). A light background gets
   * a dark outline ring round the owl, a dark one (or a photo) a light ring: class m-on-light / m-on-dark, base.css.
   */
  function mascotBacking() {
    const owls = [...document.querySelectorAll(".mascot")];
    if (!owls.length) return;
    const parse = (s) => {
      const m = String(s).match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
      return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 };
    };
    const lumOf = (c) => {
      const f = (x) => ((x /= 255) <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4));
      return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
    };
    const bodyLum = () => {
      const b = parse(getComputedStyle(document.body).backgroundColor);
      return b && b.a > 0.5 ? lumOf(b.c) : 0;
    };
    // luminance of the first solid thing under (x, y); null = off the frame
    const lumAt = (x, y, own) => {
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return null;
      for (const e of document.elementsFromPoint(x, y)) {
        if (own.contains(e) || e.closest(".see-through, .qa-skip, .cursor, .mascot")) continue;
        const cs = getComputedStyle(e);
        if (cs.visibility === "hidden" || +cs.opacity < 0.3) continue;
        const r = e.getBoundingClientRect();
        if (r.width < 60 || r.height < 60) continue;
        if (/url\(/.test(cs.backgroundImage)) return 0.2; // a photo: treated as busy / mid-dark
        const stops = (cs.backgroundImage.match(/rgba?\([^)]+\)/g) || []).map(parse).filter((c) => c && c.a > 0.3);
        if (stops.length) return stops.reduce((a, c) => a + lumOf(c.c), 0) / stops.length;
        const bc = parse(cs.backgroundColor);
        if (bc && bc.a >= 0.5) return lumOf(bc.c);
      }
      return bodyLum();
    };
    const step = total <= 90 ? 1.5 : 4;
    const marks = owls.map(() => []);
    for (let t = 0; t <= total; t += step) {
      E.seek(t);
      owls.forEach((m, i) => {
        const r = m.getBoundingClientRect();
        if (r.width < 20 || getComputedStyle(m).visibility === "hidden") return;
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const rad = r.width / 2 + 24;
        const ls = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => lumAt(cx + Math.cos((k * Math.PI) / 4) * rad, cy + Math.sin((k * Math.PI) / 4) * rad, m)).filter((v) => v != null);
        if (ls.length) marks[i].push([t, ls.reduce((a, v) => a + v, 0) / ls.length > 0.4]);
      });
    }
    owls.forEach((m, i) => {
      const mk = marks[i];
      if (!mk.length) return;
      hook((t) => {
        let light = mk[0][1];
        for (const [ts, l] of mk) if (ts <= t + step / 2) light = l;
        m.classList.toggle("m-on-light", light);
        m.classList.toggle("m-on-dark", !light);
      });
    });
  }
  function finalize() {
    window.__fontFloorRaised = fontFloor();
    mascotDirector(HOSTS[0]);
    mascotBacking();
    settleImages();
    window.__ready = true;
    window.__duration = total;
    window.__seek = async (t) => {
      E.seek(t);
      await E.frame();
      return true;
    };
    window.__cues = () => E.cues.slice().sort((a, b) => a.t - b.t);
    E.seek(0);
    if (!D.capture) preview();
  }
  function preview() {
    const audio = new Audio(D.audio);
    const ov = h("div", "", document.body, "<div>▶ Play preview</div>");
    ov.id = "play";
    const sc = h("div", "", document.body, "<i></i>");
    sc.id = "scrub";
    const bar = sc.firstChild;
    const tick = () => {
      E.seek(audio.currentTime);
      bar.style.width = (audio.currentTime / total) * 100 + "%";
      if (!audio.paused) requestAnimationFrame(tick);
    };
    const play = () => {
      ov.style.display = "none";
      audio.play();
      requestAnimationFrame(tick);
    };
    ov.onclick = play;
    document.addEventListener("keydown", (e) => {
      if (e.code === "Space") {
        e.preventDefault();
        audio.paused ? play() : audio.pause();
      }
      if (e.code === "ArrowRight") ((audio.currentTime = Math.min(total, audio.currentTime + 5)), tick());
      if (e.code === "ArrowLeft") ((audio.currentTime = Math.max(0, audio.currentTime - 5)), tick());
    });
    sc.onclick = (e) => {
      audio.currentTime = (e.clientX / window.innerWidth) * total;
      tick();
    };
  }

  /**
   * Fanpulse teams + FAN PULSE meter, shared by the fanpulse 16:9 theme and its 9:16 skin (themes/vertical).
   * Teams come from "A vs B" in the topic, else Fans vs Critics. meterAt(t) is -0.85..0.85 (< 0 → team A's side),
   * swinging toward the team each spoken line names (keyword match), a small seeded drift otherwise. No numbers.
   * o.tr translates "Fans"/"Critics"; o.lineText(line) gives a line's plain text (default: the brief line's text).
   */
  function fanPulse(o = {}) {
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const plain = (s) => String(s ?? "").replace(/\*\*/g, "").replace(/~/g, "");
    const HI_FP = { Fans: "फैंस", Critics: "क्रिटिक्स" };
    const trf = o.tr || ((s) => (B.lang === "hi" && HI_FP[s] ? HI_FP[s] : tr(s)));
    let lineText = o.lineText;
    if (!lineText) {
      const BL = {};
      (function walk(x) {
        if (!x || typeof x !== "object") return;
        if (Array.isArray(x)) return x.forEach(walk);
        if (typeof x.id === "string" && typeof x.text === "string" && !BL[x.id]) BL[x.id] = x;
        Object.values(x).forEach(walk);
      })(B);
      lineText = (l) => plain(BL[l.id]?.text ?? l.tokens.map((t) => t.w).join(" ")).replace(/,(?=\d)/g, "");
    }
    const vsm = String(B.topic || "").split(/\s+(?:vs\.?|versus|v\.?)\s+/i);
    const isVs = vsm.length === 2;
    const TEAMS = isVs ? vsm.map((x) => plain(x).trim()) : [trf("Fans"), trf("Critics")];
    const STOP = /^(the|part|three|two|one|and|of|a|an|vs|movie|film|series)$/i;
    const keyWords = (name) => name.toLowerCase().split(/[^a-z0-9\u0900-\u097f]+/).filter((w) => w.length >= 4 && !STOP.test(w));
    const KW = isVs ? TEAMS.map(keyWords) : [["fans", "fan", "audience", "audiences", "viewers", "love", "loved", "cheer", "hype", "popcornmeter"], ["critics", "critic", "review", "reviews", "reviewers", "rotten", "metacritic", "tomatometer"]];
    /** a short name for a small chip: "Dune: Part Three" → "Dune 3", "Avengers: Doomsday" → "Doomsday" */
    const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, i: 1, ii: 2, iii: 3, iv: 4, v: 5 };
    const short = (name) => {
      const s = String(name).trim();
      if (s.length <= 12) return s;
      const m = s.match(/^(.+?)\s*[:\-–—]\s*(.+)$/);
      if (m) {
        const pt = m[2].match(/^part\s+([a-z]+|\d+)\b/i);
        if (pt) return `${m[1].trim()} ${NUM[pt[1].toLowerCase()] ?? pt[1]}`;
        return m[2].trim();
      }
      return s;
    };
    const MK = [[0, 0]];
    function swing(l) {
      const txt = lineText(l).toLowerCase();
      const n = KW.map((ws) => ws.reduce((s, w) => s + (txt.split(w).length - 1), 0));
      const prev = MK[MK.length - 1][1];
      let tgt = prev * 0.55 + (vr("sw" + l.id) - 0.5) * 0.3;
      if (n[0] > n[1]) tgt = -0.35 - 0.3 * vr("a" + l.id);
      else if (n[1] > n[0]) tgt = 0.35 + 0.3 * vr("b" + l.id);
      const k = l.tokens.find((x) => KW.some((ws) => ws.some((w) => x.w.toLowerCase().includes(w))));
      MK.push([k ? k.s : l.start + 0.2, clamp(tgt, -0.85, 0.85)]);
    }
    Object.values(LINES)
      .filter((l) => l && l.tokens && l.tokens.length)
      .sort((x, y) => x.start - y.start)
      .forEach(swing);
    const meterAt = (t) => {
      let v = 0;
      for (let i = 0; i < MK.length; i++) {
        const [ta, va] = MK[i];
        if (t < ta) break;
        const prev = i ? MK[i - 1][1] : 0;
        const p = clamp((t - ta) / 0.7, 0, 1);
        const e = 1 - Math.pow(1 - p, 3);
        v = prev + (va - prev) * e + Math.sin((t - ta) * 7) * 0.025 * (1 - p);
      }
      return v;
    };
    return { TEAMS, SHORT: TEAMS.map(short), KW, isVs, meterAt, marks: MK };
  }

  window.K = {
    fanPulse,
    D, B, TL, blocks, LINES, T, total, IMG, ACCENT, ACCENT_INK, LANG, tr, FORMAT, VERTICAL, W, H, cta, ctaBursts,
    S, vr, pick, mx, transition, ease, titleCase, layout, place, frame,
    $, $$, h, esc, icon, ICON, KIND_ICON, KIND_SHAPE, KIND_REACT, CAT_ICON, PALETTE, hash, initials, mono, soft, fmtMoney, fmtPct,
    tokens, streamWords, letters, image, imageAR, anySlot, isTall, kenBurns, settleImages, particles, burst, countUp, setRoot, rectOf, wordBoxes, talking, karaoke, caption, captions,
    photoScreen, versusScreen, PS_EFFECTS, GENRE, stretchFx,
    zones, freeRects, mascotSpot, fontFloor, FONT_FLOOR,
    recipe, recipes: recipeNames, textSize, zoneBox, fitText, revealLine, revealWords, fontsCheck,
    camera, cursor, mascot, mascotDirector, pipActor, pipDirector, kidDirector, PIP_POSES, SHAPES, panel, buildVisual, reveal, sectionText, measureText, fitBody, karaokeText, playCues,
    tickerItems, marquee, coldOpen, ready, finalize, fit, fitBox, fitSection, clampLines, qa,
  };
})();
