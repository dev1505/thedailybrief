#!/usr/bin/env node
/**
 * Thumbnails that tell the whole story in one look (the KING pattern): the subject big and cut out, a full headline, and a tape with what happened,
 * in front of the film's own world.
 *   bin/studio small node video-engine/tools/poster-thumb.mjs RUN spec.json
 * spec.json = [{ out, w, h, bg:{src,x,y,w,dim}, shade:"css background", pics:[{src,x,y,w,clip,glow,filter}], name:[x,y,size,color],
 * font: a file name in template/fonts without .woff2 (standard archivovar); css: free style text on any bg, pic or text
 *   text:[{x,y,size,lines:["…"],color,lh,stretch,shadow}], tape:[{x,y,w,size,rot,text,color,ink}], tags:[{x,y,size,text,color,ink}] }]
 * Paths are relative to RUN. Writes RUN/thumbnails/<out>.
 */
import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const ENGINE = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), run = path.resolve(process.argv[2]), S = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
const b64 = (f, m) => `data:${m};base64,${fs.readFileSync(f).toString("base64")}`, pic = (f) => b64(path.resolve(run, f), /png$/.test(f) ? "image/png" : "image/jpeg"), esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const kit = fs.readFileSync(path.join(ENGINE, "template/classic/core/kit.js"), "utf8"), OWL = [...kit.match(/owl: \[([\s\S]*?)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]), COLORS = new Function("return " + kit.match(/MASCOT_COLORS = (\{[\s\S]*?\});/)[1])();
const pip = (R) => { const z = (R * 1.44) / 16; return `<svg width="${2 * R + 8}" height="${2 * R + 8}"><circle cx="${R + 4}" cy="${R + 4}" r="${R + 3}" fill="#ff5a3c"/><circle cx="${R + 4}" cy="${R + 4}" r="${R}" fill="#fff1e8"/>${OWL.map((row, j) => [...row].map((k, i) => (k === "." ? "" : `<circle cx="${R + 4 + (i - 7.5) * z}" cy="${R + 4 + (j - 7.5) * z}" r="${z * 0.45}" fill="${COLORS[k][(i + j) % 2]}"/>`)).join("")).join("")}</svg>`; };
const out = path.join(run, "thumbnails"); fs.mkdirSync(out, { recursive: true });
for (const s of S) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "poth-")), at = (o) => `left:${o.x}px;top:${o.y}px;`, [nx, ny, ns, nc] = s.name;
  const html = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:A;font-weight:100 900;font-stretch:62% 125%;src:url(${b64(path.join(ENGINE, `template/fonts/${s.font || "archivovar"}.woff2`), "font/woff2")})}
*{margin:0;box-sizing:border-box}html,body{width:${s.w}px;height:${s.h}px;overflow:hidden;background:#0b0a10;font-family:A}body>*{position:absolute}.t{white-space:nowrap;font-weight:900;letter-spacing:-.015em;word-spacing:.12em}
.n{display:flex;align-items:center;gap:.4em;font-weight:800}.tape{display:flex;align-items:center;justify-content:center;font-weight:900;white-space:nowrap;letter-spacing:0;word-spacing:.16em;box-shadow:0 10px 30px rgba(0,0,0,.55)}.g{padding:.14em .4em;border-radius:.16em;font-weight:900;white-space:nowrap;word-spacing:.12em}</style>
${(Array.isArray(s.bg) ? s.bg : [s.bg]).map((b) => `<div style="inset:0;${b.clip ? `clip-path:${b.clip};` : ""}"><img src="${pic(b.src)}" style="position:absolute;${at(b)}width:${b.w}px;filter:${b.filter || "brightness(1.2) saturate(1.15)"};${b.css || ""}"></div>`).join("")}
<div style="inset:0;background:${s.shade || "none"}"></div>
${(s.pics || []).map((p) => `<div style="inset:0;${p.clip ? `clip-path:${p.clip};` : ""}"><img src="${pic(p.src)}" style="position:absolute;${at(p)}width:${p.w}px;filter:${p.filter || ""} ${p.glow ? `drop-shadow(0 0 3px ${p.glow}) drop-shadow(0 0 26px ${p.glow})` : ""};${p.css || ""}"></div>`).join("")}
${(s.lines || []).map((l) => `<div style="${at(l)}width:${l.w}px;height:${l.h}px;background:${l.color};transform:rotate(${l.rot || 0}deg)"></div>`).join("")}
${s.shade2 ? `<div style="inset:0;background:${s.shade2}"></div>` : ""}
${s.text.map((t) => `<div class="t" style="${at(t)}font-size:${t.size}px;line-height:${t.lh || 0.9};color:${t.color || "#fff"};font-stretch:${t.stretch || 88}%;text-shadow:${t.shadow || "0 4px 0 rgba(8,7,12,.75),0 0 34px rgba(8,7,12,.9)"};${t.css || ""}">${t.lines.map((l) => `<div>${esc(l)}</div>`).join("")}</div>`).join("")}
${(s.tape || []).map((t) => `<div class="tape" style="${at(t)}width:${t.w}px;height:${t.size * 1.38}px;font-size:${t.size}px;background:${t.color || "#ff4a2b"};color:${t.ink || "#fff"};transform:rotate(${t.rot || 0}deg);font-stretch:${t.stretch || 92}%">${esc(t.text)}</div>`).join("")}
${(s.tags || []).map((t) => `<div class="g" style="${at(t)}font-size:${t.size}px;background:${t.color};color:${t.ink}">${esc(t.text)}</div>`).join("")}
<div class="n" style="left:${nx}px;top:${ny}px;font-size:${ns}px;color:${nc || "#fff"}">${pip(ns * 0.8)}<span>The Daily Brief</span></div>`;
  const f = path.join(tmp, "a.html"), png = path.join(tmp, "a.png"), to = path.join(out, s.out); fs.writeFileSync(f, html);
  spawnSync(process.env.CHROME || "google-chrome", ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${path.join(tmp, "prof")}`, `--window-size=${s.w},${s.h}`, "--virtual-time-budget=3000", `--screenshot=${png}`, `file://${f}`], { stdio: "ignore" });
  spawnSync("ffmpeg", ["-v", "error", "-y", "-i", png, "-q:v", "2", to]); console.log(fs.existsSync(png) ? to : `FAILED ${s.out}`); fs.rmSync(tmp, { recursive: true, force: true });
}
