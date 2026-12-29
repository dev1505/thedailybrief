#!/usr/bin/env node
/**
 * Thumbnails for the "goldline" theme: near-black space, the subject big with a melted edge, the machine's golden line dead flat until it wakes,
 * Jost words that tell the story, Pip.
 *   bin/studio small node video-engine/tools/goldline-thumb.mjs RUN --pic craft.jpg [--picS craft-tall.jpg]
 *        [--title "SILENT.|*THEN IT|*SPOKE."] [--titleS …]      | = new line, * = gold line
 *        [--L x,y,w] [--S x,y,w]                               where the picture stands (px in 1280x720 / 1080x1920; it may run off the edge)
 *        [--size 150] [--sizeS 190]                             largest letters; every line is made to fit its column by itself
 *        [--line 585] [--lineS 1010]                            height of the golden line    [--wake 0.55] where along it the voice starts (0..1, 1 = flat)
 *        [--black 0.2]                                          for a subject on black: how grey that black is (0..0.4); it goes away, stars shine through
 *        [--name NAME]                                          → RUN/thumbnails/NAME-long.jpg (1280x720), NAME-short.jpg (1080x1920)
 */
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const ENGINE = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), args = process.argv.slice(2), run = path.resolve(args[0] || "."), opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const b64 = (f, m) => `data:${m};base64,${fs.readFileSync(f).toString("base64")}`, mime = (f) => (/\.png$/i.test(f) ? "image/png" : /\.webp$/i.test(f) ? "image/webp" : "image/jpeg"), esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const kit = fs.readFileSync(path.join(ENGINE, "template/classic/core/kit.js"), "utf8"), OWL = [...kit.match(/owl: \[([\s\S]*?)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]), COLORS = new Function("return " + kit.match(/MASCOT_COLORS = (\{[\s\S]*?\});/)[1])();
if (!opt("pic")) { console.error("--pic FILE is missing"); process.exit(2); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "glth-")), out = path.join(run, "thumbnails"); fs.mkdirSync(out, { recursive: true });
for (const v of [false, true]) {
  const W = v ? 1080 : 1280, H = v ? 1920 : 720, T = opt(v ? "titleS" : "title", opt("title", "SILENT.|*THEN IT|*SPOKE.")).split("|"), file = (v && opt("picS")) || opt("pic"), pic = b64(file, mime(file)), [px, py, pw] = opt(v ? "S" : "L", v ? "-60,930,1200" : "470,-30,860").split(",").map(Number), Z = +opt(v ? "sizeS" : "size", v ? 230 : 172), Y = +opt(v ? "lineS" : "line", v ? 1660 : 640), wake = +opt("wake", 0.5);
  let s = 41; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const stars = Array.from({ length: v ? 420 : 260 }, () => { const q = rnd() ** 4; return `<circle cx="${(rnd() * W).toFixed(1)}" cy="${(rnd() * H).toFixed(1)}" r="${(0.6 + q * 1.9).toFixed(2)}" fill="${rnd() < 0.3 ? "#c4d6ff" : "#fff0d4"}" opacity="${(0.2 + 0.7 * rnd()).toFixed(2)}"/>`; }).join("");
  const amp = v ? 120 : 84, wave = (x) => { const u = (x / W - wake) / (1 - wake || 1e-6); if (u <= 0) return 0; const e = Math.min(1, u * 2.2) * Math.min(1, u * 2.2); return e * amp * (0.62 * Math.sin(x / (v ? 23 : 19)) * Math.sin(x / (v ? 118 : 97)) + 0.38 * Math.sin(x / (v ? 11 : 9.3) + 1) * Math.sin(x / 61)); };
  let d = ""; for (let x = -10; x <= W + 10; x += 1.5) d += `${d ? "L" : "M"}${x} ${(Y - wave(x)).toFixed(2)}`;
  const R = v ? 84 : 34, cx = v ? 146 : 82, cy = v ? Y - R - 7 : 56, z = (R * 1.44) / 16, owl = OWL.map((row, j) => [...row].map((c, i) => (c === "." ? "" : `<circle cx="${cx + (i - 7.5) * z}" cy="${cy + (j - 7.5) * z}" r="${z * 0.45}" fill="${COLORS[c][(i + j) % 2]}"/>`)).join("")).join("");
  const colW = v ? 960 : +opt("col", 640), bk = +opt("black", 0), k0 = 1 + (2 * bk) / (1 - bk), m = v ? 9 : 11;
  const html = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:J;font-weight:100 900;src:url(${b64(path.join(ENGINE, "template/fonts/jost.woff2"), "font/woff2")})}
*{margin:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;overflow:hidden;background:#04050a}body>*{position:absolute}svg{left:0;top:0}
.am{left:${px - pw * 0.15}px;top:${py - pw * 0.05}px;width:${pw * 1.3}px;filter:blur(70px) saturate(1.3);opacity:${bk ? 0.16 : 0.42}}
.pc{left:${px}px;top:${py}px;width:${pw}px;filter:${bk ? `brightness(${1 / (1 - bk) / k0}) contrast(${k0}) ` : ""}brightness(1.12) contrast(${bk ? 1 : 1.1}) saturate(1.1);${bk ? "mix-blend-mode:lighten;" : ""}${`-webkit-mask-image:linear-gradient(90deg,transparent,#000 ${m}%,#000 ${100 - m}%,transparent),linear-gradient(180deg,transparent,#000 ${m}%,#000 ${100 - m}%,transparent);-webkit-mask-composite:source-in`}}
.sh{inset:0;background:${v ? "linear-gradient(180deg,rgba(4,5,10,.92) 30%,rgba(4,5,10,.55) 46%,transparent 56%)" : "linear-gradient(90deg,rgba(4,5,10,.94) 22%,rgba(4,5,10,.72) 42%,transparent 60%)"}}
.t{left:${v ? 60 : 48}px;top:${v ? 250 : 98}px;font:900 ${Z}px/.96 J;letter-spacing:-.012em;white-space:nowrap}.t div{width:max-content;color:#fff8ea;text-shadow:0 4px 0 rgba(4,5,10,.6),0 0 34px rgba(4,5,10,.95)}.t .p{color:#ffc65c;text-shadow:0 4px 0 rgba(4,5,10,.6),0 0 40px rgba(255,184,63,.38)}
.id{left:${v ? 64 : 134}px;top:${v ? 150 : 40}px;font:700 ${v ? 54 : 38}px/1 J;color:#f3e6cb}</style>
<svg width="${W}" height="${H}">${stars}</svg><img class="am" src="${pic}"><img class="pc" src="${pic}"><div class="sh"></div>
<svg width="${W}" height="${H}"><defs><filter id="b" x="-20%" y="-300%" width="140%" height="700%"><feGaussianBlur stdDeviation="${v ? 16 : 12}"/></filter></defs><path d="${d}" fill="none" stroke="#ffb83f" stroke-width="${v ? 20 : 14}" opacity=".6" filter="url(#b)"/><path d="${d}" fill="none" stroke="#ffc65c" stroke-width="${v ? 8 : 6}" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fff3d6" stroke-width="${v ? 3 : 2.2}" stroke-linejoin="round"/>
<circle cx="${cx}" cy="${cy}" r="${R + 6}" fill="#ffc65c"/><circle cx="${cx}" cy="${cy}" r="${R}" fill="#ffedcb"/>${owl}</svg>
<div class="id">The Daily Brief</div><div class="t">${T.map((l) => `<div class="${l[0] === "*" ? "p" : ""}">${esc(l.replace(/^\*/, ""))}</div>`).join("")}</div>
<script>document.fonts.ready.then(()=>{const T=document.querySelector(".t"),room=${v ? Math.min(Y - 370, py - 190) : Y - 98 - 34},r=[...T.children];r.forEach(d=>{d.style.fontSize=Math.min(${Z}*1.25,${Z}*${colW}/d.offsetWidth)+"px"});const k=Math.min(1,room/T.offsetHeight);if(k<1)r.forEach(d=>{d.style.fontSize=parseFloat(d.style.fontSize)*k+"px"})})</script>`;
  const n = v ? "short" : "long", f = path.join(tmp, n + ".html"), png = path.join(tmp, n + ".png"), o = path.join(out, `${opt("name", "goldline")}-${n}.jpg`); fs.writeFileSync(f, html);
  spawnSync(process.env.CHROME || "google-chrome", ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${path.join(tmp, "prof")}`, `--window-size=${W},${H}`, "--virtual-time-budget=3000", `--screenshot=${png}`, `file://${f}`], { stdio: "ignore" });
  spawnSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-q:v", "2", o]); console.log(fs.existsSync(png) ? o : n + " FAILED");
}
fs.rmSync(tmp, { recursive: true, force: true });
