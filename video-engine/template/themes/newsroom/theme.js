/* Newsroom template: station ident, monitor wall, rundown + preview monitor, full-bleed segments, stingers. */
(async function () {
  const { anim, set, loop, hook, cue, clamp, easeOut, easeInOut, prog } = E;
  const { B, T, LINES, total, IMG, h, esc, icon, mono, soft, tr, tokens, image, kenBurns } = K;
  const stage = K.$("#stage");
  const slotFor = { story: "story", trends: "trends", market: "market", drivers: "driver-0", watch: "topic" };

  // background image wall (very dim, slow drift)
  const wall = h("div", "wall", stage);
  const wallSlots = Object.keys(IMG);
  for (let i = 0; i < 24 && wallSlots.length; i++) image(wallSlots[i % wallSlots.length], wall, "", { credit: false });
  loop(wall, [{ translate: "0 0" }, { translate: "-120px -60px" }, { translate: "0 0" }], 0, 40);
  const camEl = h("div", "cam", stage);

  /* ---------- ident ---------- */
  const ident = h("div", "ident", camEl);
  const bars = h("div", "bars", ident);
  const barEls = [300, 470, 640, 810].map((y, i) => {
    const b = h("i", "", bars);
    b.style.top = y + "px";
    b.style.opacity = [1, 0.6, 0.35, 0.8][i];
    return b;
  });
  const idName = h("div", "idname", ident);
  const idChars = K.letters(idName, B.channel);
  const idSub = h("div", "idsub", ident, esc(B.date));
  const air = h("div", "airframe", camEl);
  const ringText = `${B.channel.toUpperCase()} • ${tr("On air").toUpperCase()} • ${B.topic.toUpperCase()} • `;
  air.innerHTML = `<svg viewBox="0 0 520 520"><defs><path id="ap" d="M260,260 m-230,0 a230,230 0 1,1 460,0 a230,230 0 1,1 -460,0"/></defs>
    <circle cx="260" cy="260" r="200" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="2"/>
    <circle class="arc" cx="260" cy="260" r="200" fill="none" stroke="var(--accent)" stroke-width="4" stroke-linecap="round" stroke-dasharray="1257" stroke-dashoffset="1257" transform="rotate(-90 260 260)"/>
    <g class="rt" style="transform-origin:260px 260px"><text><textPath href="#ap">${esc(ringText.repeat(2))}</textPath></text></g></svg>`;

  /* ---------- search the wire ---------- */
  const wire = h("div", "wire", camEl);
  h("div", "lab", wire, esc(tr("Search the wire")));
  wire.insertAdjacentHTML("beforeend", icon("search"));
  const wq = h("div", "q", wire);
  const wqText = h("span", "", wq);
  const wqCaret = h("span", "caret", wq);
  const wGo = h("div", "go", wire, `${esc(tr("Go live"))} ▸`);

  /* ---------- monitor wall ---------- */
  const feedLbl = h("div", "feedlbl", camEl, esc(tr("Gathering feeds")));
  const mwall = h("div", "mwall", camEl);
  const feedItems = B.prepFeed.slice(0, 8);
  const mons = [];
  for (let i = 0; i < 9; i++) {
    if (i === 4) {
      const c = h("div", "mon center", mwall);
      const inner = h("div", "", c);
      const big = h("div", "big", inner, "0");
      h("div", "sm", inner, esc(tr("Feeds")));
      const bar = h("div", "bar", c);
      mons.push({ el: c, big, bar, center: true });
      continue;
    }
    const f = feedItems[i > 4 ? i - 1 : i];
    const c = h("div", "mon", mwall);
    if (f) {
      const src = h("div", "src", c);
      mono(f.source, src);
      h("div", "", src, `${esc(f.source)} <span>· ${esc(f.ago)}</span>`);
      h("b", "", c, esc(f.title));
    }
    mons.push({ el: c, glow: h("div", "glow", c) });
  }

  /* ---------- rundown + monitor ---------- */
  const board = h("div", "", camEl);
  board.style.cssText = "position:absolute;inset:0";
  const rundown = h("div", "rundown", board);
  h("div", "rd-h", rundown, `<span>${esc(tr("Rundown"))}</span><span>${esc(B.dateShort)}</span>`);
  const fmtDur = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
  const rows = B.sections.map((s, i) => {
    const blk = T(`sec-${i}`);
    const r = h("div", "rd", rundown);
    r.style.setProperty("--c", s.color);
    const sel = h("div", "sel", r);
    h("div", "num", r, String(i + 1).padStart(2, "0"));
    h("div", "lab", r, esc(s.label));
    K.clampLines(h("b", "", r, esc(s.summary)), 2);
    h("div", "dur", r, fmtDur(blk.end - blk.start));
    const ok = h("div", "ok", r, `✓ ${esc(tr("Done"))}`);
    return { r, sel, ok };
  });
  const monitor = h("div", "monitor", board);
  h("div", "live", monitor, esc(tr("LIVE")));
  const screens = B.sections.map((s) => {
    const scr = h("div", "scr", monitor);
    scr.style.setProperty("--c", s.color);
    const im = image(slotFor[s.kind], scr, "");
    if (!im) h("div", "noimg", scr).style.cssText = `position:absolute;inset:0;background:radial-gradient(circle at 30% 30%, ${soft(s.color, 0.45)}, #0f1524 70%)`;
    h("div", "shade", scr);
    const tx = h("div", "tx", scr, `<span class="lab">${esc(s.label)}</span><b>${esc(s.title.text.replace(/\*\*/g, ""))}</b>`);
    return { scr, im, tx };
  });

  /* ---------- segments ---------- */
  const segs = B.sections.map((s, i) => {
    const seg = h("div", "seg", camEl);
    seg.style.setProperty("--c", s.color);
    seg.style.setProperty("--cs", soft(s.color, 0.16));
    const side = h("div", "imgside", seg);
    const im = image(slotFor[s.kind], side, "");
    if (!im) h("div", "noimg", side);
    h("div", "shade", side);
    const progEl = h("div", "prog", seg);
    const progFill = h("i", "", progEl);
    const tag = h("div", "segtag", seg, `<span class="lab">${esc(s.label)}</span><span class="cnt">${esc(tr("Segment"))} ${i + 1}/${B.sections.length}</span>`);
    const tx = K.sectionText(seg, s);
    const vis = h("div", "d-vis", seg);
    const items = K.buildVisual(s, vis, { heroSlot: s.kind === "story" && slotFor.story !== "story" ? "story" : null, driverThumbs: true });
    const next = h("div", "next", seg, `${esc(i < B.sections.length - 1 ? tr("Up next") : tr("Rundown"))} ${icon("right")}`);
    return { s, seg, im, progFill, tag, tx, vis, items, next };
  });

  /* ---------- recap ---------- */
  const recap = h("div", "recap", camEl);
  const rcTitle = h("div", "rc-title", recap, `${esc(tr("Headlines"))}<span>.</span>`);
  const rcRows = B.takeaways.map((l, k) => {
    const r = h("div", "rc-row", recap);
    r.style.top = `${320 + k * 180}px`;
    h("div", "n", r, String(k + 1));
    const tx = h("div", "tx", r);
    const line = LINES[l.id];
    return { r, tx, line, spans: tokens(tx, line), mk: h("div", "mark", tx) };
  });

  /* ---------- host, outro, chrome ---------- */
  const host = K.mascot(camEl, { size: 220 });
  const sub = h("div", "subbtn", camEl);
  const subBtn = h("div", "btn", sub, `${icon("bell")}${esc(tr("Subscribe"))}`);
  const subOn = h("div", "btn on", sub, `${icon("check")}${esc(tr("Subscribed"))}`);
  const endl = h("div", "endl", camEl, `${esc(tr("New brief every weekday"))} · ${esc(B.channel)}`);
  const cur = K.cursor(camEl, { fill: "#fff", stroke: "#070910" });

  const bug = h("div", "bug", stage, `<div class="logo">${esc(B.channel)}</div><div class="onair"><i></i>${esc(tr("LIVE"))}</div>`);
  h("div", "clock", bug, esc(B.dateShort));
  const chip = h("div", "topic-chip", stage, `${esc(B.topic)}`);
  const crawl = h("div", "crawl", stage);
  h("div", "lbl", crawl, esc(tr("Top stories")));
  const trk = h("div", "trk", crawl);
  B.prepFeed.slice(0, 10).forEach((f) => h("span", "", trk, `<b>${esc(f.source)}</b>${esc(f.title)}`));
  const tkr = h("div", "tkr", crawl);
  K.tickerItems(tkr);
  [...tkr.querySelectorAll(".tk-topic")].forEach((e) => e.remove());
  const l3 = h("div", "l3", stage);
  h("div", "name", l3, `${esc(B.host)} · ${esc(tr("Host"))}`);
  const l3box = h("div", "box", l3);
  const stinger = h("div", "stinger", stage);
  h("div", "vign", stage);
  h("div", "scan", stage);
  const fade = h("div", "fade", stage);
  K.coldOpen(stage);

  /* ================= measure ================= */
  await K.ready();
  K.setRoot(camEl);
  const wireRect = K.rectOf(wire);
  const rowRects = rows.map((r) => K.rectOf(r.r));
  segs.forEach((sg) => {
    K.fitSection(sg.tx, { titleMin: 40, titleMax: 70, titleMaxH: 230, bodyMin: 21, bodyMax: 36, bottom: 880 });
    for (const key of ["volume", "income", "range", "why"]) {
      if (sg.vis.scrollHeight <= 800) break;
      if (sg.items[key]) (sg.items[key].el.remove(), delete sg.items[key]);
    }
    K.measureText(sg.tx);
    Object.values(sg.items).forEach((it) => (it.rect = K.rectOf(it.el)));
    sg.nextRect = K.rectOf(sg.next);
  });
  rcRows.forEach((r) => (r.boxes = K.wordBoxes(r.spans)));
  const subRect = K.rectOf(sub);

  /* ================= schedule ================= */
  const cam = K.camera(camEl);
  set(fade, { opacity: 0 }, 0);
  // chrome appears after the ident
  const views = [wire, feedLbl, mwall, board, recap, air, ...segs.map((s) => s.seg)];
  views.forEach((v) => set(v, { opacity: 0, visibility: "hidden" }, 0));
  [sub, endl].forEach((v) => set(v, { opacity: 0 }, 0));
  set(l3, { opacity: 0 }, 0);
  [bug, chip, crawl].forEach((v) => set(v, { opacity: 0 }, 0));
  const show = (v, t, d = 0.4) => (set(v, { visibility: "visible" }, t), anim(v, [{ opacity: 0 }, { opacity: 1 }], t, d));
  const hide = (v, t, d = 0.35) => (anim(v, [{ opacity: 1 }, { opacity: 0 }], t, d, { fill: "forwards" }), set(v, { visibility: "hidden" }, t + d));

  // stinger: three skewed bars sweep across; returns the time the screen is fully covered
  function sting(t, color) {
    const cols = [color, "#ffffff", "#0f1524"];
    cols.forEach((c, k) => {
      const b = h("i", "", stinger);
      b.style.background = c;
      b.style.left = `${-1100 - k * 140}px`;
      anim(b, [{ translate: "0 0" }, { translate: "3600px 0" }], t + k * 0.07, 0.8, { ease: "inOut", fill: "forwards" });
      set(b, { opacity: 0 }, 0);
      set(b, { opacity: 1 }, t + k * 0.07);
    });
    cue(t, "whoosh", 0.9);
    return t + 0.42;
  }

  /* ---------- ident ---------- */
  const b0 = T("boot").start;
  barEls.forEach((b, k) => {
    anim(b, [{ scale: "0 1" }, { scale: "1 1" }], b0 + k * 0.08, 0.45, { ease: "out" });
    anim(b, [{ translate: "0 0" }, { translate: "110% 0" }], b0 + 0.9 + k * 0.06, 0.5, { ease: "in", fill: "forwards" });
  });
  anim(idChars, [{ opacity: 0, translate: "0 80px", filter: "blur(8px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], b0 + 0.5, 0.5, { stagger: 0.035 });
  anim(idSub, [{ opacity: 0, letterSpacing: "20px" }, { opacity: 1, letterSpacing: "6px" }], b0 + 1.1, 0.7);
  cue(b0 + 0.05, "boom", 0.7);

  /* ---------- intro ---------- */
  const it0 = T("intro");
  const i0 = it0.start;
  anim([idName, idSub], [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -120px" }], i0, 0.5, { ease: "in", fill: "forwards" });
  show(air, i0 + 0.1, 0.5);
  anim(K.$(".arc", air), [{ strokeDashoffset: 1257 }, { strokeDashoffset: 0 }], i0 + 0.1, 1.4, { ease: "inOut" });
  loop(K.$(".rt", air), [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 24, { ease: "linear" });
  host.place(0, 0.001, 960, 470, 1);
  host.assemble(i0 + 0.3);
  [bug, chip].forEach((v, k) => anim(v, [{ opacity: 0, translate: "0 -20px" }, { opacity: 1, translate: "0 0" }], i0 + 0.4 + k * 0.1, 0.5));
  anim(crawl, [{ opacity: 0, translate: "0 62px" }, { opacity: 1, translate: "0 0" }], i0 + 0.6, 0.6);
  K.marquee(trk, 90);
  anim(l3, [{ opacity: 0, translate: "-40px 0" }, { opacity: 1, translate: "0 0" }], i0 + 0.8, 0.5, { fill: "forwards" });
  const capBlocks = ["intro", "workspace", "prep", "board"];
  capBlocks.forEach((id, k) => K.captions(l3box, T(id), k < capBlocks.length - 1 ? T(capBlocks[k + 1]).start + 0.2 : T("sec-0").start + 0.6, "ln", { dimOpacity: 0.35 }));
  const il = it0.lines;
  if (il[1]) host.morph(il[1].start + 0.6, "news").morph(il[1].start + 1.5, "chart").morph(il[1].start + 2.4, "search");
  if (il[2]) host.morph(il[2].start - 0.2, "owl").hop(il[2].start + 0.4);

  /* ---------- search the wire ---------- */
  const ws = T("workspace");
  hide(air, ws.start, 0.4);
  host.place(ws.start + 0.1, 0.9, 530, 80, 82 / 220);
  show(wire, ws.start + 0.4, 0.5);
  anim(wire, [{ scale: 0.9 }, { scale: 1 }], ws.start + 0.4, 0.6, { ease: "spring" });
  const typing = ws.typing;
  const tEnd = typing[typing.length - 1];
  typing.forEach((tt) => cue(tt, "key", 0.8));
  cam.to(typing[0] - 0.6, 0.9, 1.22, wireRect.cx, wireRect.cy);
  hook((t) => {
    let k = 0;
    while (k < typing.length && typing[k] <= t) k++;
    wqText.textContent = B.prompt.slice(0, k);
    wqCaret.style.opacity = t <= tEnd + 0.4 || Math.floor(t * 2.2) % 2 === 0 ? 1 : 0;
  });
  host.morph(typing[0], "search");
  host.place(typing[0] - 0.6, 0.9, wireRect.x + wireRect.w - 120, wireRect.y - 110, 120 / 220, "springSoft");
  host.place(tEnd + 0.6, 0.8, 530, 80, 82 / 220);
  anim(wGo, [{ scale: 1 }, { scale: 0.92 }, { scale: 1 }], tEnd + 0.4, 0.3);
  cue(tEnd + 0.45, "enter");
  cam.to(tEnd + 0.6, 0.8, 1, 960, 540);

  /* ---------- monitor wall ---------- */
  const pr = T("prep");
  const p0 = pr.start;
  hide(wire, p0, 0.35);
  show(feedLbl, p0 + 0.2);
  show(mwall, p0 + 0.1, 0.2);
  const work0 = p0 + 0.5;
  const work1 = pr.end - 1.2;
  mons.forEach((m, i) => {
    const tt = m.center ? p0 + 0.2 : work0 + (i < 4 ? i : i - 1) * ((work1 - work0) / 8);
    anim(m.el, [{ opacity: 0, rotate: "x 90deg" }, { opacity: 1, rotate: "x 0deg" }], tt, 0.5, { ease: "out" });
    if (!m.center) {
      cue(tt, "blip", 0.5);
      anim(m.glow, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0.0 }], tt + 0.2, 1.0);
    }
  });
  const cen = mons[4];
  hook((t) => (cen.big.textContent = Math.round(easeOut(prog(t, work0, work1)) * B.stats.headlines)));
  anim(cen.bar, [{ scale: "0 1" }, { scale: "1 1" }], work0, work1 - work0, { ease: "inOut" });
  cue(work1, "chime", 0.8);
  cam.to(p0 + 0.3, pr.end - p0, 1.04, 960, 560);
  host.morph(work0, "news").morph(work0 + (work1 - work0) * 0.4, "search").morph(work0 + (work1 - work0) * 0.7, "chart").morph(work1, "check").morph(pr.end - 0.2, "owl");

  /* ---------- rundown ---------- */
  const bd = T("board");
  const bb = bd.start;
  hide(mwall, bb, 0.35);
  hide(feedLbl, bb, 0.3);
  cam.to(bb, 0.6, 1, 960, 540);
  show(board, bb + 0.25, 0.3);
  anim(rows.map((r) => r.r), [{ opacity: 0, translate: "-60px 0" }, { opacity: 1, translate: "0 0" }], bb + 0.35, 0.5, { stagger: 0.1 });
  anim(monitor, [{ opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1 }], bb + 0.4, 0.6);
  screens.forEach((sc, k) => {
    set(sc.scr, { opacity: 0 }, 0);
    if (sc.im) kenBurns(sc.im, bb, total - bb, { from: 1.18, to: 1.02 });
  });
  set(screens[0].scr, { opacity: 1 }, bb + 0.4);
  let shown = 0;
  const switchTo = (k, t) => {
    if (k === shown) return;
    anim(screens[shown].scr, [{ opacity: 1 }, { opacity: 0 }], t, 0.35, { fill: "forwards" });
    anim(screens[k].scr, [{ opacity: 0, scale: 1.05 }, { opacity: 1, scale: 1 }], t, 0.45, { fill: "forwards" });
    anim(screens[k].tx, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], t + 0.1, 0.4);
    cue(t, "blip", 0.4);
    shown = k;
  };
  cur.to(bb + 0.8, 0.01, 1700, 980).show(bb + 0.8);
  const L1 = bd.lines[0];
  (L1.marks || []).forEach((mk) => {
    const k = B.sections.findIndex((s) => s.id === mk.key);
    if (k < 0) return;
    const t = (L1.tokens[mk.at] || L1.tokens[0]).s;
    cur.to(t - 0.5, 0.55, rowRects[k].x + rowRects[k].w * 0.7, rowRects[k].cy);
    anim(rows[k].sel, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], t - 0.05, 1.2);
    switchTo(k, t);
  });

  /* ---------- segments ---------- */
  B.sections.forEach((s, i) => {
    const blk = T(`sec-${i}`);
    const S = blk.start;
    const Eend = blk.end;
    const sg = segs[i];
    const rr = rowRects[i];
    cur.to(S, 0.8, rr.x + rr.w * 0.55, rr.cy).click(S + 0.95);
    anim(rows[i].sel, [{ opacity: 0 }, { opacity: 1 }], S + 0.6, 0.3);
    switchTo(i, S + 0.3);
    const cover = sting(S + 1.05, s.color);
    set(board, { visibility: "hidden" }, cover);
    set(sg.seg, { visibility: "visible", opacity: 1 }, cover);
    anim(rows[i].sel, [{ opacity: 1 }, { opacity: 0 }], cover, 0.01, { fill: "forwards" });
    if (i === 0) anim(l3, [{ opacity: 1 }, { opacity: 0 }], cover, 0.2, { fill: "forwards" });
    if (sg.im) kenBurns(sg.im, cover, Eend - cover + 0.5, { from: 1.22, to: 1.04 });
    const c0 = cover + 0.3;
    anim(sg.tag, [{ opacity: 0, translate: "-30px 0" }, { opacity: 1, translate: "0 0" }], c0, 0.4);
    anim(sg.tx.titleSpans, [{ opacity: 0, translate: "0 40px", filter: "blur(6px)" }, { opacity: 1, translate: "0 0", filter: "blur(0px)" }], c0 + 0.1, 0.45, { stagger: 0.035 });
    sg.tx.paras.forEach((p, k) => anim(p.p, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], c0 + 0.4 + k * 0.08, 0.45));
    anim([...sg.vis.children], [{ opacity: 0, translate: "60px 0" }, { opacity: 1, translate: "0 0" }], c0 + 0.3, 0.55, { stagger: 0.1 });
    anim(sg.next, [{ opacity: 0 }, { opacity: 1 }], c0 + 0.8, 0.4);
    anim(sg.progFill, [{ scale: "0 1" }, { scale: "1 1" }], sg.tx.tLine.start, Eend - 1.6 - sg.tx.tLine.start, { ease: "linear" });
    K.karaokeText(sg.tx, "#ffffff");
    host.place(c0, 0.8, 160, 890, 140 / 220, "springSoft").morph(sg.tx.tLine.start, K.KIND_SHAPE[s.kind]).morph(Eend - 1.6, "owl");
    K.playCues(s, sg.tx, sg.items, cur, Eend - 1.7, { fallbackT: c0 + 0.6 });
    const nt = cur.press(Eend - 1.5, sg.nextRect, 0.4, 0.5, 0.55);
    const back = sting(nt + 0.05, s.color);
    set(sg.seg, { visibility: "hidden" }, back);
    set(board, { visibility: "visible" }, back);
    anim(rows[i].ok, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], back + 0.2, 0.4, { ease: "spring" });
    host.place(back, 0.5, 530, 80, 82 / 220);
  });

  /* ---------- headlines recap ---------- */
  const rc = T("recap");
  const r0 = rc.start;
  hide(board, r0, 0.3);
  show(recap, r0 + 0.2, 0.3);
  anim(rcTitle, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], r0 + 0.3, 0.5);
  rcRows.forEach((r, k) => {
    anim(r.r, [{ opacity: 0, translate: "-200px 0" }, { opacity: 1, translate: "0 0" }], r0 + 0.6 + k * 0.15, 0.55);
    K.karaoke(r.spans, r.boxes, r.mk, r.line, { color: "var(--accent)", dim: "#59606f", ink: "#ffffff" });
    cur.to(r.line.start - 0.4, 0.6, 1700, 320 + k * 180 + 75);
    cue(r.line.start - 0.1, "tick", 0.5);
  });
  host.place(r0 + 0.3, 0.8, 1720, 190, 120 / 220, "springSoft").morph(r0 + 0.9, "check").morph(rc.end - 0.5, "owl");

  /* ---------- outro ---------- */
  const ou = T("outro");
  const o0 = ou.start;
  hide(recap, o0, 0.4);
  show(air, o0 + 0.3, 0.5);
  host.place(o0 + 0.2, 1.0, 960, 430, 1);
  anim(l3, [{ opacity: 0 }, { opacity: 1 }], o0 + 0.3, 0.4, { fill: "forwards" });
  K.captions(l3box, ou, null, "ln", { dimOpacity: 0.35 });
  const last = ou.lines[ou.lines.length - 1];
  const si = last.tokens.findIndex((t) => /subscri|सब्सक्राइब/i.test(t.w));
  const subT = si >= 0 ? last.tokens[si].e : last.end;
  anim(sub, [{ opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1 }], last.start - 0.2, 0.5, { ease: "spring" });
  cur.to(subT - 0.6, 0.65, subRect.cx + 50, subRect.cy + 8).click(subT + 0.1);
  anim(subBtn, [{ opacity: 1 }, { opacity: 0 }], subT + 0.15, 0.2, { fill: "forwards" });
  anim(subOn, [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], subT + 0.15, 0.35, { ease: "spring" });
  cue(subT + 0.2, "chime", 0.8);
  host.morph(subT + 0.2, "check").hop(subT + 0.3).morph(subT + 1.3, "owl");
  anim(endl, [{ opacity: 0 }, { opacity: 1 }], subT + 0.6, 0.6);
  anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.9, 0.9, { ease: "linear", fill: "forwards" });
  void clamp;
  void easeInOut;

  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
