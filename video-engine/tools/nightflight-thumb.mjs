#!/usr/bin/env node
/**
 * Thumbnails for the "nightflight" theme: the film's own 3D city at night with its glow, a real picture in the sky above, joined by the dots of
 * light every picture in the film is made of; Archivo words, Pip.
 *   bin/studio small node video-engine/tools/nightflight-thumb.mjs RUN --plate long.png --plateS short.png --sky jet.png
 *        [--title "WHAT WAS|*REALLY|*HIT?"] [--L sky x,y,w,plate x,y,w] [--S …]   (* = amber; plates are clean frames of the film without words)
 * Writes RUN/thumbnails/nightflight-long.jpg (1280x720) and nightflight-short.jpg (1080x1920).
 */
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const ENGINE = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), args = process.argv.slice(2), run = path.resolve(args[0] || "."), opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const b64 = (f, m) => `data:${m};base64,${fs.readFileSync(f).toString("base64")}`, esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const kit = fs.readFileSync(path.join(ENGINE, "template/classic/core/kit.js"), "utf8"), OWL = [...kit.match(/owl: \[([\s\S]*?)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]), COLORS = new Function("return " + kit.match(/MASCOT_COLORS = (\{[\s\S]*?\});/)[1])();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nfth-")), out = path.join(run, "thumbnails"); fs.mkdirSync(out, { recursive: true });
const title = opt("title", "WHAT WAS|*REALLY|*HIT?"), sky = b64(opt("sky"), "image/png");
for (const v of [false, true]) {
  const W = v ? 1080 : 1280, H = v ? 1920 : 720, L = title.split("|"), plate = b64(opt(v ? "plateS" : "plate"), "image/png"), [sx, sy, sw, px0, py0, pw] = opt(v ? "S" : "L", v ? "-250,330,2050,-60,560,1200" : "440,-262,1480,-20,0,1720").split(",").map(Number);
  let s = 29; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), seam = v ? 1130 : 350, band = v ? 190 : 100;
  const dots = Array.from({ length: v ? 2300 : 1500 }, () => { const x = rnd() * W, g = (rnd() + rnd() + rnd()) / 1.5 - 1, y = seam + g * band + Math.sin(x / 140) * 10, r = (v ? 1.6 : 1.15) + rnd() ** 3 * (v ? 3.4 : 2.3); return `<rect x="${x}" y="${y}" width="${r * 2}" height="${r * 2}" rx="${r * 0.6}" fill="${rnd() < 0.3 ? "#fff0d8" : "#ffb15c"}" opacity="${0.25 + 0.7 * rnd() * (1 - Math.abs(g))}"/>`; }).join("");
  const R = v ? 76 : 46, cx = v ? 960 : 90, cy = v ? 1500 : 640, z = (R * 1.44) / 16, owl = OWL.map((row, j) => [...row].map((c, i) => (c === "." ? "" : `<circle cx="${cx + (i - 7.5) * z}" cy="${cy + (j - 7.5) * z}" r="${z * 0.45}" fill="${COLORS[c][(i + j) % 2]}"/>`)).join("")).join("");
  const html = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:A;font-weight:100 900;font-stretch:62% 125%;src:url(${b64(path.join(ENGINE, "template/fonts/archivovar.woff2"), "font/woff2")})}
*{margin:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;overflow:hidden;background:#04070d}body>*{position:absolute}svg{left:0;top:0}
.pl{left:${px0}px;top:${py0}px;width:${pw}px;filter:brightness(1.12) contrast(1.08) saturate(1.12)}
.sk{left:${sx}px;top:${sy}px;width:${sw}px;filter:brightness(1.22) contrast(1.12) saturate(1.2)}
.sw{left:0;top:0;width:${W}px;height:${H}px;overflow:hidden;-webkit-mask-image:linear-gradient(180deg,#000 ${seam - band * 1.1}px,transparent ${seam + band * 0.75}px)}.sw img{position:absolute;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 ${v ? 14 : 16}%)}
.sh{inset:0;background:${v ? "linear-gradient(180deg,rgba(4,7,13,.93) 9%,rgba(4,7,13,.82) 33%,transparent 47%,transparent 84%,rgba(4,7,13,.8))" : "linear-gradient(90deg,rgba(4,7,13,.95) 16%,rgba(4,7,13,.78) 36%,transparent 58%)"}}
.t{left:${v ? 60 : 46}px;top:${v ? 232 : 118}px;font:900 ${v ? 190 : 150}px/.95 A;font-stretch:${v ? 112 : 108}%;letter-spacing:-.015em;white-space:nowrap}.t div{color:#fff8ee;text-shadow:0 4px 0 rgba(4,7,13,.55),0 0 34px rgba(4,7,13,.9)}.t .f{font-size:${v ? 146 : 102}px;line-height:1.08}.t .p{color:#ffb15c;text-shadow:0 4px 0 rgba(4,7,13,.55),0 0 38px rgba(255,150,70,.4)}
.id{left:${v ? 66 : 50}px;top:${v ? 146 : 46}px;font:700 ${v ? 50 : 36}px/1 A;font-stretch:112%;color:#f0e4d2}</style>
<img class="pl" src="${plate}"><div class="sw"><img class="sk" src="${sky}"></div><div class="sh"></div><svg width="${W}" height="${H}">${dots}<circle cx="${cx}" cy="${cy}" r="${R + 6}" fill="#ffb15c"/><circle cx="${cx}" cy="${cy}" r="${R}" fill="#ffeedb"/>${owl}</svg>
<div class="id">The Daily Brief</div><div class="t">${L.map((l, i) => `<div class="${l[0] === "*" ? "p" : i ? "" : "f"}">${esc(l.replace(/^\*/, ""))}</div>`).join("")}</div>`;
  const n = v ? "short" : "long", f = path.join(tmp, n + ".html"), png = path.join(tmp, n + ".png"); fs.writeFileSync(f, html);
  spawnSync(process.env.CHROME || "google-chrome", ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${path.join(tmp, "prof")}`, `--window-size=${W},${H}`, "--virtual-time-budget=3000", `--screenshot=${png}`, `file://${f}`], { stdio: "ignore" });
  spawnSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-q:v", "2", path.join(out, `nightflight-${n}.jpg`)]); console.log(n, fs.existsSync(png) ? "ok" : "FAILED");
}
fs.rmSync(tmp, { recursive: true, force: true });
