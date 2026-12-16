/* Trader template: a dark pro trading desk. Glass widgets, live candles, order book, tape and a watchlist;
   the pixel owl is the desk's bot assistant living in its own pod. Sections maximise out of the widget grid. */
(async function () {
  const { anim, set, loop, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, LINES, IMG, h, esc, icon, tr } = K;
  const V = K.VERTICAL;
  const stage = K.$("#stage");
  document.body.classList.add("trd", V ? "trd-v" : "trd-l");
  h("div", "tr-bg", stage);
  const gridBg = h("div", "tr-gridbg see-through", stage);
  const glowA = h("div", "tr-glow a see-through", stage);
  const glowB = h("div", "tr-glow b see-through", stage);
  const camEl = h("div", "cam", stage);
  const hostLayer = h("div", "tr-hostlayer", stage);
  const hostFloat = h("div", "tr-hostfloat", hostLayer);

  /* ================= data ================= */
  const SEC = B.sections;
  const MKT = SEC.find((s) => s.kind === "market");
  const MV = MKT ? MKT.visual : null;
  const TK = B.ticker || [];
  const SYM = MV ? MV.symbol : TK[0] ? TK[0].label : K.initials(B.topic);
  const CHG = MV ? MV.changePct : TK[0] && TK[0].change != null ? TK[0].change : B.facts && B.facts[1] && B.facts[1].tone === "down" ? -1 : 1;
  const UP = CHG >= 0;
  const CURR = MV ? MV.currency : "USD";
  const money = (v) => K.fmtMoney(v, CURR);
  const pct1 = (v) => (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(1) + "%";
  const PRICE_TXT = MV ? money(MV.price) : TK[0] && TK[0].value ? TK[0].value : "";
  const FACT = B.facts && B.facts[1] ? B.facts[1] : { big: pct1(CHG), small: SYM, tone: UP ? "up" : "down" };
  const FACT3 = B.facts && B.facts[2] ? B.facts[2] : null;
  const nz = (i, k) => {
    const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  function synth() {
    const r = rand(K.hash(B.topic + "series"));
    let v = 100;
    const out = [];
    for (let i = 0; i < 60; i++) {
      v *= 1 + (r() - 0.5) * 0.035 + (i > 44 ? (UP ? 0.009 : -0.011) : 0.001);
      out.push(+v.toFixed(2));
    }
    return out;
  }
  const SERIES = MV && MV.series && MV.series.length > 8 ? MV.series.slice(-64) : synth();
  function ohlc(series, seed) {
    const r = rand(K.hash(seed));
    return series.map((c, i) => {
      const o = i ? series[i - 1] : c * (1 + (r() - 0.5) * 0.012);
      const hi = Math.max(o, c) * (1 + r() * 0.011);
      const lo = Math.min(o, c) * (1 - r() * 0.011);
      const vol = 0.3 + r() * 0.6 + Math.min(1.6, (Math.abs(c - o) / o) * 30);
      return { o, h: hi, l: lo, c, vol };
    });
  }
  const OHLC = ohlc(SERIES, B.topic);
  const axFmt = (v) => (v >= 10000 ? Math.round(v).toLocaleString("en-US") : v >= 1000 ? v.toFixed(0) : v.toFixed(2));
  const slotOk = (s) => s && IMG[s];
  const pick = (...c) => c.find((s) => IMG[s]) || null;
  const GAL = (B.gallery || []).filter((s) => IMG[s]);
  const KREACT = { story: "wow", market: "money", numbers: "money", trends: "fire", profile: "yay", people: "love", gallery: "yay", drivers: "hmm", twist: "wow", watch: "hmm" };
  const TONE_TAG = (tone) => (tone === "pressure" ? ["bear", "BEARISH", "down"] : tone === "support" ? ["bull", "BULLISH", "up"] : ["neu", "NEUTRAL", "flat"]);
  const lineOf = (l) => LINES[l.id];

  /* ================= small helpers ================= */
  function box(el, x, y, w, hh) {
    el.style.position = "absolute";
    el.style.left = x + "px";
    el.style.top = y + "px";
    if (w != null) el.style.width = w + "px";
    if (hh != null) el.style.height = hh + "px";
    return el;
  }
  function frame(slot, maxW, maxH) {
    const ar = clamp(K.imageAR(slot), 0.45, 2.6);
    let w = maxW;
    let hh = w / ar;
    if (hh > maxH) {
      hh = maxH;
      w = hh * ar;
    }
    return { w: Math.round(w), h: Math.round(hh) };
  }
  function picBox(parent, slot, cls, w, hh, o = {}) {
    const fr = h("div", "pf " + (cls || ""), parent);
    fr.style.width = w + "px";
    fr.style.height = hh + "px";
    const im = K.image(slot, fr, "pf-img", { credit: o.credit ?? w >= 300 });
    return { el: fr, im };
  }
  function hide0(...els) {
    els.flat().forEach((e) => e && set(e, { opacity: 0, visibility: "hidden" }, 0));
  }
  function showAt(el, t, kf = [{ opacity: 0 }, { opacity: 1 }], dur = 0.4, o = {}) {
    if (!el) return;
    set(el, { visibility: "visible" }, t);
    anim(el, kf, t, dur, o);
  }
  function hideAt(el, t, dur = 0.3, kf = [{ opacity: 1 }, { opacity: 0 }], o = {}) {
    if (!el) return;
    anim(el, kf, t, dur, { fill: "forwards", ...o });
    set(el, { visibility: "hidden" }, t + dur);
  }
  /** title words that light up as spoken */
  function words(parent, line, cls = "kw") {
    const spans = [];
    line.tokens.forEach((tk, i) => {
      const sp = h("span", cls + (tk.em ? " em" : ""), parent);
      sp.textContent = tk.w;
      spans.push(sp);
      if (i < line.tokens.length - 1) parent.appendChild(document.createTextNode(" "));
    });
    return spans;
  }
  function karaoke(spans, toks, o = {}) {
    spans.forEach((sp, i) => anim(sp, [{ color: o.dim || "var(--dim)" }, { color: toks[i].em ? o.em || "var(--hi)" : o.ink || "var(--ink)" }], toks[i].s, 0.12));
  }
  /** split tokens into pages that fit the box at a fixed font size */
  function pages(boxEl, toks, fs, cls) {
    const out = [];
    let pg = null;
    const maxH = boxEl.clientHeight;
    const maxW = boxEl.clientWidth;
    const start = () => {
      const el = h("div", "pg " + (cls || ""), boxEl);
      el.style.fontSize = fs + "px";
      pg = { el, spans: [], toks: [] };
      out.push(pg);
    };
    start();
    toks.forEach((tk) => {
      const sp = h("span", "cw" + (tk.em ? " em" : ""), pg.el);
      sp.textContent = tk.w;
      const sep = document.createTextNode(" ");
      pg.el.appendChild(sep);
      if (pg.spans.length && (pg.el.offsetHeight > maxH + 1 || pg.el.scrollWidth > maxW + 1)) {
        sp.remove();
        sep.remove();
        start();
        pg.el.appendChild(sp);
        pg.el.appendChild(sep);
      }
      pg.spans.push(sp);
      pg.toks.push(tk);
    });
    return out;
  }
  /** sequential karaoke captions in one box; items = [{toks, end}] */
  function track(boxEl, items, fs, o = {}) {
    const all = [];
    items.forEach((it) => {
      if (!it.toks.length) return;
      pages(boxEl, it.toks, fs, o.cls).forEach((p, j) => all.push({ ...p, tIn: j === 0 ? p.toks[0].s - 0.22 : p.toks[0].s - 0.05, end: it.end }));
    });
    all.forEach((p, k) => {
      const nx = all[k + 1];
      let tOut = p.end + (o.hold ?? 0.6);
      if (nx) tOut = nx.tIn - p.end < 1.3 ? nx.tIn - 0.12 : Math.min(tOut, nx.tIn - 0.12);
      if (o.until != null) tOut = Math.min(tOut, o.until);
      p.tOut = Math.max(p.tIn + 0.25, tOut);
      hide0(p.el);
      showAt(p.el, p.tIn, [{ opacity: 0, translate: "0 16px", scale: 0.97 }, { opacity: 1, translate: "0 0", scale: 1 }], 0.2);
      hideAt(p.el, p.tOut, 0.08);
      karaoke(p.spans, p.toks);
    });
    return all;
  }
  function scramble(el, text, t, dur = 1.0) {
    const m = String(text).match(/^([^\d]*)([\d,]*\.?\d+)(.*)$/);
    if (!m) {
      el.textContent = text;
      return;
    }
    const target = parseFloat(m[2].replace(/,/g, ""));
    const dec = (m[2].split(".")[1] || "").length;
    const comma = m[2].includes(",");
    hook((tt) => {
      const p = prog(tt, t, t + dur);
      let s2;
      if (tt < t) s2 = "––";
      else if (p < 0.3) {
        const r = rand(Math.floor(tt * 30) + 7);
        s2 = m[2].replace(/\d/g, () => String(Math.floor(r() * 10)));
      } else {
        const v = target * easeOut(p);
        s2 = v.toFixed(dec);
        if (comma) s2 = Number(s2).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
      }
      el.textContent = m[1] + s2 + m[3];
    });
  }
  function shake(el, t, amp = 10, dur = 0.35) {
    anim(el, [{ translate: "0 0" }, { translate: `${amp}px ${-amp * 0.6}px` }, { translate: `${-amp * 0.8}px ${amp * 0.5}px` }, { translate: `${amp * 0.4}px ${amp * 0.3}px` }, { translate: "0 0" }], t, dur, { ease: "linear" });
  }
  function spark(w, hh, seed, tone) {
    const r = rand(K.hash(seed));
    let v = 0.5;
    const pts = [];
    for (let i = 0; i < 24; i++) {
      v = clamp(v + (r() - 0.5) * 0.22 + (tone === "up" ? 0.025 : tone === "down" ? -0.025 : 0), 0.05, 0.95);
      pts.push(v);
    }
    const d = pts.map((p, i) => `${i ? "L" : "M"}${((i / 23) * w).toFixed(1)},${((1 - p) * hh).toFixed(1)}`).join("");
    return { d, area: `${d}L${w},${hh}L0,${hh}Z` };
  }

  /* ================= candlestick chart ================= */
  function candles(parent, data, o) {
    const w = o.w;
    const hh = o.h;
    const vh = o.volH || 0;
    const axis = o.axis ? 84 : 0;
    const ph = hh - (vh ? vh + 12 : 0);
    const n = data.length;
    const cw = (w - axis) / n;
    let mn = Math.min(...data.map((d) => d.l));
    let mx = Math.max(...data.map((d) => d.h));
    if (o.prev != null) ((mn = Math.min(mn, o.prev)), (mx = Math.max(mx, o.prev)));
    const pad = 12;
    const Y = (p) => pad + (1 - (p - mn) / (mx - mn || 1)) * (ph - pad * 2);
    const X = (i) => i * cw + cw / 2;
    const vmax = Math.max(...data.map((d) => d.vol));
    let g = "";
    let c = "";
    let vb = "";
    for (let i = 0; i <= 4; i++) {
      const y = pad + (i * (ph - pad * 2)) / 4;
      g += `<line class="cg" x1="0" x2="${w - axis}" y1="${y}" y2="${y}"/>`;
      if (axis) g += `<text class="cax" x="${w - axis + 12}" y="${y + 5}">${axFmt(mx - (i * (mx - mn)) / 4)}</text>`;
    }
    for (let i = 1; i < 6; i++) g += `<line class="cg" x1="${(i * (w - axis)) / 6}" x2="${(i * (w - axis)) / 6}" y1="0" y2="${hh}"/>`;
    const bw = Math.max(2, cw * 0.62);
    data.forEach((d, i) => {
      const x = X(i);
      const up = d.c >= d.o;
      c += `<g class="cd ${up ? "u" : "d"}"><line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${Y(d.h).toFixed(1)}" y2="${Y(d.l).toFixed(1)}"/><rect x="${(x - bw / 2).toFixed(1)}" y="${Math.min(Y(d.o), Y(d.c)).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(2, Math.abs(Y(d.o) - Y(d.c))).toFixed(1)}" rx="1.2"/></g>`;
      if (vh) vb += `<rect class="vb ${up ? "u" : "d"}" x="${(x - bw / 2).toFixed(1)}" y="${(hh - (d.vol / vmax) * vh).toFixed(1)}" width="${bw.toFixed(1)}" height="${((d.vol / vmax) * vh).toFixed(1)}"/>`;
    });
    const last = data[n - 1];
    const lastUp = o.prev != null ? last.c >= o.prev : last.c >= data[0].c;
    const svg = `<svg class="cs" width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}">
      <g>${g}</g><g class="vbs">${vb}</g>
      ${o.prev != null ? `<line class="cprev" x1="0" x2="${w - axis}" y1="${Y(o.prev).toFixed(1)}" y2="${Y(o.prev).toFixed(1)}"/>` : ""}
      <g class="cds">${c}</g>
      <line class="clast ${lastUp ? "u" : "d"}" x1="0" x2="${w - axis}" y1="0" y2="0"/>
      <g class="cxh"><line class="cxv" x1="0" x2="0" y1="0" y2="${hh}"/><line class="cxl" x1="0" x2="${w - axis}" y1="0" y2="0"/><circle class="cxd" r="6"/></g>
      ${axis ? `<g class="ctag xt"><rect x="${w - axis + 4}" y="-15" width="${axis - 6}" height="30" rx="6"/><text x="${w - axis / 2 + 1}" y="6" text-anchor="middle"></text></g>` : ""}
      ${axis ? `<g class="ctag ${lastUp ? "u" : "d"} lt"><rect x="${w - axis + 4}" y="-15" width="${axis - 6}" height="30" rx="6"/><text x="${w - axis / 2 + 1}" y="6" text-anchor="middle"></text></g>` : ""}
    </svg>`;
    const wrap = h("div", "cwrap " + (o.cls || ""), parent, svg);
    wrap.style.width = w + "px";
    wrap.style.height = hh + "px";
    const cds = K.$$(".cd", wrap);
    const vbs = K.$$(".vb", wrap);
    cds.forEach((e) => ((e.style.transformBox = "fill-box"), (e.style.transformOrigin = "50% 50%")));
    vbs.forEach((e) => ((e.style.transformBox = "fill-box"), (e.style.transformOrigin = "50% 100%")));
    const lastL = K.$(".clast", wrap);
    const xh = K.$(".cxh", wrap);
    const xv = K.$(".cxv", wrap);
    const xl = K.$(".cxl", wrap);
    const xd = K.$(".cxd", wrap);
    const lt = K.$(".lt", wrap);
    const xt = K.$(".xt", wrap);
    const api = {
      el: wrap, cds, vbs, X, Y, n, data,
      /** candles print one by one; the last-price line and tag ride the newest candle */
      draw(t0, dur, o2 = {}) {
        cds.forEach((e, i) => anim(e, [{ opacity: 0, scale: "1 0.15" }, { opacity: 1, scale: "1 1" }], t0 + (i / n) * dur, 0.2, { ease: "out" }));
        vbs.forEach((e, i) => anim(e, [{ scale: "1 0" }, { scale: "1 1" }], t0 + (i / n) * dur, 0.25, { ease: "out" }));
        const t1 = t0 + dur;
        const tEnd = o2.until ?? 1e9;
        hook((t) => {
          const on = t >= t0 && t < tEnd;
          const k = Math.min(n - 1, Math.max(0, Math.floor(prog(t, t0, t1) * (n - 1) + 0.0001)));
          const d = data[k];
          const y = Y(d.c).toFixed(1);
          lastL.style.opacity = on ? 0.9 : 0;
          lastL.setAttribute("y1", y);
          lastL.setAttribute("y2", y);
          if (lt) {
            lt.style.opacity = on ? 1 : 0;
            lt.setAttribute("transform", `translate(0 ${y})`);
            lt.lastChild.textContent = axFmt(o2.real && t >= t1 ? o2.real : d.c);
          }
          // crosshair follows the newest candle, then wanders the history
          let xi = k;
          if (t > t1) xi = (n - 1) * (0.55 + 0.42 * Math.sin((t - t1) * 0.33 - Math.PI / 2 + 1.6));
          const ki = clamp(Math.round(xi), 0, n - 1);
          const xx = X(xi).toFixed(1);
          const yy = Y(data[ki].c).toFixed(1);
          xh.style.opacity = on && o2.cross !== false ? 1 : 0;
          xv.setAttribute("x1", xx);
          xv.setAttribute("x2", xx);
          xl.setAttribute("y1", yy);
          xl.setAttribute("y2", yy);
          xd.setAttribute("cx", xx);
          xd.setAttribute("cy", yy);
          if (xt) {
            xt.style.opacity = on && o2.cross !== false && Math.abs(+yy - +y) > 26 ? 1 : 0;
            xt.setAttribute("transform", `translate(0 ${yy})`);
            xt.lastChild.textContent = axFmt(data[ki].c);
          }
        });
        return api;
      },
    };
    return api;
  }

  /* ================= ambient desk widgets ================= */
  function orderBook(parent, mid, rows) {
    const el = h("div", "ob qa-skip", parent);
    const tick = mid * 0.0009;
    const rr = [];
    const mk = (side, k, price) => {
      const r = h("div", "obr " + side, el);
      const bar = h("i", "obbar", r);
      const p = h("span", "obp", r, axFmt(price));
      const s = h("span", "obs", r, "");
      rr.push({ r, bar, s, k, side });
    };
    for (let i = rows; i >= 1; i--) mk("ask", rr.length, mid + i * tick);
    const sp = h("div", "obmid", el, `<b>${axFmt(mid)}</b><span>${UP ? "▲" : "▼"} ${pct1(CHG)}</span>`);
    for (let i = 1; i <= rows; i++) mk("bid", rr.length, mid - i * tick);
    hook((t) => {
      const st = Math.floor(t * 6);
      rr.forEach((x) => {
        const base = 0.25 + 0.55 * nz(x.k, 3) + 0.2 * Math.sin(t * (1.3 + nz(x.k, 5)) + x.k);
        x.bar.style.width = (clamp(base, 0.06, 1) * 100).toFixed(1) + "%";
        x.s.textContent = (Math.round(nz(x.k, st) * 4800) + 120).toLocaleString("en-US");
        x.r.classList.toggle("fl", nz(x.k, st + 11) > 0.86);
      });
    });
    return { el, mid: sp };
  }
  function tape(parent, mid, n = 26) {
    const wrapEl = h("div", "tape", parent);
    const trk = h("div", "trk", wrapEl);
    const r = rand(K.hash(B.topic + "tape"));
    let html = "";
    for (let i = 0; i < n; i++) {
      const up = r() > (UP ? 0.4 : 0.6);
      const p = mid * (1 + (r() - 0.5) * 0.004);
      const tm = `${String(15 - Math.floor(i / 20)).padStart(2, "0")}:${String(59 - (i % 60)).padStart(2, "0")}:${String(Math.floor(r() * 60)).padStart(2, "0")}`;
      html += `<div class="tp ${up ? "u" : "d"}"><span>${tm}</span><b>${axFmt(p)}</b><em>${Math.round(r() * 2400 + 10)}</em><i>${up ? "▲" : "▼"}</i></div>`;
    }
    trk.innerHTML = html + html;
    loop(trk, [{ translate: "0 0" }, { translate: `0 ${-n * 30}px` }], 0, n * 0.55, { ease: "linear" });
    return wrapEl;
  }
  function watchRows(parent, max) {
    const rows = [];
    TK.slice(0, 4).forEach((x) => rows.push({ a: x.label, b: x.value || "", c: x.change != null ? pct1(x.change) : "", up: (x.change || 0) >= 0 }));
    const tsec = SEC.find((s) => s.kind === "trends");
    if (tsec) tsec.visual.themes.forEach((x) => rows.push({ a: x.term, b: `${x.count}`, c: tr("mentions"), up: true, buzz: true }));
    (B.topics || []).forEach((x) => rows.push({ a: x, b: "", c: tr("trending"), up: true, buzz: true }));
    const el = h("div", "wl qa-skip", parent);
    rows.slice(0, max).forEach((x, i) => {
      const r = h("div", "wlr" + (x.buzz ? " bz" : x.up ? " u" : " d"), el);
      h("span", "wa", r, esc(x.a));
      h("span", "wb", r, esc(x.b));
      const c = h("span", "wc", r, esc(x.c));
      const fl = h("i", "wfl", c);
      loop(fl, [{ opacity: 0 }, { opacity: 0.95, offset: 0.08 }, { opacity: 0, offset: 0.4 }, { opacity: 0 }], 0.3 + i * 0.41, 1.7 + nz(i, 2) * 1.6, { ease: "out" });
    });
    return el;
  }
  function heatmap(parent) {
    const el = h("div", "hm qa-skip", parent);
    const tiles = [];
    TK.slice(0, 3).forEach((x) => tiles.push({ a: x.label, b: x.change != null ? pct1(x.change) : x.value || "", v: x.change || 0 }));
    const tsec = SEC.find((s) => s.kind === "trends");
    if (tsec) tsec.visual.themes.forEach((x) => tiles.push({ a: x.term, b: `${x.count}×`, heat: x.count }));
    (B.sources || []).forEach((s2) => tiles.push({ a: s2.split(" · ")[0], b: tr("source"), heat: 0 }));
    const maxHeat = Math.max(1, ...tiles.map((x) => x.heat || 0));
    tiles.slice(0, 11).forEach((x, i) => {
      const tl = h("div", "hmt" + (i === 0 ? " big" : ""), el, `<b>${esc(x.a)}</b><span>${esc(x.b)}</span>`);
      let col;
      if (x.heat == null) col = x.v >= 0 ? `rgba(22,224,138,${(0.25 + Math.min(0.6, Math.abs(x.v) / 8)).toFixed(2)})` : `rgba(255,61,94,${(0.25 + Math.min(0.6, Math.abs(x.v) / 8)).toFixed(2)})`;
      else if (x.heat > 0) col = K.soft(K.ACCENT, 0.18 + (x.heat / maxHeat) * 0.5);
      else col = "rgba(90,110,140,0.22)";
      tl.style.background = col;
      loop(tl, [{ filter: "brightness(1)" }, { filter: "brightness(1.7)", offset: 0.1 }, { filter: "brightness(1)", offset: 0.35 }, { filter: "brightness(1)" }], 0.5 + nz(i, 9) * 3, 2.4 + nz(i, 4) * 2.2, { ease: "out" });
      tiles[i].el = tl;
    });
    return el;
  }
  function gauge(parent, net) {
    const el = h("div", "gg", parent);
    el.innerHTML = `<svg viewBox="0 0 260 150"><defs><linearGradient id="trg" x1="0" x2="1"><stop offset="0" stop-color="#ff3d5e"/><stop offset=".5" stop-color="#7d8aa0"/><stop offset="1" stop-color="#16e08a"/></linearGradient></defs>
      <path d="M24 134 A106 106 0 0 1 236 134" fill="none" stroke="url(#trg)" stroke-width="18" stroke-linecap="round"/>
      <g class="ndl" style="transform-origin:130px 134px"><path d="M130 134 L130 44" stroke="#eef3f8" stroke-width="6" stroke-linecap="round"/></g>
      <circle cx="130" cy="134" r="12" fill="#eef3f8"/></svg>`;
    return { el, needle: K.$(".ndl", el), ang: clamp(net / 3, -1, 1) * 70 };
  }

  /* ================= section visuals (shared by both formats) ================= */
  /** builds the visual of one section inside `va` (w × hh); returns {on:{cue:(t,end)=>…}, parts:[…], enter(t)} */
  function visual(s, va, w, hh, fmt) {
    const v = s.visual;
    const on = {};
    const parts = [];
    const fit = [];
    const vert = fmt === "v";
    const card = (cls, parent = va) => {
      const c = h("div", "wc " + cls, parent);
      parts.push(c);
      return c;
    };
    const flash = (el, t, tone) => {
      const f = h("i", "wflash " + (tone || ""), el);
      hide0(f);
      showAt(f, t, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }], 0.9);
    };
    const focusOn = (el, t, end) => {
      const f = h("i", "wfocus", el);
      hide0(f);
      showAt(f, t - 0.1, [{ opacity: 0 }, { opacity: 1 }], 0.25);
      if (end) hideAt(f, end - 0.15, 0.25);
    };
    if (s.kind === "story") {
      const slot = pick("story", "topic", "gallery-0");
      let x0 = 0;
      let hero = null;
      if (slot) {
        const f = vert ? frame(slot, w, hh - 250) : frame(slot, 640, hh);
        hero = picBox(va, slot, "vs-hero", f.w, f.h);
        if (vert) box(hero.el, (w - f.w) / 2, 0, f.w, f.h);
        else box(hero.el, 0, (hh - f.h) / 2, f.w, f.h);
        h("div", "flashtag", hero.el, `<i></i>${tr("BREAKING")}`);
        parts.push(hero.el);
        x0 = vert ? 0 : f.w + 26;
      }
      const col = h("div", "vcol", va);
      if (vert) box(col, 0, hero ? parseFloat(hero.el.style.height) + 22 : 0, w, null);
      else box(col, x0, 0, w - x0, hh);
      const lead = card("vs-lead", col);
      const src = h("div", "srcrow", lead);
      K.mono(v.lead.source, src);
      h("div", "", src, `<b>${esc(v.lead.source)}</b> · ${esc(v.lead.ago)}`);
      const lt = h("div", "vs-lt", lead, esc(v.lead.title));
      K.clampLines(lt, vert ? 2 : 3);
      on.lead = (t, e) => {
        if (hero) K.kenBurns(hero.im, t - 2, 14);
        focusOn(lead, t, e);
      };
      if (!vert) {
        const cov = card("vs-cov", col);
        h("div", "wh", cov, `${icon("news")}<span>${tr("Coverage")}</span>`);
        const row = h("div", "covrow", cov);
        const cnt = h("div", "bigmono", row, "0");
        h("div", "covlab", row, tr("outlets"));
        const av = h("div", "avs", row);
        const avs = [v.lead.source, ...v.related.map((r) => r.source)].slice(0, 5).map((x) => K.mono(x, av, "mono round"));
        const ax = h("div", "covax", cov);
        h("i", "base", ax);
        const pts = (v.timeline || []).map((p) => {
          const e = h("i", "pt", ax);
          e.style.left = `${(1 - p) * 100}%`;
          return e;
        });
        on.coverage = (t, e) => {
          hook((tt) => (cnt.textContent = Math.round(easeOut(prog(tt, t, t + 1.1)) * v.outlets)));
          anim(avs, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], t, 0.35, { stagger: 0.08, ease: "spring" });
          anim(pts, [{ opacity: 0, scale: 0 }, { opacity: 1, scale: 1 }], t + 0.2, 0.3, { stagger: Math.min(0.1, 1.2 / Math.max(1, pts.length)), ease: "spring" });
          focusOn(cov, t, e);
          cue(t, "blip", 0.5);
        };
        const why = card("vs-why", col);
        h("div", "wh", why, `${icon("bolt")}<span>${tr("Why it matters")}</span>`);
        const rel = v.related[0];
        h("div", "catrow2", why, `<div class="caticon2">${icon(K.CAT_ICON[v.categoryKey || v.category] || "news")}</div><div><b>${esc(v.category || "")}</b><span>${tr("Story type")} · ${v.outlets} ${tr("outlets")}</span></div>`);
        if (rel) {
          const rr = h("div", "relrow", why);
          K.mono(rel.source, rr);
          K.clampLines(h("div", "rt", rr, esc(rel.title)), 1);
        }
        on.why = (t, e) => {
          anim(K.$(".caticon2", why), [{ rotate: "-14deg", scale: 0.6 }, { rotate: "0deg", scale: 1 }], t, 0.6, { ease: "spring" });
          focusOn(why, t, e);
        };
      }
    } else if (s.kind === "market") {
      const up = v.changePct >= 0;
      const cwW = vert ? w : 900;
      const chartH = vert ? hh - 200 : hh;
      const cc = card("vm-chart");
      if (vert) box(cc, 0, 214, w, chartH - 14);
      else box(cc, 0, 0, cwW, hh);
      h("div", "wh", cc, `${icon("chart")}<span>${esc(v.symbol)} · ${esc(tr(v.seriesLabel || ""))}</span><em class="lg"><i class="u"></i>${tr("up")}<i class="d"></i>${tr("down")}</em>`);
      const ch = candles(cc, ohlc(v.series.length > 3 ? v.series.slice(-64) : SERIES, v.symbol), { w: cwW - 36, h: chartH - (vert ? 92 : 70), volH: vert ? 80 : 84, axis: true, prev: v.prevClose });
      ch.el.classList.add("vm-cs");
      const col = h("div", "vcol", va);
      if (vert) box(col, 0, 0, w, 200);
      else box(col, 918, 0, w - 918, hh);
      const pc = card("vm-price", col);
      h("div", "wh", pc, `<span>${tr("Last price")}</span><em class="tag ${up ? "up" : "down"}">${up ? "▲" : "▼"} <b class="pcv">0.00%</b></em>`);
      const pr = h("div", "bigmono price", pc, money(v.prevClose));
      h("div", "sub", pc, `${tr("Prev close")} ${money(v.prevClose)} · ${up ? "+" : "−"}${money(Math.abs(v.change))}`);
      const pcv = K.$(".pcv", pc);
      on.chart = (t) => {
        ch.draw(t, 2.4, { real: v.price });
        hook((tt) => {
          const q = easeInOut(prog(tt, t, t + 2.4));
          pr.textContent = money(lerp(v.prevClose, v.price, q));
          pcv.textContent = Math.abs(lerp(0, v.changePct, q)).toFixed(2) + "%";
        });
        flash(pc, t + 2.4, up ? "up" : "down");
        cue(t + 0.1, "rise", 0.6);
        cue(t + 2.4, "boom", 0.5);
      };
      if (!vert) {
        if (v.indices && v.indices.length) {
          const cp = card("vm-cmp", col);
          h("div", "wh", cp, `<span>${tr("Today vs the market")}</span>`);
          const rows = [{ name: v.symbol, changePct: v.changePct }, ...v.indices.slice(0, 2)];
          const mxA = Math.max(...rows.map((r) => Math.abs(r.changePct)), 0.5);
          const fills = rows.map((r) => {
            const e = h("div", "cmp2", cp);
            h("span", "n", e, esc(r.name));
            const trk = h("div", "trk2", e);
            h("i", "mid", trk);
            const f = h("i", "fill " + (r.changePct >= 0 ? "pos" : "neg"), trk);
            f.style.width = `${(Math.abs(r.changePct) / mxA) * 50}%`;
            h("span", "v " + (r.changePct >= 0 ? "pos" : "neg"), e, pct1(r.changePct));
            return f;
          });
          on.compare = (t, e) => {
            fills.forEach((f, k) => anim(f, [{ scale: "0 1" }, { scale: "1 1" }], t + k * 0.18, 0.7));
            focusOn(cp, t, e);
            cue(t, "tick", 0.5);
          };
        }
        const has52 = v.low52 && v.high52;
        const lo = has52 ? v.low52 : v.dayLow;
        const hi = has52 ? v.high52 : v.dayHigh;
        if (lo && hi) {
          const rg = card("vm-range", col);
          h("div", "wh", rg, `<span>${tr(has52 ? "52-week range" : "Today's range")}</span>`);
          const rr = h("div", "rng", rg);
          h("i", "rtr", rr);
          const mk = h("i", "rmk", rr);
          const left = clamp(((v.price - lo) / (hi - lo || 1)) * 100, 1, 99);
          h("div", "rlo", rr, money(lo));
          h("div", "rhi", rr, money(hi));
          on.range = (t, e) => {
            anim(mk, [{ left: "50%", opacity: 0 }, { opacity: 1, offset: 0.2 }, { left: left + "%", opacity: 1 }], t, 1.1, { ease: "springSoft" });
            focusOn(rg, t, e);
            cue(t, "whoosh", 0.4);
          };
        }
        if (v.volume && v.avgVolume) {
          const vo = card("vm-vol", col);
          h("div", "wh", vo, `<span>${tr("Volume")}</span>`);
          const mxV = Math.max(v.volume, v.avgVolume);
          const big = (x) => (x >= 1e9 ? (x / 1e9).toFixed(1) + "B" : (x / 1e6).toFixed(0) + "M");
          const bars = [
            [tr("Today"), v.volume],
            [tr("30-day avg"), v.avgVolume],
          ].map(([lab, x]) => {
            const r = h("div", "vrow", vo);
            h("span", "n", r, esc(lab));
            const trk = h("div", "trk2", r);
            const f = h("i", "fill acc", trk);
            f.style.width = `${(x / mxV) * 100}%`;
            h("span", "v", r, big(x));
            return f;
          });
          on.volume = (t, e) => {
            anim(bars, [{ scale: "0 1" }, { scale: "1 1" }], t, 0.7, { stagger: 0.15 });
            anim(ch.vbs, [{ filter: "brightness(1)" }, { filter: "brightness(2.2)" }, { filter: "brightness(1)" }], t, 1.2, { stagger: 0.01 });
            focusOn(vo, t, e);
          };
        }
        fit.push(() => {
          for (const k of ["vm-vol", "vm-cmp"]) {
            if (col.scrollHeight <= hh + 1) break;
            const e = K.$("." + k, col);
            if (e) {
              e.remove();
              delete on[k === "vm-vol" ? "volume" : "compare"];
            }
          }
        });
      }
      on._chartFallback = true;
    } else if (s.kind === "numbers") {
      const st = (v.stats || []).slice(0, vert ? 4 : 6);
      const n = st.length;
      const cols = vert ? (n === 1 ? 1 : 2) : n <= 2 ? n : n === 4 ? 2 : 3;
      const rows = Math.ceil(n / cols);
      const gap = 16;
      const tw = (w - (cols - 1) * gap) / cols;
      const th = (hh - (rows - 1) * gap) / rows;
      st.forEach((x, k) => {
        const c = card("kpi " + (x.tone || "flat"));
        box(c, (k % cols) * (tw + gap), Math.floor(k / cols) * (th + gap), tw, th);
        h("div", "kl", c, `<span>${esc(tr(x.small))}</span><em>${x.tone === "up" ? "▲" : x.tone === "down" ? "▼" : "◆"}</em>`);
        const big = h("div", "kv", c, esc(x.big));
        const sp = spark(tw - 44, Math.min(90, th * 0.28), s.id + k, x.tone);
        h("div", "ksp", c, `<svg width="${tw - 44}" height="${Math.min(90, th * 0.28)}"><path class="ar" d="${sp.area}"/><path class="ln" d="${sp.d}"/></svg>`);
        fit.push(() => K.fit(big, { min: 28, max: vert ? 104 : Math.min(96, th * 0.34), maxW: tw - 44, maxH: th * 0.42 }));
        on[`stat-${k}`] = (t, e) => {
          scramble(big, x.big, t, 1.0);
          flash(c, t, x.tone);
          const ln = K.$(".ln", c);
          const L = ln.getTotalLength();
          ln.style.strokeDasharray = L;
          anim(ln, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], t, 1.0, { ease: "inOut" });
          anim(c, [{ scale: 1 }, { scale: 1.035 }, { scale: 1 }], t - 0.05, 0.5, { ease: "out" });
          focusOn(c, t, e);
          cue(t, "rise", 0.45);
        };
      });
    } else if (s.kind === "trends") {
      const lw = vert ? w : 770;
      const bars = card("vt-bars");
      const barsH = vert ? 430 : hh;
      box(bars, 0, 0, lw, barsH);
      h("div", "wh", bars, `${icon("fire")}<span>${tr("Mentions across {n} headlines").replace("{n}", v.total)}</span>`);
      const max = Math.max(1, ...v.themes.map((x) => x.count));
      const rws = v.themes.slice(0, 5).map((x, k) => {
        const r = h("div", "hb", bars);
        h("span", "hn", r, esc(x.term));
        const trk = h("div", "htrk", r);
        const f = h("i", "hfill", trk);
        f.style.width = `${(x.count / max) * 100}%`;
        f.style.setProperty("--heat", (x.count / max).toFixed(2));
        const nn = h("span", "hv", r, "0");
        return { r, f, nn, count: x.count, k };
      });
      on.bars = (t, e) => {
        rws.forEach((r) => {
          anim(r.f, [{ scale: "0 1" }, { scale: "1 1" }], t + r.k * 0.14, 0.8);
          hook((tt) => (r.nn.textContent = Math.round(easeOut(prog(tt, t + r.k * 0.14, t + r.k * 0.14 + 0.8)) * r.count)));
        });
        cue(t, "rise", 0.5);
      };
      on["bar-0"] = (t) => {
        rws.slice(0, 3).forEach((r, k) => anim(r.r, [{ backgroundColor: "rgba(255,255,255,0)" }, { backgroundColor: "rgba(255,255,255,0.08)" }, { backgroundColor: "rgba(255,255,255,0)" }], t + k * 0.35, 0.9));
        flash(bars, t, "acc");
      };
      const rx = vert ? 0 : lw + 20;
      const rcol = h("div", "vcol", va);
      if (vert) box(rcol, 0, barsH + 18, w, hh - barsH - 18);
      else box(rcol, rx, 0, w - rx, hh);
      const ts = vert ? null : pick("trends", "topic");
      if (ts) {
        const f = frame(ts, w - rx, 230);
        const pb = picBox(rcol, ts, "vt-pic", f.w, f.h);
        pb.el.style.margin = "0 auto";
        parts.push(pb.el);
        on._pic = (t) => K.kenBurns(pb.im, t, 20);
      }
      const sp = card("vt-search", rcol);
      const sb = h("div", "sbox2", sp, `${icon("search")}<span class="sq"></span><i class="scar"></i>`);
      const sq = K.$(".sq", sb);
      const list = h("div", "slist2", sp);
      const q = B.topic.toLowerCase();
      const sugg = v.searches.slice(0, vert ? 3 : ts ? 4 : 5).map((x) => {
        const r = h("div", "sg", list);
        r.insertAdjacentHTML("beforeend", icon("trend"));
        const tx = h("span", "", r, x.toLowerCase().startsWith(q) ? `${esc(x.slice(0, q.length))}<b>${esc(x.slice(q.length))}</b>` : `<b>${esc(x)}</b>`);
        tx.className = "sgt";
        return r;
      });
      on.search = (t, e) => {
        hook((tt) => (sq.textContent = q.slice(0, Math.floor(clamp((tt - t) / 0.06, 0, q.length)))));
        for (let k = 0; k < q.length; k += 2) cue(t + k * 0.06, "key", 0.4);
        const t2 = t + q.length * 0.06 + 0.15;
        anim(sugg, [{ opacity: 0.25, translate: "-10px 0" }, { opacity: 1, translate: "0 0" }], t2, 0.3, { stagger: 0.1 });
        focusOn(sp, t, e);
      };
    } else if (s.kind === "profile") {
      const ps = pick(v.image, "portrait", "hq", "logo", "topic");
      let x0 = 0;
      let y0 = 0;
      if (ps) {
        const f = vert ? frame(ps, w, 400) : frame(ps, 560, hh);
        const pb = picBox(va, ps, "vp-pic", f.w, f.h);
        if (vert) box(pb.el, (w - f.w) / 2, 0, f.w, f.h);
        else box(pb.el, 0, (hh - f.h) / 2, f.w, f.h);
        parts.push(pb.el);
        on._pic = (t) => K.kenBurns(pb.im, t, 22);
        x0 = vert ? 0 : f.w + 26;
        y0 = vert ? f.h + 20 : 0;
      }
      const fc = card("vp-facts");
      box(fc, x0, y0, w - x0, hh - y0);
      h("div", "wh", fc, `${icon("building")}<span>${tr("Fundamentals")}</span>`);
      if (v.description && !vert) K.clampLines(h("div", "pdesc2", fc, esc(v.description)), 2);
      const facts = (v.facts || []).slice(0, vert ? 4 : 6);
      facts.forEach((f, k) => {
        const r = h("div", "fr", fc);
        h("span", "fl2", r, esc(tr(f.label)));
        K.clampLines(h("b", "fv2", r, esc(f.value)), 2);
        on[`fact-${k}`] = (t, e) => {
          flash(r, t, "acc");
          anim(r, [{ translate: "0 0" }, { translate: "-12px 0", offset: 0.3 }, { translate: "0 0" }], t - 0.05, 0.5, { ease: "out" });
          focusOn(r, t, e);
          cue(t, "tick", 0.4);
        };
      });
      fit.push(() => K.fitBox(fc, hh - y0));
    } else if (s.kind === "people") {
      const ppl = (v.people || []).slice(0, vert ? 3 : 5);
      const n = ppl.length || 1;
      const gap = vert ? 16 : 22;
      const cw = Math.min(vert ? 400 : 430, (w - (n - 1) * gap) / n);
      const textH = vert ? 120 : 112;
      const maxPH = hh - textH;
      const dims = ppl.map((p) => (p.slot && IMG[p.slot] ? frame(p.slot, cw, maxPH) : { w: Math.min(cw, maxPH * 0.75), h: maxPH }));
      const totalW = dims.reduce((a, d) => a + Math.max(d.w, Math.min(cw, 220)), 0) + (n - 1) * gap;
      let x = (w - totalW) / 2;
      ppl.forEach((p, k) => {
        const d = dims[k];
        const colW = Math.max(d.w, Math.min(cw, 220));
        const c = card("vpp");
        const maxD = Math.max(...dims.map((q) => q.h));
        const y0 = Math.max(0, (hh - maxD - textH) / 2);
        box(c, x, y0, colW, maxD + textH);
        x += colW + gap;
        let ph;
        if (p.slot && IMG[p.slot]) {
          const pb = picBox(c, p.slot, "vpp-pic", d.w, d.h, { credit: false });
          box(pb.el, (colW - d.w) / 2, maxD - d.h, d.w, d.h);
          ph = pb;
        } else {
          const ini = h("div", "vpp-ini", c, esc(K.initials(p.name)));
          box(ini, (colW - d.w) / 2, maxD - d.h, d.w, d.h);
        }
        const tx = h("div", "vpp-tx", c);
        box(tx, 0, maxD + 12, colW, textH - 12);
        K.clampLines(h("b", "", tx, esc(p.name)), 1);
        K.clampLines(h("span", "", tx, esc(p.role)), 1);
        on[`person-${k}`] = (t, e) => {
          anim(c, [{ scale: 1 }, { scale: 1.04 }, { scale: 1 }], t - 0.1, 0.6, { ease: "out" });
          if (ph) K.kenBurns(ph.im, t - 0.3, 8);
          flash(c, t, "acc");
          focusOn(c, t, e);
          cue(t, "pop", 0.4);
        };
      });
    } else if (s.kind === "gallery") {
      const items = (v.items || []).slice(0, vert ? 3 : 4);
      if (vert) {
        // one big card at a time, swapped on each cue
        items.forEach((it, k) => {
          const c = card("vg vgv");
          box(c, 0, 0, w, hh);
          const sl = it.slot && IMG[it.slot] ? it.slot : null;
          if (sl) {
            const f = frame(sl, w, hh - 230);
            const pb = picBox(c, sl, "vg-pic", f.w, f.h);
            box(pb.el, (w - f.w) / 2, 0, f.w, f.h);
            c._pb = pb;
            c._ph = f.h;
          } else {
            const ph = h("div", "vg-ph", c, `${icon("news")}`);
            box(ph, 0, 0, w, 300);
            c._ph = 300;
          }
          const b = h("div", "vg-body", c);
          box(b, 0, c._ph + 18, w, null);
          h("div", "srcrow", b, `<b>#${k + 1}</b> ${esc(it.source)} · ${esc(it.ago)}`);
          K.clampLines(h("div", "vg-t", b, esc(it.title)), 3);
          c._k = k;
        });
        const cs = parts.slice();
        cs.forEach((c, k) => {
          if (k > 0) hide0(c);
        });
        items.forEach((it, k) => {
          on[`pic-${k}`] = (t) => {
            const c = cs[k];
            if (k > 0) {
              hideAt(cs[k - 1], t - 0.1, 0.3, [{ opacity: 1, translate: "0 0", rotate: "0deg" }, { opacity: 0, translate: "-700px 0", rotate: "-8deg" }]);
              showAt(c, t - 0.1, [{ opacity: 0, translate: "700px 0", rotate: "8deg" }, { opacity: 1, translate: "0 0", rotate: "0deg" }], 0.45, { ease: "out" });
            }
            if (c._pb) K.kenBurns(c._pb.im, t, 6);
            cue(t, "whoosh", 0.5);
          };
        });
      } else {
        const n = items.length || 1;
        const gap = 24;
        const cw = (w - (n - 1) * gap) / n;
        items.forEach((it, k) => {
          const c = card("vg");
          box(c, k * (cw + gap), 0, cw, hh);
          const sl = it.slot && IMG[it.slot] ? it.slot : null;
          let pb = null;
          if (sl) {
            const f = frame(sl, cw - 24, 330);
            pb = picBox(c, sl, "vg-pic", f.w, f.h, { credit: false });
            box(pb.el, (cw - f.w) / 2, 12 + (330 - f.h) / 2, f.w, f.h);
          } else {
            const ph = h("div", "vg-ph", c, `${icon("news")}`);
            box(ph, 12, 12, cw - 24, 330);
          }
          h("div", "vg-n", c, `#${k + 1}`);
          const b = h("div", "vg-body", c);
          box(b, 18, 358, cw - 36, hh - 370);
          h("div", "srcrow", b, `${esc(it.source)} · ${esc(it.ago)}`);
          K.clampLines(h("div", "vg-t", b, esc(it.title)), 3);
          on[`pic-${k}`] = (t, e) => {
            anim(c, [{ translate: "0 0" }, { translate: "0 -14px" }, { translate: "0 0" }], t - 0.1, 0.6, { ease: "out" });
            if (pb) K.kenBurns(pb.im, t - 0.4, 9);
            flash(c, t, "acc");
            focusOn(c, t, e);
            cue(t, "whoosh", 0.4);
          };
        });
      }
    } else if (s.kind === "drivers") {
      const lw = vert ? w : 900;
      const feed = card("vd-feed");
      const dv = v.drivers.slice(0, 3);
      const feedH = vert ? hh - 240 : hh;
      box(feed, 0, 0, lw, feedH);
      h("div", "wh", feed, `${icon("news")}<span>${tr("News feed")}</span><em class="live2"><i></i>${tr("LIVE")}</em>`);
      const rowH = (feedH - 64 - (dv.length - 1) * 10) / Math.max(1, dv.length);
      dv.forEach((d, k) => {
        const r = h("div", "dr", feed);
        r.style.height = rowH + "px";
        const sl = `driver-${k}`;
        const thW = vert ? 150 : 190;
        if (IMG[sl]) {
          const f = frame(sl, thW, rowH - 20);
          const pb = picBox(r, sl, "dr-pic", f.w, f.h, { credit: false });
          pb.el.style.marginLeft = (thW - f.w) / 2 + "px";
          pb.el.style.marginRight = (thW - f.w) / 2 + "px";
          r._pb = pb;
        } else h("div", "dr-ic", r, icon(K.CAT_ICON[d.category] || "bolt")).style.cssText = `width:${thW}px;height:${rowH - 20}px`;
        const b = h("div", "dr-b", r);
        const tg = TONE_TAG(d.tone);
        h("div", "dr-top", b, `<span class="cat2">${esc(d.category)}</span><span class="sent ${tg[0]}">${tg[1]}</span>`);
        K.clampLines(h("div", "dr-t", b, esc(d.title)), 2);
        if (!vert) h("div", "dr-m", b, `${esc(d.source)} · ${esc(d.ago)} · ${d.outlets} ${tr(d.outlets === 1 ? "outlet" : "outlets")}`);
        on[`driver-${k}`] = (t, e) => {
          anim(K.$(".sent", r), [{ scale: 0.4, opacity: 0 }, { scale: 1.2, opacity: 1 }, { scale: 1, opacity: 1 }], t + 0.4, 0.45, { ease: "out" });
          flash(r, t + 0.4, tg[2]);
          if (r._pb) K.kenBurns(r._pb.im, t - 0.5, 9);
          focusOn(r, t, e);
          cue(t + 0.4, "tick", 0.5);
        };
      });
      const gc = card("vd-gauge");
      if (vert) box(gc, 0, feedH + 18, w, hh - feedH - 18);
      else box(gc, lw + 20, 0, w - lw - 20, hh);
      h("div", "wh", gc, `${icon("bolt")}<span>${tr("Sentiment")}</span>`);
      const g = gauge(gc, v.net || 0);
      h("div", "gl2", gc, `${tr("Today's news leans")} <b class="${v.lean}">${esc(tr(v.lean || "mixed"))}</b>`);
      on.meter = (t, e) => {
        anim(g.needle, [{ rotate: "0deg" }, { rotate: `${g.ang}deg` }], t, 1.3, { ease: "springSoft" });
        focusOn(gc, t, e);
        cue(t, "whoosh", 0.4);
      };
    } else if (s.kind === "twist") {
      const tone = v.tone === "up" ? "up" : v.tone === "down" ? "down" : "acc";
      const al = card("vw-alert " + tone);
      const sl = pick(v.slot, "gallery-7", "story");
      let pw = 0;
      let pb = null;
      if (sl) {
        const f = vert ? frame(sl, w - 40, 240) : frame(sl, 500, hh - 40);
        pw = f.w;
        pb = picBox(al, sl, "vw-pic", f.w, f.h);
        if (vert) box(pb.el, (w - f.w) / 2, hh - f.h - 20, f.w, f.h);
        else box(pb.el, w - f.w - 20, (hh - f.h) / 2, f.w, f.h);
      }
      box(al, 0, 0, w, hh);
      h("div", "haz", al);
      const tw = vert ? w - 60 : w - pw - 80;
      const inner = h("div", "vw-in", al);
      box(inner, 30, 26, tw, vert ? hh - (pb ? parseFloat(pb.el.style.height) : 0) - 60 : hh - 52);
      h("div", "vw-tag", inner, `<i>${icon("bell")}</i>${tr("ALERT")}`);
      h("div", "vw-k", inner, esc(tr(v.kicker || "Plot twist")));
      const big = h("div", "vw-big", inner, esc(v.big));
      const small = h("div", "vw-small", inner, esc(v.small || ""));
      K.clampLines(small, 2);
      fit.push(() => {
        K.fit(big, { min: 40, max: vert ? 170 : 190, maxW: tw, maxH: 230 });
        let fs = parseFloat(big.style.fontSize);
        while (inner.scrollHeight > inner.clientHeight + 1 && fs > 40) big.style.fontSize = (fs -= 4) + "px";
      });
      const isNum = /\d/.test(v.big) && String(v.big).length < 12;
      on.twist = (t) => {
        if (isNum) scramble(big, v.big, t, 0.9);
        anim(al, [{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1.02, offset: 0.7 }, { opacity: 1, scale: 1 }], t - 0.05, 0.4, { ease: "out" });
        anim(big, [{ scale: 0.3, filter: "blur(14px)" }, { scale: 1, filter: "blur(0px)" }], t, 0.35, { ease: "out" });
        const hz = K.$(".haz", al);
        loop(hz, [{ opacity: 0.25 }, { opacity: 1, offset: 0.12 }, { opacity: 0.25, offset: 0.5 }, { opacity: 0.25 }], t, 0.9, { ease: "linear" });
        loop(hz, [{ backgroundPosition: "0 0" }, { backgroundPosition: "51px 0" }], t, 0.6, { ease: "linear" });
        loop(al, [{ borderColor: "rgba(255,255,255,0.9)" }, { borderColor: tone === "up" ? "#16e08a" : "#ff3d5e", offset: 0.15 }, { borderColor: tone === "up" ? "#16e08a" : "#ff3d5e" }], t, 0.9, { ease: "linear" });
        if (pb) K.kenBurns(pb.im, t, 10);
        cue(t, "boom", 1);
      };
      on._twist = true;
    } else if (s.kind === "watch") {
      const its = (v.items || []).slice(0, 3);
      const lw = vert ? w : 760;
      const al = card("vx-alerts");
      const alH = vert ? 330 : hh;
      if (vert) box(al, 0, hh - alH, w, alH);
      else box(al, 0, 0, lw, hh);
      h("div", "wh", al, `${icon("bell")}<span>${tr("Alerts")}</span>`);
      const rowH = (alH - 64 - (its.length - 1) * 10) / Math.max(1, its.length);
      its.forEach((it, k) => {
        const r = h("div", "xr", al);
        r.style.height = rowH + "px";
        h("div", "xi", r, icon(it.icon === "chart" ? "chart" : it.icon === "bolt" ? "bolt" : "eye"));
        const b = h("div", "xb", r);
        K.clampLines(h("b", "", b, esc(it.title)), 1);
        if (!vert) K.clampLines(h("span", "", b, esc(it.body)), 2);
        const stt = h("div", "xs", r, `<span class="off">${tr("SET")}</span><span class="on">${tr("ARMED")}</span>`);
        const onEl = K.$(".on", stt);
        const offEl = K.$(".off", stt);
        set(onEl, { opacity: 0 }, 0);
        on[`watch-${k}`] = (t, e) => {
          set(onEl, { opacity: 1 }, t + 0.3);
          set(offEl, { opacity: 0 }, t + 0.3);
          anim(stt, [{ scale: 1 }, { scale: 1.2 }, { scale: 1 }], t + 0.3, 0.4, { ease: "out" });
          flash(r, t, "acc");
          focusOn(r, t, e);
          cue(t + 0.3, "tick", 0.6);
        };
      });
      const pf = card("vx-port " + (UP ? "up" : "down"));
      if (vert) box(pf, 0, 0, w, hh - alH - 18);
      else box(pf, lw + 20, 0, w - lw - 20, hh);
      h("div", "imp", pf, `${icon("bolt")}${tr("Why it matters to you")}`);
      h("div", "pt2", pf, tr("Your portfolio"));
      const hold = h("div", "hold", pf);
      h("div", "hs", hold, `<b>${esc(SYM)}</b><span>${esc(PRICE_TXT)}</span>`);
      const sp = spark(vert ? 260 : 170, 54, "port", UP ? "up" : "down");
      h("div", "hsp", hold, `<svg width="${vert ? 260 : 170}" height="54"><path class="ar" d="${sp.area}"/><path class="ln" d="${sp.d}"/></svg>`);
      h("div", "hc", hold, `${UP ? "▲" : "▼"} ${pct1(CHG)}`);
      const pc2 = candles(pf, OHLC.slice(-34), { w: vert ? 820 : 500, h: vert ? 70 : 130, volH: vert ? 0 : 30, axis: false });
      pc2.el.classList.add("pf-cs");
      const pl = h("div", "pl", pf);
      h("span", "", pl, tr("Per $1,000 held, today"));
      const plv = h("b", "", pl, `${UP ? "+" : "−"}$${Math.abs(CHG * 10).toFixed(2)}`);
      const plSet = () => {};
      void plSet;
      on.impact = (t, e) => {
        anim(pf, [{ scale: 0.9, rotate: "-2deg" }, { scale: 1.04, rotate: "0deg" }, { scale: 1 }], t - 0.1, 0.55, { ease: "out" });
        scramble(plv, plv.textContent, t + 0.2, 1.0);
        pc2.draw(t, 1.2, { cross: false });
        flash(pf, t, UP ? "up" : "down");
        focusOn(pf, t, e);
        cue(t, "boom", 0.6);
      };
    } else {
      const c = card("vs-lead");
      box(c, 0, 0, w, hh);
      K.clampLines(h("div", "vs-lt", c, esc(s.summary || s.label)), 4);
    }
    return { on, parts, fit };
  }

  /* ================= host (mascot) — every action is queued and run in time order ================= */
  const HQ = [];
  let host = null;
  const H = {};
  ["place", "morph", "react", "hop", "wiggle", "assemble"].forEach((k) => (H[k] = (t, ...a) => (HQ.push([t, k, a]), H)));
  function runHost() {
    HQ.sort((a, b) => a[0] - b[0]).forEach(([t, k, a]) => host[k](t, ...a));
  }
  loop(hostFloat, [{ translate: "0 0" }, { translate: "0 -7px" }, { translate: "0 0" }], 0, 3.1);

  /* ================= punch / next helpers ================= */
  function punchBubble(parent, line, x, y, w, hh, o = {}) {
    const b = h("div", "pbub" + (o.cls ? " " + o.cls : ""), parent);
    box(b, x, y, w, hh);
    h("div", "pbk", b, `<i></i>${esc(B.host)} · ${tr("bot")}`);
    const tx = h("div", "pbt", b);
    const sp = words(tx, line, "pw");
    h("i", "ptail", b);
    return { el: b, tx, sp, line };
  }
  function playPunch(p, t, end, dimEls, mood) {
    hide0(p.el);
    showAt(p.el, t - 0.12, [{ opacity: 0, scale: 0.3, rotate: "-6deg" }, { opacity: 1, scale: 1.08, rotate: "2deg", offset: 0.65 }, { opacity: 1, scale: 1, rotate: "0deg" }], 0.4, { ease: "out" });
    p.sp.forEach((sp, i) => anim(sp, [{ opacity: 0.25, translate: "0 18px" }, { opacity: 1, translate: "0 0" }], p.line.tokens[i].s - 0.05, 0.22, { ease: "out" }));
    hideAt(p.el, end, 0.25, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.85 }]);
    dimEls.forEach((d) => {
      anim(d, [{ opacity: 1, filter: "blur(0px)" }, { opacity: 0.12, filter: "blur(3px)" }], t - 0.15, 0.25, { fill: "forwards" });
      anim(d, [{ opacity: 0.12, filter: "blur(3px)" }, { opacity: 1, filter: "blur(0px)" }], end, 0.3, { fill: "forwards" });
    });
    cue(t - 0.1, "boom", 0.7);
    H.react(t, mood);
  }

  if (V) await vertical();
  else await long();
  runHost();
  const tOf = new Map();
  E.anims.forEach((a) => {
    const tg = a.effect && a.effect.target;
    if (tg && tg.classList && tg.classList.contains("bp") && !tOf.has(tg.parentElement)) tOf.set(tg.parentElement, a.effect.getTiming().delay / 1000);
  });
  tOf.forEach((t, w) => {
    set(w, { visibility: "hidden" }, 0);
    set(w, { visibility: "visible" }, Math.max(0, t - 0.02));
  });
  K.finalize();

  /* ================================================================================================ */
  /* ======================================= LONG (16:9) ============================================= */
  /* ================================================================================================ */
  async function long() {
    const MX = 88;
    const MY = 80;
    const MW = 1400;
    const MH = 924;
    const app = h("div", "tl-app", camEl);
    // top bar
    const top = h("div", "tl-top", app);
    h("div", "tl-logo", top, icon("chart"));
    h("div", "tl-brand", top, `<b>${esc(B.channel)}</b><span>${tr("PRO DESK")}</span>`);
    const tickWrap = h("div", "tl-tickwrap", top);
    const tickTrack = h("div", "tkr", tickWrap);
    for (let i = 0; i < 3; i++) K.tickerItems(tickTrack);
    h("div", "tl-topr", top, `<span>${esc(B.dateShort)}</span><span class="tl-live"><i></i>${tr("LIVE")}</span>`);
    // rail
    const rail = h("div", "tl-rail", app);
    const navs = SEC.map((s) => {
      const n = h("div", "tl-nav", rail, icon(K.KIND_ICON[s.kind] || "grid"));
      n.style.setProperty("--c", s.color);
      return { n, ok: h("i", "ok", n) };
    });
    // status bar
    const status = h("div", "tl-status", app);
    h("div", "st-l", status, `<i></i>${tr("Connected")} · ${B.stats.outlets} ${tr("outlets")} · ${B.stats.headlines} ${tr("headlines")}`);
    const stProg = h("div", "st-prog", status);
    const segs = SEC.map(() => h("i", "", h("div", "seg", stProg)));
    h("div", "st-r", status, `${esc(SYM)} <b class="${UP ? "pos" : "neg"}">${pct1(CHG)}</b>`);
    // pod + watchlist column
    const pod = h("div", "tl-pod", app);
    h("div", "tl-podh", pod, `<i></i><b>${esc(B.host)}</b><span>${tr("Desk bot")}</span>`);
    const ring = h("div", "tl-ring", pod);
    const chat = h("div", "tl-chat", pod);
    const wcol = h("div", "tl-wcol", app);
    h("div", "wgh", wcol, `${icon("eye")}<span>${tr("Watchlist")}</span>`);
    watchRows(wcol, 5);
    h("div", "wgh tp-h", wcol, `${icon("clock")}<span>${tr("Time & sales")}</span>`);
    tape(wcol, MV ? MV.price : SERIES[SERIES.length - 1], 26);

    // main area
    const main = h("div", "tl-main", app);
    /* --- desk view --- */
    const desk = h("div", "tl-desk", main);
    const widget = (cls, x, y, w, hh, title, right = "") => {
      const wg = h("div", "wg " + cls, desk);
      box(wg, x, y, w, hh);
      h("div", "wgh", wg, `${title}${right}`);
      return wg;
    };
    const wChart = widget("w-chart", 0, 0, 992, 540, `${icon("chart")}<span>${esc(SYM)} · ${esc(tr(MV ? MV.seriesLabel || "" : "Trend"))}</span>`, `<em class="tag ${UP ? "up" : "down"}">${UP ? "▲" : "▼"} ${pct1(CHG)}</em>`);
    if (PRICE_TXT) h("div", "w-px", wChart, `<b>${esc(PRICE_TXT)}</b><span>${MV ? `${tr("Prev close")} ${money(MV.prevClose)}` : ""}</span>`);
    const deskChart = candles(wChart, OHLC, { w: 956, h: 410, volH: 70, axis: true, prev: MV ? MV.prevClose : null });
    deskChart.el.classList.add("w-cs");
    const wOb = widget("w-ob", 1008, 0, 392, 540, `${icon("grid")}<span>${tr("Order book")}</span>`);
    orderBook(wOb, MV ? MV.price : SERIES[SERIES.length - 1], 8);
    const wHm = widget("w-hm", 0, 556, 504, 368, `${icon("fire")}<span>${tr("Heatmap")}</span>`);
    heatmap(wHm);
    const wNews = widget("w-news", 520, 556, 472, 368, `${icon("news")}<span>${tr("News")}</span>`, `<em class="cnt"><b class="nh">0</b> ${tr("headlines")} · <b class="no">0</b> ${tr("outlets")}</em>`);
    const newsList = h("div", "nl", wNews);
    const newsRows = (B.prepFeed || []).slice(0, 4).map((f) => {
      const r = h("div", "nr", newsList);
      K.mono(f.source, r);
      const b = h("div", "nrb", r);
      K.clampLines(h("b", "", b, esc(f.title)), 2);
      h("span", "", b, `${esc(f.source)} · ${esc(f.ago)}`);
      return r;
    });
    const wMed = widget("w-med", 1008, 556, 392, 368, `${icon("image")}<span>${tr("Media")}</span>`);
    const medSlots = ["story", "topic", ...GAL].filter((x, i, a) => IMG[x] && a.indexOf(x) === i).slice(0, 6);
    const medBox = h("div", "medbox", wMed);
    const meds = medSlots.map((sl) => {
      const m = K.image(sl, medBox, "med", { credit: false });
      return m;
    });

    /* --- welcome modal (intro) --- */
    const wel = h("div", "tl-modal tl-wel", main);
    box(wel, 300, 110, 800, 700);
    h("div", "wel-k", wel, `<i></i>${esc(tr("Welcome to {x}").replace("{x}", B.channel))}`);
    const welCap = h("div", "wel-cap", wel);
    const welChip = h("div", `wel-chip ${UP ? "up" : "down"}`, wel, `<b>${esc(SYM)}</b><span>${esc(PRICE_TXT)}</span><em>${UP ? "▲" : "▼"} ${pct1(CHG)}</em>`);

    /* --- order ticket (workspace) --- */
    const tkt = h("div", "tl-modal tl-tkt", main);
    box(tkt, 250, 170, 900, 560);
    h("div", "tk-h", tkt, `${icon("search")}<span>${tr("New ticket")}</span><em>⌘K</em>`);
    const inRow = h("div", "tk-in", tkt);
    const inBox = h("div", "tk-field", inRow);
    inBox.insertAdjacentHTML("beforeend", icon("search"));
    const inText = h("div", "tk-text", inBox);
    const inPh = h("span", "tk-ph", inText, esc(tr("Symbol, company or theme…")));
    const typed = h("span", "tk-typed", inText);
    const caret = h("i", "tk-caret", inText);
    const goBtn = h("div", "tk-go", inRow, `${tr("Analyze")} <span>↵</span>`);
    const res = h("div", "tk-res", tkt);
    const resRows = [];
    TK.slice(0, 3).forEach((x) => resRows.push(h("div", "tk-r", res, `<b>${esc(x.label)}</b><span>${esc(x.value || tr("Index"))}</span><em class="${(x.change || 0) >= 0 ? "pos" : "neg"}">${x.change != null ? pct1(x.change) : ""}</em>`)));
    (B.suggestions || []).slice(0, 2).forEach((x) => resRows.push(h("div", "tk-r sg2", res, `${icon("trend")}<span>${esc(x)}</span>`)));
    const tkPicSlot = pick("topic", "logo", "story");
    let tkPic = null;
    if (tkPicSlot) {
      const f = frame(tkPicSlot, 300, 330);
      tkPic = picBox(tkt, tkPicSlot, "tk-pic", f.w, f.h, { credit: false });
      box(tkPic.el, 900 - 28 - f.w, 160 + (330 - f.h) / 2, f.w, f.h);
    }
    res.style.width = (tkPic ? 900 - 56 - parseFloat(tkPic.el.style.width) - 24 : 844) + "px";

    /* --- board --- */
    const board = h("div", "tl-board", main);
    const bHead = h("div", "b-head", board);
    h("div", "b-k", bHead, `${icon("grid")}${tr("Workspace")} · ${esc(B.dateShort)}`);
    const bTitle = h("div", "b-t", bHead, esc(B.topic));
    h("div", "b-st", bHead, `<i></i>${SEC.length} ${tr("widgets ready")}`);
    const n = SEC.length;
    const perRow = n <= 3 ? n : Math.ceil(n / 2);
    const rowsN = n <= 3 ? 1 : 2;
    const GY = 104;
    const GH = MH - GY;
    const gap = 16;
    const tileH = (GH - (rowsN - 1) * gap) / rowsN;
    const tiles = SEC.map((s, i) => {
      const r = Math.floor(i / perRow);
      const inRowN = r === 0 ? perRow : n - perRow;
      const tw = (MW - (inRowN - 1) * gap) / inRowN;
      const c = i - r * perRow;
      const el = h("div", "bt", board);
      box(el, c * (tw + gap), GY + r * (tileH + gap), tw, tileH);
      el.style.setProperty("--c", s.color);
      const hd = h("div", "bt-h", el, `<b>${String(i + 1).padStart(2, "0")}</b><span>${esc(s.label)}</span>`);
      const mx = h("div", "bt-max", hd, icon("plus"));
      const pvH = tileH - 170;
      const pv = h("div", "bt-pv", el);
      pv.style.height = pvH + "px";
      tilePreview(s, pv, tw - 28, pvH);
      const sum = h("div", "bt-sum", el, s.kind === "twist" ? esc(tr("Locked until the end. Stay tuned.")) : esc(s.summary));
      K.clampLines(sum, 2);
      const ft = h("div", "bt-ft", el, `<span>${esc(s.kind === "twist" ? tr("Hidden") : s.meta || "")}</span>`);
      const live = h("em", "bt-live", ft, `<i></i>${tr("Live")}`);
      const done = h("em", "bt-done", ft, `${icon("check")}${tr("Done")}`);
      const hl = h("i", "bt-hl", el);
      return { s, el, mx, live, done, hl, pv };
    });
    function tilePreview(s, pv, w, hh) {
      const v = s.visual;
      const pic = (sl) => {
        const f = frame(sl, w, hh);
        const pb = picBox(pv, sl, "bt-pic", f.w, f.h, { credit: false });
        box(pb.el, (w - f.w) / 2, (hh - f.h) / 2, f.w, f.h);
        return pb;
      };
      if (s.kind === "story" && pick("story", "topic")) pic(pick("story", "topic"));
      else if (s.kind === "market") candles(pv, ohlc(v.series.length > 3 ? v.series.slice(-40) : SERIES.slice(-40), "mini" + s.id), { w, h: hh, volH: 0, axis: false });
      else if (s.kind === "numbers" && v.stats && v.stats[0]) h("div", "bt-big " + (v.stats[0].tone || ""), pv, `<b>${esc(v.stats[0].big)}</b><span>${esc(tr(v.stats[0].small))}</span>`);
      else if (s.kind === "trends") {
        const max = Math.max(1, ...v.themes.map((x) => x.count));
        v.themes.slice(0, 4).forEach((x) => {
          const r = h("div", "bt-bar", pv, `<span>${esc(x.term)}</span><i><i style="width:${(x.count / max) * 100}%"></i></i>`);
          void r;
        });
      } else if (s.kind === "profile" && pick(v.image, "hq", "logo", "portrait", "topic")) pic(pick(v.image, "hq", "logo", "portrait", "topic"));
      else if (s.kind === "people") {
        const ppl = (v.people || []).slice(0, 3);
        const cw = (w - (ppl.length - 1) * 8) / Math.max(1, ppl.length);
        ppl.forEach((p, k) => {
          if (p.slot && IMG[p.slot]) {
            const f = frame(p.slot, cw, hh);
            const pb = picBox(pv, p.slot, "bt-pic", f.w, f.h, { credit: false });
            box(pb.el, k * (cw + 8) + (cw - f.w) / 2, (hh - f.h) / 2, f.w, f.h);
          } else box(h("div", "bt-ini", pv, esc(K.initials(p.name))), k * (cw + 8), 0, cw, hh);
        });
      } else if (s.kind === "gallery") {
        const its = (v.items || []).filter((x) => x.slot && IMG[x.slot]).slice(0, 3);
        its.forEach((it, k) => {
          const f = frame(it.slot, w * 0.62, hh * 0.78);
          const pb = picBox(pv, it.slot, "bt-pic st", f.w, f.h, { credit: false });
          box(pb.el, (w - f.w) * (k / Math.max(1, its.length - 1 || 1)), (hh - f.h) * (k % 2 ? 1 : 0.1), f.w, f.h);
          pb.el.style.rotate = `${(k - 1) * 4}deg`;
        });
      } else if (s.kind === "drivers") {
        (v.drivers || []).slice(0, 3).forEach((d) => {
          const tg = TONE_TAG(d.tone);
          h("div", "bt-drv", pv, `<span class="sent ${tg[0]}">${tg[1]}</span><span class="tt">${esc(d.category)}</span>`);
        });
      } else if (s.kind === "twist") h("div", "bt-lock", pv, `${icon("fire")}<b>?</b>`);
      else if (s.kind === "watch") (v.items || []).slice(0, 3).forEach((it) => h("div", "bt-w", pv, `${icon("bell")}<span>${esc(it.title)}</span>`));
      else h("div", "bt-lock", pv, icon(K.KIND_ICON[s.kind] || "grid"));
    }

    /* --- focus panels --- */
    const panels = SEC.map((s, i) => {
      const fp = h("div", "fp k-" + s.kind, main);
      fp.style.setProperty("--c", s.color);
      const hd = h("div", "fp-h", fp);
      h("div", "fp-chip", hd, `${icon(K.KIND_ICON[s.kind] || "grid")}<b>${String(i + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}</b><span>${esc(s.label)}</span>`);
      h("div", "fp-live", hd, `<i></i>${tr("Live")}`);
      const min = h("div", "fp-min", hd, icon("x"));
      const title = h("div", "fp-title", fp);
      const tLine = LINES[s.title.id];
      const tSp = words(title, tLine);
      const va = h("div", "fp-va", fp);
      const vis = visual(s, va, 1352, 540, "l");
      const cap = h("div", "fp-cap", fp);
      const capIn = h("div", "fp-capin", cap);
      const lines = s.lines.map((l) => ({ l, line: lineOf(l), cue: l.cue }));
      const punch = lines.find((x) => x.cue === "punch");
      const nxt = lines.find((x) => x.cue === "next");
      const pb = punch ? punchBubble(fp, punch.line, 196, 300, 1040, 330) : null;
      let toast = null;
      if (nxt) {
        toast = h("div", "fp-next", fp);
        h("div", "nx-k", toast, `${icon("bell")}<b>${tr("Up next")}</b>`);
        const nt = h("div", "nx-t", toast);
        toast._sp = words(nt, nxt.line);
        toast._t = nt;
      }
      const flashEl = h("i", "fp-flash", fp);
      const black = s.kind === "twist" ? h("div", "fp-black", fp, `<i></i><i></i><i></i>`) : null;
      return { s, fp, min, title, tSp, tLine, va, vis, cap, capIn, lines, punch, nxt, pb, toast, flashEl, black };
    });

    /* --- recap --- */
    const rc = h("div", "tl-recap", main);
    h("div", "r-k", rc, `${icon("check")}${tr("Session report")}`);
    h("div", "r-t", rc, esc(tr("Before you go")));
    const tkRows = (B.takeaways || []).slice(0, 4).map((l, k) => {
      const r = h("div", "r-row", rc);
      r.style.top = 190 + (4 - Math.min(4, (B.takeaways || []).length)) * 50 + k * 150 + "px";
      h("div", "r-n", r, String(k + 1));
      const tx = h("div", "r-tx", r);
      const line = LINES[l.id];
      const sp = words(tx, line);
      const ck = h("div", "r-ck", r, icon("check"));
      return { r, tx, sp, line, ck };
    });
    const coll = h("div", "r-coll", rc);
    const collSlots = ["story", ...GAL.slice(0, 2), "topic"].filter((x, i, a) => IMG[x] && a.indexOf(x) === i).slice(0, 3);
    const collPics = collSlots.map((sl, k) => {
      const f = frame(sl, 400, 250);
      const pb = picBox(coll, sl, "r-pic", f.w, f.h, { credit: false });
      box(pb.el, [10, 100, 30][k], [0, 250, 500][k], f.w, f.h);
      pb.el.style.rotate = ["-3deg", "2.5deg", "-1.5deg"][k];
      return pb;
    });

    /* --- outro --- */
    const out = h("div", "tl-out", camEl);
    const oCard = h("div", "o-card", out);
    h("div", "o-av", oCard, esc(K.initials(B.channel)));
    const oQ = h("div", "o-q", oCard);
    const ou = T("outro");
    const oLines = ou ? ou.lines : [];
    const qLine = oLines.find((l) => l.id === "outro-0") || null;
    const qSp = qLine ? words(oQ, qLine) : [];
    if (!qLine) oQ.textContent = tr("What do you think? Tell me in the comments.");
    const oIn = h("div", "o-in", oCard, `${icon("comment")}<span>${tr("Add a comment…")}</span>`);
    const oSub = h("div", "o-sub", out);
    h("div", "o-ch", oSub, `<div class="o-av2">${esc(K.initials(B.channel))}</div><div><b>${esc(B.channel)}</b><span>${tr("New brief every weekday")}</span></div>`);
    const subBtn = h("div", "o-btn", oSub, `<span class="off">${icon("bell")}${tr("Subscribe")}</span><span class="on">${icon("check")}${tr("Subscribed")}</span>`);
    const oCap = h("div", "o-cap", out);

    /* --- hook (cold open) --- */
    const hk = buildHookLong();

    host = K.mascot(hostFloat, { size: 170 });
    const cur = K.cursor(camEl, { fill: "#f4f7fb", stroke: "#05070a", x: 1500, y: 1200 });
    const flashAll = h("div", "tr-flash", stage);
    const fade = h("div", "tr-fade", stage);

    /* ================= measure ================= */
    await K.ready();
    K.setRoot(camEl);
    K.marquee(tickTrack, 60);
    K.fit(bTitle, { min: 30, max: 44, maxW: 760, maxH: 56 });
    panels.forEach((p) => {
      K.fit(p.title, { min: 28, max: 56, maxW: 1352, maxH: 120 });
      p.vis.fit.forEach((f) => f());
      if (p.pb) K.fit(p.pb.tx, { min: 48, max: 132, maxW: 940, maxH: 210 });
      if (p.toast) K.fit(p.toast._t, { min: 22, max: 40, maxW: 1120, maxH: 110 });
    });
    tkRows.forEach((r) => K.fit(r.tx, { min: 24, max: 40, maxW: 760, maxH: 120 }));
    if (qLine) K.fit(oQ, { min: 24, max: 40, maxW: 820, maxH: 150 });
    // prompt: measured once at full length so it never runs under the button
    typed.textContent = B.prompt;
    inPh.style.display = "none";
    K.fit(inText, { min: 18, max: 32, maxW: inText.clientWidth - 14, maxH: 60 });
    typed.textContent = "";
    inPh.style.display = "";
    hk.measure();
    const R = (el) => K.rectOf(el);
    const tileR = tiles.map((t) => ({ el: R(t.el), mx: R(t.mx) }));
    const panelR = R(panels[0] ? panels[0].fp : main);
    const minR = panels.map((p) => R(p.min));
    const subR = R(subBtn);
    const goR = R(goBtn);

    /* ================= schedule ================= */
    const POD = { x: 1692, y: 238 };
    hk.schedule();
    const hb = T("hook");
    loop(gridBg, [{ translate: "0 0" }, { translate: "-48px -48px" }], 0, 9, { ease: "linear" });
    loop(glowA, [{ translate: "0 0", scale: 1 }, { translate: "140px 60px", scale: 1.15 }, { translate: "0 0", scale: 1 }], 0, 13);
    loop(glowB, [{ translate: "0 0", scale: 1 }, { translate: "-120px -50px", scale: 1.1 }, { translate: "0 0", scale: 1 }], 0, 17);
    loop(ring, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 14, { ease: "linear" });

    // boot: the desk powers up widget by widget
    const bt = T("boot");
    const b0 = bt ? bt.start : hb.end;
    hide0(app, wel, tkt, board, rc, out, ...panels.map((p) => p.fp));
    showAt(app, b0 - 0.2, [{ opacity: 0 }, { opacity: 1 }], 0.3);
    anim(top, [{ translate: "0 -70px" }, { translate: "0 0" }], b0 - 0.1, 0.5);
    anim(rail, [{ translate: "-80px 0" }, { translate: "0 0" }], b0, 0.5);
    anim(status, [{ translate: "0 70px" }, { translate: "0 0" }], b0 + 0.1, 0.5);
    anim([pod, wcol], [{ opacity: 0, translate: "60px 0" }, { opacity: 1, translate: "0 0" }], b0 + 0.1, 0.55, { stagger: 0.1 });
    const deskWs = [wChart, wOb, wHm, wNews, wMed];
    anim(deskWs, [{ opacity: 0, scale: 0.9, filter: "brightness(3)" }, { opacity: 1, scale: 1, filter: "brightness(1)" }], b0 + 0.15, 0.5, { stagger: 0.12, ease: "out" });
    deskWs.forEach((w2, k) => cue(b0 + 0.15 + k * 0.12, "blip", 0.4));
    deskChart.draw(b0 + 0.4, 1.8, { real: MV ? MV.price : null, until: T("board").start + 0.6 });
    cue(b0 + 0.4, "rise", 0.5);
    // media carousel
    const medT0 = b0 + 0.6;
    const medEnd = T("board").start + 0.6;
    meds.forEach((m, k) => {
      if (!m) return;
      const per = 2.6;
      hide0(m.el);
      for (let t = medT0 + k * per, c = 0; t < medEnd && c < 8; t += per * meds.length, c++) {
        showAt(m.el, t, [{ opacity: 0, translate: "40px 0" }, { opacity: 1, translate: "0 0" }], 0.4);
        K.kenBurns(m, t, per + 0.5, { fill: "forwards" });
        if (meds.length > 1) hideAt(m.el, t + per, 0.4, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "-40px 0" }]);
      }
    });

    // intro: welcome modal; the owl assembles in it
    const it = T("intro");
    const deskDim = (t, on) => anim(desk, on ? [{ opacity: 1, filter: "blur(0px)" }, { opacity: 0.3, filter: "blur(3px)" }] : [{ opacity: 0.3, filter: "blur(3px)" }, { opacity: 1, filter: "blur(0px)" }], t, 0.5, { fill: "forwards" });
    const welC = { x: MX + 300 + 400, y: MY + 110 + 205 };
    H.place(0, 0.001, 1700, 860, 1.25);
    H.assemble(hb.start + 0.12);
    if (it) {
      deskDim(it.start, true);
      showAt(wel, it.start + 0.1, [{ opacity: 0, scale: 0.85, translate: "0 40px" }, { opacity: 1, scale: 1, translate: "0 0" }], 0.6, { ease: "spring" });
      cue(it.start + 0.1, "whoosh", 0.7);
      H.place(it.start - 0.4, 1.0, welC.x, welC.y, 1.45, "springSoft");
      track(welCap, it.lines.map((l) => ({ toks: l.tokens, end: l.end })), 44, { hold: 0.4 });
      showAt(welChip, it.lines[1] ? it.lines[1].start : it.start + 2, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], 0.45, { ease: "spring" });
      if (it.lines[1]) {
        H.morph(it.lines[1].start + 0.1, "chart");
        H.react(it.lines[1].start + 0.5, "money");
      }
      if (it.lines[2]) {
        H.morph(it.lines[2].start, "owl");
        H.react(it.lines[2].start + 0.6, "wow");
      }
      hideAt(wel, it.end - 0.15, 0.35, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.92 }]);
    }

    // workspace: the order ticket
    const ws = T("workspace");
    const typing = (ws && ws.typing) || [];
    if (ws) {
      H.place(ws.start - 0.1, 0.9, POD.x, POD.y, 1, "springSoft");
      cue(ws.start, "whoosh", 0.6);
      showAt(tkt, ws.start + 0.25, [{ opacity: 0, scale: 0.9, translate: "0 60px" }, { opacity: 1, scale: 1, translate: "0 0" }], 0.55, { ease: "spring" });
      anim(resRows, [{ opacity: 0, translate: "0 14px" }], 0, 0.01);
      if (tkPic) showAt(tkPic.el, ws.start + 0.7, [{ opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1 }], 0.5, { ease: "spring" });
      const tS = typing[0] ?? ws.start + 1;
      const tE = typing[typing.length - 1] ?? tS + 1;
      set(inPh, { opacity: 0 }, tS - 0.05);
      typing.forEach((tt, k) => k % 2 === 0 && cue(tt, "key", 0.7));
      hook((t) => {
        let k = 0;
        while (k < typing.length && typing[k] <= t) k++;
        typed.textContent = B.prompt.slice(0, k);
        caret.style.opacity = t < tS - 0.4 ? 0 : t <= tE + 0.3 || Math.floor(t * 2.4) % 2 === 0 ? 1 : 0;
      });
      H.morph(tS - 0.2, "search");
      anim(resRows, [{ opacity: 0, translate: "0 14px" }, { opacity: 1, translate: "0 0" }], tS + 0.6, 0.35, { stagger: Math.min(0.3, (tE - tS) / Math.max(1, resRows.length)) });
      const press = tE + 0.45;
      cur.to(press - 1.3, 0.01, goR.cx + 160, goR.cy + 220).show(press - 1.3);
      cur.to(press - 1.2, 0.85, goR.cx, goR.cy + 4).click(press);
      anim(goBtn, [{ scale: 1 }, { scale: 0.92 }, { scale: 1 }], press - 0.05, 0.3, { ease: "inOut" });
      cue(press, "enter", 0.8);
      hideAt(tkt, ws.end - 0.2, 0.35, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.06 }]);
      deskDim(ws.end - 0.1, false);
    }

    // prep: the desk goes live
    const pr = T("prep");
    if (pr) {
      const stNews = K.$(".nh", wNews);
      const stOut = K.$(".no", wNews);
      hook((t) => {
        stNews.textContent = Math.round(easeOut(prog(t, pr.start + 0.4, pr.start + 2.6)) * B.stats.headlines);
        stOut.textContent = Math.round(easeOut(prog(t, pr.start + 0.6, pr.start + 2.8)) * B.stats.outlets);
      });
      anim(newsRows, [{ opacity: 0, translate: "30px 0" }, { opacity: 1, translate: "0 0" }], pr.start + 0.5, 0.45, { stagger: 0.45 });
      newsRows.forEach((r, k) => cue(pr.start + 0.5 + k * 0.45, "blip", 0.35));
      ["news", "search", "chart", "bolt"].forEach((sh, k) => H.morph(pr.start + 0.3 + (k * (pr.end - pr.start - 1.6)) / 4, sh));
      H.morph(pr.end - 0.9, "owl");
      anim([wChart, wNews, wHm], [{ boxShadow: "0 0 0 0 rgba(0,0,0,0)" }, { boxShadow: "0 0 0 2px var(--accent)" }, { boxShadow: "0 0 0 0 rgba(0,0,0,0)" }], pr.start + 0.5, 1.4, { stagger: 0.9 });
      cur.to(pr.start + 0.3, 1.2, 640, 980).hide(pr.start + 1.4);
    }
    const chatItems = [...(ws ? ws.lines : []), ...(pr ? pr.lines : []), ...(T("board") ? T("board").lines : [])].map((l) => ({ toks: l.tokens, end: l.end }));
    track(chat, chatItems, 26, { hold: 0.8 });

    // board: the desk folds into a grid of section widgets
    const bd = T("board");
    const bb = bd.start;
    hideAt(desk, bb, 0.45, [{ opacity: 1, scale: 1, filter: "blur(0px)" }, { opacity: 0, scale: 0.94, filter: "blur(6px)" }]);
    showAt(board, bb + 0.3, [{ opacity: 0 }, { opacity: 1 }], 0.3);
    cue(bb + 0.3, "whoosh", 0.7);
    anim(bHead, [{ opacity: 0, translate: "0 -20px" }, { opacity: 1, translate: "0 0" }], bb + 0.35, 0.5);
    tiles.forEach((tl, i) => {
      const a = bb + 0.45 + i * 0.12;
      anim(tl.el, [{ opacity: 0, translate: "0 50px", scale: 0.9, rotate: `${(i % 2 ? 1 : -1) * 3}deg` }, { opacity: 1, translate: "0 0", scale: 1, rotate: "0deg" }], a, 0.6, { ease: "spring" });
      cue(a, "pop", 0.3);
      set(tl.done, { opacity: 0 }, 0);
      set(tl.live, { opacity: 0 }, 0);
      set(tl.hl, { opacity: 0 }, 0);
    });
    anim(navs.map((x) => x.n), [{ opacity: 0.25 }, { opacity: 1 }], bb + 0.5, 0.3, { stagger: 0.08 });
    cur.to(bb + 0.6, 0.01, 1300, 1000).show(bb + 0.8);
    const L1 = bd.lines[0];
    H.morph(L1.start + 0.1, "eye");
    (L1.marks || []).forEach((mk) => {
      const ci = SEC.findIndex((s) => s.id === mk.key);
      if (ci < 0) return;
      const t = (L1.tokens[mk.at] || L1.tokens[0]).s;
      const r = tileR[ci].el;
      cur.to(t - 0.5, 0.5, r.x + r.w * 0.6, r.y + r.h * 0.55);
      anim(tiles[ci].hl, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], t - 0.05, 1.1, { ease: "inOut" });
      anim(tiles[ci].el, [{ scale: 1 }, { scale: 1.035 }, { scale: 1 }], t - 0.05, 0.6, { ease: "inOut" });
      cue(t, "tick", 0.35);
    });
    H.morph(bd.end - 0.7, "owl");

    // sections
    panels.forEach((P, i) => {
      const s = P.s;
      const blk = T(`sec-${i}`);
      const S = blk.start;
      const Eb = blk.end;
      const tl = tiles[i];
      const tr0 = tileR[i];
      const tLine = P.tLine;
      // open: click the widget's maximise button, it grows into the focus panel
      cur.to(S + 0.05, 0.75, tr0.mx.cx, tr0.mx.cy).click(S + 0.9);
      anim(tl.mx, [{ scale: 1 }, { scale: 0.8 }, { scale: 1.15 }, { scale: 1 }], S + 0.85, 0.4);
      const o0 = S + 1.0;
      const rel = (r) => ({ t: r.y - panelR.y, l: r.x - panelR.x, b: panelR.y + panelR.h - (r.y + r.h), r: panelR.x + panelR.w - (r.x + r.w) });
      const q = rel(tr0.el);
      const clipT = `inset(${q.t}px ${q.r}px ${q.b}px ${q.l}px round 18px)`;
      showAt(P.fp, o0, [{ opacity: 0.4, clipPath: clipT }, { opacity: 1, clipPath: "inset(0px 0px 0px 0px round 22px)" }], 0.7, { ease: "inOut" });
      cue(o0, "whoosh", 0.8);
      anim(board, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.97 }], o0 + 0.2, 0.5, { fill: "forwards" });
      set(board, { visibility: "hidden" }, o0 + 0.7);
      set(tl.live, { opacity: 1 }, o0);
      const stEl = h("div", "chat-st", chat, `<em><i></i><i></i><i></i></em><span>${esc(tr("Watching"))}</span><b>${esc(s.label)}</b>`);
      hide0(stEl);
      showAt(stEl, o0 + 0.3, [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], 0.35);
      loop([...stEl.querySelectorAll("em i")], [{ opacity: 0.25 }, { opacity: 1 }, { opacity: 0.25 }], o0, 0.9, { stagger: 0.15 });
      // header, title, visual
      const c0 = o0 + 0.5;
      anim([...P.fp.querySelectorAll(".fp-chip,.fp-live,.fp-min")], [{ opacity: 0, translate: "0 -12px" }, { opacity: 1, translate: "0 0" }], c0, 0.4, { stagger: 0.06 });
      anim(P.tSp, [{ opacity: 0, translate: "-40px 0", filter: "blur(8px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], c0 + 0.15, 0.4, { stagger: Math.min(0.06, 1.0 / P.tSp.length), ease: "out" });
      karaoke(P.tSp, tLine.tokens, { dim: "var(--dim-title)" });
      const ents = [
        [{ opacity: 0, translate: "80px 0" }, { opacity: 1, translate: "0 0" }],
        [{ opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1 }],
        [{ opacity: 0, translate: "0 70px" }, { opacity: 1, translate: "0 0" }],
        [{ opacity: 0, rotate: "-4deg", translate: "-60px 20px" }, { opacity: 1, rotate: "0deg", translate: "0 0" }],
      ];
      anim(P.vis.parts, ents[i % ents.length], c0 + 0.35, 0.6, { stagger: 0.1, ease: "spring" });
      P.vis.parts.slice(0, 4).forEach((x, k) => cue(c0 + 0.35 + k * 0.1, "pop", 0.25));
      anim(P.cap, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], c0 + 0.5, 0.45);
      // nav + progress
      anim(navs[i].n, [{ backgroundColor: "rgba(255,255,255,0)" }, { backgroundColor: K.soft(s.color, 0.3) }], o0, 0.3);
      anim(segs[i], [{ scale: "0 1" }, { scale: "1 1" }], tLine.start, Math.max(1, Eb - 1.6 - tLine.start), { ease: "linear" });
      // host
      H.hop(o0);
      H.morph(tLine.start - 0.15, K.KIND_SHAPE[s.kind] || "owl");
      // captions for the regular lines
      const capLines = P.lines.filter((x) => x.cue !== "punch" && x.cue !== "next");
      const lastLine = P.lines[P.lines.length - 1];
      const closeT = Math.max((lastLine ? lastLine.line.end : tLine.end) + 0.2, Eb - 1.45);
      track(P.capIn, capLines.map((x) => ({ toks: x.line.tokens, end: x.line.end })), 36, { hold: 0.7, until: closeT - 0.1 });
      // cues → visual reactions
      const cued = new Set();
      P.lines.forEach((x, k) => {
        if (!x.cue || x.cue === "punch" || x.cue === "next" || cued.has(x.cue)) return;
        const fn = P.vis.on[x.cue];
        if (!fn) return;
        cued.add(x.cue);
        let endT = closeT;
        for (let j = k + 1; j < P.lines.length; j++)
          if (P.lines[j].cue !== x.cue) {
            endT = P.lines[j].line.start;
            break;
          }
        fn(x.line.start, endT);
      });
      Object.keys(P.vis.on).forEach((k) => {
        if (k.startsWith("_") || cued.has(k)) return;
        if (k === "twist") return;
        P.vis.on[k](c0 + 0.9, Math.max(c0 + 2.6, tLine.end));
      });
      if (P.vis.on._pic) P.vis.on._pic(c0);
      // twist: blackout beat, then the slam
      if (s.kind === "twist") {
        const tw = P.lines.find((x) => x.cue === "twist");
        const tt = tw ? tw.line.start : tLine.end + 0.8;
        const bo = Math.max(tLine.end + 0.05, tt - 1.0);
        set(P.va, { opacity: 0 }, 0);
        showAt(P.black, bo, [{ opacity: 0 }, { opacity: 1 }], 0.25);
        loop([...P.black.children], [{ opacity: 0.2 }, { opacity: 1 }, { opacity: 0.2 }], bo, 0.6, { stagger: 0.15 });
        hideAt(P.black, tt - 0.05, 0.1);
        set(P.va, { opacity: 1 }, tt - 0.05);
        if (P.vis.on.twist) P.vis.on.twist(tt);
        anim(P.flashEl, [{ opacity: 0 }, { opacity: 0.9 }, { opacity: 0 }], tt - 0.02, 0.5, { fill: "forwards" });
        anim(flashAll, [{ opacity: 0 }, { opacity: 0.55 }, { opacity: 0 }], tt - 0.02, 0.4, { fill: "forwards" });
        shake(app, tt + 0.05, 16, 0.45);
        K.burst(camEl, MX + 500, MY + 500, tt + 0.1, { n: 26, dist: 360, colors: [s.visual.tone === "up" ? "#16e08a" : "#ff3d5e", "#ffffff", "#ffd24d"], kind: "spark" });
        H.react(tt + 0.05, "wow");
        H.hop(tt + 0.9);
      }
      // punch: the bot's big chat bubble
      if (P.pb) {
        const pt = P.punch.line;
        const mood = s.kind === "twist" ? "fire" : (s.kind === "market" || s.kind === "numbers") && !UP ? "oops" : KREACT[s.kind] === "hmm" ? "wow" : "fire";
        playPunch(P.pb, pt.start, pt.end + 0.25, [P.va, P.cap], mood);
        shake(P.fp, pt.start + 0.05, 8, 0.3);
      }
      if (s.kind === "watch") {
        const imp = P.lines.find((x) => x.cue === "impact");
        if (imp) H.react(imp.line.start + 0.3, "hmm");
      }
      // next: notification toast slides in where the captions live
      if (P.toast) {
        const nl = P.nxt.line;
        hide0(P.toast);
        showAt(P.toast, nl.start - 0.2, [{ opacity: 0, translate: "420px 0" }, { opacity: 1, translate: "0 0" }], 0.45, { ease: "spring" });
        karaoke(P.toast._sp, nl.tokens);
        cue(nl.start - 0.15, "chime", 0.5);
        hideAt(P.toast, closeT + 0.05, 0.3);
      }
      if (i % 2 === 1) H.wiggle(P.lines[1] ? P.lines[1].line.start + 0.3 : tLine.end);
      H.morph(closeT - 0.3, "owl");
      hideAt(stEl, closeT, 0.3);
      // close: back into the grid
      cur.to(closeT - 0.65, 0.5, minR[i].cx, minR[i].cy).click(closeT);
      const c1 = closeT + 0.08;
      hideAt(P.fp, c1, 0.6, [{ opacity: 1, clipPath: "inset(0px 0px 0px 0px round 22px)" }, { opacity: 1, clipPath: clipT, offset: 0.85 }, { opacity: 0, clipPath: clipT }], { ease: "inOut" });
      set(board, { visibility: "visible" }, c1);
      anim(board, [{ opacity: 0, scale: 0.97 }, { opacity: 1, scale: 1 }], c1 + 0.05, 0.45, { fill: "forwards" });
      set(tl.live, { opacity: 0 }, c1 + 0.5);
      anim(tl.done, [{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1 }], c1 + 0.5, 0.35, { ease: "spring" });
      anim(navs[i].ok, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], c1 + 0.5, 0.35, { ease: "spring" });
      cue(c1 + 0.5, "tick", 0.6);
    });

    // recap: the session report
    const rk = T("recap");
    if (rk) {
      hideAt(board, rk.start, 0.45, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -40px" }]);
      showAt(rc, rk.start + 0.25, [{ opacity: 0 }, { opacity: 1 }], 0.35);
      cue(rk.start + 0.25, "whoosh", 0.6);
      tkRows.forEach((r, k) => {
        anim(r.r, [{ opacity: 0, translate: "-60px 0" }, { opacity: 1, translate: "0 0" }], rk.start + 0.4 + k * 0.15, 0.5, { ease: "spring" });
        karaoke(r.sp, r.line.tokens);
        set(r.ck, { opacity: 0 }, 0);
        anim(r.ck, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], r.line.end - 0.2, 0.35, { ease: "spring" });
        cue(r.line.end - 0.2, "tick", 0.5);
        anim(r.r, [{ backgroundColor: "rgba(255,255,255,0.03)" }, { backgroundColor: "rgba(255,255,255,0.08)" }, { backgroundColor: "rgba(255,255,255,0.03)" }], r.line.start - 0.1, r.line.end - r.line.start + 0.3, { ease: "inOut" });
      });
      collPics.forEach((pb, k) => {
        anim(pb.el, [{ opacity: 0, translate: "140px 40px", scale: 0.8 }, { opacity: 1, translate: "0 0", scale: 1 }], rk.start + 0.6 + k * 0.22, 0.7, { ease: "springSoft" });
        K.kenBurns(pb.im, rk.start, rk.end - rk.start + 2);
      });
      H.morph(rk.start + 0.6, "check");
      H.react(rk.start + 1.2, "yay");
      H.morph(rk.end - 0.6, "owl");
    }

    // outro: comment card, sign-off, subscribe
    if (ou) {
      const o0 = ou.start;
      anim(app, [{ opacity: 1, filter: "blur(0px)" }, { opacity: 0.18, filter: "blur(5px)" }], o0, 0.7, { fill: "forwards" });
      showAt(out, o0 + 0.2, [{ opacity: 0 }, { opacity: 1 }], 0.4);
      H.place(o0 + 0.1, 1.1, 960, 270, 1.55, "springSoft");
      H.react(o0 + 1.3, "love");
      cue(o0 + 0.2, "whoosh", 0.8);
      anim(oCard, [{ opacity: 0, translate: "0 60px", scale: 0.9 }, { opacity: 1, translate: "0 0", scale: 1 }], o0 + 0.4, 0.6, { ease: "spring" });
      if (qLine) karaoke(qSp, qLine.tokens);
      anim(oIn, [{ opacity: 0 }, { opacity: 1 }], o0 + 0.8, 0.4);
      track(oCap, oLines.filter((l) => l !== qLine).map((l) => ({ toks: l.tokens, end: l.end })), 34, { hold: 1.5 });
      const last = oLines[oLines.length - 1];
      const si = last ? last.tokens.findIndex((x) => /subscri|सब्सक्राइब/i.test(x.w)) : -1;
      const subT = si >= 0 ? last.tokens[si].s + 0.15 : last ? last.end : o0 + 3;
      anim(oSub, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], (oLines[1] ? oLines[1].start : o0 + 2) - 0.2, 0.5, { ease: "spring" });
      cur.to(o0 + 0.3, 0.01, 1500, 1000).show(o0 + 0.5);
      cur.to(subT - 0.75, 0.7, subR.cx, subR.cy + 4).click(subT);
      const offEl = K.$(".off", subBtn);
      const onEl = K.$(".on", subBtn);
      set(onEl, { opacity: 0 }, 0);
      set(offEl, { opacity: 0 }, subT + 0.1);
      set(onEl, { opacity: 1 }, subT + 0.1);
      anim(subBtn, [{ scale: 1 }, { scale: 0.9 }, { scale: 1.1 }, { scale: 1 }], subT, 0.5, { ease: "out" });
      anim(subBtn, [{ backgroundColor: "#ff2e4d" }, { backgroundColor: "#1d2533" }], subT + 0.1, 0.3);
      K.burst(out, subR.cx, subR.cy, subT + 0.1, { n: 28, dist: 260 });
      cue(subT + 0.1, "chime", 0.8);
      H.morph(subT + 0.1, "check");
      H.react(subT + 0.3, "yay");
      H.morph(subT + 1.5, "owl");
      anim(fade, [{ opacity: 0 }, { opacity: 1 }], K.total - 0.9, 0.9, { ease: "linear", fill: "forwards" });
    }
    set(fade, { opacity: 0 }, 0);
    set(flashAll, { opacity: 0 }, 0);
  }

  /* ---------------- long cold open: price alert explosion ---------------- */
  function buildHookLong() {
    const blk = T("hook");
    const el = h("div", "hook tr-hook", stage);
    if (!blk || !blk.lines.length) return { measure() {}, schedule() {} };
    const L = blk.lines;
    h("div", "th-grid see-through", el);
    const chW = h("div", "th-chart", el);
    const ch = candles(chW, OHLC, { w: 1920, h: 640, volH: 110, axis: false });
    const blur = h("div", "th-chart blur", el);
    const ch2 = candles(blur, OHLC, { w: 1920, h: 640, volH: 0, axis: false });
    const toast = h("div", `th-toast ${UP ? "up" : "down"}`, el, `<i>${icon("bell")}</i><b>${tr("Price alert")}</b><span class="sym">${esc(SYM)}</span><span class="chg">${pct1(CHG)}</span>${PRICE_TXT ? `<span class="px">${esc(PRICE_TXT)}</span>` : ""}`);
    const podF = h("div", "th-pod", el);
    h("div", "th-podl", el, `<i></i>${esc(B.host)} · ${tr("bot")}`);
    const head = h("div", "th-head", el);
    const hs = words(head, L[0], "th-w");
    const hslot = pick("story", "topic");
    let hero = null;
    if (hslot) {
      const f = frame(hslot, 600, 470);
      hero = picBox(el, hslot, "th-hero", f.w, f.h);
      box(hero.el, 1240 + (600 - f.w) / 2, 200 + (470 - f.h) / 2, f.w, f.h);
    }
    const bigW = h("div", `th-bigw ${FACT.tone || ""}`, el);
    const big = h("div", "th-big", bigW, esc(FACT.big));
    const bigS = h("div", "th-bigs", bigW, esc(FACT.small || ""));
    const l3 = L[2];
    let idx = -1;
    if (l3) idx = l3.tokens.findIndex((tk, i) => i > 0 && /[.!?।]$/.test(l3.tokens[i - 1].w));
    const cnt = h("div", "th-cnt", el);
    const cntN = h("b", "", cnt, "0");
    h("span", "", cnt, esc(FACT3 ? FACT3.small : tr("outlets")));
    const story = SEC.find((s) => s.kind === "story");
    const srcs = story ? [...new Set([story.visual.lead.source, ...story.visual.related.map((r) => r.source), ...(B.sources || [])])].slice(0, 9) : (B.sources || []).slice(0, 9);
    const monoRow = h("div", "th-monos", el);
    const monos = srcs.map((x) => K.mono(x, monoRow, "mono th-mono"));
    const prom = h("div", "th-prom", el);
    const promSp = idx > 0 ? l3.tokens.slice(idx).map((tk) => {
      const sp = h("span", "th-w" + (tk.em ? " em" : ""), prom, esc(tk.w));
      prom.appendChild(document.createTextNode(" "));
      return sp;
    }) : [];
    const stamp = h("div", "th-stamp", el, `${icon("fire")}${tr("Twist ahead")}`);
    const capB = h("div", "th-cap", el);
    const glitch = h("div", "th-glitch see-through", el);
    for (let i = 0; i < 6; i++) h("i", "", glitch);
    const fl = h("div", "th-flash", el);
    return {
      measure() {
        K.fit(head, { min: 52, max: 100, maxW: hero ? 1080 : 1500, maxH: 480 });
        if (!hero) head.style.width = "1500px";
        K.fit(big, { min: 120, max: 330, maxW: 1300, maxH: 330 });
        if (promSp.length) K.fit(prom, { min: 56, max: 112, maxW: 1400, maxH: 300 });
      },
      schedule() {
        const t0 = blk.start;
        const t1 = blk.end;
        anim(el, [{ opacity: 1 }, { opacity: 1 }], 0, 0.01);
        // 0 s: the alert slams, flash, shake
        anim(toast, [{ opacity: 0, scale: 2.4, translate: "0 -40px", filter: "blur(10px)" }, { opacity: 1, scale: 1, translate: "0 0", filter: "blur(0px)" }], t0 + 0.04, 0.28, { ease: "out" });
        anim(fl, [{ opacity: 0.9 }, { opacity: 0 }], t0 + 0.05, 0.45, { fill: "both" });
        shake(el, t0 + 0.12, 18, 0.4);
        cue(t0 + 0.04, "boom", 1);
        loop(toast, [{ boxShadow: "0 0 0 0 rgba(255,61,94,0.0)" }, { boxShadow: `0 0 0 14px ${UP ? "rgba(22,224,138,0.18)" : "rgba(255,61,94,0.22)"}` }, { boxShadow: "0 0 0 0 rgba(255,61,94,0.0)" }], t0 + 0.4, 0.9);
        // the chart prints fast with a motion-blurred ghost
        ch.draw(t0 + 0.1, (L[1] ? L[1].start : 4) - t0 + 0.6, { cross: false });
        ch2.draw(t0 + 0.02, (L[1] ? L[1].start : 4) - t0 + 0.6, { cross: false });
        loop(chW, [{ translate: "0 0" }, { translate: "0 -10px" }, { translate: "0 0" }], 0, 2.2);
        anim(podF, [{ opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1 }], t0 + 0.1, 0.4, { ease: "spring" });
        anim(K.$(".th-podl", el), [{ opacity: 0 }, { opacity: 1 }], t0 + 0.35, 0.3);
        H.react(t0 + 0.55, "wow");
        // line 1: headline slams word by word + hero picture punches in
        hs.forEach((sp, i) => {
          const tk = L[0].tokens[i];
          anim(sp, [{ opacity: 0, scale: 1.7, filter: "blur(12px)", translate: "0 30px" }, { opacity: 1, scale: 1, filter: "blur(0px)", translate: "0 0" }], tk.s - 0.05, 0.22, { ease: "out" });
          if (i % 2 === 0) cue(tk.s - 0.03, "tick", 0.5);
        });
        if (hero) {
          anim(hero.el, [{ opacity: 0, scale: 1.35, rotate: "4deg" }, { opacity: 1, scale: 1, rotate: "-1.5deg" }], L[0].start + 0.15, 0.4, { ease: "out" });
          K.kenBurns(hero.im, t0, (L[1] ? L[1].start : t1) - t0 + 1);
          cue(L[0].start + 0.15, "whoosh", 0.6);
        }
        const out1 = L[1] ? L[1].start - 0.25 : L[0].end + 0.5;
        anim(head, [{ opacity: 1, translate: "0 0", filter: "blur(0px)" }, { opacity: 0, translate: "-160px 0", filter: "blur(14px)" }], out1, 0.25, { ease: "in", fill: "forwards" });
        set(head, { visibility: "hidden" }, out1 + 0.26);
        if (hero) {
          anim(hero.el, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "200px 0" }], out1, 0.25, { ease: "in", fill: "forwards" });
          set(hero.el, { visibility: "hidden" }, out1 + 0.26);
        }
        // line 2: the number glitch-counts in over the crash
        hide0(bigW, cnt, monoRow, prom, stamp);
        if (L[1]) {
          const t2 = L[1].start;
          showAt(bigW, t2 - 0.12, [{ opacity: 0, scale: 2.6, filter: "blur(18px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], 0.32, { ease: "out" });
          scramble(big, FACT.big, t2 - 0.1, 1.1);
          loop(big, [{ textShadow: "6px 0 rgba(0,229,255,0.7), -6px 0 rgba(255,45,85,0.7)" }, { textShadow: "0 0 rgba(0,0,0,0)", offset: 0.15 }, { textShadow: "0 0 rgba(0,0,0,0)" }, { textShadow: "-4px 0 rgba(0,229,255,0.6), 4px 0 rgba(255,45,85,0.6)", offset: 0.92 }, { textShadow: "0 0 rgba(0,0,0,0)" }], t2 - 0.1, 0.8, { ease: "linear" });
          anim(bigS, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], t2 + 0.3, 0.35);
          anim(fl, [{ opacity: 0.7 }, { opacity: 0 }], t2 - 0.1, 0.35, { fill: "forwards" });
          shake(el, t2 + 0.1, 22, 0.45);
          anim([chW, blur], [{ scale: 1, filter: "brightness(1)" }, { scale: 1.08, filter: "brightness(1.6)" }], t2 - 0.1, 0.5, { fill: "forwards" });
          cue(t2 - 0.1, "boom", 1);
          H.react(t2 + 0.4, UP ? "yay" : "oops");
          const out2 = L[2] ? L[2].start - 0.25 : L[1].end + 0.5;
          hideAt(bigW, out2, 0.3, [{ opacity: 1, scale: 1, translate: "0 0" }, { opacity: 0, scale: 0.5, translate: "0 -300px" }]);
        }
        // line 3: outlets swarm, then the promise slams
        if (l3) {
          const t3 = l3.start;
          const tP = idx > 0 ? l3.tokens[idx].s : l3.end;
          showAt(cnt, t3 - 0.1, [{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1 }], 0.35, { ease: "spring" });
          const nOut = FACT3 ? Number(FACT3.big) || srcs.length : srcs.length;
          hook((tt) => (cntN.textContent = Math.round(easeOut(prog(tt, t3, t3 + 0.9)) * nOut)));
          showAt(monoRow, t3, [{ opacity: 0 }, { opacity: 1 }], 0.2);
          monos.forEach((m, k) => {
            anim(m, [{ opacity: 0, scale: 0, translate: `${(k - monos.length / 2) * 60}px 220px` }, { opacity: 1, scale: 1, translate: "0 0" }], t3 + 0.05 + k * 0.07, 0.4, { ease: "spring" });
            if (k % 2 === 0) cue(t3 + 0.05 + k * 0.07, "blip", 0.45);
          });
          cue(t3 - 0.05, "boom", 0.7);
          if (idx > 0) {
            hideAt(cnt, tP - 0.2, 0.2);
            hideAt(monoRow, tP - 0.2, 0.25, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.4 }]);
            showAt(prom, tP - 0.15, [{ opacity: 0 }, { opacity: 1 }], 0.1);
            promSp.forEach((sp, k) => {
              const tk = l3.tokens[idx + k];
              anim(sp, [{ opacity: 0, translate: "0 50px", scale: 1.5, filter: "blur(10px)" }, { opacity: 1, translate: "0 0", scale: 1, filter: "blur(0px)" }], tk.s - 0.05, 0.24, { ease: "out" });
            });
            showAt(stamp, tP + 0.5, [{ opacity: 0, scale: 3, rotate: "-20deg" }, { opacity: 1, scale: 1, rotate: "-6deg" }], 0.3, { ease: "out" });
            cue(tP + 0.5, "boom", 0.8);
            H.react(tP + 0.3, "hmm");
          }
        }
        // captions for lines 2 and 3 (line 1 is the headline itself; the promise is shown big)
        const capItems = [];
        if (L[1]) capItems.push({ toks: L[1].tokens, end: L[1].end });
        if (l3) capItems.push({ toks: idx > 0 ? l3.tokens.slice(0, idx) : l3.tokens, end: idx > 0 ? l3.tokens[idx - 1].e : l3.end });
        track(capB, capItems, 38, { hold: 0.3 });
        // exit: glitch slices + flash into the desk
        const gs = [...glitch.children];
        gs.forEach((g, k) => anim(g, [{ opacity: 0, translate: "0 0" }, { opacity: 1, translate: `${(k % 2 ? 1 : -1) * 300}px 0` }, { opacity: 0, translate: `${(k % 2 ? -1 : 1) * 200}px 0` }], t1 - 0.45, 0.4, { ease: "linear" }));
        anim(el, [{ opacity: 1, scale: 1, filter: "blur(0px)" }, { opacity: 0, scale: 1.3, filter: "blur(16px)" }], t1 - 0.3, 0.4, { ease: "in", fill: "forwards" });
        anim(fl, [{ opacity: 0 }, { opacity: 0.8 }, { opacity: 0 }], t1 - 0.25, 0.55, { fill: "forwards" });
        cue(t1 - 0.9, "riser", 0.7);
        cue(t1 - 0.3, "whoosh", 1);
        set(el, { visibility: "hidden" }, t1 + 0.2);
        H.place(t1 - 0.2, 0.8, 1692, 238, 1, "springSoft");
      },
    };
  }

  /* ================================================================================================ */
  /* ===================================== VERTICAL (9:16) ========================================== */
  /* ================================================================================================ */
  async function vertical() {
    const VZ = { x: 60, y: 330, w: 880, h: 740 };
    const CAP = { x: 60, y: 1100, w: 880, h: 250 };
    const POD = { cx: 190, cy: 1512 };
    const app = h("div", "tv-app", camEl);
    // app header (decorative, sits under the platform UI)
    const top = h("div", "tv-top", app);
    h("div", "tv-logo", top, icon("chart"));
    h("div", "tv-sym", top, `<b>${esc(SYM)}</b><span>${esc(B.channel)}</span>`);
    h("div", `tv-px ${UP ? "up" : "down"}`, top, `<b>${esc(PRICE_TXT)}</b><em>${UP ? "▲" : "▼"} ${pct1(CHG)}</em>`);
    const prog2 = h("div", "tv-prog", app);
    const segs = SEC.map(() => h("i", "", h("div", "seg", prog2)));
    // background chart (always moving)
    const bgc = h("div", "tv-bgc see-through", app);
    const bgChart = candles(bgc, OHLC, { w: 1080, h: 760, volH: 120, axis: false });
    // pod + price tag widget
    const pod = h("div", "tv-pod", app);
    h("div", "tv-ring", pod);
    const ptag = h("div", `tv-tag ${UP ? "up" : "down"}`, app);
    h("div", "tg-h", ptag, `<b>${esc(SYM)}</b><em class="tag ${UP ? "up" : "down"}">${UP ? "▲" : "▼"} ${pct1(CHG)}</em>`);
    h("div", "tg-p", ptag, esc(PRICE_TXT || B.topic));
    const tagChart = candles(ptag, OHLC.slice(-30), { w: 540, h: 70, volH: 0, axis: false });
    tagChart.el.classList.add("tg-c");
    const btnRow = h("div", "tg-btns", ptag, `<span class="sell">${tr("Sell")}</span><span class="buy">${tr("Buy")}</span>`);
    void btnRow;
    // captions
    const capBox = h("div", "tv-cap", app);
    box(capBox, CAP.x, CAP.y, CAP.w, CAP.h);
    // beats
    const beats = SEC.map((s, i) => {
      const kick = h("div", "tv-kick", app, `<b>${String(i + 1).padStart(2, "0")}</b><span>${esc(s.label)}</span>`);
      kick.style.setProperty("--c", s.color);
      const va = h("div", "tv-va k-" + s.kind, app);
      box(va, VZ.x, VZ.y, VZ.w, VZ.h);
      const vis = visual(s, va, VZ.w, VZ.h, "v");
      const lines = s.lines.map((l) => ({ l, line: lineOf(l), cue: l.cue }));
      const punch = lines.find((x) => x.cue === "punch");
      const pb = punch ? punchBubble(app, punch.line, VZ.x, VZ.y + 170, VZ.w, 400, { cls: "v" }) : null;
      const black = s.kind === "twist" ? h("div", "tv-black", app, "<i></i><i></i><i></i>") : null;
      if (black) box(black, VZ.x, VZ.y, VZ.w, VZ.h);
      return { s, kick, va, vis, lines, punch, pb, black, tLine: LINES[s.title.id] };
    });
    // hook
    const hk = buildHookV(VZ, CAP);
    // outro
    const ou = T("outro");
    const oLines = ou ? ou.lines : [];
    const qIdx = oLines.findIndex((l) => l.id === "outro-0");
    const qLine = qIdx >= 0 ? oLines[qIdx] : null;
    const oCard = h("div", "tv-q", app);
    box(oCard, VZ.x, VZ.y, VZ.w, 330);
    h("div", "q-h", oCard, `${icon("comment")}<b>${tr("Comments")}</b>`);
    const qT = h("div", "q-t", oCard);
    const qSp = qLine ? words(qT, qLine) : [];
    const ctaC = K.cta(app, { x: VZ.x, y: VZ.y + 360, w: VZ.w });
    host = K.mascot(hostFloat, { size: 200 });
    const cur = K.cursor(camEl, { fill: "#f4f7fb", stroke: "#05070a", x: 900, y: 2100 });
    const flashAll = h("div", "tr-flash", stage);
    const fade = h("div", "tr-fade", stage);

    await K.ready();
    K.setRoot(camEl);
    beats.forEach((b) => {
      b.vis.fit.forEach((f) => f());
      if (b.pb) K.fit(b.pb.tx, { min: 64, max: 150, maxW: VZ.w - 80, maxH: 280 });
    });
    if (qLine) K.fit(qT, { min: 34, max: 60, maxW: VZ.w - 64, maxH: 220 });
    hk.measure();
    K.ctaBursts(ctaC, app);
    const btnR = Object.fromEntries(Object.entries(ctaC.btns).map(([k, b]) => [k, K.rectOf(b.el)]));

    // schedule
    loop(gridBg, [{ translate: "0 0" }, { translate: "-48px -48px" }], 0, 9, { ease: "linear" });
    loop(glowA, [{ translate: "0 0", scale: 1 }, { translate: "120px 160px", scale: 1.15 }, { translate: "0 0", scale: 1 }], 0, 12);
    loop(glowB, [{ translate: "0 0", scale: 1 }, { translate: "-100px -140px", scale: 1.1 }, { translate: "0 0", scale: 1 }], 0, 15);
    loop(K.$(".tv-ring", pod), [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 12, { ease: "linear" });
    tagChart.draw(0.2, 1.5, { cross: false });
    bgChart.draw(0.1, 6, { cross: true });
    anim(K.$$(".tg-btns span", ptag), [{ filter: "brightness(1)" }, { filter: "brightness(1.6)" }, { filter: "brightness(1)" }], 2, 1.2, { stagger: 0.6 });
    const hb = T("hook");
    H.place(0, 0.001, POD.cx, POD.cy, 1);
    H.assemble(0.1);
    hk.schedule();
    const allLines = [];
    beats.forEach((b, i) => {
      const blk = T(`sec-${i}`);
      const S = blk.start;
      const Eb = blk.end;
      const s = b.s;
      hide0(b.kick, b.va);
      showAt(b.kick, S + 0.05, [{ opacity: 0, translate: "-60px 0" }, { opacity: 1, translate: "0 0" }], 0.4, { ease: "spring" });
      const ents = [
        [{ opacity: 0, translate: "700px 0", rotate: "6deg" }, { opacity: 1, translate: "0 0", rotate: "0deg" }],
        [{ opacity: 0, scale: 1.4, filter: "blur(12px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }],
        [{ opacity: 0, translate: "0 500px" }, { opacity: 1, translate: "0 0" }],
        [{ opacity: 0, rotate: "-90deg", scale: 0.4 }, { opacity: 1, rotate: "0deg", scale: 1 }],
      ];
      showAt(b.va, S + 0.05, [{ opacity: 0 }, { opacity: 1 }], 0.2);
      anim(b.vis.parts, ents[i % ents.length], S + 0.1, 0.55, { stagger: 0.08, ease: "out" });
      cue(S + 0.08, "whoosh", 0.8);
      anim(flashAll, [{ opacity: 0 }, { opacity: 0.35 }, { opacity: 0 }], S, 0.3, { fill: "forwards" });
      anim(segs[i], [{ scale: "0 1" }, { scale: "1 1" }], S, Eb - S, { ease: "linear" });
      H.morph(S + 0.2, K.KIND_SHAPE[s.kind] || "owl");
      H.react(S + 0.4, KREACT[s.kind] || "wow");
      // captions: kicker title + regular lines (punch is the bubble)
      allLines.push({ toks: b.tLine.tokens, end: b.tLine.end, beat: i });
      b.lines.filter((x) => x.cue !== "punch").forEach((x) => allLines.push({ toks: x.line.tokens, end: x.line.end, beat: i }));
      // cues
      const cued = new Set();
      b.lines.forEach((x, k) => {
        if (!x.cue || x.cue === "punch" || cued.has(x.cue)) return;
        const fn = b.vis.on[x.cue];
        if (!fn || x.cue === "twist") return;
        cued.add(x.cue);
        const nx = b.lines[k + 1];
        fn(x.line.start, nx ? nx.line.start : Eb - 0.3);
      });
      Object.keys(b.vis.on).forEach((k) => {
        if (k.startsWith("_") || cued.has(k) || k === "twist") return;
        b.vis.on[k](S + 0.6, Math.max(S + 2.2, b.tLine.end));
      });
      if (b.vis.on._pic) b.vis.on._pic(S);
      if (s.kind === "twist") {
        const tw = b.lines.find((x) => x.cue === "twist");
        const tt = tw ? tw.line.start : b.tLine.end + 0.8;
        const bo = Math.max(b.tLine.end + 0.05, tt - 1.0);
        const sv = b.vis.parts;
        anim(sv, [{ opacity: 1 }, { opacity: 0 }], bo, 0.2, { fill: "forwards" });
        hide0(b.black);
        showAt(b.black, bo, [{ opacity: 0 }, { opacity: 1 }], 0.2);
        loop([...b.black.children], [{ opacity: 0.2 }, { opacity: 1 }, { opacity: 0.2 }], bo, 0.6, { stagger: 0.15 });
        hideAt(b.black, tt - 0.05, 0.1);
        anim(sv, [{ opacity: 0 }, { opacity: 1 }], tt - 0.05, 0.05, { fill: "forwards" });
        if (b.vis.on.twist) b.vis.on.twist(tt);
        anim(flashAll, [{ opacity: 0 }, { opacity: 0.7 }, { opacity: 0 }], tt - 0.02, 0.45, { fill: "forwards" });
        shake(app, tt + 0.05, 18, 0.45);
        K.burst(app, 500, 700, tt + 0.1, { n: 26, dist: 380, colors: [s.visual.tone === "up" ? "#16e08a" : "#ff3d5e", "#ffffff", "#ffd24d"], kind: "spark" });
        H.react(tt + 0.05, "wow");
      }
      if (b.pb) {
        const pt = b.punch.line;
        const mood = s.kind === "twist" ? "fire" : (s.kind === "market" || s.kind === "numbers") && !UP ? "oops" : "fire";
        playPunch(b.pb, pt.start, Math.min(pt.end + 0.4, Eb - 0.3), [b.va], mood);
        shake(app, pt.start + 0.05, 10, 0.3);
      }
      // exit
      const ex = Eb - 0.3;
      hideAt(b.kick, ex, 0.25);
      if (i < beats.length - 1 || ou) hideAt(b.va, ex, 0.3, [{ opacity: 1, translate: "0 0", scale: 1 }, { opacity: 0, translate: i % 2 ? "0 -200px" : "-500px 0", scale: 0.9 }]);
    });
    // hook captions + beat captions + outro sign-off share one caption box
    const capItems = [...hk.capItems, ...allLines.map((x) => ({ toks: x.toks, end: x.end }))];
    oLines.forEach((l) => {
      if (l !== qLine) capItems.push({ toks: l.tokens, end: l.end });
    });
    track(capBox, capItems, 68, { hold: 0.5 });
    // outro
    if (ou) {
      const o0 = ou.start;
      hide0(oCard);
      showAt(oCard, o0 + 0.1, [{ opacity: 0, translate: "0 80px", scale: 0.9 }, { opacity: 1, translate: "0 0", scale: 1 }], 0.5, { ease: "spring" });
      if (qLine) karaoke(qSp, qLine.tokens);
      cue(o0 + 0.1, "whoosh", 0.7);
      H.morph(o0 + 0.1, "owl");
      H.react(o0 + 0.6, "love");
      cur.to(o0 + 0.2, 0.01, 1000, 1500).show(o0 + 0.3);
      Object.entries(ctaC.btns).forEach(([k, b2]) => {
        const r = btnR[k];
        cur.to(b2.t - 0.6, 0.5, r.x + r.w * 0.5, r.y + r.h * 0.55).click(b2.t);
        H.react(b2.t + 0.1, k === "subscribe" ? "yay" : k === "like" ? "love" : "wow");
      });
      const sb = ctaC.btns.subscribe;
      if (sb) {
        H.morph(sb.t + 0.15, "check");
        H.morph(sb.t + 1.4, "owl");
        anim(flashAll, [{ opacity: 0 }, { opacity: 0.3 }, { opacity: 0 }], sb.t + 0.1, 0.4, { fill: "forwards" });
      }
      anim(fade, [{ opacity: 0 }, { opacity: 1 }], K.total - 0.6, 0.6, { ease: "linear", fill: "forwards" });
    }
    set(fade, { opacity: 0 }, 0);
    set(flashAll, { opacity: 0 }, 0);
    void hb;
  }

  /* ---------------- vertical cold open ---------------- */
  function buildHookV(VZ, CAP) {
    const blk = T("hook");
    const el = h("div", "tv-hook", camEl);
    if (!blk || !blk.lines.length) return { measure() {}, schedule() {}, capItems: [] };
    const L = blk.lines;
    const toast = h("div", `th-toast v ${UP ? "up" : "down"}`, el, `<i>${icon("bell")}</i><b>${tr("Price alert")}</b><span class="sym">${esc(SYM)}</span><span class="chg">${pct1(CHG)}</span>`);
    const head = h("div", "tvh-head", el);
    box(head, VZ.x, VZ.y, VZ.w, null);
    const hs = words(head, L[0], "th-w");
    const hslot = pick("story", "topic");
    let hero = null;
    const bigW = h("div", `tvh-big ${FACT.tone || ""}`, el);
    box(bigW, VZ.x, VZ.y + 120, VZ.w, 480);
    const big = h("div", "th-big", bigW, esc(FACT.big));
    const bigS = h("div", "th-bigs", bigW, esc(FACT.small || ""));
    const crash = h("div", "tvh-crash", el);
    const cc = candles(crash, OHLC.slice(-36), { w: 1080, h: 520, volH: 0, axis: false });
    const stamp = h("div", "th-stamp v", el, `${icon("fire")}${tr("Twist ahead")}`);
    const fl = h("div", "th-flash", el);
    return {
      capItems: L.slice(1).map((l) => ({ toks: l.tokens, end: l.end })),
      measure() {
        K.fit(head, { min: 60, max: 104, maxW: VZ.w, maxH: 360 });
        const hh = head.offsetHeight;
        if (hslot) {
          const f = frame(hslot, VZ.w, VZ.h - hh - 30);
          hero = picBox(el, hslot, "tvh-hero", f.w, f.h);
          box(hero.el, VZ.x + (VZ.w - f.w) / 2, VZ.y + hh + 30, f.w, f.h);
        }
        K.fit(big, { min: 120, max: 300, maxW: VZ.w, maxH: 300 });
      },
      schedule() {
        const t0 = blk.start;
        const t1 = blk.end;
        anim(toast, [{ opacity: 0, scale: 2.4, filter: "blur(10px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], t0 + 0.04, 0.28, { ease: "out" });
        anim(fl, [{ opacity: 0.9 }, { opacity: 0 }], t0 + 0.05, 0.45, { fill: "both" });
        shake(K.$(".tv-app"), t0 + 0.12, 18, 0.4);
        cue(t0 + 0.04, "boom", 1);
        H.react(t0 + 0.5, "wow");
        hs.forEach((sp, i) => {
          const tk = L[0].tokens[i];
          anim(sp, [{ opacity: 0, filter: "blur(12px)", translate: "0 60px" }, { opacity: 1, filter: "blur(0px)", translate: "0 0" }], tk.s - 0.05, 0.22, { ease: "out" });
          if (i % 2 === 0) cue(tk.s - 0.03, "tick", 0.5);
        });
        if (hero) {
          anim(hero.el, [{ opacity: 0, scale: 1.3, rotate: "4deg" }, { opacity: 1, scale: 1, rotate: "-1.5deg" }], L[0].start + 0.1, 0.4, { ease: "out" });
          K.kenBurns(hero.im, t0, (L[1] ? L[1].start : t1) - t0 + 1);
        }
        const out1 = L[1] ? L[1].start - 0.2 : L[0].end + 0.4;
        hideAt(head, out1, 0.22, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "-300px 0" }]);
        if (hero) hideAt(hero.el, out1, 0.22, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "300px 0" }]);
        hide0(bigW, stamp, crash);
        if (L[1]) {
          const t2 = L[1].start;
          showAt(crash, t2 - 0.15, [{ opacity: 0 }, { opacity: 1 }], 0.2);
          cc.draw(t2 - 0.15, 0.9, { cross: false });
          showAt(bigW, t2 - 0.1, [{ opacity: 0, scale: 2.4, filter: "blur(18px)" }, { opacity: 1, scale: 1, filter: "blur(0px)" }], 0.3, { ease: "out" });
          scramble(big, FACT.big, t2 - 0.1, 1.0);
          loop(big, [{ textShadow: "6px 0 rgba(0,229,255,0.7), -6px 0 rgba(255,45,85,0.7)" }, { textShadow: "0 0 rgba(0,0,0,0)", offset: 0.15 }, { textShadow: "0 0 rgba(0,0,0,0)" }], t2 - 0.1, 0.8, { ease: "linear" });
          anim(bigS, [{ opacity: 0 }, { opacity: 1 }], t2 + 0.3, 0.3);
          anim(fl, [{ opacity: 0.7 }, { opacity: 0 }], t2 - 0.1, 0.35, { fill: "forwards" });
          shake(K.$(".tv-app"), t2 + 0.1, 22, 0.45);
          cue(t2 - 0.1, "boom", 1);
          H.react(t2 + 0.4, UP ? "yay" : "oops");
        }
        if (L[2]) {
          const t3 = L[2].start;
          showAt(stamp, t3 + 0.1, [{ opacity: 0, scale: 3, rotate: "-20deg" }, { opacity: 1, scale: 1, rotate: "-6deg" }], 0.3, { ease: "out" });
          cue(t3 + 0.1, "boom", 0.8);
          H.react(t3 + 0.3, "hmm");
        }
        anim(el, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.2 }], t1 - 0.3, 0.3, { ease: "in", fill: "forwards" });
        set(el, { visibility: "hidden" }, t1 + 0.05);
        cue(t1 - 0.3, "whoosh", 1);
      },
    };
  }
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
