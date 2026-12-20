/*
 * Pip's Street (news plan §4) and, in 9:16, Pip's Tower (§10).
 *
 * The video is one continuous flat 2D street. Every story part is a STATION: a set piece of the world kit (stadium big
 * screen + scoreboard, cinema poster case + marquee board, shop window + price board, kiosk + glass sign, noticeboard +
 * placard, billboard + flip counter) that holds the part's one picture (whole, inside its frame, object-fit contain,
 * a ≤ 4 % push-in) and its sign (text only on boards, never on a picture). The camera pans from station to station
 * (1.2–1.6 s, ease in-out) over 3 parallax layers; Pip (K.pipActor, the pixel owl) walks the front lane during the pan
 * and acts from the recipe's pip zone (K.pipDirector). In 9:16 the street is a tower: floors, the camera moves down.
 *
 * Layout comes only from the recipes (K.recipe → K.zoneBox → K.fitText). Drawn scenery lives in data-zone="bg".
 * The look (world, time of day, palette, building style, fonts, sign style, Pip outfit, transition) comes from
 * brief.theme.street (src/streettheme.ts, seeded + history-checked). Every frame is a pure function of t.
 * Banned here (§4.6): letterbox bars, countdowns, "presents"/"coming soon", chapter cards, flashes, light leaks, hard
 * cuts between full-bleed photos, text on photos, giant numerals over photos, split slices, typing reveals, blank frames.
 */
(async function () {
  const { set, anim, hook } = E;
  const { B, h, LINES, IMG } = K;
  const VERTICAL = K.VERTICAL; // the tower: this theme has its own 9:16 layout
  const D = window.__DATA;
  const TL = D.timeline;
  const CFG = D.street || { camera: { pan_s: [1.2, 1.6], push_in_max: 0.04, parallax: { far: 0.22, mid: 0.55 } }, pip: { long_size: 240, short_size: 264, walk_fps: 8, walk_lane_long: { bottom: 1076, scale: 0.93 } } };
  const W = VERTICAL ? 1080 : 1920, H = VERTICAL ? 1920 : 1080;
  const stage = document.getElementById("stage");

  /* ---------------- the look ---------------- */
  const hashS = (s) => {
    let x = 2166136261;
    for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
    return x >>> 0;
  };
  const rng = (seed) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const TH = Object.assign(
    { world: "square:clock", kit: "square", variant: "clock", time: "golden", building: "bazaar", sign: "enamel", outfit: "none", transition: "pan", fonts: { head: "Display", body: "Satoshi" }, palette: { accent: B.theme?.accent || "#c2410c", accent2: "#2a7ab0", ink: "#1d1a14", paper: "#fff8e6", colors: [] }, seed: B.topic || "street" },
    (B.theme && B.theme.street) || {}
  );
  const R = rng(hashS(String(TH.seed) + "|" + (B.format || "long")));
  const pick = (a) => a[Math.floor(R() * a.length)];
  const P = TH.palette;
  const root = document.documentElement;
  root.classList.add("street", `kit-${TH.kit}`, `var-${TH.variant}`, `tod-${TH.time}`, `bld-${TH.building}`, `sign-${TH.sign}`);
  const css = { "--acc": P.accent, "--acc2": P.accent2, "--ink": P.ink, "--paper": P.paper, "--head": `"${TH.fonts.head}"`, "--body": `"${TH.fonts.body}"` };
  for (const [k, v] of Object.entries(css)) root.style.setProperty(k, v);

  // time of day → sky, light, building tones (hex), mixed a little toward the palette
  const mix = (a, b, p) => {
    const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
    const c = (s) => Math.round(((x >> s) & 255) * (1 - p) + ((y >> s) & 255) * p);
    return "#" + [16, 8, 0].map((s) => c(s).toString(16).padStart(2, "0")).join("");
  };
  const TOD = {
    dawn: { sky: ["#f3b6a6", "#fde0c2", "#fff1dc"], far: "#c99aa6", mid: "#e7b9a2", wall: "#f4d9bf", dark: false, sun: { x: 0.18, y: 0.62, r: 70, c: "#fff3d6" } },
    noon: { sky: ["#4ea3f0", "#8ccaf7", "#d8f0ff"], far: "#9cc2de", mid: "#cfdbe6", wall: "#f1e6d4", dark: false, sun: { x: 0.8, y: 0.12, r: 56, c: "#fffbe8" } },
    golden: { sky: ["#f08a3c", "#f9b95f", "#ffe2a3"], far: "#d98a5a", mid: "#efb47d", wall: "#f6d6a8", dark: false, sun: { x: 0.72, y: 0.5, r: 84, c: "#fff0c4" } },
    dusk: { sky: ["#2f2a63", "#8b4f8f", "#f08a6a"], far: "#5d4479", mid: "#8a5d86", wall: "#c99a9a", dark: true, sun: { x: 0.3, y: 0.7, r: 60, c: "#ffc48a" } },
    night: { sky: ["#0b1430", "#16244d", "#2d3f73"], far: "#1d2a52", mid: "#2b3a66", wall: "#3c4a74", dark: true, moon: { x: 0.78, y: 0.14, r: 42 } },
    "rain-night": { sky: ["#121a28", "#1f2b3e", "#34445d"], far: "#243246", mid: "#33445c", wall: "#46566e", dark: true, rain: true },
  }[TH.time] || null;
  const tod = TOD || { sky: ["#f08a3c", "#f9b95f", "#ffe2a3"], far: "#d98a5a", mid: "#efb47d", wall: "#f6d6a8", dark: false };
  const tint = (c, p = 0.14) => mix(c, P.accent, p);
  const WIN = tod.dark ? "#ffd77a" : "#a9c9e4";
  root.classList.toggle("dark", !!tod.dark);

  /* ---------------- the script, as stations ---------------- */
  const BL = {};
  const addAll = (arr) => (arr || []).forEach((l) => l && l.id && (BL[l.id] = l));
  addAll(B.hook); addAll(B.intro); addAll(B.workspace); addAll(B.prep); addAll(B.board); addAll(B.takeaways); addAll(B.outro);
  (B.sections || []).forEach((s) => (addAll(s.lines), s.title && s.title.id && (BL[s.title.id] = { ...s.title, sec: s.id }), (s.lines || []).forEach((l) => (BL[l.id] = { ...l, sec: s.id }))));
  const SEC = Object.fromEntries((B.sections || []).map((s, i) => [`sec-${i}`, s]));
  const blocksArr = Object.values(TL.blocks).filter((b) => b.end > b.start).sort((a, b) => a.start - b.start);
  const PRE = new Set(["boot", "intro", "workspace", "prep", "board"]);
  const groups = [];
  for (const b of blocksArr) {
    const key = PRE.has(b.id) ? "promise" : b.id;
    const g = groups[groups.length - 1];
    if (g && g.key === key) (g.blocks.push(b), (g.t1 = b.end));
    else groups.push({ key, blocks: [b], t0: b.start, t1: b.end });
  }
  const plain = (s) => String(s || "").replace(/\*\*(.+?)\*\*(?!\*)/g, "$1").replace(/\*\*/g, "").replace(/~/g, "").trim();
  const words = (s) => plain(s).split(/\s+/).filter(Boolean);
  const BIGW = VERTICAL ? 4 : 5;
  const okBig = (s) => s && words(s).length <= BIGW;
  const okSmall = (s) => s && words(s).length <= 6;
  const boldOf = (text) => [...String(text || "").matchAll(/\*\*(.+?)\*\*(?!\*)/g)].map((m) => m[1].trim());
  const heroSlots = String(B.hero || "").split("|")[1]?.split(",").map((x) => x.trim()).filter((x) => IMG[x]) || [];
  const heroName = String(B.hero || "").split("|")[0].trim();
  const has = (slot) => slot && IMG[slot];
  const ar = (slot) => (IMG[slot] && IMG[slot].w && IMG[slot].h ? IMG[slot].w / IMG[slot].h : 1.5);

  function linesOf(g) {
    return g.blocks.flatMap((b) => (b.lines || []).map((l) => ({ ...l, ...(BL[l.id] || {}), tl: LINES[l.id] || l })));
  }
  function signFromLine(l, sec) {
    const cue = String(l.cue || "");
    const stats = (sec && sec.visual && sec.visual.stats) || [];
    const m = cue.match(/^stat-(\d+)/);
    if (m && stats[+m[1]] && okBig(stats[+m[1]].big)) return { big: stats[+m[1]].big, small: okSmall(stats[+m[1]].small) ? stats[+m[1]].small : "", num: true };
    const facts = (sec && sec.visual && sec.visual.facts) || [];
    const f = facts.find((x) => x.value && plain(l.text).includes(String(x.value).split(" ")[0]));
    if (f && okBig(f.value)) return { big: f.value, small: okSmall(f.label) ? f.label : "", num: /\d/.test(f.value) };
    const b = boldOf(l.text).find(okBig);
    if (b) return { big: b, small: "", num: /\d/.test(b) };
    return null;
  }

  let prevImg = null;
  let lastSide = 1; // +1 picture on the right last time → next picture left
  const stations = groups.map((g, i) => {
    const ls = linesOf(g);
    const sec = SEC[g.key] || null;
    const st = { i, key: g.key, t0: g.t0, t1: g.t1, lines: ls, sec, recipe: "pip-talk", image: null, states: [], cards: null, list: null };
    // the station's one main picture: the section's own, else the picture its lines use most, the hero's for hook/outro
    const counts = {};
    ls.forEach((l) => has(l.slot) && (counts[l.slot] = (counts[l.slot] || 0) + (l.tl.end - l.tl.start)));
    let img = sec && sec.visual && has(sec.visual.image) ? sec.visual.image : Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    if ((g.key === "hook" || g.key === "outro") && heroSlots.length) img = (g.key === "hook" ? heroSlots[0] : heroSlots[heroSlots.length - 1]) || img;
    if (g.key === "promise" || g.key === "recap") img = null;
    // news plan §7.2: the hero stays on screen even when the line is not about them. A station with no picture of its
    // own (the promise list, a plain pip-talk) shows the hero's first picture in its frame (the same file every time, so
    // it never adds a new picture or an A→B→A flip). The recap keeps its reaction wall.
    // The fill is the previous station's picture when there was one (no new change, no A→B→A flip), else the hero's.
    if (!img && g.key !== "recap" && heroSlots.length && !(VERTICAL && g.key === "promise")) img = prevImg || heroSlots[0];
    if (img) prevImg = img;
    const stats = (sec && sec.visual && sec.visual.stats) || [];
    // first sign
    let first = null;
    if (sec) {
      const tt = plain(sec.title && sec.title.text);
      first = signFromLine(ls.find((l) => /^stat-/.test(String(l.cue || ""))) || {}, sec);
      if (!first || !stats.length) first = { big: okBig(tt) ? tt : okBig(sec.label) ? sec.label : words(sec.label).slice(0, BIGW).join(" "), small: okSmall(sec.label) && sec.label !== tt ? sec.label : "" };
    } else if (g.key === "hook") {
      const b = ls.map((l) => signFromLine(l, null)).find(Boolean);
      first = b ? { ...b, small: heroName && okSmall(heroName) && b.small === "" ? heroName : b.small } : { big: words(B.title).slice(0, BIGW).join(" "), small: "" };
    } else if (g.key === "outro") {
      const q = plain(ls[0] && ls[0].text).split(/[:?]/)[0];
      first = { big: okBig(q) ? q : "What do you think?", small: /comment/i.test(plain(ls[0] && ls[0].text)) ? "Tell us in the comments" : "" };
    }
    if (img) {
      const tall = ar(img) < 0.9;
      const numeric = stats.length && first && first.num;
      if (VERTICAL) st.recipe = numeric ? "counter" : "hero-left";
      else if (tall) (st.recipe = "poster-case"), (lastSide = -1);
      else if (numeric) (st.recipe = "counter"), (lastSide = -1);
      else (st.recipe = lastSide < 0 ? "hero-right" : "hero-left"), (lastSide = -lastSide);
      st.image = img;
    } else if (g.key === "recap" && (B.takeaways || []).length >= 2) {
      st.recipe = "reaction-wall";
      st.cards = B.takeaways.slice(0, 3).map((l) => boldOf(l.text).filter(okBig).slice(0, 2).join(" → ") || words(l.text).slice(0, 4).join(" ")).map((c) => (words(c).length > 6 ? words(c).slice(0, 6).join(" ") : c));
    } else if (g.key === "promise") {
      st.recipe = "pip-talk";
    } else st.recipe = "pip-talk";
    if (g.key === "promise") st.list = (B.sections || []).slice(0, 4).map((s, k) => `${k + 1}. ${plain(s.label)}`).filter((x) => words(x).length <= 6);
    if (!first) first = { big: sec ? words(sec.label).slice(0, BIGW).join(" ") : "", small: "" };
    st.states.push({ t: g.t0, ...first });
    // the board flips when a line brings a new number or a new bold fact (≥ 3.5 s apart)
    for (const l of ls) {
      const s = signFromLine(l, sec);
      if (!s) continue;
      const last = st.states[st.states.length - 1];
      if (s.big === last.big || l.tl.start - last.t < 3.5) continue;
      if (st.recipe === "counter" && !s.num) continue;
      st.states.push({ t: l.tl.start, ...s });
    }
    return st;
  });

  /* ---------------- camera: pans between stations ---------------- */
  const PAN = CFG.camera.pan_s || [1.2, 1.6];
  const pans = [];
  stations.forEach((s, i) => {
    if (!i) return;
    const d = PAN[0] + R() * (PAN[1] - PAN[0]);
    pans.push({ i, t0: s.t0, t1: s.t0 + d });
    s.settle = s.t0 + d;
  });
  stations[0].settle = stations[0].t0;
  const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
  function camAt(t) {
    let c = 0;
    for (const p of pans) {
      if (t >= p.t1) c = p.i;
      else if (t >= p.t0) return p.i - 1 + ease((t - p.t0) / (p.t1 - p.t0));
    }
    return c;
  }
  window.__pans = pans.map((p) => [p.t0, p.t1]);
  window.__moving = (t) => pans.some((p) => t >= p.t0 - 1e-3 && t < p.t1 + 0.04);

  /* ---------------- layers ---------------- */
  const SPAN = VERTICAL ? H : W;
  const N = stations.length;
  const sky = h("div", "st-sky", stage);
  sky.dataset.zone = "bg";
  sky.style.background = `linear-gradient(180deg, ${tint(tod.sky[0], 0.08)} 0%, ${tint(tod.sky[1], 0.1)} 55%, ${tint(tod.sky[2], 0.06)} 100%)`;
  const skyArt = h("div", "st-skyart", sky);
  const far = h("div", "st-layer st-far", stage);
  const mid = h("div", "st-layer st-mid", stage);
  // the stations scroll inside a view; in the tower the view starts under the top band (brand mark only), so a
  // floor sliding up never passes under the brand
  const view = h("div", "st-view", stage);
  const VIEW_TOP = VERTICAL ? 220 : 0;
  Object.assign(view.style, { position: "absolute", left: "0px", top: VIEW_TOP + "px", width: W + "px", height: H - VIEW_TOP + "px", overflow: "hidden", zIndex: 10 });
  const street = h("div", "st-layer st-street", view);
  street.style.top = -VIEW_TOP + "px";
  far.dataset.zone = mid.dataset.zone = "bg";
  const fx = h("div", "st-fx", stage);
  fx.dataset.zone = "bg";
  const pipLayer = h("div", "st-pip", stage);
  const brandLayer = h("div", "st-brandlayer", stage);

  const svg = (w, hh, inner, cls = "") => `<svg class="${cls}" width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  const rect = (x, y, w, hh, f, o = "") => `<rect x="${x.toFixed ? x.toFixed(1) : x}" y="${y.toFixed ? y.toFixed(1) : y}" width="${Math.max(0, w).toFixed(1)}" height="${Math.max(0, hh).toFixed(1)}" fill="${f}" ${o}/>`;
  const circ = (x, y, r, f, o = "") => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${f}" ${o}/>`;

  /* sky: sun / moon / stars / clouds */
  {
    let a = "";
    if (tod.sun) a += circ(tod.sun.x * W, tod.sun.y * H, tod.sun.r * 2.2, tod.sun.c, 'opacity=".25"') + circ(tod.sun.x * W, tod.sun.y * H, tod.sun.r, tod.sun.c);
    if (tod.moon) a += circ(tod.moon.x * W, tod.moon.y * H, tod.moon.r * 2, "#fff6d8", 'opacity=".12"') + circ(tod.moon.x * W, tod.moon.y * H, tod.moon.r, "#fff3cf") + circ(tod.moon.x * W + 14, tod.moon.y * H - 8, tod.moon.r * 0.82, tod.sky[0]);
    if (tod.dark && !tod.rain) for (let i = 0; i < 70; i++) a += circ(R() * W, R() * H * 0.45, 1 + R() * 1.8, "#ffffff", `opacity="${(0.35 + R() * 0.5).toFixed(2)}" class="star"`);
    if (!tod.dark) for (let i = 0; i < 4; i++) {
      const cx = R() * W, cy = H * (0.08 + R() * 0.22), s = 0.7 + R() * 0.8;
      a += `<g opacity="${tod.sky[2] === "#d8f0ff" ? 0.9 : 0.55}" transform="translate(${cx.toFixed(0)} ${cy.toFixed(0)}) scale(${s.toFixed(2)})">${circ(0, 0, 38, "#ffffff")}${circ(44, -10, 50, "#ffffff")}${circ(96, 4, 36, "#ffffff")}${rect(-30, 0, 150, 34, "#ffffff", 'rx="17"')}</g>`;
    }
    skyArt.innerHTML = svg(W, H, a);
  }

  /* far skyline and mid buildings (seeded silhouettes by building style); they repeat along the whole street */
  function skyline(len, tone, ht, dens, kind) {
    let a = "";
    let x = -40;
    const base = VERTICAL ? H : H * 0.87;
    while (x < len) {
      const w = (60 + R() * 140) * (kind === "glass" ? 0.8 : 1);
      const hh = ht * (0.45 + R() * 0.55) * (kind === "glass" ? 1.35 : kind === "hilltown" ? 0.6 : 1);
      const y = base - hh;
      if (kind === "hilltown" && R() < 0.4) a += `<path d="M${x} ${base} Q ${x + w * 1.4} ${y - hh * 0.8} ${x + w * 2.8} ${base} Z" fill="${mix(tone, "#000000", 0.08)}"/>`;
      a += rect(x, y, w, hh + 4, tone);
      if (kind === "artdeco") a += rect(x + w * 0.2, y - hh * 0.12, w * 0.6, hh * 0.12 + 2, tone) + rect(x + w * 0.38, y - hh * 0.22, w * 0.24, hh * 0.1 + 2, tone);
      else if (kind === "bazaar" && R() < 0.35) a += `<path d="M${x + w * 0.2} ${y} Q ${x + w * 0.5} ${y - w * 0.55} ${x + w * 0.8} ${y} Z" fill="${tone}"/>`;
      else if (kind === "single-screen" && R() < 0.4) a += rect(x + w * 0.42, y - hh * 0.3, w * 0.16, hh * 0.3 + 2, tone);
      else if (kind === "glass" && R() < 0.5) a += rect(x + w * 0.46, y - 40, 4, 40, tone);
      if (dens) {
        const cols = Math.max(1, Math.floor(w / 26)), rws = Math.max(1, Math.floor(hh / 34));
        for (let r = 0; r < rws; r++) for (let c = 0; c < cols; c++) if (R() < (tod.dark ? 0.38 : 0.55)) a += rect(x + 8 + c * 26, y + 12 + r * 34, 12, 16, tod.dark ? WIN : mix(tone, "#ffffff", 0.25), `opacity="${tod.dark ? (0.5 + R() * 0.5).toFixed(2) : 0.6}" ${tod.dark && R() < 0.08 ? 'class="flick"' : ""}`);
      }
      x += w + (kind === "glass" ? 6 : 2) + R() * 30;
    }
    return a;
  }
  const lenFar = W + (N + 1) * SPAN * CFG.camera.parallax.far + 200;
  const lenMid = W + (N + 1) * SPAN * CFG.camera.parallax.mid + 200;
  if (!VERTICAL) {
    far.innerHTML = svg(lenFar, H, skyline(lenFar, tint(tod.far, 0.1), H * 0.42, false, TH.building));
    mid.innerHTML = svg(lenMid, H, skyline(lenMid, tint(tod.mid, 0.12), H * 0.3, true, TH.building));
  } else {
    // the tower stands in a city: tall strips on both sides scroll up slower than the floors
    const side = (x0, w) => {
      let a = "";
      const tall = H * (N + 1) * 0.5 + H;
      for (let y = 0; y < tall; y += 140 + R() * 120) a += rect(x0, y, w, 120, tint(tod.mid, 0.12), 'opacity=".9"') + rect(x0 + 10, y + 20, 18, 22, tod.dark ? WIN : "#ffffff", 'opacity=".55"');
      return a;
    };
    far.innerHTML = svg(W, H * (N + 1) * 0.5 + H, side(0, 70) + side(W - 70, 70));
  }

  /* ---------------- world kits: the set piece of one station ---------------- */
  const pad = 18;
  const frameAround = (z, f, o = {}) => rect(z.x - pad, z.y - pad, z.w + 2 * pad, z.h + 2 * pad, f, `rx="${o.rx ?? 14}"`);
  const ground = VERTICAL ? 1650 : 940;
  function crowd(x0, x1, y, n, s = 1) {
    let a = "";
    const cols = [P.accent, P.accent2, "#f5f1e8", mix(P.accent, "#000000", 0.3), "#ffcf3f", "#2a5fcc"];
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * (i + R() * 0.6)) / n;
      const hh = (34 + R() * 18) * s;
      a += `<g class="fan" style="--d:${(R() * 2).toFixed(2)}s">${rect(x - 11 * s, y - hh, 22 * s, hh, cols[Math.floor(R() * cols.length)], `rx="${9 * s}"`)}${circ(x, y - hh - 9 * s, 10 * s, tod.dark ? "#2b2440" : "#6b4a33")}</g>`;
    }
    return a;
  }
  function floodlight(x, y0, hgt) {
    const lamp = tod.dark ? "#fff7d0" : "#e9eef5";
    let a = rect(x - 6, y0, 12, hgt, mix(tod.mid, "#000000", 0.25));
    a += rect(x - 54, y0 - 46, 108, 52, mix(tod.mid, "#000000", 0.35), 'rx="6"');
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) a += circ(x - 38 + c * 25, y0 - 32 + r * 22, 8, lamp);
    return a;
  }
  function flags(x0, x1, y) {
    let a = `<path d="M${x0} ${y} Q ${(x0 + x1) / 2} ${y + 40} ${x1} ${y}" stroke="${mix(tod.mid, "#000", 0.4)}" stroke-width="3" fill="none"/>`;
    const n = Math.max(3, Math.floor((x1 - x0) / 60));
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = x0 + (x1 - x0) * u, yy = y + 40 * 4 * u * (1 - u);
      a += `<path class="flag" style="--d:${(i * 0.13).toFixed(2)}s" d="M${x - 14} ${yy} L${x + 14} ${yy} L${x} ${yy + 30} Z" fill="${[P.accent, "#ffffff", P.accent2][i % 3]}"/>`;
    }
    return a;
  }
  function lamp(x) {
    const c = mix(tod.mid, "#000000", 0.45);
    let a = rect(x - 5, ground - 300, 10, 300, c) + rect(x - 30, ground - 312, 60, 14, c, 'rx="7"');
    a += circ(x - 24, ground - 296, 11, tod.dark ? "#ffe7a3" : "#f4f1e6");
    return a;
  }
  function bulbs(x, y, w, hh, step = 34) {
    let a = "";
    for (let px = x; px <= x + w; px += step) a += circ(px, y, 6, "#ffe9a0", `class="bulb" style="--d:${((px / step) % 4) * 0.25}s"`) + circ(px, y + hh, 6, "#ffe9a0", `class="bulb" style="--d:${((px / step + 2) % 4) * 0.25}s"`);
    for (let py = y + step; py < y + hh; py += step) a += circ(x, py, 6, "#ffe9a0", `class="bulb" style="--d:${((py / step) % 4) * 0.25}s"`) + circ(x + w, py, 6, "#ffe9a0", `class="bulb" style="--d:${((py / step + 1) % 4) * 0.25}s"`);
    return a;
  }
  function windows(x, y, w, hh, cw = 46, ch = 60) {
    let a = "";
    for (let yy = y; yy + ch <= y + hh; yy += ch + 26) for (let xx = x; xx + cw <= x + w; xx += cw + 22) a += rect(xx, yy, cw, ch, WIN, `rx="4" opacity="${tod.dark ? (0.55 + R() * 0.45).toFixed(2) : 0.75}" ${tod.dark && R() < 0.1 ? 'class="flick"' : ""}`);
    return a;
  }
  /** drawn backdrop of a station (behind its zones). z = the recipe's zones. */
  function kitArt(st, rc) {
    const z = rc.zones;
    const I = z.image, S = z.sign;
    const wall = tint(tod.wall, 0.16), wallD = mix(wall, "#000000", 0.18), trim = P.accent, steel = mix(tod.mid, "#000000", 0.5);
    let a = "";
    const v = TH.variant;
    const kit = TH.kit;
    const top = VERTICAL ? 120 : 70;
    if (kit === "stadium") {
      // the stands: tiers of seats in team colours with a crowd, a roof canopy, floodlight towers
      const y0 = VERTICAL ? 200 : 250;
      if (v !== "fanzone") {
        a += `<path d="M-40 ${ground} L-40 ${y0 + 60} Q ${W / 2} ${y0 - 70} ${W + 40} ${y0 + 60} L${W + 40} ${ground} Z" fill="${mix(tod.mid, "#000000", 0.12)}"/>`;
        for (let k = 0; k < 6; k++) {
          const yy = y0 + 90 + k * ((ground - y0 - 120) / 6);
          a += `<path d="M-40 ${yy + 40} Q ${W / 2} ${yy - 60} ${W + 40} ${yy + 40}" stroke="${k % 2 ? mix(P.accent, wall, 0.35) : mix(P.accent2, wall, 0.45)}" stroke-width="${(ground - y0) / 14}" fill="none" opacity=".9"/>`;
        }
        for (let k = 0; k < 220; k++) a += circ(R() * W, y0 + 80 + R() * (ground - y0 - 160), 4 + R() * 3, [P.accent, "#ffffff", P.accent2, "#ffcf3f"][k % 4], 'opacity=".55"');
        a += `<path d="M-40 ${y0 + 20} Q ${W / 2} ${y0 - 120} ${W + 40} ${y0 + 20} L${W + 40} ${y0 - 10} Q ${W / 2} ${y0 - 150} -40 ${y0 - 10} Z" fill="${steel}"/>`;
        a += floodlight(VERTICAL ? 60 : 70, top + 60, ground - top - 60) + floodlight(VERTICAL ? W - 60 : W - 70, top + 60, ground - top - 60);
      } else {
        // fan zone: striped tents, bunting, a food stall
        for (let k = 0; k < 4; k++) {
          const tx = (W / 4) * k + 30, tw = W / 4 - 60;
          a += `<path d="M${tx} ${ground - 260} L${tx + tw / 2} ${ground - 380} L${tx + tw} ${ground - 260} Z" fill="${k % 2 ? P.accent : P.accent2}"/>` + rect(tx, ground - 260, tw, 260, mix(wall, "#ffffff", 0.2));
          for (let s = 0; s < 6; s++) a += rect(tx + (tw / 6) * s, ground - 260, tw / 12, 40, k % 2 ? P.accent2 : P.accent);
        }
        a += flags(0, W, top + 40) + flags(0, W, top + 130);
      }
      if (v === "gates") {
        // the gate arches along the street
        for (const gx of VERTICAL ? [] : [I && I.x > W / 2 ? 140 : W - 260]) {
          a += `<path d="M${gx - 90} ${ground} L${gx - 90} ${ground - 240} Q ${gx} ${ground - 330} ${gx + 90} ${ground - 240} L${gx + 90} ${ground} Z" fill="${wallD}"/>` + `<path d="M${gx - 60} ${ground} L${gx - 60} ${ground - 220} Q ${gx} ${ground - 280} ${gx + 60} ${ground - 220} L${gx + 60} ${ground} Z" fill="${mix(tod.sky[0], "#000000", 0.5)}"/>`;
          for (let b = -50; b <= 50; b += 20) a += rect(gx + b - 2, ground - 220, 4, 220, steel);
        }
      }
      if (I) {
        // the big screen on a steel truss
        a += rect(I.x + 40, I.y + I.h, 26, ground - I.y - I.h, steel) + rect(I.x + I.w - 66, I.y + I.h, 26, ground - I.y - I.h, steel);
        for (let yy = I.y + I.h + 10; yy < ground - 20; yy += 46) a += `<path d="M${I.x + 53} ${yy} L${I.x + I.w - 53} ${yy + 23}" stroke="${steel}" stroke-width="6"/>`;
        a += frameAround(I, "#14161c", { rx: 10 }) + rect(I.x - pad, I.y - pad - 14, I.w + 2 * pad, 14, trim, 'rx="4"');
      }
      if (S) {
        // the scoreboard: legs + a bulb strip on top
        a += rect(S.x + 60, S.y + S.h, 22, Math.max(0, ground - S.y - S.h), steel) + rect(S.x + S.w - 82, S.y + S.h, 22, Math.max(0, ground - S.y - S.h), steel);
        a += frameAround(S, mix(steel, "#000000", 0.3), { rx: 18 });
        for (let px = S.x + 10; px < S.x + S.w - 10; px += 28) a += circ(px, S.y - pad - 12, 6, P.accent, 'class="bulb" style="--d:' + ((px / 28) % 4) * 0.2 + 's"');
      }
      a += crowd(-20, W + 20, ground + 6, Math.round(W / 46), 0.9);
    } else if (kit === "cinema" || kit === "boxoffice") {
      // single-screen façade / backlot sheds; marquee canopy with bulbs, poster frames, ticket window
      if (v === "backlot") {
        for (let k = 0; k < 3; k++) {
          const sx = (W / 3) * k + 20, sw = W / 3 - 40;
          a += `<path d="M${sx} ${top + 300} Q ${sx + sw / 2} ${top + 120} ${sx + sw} ${top + 300} L${sx + sw} ${ground} L${sx} ${ground} Z" fill="${k % 2 ? wall : wallD}"/>` + rect(sx + sw / 2 - 90, ground - 300, 180, 300, mix(wallD, "#000000", 0.2));
        }
      } else {
        a += rect(0, top + 40, W, ground - top - 40, wall) + rect(0, top + 40, W, 24, trim) + windows(40, top + 100, W - 80, 160);
        for (let k = 0; k < W; k += 120) a += rect(k, top + 64, 6, ground - top - 64, wallD, 'opacity=".5"');
      }
      if (I) a += frameAround(I, kit === "boxoffice" ? "#2a2f3a" : "#b8862f", { rx: 8 }) + bulbs(I.x - pad - 10, I.y - pad - 10, I.w + 2 * pad + 20, I.h + 2 * pad + 20);
      if (S) a += frameAround(S, mix(trim, "#000000", 0.35), { rx: 16 }) + bulbs(S.x - pad - 8, S.y - pad - 8, S.w + 2 * pad + 16, S.h + 2 * pad + 16, 40);
      if (kit === "boxoffice" && !VERTICAL) a += rect(W / 2 - 40, top, 80, ground - top, steel, 'opacity=".55"');
      if (!VERTICAL) a += crowd(-20, W + 20, ground + 6, Math.round(W / 60), 0.85);
    } else if (kit === "market") {
      // shop fronts with awnings, shutters, string lights; a ticker band of arrows (no words)
      const n = VERTICAL ? 2 : 5;
      for (let k = 0; k < n; k++) {
        const sx = (W / n) * k, sw = W / n;
        const c = [P.accent, P.accent2, mix(P.accent, "#ffcf3f", 0.5), mix(P.accent2, "#ffffff", 0.3), mix(P.accent, P.accent2, 0.5)][k % 5];
        a += rect(sx, top + 60, sw - 4, ground - top - 60, k % 2 ? wall : mix(wall, "#ffffff", 0.12));
        for (let s = 0; s < 8; s++) a += `<path d="M${sx + (sw / 8) * s} ${top + 340} l${sw / 16} 40 l${sw / 16} -40 Z" fill="${s % 2 ? c : "#ffffff"}"/>`;
        a += rect(sx, top + 300, sw - 4, 40, c) + windows(sx + 30, top + 90, sw - 60, 180, 40, 54);
      }
      a += rect(0, top, W, 50, "#15171d") + Array.from({ length: Math.ceil(W / 90) }, (_, k) => `<path class="tick" d="M${k * 90 + 20} ${top + 34} l14 -18 l14 18 Z" fill="${k % 3 ? "#3ddc84" : "#ff5a5a"}"/>`).join("");
      for (let k = 0; k < W; k += 70) a += circ(k + 35, top + 70 + 18 * Math.sin(k / 120), 7, ["#ffe27a", "#ff8fa3", "#8fd3ff"][(k / 70) % 3], 'class="bulb" style="--d:' + ((k / 70) % 4) * 0.3 + 's"');
      if (I) a += frameAround(I, "#6b4527", { rx: 6 }) + `<path d="M${I.x - pad - 20} ${I.y - pad} L${I.x + I.w + pad + 20} ${I.y - pad} L${I.x + I.w + pad} ${I.y - pad - 50} L${I.x - pad} ${I.y - pad - 50} Z" fill="${P.accent}"/>`;
      if (S) a += frameAround(S, "#4a3220", { rx: 12 });
    } else if (kit === "workshop") {
      // glass storefronts with reflections, a neon line, a phone kiosk
      a += rect(0, top + 20, W, ground - top - 20, mix(wall, "#3a4a66", 0.55));
      for (let k = 0; k < W; k += 160) a += rect(k + 6, top + 40, 148, ground - top - 60, mix("#9fd3ff", tod.sky[1], 0.4), 'opacity=".35"') + `<path d="M${k + 30} ${top + 60} l60 0 l-90 300 l-60 0 Z" fill="#ffffff" opacity=".12"/>`;
      a += rect(0, top + 30, W, 8, P.accent2, 'class="neon"') + rect(0, ground - 40, W, 6, P.accent, 'class="neon"');
      if (I) a += frameAround(I, "#0f1218", { rx: 40 }) + circ(I.x + I.w / 2, I.y + I.h + pad + 12, 9, "#2a2f3a");
      if (S) a += frameAround(S, mix("#ffffff", P.accent2, 0.15), { rx: 22 }) + rect(S.x - pad, S.y + S.h + pad - 6, S.w + 2 * pad, 6, P.accent2, 'class="neon"');
    } else {
      // town square: clock tower, noticeboard, kiosk, trees, benches
      const cx = I && I.x + I.w / 2 > W / 2 ? 230 : W - 230;
      if (!VERTICAL || !I) {
        a += rect(cx - 70, top + 40, 140, ground - top - 40, wallD) + `<path d="M${cx - 90} ${top + 46} L${cx} ${top - 40} L${cx + 90} ${top + 46} Z" fill="${trim}"/>`;
        a += circ(cx, top + 130, 52, "#fdf8ec") + circ(cx, top + 130, 52, "none", `stroke="${steel}" stroke-width="6"`);
        a += `<g class="hand-h" style="transform-origin:${cx}px ${top + 130}px">${rect(cx - 3, top + 100, 6, 32, steel)}</g><g class="hand-m" style="transform-origin:${cx}px ${top + 130}px">${rect(cx - 2, top + 88, 4, 44, steel)}</g>`;
      }
      for (const tx of VERTICAL ? [] : [W * 0.5]) if (!I || Math.abs(tx - (I.x + I.w / 2)) > 300) a += rect(tx - 10, ground - 160, 20, 160, "#6b4a33") + circ(tx, ground - 200, 80, mix("#3f8f4f", tod.mid, 0.3)) + circ(tx - 50, ground - 160, 50, mix("#4c9b5c", tod.mid, 0.3));
      if (I) a += frameAround(I, "#a7744a", { rx: 8 }) + rect(I.x - 4, I.y - 4, 8, 8, "#e2384d") + rect(I.x + I.w - 4, I.y - 4, 8, 8, "#e2384d");
      if (S) a += frameAround(S, mix(trim, "#000000", 0.3), { rx: 14 }) + rect(S.x + S.w / 2 - 8, S.y + S.h + pad, 16, Math.max(0, ground - S.y - S.h - pad), "#6b4a33");
    }
    // the street itself: pavement, curb, road stripes, lamps
    if (!VERTICAL) {
      a += rect(0, ground, W, 40, mix(tod.mid, "#9a948a", 0.5)) + rect(0, ground + 40, W, 8, mix(tod.mid, "#000000", 0.35)) + rect(0, ground + 48, W, H - ground - 48, tod.dark ? "#22252c" : "#4a4d55");
      for (let k = 40; k < W; k += 200) a += rect(k, ground + 92, 100, 8, "#f1e9c9", 'opacity=".8"');
      const lx = z.pip ? (z.pip.x + z.pip.w / 2 < W / 2 ? W - 60 : 60) : 60;
      a += lamp(lx);
    } else {
      // a floor of the tower: walls, slab, stairs at the left
      a = rect(0, 0, W, H, mix(wall, "#000000", 0.05)) + windows(40, 60, 60, ground - 120, 40, 90) + windows(W - 100, 60, 60, ground - 120, 40, 90) + a;
      a += rect(0, ground, W, 30, mix(tod.mid, "#000000", 0.3)) + rect(0, ground + 30, W, H - ground - 30, mix(wall, "#000000", 0.25));
      for (let k = 0; k < 6; k++) a += rect(20 + k * 26, ground + 30 + k * 36, 80, 14, mix(wall, "#000000", 0.4));
    }
    return a;
  }

  /* ---------------- build the stations ---------------- */
  const fits = [];
  const signEls = [];
  stations.forEach((st) => {
    const el = h("div", "st-station", street);
    el.dataset.scene = st.key;
    Object.assign(el.style, { width: W + "px", height: H + "px" }, VERTICAL ? { left: "0px", top: st.i * SPAN + "px" } : { left: st.i * SPAN + "px", top: "0px" });
    const rc = K.recipe(st.recipe);
    st.rc = rc;
    st.el = el;
    const art = h("div", "st-art", el, svg(W, H, kitArt(st, rc)));
    art.dataset.zone = "bg";
    // the picture, whole, in its frame (blurred copy of itself behind, inside the zone), a slow ≤ 4 % push-in
    if (rc.zones.image && st.image) {
      const z = K.zoneBox(el, rc, "image", "st-frame");
      const bg = h("img", "st-img-bg", z);
      bg.src = IMG[st.image].src;
      const img = h("img", "st-img", z);
      img.src = IMG[st.image].src;
      img.dataset.slot = st.image;
      const push = CFG.camera.push_in_max || 0.04;
      const s0 = 1 - push;
      anim(img, [{ scale: s0 }, { scale: 1 }], st.t0, Math.max(1, st.t1 - st.t0), { ease: "linear", fill: "both" });
      if (VERTICAL && st.i > 0) {
        // the floor's picture lights up once Pip has arrived (it never slides past Pip on the way down)
        set(z, { opacity: 0 }, 0);
        anim(z, [{ opacity: 0 }, { opacity: 1 }], st.settle, 0.35, { fill: "forwards" });
      }
      st.imgZone = z;
    }
    // the sign: one board face per state, flipping when its line starts
    const sz = K.zoneBox(el, rc, "sign", "st-sign");
    if (st.cards) {
      sz.classList.add("st-cards");
      const zr = rc.zones.sign, n = st.cards.length, gap = VERTICAL ? 14 : 28, pd = VERTICAL ? 12 : 22;
      const cw = VERTICAL ? zr.w : (zr.w - gap * (n - 1)) / n;
      const ch = VERTICAL ? (zr.h - gap * (n - 1)) / n : zr.h;
      st.cards.forEach((c, k) => {
        const card = h("div", "st-card", sz);
        Object.assign(card.style, { left: (VERTICAL ? 0 : k * (cw + gap)) + "px", top: (VERTICAL ? k * (ch + gap) : 0) + "px", width: cw + "px", height: ch + "px", padding: pd + "px" });
        const tx = h("div", "st-card-tx", card, K.esc(c));
        const line = st.lines[k] && st.lines[k].tl;
        const at = line ? line.start : st.t0 + k;
        set(card, { opacity: 0 }, 0);
        anim(card, [{ opacity: 0, translate: "0 24px", rotate: k % 2 ? "2deg" : "-2deg" }, { opacity: 1, translate: "0 0", rotate: k % 2 ? "1deg" : "-1deg" }], Math.max(st.settle || st.t0, at), 0.35, { ease: "out", fill: "forwards" });
        fits.push(() => K.fitText(tx, { w: cw - 2 * pd, h: ch - 2 * pd }, VERTICAL ? "small" : { pref: 64, min: 40, max_words: 6, line_height: 1.15 }, { pad: 0 }));
      });
    } else if (st.list) {
      sz.classList.add("st-list");
      const head = h("div", "st-list-head", sz, B.lang === "hi" ? "आगे" : "Coming up");
      // the list (head included) appears once the camera has arrived, never mid-pan
      set(head, { opacity: 0 }, 0);
      anim(head, [{ opacity: 0 }, { opacity: 1 }], (st.settle || st.t0) + 0.1, 0.25, { ease: "out", fill: "forwards" });
      const rows = st.list.map((x, k) => {
        const r = h("div", "st-list-row", sz, K.esc(x));
        set(r, { opacity: 0 }, 0);
        anim(r, [{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], (st.settle || st.t0) + 0.4 + k * 0.5, 0.25, { ease: "out", fill: "forwards" });
        return r;
      });
      fits.push(() => {
        const zr = rc.zones.sign;
        const rh = (zr.h - 60) / (rows.length + 1);
        const r0 = K.fitText(head, { w: zr.w - 80, h: rh }, "small", { pad: 0 });
        for (const r of rows) K.fitText(r, { w: zr.w - 80, h: rh }, "small", { pad: 0 });
        return r0;
      });
    } else {
      st.states.forEach((s, k) => {
        const face = h("div", "st-face", sz);
        face.dataset.state = k;
        const t1 = st.states[k + 1] ? st.states[k + 1].t : Infinity;
        const tIn = k === 0 ? Math.max(st.settle || st.t0, st.t0) : s.t;
        const instant = st.i === 0 && k === 0; // the very first board is up from frame one
        set(face, { visibility: instant ? "visible" : "hidden" }, 0);
        set(face, { visibility: "visible" }, tIn);
        if (t1 !== Infinity) set(face, { visibility: "hidden" }, t1 + 0.3);
        if (!instant) anim(face, [{ opacity: 0, rotate: "x -80deg" }, { opacity: 1, rotate: "x 0deg" }], tIn, 0.32, { ease: "out", fill: "forwards" });
        if (t1 !== Infinity) anim(face, [{ opacity: 1, rotate: "x 0deg" }, { opacity: 0, rotate: "x 80deg" }], t1, 0.3, { ease: "inOut", fill: "forwards" });
        if (st.recipe === "counter" && s.num) {
          const m = String(s.big).match(/^([₹$]?[\d.,/:\-]+\*?)(.*)$/);
          const num = m ? m[1] : s.big, unit = m ? m[2].trim() : "";
          const row = h("div", "st-flips", face);
          const tiles = [...num].map((ch) => {
            const tile = h("span", "st-tile", row);
            const g = h("span", "st-tile-g", tile, K.esc(ch));
            return { tile, g, ch };
          });
          const unitEl = unit ? h("span", "st-unit", row, K.esc(unit)) : null;
          const small = s.small ? h("div", "st-small", face, K.esc(s.small)) : null;
          // flip-counter roll: digits spin through to their value on the line's start
          hook((t) => {
            if (t < tIn || t > tIn + 1.2) return;
            const u = (t - tIn) / 1.0;
            tiles.forEach((T, j) => {
              const done = u >= 0.35 + j * 0.09;
              T.g.textContent = !/\d/.test(T.ch) || done ? T.ch : String((Math.floor(t * 23 + j * 7) % 10));
            });
          });
          fits.push(() => {
            const zr = rc.zones.sign;
            const n = tiles.length;
            const uw = unit ? unit.length * 0.4 + 0.3 : 0; // the unit's width in tiles
            const tw = Math.min(VERTICAL ? 150 : 128, (zr.w - 80 - (n - 1) * 10) / (n + uw));
            const fs = Math.max(VERTICAL ? 72 : 60, Math.min(tw * 1.32, VERTICAL ? 150 : 132));
            tiles.forEach((T) => Object.assign(T.tile.style, { width: tw + "px", height: fs * 1.3 + "px", fontSize: fs + "px", lineHeight: fs * 1.3 + "px" }));
            tiles.forEach((T) => (T.g.dataset.fontFloor = "off"));
            if (unitEl) Object.assign(unitEl.style, { fontSize: Math.round(fs * 0.6) + "px", lineHeight: fs * 1.3 + "px", marginLeft: "14px" });
            if (small) return K.fitText(small, { w: zr.w - 60, h: zr.h * 0.26 }, "small", { pad: 0 });
            return { ok: true };
          });
        } else {
          const big = h("div", "st-big", face, K.esc(s.big));
          const small = s.small ? h("div", "st-small", face, K.esc(s.small)) : null;
          fits.push(() => {
            const zr = rc.zones.sign;
            const px = VERTICAL ? 30 : 40;
            const r1 = K.fitText(big, { w: zr.w - 2 * px, h: (small ? 0.6 : 0.86) * zr.h }, "big", { pad: 0 });
            if (small) K.fitText(small, { w: zr.w - 2 * px, h: 0.3 * zr.h }, "small", { pad: 0 });
            return r1;
          });
        }
        signEls.push(face);
      });
    }
  });

  /* brand mark: small, top-left (long) / centred in the top band (short); nothing else enters it */
  {
    const rc = K.recipe(stations[0].recipe);
    const bz = K.zoneBox(brandLayer, rc, "brand", "st-brand");
    const tx = h("div", "st-brand-tx", bz, K.esc(B.channel || "The Daily Brief"));
    fits.push(() => K.fitText(tx, bz, { pref: VERTICAL ? 44 : 36, min: VERTICAL ? 38 : 36, max_words: 4, line_height: 1.1 }, { pad: 0 }));
  }

  /* ---------------- ambient life + transitions ---------------- */
  {
    let a = "";
    // birds crossing (deterministic loops), a flock on pan+birds
    a += `<g class="birds">${[0, 1, 2].map((k) => `<path class="bird" style="--d:${k * 0.4}s" transform="translate(${k * 40} ${k * 18})" d="M0 0 q 12 -10 24 0 q 12 -10 24 0" stroke="${tod.dark ? "#cfd6ff" : "#33302c"}" stroke-width="4" fill="none"/>`).join("")}</g>`;
    fx.innerHTML = svg(W, H, a);
    const birds = fx.querySelector(".birds");
    hook((t) => {
      const per = 14, u = ((t + 3) % per) / per;
      birds.setAttribute("transform", `translate(${(-200 + u * (W + 400)).toFixed(1)} ${(H * (VERTICAL ? 0.1 : 0.14) + Math.sin(u * 6) * 20).toFixed(1)})`);
      birds.style.opacity = u < 0.98 ? 1 : 0;
    });
    if (tod.rain || TH.transition === "pan+rain") {
      const rain = h("div", "st-rain", stage);
      rain.dataset.zone = "bg";
      let r = "";
      for (let i = 0; i < 140; i++) r += `<line x1="${(R() * W).toFixed(0)}" y1="${(R() * H).toFixed(0)}" x2="${(R() * W).toFixed(0) * 0 + 0}" y2="0" />`;
      rain.innerHTML = svg(W, H, Array.from({ length: 140 }, () => { const x = R() * (W + 200) - 100, y = R() * H; return `<line x1="${x.toFixed(0)}" y1="${y.toFixed(0)}" x2="${(x - 10).toFixed(0)}" y2="${(y + 38).toFixed(0)}" stroke="#bcd3f0" stroke-width="2" opacity=".45"/>`; }).join(""));
      hook((t) => {
        const on = tod.rain || pans.some((p) => t > p.t0 - 0.2 && t < p.t1 + 0.4);
        rain.style.opacity = on ? 1 : 0;
        rain.style.backgroundPosition = "0 0";
        rain.firstChild.style.translate = `0 ${((t * 900) % 140).toFixed(1)}px`;
      });
    }
    if (TH.transition === "pan+tram" && !VERTICAL) {
      // a tram crosses the mid layer while the camera pans (behind the stations' zones, in the scenery)
      const tram = h("div", "st-tram", stage.insertBefore(h("div", "st-tramlayer"), view));
      tram.parentNode.dataset.zone = "bg";
      tram.innerHTML = svg(560, 150, rect(0, 20, 560, 110, P.accent2, 'rx="22"') + rect(0, 20, 560, 18, mix(P.accent2, "#000", 0.3), 'rx="9"') + Array.from({ length: 6 }, (_, k) => rect(30 + k * 88, 50, 64, 46, WIN, 'rx="6"')).join("") + circ(110, 132, 16, "#222") + circ(450, 132, 16, "#222") + rect(260, 0, 6, 22, "#333"));
      hook((t) => {
        const p = pans.find((q) => t >= q.t0 - 0.5 && t < q.t1 + 1.2);
        if (!p) return (tram.style.opacity = 0);
        const u = (t - p.t0 + 0.5) / (p.t1 - p.t0 + 1.7);
        tram.style.opacity = 1;
        tram.style.translate = `${(W + 100 - u * (W + 800)).toFixed(1)}px ${H * 0.62}px`;
      });
    }
    if (TH.transition === "pan+birds") {
      const flock = h("div", "st-flock", stage);
      flock.dataset.zone = "bg";
      flock.innerHTML = svg(W, H, Array.from({ length: 9 }, (_, k) => `<path transform="translate(${(k % 3) * 60 + k * 14} ${Math.floor(k / 3) * 34})" d="M0 0 q 10 -9 20 0 q 10 -9 20 0" stroke="${tod.dark ? "#e6e9ff" : "#2b2a28"}" stroke-width="4" fill="none"/>`).join(""));
      hook((t) => {
        const p = pans.find((q) => t >= q.t0 - 0.3 && t < q.t1 + 0.8);
        if (!p) return (flock.style.opacity = 0);
        const u = (t - p.t0 + 0.3) / (p.t1 - p.t0 + 1.1);
        flock.style.opacity = 1;
        flock.firstChild.style.translate = VERTICAL ? `${(W * 0.2 + u * W * 0.5).toFixed(1)}px ${(H * 0.1 + u * 200).toFixed(1)}px` : `${(-300 + u * (W + 500)).toFixed(1)}px ${(80 + u * 60).toFixed(1)}px`;
      });
    }
  }

  /* ambient life on the visible stations: fans bob, bulbs chase, windows flicker (pure functions of t) */
  stations.forEach((st) => {
    const fans = [...st.el.querySelectorAll(".fan")], bulbsEl = [...st.el.querySelectorAll(".bulb")], fl = [...st.el.querySelectorAll(".flick")];
    hook((t) => {
      if (t < st.t0 - 2 || t > st.t1 + 2) return;
      fans.forEach((f, k) => f.setAttribute("transform", `translate(0 ${(-Math.max(0, Math.sin(t * 3.4 + k * 1.7)) * 7).toFixed(1)})`));
      bulbsEl.forEach((b, k) => b.setAttribute("opacity", (Math.floor(t * 4) + k) % 4 === 0 ? ".45" : "1"));
      fl.forEach((w, k) => w.setAttribute("opacity", Math.sin(t * 0.9 + k * 2.3) > 0.7 ? ".25" : ".9"));
    });
  });

  /* ---------------- camera hook: layers, visible stations ---------------- */
  hook((t) => {
    const c = camAt(t);
    const off = c * SPAN;
    if (VERTICAL) {
      street.style.translate = `0 ${(-off).toFixed(2)}px`;
      far.style.translate = `0 ${(-off * 0.5).toFixed(2)}px`;
    } else {
      street.style.translate = `${(-off).toFixed(2)}px 0`;
      far.style.translate = `${(-off * CFG.camera.parallax.far).toFixed(2)}px 0`;
      mid.style.translate = `${(-off * CFG.camera.parallax.mid).toFixed(2)}px 0`;
    }
    for (const st of stations) {
      const vis = Math.abs(st.i - c) < 1;
      st.el.style.display = vis ? "block" : "none";
    }
  });

  /* ---------------- Pip ---------------- */
  const PC = CFG.pip || {};
  const pipH = VERTICAL ? PC.short_size || 264 : PC.long_size || 240;
  const pip = K.pipActor(pipLayer, { height: pipH, outfit: TH.outfit });

  await K.ready();
  window.__fitResults = fits.map((f) => f());

  // Pip's spot at each station: the free middle of its pip zone (K.mascotSpot), feet on the zone's floor
  const spotOf = (st) => {
    const z = st.rc.zones.pip;
    const used = Object.entries(st.rc.zones).filter(([k]) => !["pip", "pip_walk", "brand", "caption"].includes(k)).map(([, r]) => r);
    const sp = K.mascotSpot(used, { zone: z, size: Math.min(z.w, pipH) });
    return { x: VERTICAL ? W / 2 : sp.x, y: z.y + z.h - 2 };
  };
  const plan = { stations: [], moves: [], outro: null };
  const numRe = /\d/;
  stations.forEach((st, k) => {
    const sp = spotOf(st);
    const I = st.rc.zones.image;
    const look = I && st.image ? (I.x + I.w / 2 < sp.x ? -1 : 1) : 0;
    let fresh = false;
    const lines = st.lines.map((l) => {
      const tl = l.tl;
      const em = (tl.tokens || []).find((tk) => tk.em && numRe.test(tk.w));
      const txt = plain(l.text);
      const o = { s: tl.start, e: tl.end, names: !!(st.image && l.slot === st.image), numberAt: em ? em.s : null, question: /\?\s*$/.test(txt) || /\?["']?\s*(let's go|comment below)/i.test(txt), punch: l.mood === "punch", fresh: false };
      if (!fresh && (tl.tokens || []).some((tk) => tk.em) && st.key !== "outro") (o.fresh = true), (fresh = true);
      return o;
    });
    plan.stations.push({ t0: k ? st.settle : st.t0, t1: st.t1, x: sp.x, y: sp.y, look, kind: st.recipe, lines: lines.filter((l) => l.s >= (k ? st.settle : st.t0) - 0.01) });
    if (k) {
      const prev = plan.stations[k - 1];
      const p = pans.find((q) => q.i === k);
      if (VERTICAL) {
        // the tower: Pip walks to the stairs while the camera goes down, then back to the middle of the new floor
        const stair = 320;
        plan.moves.push({ t0: p.t0, t1: p.t1, from: { x: prev.x, y: prev.y }, to: { x: stair, y: sp.y }, lane: null });
        plan.moves.push({ t0: p.t1, t1: p.t1 + 0.7, from: { x: stair, y: sp.y }, to: { x: sp.x, y: sp.y }, lane: null });
        plan.stations[k].t0 = p.t1 + 0.7;
      } else {
        const lane = PC.walk_lane_long || { bottom: 1076, scale: 0.93 };
        plan.moves.push({ t0: p.t0, t1: p.t1, from: { x: prev.x, y: prev.y }, to: { x: sp.x, y: sp.y }, lane: { y: lane.bottom, scale: lane.scale } });
      }
    }
  });
  // outro: wave, then walk off screen at the very end
  const lastSt = plan.stations[plan.stations.length - 1];
  const end = TL.duration;
  if (stations[stations.length - 1].key === "outro" && end - lastSt.t0 > 5) {
    const exitDir = lastSt.x < W / 2 ? -1 : 1;
    plan.outro = { wave: Math.max(lastSt.t0 + 0.6, end - 5.2), exit: { t0: end - 2.0, t1: end - 0.25, from: { x: lastSt.x, y: lastSt.y }, to: { x: exitDir < 0 ? -pip.W : W + pip.W, y: lastSt.y } } };
  }
  // a hop may rise only as far as the room above Pip inside its zone (Pip's drawn top vs the zone's top)
  const hopRoom = Math.min(...stations.map((st) => st.rc.zones.pip.h)) - pipH;
  window.__pip = K.pipDirector(pip, plan, { walkFps: PC.walk_fps || 8, thinkMax: PC.think_max_s || 3, hopRoom: Math.max(0, hopRoom - 2) });
  window.__street = { theme: TH, stations: stations.map((s) => ({ key: s.key, recipe: s.recipe, image: s.image, t0: s.t0, settle: s.settle, t1: s.t1, states: s.states.map((x) => x.big) })), pipHeight: pipH };

  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
