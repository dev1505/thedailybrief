#!/usr/bin/env node
/**
 * Film-poster thumbnails for the "kingsize" theme: one real photo melting into black and ember red, wide cast-metal words, a gold crown.
 *
 *   node tools/kingsize-thumb.mjs RUN --A photo.jpg --titleA "THEY|CROWNED|*HIM" --whyA "…" [--boxA x,y,w,h] [--posA "50% 30%"] [--sizeA n] [--crownA cx,foot,w]
 *        --B … --S … (S = 1080x1920)      A line with * is red. Writes RUN/thumbnails/kingsize-A.jpg, -B.jpg, -short.jpg
 */
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const ENGINE = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), args = process.argv.slice(2), run = path.resolve(args[0] || "."), opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const b64 = (f, m) => `data:${m};base64,${fs.readFileSync(f).toString("base64")}`, font = (n) => b64(path.join(ENGINE, "template/fonts", n), "font/woff2"), esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const kit = fs.readFileSync(path.join(ENGINE, "template/classic/core/kit.js"), "utf8"), OWL = [...kit.match(/owl: \[([\s\S]*?)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]), COLORS = new Function("return " + kit.match(/MASCOT_COLORS = (\{[\s\S]*?\});/)[1])();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ksth-")), out = path.join(run, "thumbnails"); fs.mkdirSync(out, { recursive: true });
for (const n of ["A", "B", "S"]) {
  if (!opt(n)) continue;
  const v = n === "S", W = v ? 1080 : 1280, H = v ? 1920 : 720, [bx, by, bw, bh] = opt("box" + n, v ? "0,560,1080,1360" : "560,0,720,720").split(",").map(Number), size = +opt("size" + n, v ? 190 : 120), L = opt("title" + n, "").split("|"), pos = opt("pos" + n, "50% 30%");
  const px = v ? 950 : 1212, py = v ? 1790 : 652, R = v ? 84 : 46, z = (R * 1.44) / 16, owl = OWL.map((row, j) => [...row].map((c, i) => (c === "." ? "" : `<circle cx="${px + (i - 7.5) * z}" cy="${py + (j - 7.5) * z}" r="${z * 0.45}" fill="${COLORS[c][(i + j) % 2]}"/>`)).join("")).join("");
  const cr = opt("crown" + n), crown = cr ? (() => { const [cx, y, w] = cr.split(",").map(Number), hh = w * 0.62, k = 5, st = w / (k - 1), P = [0.72, 0.62, 1, 0.62, 0.72]; let d = `M${cx - w / 2} ${y}`; P.forEach((p, i) => { const x = cx - w / 2 + i * st; d += `L${x} ${y - hh * p}`; if (i < k - 1) d += `L${x + st / 2} ${y - hh * 0.3}`; }); d += `L${cx + w / 2} ${y}Z`; return `<g filter="url(#g)"><path d="${d}" fill="url(#m)" stroke="#fff0c0" stroke-width="${w * 0.018}" stroke-linejoin="round"/><path d="M${cx - w / 2} ${y - hh * 0.09}H${cx + w / 2}" stroke="#7a2a08" stroke-width="${w * 0.03}"/>${P.map((p, i) => `<circle cx="${cx - w / 2 + i * st}" cy="${y - hh * p - w * 0.02}" r="${w * 0.042}" fill="#fff3cf"/>`).join("")}</g>`; })() : "";
  let s = 5; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), emb = Array.from({ length: v ? 60 : 46 }, () => { const x = rnd() * W, y = H * (0.2 + 0.8 * rnd()), r = 1 + rnd() * rnd() * 5; return `<circle cx="${x}" cy="${y}" r="${r * 2.6}" fill="#ff5a1e" opacity=".25"/><circle cx="${x}" cy="${y}" r="${r}" fill="#ffc46a" opacity=".9"/>`; }).join("");
  const mask = v ? "linear-gradient(180deg,transparent 0,#000 20%)" : "linear-gradient(90deg,transparent 0,#000 34%)";
  const html = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Wide;font-weight:600 900;src:url(${font("archivowide.woff2")})}@font-face{font-family:Narrow;font-weight:500 900;src:url(${font("archivonarrow.woff2")})}
*{margin:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(90% 90% at ${v ? "50% 0" : "10% 110%"},#8f140b,#2c0706 48%,#080304)}svg{position:absolute;left:0;top:0}
img{position:absolute;left:${bx}px;top:${by}px;width:${bw}px;height:${bh}px;object-fit:cover;object-position:${pos};-webkit-mask-image:${mask};filter:contrast(1.1) saturate(1.15)}
.v{position:absolute;inset:0;background:${v ? "linear-gradient(0deg,rgba(6,2,3,.75),transparent 26%)" : "linear-gradient(0deg,rgba(6,2,3,.7),transparent 34%)"}}
.id{position:absolute;left:${v ? 64 : 46}px;top:${v ? 120 : 32}px;font:800 ${v ? 48 : 30}px/1 Narrow;letter-spacing:3px;color:#ffe2b0;text-transform:uppercase}
.x{position:absolute;left:${v ? 60 : 42}px;top:${v ? 200 : 84}px;filter:drop-shadow(0 6px 0 #3a0605) drop-shadow(0 0 22px rgba(0,0,0,.85))}.l{font:900 ${size}px/1.02 Wide;letter-spacing:-2px;white-space:nowrap;color:transparent;background:linear-gradient(180deg,#fff 18%,#e8dccb 45%,#a1917f 56%,#fff3df 62%,#b8a48c 88%);-webkit-background-clip:text;width:max-content;padding-right:.06em}.h{background-image:linear-gradient(180deg,#ff8a63 16%,#ff2f1c 45%,#b80d08 57%,#ff4630 64%,#d3140c 90%)}
.w{position:absolute;left:${v ? 62 : 46}px;${v ? `top:${200 + size * 1.02 * L.length + 34}px` : "bottom:34px"};font:800 ${v ? 72 : 52}px/1.1 Narrow;color:#ffcf63;white-space:nowrap;text-transform:uppercase;text-shadow:0 0 14px #000,0 0 5px #000}</style>
<img src="${b64(path.resolve(opt(n)), "image/jpeg")}"><div class="v"></div><svg width="${W}" height="${H}"><defs><linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset=".5" stop-color="#ffb52e"/><stop offset="1" stop-color="#b5520d"/></linearGradient><filter id="g" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="0" stdDeviation="${v ? 20 : 12}" flood-color="#ff7a1e" flood-opacity=".95"/></filter></defs>${emb}${crown}<circle cx="${px}" cy="${py}" r="${R * 1.1}" fill="#e3150f"/><circle cx="${px}" cy="${py}" r="${R}" fill="#20222b"/>${owl}</svg>
<div class="id">The Daily Brief</div><div class="x">${L.map((l) => `<div class="l${l[0] === "*" ? " h" : ""}">${esc(l.replace(/^\*/, ""))}</div>`).join("")}</div><div class="w">${esc(opt("why" + n, ""))}</div>`;
  const f = path.join(tmp, n + ".html"), png = path.join(tmp, n + ".png"); fs.writeFileSync(f, html);
  spawnSync(process.env.CHROME || "google-chrome", ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${path.join(tmp, "prof")}`, `--window-size=${W},${H}`, "--virtual-time-budget=3000", `--screenshot=${png}`, `file://${f}`], { stdio: "ignore" });
  spawnSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-q:v", "2", path.join(out, `kingsize-${v ? "short" : n}.jpg`)]); console.log(n, fs.existsSync(png) ? "ok" : "FAILED");
}
fs.rmSync(tmp, { recursive: true, force: true });
