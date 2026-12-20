/*
 * Pip's kids videos (docs/PLAN_KIDS_VIDEOS.md), 16:9 and 9:16.
 * Blocks: hook = Hello, sections = Chant / segment (Who Says That? or Picture Book) / Quiz, outro = Bye.
 * Recipes and zones come from config/kids.json (B.kids.layout): kid-reveal, kid-learn, kid-quiz, kid-chant (long),
 * kid-short (Short). Every element sits inside its zone box; Pip (the pixel owl, K.pipActor) stands in the pip zone
 * and is driven by K.kidDirector (walk in, listen, think, cheer, confused, imitate-<verb>, dance, wave).
 * Real photo cut-outs (white sticker border baked in) and Fluent Emoji 3D icons only: no drawn animals.
 * Everything is time-seeked (E.anim / E.set / E.hook). window.__kidsLayout() reports the boxes for the layout check.
 */
(async function () {
  const { anim, set, hook, cue } = E;
  const { B, T, LINES, h, IMG } = K;
  const V = K.VERTICAL;
  const KD = B.kids || {};
  const ITEMS = KD.items || {};
  const LY = (KD.layout || {})[V ? "short" : "long"] || {};
  const TX = KD.text || { long_px: [64, 80], short_px: [72, 88], name_px: [140, 180], readalong_grow: 1.06 };
  const PIPH = V ? (KD.pip?.short_px || [300])[0] : (KD.pip?.long_px || [300])[0];
  const W = V ? 1080 : 1920, H = V ? 1920 : 1080;
  const stage = K.$("#stage");
  const TOTAL = K.total;
  const CONF = ["#ff8fb8", "#ffd23f", "#4dd2ff", "#7be495", "#b69cff", "#ffffff"];

  /* ---------- helpers ---------- */
  const R = (recipe, zone) => {
    const z = (LY[recipe] || {})[zone];
    if (!z) throw new Error(`kidsbook: no zone ${recipe}.${zone} for ${V ? "short" : "long"}`);
    return { x: z[0], y: z[2], w: z[1] - z[0], h: z[3] - z[2], x1: z[1], y1: z[3] };
  };
  const box = (el, z) => Object.assign(el.style, { left: z.x + "px", top: z.y + "px", width: z.w + "px", height: z.h + "px" });
  const fadeIn = (el, t, d = 0.3) => anim(el, [{ opacity: 0 }, { opacity: 1 }], Math.max(0, t), d, { ease: "outSoft" });
  const fadeOut = (el, t, d = 0.25) => anim(el, [{ opacity: 1 }, { opacity: 0 }], Math.max(0, t), d, { ease: "inOut", fill: "forwards" });
  const popIn = (el, t, d = 0.55) => anim(el, [{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1 }], Math.max(0, t), d, { ease: "spring" });
  const show = (el, a, b, o = {}) => {
    set(el, { opacity: 0 }, 0);
    (o.pop ? popIn : fadeIn)(el, a, o.pop ? 0.55 : 0.3);
    if (b != null && b < TOTAL) fadeOut(el, b - 0.25, 0.25);
  };
  const plain = (s) => String(s || "").replace(/\*\*/g, "");
  const kz = (el, kind, id) => ((el.dataset.kz = kind), (el.dataset.kid = id), el);

  function linesOf(blockId, srcs) {
    const blk = T(blockId);
    return srcs.map((src, i) => {
      const tl = LINES[src.id];
      const nxt = srcs[i + 1] ? LINES[srcs[i + 1].id].start : blk.end;
      return { src, s: tl.start, e: tl.end, next: nxt, text: plain(src.text), tokens: tl.tokens || [], beat: src.beat || "" };
    });
  }

  /** a text card in a zone: the sentence with read-along (colour + 6 % growth on the word being spoken) */
  const fitJobs = [];
  function textCard(parent, zone, l, a, b, o = {}) {
    const card = kz(h("div", "kb-card", parent), "card", o.id || "card");
    box(card, zone);
    const tx = kz(h("div", "kb-text", card), "text", o.id || "text");
    const words = (o.text || l.text).split(/\s+/).filter(Boolean);
    const spans = words.map((w, i) => {
      const sp = h("span", "w", tx);
      sp.textContent = w;
      if (i < words.length - 1) tx.appendChild(document.createTextNode(" "));
      return sp;
    });
    const [lo, hi] = V ? TX.short_px : TX.long_px;
    fitJobs.push(() => {
      let px = o.size || hi;
      tx.style.fontSize = px + "px";
      while (px > lo && (tx.scrollHeight > zone.h - 8 || tx.scrollWidth > zone.w - 8)) tx.style.fontSize = (px -= 4) + "px";
    });
    if (l && l.tokens.length && o.readAlong !== false) {
      const tk = l.tokens;
      spans.forEach((sp, i) => {
        const k = Math.min(tk.length - 1, Math.floor((i * tk.length) / spans.length));
        const s0 = tk[k].s, s1 = Math.max(tk[k].e, s0 + 0.12);
        anim(sp, [{ color: "#23203a", scale: 1 }, { color: "#e8432e", scale: TX.readalong_grow || 1.06, offset: 0.25 }, { color: "#e8432e", scale: TX.readalong_grow || 1.06, offset: 0.75 }, { color: "#23203a", scale: 1 }], s0 - 0.03, s1 - s0 + 0.18, { ease: "linear" });
      });
    }
    show(card, a, b);
    return { card, tx, spans };
  }

  /** a real picture (cut-out PNG with its sticker border, or a photo in a white frame) contained in a zone */
  function picture(parent, zone, slot, a, b, o = {}) {
    const im = IMG[slot];
    const el = kz(h("div", "kb-pic" + (im && /\.png$/i.test(im.src) ? "" : " flat"), parent), "picture", slot || "none");
    box(el, zone);
    if (im) {
      const img = h("img", "", el);
      img.src = im.src;
      img.alt = "";
      if (o.zoom) anim(img, [{ scale: 1 }, { scale: 1.04 }], a, Math.max(1, (b ?? a + 6) - a), { ease: "linear" });
    }
    show(el, a, b, { pop: o.pop });
    if (o.pop) cue(a, "boing", 0.7);
    return el;
  }
  function icon(parent, slot, x, y, s, a, b) {
    if (!IMG[slot]) return null;
    const el = kz(h("div", "kb-icon", parent), "icon", slot);
    Object.assign(el.style, { left: x + "px", top: y + "px", width: s + "px", height: s + "px" });
    const img = h("img", "", el);
    img.src = IMG[slot].src;
    show(el, a, b);
    anim(el, [{ translate: "0 0" }, { translate: `0 ${-14}px` }, { translate: "0 0" }], a, 1.6, { iterations: Math.max(1, Math.ceil(((b ?? TOTAL) - a) / 1.6)), ease: "inOut" });
    return el;
  }
  function habitat(parent, name) {
    const hb = h("div", `kb-hab h-${name || "meadow"}`, parent);
    h("div", "sky", hb);
    const sun = h("div", "sun", hb);
    Object.assign(sun.style, V ? { right: "80px", top: "120px" } : { right: "120px", top: "70px" });
    [[0.08, 0.1], [0.55, 0.06], [0.78, 0.2]].forEach(([fx, fy], i) => {
      const c = h("div", "cloud", hb);
      Object.assign(c.style, { left: W * fx + "px", top: H * fy + "px" });
      anim(c, [{ translate: "0 0" }, { translate: `${(i % 2 ? -1 : 1) * 70}px 0` }], 0, 24 + i * 5, { direction: "alternate", iterations: Infinity, ease: "inOut" });
    });
    const hill = h("div", "hill", hb);
    hill.style.left = "-10%";
    const hill2 = h("div", "hill", hb);
    Object.assign(hill2.style, { right: "-15%", width: "60%" });
    if (/meadow|barn/.test(name)) h("div", "fence", hb).style.bottom = "30%";
    h("div", "ground", hb);
    if (/sea|pond/.test(name)) [0.8, 0.88].forEach((fy) => (h("div", "wave", hb).style.top = H * fy + "px"));
    return hb;
  }
  function sparkles(parent, x, y, t, n = 22) {
    K.burst(parent, x, y, t, { n, dist: 240, size: V ? 22 : 18, sound: false, gravity: 120, colors: CONF, dur: 1.3, z: 5 });
    cue(t, "sparkle", 0.6);
  }
  function scene(a, b) {
    const sc = h("div", "kb-scene", stage);
    set(sc, { opacity: 0 }, 0);
    anim(sc, [{ opacity: 0 }, { opacity: 1 }], Math.max(0, a - (a > 0 ? 0.2 : 0)), a > 0 ? 0.35 : 0.01, { ease: "outSoft" });
    if (b < TOTAL - 0.05) anim(sc, [{ opacity: 1 }, { opacity: 0 }], b - 0.15, 0.3, { ease: "inOut", fill: "forwards" });
    sc.dataset.from = a;
    sc.dataset.to = b;
    return sc;
  }
  const sound = (key, t) => {
    const it = ITEMS[key];
    if (it && it.sound) cue(Math.max(0, t), "file:" + it.sound, 1);
  };

  /* ---------- Pip ---------- */
  const pipLayer = h("div", "", stage);
  pipLayer.style.cssText = "position:absolute;inset:0;z-index:60;pointer-events:none";
  const pip = K.pipActor(pipLayer, { height: PIPH, outfit: "none" });
  const spots = [];
  const beats = [];
  const feet = (z) => ({ x: Math.round(z.x + z.w / 2), y: z.y1, room: Math.max(0, z.h - PIPH) });
  const spot = (t0, z, o = {}) => spots.push({ t0, ...feet(z), look: o.look || 0 });
  const beat = (t0, t1, act) => t1 > t0 && beats.push({ t0, t1, act });

  /* ---------- blocks ---------- */
  const recipeOf = (n) => (V ? "kid-short" : n);
  function buildHello(blk) {
    const sc = scene(0, blk.end);
    const hello = KD.hello || {};
    habitat(sc, hello.habitat || "meadow");
    const ls = linesOf("hook", B.hook || []);
    const rp = recipeOf("kid-learn");
    // the first real picture is on screen by 0:03 (long) / 0:01 (Short): it pops in at 0.3 s
    picture(sc, R(rp, "picture"), hello.image, 0.3, blk.end, { pop: true, zoom: true });
    ls.forEach((l, i) => textCard(sc, R(rp, "text"), l, l.s - 0.15, ls[i + 1] ? ls[i + 1].s - 0.05 : blk.end, { id: `hello-${i}` }));
    spots.push({ t0: 0, x: W + 260, y: R(rp, "pip").y1, room: 0 });
    spot(0.15, R(rp, "pip"), { look: -1 });
    if (ls[0]) beat(ls[0].s, ls[0].e + 0.4, "wave");
    if (ls[1]) beat(ls[1].e, Math.min(blk.end, ls[1].e + 1), "cheer");
  }

  function buildChant(sc, s, blk, ls, o = {}) {
    habitat(sc, o.habitat || "party");
    const rp = recipeOf("kid-chant");
    const tz = V ? R(rp, "text") : R(rp, "text");
    const pz = R(rp, "pip");
    // icons orbit outside the text box (left and right margins), never under Pip
    const icons = (KD.icons || []).slice(0, 4);
    if (!V)
      icons.forEach((slot, k) => {
        const left = k % 2 === 0;
        icon(sc, slot, left ? 100 : 1680, 260 + Math.floor(k / 2) * 230, 140, blk.start + 0.3 + k * 0.15, blk.end);
      });
    const all = ls.map((l) => l.text).join(" ");
    const card = textCard(sc, tz, null, blk.start + 0.1, blk.end, { text: all, readAlong: false, id: o.id || "chant", size: V ? TX.short_px[1] : TX.long_px[1] });
    card.card.classList.add("kb-chant");
    // words bounce in time with the voice
    let wi = 0;
    ls.forEach((l) => {
      const n = l.text.split(/\s+/).filter(Boolean).length;
      for (let k = 0; k < n; k++, wi++) {
        const sp = card.spans[wi];
        if (!sp) continue;
        const tk = l.tokens[Math.min(l.tokens.length - 1, Math.floor((k * l.tokens.length) / n))];
        const t0 = tk ? tk.s : l.s + k * 0.3;
        anim(sp, [{ translate: "0 0", color: "#23203a" }, { translate: "0 -16px", color: "#e8432e", offset: 0.4 }, { translate: "0 0", color: "#23203a" }], t0 - 0.05, 0.42, { ease: "outSoft" });
      }
    });
    spot(blk.start + 0.05, pz);
    beat(blk.start + 0.3, blk.end - 0.2, o.act || "dance");
    return card;
  }

  function buildSegment(sc, s, blk, ls) {
    const v = s.visual || {};
    const key = v.item;
    const it = ITEMS[key] || {};
    habitat(sc, v.habitat);
    const rv = recipeOf("kid-reveal"), rl = recipeOf("kid-learn");
    const clue = ls.find((l) => l.beat === "clue" || l.beat === "page");
    const mistake = ls.find((l) => l.beat === "mistake");
    const reveal = ls.find((l) => l.beat === "reveal");
    const learn = ls.filter((l) => l.beat === "learn");
    const dos = ls.filter((l) => l.beat === "do");
    const R0 = reveal ? reveal.s : blk.start + 1;
    const L0 = learn.length ? learn[0].s - 0.2 : null;
    const D0 = dos.length ? dos[0].s - 0.2 : null;
    const pz = R(rv, "pip");
    spot(blk.start + 0.02, pz, { look: -1 });

    // 1-2. clue / page: a wobbling "?" box in the picture zone; 3 dots count down the think pause
    const bxZ = R(rv, "picture");
    const qb = kz(h("div", "kb-box", sc), "picture", "question-box");
    const side = Math.min(bxZ.w, bxZ.h) * 0.86;
    box(qb, { x: bxZ.x + (bxZ.w - side) / 2, y: bxZ.y + (bxZ.h - side) / 2 + 20, w: side, h: side - 20 });
    h("div", "lid", qb);
    h("b", "", qb).textContent = "?";
    show(qb, blk.start + 0.05, R0 + 0.05);
    for (let t = blk.start + 0.4; t < R0 - 0.4; t += 0.9) anim(qb, [{ rotate: "0deg" }, { rotate: "-4deg" }, { rotate: "4deg" }, { rotate: "0deg" }], t, 0.6, { ease: "inOut" });
    if (clue) {
      if (clue.src.sound) {
        // the real sound plays first (the block's lead was made long enough for it), then Pip asks
        sound(key, Math.max(blk.start + 0.1, clue.s - (it.soundLen || 1.5) - 0.25));
        beat(blk.start + 0.1, clue.e, "listen");
      }
      const tEnd = mistake ? mistake.s - 0.05 : R0 - 0.05;
      textCard(sc, R(rv, "text"), clue, clue.s - 0.15, tEnd, { id: `${s.id}-clue` });
      if (clue.next - clue.e > 1) {
        // think pause: 3 dots on the box count down
        const dots = h("div", "kb-dots", qb);
        Object.assign(dots.style, { left: 0, right: 0, bottom: "40px" });
        const n = 3, span = clue.next - clue.e;
        for (let k = 0; k < n; k++) {
          const d = h("i", "", dots);
          set(d, { opacity: 0.35 }, 0);
          set(d, { opacity: 1, scale: 1.15 }, clue.e + (k * span) / n);
          cue(clue.e + (k * span) / n, "tick", 0.5);
        }
        beat(clue.e, clue.next, "think");
      }
    }
    if (mistake) {
      textCard(sc, R(rv, "text"), mistake, mistake.s - 0.15, R0 - 0.05, { id: `${s.id}-mistake` });
      beat(mistake.s, mistake.e + 0.2, "confused");
    }
    // 3. reveal: the cut-out jumps out of the box, the name letter by letter (first letter in another colour)
    const revEnd = L0 ?? blk.end;
    picture(sc, R(rv, "picture"), it.image, R0 + 0.02, revEnd, { pop: true });
    sparkles(sc, bxZ.x + bxZ.w / 2, bxZ.y + bxZ.h / 2, R0 + 0.1);
    if (reveal) {
      if (reveal.src.sound) sound(key, reveal.e + 0.15);
      beat(R0, Math.min(revEnd, reveal.e + 0.6), "cheer");
      const nameTxt = reveal.src.name || it.name || key;
      if (V) {
        // Short: the name sits in the text card, huge
        const nz = R(rv, "text");
        const nm = kz(h("div", "kb-name", sc), "name", `${s.id}-name`);
        box(nm, nz);
        nm.style.fontSize = TX.name_px[0] + "px";
        [...nameTxt].forEach((ch, k) => {
          const c = h("span", "ch" + (k === 0 ? " first" : ""), nm);
          c.textContent = ch;
          set(c, { opacity: 0 }, 0);
          set(c, { opacity: 1 }, R0 + 0.15 + k * 0.12);
          cue(R0 + 0.15 + k * 0.12, "blip", 0.5);
        });
        show(nm, R0, revEnd);
      } else {
        const nz = R(rv, "name");
        const nm = kz(h("div", "kb-name", sc), "name", `${s.id}-name`);
        box(nm, nz);
        nm.style.fontSize = Math.min(TX.name_px[1], nz.h - 20) + "px";
        [...nameTxt].forEach((ch, k) => {
          const c = h("span", "ch" + (k === 0 ? " first" : ""), nm);
          c.textContent = ch;
          set(c, { opacity: 0 }, 0);
          set(c, { opacity: 1 }, R0 + 0.15 + k * 0.12);
          cue(R0 + 0.15 + k * 0.12, "blip", 0.5);
        });
        show(nm, R0, revEnd);
        textCard(sc, R(rv, "text"), reveal, reveal.s - 0.1, revEnd, { id: `${s.id}-reveal` });
      }
    }
    // 4. learn: the photo in the learn zone (slow zoom), each fact as a read-along sentence; a 2nd photo if named
    if (learn.length) {
      const learnEnd = D0 ?? blk.end;
      let cur = it.image;
      let from = L0;
      learn.forEach((l, k) => {
        const want = l.src.image || cur;
        const to = learn[k + 1] ? learn[k + 1].s - 0.2 : learnEnd;
        if (want !== cur || k === 0) {
          picture(sc, R(rl, "picture"), IMG[want] ? want : cur, from, (learn[k + 1] && (learn[k + 1].src.image || want) !== want) ? to : learnEnd, { zoom: true });
          cur = want;
        }
        textCard(sc, R(rl, "text"), l, l.s - 0.15, to, { id: `${s.id}-learn-${k}` });
        if (!V) beat(l.s, Math.min(l.e, l.s + 1.6), "point-l");
        from = to;
      });
      if (!V) spot(L0, R(rl, "pip"), { look: -1 });
    }
    // 5. do it: Pip imitates the action; the question stays on screen through the pause
    if (dos.length) {
      picture(sc, R(rv, "picture"), it.image, D0, blk.end, {});
      if (!V) spot(D0, pz, { look: -1 });
      const verb = ((v.pip || []).find((p) => /^imitate-/.test(p)) || "imitate-dance").slice(8);
      dos.forEach((l, k) => {
        const to = dos[k + 1] ? dos[k + 1].s - 0.05 : blk.end;
        textCard(sc, R(rv, "text"), l, l.s - 0.15, to, { id: `${s.id}-do-${k}` });
      });
      beat(dos[0].s, blk.end - 0.1, "imitate-" + verb);
      const last = dos[dos.length - 1];
      sparkles(sc, pz.x + pz.w / 2, pz.y + 40, last.s + 0.3);
      cue(last.s + 0.2, "cheer", 0.5);
    }
  }

  function buildQuiz(sc, s, blk, ls) {
    habitat(sc, (s.visual || {}).habitat || "party");
    const rp = recipeOf("kid-quiz");
    const intro = ls[0];
    const qs = ls.filter((l) => l.beat === "quiz" && l.src.options);
    const pz = V ? R(rp, "pip") : R("kid-quiz", "pip");
    // Pip walks in from the right edge along its lane, then rests in its zone
    spots.push({ t0: blk.start, x: W + 240, y: pz.y1, room: 0 });
    spot(blk.start + 0.3, pz, { look: -1 });
    if (intro && !intro.src.options) textCard(sc, V ? R(rp, "text") : R("kid-quiz", "question"), intro, intro.s - 0.15, qs[0] ? qs[0].s - 0.1 : blk.end, { id: `${s.id}-intro` });
    qs.forEach((q, j) => {
      const ans = ls[ls.indexOf(q) + 1];
      const end = qs[j + 1] ? qs[j + 1].s - 0.15 : blk.end;
      textCard(sc, V ? R(rp, "text") : R("kid-quiz", "question"), q, q.s - 0.15, ans ? ans.s - 0.05 : end, { id: `${s.id}-q${j}` });
      if (ans) textCard(sc, V ? R(rp, "text") : R("kid-quiz", "question"), ans, ans.s - 0.1, end, { id: `${s.id}-a${j}` });
      beat(q.e, ans ? ans.s : q.e + 2, "think");
      if (ans) beat(ans.s, Math.min(end, ans.e + 0.5), "cheer");
      const opts = q.src.options || [];
      if (V) {
        // Short: one picture at a time is the rule; the quiz shows the right answer only after the pause
        const it = ITEMS[q.src.answer] || {};
        if (ans) picture(sc, R(rp, "picture"), it.image, ans.s, end, { pop: true });
        return;
      }
      opts.slice(0, 3).forEach((key, k) => {
        const cz = R("kid-quiz", `card${k + 1}`);
        const card = kz(h("div", "kb-qcard", sc), "card", `${s.id}-q${j}-c${k}`);
        box(card, cz);
        const ring = h("div", "ring", card);
        const it = ITEMS[key] || {};
        if (it.image && IMG[it.image]) {
          const pic = kz(h("div", "kb-pic", card), "picture", it.image);
          Object.assign(pic.style, { left: "30px", top: "30px", right: "30px", bottom: "30px", position: "absolute" });
          const img = h("img", "", pic);
          img.src = IMG[it.image].src;
        }
        h("div", "num", card).textContent = String(k + 1);
        show(card, q.s + k * 0.15, end, { pop: true });
        if (ans) {
          if (key === q.src.answer) {
            set(ring, { opacity: 1 }, ans.s);
            anim(card, [{ scale: 1 }, { scale: 1.05 }, { scale: 1 }], ans.s, 0.6, { ease: "spring" });
            sparkles(sc, cz.x + cz.w / 2, cz.y + 60, ans.s + 0.1, 18);
          } else anim(card, [{ opacity: 1 }, { opacity: 0.35 }], ans.s, 0.3, { ease: "inOut", fill: "forwards" });
        }
      });
    });
  }

  function buildBye(blk) {
    const sc = scene(blk.start, TOTAL);
    const ls = linesOf("outro", B.outro || []);
    if (V) {
      habitat(sc, "party");
      const rp = "kid-short";
      const last = KD.byeImage;
      if (last) picture(sc, R(rp, "picture"), last, blk.start + 0.1, TOTAL, { pop: true });
      ls.forEach((l, i) => textCard(sc, R(rp, "text"), l, l.s - 0.15, ls[i + 1] ? ls[i + 1].s - 0.05 : TOTAL, { id: `bye-${i}` }));
      spot(blk.start + 0.02, R(rp, "pip"));
      beat(blk.start + 0.2, TOTAL - 0.2, KD.byePose || "wave");
      return;
    }
    buildChant(sc, null, { start: blk.start, end: TOTAL }, ls, { act: "wave", id: "bye", habitat: "party" });
  }

  /* ---------- assemble ---------- */
  buildHello(T("hook"));
  B.sections.forEach((s, i) => {
    const blk = T(`sec-${i}`);
    const sc = scene(blk.start, blk.end);
    const ls = linesOf(`sec-${i}`, [s.title, ...s.lines]);
    const kind = (s.visual || {}).block;
    if (kind === "chant") buildChant(sc, s, blk, ls, { habitat: (s.visual || {}).habitat || "party", id: s.id });
    else if (kind === "quiz") buildQuiz(sc, s, blk, ls);
    else buildSegment(sc, s, blk, ls);
  });
  buildBye(T("outro"));
  const director = K.kidDirector(pip, { spots, beats, walk: 0.9 });
  window.__kidsPlan = { spots, beats };

  /* ---------- the layout probe (kids plan §7.3): boxes of everything visible at the current frame ---------- */
  const lum = (c) => {
    const m = String(c).match(/[\d.]+/g) || [0, 0, 0];
    const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
    return 0.2126 * f(+m[0]) + 0.7152 * f(+m[1]) + 0.0722 * f(+m[2]);
  };
  const contrastOf = (a, b) => {
    const x = lum(a), y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const visible = (el) => {
    let o = 1;
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === "none" || cs.visibility === "hidden") return 0;
      o *= parseFloat(cs.opacity);
    }
    return o;
  };
  window.__kidsLayout = () => {
    const items = [];
    for (const el of document.querySelectorAll("[data-kz]")) {
      if (visible(el) < 0.5) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const kind = el.dataset.kz;
      const it = { kind, id: el.dataset.kid, box: [r.left, r.right, r.top, r.bottom] };
      if (kind === "text") {
        const cs = getComputedStyle(el);
        it.fontPx = parseFloat(cs.fontSize);
        it.text = el.textContent;
        const bg = getComputedStyle(el.closest(".kb-card") || el).backgroundColor;
        it.contrast = contrastOf(cs.color, bg);
      }
      if (kind === "name") {
        const cs = getComputedStyle(el);
        it.fontPx = parseFloat(cs.fontSize);
        it.text = el.textContent;
        it.contrast = contrastOf(cs.color, cs.backgroundColor);
      }
      if (kind === "picture") {
        const img = el.querySelector("img");
        if (img) {
          const ir = img.getBoundingClientRect();
          it.filled = img.naturalWidth > 0 ? Math.min(1, (ir.width * ir.height) / Math.max(1, r.width * r.height) / 0.5) : 0;
          it.box = [ir.left, ir.right, ir.top, ir.bottom];
        } else it.filled = el.classList.contains("kb-box") ? 1 : 0;
      }
      items.push(it);
    }
    // Pip's real dot box (the visible pose's circles)
    let pipBox = null;
    if (visible(pip.el) >= 0.5) {
      const pose = [...pip.el.querySelectorAll(".pip-pose")].find((p) => p.style.display !== "none");
      if (pose) {
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (const c of pose.querySelectorAll("circle")) {
          const r = c.getBoundingClientRect();
          x0 = Math.min(x0, r.left), x1 = Math.max(x1, r.right), y0 = Math.min(y0, r.top), y1 = Math.max(y1, r.bottom);
        }
        if (x1 > x0) pipBox = [x0, x1, y0, y1];
      }
    }
    return { pip: pipBox, pose: pip.el.dataset.pose, items };
  };

  await K.ready();
  fitJobs.forEach((f) => f());
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
