#!/usr/bin/env node
/**
 * Thumbnails for the "altitude" theme (true stories that sound fake): a designed UI, not a sticker collage.
 * A cockpit altimeter readout, the hook in two heavy lines, the hero's photo in an aircraft window, a rubber
 * stamp, the channel tag and Pip. Uses only the run's own pictures (images/<n>.*), so it is never AI-generated.
 *
 *   node tools/altitude-thumb.mjs RUN [--hero 0] [--sky 5] [--alt "33,330 FT"] [--hook "NO|PARACHUTE"] [--stamp "SHE LIVED"]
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

/** the altimeter tape down one edge, the pointer on the story's altitude */
function tape(h, x, ptrY) {
  let s = "";
  for (let k = -12; k <= 12; k++) {
    const y = ptrY + k * 28;
    if (y < 10 || y > h - 10) continue;
    const major = k % 2 === 0;
    s += `<line x1="${major ? 30 : 46}" x2="70" y1="${y}" y2="${y}" stroke="rgba(220,230,255,${major ? 0.7 : 0.35})" stroke-width="3"/>`;
    if (k % 4 === 0 && k) s += `<text x="24" y="${y + 7}" text-anchor="end" font-family="Px" font-size="20" fill="rgba(230,238,255,.7)">${33 - k / 2}</text>`;
  }
  return `<svg class="tape" style="left:${x}px" width="80" height="${h}" viewBox="0 0 80 ${h}">${s}<path d="M72 ${ptrY} l14 -12 v24 z" fill="#ff6a13"/></svg>`;
}

function page(W, H, v) {
  const tall = H > W;
  const css = `
@font-face{font-family:Anton;src:url(${ANTON})}
@font-face{font-family:Px;src:url(${PIXEL})}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${W}px;height:${H}px;overflow:hidden;background:#050913}
.sky{position:absolute;inset:0;background:url("${url(sky)}") center/cover;filter:saturate(1.1) contrast(1.05) blur(${v.blur || 2.5}px) brightness(.8);transform:scale(1.04)}
.shade{position:absolute;inset:0;background:${tall
    ? "linear-gradient(180deg,rgba(5,9,19,.25) 0%,rgba(5,9,19,.15) 40%,rgba(5,9,19,.85) 62%,#050913 80%)"
    : "linear-gradient(90deg,#050913 0%,rgba(5,9,19,.93) 38%,rgba(5,9,19,.55) 62%,rgba(5,9,19,.25) 100%)"}}
.dots{position:absolute;inset:0;background:radial-gradient(circle,rgba(220,230,255,.20) 0 1.6px,transparent 2.2px) 0 0/16px 16px;
  -webkit-mask-image:${tall ? "linear-gradient(180deg,transparent 50%,#000 75%)" : "linear-gradient(90deg,#000 0%,#000 40%,transparent 70%)"}}
.tape{position:absolute;top:0}
.win{position:absolute;border-radius:${v.winR}px;background:linear-gradient(160deg,#f1f4f9,#b4bccb);box-shadow:0 0 0 3px rgba(255,255,255,.35),0 30px 70px rgba(0,0,0,.6),inset 0 3px 8px rgba(255,255,255,.8);padding:${v.bez}px}
.win .ph{position:relative;width:100%;height:100%;border-radius:${v.winR - v.bez}px;overflow:hidden;background:#111 url("${url(hero)}") ${v.heroPos}/cover;box-shadow:inset 0 0 0 3px rgba(0,0,0,.35)}
.win .ph::after{content:"";position:absolute;inset:0;background:linear-gradient(125deg,rgba(255,255,255,.18) 0%,rgba(255,255,255,0) 30%);box-shadow:inset 0 12px 30px rgba(0,0,0,.35)}
.alt{position:absolute;display:flex;align-items:center;gap:${v.altGap}px;padding:${v.altPad};border-radius:12px;background:rgba(3,6,14,.88);box-shadow:0 0 0 3px #ff6a13,0 16px 40px rgba(0,0,0,.5)}
.alt small{font:400 ${v.altLab}px Px;color:#8e9abb;letter-spacing:2px}
.alt b{font:400 ${v.altNum}px/1 Px;color:#ffc24a;text-shadow:0 0 24px rgba(255,194,74,.55);letter-spacing:-1px;white-space:nowrap}
.alt i{width:0;height:0;border-left:${v.altArrow}px solid transparent;border-right:${v.altArrow}px solid transparent;border-top:${v.altArrow * 1.4}px solid #ff6a13}
.hook{position:absolute;font-family:Anton;color:#fff;line-height:.9;text-transform:uppercase;letter-spacing:1px;text-shadow:0 6px 30px rgba(0,0,0,.6)}
.hook div{white-space:nowrap}
.hook .o{color:#ff6a13}
.stamp{position:absolute;font:${v.stampSz}px/1 Anton;color:#ff6a13;letter-spacing:3px;text-transform:uppercase;padding:${v.stampPad};border:${v.stampB}px solid #ff6a13;border-radius:14px;
  transform:rotate(-8deg);background:rgba(5,9,19,.55);
  -webkit-mask-image:radial-gradient(circle at 30% 40%,#000 0 60%,rgba(0,0,0,.82) 100%)}
.brand{position:absolute;display:flex;align-items:center;gap:${v.brGap}px;padding:${v.brPad};border-radius:12px;background:rgba(3,6,14,.92);box-shadow:0 0 0 2px rgba(255,194,74,.45)}
.brand span{font:400 ${v.brSz}px Px;color:#ffc24a;letter-spacing:2px;text-transform:uppercase;white-space:nowrap}
.brand em{font:400 ${v.brSz * 0.62}px Px;color:#c9d1e8;font-style:normal;letter-spacing:1.5px;text-transform:uppercase;display:block;margin-top:4px}
.pip{position:absolute;filter:drop-shadow(0 10px 20px rgba(0,0,0,.55))}
.bang{position:absolute;display:flex;gap:${v.bangGap}px}
.bang i{display:block;width:${v.bangW}px;background:#ffc24a;box-shadow:0 0 14px rgba(255,194,74,.6)}
.trail{position:absolute;inset:0}
`;
  const bang = `<div class="bang" style="${v.bangAt}">${[0, 1].map(() => `<div><i style="height:${v.bangW * 3}px"></i><i style="height:${v.bangW}px;margin-top:${v.bangW * 0.6}px"></i></div>`).join("")}</div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
<div class="sky"></div><div class="shade"></div><div class="dots"></div>
${v.tape ? tape(H, v.tapeX, v.tapeY) : ""}
<svg class="trail" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><path d="${v.trail}" fill="none" stroke="rgba(255,194,74,.8)" stroke-width="4" stroke-dasharray="4 14" stroke-linecap="round"/></svg>
<div class="win" style="${v.winAt}"><div class="ph"></div></div>
<div class="alt" style="${v.altAt}"><small>ALT</small><b>${esc(alt)}</b><i></i></div>
<div class="hook" style="${v.hookAt}">${hook.map((l, k) => `<div class="${k === 0 ? "o" : ""}" style="font-size:${v.hookSz[k] || v.hookSz[v.hookSz.length - 1]}px">${esc(l)}</div>`).join("")}</div>
<div class="stamp" style="${v.stampAt}">${esc(stamp)}</div>
<div class="brand" style="${v.brAt}"><span>${esc(channel)}<em>${esc(series)}</em></span></div>
<div class="pip" style="${v.pipAt}">${owlSvg(v.pip)}</div>${bang}
</body></html>`;
}

const LONG_A = {
  tape: true, tapeX: 6, tapeY: 250,
  winAt: "left:742px;top:58px;width:470px;height:604px", winR: 150, bez: 26, heroPos: "50% 22%",
  altAt: "left:96px;top:60px", altPad: "14px 22px", altGap: 16, altLab: 22, altNum: 64, altArrow: 14,
  hookAt: "left:96px;top:184px", hookSz: [178, 112],
  stampAt: "left:600px;top:566px", stampSz: 62, stampPad: "6px 20px 2px", stampB: 7,
  brAt: "left:96px;bottom:34px", brPad: "10px 18px", brGap: 12, brSz: 26,
  pipAt: "left:440px;top:560px", pip: 120, bangAt: "left:562px;top:556px", bangGap: 8, bangW: 10,
  trail: "M690 40 C 640 160, 720 260, 735 330",
};
// B: the number is the hook (instrument digits huge), the window on the left
const LONG_B = {
  ...LONG_A, tape: false,
  winAt: "left:56px;top:58px;width:440px;height:604px", winR: 140,
  altAt: "left:548px;top:64px", altNum: 50,
  hookAt: "left:548px;top:170px", hookSz: [190, 112],
  stampAt: "left:230px;top:570px",
  brAt: "right:40px;bottom:34px",
  pipAt: "left:560px;top:520px", pip: 132, bangAt: "left:690px;top:520px",
  trail: "M1240 20 C 1150 140, 1210 260, 1120 330",
};
const SHORT = {
  tape: true, tapeX: 6, tapeY: 560,
  winAt: "left:170px;top:190px;width:740px;height:900px", winR: 230, bez: 38, heroPos: "50% 22%",
  altAt: "left:170px;top:1150px", altPad: "18px 28px", altGap: 20, altLab: 30, altNum: 92, altArrow: 20,
  hookAt: "left:96px;top:1300px", hookSz: [260, 196],
  stampAt: "left:620px;top:1000px", stampSz: 84, stampPad: "8px 26px 2px", stampB: 9,
  brAt: "left:96px;top:70px", brPad: "14px 22px", brGap: 14, brSz: 34,
  pipAt: "left:720px;top:1300px", pip: 180, bangAt: "left:910px;top:1296px", blur: 6, bangGap: 12, bangW: 14,
  trail: "M960 0 C 900 80, 980 140, 900 200",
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
