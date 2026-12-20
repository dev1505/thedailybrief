/* Broadcast template: a 24/7 live markets channel — studio LED walls, anchor desk, straps, stingers, double ticker.
 * Long (16:9): breaking cold open → station ident → wire search → feeds → rundown → segments → headlines → sign-off.
 * Vertical (9:16, K.VERTICAL): news-alert format — BREAKING strap, monitor, big captions, anchor pod, ticker, CTA. */
(async function () {
  const { anim, set, loop, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, LINES, total, IMG, h, esc, icon, mono, tr, image, kenBurns } = K;
  const V = K.VERTICAL;
  const stage = K.$("#stage");
  const root = h("div", "bc-root" + (V ? " bc-v" : " bc-l"), stage);
  const SECS = B.sections;
  const N = SECS.length;
  const MKT = SECS.find((s) => s.kind === "market");
  const FACTS = B.facts || [];
  const DOWN = MKT ? MKT.visual.changePct < 0 : FACTS[1] ? FACTS[1].tone === "down" : false;
  const UPC = "#27e283";
  const DNC = "#ff3d55";
  const AMBER = "#ffb020";
  const MOVEC = DOWN ? DNC : UPC;
  const TK0 = (B.ticker || [])[0];

  /* ================= small helpers ================= */
  const px = (n) => Math.round(n) + "px";
  function box(el, x, y, w, hh) {
    el.style.left = px(x);
    el.style.top = px(y);
    if (w != null) el.style.width = px(w);
    if (hh != null) el.style.height = px(hh);
    return el;
  }
  const card = (parent, x, y, w, hh, cls = "") => box(h("div", "bc-card " + cls, parent), x, y, w, hh);
  const FITS = [];
  const fitLater = (el, o) => (FITS.push([el, o]), el);
  const upper = (s) => String(s || "").toUpperCase();
  const fmtBig = (n) => (n >= 1e9 ? (n / 1e9).toFixed(1) + "B" : n >= 1e6 ? Math.round(n / 1e6) + "M" : n >= 1e3 ? Math.round(n / 1e3) + "K" : String(Math.round(n)));
  const money = (v, cur) => K.fmtMoney(v, cur);
  /* visibility as a pure function of t; "" lets a hidden parent hide its children too */
  const VIS = new Map();
  const visOf = (el) => {
    if (!VIS.has(el)) VIS.set(el, { init: true, ev: [] });
    return VIS.get(el);
  };
  const hide0 = (el) => (visOf(el).init = false);
  function showAt(el, t) {
    visOf(el).ev.push([t, true]);
  }
  function hideAt(el, t) {
    visOf(el).ev.push([t, false]);
  }
  hook((t) => {
    for (const [el, v] of VIS) {
      let on = v.init;
      let best = -Infinity;
      for (const [et, val] of v.ev) if (et <= t && et >= best) ((best = et), (on = val));
      const want = on ? "" : "hidden";
      if (el.style.visibility !== want) el.style.visibility = want;
    }
  });

  /* pictures: whole picture, frame shaped to its aspect ratio */
  const GAL = (B.gallery || []).filter((g) => IMG[g]);
  const POOL = [...new Set(["story", "topic", "trends", "market", "hq", "portrait", ...GAL, "driver-0", "driver-1", "driver-2", "person-0", "person-1", "person-2", "logo"])].filter((s) => IMG[s]);
  const firstOf = (...c) => c.find((s) => s && IMG[s]) || null;
  const anySlot = (k) => (POOL.length ? POOL[((k % POOL.length) + POOL.length) % POOL.length] : null);
  function secSlot(s, i) {
    const v = s.visual || {};
    const pref =
      {
        story: ["story", "topic"],
        market: ["market", "trends", "topic"],
        trends: ["trends", "topic"],
        profile: [v.image, "portrait", "hq", "topic", "logo"],
        people: ["person-0", "portrait"],
        gallery: [(v.items || [])[0] && v.items[0].slot],
        drivers: ["driver-0", "driver-1"],
        twist: [v.slot],
        watch: ["topic", "hq"],
        numbers: ["hq", GAL[3], "topic"],
      }[s.kind] || [];
    return firstOf(...pref) || anySlot(i + 1);
  }
  function fitAR(ar, mw, mh) {
    let w = mw;
    let hh = mw / ar;
    if (hh > mh) ((hh = mh), (w = mh * ar));
    return { w: Math.floor(w), h: Math.floor(hh) };
  }
  function pic(slot, parent, mw, mh, cls = "", o = {}) {
    const fr = h("div", "bc-frame " + cls, parent);
    if (!slot || !IMG[slot]) {
      const sz = fitAR(o.ar || 1.5, mw, mh);
      fr.style.width = px(sz.w);
      fr.style.height = px(sz.h);
      fr.classList.add("bc-ph");
      h("div", "bc-ph-in", fr, `${icon(o.icon || "chart")}<b>${esc(K.initials(B.topic))}</b>`);
      return { el: fr, img: null, w: sz.w, h: sz.h };
    }
    const sz = fitAR(K.imageAR(slot), mw, mh);
    fr.style.width = px(sz.w);
    fr.style.height = px(sz.h);
    const img = image(slot, fr, "bc-img", { credit: o.credit !== false && sz.w >= 300 });
    return { el: fr, img, w: sz.w, h: sz.h };
  }

  /* narration words */
  function karaSpans(parent, line, from = 0, to = line.tokens.length) {
    const out = [];
    for (let i = from; i < to; i++) {
      const tk = line.tokens[i];
      const sp = h("span", "tok" + (tk.em ? " em" : ""), parent);
      sp.textContent = tk.w;
      out.push(sp);
      if (i < to - 1) parent.appendChild(document.createTextNode(" "));
    }
    return out;
  }
  function karaAnim(spans, line, from = 0, o = {}) {
    spans.forEach((sp, k) => {
      const tk = line.tokens[from + k];
      anim(sp, [{ color: o.dim || "rgba(255,255,255,0.34)" }, { color: tk.em ? o.em || "#ffd43b" : o.ink || "#ffffff" }], tk.s, 0.1);
      if (o.pop) anim(sp, [{ scale: 1, translate: "0 0" }, { scale: tk.em ? 1.16 : 1.07, translate: "0 -4px" }, { scale: 1, translate: "0 0" }], tk.s, 0.26, { ease: "out" });
    });
  }
  function chunks(line, maxW, maxC) {
    const out = [];
    let cur = [];
    let chars = 0;
    line.tokens.forEach((tk, i) => {
      if (cur.length && (cur.length >= maxW || chars + tk.w.length > maxC)) ((out.push(cur), (cur = [])), (chars = 0));
      cur.push(i);
      chars += tk.w.length + 1;
      if (/[.!?:]$/.test(tk.w) && cur.length >= 3 && i < line.tokens.length - 2) ((out.push(cur), (cur = [])), (chars = 0));
    });
    if (cur.length) {
      if (cur.length === 1 && out.length && out[out.length - 1].length < maxW) out[out.length - 1].push(...cur);
      else out.push(cur);
    }
    return out.map((ix) => ({ from: ix[0], to: ix[ix.length - 1] + 1 }));
  }
  /** caption chunks for a list of lines, one visible at a time inside parent */
  function captionSet(parent, cls, lines, words, chars) {
    const caps = [];
    lines.forEach((L) => {
      if (!L || !L.tokens.length) return;
      chunks(L, words, chars).forEach((ch, k) => {
        const el = h("div", cls, parent);
        const spans = karaSpans(el, L, ch.from, ch.to);
        caps.push({ el, spans, L, from: ch.from, first: k === 0, s: L.tokens[ch.from].s, e: L.tokens[ch.to - 1].e });
      });
    });
    caps.sort((a, b) => a.s - b.s);
    return caps;
  }
  function scheduleCaps(caps, o = {}) {
    caps.forEach((c, k) => {
      const nx = caps[k + 1];
      c.tIn = c.s - (c.first ? 0.16 : 0.03);
      if (k && caps[k - 1].tOut > c.tIn - 0.1) caps[k - 1].tOut = c.tIn - 0.1;
      c.tOut = Math.min(nx ? nx.s - (nx.first ? 0.16 : 0.03) - 0.1 : Infinity, c.e + (o.hold ?? 1.4), o.endT ?? Infinity);
    });
    caps.forEach((c) => {
      hide0(c.el);
      showAt(c.el, c.tIn);
      anim(c.el, [{ opacity: 0, translate: o.dy || "0 12px", scale: o.sc0 ?? 1 }, { opacity: 1, translate: "0 0", scale: 1 }], c.tIn, 0.14);
      anim(c.el, [{ opacity: 1 }, { opacity: 0 }], c.tOut, 0.08, { fill: "forwards" });
      hideAt(c.el, c.tOut + 0.09);
      karaAnim(c.spans, c.L, c.from, o);
    });
  }

  /* ================= studio background (decorative) ================= */
  const studio = h("div", "bc-studio see-through qa-skip", root);
  h("div", "bc-st-grad", studio);
  const beams = [0, 1, 2].map((k) => h("div", "bc-beam b" + k, studio));
  const ledBack = h("div", "bc-ledback", studio);
  h("div", "bc-floor", studio);
  K.particles(studio, { n: V ? 34 : 30, kind: "bokeh", min: 6, max: 22, colors: [K.ACCENT, "#3b82ff", "#ffffff", MOVEC], seed: "bc-studio", rise: 90, drift: 120, period: 9 });
  beams.forEach((b, k) => loop(b, [{ rotate: `${-14 + k * 12}deg`, opacity: 0.35 }, { rotate: `${-4 + k * 12}deg`, opacity: 0.7 }, { rotate: `${-14 + k * 12}deg`, opacity: 0.35 }], 0, 9 + k * 2.3));
  loop(ledBack, [{ backgroundPosition: "0 0, 0 0" }, { backgroundPosition: "-480px 0, 0 -60px" }], 0, 12, { ease: "linear" });

  /* ================= LED wall (program monitor) ================= */
  function ledWall(parent, x, y, w, hh, cls = "") {
    const wall = box(h("div", "bc-wall " + cls, parent), x, y, w, hh);
    const deco = h("div", "bc-wall-deco see-through qa-skip", wall);
    const r = rand(K.hash("wall" + w));
    let d1 = "";
    let d2 = "";
    let v1 = hh * 0.55;
    let v2 = hh * 0.7;
    for (let k = 0; k <= 48; k++) {
      v1 = clamp(v1 + (r() - 0.5) * hh * 0.12, hh * 0.2, hh * 0.9);
      v2 = clamp(v2 + (r() - 0.48) * hh * 0.09, hh * 0.25, hh * 0.95);
      d1 += `${k ? "L" : "M"}${((k / 48) * w * 2).toFixed(0)},${v1.toFixed(0)}`;
      d2 += `${k ? "L" : "M"}${((k / 48) * w * 2).toFixed(0)},${v2.toFixed(0)}`;
    }
    const sv = h("div", "bc-wall-lines", deco);
    sv.innerHTML = `<svg width="${w * 2}" height="${hh}" viewBox="0 0 ${w * 2} ${hh}"><path d="${d1}" class="l1"/><path d="${d2}" class="l2"/></svg>`;
    loop(sv, [{ translate: "0 0" }, { translate: `${-w}px 0` }], 0, 26, { ease: "linear" });
    const sweep = h("div", "bc-wall-sweep", deco);
    loop(sweep, [{ translate: "-30% 0" }, { translate: "330% 0" }], 0, 7.5, { ease: "inOut" });
    h("div", "bc-wall-dots", deco);
    h("div", "bc-wall-seams", deco);
    const inner = h("div", "bc-wall-in", wall);
    return { wall, inner, deco };
  }

  /* ================= chrome: bug, LIVE, clock ================= */
  function clockText(t) {
    const s = Math.floor(9 * 3600 + 30 * 60 + 17 + t);
    const p2 = (n) => String(n).padStart(2, "0");
    return `${p2(Math.floor(s / 3600) % 24)}:${p2(Math.floor(s / 60) % 60)}:${p2(s % 60)}`;
  }
  function liveDot(el) {
    loop(el, [{ opacity: 1, scale: 1 }, { opacity: 0.25, scale: 0.7 }, { opacity: 1, scale: 1 }], 0, 1.1);
  }

  /* ================= double ticker ================= */
  function tickerRow(parent, cls, label, fill) {
    const row = h("div", "bc-trow " + cls, parent);
    const lab = h("div", "bc-tlab", row, `<span>${esc(label)}</span>`);
    const win = h("div", "bc-twin", row);
    const track = h("div", "bc-ttrack tkr", win);
    fill(track);
    return { row, lab, track };
  }
  function fillHeadlines(track) {
    const feed = (B.prepFeed || []).slice(0, 14);
    const list = feed.length ? feed : (SECS[0] && SECS[0].visual && SECS[0].visual.related) || [];
    list.forEach((f) => h("span", "bc-th", track, `<b>${esc(upper(f.source))}</b> ${esc(f.title)}<i>◆</i>`));
    if (!list.length) h("span", "bc-th", track, `<b>${esc(upper(B.channel))}</b> ${esc(B.topic)}<i>◆</i>`);
  }
  function fillPrices(track) {
    (B.ticker || []).forEach((t) =>
      h("span", "bc-tp", track, `<b>${esc(t.label)}</b>${t.value ? `<span>${esc(t.value)}</span>` : ""}${t.change != null ? `<em class="${t.change >= 0 ? "pos" : "neg"}">${t.change >= 0 ? "▲" : "▼"} ${Math.abs(t.change).toFixed(2)}%</em>` : ""}`)
    );
    (B.topics || []).slice(0, 8).forEach((t) => h("span", "bc-tt", track, `#${esc(String(t).replace(/\s+/g, ""))}`));
  }
  function startMarquee(track, speed) {
    let guard = 0;
    while (track.scrollWidth < (V ? 1500 : 2300) && guard++ < 6) track.innerHTML += track.innerHTML;
    K.marquee(track, speed);
  }

  /* ================= breaking stinger ================= */
  const stingers = [];
  function stinger(parent, t, o = {}) {
    const st = h("div", "bc-stinger stinger", parent);
    const bands = ["s0", "s1", "s2"].map((c) => h("div", "bc-sband " + c, st));
    const plate = h("div", "bc-splate", st, `<i></i><b>${esc(upper(o.label || B.channel))}</b><span>${esc(upper(o.sub || tr("Live")))}</span>`);
    hide0(st);
    showAt(st, t);
    hideAt(st, t + 1.1);
    const Wd = K.W + 900;
    bands.forEach((b, k) => anim(b, [{ translate: `${Wd}px 0` }, { translate: "0px 0", offset: 0.45 }, { translate: "0px 0", offset: 0.55 }, { translate: `${-Wd}px 0` }], t + k * 0.05, 0.95, { ease: "inOut" }));
    anim(plate, [{ opacity: 0, scale: 1.6 }, { opacity: 1, scale: 1, offset: 0.35 }, { opacity: 1, scale: 1, offset: 0.7 }, { opacity: 0, scale: 0.9 }], t + 0.22, 0.6, { ease: "out" });
    cue(t, "whoosh", 0.9);
    cue(t + 0.34, "boom", 0.35);
    stingers.push(st);
    return t + 0.5;
  }

  /* ================= kind builders (shared by 16:9 and 9:16) ================= */
  function focusRing(el) {
    return h("div", "bc-focus", el);
  }
  function hot(it, t, t2) {
    if (!it || !it.ring) return;
    anim(it.ring, [{ opacity: 0 }, { opacity: 1 }], t - 0.12, 0.25);
    anim(it.ring, [{ opacity: 1 }, { opacity: 0 }], t2, 0.3, { fill: "forwards" });
  }
  function mkItem(el, on) {
    return { el, ring: focusRing(el), on };
  }

  function bStory(s, pg, w, hh, vert) {
    const v = s.visual;
    const lead = v.lead || {};
    const items = {};
    const pics = [];
    const slot = secSlot(s, 0);
    if (!vert) {
      const colW = 610;
      const pw = w - colW - 24;
      const p = pic(slot, pg, pw, hh, "bc-ots");
      box(p.el, (pw - p.w) / 2, (hh - p.h) / 2);
      h("div", "bc-livetag", p.el, `<i></i>${esc(tr("LIVE"))}`);
      pics.push(p);
      const x = w - colW;
      const lc = card(pg, x, 0, colW, 290, "bc-lead");
      h("div", "bc-h6", lc, esc(upper(tr("Top story"))));
      const tt = h("div", "bc-lead-t", lc, esc(lead.title || s.summary || ""));
      box(tt, 24, 52, colW - 48, 170);
      fitLater(tt, { min: 20, max: 34, maxH: 170 });
      const src = h("div", "bc-src", lc);
      mono(lead.source || B.channel, src);
      h("span", "", src, `${esc(lead.source || "")} · ${esc(lead.ago || "")}`);
      const cov = card(pg, x, 306, colW, 170, "bc-cov");
      h("div", "bc-h6", cov, esc(upper(tr("Coverage"))));
      const cn = h("div", "bc-cov-n", cov, `<b>0</b><span>${esc(upper(tr("outlets")))}</span>`);
      const avs = h("div", "bc-avs", cov);
      const avEls = [lead.source, ...(v.related || []).map((r) => r.source)].filter(Boolean).slice(0, 6).map((sr) => mono(sr, avs, "mono round"));
      const why = card(pg, x, 492, colW, hh - 492, "bc-why");
      h("div", "bc-why-ic", why, icon(K.CAT_ICON[v.categoryKey || v.category] || "news"));
      h("div", "bc-why-t", why, `<span>${esc(upper(tr("Why it matters")))}</span><b>${esc(v.category || s.label)}</b>`);
      items.lead = mkItem(p.el, (t) => {
        anim(p.el, [{ scale: 1 }, { scale: 1.035 }, { scale: 1 }], t, 0.6, { ease: "inOut" });
        anim(lc, [{ translate: "0 0" }, { translate: "-8px 0" }, { translate: "0 0" }], t, 0.5);
      });
      items.coverage = mkItem(cov, (t) => {
        const b = cn.querySelector("b");
        const n = v.outlets || avEls.length;
        hook((tt) => (b.textContent = Math.round(easeOut(prog(tt, t, t + 1.1)) * n)));
        anim(avEls, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], t + 0.1, 0.35, { stagger: 0.08, ease: "spring" });
        cue(t + 0.1, "blip", 0.5);
      });
      items.why = mkItem(why, (t) => {
        anim(why.querySelector(".bc-why-ic"), [{ rotate: "-20deg", scale: 0.6 }, { rotate: "0deg", scale: 1 }], t, 0.6, { ease: "spring" });
        cue(t, "tick", 0.5);
      });
    } else {
      const capH = 196;
      const p = pic(slot, pg, w, hh - capH - 16, "bc-ots");
      box(p.el, (w - p.w) / 2, (hh - capH - 16 - p.h) / 2);
      h("div", "bc-livetag", p.el, `<i></i>${esc(tr("LIVE"))}`);
      pics.push(p);
      const badge = h("div", "bc-vbadge", p.el, `<b>0</b> ${esc(upper(tr("outlets")))}`);
      const lc = card(pg, 0, hh - capH, w, capH, "bc-lead");
      const src = h("div", "bc-src", lc);
      mono(lead.source || B.channel, src);
      h("span", "", src, `${esc(lead.source || "")} · ${esc(lead.ago || "")}`);
      const tt = box(h("div", "bc-lead-t", lc, esc(lead.title || s.summary || "")), 24, 66, w - 48, capH - 84);
      fitLater(tt, { min: 22, max: 40, maxH: capH - 84 });
      items.lead = mkItem(p.el, (t) => anim(p.el, [{ scale: 1 }, { scale: 1.03 }, { scale: 1 }], t, 0.6, { ease: "inOut" }));
      items.coverage = mkItem(badge, (t) => {
        const b = badge.querySelector("b");
        const n = v.outlets || 1;
        hook((tt) => (b.textContent = Math.round(easeOut(prog(tt, t, t + 1)) * n)));
      });
      items.why = mkItem(lc, (t) => cue(t, "tick", 0.4));
    }
    return { items, pics };
  }

  function chartCard(parent, v, x, y, w, hh, vert) {
    const c = card(parent, x, y, w, hh, "bc-chart");
    const up = v.changePct >= 0;
    const col = up ? UPC : DNC;
    const head = box(h("div", "bc-ch-head", c), 24, 16, w - 48, vert ? 84 : 92);
    h("div", "bc-ch-sym", head, `<b>${esc(v.symbol)}</b><span>${esc(upper(tr(v.seriesLabel || "Today")))}</span>`);
    const right = h("div", "bc-ch-r", head);
    const pr = h("div", "bc-ch-price", right, money(v.prevClose, v.currency));
    const pill = h("div", "bc-pill " + (up ? "up" : "down"), right, `${icon(up ? "up" : "down")}<span>0.00%</span>`);
    const pcEl = pill.querySelector("span");
    const top = vert ? 108 : 120;
    const pw = w - 48;
    const ph = hh - top - 44;
    const wrap = box(h("div", "bc-plot", c), 24, top, pw, ph);
    const pts = v.series && v.series.length > 1 ? v.series : [v.prevClose, v.price];
    const mn0 = Math.min(...pts, v.prevClose);
    const mx0 = Math.max(...pts, v.prevClose);
    const pad = (mx0 - mn0) * 0.1 || 1;
    const mn = mn0 - pad;
    const mx = mx0 + pad;
    const X = (k) => (k / (pts.length - 1)) * pw;
    const Y = (p) => ph - ((p - mn) / (mx - mn)) * ph;
    const d = pts.map((p, k) => `${k ? "L" : "M"}${X(k).toFixed(1)},${Y(p).toFixed(1)}`).join("");
    const gid = "bcg" + K.hash(v.symbol + w);
    let grid = "";
    for (let k = 1; k < 4; k++) {
      const gy = (ph * k) / 4;
      grid += `<line x1="0" x2="${pw}" y1="${gy}" y2="${gy}" class="gl"/><text x="6" y="${gy - 8}" class="gt">${esc(money(mx - ((mx - mn) * k) / 4, v.currency))}</text>`;
    }
    wrap.innerHTML = `<svg width="${pw}" height="${ph}" viewBox="0 0 ${pw} ${ph}" style="overflow:visible">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".42"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
      ${grid}<line x1="0" x2="${pw}" y1="${Y(v.prevClose)}" y2="${Y(v.prevClose)}" class="prev"/>
      <path class="area" d="${d}L${pw},${ph}L0,${ph}Z" fill="url(#${gid})"/>
      <path class="ln" d="${d}" fill="none" stroke="${col}"/></svg>`;
    const ring = h("div", "bc-pring", wrap);
    const dot = h("div", "bc-pdot", wrap);
    const tag = h("div", "bc-ptag " + (up ? "up" : "down"), wrap, money(v.prevClose, v.currency));
    ring.style.borderColor = col;
    dot.style.background = col;
    h("div", "bc-ch-note", c, `${esc(tr("Prev close"))} ${esc(money(v.prevClose, v.currency))}`);
    const it = mkItem(c, (t) => {
      const line = wrap.querySelector(".ln");
      const area = wrap.querySelector(".area");
      const L = line.getTotalLength();
      const DUR = 2.3;
      line.style.strokeDasharray = L;
      anim(line, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], t, DUR, { ease: "inOut" });
      anim(area, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], t, DUR, { ease: "inOut" });
      anim([tag, dot, ring], [{ opacity: 0 }, { opacity: 1 }], t, 0.2);
      loop(ring, [{ scale: 1, opacity: 0.9 }, { scale: 3.2, opacity: 0 }], t, 1.2, { ease: "out" });
      anim(tag, [{ scale: 1 }, { scale: 1.25 }, { scale: 1 }], t + DUR, 0.45, { ease: "out" });
      let tagW = 0;
      hook((tt) => {
        const q = easeInOut(prog(tt, t, t + DUR));
        const p = line.getPointAtLength(L * q);
        dot.style.left = ring.style.left = p.x.toFixed(1) + "px";
        dot.style.top = ring.style.top = p.y.toFixed(1) + "px";
        const idx = Math.round(q * (pts.length - 1));
        tag.textContent = money(q >= 1 ? v.price : pts[idx], v.currency);
        if (!tagW) tagW = tag.offsetWidth || 180;
        const left = p.x + 22 + tagW > pw ? p.x - 22 - tagW : p.x + 22;
        tag.style.left = left.toFixed(1) + "px";
        tag.style.top = clamp(p.y - 26, 0, ph - 52).toFixed(1) + "px";
        pr.textContent = money(lerp(v.prevClose, v.price, q), v.currency);
        pcEl.textContent = (v.changePct >= 0 ? "+" : "−") + Math.abs(lerp(0, v.changePct, q)).toFixed(2) + "%";
      });
      cue(t + 0.05, "rise", 0.7);
      cue(t + DUR, "boom", 0.4);
    });
    return it;
  }

  function bMarket(s, pg, w, hh, vert) {
    const v = s.visual;
    const items = {};
    const chartW = vert ? w : w - 520;
    const chartH = vert ? Math.round(hh * 0.62) : hh;
    items.chart = chartCard(pg, v, 0, 0, chartW, chartH, vert);
    const blocks = [];
    const rows = [{ name: v.symbol, changePct: v.changePct }, ...(v.indices || [])].slice(0, vert ? 3 : 4);
    if (v.indices && v.indices.length) blocks.push(["compare", 64 + rows.length * 46]);
    blocks.push(["range", 156]);
    if (!vert && v.volume && v.avgVolume) blocks.push(["volume", 150]);
    if (!vert && v.quarters && v.quarters.length >= 4) blocks.push(["income", 170]);
    let used = 0;
    const keep = [];
    blocks.forEach((b) => {
      if (used + b[1] + (keep.length ? 16 : 0) <= (vert ? hh - chartH - 16 : hh)) ((used += b[1] + (keep.length ? 16 : 0)), keep.push(b));
    });
    const geo = (k, hgt) => {
      if (!vert) {
        const extra = (hh - used) / keep.length;
        let y = 0;
        for (let j = 0; j < k; j++) y += keep[j][1] + extra + 16;
        return [chartW + 20, y, 500, hgt + extra];
      }
      const bw = (w - 16 * (keep.length - 1)) / keep.length;
      return [k * (bw + 16), chartH + 16, bw, hh - chartH - 16];
    };
    keep.forEach(([key, hgt], k) => {
      const [x, y, bw, bh] = geo(k, hgt);
      const c = card(pg, x, y, bw, bh, "bc-mk bc-mk-" + key);
      if (key === "compare") {
        h("div", "bc-h6", c, esc(upper(tr("Today vs the market"))));
        const mxA = Math.max(...rows.map((r) => Math.abs(r.changePct)), 0.5);
        const fills = rows.map((r, j) => {
          const row = box(h("div", "bc-cmp", c), 20, 52 + j * 46, bw - 40, 40);
          h("span", "bc-cmp-n", row, esc(r.name));
          const trk = h("div", "bc-cmp-t", row);
          h("i", "mid", trk);
          const f = h("div", "bc-cmp-f " + (r.changePct >= 0 ? "pos" : "neg"), trk);
          f.style.width = `${(Math.abs(r.changePct) / mxA) * 50}%`;
          h("span", "bc-cmp-v " + (r.changePct >= 0 ? "pos" : "neg"), row, K.fmtPct(r.changePct));
          return f;
        });
        items.compare = mkItem(c, (t) => {
          anim(fills, [{ scale: "0 1" }, { scale: "1 1" }], t, 0.7, { stagger: 0.16, ease: "out" });
          cue(t, "tick", 0.5);
        });
      } else if (key === "range") {
        const has52 = v.low52 && v.high52;
        const lo = has52 ? v.low52 : v.dayLow;
        const hi = has52 ? v.high52 : v.dayHigh;
        const pct = clamp((v.price - lo) / (hi - lo || 1), 0.02, 0.98);
        h("div", "bc-h6", c, esc(upper(tr(has52 ? "52-week range" : "Today's range"))));
        const rr = box(h("div", "bc-range", c), 22, 50, bw - 44, bh - 62);
        h("div", "bc-rtrack", rr);
        const mk = h("div", "bc-rmk", rr);
        const ml = h("div", "bc-rlab " + (pct < 0.22 ? "l" : pct > 0.78 ? "r" : "c"), mk, esc(money(v.price, v.currency)));
        mk.style.left = (pct * 100).toFixed(1) + "%";
        h("div", "bc-rlo", rr, esc(money(lo, v.currency)));
        h("div", "bc-rhi", rr, esc(money(hi, v.currency)));
        items.range = mkItem(c, (t) => {
          anim(mk, [{ left: "50%", opacity: 0 }, { opacity: 1, offset: 0.2 }, { left: (pct * 100).toFixed(1) + "%", opacity: 1 }], t, 1.2, { ease: "springSoft" });
          anim(ml, [{ scale: 0.6 }, { scale: 1 }], t + 1, 0.3, { ease: "spring" });
          cue(t + 1.1, "tick", 0.6);
        });
      } else if (key === "volume") {
        h("div", "bc-h6", c, esc(upper(tr("Volume"))));
        const mxV = Math.max(v.volume, v.avgVolume);
        const bars = [
          [tr("Today"), v.volume, true],
          [tr("30-day avg"), v.avgVolume, false],
        ].map(([lab, val, on], j) => {
          const row = box(h("div", "bc-vol", c), 20, 50 + j * 44, bw - 40, 36);
          h("span", "bc-vol-n", row, esc(upper(lab)));
          const trk = h("div", "bc-vol-t", row);
          const f = h("i", on ? "on" : "", trk);
          f.style.width = `${(val / mxV) * 100}%`;
          h("span", "bc-vol-v", row, fmtBig(val));
          return f;
        });
        items.volume = mkItem(c, (t) => anim(bars, [{ scale: "0 1" }, { scale: "1 1" }], t, 0.7, { stagger: 0.2 }));
      } else if (key === "income") {
        h("div", "bc-h6", c, esc(upper(tr("Quarterly revenue"))));
        const row = box(h("div", "bc-qbars", c), 22, 52, bw - 44, bh - 70);
        const mxq = Math.max(...v.quarters.map((q) => q.revenue || 0)) || 1;
        const qb = v.quarters.map((q) => {
          const b = h("i", "", row);
          b.style.height = `${((q.revenue || 0) / mxq) * 100}%`;
          return b;
        });
        items.income = mkItem(c, (t) => anim(qb, [{ scale: "1 0" }, { scale: "1 1" }], t, 0.6, { stagger: 0.1 }));
      }
    });
    return { items, pics: [] };
  }

  const FLAPC = "0123456789$%+-";
  function bNumbers(s, pg, w, hh, vert) {
    const stats = (s.visual.stats || []).slice(0, 6);
    const n = stats.length || 1;
    const cols = vert ? (n <= 1 ? 1 : 2) : n <= 3 ? n : n === 4 ? 2 : 3;
    const rows = Math.ceil(n / cols);
    const g = 16;
    const tw = (w - g * (cols - 1)) / cols;
    const th = (hh - g * (rows - 1)) / rows;
    const items = {};
    stats.forEach((st, k) => {
      const c = card(pg, (k % cols) * (tw + g), Math.floor(k / cols) * (th + g), tw, th, "bc-tile " + (st.tone || "flat"));
      h("div", "bc-tile-k", c, `${esc(upper(tr("Stat")))} ${String(k + 1).padStart(2, "0")}`);
      const row = box(h("div", "bc-flaps", c), 20, th * 0.24, tw - 40, th * 0.46);
      const chars = [...String(st.big)];
      const cells = chars.map((ch) => h("span", "bc-fl" + (/\s/.test(ch) ? " sp" : ""), row, /\s/.test(ch) ? "&nbsp;" : esc(ch)));
      fitLater(row, { min: 22, max: vert ? 96 : 104, maxH: th * 0.46 });
      const sm = box(h("div", "bc-tile-s", c, esc(upper(tr(st.small)))), 20, th - (vert ? 58 : 60), tw - 40, vert ? 44 : 44);
      fitLater(sm, { min: 14, max: vert ? 28 : 24, maxH: vert ? 44 : 44 });
      items[`stat-${k}`] = mkItem(c, (t) => {
        hook((tt) => {
          cells.forEach((sp, j) => {
            const ch = chars[j];
            if (/\s/.test(ch)) return;
            const settle = t + 0.2 + j * 0.07;
            const out = tt < t ? "·" : tt < settle ? FLAPC[(Math.floor(tt * 26) + j * 5) % FLAPC.length] : ch;
            if (sp.textContent !== out) sp.textContent = out;
          });
        });
        cells.forEach((sp, j) => anim(sp, [{ scale: "1 0.1" }, { scale: "1 1" }], t + 0.2 + j * 0.07 - 0.05, 0.12, { ease: "out" }));
        anim(c, [{ scale: 0.94 }, { scale: 1.03 }, { scale: 1 }], t, 0.45, { ease: "out" });
        for (let j = 0; j < Math.min(5, chars.length); j++) cue(t + 0.05 + j * 0.09, "tick", 0.35);
        c.classList.add("bc-tile-on");
      });
      items[`stat-${k}`].tone = st.tone;
      items[`stat-${k}`].cells = cells;
    });
    return { items, pics: [] };
  }

  function searchCard(parent, v, x, y, w, hh) {
    const sp = card(parent, x, y, w, hh, "bc-search");
    h("div", "bc-h6", sp, esc(upper(tr("What people search"))));
    const sb = h("div", "bc-sbox", sp, `${icon("search")}<span class="q"></span><span class="car"></span>`);
    const q = String(B.topic).toLowerCase();
    const n = Math.max(1, Math.min(4, Math.floor((hh - 140) / 46)));
    const sugg = (v.searches || []).slice(0, n).map((t) => h("div", "bc-sugg", sp, `${icon("search")}<span>${esc(t)}</span>`));
    return mkItem(sp, (t) => {
      const qq = sb.querySelector(".q");
      hook((tt) => (qq.textContent = q.slice(0, Math.floor(clamp((tt - t) / 0.06, 0, q.length)))));
      for (let k = 0; k < q.length; k += 2) cue(t + k * 0.06, "key", 0.4);
      anim(sugg, [{ opacity: 0.15, translate: "-12px 0" }, { opacity: 1, translate: "0 0" }], t + q.length * 0.06 + 0.1, 0.3, { stagger: 0.12 });
    });
  }
  function barsCard(parent, v, x, y, w, hh, nMax) {
    const c = card(parent, x, y, w, hh, "bc-bars");
    h("div", "bc-h6", c, esc(upper(tr("Mentions across {n} headlines").replace("{n}", v.total))));
    const th = (v.themes || []).slice(0, nMax);
    const max = Math.max(1, ...th.map((t) => t.count));
    const rh = Math.min(96, (hh - 64) / Math.max(1, th.length));
    const rows = th.map((t, k) => {
      const r = box(h("div", "bc-bar", c), 22, 56 + k * rh, w - 44, rh - 10);
      h("span", "bc-bar-l", r, esc(t.term));
      const trk = h("div", "bc-bar-t", r);
      const f = h("i", k === 0 ? "top" : "", trk);
      f.style.width = `${(t.count / max) * 100}%`;
      const nn = h("span", "bc-bar-n", r, "0");
      return { r, f, nn, count: t.count };
    });
    return {
      el: c,
      rows,
      on(t) {
        rows.forEach((r, k) => {
          anim(r.f, [{ scale: "0 1" }, { scale: "1 1" }], t + k * 0.14, 0.8, { ease: "out" });
          hook((tt) => (r.nn.textContent = Math.round(easeOut(prog(tt, t + k * 0.14, t + k * 0.14 + 0.8)) * r.count)));
        });
        cue(t, "rise", 0.4);
      },
    };
  }
  function bTrends(s, pg, w, hh, vert) {
    const v = s.visual;
    const items = {};
    const pics = [];
    const slot = firstOf("trends", "topic") || anySlot(3);
    if (!vert) {
      const bw = 790;
      const bc = barsCard(pg, v, 0, 0, bw, hh, 5);
      items.bars = mkItem(bc.el, (t) => bc.on(t));
      items["bar-0"] = mkItem(bc.el, (t) => anim(bc.rows.slice(1, 4).map((r) => r.r), [{ translate: "0 0" }, { translate: "12px 0" }, { translate: "0 0" }], t, 0.5, { stagger: 0.12 }));
      const rw = w - bw - 20;
      const p = pic(slot, pg, rw, hh * 0.56, "bc-ots");
      box(p.el, bw + 20 + (rw - p.w) / 2, 0);
      pics.push(p);
      items.search = searchCard(pg, v, bw + 20, p.h + 16, rw, hh - p.h - 16);
    } else {
      const bh = 352;
      const bc = barsCard(pg, v, 0, 0, w, bh, 4);
      items.bars = mkItem(bc.el, (t) => bc.on(t));
      items["bar-0"] = mkItem(bc.el, (t) => anim(bc.rows.slice(1).map((r) => r.r), [{ translate: "0 0" }, { translate: "12px 0" }, { translate: "0 0" }], t, 0.5, { stagger: 0.12 }));
      const p = pic(slot, pg, w, hh - bh - 16, "bc-ots");
      box(p.el, (w - p.w) / 2, bh + 16);
      pics.push(p);
      items.search = mkItem(p.el, (t) => anim(p.el, [{ scale: 1 }, { scale: 1.03 }, { scale: 1 }], t, 0.5));
    }
    return { items, pics };
  }

  function bProfile(s, pg, w, hh, vert) {
    const v = s.visual;
    const items = {};
    const pics = [];
    const slot = firstOf(v.image, "portrait", "hq", "topic", "logo") || anySlot(4);
    const facts = (v.facts || []).slice(0, vert ? 4 : 6);
    let fx = 0;
    let fy = 0;
    let fw = w;
    let fh = hh;
    if (!vert) {
      const p = pic(slot, pg, 600, hh, "bc-ots", { icon: "building" });
      box(p.el, 0, (hh - p.h) / 2);
      pics.push(p);
      fx = p.w + 24;
      fw = w - fx;
    } else {
      const p = pic(slot, pg, w, 300, "bc-ots", { icon: "building" });
      box(p.el, (w - p.w) / 2, 0);
      pics.push(p);
      fy = p.h + 16;
      fh = hh - fy;
    }
    const fc = card(pg, fx, fy, fw, fh, "bc-facts");
    let y0 = 18;
    if (v.description && !vert) {
      const dsc = box(h("div", "bc-pdesc", fc, esc(v.description)), 24, 18, fw - 48, 48);
      fitLater(dsc, { min: 16, max: 24, maxH: 48 });
      y0 = 76;
    }
    const rh = Math.min(vert ? 90 : 96, (fh - y0 - 12) / Math.max(1, facts.length));
    facts.forEach((f, k) => {
      const r = box(h("div", "bc-fact", fc), 14, y0 + k * rh, fw - 28, rh - 8);
      h("span", "bc-fact-l", r, esc(upper(tr(f.label))));
      const val = h("b", "bc-fact-v", r, esc(f.value));
      fitLater(val, { min: 15, max: vert ? 30 : 28, maxH: rh - 16 });
      items[`fact-${k}`] = mkItem(r, (t) => {
        r.classList.add("on");
        anim(r, [{ backgroundColor: "rgba(255,255,255,0)" }, { backgroundColor: "rgba(59,130,255,0.22)" }], t - 0.1, 0.3);
        anim(r, [{ translate: "-16px 0" }, { translate: "0 0" }], t - 0.1, 0.45, { ease: "spring" });
        cue(t, "tick", 0.4);
      });
    });
    items.photo = mkItem(pics[0].el, () => {});
    return { items, pics };
  }

  function bPeople(s, pg, w, hh, vert) {
    const ppl = (s.visual.people || []).slice(0, 6);
    const n = Math.max(1, ppl.length);
    const cols = vert ? (n <= 2 ? n : n <= 4 ? 2 : 3) : n <= 3 ? n : 3;
    const rows = Math.ceil(n / cols);
    const g = 16;
    const cw = (w - g * (cols - 1)) / cols;
    const ch = (hh - g * (rows - 1)) / rows;
    const items = {};
    const pics = [];
    ppl.forEach((pp, k) => {
      const c = card(pg, (k % cols) * (cw + g), Math.floor(k / cols) * (ch + g), cw, ch, "bc-person");
      const nameH = 74;
      if (pp.slot && IMG[pp.slot]) {
        const p = pic(pp.slot, c, cw - 20, ch - nameH - 20, "", { credit: false });
        box(p.el, (cw - p.w) / 2, 10 + (ch - nameH - 20 - p.h) / 2);
        pics.push(p);
      } else box(h("div", "bc-ini", c, esc(K.initials(pp.name))), (cw - 120) / 2, (ch - nameH - 120) / 2, 120, 120);
      const tx = box(h("div", "bc-person-t", c), 0, ch - nameH, cw, nameH);
      const nm = h("b", "", tx, esc(pp.name));
      const rl = h("span", "", tx, esc(pp.role));
      K.clampLines(nm, 1);
      K.clampLines(rl, 1);
      items[`person-${k}`] = mkItem(c, (t) => {
        anim(c, [{ scale: 0.92 }, { scale: 1.03 }, { scale: 1 }], t - 0.1, 0.5, { ease: "out" });
        cue(t, "pop", 0.4);
      });
    });
    return { items, pics };
  }

  function bGallery(s, pg, w, hh, vert) {
    const list = (s.visual.items || []).slice(0, vert ? 4 : 4);
    const items = {};
    const pics = [];
    const n = Math.max(1, list.length);
    if (!vert) {
      const g = 20;
      const cw = (w - g * (n - 1)) / n;
      const txH = 168;
      list.forEach((it, k) => {
        const c = card(pg, k * (cw + g), 0, cw, hh, "bc-gtile");
        const p = pic(it.slot && IMG[it.slot] ? it.slot : anySlot(k + 5), c, cw - 20, hh - txH - 20, "", { credit: false, icon: "image" });
        box(p.el, (cw - p.w) / 2, 10 + (hh - txH - 20 - p.h) / 2);
        pics.push(p);
        h("div", "bc-gnum", c, String(k + 1));
        const tx = box(h("div", "bc-gtx", c), 18, hh - txH + 6, cw - 36, txH - 20);
        const tt = h("b", "", tx, esc(it.title));
        fitLater(tt, { min: 17, max: 26, maxH: txH - 60 });
        h("span", "", tx, `${esc(it.source)} · ${esc(it.ago)}`);
        items[`pic-${k}`] = mkItem(c, (t) => {
          anim(c, [{ translate: "0 0" }, { translate: "0 -14px" }, { translate: "0 0" }], t - 0.1, 0.5, { ease: "out" });
          cue(t, "whoosh", 0.35);
        });
      });
    } else {
      list.forEach((it, k) => {
        const c = card(pg, 0, 0, w, hh, "bc-gslide");
        const p = pic(it.slot && IMG[it.slot] ? it.slot : anySlot(k + 5), c, w - 24, hh - 210, "", { icon: "image" });
        box(p.el, (w - p.w) / 2, 12 + (hh - 210 - p.h) / 2);
        pics.push(p);
        h("div", "bc-gnum", c, String(k + 1));
        const tx = box(h("div", "bc-gtx", c), 24, hh - 190, w - 48, 176);
        const tt = h("b", "", tx, esc(it.title));
        fitLater(tt, { min: 22, max: 40, maxH: 126 });
        h("span", "", tx, `${esc(it.source)} · ${esc(it.ago)}`);
        items[`pic-${k}`] = mkItem(c, (t) => cue(t, "whoosh", 0.35));
        items[`pic-${k}`].slide = c;
      });
    }
    return { items, pics };
  }

  function bDrivers(s, pg, w, hh, vert) {
    const v = s.visual;
    const list = (v.drivers || []).slice(0, 3);
    const items = {};
    const pics = [];
    const mh = vert ? 120 : 112;
    const area = hh - mh - 16;
    const n = Math.max(1, list.length);
    list.forEach((dv, k) => {
      const slot = IMG[`driver-${k}`] ? `driver-${k}` : anySlot(k + 2);
      const tone = dv.tone === "pressure" ? ["down", "down", "Pressure"] : dv.tone === "support" ? ["up", "up", "Support"] : ["flat", "flat", "Unclear"];
      let c;
      let tp;
      if (!vert) {
        const cw = (w - 20 * (n - 1)) / n;
        c = card(pg, k * (cw + 20), 0, cw, area, "bc-drv");
        const p = pic(slot, c, cw - 24, 210, "", { credit: false, icon: "bolt" });
        box(p.el, (cw - p.w) / 2, 12 + (210 - p.h) / 2);
        pics.push(p);
        h("div", "bc-drv-k", c, `${esc(upper(tr("Story")))} ${k + 1}`);
        const meta = box(h("div", "bc-drv-m", c), 18, 236, cw - 36, 40);
        h("span", "bc-drv-c", meta, esc(upper(dv.category)));
        tp = h("span", `bc-pill ${tone[0]}`, meta, `${icon(tone[1])}${esc(tr(tone[2]))}`);
        const tt = box(h("b", "bc-drv-t", c, esc(dv.title)), 18, 286, cw - 36, area - 286 - 52);
        fitLater(tt, { min: 17, max: 27, maxH: area - 286 - 52 });
        box(h("span", "bc-drv-s", c, `${esc(dv.source)} · ${esc(dv.ago)}`), 18, area - 42, cw - 36, 28);
      } else {
        const ch = (area - 14 * (n - 1)) / n;
        c = card(pg, 0, k * (ch + 14), w, ch, "bc-drv bc-drv-v");
        const p = pic(slot, c, 260, ch - 20, "", { credit: false, icon: "bolt" });
        box(p.el, 10 + (260 - p.w) / 2, (ch - p.h) / 2);
        pics.push(p);
        const meta = box(h("div", "bc-drv-m", c), 290, 12, w - 310, 40);
        h("span", "bc-drv-c", meta, `${esc(upper(tr("Story")))} ${k + 1} · ${esc(upper(dv.category))}`);
        tp = h("span", `bc-pill ${tone[0]}`, meta, `${icon(tone[1])}${esc(tr(tone[2]))}`);
        const tt = box(h("b", "bc-drv-t", c, esc(dv.title)), 290, 58, w - 310, ch - 70);
        fitLater(tt, { min: 18, max: 30, maxH: ch - 70 });
      }
      items[`driver-${k}`] = mkItem(c, (t) => {
        anim(tp, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], t + 0.4, 0.4, { ease: "spring" });
        anim(c, [{ scale: 1 }, { scale: 1.025 }, { scale: 1 }], t - 0.1, 0.5, { ease: "inOut" });
        cue(t + 0.4, "tick", 0.5);
      });
      items[`driver-${k}`].pill = tp;
    });
    const m = card(pg, 0, hh - mh, w, mh, "bc-meter");
    h("div", "bc-h6", m, esc(upper(tr("Today's news leans"))));
    const lean = h("div", "bc-lean " + (v.lean || "mixed"), m, esc(upper(tr(v.lean || "mixed"))));
    const trk = box(h("div", "bc-mtrack", m), 24, mh - 46, w - 48, 16);
    const nd = h("div", "bc-needle", trk);
    const pos = clamp(0.5 + (v.net || 0) / 8, 0.04, 0.96);
    nd.style.left = (pos * 100).toFixed(1) + "%";
    items.meter = mkItem(m, (t) => {
      anim(nd, [{ left: "50%" }, { left: (pos * 100).toFixed(1) + "%" }], t, 1.2, { ease: "springSoft" });
      anim(lean, [{ scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1 }], t + 0.9, 0.4, { ease: "spring" });
      cue(t + 1, "tick", 0.6);
    });
    return { items, pics };
  }

  function bTwist(s, pg, w, hh, vert) {
    const v = s.visual;
    const items = {};
    const pics = [];
    const tone = v.tone || "flat";
    const fr = box(h("div", "bc-dev " + tone, pg), 0, 0, w, hh);
    const ban = box(h("div", "bc-dev-ban", fr, `<i></i><b>${esc(upper(tr("Developing story")))}</b><span>${esc(upper(tr(v.kicker || "Plot twist")))}</span>`), 0, 0, w, 70);
    const pre = h("div", "bc-dev-pre", fr, `<div class="tri">!</div><b>${esc(upper(tr("Stand by")))}</b>`);
    const slot = v.slot && IMG[v.slot] ? v.slot : firstOf("story", "topic") || anySlot(7);
    let p;
    let bigBox;
    if (!vert) {
      p = pic(slot, fr, 560, hh - 120, "bc-ots");
      box(p.el, w - 40 - p.w, 70 + (hh - 70 - p.h) / 2);
      bigBox = box(h("div", "bc-dev-txt", fr), 40, 110, w - 80 - p.w - 40, hh - 150);
    } else {
      p = pic(slot, fr, w - 60, 300, "bc-ots");
      box(p.el, (w - p.w) / 2, 92);
      bigBox = box(h("div", "bc-dev-txt", fr), 30, 92 + p.h + 20, w - 60, hh - 92 - p.h - 40);
    }
    pics.push(p);
    const bigH = vert ? Math.min(200, (hh - 92 - p.h - 40) * 0.6) : 300;
    const big = box(h("div", "bc-dev-big", bigBox, esc(v.big)), 0, 0, parseFloat(bigBox.style.width), bigH);
    fitLater(big, { min: 40, max: vert ? 150 : 210, maxH: bigH });
    const smH = vert ? (hh - 92 - p.h - 40) - bigH - 10 : 150;
    const sm = box(h("div", "bc-dev-small", bigBox, esc(v.small || "")), 0, bigH + 10, parseFloat(bigBox.style.width), smH);
    fitLater(sm, { min: 18, max: vert ? 40 : 40, maxH: smH });
    const flashFr = h("div", "bc-dev-flash see-through qa-skip", fr);
    loop(flashFr, [{ opacity: 0.2 }, { opacity: 1 }, { opacity: 0.2 }], 0, 0.9);
    items.twist = mkItem(fr, (t) => {
      hideAt(pre, t - 0.05);
      anim([big, sm, p.el], [{ opacity: 0 }, { opacity: 1 }], t - 0.05, 0.05);
      anim(big, [{ scale: 2.6, filter: "blur(14px)" }, { scale: 1, filter: "blur(0px)" }], t - 0.05, 0.4, { ease: "out" });
      anim(sm, [{ translate: "0 30px" }, { translate: "0 0" }], t + 0.25, 0.4);
      anim(p.el, [{ scale: 1.4, rotate: "4deg" }, { scale: 1, rotate: "0deg" }], t, 0.5, { ease: "spring" });
      if (/^[^\d]*[\d,]*\.?\d+[^\d]*$/.test(v.big) && /\d/.test(v.big)) K.countUp(big, v.big, t, 0.9);
      cue(t - 0.05, "boom", 1);
    });
    items.twist.pre = pre;
    items.twist.ban = ban;
    items.twist.parts = [big, sm, p.el];
    return { items, pics };
  }

  function bWatch(s, pg, w, hh, vert) {
    const v = s.visual;
    const items = {};
    const hasImpact = s.lines.some((l) => l.cue === "impact");
    const listPg = box(h("div", "bc-sub", pg), 0, 0, w, hh);
    const list = (v.items || []).slice(0, 3);
    const n = Math.max(1, list.length);
    const rh = (hh - 16 * (n - 1)) / n;
    list.forEach((it, k) => {
      const c = card(listPg, 0, k * (rh + 16), w, rh, "bc-witem");
      h("div", "bc-wnum", c, String(k + 1).padStart(2, "0"));
      const ck = h("div", "bc-wck", c, icon("check"));
      const tx = box(h("div", "bc-wtx", c), vert ? 130 : 150, 18, w - (vert ? 150 : 300), rh - 36);
      const tt = h("b", "", tx, esc(it.title));
      const bd = h("span", "", tx, esc(it.body));
      fitLater(tt, { min: 20, max: vert ? 40 : 38, maxH: (rh - 36) * 0.5 });
      K.clampLines(bd, vert ? 2 : 2);
      if (!vert) h("div", "bc-wtag", c, esc(upper(tr("On the radar"))));
      items[`watch-${k}`] = mkItem(c, (t) => {
        anim(ck, [{ opacity: 0, scale: 0.3, rotate: "-30deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], t + 0.4, 0.4, { ease: "spring" });
        cue(t + 0.4, "tick", 0.6);
      });
    });
    let impactPg = null;
    if (hasImpact) {
      impactPg = box(h("div", "bc-sub bc-impact", pg), 0, 0, w, hh);
      const coin = h("div", "bc-coin", impactPg, "$");
      const t1 = h("div", "bc-imp-h", impactPg, esc(upper(tr("Your money"))));
      const t2 = h("div", "bc-imp-s", impactPg, esc(upper(tr("Why it matters to you"))));
      const chip = TK0 ? h("div", "bc-imp-chip " + (TK0.change >= 0 ? "pos" : "neg"), impactPg, `<b>${esc(TK0.label)}</b>${TK0.value ? `<span>${esc(TK0.value)}</span>` : ""}${TK0.change != null ? `<em>${TK0.change >= 0 ? "▲" : "▼"} ${Math.abs(TK0.change).toFixed(2)}%</em>` : ""}`) : null;
      items.impact = mkItem(impactPg, (t) => {
        anim(coin, [{ scale: 0, rotate: "-200deg" }, { scale: 1, rotate: "0deg" }], t - 0.1, 0.6, { ease: "spring" });
        loop(coin, [{ rotate: "0deg" }, { rotate: "360deg" }], t + 0.6, 3.2, { ease: "linear" });
        anim(t1, [{ opacity: 0, scale: 1.8, letterSpacing: "20px" }, { opacity: 1, scale: 1, letterSpacing: "2px" }], t, 0.4, { ease: "out" });
        anim(t2, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], t + 0.25, 0.35);
        if (chip) anim(chip, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], t + 0.45, 0.4, { ease: "spring" });
        cue(t, "boom", 0.6);
      });
      items.impact.page = impactPg;
    }
    items._listPg = listPg;
    return { items, pics: [] };
  }

  const BUILD = { story: bStory, market: bMarket, numbers: bNumbers, trends: bTrends, profile: bProfile, people: bPeople, gallery: bGallery, drivers: bDrivers, twist: bTwist, watch: bWatch };
  function buildKind(s, i, pg, w, hh, vert) {
    const f = BUILD[s.kind];
    if (f && s.visual) {
      try {
        return f(s, pg, w, hh, vert);
      } catch (e) {
        console.error(e);
        pg.innerHTML = "";
      }
    }
    const p = pic(secSlot(s, i), pg, w, hh, "bc-ots");
    box(p.el, (w - p.w) / 2, (hh - p.h) / 2);
    return { items: {}, pics: [p] };
  }

  /* punch stamp + coming-up card (built per section) */
  function punchEl(parent, w, hh, line) {
    const wrap = box(h("div", "bc-punch", parent), 0, 0, w, hh);
    const strap = h("div", "bc-punch-s", wrap);
    const tx = h("div", "bc-punch-t", strap, esc(line.tokens.map((t) => t.w).join(" ")));
    tx.style.maxWidth = px(w * 0.86);
    fitLater(tx, { min: 40, max: V ? 104 : 120, maxH: V ? 300 : 260, maxW: w * 0.86 });
    hide0(wrap);
    return { wrap, strap, tx };
  }
  function nextEl(parent, w, hh, ns, vert) {
    const wrap = box(h("div", "bc-next", parent), 0, 0, w, hh);
    const label = ns ? ns.label : tr("Recap");
    const summary = ns ? ns.summary || "" : tr("Before you go");
    const slot = ns ? secSlot(ns, SECS.indexOf(ns)) : firstOf("topic", "story");
    const lab = h("div", "bc-next-lab", wrap, `<i>${icon("play")}</i><b>${esc(upper(tr("Coming up")))}</b>`);
    let p;
    let tx;
    if (!vert) {
      p = pic(slot, wrap, 560, hh - 200, "bc-ots", { credit: false });
      box(p.el, w - 40 - p.w, 140 + (hh - 180 - p.h) / 2);
      tx = box(h("div", "bc-next-tx", wrap), 40, 160, w - 120 - p.w, hh - 200);
    } else {
      p = pic(slot, wrap, w - 60, 330, "bc-ots", { credit: false });
      box(p.el, (w - p.w) / 2, 120);
      tx = box(h("div", "bc-next-tx", wrap), 30, 120 + p.h + 24, w - 60, hh - 120 - p.h - 40);
    }
    const tw = parseFloat(tx.style.width);
    const th = parseFloat(tx.style.height);
    const big = box(h("div", "bc-next-big", tx, esc(upper(label))), 0, 0, tw, th * 0.42);
    fitLater(big, { min: 28, max: vert ? 76 : 92, maxH: th * 0.42 });
    const sm = box(h("div", "bc-next-sm", tx, esc(summary)), 0, th * 0.42 + 12, tw, th * 0.58 - 12);
    fitLater(sm, { min: 16, max: vert ? 32 : 32, maxH: th * 0.58 - 12 });
    hide0(wrap);
    return { wrap, lab, p, big, sm };
  }

  /** wire a section page: cues, punch, next; returns host-reaction moments */
  function runSection(s, i, ctx) {
    const { pg, built, punchHost, w, hh, t0, t1, cur, host, fallbackT, onPoint } = ctx;
    const items = built.items;
    const lines = s.lines.map((l) => ({ ...l, L: LINES[l.id] })).filter((l) => l.L);
    const titleL = LINES[s.title.id];
    const ns = SECS[i + 1] || null;
    built.pics.forEach((p) => p.img && kenBurns(p.img, t0, t1 - t0 + 0.5));
    let lastCue = null;
    const fired = new Set();
    // section-specific page logic
    const watchList = items._listPg;
    if (watchList && items.impact) {
      const ip = items.impact.page;
      const iL = lines.find((l) => l.cue === "impact");
      const wL = lines.find((l) => /^watch-/.test(l.cue || ""));
      const switchT = wL ? wL.L.start - 0.25 : t1;
      hide0(watchList);
      hide0(ip);
      showAt(ip, iL.L.start - 0.2);
      anim(ip, [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], iL.L.start - 0.2, 0.35, { ease: "spring" });
      hideAt(ip, switchT + 0.25);
      anim(ip, [{ opacity: 1 }, { opacity: 0 }], switchT, 0.25, { fill: "forwards" });
      showAt(watchList, Math.max(fallbackT, switchT));
      anim(watchList, [{ opacity: 0, translate: "60px 0" }, { opacity: 1, translate: "0 0" }], Math.max(fallbackT, switchT), 0.45);
    }
    if (built.items["pic-0"] && built.items["pic-0"].slide) {
      // vertical gallery: one slide at a time
      const slides = Object.keys(items).filter((k) => /^pic-/.test(k)).map((k) => items[k]);
      const times = slides.map((it, k) => {
        const l = lines.find((x) => x.cue === `pic-${k}`);
        return l ? l.L.start - 0.2 : null;
      });
      let tt = fallbackT;
      slides.forEach((it, k) => {
        const a = times[k] != null ? Math.max(times[k], tt) : k === 0 ? fallbackT : null;
        if (a == null) return;
        hide0(it.slide);
        showAt(it.slide, a);
        anim(it.slide, [{ opacity: 0, translate: "80px 0" }, { opacity: 1, translate: "0 0" }], a, 0.35);
        const nxt = times.slice(k + 1).find((x) => x != null);
        if (nxt != null) hideAt(it.slide, nxt + 0.3);
        tt = a + 0.4;
      });
    }
    const twist = items.twist;
    lines.forEach((l, k) => {
      const key = l.cue;
      const ls = l.L.start;
      const nextStart = lines[k + 1] ? lines[k + 1].L.start : t1;
      if (key === "punch") {
        const pe = punchEl(punchHost, w, hh, l.L);
        const a = ls - 0.08;
        const b = Math.min(l.L.end + 0.75, nextStart - 0.12);
        showAt(pe.wrap, a);
        hideAt(pe.wrap, b + 0.2);
        anim(pe.strap, [{ opacity: 0, scale: 2.4, rotate: "-12deg" }, { opacity: 1, scale: 0.94, rotate: "-3deg", offset: 0.7 }, { opacity: 1, scale: 1, rotate: "-4deg" }], a, 0.32, { ease: "out" });
        anim(pe.strap, [{ opacity: 1 }, { opacity: 0, scale: 0.8 }], b, 0.18, { fill: "forwards" });
        anim(pg, [{ opacity: 1 }, { opacity: 0.12 }], a - 0.05, 0.15);
        anim(pg, [{ opacity: 0.12 }, { opacity: 1 }], b, 0.25, { fill: "forwards" });
        anim(ctx.shakeEl, [{ translate: "0 0" }, { translate: "12px -6px" }, { translate: "-9px 5px" }, { translate: "4px -2px" }, { translate: "0 0" }], a + 0.2, 0.3, { ease: "linear" });
        cue(a + 0.18, "boom", 0.8);
        const tone = s.kind === "market" || s.kind === "numbers" ? (DOWN ? "oops" : "money") : s.kind === "twist" ? "wow" : ["fire", "wow", "yay"][i % 3];
        host.react(ls + 0.1, tone);
        if (ctx.burstAt) ctx.burstAt(ls + 0.2, s.kind === "market" || s.kind === "numbers" ? MOVEC : AMBER);
        lastCue = key;
        return;
      }
      if (key === "next") {
        const ne = nextEl(punchHost, w, hh, ns, V);
        const a = ls - 0.15;
        showAt(ne.wrap, a);
        anim(ne.wrap, [{ opacity: 0, clipPath: "inset(0 0 0 100%)" }, { opacity: 1, clipPath: "inset(0 0 0 0%)" }], a, 0.45, { ease: "inOut" });
        anim(ne.lab, [{ translate: "-120% 0" }, { translate: "0 0" }], a + 0.2, 0.4, { ease: "spring" });
        anim(ne.big, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], a + 0.35, 0.4);
        anim(ne.sm, [{ opacity: 0 }, { opacity: 1 }], a + 0.55, 0.4);
        if (ne.p.img) kenBurns(ne.p.img, a, t1 - a + 1);
        anim(pg, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.94 }], a - 0.1, 0.3, { fill: "forwards" });
        hideAt(ne.wrap, t1);
        cue(a, "whoosh", 0.6);
        host.hop(a + 0.2);
        ctx.nextAt = a;
        lastCue = key;
        return;
      }
      const it = key && items[key];
      if (!it || key === lastCue) {
        lastCue = key;
        return;
      }
      let endT = nextStart;
      for (let j = k + 1; j < lines.length && lines[j].cue === key; j++) endT = lines[j + 1] ? lines[j + 1].L.start : t1;
      if (it !== twist) hot(it, ls, endT - 0.2);
      if (!fired.has(key)) {
        fired.add(key);
        it.on(ls);
        it._done = true;
      }
      if (onPoint && it.el) onPoint(it, ls);
      // host acts on the data
      if (/^stat-/.test(key)) host.react(ls + 0.35, it.tone === "up" ? "money" : it.tone === "down" ? "oops" : "wow");
      if (key === "chart") host.react(ls + 2.3, DOWN ? "oops" : "money");
      if (key === "impact") host.react(ls + 0.1, "money");
      if (key === "coverage") host.react(ls + 0.6, "wow");
      if (/^person-/.test(key) && k === 0) host.react(ls, "love");
      lastCue = key;
    });
    // anything never named gets revealed on its own
    Object.entries(items).forEach(([key, it]) => {
      if (key.startsWith("_") || fired.has(key) || !it.on || key === "impact") return;
      if (key === "twist") {
        it.on(titleL.end + 0.4);
        return;
      }
      if (/^stat-|^watch-|^fact-|^driver-|^pic-|^person-/.test(key)) {
        // reveal leftovers after the last cued one of their kind
        const kind = key.split("-")[0];
        const cuedTimes = lines.filter((l) => (l.cue || "").startsWith(kind + "-")).map((l) => l.L.start);
        const at = cuedTimes.length ? Math.max(...cuedTimes) + 1.2 : fallbackT + 0.3 + (parseInt(key.split("-")[1], 10) || 0) * 0.35;
        it.on(Math.min(at, (ctx.nextAt || t1) - 0.6));
        return;
      }
      it.on(fallbackT);
    });
    // twist: blackout beat then slam
    if (twist) {
      const tl = lines.find((l) => l.cue === "twist");
      const tt = tl ? tl.L.start : titleL.end + 0.4;
      const blk = h("div", "bc-black", punchHost);
      box(blk, 0, 0, w, hh);
      hide0(blk);
      showAt(blk, tt - 0.95);
      anim(blk, [{ opacity: 0 }, { opacity: 0.94 }], tt - 0.95, 0.3);
      anim(blk, [{ opacity: 0.94, backgroundColor: "#000" }, { opacity: 1, backgroundColor: "#fff", offset: 0.25 }, { opacity: 0, backgroundColor: "#fff" }], tt - 0.06, 0.45, { fill: "forwards" });
      hideAt(blk, tt + 0.45);
      cue(tt - 0.9, "tick", 0.3);
      host.react(tt, "wow");
      anim(ctx.shakeEl, [{ translate: "0 0" }, { translate: "18px -10px" }, { translate: "-14px 8px" }, { translate: "8px -4px" }, { translate: "0 0" }], tt + 0.05, 0.4, { ease: "linear" });
      if (ctx.burstAt) ctx.burstAt(tt + 0.1, twist.tone === "up" ? UPC : AMBER, 30);
    }
  }

  /* ================= 16:9 ================= */
  async function long() {
    const WALL = { x: 380, y: 112, w: 1500, h: 660 };
    const PAD = 24;
    const IW = WALL.w - PAD * 2;
    const IH = WALL.h - PAD * 2;
    const LT = { x: 380, y: 786, w: 1500 };

    const shake = h("div", "bc-shake", root);
    const { wall, inner } = ledWall(shake, WALL.x, WALL.y, WALL.w, WALL.h);
    const pages = box(h("div", "bc-pages", inner), PAD, PAD, IW, IH);
    const over = box(h("div", "bc-pages bc-over", inner), PAD, PAD, IW, IH);
    const mkPage = (cls = "") => box(h("div", "bc-page " + cls, pages), 0, 0, IW, IH);

    /* chrome */
    const chrome = h("div", "bc-chrome", root);
    const bug = h("div", "bc-bug", chrome, `<div class="bc-logo">${esc(K.initials(B.channel))}</div><div class="bc-bugname"><b>${esc(upper(B.channel))}</b><span>${esc(upper(tr("Markets live")))}</span></div>`);
    const liveB = h("div", "bc-live", chrome, `<i></i><b>${esc(tr("LIVE"))}</b>`);
    liveDot(liveB.querySelector("i"));
    const clk = h("div", "bc-clock", chrome, `<span class="d">${esc(upper(B.dateShort))}</span><b>${clockText(0)}</b>`);
    const clkB = clk.querySelector("b");
    hook((t) => (clkB.textContent = clockText(t)));
    const tick = h("div", "bc-ticker", root);
    const tA = tickerRow(tick, "a", upper(tr("Breaking")), fillHeadlines);
    const tB = tickerRow(tick, "b", upper(tr("Markets")), fillPrices);

    /* anchor desk + host */
    const desk = h("div", "bc-desk", root, `<div class="bc-desk-top"></div><div class="bc-desk-front"><b>${esc(upper(B.host))}</b><span>${esc(upper(tr("Anchor")))}</span></div><div class="bc-desk-logo"></div>`);
    const spot = h("div", "bc-spot see-through qa-skip", root);
    const host = K.mascot(root, { size: 180 });
    host.el.classList.add("bc-host");
    const HX = 195;
    const HY = 688;

    /* rundown rail + pre-show pillar */
    const rail = h("div", "bc-rail", root);
    h("div", "bc-rail-h", rail, `<i></i>${esc(upper(tr("Rundown")))}`);
    const rowH = Math.min(50, (470 - 56) / N);
    const railRows = SECS.map((s, i) => {
      const r = box(h("div", "bc-rrow", rail), 0, 50 + i * rowH, 310, rowH - 4);
      h("span", "n", r, String(i + 1).padStart(2, "0"));
      const lb = h("span", "l", r, esc(s.label));
      const st = h("span", "st", r, "");
      return { r, lb, st };
    });
    const pillar = h("div", "bc-pillar", root);
    h("div", "bc-pil-h", pillar, `<i></i>${esc(upper(tr("On air")))}`);
    const pilSlot = firstOf("topic", "logo", "story");
    const pilPic = pic(pilSlot, pillar, 270, 200, "", { credit: false });
    box(pilPic.el, 20 + (270 - pilPic.w) / 2, 56 + (200 - pilPic.h) / 2);
    const eq = box(h("div", "bc-eq see-through qa-skip", pillar), 20, 276, 270, 120);
    const eqBars = Array.from({ length: 14 }, () => h("i", "", eq));
    h("div", "bc-pil-f", pillar, esc(upper(B.topic)));

    /* lower third */
    const lt = box(h("div", "bc-lt", root), LT.x, LT.y, LT.w, 182);
    const ltTop = box(h("div", "bc-lt-top", lt), 0, 0, LT.w, 84);
    const ltCap = box(h("div", "bc-lt-cap", lt), 0, 88, LT.w, 94);
    const capIn = box(h("div", "bc-cap-in", ltCap), 30, 6, LT.w - 60, 82);
    const ltRows = [];
    function ltRow(tag, title, t0, t1, line, color) {
      const r = h("div", "bc-ltrow", ltTop);
      const tg = h("div", "bc-lttag", r, `<span>${esc(upper(tag))}</span>`);
      if (color) tg.style.setProperty("--c", color);
      const tt = h("div", "bc-lttitle", r);
      let spans = null;
      if (line) spans = karaSpans(tt, line);
      else tt.textContent = title;
      ltRows.push({ r, tg, tt, spans, line, t0, t1 });
      return r;
    }

    /* ---------- pages ---------- */
    // ident (boot + intro)
    const pgIdent = mkPage("bc-ident");
    const idL = box(h("div", "bc-id-l", pgIdent), 0, 0, 640, IH);
    const idLogo = h("div", "bc-id-logo", idL, esc(K.initials(B.channel)));
    const idName = h("div", "bc-id-name", idL, esc(upper(B.channel)));
    const idSub = h("div", "bc-id-sub", idL, `<i></i>${esc(upper(tr("Markets live")))} · ${esc(upper(B.dateShort))}`);
    const idTopic = h("div", "bc-id-topic", idL, esc(B.topic));
    fitLater(idName, { min: 40, max: 92, maxH: 200, maxW: 640 });
    fitLater(idTopic, { min: 30, max: 64, maxH: 150, maxW: 640 });
    const mosaic = box(h("div", "bc-mosaic", pgIdent), 680, 0, IW - 680, IH);
    const mosSlots = [firstOf("story"), firstOf("topic", "hq"), firstOf("trends", GAL[0]), firstOf(GAL[1], "market")].filter(Boolean);
    const MW = IW - 680;
    const mosPics = mosSlots.slice(0, 4).map((sl, k) => {
      const cw = (MW - 16) / 2;
      const ch = (IH - 16) / 2;
      const cell = box(h("div", "bc-mcell", mosaic), (k % 2) * (cw + 16), Math.floor(k / 2) * (ch + 16), cw, ch);
      const p = pic(sl, cell, cw - 16, ch - 16, "", { credit: false });
      box(p.el, 8 + (cw - 16 - p.w) / 2, 8 + (ch - 16 - p.h) / 2);
      h("div", "bc-mtag", cell, `CAM ${k + 1}`);
      return { cell, p };
    });

    // wire search (workspace)
    const pgSearch = mkPage("bc-searchpg");
    h("div", "bc-sp-h", pgSearch, `${icon("search")}${esc(upper(tr("Search the wire")))}`);
    const bar = box(h("div", "bc-sbar", pgSearch), 0, 64, IW, 120);
    const barRing = h("div", "bc-sbar-ring", bar);
    const goBtn = h("div", "bc-go", bar, `<i></i>${esc(upper(tr("Go live")))}`);
    const typedBox = box(h("div", "bc-typed", bar), 40, 0, IW - 40 - 290 - 30, 120);
    const typedText = h("span", "tx", typedBox);
    const caret = h("span", "car", typedBox);
    const ph = h("div", "bc-sph", bar, esc(tr("Type a company, a market or a theme…")));
    box(ph, 40, 0, IW - 40 - 290 - 30, 120);
    h("div", "bc-sp-h2", pgSearch, esc(upper(tr("People also search"))));
    const chipsEl = box(h("div", "bc-chips", pgSearch), 0, 250, IW, 60);
    const chipEls = (B.suggestions || []).slice(0, 4).map((sg) => h("span", "bc-chip", chipsEl, `${icon("search")}${esc(sg)}`));
    const feedRow = box(h("div", "bc-feedrow", pgSearch), 0, 334, IW, IH - 334);
    const fSlots = [firstOf("topic"), firstOf("story"), firstOf("trends", "hq"), firstOf(GAL[2], "market")].filter(Boolean).slice(0, 4);
    const fW = (IW - 16 * (Math.max(1, fSlots.length) - 1)) / Math.max(1, fSlots.length);
    const feedPics = fSlots.map((sl, k) => {
      const p = pic(sl, feedRow, fW, IH - 334, "", { credit: false });
      box(p.el, k * (fW + 16) + (fW - p.w) / 2, (IH - 334 - p.h) / 2);
      return p;
    });

    // feeds (prep)
    const pgFeeds = mkPage("bc-feedspg");
    const gridW = 950;
    const fs6 = [...new Set([...GAL, ...POOL])].slice(0, 6);
    const tileW = (gridW - 32) / 3;
    const tileH = (IH - 16) / 2;
    const tiles = fs6.map((sl, k) => {
      const tl = card(pgFeeds, (k % 3) * (tileW + 16), Math.floor(k / 3) * (tileH + 16), tileW, tileH, "bc-feedtile");
      const p = pic(sl, tl, tileW - 16, tileH - 52, "", { credit: false });
      box(p.el, 8 + (tileW - 16 - p.w) / 2, 8 + (tileH - 60 - p.h) / 2);
      const lab = box(h("div", "bc-ft-lab", tl, `<i></i>${esc(upper(tr("Feed")))} ${k + 1}`), 12, tileH - 42, tileW - 24, 32);
      const conn = h("div", "bc-ft-conn", tl, esc(upper(tr("Connecting"))) + "…");
      return { tl, p, lab, conn };
    });
    const wire = card(pgFeeds, gridW + 20, 0, IW - gridW - 20, IH, "bc-wire");
    h("div", "bc-h6", wire, `${esc(upper(tr("Incoming")))} · ${esc(upper(tr("Wire")))}`);
    const wireW = IW - gridW - 20;
    const fItems = (B.prepFeed || []).slice(0, 10).map((f) => {
      const it = box(h("div", "bc-witm", wire), 14, 52, wireW - 28, 100);
      mono(f.source, it);
      const tt = h("b", "", it, esc(f.title));
      K.clampLines(tt, 2);
      h("span", "", it, `${esc(f.source)} · ${esc(f.ago)}`);
      return it;
    });
    const stats = box(h("div", "bc-wstats", wire), 14, IH - 64, wireW - 28, 50);
    const stH = h("span", "", stats, `<b>0</b> ${esc(tr("headlines"))}`);
    const stO = h("span", "", stats, `<b>0</b> ${esc(tr("outlets"))}`);

    // rundown (board)
    const pgRun = mkPage("bc-runpg");
    const listW = 900;
    h("div", "bc-run-h", pgRun, `<b>${esc(upper(tr("Tonight's rundown")))}</b><span>${esc(B.topic)} · ${esc(B.dateShort)}</span>`);
    const rRowH = Math.min(74, (IH - 64 - 6 * (N - 1)) / N);
    const runRows = SECS.map((s, i) => {
      const r = card(pgRun, 0, 64 + i * (rRowH + 6), listW, rRowH, "bc-runrow");
      r.style.setProperty("--c", s.color || K.ACCENT);
      h("div", "bc-run-n", r, String(i + 1).padStart(2, "0"));
      const tx = h("div", "bc-run-tx", r);
      h("b", "", tx, esc(upper(s.label)));
      if (rRowH >= 64) h("span", "", tx, esc(s.summary || ""));
      const st = h("div", "bc-run-st", r, esc(upper(tr("Ready"))));
      return { r, st };
    });
    const prevW = IW - listW - 24;
    const prev = card(pgRun, listW + 24, 64, prevW, IH - 64, "bc-prev");
    h("div", "bc-prev-h", prev, `<i></i>${esc(upper(tr("Preview")))}`);
    const prevItems = SECS.map((s, i) => {
      const wrap = box(h("div", "bc-prev-it", prev), 0, 0, prevW, IH - 64);
      const p = pic(secSlot(s, i), wrap, prevW - 32, IH - 64 - 190, "", { credit: false });
      box(p.el, 16 + (prevW - 32 - p.w) / 2, 56 + (IH - 64 - 190 - p.h) / 2);
      const lb = box(h("div", "bc-prev-l", wrap, `<span>${String(i + 1).padStart(2, "0")}</span>${esc(upper(s.label))}`), 16, IH - 64 - 120, prevW - 32, 104);
      fitLater(lb, { min: 22, max: 40, maxH: 104 });
      return { wrap, p };
    });

    // sections
    const secPages = SECS.map((s, i) => {
      const pg = mkPage("bc-secpg k-" + s.kind);
      pg.style.setProperty("--c", s.color || K.ACCENT);
      const built = buildKind(s, i, pg, IW, IH, false);
      return { s, pg, built };
    });

    // recap
    const pgRecap = mkPage("bc-recappg");
    h("div", "bc-rc-h", pgRecap, `<b>${esc(upper(tr("Headlines at a glance")))}</b>`);
    const rcW = 900;
    const tks = (B.takeaways || []).slice(0, 4);
    const rcH = (IH - 70 - 16 * (tks.length - 1)) / Math.max(1, tks.length);
    const tkRows = tks.map((tkk, k) => {
      const r = card(pgRecap, 0, 70 + k * (rcH + 16), rcW, rcH, "bc-tkrow");
      h("div", "bc-tk-n", r, String(k + 1));
      const tx = box(h("div", "bc-tk-tx", r), 110, 10, rcW - 140, null);
      tx.dataset.boxh = rcH;
      const L = LINES[tkk.id];
      const spans = L ? karaSpans(tx, L) : [];
      if (!L) tx.textContent = tkk.text;
      fitLater(tx, { min: 20, max: 38, maxH: rcH - 20 });
      return { r, tx, spans, L };
    });
    const colX = rcW + 24;
    const colW2 = IW - colX;
    const rcSlots = [firstOf("story", "topic"), firstOf("topic", "hq", GAL[4]), firstOf(GAL[5], "trends")].filter(Boolean);
    const uniq = [...new Set(rcSlots)].slice(0, 2);
    const rcPics = uniq.map((sl, k) => {
      const p = pic(sl, pgRecap, colW2, (IH - 16) / uniq.length - (uniq.length > 1 ? 8 : 0), "bc-ots", { credit: false });
      box(p.el, colX + (colW2 - p.w) / 2, k * ((IH + 16) / uniq.length) + ((IH - 16) / uniq.length - p.h) / 2);
      return p;
    });

    // outro pages
    const ou = T("outro");
    const oLines = ou.lines;
    const isQ = (L) => /\?/.test(L.tokens.map((t) => t.w).join(" ")) || L.tokens.some((t) => /^comment/i.test(t.w));
    const isSub = (L) => L.tokens.some((t) => /^subscri|सब्सक्राइब/i.test(t.w));
    const qL = oLines.find((L) => isQ(L) && !isSub(L));
    const subL = [...oLines].reverse().find(isSub) || oLines[oLines.length - 1];
    const pgQ = mkPage("bc-qpg");
    const qCard = card(pgQ, 120, 40, IW - 240, IH - 80, "bc-qcard");
    h("div", "bc-q-h", qCard, `<i>${icon("comment")}</i><b>${esc(upper(tr("Your take")))}</b><span>${esc(upper(tr("Comments are open")))}</span>`);
    const qTx = box(h("div", "bc-q-tx", qCard), 50, 120, IW - 340, IH - 80 - 300);
    const qSpans = qL ? karaSpans(qTx, qL) : [];
    fitLater(qTx, { min: 26, max: 60, maxH: IH - 80 - 300 });
    const qIn = box(h("div", "bc-q-in", qCard, `<div class="av">${esc(K.initials(B.channel))}</div><span class="ph">${esc(tr("Add a comment…"))}</span><span class="car"></span><div class="bc-q-btn">${esc(upper(tr("Comment")))}</div>`), 50, IH - 80 - 150, IW - 340, 96);
    const pgBye = mkPage("bc-byepg");
    const byeT = h("div", "bc-bye-t", pgBye, esc(upper(tr("That's the brief"))));
    fitLater(byeT, { min: 60, max: 150, maxH: 200, maxW: IW - 80 });
    const byeS = h("div", "bc-bye-s", pgBye, `${esc(upper(B.channel))} · ${esc(B.topic)} · ${esc(upper(B.dateShort))}`);
    const byeStrip = box(h("div", "bc-bye-strip", pgBye), 0, 330, IW, IH - 330);
    const bSlots = [...new Set([firstOf("story"), firstOf("topic"), ...GAL.slice(0, 3), firstOf("trends")].filter(Boolean))].slice(0, 5);
    const bW = (IW - 16 * (Math.max(1, bSlots.length) - 1)) / Math.max(1, bSlots.length);
    const byePics = bSlots.map((sl, k) => {
      const p = pic(sl, byeStrip, bW, IH - 330, "", { credit: false });
      box(p.el, k * (bW + 16) + (bW - p.w) / 2, (IH - 330 - p.h) / 2);
      return p;
    });
    const pgSub = mkPage("bc-subpg");
    const subBtn = h("div", "bc-subbtn", pgSub, `<span class="off">${icon("bell")}${esc(upper(tr("Subscribe")))}</span><span class="on">${icon("check")}${esc(upper(tr("Subscribed")))}</span>`);
    const subOn = subBtn.querySelector(".on");
    const subOff = subBtn.querySelector(".off");
    h("div", "bc-sub-s", pgSub, esc(upper(tr("New brief every weekday"))) + ` · ${esc(upper(B.channel))}`);
    const subLogo = h("div", "bc-sub-logo", pgSub, esc(K.initials(B.channel)));

    /* captions for the whole show (sections' title lines live in the strap's top row) */
    const capLines = [];
    ["intro", "workspace", "prep", "board"].forEach((id) => T(id) && T(id).lines.forEach((L) => capLines.push(L)));
    SECS.forEach((s) => s.lines.forEach((l) => LINES[l.id] && capLines.push(LINES[l.id])));
    oLines.forEach((L) => L !== qL && capLines.push(L));
    const caps = captionSet(capIn, "bc-cap", capLines, 18, 120);

    // lower-third rows
    const hk = T("hook");
    const bt = T("boot");
    const it0 = T("intro");
    const ws = T("workspace");
    const pr = T("prep");
    const bd = T("board");
    const rc = T("recap");
    ltRow(tr("Live"), `${B.channel} · ${tr("Markets live")}`, bt.start + 0.6, it0.start, null, "#e3122d");
    ltRow(tr("On air"), `${B.host} · ${B.topic}`, it0.start, ws.start + 0.3, null, "#e3122d");
    ltRow(tr("Search"), tr("Searching the wire"), ws.start + 0.3, pr.start + 0.3, null, "#3b82ff");
    ltRow(tr("Feeds"), `${B.stats ? B.stats.headlines + " " + tr("headlines") + " · " : ""}${B.topic}`, pr.start + 0.3, bd.start + 0.3, null, "#3b82ff");
    ltRow(tr("Rundown"), `${B.topic} · ${B.dateShort}`, bd.start + 0.3, T("sec-0").start + 0.55, null, "#e3122d");
    SECS.forEach((s, i) => {
      const b = T(`sec-${i}`);
      const nx = SECS[i + 1] ? T(`sec-${i + 1}`).start + 0.55 : rc.start + 0.55;
      ltRow(s.label, "", b.start + 0.55, nx, LINES[s.title.id], s.kind === "twist" ? AMBER : s.color);
    });
    ltRow(tr("Recap"), tr("Before you go"), rc.start + 0.55, ou.start + 0.3, null, "#e3122d");
    ltRow(tr("Live"), `${B.channel} · ${tr("Thanks for watching")}`, ou.start + 0.3, total + 1, null, "#e3122d");

    const cur = K.cursor(root);
    cur.el.classList.add("bc-cursor");
    const fade = h("div", "bc-fade", root);

    /* ---------- cold open: BREAKING ---------- */
    const hkEl = h("div", "bc-hook", root);
    h("div", "bc-hk-bg", hkEl);
    const sirens = [h("div", "bc-siren l see-through qa-skip", hkEl), h("div", "bc-siren r see-through qa-skip", hkEl)];
    const redPulse = h("div", "bc-hk-pulse see-through qa-skip", hkEl);
    const beacon = h("div", "bc-beacon see-through qa-skip", hkEl, `<div class="cap"></div><div class="beam"></div><div class="base"></div>`);
    const hkTop = box(h("div", "bc-hk-top", hkEl), 380, 112, 1500, 132);
    const hkRed = h("div", "bc-hk-red", hkTop);
    const hkLetters = K.letters(hkRed, upper(tr("Breaking news")), "bc-ch");
    const hkTopic = h("div", "bc-hk-topic", hkTop, `<b>${esc(upper(B.topic))}</b><span>${esc(upper(B.dateShort))}</span>`);
    const hkSlot = firstOf("story", "topic") || anySlot(0);
    const hkPic = pic(hkSlot, hkEl, 640, 500, "bc-hk-pic");
    box(hkPic.el, 380 + (640 - hkPic.w) / 2, 262 + (500 - hkPic.h) / 2);
    h("div", "bc-livetag", hkPic.el, `<i></i>${esc(tr("LIVE"))}`);
    const numZ = box(h("div", "bc-hk-num", hkEl), 1050, 262, 830, 500);
    const f1 = FACTS[1] || { big: MKT ? K.fmtPct(MKT.visual.changePct) : "", small: B.topic, tone: DOWN ? "down" : "up" };
    const nBig = box(h("div", "bc-hk-big " + (f1.tone || "flat"), numZ, esc(f1.big)), 0, 10, 830, 250);
    fitLater(nBig, { min: 80, max: 240, maxH: 250, maxW: 830 });
    const nSmall = box(h("div", "bc-hk-small", numZ, esc(upper(f1.small))), 0, 268, 830, 50);
    fitLater(nSmall, { min: 18, max: 34, maxH: 50 });
    const spark = box(h("div", "bc-hk-spark see-through qa-skip", numZ), 0, 330, 830, 160);
    if (MKT && MKT.visual.series && MKT.visual.series.length > 2) {
      const pts = MKT.visual.series;
      const mn = Math.min(...pts);
      const mx = Math.max(...pts);
      const d = pts.map((p, k) => `${k ? "L" : "M"}${((k / (pts.length - 1)) * 830).toFixed(1)},${(150 - ((p - mn) / (mx - mn || 1)) * 140).toFixed(1)}`).join("");
      spark.innerHTML = `<svg width="830" height="160" viewBox="0 0 830 160"><path d="${d}" fill="none" stroke="${MOVEC}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
    }
    const f2 = FACTS[2];
    const outZ = box(h("div", "bc-hk-out", hkEl), 1050, 262, 830, 500);
    const outN = h("div", "bc-hk-outn", outZ, "0");
    const outL = h("div", "bc-hk-outl", outZ, esc(upper(f2 ? f2.small : tr("outlets"))));
    const hkStrap = box(h("div", "bc-hk-strap", hkEl), 380, 782, 1500, 180);
    const hkLabs = ["Breaking", "Just in", "Developing"].map((t, k) => h("div", "bc-hk-lab l" + k, hkStrap, `<span>${esc(upper(tr(t)))}</span>`));
    const hkTxBox = box(h("div", "bc-hk-txbox", hkStrap), 290, 0, 1500 - 290, 180);
    const hkLines = hk.lines.map((L) => {
      const el = box(h("div", "bc-hk-line", hkTxBox), 34, 12, 1500 - 290 - 68, null);
      const spans = karaSpans(el, L);
      fitLater(el, { min: 30, max: 66, maxH: 156 });
      return { el, spans, L };
    });
    const hkFlash = h("div", "bc-flash see-through qa-skip", root);

    /* ======== measure ======== */
    await K.ready();
    K.setRoot(stage);
    FITS.forEach(([el, o]) => K.fit(el, o));
    // prompt: measure the whole prompt once, keep that size while typing
    typedText.textContent = B.prompt;
    K.fit(typedBox, { min: 22, max: 52, maxH: 110, maxW: IW - 40 - 290 - 30 - 20 });
    typedText.textContent = "";
    ltRows.forEach((r) => K.fit(r.tt, { min: 22, max: 50, maxH: 80 }));
    caps.forEach((c) => K.fit(c.el, { min: 20, max: 36, maxH: 82 }));
    startMarquee(tA.track, 85);
    startMarquee(tB.track, 60);
    const railRects = railRows.map((r) => K.rectOf(r.r));
    const runRects = runRows.map((r) => K.rectOf(r.r));
    const goRect = K.rectOf(goBtn);
    const subRect = K.rectOf(subBtn);
    const qbRect = K.rectOf(qIn.querySelector(".bc-q-btn"));
    [...caps.map((c) => c.el), ...hkLines.map((l) => l.el), ...tkRows.map((r) => r.tx)].forEach((el) => (el.style.top = px((parseFloat(el.dataset.boxh || el.parentElement.clientHeight) - el.offsetHeight) / 2)));
    K.fit(hkTopic.querySelector("b"), { min: 22, max: 46, maxH: 56 });
    hkLabs.forEach((lb) => K.fit(lb.querySelector("span"), { min: 22, max: 50, maxW: 226, maxH: 120 }));
    const itemRects = secPages.map((sp) => {
      const m = {};
      Object.entries(sp.built.items).forEach(([k, it]) => it && it.el && (m[k] = K.rectOf(it.el)));
      return m;
    });

    /* ======== schedule ======== */
    const t0h = hk.start;
    const t1h = hk.end;
    // studio pieces hidden during the cold open
    [wall, lt, rail, pillar, desk, spot].forEach((e) => hide0(e));
    showAt(desk, 0.12);
    showAt(spot, 0.12);
    anim(desk, [{ translate: "0 220px" }, { translate: "0 0" }], 0.1, 0.45, { ease: "spring" });
    loop(spot, [{ opacity: 0.55, scale: 1 }, { opacity: 0.9, scale: 1.08 }, { opacity: 0.55, scale: 1 }], 0, 3.4);
    anim([bug, liveB, clk], [{ opacity: 0, translate: "0 -30px" }, { opacity: 1, translate: "0 0" }], 0.05, 0.35, { stagger: 0.06 });
    anim(tick, [{ translate: "0 120px" }, { translate: "0 0" }], 0.1, 0.4, { ease: "out" });

    // host crashes in
    host.place(0, 0.001, HX, -260, 2.4);
    host.place(0.12, 0.42, HX, HY, 1, "spring");
    host.react(0.45, "wow");
    cue(0.12, "whoosh", 0.8);

    // breaking open
    set(hkEl, { opacity: 1 }, 0);
    anim(hkFlash, [{ opacity: 0.95, backgroundColor: "#fff" }, { opacity: 0.6, backgroundColor: "#e3122d", offset: 0.3 }, { opacity: 0 }], 0, 0.5, { ease: "out" });
    cue(0.04, "boom", 1);
    sirens.forEach((sr, k) => loop(sr, [{ rotate: k ? "200deg" : "-20deg" }, { rotate: k ? "-160deg" : "340deg" }], 0, 1.6, { ease: "linear" }));
    loop(redPulse, [{ opacity: 0.1 }, { opacity: 0.55 }, { opacity: 0.1 }], 0, 0.8);
    loop(beacon.querySelector(".beam"), [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 1.2, { ease: "linear" });
    for (let k = 0; k < 6; k++) cue(0.6 + k * 0.8, "blip", 0.25);
    anim(hkRed, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], 0.05, 0.3, { ease: "out" });
    anim(hkLetters, [{ opacity: 0, scale: 2.2, translate: "0 -20px" }, { opacity: 1, scale: 1, translate: "0 0" }], 0.1, 0.22, { stagger: 0.025, ease: "out" });
    anim(hkTopic, [{ opacity: 0, translate: "60px 0" }, { opacity: 1, translate: "0 0" }], 0.35, 0.35);
    anim(hkPic.el, [{ opacity: 0, scale: 1.5, filter: "blur(16px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], 0.22, 0.4, { ease: "out" });
    if (hkPic.img) kenBurns(hkPic.img, 0, t1h + 0.5);
    anim(hkStrap, [{ clipPath: "inset(0 0 0 100%)" }, { clipPath: "inset(0 0 0 0%)" }], 0.3, 0.35, { ease: "out" });
    cue(0.3, "whoosh", 0.6);
    // the strap text: each line slams word by word
    hkLabs.forEach((lb) => hide0(lb));
    hkLines.forEach((hl, k) => {
      const nx = hkLines[k + 1];
      hide0(hl.el);
      showAt(hl.el, hl.L.start - 0.1);
      hl.spans.forEach((sp, j) => {
        const tk = hl.L.tokens[j];
        anim(sp, [{ opacity: 0, scale: 1.8, filter: "blur(8px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], tk.s - 0.05, 0.2, { ease: "out" });
        if (tk.em) anim(sp, [{ color: "#0b1430" }, { color: "#e3122d" }], tk.s, 0.1);
      });
      if (nx) {
        anim(hl.el, [{ opacity: 1 }, { opacity: 0 }], nx.L.start - 0.25, 0.12, { fill: "forwards" });
        hideAt(hl.el, nx.L.start - 0.12);
      }
      const lb = hkLabs[Math.min(k, 2)];
      const a = k === 0 ? 0.3 : hl.L.start - 0.1;
      showAt(lb, a);
      anim(lb, [{ translate: "-100% 0" }, { translate: "0 0" }], a, 0.25, { ease: "out" });
      if (nx) hideAt(lb, nx.L.start - 0.1);
    });
    // the number slams
    const l2 = hk.lines[1];
    const l3 = hk.lines[2];
    hide0(numZ);
    hide0(outZ);
    if (l2) {
      showAt(numZ, l2.start - 0.12);
      anim(nBig, [{ opacity: 0, scale: 3, filter: "blur(20px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], l2.start - 0.12, 0.32, { ease: "out" });
      anim(nSmall, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], l2.start + 0.3, 0.3);
      const sp = spark.querySelector("path");
      if (sp) {
        const L = sp.getTotalLength();
        sp.style.strokeDasharray = L;
        anim(sp, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], l2.start, 1.4, { ease: "inOut" });
      }
      cue(l2.start - 0.1, "boom", 1);
      anim(hkEl, [{ translate: "0 0" }, { translate: "16px -9px" }, { translate: "-12px 7px" }, { translate: "6px -3px" }, { translate: "0 0" }], l2.start + 0.15, 0.32, { ease: "linear" });
      anim(hkFlash, [{ opacity: 0.7, backgroundColor: MOVEC }, { opacity: 0 }], l2.start - 0.1, 0.4, { ease: "out" });
      if (hkPic.img) anim(hkPic.el, [{ filter: "saturate(1) brightness(1)" }, { filter: "saturate(0.35) brightness(0.7)" }], l2.start, 0.4);
      K.burst(hkEl, 1465, 400, l2.start + 0.1, { n: 26, dist: 380, colors: [MOVEC, "#ffffff", "#ffd43b"], kind: "spark", sound: false });
      host.react(l2.start + 0.15, DOWN ? "oops" : "money");
    }
    if (l3) {
      anim(numZ, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.7 }], l3.start - 0.25, 0.25, { fill: "forwards" });
      hideAt(numZ, l3.start);
      showAt(outZ, l3.start - 0.1);
      const nOut = f2 ? parseInt(f2.big, 10) || 0 : 0;
      hook((t) => (outN.textContent = nOut ? Math.round(easeOut(prog(t, l3.start, l3.start + 0.9)) * nOut) : "!"));
      anim(outN, [{ opacity: 0, scale: 2.4 }, { opacity: 1, scale: 1 }], l3.start - 0.1, 0.35, { ease: "out" });
      anim(outL, [{ opacity: 0 }, { opacity: 1 }], l3.start + 0.2, 0.3);
      cue(l3.start - 0.05, "boom", 0.7);
      const idx = l3.tokens.findIndex((tk, j) => j > 0 && /[.!?]$/.test(l3.tokens[j - 1].w));
      const tw = idx > 0 ? l3.tokens[idx].s : l3.start + 1;
      host.react(tw, "hmm");
      anim(hkStrap, [{ "--dev": 0 }, { "--dev": 1 }], tw - 0.1, 0.2);
      loop(hkStrap, [{ boxShadow: "0 0 0 0 rgba(255,176,32,0)" }, { boxShadow: "0 0 0 8px rgba(255,176,32,0.7)" }], tw, 0.5, { direction: "alternate" });
      cue(tw, "riser", 0.6);
    }
    // exit into the studio
    stinger(root, t1h - 0.55, { sub: tr("Markets live") });
    hideAt(hkEl, t1h - 0.1);

    /* ---------- boot: station ident ---------- */
    const b0 = bt.start;
    showAt(wall, b0 - 0.1);
    anim(wall, [{ scale: "1 0.01", filter: "brightness(3)" }, { scale: "1 1", filter: "brightness(1)" }], b0 - 0.05, 0.45, { ease: "out" });
    cue(b0, "pop", 0.6);
    showAt(lt, b0 + 0.5);
    anim(lt, [{ opacity: 0, translate: "-120px 0" }, { opacity: 1, translate: "0 0" }], b0 + 0.5, 0.45, { ease: "out" });
    showAt(pillar, b0 + 0.3);
    anim(pillar, [{ opacity: 0, translate: "-80px 0" }, { opacity: 1, translate: "0 0" }], b0 + 0.3, 0.45, { ease: "out" });
    eqBars.forEach((b, k) => loop(b, [{ scale: "1 0.2" }, { scale: `1 ${0.5 + ((k * 37) % 50) / 100}` }, { scale: "1 0.35" }], 0, 0.6 + ((k * 13) % 7) / 10));
    if (pilPic.img) kenBurns(pilPic.img, b0, total - b0);
    host.hop(b0 + 0.4);
    host.react(b0 + 0.9, "yay");

    const pageSeq = [];
    function page(pg, a, b, enter = "zoom") {
      hide0(pg);
      showAt(pg, a);
      if (b != null) hideAt(pg, b);
      const E0 = {
        zoom: [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }],
        left: [{ opacity: 0, translate: "160px 0" }, { opacity: 1, translate: "0 0" }],
        up: [{ opacity: 0, translate: "0 90px" }, { opacity: 1, translate: "0 0" }],
        flip: [{ opacity: 0, rotate: "x 70deg" }, { opacity: 1, rotate: "x 0deg" }],
        wipe: [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }],
        drop: [{ opacity: 0, translate: "0 -90px", scale: 1.06 }, { opacity: 1, translate: "0 0", scale: 1 }],
      }[enter];
      anim(pg, E0, a, 0.55, { ease: enter === "drop" ? "spring" : "out" });
      pageSeq.push({ pg, a, b });
    }
    // ident + intro
    page(pgIdent, b0 + 0.2, ws.start + 0.4, "zoom");
    anim(idLogo, [{ scale: 0, rotate: "-180deg" }, { scale: 1, rotate: "0deg" }], b0 + 0.35, 0.6, { ease: "spring" });
    anim([idName, idSub, idTopic], [{ opacity: 0, translate: "-50px 0" }, { opacity: 1, translate: "0 0" }], b0 + 0.5, 0.45, { stagger: 0.12 });
    mosPics.forEach((m, k) => {
      anim(m.cell, [{ opacity: 0, scale: "1 0.02" }, { opacity: 1, scale: "1 1" }], b0 + 0.6 + k * 0.18, 0.35, { ease: "out" });
      if (m.p.img) kenBurns(m.p.img, b0, ws.start - b0 + 1);
      cue(b0 + 0.6 + k * 0.18, "blip", 0.35);
    });
    host.place(it0.start + 0.1, 0.6, HX, HY - 30, 1.25, "springSoft");
    host.place(ws.start + 0.2, 0.6, HX, HY, 1, "inOut");
    if (it0.lines[0]) host.react(it0.lines[0].start + 0.1, "yay");
    if (it0.lines[1]) {
      const L = it0.lines[1];
      const at = (f) => L.tokens[Math.floor(L.tokens.length * f)].s;
      host.morph(at(0.3), "news").morph(at(0.55), "search").morph(at(0.8), "chart").morph(L.end + 0.1, "owl");
    }
    if (it0.lines[2]) host.hop(it0.lines[2].start + 0.3);

    // wire search
    page(pgSearch, ws.start + 0.4, pr.start + 0.45, "drop");
    cue(ws.start + 0.4, "whoosh", 0.5);
    anim(chipEls, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], ws.start + 0.9, 0.35, { stagger: 0.08, ease: "spring" });
    feedPics.forEach((p, k) => {
      anim(p.el, [{ opacity: 0, translate: "0 60px" }, { opacity: 1, translate: "0 0" }], ws.start + 1.0 + k * 0.12, 0.5);
      if (p.img) kenBurns(p.img, ws.start, pr.start - ws.start + 1);
    });
    const typing = ws.typing || [];
    const tS = typing[0] ?? ws.start + 1.5;
    const tE = typing[typing.length - 1] ?? tS + 1;
    anim(barRing, [{ opacity: 0 }, { opacity: 1 }], tS - 0.4, 0.3);
    set(ph, { opacity: 0 }, tS);
    typing.forEach((tt) => cue(tt, "key", 0.7));
    hook((t) => {
      let k = 0;
      while (k < typing.length && typing[k] <= t) k++;
      typedText.textContent = B.prompt.slice(0, k);
      caret.style.opacity = t < tS - 0.4 ? 0 : t <= tE + 0.5 || Math.floor(t * 2.2) % 2 === 0 ? 1 : 0;
    });
    host.morph(tS - 0.3, "search").morph(tE + 0.9, "owl");
    const press = tE + 0.45;
    cur.to(ws.start + 0.3, 0.01, 1500, 1200).show(ws.start + 0.5);
    cur.to(tE - 0.4, 0.75, goRect.x + goRect.w * 0.5, goRect.y + goRect.h * 0.55).click(press);
    anim(goBtn, [{ scale: 1 }, { scale: 0.9 }, { scale: 1.06 }, { scale: 1 }], press - 0.05, 0.35, { ease: "inOut" });
    cue(press, "enter");
    cue(press + 0.05, "boom", 0.4);

    // feeds
    page(pgFeeds, pr.start + 0.45, bd.start + 0.5, "left");
    const w0 = pr.start + 0.9;
    const w1 = pr.end - 0.8;
    tiles.forEach((tl, k) => {
      const a = w0 + k * Math.min(0.6, (w1 - w0) / Math.max(1, tiles.length));
      anim(tl.tl, [{ opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1 }], pr.start + 0.5 + k * 0.08, 0.4, { ease: "spring" });
      set(tl.p.el, { opacity: 0 }, 0);
      anim(tl.p.el, [{ opacity: 0, filter: "brightness(4) saturate(0)" }, { opacity: 1, filter: "brightness(1) saturate(1)" }], a, 0.35);
      hideAt(tl.conn, a);
      loop(tl.conn, [{ opacity: 1 }, { opacity: 0.3 }, { opacity: 1 }], 0, 0.7);
      if (tl.p.img) kenBurns(tl.p.img, a, bd.start - a + 1);
      cue(a, "blip", 0.35);
    });
    const fStep = Math.min(0.8, (w1 - w0) / Math.max(1, fItems.length));
    fItems.forEach((it, k) => {
      const a = w0 - 0.2 + k * fStep;
      anim(it, [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], a + 0.38, 0.3, { ease: "spring" });
      for (let j = k + 1; j < fItems.length; j++) anim(it, [{ translate: `0 ${(j - k) * 108}px` }], w0 - 0.2 + j * fStep, 0.4);
      const outAt = k + 5 < fItems.length ? w0 - 0.2 + (k + 5) * fStep : null;
      if (outAt != null) anim(it, [{ opacity: 1 }, { opacity: 0 }], outAt, 0.25, { fill: "forwards" });
    });
    const sH = stH.querySelector("b");
    const sO = stO.querySelector("b");
    const nh = (B.stats && B.stats.headlines) || 0;
    const no = (B.stats && B.stats.outlets) || 0;
    hook((t) => {
      const q = easeOut(prog(t, w0, w1));
      sH.textContent = Math.round(q * nh);
      sO.textContent = Math.round(q * no);
    });
    host.morph(w0, "news").morph(w0 + (w1 - w0) * 0.5, "eye").morph(w1 + 0.3, "owl");
    host.react(w1 + 0.4, "yay");

    // rundown board
    page(pgRun, bd.start + 0.5, T("sec-0").start + 0.55, "flip");
    runRows.forEach((r, i) => {
      anim(r.r, [{ opacity: 0, translate: "-60px 0" }, { opacity: 1, translate: "0 0" }], bd.start + 0.7 + i * 0.08, 0.4);
      cue(bd.start + 0.7 + i * 0.08, "tick", 0.25);
    });
    anim(prev, [{ opacity: 0, translate: "60px 0" }, { opacity: 1, translate: "0 0" }], bd.start + 0.8, 0.45);
    const L1 = bd.lines[0];
    const marks = (L1 && L1.marks) || [];
    const markT = SECS.map(() => null);
    marks.forEach((mk) => {
      const ci = SECS.findIndex((s) => s.id === mk.key);
      if (ci >= 0 && markT[ci] == null) markT[ci] = (L1.tokens[mk.at] || L1.tokens[0]).s;
    });
    const showPrev = SECS.map((_, i) => (i === 0 ? bd.start + 0.8 : markT[i]));
    prevItems.forEach((pi, i) => {
      const a = showPrev[i];
      hide0(pi.wrap);
      if (a == null) return;
      showAt(pi.wrap, a);
      anim(pi.wrap, [{ opacity: 0, scale: 1.08 }, { opacity: 1, scale: 1 }], a, 0.3);
      const nxt = showPrev.slice(i + 1).find((x) => x != null);
      if (nxt != null) hideAt(pi.wrap, nxt);
      if (pi.p.img) kenBurns(pi.p.img, a, 4);
    });
    cur.to(press + 0.6, 1.2, 1500, 700);
    markT.forEach((t, i) => {
      if (t == null) return;
      const r = runRects[i];
      cur.to(t - 0.5, 0.5, r.x + r.w * 0.7, r.y + r.h * 0.55);
      anim(runRows[i].r, [{ translate: "0 0", "--hl": 0 }, { translate: "14px 0", "--hl": 1, offset: 0.3 }, { translate: "0 0", "--hl": 0 }], t - 0.05, 1.4, { ease: "inOut" });
      anim(runRows[i].st, [{ scale: 1 }, { scale: 1.25 }, { scale: 1 }], t, 0.4);
      cue(t, "tick", 0.5);
    });
    if (L1) host.morph(L1.start + 0.2, "eye").morph(bd.end - 0.7, "owl");

    /* ---------- sections ---------- */
    const ENTERS = ["zoom", "left", "flip", "drop", "wipe", "up"];
    const burstAt = (t, color, n = 22) => K.burst(root, WALL.x + WALL.w / 2, WALL.y + WALL.h / 2, t, { n, dist: 420, colors: [color, "#ffffff", "#ffd43b"], kind: "spark", sound: false, z: 120 });
    // rail appears with the first segment
    const s0 = T("sec-0").start;
    showAt(rail, s0 + 0.55);
    anim(rail, [{ opacity: 0, translate: "-80px 0" }, { opacity: 1, translate: "0 0" }], s0 + 0.55, 0.45, { ease: "out" });
    hideAt(pillar, s0 + 0.55);
    railRows.forEach((r, i) => anim(r.r, [{ opacity: 0, translate: "-30px 0" }, { opacity: 1, translate: "0 0" }], s0 + 0.7 + i * 0.06, 0.3));
    secPages.forEach((sp, i) => {
      const s = sp.s;
      const blk = T(`sec-${i}`);
      const S = blk.start;
      const Eb = blk.end;
      const swap = S + 0.55;
      const nextSwap = SECS[i + 1] ? T(`sec-${i + 1}`).start + 0.55 : rc.start + 0.55;
      const titleL = LINES[s.title.id];
      // producer takes the segment from the rundown
      const rr = i === 0 ? runRects[0] : railRects[i];
      cur.to(S - 0.75, 0.6, rr.x + rr.w * 0.6, rr.y + rr.h * 0.5).click(S - 0.05);
      stinger(root, S, { label: s.label, sub: `${String(i + 1).padStart(2, "0")} / ${String(N).padStart(2, "0")}` });
      host.hop(S + 0.3);
      // rail state
      const row = railRows[i];
      anim(row.r, [{ "--on": 0 }, { "--on": 1 }], swap, 0.3);
      anim(row.r, [{ "--on": 1 }, { "--on": 0 }], nextSwap, 0.3, { fill: "forwards" });
      set(row.r, { "--done": 0 }, 0);
      set(row.r, { "--done": 1 }, nextSwap);
      page(sp.pg, swap, nextSwap, ENTERS[i % ENTERS.length]);
      // the anchor wears the segment, then reacts to it
      host.react(titleL.start + 0.1, s.kind === "twist" ? "hmm" : K.KIND_REACT[s.kind] || "wow");
      host.morph(titleL.start + 0.5, K.KIND_SHAPE[s.kind] || "news");
      const firstBody = s.lines.map((l) => LINES[l.id]).find(Boolean);
      host.morph(firstBody ? firstBody.start + 0.2 : titleL.end + 0.6, "owl");
      host.morph(Eb - 1.3, "owl");
      const ctx = {
        pg: sp.pg,
        built: sp.built,
        punchHost: over,
        w: IW,
        hh: IH,
        t0: swap,
        t1: nextSwap,
        cur,
        host,
        fallbackT: titleL.start + 0.2,
        shakeEl: shake,
        burstAt,
        onPoint: (it, ls) => {
          const r = Object.entries(sp.built.items).find(([, v2]) => v2 === it);
          const rect = r && itemRects[i][r[0]];
          if (rect) cur.to(ls - 0.45, 0.6, rect.x + rect.w * 0.78, rect.y + Math.min(rect.h * 0.5, 80));
        },
      };
      runSection(s, i, ctx);
      // twist segment: the whole studio flashes amber
      if (s.kind === "twist") {
        const fr = h("div", "bc-alertframe see-through qa-skip", root);
        hide0(fr);
        showAt(fr, swap);
        hideAt(fr, nextSwap);
        loop(fr, [{ opacity: 0.15 }, { opacity: 1 }, { opacity: 0.15 }], swap, 0.8);
      }
      cur.to(Eb - 1.4, 0.8, 1560, 690);
    });

    /* ---------- recap ---------- */
    stinger(root, rc.start, { label: tr("Recap"), sub: tr("Headlines") });
    page(pgRecap, rc.start + 0.55, ou.start + 0.45, "up");
    hideAt(rail, rc.start + 0.55);
    showAt(pillar, rc.start + 0.55);
    rcPics.forEach((p, k) => {
      anim(p.el, [{ opacity: 0, translate: "120px 0", rotate: "4deg" }, { opacity: 1, translate: "0 0", rotate: "0deg" }], rc.start + 0.8 + k * 0.2, 0.6, { ease: "springSoft" });
      if (p.img) kenBurns(p.img, rc.start, ou.start - rc.start + 1);
    });
    tkRows.forEach((r, k) => {
      anim(r.r, [{ opacity: 0, translate: "-80px 0" }, { opacity: 1, translate: "0 0" }], rc.start + 0.8 + k * 0.15, 0.45);
      if (r.L) {
        karaAnim(r.spans, r.L, 0, { dim: "rgba(255,255,255,0.3)" });
        anim(r.r, [{ "--hl": 0 }, { "--hl": 1 }], r.L.start - 0.1, 0.3);
        cur.to(r.L.start - 0.5, 0.6, WALL.x + PAD + 860, WALL.y + PAD + 70 + k * (rcH + 16) + rcH * 0.5);
        cue(r.L.start, "tick", 0.4);
      }
    });
    host.morph(rc.start + 1, "check").morph(rc.end - 0.8, "owl");
    host.react(rc.start + 1.2, "yay");

    /* ---------- outro ---------- */
    const o0 = ou.start;
    const subIdx = subL.tokens.findIndex((t) => /subscri|सब्सक्राइब/i.test(t.w));
    const subT = subIdx >= 0 ? subL.tokens[subIdx].e : subL.end - 0.4;
    const byeLines = oLines.filter((L) => L !== qL && L !== subL);
    let ptr = o0 + 0.45;
    if (!qL) hide0(pgQ);
    if (!byeLines.length) hide0(pgBye);
    if (qL) {
      const end = byeLines[0] ? byeLines[0].start - 0.2 : subL.start - 0.25;
      page(pgQ, ptr, end, "zoom");
      karaAnim(qSpans, qL, 0, { dim: "rgba(255,255,255,0.3)" });
      anim(qIn, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], ptr + 0.4, 0.4);
      loop(qIn.querySelector(".car"), [{ opacity: 1 }, { opacity: 0 }], 0, 0.8, { direction: "alternate", ease: "linear" });
      host.react(qL.start + 0.2, "hmm");
      cur.to(qL.end - 0.9, 0.7, qbRect.x + qbRect.w * 0.5, qbRect.y + qbRect.h * 0.5).click(qL.end - 0.1);
      ptr = end;
    }
    if (byeLines.length) {
      const end = subL.start - 0.25;
      page(pgBye, ptr, end, "wipe");
      anim(byeT, [{ opacity: 0, scale: 1.6, letterSpacing: "30px" }, { opacity: 1, scale: 1, letterSpacing: "0px" }], ptr + 0.1, 0.5, { ease: "out" });
      anim(byeS, [{ opacity: 0 }, { opacity: 1 }], ptr + 0.4, 0.4);
      byePics.forEach((p, k) => {
        anim(p.el, [{ opacity: 0, translate: "0 80px" }, { opacity: 1, translate: "0 0" }], ptr + 0.3 + k * 0.1, 0.45, { ease: "spring" });
        if (p.img) kenBurns(p.img, ptr, end - ptr + 1);
      });
      host.react(byeLines[0].start + 0.2, "love");
      ptr = end;
    }
    page(pgSub, ptr, null, "drop");
    anim(subLogo, [{ scale: 0, rotate: "-90deg" }, { scale: 1, rotate: "0deg" }], ptr + 0.2, 0.5, { ease: "spring" });
    loop(subBtn, [{ boxShadow: "0 0 0 0 rgba(227,18,45,0.7)" }, { boxShadow: "0 0 0 26px rgba(227,18,45,0)" }], ptr + 0.5, 1.2, { ease: "out" });
    host.place(o0 + 0.3, 0.7, HX, HY - 30, 1.25, "springSoft");
    cur.to(subT - 0.7, 0.65, subRect.x + subRect.w * 0.55, subRect.y + subRect.h * 0.55).click(subT + 0.1);
    set(subOn, { opacity: 0 }, 0);
    set(subOn, { opacity: 1 }, subT + 0.2);
    set(subOff, { opacity: 0 }, subT + 0.2);
    anim(subBtn, [{ scale: 1, backgroundColor: "#e3122d" }, { scale: 0.9, offset: 0.3 }, { scale: 1.06, backgroundColor: "#1b2236", offset: 0.7 }, { scale: 1, backgroundColor: "#1b2236" }], subT + 0.1, 0.5);
    cue(subT + 0.2, "chime", 0.9);
    K.burst(root, subRect.cx, subRect.cy, subT + 0.2, { n: 34, dist: 360, sound: false, z: 120 });
    host.morph(subT + 0.2, "check").react(subT + 0.3, "yay").morph(subT + 1.5, "owl");
    hide0(cur.el);
    showAt(cur.el, ws.start + 0.5);
    anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.9, 0.9, { ease: "linear", fill: "forwards" });

    /* lower third rows + captions */
    ltRows.forEach((r, k) => {
      hide0(r.r);
      showAt(r.r, r.t0);
      hideAt(r.r, r.t1);
      anim(r.tg, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], r.t0, 0.35, { ease: "out" });
      anim(r.tt, [{ opacity: 0, translate: "40px 0" }, { opacity: 1, translate: "0 0" }], r.t0 + 0.15, 0.35);
      if (r.spans) karaAnim(r.spans, r.line, 0, { dim: "rgba(11,20,48,0.3)", ink: "#0b1430", em: "#e3122d", pop: true });
      void k;
    });
    scheduleCaps(caps, { dim: "rgba(255,255,255,0.4)" });
    hide0(ltCap);
    showAt(ltCap, it0.start);
    anim(ltCap, [{ opacity: 0, scale: "1 0" }, { opacity: 1, scale: "1 1" }], it0.start, 0.3);
  }

  /* ================= 9:16 ================= */
  async function vertical() {
    const TOP = { x: 60, y: 222, w: 880, h: 112 };
    const MON = { x: 60, y: 352, w: 880, h: 664 };
    const CAP = { x: 60, y: 1034, w: 880, h: 292 };
    const POD = { x: 60, y: 1346, w: 240, h: 228 };
    const INFO = { x: 316, y: 1346, w: 624, h: 228 };
    const TKY = 1590;
    const HX = POD.x + POD.w / 2;
    const HY = POD.y + (POD.h - 26) / 2;
    const PAD = 12;
    const IW = MON.w - PAD * 2;
    const IH = MON.h - PAD * 2;

    const shake = h("div", "bc-shake", root);
    const { wall, inner } = ledWall(shake, MON.x, MON.y, MON.w, MON.h, "bc-vmon");
    const pages = box(h("div", "bc-pages", inner), PAD, PAD, IW, IH);
    const over = box(h("div", "bc-pages bc-over", inner), PAD, PAD, IW, IH);
    const mkPage = (cls = "") => box(h("div", "bc-page " + cls, pages), 0, 0, IW, IH);

    // top strap: BREAKING + kicker + live clock
    const top = box(h("div", "bc-vtop", root), TOP.x, TOP.y, TOP.w, TOP.h);
    const kick = box(h("div", "bc-vkick", top), 0, 0, 500, TOP.h);
    const right = box(h("div", "bc-vright", top), 500, 0, TOP.w - 500, TOP.h);
    const liveB = h("div", "bc-live", right, `<i></i><b>${esc(tr("LIVE"))}</b>`);
    liveDot(liveB.querySelector("i"));
    const clkB = h("b", "bc-vclock", right, clockText(0));
    hook((t) => (clkB.textContent = clockText(t)));
    const kicks = [];
    function kickRow(text, t0, t1, color) {
      const el = box(h("div", "bc-vk", kick, `<span>${esc(upper(text))}</span>`), 0, 0, 500, TOP.h);
      if (color) el.style.setProperty("--c", color);
      kicks.push({ el, t0, t1 });
    }
    // captions
    const capBox = box(h("div", "bc-vcap", root), CAP.x, CAP.y, CAP.w, CAP.h);
    // anchor pod + info strap
    const pod = box(h("div", "bc-pod", root, `<div class="bc-pod-tag">${esc(upper(B.host))} · ${esc(upper(tr("Anchor")))}</div>`), POD.x, POD.y, POD.w, POD.h);
    const host = K.mascot(root, { size: 172 });
    host.el.classList.add("bc-host");
    const info = box(h("div", "bc-vinfo", root), INFO.x, INFO.y, INFO.w, INFO.h);
    let viSym = null;
    let viChg = null;
    if (TK0) {
      const up = (TK0.change || 0) >= 0;
      viSym = h("div", "bc-vi-sym", info, `<b>${esc(TK0.label)}</b>${TK0.value ? `<span>${esc(TK0.value)}</span>` : ""}`);
      viChg = h("div", "bc-vi-chg " + (up ? "pos" : "neg"), info, TK0.change != null ? `${up ? "▲" : "▼"} ${Math.abs(TK0.change).toFixed(2)}%` : "");
    } else viSym = h("div", "bc-vi-sym", info, `<b>${esc(B.topic)}</b>`);
    const viSpark = box(h("div", "bc-vi-spark see-through qa-skip", info), 24, 112, INFO.w - 48, 70);
    if (MKT && MKT.visual.series && MKT.visual.series.length > 2) {
      const pts = MKT.visual.series;
      const mn = Math.min(...pts);
      const mx = Math.max(...pts);
      const sw = INFO.w - 48;
      const d = pts.map((p, k) => `${k ? "L" : "M"}${((k / (pts.length - 1)) * sw).toFixed(1)},${(66 - ((p - mn) / (mx - mn || 1)) * 60).toFixed(1)}`).join("");
      viSpark.innerHTML = `<svg width="${sw}" height="70" viewBox="0 0 ${sw} 70"><path d="${d}" fill="none" stroke="${MOVEC}" stroke-width="4" stroke-linejoin="round"/></svg>`;
    }
    h("div", "bc-vi-foot", info, `${esc(upper(B.channel))} · ${esc(upper(B.dateShort))}`);
    // ticker
    const tick = box(h("div", "bc-ticker bc-vticker", root), 0, TKY, 1080, 56);
    const tB = tickerRow(tick, "b", upper(tr("Markets")), (tr2) => {
      fillPrices(tr2);
      fillHeadlines(tr2);
    });

    // pages per beat
    const secPages = SECS.map((s, i) => {
      const pg = mkPage("bc-secpg k-" + s.kind);
      pg.style.setProperty("--c", s.color || K.ACCENT);
      const built = buildKind(s, i, pg, IW, IH, true);
      return { s, pg, built };
    });
    // hook page
    const hk = T("hook");
    const ou = T("outro");
    const pgHook = mkPage("bc-vhook");
    const hkSlot = firstOf("story", "topic") || anySlot(0);
    const hkPic = pic(hkSlot, pgHook, IW, IH, "bc-ots");
    box(hkPic.el, (IW - hkPic.w) / 2, (IH - hkPic.h) / 2);
    h("div", "bc-livetag", hkPic.el, `<i></i>${esc(tr("LIVE"))}`);
    const scrim = box(h("div", "bc-scrim", pgHook), 0, 0, IW, IH);
    const f1 = FACTS[1] || { big: MKT ? K.fmtPct(MKT.visual.changePct) : "", small: B.topic, tone: DOWN ? "down" : "up" };
    const numZ = box(h("div", "bc-vnum", pgHook), 20, IH * 0.18, IW - 40, IH * 0.64);
    const nBig = box(h("div", "bc-hk-big " + (f1.tone || "flat"), numZ, esc(f1.big)), 0, 0, IW - 40, 250);
    fitLater(nBig, { min: 70, max: 220, maxH: 250, maxW: IW - 40 });
    const nSmall = box(h("div", "bc-hk-small", numZ, esc(upper(f1.small))), 0, 262, IW - 40, 50);
    fitLater(nSmall, { min: 18, max: 34, maxH: 50 });
    const spark = box(h("div", "bc-hk-spark see-through qa-skip", pgHook), 0, IH - 170, IW, 150);
    if (MKT && MKT.visual.series && MKT.visual.series.length > 2) {
      const pts = MKT.visual.series;
      const mn = Math.min(...pts);
      const mx = Math.max(...pts);
      const d = pts.map((p, k) => `${k ? "L" : "M"}${((k / (pts.length - 1)) * IW).toFixed(1)},${(140 - ((p - mn) / (mx - mn || 1)) * 130).toFixed(1)}`).join("");
      spark.innerHTML = `<svg width="${IW}" height="150" viewBox="0 0 ${IW} 150"><path d="${d}" fill="none" stroke="${MOVEC}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
    }
    // outro page (behind the CTA)
    const pgOut = mkPage("bc-voutro");
    const oSlots = [...new Set([firstOf("topic"), firstOf("story"), ...GAL.slice(0, 2)].filter(Boolean))].slice(0, 2);
    const oPics = oSlots.map((sl, k) => {
      const p = pic(sl, pgOut, (IW - 16) / 2, 220, "", { credit: false });
      box(p.el, k * ((IW + 16) / 2) + ((IW - 16) / 2 - p.w) / 2, IH - 220 + (220 - p.h) / 2);
      return p;
    });
    const cta = K.cta(root, { x: MON.x + 20, y: MON.y + 40, w: MON.w - 40 });
    cta.el.classList.add("bc-cta");

    // captions: every line of the short, big
    const capLines = [];
    hk.lines.forEach((L) => capLines.push(L));
    SECS.forEach((s) => {
      if (LINES[s.title.id]) capLines.push(LINES[s.title.id]);
      s.lines.forEach((l) => LINES[l.id] && capLines.push(LINES[l.id]));
    });
    ou.lines.forEach((L) => capLines.push(L));
    const caps = captionSet(capBox, "bc-vc", capLines, 7, 34);

    const cur = K.cursor(root);
    cur.el.classList.add("bc-cursor");
    const flash = h("div", "bc-flash see-through qa-skip", root);
    const fade = h("div", "bc-fade", root);

    /* ======== measure ======== */
    await K.ready();
    K.setRoot(stage);
    FITS.forEach(([el, o]) => K.fit(el, o));
    if (viSym) K.fit(viSym, { min: 22, max: 56, maxH: 72, maxW: INFO.w - 48 - (viChg ? viChg.offsetWidth + 20 : 0) });
    caps.forEach((c) => {
      K.fit(c.el, { min: 46, max: 86, maxH: CAP.h - 28 });
      c.el.style.top = px((CAP.h - c.el.offsetHeight) / 2);
    });
    const hkEnd0 = SECS.length ? T("sec-0").start + 0.2 : ou.start;
    const hl3 = hk.lines[2];
    kickRow(tr("Breaking"), 0, hl3 ? hl3.start - 0.1 : hkEnd0, "#e3122d");
    if (hl3) kickRow(tr("Developing"), hl3.start - 0.1, hkEnd0, AMBER);
    SECS.forEach((s, i) => kickRow(s.label, T(`sec-${i}`).start + 0.2, SECS[i + 1] ? T(`sec-${i + 1}`).start + 0.2 : ou.start + 0.2, s.kind === "twist" ? AMBER : s.color));
    kickRow(tr("Subscribe"), ou.start + 0.2, total + 1, "#e3122d");
    kicks.forEach((k) => K.fit(k.el.querySelector("span"), { min: 24, max: 50, maxH: TOP.h - 20, maxW: 460 }));
    startMarquee(tB.track, 80);
    const ctaH = cta.el.offsetHeight;
    const roomy = ctaH <= MON.h - 290;
    cta.el.style.top = px(MON.y + (roomy ? Math.max(24, (MON.h - 250 - ctaH) / 2) : Math.max(16, (MON.h - ctaH) / 2)));
    if (!roomy) oPics.forEach((p) => (p.el.style.visibility = "hidden"));
    const btnRect = (b) => ({ x: cta.el.offsetLeft + b.el.offsetLeft, y: cta.el.offsetTop + b.el.offsetTop, w: b.el.offsetWidth, h: b.el.offsetHeight });
    // bursts are placed from the settled button layout
    E.seek(total - 0.05);
    K.ctaBursts(cta, root);
    const itemRects = secPages.map((sp) => {
      const m = {};
      Object.entries(sp.built.items).forEach(([k, it]) => it && it.el && (m[k] = K.rectOf(it.el)));
      return m;
    });

    /* ======== schedule ======== */
    // ambient
    // the anchor crashes into the pod
    host.place(0, 0.001, HX, -300, 2.6);
    host.place(0.1, 0.42, HX, HY, 1, "spring");
    host.react(0.4, "wow");
    anim(pod, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], 0.05, 0.35, { ease: "spring" });
    anim(info, [{ opacity: 0, translate: "120px 0" }, { opacity: 1, translate: "0 0" }], 0.35, 0.4, { ease: "out" });
    const sp0 = viSpark.querySelector("path");
    if (sp0) {
      const L = sp0.getTotalLength();
      sp0.style.strokeDasharray = L;
      anim(sp0, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], 0.5, 1.6, { ease: "inOut" });
    }
    anim(top, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], 0.02, 0.3, { ease: "out" });
    anim(tick, [{ translate: "0 80px", opacity: 0 }, { translate: "0 0", opacity: 1 }], 0.2, 0.35);
    anim(wall, [{ scale: "1 0.02", filter: "brightness(3)" }, { scale: "1 1", filter: "brightness(1)" }], 0.05, 0.35, { ease: "out" });
    anim(flash, [{ opacity: 0.95, backgroundColor: "#fff" }, { opacity: 0.5, backgroundColor: "#e3122d", offset: 0.35 }, { opacity: 0 }], 0, 0.5, { ease: "out" });
    cue(0.03, "boom", 1);
    cue(0.12, "whoosh", 0.7);
    kicks.forEach((k) => {
      hide0(k.el);
      showAt(k.el, k.t0);
      hideAt(k.el, k.t1);
      anim(k.el, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], k.t0, 0.3, { ease: "out" });
      anim(k.el.querySelector("span"), [{ opacity: 0, scale: 1.6 }, { opacity: 1, scale: 1 }], k.t0 + 0.08, 0.25, { ease: "out" });
    });
    loop(kick, [{ filter: "brightness(1)" }, { filter: "brightness(1.35)" }, { filter: "brightness(1)" }], 0, 0.9);

    // hook
    const l2 = hk.lines[1];
    const l3 = hk.lines[2];
    const hookEnd = SECS.length ? T("sec-0").start + 0.2 : ou.start + 0.2;
    hide0(pgHook);
    showAt(pgHook, 0);
    hideAt(pgHook, hookEnd);
    anim(hkPic.el, [{ opacity: 0, scale: 1.5, filter: "blur(14px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], 0.08, 0.4, { ease: "out" });
    if (hkPic.img) kenBurns(hkPic.img, 0, hookEnd + 0.5);
    set(scrim, { opacity: 0 }, 0);
    hide0(numZ);
    if (l2) {
      anim(scrim, [{ opacity: 0 }, { opacity: 1 }], l2.start - 0.15, 0.2);
      showAt(numZ, l2.start - 0.12);
      anim(nBig, [{ opacity: 0, scale: 3, filter: "blur(18px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], l2.start - 0.12, 0.32, { ease: "out" });
      anim(nSmall, [{ opacity: 0 }, { opacity: 1 }], l2.start + 0.3, 0.3);
      const sp = spark.querySelector("path");
      if (sp) {
        const L = sp.getTotalLength();
        sp.style.strokeDasharray = L;
        anim(sp, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], l2.start, 1.3, { ease: "inOut" });
      }
      cue(l2.start - 0.1, "boom", 1);
      anim(shake, [{ translate: "0 0" }, { translate: "14px -8px" }, { translate: "-10px 6px" }, { translate: "0 0" }], l2.start + 0.15, 0.3, { ease: "linear" });
      anim(flash, [{ opacity: 0.6, backgroundColor: MOVEC }, { opacity: 0 }], l2.start - 0.1, 0.35, { ease: "out" });
      K.burst(root, MON.x + MON.w / 2, MON.y + MON.h * 0.42, l2.start + 0.1, { n: 24, dist: 360, colors: [MOVEC, "#fff", "#ffd43b"], kind: "spark", sound: false, z: 120 });
      host.react(l2.start + 0.15, DOWN ? "oops" : "money");
    }
    if (l3) {
      anim(top, [{ "--dev": 0 }, { "--dev": 1 }], l3.start - 0.1, 0.2);
      host.react(l3.start + 0.2, "hmm");
      cue(l3.start, "riser", 0.5);
      anim(numZ, [{ opacity: 1 }, { opacity: 0.25 }], l3.start - 0.1, 0.3, { fill: "forwards" });
      hideAt(numZ, l3.start + 0.2);
    }

    // beats
    const burstAt = (t, color, n = 22) => K.burst(root, MON.x + MON.w / 2, MON.y + MON.h / 2, t, { n, dist: 360, colors: [color, "#ffffff", "#ffd43b"], kind: "spark", sound: false, z: 120 });
    const ENTERS = [
      [{ opacity: 0, translate: "0 120px" }, { opacity: 1, translate: "0 0" }],
      [{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }],
      [{ opacity: 0, translate: "160px 0" }, { opacity: 1, translate: "0 0" }],
      [{ opacity: 0, rotate: "x 70deg" }, { opacity: 1, rotate: "x 0deg" }],
    ];
    secPages.forEach((sp, i) => {
      const s = sp.s;
      const blk = T(`sec-${i}`);
      const S = blk.start;
      const swap = S + 0.2;
      const nextSwap = SECS[i + 1] ? T(`sec-${i + 1}`).start + 0.2 : ou.start + 0.2;
      const titleL = LINES[s.title.id];
      stinger(root, S - 0.3, { label: s.label, sub: `${i + 1} / ${N}` });
      hide0(sp.pg);
      showAt(sp.pg, swap);
      hideAt(sp.pg, nextSwap);
      anim(sp.pg, ENTERS[i % ENTERS.length], swap, 0.45, { ease: "out" });
      host.react(titleL.start + 0.1, s.kind === "twist" ? "hmm" : K.KIND_REACT[s.kind] || "wow");
      host.morph(titleL.start + 0.3, K.KIND_SHAPE[s.kind] || "news");
      host.morph(titleL.end + 0.4, "owl");
      runSection(s, i, {
        pg: sp.pg,
        built: sp.built,
        punchHost: over,
        w: IW,
        hh: IH,
        t0: swap,
        t1: nextSwap,
        cur,
        host,
        fallbackT: Math.max(swap + 0.4, titleL.start),
        shakeEl: shake,
        burstAt,
        onPoint: null,
      });
      if (s.kind === "twist") {
        const fr = h("div", "bc-alertframe see-through qa-skip", root);
        hide0(fr);
        showAt(fr, swap);
        hideAt(fr, nextSwap);
        loop(fr, [{ opacity: 0.15 }, { opacity: 1 }, { opacity: 0.15 }], swap, 0.8);
      }
    });
    void itemRects;

    // outro: CTA on the monitor
    const o0 = ou.start;
    stinger(root, o0 - 0.3, { label: B.channel, sub: tr("Subscribe") });
    hide0(pgOut);
    showAt(pgOut, o0 + 0.2);
    anim(pgOut, [{ opacity: 0 }, { opacity: 1 }], o0 + 0.2, 0.4);
    oPics.forEach((p) => p.img && kenBurns(p.img, o0, total - o0));
    host.place(o0 + 0.2, 0.6, HX, HY - 4, 1.1, "springSoft");
    cur.to(0, 0.01, 1000, 2100);
    hide0(cur.el);
    showAt(cur.el, o0 + 0.3);
    anim(cur.el, [{ opacity: 0 }, { opacity: 1 }], o0 + 0.3, 0.3);
    cur.to(o0 + 0.2, 0.6, 900, 1250);
    Object.entries(cta.btns).forEach(([k, b]) => {
      const rr = btnRect(b);
      cur.to(b.t - 0.55, 0.5, rr.x + rr.w * 0.5, rr.y + rr.h * 0.55).click(b.t);
      host.react(b.t + 0.05, k === "subscribe" ? "love" : k === "comment" ? "hmm" : "yay");
    });
    const subB = cta.btns.subscribe;
    if (subB) host.morph(subB.t + 0.3, "check").morph(subB.t + 1.4, "owl");
    loop(cta.el, [{ translate: "0 0" }, { translate: "0 -6px" }, { translate: "0 0" }], o0 + 1, 2.2);
    anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.6, 0.6, { ease: "linear", fill: "forwards" });

    scheduleCaps(caps, { dim: "rgba(255,255,255,0.38)", em: "#ffd43b", pop: true, hold: 1.2, sc0: 0.9 });
  }

  if (V) {
    document.body.classList.add("bc-vert");
    await vertical();
  } else await long();
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
