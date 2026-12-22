/* Grove: a warm charcoal night where everything is made of dots. Photos break into their own dots, fly, and gather
   again as the next photo, a map, a crowd or a heart; the photo's edge melts away as dots, so nothing is ever in a box.
   Along the ground a path of stops runs from the first chapter to the last: a vine grows on it, a garden comes up behind it,
   and a little dot monkey walks it, dragging its toy. Script items ("> title | body | scene") choose the scene:
   tag (label on the photo) · bloom (label + the garden bursts into flower) · map · sixty · views · cards · crowd · heart ·
   monkey · baby · mexico · one · sky (respectful: Pip leaves, colour drains, the monkey becomes stars).
   One engine for 16:9 and 9:16 (V). Every frame is a pure function of t. */
(async function () {
  const { anim, set, hook, cue, clamp, lerp, easeInOut, easeOut, prog, rand } = E;
  const { B, T, LINES, total, h, esc, tr, tokens, IMG } = K;
  const V = !!K.VERTICAL;
  const W = V ? 1080 : 1920;
  const H = V ? 1920 : 1080;
  const stage = K.$("#stage");
  document.body.classList.add(V ? "gv-v" : "gv-h");
  const SERIES = B.series || "Sounds Fake. It's Real.";
  const n = B.sections.length;
  const TAU = Math.PI * 2;
  const smooth = (p) => p * p * (3 - 2 * p);

  const C = { bg: "#262420", cream: "#f7efe1", orange: "#ff7a35", light: "#ffb27d", green: "#7fb069", deep: "#4f7f5a", pink: "#f49ab4", gold: "#ffd27a", dim: "#5d584f" };
  const BLOOMS = ["#f49ab4", "#ffb27d", "#ffd27a", "#ff7a35", "#f7efe1", "#c9a6e8"];
  const LAND = { W: "00034fc7fff000000007c00000,0007afc07fe00000407fe42000,1805edf87fe000c08ffffffe00,7fffffdc3f8003f8fffffffff8,7fffff9e3c380ffffffffffff8,7ffffe0c38001ffffffffffff8,7dfffc1a00001cfffffffffd80,101ffe1e00011dffffffff8300,001fffbf80039fffffffff8300,000fffff8001ffffffffffe000,0007fffcc000ffffffffffe000,0007fffe00007fffffffff8000,0007fff80001ef87ffffff2000,0007fff0000387fffffffc4000,0003ffe00001817ffffff64000,0003ffe00001f01ffffff18000,0001ffc00003fd9ffffff00000,0000fc400003fffffffff00000,0000f8400007ffff7ffff00000,00003800000fffffc7ffe00000,00001920000fffffc3cf800000,00001f08000ffff7838f000000,00000380000fffff0307800000,00000080000ffffc0107880000,000000df0007ffff0105000000,0000001f8003ffff0082040000,0000001fc0001ffe0006200000,0000003fe0000ffc0002600000,0000003ff0000ff80002710000,0000003ffc000ff8000108e000,0000003ffe0007f80000c07000,0000003ffe0007f80000000000,0000001ffc0007f8000001a000,0000001ffc000ffb000007a000,00000007fc0007f300000ff000,00000007f80007e200003ff000,00000007f00007e200003ff800,00000007e00007e000003ff800,0000000fe00003c000003ffc00,0000000fc00003c000003df800,0000000f800000000000007800,0000000f800000000000003010,0000000e000000000000000010,0000000e000000000000001020,0000001c000000000000000040,0000001c000000000000000000,00000018000000000000000000,0000000c000000000000000000", J: "ffffffff0000000,fffffffe0000000,fffffffc0018000,fffffff0001c000,fffffff0000e000,ffffffe0000f000,ffffffc0001fc24,ffffff80001ff60,ffffff00001ffc0,fffffe00001ffe0,fffffc0000fffe0,fff1f00000ffe80,ffe0000003ffc00,ffc000000347800,ff0000000381800,ff00000001c0000,fe0000000300000,fe0000000060000,fe00000001a0000,fc00000001e0000,f800000003e0000,f000000003f0000,c000000003f0000,0000000001f8000,0000000003f8000,0000000003f0000,c000000003f0000,e000000007e0000,e000000007e0000,f00000004fc0000,f00000001fc0000,f80000003fc0000,fc00000c7fc0000,fc000008ffc0000,fc00000fff80000,fc00000fff80000,fc00001fff00000,fc00003fff80000,fc00013fff80000,fc00ffffff00000,f801fffff700000,f003fff7d000000,0007f9f38000000,041fcaf80000000,003e1de00000000,0062fce00000000,00f9f8c00000000,03f9c0000000000,017d80000000000,01fc80000000000,00f800000000000,007800000000000,00f000000000000,00f000000000000,00f000000000000,002000000000000,000000000000000,000000000000000" };
  const INK = { b: "#a58a70", B: "#cbb195", d: "#6f5a49", p: "#f6bda6", k: "#1c1713", w: "#ffffff", o: "#ee6a28", O: "#ff934f", c: "#fbe9cd", t: "#8f6a50", T: "#7fc4d8", y: "#ffd27a" };
  const SPR = {
    hug: ["......bbbbbbbb..........", "....bbbbbbbbbbbb........", "...bbbbBBBBBBbbbb.......", "..pbbBppppppppBbbp......", ".ppbBppppppppppBbpp.....", ".ppbBppkkppkkppBbpp.....", "..pbBppkwppkwppBbp......", "...bBppppppppppBb.......", "...bbBppppddpppBb.......", "....bbBpppppppBb........", ".....bbbbBBBBbbb........", "....bbOOOOOOOObbb.......", "...bbOOccccccOObbb......", "..bbbOcckcckccObbbb.....", "..bbbOccccccccObbbb.....", "..bbbbOcckkccOobbbb.....", "..bbBBBoOOOOoBBBbbb.....", "..bbbBBBBooBBBBbbbb..b..", "...bbboooooooobbbb...bb.", "...bboooOOOOooobbb...bb.", "..ooobooOOOOoobooobbbb..", ".ooo.bbooooooobb.ooo....", "....pppbb...bbppp......."],
    walk0: ["..............bbbb..", ".............bbbbbb.", ".............bpppbp.", "......b......bpkpkp.", ".....b.......bbppp..", ".....b.bbbbbbbbbb...", ".....bbbbbbbbbbb....", ".oOo..bbbbbbbbbb....", "OcOOoobbb.bb.bbb....", "OOoOOo.bb..b..bb....", ".oo.oo.p...p...p...."],
    walk1: ["..............bbbb..", ".............bbbbbb.", ".............bpppbp.", ".....b.......bpkpkp.", "....b........bbppp..", ".....b.bbbbbbbbbb...", ".....bbbbbbbbbbb....", ".oOo..bbbbbbbbbb....", "OcOOoo.bbb..bbbb....", "OOoOOo..bb..bb.b....", ".oo.oo...p.p....p..."],
    baby: [".....tttttttt.......", "....tttttttttt......", "...tttppttpptttt....", "..tttpppppppptttt...", "..ttppkkppkkppttt...", "..ttppkwppkwppttt...", "..tttppppppppttt....", "...ttpppppppptt.....", "....ttppddpptt......", "....ttttttttttt.....", "...ttTTTTTTTtttt....", "..ttTTkTTkTTTttt..t.", "..ttTTTTTTTTTttt..tt", "..tttTTTdTTTtttt...t", "..ppttTTTTTtttpp..tt", "...ttTTTTTTTtttttttt.", "...tttTTTTTttttttt..", "...ttt.....ttt......", "..ppp......ppp......"],
    face: [".bbbb.", "pbppbp", "pkppkp", ".pppp.", "..bb.."],
    owl: K.SHAPES.owl,
  };
  const spritePts = (rows, x, y, s, r = 0.42) => {
    const out = [];
    rows.forEach((row, j) => [...row].forEach((ch, i) => INK[ch] && out.push({ x: x + (i + 0.5) * s, y: y + (j + 0.5) * s, c: INK[ch], r: s * r })));
    return out;
  };

  /* ================= time plan ================= */
  const HK = T("hook");
  const [BT, IT, WS, PR, BD, RC] = ["boot", "intro", "workspace", "prep", "board", "recap"].map((k) => (V ? null : T(k)));
  const OU = T("outro");
  const SEC = B.sections.map((s, i) => {
    const b = T(`sec-${i}`);
    const tl = b.lines.find((l) => s.title && l.id === s.title.id) || b.lines[0];
    const body = b.lines.filter((l) => l !== tl);
    const punch = new Set((s.lines || []).filter((l) => l.mood === "punch").map((l) => l.id));
    const items = (s.visual && s.visual.items) || [];
    const at = {};
    items.forEach((it, k) => {
      const l = (s.lines || []).find((q) => q.cue === "watch-" + k);
      if (l) at[l.id] = it;
    });
    return { s, i, b, tl, body, punch, at, S: b.start - 0.15, E: b.end, in0: body.length ? body[0].start - 0.4 : tl.end + 0.2, side: i % 2 ? "R" : "L" };
  });
  const allItems = SEC.flatMap((x) => x.body.filter((l) => x.at[l.id]).map((l) => ({ l, it: x.at[l.id], x })));
  const findScene = (k) => allItems.find((q) => q.it.icon === k);
  const SKY = findScene("sky");
  const BLOOM = findScene("bloom");
  const skyAt = SKY ? SKY.l.start - 0.3 : 1e9;
  const quietFrom = SKY ? SKY.x.S : 1e9; // Pip steps aside for the whole chapter
  const quietTo = BLOOM ? BLOOM.x.S : SKY ? SKY.x.E : 1e9;

  /* ================= layers ================= */
  const pics = h("div", "gv-pics", stage);
  const shade = h("div", "gv-shade", stage);
  const cv = h("canvas", "gv-cv qa-skip", stage);
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d");
  const txt = h("div", "gv-txt", stage);
  const id = h("div", "gv-id", stage, `<i></i><b>${esc(B.channel)}</b><span>${esc(SERIES)}</span>`);

  /* ================= zones: where a photo or a scene lives, and where the words go ================= */
  const P = V ? 17 : 18; // dot pitch of a photo
  const Z = V
    ? { L: { x: 0, y: 0, w: 1080, h: 1100, fb: 340 } }
    : { R: { x: 640, y: 0, w: 1280, h: 900, fl: 430, fb: 280 }, L: { x: 0, y: 0, w: 1280, h: 900, fr: 430, fb: 280 }, W: { x: 0, y: 0, w: 1920, h: 900, fb: 400 } };
  if (V) Z.R = Z.W = Z.L;
  const CX = V ? { R: 540, L: 540, C: 540 } : { R: 1330, L: 590, C: 960 };
  const GY = V ? 1800 : 1010; // the ground
  /** how much of the photo is there (0..1) at a point of its zone */
  const maskAt = (z, x, y) => {
    let m = 1;
    if (z.fl) m *= smooth(clamp(x / z.fl, 0, 1));
    if (z.fr) m *= smooth(clamp((z.w - x) / z.fr, 0, 1));
    if (z.fb) m *= smooth(clamp((z.h - y) / z.fb, 0, 1));
    return m;
  };
  const cssMask = (z) => {
    const st = (len, dir) => `linear-gradient(${dir}, ${[0, 0.2, 0.35, 0.5, 0.65, 0.8, 1].map((q) => `rgba(0,0,0,${smooth(clamp((q - 0.22) / 0.78, 0, 1)).toFixed(3)}) ${(q * len).toFixed(0)}px`).join(",")})`;
    const l = [];
    if (z.fl) l.push(st(z.fl, "90deg"));
    if (z.fr) l.push(st(z.fr, "270deg"));
    if (z.fb) l.push(st(z.fb, "0deg"));
    return l.join(",");
  };

  /* ================= photos → dots ================= */
  const load = (slot) => new Promise((ok) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => ok(null);
    im.src = IMG[slot].src;
  });
  const imgs = {};
  await Promise.all(Object.keys(IMG).map(async (k) => (imgs[k] = await load(k))));
  const photoPts = (slot, z) => {
    const im = imgs[slot];
    const cols = Math.ceil(z.w / P);
    const rows = Math.ceil(z.h / P);
    const c = document.createElement("canvas");
    c.width = cols;
    c.height = rows;
    const q = c.getContext("2d", { willReadFrequently: true });
    q.imageSmoothingQuality = "high";
    const s = Math.max(z.w / im.width, z.h / im.height);
    const sw = z.w / s;
    const sh = z.h / s;
    q.drawImage(im, (im.width - sw) / 2, (im.height - sh) * 0.3, sw, sh, 0, 0, cols, rows);
    const d = q.getImageData(0, 0, cols, rows).data;
    const rnd = rand(slot * 97 + 11);
    const out = [];
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const x = (i + 0.5) * P;
        const y = (j + 0.5) * P;
        const m = maskAt(z, x, y);
        const k = rnd();
        const v = clamp(m * 1.55 + 0.1 - k * 0.42, 0, 1);
        const e = (j * cols + i) * 4;
        out.push({ x: z.x + x, y: z.y + y, c: `rgb(${d[e]},${d[e + 1]},${d[e + 2]})`, r: P * 0.5 * v, m });
      }
    return out;
  };

  /* ================= scenes made of dots ================= */
  const rows2 = (hx, w) => hx.split(",").map((r) => [...r].map((c) => parseInt(c, 16).toString(2).padStart(4, "0")).join("").slice(-w));
  const textPts = (str, cx, cy, size, pitch, col, font = "Bricolage", wght = 800) => {
    const c = document.createElement("canvas");
    const q = c.getContext("2d", { willReadFrequently: true });
    q.font = `${wght} ${size}px ${font}`;
    const w = Math.ceil(q.measureText(str).width) + 20;
    c.width = w;
    c.height = Math.ceil(size * 1.3);
    q.font = `${wght} ${size}px ${font}`;
    q.textBaseline = "middle";
    q.fillText(str, 10, c.height / 2);
    const d = q.getImageData(0, 0, w, c.height).data;
    const out = [];
    for (let y = pitch / 2; y < c.height; y += pitch) for (let x = pitch / 2; x < w; x += pitch) if (d[(Math.floor(y) * w + Math.floor(x)) * 4 + 3] > 110) out.push({ x: cx - w / 2 + x, y: cy - c.height / 2 + y, c: typeof col === "function" ? col(x / w) : col, r: pitch * 0.42 });
    return out;
  };
  const world = (cx, cy, s, col = "#8d8576") => {
    const R = rows2(LAND.W, 104);
    const out = [];
    R.forEach((r, j) => [...r].forEach((b, i) => b === "1" && out.push({ x: cx + (i - 52) * s, y: cy + (j - 24) * s, c: col, r: s * 0.36 })));
    return out;
  };
  const geo = (cx, cy, s, lon, lat) => [cx + ((lon + 170) / 360) * 104 * s - 52 * s, cy + ((78 - lat) / 134) * 48 * s - 24 * s];
  const ping = (c, x, y, t, col, big = 1) => {
    for (let k = 0; k < 2; k++) {
      const p = (t * 0.7 + k * 0.5) % 1;
      c.globalAlpha = (1 - p) * 0.8;
      c.strokeStyle = col;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(x, y, (14 + p * 70) * big, 0, TAU);
      c.stroke();
    }
    c.globalAlpha = 1;
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, 14 * big, 0, TAU);
    c.fill();
  };
  const heart = (c, x, y, s, col) => {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x, y + s * 0.9);
    c.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.7, y - s * 1.1, x, y - s * 0.35);
    c.bezierCurveTo(x + s * 0.7, y - s * 1.1, x + s * 1.5, y - s * 0.1, x, y + s * 0.9);
    c.fill();
  };
  const TOWNS = [[-122, 45], [-99, 38], [-80, 40], [-74, 41], [-58, -34], [-47, -20], [-3, 52], [3, 47], [13, 51], [28, 41], [31, 29], [28, -26], [37, 0], [55, 25], [73, 19], [77, 28], [88, 23], [101, 14], [107, 11], [114, 23], [121, 15], [127, 37], [140, 36], [106, -6], [151, -33], [174, -39], [-100, 21], [-70, -30], [18, 59], [60, 56]];
  /** a scene: { pts, extra(ctx, t since start), count: [from, to] } */
  const SCENES = {
    map(cx, y0) {
      const s = V ? 14 : 11.4;
      const R = rows2(LAND.J, 60);
      const pts = [];
      const X = (i) => cx + (i - 32) * s;
      R.forEach((r, j) => [...r].forEach((b, i) => b === "1" && j < 52 && i > 9 && (i > 34 || j > 38) && pts.push({ x: X(i), y: y0 + j * s * 0.9, c: C.cream, r: s * 0.4 })));
      const px = X(((139.93 - 127.5) / 19.5) * 60);
      const py = y0 + ((46 - 35.73) / 15.5) * 58 * s * 0.9;
      return { pts, extra: (c, t) => ping(c, px, py, t, C.orange) };
    },
    views(cx, y0) {
      const s = V ? 9.8 : 11;
      const cy = y0 + 27 * s;
      const pts = world(cx, cy, s);
      return { pts, extra(c, t) { TOWNS.forEach(([lo, la], k) => { const p = easeOut(prog(t, 0.6 + k * 0.07, 1.1 + k * 0.07)); if (p > 0) { const [x, y] = geo(cx, cy, s, lo, la); heart(c, x, y - 8 - Math.sin(t * 2 + k) * 4, 15 * p, k % 3 ? C.orange : C.pink); } }); } };
    },
    mexico(cx, y0) {
      const s = V ? 9.8 : 11;
      const cy = y0 + 27 * s;
      const pts = world(cx, cy, s);
      const a = geo(cx, cy, s, 139.9, 35.7);
      const b = geo(cx, cy, s, -101.3, 20.7);
      return { pts, extra(c, t) {
        const p = easeInOut(prog(t, 0.7, 2.4));
        c.fillStyle = C.gold;
        for (let k = 0; k <= 46 * p; k++) { const q = k / 46; c.beginPath(); c.arc(lerp(a[0], b[0], q), lerp(a[1], b[1], q) - Math.sin(q * Math.PI) * 150, 5, 0, TAU); c.fill(); }
        ping(c, a[0], a[1], t, C.light, 0.7);
        if (p >= 1) ping(c, b[0], b[1], t, C.orange);
      } };
    },
    sixty(cx, y0) {
      const s = V ? 12 : 12.4;
      const pts = [];
      for (let k = 0; k < 60; k++) {
        const i = k % 10;
        const j = Math.floor(k / 10);
        const me = k === 44;
        const x = cx + (i - 5) * s * 7.6 + 6;
        const y = y0 + j * s * 6.6;
        spritePts(SPR.face, x, y, s).forEach((q) => pts.push(me ? { ...q, c: q.c === INK.b ? C.orange : q.c } : { ...q, c: q.c === INK.b ? "#7d7365" : q.c === INK.p ? "#b39a8b" : q.c }));
      }
      return { pts };
    },
    cards(cx, y0) {
      const s = V ? 15.6 : 12.4;
      const r = rand(5);
      const pts = [];
      for (let k = 0; k < 2500; k++) pts.push({ x: cx + ((k % 62) - 30.5) * s, y: y0 + Math.floor(k / 62) * s * 0.96, c: BLOOMS[Math.floor(r() * 6)], r: s * 0.4, d: (k / 2500) * 1.5 });
      return { pts };
    },
    crowd(cx, y0) {
      const r = rand(31);
      const pts = spritePts(SPR.hug, cx - 108, y0 + 157, 9.4);
      const cy = y0 + 262;
      for (let k = 0; k < 1960; k++) {
        const a = k * 2.39996;
        const q = Math.sqrt((k + 330) / 2290);
        pts.push({ x: cx + Math.cos(a) * q * (V ? 480 : 540) + (r() - 0.5) * 16, y: cy + Math.sin(a) * q * (V ? 400 : 250) + (r() - 0.5) * 16, c: [C.cream, C.light, C.pink, "#b9ad9a"][Math.floor(r() * 4)], r: 5.2, d: q * 0.9 });
      }
      return { pts };
    },
    heart(cx, y0) {
      const pts = [];
      const s = 17;
      for (let j = 0; j < 34; j++) for (let i = -19; i <= 19; i++) {
        const x = i / 15;
        const y = (15 - j) / 14;
        const f = Math.pow(x * x + y * y - 1, 3) - x * x * y * y * y;
        if (f <= 0) pts.push({ x: cx + i * s, y: y0 + j * s, c: (i * i + j) % 5 ? C.orange : C.light, r: s * 0.42 });
      }
      return { pts };
    },
    monkey(cx, y0) { const s = V ? 26 : 21; return { pts: spritePts(SPR.hug, cx - 11 * s, y0, s) }; },
    baby(cx, y0) { const s = V ? 32 : 24; return { pts: spritePts(SPR.baby, cx - 9 * s, y0, s) }; },
    one(cx, y0) {
      const pts = textPts("1", cx, y0 + 330, 500, 16, (q) => (q > 0.5 ? C.orange : C.light));
      return { pts, extra(c, t) { for (let k = 0; k < 26; k++) { const p = (t * 0.55 + k * 0.137) % 1; const x = cx + 20 + Math.sin(k * 7 + t * 2) * 34 * (1 - p); c.globalAlpha = 1 - p; c.fillStyle = k % 3 ? C.gold : C.orange; c.beginPath(); c.arc(x, y0 + 118 - p * 100, 9 * (1 - p * 0.6), 0, TAU); c.fill(); } c.globalAlpha = 1; } };
    },
    sky() {
      const s = V ? 27 : 21.5;
      const r = rand(8);
      const pts = spritePts(SPR.hug, (V ? W / 2 : 620) - 11 * s, V ? 430 : 130, s).map((q) => ({ ...q, c: q.c === INK.k ? "#2e2a25" : q.c, r: s * 0.38, tw: r() * 9 }));
      return { pts };
    },
    petals() {
      const r = rand(77);
      const pts = [];
      for (let k = 0; k < 900; k++) {
        const x = r() * W;
        const y = r() * (GY - 60);
        const q = Math.hypot((x - W / 2) / (V ? 560 : 860), (y - H * 0.43) / (V ? 560 : 370));
        if (q > 0.98) pts.push({ x, y, c: BLOOMS[Math.floor(r() * 6)], r: 2.5 + r() * 6, fl: 6 + r() * 14 });
      }
      return { pts };
    },
    ring(i) {
      const cx = W / 2;
      const cy = V ? 720 : 455;
      const R = V ? 430 : 385;
      const r = rand(40 + i);
      const pts = [];
      const upto = (i + 1) / n;
      for (let k = 0; k < 150; k++) { const a = (k / 150) * TAU - Math.PI / 2; pts.push({ x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, c: C.dim, r: 3, d: 0 }); }
      for (let k = 0; k < n; k++) { const a = ((k + 1) / n) * TAU - Math.PI / 2; for (let q = 0; q < 12; q++) pts.push({ x: cx + Math.cos(a) * R + Math.cos((q / 12) * TAU) * 17, y: cy + Math.sin(a) * R + Math.sin((q / 12) * TAU) * 17, c: k <= i ? C.orange : "#8d8576", r: 3.6, d: 0.1 }); }
      const N = Math.floor(1500 * upto);
      for (let k = 0; k < N; k++) {
        const q = (k / 1500) * TAU;
        const a = q - Math.PI / 2;
        const w = (r() + r() - 1) * (16 + 30 * Math.pow(Math.abs(Math.sin(q * 9)), 3));
        const rr = R + w + Math.sin(q * 7) * 9;
        const f = Math.abs(w) > 17;
        pts.push({ x: Math.round((cx + Math.cos(a) * rr) / 8) * 8, y: Math.round((cy + Math.sin(a) * rr) / 8) * 8, c: f && r() < 0.5 ? BLOOMS[Math.floor(r() * 4)] : r() < 0.4 ? C.deep : C.green, r: 3.7, d: (k / N) * 0.75 });
      }
      return { pts };
    },
    name() { return { pts: textPts(B.channel, W / 2, 440, 250, 11.5, (q) => (q < 0.36 ? C.cream : q < 0.64 ? C.light : C.orange)) }; },
    none() { return { pts: [] }; },
  };

  /* ================= the running order: one list of photos and scenes ================= */
  const SQ = [];
  const photo = (t, slot, side) => {
    const im = imgs[slot];
    if (!im) return null;
    const zk = !V && im.width / im.height > 1.45 ? "W" : side;
    SQ.push({ t, slot, zk });
    return zk;
  };
  const scene = (t, name, side, o = {}) => SQ.push({ t, name, zk: side, ...SCENES[name](o.cx ?? CX[side === "W" ? "C" : side], o.y0 ?? (V ? 410 : 336)), ...o });

  const caps = [];
  const caption = (l, zk, b, o = {}) => caps.push({ l, zk, b, ...o });
  /** photos named on a line, then its caption; lines without a photo keep the one before */
  let lastZ = "R";
  const runLines = (lines, side, end, at = {}, punch = new Set()) => {
    lines.forEach((l, k) => {
      const nx = lines[k + 1];
      const b = nx ? nx.start - 0.12 : end;
      const t = l.start - 0.42;
      if (punch.has(l.id)) {
        scene(t + 0.1, "petals", "C");
        lastZ = "C";
        return bigLine(l, t + 0.1, b);
      }
      const it = at[l.id];
      const special = it && SCENES[it.icon] ? it.icon : null;
      if (special) {
        lastZ = special === "sky" ? "C" : side;
        scene(t, special, lastZ);
        head(it, l, t, b, lastZ, special);
      } else {
        const ss = K.lineSlots(l.id);
        const d = l.end - l.start;
        const m = Math.min(ss.length, Math.max(1, Math.floor(d / 2)));
        for (let q = 0; q < m; q++) {
          const z = photo(q ? l.start + (q * d) / m : t, ss[q], side);
          if (!q && z) lastZ = z;
        }
        if (it) tag(it, l, Math.max(l.start - 0.05, t + 0.55), Math.min(b, l.end + 0.5), lastZ);
      }
      caption(l, lastZ, nx ? b - 0.15 : b);
    });
  };

  /* ================= words ================= */
  const vis = (el, a, b) => {
    set(el, { visibility: "hidden" }, 0);
    set(el, { visibility: "visible" }, Math.max(0, a));
    set(el, { visibility: "hidden" }, b);
  };
  const fits = [];
  const speak = (spans, l, pre = 0.2) =>
    spans.forEach((sp, k) => {
      const tk = l.tokens[k];
      anim(sp, [{ opacity: pre, translate: "0 0.12em" }, { opacity: 1, translate: "0 0" }], tk.s - 0.08, 0.2, { ease: "out" });
      if (tk.em) anim(sp, [{ backgroundSize: "0% 0.2em" }, { backgroundSize: "100% 0.2em" }], tk.s, Math.max(0.25, tk.e - tk.s), { ease: "out" });
    });
  function drawCaption(c) {
    const { l, zk, b } = c;
    const a = l.start - 0.25;
    const el = h("div", `cap z${V ? "V" : zk}`, txt);
    const tx = h("div", "cap-t", el);
    speak(tokens(tx, l, "cw"), l);
    vis(el, a, b + 0.02);
    anim(tx, [{ opacity: 0 }, { opacity: 1 }], a, 0.18);
    anim(tx, [{ opacity: 1 }, { opacity: 0 }], b - 0.14, 0.14, { fill: "forwards" });
    fits.push([tx, V ? { min: 50, max: 78, maxW: 946, maxH: 410 } : zk === "W" || zk === "C" ? { min: 44, max: 64, maxW: 1506, maxH: 176 } : { min: 46, max: 74, maxW: 676, maxH: 580 }]);
  }
  function bigLine(l, a, b) {
    const el = h("div", "big", txt);
    const tx = h("div", "big-t", el);
    speak(tokens(tx, l, "cw"), l, 0.14);
    vis(el, a + 0.15, b + 0.05);
    anim(tx, [{ opacity: 0 }, { opacity: 1 }], a + 0.15, 0.25);
    anim(tx, [{ scale: 0.97 }, { scale: 1.03 }], a, b - a, { ease: "linear" });
    anim(tx, [{ opacity: 1 }, { opacity: 0 }], b - 0.2, 0.2, { fill: "forwards" });
    fits.push([tx, { min: 60, max: V ? 116 : 120, maxW: V ? 900 : 1400, maxH: V ? 800 : 520 }]);
    cue(a, "chime", 0.25);
  }
  /** big number or name over a scene */
  function head(it, l, a, b, zk, name) {
    const el = h("div", `hd hd-${name}`, txt);
    el.style.left = (name === "sky" && !V ? 930 : CX[zk] - 520) + "px";
    const big = h("div", "hd-b", el, esc(it.title));
    if (it.body) h("div", "hd-s", el, esc(it.body));
    vis(el, a + 0.3, b);
    anim(el, [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "0 0" }], a + 0.35, 0.4);
    anim(el, [{ opacity: 1 }, { opacity: 0 }], b - 0.18, 0.18, { fill: "forwards" });
    fits.push([big, { min: 48, max: name === "sky" ? (V ? 92 : 136) : 128, maxW: name === "sky" ? (V ? 960 : 860) : V ? 960 : 1000, maxH: name === "sky" && !V ? 330 : 150 }]);
    const m = it.title.match(/^([\d,]{4,})(.*)$/);
    if (m) {
      const to = +m[1].replace(/,/g, "");
      const e = l.start + Math.min(2.2, (l.end - l.start) * 0.75);
      hook((t) => {
        if (t < a - 0.2 || t > b + 0.2) return;
        const v = t >= e ? to : Math.round(to * easeOut(prog(t, a + 0.3, e)));
        const s = v.toLocaleString("en-US") + m[2];
        if (big.textContent !== s) big.textContent = s;
      });
    }
    cue(a + 0.35, "chime", 0.22);
  }
  function tag(it, l, a, b, zk) {
    const el = h("div", `tg t${V ? "V" : zk}`, txt, `<u></u><u></u><u></u><u></u><b>${esc(it.title)}</b>${it.body ? `<span>${esc(it.body)}</span>` : ""}`);
    vis(el, a, b);
    anim(el, [{ opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1 }], a, 0.3);
    anim(el, [{ opacity: 1 }, { opacity: 0 }], b - 0.18, 0.18, { fill: "forwards" });
  }

  /* ---------- cold open + ident + intro ---------- */
  runLines(HK.lines, "R", HK.end - 0.05);
  SQ[0].t = -0.85; // the first picture is already gathering on the very first frame
  if (!V) {
    const b0 = HK.end - 0.1;
    scene(b0, "name", "C");
    const se = h("div", "nm", txt, esc(SERIES));
    vis(se, b0 + 0.4, IT.start - 0.1);
    anim(se, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], b0 + 0.45, 0.35);
    cue(b0 + 0.1, "chime", 0.45);
    scene(IT.start - 0.35, "none", "C");
    const L1 = IT.lines[0];
    caption(L1, "C", IT.lines[1] ? IT.lines[1].start - 0.12 : WS.start - 0.3, { hero: 1 });
    runLines([...IT.lines.slice(1), ...WS.lines, ...PR.lines, ...BD.lines], "L", SEC[0].S);
  }

  /* ---------- chapters ---------- */
  SEC.forEach((x) => {
    scene(x.S, "ring", "C", SCENES.ring(x.i));
    const el = h("div", "ch", txt);
    h("div", "ch-k", el, V ? `${x.i + 1} / ${n}` : `${tr("Part")} ${x.i + 1} / ${n}`);
    const tx = h("div", "ch-t", el);
    let skip = x.tl.tokens.findIndex((t) => /[:.]$/.test(t.w));
    if (skip > 2) skip = -1;
    const toks = x.tl.tokens.slice(skip + 1).map((t, k) => (k ? t : { ...t, w: t.w.charAt(0).toUpperCase() + t.w.slice(1) }));
    speak(tokens(tx, { ...x.tl, tokens: toks }, "cw"), { tokens: toks });
    vis(el, x.S + 0.15, x.in0 + 0.05);
    anim(el, [{ opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1 }], x.S + 0.15, 0.35);
    anim(el, [{ opacity: 1 }, { opacity: 0 }], x.in0 - 0.12, 0.15, { fill: "forwards" });
    fits.push([tx, { min: 50, max: V ? 108 : 92, maxW: V ? 686 : 606, maxH: V ? 420 : 310 }]);
    cue(x.S + 0.1, "chime", x === (SKY && SKY.x) ? 0.12 : 0.35);
    runLines(x.body, x.side, x.E - 0.05, x.at, x.punch);
  });

  /* ---------- recap and goodbye ---------- */
  const last = OU.lines[OU.lines.length - 1];
  if (RC) {
    const ls = RC.lines;
    runLines(ls.slice(0, -1), "R", ls[ls.length - 1].start - 0.12);
    const z = ls[ls.length - 1];
    if (SKY) {
      scene(z.start - 0.45, "sky", "C");
      head(SKY.it, z, z.start - 0.45, OU.start - 0.1, "C", "sky");
      caption(z, "C", OU.start - 0.1);
    } else runLines([z], "R", OU.start - 0.1);
  }
  runLines(OU.lines.slice(0, -1), "L", last.start - 0.12);
  const ctaAt = last.start - 0.35;
  if (V && K.lineSlots(last.id).length) photo(ctaAt, K.lineSlots(last.id)[0], "R");
  else scene(ctaAt, "petals", "C");
  caption(last, V ? "R" : "L", total + 1);
  const ctaW = h("div", "gv-cta", stage);
  const cta = K.cta(ctaW);
  vis(ctaW, ctaAt + 0.3, total + 1);

  /* ================= build the photos ================= */
  SQ.sort((a, b) => a.t - b.t);
  const cache = {};
  SQ.forEach((q, k) => {
    q.t1 = SQ[k + 1] ? SQ[k + 1].t : total + 2;
    if (q.slot == null) return;
    const z = Z[q.zk];
    const key = q.slot + q.zk;
    q.pts = cache[key] || (cache[key] = photoPts(q.slot, z));
    const im = imgs[q.slot];
    const el = h("div", "pc", pics);
    el.style.cssText = `left:${z.x}px;top:${z.y}px;width:${z.w}px;height:${z.h}px;-webkit-mask-image:${cssMask(z)};mask-image:${cssMask(z)}`;
    const inn = h("div", "pc-i", el);
    const s = Math.max(z.w / im.width, z.h / im.height);
    inn.style.backgroundImage = `url("${IMG[q.slot].src}")`;
    inn.style.backgroundSize = `${(im.width * s).toFixed(1)}px ${(im.height * s).toFixed(1)}px`;
    inn.style.backgroundPosition = `50% 30%`;
    vis(el, q.t + 0.4, q.t1);
    anim(el, [{ opacity: 0 }, { opacity: 1 }], q.t + 0.42, 0.32, { ease: "linear" });
    anim(el, [{ opacity: 1 }, { opacity: 0 }], q.t1 - 0.22, 0.22, { ease: "linear", fill: "forwards" });
    const kb = k % 2;
    anim(inn, [{ scale: kb ? 1.075 : 1 }, { scale: kb ? 1 : 1.075 }], q.t, q.t1 - q.t, { ease: "linear" });
    if (q.zk === "W") {
      vis(h("div", "sh", shade), q.t + 0.3, q.t1);
    }
    if (k) cue(q.t, "whoosh", 0.12);
  });
  // same photo grid → the dots stay and change colour in a wave; anything else → they fly
  const order = {};
  const shuffled = (m, seed) => {
    if (order[m]) return order[m];
    const r = rand(seed);
    const a = Array.from({ length: m }, (_, k) => k);
    for (let k = m - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; }
    return (order[m] = a);
  };
  const NOISE = Array.from({ length: 6000 }, ((r) => () => r())(rand(1234)));
  const nz = (k) => NOISE[k % 6000];
  const DUR = 0.72;
  function dot(x, y, r, c) {
    if (r < 0.6) return;
    if (g.fillStyle !== c) g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  function drawSeq(t) {
    let k = SQ.length - 1;
    while (k > 0 && SQ[k].t > t) k--;
    const q = SQ[k];
    const p0 = SQ[k - 1];
    const u = t - q.t;
    const span = q.dmax ?? (q.dmax = DUR + 0.02 + q.pts.reduce((m, a) => Math.max(m, a.d || 0), 0.3));
    if (u < span) {
      const A = p0 ? p0.pts : null;
      const Bp = q.pts;
      const same = p0 && p0.slot != null && q.slot != null && p0.zk === q.zk;
      const N = Math.max(A ? A.length : 0, Bp.length);
      const oa = A && !same ? shuffled(A.length, 3) : null;
      const ob = same ? null : shuffled(Bp.length, 9);
      for (let i = 0; i < N; i++) {
        let a = A ? (same ? A[i] : i < A.length ? A[oa[i]] : null) : null;
        const b = same ? Bp[i] : i < Bp.length ? Bp[ob[i]] : null;
        const w = same ? (Math.hypot(b.x - W * 0.6, b.y - H * 0.4) / 1300) * 0.32 : b && b.d != null ? b.d : nz(i) * 0.3;
        const p = easeInOut(clamp((u - w) / (DUR - (same ? 0.25 : 0)), 0, 1));
        if (same) {
          const sw = Math.sin(p * Math.PI);
          dot(b.x + sw * (nz(i) - 0.5) * 60, b.y + sw * (nz(i + 99) - 0.5) * 60, lerp(a.r, b.r, p) * (1 - 0.35 * sw), p < 0.5 ? a.c : b.c);
          continue;
        }
        if (!a && !b) continue;
        const ax = a ? a.x : A && A.length ? A[oa[i % A.length]].x : b.x + (nz(i) - 0.5) * 900;
        const ay = a ? a.y : A && A.length ? A[oa[i % A.length]].y : b.y - 200 - nz(i + 7) * 500;
        const bx = b ? b.x : ax + (nz(i) - 0.5) * 260;
        const by = b ? b.y : ay + 120 + nz(i + 3) * 320;
        const arc = Math.sin(p * Math.PI) * (nz(i + 51) - 0.5) * 220;
        dot(lerp(ax, bx, p) + arc, lerp(ay, by, p) - Math.abs(arc) * 0.6, lerp(a ? a.r : 0, b ? b.r : 0, p), p < 0.45 ? (a || b).c : (b || a).c);
      }
    } else {
      const leaving = t > q.t1 - 0.24;
      const pts = q.pts;
      if (q.slot != null) {
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i];
          if (!leaving && a.m > 0.96) continue;
          dot(a.x, a.y, a.r * (leaving ? 1 : clamp((0.9 - a.m) / 0.45, 0, 1) * (0.94 + 0.14 * Math.sin(t * 2.1 + a.x * 0.013 + a.y * 0.02))), a.c);
        }
      } else
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i];
          if (a.tw != null) { g.globalAlpha = 0.84 + 0.16 * Math.sin(t * 2.2 + a.tw); dot(a.x, a.y, a.r * (0.94 + 0.14 * Math.sin(t * 1.7 + a.tw)), a.c); g.globalAlpha = 1; }
          else if (a.fl) dot(a.x + Math.sin(t * 0.7 + i) * a.fl, a.y + u * a.fl * 1.6 * (i % 3 ? 1 : 0.4), a.r, a.c);
          else dot(a.x + Math.sin(t * 1.5 + a.y * 0.012) * 1.6, a.y, a.r * (0.95 + 0.08 * Math.sin(t * 2.4 + a.x * 0.02 + a.y * 0.03)), a.c);
        }
    }
    if (q.extra && u > 0.5) {
      const out = clamp((q.t1 - t) / 0.2, 0, 1);
      if (out > 0.95) q.extra(g, u);
    }
  }

  /* ================= the night, the path, the vine, the garden ================= */
  const starR = rand(4242);
  const STARS = Array.from({ length: V ? 120 : 150 }, () => ({ x: starR() * W, y: starR() * (GY - 60), r: 1 + starR() * 1.8, p: starR() * 9, v: 3 + starR() * 9 }));
  const X0 = V ? 470 : 430;
  const X1 = V ? 1000 : 1590;
  const nodeX = (k) => lerp(X0, X1, n > 1 ? k / (n - 1) : 1);
  const yPath = (x) => GY - 8 + Math.sin(x * 0.011) * 9;
  const walkX = (t) => {
    if (t < SEC[0].S) return lerp(X0 - 90, nodeX(0), prog(t, 0, SEC[0].S));
    let k = SEC.length - 1;
    while (k > 0 && SEC[k].S > t) k--;
    return k === n - 1 ? nodeX(k) : lerp(nodeX(k), nodeX(k + 1), prog(t, SEC[k].S, SEC[k + 1].S));
  };
  const growAt = (x) => {
    // first time the vine reaches x
    for (let t = 0; t < total; t += 0.5) if (walkX(t) >= x) return t;
    return total * 0.97;
  };
  const plants = [];
  {
    const r = rand(616);
    const N = V ? 15 : 30;
    for (let k = 0; k < N; k++) {
      const x = (k + 0.25 + r() * 0.5) * (W / N);
      plants.push({ x, h: (V ? 70 : 55) + r() * (V ? 150 : 105), c: BLOOMS[Math.floor(r() * 6)], kind: Math.floor(r() * 3), t0: k % 3 === 0 ? 0.2 + r() : growAt(x) + r() * 3, p: r() * 9, lean: (r() - 0.5) * 0.35, late: false });
    }
    if (BLOOM) for (let k = 0; k < (V ? 24 : 46); k++) plants.push({ x: r() * W, h: 40 + r() * (V ? 190 : 125), c: BLOOMS[Math.floor(r() * 6)], kind: Math.floor(r() * 3), t0: BLOOM.l.start - 0.2 + r() * 2.6, p: r() * 9, lean: (r() - 0.5) * 0.4, late: true });
  }
  function drawGarden(t) {
    const sad = SKY ? smooth(prog(t, skyAt - 1, skyAt + 1.5)) * (1 - smooth(prog(t, quietTo, quietTo + 2.5))) : 0;
    // ground dots
    for (let k = 0; k < W / 14; k++) dot(k * 14 + 7, GY + 14 + (k % 3) * 9, 2.4, k % 7 ? "#4a463e" : "#6b5b48");
    g.globalAlpha = 1 - 0.62 * sad;
    for (const p of plants) {
      const q = easeOut(prog(t, p.t0, p.t0 + 2.4));
      if (q <= 0) continue;
      const S = 7;
      const hh = p.h * q;
      const m = Math.floor(hh / S);
      const sway = Math.sin(t * 0.9 + p.p) * 0.05 + p.lean + sad * 0.25;
      const at = (s) => [p.x + sway * s * (s / p.h) * 1.4, GY + 6 - s];
      for (let k = 0; k < m; k++) {
        const [x, y] = at(k * S);
        dot(x, y, 3, C.deep);
        if (k % 5 === 3 && k < m - 2) { const d = k % 10 === 3 ? 1 : -1; for (let j = 1; j < 5; j++) for (let e = 0; e < (j === 2 || j === 3 ? 2 : 1); e++) dot(x + d * j * S * 0.95, y - j * 2.2 - e * S * 0.8, 2.9, e ? C.green : C.deep); }
      }
      const b = easeOut(prog(t, p.t0 + 1.2, p.t0 + 2.8)) * (1 - 0.35 * sad);
      if (b > 0) {
        const [x, y] = at(hh);
        const z = S * 0.95;
        if (p.kind === 0) for (let a = 0; a < 5; a++) for (let j = 1; j < 4; j++) { const an = (a / 5) * TAU + Math.sin(t * 0.7 + p.p) * 0.12; dot(x + Math.cos(an) * j * z * b, y - 8 + Math.sin(an) * j * z * b, (j === 2 ? 4.2 : 3.2) * b, p.c); }
        else if (p.kind === 1) for (let j = 0; j < 4; j++) for (let i = -j; i <= j; i++) dot(x + i * z * b * 0.9, y - 22 * b + j * z * b, 3.2 * b, (i + j) % 3 ? p.c : C.cream);
        else for (let j = 0; j < 7; j++) for (let i = -1; i <= 1; i++) (j || !i) && dot(x + i * z * b, y + 6 - j * z * b, 3.1 * b, p.c);
        if (p.kind === 0) dot(x, y - 8, 5 * b, C.gold);
      }
    }
    // the path and its stops
    const wx = walkX(t);
    for (let x = X0 - 110; x < X1 + 10; x += 15) x > wx && dot(x, yPath(x), 2.2, "#8d8576");
    for (let x = X0 - 110; x < wx; x += 7) {
      const k = Math.round(x / 7);
      dot(x, yPath(x) + Math.sin(k * 0.8) * 3, 3.5, k % 3 ? C.green : C.deep);
      if (nz(k * 3) > 0.72) dot(x, yPath(x) - 8 - nz(k) * 9, 3, nz(k + 5) > 0.6 ? BLOOMS[k % 4] : C.green);
    }
    g.globalAlpha = 1;
    for (let k = 0; k < n; k++) {
      const x = nodeX(k);
      const on = t >= SEC[k].S;
      dot(x, yPath(x), 11, on ? C.orange : "#8d8576");
      dot(x, yPath(x), 6.5, on ? C.cream : C.bg);
    }
    // the little monkey with the toy: walks until December, then rises as light
    const up = prog(t, skyAt, skyAt + 3.2);
    if (up < 1) {
      const s = V ? 8 : 6.4;
      const rows = Math.floor(t * 3.4) % 2 ? SPR.walk1 : SPR.walk0;
      const x0 = wx - 13 * s;
      const y0 = yPath(wx) - 11 * s - 4;
      const hop = Math.abs(Math.sin(t * 3.4 * Math.PI)) * 2.5;
      rows.forEach((row, j) => [...row].forEach((ch, i) => {
        if (!INK[ch]) return;
        const v = nz(i * 31 + j * 17);
        const q = clamp(up * 1.7 - v * 0.7, 0, 1);
        g.globalAlpha = 1 - q;
        dot(x0 + (i + 0.5) * s + Math.sin(q * 5 + v * 9) * 34 * q, y0 + (j + 0.5) * s - hop - q * q * (300 + v * 260), s * 0.52, q > 0.05 ? C.gold : INK[ch]);
      }));
      g.globalAlpha = 1;
    } else if (t > skyAt + 3) {
      // one star stays for the rest of the film
      const x = W - (V ? 120 : 130);
      const y = V ? 330 : 84;
      const s = 1 + 0.25 * Math.sin(t * 2.3);
      const q = prog(t, skyAt + 3, skyAt + 4.5);
      g.globalAlpha = q;
      for (let k = 1; k < 5; k++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) dot(x + dx * k * 8 * s, y + dy * k * 8 * s, 4.4 - k * 0.8, C.gold);
      dot(x, y, 7 * s, "#fff6df");
      g.globalAlpha = 1;
    }
  }

  /* ================= Pip, made of dots ================= */
  const PC = { B: ["#6aa3f5", "#5a8fe6", "#86b6fa"], L: ["#dfeaf9", "#c9dcf5", "#eef4fc"], W: ["#ffd24d", "#ffdf7a", "#ffe9a3"], A: ["#ff9a4d", "#ffb27d", "#ff7a35"], P: ["#ffffff"] };
  const moodOf = (w) => (/danger|dragg|broke|stopped|frighten|scared|early|pushed|died|abandon/i.test(w) ? "sad" : /forty|welcome|cards|hug|tried|trying|healthy|well|turns|comments|subscribe|hopeful|pablito|grooms|groomed|found this/i.test(w) ? "happy" : /why|mystery|then|but|fake/i.test(w) ? "wow" : "calm");
  const MOODS = Object.values(LINES).map((l) => ({ t: l.start, m: moodOf(l.tokens.map((x) => x.w).join(" ")) })).sort((a, b) => a.t - b.t);
  const spots = []; // { t, x, y (feet), s }
  const spot = (t, x, y, s) => spots.push({ t, x, y, s });
  if (V) {
    spot(0, 170, GY, 8.4);
    spot(ctaAt, 170, GY, 8.4);
  } else {
    spot(0, 150, GY, 5.6);
    spot(BT.start - 0.2, 150, GY, 5.6);
    spot(IT.start - 0.35, 960, 640, 14.5);
    spot((IT.lines[1] || WS).start - 0.45, 1770, GY, 5.6);
    SEC.forEach((x) => {
      spot(x.S, 960, 345, 5);
      spot(x.in0, x.side === "R" ? 150 : 1770, GY, 5.6);
    });
    spot(RC.start - 0.2, 150, GY, 5.6);
    spot(OU.start - 0.2, 1770, GY, 5.6);
  }
  function drawPip(t) {
    let k = spots.length - 1;
    while (k > 0 && spots[k].t > t) k--;
    const b = spots[k];
    const a = spots[k - 1] || b;
    const p = easeInOut(prog(t, b.t, b.t + 0.7));
    const far = Math.hypot(a.x - b.x, a.y - b.y);
    const hide = SKY ? prog(t, quietFrom - 0.1, quietFrom + 0.4) * (1 - prog(t, quietTo, quietTo + 0.6)) : 0;
    const sky2 = SKY && RC ? prog(t, RC.lines[RC.lines.length - 1].start - 0.5, RC.lines[RC.lines.length - 1].start) * (1 - prog(t, OU.start - 0.1, OU.start + 0.4)) : 0;
    const al = 1 - Math.max(hide, sky2);
    if (al <= 0.02) return;
    let m = "calm";
    let mt = 0;
    for (const q of MOODS) if (q.t <= t + 0.1) (m = q.m), (mt = q.t);
    const S = lerp(a.s, b.s, p);
    const jump = Math.sin(p * Math.PI) * Math.min(150, far * 0.16);
    const bob = m === "happy" ? Math.abs(Math.sin(t * 5)) * S * 1.4 : m === "sad" ? 0 : Math.sin(t * 2) * S * 0.25;
    const cx = lerp(a.x, b.x, p);
    const fy = lerp(a.y, b.y, p) - jump - bob;
    const lean = (m === "sad" ? 0.1 : Math.sin(t * 1.3) * 0.05) + Math.sin(p * Math.PI) * 0.12;
    const blink = t % 3.7 < 0.13 || (t + 1.9) % 5.3 < 0.12;
    const look = Math.sin(t * 0.8) * 0.8;
    const sc = Math.sin(p * Math.PI) * 14; // the dots loosen while he moves
    const D = S; // one owl cell = 2×2 dots
    g.globalAlpha = al;
    if (S > 5.2) { g.fillStyle = "rgba(20,18,15,.72)"; }
    SPR.owl.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch === ".") return;
      let q = ch === "P" ? "W" : ch;
      const eye = q === "W";
      if (eye && (blink || (m === "sad" && j < 6) || (m === "happy" && j > 6))) q = "B";
      const scarf = j === 9 && q === "B";
      const pal = scarf ? PC.A : PC[q] || PC.B;
      const wing = (i < 2 || i > 13) && j > 8 && j < 13 && m === "happy" ? -Math.abs(Math.sin(t * 9)) * 2 : 0;
      for (let e = 0; e < 4; e++) {
        const id2 = j * 64 + i * 4 + e;
        const u = (i + (e % 2) * 0.5 + 0.25 - 8) * D * 2 * 0.62;
        const v = (j + (e > 1 ? 0.5 : 0) + 0.25 + wing - 16) * D * 2 * 0.62;
        const w = Math.sin(t * 2.6 + i * 0.5 + j * 0.35) * D * 0.07;
        dot(cx + u - v * lean + w + (nz(id2) - 0.5) * sc, fy + v + (nz(id2 + 9) - 0.5) * sc, D * 0.31 * (0.88 + nz(id2 + 40) * 0.24), pal[id2 % pal.length]);
      }
    }));
    if (!blink) for (const ex of [4.0, 11.0]) { const u = (ex + 0.5 - 8 + look * 0.4) * D * 1.24; const v = (6.4 + (m === "sad" ? 0.7 : 0) - 16) * D * 1.24; dot(cx + u - v * lean, fy + v, D * (m === "wow" ? 1.35 : 1.15), "#1c1713"); dot(cx + u - v * lean + D * 0.4, fy + v - D * 0.4, D * 0.36, "#fff"); }
    // a flower in his wing once the goodbyes begin
    if (BLOOM && t > quietTo) { const fx = cx + (cx > W / 2 ? -1 : 1) * D * 10.5; const y0 = fy - D * 10; for (let j = 0; j < 7; j++) dot(fx, y0 + j * D * 0.9, D * 0.34, C.green); for (let a2 = 0; a2 < 6; a2++) dot(fx + Math.cos((a2 / 6) * TAU) * D * 1.3, y0 - D + Math.sin((a2 / 6) * TAU) * D * 1.3, D * 0.62, C.pink); dot(fx, y0 - D, D * 0.6, C.gold); }
    if (m === "wow" && t - mt < 1.6 && p >= 1) { const y = fy - D * 23 - Math.sin(prog(t, mt, mt + 0.4) * Math.PI) * 12; for (let j = 0; j < 4; j++) dot(cx + D * 6, y + j * D * 0.95, D * 0.45, C.orange); dot(cx + D * 6, y + 5.2 * D * 0.95, D * 0.5, C.orange); }
    g.globalAlpha = 1;
  }

  /* ================= measure and run ================= */
  caps.forEach(drawCaption);
  if (!V) { const c0 = txt.querySelector(".cap.zC"); if (c0) c0.classList.add("intro"); }
  await K.ready();
  await Promise.all(["800 90px Bricolage", "600 110px Fraunces", "400 30px Departure"].map((f) => document.fonts.load(f).catch(() => null)));
  await E.frame();
  // the name is sampled from the font, so it is built once the font is in
  const nm = SQ.find((q) => q.name === "name");
  if (nm) nm.pts = SCENES.name().pts;
  SQ.filter((q) => q.name === "one").forEach((q) => (q.pts = SCENES.one(CX[q.zk], V ? 410 : 336).pts));
  fits.forEach(([el, o]) => K.fit(el, o));
  hook((t) => {
    g.clearRect(0, 0, W, H);
    for (const s of STARS) { g.globalAlpha = 0.25 + 0.3 * Math.abs(Math.sin(t * 0.8 + s.p)); dot((s.x + t * s.v * 0.4) % W, s.y, s.r, C.cream); }
    g.globalAlpha = 1;
    drawSeq(t);
    drawGarden(t);
    drawPip(t);
  });
  K.ctaBursts(cta, ctaW);
  K.finalize();
})().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
  console.error(e);
});
