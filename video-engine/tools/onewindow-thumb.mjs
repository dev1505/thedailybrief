#!/usr/bin/env node
/**
 * Thumbnails for the "onewindow" theme: a dusk house front, one lit balcony, the person cut out and very large in its light, 2-4 heavy words, Pip.
 *   bin/studio small node video-engine/tools/onewindow-thumb.mjs RUN --pic salman.jpg [--picS other.jpg]
 *        [--title "SHOTS WERE|FIRED.|*HE STAYED."] [--titleS …]   | = new line, * = coral line
 *        [--face 330] [--faceS 620]                             how tall the face is, in px of the finished picture (the person is placed by the face)
 *        [--at 930,280] [--atS 540,1120]                        where the middle of the face stands (px in 1280x720 / 1080x1920)
 *        [--glass 1]                                            a clear pane beside the person, its edge well away from the face (0 = none)
 *        [--size 180] [--sizeS 250]                             largest letters; every line is made to fit its column by itself   [--col 620] column width, wide one (575)
 *        [--name NAME]                                          → RUN/thumbnails/NAME-long.jpg (1280x720), NAME-short.jpg (1080x1920)
 */
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const ENGINE = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), args = process.argv.slice(2), run = path.resolve(args[0] || "."), opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
if (!opt("pic")) { console.error("--pic FILE is missing"); process.exit(2); }
const { VISION_PY, FACE_MODEL } = await import(path.join(ENGINE, "dist/imagepick.js"));
const b64 = (f, m) => `data:${m};base64,${fs.readFileSync(f).toString("base64")}`, esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const kit = fs.readFileSync(path.join(ENGINE, "template/classic/core/kit.js"), "utf8"), OWL = [...kit.match(/owl: \[([\s\S]*?)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]), COLORS = new Function("return " + kit.match(/MASCOT_COLORS = (\{[\s\S]*?\});/)[1])();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "owth-")), out = path.join(run, "thumbnails"); fs.mkdirSync(out, { recursive: true });
/* cut the person out: the whole outline (shoulders too), the biggest face found, soft where the photo itself ends */
const PY = `import sys, json, cv2, numpy as np
from PIL import Image
from rembg import new_session, remove
model, s, res = sys.argv[1], new_session("isnet-general-use"), []
for f, o in zip(sys.argv[2::2], sys.argv[3::2]):
    im = Image.open(f).convert("RGB"); W, H = im.size; k = min(1, 1800 / max(W, H)); im = im.resize((round(W * k), round(H * k))); W, H = im.size
    a = np.array(remove(im, session=s, only_mask=True)).astype(np.float32) / 255; n, lab, st, _ = cv2.connectedComponentsWithStats((a > .5).astype(np.uint8), 8)
    if n < 2: sys.exit("nobody found in " + f)
    a *= cv2.dilate((lab == 1 + int(np.argmax(st[1:, 4]))).astype(np.uint8), np.ones((5, 5), np.uint8)); r = max(1, round(max(W, H) / 900)); a = cv2.GaussianBlur(cv2.erode(np.clip((a - .35) / .5, 0, 1), np.ones((2 * r + 1, 2 * r + 1), np.uint8)), (0, 0), .8 * r)
    x = np.arange(W) / W; a = a * np.clip(np.minimum(x, 1 - x) / .035, 0, 1)[None, :]
    d = cv2.FaceDetectorYN.create(model, "", (W, H), .7); fc = d.detect(np.array(im)[..., ::-1].copy())[1]
    if fc is None: sys.exit("no face in " + f)
    b = max(fc, key=lambda q: q[2] * q[3]); Image.fromarray(np.dstack([np.array(im), (a * 255).astype(np.uint8)]), "RGBA").save(o); res.append(dict(w=W, h=H, face=[float(b[0]) / W, float(b[1]) / H, float(b[0] + b[2]) / W, float(b[1] + b[3]) / H]))
print(json.dumps(res))`;
const files = [...new Set([opt("pic"), opt("picS", opt("pic"))])].map((f) => path.resolve(f)), py0 = spawnSync(VISION_PY, ["-I", "-c", PY, FACE_MODEL, ...files.flatMap((f, i) => [f, path.join(tmp, `cut${i}.png`)])], { encoding: "utf8" });
if (py0.status !== 0) { console.error("cut-out failed: " + py0.stderr.slice(-400)); process.exit(1); } const cuts = JSON.parse(py0.stdout.trim().split("\n").pop());
for (const v of [false, true]) {
  const W = v ? 1080 : 1280, H = v ? 1920 : 720, T = opt(v ? "titleS" : "title", opt("title", v ? "SHOTS FIRED.|*HE STAYED." : "SHOTS|FIRED.|*HE STAYED.")).split("|"), file = path.resolve((v && opt("picS")) || opt("pic")), cut = cuts[files.indexOf(file)], png0 = path.join(tmp, `cut${files.indexOf(file)}.png`), fb = cut.face;
  const rail = v ? 1590 : 616, rh = v ? 118 : 72, [fx, fy] = opt(v ? "atS" : "at", v ? "540,1120" : "930,280").split(",").map(Number), Z = +opt(v ? "sizeS" : "size", v ? 250 : 180), colW = v ? 960 : +opt("col", 575), glass = +opt("glass", 1);
  /* the person, placed by the face; big enough to reach the balustrade */
  let fh = +opt(v ? "faceS" : "face", v ? 620 : 330), k = fh / ((fb[3] - fb[1]) * cut.h); const mid = (fb[1] + fb[3]) / 2, need = rail + 12; if (fy + (1 - mid) * cut.h * k < need) k = (need - fy) / ((1 - mid) * cut.h); const pw = cut.w * k, px = fx - ((fb[0] + fb[2]) / 2) * pw, py = fy - mid * cut.h * k;
  let sd = 77; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647), X = [];
  const hx0 = v ? -40 : 612, dw = v ? 860 : 500, dx = v ? 110 : Math.max(hx0 + 50, Math.min(fx - dw / 2, W - dw - 40)), dy = v ? 700 : 34, rect = (x, y, w, h, f, o = "") => X.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="${f}" ${o}/>`);
  rect(0, 0, W, H, "url(#sky)");
  /* the city far away, and palms */
  for (let x = -20; x < W; ) { const w = 60 + 90 * rnd(), h = (v ? 260 : 110) + (v ? 260 : 170) * rnd() ** 1.5; rect(x, rail - h, w, h, "#2b1638"); for (let y = rail - h + 14; y < rail - 10; y += 24) for (let q = x + 10; q < x + w - 14; q += 21) if (rnd() > 0.8) rect(q, y, 8, 11, "#ff9a5a", 'opacity=".45"'); x += w; }
  /* the house: a dark wall, a slab, other windows, the lit balcony door with its curtains */
  rect(hx0, 0, W - hx0 + 40, rail + 10, "url(#wall)"); rect(hx0, 0, 7, rail, "#5a3b66", 'opacity=".7"');
  const small = (x, y, w, h, on) => { rect(x - 7, y - 7, w + 14, h + 7, "#4a3156"); rect(x - 14, y + h, w + 28, 8, "#5d416a"); rect(x, y, w, h, on ? "url(#warm)" : "#1b112c"); rect(x + w / 2 - 2.5, y, 5, h, "#2b1a38"); rect(x, y + h * 0.3, w, 4, "#2b1a38"); };
  if (v) { for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) small(30 + i * 215, -60 + j * 270, 118, 178, [3, 5, 9, 11, 14].includes(i * 3 + j)); } else { small(W - 74, 60, 92, 150, 1); small(W - 74, 330, 92, 150, 0); }
  X.push(`<ellipse cx="${dx + dw / 2}" cy="${(dy + rail) / 2}" rx="${dw * 1.05}" ry="${(rail - dy) * 0.95}" fill="url(#halo)"/>`); rect(dx - 24, dy - 24, dw + 48, rail - dy + 30, "#6a4668"); rect(dx, dy, dw, rail - dy + 10, "url(#door)");
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const w = dw * 0.024, cx = s < 0 ? dx + i * w : dx + dw - (i + 1) * w; rect(cx, dy, w + 0.6, rail - dy + 10, i % 2 ? "#e8764a" : "#b34a3e", 'opacity=".88"'); }
  /* in front of the person: the white balustrade with the window's light on it, then the crowd's hands and phones */
  const Y = []; { const per = v ? 72 : 46, top = rh * 0.2, m = rh * 0.68, f = (x, r, u) => `${(x + r * per).toFixed(1)} ${(rail + top + m * u).toFixed(1)}`; Y.push(`<rect x="0" y="${rail + top}" width="${W}" height="${m}" fill="#1d1029" opacity=".62"/>`); const L = [[0, 0.17], [0.1, 0.17], [0.18, 0.09], [0.4, 0.13], [0.62, 0.23], [0.8, 0.16], [0.9, 0.1], [1, 0.19]]; for (let x = per / 2; x < W + per; x += per) Y.push(`<path d="M${L.map(([u, r]) => f(x, r, u)).join("L")}L${[...L].reverse().map(([u, r]) => f(x, -r, u)).join("L")}Z" fill="url(#rail)"/>`); Y.push(`<rect x="0" y="${rail}" width="${W}" height="${top}" fill="#fff0ea"/><rect x="0" y="${rail + top - 5}" width="${W}" height="5" fill="#b0869a"/><rect x="0" y="${rail + top + m}" width="${W}" height="${rh * 0.12}" fill="#c9a5ae"/><rect x="0" y="${rail}" width="${W}" height="${rh}" fill="url(#onrail)"/><rect x="0" y="${rail + rh}" width="${W}" height="${H - rail - rh}" fill="#190e25"/>`); }
  const rows = v ? [[rail + rh + 66, 30], [rail + rh + 122, 38], [H + 4, 48]] : [[rail + rh + 26, 19]]; rows.forEach(([y, r], j) => { const col = ["#2a1739", "#1d1029", "#120919"][v ? j : 1]; for (let x = -r + j * 17; x < W + r * 2; x += r * 2.5) { const X0 = x + 9 * rnd(), Y0 = y + 9 * rnd(); Y.push(`<ellipse cx="${X0}" cy="${Y0}" rx="${r * 0.82}" ry="${r}" fill="${col}"/><ellipse cx="${X0}" cy="${Y0 + r * 2.4}" rx="${r * 1.6}" ry="${r * 1.7}" fill="${col}"/>`); if (rnd() > 0.42) { const a = X0 + r * (rnd() > 0.5 ? 1.35 : -1.35), b = Y0 - r * (1.2 + 0.9 * rnd()); Y.push(`<path d="M${a} ${Y0 + r * 2}L${a} ${b}" stroke="${col}" stroke-width="${r * 0.5}" stroke-linecap="round"/><circle cx="${a}" cy="${b}" r="${r * 1.5}" fill="url(#dot)"/>`); } } });
  /* a clear pane next to the person: only thin edges and one pale streak, all of it outside the face */
  const G = []; if (glass) { const a = dx - (v ? 44 : 30), b = v ? 1014 : W - 18, t = dy + (v ? 30 : 12); X.push(`<path d="M${a} ${t}H${b}" stroke="#eef2ff" stroke-width="${v ? 5 : 3.5}" opacity=".62"/>`); G.push(`<rect x="${a}" y="${t}" width="${b - a}" height="${rail - t}" fill="#dfe6ff" opacity=".05"/><path d="M${a} ${rail}V${t}M${b} ${t}V${rail}" fill="none" stroke="#eef2ff" stroke-width="${v ? 5 : 3.5}" opacity=".62"/><path d="M${a + (v ? 12 : 9)} ${rail}V${t + 9}" stroke="#eef2ff" stroke-width="2" opacity=".35"/>`); }
  const R = v ? 78 : 40, cx = v ? 138 : 82, cy = v ? 170 : 62, z = (R * 1.44) / 16, owl = OWL.map((row, j) => [...row].map((c, i) => (c === "." ? "" : `<circle cx="${cx + (i - 7.5) * z}" cy="${cy + (j - 7.5) * z}" r="${z * 0.45}" fill="${COLORS[c][(i + j) % 2]}"/>`)).join("")).join("");
  const stop = (a) => a.map(([o, c, q]) => `<stop offset="${o}" stop-color="${c}"${q == null ? "" : ` stop-opacity="${q}"`}/>`).join(""), lin = (id, a, h = 0) => `<linearGradient id="${id}" x1="0" y1="0" x2="${h}" y2="${1 - h}">${stop(a)}</linearGradient>`, rad = (id, a) => `<radialGradient id="${id}">${stop(a)}</radialGradient>`, at = (dx + dw / 2) / W;
  const defs = `<defs>${lin("sky", [[0, "#1c1036"], [0.45, "#4a2160"], [0.85, "#93406a"], [1, "#a84c66"]])}${lin("wall", [[0, "#24153a"], [1, "#38214a"]])}${lin("warm", [[0, "#e0674a"], [1, "#ffbe86"]])}${lin("rail", [[0, "#f6dedd"], [1, "#a98298"]])}${rad("halo", [[0, "#ff9a5a", 0.75], [0.55, "#ff8a52", 0.34], [1, "#ff7a4a", 0]])}<radialGradient id="door" cx=".5" cy=".46" r=".72">${stop([[0, "#fff0d8"], [0.4, "#ffc48c"], [0.75, "#ff9152"], [1, "#d65f42"]])}</radialGradient>${rad("dot", [[0, "#fffaf0", 1], [0.14, "#ffeeda", 1], [0.26, "#ffbe8c", 0.5], [0.6, "#ff9a5a", 0.13], [1, "#ff9a5a", 0]])}<linearGradient id="onrail" x1="0" x2="1" y1="0" y2="0">${stop([[0, "#2a1440", 0.5], [Math.max(0.01, at - 0.32), "#2a1440", 0.36], [at, "#ff9a5a", 0.32], [Math.min(0.99, at + 0.32), "#2a1440", 0.36], [1, "#2a1440", 0.5]])}</linearGradient></defs>`;
  const svg = (x, d = "") => `<svg width="${W}" height="${H}">${d}${x}</svg>`;
  const html = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:B;font-weight:400 800;src:url(${b64(path.join(ENGINE, "template/fonts/baloo2.woff2"), "font/woff2")})}
*{margin:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;overflow:hidden;background:#150c22}body>*{position:absolute}svg{left:0;top:0}
.p{left:${px}px;top:${py}px;width:${pw}px;filter:brightness(1.07) contrast(1.07) saturate(1.12) drop-shadow(0 0 3px rgba(255,214,170,.85)) drop-shadow(0 0 ${v ? 34 : 22}px rgba(60,16,30,.55))}
.sh{inset:0;background:${v ? "linear-gradient(180deg,rgba(24,12,40,.9) 0%,rgba(24,12,40,.74) 34%,rgba(24,12,40,0) 45%)" : "linear-gradient(90deg,rgba(24,12,40,.8) 0%,rgba(24,12,40,.58) 38%,rgba(24,12,40,0) 52%)"}}
.t{left:${v ? 60 : 44}px;top:${v ? 270 : 122}px;font:800 ${Z}px/.86 B;letter-spacing:-.02em;white-space:nowrap}.t div{width:max-content;color:#fff6ec;text-shadow:0 5px 0 rgba(24,10,36,.75),0 0 30px rgba(24,10,36,.9)}.t .c{color:#ffa566}
.id{left:${v ? 240 : 138}px;top:${v ? 140 : 40}px;font:700 ${v ? 60 : 42}px/1 B;color:#ffe6d2;text-shadow:0 0 14px rgba(24,10,36,.9)}</style>
${svg(X.join(""), defs)}<img class="p" src="${b64(png0, "image/png")}">${svg(G.join("") + Y.join(""))}<div class="sh"></div>${svg(`<circle cx="${cx}" cy="${cy}" r="${R + 5}" fill="#ff9a5a"/><circle cx="${cx}" cy="${cy}" r="${R}" fill="#fff0e2"/>${owl}`)}
<div class="id">The Daily Brief</div><div class="t">${T.map((l) => `<div class="${l[0] === "*" ? "c" : ""}">${esc(l.replace(/^\*/, ""))}</div>`).join("")}</div>
<script>document.fonts.ready.then(()=>{const T=document.querySelector(".t"),room=${v ? Math.max(300, py - 270 + 4) : rail - 122 - 6},r=[...T.children];r.forEach(d=>{d.style.fontSize=Math.min(${Z}*1.3,${Z}*${colW}/d.offsetWidth)+"px"});const k=Math.min(1,room/T.offsetHeight);if(k<1)r.forEach(d=>{d.style.fontSize=parseFloat(d.style.fontSize)*k+"px"})})</script>`;
  const n = v ? "short" : "long", f = path.join(tmp, n + ".html"), png = path.join(tmp, n + ".png"), o = path.join(out, `${opt("name", "onewindow")}-${n}.jpg`); fs.writeFileSync(f, html);
  spawnSync(process.env.CHROME || "google-chrome", ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${path.join(tmp, "prof")}`, `--window-size=${W},${H}`, "--virtual-time-budget=3000", `--screenshot=${png}`, `file://${f}`], { stdio: "ignore" });
  spawnSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-q:v", "2", o]); console.log(fs.existsSync(png) ? `${o}  (face ${Math.round((fb[3] - fb[1]) * cut.h * k)} px high)` : n + " FAILED");
}
fs.rmSync(tmp, { recursive: true, force: true });
