#!/usr/bin/env node
/**
 * Thumbnails for the "meridian" theme: one real photo full of light, and midnight itself, a thin upright line of soft gold. Behind the line the
 * picture is real, ahead of it the same picture is only gold square dots that thin out into the night where the words stand.
 *
 *   bin/studio small node video-engine/tools/meridian-thumb.mjs RUN [long-A long-B short-1 short-2 short-3]
 *
 * Reads RUN/media/T1..T4.jpg, writes RUN/thumbnails/<name>.jpg (1920x1080 and 1080x1920) and sheet.jpg with all of them, the wide ones also at
 * 320 px. Words, crops and grades are in LOOKS. Points in a photo are in units: a photo is always 2000 units wide. `at` (units) lies on `to`
 * (pixels) at `k` pixels a unit. A word gets its size from w (ink width), h (ink height) or size, and sits `gap` under the one before it.
 */
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { spawnSync } from "node:child_process"; import { fileURLToPath, pathToFileURL } from "node:url";
const ENGINE = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), args = process.argv.slice(2), run = path.resolve(args[0] || "."), only = args.slice(1), out = path.join(run, "thumbnails");
const font = (n) => `data:font/woff2;base64,${fs.readFileSync(path.join(ENGINE, "template/fonts", n)).toString("base64")}`;
const kit = fs.readFileSync(path.join(ENGINE, "template/classic/core/kit.js"), "utf8"), OWL = [...kit.match(/owl: \[([\s\S]*?)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]), COLORS = new Function("return " + kit.match(/MASCOT_COLORS = (\{[\s\S]*?\});/)[1])();

const nums = (s) => s.split(" ").map((p) => p.split(",").map(Number));
/* the edge of the Earth in T1, and in T3 every grape as a circle plus the stem they hang from (measured on the photos, in units) */
const LIMB = nums("-60,722 20,692 80,670 140,649 200,630 260,611 320,593 380,576 440,560 500,543 560,529 620,515 680,501 740,490 800,478 860,467 920,458 980,449 1040,441 1100,435 1160,428 1220,423 1280,419 1340,416 1400,413 1460,411 1520,410 1580,410 1640,409 1700,411 1760,412 1820,414 1880,418 1940,420 2060,428");
const GRAPES = nums("981,372,73 909,346,47 1060,372,65 867,429,65 828,524,54 861,551,57 764,623,59 810,668,69 731,720,54 777,819,64 876,773,61 900,802,57 972,756,55 1030,865,78 1129,948,69 1087,974,57 1161,1038,54 1144,1062,56 1158,1172,56 1240,1170,54 1290,1194,54 1325,1086,59 1336,1117,54 1366,1115,36 1393,1011,69 1452,1009,42 1444,942,60 1409,883,54 1374,890,56 1340,855,65 1443,822,38 1385,727,71 1470,732,51 1527,791,54 1583,787,47 1510,814,45 1556,683,61 1569,596,41 1501,613,58 1517,518,52 1422,505,62 1414,584,43 1422,670,43 1249,447,41 1201,439,38 1130,467,63 1304,505,47 1175,539,55 1283,635,52 1340,594,33 1385,682,58 1068,564,75 1192,654,79 945,508,65 973,670,74 1087,760,74 1194,862,79 1281,756,70 1285,951,62 1270,1000,69 1226,1082,45 927,587,41");
const STEM = nums("1131,190 1168,190 1164,305 1160,367 1161,391 1175,436 1190,470 1209,476 1254,489 1271,501 1312,501 1354,508 1371,494 1381,505 1374,517 1391,529 1402,549 1387,556 1427,595 1422,605 1385,593 1340,560 1302,532 1254,510 1209,499 1171,487 1154,456 1139,415 1130,398 1065,436 1010,470 996,467 999,450 1065,405 1121,375 1130,340");

const LOOKS = {
  "long-A": { photo: "T1", W: 1920, H: 1080, k: 0.885, at: [500, 110], to: [872, 0], grade: "earth", line: { x: 872, y0: 232, y1: 1130, fade: 410 }, dawn: [872, 386, 430, 0.55], clarity: [3, 0.22],
    words: [["NEW YEAR COMES", { x: 70, y: 124, w: 1240 }], ["38", { x: 70, gap: 40, w: 640, gold: 1 }], ["TIMES", { gap: 34, w: 640 }], ["One night. 26 hours.", { gap: 46, size: 58, small: 1 }], ["Who gets it last?", { gap: 26, size: 58, small: 1 }]], brand: [70, 68, 34], pip: [1826, 94, 54] },
  "long-B": { photo: "T1", W: 1920, H: 1080, k: 0.98, rot: 0.1, at: [1130, 432], to: [1130, 452], grade: "earth", line: { x: 372, y0: 440, y1: 1130, fade: 380 }, dawn: [1540, 500, 620, 1], behind: 1, clarity: [3, 0.22],
    words: [["MIDNIGHT", { x: 70, y: 150, w: 950 }], ["The same night, everywhere different", { x: 72, gap: 46, w: 946, small: 1 }], ["\u00d7", { x: 1096, y: 236, w: 128, gold: 1, behind: 1 }], ["38", { x: 1256, y: 92, w: 604, gold: 1, behind: 1 }]], brand: [70, 68, 34], pip: [98, 972, 54] },
  "short-1": { photo: "T2", W: 1080, H: 1920, k: 1.5, at: [612, 0], to: [0, 724], grade: "dusk", horizon: 1325, top: [790, 1050], line: { x: 150, y0: 806, y1: 1990, fade: 190 }, clarity: [16, 0.6],
    words: [["THE COUNTRY THAT", { x: 70, y: 292, w: 940 }], ["SKIPPED", { gap: 34, w: 940, gold: 1 }], ["A DAY", { gap: 36, same: 1, gold: 1 }], ["Thursday. Then Saturday.", { x: 72, gap: 44, size: 64, small: 1 }]], brand: [70, 236, 36], pip: [940, 640, 66] },
  "short-2": { photo: "T3", W: 1080, H: 1920, k: 0.84, at: [1150, 772], to: [540, 1278], grade: "grapes", ring: [540, 1264, 486], line: { x: 540, y0: 684, y1: 1990, fade: 0, thin: 1 }, clarity: [3, 0.4],
    words: [["12 GRAPES", { x: 70, y: 292, w: 940, gold2: 1 }], ["12 BELLS", { gap: 38, same: 1, gold2: 1 }], ["36 seconds. Can you do it?", { x: 72, gap: 42, size: 60, small: 1 }]], brand: [70, 236, 36], pip: [946, 520, 62] },
  "short-3": { photo: "T4", W: 1080, H: 1920, k: 0.98, at: [330, 0], to: [0, 758], grade: "cupola", top: [776, 960], face: [1190, 330, 250], line: { x: 176, y0: 866, y1: 1990, fade: 210 }, clarity: [3, 0.2],
    words: [["16", { x: 66, y: 286, h: 214, gold: 1 }], ["MIDNIGHTS", { x: 70, gap: 34, w: 940 }], ["IN 1 DAY", { gap: 32, h: 92 }], ["New Year, seen from space", { x: 72, gap: 36, size: 50, small: 1 }]], brand: [70, 236, 36], pip: [940, 394, 66] },
};

/** runs inside the page */
async function paint(v, A) {
  const { W, H } = v, wide = W > H, X = v.line.x, c = document.getElementById("c"), g = c.getContext("2d", { willReadFrequently: true });
  const off = (w = W, h = H) => { const q = document.createElement("canvas"); q.width = Math.ceil(w); q.height = Math.ceil(h); return [q, q.getContext("2d", { willReadFrequently: true })]; };
  const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = (x, a, b) => { const p = cl((x - a) / (b - a)); return p * p * (3 - 2 * p); }, mix = (a, b, p) => a + (b - a) * p, rnd = (i, j) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };
  /* one gold, from ember to lamp light */
  const STOPS = [[0, 6, 8, 16], [0.2, 98, 58, 18], [0.45, 194, 132, 50], [0.7, 240, 192, 102], [0.9, 253, 220, 148], [1, 255, 238, 196]], ramp = (q) => { q = cl(q); let i = 1; while (i < 5 && q > STOPS[i][0]) i++; const a = STOPS[i - 1], b = STOPS[i], p = (q - a[0]) / (b[0] - a[0]); return [mix(a[1], b[1], p), mix(a[2], b[2], p), mix(a[3], b[3], p)]; };
  const halo = (c2, x, y, rx, ry, a, col = "240,190,104") => { c2.save(); c2.translate(x, y); c2.scale(1, ry / rx); const G = c2.createRadialGradient(0, 0, 0, 0, 0, rx); for (let k = 0; k <= 12; k++) G.addColorStop(k / 12, `rgba(${col},${(a * (Math.exp(-((k / 12) ** 2) * 4.6) - 0.01)).toFixed(4)})`); c2.fillStyle = G; c2.fillRect(-rx, -rx, 2 * rx, 2 * rx); c2.restore(); };
  await Promise.all(["400 90px YoungSerif", "600 40px Outfit", "700 40px Outfit"].map((f) => document.fonts.load(f, "Aa8")));
  const im = new Image(); await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error("no photo " + A.photo)); im.src = A.photo; });
  { const G = g.createLinearGradient(0, 0, 0, H); G.addColorStop(0, "#090e1e"); G.addColorStop(0.5, "#070a14"); G.addColorStop(1, "#070a14"); g.fillStyle = G; g.fillRect(0, 0, W, H); }

  /* the photo in its place, then graded pixel by pixel */
  const u = im.width / 2000, seat = (c2, k) => { c2.translate(...v.to); c2.rotate(v.rot || 0); c2.scale(k, k); }, [P, p] = off();
  p.imageSmoothingQuality = "high"; p.fillStyle = "#000"; p.fillRect(0, 0, W, H); p.save(); seat(p, v.k / u); p.drawImage(im, -v.at[0] * u, -v.at[1] * u); p.restore();
  const [U, uc] = off(); uc.filter = `blur(${v.clarity[0]}px)`; uc.drawImage(P, 0, 0); const D = p.getImageData(0, 0, W, H), d = D.data, soft = uc.getImageData(0, 0, W, H).data, co = Math.cos(v.rot || 0), si = Math.sin(v.rot || 0),
    unit = (x, y) => [v.at[0] + ((x - v.to[0]) * co + (y - v.to[1]) * si) / v.k, v.at[1] + ((y - v.to[1]) * co - (x - v.to[0]) * si) / v.k], edge = (x) => { const T = A.LIMB; let i = 1; while (i < T.length - 1 && x > T[i][0]) i++; const a = T[i - 1], b = T[i]; return mix(a[1], b[1], cl((x - a[0]) / (b[0] - a[0]))); }, [Q, q] = off(), lamp = q.createImageData(W, H), l = lamp.data, F = v.face && [v.to[0] + (v.face[0] - v.at[0]) * v.k, v.to[1] + (v.face[1] - v.at[1]) * v.k, v.face[2] * v.k];
  const grade = {
    earth(i, r, gg, b, L, x, y) { const [ux, uy] = unit(x, y), e = uy - edge(ux), w = e < -8 ? 0 : Math.max(sm(r - b, 14, 80), sm(L, 0.62, 0.82)), air = sm(gg - Math.max(r, b), 3, 22), near = Math.exp(-((e / 16) ** 2)), S = [soft[i], soft[i + 1], soft[i + 2]], rim = sm(S[2] - Math.max(S[0], S[1]), 6, 34) * near, n = mix(L, (0.3 * S[0] + 0.59 * S[1] + 0.11 * S[2]) / 255, near) ** 1.22 * 1.24, G = ramp(((r * 0.6 + gg * 0.4) / 255) ** 1.08 * 0.98), base = [n * 84 + rim * 6, n * 132 + rim * 34, n * 216 + rim * 96];
      for (let k = 0; k < 3; k++) d[i + k] = mix(mix(base[k], [L * 250, L * 186, L * 84][k], air * 0.85), G[k], w) ;
      const a = w * sm(L, 0.34, 0.85); l[i] = 255 * a; l[i + 1] = 172 * a; l[i + 2] = 70 * a; l[i + 3] = 255; },
    dusk(i, r, gg, b, L, x, y) { const h = v.horizon, sea = y > h, hz = Math.exp(-(((y - h) / (sea ? 420 : 300)) ** 2)), up = sm(h - y, 150, 600), sat = (z) => mix(L * 255, z, 1.15), day = [sat(r), sat(gg), sat(b)];
      const cool = [L ** 1.35 * 92 + day[0] * 0.1, L ** 1.25 * 128 + day[1] * 0.16, L ** 1.1 * 176 + day[2] * 0.2], hot = [L ** 1.05 * 285, L ** 1.25 * 214, L ** 1.6 * 128], a = cl(sm(L, sea ? 0.4 : 0.34, sea ? 0.74 : 0.86) * (0.42 + 0.72 * hz)), dim = mix(1, 0.62, up) * (sea ? mix(1.06, 0.7, sm(y, h + 300, H)) : 1.04);
      for (let k = 0; k < 3; k++) d[i + k] = mix(cool[k], hot[k], a) * dim * 0.98 + [4, 5, 9][k]; },
    grapes(i, r, gg, b, L, x, y) { const [ux, uy] = unit(x, y), far = sm(ux, 1395, 1500) * (1 - sm(uy, 800, 880)), key = (1.1 - 0.24 * sm(y, 1180, 1720)) * (1 - 0.3 * far) * (1 - 0.26 * sm(L, 0.62, 0.95)); d[i] = 255 * cl((r / 255) ** 1.12 * 1.16 * key); d[i + 1] = 255 * cl((gg / 255) ** 1.16 * 1.1 * key); d[i + 2] = 255 * cl((b / 255) ** 1.16 * 1.02 * key); },
    cupola(i, r, gg, b, L, x, y) { const blue = sm(b - r, 6, 90), white = sm(L, 0.5, 0.95), f = F ? Math.exp(-(((x - F[0]) / F[2]) ** 2 + ((y - F[1]) / F[2]) ** 2)) : 0, up = 1 + 0.42 * f * (1 - blue), sky = Math.max(blue, white) * (1 - f), z = (q2, k) => mix((q2 / 255) ** 0.9, (q2 / 255) ** k * 0.98, sky) * 255;
      d[i] = z(r, 2) * up + 6; d[i + 1] = z(gg, 1.7) * up + 7; d[i + 2] = z(b, 1.3) * (1 + 0.3 * f * (1 - blue)) + 12; const e = 1 - 0.85 * sm(x, W - 150, W) * (1 - blue); for (let k = 0; k < 3; k++) d[i + k] = mix([7, 10, 20][k], d[i + k], e); },
  }[v.grade];
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const am = v.clarity[1], r = cl(d[i] + (d[i] - soft[i]) * am, 0, 255), gg = cl(d[i + 1] + (d[i + 1] - soft[i + 1]) * am, 0, 255), b = cl(d[i + 2] + (d[i + 2] - soft[i + 2]) * am, 0, 255); grade(i, r, gg, b, (0.3 * r + 0.59 * gg + 0.11 * b) / 255, x, y); }
  p.putImageData(D, 0, 0);
  if (v.grade === "earth") { q.putImageData(lamp, 0, 0); p.globalCompositeOperation = "lighter"; for (const [b, a] of [[4, 0.2], [16, 0.32], [60, 0.4]]) { p.filter = `blur(${b}px)`; p.globalAlpha = a; p.drawImage(Q, 0, 0); } p.filter = "none"; p.globalAlpha = 1; p.globalCompositeOperation = "source-over"; }

  /* which part of the photo stays: right of the line and below the words, or under the edge of the Earth, or only the grapes */
  const [M, m] = off(), poly = (c2, L) => { c2.beginPath(); L.forEach(([x, y], i) => c2[i ? "lineTo" : "moveTo"](x, y)); }, inPhoto = (c2, f) => { c2.save(); seat(c2, v.k); c2.translate(-v.at[0], -v.at[1]); f(); c2.restore(); }; m.fillStyle = "#fff";
  if (v.grade === "grapes") {
    const [C, cc] = off(); cc.fillStyle = "#fff"; inPhoto(cc, () => { cc.beginPath(); for (const [x, y, r] of A.GRAPES) { cc.moveTo(x + r, y); cc.arc(x, y, r - 1.6, 0, 7); } cc.fill(); poly(cc, [[950, 420], [1130, 400], [1300, 540], [1440, 560], [1560, 690], [1440, 800], [1390, 1000], [1290, 1160], [1160, 1150], [1090, 940], [880, 800], [790, 720], [830, 560]]); cc.fill(); poly(cc, A.STEM); cc.fill(); });
    m.filter = "blur(1.3px)"; m.drawImage(C, 0, 0); m.filter = "none";
    /* the light falls off towards the edge, so nothing of the bright vineyard is left round the fruit */
    const [E, ec] = off(); ec.fillStyle = "#000"; ec.fillRect(0, 0, W, H); ec.globalCompositeOperation = "destination-out"; ec.filter = "blur(9px)"; ec.drawImage(C, 0, 0); ec.filter = "none"; p.globalAlpha = 0.95; p.drawImage(E, 0, 0); p.globalAlpha = 1;
  } else { if (v.grade === "earth") inPhoto(m, () => { poly(m, [...A.LIMB, [2200, 2400], [-200, 2400]]); m.filter = "blur(1.6px)"; m.fill(); m.filter = "none"; }); else m.fillRect(0, 0, W, H);
    if (v.top) { const G = m.createLinearGradient(0, v.top[0], 0, v.top[1]); for (let k = 0; k <= 12; k++) G.addColorStop(k / 12, `rgba(0,0,0,${sm(k / 12, 0, 1).toFixed(3)})`); m.globalCompositeOperation = "destination-in"; m.fillStyle = G; m.fillRect(0, 0, W, H); } }
  const [L, lc] = off(); lc.drawImage(P, 0, 0); lc.globalCompositeOperation = "destination-in"; lc.drawImage(M, 0, 0);

  /* words, fitted by their ink: x and y are the left and the top of the letters themselves */
  let last = { x: 0, y: 0, size: 0 }; const gold = (c2, a, b) => { const f = c2.createLinearGradient(0, a, 0, b); f.addColorStop(0, "#ffe2a4"); f.addColorStop(0.48, "#f4c46c"); f.addColorStop(1, "#de9d43"); return f; };
  const write = (c2, s, o) => { let size = o.same ? last.size : o.size || 200; const set = () => { c2.font = o.small ? `600 ${size}px Outfit` : `400 ${size}px YoungSerif`; c2.letterSpacing = `${(o.small ? 0 : 0.01) * size}px`; return c2.measureText(s); }; let k = set(); if (o.w) { size *= o.w / (k.actualBoundingBoxLeft + k.actualBoundingBoxRight); k = set(); } if (o.h) { size *= o.h / k.actualBoundingBoxAscent; k = set(); }
    const asc = o.small ? size * 0.7 : k.actualBoundingBoxAscent, x0 = o.x ?? last.x, y0 = o.y ?? last.y + o.gap, x = x0 + k.actualBoundingBoxLeft, y = y0 + asc, f = o.small ? "#f4ead2" : o.gold ? gold(c2, y - asc, y) : "#fffaf0";
    c2.save(); if (!o.behind) { c2.shadowColor = "rgba(4,6,14,.92)"; c2.shadowBlur = o.small ? 18 : 34; c2.shadowOffsetY = 3; c2.fillStyle = f; c2.fillText(s, x, y); } c2.restore(); c2.fillStyle = f; c2.fillText(s, x, y); if (o.gold2) { c2.fillStyle = gold(c2, y - asc, y); c2.fillText(s.split(" ")[0], x, y); } last = { x: x0, y: y0 + asc, size }; };

  /* small square stars, so the night above the words is not empty */
  for (let i = 0; i < (wide ? 0 : 34); i++) { const x = rnd(i, 3) * W, y = 14 + rnd(i, 7) * 176, z = 2 + Math.floor(rnd(i, 11) * 4); g.fillStyle = `rgba(244,226,190,${(0.12 + 0.4 * rnd(i, 13) ** 2).toFixed(3)})`; g.fillRect(x, y, z, z); }

  /* ahead of the line: the same picture in gold square dots */
  const dots = () => { const pitch = wide ? 20 : 19, cw = Math.ceil(W / pitch) + 1, ch = Math.ceil(H / pitch), [S, s] = off(cw, ch), ox = (X % pitch) - pitch; s.imageSmoothingQuality = "high"; s.drawImage(v.grade === "earth" ? L : P, ox, 0, cw * pitch, ch * pitch, 0, 0, cw, ch); const e = s.getImageData(0, 0, cw, ch).data;
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const x = ox + (i + 0.5) * pitch, y = (j + 0.5) * pitch, a = (X - x) / v.line.fade; if (a < 0 || a > 1.25) continue; const o = (j * cw + i) * 4, b = ((0.3 * e[o] + 0.59 * e[o + 1] + 0.11 * e[o + 2]) * (e[o + 3] / 255)) / 255, z = cl(1.14 - a * 0.95 - rnd(i, j) * 0.4) * (v.top ? sm(y, v.top[0], v.top[1]) : sm(y, v.line.y0 - 40, v.line.y0 + 150)); if (z < 0.07) continue;
      const T = cl(b * 1.55 + 0.04), C = ramp(0.2 + T * 0.68), sz = pitch * (0.24 + 0.58 * Math.sqrt(T)) * (0.45 + 0.55 * z); g.fillStyle = `rgba(${C.map(Math.round)},${cl(z * (0.2 + T * 1.35)).toFixed(3)})`; g.fillRect(x - sz / 2, y - sz / 2, sz, sz); } };

  /* the line of midnight, its light falls on the real side */
  const line = () => { const { y0, y1, thin } = v.line, vert = (a, col) => { const G = g.createLinearGradient(0, y0, 0, y1); G.addColorStop(0, `rgba(${col},0)`); G.addColorStop(thin ? 0.05 : 0.2, `rgba(${col},${a})`); G.addColorStop(0.9, `rgba(${col},${a})`); G.addColorStop(1, `rgba(${col},0)`); return G; };
    const [B, bc] = off(), r = thin ? 60 : 300, G = bc.createLinearGradient(X - 90, 0, X + r, 0); for (let k = 0; k <= 40; k++) { const x = -90 + ((90 + r) * k) / 40, a = x < 0 ? Math.exp(-((x / 24) ** 2)) : Math.exp(-((x / (thin ? 24 : 100)) ** 2)); G.addColorStop(k / 40, `rgba(240,190,104,${(a * 0.34).toFixed(3)})`); } bc.fillStyle = G; bc.fillRect(X - 90, y0, 90 + r, y1 - y0); bc.globalCompositeOperation = "destination-in"; bc.fillStyle = vert(1, "0,0,0"); bc.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "lighter"; g.drawImage(B, 0, 0); g.filter = "blur(5px)"; g.fillStyle = vert(0.75, "250,206,124"); g.fillRect(X - 6, y0, 12, y1 - y0); g.filter = "none"; g.globalCompositeOperation = "source-over"; g.fillStyle = vert(1, "255,238,200"); g.fillRect(X - 2.5, y0, 5, y1 - y0); };

  const real = () => { g.save(); if (v.grade !== "grapes") { g.beginPath(); g.rect(X, 0, W - X, H); g.clip(); } g.drawImage(L, 0, 0); g.restore(); };
  if (v.grade === "earth") { /* the photo is light added to the night, so its black sky is the same night the words stand on */
    const clip = (f) => { g.save(); g.beginPath(); g.rect(X, 0, W - X, H); g.clip(); f(); g.restore(); }, [dx, dy, dr, da] = v.dawn, add = () => { g.globalCompositeOperation = "lighter"; };
    if (v.behind) { /* the number rises behind the edge of the Earth like a sun */ add(); halo(g, dx, dy, dr, dr * 0.5, 0.36); g.globalCompositeOperation = "source-over"; for (const [t, o] of v.words) if (o.behind) write(g, t, o); const [N, nc] = off(); nc.drawImage(M, 0, 0); nc.globalCompositeOperation = "source-in"; nc.fillStyle = "#070a14"; nc.fillRect(0, 0, W, H); clip(() => g.drawImage(N, 0, 0));
      /* and no star or haze of the photo lies in front of it */ const [B, bc] = off(); for (const [t, o] of v.words) if (o.behind) write(bc, t, o); bc.globalCompositeOperation = "destination-out"; bc.drawImage(M, 0, 0); p.globalCompositeOperation = "destination-out"; p.drawImage(B, 0, 0); p.globalCompositeOperation = "source-over"; }
    clip(() => { add(); g.drawImage(P, 0, 0); const G = g.createRadialGradient(dx, dy, dr * 0.1, dx, dy, dr); G.addColorStop(0, "rgba(255,206,122,1)"); G.addColorStop(0.55, "rgba(246,190,104,.5)"); G.addColorStop(1, "rgba(240,180,90,0)");
      for (const [w, b, a] of [[4, 1, 0.9], [16, 8, 0.6], [60, 34, 0.42]]) { const [Z, zc] = off(); inPhoto(zc, () => { poly(zc, A.LIMB); zc.lineWidth = w; zc.strokeStyle = "#fff"; zc.stroke(); }); zc.globalCompositeOperation = "source-in"; zc.fillStyle = G; zc.fillRect(0, 0, W, H); g.filter = `blur(${b}px)`; g.globalAlpha = a * da; g.drawImage(Z, 0, 0); } });
    g.filter = "none"; g.globalAlpha = 1; dots(); line();
  } else if (v.ring) { /* 12 lights round the grapes, one for each bell; the light behind the fruit is made of dots as well */
    const [x0, y0, R] = v.ring, pt = 21; g.globalCompositeOperation = "lighter"; halo(g, x0, y0, 560, 560, 0.26); g.globalCompositeOperation = "source-over";
    for (let j = -22; j <= 22; j++) for (let i = -22; i <= 22; i++) { const r = Math.hypot(i, j) * pt / R; if (r > 0.9) continue; const a = Math.exp(-((r / 0.66) ** 2)), z = pt * 0.74 * Math.sqrt(a) * (0.8 + 0.2 * rnd(i, j)); g.fillStyle = `rgba(240,192,104,${(0.5 * a).toFixed(3)})`; g.fillRect(x0 + i * pt - z / 2, y0 + j * pt - z / 2, z, z); }
    line(); real(); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 - Math.PI / 2, x = x0 + Math.cos(a) * R, y = y0 + Math.sin(a) * R, z = i ? 44 : 60; g.globalCompositeOperation = "lighter"; halo(g, x, y, i ? 120 : 170, i ? 120 : 170, i ? 0.55 : 0.75); g.globalCompositeOperation = "source-over"; g.fillStyle = i ? "#f6cd7e" : "#fff0cc"; g.fillRect(x - z / 2, y - z / 2, z, z); }
  } else { real(); dots(); line(); }

  last = { x: 0, y: 0, size: 0 }; for (const [t, o] of v.words) if (!o.behind) write(g, t, o);
  { const [x, y, z] = v.brand; g.fillStyle = "#f0c674"; g.fillRect(x, y - z * 0.27, z * 0.5, z * 0.5); g.font = `700 ${z}px Outfit`; g.letterSpacing = `${z * 0.14}px`; g.fillStyle = "#f4ead2"; g.textBaseline = "middle"; g.fillText("THE DAILY BRIEF", x + z * 0.9, y); g.textBaseline = "alphabetic"; }
  { const [x, y, R] = v.pip, disc = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }; g.save(); g.shadowColor = "rgba(240,198,116,.4)"; g.shadowBlur = R * 0.5; disc(R * 1.07, "#f0c674"); g.restore(); const G = g.createRadialGradient(x, y - R * 0.24, 0, x, y, R); G.addColorStop(0, "#fffaf0"); G.addColorStop(1, "#f3dfb4"); disc(R, G); const z = (R * 1.44) / 16; A.OWL.forEach((row, j) => [...row].forEach((h, i) => { if (h === ".") return; g.fillStyle = A.COLORS[h][(i + j) % 2]; g.beginPath(); g.arc(x + (i - 7.5) * z, y + (j - 7.5) * z, z * 0.45, 0, 7); g.fill(); })); }
  /* a breath of grain, so the night does not break into bands in the jpg */
  const N = g.getImageData(0, 0, W, H), n = N.data; let s = 7; for (let i = 0; i < n.length; i += 4) { s = (s * 16807) % 2147483647; const e = (s / 2147483647 - 0.5) * 4; n[i] += e; n[i + 1] += e; n[i + 2] += e; } g.putImageData(N, 0, 0);
}

fs.mkdirSync(out, { recursive: true });
/* "lnum": the serif's figures stand as tall as its capitals */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "meridianthumb-")), FACES = `@font-face{font-family:YoungSerif;src:url(${font("youngserif.woff2")});font-feature-settings:"lnum" 1}@font-face{font-family:Outfit;font-weight:100 900;src:url(${font("outfit.woff2")})}`;
let bad = 0;
for (const [name, v] of Object.entries(LOOKS)) {
  if (only.length && !only.includes(name)) continue;
  const A = { photo: pathToFileURL(path.join(run, "media", v.photo + ".jpg")).href, OWL, COLORS, LIMB, GRAPES, STEM }, f = path.join(tmp, name + ".html"), png = path.join(tmp, name + ".png"), jpg = path.join(out, name + ".jpg");
  fs.writeFileSync(f, `<!doctype html><meta charset="utf-8"><style>${FACES}*{margin:0}html,body{width:${v.W}px;height:${v.H}px;overflow:hidden;background:#070a14}canvas{display:block}</style><canvas id="c" width="${v.W}" height="${v.H}"></canvas><script>(${paint})(${JSON.stringify(v)},${JSON.stringify(A)}).catch((e)=>console.error(e.stack))</script>`);
  const r = spawnSync(process.env.CHROME || "google-chrome", ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--enable-logging=stderr", `--user-data-dir=${path.join(tmp, "prof")}`, `--window-size=${v.W},${v.H}`, "--virtual-time-budget=60000", `--screenshot=${png}`, pathToFileURL(f).href], { encoding: "utf8" });
  if (!fs.existsSync(png) || fs.statSync(png).size < 4e5) { console.error(name, "FAILED: the page was not painted\n" + (r.stderr || "").split("\n").filter((x) => /CONSOLE/.test(x)).join("\n").slice(0, 900)); bad++; continue; }
  spawnSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-pix_fmt", "yuvj444p", "-q:v", "2", jpg]); console.log(name, `${(fs.statSync(jpg).size / 1024).toFixed(0)} KB`);
}
/* one sheet: the two wide ones, the three upright ones, and all of them at the size of a phone */
const all = Object.keys(LOOKS).map((n) => path.join(out, n + ".jpg")), put = [[0, 960, 540, 13, 13], [1, 960, 540, 987, 13], [2, 432, 768, 13, 573], [3, 432, 768, 465, 573], [4, 432, 768, 917, 573], [0, 320, 180, 1380, 573], [1, 320, 180, 1380, 773], [2, 180, 320, 1380, 985], [3, 180, 320, 1572, 985], [4, 180, 320, 1764, 985]];
if (all.every((f) => fs.existsSync(f))) { const F = put.map(([n, w, h], i) => `[${n}:v]format=gbrp,scale=${w}:${h}:flags=lanczos[p${i}]`).join(";") + ";color=0x2a2a2e:s=1960x1354:d=1,format=gbrp[z0];" + put.map(([, , , x, y], i) => `[z${i}][p${i}]overlay=${x}:${y}:format=gbrp[z${i + 1}]`).join(";"); spawnSync("ffmpeg", ["-v", "error", "-y", ...all.flatMap((f) => ["-i", f]), "-filter_complex", F, "-map", `[z${put.length}]`, "-frames:v", "1", "-pix_fmt", "yuvj444p", "-q:v", "2", path.join(out, "sheet.jpg")], { stdio: "inherit" }); console.log(path.join(out, "sheet.jpg")); }
fs.rmSync(tmp, { recursive: true, force: true }); process.exit(bad ? 1 : 0);
