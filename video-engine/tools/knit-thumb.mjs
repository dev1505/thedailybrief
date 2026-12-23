#!/usr/bin/env node
/**
 * Thumbnails for the "knit" theme: a real photo melting, stitch by stitch, into red wool, with big plain words.
 *
 *   node tools/knit-thumb.mjs RUN --A photo.jpg --B photo.jpg --S photo.jpg [--titleA "HE JUST|WANTED HIS|DOG BACK"] [--whyA "…"] [--titleB …] [--whyB …]
 *        [--boxA "x,y,w"] (where the photo's top-left corner goes, and its width, in thumbnail pixels)
 *
 * Writes RUN/thumbnails/knit-{A,B}.jpg (1280x720) and knit-short.jpg (1080x1920). Lines are split by |; the last one is gold.
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const ENGINE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2), run = path.resolve(args[0] || ".");
const opt = (k, d) => { const i = args.indexOf("--" + k); return i >= 0 ? args[i + 1] : d; };
const b64 = (f, m) => `data:${m};base64,${fs.readFileSync(f).toString("base64")}`;
const GAB = b64(path.join(ENGINE, "template/fonts/gabarito.woff2"), "font/woff2");
const kit = fs.readFileSync(path.join(ENGINE, "template/classic/core/kit.js"), "utf8");
const OWL = [...kit.match(/owl: \[([\s\S]*?)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const COLORS = new Function("return " + kit.match(/MASCOT_COLORS = (\{[\s\S]*?\});/)[1])();
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const V = [
  { n: "A", W: 1280, H: 720, img: opt("A"), box: opt("boxA", "322,0,1212"), t: opt("titleA", "HE JUST|WANTED|HIS DOG|BACK"), y: opt("whyA", "A stranger drove 50 miles…"), ts: 128, ws: 40, x: 44, top: 94, pip: [1204, 640, 54], cell: 13 },
  { n: "B", W: 1280, H: 720, img: opt("B"), box: opt("boxB", "330,-6,1210"), t: opt("titleB", "5 DAYS|MISSING"), y: opt("whyB", "Locked in a van|nobody could find…"), ts: 158, ws: 52, x: 44, top: 104, pip: [1204, 640, 54], cell: 13 },
  { n: "short", W: 1080, H: 1920, img: opt("S", opt("A")), box: opt("boxS", "-330,830,1620"), t: opt("titleS", "HE JUST|WANTED HIS|DOG BACK"), y: opt("whyS", "Then a stranger drove 50 miles…"), ts: 162, ws: 66, x: 64, top: 236, pip: [806, 1806, 96], cell: 18, down: true },
];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "knitthumb-")), out = path.join(run, "thumbnails");
fs.mkdirSync(out, { recursive: true });
for (const v of V) {
  const L = v.t.split("|"), k = v.down ? 1.55 : 1, [px, py, R] = v.pip, z = (R * 1.44) / 16;
  const owl = OWL.map((row, j) => [...row].map((c, i) => (c === "." ? "" : `<circle cx="${px + (i - 7.5) * z}" cy="${py + (j - 7.5) * z}" r="${z * 0.45}" fill="${COLORS[c][(i + j) % 2]}"/>`)).join("")).join("");
  const html = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Gab;font-weight:400 900;src:url(${GAB})}*{margin:0;box-sizing:border-box}html,body{width:${v.W}px;height:${v.H}px;overflow:hidden;background:#a8232c}canvas,svg.o{position:absolute;left:0;top:0}
.l{position:absolute;left:${v.x}px;top:${v.down ? 110 : 26}px;padding:${11 * k}px ${22 * k}px ${12 * k}px;font:800 ${27 * k}px/1 Gab;color:#38151a;background:linear-gradient(100deg,#fffdf6,#f6ecd8 45%,#fffdf6 62%,#f3e7cf);border-radius:7px;box-shadow:0 4px 12px rgba(40,5,10,.5)}.l::after{content:"";position:absolute;inset:4px;border:2px dashed #c22f34;border-radius:4px}
.c{position:absolute;left:${v.x}px;top:${v.top}px}.t{font:900 ${v.ts}px/1.0 Gab;letter-spacing:-1.5px;color:#fffaf0;white-space:nowrap;text-shadow:0 4px 0 rgba(70,6,14,.75),0 0 26px rgba(90,8,18,.95),0 0 8px rgba(90,8,18,.8)}.t:last-of-type{color:#ffcf5c}
.w{margin-top:${20 * k}px;font:800 ${v.ws}px/1.12 Gab;color:#fffaf0;white-space:nowrap;text-shadow:0 2px 0 rgba(70,6,14,.8),0 0 16px rgba(90,8,18,1)}</style>
<canvas id="c" width="${v.W}" height="${v.H}"></canvas><div class="l">The Daily Brief</div><div class="c">${L.map((t) => `<div class="t">${esc(t)}</div>`).join("")}<p class="w">${v.y.split("|").map(esc).join("<br>")}</p></div>
<svg class="o" width="${v.W}" height="${v.H}"><circle cx="${px}" cy="${py}" r="${R * 1.09}" fill="#fff6e4"/><circle cx="${px}" cy="${py}" r="${R}" fill="#20222b"/>${owl}</svg>
<script>const im=new Image();im.onload=()=>{const W=${v.W},H=${v.H},C=${v.cell},S=C-2,SL=C*.42,DOWN=${!!v.down},[bx,by,bw]=[${v.box}],bh=bw*im.height/im.width;const g=c.getContext("2d");
g.filter="contrast(1.06) saturate(1.12) brightness(1.05)";g.drawImage(im,bx,by,bw,bh);g.filter="none";
const q=document.createElement("canvas"),n=Math.ceil(W/C),m=Math.ceil(H/S)+2;q.width=n;q.height=m;const s=q.getContext("2d");s.fillStyle="#a8232c";s.fillRect(0,0,n,m);s.drawImage(im,bx/C,by/S,bw/C,bh/S);const d=s.getImageData(0,0,n,m).data;
const N=(a,b)=>{const x=Math.sin(a*127.1+b*311.7)*43758.5;return x-Math.floor(x)},cl=x=>Math.max(0,Math.min(1,x)),sm=x=>x*x*(3-2*x);
const D=g.getImageData(0,0,W,H),p=D.data;for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i+=4){const k=Math.floor(x/C),dx=Math.abs(x-k*C+.5-C/2)/(C/2),yy=y+dx*SL,r=Math.floor(yy/S),e=(r*n+k)*4;
const u=DOWN?cl(1-(r*S-by)/300):cl(1-(k*C-bx)/330),a=u<=0?0:u>.62?1:sm(cl(u/.6+(N(k+3,r)-.6)*.9));if(!a)continue;const w=sm(cl((u-.42)/.5+(N(k,r)-.5)*.35)),t=1+(.6+.34*Math.pow(Math.sin(Math.PI*cl(dx*.96+.02)),.6)+.17*Math.pow(Math.sin(Math.PI*cl((yy-r*S)/S)),.55)-.97+(N(k,r+9)-.5)*.07)*.85,R0=[168,35,44];
for(let j=0;j<3;j++){const v=(d[e+j]*(1-w)+R0[j]*w)*t;p[i+j]=p[i+j]*(1-a)+v*a}p[i+3]=255}g.putImageData(D,0,0);document.title="ok"};im.src="${b64(path.resolve(v.img), "image/jpeg")}"</script>`;
  const f = path.join(tmp, v.n + ".html"), png = path.join(tmp, v.n + ".png");
  fs.writeFileSync(f, html);
  spawnSync(process.env.CHROME || "google-chrome", ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${path.join(tmp, "prof")}`, `--window-size=${v.W},${v.H}`, "--virtual-time-budget=4000", `--screenshot=${png}`, `file://${f}`], { stdio: "ignore", timeout: 60000 });
  spawnSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-q:v", "2", path.join(out, v.n === "short" ? "knit-short.jpg" : `knit-${v.n}.jpg`)]);
  console.log(v.n, fs.existsSync(png) ? "ok" : "FAILED");
}
fs.rmSync(tmp, { recursive: true, force: true });
