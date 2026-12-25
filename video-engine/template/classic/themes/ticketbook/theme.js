/* Ticketbook: a keepsake book of a big day. The whole frame is one page, printed like an old cinema ticket in evening colours (plum and
   maroon, an amber glow low down): a row of punched holes divides it, the clip stands on one side, the words on the other.
   ONE clip or picture at a time, large, still in its place for its whole time, at its own shape and speed. The old one is
   drawn off the page in one slow movement and, as it leaves, the next one comes up softly in its place (D seconds together). A new chapter is a whole new page that slides over the
   old one (DP seconds) with the chapter's name on a big torn ticket; the ticket then glides up and stays as the heading.
   16:9: the side of the clip alternates page by page, never inside a page. 9:16: clip above, words below, never on it.
   Same slot on the next line: it simply plays on. [sound b7 1.1 @word +0.4] with [pause 2]: a moment, the words leave, the clip does not
   move, the holes light up softly with how loud that clip really is (images/<slot>.env.json).
   Script rows: "> title | small line | card" a ticket with these words · "> “words” | a fan in Kolkata | quote" a paper slip in italics
   with the speaker's name. “…” inside a caption is set in the same italics, with big quote marks. Image labels: (at: City) · (note: …).
   One engine for both shapes (V = 9:16). Every frame is a pure function of t. */
(async () => {
  const { anim, set, hook, cue, clamp, lerp, rand } = E;
  const { B, T, total, h, esc, IMG } = K;
  const V = !!K.VERTICAL, W = V ? 1080 : 1920, H = V ? 1920 : 1080, TAU = Math.PI * 2;
  const stage = K.$("#stage"); document.body.classList.add(V ? "tb-v" : "tb-h");
  const HEAD = "Fraunces", QUOTE = "P052, 'URW Bookman', Palatino, Fraunces, serif", MAROON = "#5a1226", CREAM = "#fff1dc", AMBER = "#ffc24d";
  const D = 0.85, DP = 0.9, LEAD = 0.5, SINE = "cubic-bezier(.37,0,.63,1)";
  const smooth = (p) => p * p * (3 - 2 * p), sm = (t, a, b) => smooth(clamp((t - a) / (b - a), 0, 1)), ease = (p) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(p, 0, 1));
  await Promise.all([`900 90px ${HEAD}`, "800 60px Outfit", "600 40px Outfit", `italic 700 60px P052`].map((f) => document.fonts.load(f, "Aa8“”").catch(() => null)));
  const off = (w, hh) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(hh)); return [c, c.getContext("2d")]; };
  const cv = h("canvas", "tb-cv qa-skip", stage); cv.width = W; cv.height = H;
  const cx = cv.getContext("2d"), txt = h("div", "tb-txt", stage), [NX, nx] = off(W, H);

  /* ================= pictures ================= */
  const PIC = {}, META = {};
  await Promise.all(Object.keys(IMG).map((s) => new Promise((ok) => { const im = new Image(); im.onload = () => { PIC[s] = im; ok(); }; im.onerror = ok; im.src = IMG[s].src; })));
  const metaOf = (s) => (META[s] ||= (() => { const l = (B.images && B.images[s] && B.images[s].label) || "", g = (k) => { const m = new RegExp(`\\(${k}: ([^)]+)\\)`).exec(l); return m && m[1].trim(); }, at = g("at"), note = g("note"); return at ? at.split(";")[0].trim() : note || ""; })());
  const lenOf = (s) => (K.isClip(s) ? IMG[s].clip.n / IMG[s].clip.fps : 99);
  /** its own shape, whole, never larger than its own pixels (a small photo a third at most) */
  const sizeOf = (s) => { const im = PIC[s], a = im.width / im.height, [mw, mh] = V ? (a > 1.05 ? [1040, 1200] : [1000, 1310]) : a > 1.05 ? [1000, 950] : [760, 950], k = Math.min(mw / im.width, mh / im.height, K.isClip(s) ? 1 : 1.34); return [Math.round(im.width * k), Math.round(im.height * k)]; };

  /* ================= the running order: pages, and on each page its pictures, tickets and words ================= */
  const HK = T("hook"), OU = T("outro"), [IT, WS, PR, BD, RC] = ["intro", "workspace", "prep", "board", "recap"].map((k) => (V ? null : T(k)));
  const SND = {};
  [B.hook, B.intro, B.workspace, B.prep, B.board, ...B.sections.map((s) => [s.title, ...(s.lines || [])]), B.takeaways, B.recap, B.outro].forEach((g) => (g || []).forEach((l) => { if (l && l.sounds) SND[l.id] = l.sounds; }));
  const SEC = B.sections.map((s, i) => {
    const b = T(`sec-${i}`), tl = b.lines.find((l) => s.title && l.id === s.title.id) || b.lines[0], at = {};
    ((s.visual && s.visual.items) || []).forEach((it, k) => (s.lines || []).forEach((q) => { if (q.cue === "watch-" + k) at[q.id] = it; }));
    return { i, tl, body: b.lines.filter((l) => l !== tl), at };
  });
  const norm = (x) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""), noQ = (x) => x.replace(/["“”]/g, "");
  const tokAt = (l, w) => { const k = w && l.tokens.find((x) => norm(x.w).startsWith(norm(w))); return k ? k.s : l.start; };
  const breakOf = (l) => { const s = (SND[l.id] || []).find((x) => /^b\d+$/.test(x.name) && x.gain >= 0.9); return s ? Math.max(l.end + 0.1, tokAt(l, s.word) + (s.at || 0)) : null; };
  const PG = [], caps = [], LIVE = [];
  const em0 = !V && B.intro && B.intro[0] ? IT.lines[0].tokens.filter((k) => k.em).map((k) => k.w).join(" ").replace(/[.!]$/, "") : "", SERIES = B.series || (em0.length < 30 ? em0 : "");
  let side = 1;
  const page = (t, kind, o = {}) => { const p = { t, kind, side, i: PG.length, pics: [], tk: [], ...o }; PG.push(p); return p; };
  const pic = (p, t, slot, o) => { const q = p.pics[p.pics.length - 1]; if (q && q.slot === slot) return; p.pics.push({ t, slot, ...o }); };
  const tick = (p, t, spr, pl) => { const q = p.tk[p.tk.length - 1]; if (q && q.spr === spr && q.pl === pl) return; p.tk.push({ t, spr, pl }); };
  /** several slots on one line follow each other, never side by side; each needs its time, so what does not fit is left out */
  const DROP = [];
  const share = (S, a, b, id) => { let n = S.length; while (n > 1 && (b - a) / n < 1.9) n--; if (n < S.length) DROP.push([id, S.slice(n)]); S = S.slice(0, n); const L = S.map((s) => Math.min(lenOf(s), 8)), sum = L.reduce((x, y) => x + y, 0); let t = a; return S.map((s, i) => { const r = [s, t]; t += (L[i] / sum) * (b - a); return r; }); };
  function runLines(p, L, end, at = {}) {
    let was = false;
    L.forEach((l, k) => {
      const nl = L[k + 1], b = nl ? nl.start - LEAD : end, bare = !p.pics.length && !p.title, t = bare && !k ? p.t - D : l.start - LEAD, ss = K.lineSlots(l.id).filter((s) => PIC[s]);
      const it = at[l.id], quote = it && it.icon === "quote" ? it : null, card = it && !quote ? it : null, S = ss.length > 0;
      if (S) share(ss, t, b, l.id).forEach(([s, a]) => pic(p, a, s)); else pic(p, t, null);
      if (card) tick(p, t, cardOf(card, l), S ? "cardS" : "cardC"); else tick(p, t, p.title || null, S ? "headS" : "headC");
      const m = breakOf(l), br = m ?? (S && b - l.end > 1.6 ? l.end + 0.9 : null); if (br !== null && S && b > br) LIVE.push([br, b]);
      caps.push({ l, p, S, card, quote, a: !p.i && !k ? 0 : Math.max(p.t + (k ? 0 : DP - 0.15), l.start - 0.12, !k && p.kind === "chap" ? t + D * 0.68 : was && !S ? t + D * 0.62 : 0), b: S && br !== null ? (nl ? nl.start - 0.14 : end + 0.04) : m !== null ? Math.min(b, br + 0.3) : nl ? Math.max(l.end + 0.06, nl.start - (at[nl.id] && at[nl.id].icon === "quote" ? 0.28 : 0.12)) : end + 0.04 }); was = S;
    });
  }
  const cards = new Map(), cardOf = (it, l) => { if (!cards.has(it)) { const sp = l.tokens.map((x) => norm(x.w)), ws = (it.body || "").split(/\s+/).filter(Boolean); cards.set(it, { key: "k" + cards.size, text: it.title, small: ws.filter((w) => !sp.includes(norm(w))).length > ws.length * 0.34 ? it.body : "", paper: 1 }); } return cards.get(it); };
  const lastOf = (b) => b.lines[b.lines.length - 1];
  let P = page(-9, "plain"); runLines(P, HK.lines, !V ? HK.end + 0.1 : SEC.length ? titleT(SEC[0], lastOf(HK)) : E0(OU.lines[0], lastOf(HK)));
  if (!V) {
    side = -1; const l0 = IT.lines[0], S0 = HK.end + 0.1, ch = norm(B.channel), pic0 = K.lineSlots(l0.id).some((s) => PIC[s]);
    /* the full-screen name stays until it has been said; a picture on that line comes after it */
    let acc = ""; const said = l0.tokens.find((k) => { acc += norm(k.w); return acc.endsWith(ch); }), rest = [...IT.lines.slice(1), ...WS.lines, ...PR.lines, ...BD.lines], T1 = SEC.length ? titleT(SEC[0], lastOf(BD)) : OU.lines[0].start - 1;
    P = page(S0, "name", { name: { key: "name", text: B.channel, small: SERIES, paper: 0, name: 1 } }); P.tk.push({ t: S0 - D, spr: P.name, pl: "name" });
    const t1 = pic0 && said && l0.end - said.e > 1.2 ? said.e + 0.35 : rest[0].start - LEAD - 0.1;
    caps.push({ l: l0, p: P, name: 1, a: Math.max(S0 + DP - 0.2, l0.start - 0.12), b: t1 + 0.04, n: pic0 && t1 < l0.end ? l0.tokens.indexOf(said) + 1 : 0 });
    P = page(t1, "plain");
    P.tk.push({ t: t1 - D, spr: null, pl: "headS" });
    if (pic0 && t1 < l0.end) { const s = K.lineSlots(l0.id).find((x) => PIC[x]); P.pics.push({ t: t1 - D, slot: s }); caps.push({ l: l0, p: P, S: true, a: t1 + DP - 0.2, b: rest[0].start - 0.12, from: l0.tokens.indexOf(said) + 1, bare: 1 }); }
    if (SERIES && rest.length) P.title = { key: "series", text: SERIES, paper: 0 };
    runLines(P, rest, T1);
  }
  /** a chapter's page starts in the breath before its name is said */
  function titleT(x, prev) { return Math.max(prev.end + 0.25, x.tl.start - 1.15); }
  SEC.forEach((x, i) => {
    side = i % 2 ? -1 : 1; const prev = i ? SEC[i - 1].body[SEC[i - 1].body.length - 1] || SEC[i - 1].tl : lastOf(V ? HK : BD), S = titleT(x, prev), nx1 = SEC[i + 1], lb = x.body[x.body.length - 1] || x.tl;
    P = page(S, "chap", { title: { key: "t" + i, text: noQ(x.tl.tokens.map((k) => k.w).join(" ")).replace(/[.]$/, ""), num: i + 1, paper: 0 } }); P.tk.push({ t: S - D, spr: P.title, pl: "big" });
    runLines(P, x.body, nx1 ? titleT(nx1, lb) : Math.max(lb.end + 0.25, (RC || OU).lines[0].start - DP - 0.1), x.at);
  });
  side = SEC.length % 2 ? -1 : 1;
  function E0(l, prev) { return Math.max(prev.end + 0.25, l.start - DP - 0.1); }
  const lastSec = SEC.length ? SEC[SEC.length - 1].body.slice(-1)[0] || SEC[SEC.length - 1].tl : lastOf(HK);
  P = page(E0((RC || OU).lines[0], lastSec), "plain"); runLines(P, [...(RC ? RC.lines : []), ...OU.lines], total + 2);
  const last = lastOf(OU), begs = last.tokens.some((k) => /^(like|subscri)/i.test(norm(k.w))), open = V && B.ending === "open", lc = caps[caps.length - 1], ctaOn = begs && !open, ctaS = lc.S;
  lc.b = total + 2; lc.last = ctaOn; if (V && ctaOn && ctaS) lc.hide = 1;
  LIVE.forEach((q) => (q[1] = Math.min(q[1], total)));

  PG.forEach((p, i) => {
    p.t1 = PG[i + 1] ? PG[i + 1].t : total + 3; p.d = i ? DP : 0; const S = p.pics.filter((q) => q.slot);
    p.pw = Math.max(V ? 1000 : 733, ...S.map((q) => sizeOf(q.slot)[0]));
    p.px = V ? 1438 : p.side > 0 ? W - 84 - p.pw - 40 : 84 + p.pw + 40; /* the row of holes */
    p.col = V ? [90, 900] : p.side > 0 ? [84, p.px - 44 - 84] : [p.px + 44, W - 84 - p.px - 44];
    p.pics.forEach((q, k) => { const n = p.pics[k + 1]; q.pv = p.pics[k - 1]; q.t1 = n ? n.t : p.t1; if (!q.slot) return; const [w, hh] = sizeOf(q.slot); q.w = w; q.h = hh; q.x = V ? W / 2 : p.side > 0 ? W - 84 - p.pw / 2 : 84 + p.pw / 2; q.y = V ? (hh > 1200 ? 755 : 700) : H / 2; q.top = V && !k && p.kind === "chap"; K.useClip(q.slot, Math.max(q.t, p.t, 0), Math.min(total + 1, q.t1 + (n ? D : DP) + 0.02), true); });
    if (i) cue(p.t + 0.05, "whoosh", 0.1);
  });
  window.__clips = PG.flatMap((p) => p.pics.filter((q) => q.slot).map((q) => ({ slot: q.slot, t: +Math.max(0, q.t, p.t).toFixed(2), end: +q.t1.toFixed(2), have: +lenOf(q.slot).toFixed(2), page: p.i })));
  window.__dropped = DROP; DROP.forEach(([id, s]) => console.warn(`ticketbook: line ${id} is too short for all its pictures, left out: ${s.join(", ")}`));

  /* ================= how loud the clip is, very smooth, only while it has the room to itself ================= */
  const NF = Math.ceil(total * 30) + 120, LV = new Float32Array(NF);
  { let y = 0; const X = new Float32Array(NF); PG.forEach((p) => p.pics.forEach((q) => { if (!q.slot) return; const e = K.isClip(q.slot) && IMG[q.slot].clip.env, a = Math.max(q.t, p.t, 0); for (let f = Math.ceil(a * 30); f < Math.min(NF, q.t1 * 30); f++) { const g = e && e[Math.floor(f - a * 30)]; X[f] = g ? [...g].reduce((s, d) => s + parseInt(d, 16), 0) / (15 * g.length) : 0.45; } }));
    for (let f = 0; f < NF; f++) { const t = f / 30, g = LIVE.reduce((m, [a, b]) => Math.max(m, sm(t, a - 0.1, a + 0.6) * (1 - sm(t, b - 0.2, b + 0.6))), 0), x = X[f] * g; y += (x - y) * (x > y ? 0.12 : 0.045); LV[f] = y; } }
  const lvAt = (t) => { const f = clamp(t * 30, 0, NF - 2), i = f | 0; return lerp(LV[i], LV[i + 1], f - i); };

  /* ================= the printed page ================= */
  const TINT = [["#2c1029", "#571a35", "#a8481f"], ["#34101f", "#65202c", "#b45520"], ["#2a1233", "#532047", "#a94a2a"], ["#3a1218", "#702a22", "#bd6322"], ["#2b0f24", "#5f1c3a", "#b5521f"], ["#301028", "#6a2433", "#c0691f"]];
  const BGS = {}, hex = (s, a) => `rgba(${parseInt(s.slice(1, 3), 16)},${parseInt(s.slice(3, 5), 16)},${parseInt(s.slice(5, 7), 16)},${a})`;
  const grain = (c, w, hh, seed, a, n) => { const r = rand(seed); for (let i = 0; i < n; i++) { c.fillStyle = r() > 0.5 ? `rgba(255,236,205,${a * r()})` : `rgba(20,4,10,${a * r()})`; c.fillRect(r() * w, r() * hh, 1 + r() * 2, 1 + r() * 2); } };
  const bgOf = (p) => (BGS[p.i] ||= (() => {
    const [q, g] = off(W, H), [a, b, c] = TINT[p.i % TINT.length], L = g.createLinearGradient(0, 0, 0, H); L.addColorStop(0, a); L.addColorStop(0.62, b); L.addColorStop(1, b); g.fillStyle = L; g.fillRect(0, 0, W, H);
    g.save(); g.translate(W / 2, H * 1.12); g.scale(1, V ? 0.42 : 0.4); const R = g.createRadialGradient(0, 0, 0, 0, 0, W * 0.78); R.addColorStop(0, hex(c, 0.95)); R.addColorStop(0.5, hex(c, 0.42)); R.addColorStop(1, hex(c, 0)); g.fillStyle = R; g.fillRect(-W, -W * 2, 2 * W, 4 * W); g.restore();
    /* the fine printed waves of a ticket, along its top and foot */
    g.lineWidth = 1.2; for (const [y0, n, s] of [[0, 9, 1], [H, 13, -1]]) for (let i = 0; i < n; i++) { g.strokeStyle = `rgba(255,214,150,${0.13 * (1 - i / n)})`; g.beginPath(); for (let x = 0; x <= W; x += 8) { const y = y0 + s * (8 + i * 7 + 7 * Math.sin(x / 46 + i * 0.55) * Math.cos(x / 210 + i * 0.2)); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    grain(g, W, H, 11 + p.i, 0.09, 9000); return q;
  })());
  const BITE = (() => { const [q, g] = off(W, H); g.beginPath(); for (let y = 24; y < H; y += 48) for (const x of [-3, W + 3]) { g.moveTo(x + 15, y); g.arc(x, y, 15, 0, TAU); } g.fillStyle = "#180712"; g.fill(); return q; })();
  const GLOW = (() => { const [q, g] = off(256, 256), G = g.createRadialGradient(128, 128, 0, 128, 128, 128); [[0, 1], [0.35, 0.5], [0.7, 0.13], [1, 0]].forEach(([s, a]) => G.addColorStop(s, `rgba(255,178,84,${a})`)); g.fillStyle = G; g.fillRect(0, 0, 256, 256); return q; })();
  const glow = (c, x, y, rx, ry, a) => { if (a < 0.004) return; c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = Math.min(1, a); c.drawImage(GLOW, x - rx, y - ry, 2 * rx, 2 * ry); c.restore(); };
  /* a few specks of warm light, very slow: the page is never dead, and never louder than the clip */
  const MOTE = (() => { const r = rand(41); return Array.from({ length: V ? 16 : 22 }, () => ({ x: r(), y: r(), z: 5 + r() * 12, v: 0.006 + r() * 0.008, p: r() * TAU })); })();
  const motes = (c, t) => { for (const m of MOTE) { const y = (((m.y - t * m.v) % 1) + 1) % 1; glow(c, m.x * W + Math.sin(t * 0.25 + m.p) * 22, y * H, m.z, m.z, 0.42 * Math.sin(Math.PI * y) * (0.65 + 0.35 * Math.sin(t * 0.7 + m.p))); } };
  /** the row of holes between clip and words; while the clip is heard they light up from the middle */
  function holes(c, t, p, a) {
    if (a <= 0.01) return; const v = lvAt(t), N = V ? 27 : 29, L = V ? W : H, st = L / N; c.save();
    for (let i = 0; i < N; i++) { const u = (i + 0.5) * st, x = V ? u : p.px, y = V ? p.px : u, d = Math.abs(i - (N - 1) / 2) / (N / 2), on = clamp(v * 2.1 - d * 0.95 + 0.1, 0, 1) * clamp(v * 9, 0, 1); c.globalAlpha = a; c.fillStyle = "rgba(20,5,14,.62)"; c.beginPath(); c.arc(x, y, 5.5, 0, TAU); c.fill(); c.strokeStyle = "rgba(255,214,150,.2)"; c.lineWidth = 1.2; c.stroke(); if (on > 0.01) { c.globalAlpha = a * on; c.fillStyle = "#ffd98f"; c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill(); glow(c, x, y, 26, 26, 0.75 * on * a); } }
    c.restore();
  }

  /* ================= a picture on the page ================= */
  const MASK = {}, maskOf = (w, hh, F) => (MASK[`${w}|${hh}|${F}`] ||= (() => { const [q, g] = off(w, hh); g.filter = `blur(${F / 2}px)`; g.beginPath(); g.roundRect(F, F, w - 2 * F, hh - 2 * F, F); g.fill(); return q; })());
  const HALO = {}, haloOf = (s) => (HALO[s] ||= (() => { const im = PIC[s], w = 90, hh = (w * im.height) / im.width, M = 34, [q, g] = off(w + 2 * M, hh + 2 * M); g.filter = "blur(11px) saturate(1.25)"; g.drawImage(im, M, M, w, hh); return { q, m: M / w }; })());
  const SHD = {}, shdOf = (w, hh) => (SHD[`${w}|${hh}`] ||= (() => { const k = 0.25, M = 24, [q, g] = off(w * k + 2 * M, hh * k + 2 * M); g.filter = "blur(8px)"; g.fillStyle = "#12030b"; g.fillRect(M, M, w * k, hh * k); return { q, m: M / k }; })());
  const [PN, pn] = off(1100, 1240);
  function picture(c, t, q, dx = 0, dy = 0, rot = 0, a = 1) {
    if (a <= 0) return; const im = K.clipFrame(q.slot, t) || PIC[q.slot], { w, h: hh } = q, o = haloOf(q.slot), m = o.m * w, s = shdOf(w, hh);
    pn.globalCompositeOperation = "copy"; pn.imageSmoothingQuality = "high"; pn.drawImage(im, 0, 0, w, hh); pn.globalCompositeOperation = "destination-in"; pn.drawImage(maskOf(w, hh, K.isClip(q.slot) ? 7 : 4), 0, 0);
    c.save(); c.translate(q.x + dx, q.y + dy); if (rot) c.rotate(rot); c.globalAlpha = a * 0.34; c.drawImage(o.q, -w / 2 - m, -hh / 2 - m, w + 2 * m, hh + 2 * m); c.globalAlpha = a * 0.6; c.drawImage(s.q, -w / 2 - s.m, -hh / 2 - s.m + 14, w + 2 * s.m, hh + 2 * s.m); c.globalAlpha = a; c.drawImage(PN, 0, 0, w, hh, Math.round(-w / 2), Math.round(-hh / 2), w, hh); c.restore();
  }

  /* ================= tickets ================= */
  const [, ms] = off(4, 4), wid = (s, z) => { ms.font = `900 ${z}px ${HEAD}`; return ms.measureText(s).width; };
  const split = (words, n) => { let best = null; const go = (i, k, acc) => { if (k === 1) { const L = [...acc, words.slice(i).join(" ")], w = Math.max(...L.map((l) => wid(l, 100))); if (!best || w < best.w) best = { L, w }; return; } for (let j = i + 1; j <= words.length - k + 1; j++) go(j, k - 1, [...acc, words.slice(i, j).join(" ")]); }; go(0, n, []); return best; };
  const DIM = (s) => (s.name ? [1580, 470] : V ? [980, 440] : [1240, 420]);
  const SPR = {}, sprOf = (s) => (SPR[s.key] ||= (() => {
    const [w, hh] = DIM(s), M = 46, [q, g] = off(w + 2 * M, hh + 2 * M), st = V ? 150 : 176, r = rand(77 + s.key.length * 13 + (s.num || 0) * 31 + s.text.length); g.translate(M, M);
    const path = () => { g.beginPath(); const R = 30, N = 17; g.moveTo(R, 0); g.lineTo(st - N, 0); g.arc(st, 0, N, Math.PI, 0, true); g.lineTo(w - 14, 0); let y = 0; while (y < hh) { y = Math.min(hh, y + 9 + r() * 15); g.lineTo(w - 4 - r() * 17, y); } g.lineTo(w - 14, hh); g.lineTo(st + N, hh); g.arc(st, hh, N, 0, Math.PI, true); g.lineTo(R, hh); g.arc(0, hh, R, 0, -Math.PI / 2, true); g.lineTo(0, R); g.arc(0, 0, R, Math.PI / 2, 0, true); g.closePath(); };
    const r0 = path; g.save(); g.shadowColor = "rgba(14,2,8,.6)"; g.shadowBlur = 30; g.shadowOffsetY = 12; const G = g.createLinearGradient(0, 0, w, hh); (s.paper ? ["#ffd694", "#f6b765"] : ["#fdebc8", "#f4cd8e"]).forEach((c, i) => G.addColorStop(i, c)); g.fillStyle = G; r0(); g.fill(); g.restore();
    g.save(); g.globalCompositeOperation = "source-atop"; grain(g, w, hh, 5, 0.16, 2600); g.strokeStyle = "rgba(120,40,30,.10)"; g.lineWidth = 1.2; for (let i = 0; i < 11; i++) { g.beginPath(); for (let x = st; x <= w; x += 8) { const y = hh * 0.5 + (i - 5) * 13 + 26 * Math.sin(x / 74 + i * 0.32); x === st ? g.moveTo(x, y) : g.lineTo(x, y); } g.stroke(); } g.restore();
    g.strokeStyle = "rgba(90,18,38,.62)"; g.lineWidth = 3; g.beginPath(); g.roundRect(st + 24, 22, w - st - 66, hh - 44, 10); g.stroke(); g.lineWidth = 1.4; g.beginPath(); g.roundRect(st + 32, 30, w - st - 82, hh - 60, 6); g.stroke();
    g.fillStyle = "rgba(60,10,26,.75)"; for (let y = 32; y < hh - 24; y += 19) { g.beginPath(); g.arc(st, y, 3.6, 0, TAU); g.fill(); }
    g.fillStyle = MAROON; g.textAlign = "center"; g.textBaseline = "middle";
    if (s.num) { g.font = `800 ${V ? 112 : 128}px Outfit`; g.fillText(String(s.num), st / 2 - 3, hh / 2 + 8); } star(g, st / 2 - 3, s.num ? 62 : hh / 2, s.num ? 17 : 40); if (s.num) star(g, st / 2 - 3, hh - 62, 17);
    const words = s.text.split(/\s+/), bx = st + 24 + (w - st - 66) / 2, bw = w - st - 150, bh = hh - (s.small ? 176 : 104); let best = null; for (let n = 1; n <= Math.min(3, words.length); n++) { const { L, w: lw } = split(words, n), z = Math.min(s.name ? 250 : 190, (100 * bw) / lw, bh / (n * 0.98)); if (!best || z > best.z * 1.04) best = { L, z }; }
    const { L, z } = best, y0 = (s.small ? hh / 2 - 34 : hh / 2) - ((L.length - 1) * z * 0.98) / 2; g.font = `900 ${z}px ${HEAD}`; L.forEach((l, i) => g.fillText(l, bx, y0 + i * z * 0.98 + z * 0.04));
    if (s.small) { let k = s.name ? 60 : 52; g.font = `700 ${k}px Outfit`; const sw = g.measureText(s.small).width; if (sw > bw) k *= bw / sw; g.font = `700 ${k}px Outfit`; g.fillStyle = "#9c2f1e"; g.fillText(s.small, bx, hh - 72); }
    return { q, w: w + 2 * M, h: hh + 2 * M };
  })());
  function star(g, x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, k = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } g.closePath(); g.fill(); }
  /** where a ticket lies: middle x, y and its size */
  function placeOf(pl, p) {
    const s = p.side, hx = (w) => (s > 0 ? 84 + w / 2 : W - 84 - w / 2);
    if (V) return { big: [540, 690, 1], headS: [396, 1752, 0.31], headC: [540, 420, 0.8], cardS: [468, 1756, 0.46], cardC: [540, 640, 1], name: [540, 690, 1] }[pl];
    const kH = Math.min(0.56, p.col[1] / 1240), kC = Math.min(0.72, p.col[1] / 1240); return { big: [W / 2, 520, 1.12], headS: [hx(1240 * kH), 226, kH], headC: [W / 2, 226, 0.56], cardS: [hx(1240 * kC), 254, kC], cardC: [W / 2, 378, 1], name: [W / 2, 312, 1] }[pl];
  }
  const TILT = -0.012;
  function ticket(c, spr, [x, y, k], dx = 0, rot = 0, a = 1) { if (a <= 0) return; const s = sprOf(spr); c.save(); c.globalAlpha = a; c.imageSmoothingQuality = "high"; c.translate(x + dx, y); c.rotate(TILT + rot); c.scale(k, k); c.drawImage(s.q, -s.w / 2, -s.h / 2); c.restore(); }
  function tickets(c, t, p) {
    let j = p.tk.length - 1; while (j > 0 && p.tk[j].t > t) j--; const q = p.tk[j]; if (!q) return; const pv = p.tk[j - 1], e = ease((t - q.t) / D), to = placeOf(q.pl, p), out = -p.side;
    const away = (pl, spr) => out * ((out < 0 ? pl[0] : W - pl[0]) + (DIM(spr)[0] / 2 + 80) * pl[2]);
    if (!pv || e >= 1) { if (q.spr) ticket(c, q.spr, to); return; }
    if (pv.spr && pv.spr === q.spr) { const a = placeOf(pv.pl, p); return ticket(c, q.spr, to.map((v, i) => lerp(a[i], v, e))); }
    if (q.spr) pv.spr ? ticket(c, q.spr, to, 0, 0, sm(t, q.t + D * 0.5, q.t + D)) : ticket(c, q.spr, to, away(to, q.spr) * (1 - e));
    if (pv.spr) { const a = placeOf(pv.pl, p); const still = V && /S$/.test(pv.pl); ticket(c, pv.spr, a, still ? 0 : away(a, pv.spr) * e, still ? 0 : out * 0.05 * e, 1 - sm(t, q.t + D * 0.06, q.t + D * 0.5)); }
  }

  /* ================= one page at time t ================= */
  function drawPage(c, t, p) {
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.drawImage(bgOf(p), 0, 0); const v = lvAt(t);
    glow(c, W / 2, H * 1.02, W * 0.75, H * 0.34, 0.1 + 0.05 * Math.sin(t * 0.55 + p.i) + 0.25 * v); motes(c, t);
    let j = p.pics.length - 1; while (j > 0 && p.pics[j].t > t) j--; const q = p.pics[j], first = q && p.pics[0].t > t; if (!q) return tickets(c, t, p);
    const e = first ? 0 : ease((t - q.t) / D), pv = q.pv, on = q.slot ? 1 : 0, was = pv && pv.slot ? 1 : 0; holes(c, t, p, lerp(was, on, e));
    if (on && !first) glow(c, q.x, q.y, q.w * 0.95, q.h * 0.72, (0.13 + 0.03 * Math.sin(t * 0.7) + 0.3 * v) * (was ? 1 : e));
    tickets(c, t, p); if (first) return; const far = (x) => p.side * ((p.side > 0 ? W - x.x : x.x) + x.w / 2 + 90);
    if (on) { if ((e >= 1 && !q.top) || was || t > q.t + D * 1.05) picture(c, t, q, 0, 0, 0, was ? sm(t, q.t + D * 0.6, q.t + D * 1.12) : 1); else if (q.top) picture(c, t, q, 0, 0, 0, sm(t, q.t + D * 0.5, q.t + D * 1.05)); else picture(c, t, q, far(q) * (1 - e)); }
    if (was && e < 1) picture(c, t, pv, far(pv) * e, 0, p.side * 0.035 * e, 1 - sm(t, q.t + D * 0.4, q.t + D * 0.64));
  }
  function frame(t) {
    let k = PG.length - 1; while (k > 0 && PG[k].t > t) k--; const p = PG[k], e = p.d ? ease((t - p.t) / p.d) : 1; cx.setTransform(1, 0, 0, 1, 0, 0);
    if (e >= 1) { drawPage(cx, t, p); cx.drawImage(BITE, 0, 0); return; }
    drawPage(cx, t, PG[k - 1]); cx.drawImage(BITE, 0, 0); cx.fillStyle = `rgba(20,5,14,${0.5 * e})`; cx.fillRect(0, 0, W, H);
    nx.setTransform(1, 0, 0, 1, 0, 0); drawPage(nx, t, p); nx.globalAlpha = 1; nx.globalCompositeOperation = "destination-out"; nx.drawImage(BITE, 0, 0); nx.globalCompositeOperation = "source-over";
    const x = (W + 20) * (1 - e), G = cx.createLinearGradient(x - 90, 0, x + 14, 0); G.addColorStop(0, "rgba(14,2,8,0)"); G.addColorStop(1, "rgba(14,2,8,.6)"); cx.fillStyle = G; cx.fillRect(x - 90, 0, 104, H); cx.drawImage(NX, x, 0); if (x < 30) { cx.globalAlpha = 1 - x / 30; cx.drawImage(BITE, 0, 0); cx.globalAlpha = 1; }
  }

  /* ================= words ================= */
  const vis = (el, a, b) => { set(el, { visibility: "hidden" }, 0); set(el, { visibility: "visible" }, Math.max(0, a)); set(el, { visibility: "hidden" }, b); }, fits = [];
  /** the free part of the page for the words: x, y, w, h */
  function zone(o) {
    const { p, S, card, quote, name } = o, hd = !!p.title && !o.bare; if (name) return [260, 812, 1400, 200];
    if (V) return S ? (quote ? [70, 1336, 940, 330] : [90, 1452, 900, card ? 190 : 208]) : card ? [90, 900, 900, 420] : o.last ? [90, 460, 900, 460] : [90, hd ? 640 : 420, 900, hd ? 720 : 900];
    if (S) return [p.col[0], card ? 424 : hd ? 366 : 130, p.col[1], (o.last ? 560 : 866) - (card ? 424 : hd ? 366 : 130)];
    return card ? [230, 630, 1460, 250] : o.last ? [230, 200, 1460, 380] : [quote ? 270 : 210, hd ? 370 : 170, quote ? 1380 : 1500, 870 - (hd ? 370 : 170)];
  }
  const QMARK = /[“”"]/;
  /** the words of a line, those between “ and ” in a run of their own */
  function runs(l, from = 0, to = 0) { const R = []; let q = false; l.tokens.forEach((tk, i) => { if (i < from || (to && i >= to)) return; const o = /^[^\p{L}\p{N}]*["“]/u.test(tk.w), c = /["”][^\p{L}\p{N}]*$/u.test(tk.w), qq = q || o; let r = R[R.length - 1]; if (!r || r.q !== qq) R.push((r = { q: qq, k: [] })); r.k.push(tk); if (o) q = true; if (c && !(o && noQ(tk.w).trim() === "")) q = false; }); return R; }
  /** a word is faint until it is said */
  const word = (par, tk, a, w = noQ(tk.w)) => { const s = h("span", "cw" + (tk.em ? " em" : ""), par); s.textContent = w; anim(s, [{ opacity: 0.2 }, { opacity: 1 }], Math.max(tk.s - 0.06, a), 0.22, { ease: "linear" }); if (tk.em) { const u = h("i", "ln", s); anim(u, [{ scale: "0 1" }, { scale: "1 1" }], Math.max(tk.s, a), 0.45, { ease: SINE }); } par.appendChild(document.createTextNode(" ")); return s; };
  function paper(el, seed) { const w = el.offsetWidth, hh = el.offsetHeight, c = document.createElement("canvas"), M = 40, r = rand(seed); c.width = w + 2 * M; c.height = hh + 2 * M; c.className = "qp qa-skip"; const g = c.getContext("2d"); g.translate(M, M); const p = new Path2D(); p.moveTo(0, 4); for (let x = 0; x < w; ) { x = Math.min(w, x + 40 + r() * 60); p.lineTo(x, r() * 5); } p.lineTo(w, hh - 8); for (let x = w; x > 0; ) { x = Math.max(0, x - 8 - r() * 16); p.lineTo(x, hh - 2 - r() * 15); } p.closePath(); g.save(); g.shadowColor = "rgba(14,2,8,.55)"; g.shadowBlur = 28; g.shadowOffsetY = 12; const G = g.createLinearGradient(0, 0, 0, hh); G.addColorStop(0, "#fff8ea"); G.addColorStop(1, "#fbe6c4"); g.fillStyle = G; g.fill(p); g.restore(); g.save(); g.clip(p); grain(g, w, hh, seed, 0.12, 1800); g.restore(); el.prepend(c); }
  caps.forEach((o, n) => {
    if (o.hide) return; const { l, p, S, quote } = o, Z = zone(o), el = h("div", `cap ${S && !V ? "cS" : "cC"}${o.name ? " nm" : ""}`, txt); Object.assign(el.style, { left: Z[0] + "px", top: Z[1] + "px", width: Z[2] + "px", height: Z[3] + "px" });
    let a = o.a; const b = o.b, R = runs(l, o.from || 0, o.n || 0); vis(el, quote ? a - 0.5 : a, b + (quote ? 0.5 : 0.02));
    if (quote) {
      /* a paper slip with somebody else's words; if the host reads them out they light up with the voice, and his own words stand above, small */
      const qw = noQ(quote.title).split(/\s+/).filter(Boolean), sp = l.tokens.map((x) => norm(x.w)), i0 = sp.findIndex((_, i) => qw.slice(0, 3).every((w, k) => sp[i + k] === norm(w))), hit = i0 >= 0 && qw.every((w, k) => sp[i0 + k] === norm(w)), host = hit ? l.tokens.filter((_, i) => i < i0 || i >= i0 + qw.length) : l.tokens;
      a = Math.max(p.t, S ? a - 0.2 : a); const box = h("div", "qx", el); let ld = null;
      if (host.length) { ld = h("div", "cap-t ld", box); host.forEach((tk) => word(ld, tk, o.a)); vis(ld, o.a, b + 0.5); }
      const c = h("div", "qc", box); h("span", "qm", c, "“"); const qt = h("div", "qt", c); if (hit) qw.forEach((w, k) => word(qt, l.tokens[i0 + k], o.a, w)); else qt.textContent = qw.join(" "); h("span", "qm e", qt, "”"); if (quote.body) h("div", "qn", c, `<i></i>${esc(quote.body)}`);
      const w0 = p.side > 0 ? -1 : 1, far = `${w0 * 320}px 0`; if (a > 0) anim(c, [{ translate: far, opacity: 0 }, { opacity: 1, offset: 0.6 }, { translate: "0 0", opacity: 1 }], a, 0.7, { ease: "cubic-bezier(.22,.7,.3,1)" }); if (b < total) { anim(c, [{ translate: "0 0", opacity: 1 }, { translate: far, opacity: 0 }], Math.max(l.end + 0.02, b - 0.42), 0.45, { ease: SINE, fill: "forwards" }); if (ld) anim(ld, [{ opacity: 1 }, { opacity: 0 }], Math.max(l.end + 0.02, b - 0.42), 0.25, { ease: "linear", fill: "forwards" }); }
      fits.push({ box, w: Z[2], h: Z[3], max: V ? (S ? 76 : 118) : S ? 88 : 140, paper: [c, 900 + n] }); return;
    }
    const tx = h("div", "cap-t", el); R.forEach((r) => { const s = h("span", r.q ? "qu" : R.length > 1 ? "ho" : "", tx); if (r.q) h("span", "qm", s, "“"); r.k.forEach((tk) => word(s, tk, a)); if (r.q) { s.lastChild.remove(); h("span", "qm e", s, "”"); } });
    if (a > 0.2) anim(tx, [{ opacity: 0 }, { opacity: 1 }], a, 0.25, { ease: "linear" }); if (b < total) anim(tx, [{ opacity: 1 }, { opacity: 0 }], b - 0.24, 0.24, { ease: "linear", fill: "forwards" });
    fits.push({ box: tx, w: Z[2], h: Z[3], max: o.name ? 66 : V ? (S ? 96 : 128) : S ? 112 : o.card ? 84 : 138 });
  });

  /* the channel, small, always there, on the side of the words */
  (V ? [1] : [1, -1]).forEach((s) => { const el = h("div", `tb-id ${s > 0 ? "l" : "r"}`, stage, `<b>${esc(B.channel)}</b>`); let was = null; PG.forEach((p) => { const on = V || (p.kind !== "name" && p.side === s), a = Math.max(0, p.t); if (was === null) set(el, { opacity: on ? 1 : 0 }, 0); else if (on !== was) anim(el, [{ opacity: on ? 0 : 1 }, { opacity: on ? 1 : 0 }], on ? a + DP - 0.1 : a, 0.3, { ease: "linear", fill: "forwards" }); was = on; }); });
  /* the place or the maker of a picture, only when the script gives one: beside Pip, off the picture */
  const LC = []; PG.forEach((p) => p.pics.forEach((q) => { const m = q.slot && metaOf(q.slot); if (!m || (V && caps.some((o) => o.card && o.p === p && o.S && o.l.start > q.t && o.l.start < q.t1))) return; const a = Math.max(0, q.t < p.t ? p.t + DP - 0.1 : q.t + 0.5), z = LC[LC.length - 1]; if (z && z.m === m && z.p === p && a - z.b < 1.2) z.b = q.t1; else LC.push({ m, a, b: q.t1, p }); }));
  LC.forEach((x) => { if (x.b - x.a < 0.6) return; const el = h("div", `loc ${x.p.side > 0 || V ? "l" : "r"}${V && x.p.title ? " t" : ""}`, txt, `<i></i><b>${esc(x.m)}</b>`); if (!V) el.style.maxWidth = x.p.col[1] - 190 + "px"; vis(el, x.a, x.b + 0.3); anim(el, [{ opacity: 0 }, { opacity: 1 }], x.a, 0.35, { ease: "linear" }); if (x.b < total) anim(el, [{ opacity: 1 }, { opacity: 0 }], x.b, 0.28, { ease: "linear", fill: "forwards" }); });

  /* ================= like, subscribe ================= */
  const n0 = E.cues.length, ctaW = h("div", `tb-cta ${ctaS ? "cS" : "cC"}`, stage), cta = K.cta(ctaW), ctaAt = last.start - 0.1; if (!ctaOn) { E.cues.splice(n0); ctaW.style.display = "none"; }
  if (!V && ctaS) { ctaW.style.left = P.col[0] + "px"; ctaW.style.width = P.col[1] + "px"; }
  vis(ctaW, ctaAt, total + 2); anim(ctaW, [{ opacity: 0 }, { opacity: 1 }], ctaAt, 0.5, { ease: "linear" });

  /* ================= Pip: always the original, in the lower corner on the side of the words ================= */
  const host = K.mascot(stage, { size: 300 }); host.el.classList.add("tb-host");
  const spot = (p) => (V ? [136, 1752, 0.52] : p.kind === "name" ? [W / 2, 694, 0.7] : [p.side > 0 ? 84 + 78 : W - 84 - 78, 954, 0.52]);
  host.place(-0.02, 0.001, ...spot(PG[0]));
  PG.forEach((p, i) => { if (!i || (V && 1)) return; const a = spot(PG[i - 1]), b = spot(p); if (String(a) === String(b)) return; host.place(p.t - 0.05, 0.35, a[0], a[1], 0.001); host.place(p.t + DP - 0.3, 0.001, b[0], b[1], 0.001); host.place(p.t + DP - 0.25, 0.5, ...b, "outSoft"); });
  if (!V) host.hop(IT.lines[0].start + 0.6); host.react(last.start + 0.4, "love", { hold: 1.6 });

  await K.ready(); await E.frame();
  fits.forEach(({ box, w, h: hh, max, paper: pp }) => { let lo = 30, hi = max; const ok = (z) => { box.style.fontSize = z + "px"; return box.scrollWidth <= w + 1 && box.offsetHeight <= hh; }; if (!ok(hi)) { for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; ok(m) ? (lo = m) : (hi = m); } ok(lo); } if (pp) paper(...pp); });
  PG.forEach(bgOf); PG.forEach((p) => p.tk.forEach((q) => q.spr && sprOf(q.spr)));
  hook((t) => frame(t));
  if (ctaOn) K.ctaBursts(cta, ctaW);
  K.finalize();
})().catch((e) => { window.__error = String(e && e.stack ? e.stack : e); console.error(e); });
