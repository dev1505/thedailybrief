#!/usr/bin/env node
/**
 * Thumbnails for the "lightbeam" theme, made of the same things as the film: serif words of light with rays going on through them, the projector's
 * beam, the strip of film with one frame lifted out, the rows of seats, Pip. The picture is the film's poster, its own title on top of it.
 *   bin/studio small node video-engine/tools/lightbeam-thumb.mjs RUN --poster poster.jpg --logo title.png
 *        [--title "WHY SRK|*REMOVED|*A SCENE"] [--titleS …] [--sub "…"] [--L left,top,width] [--S left,top,width]   (* = peach)
 * Writes RUN/thumbnails/lightbeam-long.jpg (1280x720) and lightbeam-short.jpg (1080x1920).
 */
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const ENGINE = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), args = process.argv.slice(2), run = path.resolve(args[0] || "."), opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const b64 = (f, m) => `data:${m};base64,${fs.readFileSync(f).toString("base64")}`, font = (n) => b64(path.join(ENGINE, "template/fonts", n), "font/woff2"), esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const kit = fs.readFileSync(path.join(ENGINE, "template/classic/core/kit.js"), "utf8"), OWL = [...kit.match(/owl: \[([\s\S]*?)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]), COLORS = new Function("return " + kit.match(/MASCOT_COLORS = (\{[\s\S]*?\});/)[1])();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lbth-")), out = path.join(run, "thumbnails"); fs.mkdirSync(out, { recursive: true });
const poster = b64(opt("poster"), "image/jpeg"), logo = b64(opt("logo"), "image/png"), title = opt("title", "WHY SRK|*REMOVED|*A SCENE"), sub = opt("sub", "And what he wrote to everyone");
for (const v of [false, true]) {
  const W = v ? 1080 : 1280, H = v ? 1920 : 720, L = (v ? opt("titleS", title) : title).split("|"), [bx, by, bw] = opt(v ? "S" : "L", v ? "-190,775,1420" : "425,-34,1040").split(",").map(Number), size = v ? 156 : 124, tx = v ? 64 : 48, ty = v ? 232 : 84;
  let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const dust = Array.from({ length: 70 }, () => { const r = 1 + rnd() ** 4 * 13; return `<circle cx="${rnd() * W}" cy="${rnd() * H * 0.85}" r="${r}" fill="#ffb795" opacity="${r > 6 ? 0.16 : 0.2 + rnd() * 0.4}"/>`; }).join("");
  /* the strip of film, right across, one frame lifted out */
  const fy = v ? 1610 : 574, fh = v ? 116 : 72, fw = fh * 1.3, gap = v ? 3 : 4, wave = (x) => Math.sin(x / (v ? 260 : 300)) * 6;
  const film = Array.from({ length: Math.ceil(W / fw) + 1 }, (_, i) => { const up = i === gap, x = i * fw - 10, y = fy + wave(x) - (up ? fh * 0.42 : 0), lit = i <= gap; return `<g transform="translate(${x} ${y}) rotate(${up ? -7 : 0} ${fw / 2} ${fh / 2})"${up ? ' filter="drop-shadow(0 0 14px #ff9a6b)"' : ""}><rect width="${fw + 0.5}" height="${fh}" fill="#241118"/><rect x="${fw * 0.04}" y="${fh * 0.18}" width="${fw * 0.92}" height="${fh * 0.64}" rx="3" fill="${up ? "#ffc9ae" : lit ? "#8a4436" : "#3a1c24"}"/>${[0, 1, 2, 3, 4].map((k) => [0.05, 0.86].map((q) => `<rect x="${((k + 0.5) / 5) * fw - fw * 0.045}" y="${fh * q}" width="${fw * 0.09}" height="${fh * 0.09}" rx="2" fill="#ffb795" opacity=".8"/>`).join("")).join("")}</g>`; }).join("");
  const seats = [[v ? 1770 : 655, v ? 130 : 88, "#241019", "#8c4c42"], [v ? 1845 : 689, v ? 160 : 106, "#150a10", "#5b2f2e"]].map(([y, w, c, e], r) => Array.from({ length: Math.ceil(W / w) + 2 }, (_, i) => { const x = i * (w + 8) - (r ? w * 0.6 : 20), head = rnd() < 0.55; return `${head ? `<ellipse cx="${x + w / 2}" cy="${y - w * 0.06}" rx="${w * 0.13}" ry="${w * 0.17}" fill="${c}" stroke="${e}" stroke-width="1.5"/>` : ""}<rect x="${x}" y="${y}" width="${w}" height="300" rx="${w * 0.2}" fill="${c}" stroke="${e}" stroke-width="1.5"/>`; }).join("")).join("");
  const R = v ? 72 : 42, px = v ? 952 : 84, py = fy + fh / 2, z = (R * 1.44) / 16, owl = OWL.map((row, j) => [...row].map((c, i) => (c === "." ? "" : `<circle cx="${px + (i - 7.5) * z}" cy="${py + (j - 7.5) * z}" r="${z * 0.45}" fill="${COLORS[c][(i + j) % 2]}"/>`)).join("")).join("");
  const words = (cls) => L.map((l) => `<div class="${cls}${l[0] === "*" ? " p" : ""}">${esc(l.replace(/^\*/, ""))}</div>`).join("");
  const rays = Array.from({ length: 26 }, (_, i) => `<div class="x r" style="transform:scale(${1 + i * 0.02});opacity:${0.1 * (1 - i / 26) ** 1.2}">${words("s")}</div>`).join("");
  const mask = v ? `linear-gradient(180deg,transparent 0,#000 7%)` : `linear-gradient(90deg,transparent 10%,rgba(0,0,0,.6) 20%,#000 29%)`;
  const html = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:N;font-weight:200 800;src:url(${font("newsreader.woff2")})}@font-face{font-family:O;font-weight:400 900;src:url(${font("outfit.woff2")})}
*{margin:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(90% 90% at 40% 25%,#3a1a26,#1b0d15 60%,#0f070c)}body>*{position:absolute}svg{left:0;top:0}
.po{left:${bx}px;top:${by}px;width:${bw}px;-webkit-mask-image:${mask};filter:hue-rotate(-9deg) saturate(1.05) contrast(1.06) brightness(1.16)}
.beam{inset:0;background:conic-gradient(from ${v ? "148deg at 50% -6%" : "92deg at -4% -20%"},transparent 0deg,rgba(255,150,110,.5) 14deg,rgba(255,138,92,.12) 23deg,rgba(255,170,130,.5) 33deg,rgba(255,138,92,.14) 43deg,rgba(255,150,110,.42) 52deg,transparent 66deg);mix-blend-mode:screen;filter:blur(16px);-webkit-mask-image:radial-gradient(circle at ${v ? "50% -6%" : "-4% -20%"},#000 10%,rgba(0,0,0,.5) 50%,transparent 85%)}
.sh{inset:0;background:${v ? "linear-gradient(180deg,rgba(20,9,15,.55) 32%,transparent 43%,transparent 68%,rgba(16,7,12,.96) 86%)" : "linear-gradient(0deg,rgba(16,7,12,.95) 6%,transparent 34%),linear-gradient(90deg,rgba(24,11,18,.65) 32%,transparent 54%)"}}
.x{left:${tx}px;top:${ty}px}.r{transform-origin:${v ? `${W / 2 - tx}px -500px` : "300px -420px"};mix-blend-mode:screen;filter:blur(3px)}.s,.l{font:800 ${size}px/${v ? 1.0 : 0.99} N;letter-spacing:-.012em;white-space:nowrap}.s{color:#ff9a6b}
.l{background:linear-gradient(180deg,#fffaf6 25%,#ffe0d0 85%);-webkit-background-clip:text;color:transparent;filter:drop-shadow(0 3px 2px rgba(20,8,14,.9)) drop-shadow(0 0 16px rgba(255,138,92,.45))}.l.p{background:linear-gradient(180deg,#ffc3a0 20%,#ff8f5e 85%);-webkit-background-clip:text}
.id{left:${tx + 2}px;top:${v ? 150 : 34}px;font:700 ${v ? 52 : 34}px/1 N;color:#ffe6d9}.w{left:${tx + 2}px;top:${ty + size * L.length * (v ? 1 : 0.99) + (v ? 26 : 20)}px;font:600 ${v ? 50 : 36}px/1.2 O;color:#fff;white-space:nowrap;text-shadow:0 2px 3px #150a11,0 0 18px #150a11}
.k{${v ? "left:215px;top:1350px;width:650px" : "left:778px;top:432px;width:400px"};filter:drop-shadow(0 5px 14px #000) drop-shadow(0 0 22px rgba(20,4,8,.9))}</style>
<img class="po" src="${poster}"><div class="beam"></div><div class="sh"></div>${rays}<svg width="${W}" height="${H}">${dust}${seats}<g>${film}</g><circle cx="${px}" cy="${py}" r="${R + 5}" fill="#ff8a5c"/><circle cx="${px}" cy="${py}" r="${R}" fill="#ffeadd"/>${owl}</svg>
<img class="k" src="${logo}"><div class="id">The Daily Brief</div><div class="x">${words("l")}</div>${sub ? `<div class="w">${esc(sub)}</div>` : ""}`;
  const n = v ? "short" : "long", f = path.join(tmp, n + ".html"), png = path.join(tmp, n + ".png"); fs.writeFileSync(f, html);
  spawnSync(process.env.CHROME || "google-chrome", ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${path.join(tmp, "prof")}`, `--window-size=${W},${H}`, "--virtual-time-budget=3000", `--screenshot=${png}`, `file://${f}`], { stdio: "ignore" });
  spawnSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-q:v", "2", path.join(out, `lightbeam-${n}.jpg`)]); console.log(n, fs.existsSync(png) ? "ok" : "FAILED");
}
fs.rmSync(tmp, { recursive: true, force: true });
