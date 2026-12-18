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
    "New brief every weekday": "हर वर्किंग डे नई ब्रीफ", "Also reporting": "और कौन रिपोर्ट कर रहा है", Coverage: "कवरेज", "72h ago": "72 घंटे पहले", now: "अभी",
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
  };
  const icon = (n, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24">${ICON[n] || ""}</svg>`;
  const KIND_ICON = { story: "news", trends: "trend", market: "chart", drivers: "bolt", watch: "eye", coverage: "news", profile: "user", people: "star", numbers: "rocket", gallery: "image", twist: "fire" };
  const KIND_SHAPE = { story: "news", trends: "search", market: "chart", drivers: "bolt", watch: "eye", coverage: "news", profile: "person", people: "star", numbers: "rocket", gallery: "film", twist: "bolt" };
  /** how the host reacts when a section opens (templates may override) */
  const KIND_REACT = { story: "wow", twist: "wow", numbers: "money", people: "love", market: "money", trends: "fire", gallery: "yay", drivers: "hmm", watch: "hmm", profile: "yay" };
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
    const layer = h("div", "ps-layer" + (o.back ? " ps-back" : "") + (o.cls ? " " + o.cls : ""), parent);
    // o.back: the picture sits dimmed behind the section's own cards (number boards stay readable)
    if (o.back) parent.prepend(layer);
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
  };
  const ACC_COLORS = {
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
    const colors = { ...MASCOT_COLORS, ...(GENRE?.mascot?.colors || {}), ...(o.colors || {}) };
    const cell = size / 16;
    const el = h("div", "mascot", parent);
    el.style.width = el.style.height = size + "px";
    const halo = o.halo !== false ? h("div", "m-halo", el) : null;
    // speaking rings: two soft accent rings breathe outward while the host talks
    const rings = [h("div", "m-ring", el), h("div", "m-ring", el)];
    const bob = h("div", "m-bob", el);
    const box = h("div", "m-box", bob);
    box.style.cssText = `position:absolute;left:${(size - size * 0.72) / 2}px;top:${(size - size * 0.72) / 2}px;width:${size * 0.72}px;height:${size * 0.72}px`;
    const c2 = (size * 0.72) / 16;
    const pool = Math.max(...Object.keys(SHAPES).map((k) => shapePixels(k, colors).length));
    const dots = [];
    for (let i = 0; i < pool; i++) {
      const d = h("i", "m-dot", box);
      d.style.cssText = `width:${c2 * 0.86}px;height:${c2 * 0.86}px`;
      dots.push(d);
    }
    // owl extras: eyelids for blinking and an open beak for talking
    const lids = h("div", "m-lids", box);
    lids.innerHTML = `<i style="left:${c2 * 1.6}px;top:${c2 * 6.2}px;width:${c2 * 5}px;height:${c2 * 0.7}px"></i><i style="left:${c2 * 9.4}px;top:${c2 * 6.2}px;width:${c2 * 5}px;height:${c2 * 0.7}px"></i>`;
    const mouth = h("div", "m-mouth", box);
    mouth.style.cssText = `left:${c2 * 7}px;top:${c2 * 8.6}px;width:${c2 * 2}px;height:${c2 * 1.3}px`;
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
    const timeline = [{ t: -1, shape: "owl", until: -1 }];
    let bornAt = null; // assemble() time: until the pixels have flown in, nothing of the owl (accessory included) shows
    const events = []; // every scheduled reaction / morph / hop, so the director never stacks on the template's own
    const pos = (p) => `${(p.c * c2 + c2 * 0.07).toFixed(2)}px ${(p.r * c2 + c2 * 0.07).toFixed(2)}px`;
    const center = `${(7.5 * c2).toFixed(2)}px ${(7.5 * c2).toFixed(2)}px`;

    function order(px) {
      // distribute targets so the morph sweeps diagonally
      return [...px].sort((a, b) => a.r + a.c - (b.r + b.c) || a.r - b.r);
    }
    function apply(t, shape, dur = 0.65, stagger = 0.0028) {
      const px = order(shapePixels(shape, colors));
      dots.forEach((d, i) => {
        const p = px[i];
        if (p) anim(d, [{ translate: pos(p), scale: 1, backgroundColor: p.color, opacity: 1 }], t + i * stagger, dur, { ease: "springSoft", fill: "forwards" });
        else anim(d, [{ translate: center, scale: 0, opacity: 0 }], t + i * stagger, dur * 0.7, { fill: "forwards" });
      });
    }
    // starting state: owl, hidden until assemble()
    const owl = order(shapePixels("owl", colors));
    dots.forEach((d, i) => {
      const p = owl[i];
      d.style.translate = p ? pos(p) : center;
      d.style.backgroundColor = p ? p.color : "transparent";
      if (!p) d.style.scale = 0;
    });
    hook((t) => {
      let cur = timeline[0];
      for (const k of timeline) if (k.t <= t) cur = k;
      const settled = cur.shape === "owl" && t > cur.t + 0.7;
      const blink = (t % 3.9 > 3.74 || (t % 11.3 > 11.05 && t % 11.3 < 11.17)) && settled;
      lids.style.opacity = blink ? 1 : 0;
      if (acc) acc.style.opacity = cur.shape === "owl" && t > cur.t + 0.45 && (bornAt === null || t > bornAt + 0.9) ? 1 : 0;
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
        const sym = { wow: "!", yay: "★", hmm: "?", oops: "!?", love: "♥", money: "$", fire: "!!" }[kind] || "!";
        const bub = h("div", `m-emote m-emote-${kind}`, el, `<b>${sym}</b>`);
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
    // initial placement (hidden off-stage until a template places it)
    set(el, { translate: `-400px -400px` }, 0);
    // the first full-size mascot of the page is the host the director animates (o.director === false opts out)
    if (o.director !== false && size >= 110 && !HOSTS.length) HOSTS.push(api);
    return api;
  }
  const HOSTS = [];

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
      if (money) act(money.s, (t) => host.react(t, "money", { hold: 1.0 }), 1.4);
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
        mono(v.lead.source, src);
        h("div", "", src, `${esc(v.lead.source)} <span>· ${esc(v.lead.ago)}</span>`);
        items.lead = { el: hero, rels: [], img };
      }
      const lead = panel(vis, hero ? "related" : "lead");
      if (!hero) {
        const src = h("div", "src", lead);
        mono(v.lead.source, src);
        h("div", "", src, `${esc(v.lead.source)} <span>· ${esc(v.lead.ago)}</span>`);
        h("div", "lead-title", lead, esc(v.lead.title));
      } else h("h6", "", lead, tr("Also reporting"));
      const rels = v.related.slice(0, hero ? 2 : 3).map((r) => {
        const row = h("div", "rel", lead);
        mono(r.source, row);
        h("div", "", row, `${esc(r.title)}<div class="rel-m">${esc(r.source)} · ${esc(r.ago)}</div>`);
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
        h("span", "m", body, `${esc(dv.source)} · ${esc(dv.ago)} · ${dv.outlets} ${tr(dv.outlets === 1 ? "outlet" : "outlets")}`);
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
        h("span", "", body, `${esc(it.source)} · ${esc(it.ago)}`);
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
    const bgImg = image("story", el, "hk-img", { credit: true });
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
      if (bgImg) anim(bgImg.el, [{ filter: "saturate(1) brightness(1)" }, { filter: "saturate(0.2) brightness(0.6)" }], l2.start - 0.1, 0.4, { fill: "forwards" });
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
    let lo = o.min ?? 12;
    let hi = o.max ?? parseFloat(getComputedStyle(el).fontSize);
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
    while (!ok() && lo > (o.min ?? 12)) {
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
    const fams = ["Display", "Text", "Serif", "Clash", "Satoshi", "Mono", "Deva", "DevaSerif"];
    await Promise.all(fams.flatMap((f) => ["400", "500", "600", "700"].map((w) => document.fonts.load(`${w} 40px "${f}"`, "Aa१").catch(() => null))));
    await document.fonts.ready;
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
  function finalize() {
    mascotDirector(HOSTS[0]);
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

  window.K = {
    D, B, TL, blocks, LINES, T, total, IMG, ACCENT, ACCENT_INK, LANG, tr, FORMAT, VERTICAL, W, H, cta, ctaBursts,
    S, vr, pick, mx, transition, ease, titleCase, layout, place, frame,
    $, $$, h, esc, icon, ICON, KIND_ICON, KIND_SHAPE, KIND_REACT, CAT_ICON, PALETTE, hash, initials, mono, soft, fmtMoney, fmtPct,
    tokens, streamWords, letters, image, imageAR, anySlot, isTall, kenBurns, settleImages, particles, burst, countUp, setRoot, rectOf, wordBoxes, talking, karaoke, caption, captions,
    photoScreen, versusScreen, PS_EFFECTS, GENRE, stretchFx,
    camera, cursor, mascot, mascotDirector, SHAPES, panel, buildVisual, reveal, sectionText, measureText, fitBody, karaokeText, playCues,
    tickerItems, marquee, coldOpen, ready, finalize, fit, fitBox, fitSection, clampLines, qa,
  };
})();
