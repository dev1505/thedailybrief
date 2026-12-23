#!/usr/bin/env node
/**
 * Thumbnails for the "kundli" (night, pink and gold), "lifeline" (warm blush, coral cord), "canopy" (rainforest night, gold) and
 * "porchlight" (blue evening, lit windows) themes: a real photo that melts
 * into the background, a few big plain words beside it, never over a face.
 *
 *   node tools/story-thumb.mjs RUN --look kundli|lifeline|canopy|porchlight --A photo.jpg --titleA "LOVE OR|DESTINY?" --whyA "…" [--boxA x,y,w,h] [--posA "50% 50%"] [--sizeA n]
 *        --B … --S photo.jpg --titleS … --whyS … [--boxS x,y,w,h] [--noteA "small honest label on the photo"]
 *
 * box = where the photo's top-left corner goes and its width, in thumbnail pixels. A line starting with * gets the accent colour.
 * Writes RUN/thumbnails/<look>-A.jpg, -B.jpg (1280x720) and -short.jpg (1080x1920).
 */
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const ENGINE = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), args = process.argv.slice(2), run = path.resolve(args[0] || ".");
const opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const b64 = (f, m) => `data:${m};base64,${fs.readFileSync(f).toString("base64")}`, font = (n) => b64(path.join(ENGINE, "template/fonts", n), "font/woff2");
const look = opt("look", "kundli"), K = look === "kundli";
const kit = fs.readFileSync(path.join(ENGINE, "template/classic/core/kit.js"), "utf8");
const OWL = [...kit.match(/owl: \[([\s\S]*?)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]), COLORS = new Function("return " + kit.match(/MASCOT_COLORS = (\{[\s\S]*?\});/)[1])();
const C = K ? { bg: "#150d2e", ink: "#fff6ea", hi: "#ffc95c", sh: "#150d2e", d: "Rozha", t: "Anek", ls: "-1px" } : { bg: "#fde8e0", ink: "#4a0f27", hi: "#d01f3d", sh: "#fde8e0", d: "Unbounded", t: "Figtree", ls: "-4px" };
const X = { canopy: { bg: "#0b2326", ink: "#fff8e8", hi: "#ffc83d", sh: "#061719", d: "Anton", t: "Nunito", ls: "0px", grad: "radial-gradient(120% 120% at 90% 100%,#6b4a2c,#15383c 45%,#08191c)" }, porchlight: { bg: "#111a30", ink: "#fff6e6", hi: "#ffc23d", sh: "#0a0f1e", d: "Anton", t: "Outfit", ls: "0px", grad: "radial-gradient(120% 120% at 80% 100%,#a45d4c,#3a3560 42%,#111a30)" } }[look]; if (X) Object.assign(C, X);
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;"), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "stth-")), out = path.join(run, "thumbnails");
fs.mkdirSync(out, { recursive: true });
for (const n of ["A", "B", "S"]) {
  if (!opt(n)) continue;
  const v = n === "S", W = v ? 1080 : 1280, H = v ? 1920 : 720, [bx, by, bw, bh] = opt("box" + n, v ? "0,850,1080,1070" : "560,0,720,720").split(",").map(Number), size = +opt("size" + n, v ? 170 : 138), L = opt("title" + n, "").split("|"), pos = opt("pos" + n, "50% 50%"), px = v ? 940 : 1196, py = v ? 1760 : 640, R = v ? 88 : 54, z = (R * 1.44) / 16;
  const owl = OWL.map((row, j) => [...row].map((c, i) => (c === "." ? "" : `<circle cx="${px + (i - 7.5) * z}" cy="${py + (j - 7.5) * z}" r="${z * 0.45}" fill="${COLORS[c][(i + j) % 2]}"/>`)).join("")).join("");
  const deco = K ? `<g fill="none" stroke="#ffc95c" stroke-width="${v ? 5 : 4}" opacity=".32"><path d="${v ? "M-200 100L1280 1580M1280 100L-200 1580M540 -100L1280 840L540 1780L-200 840Z" : "M-360 -260L900 1000M900 -260L-360 1000M270 -260L900 370L270 1000L-360 370Z"}"/></g>` : `<g fill="none" stroke-linecap="round"${v ? ' transform="translate(0 100)"' : ""}><path id="c" d="${v ? "M-40 800C180 720 330 880 540 790S900 700 1120 800" : "M-40 640C140 560 260 700 430 640S690 590 800 760"}" stroke="#a81c37" stroke-width="${v ? 40 : 30}"/><use href="#c" style="stroke:#e2435a;stroke-width:${v ? 28 : 21}"/><path d="${v ? "M-40 800C180 720 330 880 540 790S900 700 1120 800" : "M-40 640C140 560 260 700 430 640S690 590 800 760"}" stroke="#ffd6d0" stroke-opacity=".8" stroke-width="${v ? 11 : 8}" stroke-dasharray="1 ${v ? 62 : 46}"/></g>`;
  const xdeco = look === "canopy" ? `<g opacity=".95">${Array.from({ length: v ? 30 : 22 }, (_, i) => { const x = v ? (i * 397) % W : (i * 197) % Math.round(W * 0.36), y = (i * 211) % (v ? 860 : H), q = 2.5 + (i % 4) * 1.6; return `<circle cx="${x}" cy="${y}" r="${q * 4}" fill="#ffc85c" opacity=".16"/><circle cx="${x}" cy="${y}" r="${q}" fill="#ffe9b0"/>`; }).join("")}</g>` : look === "porchlight" ? (() => { let g = "", x = -30, i = 0; const G = H - (v ? 26 : 12); while (x < W) { const w = 120 + ((i * 53) % 60), hh = 62 + ((i * 37) % 44), c = ["#1f2944", "#2a2840", "#1c2f42", "#2d2c3c"][i % 4]; g += `<path d="M${x} ${H}V${G - hh}L${x + w / 2} ${G - hh - 42}L${x + w} ${G - hh}V${H}Z" fill="${c}" stroke="#0d1325" stroke-width="7"/>`; for (let k = 0; k < 2; k++) g += `<rect x="${x + w * (0.24 + k * 0.34)}" y="${G - hh + 16}" width="24" height="30" fill="#ffd27f"/><circle cx="${x + w * (0.24 + k * 0.34) + 12}" cy="${G - hh + 31}" r="40" fill="#ffb052" opacity=".22"/>`; x += w + 8; i++; } return g; })() : null;
  const mask = v ? `linear-gradient(180deg,transparent 1%,#000 22%)` : `linear-gradient(90deg,transparent 1%,#000 30%)`;
  const html = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Rozha;src:url(${font("rozha.woff2")})}@font-face{font-family:Anton;src:url(${b64(path.join(ENGINE, "assets/fonts/Anton-Regular.ttf"), "font/ttf")})}@font-face{font-family:Nunito;font-weight:400 900;src:url(${font("nunito.woff2")})}@font-face{font-family:Outfit;font-weight:400 900;src:url(${font("outfit.woff2")})}@font-face{font-family:Anek;font-weight:100 800;src:url(${font("aneklatin.woff2")})}@font-face{font-family:Unbounded;font-weight:200 900;src:url(${font("unbounded.woff2")})}@font-face{font-family:Figtree;font-weight:300 900;src:url(${font("figtree.woff2")})}
*{margin:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;overflow:hidden;background:${X ? X.grad : K ? `radial-gradient(120% 100% at 0 60%,#45124a,#1d1040 55%,#150d2e)` : `radial-gradient(120% 120% at 100% 100%,#ffc2b4,#fde8e0 60%)`}}
svg{position:absolute;left:0;top:0}img{position:absolute;left:${bx}px;top:${by}px;width:${bw}px;height:${bh}px;object-fit:cover;object-position:${pos};-webkit-mask-image:${mask};filter:contrast(1.06) saturate(1.1) brightness(${K ? 1.06 : 1.02})}
.id{position:absolute;${X ? 'font-family:' + X.t + '!important;' : ''}left:${v ? 64 : 48}px;top:${v ? 130 : 34}px;font:${K ? 400 : 800} ${v ? 50 : 32}px/1 ${C.d};color:${C.ink};letter-spacing:-.5px;text-shadow:0 0 10px ${C.sh}}
.x{position:absolute;left:${v ? 64 : 48}px;top:${v ? 236 : 104}px}.l{font:${K || X ? 400 : 900} ${size}px/${X ? 1.12 : 1.02} ${C.d};letter-spacing:${C.ls};color:${C.ink};white-space:nowrap;text-shadow:0 0 34px ${C.sh},0 0 12px ${C.sh},0 0 5px ${C.sh}}.h{color:${C.hi}}
.n{position:absolute;right:${v ? 40 : 22}px;top:${v ? "auto" : "22px"};${v ? "bottom:36px;left:64px;right:auto;" : ""}font:700 ${v ? 34 : 21}px/1 ${C.t};color:#fff;background:rgba(5,14,20,.72);padding:.5em .8em;border-radius:.6em}
.w{margin-top:${v ? 30 : 22}px;font:800 ${v ? 68 : 46}px/1.12 ${C.t};color:${C.ink};white-space:nowrap;text-shadow:0 0 18px ${C.sh},0 0 7px ${C.sh}}</style>
<img src="${b64(path.resolve(opt(n)), "image/jpeg")}"><svg width="${W}" height="${H}">${xdeco ?? deco}</svg><div class="id">The Daily Brief</div>${opt("note" + n) ? `<div class="n">${esc(opt("note" + n))}</div>` : ""}<div class="x">${L.map((t) => `<div class="l${t[0] === "*" ? " h" : ""}">${esc(t.replace(/^\*/, ""))}</div>`).join("")}<p class="w">${opt("why" + n, "").split("|").map(esc).join("<br>")}</p></div>
<svg width="${W}" height="${H}"><circle cx="${px}" cy="${py}" r="${R * 1.09}" fill="#fff6e4"/><circle cx="${px}" cy="${py}" r="${R}" fill="#20222b"/>${owl}</svg>`;
  const f = path.join(tmp, n + ".html"), png = path.join(tmp, n + ".png"); fs.writeFileSync(f, html);
  spawnSync(process.env.CHROME || "google-chrome", ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${path.join(tmp, "prof")}`, `--window-size=${W},${H}`, "--virtual-time-budget=3000", `--screenshot=${png}`, `file://${f}`], { stdio: "ignore" });
  spawnSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-q:v", "2", path.join(out, `${look}-${v ? "short" : n}.jpg`)]);
  console.log(n, fs.existsSync(png) ? "ok" : "FAILED");
}
fs.rmSync(tmp, { recursive: true, force: true });
