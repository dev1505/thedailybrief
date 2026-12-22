#!/usr/bin/env node
/**
 * Thumbnails for the "liftoff" theme (The Future Is Happening Now): a streaming-app hero banner dressed as a live
 * mission broadcast. The catch picture is the stage (spacecraft on the right, the tower's arms in the middle),
 * a huge two-size title on the left, a LIVE chip, a mission tracker (booster caught / ship pending), a Watch button,
 * the channel wordmark and Pip, wide-eyed, on the left. Uses only the run's own pictures (images/<n>.*): never AI art.
 *
 *   node tools/liftoff-thumb.mjs RUN [--hero 14] [--bg 26] [--title "THE IMPOSSIBLE|CATCH"] [--tag "FLIGHT 16"]
 *        [--done "BOOSTER CAUGHT"] [--pending "SHIP: TONIGHT"] [--cards 0,4,8,12] [--prefix liftoff]
 *
 * Writes RUN/thumbnails/<prefix>-{A,B}.jpg (1280×720) and <prefix>-short.jpg (1080×1920).
 * After the catch: --title "THEY|DID IT" --pending "" --done "BOTH CAUGHT" (or --title "SO|CLOSE" for a miss).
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
const series = meta.series || "The Future Is Happening Now";
const pic = (n) => {
  for (const e of [".jpg", ".jpeg", ".png", ".webp"]) { const f = path.join(run, "images", n + e); if (fs.existsSync(f)) return f; }
  return null;
};
const hero = pic(opt("hero", "14"));
const bgB = pic(opt("bg", "26"));
if (!hero || !bgB) { console.error(`missing pictures: hero ${opt("hero", "14")} → ${hero}, bg ${opt("bg", "26")} → ${bgB}`); process.exit(1); }
const title = opt("title", "THE IMPOSSIBLE|CATCH").split("|");
const tag = opt("tag", "FLIGHT 16");
const done = opt("done", "BOOSTER CAUGHT");
const pending = opt("pending", "SHIP: TONIGHT");
const cards = opt("cards", "0,4,8,12").split(",").map((n) => pic(n.trim())).filter(Boolean);
const prefix = opt("prefix", "liftoff");
const font = (f) => `data:font/${f.endsWith(".ttf") ? "ttf" : "woff2"};base64,${fs.readFileSync(f).toString("base64")}`;
const ANTON = font(path.join(ENGINE, "assets", "fonts", "Anton-Regular.ttf"));
const PIXEL = font(path.join(ENGINE, "template", "fonts", "departure.woff2"));
const url = (f) => pathToFileURL(f).href;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

function page(W, H, v) {
  const tall = H > W;
  const S = v.s;
  const css = `
@font-face{font-family:Anton;src:url(${ANTON})}
@font-face{font-family:Px;src:url(${PIXEL})}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:#02040a;font-family:Px}
.pic{position:absolute;${v.picAt};background:url("${url(v.pic)}") ${v.picPos}/cover;filter:saturate(1.2) contrast(1.08) brightness(.95);
  -webkit-mask-image:${v.picMask};-webkit-mask-composite:source-in;mask-composite:intersect}
.amb{position:absolute;inset:-40px;background:url("${url(v.pic)}") center/cover;filter:blur(40px) saturate(1.5) brightness(.35)}
.limb{position:absolute;left:-20%;right:-20%;top:${v.limbTop}px;height:${H}px;border-radius:50%;box-shadow:0 -${6 * S}px ${40 * S}px rgba(84,170,255,.55),inset 0 ${4 * S}px ${30 * S}px rgba(84,170,255,.45);opacity:${v.limbOp}}
.shade{position:absolute;inset:0;background:${v.shade}}
.scan{position:absolute;inset:0;background:radial-gradient(circle,rgba(0,0,0,.25) 1px,transparent 1.4px) 0 0/${4 * S}px ${4 * S}px;opacity:.5}
.nav{position:absolute;left:${v.pad}px;right:${v.pad}px;top:${26 * S}px;display:flex;align-items:center;gap:${26 * S}px}
.logo{display:flex;align-items:center;gap:${10 * S}px;font-size:${28 * S}px;color:#ffb347;letter-spacing:${3 * S}px;text-shadow:0 0 ${18 * S}px rgba(255,140,60,.6)}
.logo i{width:${14 * S}px;height:${14 * S}px;background:#ff6a1f;box-shadow:0 0 0 ${4 * S}px rgba(255,106,31,.3)}
.tab{font-size:${18 * S}px;color:#c6d0e6;letter-spacing:${1.5 * S}px;text-transform:uppercase;padding-bottom:${6 * S}px;white-space:nowrap}
.tab.on{color:#fff;box-shadow:inset 0 -${3 * S}px 0 #5fe3ff}
.sp{flex:1}
.live{display:flex;align-items:center;gap:${9 * S}px;font-size:${20 * S}px;letter-spacing:${2 * S}px;color:#fff;background:#e5243b;padding:${6 * S}px ${14 * S}px;border-radius:${6 * S}px;box-shadow:0 0 ${24 * S}px rgba(229,36,59,.6)}
.live i{width:${10 * S}px;height:${10 * S}px;border-radius:50%;background:#fff}
.copy{position:absolute;${v.copyAt}}
.chip{white-space:nowrap;display:inline-flex;gap:${10 * S}px;align-items:center;font-size:${19 * S}px;letter-spacing:${2 * S}px;text-transform:uppercase;color:#5fe3ff;background:rgba(6,24,40,.8);padding:${7 * S}px ${14 * S}px;border-radius:${8 * S}px;box-shadow:inset 0 0 0 1px rgba(95,227,255,.35)}
.chip b{color:#ffb347;font-weight:400}
.t1{font:${v.t1}px/1 Anton;color:#fff;letter-spacing:${1.5 * S}px;margin-top:${14 * S}px;text-shadow:0 ${4 * S}px ${30 * S}px rgba(0,0,0,.7);white-space:nowrap}
.t2{font:${v.t2}px/.9 Anton;white-space:nowrap;letter-spacing:${2 * S}px;background:linear-gradient(180deg,#ffd27a 0%,#ff8a2a 45%,#ff4d1a 100%);-webkit-background-clip:text;background-clip:text;color:transparent;
  filter:drop-shadow(0 ${6 * S}px ${26 * S}px rgba(255,90,20,.55))}
.trk{display:flex;gap:${10 * S}px;margin-top:${16 * S}px;flex-wrap:nowrap}
.st{display:flex;align-items:center;gap:${9 * S}px;font-size:${19 * S}px;letter-spacing:${1.5 * S}px;padding:${8 * S}px ${14 * S}px;border-radius:${8 * S}px;white-space:nowrap}
.st.ok{color:#39f29a;background:rgba(8,40,26,.85);box-shadow:inset 0 0 0 ${2 * S}px rgba(57,242,154,.6)}
.st.pd{color:#ffb347;background:rgba(48,22,6,.85);box-shadow:inset 0 0 0 ${2 * S}px rgba(255,140,60,.7)}
.st.pd i{width:${10 * S}px;height:${10 * S}px;border-radius:50%;background:#ff8a2a;box-shadow:0 0 ${10 * S}px #ff8a2a}
.pip{position:absolute;${v.pipAt}}
.pip .owl{filter:drop-shadow(0 ${10 * S}px ${24 * S}px rgba(0,0,0,.6)) drop-shadow(0 0 ${2 * S}px #5fe3ff)}
.pip .wow{position:absolute;${v.wowAt};font:${v.wow}px/1 Anton;color:#ffb347;transform:rotate(12deg);text-shadow:0 0 ${18 * S}px rgba(255,140,60,.8)}
.pip .ln{position:absolute;background:#ffb347;height:${5 * S}px;border-radius:${3 * S}px}
.cards{position:absolute;${v.cardsAt};display:flex;align-items:flex-end;gap:${12 * S}px;padding:${10 * S}px;border-radius:${14 * S}px;background:rgba(6,12,26,.6);box-shadow:inset 0 0 0 1px rgba(95,227,255,.2)}
.card{width:${v.cw}px;height:${v.ch}px;border-radius:${8 * S}px;background:#111 center/cover;box-shadow:0 ${8 * S}px ${20 * S}px rgba(0,0,0,.5)}
.card.hi{box-shadow:0 0 0 ${3 * S}px #5fe3ff,0 ${12 * S}px ${26 * S}px rgba(0,0,0,.6)}
.hud{position:absolute;${v.hudAt};--c:rgba(95,227,255,.9);--l:${40 * S}px;--w:${3 * S}px;
  background:linear-gradient(var(--c),var(--c)) left top/var(--l) var(--w) no-repeat,linear-gradient(var(--c),var(--c)) left top/var(--w) var(--l) no-repeat,
  linear-gradient(var(--c),var(--c)) right top/var(--l) var(--w) no-repeat,linear-gradient(var(--c),var(--c)) right top/var(--w) var(--l) no-repeat,
  linear-gradient(var(--c),var(--c)) left bottom/var(--l) var(--w) no-repeat,linear-gradient(var(--c),var(--c)) left bottom/var(--w) var(--l) no-repeat,
  linear-gradient(var(--c),var(--c)) right bottom/var(--l) var(--w) no-repeat,linear-gradient(var(--c),var(--c)) right bottom/var(--w) var(--l) no-repeat}
.hud b{position:absolute;right:${10 * S}px;top:${10 * S}px;background:rgba(2,4,10,.7);padding:${3 * S}px ${8 * S}px;border-radius:${4 * S}px;font:${16 * S}px Px;color:#5fe3ff;letter-spacing:${2 * S}px;font-weight:400}
`;
  const cardHtml = v.cw ? cards.map((f, k) => `<div class="card${k === v.hi ? " hi" : ""}" style="background-image:url('${url(f)}')"></div>`).join("") : "";
  const owl = owlSvg(Math.round(v.pip));
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
<div class="amb"></div><div class="limb"></div>
<div class="pic"></div>
<div class="shade"></div><div class="scan"></div>
${v.hudAt ? `<div class="hud"><b>TARGET LOCK</b></div>` : ""}
<div class="nav"><div class="logo"><i></i>${esc(channel)}</div>${tall ? "" : `<div class="tab on">${esc(series)}</div>`}<div class="sp"></div><div class="live"><i></i>LIVE</div></div>
<div class="copy">
  <div class="chip">${esc(tag)} <b>· STARSHIP</b></div>
  <div class="t1">${esc(title[0])}</div>
  <div class="t2">${esc(title.slice(1).join(" "))}</div>
  <div class="trk">${done ? `<div class="st ok">✓ ${esc(done)}</div>` : ""}${pending ? `<div class="st pd"><i></i>${esc(pending)}</div>` : ""}</div>
</div>
<div class="pip"><div class="owl">${owl}</div><div class="wow">!?</div></div>
${cardHtml ? `<div class="cards">${cardHtml}</div>` : ""}
</body></html>`;
}

const LONG_A = {
  s: 1, pad: 50, pic: hero, picPos: "50% 40%",
  picAt: "right:0;top:0;width:820px;height:720px", picMask: "linear-gradient(90deg,transparent 0%,#000 34%),linear-gradient(180deg,#000 78%,transparent 100%)",
  shade: "linear-gradient(90deg,#02040a 0%,rgba(2,4,10,.88) 36%,rgba(2,4,10,0) 60%),linear-gradient(180deg,rgba(2,4,10,.6) 0%,transparent 16%,transparent 78%,rgba(2,4,10,.85) 100%)",
  limbTop: 640, limbOp: 0.8,
  copyAt: "left:50px;top:112px", t1: 74, t2: 178,
  pipAt: "left:40px;bottom:22px", pip: 150, wowAt: "left:150px;top:-6px", wow: 64,
  hudAt: "left:760px;top:120px;width:380px;height:470px",
  cardsAt: "left:250px;bottom:30px", cw: 104, ch: 62, hi: 2,
};
const LONG_B = {
  ...LONG_A, pic: bgB, picPos: "55% 45%", hudAt: "left:700px;top:110px;width:420px;height:480px", hi: 0,
};
const SHORT = {
  s: 1.7, pad: 60, pic: hero, picPos: "50% 40%",
  picAt: "left:0;top:120px;width:1080px;height:1120px", picMask: "linear-gradient(180deg,transparent 0%,#000 12%,#000 72%,transparent 100%)",
  shade: "linear-gradient(180deg,rgba(2,4,10,.7) 0%,transparent 12%,transparent 50%,rgba(2,4,10,.92) 64%,#02040a 100%)",
  limbTop: 1780, limbOp: 0.9,
  copyAt: "left:60px;top:1110px", t1: 120, t2: 250,
  pipAt: "right:60px;bottom:372px", pip: 230, wowAt: "left:-70px;top:-20px", wow: 100,
  hudAt: "left:220px;top:240px;width:640px;height:760px",
  cardsAt: "left:60px;bottom:60px", cw: 210, ch: 130, hi: 2,
};

const out = path.join(run, "thumbnails");
fs.mkdirSync(out, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "liftthumb-"));
const jobs = [[`${prefix}-A`, 1280, 720, LONG_A], [`${prefix}-B`, 1280, 720, LONG_B], [`${prefix}-short`, 1080, 1920, SHORT]];
for (const [name, W, H, v] of jobs) {
  const html = path.join(tmp, name + ".html");
  fs.writeFileSync(html, page(W, H, v));
  const png = path.join(tmp, name + ".png");
  const r = spawnSync(process.env.CHROME || "google-chrome", ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", `--user-data-dir=${path.join(tmp, "prof")}`, `--window-size=${W},${H}`, "--virtual-time-budget=3000", `--screenshot=${png}`, url(html)], { encoding: "utf-8" });
  if (!fs.existsSync(png)) { console.error(name, "failed", r.stderr.slice(-400)); continue; }
  fs.copyFileSync(html, path.join(out, name + ".html"));
  spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", png, "-q:v", "2", path.join(out, name + ".jpg")]);
  console.log("wrote", path.join(out, name + ".jpg"));
}
fs.rmSync(tmp, { recursive: true, force: true });
