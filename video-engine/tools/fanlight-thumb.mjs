#!/usr/bin/env node
/**
 * Thumbnails for the "fanlight" theme: one real photo melting into a night of phone lights, a big serif line and one word in warm rose.
 *
 *   node tools/fanlight-thumb.mjs RUN --A photo.jpg --titleA "HE ASKED|FOR *ONE THING" --whyA "…" [--boxA x,y,w,h] [--posA "50% 30%"] [--sizeA n]
 *        --B … --S … (S = 1080x1920)      A line that starts with * is rose. Writes RUN/thumbnails/fanlight-A.jpg, -B.jpg, -short.jpg
 */
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const ENGINE = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), args = process.argv.slice(2), run = path.resolve(args[0] || "."), opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const b64 = (f, m) => `data:${m};base64,${fs.readFileSync(f).toString("base64")}`, font = (n) => b64(path.join(ENGINE, "template/fonts", n), "font/woff2"), esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const kit = fs.readFileSync(path.join(ENGINE, "template/classic/core/kit.js"), "utf8"), OWL = [...kit.match(/owl: \[([\s\S]*?)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]), COLORS = new Function("return " + kit.match(/MASCOT_COLORS = (\{[\s\S]*?\});/)[1])();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "flth-")), out = path.join(run, "thumbnails"); fs.mkdirSync(out, { recursive: true });
for (const n of ["A", "B", "S"]) {
  if (!opt(n)) continue;
  const v = n === "S", W = v ? 1080 : 1280, H = v ? 1920 : 720, [bx, by, bw, bh] = opt("box" + n, v ? "0,520,1080,1400" : "540,0,740,720").split(",").map(Number), size = +opt("size" + n, v ? 200 : 140), L = opt("title" + n, "").split("|"), pos = opt("pos" + n, "50% 30%");
  const px = v ? 950 : 1212, py = v ? 1790 : 652, R = v ? 84 : 46, z = (R * 1.44) / 16, owl = OWL.map((row, j) => [...row].map((c, i) => (c === "." ? "" : `<circle cx="${px + (i - 7.5) * z}" cy="${py + (j - 7.5) * z}" r="${z * 0.45}" fill="${COLORS[c][(i + j) % 2]}"/>`)).join("")).join("");
  let s = 9; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), hor = v ? 0.8 : 0.72, dots = Array.from({ length: v ? 260 : 230 }, () => { const d = rnd() ** 1.6, x = rnd() * W * (v ? 1 : 0.72), y = H * (hor + d * (1 - hor)), r = (1.6 + d * 7) * (v ? 1.3 : 1), c = ["#ffd6a0", "#fff0dc", "#ff9aae"][Math.floor(rnd() * 3)]; return `<circle cx="${x}" cy="${y}" r="${r * 2.4}" fill="${c}" opacity=".16"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity=".85"/>`; }).join("");
  const mask = v ? "linear-gradient(180deg,transparent 0,#000 20%)" : "linear-gradient(90deg,transparent 0,#000 32%)";
  const html = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:T;src:url(${font("yeseva.woff2")})}@font-face{font-family:S;font-weight:100 800;src:url(${font("sora.woff2")})}
*{margin:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(80% 70% at ${v ? "50% 78%" : "26% 78%"},#7a3560,#2b1a50 52%,#0b0820)}svg{position:absolute;left:0;top:0}
img{position:absolute;left:${bx}px;top:${by}px;width:${bw}px;height:${bh}px;object-fit:cover;object-position:${pos};-webkit-mask-image:${mask};filter:contrast(1.06) saturate(1.12) brightness(1.06)}
.v{position:absolute;inset:0;background:linear-gradient(0deg,rgba(11,8,32,${v ? ".55" : ".45"}),transparent 28%)}
.id{position:absolute;left:${v ? 64 : 48}px;top:${v ? 120 : 34}px;font:400 ${v ? 52 : 34}px/1 T;color:#ffe3bd}
.x{position:absolute;left:${v ? 60 : 44}px;top:${v ? 205 : 92}px;filter:drop-shadow(0 4px 0 rgba(20,6,34,.9)) drop-shadow(0 0 26px rgba(11,8,32,.95))}.l{font:400 ${size}px/1.03 T;white-space:nowrap;color:#fff8ec}.h{color:#ffb35c}
.w{position:absolute;left:${v ? 62 : 48}px;${v ? `top:${205 + size * 1.03 * L.length + 30}px` : "bottom:40px"};font:800 ${v ? 62 : 44}px/1.15 S;color:#fff;white-space:nowrap;text-shadow:0 0 16px #0b0820,0 0 6px #0b0820,0 3px 0 #0b0820}</style>
<img src="${b64(path.resolve(opt(n)), "image/jpeg")}"><div class="v"></div><svg width="${W}" height="${H}"><g style="filter:blur(1.6px)"${v ? ` opacity=".6"` : ` mask="url(#m)"`}>${dots}</g><defs><linearGradient id="g"><stop offset=".45" stop-color="#fff"/><stop offset=".72" stop-color="#000"/></linearGradient><mask id="m"><rect width="${W}" height="${H}" fill="url(#g)"/></mask></defs><circle cx="${px}" cy="${py}" r="${R * 1.1}" fill="#ff8f9d"/><circle cx="${px}" cy="${py}" r="${R}" fill="#fff0d8"/>${owl}</svg>
<div class="id">The Daily Brief</div><div class="x">${L.map((l) => `<div class="l${l[0] === "*" ? " h" : ""}">${esc(l.replace(/^\*/, ""))}</div>`).join("")}</div><div class="w">${esc(opt("why" + n, ""))}</div>`;
  const f = path.join(tmp, n + ".html"), png = path.join(tmp, n + ".png"); fs.writeFileSync(f, html);
  spawnSync(process.env.CHROME || "google-chrome", ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${path.join(tmp, "prof")}`, `--window-size=${W},${H}`, "--virtual-time-budget=3000", `--screenshot=${png}`, `file://${f}`], { stdio: "ignore" });
  spawnSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-q:v", "2", path.join(out, `fanlight-${v ? "short" : n}.jpg`)]); console.log(n, fs.existsSync(png) ? "ok" : "FAILED");
}
fs.rmSync(tmp, { recursive: true, force: true });
