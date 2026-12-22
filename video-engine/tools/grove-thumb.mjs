#!/usr/bin/env node
/**
 * Thumbnails for the "grove" theme: one real photo whose edge dissolves into dots, a huge plain-English title that leaves a
 * question open, and one line that gives the reason to watch. Pip is small and holds a flower. Uses only RUN/images.
 *
 *   node tools/grove-thumb.mjs RUN [--hero 26] [--heroB 0] [--title "HE JUST|WANTED|A HUG"] [--why "Almost 10,000 people|came to say goodbye"]
 *        [--titleB "THEY LEFT|THIS WITH|HIM"] [--whyB "The true story of Punch"] [--arrow "x,y"] [--prefix grove]
 *
 * Writes RUN/thumbnails/<prefix>-{A,B}.jpg (1280x720) and <prefix>-short.jpg (1080x1920). The last title line is orange.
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
const pic = (n) => [".jpg", ".jpeg", ".png", ".webp"].map((e) => path.join(run, "images", n + e)).find((f) => fs.existsSync(f));
const font = (f) => `data:font/woff2;base64,${fs.readFileSync(path.join(ENGINE, "template/fonts", f)).toString("base64")}`;
const BRI = font("bricolage.woff2");
const ANTON = `data:font/ttf;base64,${fs.readFileSync(path.join(ENGINE, "assets/fonts/Anton-Regular.ttf")).toString("base64")}`;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const prefix = opt("prefix", "grove");
const kit = fs.readFileSync(path.join(ENGINE, "template/classic/core/kit.js"), "utf8");
const OWL = [...kit.match(/owl: \[([\s\S]*?)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const lines = (s) => s.split("|");
const A = { title: lines(opt("title", "HE JUST|WANTED|A HUG")), why: lines(opt("why", "Almost 10,000 people|came to say goodbye")) };
const Bt = { title: lines(opt("titleB", "THEY LEFT|THIS WITH|HIM")), why: lines(opt("whyB", "The true story of Punch")) };
const [ax, ay] = opt("arrow", "0,0").split(",").map(Number);
const V = [
  { name: "A", W: 1280, H: 720, ...A, hero: opt("hero", "26"), box: [430, 0, 850, 720], fade: "left", fw: 330, pos: opt("posA", "50% 40%"), tx: [44, 88], ts: 148, wx: [48, 0], ws: 42, pip: [1130, 700, 3.7], logo: [44, 30, 1] },
  { name: "B", W: 1280, H: 720, ...Bt, hero: opt("heroB", "0"), box: [400, 0, 880, 720], fade: "left", fw: 330, pos: opt("posB", "60% 40%"), tx: [44, 96], ts: 148, wx: [48, 0], ws: 40, pip: [0, 0, 0], logo: [44, 30, 1], arrow: ax ? [ax, ay] : null },
  { name: "short", W: 1080, H: 1920, ...A, hero: opt("hero", "26"), box: [0, 0, 1080, 1180], fade: "bottom", fw: 290, pos: opt("posS", "62% 45%"), tx: [64, 1050], ts: 200, wx: [70, 0], ws: 60, pip: [900, 1400, 6.8], logo: [64, 120, 1.5] },
];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "grovethumb-"));
const out = path.join(run, "thumbnails");
fs.mkdirSync(out, { recursive: true });
const todo = V.map((v) => {
  const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Bri;font-weight:200 800;src:url(${BRI})}@font-face{font-family:Anton;src:url(${ANTON})}
*{margin:0;box-sizing:border-box}html,body{width:${v.W}px;height:${v.H}px;overflow:hidden;background:#211f1b}
canvas{position:absolute;left:0;top:0}
.logo{position:absolute;left:${v.logo[0]}px;top:${v.logo[1]}px;display:flex;align-items:center;gap:12px;font:800 ${27 * v.logo[2]}px Bri;color:#fff;background:rgba(33,31,27,.82);padding:7px 18px 9px 14px;border-radius:40px}
.logo i{width:${15 * v.logo[2]}px;height:${15 * v.logo[2]}px;border-radius:50%;background:#ff7a35}
.copy{position:absolute;left:${v.tx[0]}px;top:${v.tx[1]}px}
.t{font:${v.ts}px/1.1 Anton;color:#fff;white-space:nowrap;text-shadow:0 4px 26px rgba(20,18,15,.75)}
.t.o{color:#ff8238}
.w{margin-top:${v.ws * 0.45}px;font:800 ${v.ws}px/1.2 Bri;color:#ffe9c9;white-space:nowrap;text-shadow:0 2px 14px rgba(20,18,15,.9)}
</style><canvas id="c" width="${v.W}" height="${v.H}"></canvas>
<div class="logo"><i></i>${esc(opt("channel", "The Daily Brief"))}</div>
<div class="copy">${v.title.map((t, i) => `<div class="t${i === v.title.length - 1 ? " o" : ""}">${esc(t)}</div>`).join("")}<div class="w">${v.why.map(esc).join("<br>")}</div></div>
<script>
const v=${JSON.stringify({ box: v.box, fade: v.fade, fw: v.fw, pos: v.pos, pip: v.pip, arrow: v.arrow || null })},OWL=${JSON.stringify(OWL)};
const im=new Image();im.onload=()=>{const c=document.getElementById("c"),g=c.getContext("2d");const [X,Y,W,H]=v.box;
const s=Math.max(W/im.width,H/im.height),sw=W/s,sh=H/s,[px,py]=v.pos.split(" ").map(q=>parseFloat(q)/100),sx=(im.width-sw)*px,sy=(im.height-sh)*py;
const L=document.createElement("canvas");L.width=W;L.height=H;const l=L.getContext("2d");l.filter="saturate(1.12) contrast(1.06) brightness(1.04)";l.drawImage(im,sx,sy,sw,sh,0,0,W,H);l.filter="none";
const G=v.fade==="left"?l.createLinearGradient(0,0,v.fw,0):l.createLinearGradient(0,H,0,H-v.fw);for(let k=0;k<=10;k++){const q=k/10,e=Math.max(0,(q-.3)/.7);G.addColorStop(q,"rgba(0,0,0,"+(e*e*(3-2*e))+")")}
const P=${v.W > 1100 ? 13 : 18},cw=Math.ceil(W/P),ch=Math.ceil(H/P),S=document.createElement("canvas");S.width=cw;S.height=ch;const q=S.getContext("2d");q.imageSmoothingQuality="high";q.drawImage(L,0,0,cw,ch);const d=q.getImageData(0,0,cw,ch).data;
l.globalCompositeOperation="destination-in";l.fillStyle=G;l.fillRect(0,0,W,H);g.drawImage(L,X,Y);
for(let j=0;j<ch;j++)for(let i=0;i<cw;i++){const x=(i+.5)*P,y=(j+.5)*P,m=(v.fade==="left"?x:H-y)/v.fw;if(m>1)continue;const n=Math.abs(Math.sin(i*127.1+j*311.7)*43758.5)%1;const r=P*.5*Math.max(0,Math.min(1,m*1.9-n*.45))*Math.max(0,Math.min(1,(1-m)/.4));if(r<.7)continue;const e=(j*cw+i)*4;g.fillStyle="rgb("+d[e]+","+d[e+1]+","+d[e+2]+")";g.beginPath();g.arc(X+x,Y+y,r,0,7);g.fill()}
const [qx,qy,D]=v.pip;if(D){const C={B:["#6aa3f5","#5a8fe6","#86b6fa"],L:["#dfeaf9","#c9dcf5","#eef4fc"],W:["#ffd24d","#ffdf7a","#ffe9a3"],A:["#ff9a4d","#ffb27d","#ff7a35"]};
const dot=(x,y,r,f)=>{g.fillStyle=f;g.beginPath();g.arc(x,y,r,0,7);g.fill()};
g.fillStyle="rgba(33,31,27,.72)";g.beginPath();g.arc(qx,qy-10.6*D*1.0,D*15.5,0,7);g.fill();
OWL.forEach((row,j)=>[...row].forEach((h,i)=>{if(h===".")return;let k=h==="P"?"W":h;if(k==="W"&&j<5)k="B";for(let e=0;e<4;e++){const u=(i+(e%2)*.5+.25-8)*D*1.36,w=(j+(e>1?.5:0)+.25-16)*D*1.36;const pal=j===9&&k==="B"?C.A:C[k];dot(qx+u,qy+w,D*.35,pal[(i*3+j+e)%3])}}));
for(const ex of [4.5,11.5]){const u=(ex-8)*D*1.36,w=(7-16)*D*1.36;dot(qx+u,qy+w,D*1.25,"#1c1713");dot(qx+u+D*.4,qy+w-D*.4,D*.4,"#fff")}
const fx=qx-D*11.5,fy=qy-D*11;for(let j=0;j<9;j++)dot(fx,fy+j*D*.95,D*.36,"#7fb069");for(let a=0;a<6;a++)dot(fx+Math.cos(a*1.047)*D*1.7,fy-D+Math.sin(a*1.047)*D*1.7,D*.85,"#f49ab4");dot(fx,fy-D,D*.8,"#ffd27a")}
if(v.arrow){const [x,y]=v.arrow;g.lineCap="round";g.lineJoin="round";for(const [c2,w2] of [["rgba(33,31,27,.75)",24],["#fff",13]]){g.strokeStyle=c2;g.lineWidth=w2;g.beginPath();g.moveTo(x-250,y+36);g.quadraticCurveTo(x-120,y+70,x-14,y+8);g.moveTo(x-52,y-14);g.lineTo(x-8,y+4);g.lineTo(x-26,y+52);g.stroke()}}
};im.src=${JSON.stringify(pathToFileURL(pic(v.hero)).href)};
</script>`;
  const f = path.join(tmp, v.name + ".html");
  fs.writeFileSync(f, html);
  return { v, f };
});
for (const { v, f } of todo) {
  const png = path.join(tmp, v.name + ".png");
  spawnSync(process.env.CHROME || "google-chrome", ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", `--user-data-dir=${path.join(tmp, "prof")}`, `--window-size=${v.W},${v.H}`, "--virtual-time-budget=3000", `--screenshot=${png}`, pathToFileURL(f).href], { encoding: "utf-8" });
  if (!fs.existsSync(png)) { console.error(v.name, "failed"); continue; }
  const jpg = path.join(out, `${prefix}-${v.name}.jpg`);
  spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", png, "-q:v", "2", jpg]);
  console.log("wrote", jpg);
}
fs.rmSync(tmp, { recursive: true, force: true });
