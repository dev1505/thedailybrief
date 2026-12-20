import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { spawnSync } from "child_process";
import { Brief } from "./brief.js";
import { Browser } from "./capture.js";
import { ResolvedImage } from "./images.js";
import { FACE_MODEL, loadPicks, Pick, PickResult, VISION_PY, vision } from "./imagepick.js";
import { loadScript } from "./script.js";
import { loadGates } from "./sourcenames.js";
import { FFMPEG, PYTHON_DIR, log, sh } from "./util.js";

/**
 * Thumbnails (news plan §11): three fixed concepts built from the video's own pictures with the HTML renderer,
 * 1280×720 JPEG < 2 MB, in the street theme's palette and fonts.
 *   A  poster + face   official poster/graphic whole (tilted −4°, white border, top ≥ 40 px) + hero cut-out + 2–4 words
 *   B  number + face   hero cut-out + a big number on a solid sign + a 1–2 word label (+ poster mini-card for movies)
 *   C  versus          two faces / posters whole, side by side, a VS badge, a short strip below
 * Cut-outs: rembg u2netp on CPU; a poor cut-out (face not opaque, foreground share off) falls back to the photo in a
 * rounded frame. Every §11.3 item is measured on the finished JPEG (faces by YuNet, contrast like design-check) and
 * written to ~/.cache/dailybrief/<run>/thumbs/check.json; never declared.
 * Vertical editions keep a simple 1080×1920 cover (YouTube picks a Short's frame itself).
 */

/* ---------------- Pip (the pixel owl: same grid and colours as kit.js SHAPES.owl / MASCOT_COLORS) ---------------- */
const OWL = [
  "...B........B...", "...BB......BB...", "...BBBBBBBBBB...", "..BBBBBBBBBBBB..", "..BWWWBBBBWWWB..", ".BWWWWWBBWWWWWB.",
  ".BWWPPWBBWWPPWB.", ".BWWPPWAAWWPPWB.", ".BBWWWBAABWWWBB.", ".BBBBBBBBBBBBBB.", ".BBLLLLLLLLLLBB.", ".BBLLLLLLLLLLBB.",
  "..BLLLLLLLLLLB..", "..BBLLLLLLLLBB..", "...BBBBBBBBBB...", "....AA....AA....",
];
const COL: Record<string, [string, string]> = { B: ["#2f62e6", "#4a78ee"], L: ["#dbe5ff", "#c3d3fc"], W: ["#ffd24d", "#ffdf7a"], P: ["#1b1916", "#1b1916"], A: ["#f2a93b", "#e8962a"] };
export function owlSvg(size: number): string {
  const c = size / 16;
  const dots = OWL.flatMap((row, r) => row.split("").map((ch, k) => (ch === "." ? "" : `<circle cx="${(k + 0.5) * c}" cy="${(r + 0.5) * c}" r="${c * 0.43}" fill="${COL[ch][(r + k) % 2]}"/>`))).join("");
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${dots}</svg>`;
}

const esc = (s: string) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const words = (s: string) => String(s || "").replace(/\*\*/g, "").trim().split(/\s+/).filter(Boolean);
const surname = (n: string) => words(n).slice(-1)[0] || n;

/** the picture slot of each legacy (vertical) thumbnail: the first of these slots that has a picture */
export const THUMB_SLOTS = [
  ["story", "portrait", "topic", "person-0", "gallery-0"],
  ["portrait", "person-0", "gallery-0", "topic", "story"],
  ["topic", "gallery-1", "hq", "story"],
];
export function thumbSlots(images: Record<string, { src: string } | undefined>): Array<string | undefined> {
  return THUMB_SLOTS.map((list) => list.find((s) => images[s]));
}

/* ---------------- what each concept shows ---------------- */

export interface Concept {
  id: "A" | "B" | "C";
  name: string;
  text: string[]; // lines (≤ 4 words in all, VS badge included)
  big?: string; // B: the number
  poster?: string; // absolute file, shown whole
  posterAspect?: number;
  cut?: string; // hero picture for the cut-out
  faces?: string[]; // C: two pictures, whole
  pictures: string[]; // every picture file the thumbnail shows (must appear in the video)
}

/** the hero's best picture for a cut-out: hero slots, owner pictures first, single sharp face before group shots */
function heroPicture(pk: PickResult, exclude: Set<string>): Pick | undefined {
  const c = pk.picks.filter((p) => p.file && p.person === pk.hero && !["poster", "promo"].includes(p.role) && !exclude.has(p.file));
  const rank = (p: Pick) => (p.tier === "owner-supplied" ? 0 : 2) + (p.verdict === "PASS" ? 0 : 1) + (p.score?.head_whole ? 0 : 3) + ((p.score?.lapvar ?? 0) < 50 ? 4 : 0);
  return c.sort((a, b) => rank(a) - rank(b))[0];
}

/** concepts from the run's picks (pick-images) and the script's thumb lines */
export function planConcepts(pk: PickResult, meta: Record<string, string>, thumbText: Array<{ big: string; small: string }>, isMovie: boolean): Concept[] {
  const g = loadGates().thumbnails;
  // the poster/graphic: the hero's, with the biggest detected face (a graphic where the face is hidden reads worse)
  const faceH = (p: Pick) => (p.score?.face_h ?? 0) || Math.max(0, ...((p.score?.faces || []) as number[][]).map((f) => f[3] - f[1]));
  const posters = pk.picks.filter((p) => p.file && (p.role === "poster" || p.role === "promo"));
  const mine = posters.filter((p) => !pk.hero || !p.person || p.person === pk.hero);
  const poster = (mine.length ? mine : posters).sort((a, b) => faceH(b) - faceH(a))[0];
  const hero = heroPicture(pk, new Set());
  const fit = (ws: string[], n = g.max_words) => ws.slice(0, n);
  const t0 = thumbText[0] || { big: "", small: "" };
  const own = (k: string) => (meta[k] ? String(meta[k]).split("|").map((x) => x.trim()) : null);
  // A: the script's thumb text when it is ≤ 4 words (small line first: it is the headline), else number + surname
  const aOwn = own("thumb_a");
  const aText = aOwn ? aOwn : words(t0.small).length && words(t0.small).length <= g.max_words ? [t0.small] : [fit([...words(t0.big), surname(pk.hero || "")]).join(" ")];
  // B: the number + a 1–2 word label ("*" after a cricket score means not out)
  const bOwn = own("thumb_b");
  const big = bOwn?.[0] || words(t0.big)[0] || "";
  const label = bOwn?.[1] || (words(t0.small).length && words(t0.small).length <= 2 ? t0.small : /\*$/.test(big) ? "NOT OUT" : surname(pk.hero || ""));
  // C: the hero against the next person the script asks about (question first, then pageviews) with a usable picture
  const q = String(meta.question || meta.central_question || "");
  const others = pk.ranked.map((r) => r.name).filter((n) => n !== pk.hero);
  others.sort((a, b) => (q.includes(surname(b)) ? 1 : 0) - (q.includes(surname(a)) ? 1 : 0));
  const rival = others
    .map((n) => pk.picks.find((p) => p.file && p.person === n && p.verdict !== "FAIL" && p.score?.head_whole && (p.score?.face_h ?? 0) > 0))
    .find(Boolean);
  const heroFace = poster && poster.person === pk.hero ? poster : hero;
  const out: Concept[] = [];
  if (poster || hero)
  {
    // a poster/graphic of the hero already carries the face: the cut-out is left out so the words get the room
    const cutA = poster && poster.person === pk.hero ? undefined : hero?.file || undefined;
    out.push({ id: "A", name: "poster + face", text: aText, poster: poster?.file || undefined, posterAspect: poster?.w && poster?.h ? poster.w / poster.h : undefined, cut: cutA, pictures: [poster?.file, cutA].filter(Boolean) as string[] });
  }
  if (hero)
    out.push({ id: "B", name: "big number + face", text: [label], big, cut: hero.file!, poster: isMovie ? poster?.file || undefined : undefined, posterAspect: poster?.w && poster?.h ? poster.w / poster.h : undefined, pictures: [hero.file!, ...(isMovie && poster?.file ? [poster.file] : [])] });
  if (heroFace && rival)
    out.push({ id: "C", name: "versus", text: [`${surname(pk.hero || "")} or ${surname(rival.person!)}?`], faces: [heroFace.file!, rival.file!], pictures: [heroFace.file!, rival.file!] });
  else if (others.length) {
    // no second person's own picture on screen: a duo photo (two big faces) of the hero with the next person, whole
    const duo = pk.picks.filter((p) => p.file && p.person === pk.hero && !["poster", "promo"].includes(p.role) && ((p.score?.faces || []) as number[][]).filter((f) => f[3] - f[1] >= 0.08).length >= 2)[0];
    if (duo) out.push({ id: "C", name: "versus (duo photo)", text: [`${surname(pk.hero || "")} or ${surname(others[0])}?`], faces: [duo.file!], pictures: [duo.file!] });
  }
  return out;
}

/* ---------------- the page ---------------- */

interface CutInfo {
  ok: boolean;
  out: string;
  w: number;
  h: number;
  faces: number[][];
  reason: string;
}

function lum(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0;
  const c = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
/** sign colours: the theme's accent board with whichever of ink / paper / black / white reads best on it */
export function signColours(pal: { accent: string; accent2: string; ink: string; paper: string }): { board: string; text: string; ratio: number } {
  const boards = [pal.accent, pal.accent2, pal.paper];
  let best = { board: pal.paper, text: "#111111", ratio: 0 };
  for (const board of boards) for (const text of [pal.ink, pal.paper, "#111111", "#ffffff"]) {
    const r = contrast(board, text);
    if (r > best.ratio + 0.5 || (best.ratio < 7 && r > best.ratio)) best = { board, text, ratio: r };
    if (best.ratio >= 7 && board === pal.accent) return best;
  }
  return best;
}

function pageHtml(c: Concept, o: { pal: any; head: string; body: string; cut?: CutInfo | null; channel: string; fontsCss: string }): string {
  const W = 1280, H = 720;
  const g = loadGates().thumbnails;
  const s = signColours(o.pal);
  const url = (f: string) => "file://" + encodeURI(f);
  const parts: string[] = [];
  const headroom = Math.round(H * g.headroom_share);
  // cut-out (or rounded frame) placed so the topmost head has the headroom and the region's width is used
  const person = (f: string, x0: number, x1: number, yTop: number, side: "l" | "r") => {
    const cut = o.cut;
    if (cut?.ok) {
      const headTopN = Math.min(...cut.faces.map((b) => b[1] - 0.35 * (b[3] - b[1])), 1);
      const sc = Math.min((x1 - x0) / cut.w, (H - yTop) / ((1 - Math.max(0, headTopN)) * cut.h));
      const dw = cut.w * sc, dh = cut.h * sc;
      let top = yTop - Math.max(0, headTopN) * dh;
      if (top + dh < H) top = H - dh; // the body runs off the bottom edge, never floats
      const left = side === "r" ? x1 - dw : x0;
      return `<img class="pic cut" data-pic="${esc(f)}" src="${url(cut.out)}" style="left:${left.toFixed(0)}px;top:${top.toFixed(0)}px;width:${dw.toFixed(0)}px;height:${dh.toFixed(0)}px">`;
    }
    // fallback: the photo whole in a rounded frame
    return `<div class="frame" style="left:${x0}px;top:${yTop}px;width:${x1 - x0}px;height:${H - yTop - 40}px"><img class="pic" data-pic="${esc(f)}" src="${url(f)}"></div>`;
  };
  const poster = (f: string, aspect: number, x: number, y: number, maxW: number, maxH: number, tilt: number, cls = "poster") => {
    let h = maxH, w = h * aspect;
    if (w > maxW) (w = maxW), (h = w / aspect);
    return `<div class="${cls}" data-aspect="${aspect.toFixed(4)}" style="left:${x}px;top:${y}px;width:${w.toFixed(0)}px;height:${h.toFixed(0)}px;transform:rotate(${tilt}deg)"><img class="pic" data-pic="${esc(f)}" src="${url(f)}"></div>`;
  };
  const sign = (lines: string[], box: { x: number; y: number; w: number; h: number }, cls = "") =>
    `<div class="sign ${cls}" style="left:${box.x}px;top:${box.y}px;max-width:${box.w}px;max-height:${box.h}px" data-box="${box.x},${box.y},${box.w},${box.h}">${lines.map((l) => `<div class="tx">${esc(l)}</div>`).join("")}</div>`;
  const pip = (x: number, y: number, size: number) => `<div class="pip" style="left:${x}px;top:${y}px">${owlSvg(size)}</div>`;

  if (c.id === "A") {
    const pa = c.posterAspect || 0.7;
    if (c.poster) parts.push(poster(c.poster, pa, 44, g.poster_top_min + 8, Math.round(W * 0.45) - 60, H - g.poster_top_min - 70, g.poster_tilt_deg));
    const px1 = c.poster ? Math.round(W * 0.45) : 40;
    // the people stand below the sign (their heads start under it), the body runs off the bottom edge
    if (c.cut) parts.push(person(c.cut, px1 - 10, W - 20, 384, "r"));
    // balanced lines: 3–4 words go on two lines so the cap height stays ≥ 90 px in the sign column
    const ws = c.text.length === 1 ? words(c.text[0]) : [];
    if (c.cut) {
      const lines = ws.length >= 3 ? [ws.slice(0, Math.ceil(ws.length / 2)).join(" "), ws.slice(Math.ceil(ws.length / 2)).join(" ")] : c.text;
      parts.push(sign(lines, { x: 800, y: 24, w: 456, h: 330 }));
      parts.push(pip(px1 + 120, 40, 120));
    } else {
      // no cut-out: the words stack (≤ 3 lines; the shortest neighbours share a line) in the right half
      const lines = [...ws];
      while (lines.length > 3) {
        let k = 0;
        for (let i = 1; i < lines.length - 1; i++) if (lines[i].length + lines[i + 1].length < lines[k].length + lines[k + 1].length) k = i;
        lines.splice(k, 2, lines[k] + " " + lines[k + 1]);
      }
      parts.push(sign(lines.length ? lines : c.text, { x: px1 + 40, y: 40, w: W - px1 - 64, h: 500 }));
      parts.push(pip(W - 170, 570, 130));
    }
  } else if (c.id === "B") {
    if (c.cut) parts.push(person(c.cut, 0, 620, headroom + 4, "l"));
    parts.push(`<div class="sign num" style="left:650px;top:130px;max-width:600px;max-height:320px" data-box="650,130,600,320"><div class="tx big">${esc(c.big || "")}</div></div>`);
    parts.push(sign(c.text, { x: 650, y: 480, w: 600, h: 190 }, "label"));
    if (c.poster && c.posterAspect) parts.push(poster(c.poster, c.posterAspect, 1110, 470, 140, 200, 0, "poster mini"));
    else parts.push(pip(1150, 8, 100));
  } else {
    const [a, b] = c.faces || [];
    if (b) {
      parts.push(`<div class="frame vs-card" style="left:40px;top:28px;width:540px;height:500px"><img class="pic whole" data-pic="${esc(a)}" src="${url(a)}"></div>`);
      parts.push(`<div class="frame vs-card" style="left:700px;top:28px;width:540px;height:500px"><img class="pic whole" data-pic="${esc(b)}" src="${url(b)}"></div>`);
      parts.push(`<div class="sign vsb" style="left:590px;top:208px;max-width:100px;max-height:140px" data-box="590,208,100,140"><div class="tx">VS</div></div>`);
      parts.push(sign(c.text, { x: 40, y: 548, w: 1200, h: 160 }, "strip"));
    } else {
      // one duo photo, whole, on the left; the question stacked on the right
      parts.push(`<div class="frame vs-card" style="left:40px;top:40px;width:640px;height:640px"><img class="pic whole" data-pic="${esc(a)}" src="${url(a)}"></div>`);
      parts.push(sign(words(c.text[0]), { x: 730, y: 40, w: 520, h: 520 }));
      parts.push(pip(W - 170, 575, 130));
    }
  }
  const P = o.pal;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${o.fontsCss}
  html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden}
  body{position:relative;background:radial-gradient(circle at 30% 35%, ${P.accent2}55, transparent 55%), radial-gradient(circle at 85% 80%, ${P.accent}44, transparent 50%), linear-gradient(160deg, ${P.ink}, #0c0d12 80%)}
  .grain{position:absolute;inset:0;background:repeating-linear-gradient(135deg, rgba(255,255,255,.035) 0 2px, transparent 2px 18px)}
  .pic{display:block}
  .cut{position:absolute;filter:drop-shadow(0 14px 26px rgba(0,0,0,.55))}
  .poster{position:absolute;background:#fff;padding:10px;box-sizing:content-box;box-shadow:0 18px 40px rgba(0,0,0,.6)}
  .poster .pic{width:100%;height:100%;object-fit:fill}
  .poster.mini{padding:5px}
  .frame{position:absolute;border-radius:28px;overflow:hidden;background:#0c0d12;box-shadow:0 0 0 8px ${P.paper},0 18px 40px rgba(0,0,0,.6)}
  .frame .pic{width:100%;height:100%;object-fit:contain}
  .sign{position:absolute;background:${s.board};color:${s.text};border-radius:18px;padding:12px 26px;box-sizing:border-box;box-shadow:0 12px 30px rgba(0,0,0,.45);font-family:"${o.head}","Display",sans-serif;font-weight:700;letter-spacing:0;line-height:1.02}
  .sign .tx{white-space:nowrap}
  .sign.col .tx{white-space:normal}
  .vsb{border-radius:50%;width:100px;height:100px;display:flex;align-items:center;justify-content:center;padding:0;background:${P.paper};color:${P.ink}}
  .pip{position:absolute;filter:drop-shadow(0 10px 18px rgba(0,0,0,.6))}
  </style></head><body><div class="grain"></div>${parts.join("\n")}
  <script>
  (async () => {
    await Promise.all([...document.images].map((i) => i.decode().catch(() => 0)));
    await document.fonts.ready;
    const capOf = (el, px) => { const cs = getComputedStyle(el); const cv = document.createElement("canvas").getContext("2d"); cv.font = cs.fontWeight + " " + px + "px " + cs.fontFamily; return cv.measureText("H").actualBoundingBoxAscent; };
    // fit every sign: the biggest size (≤ max) that fits its box; never below the size whose cap height is ${g.min_cap_px} px
    for (const sg of document.querySelectorAll(".sign")) {
      const [bx, by, bw, bh] = sg.dataset.box.split(",").map(Number);
      const tx = sg.querySelectorAll(".tx");
      let lo = 20, hi = sg.classList.contains("num") ? 300 : sg.classList.contains("vsb") ? 120 : 190;
      const fits = (px) => { tx.forEach((t) => (t.style.fontSize = px + "px")); return sg.scrollWidth <= bw + 0.5 && sg.scrollHeight <= bh + 0.5 && [...tx].every((t) => t.scrollWidth <= t.clientWidth + 1); };
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (fits(m)) lo = m; else hi = m; }
      fits(lo);
      sg.dataset.px = lo;
    }
    window.__ready = true;
  })();
  window.__seek = async () => true;
  window.__measure = () => {
    const R = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v)); };
    const capOf = (el) => { const cs = getComputedStyle(el); const cv = document.createElement("canvas").getContext("2d"); cv.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily; return cv.measureText("H").actualBoundingBoxAscent; };
    return {
      texts: [...document.querySelectorAll(".sign")].map((s) => ({ box: R(s), lines: [...s.querySelectorAll(".tx")].map((t) => ({ text: t.textContent, rect: R(t), cap: Math.round(capOf(t) * 10) / 10, overflow: t.scrollWidth > t.clientWidth + 1 })) , vs: s.classList.contains("vsb") })),
      posters: [...document.querySelectorAll(".poster")].map((p) => { const im = p.querySelector("img"); return { box: R(p), img: R(im), aspect: +p.dataset.aspect, natural: im.naturalWidth / im.naturalHeight, w: im.offsetWidth, h: im.offsetHeight, file: im.dataset.pic }; }),
      pictures: [...document.querySelectorAll("img.pic")].map((i) => ({ file: i.dataset.pic, rect: R(i) })),
      fonts: [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family),
    };
  };
  window.__hideText = (on) => document.querySelectorAll(".sign .tx").forEach((t) => (t.style.visibility = on ? "hidden" : ""));
  </script></body></html>`;
}

/* ---------------- checks (§11.3), measured ---------------- */

export interface ThumbCheck {
  id: string;
  verdict: "PASS" | "FAIL";
  measured: string;
}
export interface ThumbResult {
  concept: string;
  file: string;
  checks: ThumbCheck[];
  verdict: "PASS" | "FAIL";
  pictures: string[];
}

/** pure checks on what the page and the vision pass measured (tests feed it numbers) */
export function thumbChecks(m: any, faces: number[][], ratios: Array<number | null>, bytes: number, videoFiles: Set<string>, W = 1280, H = 720): ThumbCheck[] {
  const g = loadGates().thumbnails;
  const out: ThumbCheck[] = [];
  const inside = (b: number[]) => b[0] >= 0 && b[1] >= 0 && b[2] <= W && b[3] <= H;
  const hit = (a: number[], b: number[]) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  // poster: drawn at its natural aspect, whole, inside the canvas
  const pBad = (m.posters || []).filter((p: any) => Math.abs(p.w / p.h - p.natural) / p.natural > 0.01 || !inside(p.box));
  out.push({ id: "poster-whole", verdict: pBad.length ? "FAIL" : "PASS", measured: (m.posters || []).length ? (m.posters as any[]).map((p) => `aspect ${(p.w / p.h).toFixed(3)} vs ${p.natural.toFixed(3)}, box ${p.box.join(",")}`).join("; ") : "no poster" });
  // faces (YuNet on the finished JPEG): inside, head top (face top − 35 % of the face) ≥ 20 px from the edge
  const heads = faces.map((f) => [f[0] * W, f[1] * H - 0.35 * (f[3] - f[1]) * H, f[2] * W, f[3] * H]);
  const fBad = heads.filter((h) => h[0] < 0 || h[2] > W || h[1] < g.head_margin_px || h[3] > H);
  out.push({ id: "face-whole", verdict: !faces.length || fBad.length ? "FAIL" : "PASS", measured: faces.length ? `${faces.length} face(s); topmost head at ${Math.round(Math.min(...heads.map((h) => h[1])))} px` : "no face found on the thumbnail" });
  // text: ≤ 4 words, cap height ≥ 90 px (the VS badge is a word but not a headline)
  const lines = (m.texts || []).flatMap((t: any) => t.lines.map((l: any) => ({ ...l, vs: t.vs })));
  const nWords = lines.reduce((a: number, l: any) => a + words(l.text).length, 0);
  out.push({ id: "words", verdict: nWords > g.max_words ? "FAIL" : "PASS", measured: `${nWords} word(s): ${lines.map((l: any) => l.text).join(" / ")}` });
  const small = lines.filter((l: any) => !l.vs && l.cap < g.min_cap_px);
  const over = lines.filter((l: any) => l.overflow);
  out.push({ id: "cap-height", verdict: small.length || over.length ? "FAIL" : "PASS", measured: `${lines.filter((l: any) => !l.vs).map((l: any) => `"${l.text}" ${l.cap} px`).join(", ")}${over.length ? `; overflowing: ${over.map((l: any) => l.text).join(", ")}` : ""}` });
  const low = ratios.filter((r) => r == null || r < g.min_contrast);
  out.push({ id: "contrast", verdict: low.length || !ratios.length ? "FAIL" : "PASS", measured: ratios.length ? ratios.map((r) => (r == null ? "not measured" : r.toFixed(2))).join(", ") : "no text measured" });
  // text never over a face (head box) or a poster
  const boxes = (m.texts || []).map((t: any) => t.box);
  const onFace = boxes.some((b: number[]) => heads.some((h) => hit(b, h)));
  const onPoster = boxes.some((b: number[]) => (m.posters || []).some((p: any) => hit(b, p.box)));
  out.push({ id: "text-clear", verdict: onFace || onPoster ? "FAIL" : "PASS", measured: onFace ? "a text box covers a face" : onPoster ? "a text box covers the poster" : "text clear of faces and posters" });
  // 168×94: the scaled cap height stays ≥ 11 px (90 px × 168/1280 = 11.8)
  const scale = g.small[0] / W;
  const minCap = Math.min(...lines.filter((l: any) => !l.vs).map((l: any) => l.cap), Infinity);
  out.push({ id: "small-readable", verdict: minCap * scale >= 11 ? "PASS" : "FAIL", measured: `smallest cap ${(minCap * scale).toFixed(1)} px at ${g.small.join("×")}` });
  const notIn = (m.pictures || []).map((p: any) => p.file).filter((f: string) => !videoFiles.has(path.resolve(f)));
  out.push({ id: "in-video", verdict: notIn.length ? "FAIL" : "PASS", measured: notIn.length ? `not in the video: ${notIn.map((f: string) => path.basename(f)).join(", ")}` : `${(m.pictures || []).length} picture(s), all in the video` });
  out.push({ id: "size", verdict: bytes > 0 && bytes < g.max_bytes ? "PASS" : "FAIL", measured: `${(bytes / 1e6).toFixed(2)} MB` });
  return out;
}

/** files on screen as main pictures: the edition's shot-list result when it is newer than the page, else a fresh sample */
async function screenFiles(edDir: string, runDir: string): Promise<Set<string> | null> {
  const ed = path.basename(edDir);
  const cached = path.join(require("./runfolder.js").cacheRoot(), path.basename(path.resolve(runDir)), "layout-check", `${ed}.shots.json`);
  const data = path.join(edDir, "data.js");
  try {
    let runs: Array<{ id: string }>;
    if (fs.existsSync(cached) && fs.statSync(cached).mtimeMs > fs.statSync(data).mtimeMs) runs = JSON.parse(fs.readFileSync(cached, "utf-8")).runs;
    else runs = (await require("./shotcheck.js").checkShotsEdition(edDir, { edition: ed, runDir })).runs;
    return new Set(runs.map((r) => path.resolve(r.id)));
  } catch (e) {
    log("THUMB", `could not sample which pictures are on screen (${e instanceof Error ? e.message.slice(0, 160) : e}); using every picture of the page`);
    return null;
  }
}

/** design_check.py: YuNet faces on the finished thumbnail + WCAG contrast of each text box (shot vs text hidden) */
function measurePixels(shot: string, notext: string, boxes: number[][]): { faces: number[][]; ratios: Array<number | null> } {
  const r = spawnSync("nice", ["-n", "10", VISION_PY, "-I", path.join(PYTHON_DIR, "design_check.py")], {
    input: JSON.stringify({ face_model: FACE_MODEL, face_score: 0.75, face_min_px: 24, bg_percentile: 10, files: [shot], stills: [{ name: "thumb", shot, notext, texts: boxes, pictures: [] }] }),
    encoding: "utf-8",
    maxBuffer: 32 * 1024 * 1024,
    timeout: 5 * 60 * 1000,
  });
  if (r.status !== 0) throw new Error(`design_check.py failed: ${(r.stderr || "").slice(-600)}`);
  const j = JSON.parse(r.stdout);
  return { faces: (j.faces[shot] || []).map((f: number[]) => f.slice(0, 4)), ratios: (j.stills[0]?.texts || []).map((t: any) => (typeof t.ratio === "number" ? t.ratio : null)) };
}

/* ---------------- build ---------------- */

export async function makeThumbnails(b: Brief, dir: string, images: Record<string, ResolvedImage>, imagesRoot: string, vertical: boolean): Promise<string[]> {
  if (vertical) return verticalCover(b, dir, images, imagesRoot);
  const pk = loadPicks(imagesRoot);
  if (!pk) {
    log("THUMB", "no pick-images result: run `video-maker pick-images RUN` first; making the simple cover");
    return verticalCover(b, dir, images, imagesRoot, false);
  }
  const res = await buildThumbs(b, dir, imagesRoot, pk, images);
  return res.map((r) => r.file);
}

export async function buildThumbs(b: Brief, dir: string, runDir: string, pk: PickResult, images: Record<string, ResolvedImage>): Promise<ThumbResult[]> {
  const g = loadGates().thumbnails;
  const sf = path.join(runDir, "script.md");
  const meta = fs.existsSync(sf) ? loadScript(sf).doc.meta : {};
  const genre = String(meta.genre || b.theme?.category || "").toLowerCase();
  const isMovie = (loadGates().shot_list.movie_genres as string[]).includes(genre);
  const th: any = (b.theme as any)?.street;
  const pal = th?.palette || { accent: b.theme?.accent || "#2258e5", accent2: "#ffb703", ink: "#14161c", paper: "#f6f1e7" };
  const head = th?.fonts?.head || "Display", body = th?.fonts?.body || "Satoshi";
  const fontsCss = fs.existsSync(path.join(dir, "fonts.css")) ? fs.readFileSync(path.join(dir, "fonts.css"), "utf-8") : "";
  // only pictures the video really shows on screen (the shot-list samples), not every picture the page carries
  const onScreen = await screenFiles(dir, runDir);
  const pk2: PickResult = onScreen ? { ...pk, picks: pk.picks.filter((p) => p.file && onScreen.has(path.resolve(p.file))) } : pk;
  if (onScreen) log("THUMB", `${onScreen.size} picture(s) on screen in the video; thumbnails use only those`);
  const concepts = planConcepts(pk2, meta, b.thumbText || [], isMovie);
  const cache = path.join(require("./runfolder.js").cacheRoot(), path.basename(path.resolve(runDir)), "thumbs", path.basename(dir));
  fs.mkdirSync(cache, { recursive: true });
  // cut-outs (one rembg run for every picture that needs one)
  const toCut = [...new Set(concepts.map((c) => c.cut).filter(Boolean) as string[])];
  let cuts: Record<string, CutInfo> = {};
  if (toCut.length) {
    try {
      cuts = vision({ cmd: "cutout", model: g.cutout_model, items: toCut.map((f, i) => ({ file: f, out: path.join(cache, `cut-${i}.png`) })) }).results;
      for (const [f, c] of Object.entries(cuts)) if (!c.ok) log("THUMB", `cut-out of ${path.basename(f)} is poor (${c.reason}): rounded frame instead`);
    } catch (e) {
      log("THUMB", `cut-outs unavailable (${e instanceof Error ? e.message.slice(0, 160) : e}): rounded frames instead`);
    }
  }
  // the files the video shows (thumbnail pictures must be among them)
  const at = (src: string) => [path.resolve(dir, src), path.resolve(runDir, src)].find((f) => fs.existsSync(f)) || path.resolve(dir, src);
  const videoFiles = new Set(Object.values(images).map((v) => at(v.src)));
  const results: ThumbResult[] = [];
  const br = new Browser();
  await br.start(1280, 720);
  try {
    for (const c of concepts) {
      const html = path.join(cache, `thumb-${c.id}.html`);
      fs.writeFileSync(html, pageHtml(c, { pal, head, body, cut: c.cut ? cuts[c.cut] || null : null, channel: b.channel, fontsCss }));
      await br.open(html);
      const shot = path.join(cache, `thumb-${c.id}.png`);
      const notext = path.join(cache, `thumb-${c.id}.notext.png`);
      fs.writeFileSync(shot, await br.shot(0, "png"));
      const m = await br.eval("window.__measure()");
      await br.eval("window.__hideText(true)");
      fs.writeFileSync(notext, await br.shot(0, "png"));
      const name = c.id === "A" ? "thumbnail.jpg" : `thumbnail-${c.id.toLowerCase()}.jpg`;
      const jpg = path.join(dir, name);
      sh(FFMPEG, ["-y", "-v", "error", "-i", shot, "-q:v", "3", jpg]);
      const px = measurePixels(jpg, notext, (m.texts || []).map((t: any) => t.box));
      // the VS badge is ink on a paper disc: its ratio comes from those two colours, the headline boxes from pixels
      const ratios = (m.texts || []).map((t: any, i: number) => (t.vs ? contrast(pal.ink, pal.paper) : px.ratios[i]));
      const checks = thumbChecks(m, px.faces, ratios, fs.statSync(jpg).size, videoFiles);
      results.push({ concept: `${c.id} ${c.name}`, file: name, checks, verdict: checks.some((x) => x.verdict === "FAIL") ? "FAIL" : "PASS", pictures: c.pictures.map((f) => path.relative(runDir, f)) });
    }
  } finally {
    await br.stop();
  }
  // a concept that could not be made leaves no stale file from an earlier build
  for (const [id, f] of [["A", "thumbnail.jpg"], ["B", "thumbnail-b.jpg"], ["C", "thumbnail-c.jpg"]])
    if (!concepts.some((c) => c.id === id)) fs.rmSync(path.join(dir, f), { force: true });
  // three distinct concepts
  const ids = new Set(results.map((r) => r.concept.split(" ")[0]));
  const distinct: ThumbCheck = { id: "three-concepts", verdict: ids.size >= 3 ? "PASS" : "FAIL", measured: `${ids.size} concept(s): ${[...ids].join(", ")}${ids.size < 3 ? " (C needs a second person with a usable picture; A/B need the hero's picture)" : ""}` };
  // 168×94 readability sheet for the final vision look
  const sheet = path.join(cache, "small-sheet.jpg");
  const ins = results.flatMap((r) => ["-i", path.join(dir, r.file)]);
  if (results.length)
    sh(FFMPEG, ["-y", "-v", "error", ...ins, "-filter_complex", results.map((_, i) => `[${i}]scale=${g.small[0]}:${g.small[1]}[s${i}]`).join(";") + ";" + results.map((_, i) => `[s${i}]`).join("") + `hstack=inputs=${results.length}`.replace("hstack=inputs=1", "null"), sheet]);
  fs.writeFileSync(path.join(dir, "thumbnails.json"), JSON.stringify(results.map((r) => ({ file: r.file, concept: r.concept, pictures: r.pictures, verdict: r.verdict })), null, 2) + "\n");
  fs.writeFileSync(path.join(cache, "check.json"), JSON.stringify({ results, distinct, sheet }, null, 2));
  for (const r of results) log("THUMB", `${r.file} (${r.concept}): ${r.verdict}${r.verdict === "FAIL" ? " — " + r.checks.filter((x) => x.verdict === "FAIL").map((x) => `${x.id}: ${x.measured}`).join("; ") : ""}`);
  log("THUMB", `three concepts: ${distinct.verdict} (${distinct.measured}); 168×94 sheet ${sheet}`);
  return results;
}

/** Shorts: a simple 1080×1920 cover (hero picture whole on top, the words on a board below, no text on the picture) */
async function verticalCover(b: Brief, dir: string, images: Record<string, ResolvedImage>, root: string, vertical = true): Promise<string[]> {
  const w = vertical ? 1080 : 1280, h = vertical ? 1920 : 720;
  const heroSlot = String(b.hero || "").split("|")[1]?.split(",").map((x) => x.trim()).find((s) => images[s]) || thumbSlots(images)[0];
  const pic = heroSlot ? path.join(root, images[heroSlot].src) : undefined;
  const t = (b.thumbText || [])[0] || { big: b.title, small: "" };
  const th: any = (b.theme as any)?.street;
  const pal = th?.palette || { accent: b.theme?.accent || "#2258e5", accent2: "#ffb703", ink: "#14161c", paper: "#f6f1e7" };
  const s = signColours(pal);
  const fontsCss = fs.existsSync(path.join(dir, "fonts.css")) ? fs.readFileSync(path.join(dir, "fonts.css"), "utf-8") : "";
  const html = path.join(dir, ".thumb-v.html");
  const picBox = vertical ? "left:90px;top:240px;width:900px;height:900px" : "left:40px;top:40px;width:640px;height:640px";
  const txBox = vertical ? "left:90px;top:1200px;width:900px" : "left:720px;top:120px;width:520px";
  fs.writeFileSync(
    html,
    `<!doctype html><html><head><meta charset="utf-8"><style>${fontsCss}html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:linear-gradient(160deg,${pal.ink},#0c0d12)}
    .f{position:absolute;${picBox};border-radius:28px;overflow:hidden;background:#0c0d12;box-shadow:0 0 0 8px ${pal.paper}}.f img{width:100%;height:100%;object-fit:contain}
    .s{position:absolute;${txBox};background:${s.board};color:${s.text};border-radius:18px;padding:20px 30px;box-sizing:border-box;font-family:"${th?.fonts?.head || "Display"}","Display",sans-serif;font-weight:700;font-size:${vertical ? 120 : 110}px;line-height:1.02}
    .s small{display:block;font-size:.5em;margin-top:10px}.p{position:absolute;right:60px;bottom:${vertical ? 300 : 30}px}</style></head><body>
    ${pic ? `<div class="f"><img src="file://${encodeURI(pic)}"></div>` : ""}<div class="s">${esc(t.big)}${t.small ? `<small>${esc(t.small)}</small>` : ""}</div><div class="p">${owlSvg(vertical ? 200 : 120)}</div>
    <script>Promise.all([...document.images].map(i=>i.decode().catch(()=>0))).then(()=>document.fonts.ready).then(()=>{window.__ready=true});window.__seek=async()=>true;</script></body></html>`
  );
  const br = new Browser();
  await br.start(w, h);
  try {
    await br.open(html);
    const png = path.join(dir, ".thumb-v.png");
    fs.writeFileSync(png, await br.shot(0, "png"));
    sh(FFMPEG, ["-y", "-v", "error", "-i", png, "-q:v", "3", path.join(dir, "thumbnail.jpg")]);
    fs.unlinkSync(png);
  } finally {
    await br.stop();
    fs.rmSync(html, { force: true });
  }
  fs.writeFileSync(path.join(dir, "thumbnails.json"), JSON.stringify([{ file: "thumbnail.jpg", concept: "cover", pictures: pic ? [path.relative(root, pic)] : [] }], null, 2) + "\n");
  return ["thumbnail.jpg"];
}
