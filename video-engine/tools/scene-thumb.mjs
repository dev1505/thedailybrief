#!/usr/bin/env node
/**
 * Thumbnails that show the film itself: a still from the scene, the film's own title and a few big words.
 *   bin/studio small node video-engine/tools/scene-thumb.mjs RUN --scene still.jpg --logo title.png --poster poster.jpg
 *        [--A "WHY SRK|*REMOVED THIS"] [--B "SCENE|*REMOVED"] [--S "WHY SRK|*REMOVED THIS"]   (a part that starts with * is yellow)
 * A: the still, full screen. B: the poster, the scene lifted out of a strip of film. S: 9:16, the still. Writes RUN/thumbnails/scene-{A,B,short}.jpg
 */
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const ENGINE = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), args = process.argv.slice(2), run = path.resolve(args[0] || "."), opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const b64 = (f, m) => `data:${m};base64,${fs.readFileSync(f).toString("base64")}`, scene = b64(opt("scene"), "image/jpeg"), logo = b64(opt("logo"), "image/png"), poster = b64(opt("poster"), "image/jpeg");
const words = (s, cls) => s.split("|").map((l) => `<div class="${cls}${l[0] === "*" ? " y" : ""}">${l.replace(/^\*/, "").replace(/&/g, "&amp;").replace(/</g, "&lt;")}</div>`).join("");
const css = `@font-face{font-family:A;font-weight:400 900;src:url(${b64(path.join(ENGINE, "template/fonts/archivonarrow.woff2"), "font/woff2")})}*{margin:0;box-sizing:border-box}body{overflow:hidden;background:#12070c;font-family:A}body>*{position:absolute}
.t{font-weight:900;color:#fff;white-space:nowrap;line-height:.95;text-shadow:0 5px 0 #12070c,0 0 26px #12070c,0 0 60px #12070c}.y{color:#ffd34d}.logo{filter:drop-shadow(0 0 3px #fff) drop-shadow(0 0 2px #fff) drop-shadow(0 6px 16px #000)}`;
const holes = (n) => `<div style="display:flex;justify-content:space-around;height:30px;align-items:center">${Array.from({ length: n }, () => `<i style="width:24px;height:16px;border-radius:4px;background:#ffd9c6"></i>`).join("")}</div>`;
const P = {
  A: [1280, 720, `<img src="${scene}" style="left:-34px;top:-52px;width:1350px;filter:contrast(1.1) saturate(1.12) brightness(1.1)"><div style="inset:0;background:linear-gradient(0deg,#12070c 3%,rgba(18,7,12,.86) 24%,transparent 46%)"></div>
<img class="logo" src="${logo}" style="left:46px;top:452px;height:104px"><div style="left:44px;bottom:26px;display:flex;gap:28px;font-size:132px">${words(opt("A", "WHY SRK|*REMOVED THIS"), "t")}</div>`],
  B: [1280, 720, `<img src="${poster}" style="left:545px;top:-40px;width:880px;filter:contrast(1.05) brightness(1.12);-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 26%)"><div style="inset:0;background:linear-gradient(0deg,rgba(18,7,12,.8),transparent 30%)"></div>
<div style="left:34px;top:28px;width:620px;background:#1d0d12;transform:rotate(-5deg);border-radius:6px;box-shadow:0 0 0 3px #ffb38f,0 18px 50px #000,0 0 70px rgba(255,120,70,.55)">${holes(12)}<div style="height:290px;margin:0 12px;overflow:hidden"><img src="${scene}" style="width:596px;margin-top:-22px;filter:contrast(1.1) brightness(1.12)"></div>${holes(12)}</div>
<div style="left:40px;bottom:18px;font-size:156px">${words(opt("B", "SCENE|*REMOVED"), "t")}</div><img class="logo" src="${logo}" style="right:44px;bottom:40px;width:480px">`],
  S: [1080, 1920, `<img src="${scene}" style="left:-742px;top:300px;height:1270px;filter:contrast(1.1) saturate(1.12) brightness(1.1)"><div style="inset:0;background:linear-gradient(180deg,#12070c 15%,transparent 27%,transparent 56%,rgba(18,7,12,.9) 70%,#12070c 81%)"></div>
<img class="logo" src="${logo}" style="left:190px;top:170px;width:700px"><div style="left:0;right:0;top:1235px;text-align:center;font-size:184px">${words(opt("S", "WHY SRK|*REMOVED THIS"), "t")}</div>`],
};
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "scth-")), out = path.join(run, "thumbnails"); fs.mkdirSync(out, { recursive: true });
for (const [n, [W, H, body]] of Object.entries(P)) {
  const f = path.join(tmp, n + ".html"), png = path.join(tmp, n + ".png"); fs.writeFileSync(f, `<!doctype html><meta charset="utf-8"><style>${css}</style>${body}`);
  spawnSync(process.env.CHROME || "google-chrome", ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${path.join(tmp, "prof")}`, `--window-size=${W},${H}`, "--virtual-time-budget=3000", `--screenshot=${png}`, `file://${f}`], { stdio: "ignore" });
  spawnSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-q:v", "2", path.join(out, `scene-${n === "S" ? "short" : n}.jpg`)]); console.log(n, fs.existsSync(png) ? "ok" : "FAILED");
}
fs.rmSync(tmp, { recursive: true, force: true });
