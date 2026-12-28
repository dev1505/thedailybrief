#!/usr/bin/env node
/**
 * Thumbnails for the "lightbeam" theme: Shah Rukh Khan large in warm projector light, a dark hall, the beam behind the words, a strip of film
 * with one frame lifted out of it.
 *
 *   bin/studio small node video-engine/tools/lightbeam-thumb.mjs RUN --A photo.jpg --B photo.jpg --S photo.jpg [--title "WHY SRK|*REMOVED IT"]
 *        [--sub "The KING scene, both sides"]  per picture: [--boxA x,y,w] where the photo's top left corner and width go · [--sizeA px] · [--titleA …]
 *        · [--maskA x0,x1] (16:9: the photo fades in between these x) or [--maskS y0,y1] (9:16: between these y)
 * A line that starts with * is peach. Writes RUN/thumbnails/lightbeam-A.jpg, -B.jpg (1280x720) and -short.jpg (1080x1920).
 */
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const ENGINE = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), args = process.argv.slice(2), run = path.resolve(args[0] || "."), opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const b64 = (f, m) => `data:${m};base64,${fs.readFileSync(f).toString("base64")}`, font = (n) => b64(path.join(ENGINE, "template/fonts", n), "font/woff2"), esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const kit = fs.readFileSync(path.join(ENGINE, "template/classic/core/kit.js"), "utf8"), OWL = [...kit.match(/owl: \[([\s\S]*?)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]), COLORS = new Function("return " + kit.match(/MASCOT_COLORS = (\{[\s\S]*?\});/)[1])();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lbth-")), out = path.join(run, "thumbnails"); fs.mkdirSync(out, { recursive: true });
const DEF = { A: { box: "545,-24,960", mask: "560,850", size: 176, pip: [66, 648, 40] }, B: { box: "440,-60,1040", mask: "560,880", size: 176, pip: [66, 648, 40] }, S: { box: "-60,690,1200", mask: "700,930", size: 214, pip: [948, 1500, 76] } };
for (const n of ["A", "B", "S"]) {
  if (!opt(n)) continue;
  const v = n === "S", W = v ? 1080 : 1280, H = v ? 1920 : 720, D = DEF[n], [bx, by, bw] = opt("box" + n, D.box).split(",").map(Number), [m0, m1] = opt("mask" + n, D.mask).split(",").map(Number), size = +opt("size" + n, D.size), L = opt("title" + n, opt("title", v ? "WHY SRK|*REMOVED IT" : "WHY SRK|*REMOVED|*IT")).split("|"), sub = opt("sub" + n, opt("sub", ""));
  const [px, py, R] = D.pip, z = (R * 1.44) / 16, owl = OWL.map((row, j) => [...row].map((c, i) => (c === "." ? "" : `<circle cx="${px + (i - 7.5) * z}" cy="${py + (j - 7.5) * z}" r="${z * 0.45}" fill="${COLORS[c][(i + j) % 2]}"/>`)).join("")).join("");
  let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), dust = Array.from({ length: v ? 90 : 80 }, () => `<circle cx="${rnd() * W * (v ? 1 : 0.62)}" cy="${rnd() * H * (v ? 0.4 : 0.9)}" r="${1 + rnd() ** 3 * 5}" fill="#ffd2bc" opacity="${0.15 + rnd() * 0.5}"/>`).join("");
  /* the film along the bottom of the words, one frame lifted out */
  const fy = v ? 1700 : 596, fh = v ? 150 : 92, fw = fh * 1.24, up = v ? 118 : 0, gapAt = v ? 3 : 1, film = Array.from({ length: v ? 7 : 4 }, (_, i) => { const lift = i === gapAt, x = (v ? -20 : 236) + i * fw, y = fy - (lift ? (v ? 118 : 34) : 0); return `<g transform="translate(${x} ${y}) rotate(${lift ? -7 : 0} ${fw / 2} ${fh / 2})"><rect width="${fw - 1}" height="${fh}" fill="#2b151c"/><rect x="${fw * 0.05}" y="${fh * 0.17}" width="${fw * 0.9}" height="${fh * 0.66}" rx="4" fill="${lift ? "#ffc3a4" : "#7d3a30"}"/>${[0, 1, 2, 3].map((k) => [0.05, 0.86].map((q) => `<rect x="${((k + 0.5) / 4) * fw - fw * 0.05}" y="${fh * q}" width="${fw * 0.1}" height="${fh * 0.09}" rx="2" fill="#ffb38f"/>`).join("")).join("")}</g>`; }).join("");
  void up; const mask = v ? `linear-gradient(180deg,transparent ${m0 - by}px,#000 ${m1 - by}px)` : `linear-gradient(90deg,transparent ${m0 - bx}px,#000 ${m1 - bx}px)`;
  const html = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:N;font-weight:400 700;src:url(${font("newsreader.woff2")})}@font-face{font-family:A;font-weight:400 900;src:url(${font("archivonarrow.woff2")})}@font-face{font-family:O;font-weight:400 900;src:url(${font("outfit.woff2")})}
*{margin:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;overflow:hidden;background:#150a11}svg{position:absolute;left:0;top:0}
.beam{position:absolute;inset:0;background:conic-gradient(from ${v ? "150deg at 50% -8%" : "96deg at -6% -14%"},transparent 0deg,rgba(255,138,92,.0) 2deg,rgba(255,150,104,.62) ${v ? 22 : 20}deg,rgba(255,138,92,.34) 34deg,rgba(255,150,104,.5) ${v ? 42 : 40}deg,transparent ${v ? 62 : 58}deg);filter:blur(14px);-webkit-mask-image:radial-gradient(circle at ${v ? "50% -8%" : "-6% -14%"},#000 10%,rgba(0,0,0,.5) 55%,transparent 95%)}
img{position:absolute;left:${bx}px;top:${by}px;width:${bw}px;-webkit-mask-image:${mask};filter:contrast(1.07) saturate(1.08) brightness(1.06) sepia(.22)}
.warm{position:absolute;inset:0;background:radial-gradient(${v ? "70% 50% at 50% 55%" : "50% 80% at 66% 30%"},rgba(255,150,104,.75),rgba(40,10,14,.75) 100%);mix-blend-mode:soft-light}
.v{position:absolute;inset:0;background:linear-gradient(0deg,rgba(18,9,16,${v ? ".95" : ".55"}),transparent ${v ? "24%" : "22%"})}
.id{position:absolute;left:${v ? 64 : 48}px;top:${v ? 150 : 34}px;font:600 ${v ? 46 : 32}px/1 O;color:#ffd9c6}
.x{position:absolute;left:${v ? 60 : 44}px;top:${v ? 225 : 84}px}.l{font:800 ${size}px/.98 A;white-space:nowrap;color:#fff8f3;text-shadow:0 4px 0 rgba(18,9,16,.75),0 0 34px rgba(18,9,16,.9),0 0 70px rgba(18,9,16,.8)}.h{color:#ff9a6b}
.w{position:absolute;left:${v ? 64 : 48}px;${v ? `top:${225 + size * 0.98 * L.length + 26}px` : "left:236px;top:500px"};font:700 ${v ? 54 : 42}px/1.15 O;color:#fff;white-space:nowrap;text-shadow:0 0 16px #150a11,0 0 6px #150a11,0 3px 0 #150a11}</style>
<div class="beam"></div><img src="${b64(path.resolve(opt(n)), "image/jpeg")}"><div class="warm"></div><div class="v"></div><svg width="${W}" height="${H}"><g>${dust}</g><g filter="drop-shadow(0 0 16px rgba(255,138,92,.55))">${film}</g><circle cx="${px}" cy="${py}" r="${R * 1.1}" fill="#ff8a5c"/><circle cx="${px}" cy="${py}" r="${R}" fill="#fff1e6"/>${owl}</svg>
<div class="id">The Daily Brief</div><div class="x">${L.map((l) => `<div class="l${l[0] === "*" ? " h" : ""}">${esc(l.replace(/^\*/, ""))}</div>`).join("")}</div>${sub ? `<div class="w">${esc(sub)}</div>` : ""}`;
  const f = path.join(tmp, n + ".html"), png = path.join(tmp, n + ".png"); fs.writeFileSync(f, html);
  spawnSync(process.env.CHROME || "google-chrome", ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${path.join(tmp, "prof")}`, `--window-size=${W},${H}`, "--virtual-time-budget=3000", `--screenshot=${png}`, `file://${f}`], { stdio: "ignore" });
  spawnSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-q:v", "2", path.join(out, `lightbeam-${v ? "short" : n}.jpg`)]); console.log(n, fs.existsSync(png) ? "ok" : "FAILED");
}
fs.rmSync(tmp, { recursive: true, force: true });
