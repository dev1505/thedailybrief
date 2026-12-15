/* Magazine template: masthead, typewriter subject line, press room, cover with cover lines, page-turn spreads. */
(async function () {
  const { anim, set, loop, hook, cue, easeOut, prog } = E;
  const { B, T, LINES, total, IMG, h, esc, icon, soft, tr, tokens, image, kenBurns } = K;
  const stage = K.$("#stage");
  h("div", "paper", stage);
  const camEl = h("div", "cam", stage);
  const slotFor = { story: "story", trends: "trends", market: "market" };
  const WIDE = ["lead", "related", "chart", "bars", "search", "income"];
  const issueNo = Math.floor((Date.now() - Date.UTC(new Date().getUTCFullYear(), 0, 0)) / 86400000);

  /* ---------- masthead ---------- */
  const rules = [
    ["rule", "left:160px;top:300px;width:1600px"],
    ["rule thin", "left:160px;top:310px;width:1600px"],
    ["rule", "left:160px;top:540px;width:1600px"],
  ].map(([c, css]) => {
    const r = h("div", c, camEl);
    r.style.cssText = css;
    return r;
  });
  const mast = h("div", "mast", camEl);
  const mChars = K.letters(mast, B.channel);
  const issue = h("div", "issue", camEl, `${esc(tr("Issue"))} ${issueNo} · ${esc(B.date)} · ${esc(B.topic)}`);
  const capt = h("div", "capt", camEl);

  /* ---------- subject line ---------- */
  const subject = h("div", "subject", camEl);
  h("div", "lab", subject, esc(tr("Today's subject")));
  const sline = h("div", "line", subject);
  const sText = h("span", "", sline);
  const sCaret = h("span", "caret", sline);
  const pol = IMG.topic ? h("div", "polaroid", camEl) : null;
  if (pol) {
    pol.style.cssText = "left:1260px;top:600px;width:470px;height:380px;rotate:4deg";
    const im = image("topic", pol, "", { credit: false });
    h("div", "cap", pol, esc(B.topic));
    h("div", "tape", pol);
    pol._img = im;
  }

  /* ---------- going to press ---------- */
  const press = h("div", "press", camEl);
  const prHead = h("div", "pr-head", press, esc(tr("Going to press")));
  h("div", "pr-sub", press, `${B.stats.headlines} ${esc(tr("headlines"))} · ${B.stats.outlets} ${esc(tr("outlets"))}`);
  const cols = h("div", "cols", press);
  const bars = [];
  for (let c = 0; c < 3; c++) {
    const col = h("div", "col", cols);
    const ch = h("i", "ch", col);
    bars.push(ch);
    for (let k = 0; k < 16; k++) bars.push(h("i", (k + c) % 6 === 5 ? "short" : "", col));
  }
  const clips = h("div", "clips", press);
  const clipEls = B.prepFeed.slice(0, 6).map((f, k) => {
    const c = h("div", "clip", clips, `${esc(f.title)}<span>${esc(f.source)} · ${esc(f.ago)}</span>`);
    c.style.top = `${k * 104}px`;
    c.style.rotate = `${((k * 37) % 7) - 3}deg`;
    return c;
  });
  const prbar = h("div", "prbar", press);
  const prFill = h("i", "", prbar);
  const prct = h("div", "prct", press, "");

  /* ---------- book: cover + spreads ---------- */
  const book = h("div", "book", camEl);
  const spreads = B.sections.map((s, i) => {
    const sp = h("div", "spread", book);
    sp.style.setProperty("--c", K.ACCENT_INK === K.ACCENT ? s.color : s.color);
    sp.style.setProperty("--cs", soft(s.color, 0.12));
    h("div", "paper", sp);
    h("div", "gutter", sp);
    h("div", "rhead", sp, `${esc(B.channel)} · ${esc(s.label)}`).style.left = "240px";
    h("div", "rhead", sp, `${esc(B.topic)} · ${esc(B.dateShort)}`).style.right = "64px";
    h("div", "pgno", sp, String(2 + i * 2)).style.left = "64px";
    h("div", "pgno", sp, String(3 + i * 2)).style.right = "64px";
    const contents = h("div", "contents", sp, `← ${esc(tr("Contents"))}`);
    h("div", "kick", sp, esc(s.label));
    h("div", "krule", sp);
    const tx = K.sectionText(sp, s);
    const right = h("div", "right", sp);
    const slot = slotFor[s.kind];
    let fig = null;
    let figcap = null;
    if (slot && IMG[slot]) {
      fig = image(slot, right, "fig");
      figcap = h("div", "figcap", right, esc(s.kind === "story" ? s.visual.lead.title : s.summary));
    }
    const vis = h("div", "vis", right);
    const items = K.buildVisual(s, vis, { heroSlot: null, chartW: 760, chartH: 170 });
    Object.entries(items).forEach(([k, it]) => {
      if (WIDE.includes(k) || k.startsWith("driver-") || k.startsWith("watch-")) it.el.classList.add("wide");
    });
    return { s, sp, contents, tx, right, fig, figcap, vis, items };
  });
  const cover = h("div", "cover", book);
  h("div", "paper", cover);
  h("div", "cv-mast", cover, esc(B.channel));
  h("div", "cv-date", cover, `${esc(tr("Issue"))} ${issueNo} · ${esc(B.dateShort)}`);
  const cvTitle = h("div", "cv-title", cover, esc(B.topic));
  const cvTag = h("div", "cv-tag", cover, esc(tr("What's moving {x} right now?").replace("{x}", B.topic)));
  const cvLines = h("div", "cv-lines", cover);
  const cls = B.sections.map((s, i) => {
    const l = h("div", "cvl", cvLines);
    const hl = h("div", "hl", l);
    h("div", "n", l, String(i + 1));
    h("div", "l", l, esc(s.label));
    h("b", "", l, esc(s.summary));
    const read = h("div", "read", l, `✓ ${esc(tr("Read"))}`);
    return { l, hl, read };
  });
  const cvImgWrap = IMG.story ? h("div", "cv-img", cover) : null;
  const cvImg = cvImgWrap ? image("story", cvImgWrap, "") : null;
  if (cvImgWrap) h("div", "cap", cvImgWrap, esc(B.sections[0].visual.lead.title));

  // in brief
  const inb = h("div", "inbrief", book);
  h("div", "paper", inb);
  h("div", "ib-k", inb, esc(tr("Before you go")));
  h("div", "ib-h", inb, esc(tr("In brief")));
  const ibRows = B.takeaways.map((l, k) => {
    const r = h("div", "ib-row", inb);
    r.style.top = `${270 + k * 210}px`;
    h("div", "n", r, String(k + 1));
    const tx = h("div", "tx", r);
    const line = LINES[l.id];
    return { r, tx, line, spans: tokens(tx, line), mk: h("div", "mark", tx) };
  });
  const ibImg = IMG.topic ? image("topic", inb, "ib-img") : null;

  const host = K.mascot(camEl, { size: 240 });
  host.el.classList.add("seal");
  const stamp = h("div", "stamp", camEl);
  const stBtn = h("div", "btn", stamp, `${icon("bell")}${esc(tr("Subscribe"))}`);
  const stOn = h("div", "btn on", stamp, `${icon("check")}${esc(tr("Subscribed"))}`);
  const endl = h("div", "endl", camEl, `${esc(tr("New issue every weekday"))} · ${esc(B.channel)}`);
  const cur = K.cursor(camEl);
  const fade = h("div", "fade", stage);
  K.coldOpen(stage);

  /* ================= measure ================= */
  await K.ready();
  K.setRoot(camEl);
  spreads.forEach((sp) => {
    K.fitSection(sp.tx, { titleMin: 36, titleMax: 64, titleMaxH: 220, bodyMin: 19, bodyMax: 32, bottom: 850 });
    if (sp.right.scrollHeight > 860 && sp.fig) {
      sp.fig.el.style.height = "220px";
    }
    for (const key of ["volume", "income", "range", "why"]) {
      if (sp.right.scrollHeight <= 860) break;
      if (sp.items[key]) (sp.items[key].el.remove(), delete sp.items[key]);
    }
    if (sp.right.scrollHeight > 860 && sp.fig) (sp.fig.el.remove(), sp.figcap.remove(), (sp.fig = null));
    K.measureText(sp.tx);
    Object.values(sp.items).forEach((it) => (it.rect = K.rectOf(it.el)));
    sp.cRect = K.rectOf(sp.contents);
  });
  K.fit(cvTitle, { min: 70, max: 150, maxH: 150, maxW: 690 });
  const clRects = cls.map((c) => K.rectOf(c.l));
  ibRows.forEach((r) => (r.boxes = K.wordBoxes(r.spans)));
  const sRect = K.rectOf(subject);
  const stampRect = K.rectOf(stamp);

  /* ================= schedule ================= */
  const cam = K.camera(camEl);
  set(fade, { opacity: 0 }, 0);
  const hidden = [subject, press, book, ...(pol ? [pol] : []), ...spreads.map((s) => s.sp), inb];
  hidden.forEach((v) => set(v, { opacity: 0, visibility: "hidden" }, 0));
  [stamp, endl].forEach((v) => set(v, { opacity: 0 }, 0));
  const show = (v, t, d = 0.4) => (set(v, { visibility: "visible" }, t), anim(v, [{ opacity: 0 }, { opacity: 1 }], t, d));
  const hide = (v, t, d = 0.35) => (anim(v, [{ opacity: 1 }, { opacity: 0 }], t, d, { fill: "forwards" }), set(v, { visibility: "hidden" }, t + d));

  /* masthead */
  const b0 = T("boot").start;
  rules.forEach((r, k) => anim(r, [{ scale: "0 1" }, { scale: "1 1" }], b0 + k * 0.12, 0.8, { ease: "inOut" }));
  anim(mChars, [{ opacity: 0, translate: "0 60px" }, { opacity: 1, translate: "0 0" }], b0 + 0.3, 0.55, { stagger: 0.035 });
  anim(issue, [{ opacity: 0 }, { opacity: 1 }], b0 + 1.2, 0.6);
  cue(b0 + 0.3, "whoosh", 0.5);

  /* intro: the seal is stamped in */
  const it0 = T("intro");
  const i0 = it0.start;
  const top = [mast, issue, ...rules];
  anim(top, [{ translate: "0 0", scale: 1 }, { translate: "0 -250px", scale: 0.62 }], i0, 0.8, { ease: "inOut", fill: "forwards" });
  top.forEach((e) => (e.style.transformOrigin = "960px 0"));
  host.place(0, 0.001, 960, 620, 1);
  host.assemble(i0 + 0.4);
  anim(host.el, [{ rotate: "-25deg" }, { rotate: "0deg" }], i0 + 0.3, 0.8, { ease: "spring" });
  K.captions(capt, it0, it0.end);
  const il = it0.lines;
  if (il[1]) host.morph(il[1].start + 0.5, "news").morph(il[1].start + 1.6, "eye");
  if (il[2]) host.morph(il[2].start - 0.2, "owl").wiggle(il[2].start + 0.4);

  /* subject line */
  const ws = T("workspace");
  anim(top, [{ opacity: 1 }, { opacity: 0 }], ws.start, 0.4, { fill: "forwards" });
  host.place(ws.start + 0.1, 0.9, 120, 110, 100 / 240);
  show(subject, ws.start + 0.4, 0.5);
  if (pol) {
    show(pol, ws.end - 1.4, 0.3);
    anim(pol, [{ translate: "500px -200px", rotate: "20deg" }, { translate: "0 0", rotate: "4deg" }], ws.end - 1.4, 0.8, { ease: "springSoft" });
    kenBurns(pol._img, ws.start, 30, { from: 1.15, to: 1.0 });
    cue(ws.end - 1.3, "whoosh", 0.6);
  }
  const typing = ws.typing;
  const tEnd = typing[typing.length - 1];
  typing.forEach((tt) => cue(tt, "key", 0.9));
  cam.to(typing[0] - 0.6, 0.9, 1.15, sRect.cx, sRect.cy + 40);
  hook((t) => {
    let k = 0;
    while (k < typing.length && typing[k] <= t) k++;
    sText.textContent = B.prompt.slice(0, k);
    sCaret.style.opacity = t <= tEnd + 0.4 || Math.floor(t * 2.2) % 2 === 0 ? 1 : 0;
  });
  host.morph(typing[0], "search");
  host.place(typing[0] - 0.6, 0.9, sRect.x + sRect.w - 110, sRect.y - 120, 120 / 240, "springSoft");
  host.place(tEnd + 0.5, 0.8, 120, 110, 100 / 240);
  cue(tEnd + 0.4, "enter");
  cam.to(tEnd + 0.5, 0.8, 1, 960, 540);
  const ws2 = T("workspace");
  K.captions(capt, ws2, T("prep").start + 0.1);

  /* going to press */
  const pr = T("prep");
  const p0 = pr.start;
  hide(subject, p0, 0.3);
  if (pol) hide(pol, p0, 0.3);
  show(press, p0 + 0.2, 0.3);
  anim(prHead, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], p0 + 0.3, 0.5);
  const work0 = p0 + 0.6;
  const work1 = pr.end - 1.1;
  bars.forEach((b, k) => anim(b, [{ scale: "0 1" }, { scale: "1 1" }], work0 + (k / bars.length) * (work1 - work0), 0.25));
  clipEls.forEach((c, k) => {
    const tt = work0 + k * ((work1 - work0) / clipEls.length);
    anim(c, [{ opacity: 0, translate: "300px -80px", scale: 1.1 }, { opacity: 1, translate: "0 0", scale: 1 }], tt, 0.5, { ease: "springSoft" });
    cue(tt, "pop", 0.4);
  });
  anim(prFill, [{ scale: "0 1" }, { scale: "1 1" }], work0, work1 - work0, { ease: "inOut" });
  hook((t) => (prct.textContent = `${tr("Pages set")} ${Math.min(B.sections.length, Math.floor(prog(t, work0, work1) * B.sections.length))}/${B.sections.length}`));
  cue(work1, "chime", 0.8);
  host.place(p0 + 0.2, 0.8, 1800, 100, 100 / 240);
  host.morph(work0, "news").morph(work0 + (work1 - work0) * 0.5, "search").morph(work0 + (work1 - work0) * 0.8, "chart").morph(work1, "check").morph(pr.end - 0.2, "owl");
  K.captions(capt, pr, T("board").start + 0.1);
  capt.style.zIndex = 61;

  /* cover */
  const bd = T("board");
  const bb = bd.start;
  hide(press, bb, 0.35);
  show(book, bb + 0.1, 0.01);
  anim(cover, [{ translate: "0 1100px", rotate: "3deg" }, { translate: "0 0", rotate: "0deg" }], bb + 0.15, 0.9, { ease: "out" });
  cue(bb + 0.2, "whoosh", 0.8);
  anim(cvTitle, [{ opacity: 0, translate: "0 40px" }, { opacity: 1, translate: "0 0" }], bb + 0.8, 0.6);
  anim(cvTag, [{ opacity: 0 }, { opacity: 1 }], bb + 1.1, 0.5);
  anim(cls.map((c) => c.l), [{ opacity: 0, translate: "-30px 0" }, { opacity: 1, translate: "0 0" }], bb + 1.0, 0.45, { stagger: 0.1 });
  if (cvImg) kenBurns(cvImg, bb, total - bb, { from: 1.15, to: 1.02 });
  anim(capt, [{ opacity: 1 }, { opacity: 0 }], bb + 0.1, 0.3, { fill: "forwards" });
  host.place(bb + 0.6, 0.8, 1180, 104, 90 / 240, "springSoft");
  cur.to(bb + 1.2, 0.01, 1600, 1000).show(bb + 1.2);
  const L1 = bd.lines[0];
  (L1.marks || []).forEach((mk) => {
    const k = B.sections.findIndex((s) => s.id === mk.key);
    if (k < 0) return;
    const t = (L1.tokens[mk.at] || L1.tokens[0]).s;
    cur.to(t - 0.5, 0.55, clRects[k].x + clRects[k].w * 0.8, clRects[k].cy);
    anim(cls[k].hl, [{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], t - 0.05, 1.2);
  });

  /* spreads with page turns */
  const turnOpen = (t) => {
    anim(cover, [{ rotate: "y 0deg", opacity: 1 }, { rotate: "y -95deg", opacity: 1, offset: 0.9 }, { rotate: "y -100deg", opacity: 0 }], t, 0.9, { ease: "inOut", fill: "forwards" });
    cue(t, "whoosh", 0.7);
  };
  const turnClose = (t) => {
    anim(cover, [{ rotate: "y -100deg", opacity: 0 }, { rotate: "y -95deg", opacity: 1, offset: 0.1 }, { rotate: "y 0deg", opacity: 1 }], t, 0.85, { ease: "inOut", fill: "forwards" });
    cue(t, "whoosh", 0.6);
  };
  B.sections.forEach((s, i) => {
    const blk = T(`sec-${i}`);
    const S = blk.start;
    const Eend = blk.end;
    const sp = spreads[i];
    cur.to(S, 0.8, clRects[i].x + clRects[i].w * 0.6, clRects[i].cy).click(S + 0.95);
    anim(cls[i].hl, [{ opacity: 0 }, { opacity: 1 }], S + 0.6, 0.3);
    set(sp.sp, { visibility: "visible", opacity: 1 }, S + 1.0);
    turnOpen(S + 1.05);
    anim(cls[i].hl, [{ opacity: 1 }, { opacity: 0 }], S + 2.0, 0.01, { fill: "forwards" });
    const c0 = S + 1.5;
    anim(sp.tx.titleSpans, [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "0 0" }], c0, 0.5, { stagger: 0.04 });
    sp.tx.paras.forEach((p, k) => anim(p.p, [{ opacity: 0 }, { opacity: 1 }], c0 + 0.3 + k * 0.08, 0.5));
    anim([...sp.right.children], [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], c0 + 0.2, 0.55, { stagger: 0.12 });
    if (sp.fig) kenBurns(sp.fig, c0, Eend - c0, { from: 1.15, to: 1.02 });
    K.karaokeText(sp.tx, s.color);
    host.place(c0, 0.8, 200, 960, 120 / 240, "springSoft").morph(sp.tx.tLine.start, K.KIND_SHAPE[s.kind]).morph(Eend - 1.6, "owl");
    K.playCues(s, sp.tx, sp.items, cur, Eend - 1.7, { fallbackT: c0 + 0.6, lift: false });
    const ct = cur.press(Eend - 1.55, sp.cRect, 0.5, 0.5, 0.55);
    turnClose(ct + 0.05);
    set(sp.sp, { visibility: "hidden" }, ct + 0.95);
    host.place(ct + 0.4, 0.6, 1180, 104, 90 / 240);
    anim(cls[i].read, [{ opacity: 0, translate: "10px 0" }, { opacity: 1, translate: "0 0" }], ct + 0.8, 0.4);
    cue(ct + 0.85, "tick", 0.5);
  });

  /* in brief */
  const rc = T("recap");
  const r0 = rc.start;
  set(inb, { visibility: "visible", opacity: 1 }, r0 + 0.1);
  turnOpen(r0 + 0.15);
  ibRows.forEach((r, k) => {
    anim(r.r, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], r0 + 0.8 + k * 0.15, 0.5);
    K.karaoke(r.spans, r.boxes, r.mk, r.line, { color: "var(--accent-ink)" });
    cur.to(r.line.start - 0.4, 0.6, 1150, 40 + 270 + k * 210 + 60);
  });
  if (ibImg) {
    anim(ibImg.el, [{ opacity: 0, translate: "60px 0" }, { opacity: 1, translate: "0 0" }], r0 + 0.9, 0.6);
    kenBurns(ibImg, r0, rc.end - r0, { from: 1.2, to: 1.02 });
  }
  host.place(r0 + 0.5, 0.8, 1520, 850, 120 / 240, "springSoft").morph(r0 + 1.0, "check").morph(rc.end - 0.4, "owl");

  /* back cover */
  const ou = T("outro");
  const o0 = ou.start;
  anim(book, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.92 }], o0, 0.7, { ease: "inOut", fill: "forwards" });
  anim(top, [{ opacity: 0 }, { opacity: 1 }], o0 + 0.4, 0.6, { fill: "forwards" });
  host.place(o0 + 0.3, 1.0, 960, 620, 1);
  K.captions(capt, ou, null);
  anim(capt, [{ opacity: 0 }, { opacity: 1 }], o0 + 0.3, 0.3, { fill: "forwards" });
  capt.style.top = "780px";
  const last = ou.lines[ou.lines.length - 1];
  const si = last.tokens.findIndex((t) => /subscri|सब्सक्राइब/i.test(t.w));
  const subT = si >= 0 ? last.tokens[si].e : last.end;
  anim(stamp, [{ opacity: 0, scale: 1.6, rotate: "-8deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], last.start - 0.2, 0.45, { ease: "out" });
  cue(last.start - 0.05, "boom", 0.4);
  cur.to(subT - 0.6, 0.65, stampRect.cx + 50, stampRect.cy + 8).click(subT + 0.1);
  anim(stBtn, [{ opacity: 1 }, { opacity: 0 }], subT + 0.15, 0.2, { fill: "forwards" });
  anim(stOn, [{ opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1 }], subT + 0.15, 0.35, { ease: "spring" });
  cue(subT + 0.2, "chime", 0.8);
  host.morph(subT + 0.2, "check").hop(subT + 0.3).morph(subT + 1.3, "owl");
  anim(endl, [{ opacity: 0 }, { opacity: 1 }], subT + 0.6, 0.6);
  anim(fade, [{ opacity: 0 }, { opacity: 1 }], total - 0.9, 0.9, { ease: "linear", fill: "forwards" });
  void loop;
  void easeOut;

  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
