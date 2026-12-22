#!/usr/bin/env node
/**
 * Thumbnails for the "cipher" theme (money-meets-tech stories, e.g. Bitcoin vs quantum computers). Same layout the
 * owner picked for liftoff (liftoff-B / liftoff-short, 2026-12-23: "i want these type of thumbnails"): one hero
 * picture full-bleed on the right melting into the dark (no box), a huge two-size title (white + gold), a topic chip,
 * status chips, a target-lock frame, a row of story cards, the channel wordmark, the series tab and Pip (shocked).
 * Gold + electric blue instead of plasma orange + cyan; a gold glow at the bottom instead of Earth's limb.
 * Uses only the run's own pictures (images/<n>.*).
 *
 *   node tools/cipher-thumb.mjs RUN [--hero 29] [--bg 0] [--title "BITCOIN'S BIGGEST|THREAT?"] [--tag "QUANTUM"]
 *        [--topic "BITCOIN"] [--done "0 KEYS BROKEN"] [--pending "7.2M BTC EXPOSED"] [--cards 2,15,20,18] [--prefix cipher]
 *
 * Writes RUN/thumbnails/<prefix>-{A,B}.jpg (1280×720) and <prefix>-short.jpg (1080×1920).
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
const hero = pic(opt("hero", "29"));
const bgB = pic(opt("bg", "0"));
if (!hero || !bgB) { console.error(`missing pictures: hero ${opt("hero", "29")} → ${hero}, bg ${opt("bg", "0")} → ${bgB}`); process.exit(1); }
const title = opt("title", "BITCOIN'S BIGGEST|THREAT?").split("|");
const tag = opt("tag", "QUANTUM");
const done = opt("done", "0 KEYS BROKEN");
const pending = opt("pending", "7.2M BTC EXPOSED");
const cards = opt("cards", "2,15,20,18").split(",").map((n) => pic(n.trim())).filter(Boolean);
const prefix = opt("prefix", "cipher");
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
html,body{width:${W}px;height:${H}px;overflow:hidden;background:#02040b;font-family:Px}
.pic{position:absolute;${v.picAt};background:url("${url(v.pic)}") ${v.picPos}/cover;filter:saturate(1.2) contrast(1.08) brightness(.95);
  -webkit-mask-image:${v.picMask};-webkit-mask-composite:source-in;mask-composite:intersect}
.amb{position:absolute;inset:-40px;background:url("${url(v.pic)}") center/cover;filter:blur(40px) saturate(1.5) brightness(.35)}
.limb{position:absolute;left:-20%;right:-20%;top:${v.limbTop}px;height:${H}px;border-radius:50%;box-shadow:0 -${6 * S}px ${40 * S}px rgba(245,170,35,.5),inset 0 ${4 * S}px ${30 * S}px rgba(245,170,35,.4);opacity:${v.limbOp}}
.shade{position:absolute;inset:0;background:${v.shade}}
.scan{position:absolute;inset:0;background:radial-gradient(circle,rgba(0,0,0,.25) 1px,transparent 1.4px) 0 0/${4 * S}px ${4 * S}px;opacity:.5}
.nav{position:absolute;left:${v.pad}px;right:${v.pad}px;top:${26 * S}px;display:flex;align-items:center;gap:${26 * S}px}
.logo{display:flex;align-items:center;gap:${10 * S}px;font-size:${28 * S}px;color:#ffd66b;letter-spacing:${3 * S}px;text-shadow:0 0 ${18 * S}px rgba(245,170,35,.6)}
.logo i{width:${14 * S}px;height:${14 * S}px;background:#f5aa23;box-shadow:0 0 0 ${4 * S}px rgba(245,170,35,.3)}
.tab{font-size:${18 * S}px;color:#c6d0e6;letter-spacing:${1.5 * S}px;text-transform:uppercase;padding-bottom:${6 * S}px;white-space:nowrap}
.tab.on{color:#fff;box-shadow:inset 0 -${3 * S}px 0 #36a3ff}
.sp{flex:1}
.live{display:flex;align-items:center;gap:${9 * S}px;font-size:${20 * S}px;letter-spacing:${2 * S}px;color:#fff;background:#e5243b;padding:${6 * S}px ${14 * S}px;border-radius:${6 * S}px;box-shadow:0 0 ${24 * S}px rgba(229,36,59,.6)}
.live i{width:${10 * S}px;height:${10 * S}px;border-radius:50%;background:#fff}
.copy{position:absolute;${v.copyAt}}
.chip{white-space:nowrap;display:inline-flex;gap:${10 * S}px;align-items:center;font-size:${19 * S}px;letter-spacing:${2 * S}px;text-transform:uppercase;color:#36a3ff;background:rgba(6,24,40,.8);padding:${7 * S}px ${14 * S}px;border-radius:${8 * S}px;box-shadow:inset 0 0 0 1px rgba(54,163,255,.35)}
.chip b{color:#ffd66b;font-weight:400}
.t1{font:${v.t1}px/1 Anton;color:#fff;letter-spacing:${1.5 * S}px;margin-top:${14 * S}px;text-shadow:0 ${4 * S}px ${30 * S}px rgba(0,0,0,.7);white-space:nowrap}
.t2{font:${v.t2}px/.9 Anton;white-space:nowrap;letter-spacing:${2 * S}px;background:linear-gradient(180deg,#fff1c2 0%,#ffd66b 35%,#f5aa23 70%,#c97d0a 100%);-webkit-background-clip:text;background-clip:text;color:transparent;
  filter:drop-shadow(0 ${6 * S}px ${26 * S}px rgba(245,150,20,.5))}
.trk{display:flex;gap:${10 * S}px;margin-top:${16 * S}px;flex-wrap:nowrap}
.st{display:flex;align-items:center;gap:${9 * S}px;font-size:${19 * S}px;letter-spacing:${1.5 * S}px;padding:${8 * S}px ${14 * S}px;border-radius:${8 * S}px;white-space:nowrap}
.st.ok{color:#8fd0ff;background:rgba(4,18,40,.85);box-shadow:inset 0 0 0 ${2 * S}px rgba(54,163,255,.7)}
.st.pd{color:#ffd66b;background:rgba(40,26,4,.85);box-shadow:inset 0 0 0 ${2 * S}px rgba(245,170,35,.7)}
.st.pd i{width:${10 * S}px;height:${10 * S}px;border-radius:50%;background:#f5aa23;box-shadow:0 0 ${10 * S}px #f5aa23}
.pip{position:absolute;${v.pipAt}}
.pip .owl{filter:drop-shadow(0 ${10 * S}px ${24 * S}px rgba(0,0,0,.6)) drop-shadow(0 0 ${2 * S}px #36a3ff)}
.pip .wow{position:absolute;${v.wowAt};font:${v.wow}px/1 Anton;color:#ffd66b;transform:rotate(12deg);text-shadow:0 0 ${18 * S}px rgba(245,170,35,.8)}
.pip .ln{position:absolute;background:#ffd66b;height:${5 * S}px;border-radius:${3 * S}px}
.cards{position:absolute;${v.cardsAt};display:flex;align-items:flex-end;gap:${12 * S}px;padding:${10 * S}px;border-radius:${14 * S}px;background:rgba(6,12,26,.6);box-shadow:inset 0 0 0 1px rgba(54,163,255,.2)}
.card{width:${v.cw}px;height:${v.ch}px;border-radius:${8 * S}px;background:#111 center/cover;box-shadow:0 ${8 * S}px ${20 * S}px rgba(0,0,0,.5)}
.card.hi{box-shadow:0 0 0 ${3 * S}px #36a3ff,0 ${12 * S}px ${26 * S}px rgba(0,0,0,.6)}
.hud{position:absolute;${v.hudAt};--c:rgba(54,163,255,.9);--l:${40 * S}px;--w:${3 * S}px;
  background:linear-gradient(var(--c),var(--c)) left top/var(--l) var(--w) no-repeat,linear-gradient(var(--c),var(--c)) left top/var(--w) var(--l) no-repeat,
  linear-gradient(var(--c),var(--c)) right top/var(--l) var(--w) no-repeat,linear-gradient(var(--c),var(--c)) right top/var(--w) var(--l) no-repeat,
  linear-gradient(var(--c),var(--c)) left bottom/var(--l) var(--w) no-repeat,linear-gradient(var(--c),var(--c)) left bottom/var(--w) var(--l) no-repeat,
  linear-gradient(var(--c),var(--c)) right bottom/var(--l) var(--w) no-repeat,linear-gradient(var(--c),var(--c)) right bottom/var(--w) var(--l) no-repeat}
.hud b{position:absolute;right:${10 * S}px;top:${10 * S}px;background:rgba(2,4,11,.7);padding:${3 * S}px ${8 * S}px;border-radius:${4 * S}px;font:${16 * S}px Px;color:#36a3ff;letter-spacing:${2 * S}px;font-weight:400}
`;
  const cardHtml = v.cw ? cards.map((f, k) => `<div class="card${k === v.hi ? " hi" : ""}" style="background-image:url('${url(f)}')"></div>`).join("") : "";
  const owl = owlSvg(Math.round(v.pip));
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
<div class="amb"></div><div class="limb"></div>
<div class="pic"></div>
<div class="shade"></div><div class="scan"></div>
${v.hudAt ? `<div class="hud"><b>TARGET LOCK</b></div>` : ""}
<div class="nav"><div class="logo"><i></i>${esc(channel)}</div>${tall ? "" : `<div class="tab on">${esc(series)}</div>`}<div class="sp"></div><div class="live"><i></i>NEW</div></div>
<div class="copy">
  <div class="chip">${esc(tag)} <b>· ${esc(opt("topic", "BITCOIN"))}</b></div>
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
  shade: "linear-gradient(90deg,#02040a 0%,rgba(2,4,11,.88) 36%,rgba(2,4,11,0) 60%),linear-gradient(180deg,rgba(2,4,11,.6) 0%,transparent 16%,transparent 78%,rgba(2,4,11,.85) 100%)",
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
  shade: "linear-gradient(180deg,rgba(2,4,11,.7) 0%,transparent 12%,transparent 50%,rgba(2,4,11,.92) 64%,#02040a 100%)",
  limbTop: 1780, limbOp: 0.9,
  copyAt: "left:60px;top:1110px", t1: 100, t2: 200,
  pipAt: "right:56px;bottom:470px", pip: 210, wowAt: "right:-10px;top:-90px", wow: 100,
  hudAt: "left:220px;top:240px;width:640px;height:760px",
  cardsAt: "left:60px;bottom:60px", cw: 210, ch: 130, hi: 2,
};

const out = path.join(run, "thumbnails");
fs.mkdirSync(out, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cipherthumb-"));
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
