/* Atlas template: a mission map. Pins drop, routes draw, and the camera flies between stops; each stop opens a paper dossier. */
(async function () {
  const { anim, set, loop, hook, cue, easeInOut, easeOut, prog, rand } = E;
  const { B, T, LINES, total, IMG, h, esc, icon, soft, tr, tokens, image, kenBurns } = K;
  const NS = "http://www.w3.org/2000/svg";
  const n = B.sections.length;
  const stage = K.$("#stage");
  const pad = (v) => String(v).padStart(2, "0");
  const f1 = (v) => v.toFixed(1);

  /* ================= geometry helpers ================= */
  function svg(tag, attrs, parent) {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  }
  const dms = (v, pos, neg) => {
    const a = Math.abs(v);
    const d = Math.floor(a);
    return `${d}°${pad(Math.floor((a - d) * 60))}′${v >= 0 ? pos : neg}`;
  };
  const coord = (x, y) => `${dms(48.2 - y / 300, "N", "S")} · ${dms(11.6 + x / 300, "E", "W")}`;
  function smoothClosed(pts) {
    const m = pts.length;
    let d = `M${f1(pts[0][0])},${f1(pts[0][1])}`;
    for (let i = 0; i < m; i++) {
      const p0 = pts[(i - 1 + m) % m];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % m];
      const p3 = pts[(i + 2) % m];
      d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)},${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)},${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])},${f1(p2[1])}`;
    }
    return d + "Z";
  }
  function blob(cx, cy, rx, ry, rot, seed, amp, steps = 36) {
    const r = rand(seed);
    const ph = [r() * 6.28, r() * 6.28, r() * 6.28];
    const fr = [2 + Math.floor(r() * 2), 3 + Math.floor(r() * 2), 5 + Math.floor(r() * 3)];
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const pts = [];
    for (let k = 0; k < steps; k++) {
      const a = (k / steps) * Math.PI * 2;
      const w = 1 + amp * (0.55 * Math.sin(fr[0] * a + ph[0]) + 0.3 * Math.sin(fr[1] * a + ph[1]) + 0.15 * Math.sin(fr[2] * a + ph[2]));
      const x = Math.cos(a) * rx * w;
      const y = Math.sin(a) * ry * w;
      pts.push([cx + x * c - y * s, cy + x * s + y * c]);
    }
    return smoothClosed(pts);
  }
  function curve(a, b, bend = 0.14) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    return `M${f1(a.x)},${f1(a.y)} Q${f1((a.x + b.x) / 2 - dy * bend)},${f1((a.y + b.y) / 2 + dx * bend)} ${f1(b.x)},${f1(b.y)}`;
  }
  /* dashed path drawn on from its start: dash list covering the path, then one long gap; offset driven by a hook */
  const trails = [];
  function trail(parent, d, cls, dash, gap) {
    const p = svg("path", { d, class: cls }, parent);
    const L = p.getTotalLength();
    const per = dash + gap;
    const cnt = Math.ceil(L / per) + 1;
    const arr = [];
    for (let i = 0; i < cnt; i++) arr.push(dash, i === cnt - 1 ? gap + L + per : gap);
    p.style.strokeDasharray = arr.map(f1).join(" ");
    const A = cnt * per;
    p.style.strokeDashoffset = A;
    const tr0 = { p, L, A, t0: null, dur: 1 };
    tr0.draw = (t, dur) => ((tr0.t0 = t), (tr0.dur = dur), tr0);
    trails.push(tr0);
    return tr0;
  }
  function fitView(pts, box, ext) {
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const s = Math.min((box.w - ext.l - ext.r) / (maxX - minX || 1), (box.h - ext.t - ext.b) / (maxY - minY || 1));
    const sx0 = box.x + (box.w - ((maxX - minX) * s + ext.l + ext.r)) / 2 + ext.l;
    const sy0 = box.y + (box.h - ((maxY - minY) * s + ext.t + ext.b)) / 2 + ext.t;
    return { s, cx: minX + (960 - sx0) / s, cy: minY + (540 - sy0) / s };
  }
  const PIN = (num) =>
    `<svg class="pinsvg" viewBox="-22 -58 44 60" width="44" height="60"><path d="M0,0 C-3,-12 -19,-22 -19,-38 A19,19 0 1 1 19,-38 C19,-22 3,-12 0,0Z"/>${num ? `<text x="0" y="-32">${num}</text>` : `<circle cy="-38" r="7"/>`}</svg>`;

  /* ================= layout ================= */
  const HOME = { x: 0, y: 50 };
  const TILES = { UL: [-1950, -1100], U: [0, -1100], UR: [1950, -1100], R: [1950, 0], DR: [1950, 1100], D: [0, 1100], DL: [-1950, 1100], FUR: [3900, -1100], FR: [3900, 0], FDR: [3900, 1100] };
  // up to 9 stops: the route loops clockwise around home, widening to a far-east column for long briefs
  const ORDER =
    {
      1: ["UR"],
      2: ["UL", "UR"],
      3: ["UL", "UR", "DR"],
      4: ["UL", "UR", "DR", "DL"],
      5: ["UL", "U", "UR", "DR", "DL"],
      6: ["UL", "U", "UR", "DR", "D", "DL"],
      7: ["UL", "U", "UR", "R", "DR", "D", "DL"],
      8: ["UL", "U", "UR", "FUR", "FDR", "DR", "D", "DL"],
    }[n] || ["UL", "U", "UR", "FUR", "FR", "FDR", "DR", "D", "DL"];
  const CL = { x: -1950, y: 0 };
  const LS = (sx, sy) => ({ x: CL.x - 960 + sx, y: CL.y - 540 + sy });
  /* ================= my5-v3 beats: punch stamps, Up-next cards, impact callouts, twist reveal, comment card ================= */
  const PRE = "at";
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

  /* ================= map ================= */
  const camEl = h("div", "cam", stage);
  const mapEl = h("div", "map", camEl);
  const topo = svg("svg", { class: "topo", width: 10800, height: 7200, viewBox: "-5400 -3600 10800 7200" }, mapEl);
  {
    const R = rand(42);
    let inner = "";
    [[-3700, -1900, 1500, 800, 0.3], [1500, -2400, 1500, 650, -0.2], [3500, 500, 1000, 1400, 0.4], [-1500, 2200, 1900, 700, 0.1], [-4300, 900, 650, 950, 0.2], [500, 2900, 1200, 500, 0]].forEach(([cx, cy, rx, ry, rot], k) => {
      inner += `<path class="land" d="${blob(cx, cy, rx, ry, rot, 900 + k, 0.3, 48)}"/><path class="coast" d="${blob(cx, cy, rx * 1.06, ry * 1.06, rot, 900 + k, 0.3, 48)}"/>`;
    });
    for (let k = 0; k < 30; k++) {
      const cx = -5000 + R() * 10000;
      const cy = -3300 + R() * 6600;
      const rx = 260 + R() * 620;
      const ry = rx * (0.45 + R() * 0.6);
      const rot = R() * 3.14;
      const seed = Math.floor(R() * 1e6);
      const rings = 4 + Math.floor(R() * 4);
      for (let j = 1; j <= rings; j++) inner += `<path class="${j % 3 === 0 ? "ct2" : "ct"}" d="${blob(cx, cy, (rx * j) / rings, (ry * j) / rings, rot, seed, 0.16 + 0.14 * (1 - j / rings))}"/>`;
    }
    for (let x = -5400; x <= 5400; x += 600) for (let y = -2700; y <= 3600; y += 1800) inner += `<text class="gl" x="${x + 12}" y="${y - 14}">${dms(11.6 + x / 300, "E", "W")}</text>`;
    for (let y = -3600; y <= 3600; y += 600) for (let x = -4800; x <= 5400; x += 1800) inner += `<text class="gl" x="${x + 12}" y="${y - 14}">${dms(48.2 - y / 300, "N", "S")}</text>`;
    topo.innerHTML = inner;
  }
  const routes = svg("svg", { class: "routes", width: 10800, height: 7200, viewBox: "-5400 -3600 10800 7200" }, camEl);
  const layer = (cls, z) => {
    const l = h("div", "layer " + cls, camEl);
    l.style.zIndex = z;
    return l;
  };
  const homeL = layer("l-home", 3);
  const prepL = layer("l-prep", 4);
  const lblL = layer("l-lbl", 5);
  const recL = layer("l-rec", 6);
  const cardL = layer("l-card", 7);
  const pinL = layer("l-pin", 8);
  const cs = []; // constant screen size elements (scale = 1/camera scale)
  const csEl = (parent, cls, p) => {
    const el = h("div", "cs " + cls, parent);
    el.style.left = p.x + "px";
    el.style.top = p.y + "px";
    cs.push(el);
    return el;
  };

  /* ---------- home: title cartouche, compass, postcard, glowing pin, destination box ---------- */
  const cart = h("div", "cart", homeL);
  cart.innerHTML = `<svg class="cart-fr" viewBox="0 0 940 210" width="940" height="210">
    <rect class="dr" x="3" y="3" width="934" height="204" rx="6"/><rect class="dr thin" x="15" y="15" width="910" height="180" rx="3"/>
    ${[[15, 15], [925, 15], [15, 195], [925, 195]].map(([x, y]) => `<circle class="orn" cx="${x}" cy="${y}" r="8"/>`).join("")}
    <path class="orn fill" d="M-2,105 l14,-11 l14,11 l-14,11z"/><path class="orn fill" d="M914,105 l14,-11 l14,11 l-14,11z"/></svg>`;
  const cartK = h("div", "cart-k", cart, `${esc(tr("Field edition"))} · ${esc(B.topic)}`);
  const cartT = h("div", "cart-t", cart);
  const cartChars = K.letters(cartT, B.channel);
  const cartS = h("div", "cart-s", cart, esc(B.date));

  const comp = h("div", "compass", homeL);
  {
    let tk = "";
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const r2 = i % 9 === 0 ? 124 : 114;
      tk += `<line x1="${f1(Math.cos(a) * 106)}" y1="${f1(Math.sin(a) * 106)}" x2="${f1(Math.cos(a) * r2)}" y2="${f1(Math.sin(a) * r2)}"/>`;
    }
    const point = (a, L, w) => {
      const tip = [Math.cos(a) * L, Math.sin(a) * L];
      const l = [Math.cos(a - Math.PI / 2) * w, Math.sin(a - Math.PI / 2) * w];
      const r = [Math.cos(a + Math.PI / 2) * w, Math.sin(a + Math.PI / 2) * w];
      return `<path class="sa" d="M0,0L${f1(l[0])},${f1(l[1])}L${f1(tip[0])},${f1(tip[1])}Z"/><path class="sb" d="M0,0L${f1(r[0])},${f1(r[1])}L${f1(tip[0])},${f1(tip[1])}Z"/>`;
    };
    let star = "";
    for (let k = 0; k < 4; k++) star += point((k * Math.PI) / 2 + Math.PI / 4, 62, 10);
    for (let k = 0; k < 4; k++) star += point((k * Math.PI) / 2 - Math.PI / 2, 98, 15);
    comp.innerHTML = `<svg viewBox="-150 -150 300 300" width="300" height="300"><circle class="cr" r="128"/><circle class="cr thin" r="104"/><circle class="cr thin" r="40"/>
      <g class="ticks">${tk}</g><g class="star">${star}<circle class="hub" r="7"/></g><text class="cn" x="0" y="-133">N</text></svg>`;
  }
  const compRings = K.$$(".cr", comp);
  const compTicks = K.$$(".ticks line", comp);
  const compStar = K.$(".star", comp);

  let post = null;
  if (IMG.topic) {
    post = h("div", "post", homeL);
    post._img = image("topic", post, "post-img", { credit: false });
    h("div", "post-cap", post, esc(B.topic));
  } else {
    post = h("div", "pmark", homeL);
    const ring = `${B.channel} · ${B.dateShort} · ${B.topic} · `.toUpperCase();
    post.innerHTML = `<svg viewBox="-130 -130 260 260" width="260" height="260"><defs><path id="pmp" d="M0,0 m-96,0 a96,96 0 1,1 192,0 a96,96 0 1,1 -192,0"/></defs>
      <circle r="122" class="o"/><circle r="112" class="o thin"/><circle r="74" class="o thin"/><text><textPath href="#pmp">${esc(ring)}</textPath></text>
      <text class="c" y="10">${esc(B.dateShort)}</text></svg>`;
  }

  const hpin = csEl(homeL, "hpin", HOME);
  const hpinIn = h("div", "hpin-in", hpin);
  const hRings = [0, 1, 2].map(() => h("i", "ring", hpinIn));
  h("div", "glow", hpinIn);
  h("div", "dot", hpinIn);

  const dest = h("div", "dest", homeL);
  h("div", "dest-ic", dest, PIN(""));
  h("div", "dest-k", dest, esc(tr("Destination")));
  const destPh = h("div", "dest-ph", dest, esc(tr("Type a company, a market or a theme…")));
  const destTy = h("div", "dest-ty", dest);
  const destTx = h("span", "", destTy);
  const destCar = h("span", "caret", destTy);
  const destGo = h("div", "dest-go", dest, `${esc(tr("Plot route"))} <span>↵</span>`);
  const near = h("div", "near", homeL);
  h("span", "near-k", near, esc(tr("People also search")));
  const nearChips = B.suggestions.slice(0, 3).map((s) => h("span", "chip", near, esc(s)));
  const qlab = h("div", "qlab", homeL, `<div class="qk">${esc(tr("Destination"))}</div><div class="qv">${esc(B.topic)}</div>`);

  /* ---------- prep pins (one per source) ---------- */
  const srcs = [...new Set([...B.prepFeed.map((f) => f.source), ...B.sources])].filter(Boolean).slice(0, 16);
  const ppins = srcs.map((src) => {
    const w = csEl(prepL, "pp", { x: 0, y: 0 });
    const inn = h("div", "pp-in", w);
    h("div", "pp-ring", inn);
    inn.insertAdjacentHTML("beforeend", PIN(""));
    const lb = h("div", "pp-lb", inn, esc(src));
    return { w, inn, lb, src };
  });

  /* ---------- stops: marker label, marker pin, dossier card ---------- */
  const stops = B.sections.map((s, i) => {
    const tile = TILES[ORDER[i] || ORDER[ORDER.length - 1]];
    const C = { x: tile[0], y: tile[1] };
    const M = { x: C.x - 776, y: C.y - 388 };
    const lw = csEl(lblL, "mkl", M);
    const lb = h("div", "mkl-in", lw);
    lb.style.setProperty("--c", s.color);
    const slot = V3SLOTS[i];
    const th = slot ? image(slot, lb, "mk-th", { credit: false }) : null;
    if (!th) h("div", "mk-ic", lb, icon(K.KIND_ICON[s.kind]));
    const ltx = h("div", "mk-tx", lb);
    h("div", "mk-n", ltx, `${esc(tr("Stop"))} ${pad(i + 1)}`);
    h("div", "mk-b", ltx, esc(s.label));
    const pw = csEl(pinL, "mkp", M);
    const pin = h("div", "mkp-in", pw);
    const rings = [0, 1].map(() => h("i", "ring", pin));
    h("div", "shadow", pin);
    const head = h("div", "head", pin, PIN(String(i + 1)));
    const ok = h("div", "ok", pin, icon("check"));

    const card = h("div", "dossier", cardL);
    card.style.cssText = `left:${M.x - 34}px;top:${M.y - 34}px;--c:${s.color};--cs:${soft(s.color, 0.14)};--mark:${soft(s.color, 0.22)}`;
    h("div", "paper", card);
    const tag = h("div", "d-tag", card, `<b>${esc(tr("Stop"))} ${pad(i + 1)}</b><span>/ ${pad(n)}</span><em>${esc(s.label)}</em>`);
    const crd = h("div", "d-coord", card, esc(`${coord(M.x, M.y)} · ${s.meta}`));
    const stamp = h("div", "d-stamp", card, `${icon("check")}<span>${esc(tr("Covered"))}</span>`);
    const sep = h("div", "d-sep", card);
    const tx = K.sectionText(card, s);
    const bt = v3Beats(tx);
    const vis = h("div", "d-vis", card);
    const pslot = s.kind === "trends" ? "trends" : s.kind === "watch" ? "topic" : null;
    const photo = pslot && IMG[pslot] ? image(pslot, vis, "d-photo") : null;
    const items = K.buildVisual(s, vis, { chartW: 540, chartH: 150 });
    v3Shape(s, vis, items, 594);
    const progEl = h("div", "d-prog", card);
    const progFill = h("i", "", progEl);
    bt.punch.forEach((p) => v3Stamp(card, p));
    return { s, i, C, M, lw, lb, th, pw, pin, rings, head, ok, card, tag, crd, stamp, sep, tx, bt, vis, photo, items, progFill };
  });

  /* ---------- recap: waypoints + end flag ---------- */
  const recHead = h("div", "rec-h", recL);
  const rh = LS(150, 112);
  recHead.style.cssText = `left:${rh.x}px;top:${rh.y}px`;
  h("div", "rk", recHead, `${esc(tr("Route complete"))} · ${n} ${esc(tr("sections"))}`);
  h("div", "rt", recHead, `${B.takeaways.length} ${esc(tr("things to remember"))}`);
  const nt = B.takeaways.length;
  const cw = Math.min(520, (1680 - (nt - 1) * 60) / Math.max(1, nt));
  const cx0 = 960 - (nt * cw + (nt - 1) * 60) / 2;
  const wps = B.takeaways.map((l, k) => {
    const sx = cx0 + k * (cw + 60) + cw / 2;
    const P = LS(sx, k % 2 ? 380 : 410);
    const pw = csEl(pinL, "wp", P);
    const pin = h("div", "wp-in", pw);
    h("i", "ring", pin);
    h("div", "head", pin, `<svg viewBox="-20 -20 40 40" width="40" height="40"><circle r="17"/><text y="6">${k + 1}</text></svg>`);
    const c = h("div", "wpc", recL);
    const cp = LS(sx - cw / 2, 462);
    c.style.cssText = `left:${cp.x}px;top:${cp.y}px;width:${cw}px`;
    h("div", "paper", c);
    h("div", "wpc-k", c, `<b>${esc(tr("Waypoint"))} ${k + 1}</b><span>${esc(coord(P.x, P.y).split(" · ")[0])}</span>`);
    const tx = h("div", "wpc-tx", c);
    const line = LINES[l.id];
    const spans = tokens(tx, line);
    const mk = h("div", "mark", tx);
    return { P, pw, pin, c, tx, line, spans, mk };
  });
  const END = LS(Math.min(1800, cx0 + nt * (cw + 60) - 60 + 10), 350);
  const endF = csEl(pinL, "endf", END);
  const endIn = h("div", "endf-in", endF);
  h("i", "ring", endIn);
  endIn.insertAdjacentHTML("beforeend", `<svg viewBox="0 -76 60 80" width="60" height="80"><rect class="pole" x="-2" y="-74" width="4" height="76"/><path class="flag" d="M2,-74 h44 l-9,13 l9,13 h-44z"/><path class="chk" d="M2,-74h11v13h-11zM24,-74h11v13h-11zM13,-61h11v13h-11z"/></svg>`);

  const host = K.mascot(stage, { size: 200 }); // screen space: always on top of the map, placed from the camera state

  /* ---------- route geometry ---------- */
  const planSeg = [];
  const progSeg = [];
  stops.forEach((st, i) => {
    const a = i ? stops[i - 1].M : HOME;
    const d = curve(a, st.M, (i % 2 ? 1 : -1) * 0.12);
    planSeg.push(trail(routes, d, "rt-plan", 24, 20));
  });
  stops.forEach((st, i) => {
    const a = i ? stops[i - 1].M : HOME;
    progSeg.push(trail(routes, curve(a, st.M, (i % 2 ? 1 : -1) * 0.12), "rt-prog", 24, 20));
  });
  const recPts = [stops[n - 1].M, ...wps.map((w) => w.P), END];
  const recSeg = recPts.slice(1).map((p, k) => trail(routes, curve(recPts[k], p, k === 0 ? 0.1 : -0.12), "rt-prog", 24, 20));

  /* ================= screen UI ================= */
  const ui = h("div", "ui", stage);
  h("div", "u-chip", ui, `<svg class="u-comp" viewBox="-12 -12 24 24"><circle r="10.5"/><path d="M0,-9 L3,0 L0,9 L-3,0Z"/></svg><b>${esc(B.channel)}</b><span>${esc(B.topic)} · ${esc(B.dateShort)}</span>`);
  const uRight = h("div", "u-right", ui);
  const uCoord = h("div", "u-coord", uRight, "");
  const uScale = h("div", "u-scale", uRight, `<i></i><span></span>`);
  const uScaleTx = K.$("span", uScale);
  const zoomBtn = h("div", "u-zoom", uRight, `<svg class="ico" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2M8 11h6"/></svg><span>${esc(tr("Zoom out"))}</span>`);

  const legend = h("div", "legend", stage);
  h("div", "lg-k", legend, esc(tr("Legend")));
  h("div", "lg-t", legend, esc(`${tr("Plotting")} ${B.topic}`));
  const LG_IC = {
    pin: `<svg viewBox="-12 -24 24 26" width="22" height="24"><path d="M0,0 C-2,-6 -9,-10 -9,-16 A9,9 0 1 1 9,-16 C9,-10 2,-6 0,0Z" fill="currentColor"/></svg>`,
    route: `<svg viewBox="0 0 26 26" width="24" height="24"><path d="M3,21 C10,21 8,5 23,5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-dasharray="4 4" stroke-linecap="round"/></svg>`,
    search: icon("search"),
    flag: icon("flag"),
  };
  const lgRows = [
    ["pin", tr("headlines"), B.stats.headlines],
    ["route", tr("outlets"), B.stats.outlets],
    ["search", tr("searches"), B.stats.searches || B.searches.length],
    ["flag", tr("sections"), n],
  ].map(([ic, lab, val]) => {
    const r = h("div", "lg-r", legend);
    h("div", "lg-ic", r, LG_IC[ic]);
    h("div", "lg-l", r, esc(lab));
    const v = h("div", "lg-v", r, "0");
    return { r, v, val: Number(val) || 0 };
  });
  const lgBar = h("div", "lg-bar", legend);
  const lgFill = h("i", "", lgBar);
  const lgP = h("div", "lg-p", legend, "");

  const strip = h("div", "strip", stage);
  h("div", "st-tab", strip, `<span>${esc(tr("Field notes"))}</span><b>${esc(B.host)}</b>`);
  const capBox = h("div", "st-cap", strip);
  const idle = h("div", "st-idle", capBox, `${esc(tr("Destination"))} · ${esc(B.topic)} · ${esc(B.dateShort)}`);

  const sub = h("div", "subw", stage);
  const subBtn = h("div", "btn", sub, `${icon("bell")}<span>${esc(tr("Subscribe"))}</span>`);
  const subOn = h("div", "btn on", sub, `${icon("check")}<span>${esc(tr("Subscribed"))}</span>`);
  const endl = h("div", "endl", stage, `${esc(tr("New brief every weekday"))} · ${esc(B.channel)}`);
  const ouL0 = T("outro").lines[0];
  const cmt = T("outro").lines.length > 2 && v3IsQuestion(ouL0) ? v3Comment(stage, ouL0) : null;
  K.particles(stage, { n: 26, min: 3, max: 8, colors: ["#efe6d2", K.ACCENT], seed: "atlas-dust", rise: 70, drift: 120, period: 11, cls: "at-dust" });
  const cur = K.cursor(stage, { label: B.host, tagColor: K.ACCENT, fill: "#efe6d2", stroke: "#0b1f2c" });
  const fade = h("div", "fade", stage);
  K.coldOpen(stage);

  /* ================= measure ================= */
  await K.ready();
  K.setRoot(camEl);
  K.fit(cartT, { min: 44, max: 92, maxW: 840, maxH: 108 });
  destTx.textContent = B.prompt;
  K.fit(destTy, { min: 20, max: 36, maxW: 680, maxH: 52 });
  destTx.textContent = "";
  K.fit(destPh, { min: 18, max: 30, maxW: 680, maxH: 48 });

  stops.forEach((st) => {
    const tx = st.tx;
    K.fitSection(tx, { titleMin: 38, titleMax: 60, titleMaxH: 210, gap: 26, bottom: 836, bodyMin: 20, bodyMax: tx.paras.length <= 2 ? 46 : 36 });
    const VH = 812;
    for (const key of ["volume", "income", "photo", "range", "why"]) {
      if (st.vis.scrollHeight <= VH) break;
      if (key === "photo") {
        if (st.photo) (st.photo.el.remove(), (st.photo = null));
        continue;
      }
      const it = st.items[key];
      if (it) (it.el.remove(), delete st.items[key]);
    }
    if (st.vis.scrollHeight > VH) K.fitBox(st.vis, VH);
    else st.vis.style.justifyContent = "center";
    v3Fit(st.items);
    st.bt.punch.forEach((p) => K.fit(p.stamp.stk, { min: 50, max: 120, maxW: 1100, maxH: 360 }));
    K.measureText(tx);
    Object.values(st.items).forEach((it) => (it.rect = K.rectOf(it.el)));
  });
  wps.forEach((w) => K.fit(w.tx, { min: 24, max: 44, maxH: 250 }));
  const wpcH = Math.max(270, Math.max(...wps.map((w) => w.tx.offsetHeight)) + 128);
  wps.forEach((w) => {
    w.c.style.height = wpcH + "px";
    w.boxes = K.wordBoxes(w.spans);
    w.rect = K.rectOf(w.c);
  });
  const lbW = Math.max(...stops.map((st) => st.lb.offsetWidth));
  const zoomRect = zoomBtn.getBoundingClientRect();
  const subRect = sub.getBoundingClientRect();
  const lgRect = legend.getBoundingClientRect();
  if (cmt) K.fit(cmt.tx, { min: 22, max: 32, maxH: 124 });
  const cmtLike = cmt ? cmt.like.getBoundingClientRect() : null;

  /* prep pins: best-candidate placement in screen space of the prep view, then mapped onto the map */
  const PV = { s: 0.62, cx: 170, cy: 30 };
  const toScr = (v, p) => ({ x: 960 + (p.x - v.cx) * v.s, y: 540 + (p.y - v.cy) * v.s });
  const toCan = (v, x, y) => ({ x: v.cx + (x - 960) / v.s, y: v.cy + (y - 540) / v.s });
  {
    const a = toScr(PV, { x: -330, y: -200 });
    const b = toScr(PV, { x: 330, y: 190 });
    const excl = [
      { l: lgRect.left - 24, t: lgRect.top - 24, r: lgRect.right + 24, b: lgRect.bottom + 24 },
      { l: a.x, t: a.y, r: b.x, b: b.y },
    ];
    const home = toScr(PV, HOME);
    const placed = [];
    const rr = rand(1234);
    ppins.forEach((pp) => {
      const lw = pp.lb.offsetWidth;
      let best = null;
      let bestD = -1;
      let valid = 0;
      for (let k = 0; k < 600 && valid < 40; k++) {
        const x = 240 + rr() * 1190;
        const y = 160 + rr() * 700;
        const box = { l: x - 18, t: y - 50, r: x + 26 + lw, b: y + 14 };
        if (box.r > 1860) continue;
        if ([...excl, ...placed.map((q) => q.box)].some((e) => box.l < e.r + 16 && box.r > e.l - 16 && box.t < e.b + 12 && box.b > e.t - 12)) continue;
        valid++;
        const dmin = Math.min(Math.hypot(home.x - x, home.y - y) * 0.8, ...placed.map((q) => Math.hypot(q.x - x, q.y - y)));
        if (dmin > bestD) ((bestD = dmin), (best = { x, y, box }));
      }
      if (!best) return (pp.skip = true);
      placed.push(best);
      pp.p = toCan(PV, best.x, best.y);
      pp.w.style.left = pp.p.x + "px";
      pp.w.style.top = pp.p.y + "px";
    });
  }
  const pins = ppins.filter((pp) => {
    if (pp.skip) {
      pp.w.remove();
      cs.splice(cs.indexOf(pp.w), 1);
    }
    return !pp.skip;
  });
  pins.forEach((pp, k) => {
    let par = HOME;
    let dmin = Math.hypot(pp.p.x - HOME.x, pp.p.y - HOME.y);
    for (let j = 0; j < k; j++) {
      const d = Math.hypot(pp.p.x - pins[j].p.x, pp.p.y - pins[j].p.y);
      if (d < dmin) ((dmin = d), (par = pins[j].p));
    }
    pp.line = trail(routes, curve(par, pp.p, k % 2 ? 0.1 : -0.1), "rt-dot", 0.5, 17);
  });

  /* views */
  const BV = fitView([HOME, ...stops.map((st) => st.M)], { x: 70, y: 112, w: 1780, h: 790 }, { l: 90, r: lbW + 50, t: 96, b: 40 });
  const OV = fitView([HOME, ...stops.map((st) => st.M), ...wps.map((w) => w.P), END], { x: 70, y: 100, w: 1780, h: 600 }, { l: 90, r: lbW + 50, t: 96, b: 30 });

  /* ================= schedule ================= */
  const cam = K.camera(camEl, 1920, 1080, { s: 1.3, x: 960 + 110 * 1.3, y: 540 + 305 * 1.3, r: 0 });
  const go = (t, dur, s, cx, cy) => cam.to(t, dur, s, cx, cy, { clamp: false });
  const scr = (t, p) => cam.map(t, p.x, p.y);
  /* host stands at a map point (plus a screen offset) as seen when the camera move ending at t+dur is done */
  const hostAt = (t, dur, p, dx, dy, px, ease = "inOut") => {
    const q = scr(t + dur, p);
    host.place(t, dur, q.x + dx, q.y + dy, px / 200, ease);
    return host;
  };
  const mapCur = {
    to(t, d, x, y) {
      const p = cam.map(t + d, x, y);
      cur.to(t, d, p.x, p.y);
      return mapCur;
    },
  };
  // constant-size markers, labels that only read when zoomed out, dashed trails, readouts
  const lblFade = stops.map((st) => st.lw);
  hook((t) => {
    const st = cam.at(t);
    const k = (1 / st.s).toFixed(4);
    for (let i = 0; i < cs.length; i++) cs[i].style.scale = k;
    const op = (1 - prog(st.s, 0.46, 0.6)).toFixed(3);
    for (let i = 0; i < lblFade.length; i++) lblFade[i].style.opacity = op;
    for (let i = 0; i < trails.length; i++) {
      const tr0 = trails[i];
      if (tr0.t0 == null) continue;
      tr0.p.style.strokeDashoffset = (tr0.A - tr0.L * easeInOut(prog(t, tr0.t0, tr0.t0 + tr0.dur))).toFixed(1);
    }
    const cx = (960 - st.x) / st.s;
    const cy = (540 - st.y) / st.s;
    uCoord.textContent = coord(cx, cy);
    uScaleTx.textContent = "1:" + (Math.round(40 / st.s) * 1000).toLocaleString("en-US");
  });
  // a glowing traveller rides the accent route while it draws
  const trav = csEl(pinL, "trav", HOME);
  const travels = [];
  const travel = (seg, t, dur) => {
    seg.draw(t, dur);
    travels.push({ seg, t, dur });
  };
  hook((t) => {
    const k = travels.find((v) => t >= v.t - 0.05 && t <= v.t + v.dur + 0.35);
    if (!k) return (trav.style.opacity = 0);
    const q = easeInOut(prog(t, k.t, k.t + k.dur));
    const p = k.seg.p.getPointAtLength(k.seg.L * q);
    trav.style.opacity = (1 - prog(t, k.t + k.dur, k.t + k.dur + 0.35)).toFixed(3);
    trav.style.left = p.x.toFixed(1) + "px";
    trav.style.top = p.y.toFixed(1) + "px";
  });

  set(fade, { opacity: 0, visibility: "hidden" }, 0);
  [sub, endl, legend].forEach((v) => set(v, { opacity: 0, visibility: "hidden" }, 0));
  set(ui, { opacity: 0 }, 0);
  set(strip, { opacity: 0, translate: "0 40px" }, 0);
  [dest, near, qlab, post, hpin].forEach((v) => set(v, { opacity: 0 }, 0));
  pins.forEach((pp) => set(pp.w, { opacity: 0 }, 0));
  stops.forEach((st) => {
    [st.lw, st.pw].forEach((v) => set(v, { visibility: "hidden" }, 0));
    set(st.card, { visibility: "hidden" }, 0);
  });
  [recHead, endF, ...wps.map((w) => w.c), ...wps.map((w) => w.pw)].forEach((v) => set(v, { visibility: "hidden" }, 0));
  loop(compStar, [{ rotate: "-3deg" }, { rotate: "3deg" }, { rotate: "-3deg" }], 0, 7);
  hRings.forEach((r, k) => loop(r, [{ scale: 0.4, opacity: 0.9 }, { scale: 3.2, opacity: 0 }], k * 0.8, 2.4, { ease: "out" }));

  /* ---------- boot: the cartouche is stamped, the compass rose draws in ---------- */
  const boot = T("boot");
  const b0 = boot.start;
  go(b0, boot.end - b0 + 0.3, 1.18, -100, -305);
  const frame = K.$$(".cart-fr .dr", cart);
  frame.forEach((r) => {
    const L = r.getTotalLength();
    r.style.strokeDasharray = L;
    anim(r, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], b0 + 0.35, 1.1, { ease: "inOut" });
  });
  anim(K.$$(".cart-fr .orn", cart), [{ opacity: 0, scale: 0 }, { opacity: 1, scale: 1 }], b0 + 0.9, 0.4, { stagger: 0.05, ease: "spring" });
  K.$$(".cart-fr .orn", cart).forEach((o) => ((o.style.transformBox = "fill-box"), (o.style.transformOrigin = "center")));
  anim(cart, [{ opacity: 0, scale: 1.55, rotate: "-4deg" }, { opacity: 1, scale: 0.97, rotate: "0.5deg", offset: 0.75 }, { opacity: 1, scale: 1, rotate: "0deg" }], b0 + 0.05, 0.42, { ease: "in" });
  cue(b0 + 0.36, "boom", 0.8);
  anim(camEl, [{ translate: "0 0" }, { translate: "9px -6px" }, { translate: "-7px 5px" }, { translate: "3px -2px" }, { translate: "0 0" }], b0 + 0.36, 0.32, { ease: "linear" });
  anim(cartChars, [{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], b0 + 0.2, 0.35, { stagger: 0.02 });
  anim([cartK, cartS], [{ opacity: 0, translate: "0 8px" }, { opacity: 1, translate: "0 0" }], b0 + 0.6, 0.5, { stagger: 0.15 });
  compRings.forEach((c, k) => {
    const L = c.getTotalLength();
    c.style.strokeDasharray = L;
    anim(c, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], b0 + 0.3 + k * 0.15, 1.2, { ease: "inOut" });
  });
  anim(compTicks, [{ opacity: 0 }, { opacity: 1 }], b0 + 0.5, 0.2, { stagger: 0.012 });
  anim(K.$$(".star path", comp), [{ opacity: 0 }, { opacity: 1 }], b0 + 0.9, 0.3, { stagger: 0.04 });
  anim(K.$(".cn", comp), [{ opacity: 0, translate: "0 10px" }, { opacity: 1, translate: "0 0" }], b0 + 1.5, 0.4);
  anim(comp, [{ rotate: "-40deg", scale: 0.8 }, { rotate: "0deg", scale: 1 }], b0 + 0.3, 1.8, { ease: "springSoft" });
  cue(b0 + 1.0, "rise", 0.5);

  /* ---------- intro: the host forms above the glowing pin; field notes strip ---------- */
  const it0 = T("intro");
  const i0 = it0.start;
  go(i0 - 0.6, 1.3, 1, 0, -10);
  anim(ui, [{ opacity: 0, translate: "0 -16px" }, { opacity: 1, translate: "0 0" }], b0 + 0.9, 0.6, { fill: "forwards" });
  anim(strip, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], i0 + 0.2, 0.6, { fill: "forwards" });
  anim(hpin, [{ opacity: 0 }, { opacity: 1 }], i0 + 0.1, 0.2, { fill: "forwards" });
  anim(hpinIn, [{ translate: "0 -260px", scale: 0.6 }, { translate: "0 0", scale: 1 }], i0 + 0.1, 0.7, { ease: "spring" });
  cue(i0 + 0.5, "pop", 0.7);
  host.place(0, 0.001, 960, 480, 1);
  host.assemble(i0 + 0.6);
  if (post) {
    anim(post, [{ opacity: 0, translate: "160px -60px", rotate: "18deg" }, { opacity: 1, translate: "0 0", rotate: "4deg" }], i0 + 1.2, 0.9, { ease: "springSoft", fill: "forwards" });
    if (post._img) kenBurns(post._img, i0, T("prep").start - i0 + 1, { from: 1.2, to: 1.04 });
  }
  K.captions(capBox, it0, it0.end - 0.1, "ln", { dimOpacity: 0.32 });
  const il = it0.lines;
  host.hop(il[0].start);
  if (il[1]) {
    const tk = il[1].tokens;
    host.morph(tk[Math.floor(tk.length * 0.35)].s, "news").morph(tk[Math.floor(tk.length * 0.55)].s, "search").morph(tk[Math.floor(tk.length * 0.75)].s, "chart");
  }
  if (il[2]) host.morph(il[2].start - 0.2, "owl").hop(il[2].start + 0.5);

  /* ---------- workspace: destination search on the map ---------- */
  const ws = T("workspace");
  const s0 = ws.start;
  const typing = ws.typing;
  const tStart = typing[0];
  const tEnd = typing[typing.length - 1];
  anim(dest, [{ opacity: 0, translate: "0 40px", scale: 0.94 }, { opacity: 1, translate: "0 0", scale: 1 }], s0 + 0.3, 0.7, { ease: "spring", fill: "forwards" });
  anim(near, [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], s0 + 0.8, 0.5, { fill: "forwards" });
  anim(nearChips, [{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }], s0 + 0.9, 0.4, { stagger: 0.1, ease: "spring" });
  cue(s0 + 0.35, "whoosh", 0.6);
  hostAt(s0 + 0.3, 1.1, { x: -660, y: 208 }, 0, 0, 150);
  go(tStart - 0.8, 1.0, 1.25, 0, 215);
  hostAt(tStart - 0.8, 1.0, { x: -660, y: 208 }, 0, 0, 160);
  set(destPh, { opacity: 0 }, tStart);
  typing.forEach((tt) => cue(tt, "key", 0.8));
  hook((t) => {
    let k = 0;
    while (k < typing.length && typing[k] <= t) k++;
    destTx.textContent = B.prompt.slice(0, k);
    destCar.style.opacity = t < tStart - 0.5 ? 0 : t <= tEnd + 0.5 || Math.floor(t * 2.2) % 2 === 0 ? 1 : 0;
  });
  host.morph(tStart - 0.3, "search");
  const press = tEnd + 0.45;
  anim(destGo, [{ scale: 1 }, { scale: 0.9 }, { scale: 1 }], press - 0.05, 0.3, { ease: "inOut" });
  cue(press, "click");
  K.captions(capBox, ws, T("prep").start + 0.1, "ln", { dimOpacity: 0.32 });

  /* ---------- prep: source pins drop, dotted routes link them, legend counts ---------- */
  const pr = T("prep");
  const p0 = pr.start;
  const p1 = pr.end;
  const pv0 = Math.max(p0 - 0.3, press + 0.35);
  go(pv0, 1.6, PV.s, PV.cx, PV.cy);
  cue(pv0, "whoosh", 0.7);
  anim([cart, comp, post].filter(Boolean), [{ opacity: 1 }, { opacity: 0 }], tStart - 0.8, 0.6, { fill: "forwards" });
  anim(dest, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.6 }], press + 0.2, 0.5, { ease: "in", fill: "forwards" });
  anim(near, [{ opacity: 1 }, { opacity: 0 }], press + 0.1, 0.4, { fill: "forwards" });
  anim(qlab, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], press + 0.55, 0.5, { ease: "spring", fill: "forwards" });
  hostAt(pv0, 1.6, { x: 0, y: -70 }, 0, 0, 124);
  set(legend, { visibility: "visible" }, p0 + 0.65);
  anim(legend, [{ opacity: 0, translate: "40px 0" }, { opacity: 1, translate: "0 0" }], p0 + 0.7, 0.6, { fill: "forwards" });
  const w0 = p0 + 1.4;
  const w1 = p1 - 1.3;
  const step = (w1 - w0) / Math.max(1, pins.length);
  pins.forEach((pp, k) => {
    const tk = w0 + k * step;
    set(pp.w, { opacity: 1 }, tk - 0.02);
    anim(pp.inn, [{ translate: "0 -120px", opacity: 0 }, { translate: "0 0", opacity: 1, offset: 0.6 }, { translate: "0 -14px", offset: 0.8 }, { translate: "0 0", opacity: 1 }], tk, 0.6, { ease: "out" });
    anim(K.$(".pp-ring", pp.inn), [{ scale: 0.2, opacity: 0 }, { scale: 0.3, opacity: 0.9, offset: 0.1 }, { scale: 2.6, opacity: 0 }], tk + 0.35, 0.8, { ease: "out" });
    anim(pp.lb, [{ opacity: 0, translate: "-12px 0" }, { opacity: 1, translate: "0 0" }], tk + 0.3, 0.35);
    pp.line.draw(tk - 0.05, 0.55);
    if (k % 2 === 0) cue(tk + 0.3, "blip", 0.4);
  });
  lgRows.forEach((r, k) => {
    const a = w0 + k * 0.35;
    hook((t) => (r.v.textContent = Math.round(easeOut(prog(t, a, w1)) * r.val)));
  });
  anim(lgFill, [{ scale: "0 1" }, { scale: "1 1" }], w0, w1 - w0 + 0.3, { ease: "inOut" });
  hook((t) => {
    const q = easeInOut(prog(t, w0, w1 + 0.3));
    lgP.textContent = q >= 1 ? tr("Ready") : `${tr("Plotting route")} · ${Math.round(q * 100)}%`;
  });
  cue(w1 + 0.35, "chime", 0.7);
  host.morph(w0, "news").morph(w0 + (w1 - w0) * 0.35, "search").morph(w0 + (w1 - w0) * 0.7, "chart").morph(w1 + 0.3, "check").morph(p1 - 0.3, "owl");
  K.captions(capBox, pr, T("board").start + 0.1, "ln", { dimOpacity: 0.32 });

  /* ---------- board: zoom out to the route plan; markers drop as they are named ---------- */
  const bd = T("board");
  const bb = bd.start;
  go(bb, 1.8, BV.s, BV.cx, BV.cy);
  cue(bb + 0.1, "whoosh", 0.8);
  anim(legend, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "40px 0" }], bb, 0.5, { fill: "forwards" });
  set(legend, { visibility: "hidden" }, bb + 0.55);
  pins.forEach((pp) => {
    anim(pp.lb, [{ opacity: 1 }, { opacity: 0 }], bb + 0.1, 0.5, { fill: "forwards" });
    anim(pp.w, [{ opacity: 1 }, { opacity: 0.45 }], bb + 0.2, 0.8, { fill: "forwards" });
    anim(pp.line.p, [{ opacity: 1 }, { opacity: 0.35 }], bb + 0.2, 0.8, { fill: "forwards" });
  });
  hostAt(bb, 1.8, HOME, 0, -74, 104);
  K.captions(capBox, bd, T("sec-0").start + 0.5, "ln", { dimOpacity: 0.32 });
  const L1 = bd.lines[0];
  const markT = stops.map((st, k) => {
    const mk = (L1.marks || []).find((m) => m.key === st.s.id);
    return mk && L1.tokens[mk.at] ? L1.tokens[mk.at].s : L1.start + ((k + 0.5) / n) * (L1.end - L1.start);
  });
  cur.to(bb + 1.4, 0.01, 1720, 1000).show(bb + 1.6);
  stops.forEach((st, k) => {
    const t = markT[k];
    planSeg[k].draw(t - 0.75, 0.75);
    set(st.pw, { visibility: "visible" }, t - 0.1);
    set(st.lw, { visibility: "visible" }, t - 0.1);
    anim(st.pin, [{ translate: "0 -220px", opacity: 0 }, { translate: "0 0", opacity: 1, offset: 0.55 }, { translate: "0 -22px", offset: 0.75 }, { translate: "0 0", opacity: 1 }], t - 0.1, 0.7, { ease: "out" });
    anim(st.lb, [{ opacity: 0, translate: "-20px 0", scale: 0.9 }, { opacity: 1, translate: "0 0", scale: 1 }], t + 0.25, 0.5, { ease: "spring" });
    st.rings.forEach((r, j) => loop(r, [{ scale: 0.5, opacity: 0.85 }, { scale: 3.4, opacity: 0 }], t + 0.4 + j * 1.1, 2.2, { ease: "out" }));
    if (st.th) kenBurns(st.th, t, total - t, { from: 1.25, to: 1.05 });
    cue(t + 0.25, "pop", 0.55);
    const p = scr(t, st.M);
    cur.to(t - 0.55, 0.55, p.x + 6, p.y - 30);
  });
  host.morph(L1.start + 0.2, "eye").morph(bd.end - 0.7, "owl");

  /* ---------- stops: click → fly in → dossier unfolds → read → zoom out ---------- */
  anim(strip, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 40px" }], T("sec-0").start + 0.6, 0.5, { fill: "forwards" });
  set(strip, { visibility: "hidden" }, T("sec-0").start + 1.15);
  stops.forEach((st, i) => {
    const s = st.s;
    const blk = T(`sec-${i}`);
    const S = blk.start;
    const Eend = blk.end;
    const tx = st.tx;
    travel(progSeg[i], S - 0.2, 1.1);
    cue(S, "rise", 0.35);
    const mp = scr(S + 0.75, st.M);
    cur.to(S, 0.75, mp.x + 4, mp.y - 32).click(S + 0.85);
    anim(st.head, [{ scale: 1 }, { scale: 1.3 }, { scale: 1 }], S + 0.8, 0.45, { ease: "inOut" });
    const z0 = S + 1.0;
    go(z0, 1.5, 1, st.C.x, st.C.y);
    anim(lblL, [{ opacity: 1 }, { opacity: 0 }], z0 - 0.1, 0.3, { fill: "forwards" });
    cue(z0, "whoosh", 0.9);
    set(st.card, { visibility: "visible" }, z0 + 0.3);
    anim(st.card, [{ opacity: 0, scale: 0.04 }, { opacity: 1, scale: 0.3, offset: 0.2 }, { opacity: 1, scale: 1 }], z0 + 0.35, 1.1, { ease: "out" });
    cue(z0 + 0.6, "morph", 0.5);
    const c0 = z0 + 1.1;
    anim([st.tag, st.crd], [{ opacity: 0, translate: "-16px 0" }, { opacity: 1, translate: "0 0" }], c0, 0.45, { stagger: 0.1 });
    anim(st.sep, [{ scale: "1 0" }, { scale: "1 1" }], c0, 0.9, { ease: "inOut" });
    anim(tx.titleSpans, [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "0 0" }], c0 + 0.1, 0.5, { stagger: 0.035 });
    tx.paras.forEach((p, k) => anim(p.p, [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], c0 + 0.35 + k * 0.1, 0.5));
    const kids = [...st.vis.children].filter((c) => !c.classList.contains("twist-card"));
    anim(kids, [{ opacity: 0, translate: "30px 0" }, { opacity: 1, translate: "0 0" }], c0 + 0.25, 0.55, { stagger: 0.12 });
    kids.forEach((_, k) => cue(c0 + 0.25 + k * 0.12, "pop", 0.3));
    if (st.photo) kenBurns(st.photo, c0, Eend - c0, { from: 1.2, to: 1.04 });
    const rs = tx.tLine.start;
    anim(st.progFill, [{ scale: "0 1" }, { scale: "1 1" }], rs, Math.max(0.5, Eend - 1.7 - rs), { ease: "linear" });
    K.karaokeText(tx, s.color);
    const cardX = st.M.x - 34;
    const cardY = st.M.y - 34;
    hostAt(z0, 1.5, { x: cardX + 122, y: cardY + 84 }, 0, 0, 120);
    host.morph(rs - 0.1, K.KIND_SHAPE[s.kind]);
    host.react(rs + 0.15, v3React(s));
    host.wiggle(tx.paras[1] ? tx.paras[1].line.start : tx.tLine.end);
    host.morph(Eend - 1.75, "owl");
    K.playCues(s, tx, st.items, mapCur, Eend - 1.7, { fallbackT: c0 + 0.6 });
    // punch lines: a rubber stamp slams onto the dossier
    st.bt.punch.forEach((p, k) =>
      v3PlayStamp(p.stamp, p.line, v3NextStart(blk, p.line), { host, shake: st.card, rot: k % 2 ? 5 : -7, react: s.kind === "market" && s.visual.changePct < 0 ? "oops" : ["wow", "fire", "yay"][(i + k) % 3], burst: { x: 840, y: 446 } })
    );
    if (st.bt.impact) v3ShowCard(st.bt.impact, c0 + 0.5, { from: "0 30px", sound: "pop" });
    if (st.bt.next) v3ShowCard(st.bt.next, st.bt.next.line.start - 0.3, { from: "-80px 0" });
    if (s.kind === "twist") v3Twist(st.card, s, tx, st.bt, { host, shake: st.card, burst: { x: 1340, y: 300 } });
    anim(st.stamp, [{ opacity: 0, scale: 2.2, rotate: "-20deg" }, { opacity: 1, scale: 1, rotate: "-8deg" }], Eend - 1.95, 0.3, { ease: "in" });
    cue(Eend - 1.68, "boom", 0.4);
    const ft = cur.press(Eend - 1.5, { x: zoomRect.left, y: zoomRect.top, w: zoomRect.width, h: zoomRect.height }, 0.5, 0.5, 0.5);
    anim(zoomBtn, [{ scale: 1 }, { scale: 0.92 }, { scale: 1 }], ft - 0.05, 0.25, { ease: "inOut" });
    anim(st.card, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.04 }], ft + 0.05, 0.6, { ease: "in", fill: "forwards" });
    set(st.card, { visibility: "hidden" }, ft + 0.7);
    go(ft + 0.1, 1.2, BV.s, BV.cx, BV.cy);
    cue(ft + 0.1, "whoosh", 0.7);
    hostAt(ft + 0.1, 1.2, st.M, -70, -52, 100);
    anim(lblL, [{ opacity: 0 }, { opacity: 1 }], ft + 1.0, 0.4, { fill: "forwards" });
    anim(st.ok, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], ft + 0.95, 0.4, { ease: "spring" });
    anim(st.lb, [{ opacity: 1 }, { opacity: 0.72 }], ft + 1.0, 0.4, { fill: "forwards" });
    cue(ft + 1.0, "tick", 0.6);
  });

  /* ---------- recap: the route reaches three waypoints ---------- */
  const rc = T("recap");
  const r0 = rc.start;
  const r1 = rc.end;
  travel(recSeg[0], r0 + 0.2, 1.4);
  go(r0 + 0.5, 1.7, 1, CL.x, CL.y - 40);
  anim(lblL, [{ opacity: 1 }, { opacity: 0 }], r0 + 0.4, 0.3, { fill: "forwards" });
  cue(r0 + 0.5, "whoosh", 0.8);
  set(recHead, { visibility: "visible" }, r0 + 1.3);
  anim(recHead, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], r0 + 1.4, 0.6);
  wps.forEach((w, k) => {
    const ta = r0 + 1.6 + k * 0.25;
    set(w.pw, { visibility: "visible" }, ta - 0.05);
    anim(w.pin, [{ translate: "0 -160px", opacity: 0 }, { translate: "0 0", opacity: 1, offset: 0.55 }, { translate: "0 -16px", offset: 0.75 }, { translate: "0 0", opacity: 1 }], ta, 0.65, { ease: "out" });
    loop(K.$(".ring", w.pin), [{ scale: 0.5, opacity: 0.85 }, { scale: 3, opacity: 0 }], ta + 0.5, 2.2, { ease: "out" });
    set(w.c, { visibility: "visible" }, ta + 0.1);
    w.c.style.transformOrigin = "50% 0";
    anim(w.c, [{ opacity: 0, scale: 0.3, translate: "0 -60px" }, { opacity: 1, scale: 1, translate: "0 0" }], ta + 0.15, 0.7, { ease: "springSoft" });
    cue(ta + 0.2, "pop", 0.5);
    K.karaoke(w.spans, w.boxes, w.mk, w.line, { color: "var(--accent-ink)", dim: "#b7ac94" });
    anim(w.c, [{ scale: 1 }, { scale: 1.025 }, { scale: 1 }], w.line.start - 0.1, 0.7, { ease: "inOut" });
    if (k > 0) travel(recSeg[k], w.line.start - 0.9, 0.85);
    mapCur.to(w.line.start - 0.5, 0.6, w.rect.x + w.rect.w * 0.82, w.rect.y + w.rect.h - 40);
    if (k === 0) hostAt(r0 + 0.5, 1.7, w.P, 0, -98, 120);
    else hostAt(w.line.start - 0.5, 0.7, w.P, 0, -98, 120, "springSoft");
    host.hop(w.line.start + 0.2);
  });
  const lastL = wps.length ? wps[wps.length - 1].line : null;
  const tFlag = lastL ? Math.min(r1 - 1.2, lastL.start + 1.6) : r0 + 3;
  travel(recSeg[recSeg.length - 1], tFlag, 0.8);
  set(endF, { visibility: "visible" }, tFlag + 0.6);
  anim(endIn, [{ scale: 0, rotate: "-30deg" }, { scale: 1, rotate: "0deg" }], tFlag + 0.6, 0.6, { ease: "spring" });
  loop(K.$(".ring", endIn), [{ scale: 0.5, opacity: 0.85 }, { scale: 3.4, opacity: 0 }], tFlag + 1, 2.2, { ease: "out" });
  cue(tFlag + 0.7, "chime", 0.7);
  host.morph(r0 + 1.6, "check").morph(r1 - 0.6, "owl");

  /* ---------- outro: whole route, host at the finish flag, subscribe ---------- */
  const ou = T("outro");
  const o0 = ou.start;
  go(o0, 2.0, OV.s, OV.cx, OV.cy);
  const lastO = ou.lines[ou.lines.length - 1];
  anim(lblL, [{ opacity: 0 }, { opacity: 1 }], cmt ? lastO.start - 0.2 : o0 + 1.8, 0.5, { fill: "forwards" });
  anim([recHead, ...wps.map((w) => w.c)], [{ opacity: 1 }, { opacity: 0 }], o0 + 0.1, 0.6, { fill: "forwards" });
  cue(o0, "whoosh", 0.9);
  hostAt(o0, 2.0, END, 12, -192, 170);
  set(strip, { visibility: "visible" }, o0 + 0.25);
  anim(strip, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], o0 + 0.3, 0.5, { fill: "forwards" });
  K.captions(capBox, ou, null, "ln", { dimOpacity: 0.32 });
  cur.to(o0 + 0.2, 1.0, 1500, 880);
  if (cmt) {
    v3PlayComment(cmt, lastO.start - 0.45, { host });
    cur.to(ouL0.end - 0.75, 0.6, cmtLike.left + cmtLike.width / 2, cmtLike.top + cmtLike.height / 2 + 4).click(ouL0.end - 0.1, "pop");
  }
  const last = ou.lines[ou.lines.length - 1];
  const si = last.tokens.findIndex((t) => /subscri|सब्सक्राइब/i.test(t.w));
  const subT = si >= 0 ? last.tokens[si].e : last.end;
  set([sub, endl], { visibility: "visible" }, last.start - 0.25);
  anim(sub, [{ opacity: 0, scale: 0.6, translate: "0 30px" }, { opacity: 1, scale: 1, translate: "0 0" }], last.start - 0.2, 0.6, { ease: "spring" });
  cur.to(subT - 0.6, 0.65, subRect.left + subRect.width / 2 + 50, subRect.top + subRect.height / 2 + 6).click(subT + 0.1);
  anim(subBtn, [{ opacity: 1 }, { opacity: 0 }], subT + 0.15, 0.2, { fill: "forwards" });
  anim(subOn, [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], subT + 0.15, 0.35, { ease: "spring" });
  cue(subT + 0.2, "chime", 0.8);
  host.morph(subT + 0.2, "check").hop(subT + 0.3).morph(subT + 1.3, "owl");
  anim(endl, [{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], subT + 0.6, 0.6);
  set(fade, { visibility: "visible" }, total - 0.95);
  anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.9, 0.9, { ease: "linear", fill: "forwards" });

  /* idle line in the strip whenever no caption is showing */
  const capWin = [];
  [[it0, it0.end - 0.1], [ws, T("prep").start + 0.1], [pr, T("board").start + 0.1], [bd, T("sec-0").start + 0.5], [ou, 1e9]].forEach(([blk, endT]) =>
    blk.lines.forEach((l, i) => capWin.push([l.start - 0.25, (i < blk.lines.length - 1 ? blk.lines[i + 1].start - 0.3 : endT) + 0.3]))
  );
  hook((t) => {
    let d = 1e9;
    for (const [a, b] of capWin) d = Math.min(d, t < a ? a - t : t > b ? t - b : 0);
    idle.style.opacity = (Math.min(1, d / 0.35) * 0.85).toFixed(3);
  });

  /* captions: fit every line into the strip */
  K.$$(".ln", capBox).forEach((ln) => K.fit(ln, { min: 22, max: 31, maxH: 84 }));

  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
