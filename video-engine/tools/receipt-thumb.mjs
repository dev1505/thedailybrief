#!/usr/bin/env node
/**
 * Thumbnails for the "receipt" theme (yellow till receipt). Same hero-banner layout the owner picked for liftoff
 * (2026-12-22), in the video's own yellow + black + white with a red rubber stamp. Uses only the run's pictures (images/<n>.*).
 *
 *   node tools/receipt-thumb.mjs RUN [--hero 0] [--bg 0] [--title "$90 MILLION|NEVER RELEASED"] [--stamp "CANCELLED"]
 *        [--tag "TRUE STORY"] [--topic "BATGIRL"] [--done "FILMED"] [--pending "0 TICKETS SOLD"] [--cards 2,3,4] [--prefix receipt]
 *
 * Writes RUN/thumbnails/<prefix>-{A,B}.jpg (1280x720) and <prefix>-short.jpg (1080x1920).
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
  return null;
};
const hero = pic(opt("hero", "0"));
const bgB = pic(opt("bg", "0"));
if (!hero || !bgB) { console.error(`missing pictures: hero ${opt("hero", "0")} → ${hero}, bg ${opt("bg", "0")} → ${bgB}`); process.exit(1); }
const title = opt("title", "$90 MILLION|NEVER RELEASED").split("|");
const tag = opt("tag", "TRUE STORY");
const done = opt("done", "FILMED");
const pending = opt("pending", "0 TICKETS SOLD");
const cards = opt("cards", "2,3,4").split(",").map((n) => pic(n.trim())).filter(Boolean);
const prefix = opt("prefix", "receipt");
const font = (f) => `data:font/${f.endsWith(".ttf") ? "ttf" : "woff2"};base64,${fs.readFileSync(f).toString("base64")}`;
const ANTON = font(path.join(ENGINE, "assets", "fonts", "Anton-Regular.ttf"));
const CLASH = font(path.join(ENGINE, "template", "fonts", "clash.woff2"));
const stampText = opt("stamp", "CANCELLED");
const url = (f) => pathToFileURL(f).href;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

function page(W, H, v) {
  const S = v.s;
  const bg = v.dark ? "#0d0d0d" : "#ffd60a";
  const ink = v.dark ? "#ffffff" : "#0d0d0d";
  const rgb = v.dark ? "13,13,13" : "255,214,10";
  const css = `
@font-face{font-family:Anton;src:url(${ANTON})}
@font-face{font-family:Clash;font-weight:200 700;src:url(${CLASH})}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:${bg};font-family:Clash;font-weight:700;word-spacing:.12em;color:${ink}}
.pic{position:absolute;${v.picAt};background:url("${url(v.pic)}") ${v.picPos}/${v.picSize || "cover"} no-repeat;filter:saturate(1.12) contrast(1.06) brightness(${v.bright || 1.08});-webkit-mask-image:${v.picMask};mask-image:${v.picMask}}
.shade{position:absolute;inset:0;background:${v.shade.replaceAll("BG", rgb)}}
.nav{position:absolute;left:${v.pad}px;right:${v.pad}px;top:${v.navTop}px;display:flex;align-items:center;gap:${24 * S}px}
.logo{display:flex;align-items:center;gap:${12 * S}px;font-size:${27 * S}px;color:#fff;background:#0d0d0d;padding:${8 * S}px ${18 * S}px;border-radius:${10 * S}px;text-transform:uppercase;white-space:nowrap${v.dark ? ";background:#ffd60a;color:#0d0d0d" : ""}}
.logo i{width:${14 * S}px;height:${14 * S}px;border-radius:50%;background:#e01e1e}
.tab{font-size:${24 * S}px;white-space:nowrap}
.copy{position:absolute;${v.copyAt}}
.t1{font:${v.t1}px/1.02 Anton;white-space:nowrap;color:${v.dark ? "#ffd60a" : "#0d0d0d"}}
.t2{display:inline-block;font:${v.t2}px/1.1 Anton;white-space:nowrap;color:#0d0d0d;background:#fffefa;padding:${4 * S}px ${20 * S}px ${8 * S}px;margin-top:${12 * S}px;border-radius:${8 * S}px;box-shadow:0 ${8 * S}px ${26 * S}px rgba(0,0,0,.28)}
.stamp{position:absolute;${v.stampAt};font:${v.stamp}px/1 Anton;letter-spacing:${2 * S}px;color:#fff;background:#e01e1e;padding:${10 * S}px ${26 * S}px ${14 * S}px;border-radius:${12 * S}px;transform:rotate(-7deg);white-space:nowrap;box-shadow:inset 0 0 0 ${5 * S}px #e01e1e,inset 0 0 0 ${9 * S}px #fff,0 ${14 * S}px ${40 * S}px rgba(0,0,0,.45)}
.pip{position:absolute;${v.pipAt}}
.pip .owl{display:grid;place-items:center;width:${v.pip * 1.3}px;height:${v.pip * 1.3}px;border-radius:50%;background:#fffefa;box-shadow:0 0 0 ${6 * S}px #0d0d0d,0 ${12 * S}px ${30 * S}px rgba(0,0,0,.35)}
.pip .wow{position:absolute;${v.wowAt};font:${v.wow}px/1 Anton;color:#e01e1e;transform:rotate(12deg)}
.cards{position:absolute;${v.cardsAt};display:flex;gap:${12 * S}px}
.card{width:${v.cw}px;height:${v.ch}px;border-radius:${12 * S}px;background:#111 50% 16%/cover;box-shadow:0 ${8 * S}px ${20 * S}px rgba(0,0,0,.35)}
`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
<div class="pic"></div><div class="shade"></div>
<div class="nav"><div class="logo"><i></i>${esc(channel)}</div>${v.tab ? `<div class="tab">${esc(series)}</div>` : ""}</div>
<div class="copy"><div class="t1">${esc(title[0])}</div><div class="t2">${esc(title.slice(1).join(" "))}</div></div>
<div class="stamp">${esc(stampText)}</div>
<div class="pip"><div class="owl">${owlSvg(Math.round(v.pip))}</div><div class="wow">!?</div></div>
<div class="cards">${cards.map((f) => `<div class="card" style="background-image:url('${url(f)}')"></div>`).join("")}</div>
</body></html>`;
}

const LONG_A = {
  s: 1, pad: 46, navTop: 30, tab: 1, pic: hero, picPos: "50% 18%", picAt: "right:0;top:0;width:680px;height:720px", picMask: "linear-gradient(90deg,transparent 0%,#000 32%)",
  shade: "linear-gradient(90deg,rgba(BG,1) 0%,rgba(BG,1) 44%,rgba(BG,0) 62%)", copyAt: "left:46px;top:124px", t1: 138, t2: 84,
  stamp: 112, stampAt: "right:36px;bottom:42px", pipAt: "left:46px;bottom:36px", pip: 150, wowAt: "left:196px;top:-14px", wow: 84, cardsAt: "left:330px;bottom:40px", cw: 104, ch: 130,
};
const LONG_B = { ...LONG_A, dark: 1, pic: bgB };
const SHORT = {
  s: 1.7, pad: 60, navTop: 130, pic: hero, picPos: "50% 10%", picAt: "left:0;top:0;width:1080px;height:1180px", picMask: "linear-gradient(180deg,#000 70%,transparent 100%)",
  shade: "linear-gradient(180deg,rgba(BG,0) 48%,rgba(BG,1) 61%)", copyAt: "left:60px;top:1130px", t1: 206, t2: 132,
  stamp: 172, stampAt: "left:60px;top:850px", pipAt: "right:80px;bottom:80px", pip: 175, wowAt: "left:-90px;top:-10px", wow: 130, cardsAt: "left:60px;bottom:110px", cw: 150, ch: 190,
};

const out = path.join(run, "thumbnails");
fs.mkdirSync(out, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "receiptthumb-"));
const jobs = [[`${prefix}-A`, 1280, 720, LONG_A], [`${prefix}-B`, 1280, 720, LONG_B], [`${prefix}-short`, 1080, 1920, SHORT]];
for (const [name, W, H, v] of jobs) {
  const html = path.join(tmp, name + ".html");
  fs.writeFileSync(html, page(W, H, v));
  const png = path.join(tmp, name + ".png");
  const r = spawnSync(process.env.CHROME || "google-chrome", ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", `--user-data-dir=${path.join(tmp, "prof")}`, `--window-size=${W},${H}`, "--virtual-time-budget=3000", `--screenshot=${png}`, url(html)], { encoding: "utf-8" });
  if (!fs.existsSync(png)) { console.error(name, "failed", r.stderr.slice(-400)); continue; }
  spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", png, "-q:v", "2", path.join(out, name + ".jpg")]);
  console.log("wrote", path.join(out, name + ".jpg"));
}
fs.rmSync(tmp, { recursive: true, force: true });
