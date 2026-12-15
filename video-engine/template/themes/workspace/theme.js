/* Workspace template: app-style brief with a collapsible sidebar and a topic ticker. */
(async function () {
  const { anim, set, loop, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, LINES, total, IMG, h, esc, icon, mono, soft, tr, tokens, streamWords, image, kenBurns } = K;

  const stage = K.$("#stage");
  const bg = h("div", "", stage);
  bg.id = "bg";
  const glow = h("div", "", stage);
  glow.id = "glow";
  const camEl = h("div", "cam", stage);

  /* ---------- start dial ---------- */
  const dial = h("div", "", camEl);
  dial.id = "dial";
  const R = 262;
  let ticks = "";
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2 - Math.PI / 2;
    const major = i % 10 === 0;
    const r1 = R + 26;
    const r2 = R + (major ? 46 : 36);
    ticks += `<line class="tk" x1="${380 + Math.cos(a) * r1}" y1="${380 + Math.sin(a) * r1}" x2="${380 + Math.cos(a) * r2}" y2="${380 + Math.sin(a) * r2}" stroke="${major ? "#b9b5af" : "#d3cfca"}" stroke-width="${major ? 2 : 1.4}" stroke-linecap="round"/>`;
  }
  const circ = 2 * Math.PI * R;
  dial.innerHTML = `<svg viewBox="0 0 760 760"><g class="rot" style="transform-origin:380px 380px">${ticks}</g>
    <circle class="base" cx="380" cy="380" r="${R}" fill="none" stroke="#d8d5d1" stroke-width="1.5" stroke-dasharray="${circ}" stroke-dashoffset="${circ}" transform="rotate(-90 380 380)"/>
    <circle class="arc" cx="380" cy="380" r="${R}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${circ}" transform="rotate(-90 380 380)"/>
    <g class="orb" style="transform-origin:380px 380px"><circle cx="380" cy="${380 - R}" r="5" fill="var(--accent)"/><circle cx="380" cy="${380 + R}" r="3.5" fill="var(--accent)" opacity=".5"/></g></svg>`;
  const welcome = h("div", "", camEl);
  welcome.id = "welcome";
  const wChars = K.letters(welcome, tr("Welcome to {x}").replace("{x}", B.channel));
  const welcomeSub = h("div", "", camEl, esc(B.date));
  welcomeSub.id = "welcome-sub";

  /* ---------- app shell ---------- */
  const app = h("div", "", camEl);
  app.id = "app";
  const topbar = h("div", "", app);
  topbar.id = "topbar";
  topbar.innerHTML = `<div class="logo">${esc(K.initials(B.channel))}</div><div class="brandname">${esc(B.channel)}</div>`;
  const tickWrap = h("div", "tickwrap", topbar);
  const tickTrack = h("div", "ticktrack", tickWrap);
  K.tickerItems(tickTrack);
  h("div", "tb-right", topbar, `<span>${esc(B.dateShort)}</span><span class="live"><i></i>${tr("LIVE")}</span>`);

  const rail = h("div", "", app);
  rail.id = "rail";
  const railFull = h("div", "rail-full", rail);
  const toggle = h("div", "rail-toggle", railFull, icon("side"));
  const slot = h("div", "", railFull);
  slot.style.cssText = "position:absolute;left:85px;top:26px;width:150px;height:150px";
  h("div", "hostname", railFull, esc(B.host));
  h("div", "hostrole", railFull, `<i></i>${tr("Your daily brief")}`);
  const bubble = h("div", "bubble", railFull);
  const railMini = h("div", "rail-mini", rail);
  const miniSlot = h("div", "", railMini);
  miniSlot.style.cssText = "position:absolute;left:6px;top:14px;width:72px;height:72px";
  const miniNav = h("div", "mini-nav", railMini);
  const navs = B.sections.map((s) => {
    const m = h("div", "mn", miniNav);
    m.style.setProperty("--c", s.color);
    const bgs = h("div", "bgs", m);
    m.insertAdjacentHTML("beforeend", icon(K.KIND_ICON[s.kind]));
    const C = 2 * Math.PI * 22;
    m.insertAdjacentHTML("beforeend", `<svg class="ring" viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C}" transform="rotate(-90 24 24)"/></svg>`);
    const ok = h("div", "ok", m, icon("check"));
    ok.style.background = s.color;
    return { m, bgs, ring: m.querySelector(".ring circle"), C, ok, ico: m.querySelector("svg.ico") };
  });

  const tray = h("div", "", app);
  tray.id = "tray";
  const thead = h("div", "trayhead", tray, `<div class="home">${icon("home")}</div>`);
  const crumbs = h("div", "crumbs", thead);
  const crumb = (a, b) => h("div", "", crumbs, `<span class="crumb">${esc(a)}</span>&nbsp;&nbsp;<span class="crumbsub">${esc(b)}</span>`);
  const crHome = crumb(tr("Home"), tr("Pick a topic and the brief builds itself from today's coverage."));
  const crPrep = crumb(tr("Brief"), `${tr("Building")} · ${B.topic}`);
  const crBoard = crumb(tr("Brief"), `${B.topic} · ${B.dateShort}`);
  const crRecap = crumb(tr("Brief"), tr("Recap"));

  // home
  const vHome = h("div", "view", tray);
  const greet = h("div", "greet", vHome);
  const greetWords = streamWords(greet, tr("Today's brief"));
  const greetSub = h("div", "greet-sub", vHome, esc(tr("What's moving {x} right now?").replace("{x}", B.topic)));
  const composer = h("div", "composer", vHome);
  const compRing = h("div", "ring", composer);
  const ph = h("div", "ph", composer, esc(tr("Type a company, a market or a theme…")));
  const typed = h("div", "typed", composer);
  const typedText = h("span", "", typed);
  const caret = h("span", "caret", typed);
  const chips = h("div", "chips", composer);
  const attach = IMG.topic ? image("topic", chips, "attach", { credit: false }) : null;
  [
    [tr("News"), "#265adf"],
    [tr("Trends"), "#008687"],
    [tr("Market"), "#c68206"],
  ].forEach(([t, c]) => h("span", "chip", chips, `<i style="background:${c}"></i>${t}`));
  const goBtn = h("div", "go", composer, `${tr("Build brief")} <span class="k">↵</span>`);
  const suggest = h("div", "suggest", vHome, esc(tr("People also search")));
  B.suggestions.forEach((s) => h("span", "chip", suggest, esc(s)));
  const homeImg = IMG.topic ? image("topic", vHome, "homeimg") : null;

  // prep
  const vPrep = h("div", "view", tray);
  const pTitle = h("div", "p-title", vPrep, esc(tr("Building your brief")));
  const pSub = h("div", "p-sub", vPrep, `${esc(B.topic)} · ${esc(B.date)}`);
  const stepsEl = h("div", "steps", vPrep);
  const hasMarket = B.sections.some((s) => s.kind === "market");
  const STEPS = [
    { b: tr("Reading headlines"), s: `${B.stats.outlets} ${tr("outlets, last 72 hours")}`, n: B.stats.headlines, shape: "news" },
    { b: tr("Grouping stories"), s: tr("Same story, different outlets"), n: B.sections.length, shape: "eye" },
    { b: tr("Checking searches"), s: tr("What people are typing"), n: Math.max(B.searches.length, 1), shape: "search" },
    ...(hasMarket ? [{ b: tr("Pulling market data"), s: tr("Price, range and index moves"), n: 3, shape: "chart" }] : []),
    { b: tr("Writing the brief"), s: `${B.sections.length} ${tr("sections")}`, n: B.sections.length, shape: "bolt" },
  ];
  const steps = STEPS.map((st) => {
    const el = h("div", "step", stepsEl);
    const sbg = h("div", "sbg", el);
    const stI = h("div", "st", el);
    stI.innerHTML = `<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="14" fill="none" stroke="#e5e2de" stroke-width="2.5"/></svg>
      <svg class="spin" viewBox="0 0 34 34" style="transform-origin:17px 17px"><circle cx="17" cy="17" r="14" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="22 88"/></svg>
      <svg class="done" viewBox="0 0 34 34" style="transform-origin:17px 17px"><circle cx="17" cy="17" r="15.5" fill="#1f9d57"/><path d="M10.5 17.5l4.3 4.3 8.7-9" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="20" stroke-dashoffset="20"/></svg>`;
    h("div", "tx2", el, `<b>${esc(st.b)}</b><span>${esc(st.s)}</span>`);
    const ct = h("div", "ct", el, "–");
    return { ...st, el, sbg, spin: stI.querySelector(".spin"), done: stI.querySelector(".done"), donePath: stI.querySelector(".done path"), ct };
  });
  const pdial = h("div", "pdial", vPrep);
  const PR = 180;
  const pcirc = 2 * Math.PI * PR;
  let pt = "";
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2 - Math.PI / 2;
    pt += `<line class="pt" x1="${220 + Math.cos(a) * 196}" y1="${220 + Math.sin(a) * 196}" x2="${220 + Math.cos(a) * (i % 9 === 0 ? 212 : 205)}" y2="${220 + Math.sin(a) * (i % 9 === 0 ? 212 : 205)}" stroke="#d3cfca" stroke-width="1.6" stroke-linecap="round"/>`;
  }
  pdial.innerHTML = `<svg viewBox="0 0 440 440">${pt}<circle cx="220" cy="220" r="${PR}" fill="#fefdfc" stroke="#e5e2de" stroke-width="10"/>
    <circle class="parc" cx="220" cy="220" r="${PR}" fill="none" stroke="var(--accent)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${pcirc}" stroke-dashoffset="${pcirc}" transform="rotate(-90 220 220)"/></svg>
    <div class="pct"><span class="pv">0</span><small>%</small></div><div class="lab">${esc(tr("Preparing"))}</div>`;
  const parc = K.$(".parc", pdial);
  const pv = K.$(".pv", pdial);
  const plab = K.$(".lab", pdial);
  const ptks = K.$$(".pt", pdial);
  const feed = h("div", "feed", vPrep);
  h("div", "h6", feed, esc(tr("Incoming")));
  const fItems = B.prepFeed.slice(0, 12).map((f) => {
    const it = h("div", "fitem", feed);
    mono(f.source, it);
    K.clampLines(h("b", "", it, esc(f.title)), 2);
    h("span", "", it, `${esc(f.source)} · ${esc(f.ago)}`);
    return it;
  });
  const srcRow = h("div", "srcrow", vPrep);
  const srcH = h("div", "h6", srcRow, esc(tr("Sources in this brief")));
  const srcChips = h("div", "srcchips", srcRow);
  const sChips = B.sources.slice(0, 9).map((s) => {
    const c = h("span", "chip", srcChips);
    mono(s, c);
    c.appendChild(document.createTextNode(s));
    return c;
  });

  // board
  const vBoard = h("div", "view", tray);
  const bKick = h("div", "b-kicker", vBoard, `${esc(tr("Daily brief"))} · ${esc(B.dateShort)}`);
  const bTitle = h("div", "b-title", vBoard);
  const bTitleW = streamWords(bTitle, `${B.topic}, ${tr("today")}`);
  const bStatus = h("div", "b-status", vBoard);
  const avs = h("div", "avs", bStatus);
  B.sources.slice(0, 6).forEach((s) => mono(s, avs, "mono round"));
  h("div", "pill2", bStatus, `<i></i>${esc(tr("Ready"))} · ${B.sections.length} ${esc(tr("sections"))}`);
  const grid = h("div", "grid", vBoard);
  const n = B.sections.length;
  const GW = 1732;
  const GH = 700;
  const gap = 20;
  const rects = [];
  const rh = (GH - gap) / 2;
  if (n === 5) {
    const w3 = (GW - 2 * gap) / 3;
    rects.push([0, 0, 2 * w3 + gap, rh, true], [2 * w3 + 2 * gap, 0, w3, rh]);
    for (let i = 0; i < 3; i++) rects.push([i * (w3 + gap), rh + gap, w3, rh]);
  } else {
    const w2 = (GW - gap) / 2;
    for (let i = 0; i < n; i++) rects.push([(i % 2) * (w2 + gap), Math.floor(i / 2) * (rh + gap), w2, rh, i === 0]);
  }
  const cards = B.sections.map((s, i) => {
    const [x, y, w, hh, wide] = rects[i];
    const c = h("div", "card" + (wide ? " wide" : ""), grid);
    c.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${hh}px;--c:${s.color}`;
    const slotName = s.kind === "story" ? "story" : s.kind === "trends" ? "trends" : null;
    const cimg = wide && slotName && IMG[slotName] ? image(slotName, c, "cimg", { credit: false }) : null;
    const hl = h("div", "hl", c);
    const tag = h("div", "tag", c, `<i></i><b>${String(i + 1).padStart(2, "0")}</b>${esc(s.label)}`);
    const live = h("div", "state live2", c, esc(tr("Live")));
    const done = h("div", "state done", c, `${icon("check")}${esc(tr("Covered"))}`);
    const tw = wide && cimg ? w * 0.54 : w - 56;
    const sk = [0, 1, 2].map((k) => {
      const e = h("div", "skel", c);
      e.style.cssText += `;top:${76 + k * 30}px;width:${[tw - 30, tw - 90, tw * 0.55][k]}px`;
      return e;
    });
    const ttl = h("div", "ttl", c);
    if (!(wide && cimg)) ttl.style.right = "28px";
    const ttlW = streamWords(ttl, s.summary);
    const foot = h("div", "foot", c, esc(s.meta));
    const mini = h("div", "mini", c);
    if (wide && cimg) mini.style.right = "46%";
    buildMini(s, mini, (wide && cimg ? w * 0.54 : w) - 56);
    return { s, c, cimg, hl, tag, live, done, sk, ttl, ttlW, foot, mini };
  });
  function buildMini(s, el, w) {
    const v = s.visual;
    if (s.kind === "story") {
      const row = h("div", "", el);
      row.style.cssText = "position:absolute;left:0;bottom:0;display:flex;align-items:center;gap:14px";
      const av = h("div", "avs", row);
      av.style.marginLeft = "8px";
      [v.lead.source, ...v.related.map((r) => r.source)].slice(0, 5).forEach((src) => mono(src, av, "mono round"));
      h("div", "", row, `<span style="font:600 16px var(--f-text);color:var(--ink-2)">${v.outlets} ${esc(tr("outlets"))}</span>`);
    } else if (s.kind === "trends") {
      const max = Math.max(1, ...v.themes.map((t) => t.count));
      v.themes.slice(0, 3).forEach((t, k) => {
        const r = h("div", "", el);
        r.style.cssText = `position:absolute;left:0;right:0;top:${k * 30}px;height:22px;display:flex;align-items:center;gap:10px;font:600 14px var(--f-text);color:var(--ink-2)`;
        h("span", "", r, esc(t.term)).style.cssText = "width:130px;white-space:nowrap;overflow:hidden";
        const trk = h("div", "", r);
        trk.style.cssText = "flex:1;height:8px;border-radius:4px;background:#efedea;position:relative;overflow:hidden";
        const f = h("i", "mf", trk);
        f.style.cssText = `position:absolute;left:0;top:0;bottom:0;width:${(t.count / max) * 100}%;background:${s.color};border-radius:4px;transform-origin:0 50%`;
      });
    } else if (s.kind === "market") {
      const pts = v.series;
      const H = 70;
      const mn = Math.min(...pts, v.prevClose);
      const mx = Math.max(...pts, v.prevClose);
      const d = pts.map((p, k) => `${k ? "L" : "M"}${((k / (pts.length - 1)) * w).toFixed(1)},${(H - ((p - mn) / (mx - mn || 1)) * H).toFixed(1)}`).join("");
      el.innerHTML = `<svg width="${w}" height="${H + 4}" viewBox="0 -2 ${w} ${H + 4}" style="position:absolute;left:0;top:0;overflow:visible"><path class="mline" d="${d}" fill="none" stroke="${v.changePct >= 0 ? "#1f9d57" : "#d02b31"}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
      const pill = h("div", `pill ${v.changePct >= 0 ? "up" : "down"}`, el, `${icon(v.changePct >= 0 ? "up" : "down")}${K.fmtPct(v.changePct)}`);
      pill.style.cssText += ";position:absolute;right:0;top:-60px";
    } else if (s.kind === "drivers" || s.kind === "watch") {
      const list = s.kind === "drivers" ? v.drivers.map((d) => ({ dot: d.tone, label: `<b style="font-weight:650">${esc(d.category)}</b> · ${esc(d.title)}` })) : v.items.map((it) => ({ box: true, label: esc(it.title) }));
      list.forEach((it, k) => {
        const r = h("div", "", el);
        r.style.cssText = `position:absolute;left:0;right:0;top:${k * 30}px;display:flex;gap:10px;align-items:center;font:500 14px var(--f-text);color:var(--ink-2);white-space:nowrap;overflow:hidden`;
        const dot = h("i", "", r);
        dot.style.cssText = it.box
          ? `width:16px;height:16px;border-radius:5px;flex:none;border:1.8px solid ${s.color}`
          : `width:9px;height:9px;border-radius:50%;flex:none;background:${it.dot === "pressure" ? "#d02b31" : it.dot === "support" ? "#1f9d57" : "#a19e99"}`;
        h("span", "", r, it.label).style.cssText = "overflow:hidden;text-overflow:ellipsis";
      });
    }
  }

  // detail overlays
  const details = B.sections.map((s, i) => {
    const d = h("div", "detail", tray);
    d.style.setProperty("--c", s.color);
    d.style.setProperty("--cs", soft(s.color, 0.1));
    d.style.setProperty("--cw", soft(s.color, 0.07));
    d.style.setProperty("--mark", soft(s.color, 0.2));
    const wash = h("div", "wash", d);
    const progEl = h("div", "d-prog", d);
    const progFill = h("i", "", progEl);
    const crumbEl = h("div", "d-crumb", d, `${icon("home")}<span>${esc(tr("Brief"))}</span><span>›</span><b>${esc(s.label)}</b>`);
    const count = h("div", "d-count", d, `${String(i + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`);
    const close = h("div", "d-close", d, icon("x"));
    const label = h("div", "d-label", d, `${icon(K.KIND_ICON[s.kind])}${esc(s.label)}`);
    const hostTag = h("div", "d-host", d, `<b>${esc(B.host)}</b><span>${String(i + 1).padStart(2, "0")} · ${esc(s.label)}</span>`);
    const tx = K.sectionText(d, s);
    const vis = h("div", "d-vis", d);
    let trendImg = null;
    if (s.kind === "trends" && IMG.trends) trendImg = image("trends", vis, "trend-img");
    const items = K.buildVisual(s, vis);
    return { s, d, wash, progFill, crumbEl, count, close, label, hostTag, tx, vis, items, trendImg };
  });

  // recap
  const vRecap = h("div", "view", tray);
  const rKick = h("div", "r-kicker", vRecap, esc(tr("Before you go")));
  const rTitle = h("div", "r-title", vRecap);
  const rTitleW = streamWords(rTitle, `${B.takeaways.length} ${tr("things to remember")}`);
  const tkRows = B.takeaways.map((l, k) => {
    const r = h("div", "tkrow", vRecap);
    r.style.top = `${270 + k * 192}px`;
    r.style.setProperty("--mark", soft(K.ACCENT, 0.18));
    h("div", "n", r, String(k + 1));
    const tx = h("div", "tx", r);
    const line = LINES[l.id];
    const spans = tokens(tx, line);
    const mk = h("div", "mark", tx);
    return { r, tx, spans, mk, line };
  });
  const collage = h("div", "collage", vRecap);
  const cImgs = [
    ["story", "left:0;top:0;width:440px;height:300px;rotate:-3deg"],
    ["topic", "left:80px;top:250px;width:440px;height:290px;rotate:2.5deg"],
    ["driver-0", "left:20px;top:500px;width:400px;height:220px;rotate:-1.5deg"],
  ]
    .filter(([s]) => IMG[s])
    .map(([s, css]) => {
      const im = image(s, collage, "", { credit: false });
      im.el.style.cssText += ";" + css;
      return im;
    });

  // dock
  const dock = h("div", "", app);
  dock.id = "dock";
  const dockItems = [["home", "#59544f"], ...B.sections.map((s) => [K.KIND_ICON[s.kind], s.color])].map(([ic, col]) => {
    const e = h("div", "dk", dock, icon(ic));
    e.style.background = `linear-gradient(160deg, ${soft(col, 0.75)}, ${col})`;
    return { e, dot: h("div", "dot", e) };
  });

  // host, captions, outro, cursor
  const host = K.mascot(camEl, { size: 150 });
  const hostBubble = h("div", "", camEl);
  hostBubble.id = "host-bubble";
  const sub = h("div", "", camEl);
  sub.id = "sub";
  const subBtn = h("div", "btn", sub, `${icon("bell")}${esc(tr("Subscribe"))}`);
  const subOn = h("div", "btn on", sub, `${icon("check")}${esc(tr("Subscribed"))}`);
  const endline = h("div", "", camEl, `${esc(tr("New brief every weekday"))} · ${esc(B.channel)}`);
  endline.id = "endline";
  const cur = K.cursor(camEl);
  const fade = h("div", "", stage);
  fade.id = "fade";
  K.coldOpen(stage);

  /* ================= measure ================= */
  await K.ready();
  K.setRoot(camEl);
  // early phases use the wide sidebar
  tray.style.left = "332px";
  tray.style.width = "1576px";
  const composerRect = K.rectOf(composer);
  const slotRect = K.rectOf(slot);
  const toggleRect = K.rectOf(toggle);
  tray.style.left = "";
  tray.style.width = "";
  const miniRect = K.rectOf(miniSlot);
  details.forEach((dt) => {
    K.fitSection(dt.tx, { titleMin: 38, titleMax: 62, titleMaxH: 210, bodyMin: 21, bodyMax: 34, bottom: 770 });
    for (const key of ["volume", "income", "range", "why"]) {
      if (dt.vis.scrollHeight <= 800) break;
      const it = dt.items[key];
      if (it) (it.el.remove(), delete dt.items[key]);
    }
    if (dt.vis.scrollHeight > 800 && dt.trendImg) (dt.trendImg.el.remove(), (dt.trendImg = null));
    K.measureText(dt.tx);
    dt.rect = K.rectOf(dt.d);
    dt.closeRect = K.rectOf(dt.close);
    dt.labelRect = K.rectOf(dt.label);
    Object.values(dt.items).forEach((it) => (it.rect = K.rectOf(it.el)));
  });
  tkRows.forEach((r) => (r.boxes = K.wordBoxes(r.spans)));
  cards.forEach((c) => (c.rect = K.rectOf(c.c)));
  const navRects = navs.map((nv) => K.rectOf(nv.m));
  const subRect = K.rectOf(sub);
  const rTitleRect = K.rectOf(rTitle);

  /* ================= schedule ================= */
  const cam = K.camera(camEl);
  const boot = T("boot");
  const b0 = boot.start;
  set(fade, { opacity: 0 }, 0);
  anim(bg, [{ translate: "0 0" }, { translate: "-22px -22px" }], 0, total, { ease: "linear" });
  loop(glow, [{ translate: "0 0", scale: 1 }, { translate: "80px 40px", scale: 1.08 }, { translate: "0 0", scale: 1 }], 0, 14);
  anim(K.$(".base", dial), [{ strokeDashoffset: circ }, { strokeDashoffset: 0 }], b0 + 0.1, 1.4, { ease: "inOut" });
  anim(K.$(".arc", dial), [{ strokeDashoffset: circ }, { strokeDashoffset: circ * 0.02 }], b0 + 0.3, boot.end - b0 + 0.6, { ease: "inOut" });
  anim(K.$$(".tk", dial), [{ opacity: 0 }, { opacity: 1 }], b0 + 0.1, 0.25, { stagger: 0.01 });
  loop(K.$(".rot", dial), [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 90, { ease: "linear" });
  loop(K.$(".orb", dial), [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 9, { ease: "linear" });
  anim(wChars, [{ opacity: 0, filter: "blur(10px)", translate: "0 18px" }, { opacity: 1, filter: "blur(0px)", translate: "0 0" }], b0 + 0.3, 0.6, { stagger: 0.025 });
  anim(wChars, [{ color: "#c9c5c0" }, { color: "#1b1916" }], b0 + 1.0, 0.5, { stagger: 0.015 });
  anim(welcomeSub, [{ opacity: 0, translate: "0 10px" }, { opacity: 1, translate: "0 0" }], b0 + 1.1, 0.5);
  set(app, { opacity: 0 }, 0);
  set(sub, { opacity: 0 }, 0);
  set(endline, { opacity: 0 }, 0);

  /* ---------- intro: owl forms exactly in the ring centre ---------- */
  const intro = T("intro");
  anim([welcome, welcomeSub], [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -40px" }], intro.start, 0.5, { ease: "in", fill: "forwards" });
  host.place(0, 0.001, 960, 520, 1.55);
  host.assemble(intro.start + 0.15);
  K.captions(hostBubble, intro, intro.end - 0.1);
  host.hop(intro.lines[0].start);
  if (intro.lines[1]) host.morph(intro.lines[1].tokens[Math.floor(intro.lines[1].tokens.length * 0.35)].s, "news").morph(intro.lines[1].tokens[Math.floor(intro.lines[1].tokens.length * 0.55)].s, "search").morph(intro.lines[1].tokens[Math.floor(intro.lines[1].tokens.length * 0.75)].s, "chart");
  if (intro.lines[2]) host.morph(intro.lines[2].start - 0.2, "owl").hop(intro.lines[2].start + 0.5);

  /* ---------- workspace: shell opens, host moves to the sidebar, types the topic ---------- */
  const ws = T("workspace");
  const s0 = ws.start;
  anim(dial, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.7 }], s0, 1.0, { ease: "in", fill: "forwards" });
  set(app, { opacity: 1 }, s0 + 0.2);
  anim(tray, [{ left: "332px", width: "1576px" }, { left: "332px", width: "1576px" }], 0, 0.01, { fill: "both" });
  anim(railMini, [{ opacity: 0 }, { opacity: 0 }], 0, 0.01, { fill: "both" });
  anim(topbar, [{ opacity: 0, translate: "0 -20px" }, { opacity: 1, translate: "0 0" }], s0 + 0.3, 0.6);
  K.marquee(tickTrack, 55);
  anim(tray, [{ opacity: 0, translate: "0 60px", scale: 0.97 }, { opacity: 1, translate: "0 0", scale: 1 }], s0 + 0.35, 0.9);
  anim([...railFull.children].filter((c) => c !== bubble), [{ opacity: 0, translate: "-24px 0" }, { opacity: 1, translate: "0 0" }], s0 + 0.6, 0.6, { stagger: 0.06 });
  anim(dock, [{ opacity: 0, translate: "0 90px" }, { opacity: 1, translate: "0 0" }], s0 + 1.0, 0.8, { ease: "spring" });
  host.place(s0 + 0.25, 1.15, slotRect.cx, slotRect.cy, 1);
  cue(s0 + 0.3, "whoosh");
  anim(bubble, [{ opacity: 0, translate: "0 16px" }, { opacity: 1, translate: "0 0" }], s0 + 1.3, 0.5);
  [crPrep, crBoard, crRecap].forEach((c) => set(c, { opacity: 0 }, 0));
  [vPrep, vBoard, vRecap, ...details.map((d) => d.d)].forEach((v) => set(v, { opacity: 0, visibility: "hidden" }, 0));
  anim(greetWords, [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "0 0" }], s0 + 1.0, 0.6, { stagger: 0.08 });
  anim(greetSub, [{ opacity: 0 }, { opacity: 1 }], s0 + 1.3, 0.6);
  anim(composer, [{ opacity: 0, translate: "0 30px", scale: 0.97 }, { opacity: 1, translate: "0 0", scale: 1 }], s0 + 1.2, 0.8, { ease: "spring" });
  anim(suggest, [{ opacity: 0 }, { opacity: 1 }], s0 + 1.6, 0.6);
  if (homeImg) {
    anim(homeImg.el, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], s0 + 1.7, 0.8);
    kenBurns(homeImg, s0 + 1.5, ws.end - s0 + 2, { from: 1.2, to: 1.05 });
  }
  const typing = ws.typing;
  const tStart = typing[0];
  const tEnd = typing[typing.length - 1];
  cam.to(tStart - 0.7, 0.9, 1.32, composerRect.cx, composerRect.cy + 30);
  // focus: everything that the zoom would cut in half fades away
  const zoomHide = [greet, greetSub, suggest, ...(homeImg ? [homeImg.el] : [])];
  anim(zoomHide, [{ opacity: 1 }, { opacity: 0 }], tStart - 0.7, 0.5, { fill: "forwards" });
  anim(zoomHide, [{ opacity: 0 }, { opacity: 1 }], tEnd + 0.7, 0.5, { fill: "forwards" });
  anim(compRing, [{ opacity: 0 }, { opacity: 1 }], tStart - 0.4, 0.3);
  set(ph, { opacity: 0 }, tStart);
  typing.forEach((tt) => cue(tt, "key", 0.8));
  hook((t) => {
    let k = 0;
    while (k < typing.length && typing[k] <= t) k++;
    typedText.textContent = B.prompt.slice(0, k);
    caret.style.opacity = t < tStart - 0.4 ? 0 : t <= tEnd + 0.5 || Math.floor(t * 2.2) % 2 === 0 ? 1 : 0;
  });
  host.morph(tStart - 0.3, "search");
  if (attach) anim(attach.el, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], tEnd + 0.1, 0.4, { ease: "spring" });
  const press = tEnd + 0.45;
  anim(goBtn, [{ scale: 1 }, { scale: 0.93 }, { scale: 1 }], press - 0.05, 0.3, { ease: "inOut" });
  cue(press, "enter");
  cam.to(press + 0.25, 0.9, 1, 960, 540);
  K.captions(bubble, ws, T("prep").start + 0.2);

  /* ---------- prep: the host changes shape with each step ---------- */
  const pr = T("prep");
  const p0 = pr.start;
  const p1 = pr.end;
  anim(vHome, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -40px" }], p0, 0.5, { ease: "in", fill: "forwards" });
  set(vHome, { visibility: "hidden" }, p0 + 0.5);
  set(vPrep, { visibility: "visible" }, p0 + 0.1);
  anim(vPrep, [{ opacity: 0 }, { opacity: 1 }], p0 + 0.2, 0.4);
  anim(crHome, [{ opacity: 1 }, { opacity: 0 }], p0, 0.3, { fill: "forwards" });
  anim(crPrep, [{ opacity: 0, translate: "0 8px" }, { opacity: 1, translate: "0 0" }], p0 + 0.2, 0.4);
  anim([pTitle, pSub], [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], p0 + 0.3, 0.6, { stagger: 0.1 });
  const work0 = p0 + 0.7;
  const work1 = p1 - 1.3;
  const per = (work1 - work0) / steps.length;
  anim(steps.map((s) => s.el), [{ opacity: 0, translate: "-30px 0" }, { opacity: 1, translate: "0 0" }], p0 + 0.4, 0.5, { stagger: 0.08 });
  steps.forEach((st, i) => {
    const a = work0 + i * per;
    const b = a + per;
    set(st.spin, { opacity: 0 }, 0);
    set(st.done, { opacity: 0 }, 0);
    anim(st.sbg, [{ opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1 }], a, 0.35);
    set(st.spin, { opacity: 1 }, a);
    loop(st.spin, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 0.8, { ease: "linear" });
    set(st.spin, { visibility: "hidden" }, b);
    anim(st.done, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], b, 0.35, { ease: "spring" });
    anim(st.donePath, [{ strokeDashoffset: 20 }, { strokeDashoffset: 0 }], b + 0.1, 0.3);
    anim(st.sbg, [{ opacity: 1 }, { opacity: 0 }], b + 0.4, 0.5);
    cue(b, "tick", 0.7);
    host.morph(a + 0.05, st.shape);
    hook((t) => (st.ct.textContent = t < a ? "–" : `${Math.round(easeOut(prog(t, a, b)) * st.n)}/${st.n}`));
  });
  host.morph(work1 + 0.35, "check").morph(p1 - 0.25, "owl");
  anim(parc, [{ strokeDashoffset: pcirc }, { strokeDashoffset: 0 }], work0, work1 - work0 + 0.4, { ease: "inOut" });
  anim(pdial, [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], p0 + 0.4, 0.7, { ease: "spring" });
  ptks.forEach((tk, i) => anim(tk, [{ stroke: "#d3cfca" }, { stroke: K.ACCENT }], work0 + (i / ptks.length) * (work1 - work0 + 0.4), 0.2));
  const LABS = steps.map((s) => s.b);
  hook((t) => {
    const q = easeInOut(prog(t, work0, work1 + 0.4));
    pv.textContent = Math.round(q * 100);
    plab.textContent = q >= 1 ? tr("Ready") : t < work0 ? tr("Preparing") : LABS[Math.min(LABS.length - 1, Math.floor(prog(t, work0, work1) * steps.length))];
  });
  cue(work1 + 0.45, "chime");
  anim(pdial, [{ scale: 1 }, { scale: 1.05 }, { scale: 1 }], work1 + 0.4, 0.5, { ease: "inOut" });
  const fStep = Math.min(0.85, (work1 - work0) / Math.max(1, fItems.length));
  fItems.forEach((it, i) => {
    const ai = work0 - 0.2 + i * fStep;
    anim(it, [{ opacity: 0, translate: "0 0", scale: 0.94 }, { opacity: 1, translate: "0 0", scale: 1 }], ai, 0.4, { ease: "spring" });
    for (let j = i + 1; j < fItems.length; j++) anim(it, [{ translate: `0 ${(j - i) * 104}px` }], work0 - 0.2 + j * fStep, 0.45);
    if (i % 3 === 0) cue(ai, "blip", 0.35);
  });
  anim(srcH, [{ opacity: 0 }, { opacity: 1 }], p0 + 1.0, 0.4);
  anim(sChips, [{ opacity: 0, translate: "0 16px", scale: 0.9 }, { opacity: 1, translate: "0 0", scale: 1 }], p0 + 1.2, 0.45, { stagger: Math.min(0.5, (work1 - p0 - 1.5) / sChips.length), ease: "spring" });
  K.captions(bubble, pr, T("board").start + 0.5);

  /* ---------- board: cursor collapses the sidebar, sections stream in ---------- */
  const bd = T("board");
  const bb = bd.start;
  cur.to(bb - 0.4, 0.01, 1500, 900).show(bb - 0.4);
  const tg = cur.press(bb - 0.35, toggleRect, 0.5, 0.5, 0.6);
  const col0 = tg + 0.05;
  anim(railFull, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "-60px 0" }], col0, 0.45, { ease: "in", fill: "forwards" });
  anim(railMini, [{ opacity: 0 }, { opacity: 1 }], col0 + 0.3, 0.4, { fill: "forwards" });
  anim(tray, [{ left: "332px", width: "1576px" }, { left: "96px", width: "1812px" }], col0, 0.7, { ease: "inOut", fill: "forwards" });
  anim(dock, [{ left: "1120px" }, { left: "1002px" }], col0, 0.7, { ease: "inOut" });
  host.place(col0, 0.7, miniRect.cx, miniRect.cy, 72 / 150);
  cue(col0, "whoosh", 0.6);
  anim(navs.map((n2) => n2.m), [{ opacity: 0, translate: "-20px 0" }, { opacity: 1, translate: "0 0" }], col0 + 0.4, 0.4, { stagger: 0.07 });
  anim(vPrep, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.97 }], bb, 0.5, { ease: "in", fill: "forwards" });
  set(vPrep, { visibility: "hidden" }, bb + 0.5);
  const v0 = col0 + 0.5;
  set(vBoard, { visibility: "visible" }, v0);
  anim(vBoard, [{ opacity: 0 }, { opacity: 1 }], v0, 0.3);
  anim(crPrep, [{ opacity: 1 }, { opacity: 0 }], v0, 0.3, { fill: "forwards" });
  anim(crBoard, [{ opacity: 0, translate: "0 8px" }, { opacity: 1, translate: "0 0" }], v0, 0.4);
  cam.to(bb, 0.8, 1, 960, 540);
  anim(bKick, [{ opacity: 0 }, { opacity: 1 }], v0 + 0.1, 0.4);
  anim(bTitleW, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], v0 + 0.15, 0.6, { stagger: 0.09 });
  anim(bStatus, [{ opacity: 0, translate: "20px 0" }, { opacity: 1, translate: "0 0" }], v0 + 0.4, 0.5);
  anim([...avs.children], [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], v0 + 0.5, 0.4, { stagger: 0.06, ease: "spring" });
  cards.forEach((c, i) => {
    const a = v0 + 0.2 + i * 0.14;
    anim(c.c, [{ opacity: 0, translate: "0 40px", scale: 0.96 }, { opacity: 1, translate: "0 0", scale: 1 }], a, 0.7);
    cue(a + 0.1, "pop", 0.4);
    loop(c.sk, [{ backgroundPosition: "100% 0" }, { backgroundPosition: "-100% 0" }], 0, 1.2, { ease: "linear" });
    anim(c.tag, [{ opacity: 0 }, { opacity: 1 }], a + 0.3, 0.3);
    set(c.done, { opacity: 0 }, 0);
    anim(c.live, [{ opacity: 0 }, { opacity: 1 }], a + 0.4, 0.3);
    if (c.cimg) {
      anim(c.cimg.el, [{ opacity: 0, clipPath: "inset(0 0 0 100%)" }, { opacity: 1, clipPath: "inset(0 0 0 0%)" }], a + 0.5, 0.8, { ease: "inOut" });
      kenBurns(c.cimg, a, total - a, { from: 1.15, to: 1.0 });
    }
    const ts = a + 0.7;
    anim(c.ttlW, [{ opacity: 0, filter: "blur(6px)" }, { opacity: 1, filter: "blur(0px)" }], ts, 0.3, { stagger: 0.05 });
    const te = ts + c.ttlW.length * 0.05;
    anim(c.sk, [{ opacity: 1 }, { opacity: 0 }], ts - 0.05, 0.3, { stagger: 0.08 });
    anim(c.foot, [{ opacity: 0 }, { opacity: 1 }], te, 0.4);
    anim(c.mini, [{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], te + 0.1, 0.5);
    const ml = c.mini.querySelector(".mline");
    if (ml) {
      const L = ml.getTotalLength();
      ml.style.strokeDasharray = L;
      anim(ml, [{ strokeDashoffset: L }, { strokeDashoffset: 0 }], te + 0.15, 1.2, { ease: "inOut" });
    }
    c.mini.querySelectorAll(".mf").forEach((f, k) => anim(f, [{ scale: "0 1" }, { scale: "1 1" }], te + 0.2 + k * 0.12, 0.7));
  });
  function dockActive(idx, t) {
    dockItems.forEach((d, k) => anim(d.dot, [{ opacity: k === idx ? 1 : 0 }], t, 0.2, { fill: "forwards" }));
    anim(dockItems[idx].e, [{ translate: "0 0" }, { translate: "0 -10px" }, { translate: "0 0" }], t, 0.45);
  }
  dockActive(0, v0);
  const L1 = bd.lines[0];
  (L1.marks || []).forEach((mk) => {
    const ci = B.sections.findIndex((s) => s.id === mk.key);
    if (ci < 0) return;
    const c = cards[ci];
    const t = (L1.tokens[mk.at] || L1.tokens[0]).s;
    cur.to(t - 0.55, 0.6, c.rect.x + c.rect.w * 0.62, c.rect.y + c.rect.h * 0.55);
    anim(c.hl, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], t - 0.05, 1.3, { ease: "inOut" });
    anim(c.c, [{ scale: 1 }, { scale: 1.025 }, { scale: 1 }], t - 0.05, 0.7, { ease: "inOut" });
    anim(navs[ci].bgs, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], t - 0.05, 1.2);
    dockActive(ci + 1, t);
  });
  host.morph(L1.start + 0.2, "eye").morph(bd.end - 0.6, "owl");

  /* ---------- sections ---------- */
  B.sections.forEach((s, i) => {
    const blk = T(`sec-${i}`);
    const S = blk.start;
    const Eend = blk.end;
    const dt = details[i];
    const c = cards[i];
    const nv = navs[i];
    anim(c.c, [{ translate: "0 0" }, { translate: "0 -6px" }], S + 0.55, 0.3);
    anim(c.hl, [{ opacity: 0 }, { opacity: 1 }], S + 0.55, 0.3);
    cur.to(S, 0.85, c.rect.x + c.rect.w * 0.5, c.rect.y + c.rect.h * 0.42).click(S + 1.0);
    dockActive(i + 1, S + 1.0);
    const ex0 = S + 1.1;
    const cr = c.rect;
    const dr = dt.rect;
    const ins = (r) => `inset(${r.y - dr.y}px ${dr.x + dr.w - (r.x + r.w)}px ${dr.y + dr.h - (r.y + r.h)}px ${r.x - dr.x}px round 22px)`;
    set(dt.d, { visibility: "visible" }, ex0);
    anim(dt.d, [{ opacity: 0, clipPath: ins(cr) }, { opacity: 1, clipPath: ins(cr), offset: 0.15 }, { opacity: 1, clipPath: "inset(0px 0px 0px 0px round 24px)" }], ex0, 0.85, { ease: "inOut" });
    cue(ex0, "whoosh", 0.8);
    anim(vBoard, [{ scale: 1, opacity: 1 }, { scale: 0.97, opacity: 0.5 }], ex0, 0.7, { ease: "inOut" });
    anim(dock, [{ translate: "0 0", opacity: 1 }, { translate: "0 120px", opacity: 0 }], ex0, 0.6, { ease: "in" });
    anim(c.c, [{ translate: "0 0" }], ex0 + 0.6, 0.01);
    anim(c.hl, [{ opacity: 0 }], ex0 + 0.6, 0.01);
    const ci0 = ex0 + 0.45;
    anim([dt.crumbEl, dt.count, dt.close], [{ opacity: 0, translate: "0 -10px" }, { opacity: 1, translate: "0 0" }], ci0, 0.4, { stagger: 0.06 });
    anim(dt.label, [{ opacity: 0, translate: "-16px 0" }, { opacity: 1, translate: "0 0" }], ci0 + 0.1, 0.45);
    anim(dt.wash, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], ci0, 1.4);
    anim(dt.tx.titleSpans, [{ opacity: 0, translate: "0 26px" }, { opacity: 1, translate: "0 0" }], ci0 + 0.15, 0.55, { stagger: 0.04 });
    dt.tx.paras.forEach((p, k) => anim(p.p, [{ opacity: 0, translate: "0 18px" }, { opacity: 1, translate: "0 0" }], ci0 + 0.45 + k * 0.1, 0.5));
    anim([...dt.vis.children], [{ opacity: 0, translate: "40px 0" }, { opacity: 1, translate: "0 0" }], ci0 + 0.35, 0.6, { stagger: 0.12 });
    if (dt.trendImg) kenBurns(dt.trendImg, ci0, Eend - ci0, { from: 1.2, to: 1.05 });
    anim(dt.progFill, [{ scale: "0 1" }, { scale: "1 1" }], dt.tx.tLine.start, Eend - 1.6 - dt.tx.tLine.start, { ease: "linear" });
    K.karaokeText(dt.tx, s.color);
    // host leaves the sidebar, perches next to the section label and becomes the section's icon
    // the host gets its own corner of the panel (bottom-left), clear of text and panels
    const perchX = dt.rect.x + 56 + 66;
    const perchY = dt.rect.y + dt.rect.h - 96;
    host.place(ci0, 0.8, perchX, perchY, 132 / 150, "springSoft");
    anim(dt.hostTag, [{ opacity: 0, translate: "-20px 0" }, { opacity: 1, translate: "0 0" }], ci0 + 0.6, 0.5);
    host.morph(dt.tx.tLine.start - 0.1, K.KIND_SHAPE[s.kind]);
    host.wiggle(dt.tx.paras[1] ? dt.tx.paras[1].line.start : dt.tx.tLine.end);
    host.morph(Eend - 1.55, "owl").place(Eend - 1.0, 0.7, miniRect.cx, miniRect.cy, 72 / 150);
    // sidebar progress
    anim(nv.bgs, [{ opacity: 0 }, { opacity: 1 }], S + 1.0, 0.3);
    anim(nv.ico, [{ color: "#6f6b66" }, { color: s.color }], S + 1.0, 0.3);
    anim(nv.ring, [{ strokeDashoffset: nv.C }, { strokeDashoffset: 0 }], dt.tx.tLine.start, Eend - 1.6 - dt.tx.tLine.start, { ease: "linear" });
    anim(nv.bgs, [{ opacity: 1 }, { opacity: 0 }], Eend - 0.4, 0.3, { fill: "forwards" });
    anim(nv.ok, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], Eend - 0.4, 0.35, { ease: "spring" });
    K.playCues(s, dt.tx, dt.items, cur, Eend - 1.7, { fallbackT: ci0 + 0.8 });
    const cl = Eend - 1.5;
    cur.to(cl, 0.55, dt.closeRect.cx - 2, dt.closeRect.cy - 4).click(cl + 0.62);
    const co = cl + 0.7;
    anim(dt.d, [{ clipPath: "inset(0px 0px 0px 0px round 24px)", opacity: 1 }, { clipPath: ins(cr), opacity: 1, offset: 0.85 }, { clipPath: ins(cr), opacity: 0 }], co, 0.75, { ease: "inOut", fill: "forwards" });
    set(dt.d, { visibility: "hidden" }, co + 0.76);
    anim(vBoard, [{ scale: 0.97, opacity: 0.5 }, { scale: 1, opacity: 1 }], co + 0.1, 0.6, { ease: "inOut" });
    anim(dock, [{ translate: "0 120px", opacity: 0 }, { translate: "0 0", opacity: 1 }], co + 0.3, 0.6, { ease: "spring" });
    anim(c.live, [{ opacity: 1 }, { opacity: 0 }], co + 0.6, 0.2, { fill: "forwards" });
    anim(c.done, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], co + 0.65, 0.4, { ease: "spring" });
    cue(co + 0.7, "tick", 0.6);
  });

  /* ---------- recap ---------- */
  const rc = T("recap");
  const rc0 = rc.start;
  anim(vBoard, [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -50px" }], rc0, 0.6, { ease: "in", fill: "forwards" });
  set(vBoard, { visibility: "hidden" }, rc0 + 0.6);
  set(vRecap, { visibility: "visible" }, rc0 + 0.3);
  anim(vRecap, [{ opacity: 0 }, { opacity: 1 }], rc0 + 0.3, 0.3);
  anim(crBoard, [{ opacity: 1 }, { opacity: 0 }], rc0, 0.3, { fill: "forwards" });
  anim(crRecap, [{ opacity: 0 }, { opacity: 1 }], rc0 + 0.3, 0.3);
  anim(rKick, [{ opacity: 0 }, { opacity: 1 }], rc0 + 0.4, 0.4);
  anim(rTitleW, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], rc0 + 0.5, 0.6, { stagger: 0.07 });
  cImgs.forEach((im, k) => {
    anim(im.el, [{ opacity: 0, translate: "120px 40px", scale: 0.8 }, { opacity: 1, translate: "0 0", scale: 1 }], rc0 + 0.6 + k * 0.25, 0.8, { ease: "springSoft" });
    kenBurns(im, rc0, rc.end - rc0 + 1, { from: 1.2, to: 1.02 });
  });
  tkRows.forEach((r, k) => {
    anim(r.r, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], rc0 + 0.8 + k * 0.15, 0.6);
    K.karaoke(r.spans, r.boxes, r.mk, r.line, { color: "var(--accent-ink)" });
    anim(r.r, [{ scale: 1 }, { scale: 1.015 }, { scale: 1 }], r.line.start - 0.1, 0.8, { ease: "inOut" });
    cur.to(r.line.start - 0.5, 0.7, 96 + 96 + 1020, 56 + 52 + 270 + k * 192 + 84);
  });
  dockActive(0, rc0 + 0.3);
  host.place(rc0 + 0.4, 0.9, rTitleRect.x + rTitleRect.w + 70, rTitleRect.cy, 90 / 150, "springSoft").morph(rc0 + 1.0, "check").morph(rc.end - 0.8, "owl");

  /* ---------- outro ---------- */
  const ou = T("outro");
  const o0 = ou.start;
  cam.to(o0, 1.0, 1, 960, 540);
  app.style.transformOrigin = "960px 540px";
  anim(app, [{ opacity: 1, scale: 1, filter: "blur(0px)" }, { opacity: 0, scale: 0.94, filter: "blur(6px)" }], o0 + 0.1, 0.9, { ease: "inOut", fill: "forwards" });
  host.place(o0 + 0.15, 1.2, 960, 520, 1.45);
  cue(o0 + 0.2, "whoosh", 0.8);
  anim(dial, [{ opacity: 0, scale: 1.5 }, { opacity: 1, scale: 1 }], o0 + 0.3, 1.1);
  cur.to(o0 + 0.2, 1.0, 1500, 900);
  K.captions(hostBubble, ou, null);
  const last = ou.lines[ou.lines.length - 1];
  const si = last.tokens.findIndex((t) => /subscri|सब्सक्राइब/i.test(t.w));
  const subT = si >= 0 ? last.tokens[si].e : last.end;
  anim(sub, [{ opacity: 0, scale: 0.6, translate: "0 30px" }, { opacity: 1, scale: 1, translate: "0 0" }], last.start - 0.2, 0.6, { ease: "spring" });
  cur.to(subT - 0.6, 0.7, subRect.cx + 40, subRect.cy + 6).click(subT + 0.15);
  anim(subBtn, [{ opacity: 1 }, { opacity: 0 }], subT + 0.2, 0.2, { fill: "forwards" });
  anim(subOn, [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], subT + 0.42, 0.35, { ease: "spring" });
  cue(subT + 0.25, "chime", 0.8);
  host.morph(subT + 0.2, "check").hop(subT + 0.3).morph(subT + 1.4, "owl");
  anim(endline, [{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }], subT + 0.7, 0.6);
  anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.9, 0.9, { ease: "linear", fill: "forwards" });

  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
