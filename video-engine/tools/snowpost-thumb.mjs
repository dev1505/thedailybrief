#!/usr/bin/env node
/**
 * Thumbnails for the "snowpost" theme. A: a real photo melting into plum, letters snowing over it. B and the Short cover: the
 * paper house buried in letters, taken from the video itself (RUN/pages/world.png, world-v.png: frames without words).
 *
 *   node tools/snowpost-thumb.mjs RUN [--hero 4] [--posA "50% 40%"] [--title "IT WAS HER|LAST WISH…"] [--whyA "…"] [--titleB "…"] [--whyB "…"]
 *
 * Writes RUN/thumbnails/snowpost-{A,B}.jpg (1280x720) and snowpost-short.jpg (1080x1920). Lines are split by |; the last is gold.
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
const ENGINE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const run = path.resolve(args[0] || ".");
const opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const b64 = (f, m) => `data:${m};base64,${fs.readFileSync(f).toString("base64")}`;
const ANTON = b64(path.join(ENGINE, "assets/fonts/Anton-Regular.ttf"), "font/ttf");
const CAV = b64(path.join(ENGINE, "template/fonts/caveat.woff2"), "font/woff2");
const BRI = b64(path.join(ENGINE, "template/fonts/bricolage.woff2"), "font/woff2");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const kit = fs.readFileSync(path.join(ENGINE, "template/classic/core/kit.js"), "utf8");
const OWL = [...kit.match(/owl: \[([\s\S]*?)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const COLORS = new Function("return " + kit.match(/MASCOT_COLORS = (\{[\s\S]*?\});/)[1])();
const url = (f) => pathToFileURL(f).href;
const T = { A: opt("title", "IT WAS HER|LAST WISH…"), a: opt("whyA", "The whole world answered.|Then this happened…"), B: opt("titleB", "500,000|CARDS"), b: opt("whyB", "for one dying girl.|Then this happened…"), S: opt("titleS", "ALL SHE|WANTED|WAS A CARD"), s: opt("whyS", "500,000 arrived.|Then this happened…") };
const V = [
  { n: "A", W: 1280, H: 720, img: path.join(run, "images", opt("hero", "4") + ".jpg"), box: [440, 0, 840, 720], pos: opt("posA", "50% 40%"), fade: "linear-gradient(90deg, transparent 0, rgba(0,0,0,.35) 18%, #000 46%)", f: "sepia(.55) saturate(1.5) contrast(1.12) brightness(.95) hue-rotate(-12deg)", t: T.A, y: T.a, ts: 156, x: 48, top: 120, ws: 62, pip: [1196, 630, 58], env: 16 },
  { n: "B", W: 1280, H: 720, img: path.join(run, "pages/world.png"), box: [-110, 128, 1500, 844], pos: "50% 50%", fade: "linear-gradient(#000 0 0)", f: "saturate(1.12) contrast(1.05)", t: T.B, y: T.b, ts: 190, x: 48, top: 84, ws: 64, pip: [1196, 630, 58], env: 0, row: 1 },
  { n: "short", W: 1080, H: 1920, img: path.join(run, "pages/world-v.png"), box: [0, 590, 1080, 1920], pos: "50% 0", fade: "linear-gradient(#000 0 0)", f: "saturate(1.12) contrast(1.05)", t: T.S, y: T.s, ts: 214, x: 64, top: 210, ws: 104, pip: [920, 1755, 96], env: 0 },
];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "snowthumb-"));
const out = path.join(run, "thumbnails");
fs.mkdirSync(out, { recursive: true });
for (const v of V) {
  const L = v.t.split("|"), k = v.n === "short" ? 1.5 : 1;
  let seed = 11; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const envs = Array.from({ length: v.env }, () => { const s = 0.35 + r() * 0.75, x = 800 + r() * 440, y = r() * 520 - 10; return `<svg style="left:${x}px;top:${y}px;width:${96 * s}px;rotate:${(r() * 80 - 40).toFixed(0)}deg" viewBox="0 0 96 64"><rect x="1" y="1" width="94" height="62" rx="4" fill="${["#fff3df", "#ffffff", "#d9534a", "#f7e2bd"][Math.floor(r() * 4)]}"/><path d="M3 4l45 34L93 4" fill="none" stroke="rgba(90,40,60,.45)" stroke-width="3"/><circle cx="48" cy="37" r="6" fill="#c93a3a"/></svg>`; }).join("");
  const [px, py, R] = v.pip, z = (R * 1.44) / 16;
  const owl = OWL.map((row, j) => [...row].map((h, i) => (h === "." ? "" : `<circle cx="${px + (i - 7.5) * z}" cy="${py + (j - 7.5) * z}" r="${z * 0.45}" fill="${COLORS[h][(i + j) % 2]}"/>`)).join("")).join("");
  const html = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Anton;src:url(${ANTON})}@font-face{font-family:Cav;font-weight:400 700;src:url(${CAV})}@font-face{font-family:Bri;font-weight:200 800;src:url(${BRI})}
*{margin:0;box-sizing:border-box}html,body{width:${v.W}px;height:${v.H}px;overflow:hidden;background:#2a0c1c}
body{background:radial-gradient(circle at 25% 45%,#4a162e,#220a17 75%)}
.p{position:absolute;left:${v.box[0]}px;top:${v.box[1]}px;width:${v.box[2]}px;height:${v.box[3]}px;background:url("${url(v.img)}") ${v.pos}/cover;filter:${v.f};-webkit-mask-image:${v.fade}}
.g{position:absolute;inset:0;background:${v.n === "short" ? "linear-gradient(180deg,rgba(34,10,23,.96) 0,rgba(34,10,23,.94) 52%,rgba(34,10,23,0) 72%)" : v.n === "B" ? "linear-gradient(180deg,rgba(34,10,23,.94) 0,rgba(34,10,23,.82) 42%,rgba(34,10,23,0) 66%)" : "radial-gradient(900px 500px at 88% 60%,rgba(255,170,70,.18),transparent)"}}
svg{position:absolute;filter:drop-shadow(0 6px 8px rgba(20,5,12,.55))}.o{left:0;top:0;width:${v.W}px;height:${v.H}px;filter:drop-shadow(0 6px 16px rgba(20,5,12,.6))}
.l{position:absolute;left:${v.x}px;top:${v.n === "short" ? 118 : 30}px;display:flex;align-items:center;gap:${12 * k}px;font:800 ${27 * k}px Bri;color:#fff3df;background:rgba(34,10,23,.86);padding:${7 * k}px ${17 * k}px ${8 * k}px ${13 * k}px;border-radius:${10 * k}px}.l i{width:${30 * k}px;height:${22 * k}px;background:linear-gradient(#fff3df,#fff3df);border:${3 * k}px solid #c93a3a;border-radius:3px}
.c{position:absolute;left:${v.x}px;top:${v.top}px;${v.row ? "right:40px;display:flex;align-items:center;gap:36px" : ""}}
.t{font:${v.ts}px/1.12 Anton;color:#fff;white-space:nowrap;text-shadow:0 5px 26px rgba(20,5,12,.85)}.t.o2{color:#ffc24d}
.w{margin-top:${v.row ? 0 : 14 * k}px;font:700 ${v.ws}px/1.02 Cav;color:#fff3df;white-space:nowrap;text-shadow:0 3px 14px rgba(20,5,12,.95)}</style>
<div class="p"></div><div class="g"></div>${envs}
<div class="l"><i></i>The Daily Brief</div>
<div class="c">${v.row ? `<div class="t o2">${esc(L.join(" "))}</div>` : L.map((t, i) => `<div class="t${i === L.length - 1 ? " o2" : ""}">${esc(t)}</div>`).join("")}${v.row ? "" : `<div class="w">${v.y.split("|").map(esc).join("<br>")}</div>`}</div>
${v.row ? `<div class="w" style="position:absolute;left:${v.x + 6}px;top:306px">${esc(v.y.replace("|", " "))}</div>` : ""}
<svg class="o" viewBox="0 0 ${v.W} ${v.H}"><circle cx="${px}" cy="${py}" r="${R * 1.07}" fill="#c93a3a"/><circle cx="${px}" cy="${py}" r="${R}" fill="#fdf4e4"/>${owl}</svg>`;
  const f = path.join(tmp, v.n + ".html"), png = path.join(tmp, v.n + ".png");
  fs.writeFileSync(f, html);
  spawnSync(process.env.CHROME || "google-chrome", ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", `--user-data-dir=${path.join(tmp, "prof")}`, `--window-size=${v.W},${v.H}`, "--virtual-time-budget=3000", `--screenshot=${png}`, url(f)], { encoding: "utf-8" });
  if (!fs.existsSync(png)) { console.error(v.n, "failed"); continue; }
  spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", png, "-q:v", "2", path.join(out, `snowpost-${v.n}.jpg`)]);
  console.log("wrote", v.n);
}
fs.rmSync(tmp, { recursive: true, force: true });
