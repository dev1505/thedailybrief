#!/usr/bin/env node
/**
 * Thumbnails for the "altitude" theme (true stories that sound fake): a designed UI, not a sticker collage.
 * A streaming-app hero banner: the story's picture full screen, the hero melting into it, a huge altitude title,
 * a genre chip, a Watch-style button, a row of story cards, the channel wordmark and Pip as the avatar. Uses only the run's own pictures (images/<n>.*), so it is never AI-generated.
 *
 *   node tools/altitude-thumb.mjs RUN [--hero 0] [--sky 5] [--alt "33,330 FT"] [--hook "NO|PARACHUTE"] [--stamp "SHE LIVED"] [--portrait 1] [--sky2 6] [--cards 5,8,10,2]
 *
 * Writes RUN/thumbnails/altitude-{A,B}.jpg (1280×720) and altitude-short.jpg (1080×1920).
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENGINE = path.join(HERE, "..");
const args = process.argv.slice(2);
const run = path.resolve(args[0] || ".");
const opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const { owlSvg } = await import(pathToFileURL(path.join(ENGINE, "dist", "thumbs.js")).href);

const meta = (() => {
  const t = fs.readFileSync(path.join(run, "script.md"), "utf-8");
  const fm = t.match(/^---\n([\s\S]*?)\n---/);
  const m = {};
  if (fm) for (const ln of fm[1].split("\n")) { const k = ln.match(/^(\w+):\s*(.*)$/); if (k) m[k[1]] = k[2]; }
  return m;
})();
const channel = opt("channel", "The Daily Brief");
const series = meta.series || "Sounds Fake. It's Real.";
const pic = (n) => {
  for (const e of [".jpg", ".jpeg", ".png", ".webp"]) { const f = path.join(run, "images", n + e); if (fs.existsSync(f)) return f; }
  // a preview run without the owner's files: the stand-in the pipeline found for that number
  const cache = path.join(os.homedir(), ".cache", "dailybrief", path.basename(run), "images");
  for (const dir of [cache, path.join(cache, "auto")]) if (fs.existsSync(dir)) { const f = fs.readdirSync(dir).find((x) => new RegExp(`^(scene-)?${n}\\.(jpe?g|png|webp)$`).test(x)); if (f) return path.join(dir, f); }
  return null;
};
const hero = pic(opt("hero", "0"));
const sky = pic(opt("sky", "5"));
if (!hero || !sky) { console.error(`missing pictures: hero ${opt("hero", "0")} → ${hero}, sky ${opt("sky", "5")} → ${sky}`); process.exit(1); }
const alt = opt("alt", "33,330 FT");
const hook = opt("hook", "NO|PARACHUTE").split("|");
const stamp = opt("stamp", "SHE LIVED");
const font = (f) => `data:font/${f.endsWith(".ttf") ? "ttf" : "woff2"};base64,${fs.readFileSync(f).toString("base64")}`;
const ANTON = font(path.join(ENGINE, "assets", "fonts", "Anton-Regular.ttf"));
const PIXEL = font(path.join(ENGINE, "template", "fonts", "departure.woff2"));
const url = (f) => pathToFileURL(f).href;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

// streaming-app hero (owner 2026-12-22, from streaming home-screen references): the picture is the stage, the
// subject melts into the dark, huge mixed-size title, a genre chip, a Watch button, a row of story cards.
const portrait = pic(opt("portrait", "1"));
const cards = opt("cards", "5,8,10,2").split(",").map((n) => pic(n.trim())).filter(Boolean);
const bg2 = pic(opt("sky2", "6")) || sky;

function page(W, H, v) {
  const tall = H > W;
  const S = v.s; // scale
  const css = `
@font-face{font-family:Anton;src:url(${ANTON})}
@font-face{font-family:Px;src:url(${PIXEL})}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:#050913;font-family:Px}
.bg{position:absolute;inset:-20px;background:url("${url(v.bg)}") ${v.bgPos || "center"}/cover;filter:saturate(1.25) brightness(.62) blur(${v.blur}px)}
.grade{position:absolute;inset:0;background:linear-gradient(200deg,rgba(255,106,19,.22),rgba(10,40,110,.35) 55%,rgba(5,9,19,.2));mix-blend-mode:soft-light}
.who{position:absolute;${v.whoAt};background:url("${url(v.who)}") ${v.whoPos}/cover;filter:contrast(1.08) saturate(1.1);
  -webkit-mask-image:${v.whoMask};-webkit-mask-composite:source-in;mask-composite:intersect}
.whoTint{position:absolute;${v.whoAt};background:linear-gradient(180deg,rgba(255,140,60,.18),rgba(20,60,160,.3));mix-blend-mode:color;
  -webkit-mask-image:${v.whoMask};-webkit-mask-composite:source-in;mask-composite:intersect}
.shade{position:absolute;inset:0;background:${v.shade}}
.nav{position:absolute;left:${v.pad}px;right:${v.pad}px;top:${28 * S}px;display:flex;align-items:center;gap:${30 * S}px}
.logo{display:flex;align-items:center;gap:${10 * S}px;font-size:${30 * S}px;color:#ffc24a;letter-spacing:${3 * S}px;text-shadow:0 0 ${18 * S}px rgba(255,194,74,.55)}
.logo i{width:${14 * S}px;height:${14 * S}px;background:#ff6a13;box-shadow:0 0 0 ${4 * S}px rgba(255,106,19,.3)}
.tab{font-size:${19 * S}px;color:#c9d1e8;letter-spacing:${1.5 * S}px;text-transform:uppercase;padding-bottom:${6 * S}px}
.tab.on{color:#fff;box-shadow:inset 0 -${3 * S}px 0 #ff6a13}
.sp{flex:1}
.av{width:${66 * S}px;height:${66 * S}px;border-radius:50%;background:#fff;display:grid;place-items:center;box-shadow:0 0 0 ${3 * S}px #ff6a13,0 ${8 * S}px ${20 * S}px rgba(0,0,0,.5);overflow:hidden}
.copy{position:absolute;${v.copyAt}}
.chip{white-space:nowrap;display:inline-flex;gap:${10 * S}px;align-items:center;font-size:${19 * S}px;letter-spacing:${1.5 * S}px;text-transform:uppercase;color:#7fe3d0;background:rgba(10,40,48,.75);padding:${7 * S}px ${14 * S}px;border-radius:${8 * S}px}
.chip b{color:#ffc24a;font-weight:400}
.t1{font:${v.t1}px/.88 Anton;color:#fff;letter-spacing:${1 * S}px;margin-top:${14 * S}px;text-shadow:0 ${6 * S}px ${40 * S}px rgba(0,0,0,.6);white-space:nowrap}
.t1 small{font-size:.52em;color:#ffc24a;letter-spacing:${2 * S}px;margin-left:${10 * S}px}
.t2{font:${v.t2}px/1 Anton;color:#fff;white-space:nowrap;margin-top:${6 * S}px;text-shadow:0 ${4 * S}px ${30 * S}px rgba(0,0,0,.6)}
.t2 .o{color:#ff6a13}
.t2 .thin{font-family:Px;font-size:.5em;letter-spacing:${2 * S}px;color:#dfe6ff;vertical-align:.35em;margin:0 ${6 * S}px}
.row{display:flex;align-items:center;gap:${22 * S}px;margin-top:${22 * S}px}
.btn{display:flex;align-items:center;gap:${12 * S}px;background:#ff6a13;color:#fff;font:${24 * S}px Px;letter-spacing:${1 * S}px;padding:${12 * S}px ${26 * S}px;border-radius:${40 * S}px;box-shadow:0 ${10 * S}px ${30 * S}px rgba(255,106,19,.45)}
.btn i{width:0;height:0;border-top:${10 * S}px solid transparent;border-bottom:${10 * S}px solid transparent;border-left:${15 * S}px solid #fff}
.link{font:${22 * S}px Px;color:#fff;letter-spacing:${1 * S}px;box-shadow:inset 0 -${2 * S}px 0 #fff;padding-bottom:${4 * S}px}
.cards{position:absolute;${v.cardsAt};display:flex;align-items:flex-end;gap:${14 * S}px;padding:${12 * S}px;border-radius:${16 * S}px;background:rgba(14,22,48,.55);backdrop-filter:blur(6px)}
.card{width:${v.cw}px;height:${v.ch}px;border-radius:${10 * S}px;background:#111 center/cover;box-shadow:0 ${8 * S}px ${20 * S}px rgba(0,0,0,.5)}
.card.hi{width:${v.cw * 1.25}px;height:${v.ch * 1.3}px;margin-top:-${v.ch * 0.3}px;box-shadow:0 0 0 ${3 * S}px #ff6a13,0 ${14 * S}px ${30 * S}px rgba(0,0,0,.6)}
`;
  const cardHtml = cards.map((f, k) => `<div class="card${k === v.hi ? " hi" : ""}" style="background-image:url('${url(f)}')"></div>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
<div class="bg"></div><div class="grade"></div>
<div class="who"></div><div class="whoTint"></div>
<div class="shade"></div>
<div class="nav"><div class="logo"><i></i>${esc(channel)}</div>${tall ? "" : `<div class="tab on">${esc(series)}</div><div class="tab">True stories</div>`}<div class="sp"></div><div class="av">${owlSvg(Math.round(56 * S))}</div></div>
<div class="copy">
  <div class="chip">True story <b>· 1972</b></div>
  <div class="t1">${esc(alt.replace(/\s*FT$/i, ""))}<small>FT</small></div>
  <div class="t2"><span class="o">${esc(hook[0])}</span> ${esc(hook.slice(1).join(" "))}</div>
  <div class="row"><div class="btn"><i></i>${esc(stamp)}</div><div class="link">Flight 367</div></div>
</div>
<div class="cards">${cardHtml}</div>
</body></html>`;
}

const fadeL = "linear-gradient(90deg,transparent 0%,#000 38%)";
const fadeB = "linear-gradient(180deg,#000 62%,transparent 98%)";
const LONG_A = {
  s: 1, pad: 56, bg: bg2, blur: 1.5, who: hero, whoPos: "50% 18%",
  whoAt: "right:0;top:0;width:600px;height:720px", whoMask: `${fadeL},${fadeB}`,
  shade: "linear-gradient(90deg,#050913 0%,rgba(5,9,19,.82) 34%,rgba(5,9,19,.1) 62%),linear-gradient(180deg,rgba(5,9,19,.55) 0%,transparent 18%,transparent 70%,rgba(5,9,19,.9) 100%)",
  copyAt: "left:56px;top:118px", t1: 196, t2: 92,
  cardsAt: "left:56px;bottom:26px", cw: 132, ch: 76, hi: 1,
};
const LONG_B = {
  ...LONG_A, bg: sky, who: portrait || hero, whoPos: "62% 30%", hi: 2,
};
const SHORT = {
  s: 1.7, pad: 64, bg: bg2, blur: 2, who: hero, whoPos: "50% 15%",
  whoAt: "left:60px;top:150px;width:960px;height:1000px", whoMask: "linear-gradient(180deg,transparent 0%,#000 12%,#000 68%,transparent 98%),linear-gradient(90deg,transparent,#000 14%,#000 86%,transparent)",
  shade: "linear-gradient(180deg,rgba(5,9,19,.75) 0%,transparent 14%,transparent 46%,rgba(5,9,19,.92) 62%,#050913 100%)",
  copyAt: "left:64px;top:960px", t1: 290, t2: 140,
  cardsAt: "left:64px;bottom:48px", cw: 180, ch: 112, hi: 1,
};

const out = path.join(run, "thumbnails");
fs.mkdirSync(out, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "altthumb-"));
const jobs = [["altitude-A", 1280, 720, LONG_A], ["altitude-B", 1280, 720, LONG_B], ["altitude-short", 1080, 1920, SHORT]];
for (const [name, W, H, v] of jobs) {
  const html = path.join(tmp, name + ".html");
  fs.writeFileSync(html, page(W, H, v));
  const png = path.join(tmp, name + ".png");
  const r = spawnSync(process.env.CHROME || "google-chrome", ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", `--window-size=${W},${H}`, "--virtual-time-budget=3000", `--screenshot=${png}`, url(html)], { encoding: "utf-8" });
  if (!fs.existsSync(png)) { console.error(name, "failed", r.stderr.slice(-400)); continue; }
  fs.copyFileSync(html, path.join(out, name + ".html"));
  spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", png, "-q:v", "2", path.join(out, name + ".jpg")]);
  console.log("wrote", path.join(out, name + ".jpg"));
}
fs.rmSync(tmp, { recursive: true, force: true });
