import * as fs from "fs";
import * as path from "path";
import { Brief } from "./brief.js";
import { Browser } from "./capture.js";
import { ResolvedImage } from "./images.js";
import { FFMPEG, sh } from "./util.js";

/**
 * Click-first thumbnails: one strong picture, 3–5 huge words, the host reacting, high contrast.
 * Three variants (A/B/C) for thumbnail testing; A is the default thumbnail.jpg.
 */

const OWL = [
  "...B........B...", "...BB......BB...", "...BBBBBBBBBB...", "..BBBBBBBBBBBB..", "..BWWWBBBBWWWB..", ".BWWWWWBBWWWWWB.",
  ".BWWPPWBBWWPPWB.", ".BWWPPWAAWWPPWB.", ".BBWWWBAABWWWBB.", ".BBBBBBBBBBBBBB.", ".BBLLLLLLLLLLBB.", ".BBLLLLLLLLLLBB.",
  "..BLLLLLLLLLLB..", "..BBLLLLLLLLBB..", "...BBBBBBBBBB...", "....AA....AA....",
];
const COL: Record<string, string> = { B: "#2f62e6", L: "#dbe5ff", W: "#ffd24d", P: "#1b1916", A: "#f2a93b" };

function owlSvg(size: number): string {
  const c = size / 16;
  const rects = OWL.flatMap((row, r) => row.split("").map((ch, k) => (ch === "." ? "" : `<rect x="${k * c}" y="${r * c}" width="${c * 0.92}" height="${c * 0.92}" rx="${c * 0.3}" fill="${COL[ch]}"/>`))).join("");
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${rects}</svg>`;
}

const esc = (s: string) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;");

function page(b: Brief, img: string | undefined, big: string, small: string, w: number, h: number, flip: boolean): string {
  const vertical = h > w;
  const accent = b.theme?.accent || "#2258e5";
  const owl = vertical ? 300 : 230;
  const bigSize = vertical ? (big.length > 8 ? 150 : 210) : big.length > 10 ? 120 : big.length > 6 ? 150 : 190;
  return `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="fonts.css"><style>
  html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:#0b0b10;font-family:"Display",sans-serif}
  .bg{position:absolute;inset:0;background:${img ? `url("${img}") center 25%/cover` : `radial-gradient(circle at 70% 40%, ${accent}, #0b0b10 70%)`};filter:saturate(1.25) contrast(1.1)}
  .shade{position:absolute;inset:0;background:${vertical ? "linear-gradient(180deg,rgba(0,0,0,.1) 30%,rgba(0,0,0,.88) 72%)" : `linear-gradient(${flip ? "270deg" : "90deg"},rgba(0,0,0,.92) 0%,rgba(0,0,0,.6) 45%,rgba(0,0,0,0) 75%)`}}
  .txt{position:absolute;${vertical ? "left:70px;right:70px;bottom:560px" : `${flip ? "right" : "left"}:60px;top:0;bottom:0;width:${Math.round(w * 0.56)}px;display:flex;flex-direction:column;justify-content:center`}}
  .big{font-weight:800;font-size:${bigSize}px;line-height:.92;letter-spacing:-4px;color:#fff;-webkit-text-stroke:3px #000;text-shadow:0 8px 0 ${accent},0 18px 40px rgba(0,0,0,.6);text-transform:uppercase;word-break:break-word}
  .small{display:inline-block;margin-top:26px;padding:12px 22px;background:${accent};color:#fff;font-weight:800;font-size:${vertical ? 56 : 44}px;letter-spacing:1px;border-radius:12px;transform:rotate(-2deg);align-self:flex-start;box-shadow:0 10px 30px rgba(0,0,0,.5)}
  .owl{position:absolute;${vertical ? "right:60px;bottom:170px" : `${flip ? "left" : "right"}:40px;bottom:30px`};filter:drop-shadow(0 12px 24px rgba(0,0,0,.6))}
  .bub{position:absolute;${vertical ? "right:40px;bottom:440px" : `${flip ? "left" : "right"}:${flip ? 210 : 30}px;bottom:${owl + 10}px`};width:96px;height:96px;border-radius:50% 50% 50% 14%;background:#fff;color:${accent};font-weight:800;font-size:70px;display:grid;place-items:center;box-shadow:0 10px 24px rgba(0,0,0,.4)}
  .brand{position:absolute;${vertical ? "left:70px;top:90px" : `${flip ? "right" : "left"}:40px;top:34px`};padding:10px 18px;border-radius:10px;background:rgba(0,0,0,.7);color:#fff;font-weight:700;font-size:${vertical ? 40 : 28}px;border:2px solid ${accent}}
  .ring{position:absolute;${vertical ? "left:300px;top:380px;width:480px;height:480px" : `${flip ? "left" : "right"}:300px;top:110px;width:330px;height:330px`};border:10px solid ${accent};border-radius:50%;box-shadow:0 0 0 6px #000,0 0 40px ${accent}}
  </style></head><body>
  <div class="bg"></div><div class="shade"></div>
  <div class="brand">${esc(b.channel)}</div>
  <div class="txt"><div class="big">${esc(big)}</div><div class="small">${esc(small)}</div></div>
  <div class="owl">${owlSvg(owl)}</div><div class="bub">!</div>
  <script>window.__ready=true;window.__seek=async()=>true;</script></body></html>`;
}

export async function makeThumbnails(b: Brief, dir: string, images: Record<string, ResolvedImage>, imagesRoot: string, vertical: boolean): Promise<string[]> {
  const w = vertical ? 1080 : 1280;
  const h = vertical ? 1920 : 720;
  const rel = (slot: string) => (images[slot] ? path.relative(dir, path.join(imagesRoot, images[slot].src)) : undefined);
  const firstOf = (...slots: string[]) => slots.map(rel).find(Boolean);
  const texts = b.thumbText && b.thumbText.length
    ? b.thumbText
    : [{ big: b.facts?.[1]?.big || b.vars?.name || b.topic, small: (b.vars?.name || b.topic).toUpperCase() }, { big: "WHAT HAPPENED", small: (b.vars?.name || b.topic).toUpperCase() }];
  const pics = [
    firstOf("story", "portrait", "topic", "person-0", "gallery-0"),
    firstOf("portrait", "person-0", "gallery-0", "topic", "story"),
    firstOf("topic", "gallery-1", "hq", "story"),
  ];
  const out: string[] = [];
  const br = new Browser();
  await br.start(w, h);
  try {
    for (let i = 0; i < Math.min(3, texts.length); i++) {
      const html = path.join(dir, `.thumb-${i}.html`);
      fs.writeFileSync(html, page(b, pics[i], texts[i].big, texts[i].small, w, h, i === 1));
      await br.open(html);
      const png = path.join(dir, `.thumb-${i}.png`);
      fs.writeFileSync(png, await br.shot(0, "png"));
      const name = i === 0 ? "thumbnail.jpg" : `thumbnail-${"abc"[i]}.jpg`;
      sh(FFMPEG, ["-y", "-v", "error", "-i", png, "-q:v", "2", path.join(dir, name)]);
      fs.unlinkSync(png);
      fs.unlinkSync(html);
      out.push(name);
    }
  } finally {
    await br.stop();
  }
  return out;
}
