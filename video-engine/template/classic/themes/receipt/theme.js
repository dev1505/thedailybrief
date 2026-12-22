/* Receipt: the whole video prints out of a till. Flat yellow, white thermal paper, black ink, red rubber stamps.
   Every spoken word is printed on the paper as it is said and the paper feeds up row by row; pictures fill the other
   side of the screen edge to edge and melt into the yellow, so no caption ever sits on a picture. Names and facts drop
   in as torn tags, verdicts slam in as stamps ("> Cancelled | | stamp"), punch lines fill the screen as fresh paper.
   Between chapters the printer slides to the other side. One layout engine for 16:9 and 9:16 (V). */
(async function () {
  const { anim, set, loop, hook, cue, clamp, lerp, easeInOut, easeOut, prog } = E;
  const { B, T, LINES, total, h, esc, tr, tokens, image, kenBurns } = K;
  const V = !!K.VERTICAL;
  const W = V ? 1080 : 1920;
  const H = V ? 1920 : 1080;
  const stage = K.$("#stage");
  document.body.classList.add(V ? "rc-v" : "rc-h");
  const n = B.sections.length;
  const SERIES = B.series || "Sounds Fake. It's Real.";
  const pad2 = (k) => String(k).padStart(2, "0");
  const clean = (w) => w.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();

  /* ================= geometry ================= */
  const PW = V ? 900 : 780; // paper width
  const SLOT = V ? 1480 : 926; // where the paper leaves the printer
  const TOP = V ? 850 : 0; // paper is visible from here down to the slot
  const FEED = V ? 60 : 96; // blank paper under the row being printed
  const PX = { R: V ? 60 : 70, L: V ? 60 : 1070 }; // paper x when the picture is on the Right / Left
  const MID = { R: V ? 540 : 1400, L: V ? 540 : 520 }; // middle of the picture zone

  /* ================= time plan: every block has a side ================= */
  const HK = T("hook");
  const BT = V ? null : T("boot");
  const IT = V ? null : T("intro");
  const WS = V ? null : T("workspace");
  const PR = V ? null : T("prep");
  const BD = V ? null : T("board");
  const RC = V ? null : T("recap");
  const OU = T("outro");
  const SEC = B.sections.map((s, i) => {
    const b = T(`sec-${i}`);
    const tl = b.lines.find((l) => s.title && l.id === s.title.id) || b.lines[0];
    const body = b.lines.filter((l) => l !== tl);
    const in0 = body.length ? body[0].start - 0.45 : tl.end + 0.3;
    return { s, i, b, tl, body, S: b.start - 0.15, E: b.end, in0, side: i % 2 ? "R" : "L" };
  });
  const rcSide = n % 2 ? "R" : "L";
  const ouSide = rcSide === "R" ? "L" : "R";

  /* ================= layers ================= */
  const bg = h("div", "rc-bg", stage);
  const bars = h("div", "rc-bars", bg);
  const codeBars = (seed, count) => {
    const r = E.rand(seed);
    let s = "";
    for (let k = 0; k < count; k++) s += `<i style="width:${3 + Math.floor(r() * 4) * 3}px;margin-right:${4 + Math.floor(r() * 3) * 4}px"></i>`;
    return s;
  };
  bars.innerHTML = codeBars(77, 190);
  anim(bars, [{ translate: "0 0" }, { translate: "-900px 0" }], 0, total, { ease: "linear" });
  const pics = h("div", "rc-pics", stage);
  const zone = { R: h("div", "rc-zone zR", pics), L: V ? null : h("div", "rc-zone zL", pics) };
  if (V) zone.L = zone.R;
  const mid = h("div", "rc-mid", stage); // tags, stamps, lists
  const prn = h("div", "rc-prn", stage);
  const cards = h("div", "rc-cards", stage);

  const vis = (el, a, b) => {
    set(el, { visibility: "hidden" }, 0);
    if (a <= 0) set(el, { visibility: "visible" }, 0);
    else set(el, { visibility: "visible" }, a);
    set(el, { visibility: "hidden" }, b);
  };

  /* ================= the printer: channel name + progress, always on screen ================= */
  const px = [];
  const moveTo = (t, side) => px.push({ t, x: PX[side] });
  const body = h("div", "prn-body", prn);
  h("div", "prn-lip", body);
  h("div", "prn-name", body, `<i></i><span>${esc(V ? SERIES : B.channel)}</span>`); // 9:16 has the channel name at the top
  const pItem = h("div", "prn-item", body);
  const pg = h("div", "prn-pg", body);
  SEC.forEach((x) => {
    const c = h("i", "", pg);
    anim(c, [{ background: "#4a4a4a" }, { background: "#ffd60a" }], x.S + 0.2, 0.3);
  });
  hook((t) => {
    const x = SEC.filter((q) => q.S <= t).pop();
    const txt = !x ? (V ? tr("Receipt") : SERIES) : RC && t >= RC.start ? tr("Total") : t >= OU.start ? tr("Thank you") : `${tr("Item")} ${x.i + 1}/${n}`;
    if (pItem.textContent !== txt) pItem.textContent = txt;
  });
  if (V) h("div", "rc-vname", stage, `<i></i><span>${esc(B.channel)}</span>`);

  /* ================= pictures ================= */
  const wins = [];
  const slotsOf = (lines) => lines.flatMap((l) => K.lineSlots(l.id));
  const hookOpen = (() => {
    // the opening figure owns the screen until the money has been said
    const L = HK.lines[0];
    const k = L.tokens.findIndex((x) => /^dollar/i.test(x.w));
    return Math.min(L.end, (k >= 0 ? L.tokens[k].s + 0.45 : L.start + 2.4));
  })();
  wins.push({ t0: hookOpen - 0.2, t1: HK.end, pool: slotsOf(HK.lines), side: "R" });
  if (WS) wins.push({ t0: WS.start - 0.15, t1: BD.start, pool: slotsOf([...WS.lines, ...PR.lines]), side: "R" });
  SEC.forEach((x) => wins.push({ t0: x.in0 - 0.25, t1: x.E + 0.1, pool: K.sectionSlots(x.s), side: x.side }));
  if (RC) wins.push({ t0: RC.start - 0.1, t1: RC.end, pool: slotsOf(RC.lines), side: rcSide });
  const last = OU.lines[OU.lines.length - 1];
  const ctaAt = V ? OU.start : last.start - 0.35;
  if (!V) wins.push({ t0: OU.start - 0.1, t1: ctaAt, pool: slotsOf(OU.lines.slice(0, -1)), side: ouSide });
  // one picture per line that names pictures (two when it names two and lasts long enough): the face is on screen with the name
  const shots = [];
  wins.forEach((w) => {
    const ls = Object.values(LINES).filter((l) => l.start >= w.t0 - 1 && l.end <= w.t1 + 1 && K.lineSlots(l.id).length).sort((a, b) => a.start - b.start);
    const cuts = [];
    ls.forEach((l) => {
      const ss = K.lineSlots(l.id);
      const d = l.end - l.start;
      const m = Math.min(ss.length, Math.max(1, Math.floor(d / 1.45)));
      for (let k = 0; k < m; k++) cuts.push({ slot: ss[k], t: l.start - 0.2 + (k * d) / m });
    });
    if (!cuts.length) return;
    cuts[0].t = w.t0;
    cuts.forEach((c, k) => shots.push({ slot: c.slot, t0: Math.max(w.t0, c.t), t1: cuts[k + 1] ? cuts[k + 1].t : w.t1, first: !k, last: k === cuts.length - 1, side: w.side }));
  });
  shots.forEach((sh, k) => {
    const tall = K.imageAR(sh.slot) < 0.95;
    const im = image(sh.slot, zone[sh.side], "rc-pic", { fit: "cover", credit: false, position: tall ? "50% 5%" : "50% 50%" });
    if (!im) return;
    vis(im.el, sh.t0, sh.t1 + (sh.last ? 0.05 : 0.5));
    if (sh.first) anim(im.el, [{ opacity: 0 }, { opacity: 1 }], sh.t0, 0.3);
    else {
      const from = k % 2 ? "inset(100% 0 0 0)" : sh.side === "R" ? "inset(0 0 0 100%)" : "inset(0 100% 0 0)";
      anim(im.el, [{ clipPath: from }, { clipPath: "inset(0% 0 0 0%)" }], sh.t0, 0.42, { ease: "inOut" });
      cue(sh.t0, "whoosh", 0.25);
    }
    im.inner.style.transformOrigin = tall ? "50% 20%" : "50% 50%";
    const inn = k % 2;
    kenBurns(im, sh.t0, sh.t1 - sh.t0 + 0.6, tall ? { from: 1, to: 1.08, dx: 0, dy: 0 } : { from: inn ? 1.06 : 1.2, to: inn ? 1.2 : 1.06, dy: 0 });
  });
  const shake = (t, amp = 16) => anim(pics, [{ translate: "0 0" }, { translate: `${-amp}px ${amp * 0.5}px` }, { translate: `${amp * 0.7}px ${-amp * 0.4}px` }, { translate: "0 0" }], t, 0.28, { ease: "linear" });

  /* ================= tickets: the narration is printed ================= */
  const tickets = [];
  /** o: { side, t0 (header starts to print), tEnd (torn off), lines, k, head, big } */
  function ticket(o) {
    const win = h("div", "tk-win", stage);
    win.style.cssText = `left:${PX[o.side] - 40}px;top:${TOP}px;width:${PW + 80}px;height:${SLOT - TOP}px`;
    const pap = h("div", "tk", win);
    pap.style.width = PW + "px";
    const hd = h("div", "tk-hd", pap, `<div class="tk-k"><span>${esc(o.k)}</span><span>${esc(o.kr || "")}</span></div>${o.head ? `<div class="tk-t">${esc(o.head)}</div>` : ""}`);
    const rows = o.lines.map((l) => {
      const el = h("div", "tk-ln", pap);
      const tx = h("div", "tk-tx", el);
      return { l, el, tx, spans: tokens(tx, l, "pw") };
    });
    h("div", "tk-tail", pap);
    tickets.push({ ...o, win, pap, hd, rows });
  }
  function runTicket(k) {
    const steps = [{ t: k.t0, y: k.hd.offsetTop + k.hd.offsetHeight + (V ? 20 : 40) }];
    k.rows.forEach((r, i) => {
      const base = r.tx.offsetTop; // the paper is the offset parent of the text box
      let lastTop = -99;
      r.spans.forEach((sp, j) => {
        const tk = r.l.tokens[j];
        if (Math.abs(sp.offsetTop - lastTop) > 12) {
          lastTop = sp.offsetTop;
          const t = Math.max(tk.s - 0.2, k.t0 + 0.1);
          steps.push({ t, y: base + sp.offsetTop + sp.offsetHeight + FEED });
          cue(t, "key", 0.4);
        }
        anim(sp, [{ opacity: 0 }, { opacity: 1 }], tk.s - 0.06, 0.07, { ease: "linear" });
        if (tk.em) anim(sp, [{ backgroundSize: "0% 100%" }, { backgroundSize: "100% 100%" }], tk.s, 0.22, { ease: "out" });
      });
      const nx = k.rows[i + 1];
      if (nx) anim(r.el, [{ opacity: 1 }, { opacity: 0.32 }], nx.l.start - 0.1, 0.25, { fill: "forwards" });
    });
    const hh = SLOT - TOP;
    vis(k.win, k.t0 - 0.02, k.tEnd + 0.34);
    hook((t) => {
      if (t < k.t0 - 0.1 || t > k.tEnd + 0.5) return;
      let y = 0;
      for (const s of steps) {
        if (s.t > t) break;
        y = lerp(y, s.y, easeOut(prog(t, s.t, s.t + (s === steps[0] ? 0.4 : 0.15))));
      }
      // torn off: it jumps up out of the printer and flies away
      const q = prog(t, k.tEnd, k.tEnd + 0.32);
      k.pap.style.transform = `translate(0px, ${(hh - y - q * q * (hh + 400)).toFixed(1)}px) rotate(${(q * (k.side === "R" ? -5 : 5)).toFixed(2)}deg)`;
    });
    cue(k.tEnd, "whoosh", 0.5);
  }

  /* ================= tags and stamps in the picture zone ================= */
  const tagEls = [];
  function tag(side, title, sub, a, b, o = {}) {
    const el = h("div", "tg" + (o.cls ? " " + o.cls : ""), mid);
    const x = V ? 60 : side === "R" ? 920 : 250;
    el.style.left = x + "px";
    if (V) el.style.top = (o.y ?? 688) + "px";
    else if (o.y != null) el.style.top = o.y + "px";
    else el.style.bottom = "72px";
    const t = h("div", "tg-t", el, esc(title));
    if (sub) h("div", "tg-s", el, esc(sub));
    tagEls.push(t);
    vis(el, a, b + 0.3);
    anim(el, [{ translate: `${side === "R" || V ? 1200 : -1200}px 40px`, rotate: "9deg" }, { translate: "0px 0px", rotate: o.rot || "-2deg" }], a, 0.42, { ease: "springSoft" });
    anim(el, [{ translate: "0px 0px", opacity: 1 }, { translate: "0px 160px", opacity: 0 }], b, 0.28, { ease: "in", fill: "forwards" });
    cue(a, "pop", 0.6);
    return el;
  }
  const stampEls = [];
  function stamp(side, text, a, b, o = {}) {
    const el = h("div", "stp" + (o.cls ? " " + o.cls : ""), mid);
    el.style.left = MID[side] + "px";
    el.style.top = (o.y ?? (V ? 470 : 470)) + "px";
    const inn = h("div", "stp-in", el, `<span>${esc(text)}</span>`);
    stampEls.push(inn);
    vis(el, a, b);
    anim(inn, [{ opacity: 0, scale: 2.7, rotate: "-2deg" }, { opacity: 1, scale: 1, rotate: "-9deg" }], a, 0.16, { ease: "in" });
    anim(inn, [{ scale: 1 }, { scale: 1.045 }, { scale: 1 }], a + 0.16, 0.2);
    anim(inn, [{ scale: 1 }, { scale: 1.05 }], a + 0.4, Math.max(0.5, b - a - 0.4), { ease: "linear", fill: "forwards" });
    cue(a + 0.12, "boom", 1);
    shake(a + 0.15, 22);
  }

  /* ================= full-screen cards ================= */
  const cardFits = [];
  /** chapter card: yellow, a giant number, the title on a wide strip of paper, printed at once so the strip is never empty */
  function chapterCard(x) {
    const d = h("div", "cd", cards);
    const a = x.S;
    const b = x.in0;
    vis(d, a, b + 0.35);
    anim(d, [{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)" }], a, 0.28, { ease: "inOut" });
    anim(d, [{ clipPath: "inset(0% 0 0 0)" }, { clipPath: "inset(0 0 100% 0)" }], b, 0.32, { ease: "inOut", fill: "forwards" });
    const no = h("div", "cd-no", d, String(x.i + 1));
    anim(no, [{ translate: "0 160px", scale: 0.8 }, { translate: "0 0", scale: 1 }], a + 0.05, 0.5, { ease: "springSoft" });
    anim(no, [{ scale: 1 }, { scale: 1.08 }], a + 0.55, b - a, { ease: "linear", fill: "forwards" });
    const st = h("div", "cd-strip", d);
    const tx = h("div", "cd-tx", st);
    // "Item three: the announcement…" / "2. Then it got stranger": the number is already on the card
    let skip = x.tl.tokens.findIndex((t) => /[:.]$/.test(t.w));
    if (skip < 0 || skip > 2) skip = -1;
    const part = { ...x.tl, tokens: x.tl.tokens.slice(skip + 1).map((t, k) => (k ? t : { ...t, w: t.w.charAt(0).toUpperCase() + t.w.slice(1) })) };
    const sp = tokens(tx, part, "cw");
    sp.forEach((s, k) => anim(s, [{ opacity: 0, translate: "0 0.35em" }, { opacity: 1, translate: "0 0" }], a + 0.22 + k * 0.07, 0.16));
    anim(st, [{ translate: `${x.i % 2 ? -W : W}px 0` }, { translate: "0 0" }], a + 0.05, 0.4, { ease: "out" });
    cardFits.push([tx, { min: 60, max: V ? 118 : 132, maxW: V ? 940 : 1560, maxH: V ? 460 : 300 }]);
    cue(a, "whoosh", 0.7);
    cue(a + 0.3, "chime", 0.6);
  }
  /** punch line: fresh paper rises and fills the screen */
  function punch(l, a, b) {
    const d = h("div", "pn", cards);
    vis(d, a, b + 0.35);
    anim(d, [{ translate: `0 ${H}px` }, { translate: "0 0" }], a, 0.3, { ease: "out" });
    anim(d, [{ translate: "0 0" }, { translate: `0 ${-H - 60}px` }], b, 0.32, { ease: "in", fill: "forwards" });
    const tx = h("div", "pn-tx", d);
    tokens(tx, l, "pw").forEach((sp, k) => {
      const tk = l.tokens[k];
      anim(sp, [{ opacity: 0, scale: 1.25 }, { opacity: 1, scale: 1 }], tk.s - 0.06, 0.12);
      if (tk.em) anim(sp, [{ backgroundSize: "0% 100%" }, { backgroundSize: "100% 100%" }], tk.s, 0.22, { ease: "out" });
    });
    anim(tx, [{ scale: 0.97 }, { scale: 1.03 }], a, b - a + 0.3, { ease: "linear" });
    cardFits.push([tx, { min: 64, max: V ? 128 : 136, maxW: V ? 930 : 1560, maxH: V ? 900 : 660 }]);
    cue(a, "whoosh", 0.5);
    cue(l.tokens[0].s, "boom", 0.6);
  }

  const host = K.mascot(stage, { size: 300 });
  host.el.classList.add("rc-host");
  const pip = (t, side, d = 0.6) => (V ? host.place(t, d, 890, 740, 0.62, "springSoft") : host.place(t, d, side === "R" ? 1786 : 122, 940, 0.6, "springSoft"));

  /* ================= cold open: the total, then the receipt ================= */
  {
    const d = h("div", "op", cards);
    vis(d, 0, hookOpen + 0.35);
    h("div", "op-k", d, esc(tr("Total")));
    const f = h("div", "op-n", d);
    const L = HK.lines[0];
    const tk = L.tokens.find((x) => x.em) || L.tokens[0];
    const e = tk.s + 0.55;
    hook((t) => {
      if (t > hookOpen + 1) return;
      const v = Math.round(lerp(21480250, 90000000, easeOut(prog(t, 0, e))));
      f.textContent = "$" + (t >= e ? 90000000 : v).toLocaleString("en-US");
    });
    for (let q = 0; q < 9; q++) cue(0.05 + (q * e) / 9, "tick", 0.45);
    cue(e, "boom", 0.9);
    anim(f, [{ scale: 1 }, { scale: 1.12 }, { scale: 1.05 }], e - 0.03, 0.35);
    h("div", "op-code", d, codeBars(9, V ? 60 : 110));
    anim(d, [{ clipPath: "inset(0% 0 0 0)" }, { clipPath: "inset(0 0 100% 0)" }], hookOpen, 0.32, { ease: "inOut", fill: "forwards" });
    ticket({ side: "R", t0: hookOpen - 0.35, tEnd: HK.end - 0.25, lines: HK.lines, k: tr("Receipt"), kr: B.dateShort });
    const ct = HK.lines.slice(1).flatMap((l) => l.tokens).find((x) => /^cancel/i.test(clean(x.w)));
    if (ct) {
      stamp("R", tr("Cancelled"), ct.s - 0.12, HK.end - 0.1);
      host.react(ct.s + 0.15, "wow", { hold: 1.6 });
    }
    host.place(0, 0.001, V ? 540 : 960, V ? 1240 : 270, V ? 0.95 : 0.001);
    if (V) host.hop(0.3);
    else {
      set(host.el, { opacity: 0 }, 0);
      set(host.el, { opacity: 1 }, hookOpen);
    }
    pip(hookOpen, "R");
  }
  moveTo(-1, "R");

  if (!V) {
    /* channel ident */
    const b0 = HK.end - 0.15;
    const b1 = IT.start - 0.1;
    const d = h("div", "cd id", cards);
    vis(d, b0, b1 + 0.4);
    anim(d, [{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)" }], b0, 0.25, { ease: "inOut" });
    anim(d, [{ clipPath: "inset(0% 0 0 0)" }, { clipPath: "inset(0 0 100% 0)" }], b1, 0.32, { ease: "inOut", fill: "forwards" });
    const st = h("div", "cd-strip", d);
    const tx = h("div", "cd-tx", st, esc(B.channel));
    cardFits.push([tx, { min: 90, max: 230, maxW: 1700, maxH: 260 }]);
    anim(st, [{ translate: "1920px 0" }, { translate: "0 0" }], b0 + 0.05, 0.4, { ease: "out" });
    const se = h("div", "id-se", d, esc(SERIES));
    anim(se, [{ opacity: 0, translate: "0 30px" }, { opacity: 1, translate: "0 0" }], b0 + 0.4, 0.3);
    cue(b0, "whoosh", 0.7);
    cue(b0 + 0.35, "chime", 0.8);

    /* intro (big Pip on yellow), the order, the check: one receipt */
    ticket({ side: "R", t0: IT.start - 0.25, tEnd: BD.start - 0.35, lines: [...IT.lines, ...WS.lines, ...PR.lines], k: SERIES, kr: B.dateShort });
    host.place(HK.end - 0.2, 0.2, 1786, 1300, 0.6).place(b1 - 0.02, 0.01, 1400, 520, 1.7); // below the edge while the name is up
    set(host.el, { opacity: 0 }, b0);
    set(host.el, { opacity: 1 }, b1 + 0.05);
    host.hop(IT.lines[0].start + 0.2);
    if (IT.lines[1]) host.react(IT.lines[1].start + 0.5, "wow", { hold: 1.4 });
    const ray = h("div", "in-ray", bg);
    vis(ray, IT.start - 0.2, WS.start + 0.1);
    loop(ray, [{ rotate: "0deg" }, { rotate: "360deg" }], 0, 40, { ease: "linear" });
    pip(WS.start - 0.15, "R");
    host.morph(WS.start, "search").morph(PR.end - 0.4, "owl");
    tag("R", B.prompt, `$90,000,000`, WS.start + 0.5, PR.start - 0.2);
    cue(WS.start + 0.5, "blip", 0.8);
    stamp("R", tr("Checked"), PR.lines[PR.lines.length - 1].end - 0.75, BD.start - 0.1, { cls: "ok" });

    /* board: the items on this receipt */
    const bs = BD.start - 0.1;
    ticket({ side: "R", t0: bs, tEnd: SEC[0].S - 0.02, lines: BD.lines, k: tr("Receipt"), kr: `${n} ${tr("items")}` });
    const ls = h("div", "bd-ls", mid);
    vis(ls, bs, SEC[0].S + 0.25);
    const six = BD.lines[BD.lines.length - 1].tokens.find((x) => x.em);
    B.sections.forEach((s, k) => {
      const r = h("div", "bd-r", ls, `<b>${pad2(k + 1)}</b><span>${esc(s.label)}</span>`);
      anim(r, [{ opacity: 0, translate: "160px 0" }, { opacity: 1, translate: "0 0" }], bs + 0.15 + k * 0.13, 0.32, { ease: "out" });
      cue(bs + 0.15 + k * 0.13, "tick", 0.5);
      if (six && s.id === "funeral") {
        const hl = h("i", "bd-hl", r);
        anim(hl, [{ scale: "0 1" }, { scale: "1 1" }], six.s - 0.05, 0.25, { ease: "out" });
        host.react(six.s + 0.1, "hmm", { hold: 1.2 });
      }
    });
    host.place(bs, 0.4, 1786, 1300, 0.6);
  }

  /* ================= chapters ================= */
  SEC.forEach((x) => {
    const { s, side } = x;
    const v = s.visual || {};
    moveTo(x.S + 0.1, side);
    chapterCard(x);
    const punchIds = new Set((s.lines || []).filter((l) => l.mood === "punch").map((l) => l.id));
    const said = x.body.filter((l) => !punchIds.has(l.id));
    const punches = x.body.filter((l) => punchIds.has(l.id));
    const p0 = punches.length ? punches[0].start - 0.2 : null;
    ticket({ side, t0: x.in0 - 0.05, tEnd: (p0 ?? x.E - 0.05) + (p0 ? 0.28 : 0), lines: said, k: `${tr("Item")} ${pad2(x.i + 1)}`, kr: s.label });
    // the punch is always the chapter's last word here; earlier ones would cover the pictures
    punches.forEach((l, k) => punch(l, l.start - 0.2, punches[k + 1] ? punches[k + 1].start - 0.2 : x.E - 0.1));
    if (V) host.place(x.S, 0.35, 890, 1330, 0.7, "springSoft");
    else host.place(x.S, 0.4, side === "R" ? 1786 : 122, 1300, 0.6);
    pip(x.in0 + 0.1, side);
    host.morph(x.in0 + 0.2, s.kind === "profile" ? "chart" : x.i % 2 ? "eye" : "search").morph(x.in0 + 2.6, "owl");
    if (p0) {
      if (!V) host.place(p0, 0.4, side === "R" ? 1786 : 134, 930, 0.68, "springSoft");
      host.react(p0 + 0.5, ["wow", "hmm", "fire"][x.i % 3], { hold: 1.3 });
    }

    const key = { watch: "watch-", drivers: "watch-", profile: "fact-", numbers: "stat-" }[s.kind];
    const items = (v.items || (v.facts || []).map((f) => ({ title: f.label, body: f.value })) || []).concat((v.stats || []).map((f) => ({ title: f.big, body: f.small })));
    const at = items.map((it, k) => {
      const l = (s.lines || []).find((q) => q.cue === key + k);
      return l && LINES[l.id] ? LINES[l.id] : null;
    });
    const stopAt = p0 ?? x.E - 0.15;
    items.forEach((it, k) => {
      const L = at[k];
      if (!L) return;
      const em = L.tokens.filter((q) => q.em);
      const idx = x.body.indexOf(L);
      const nl = x.body[idx + 1];
      if (it.icon === "stamp") {
        const w = clean(it.title.split(" ")[0]);
        const hit = L.tokens.find((q) => clean(q.w) === w) || em[0] || L.tokens[0];
        stamp(side, it.title, hit.s - 0.1, Math.min(stopAt, nl ? nl.start + (V ? -0.1 : 0.25) : stopAt));
        host.react(hit.s + 0.15, "wow", { hold: 1.2 });
        return;
      }
      const a = Math.max(x.in0 + 0.35, L.start - 0.05);
      if (s.kind === "profile") return void tag(side, it.title, it.body, a, stopAt, { y: V ? 500 + k * 190 : 120 + k * 235, cls: "opt" + (k ? " b" : ""), rot: k ? "1.5deg" : "-2deg" });
      const nx = at.slice(k + 1).find(Boolean);
      tag(side, it.title, it.body, a, Math.min(stopAt, nx ? nx.start - 0.25 : stopAt, L.end + 0.3));
    });
  });

  /* ================= recap: the total ================= */
  if (RC) {
    moveTo(RC.start - 0.1, rcSide);
    ticket({ side: rcSide, t0: RC.start - 0.05, tEnd: OU.start - 0.3, lines: RC.lines, k: tr("Total"), kr: tr("Items") + " " + n });
    pip(RC.start, rcSide);
    const z = RC.lines[RC.lines.length - 1];
    const em = z.tokens.find((q) => q.em) || z.tokens[0];
    stamp(rcSide, tr("Never released"), em.s, OU.start - 0.2);
  }

  /* ================= outro ================= */
  moveTo(OU.start - 0.15, ouSide);
  ticket({ side: ouSide, t0: OU.start - 0.05, tEnd: total + 2, lines: OU.lines, k: tr("You decide"), kr: B.dateShort });
  if (!V) {
    pip(OU.start, ouSide);
    const all = OU.lines.flatMap((l) => l.tokens.map((q) => ({ ...q, l })));
    const rel = all.find((q) => /^release/.test(clean(q.w)));
    const can = all.find((q) => /^cancel/.test(clean(q.w)));
    if (rel) tag(ouSide, tr("Release it?"), tr("Let the audience decide"), rel.s - 0.1, ctaAt - 0.1, { y: 170, cls: "opt", rot: "-2deg" });
    if (can) tag(ouSide, tr("Cancel it?"), tr("Protect the money"), can.s - 0.1, ctaAt - 0.1, { y: 440, cls: "opt b", rot: "1.5deg" });
  }
  const ctaW = h("div", "rc-cta", stage);
  ctaW.style.left = (V ? 0 : MID[ouSide] - 540) + "px";
  const cta = K.cta(ctaW);
  vis(ctaW, ctaAt, total + 1);
  anim(ctaW, [{ opacity: 0, translate: "0 60px" }, { opacity: 1, translate: "0 0" }], ctaAt, 0.35);
  if (V) host.place(ctaAt, 0.6, 850, 262, 0.8, "springSoft");
  else host.place(ctaAt, 0.6, MID[ouSide], 250, 1.05, "springSoft");
  const subT = (cta.btns.subscribe && cta.btns.subscribe.t) || last.end;
  host.hop(ctaAt + 0.5).morph(subT + 0.1, "check").hop(subT + 0.3).morph(subT + 1.2, "owl");

  /* ================= measure, then schedule what needs layout ================= */
  await K.ready();
  await Promise.all(["600 60px Clash", "700 60px Clash", "500 30px Mono"].map((f) => document.fonts.load(f).catch(() => null)));
  await E.frame();
  cardFits.forEach(([el, o]) => K.fit(el, o));
  stampEls.forEach((el) => K.fit(el, { min: 60, max: V ? 150 : 158, maxW: V ? 940 : 1010, maxH: 420 }));
  tagEls.forEach((el) => K.fit(el, { min: 34, max: V ? 62 : 60, maxW: V ? 640 : 620, maxH: 140 }));
  tickets.forEach(runTicket);
  px.sort((a, b) => a.t - b.t);
  hook((t) => {
    let x = px[0].x;
    for (const m of px) {
      if (m.t > t) break;
      x = lerp(x, m.x, easeInOut(prog(t, m.t, m.t + 0.5)));
    }
    body.style.transform = `translateX(${(x - 30).toFixed(1)}px)`;
  });
  K.ctaBursts(cta, ctaW);
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
