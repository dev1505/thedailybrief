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
 * Thumbnails (news plan §11 + owner requirements 2026-12-21): three concepts built from the video's own pictures with
 * the HTML renderer, 1280×720 JPEG < 2 MB, in the street theme's palette and fonts. Every one has the same four parts
 * in separate zones: a big real picture (face visible), the hook (≤ 4 words, big), the channel name and Pip.
 *   A  hero + hook     the hero's best picture as a cut-out filling one side top to bottom (a movie poster with a face
 *                      whole instead, tilted −4°), the most anticipated hook beside it, Pip + channel tag under it
 *   B  picture + hook  a second picture of the hero, mirrored layout, the next hook
 *   C  versus + hook   two people side by side, Pip between them, the hook on a strip below, the channel tag on top
 * Cut-outs: rembg u2netp on CPU, scaled so the face is big and the body runs off the bottom; a poor cut-out falls back
 * to the photo whole in a frame. Every item is measured on the finished JPEG (faces by YuNet, contrast like
 * design-check) and written to ~/.cache/dailybrief/<run>/thumbs/<edition>/check.json; never declared.
 * Vertical editions get one 1080×1920 cover with the same parts (picture whole, hook, Pip + channel tag).
 */

/* ---------------- Pip (the pixel owl: same grid and colours as kit.js SHAPES.owl / MASCOT_COLORS) ---------------- */
const OWL = [
  "...B........B...", "...BB......BB...", "...BBBBBBBBBB...", "..BBBBBBBBBBBB..", "..BWWWBBBBWWWB..", ".BWWWWWBBWWWWWB.",
  ".BWWPPWBBWWPPWB.", ".BWWPPWAAWWPPWB.", ".BBWWWBAABWWWBB.", ".BBBBBBBBBBBBBB.", ".BBLLLLLLLLLLBB.", ".BBLLLLLLLLLLBB.",
  "..BLLLLLLLLLLB..", "..BBLLLLLLLLBB..", "...BBBBBBBBBB...", "....AA....AA....",
];
const COL: Record<string, [string, string]> = { B: ["#2f62e6", "#4a78ee"], L: ["#dbe5ff", "#c3d3fc"], W: ["#ffd24d", "#ffdf7a"], P: ["#1b1916", "#1b1916"], A: ["#f2a93b", "#e8962a"] };
export function owlSvg(size: number, solid = false): string {
  const c = size / 16;
  const dots = OWL.flatMap((row, r) => row.split("").map((ch, k) => (ch === "." ? "" : `<circle cx="${(k + 0.5) * c}" cy="${(r + 0.5) * c}" r="${c * 0.43}" fill="${COL[ch][(r + k) % 2]}"/>`))).join("");
  // solid: a dark body under the dots so an outline drawn around Pip follows his silhouette, not every dot
  const body = solid ? OWL.flatMap((row, r) => row.split("").map((ch, k) => (ch === "." ? "" : `<rect x="${k * c - 0.3}" y="${r * c - 0.3}" width="${c + 0.6}" height="${c + 0.6}" fill="#0c1640"/>`))).join("") : "";
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${body}${dots}</svg>`;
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
  text: string[]; // the hook (≤ 4 words); the page picks the line breaks that give the biggest letters
  big?: string; // the hook as one string (same as text[0])
  poster?: string; // absolute file, shown whole
  posterAspect?: number;
  cut?: string; // A/B: the person, as a cut-out (or the photo whole in a frame when the cut-out is poor)
  faces?: string[]; // C: two people (cut-outs) or one duo photo (whole)
  aspects?: Record<string, number>; // w/h of every picture file (frames are drawn at the picture's own aspect)
  framed?: string[]; // pictures whose head touches the picture's edge: shown whole in a frame, never cut out
  pictures: string[]; // every picture file the thumbnail shows (must appear in the video)
  layout?: "lineup" | "hero" | "versus" | "poster";
  people?: string[]; // lineup: hero first, then the others (cut-outs)
  scheme?: string; // background colours (SCHEMES)
  side?: "l" | "r"; // hero layout: the person's side
}

const faceH = (p: Pick) => (p.score?.face_h ?? 0) || Math.max(0, ...((p.score?.faces || []) as number[][]).map((f) => f[3] - f[1]));

/** the hero's pictures for a cut-out, best first: owner pictures, single sharp whole head, then the bigger face */
function heroPictures(pk: PickResult): Pick[] {
  const c = pk.picks.filter((p) => p.file && p.person === pk.hero && !["poster", "promo"].includes(p.role));
  // a low face score is a profile or the back of the head (YuNet scores a frontal face ≥ 0.85); a head cut by the
  // picture's edge still works, shown whole in a frame
  const score = (p: Pick) => Math.max(0, ...((p.score?.faces || []) as number[][]).map((f) => f[4] ?? 0));
  const rank = (p: Pick) => (p.tier === "owner-supplied" ? 0 : 2) + (p.verdict === "PASS" ? 0 : 1) + (p.score?.head_whole ? 0 : 1) + ((p.score?.lapvar ?? 0) < 50 ? 4 : 0) + (faceH(p) > 0 ? 0 : 5) + (faceH(p) > 0 && score(p) < 0.85 ? 4 : 0);
  return c.sort((a, b) => rank(a) - rank(b) || faceH(b) - faceH(a));
}

/** how sharp a face will look big: its pixels in the source × the picture's sharpness (Laplacian variance, 300 = crisp) */
const quality = (p: Pick) => faceH(p) * (p.h || 0) * Math.min(1, (p.score?.lapvar ?? 300) / 300);

/** a person's best picture for a cut-out: frontal face, sharp enough to show big; whole head unless allowCut */
function bestOf(pk: PickResult, name: string, minQuality = 100, allowCut = false, preferBust = false): Pick | undefined {
  const score = (p: Pick) => Math.max(0, ...((p.score?.faces || []) as number[][]).map((f) => f[4] ?? 0));
  // a tall frame (9:16 cover) needs the shoulders too: a close-up (face over a third of the picture) ends too soon
  const q = (p: Pick) => quality(p) * (preferBust && faceH(p) > 0.33 ? 0.3 : 1);
  return pk.picks
    .filter((p) => p.file && p.person === name && !["poster", "promo"].includes(p.role) && p.verdict !== "FAIL" && (p.score?.head_whole || allowCut) && faceH(p) > 0 && score(p) >= 0.8 && quality(p) >= minQuality)
    .sort((a, b) => (b.score?.head_whole ? 1 : 0) - (a.score?.head_whole ? 1 : 0) || q(b) - q(a))[0];
}

/** concepts from the run's picks (pick-images) and the script's thumb lines */
export interface VsPair {
  sides: string[]; // the two sides as the script names them ("Jumanji", "King")
  slots: string[]; // the line's picture slots
}

const fold = (x: string) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** extra story people for a lineup: a picture's leading name ("Brad Pitt portrait, …") that the title, the tags or a
 *  thumb line also names */
function extraNames(pk: PickResult, meta: Record<string, string>, known: string[]): string[] {
  const hay = fold([meta.title, meta.tags, meta.thumb, meta.thumb_a, meta.thumb_b, meta.thumb_c, meta.question].join(" | "));
  const out: string[] = [];
  for (const p of pk.picks) {
    if (p.person || !p.desc || !p.file || ["place", "poster", "promo"].includes(p.role)) continue;
    const m = /^((?:[A-Z][\p{L}'.-]+)(?: [A-Z][\p{L}'.-]+){0,2})(?= portrait|,| at | as | close-up| second|$)/u.exec(p.desc);
    const n = m?.[1];
    if (!n || known.some((k) => fold(k) === fold(n)) || out.some((k) => fold(k) === fold(n))) continue;
    if (new RegExp(`\\b${fold(n).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(hay)) out.push(n);
  }
  // in the order the tags / title name them
  return out.sort((a, b) => hay.indexOf(fold(a)) - hay.indexOf(fold(b)));
}

/** concepts from the run's picks, the script's thumb lines and its [vs: A | B] lines */
export function planConcepts(pk0: PickResult, meta: Record<string, string>, thumbText: Array<{ big: string; small: string }>, isMovie: boolean, vs: VsPair[] = []): Concept[] {
  const g = loadGates().thumbnails;
  // a picture line without `person:` still names its person ("Dwayne Johnson portrait, Venice 2025"): when exactly
  // one of the story people is named in it, it is that person's picture
  const ranked = (pk0.ranked || []).map((r) => r.name);
  const extras = extraNames(pk0, meta, ranked);
  const names = [...ranked, ...extras];
  const pk: PickResult = { ...pk0, picks: pk0.picks.map((p) => {
    if (p.person || !p.desc) return p;
    const hits = names.filter((n) => fold(p.desc).includes(fold(n)));
    return hits.length === 1 ? { ...p, person: hits[0] } : p;
  }) };
  // the poster/graphic: the hero's, with the biggest detected face (a graphic where the face is hidden reads worse)
  const posters = pk.picks.filter((p) => p.file && (p.role === "poster" || p.role === "promo"));
  const mine = posters.filter((p) => !pk.hero || !p.person || p.person === pk.hero);
  const poster = (mine.length ? mine : posters).sort((a, b) => faceH(b) - faceH(a))[0];
  const heroes = heroPictures(pk);
  const hero = heroes[0];
  // B shows a second picture of the hero when it has a whole head and a face big enough in the source to stay sharp
  // at thumbnail size; else the best one again (on the other side)
  const sharp = (p: Pick) => faceH(p) * (p.h || 0) >= (g.min_source_face_px ?? 250);
  const hero2 = heroes.find((p) => p !== hero && faceH(p) > 0 && p.score?.head_whole && sharp(p)) || hero;
  const aspects: Record<string, number> = {};
  for (const p of pk.picks) if (p.file && p.w && p.h) aspects[p.file] = p.w / p.h;
  // hooks: the script's own thumb lines first, then the brief's thumb text (most anticipated first), never repeated
  const own = (k: string) => (meta[k] ? String(meta[k]).split("|").map((x) => x.trim()) : []);
  const fit = (s?: string) => {
    const w = words(s || "");
    // never "AI" on a thumbnail
    return w.length && w.length <= g.max_words && !w.some((x) => x.replace(/[^\w]/g, "").toUpperCase() === "AI") ? w.join(" ") : "";
  };
  const used = new Set<string>();
  const hook = (cands: Array<string | undefined>) => {
    const h = cands.map(fit).find((s) => s && !used.has(s.toUpperCase())) || "";
    if (h) used.add(h.toUpperCase());
    return h;
  };
  const tt = thumbText || [];
  const rest = [...tt.map((t) => t.big), ...tt.map((t) => t.small), ...own("short_thumb")];
  const out: Concept[] = [];
  // the story's people in the order the script asks about them (question first, then pageviews)
  const q = String(meta.question || meta.central_question || "");
  const others = ranked.filter((n) => n !== pk.hero);
  others.sort((a, b) => (q.includes(surname(b)) ? 1 : 0) - (q.includes(surname(a)) ? 1 : 0));
  others.push(...extras.filter((n) => n !== pk.hero));
  // lineup: the hero and up to 4 more people, each with a cut-out-ready picture (whole head, frontal, sharp)
  const heroCut = pk.hero ? bestOf(pk, pk.hero, 140, true) : undefined;
  const crew = heroCut ? [heroCut, ...others.map((n) => bestOf(pk, n)).filter(Boolean).slice(0, 4)] as Pick[] : [];
  // A: a lineup when 3+ people have usable pictures, else the poster when it shows a face (movies), else the hero
  const aText = hook([own("thumb_a")[0], tt[0]?.big, tt[0]?.small, ...rest, surname(pk.hero || "")]);
  const usePoster = crew.length < 3 && !!poster && (faceH(poster) > 0 || !hero);
  if (crew.length >= 3 || (crew.length >= 1 && !usePoster)) {
    const files = crew.map((p) => p.file!);
    out.push({ id: "A", name: crew.length >= 3 ? "lineup + hook" : "spotlight + hook", layout: "lineup", scheme: "blue", text: [aText], big: aText, people: files, cut: files[0], aspects, pictures: files });
  } else if (usePoster || hero) {
    const cutA = usePoster ? undefined : hero?.file || undefined;
    out.push({ id: "A", name: usePoster ? "poster + hook" : "hero + hook", layout: usePoster ? "poster" : "hero", scheme: "blue", text: [aText], big: aText, poster: usePoster ? poster!.file || undefined : undefined, posterAspect: usePoster && poster!.w && poster!.h ? poster!.w / poster!.h : undefined, cut: cutA, aspects, pictures: [usePoster ? poster!.file : undefined, cutA].filter(Boolean) as string[] });
  }
  // B: the hero huge with the topic glyph: the picture with the most face pixels (stays sharp at that size)
  const bText = hook([own("thumb_b")[0], tt[1]?.big, tt[1]?.small, ...rest]);
  const bPic = heroCut || (usePoster ? hero : hero2);
  if (bPic && bText) out.push({ id: "B", name: "hero huge + hook", layout: "hero", scheme: "purple", text: [bText], big: bText, cut: bPic.file!, aspects, pictures: [bPic.file!] });
  // C: a face-off only between people the script itself puts against each other: a [vs: A | B] line (its sides or
  // its pictures name two people), else a thumb line naming two people. The hook names both sides (or asks who wins).
  const named = (text: string) => names.filter((n) => { const f = fold(text); return f.includes(fold(n)) || new RegExp(`\\b${fold(surname(n)).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(f); });
  const pickOf = (slot: string) => pk.picks.find((p) => p.slot === slot && p.file);
  const hookLines = [own("thumb_a"), own("thumb"), own("thumb_b"), own("thumb_c"), own("short_thumb"), ...tt.map((t) => [t.big, t.small])].filter((l) => l.length);
  let pair: { people: string[]; sides: string[] } | null = null;
  for (const v of vs) {
    let ppl = v.sides.flatMap((sd) => named(sd).slice(0, 1));
    if (new Set(ppl).size < 2) ppl = v.slots.map((sl) => pickOf(sl)?.person).filter(Boolean) as string[];
    ppl = [...new Set(ppl)];
    if (ppl.length >= 2 && ppl.slice(0, 2).every((n) => bestOf(pk, n, 100, n === pk.hero))) {
      pair = { people: ppl.slice(0, 2), sides: v.sides.slice(0, 2) };
      break;
    }
  }
  if (!pair)
    for (const l of hookLines) {
      const ppl = [...new Set(named(l.join(" ")))];
      if (ppl.length >= 2 && ppl.slice(0, 2).every((n) => bestOf(pk, n, 100, n === pk.hero))) {
        pair = { people: ppl.slice(0, 2), sides: ppl.slice(0, 2).map(surname) };
        break;
      }
    }
  if (pair) {
    if (pair.people[1] === pk.hero) pair = { people: [pair.people[1], pair.people[0]], sides: [pair.sides[1], pair.sides[0]] };
    const [pa, pb] = pair.people.map((n) => bestOf(pk, n, 100, n === pk.hero)!);
    const both = (t: string) => pair!.sides.every((sd) => fold(t).includes(fold(sd)) || fold(t).includes(fold(surname(sd))));
    // a hook line naming both sides (its big part, or the big part of a line whose small part names them)
    const cands = hookLines.filter((l) => both(l.join(" "))).map((l) => l[0]);
    const sideQ = `${pair.sides[0]} OR ${pair.sides[1]}?`;
    let cText = hook([...cands, sideQ, "WHO WINS?"]);
    if (!cText) cText = cands.map(fit).find(Boolean) || "WHO WINS?";
    out.push({ id: "C", name: "versus + hook", layout: "versus", text: [cText], big: cText, faces: [pa.file!, pb.file!], aspects, pictures: [pa.file!, pb.file!] });
  } else {
    // nobody the script sets against the hero: the hero again, mirrored, in its own colours, with the next hook
    const cPic = heroes.find((p) => p !== bPic && p.score?.head_whole && quality(p) >= 140) || bPic || heroCut;
    const cText = hook([own("thumb_c")[0], tt[2]?.big, tt[2]?.small, ...rest]);
    if (cPic?.file && cText) out.push({ id: "C", name: "hero (mirrored) + hook", layout: "hero", side: "l", scheme: "green", text: [cText], big: cText, cut: cPic.file, aspects, pictures: [cPic.file] });
  }
  const framed = pk.picks.filter((p) => p.file && p.score && !p.score.head_whole).map((p) => p.file!);
  for (const c of out) c.framed = framed.filter((f) => c.pictures.includes(f));
  return out;
}

/* ---------------- the page ---------------- */

interface CutInfo {
  ok: boolean;
  out: string;
  w: number;
  h: number;
  faces: number[][];
  bands?: Array<[number, number] | null>;
  bottom?: boolean;
  top_touch?: number;
  islands?: number;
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

/** line breaks for a hook: 1–3 lines, never a line that is only (or ends with) a joining word like "+" or "vs" */
export function lineOptions(text: string): string[][] {
  const ws = words(text);
  const join = /^(\+|&|vs\.?|or|and|x|·|-|–)$/i;
  const out: string[][] = [ws.length ? [ws.join(" ")] : [text]];
  for (let i = 1; i < ws.length; i++) {
    out.push([ws.slice(0, i).join(" "), ws.slice(i).join(" ")]);
    for (let j = i + 1; j < ws.length; j++) out.push([ws.slice(0, i).join(" "), ws.slice(i, j).join(" "), ws.slice(j).join(" ")]);
  }
  return out.filter((ls) => ls.every((l) => !join.test(l) && !join.test(words(l).slice(-1)[0] || "")));
}

/** the hook's key word, drawn in the accent colour: a number first, else the longest word (the later one on a tie) */
export function accentWord(text: string): string {
  const ws = words(text);
  const stop = /^(the|a|an|of|to|in|on|is|vs\.?|or|and|who|what|why|how|\+|&)$/i;
  const num = ws.find((w) => /\d/.test(w));
  if (num) return num;
  const cand = ws.filter((w) => !stop.test(w.replace(/[^\w]/g, "")));
  return cand.reduce((a, b) => (b.replace(/[^\w]/g, "").length >= a.replace(/[^\w]/g, "").length ? b : a), cand[0] || ws[ws.length - 1] || "");
}

type Box = [number, number, number, number]; // left, top, right, bottom (px)

/** colour schemes: saturated, chosen to set off skin and dark suits (no orange/brown behind faces) */
const SCHEMES = {
  blue: { core: "#3fd2ff", mid: "#1046d8", dark: "#060b33", glow: "#8fe8ff" },
  purple: { core: "#ff4fc4", mid: "#6a12d8", dark: "#140330", glow: "#ffb0f0" },
  red: { core: "#ff6a3d", mid: "#c3102a", dark: "#2a0208", glow: "#ffc2a8" },
  green: { core: "#7dff6a", mid: "#0c9a4a", dark: "#03230f", glow: "#c8ffb8" },
};
type Scheme = (typeof SCHEMES)["blue"];

/**
 * A person cut-out placed by its face: face height fh px (never blown up past max_upscale × the source pixels),
 * the head top at headTop, the face centred on cx; the body runs off the bottom (a bust that ends above it is moved
 * down). Returns the image box, the face box and the person's visible box (from the outline bands).
 */
export function placePerson(cut: { w: number; h: number; faces: number[][]; bands?: Array<[number, number] | null> }, o: { cx: number; headTop: number; fh: number; W: number; H: number; maxUp: number }) {
  const fs0 = cut.faces.length ? cut.faces : [[0.4, 0.1, 0.6, 0.3]];
  const main = fs0.reduce((a, b) => (b[3] - b[1] > a[3] - a[1] ? b : a));
  const faceHN = main[3] - main[1];
  // the head top as the checks estimate it (face top − 35 % of the face), so a bald head or a cap never ends up
  // closer to the words or the edge than planned
  const headTopN = Math.min(main[1] - 0.35 * faceHN, ...fs0.map((f) => f[1] - 0.35 * (f[3] - f[1])));
  let s = Math.min(o.fh / (faceHN * cut.h), o.maxUp);
  // a bust that would end above the bottom grows (up to 1.25× the planned face) before it is moved down
  const reach = (o.H - o.headTop) / ((1 - Math.min(0, headTopN)) * cut.h);
  if (reach > s) s = Math.min(reach, s * 1.25, o.maxUp);
  const dw = cut.w * s, dh = cut.h * s;
  // nothing of the person above headTop: neither the estimated head top nor the cut-out's own top (hair, a cap)
  let top = o.headTop - Math.min(0, headTopN) * dh;
  if (top + dh < o.H) top = o.H - dh;
  const left = o.cx - ((main[0] + main[2]) / 2) * dw;
  const bands = cut.bands && cut.bands.length ? cut.bands : [[0, 1] as [number, number]];
  let minx = 1, maxx = 0, firstY = Infinity;
  bands.forEach((b, i) => {
    if (!b) return;
    const by0 = top + (i / bands.length) * dh, by1 = top + ((i + 1) / bands.length) * dh;
    if (by1 <= 0 || by0 >= o.H) return;
    minx = Math.min(minx, b[0]);
    maxx = Math.max(maxx, b[1]);
    firstY = Math.min(firstY, Math.max(0, by0));
  });
  const face: Box = [left + main[0] * dw, top + main[1] * dh, left + main[2] * dw, top + main[3] * dh];
  const vis: Box = [Math.max(0, left + minx * dw), Math.max(0, firstY), Math.min(o.W, left + maxx * dw), Math.min(o.H, top + dh)];
  return { left, top, dw, dh, face, vis, s, fhReal: faceHN * dh };
}

interface PageOpts {
  pal: any;
  head: string;
  cuts: Record<string, CutInfo>;
  channel: string;
  fontsCss: string;
  colW?: number; // the hook column width, when a first try measured the letters too small
}

const url = (f: string) => "file://" + encodeURI(f);
const HOOK_FONT = path.join(__dirname, "..", "assets", "fonts", "Anton-Regular.ttf");
const PIXEL_FONT = path.join(__dirname, "..", "template", "fonts", "departure.woff2");

/** the shared page: designed background, cut-out outlines, signs fitted in the browser, measured boxes for the checks */
function shell(W: number, H: number, parts: string[], o: { head: string; fontsCss: string; channel: string; bg: string; scheme: Scheme }): string {
  const S = o.scheme;
  const brand = { bg: "#0d0d10", text: "#ffffff" };
  const hookFont = (fs.existsSync(HOOK_FONT) ? `@font-face{font-family:"ThumbHook";src:url("${url(HOOK_FONT)}") format("truetype");font-display:block}` : "") + (fs.existsSync(PIXEL_FONT) ? `@font-face{font-family:"PixelTag";src:url("${url(PIXEL_FONT)}") format("woff2");font-display:block}` : "");
  // a thick black outline drawn as a ring of shadows (in em, so it follows the fitted size), a soft dark halo and a hard drop
  const ring = Array.from({ length: 24 }, (_, k) => {
    const a = (k / 24) * 2 * Math.PI;
    return `${(Math.cos(a) * 0.075).toFixed(3)}em ${(Math.sin(a) * 0.075).toFixed(3)}em 0 #000`;
  });
  const ring2 = Array.from({ length: 12 }, (_, k) => {
    const a = (k / 12) * 2 * Math.PI;
    return `${(Math.cos(a) * 0.04).toFixed(3)}em ${(Math.sin(a) * 0.04).toFixed(3)}em 0 #000`;
  });
  const textShadow = [...ring2, ...ring, "0.06em 0.1em 0 #000", "0 0.05em 0.35em rgba(0,0,0,.9)"].join(",");
  const outline = (px: number, c: string) => [`drop-shadow(${px}px 0 0 ${c})`, `drop-shadow(-${px}px 0 0 ${c})`, `drop-shadow(0 ${px}px 0 ${c})`, `drop-shadow(0 -${px}px 0 ${c})`].join(" ");
  return `<!doctype html><html><head><meta charset="utf-8"><style>${o.fontsCss}${hookFont}
  html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden}
  body{position:relative;background:${o.bg}}
  .layer{position:absolute;inset:0;pointer-events:none}
  .pic{display:block}
  .person{position:absolute;transform-origin:50% 30%}
  .person img{position:absolute;inset:0;width:100%;height:100%;filter:drop-shadow(0 0 1.5px rgba(0,0,0,.6)) drop-shadow(0 24px 34px rgba(0,0,0,.65))}
  .poster{position:absolute;background:#f5f5f2;padding:10px;box-sizing:content-box;box-shadow:0 22px 44px rgba(0,0,0,.7)}
  .poster .pic{width:100%;height:100%;object-fit:fill}
  .frame{position:absolute;border-radius:8px;overflow:hidden;background:#0c0d12;box-shadow:0 0 0 6px #f5f5f2,0 0 0 9px #1d1d1b,0 22px 44px rgba(0,0,0,.7)}
  .frame .pic{width:100%;height:100%;object-fit:fill}
  .sign{position:absolute;z-index:8;color:#fff;padding:0.06em 0.12em 0.1em;box-sizing:border-box;font-family:"ThumbHook","${o.head}","Display",sans-serif;font-weight:400;line-height:1.0;width:max-content;text-transform:uppercase;text-shadow:${textShadow}}
  .sign .tx{white-space:nowrap}
  .sign .acc{color:#ffd24d}
  .sign[data-align="c"]{text-align:center}
  .sign[data-align="r"]{text-align:right}
  body.hide .sign .tx,body.hide .sign .tx *{color:transparent!important}
  body.hide .brand{visibility:hidden}
  .brand{position:absolute;z-index:9;background:${brand.bg};color:${brand.text};border-radius:6px;padding:9px 16px 9px 40px;font-family:"PixelTag","Satoshi",monospace;font-weight:400;font-size:26px;line-height:1;letter-spacing:1px;text-transform:uppercase;white-space:nowrap;box-shadow:0 8px 20px rgba(0,0,0,.5)}
  .brand::before{content:"";position:absolute;left:14px;top:50%;width:14px;height:14px;margin-top:-7px;background:#ffd24d;box-shadow:0 0 0 4px rgba(255,210,77,.25)}
  .pip{position:absolute;z-index:9;filter:drop-shadow(0 12px 18px rgba(0,0,0,.6))}
  .pip svg{display:block}
  .bubble{position:absolute;background:#fff;color:#e0102a;border:5px solid #111;border-radius:50%;font-family:"ThumbHook","Satoshi",sans-serif;text-align:center;box-shadow:0 8px 16px rgba(0,0,0,.5)}
  .gfx{position:absolute;font-family:"PixelTag","ThumbHook",monospace;line-height:1;text-shadow:0.04em 0.05em 0 rgba(0,0,0,.55)}
  </style></head><body data-channel="${esc(o.channel)}" data-brand-ratio="${contrast(brand.bg, brand.text).toFixed(2)}">${parts.join("\n")}
  <script>
  (async () => {
    await Promise.all([...document.images].map((i) => i.decode().catch(() => 0)));
    await document.fonts.ready;
    // fit every sign: of its line-break options, the one that allows the biggest letters inside its box
    for (const sg of document.querySelectorAll(".sign")) {
      const [bx, by, bw, bh] = sg.dataset.box.split(",").map(Number);
      const opts = JSON.parse(sg.dataset.opts);
      const acc = (sg.dataset.acc || "").toUpperCase();
      const set = (lines, px) => {
        sg.style.fontSize = px + "px";
        sg.innerHTML = lines.map(() => '<div class="tx"></div>').join("");
        sg.querySelectorAll(".tx").forEach((t, i) => {
          lines[i].split(" ").forEach((w, k) => {
            if (k) t.appendChild(document.createTextNode(" "));
            const s = document.createElement("span");
            s.textContent = w;
            if (acc && w.toUpperCase() === acc) s.className = "acc";
            t.appendChild(s);
          });
        });
      };
      const fits = (lines, px) => { set(lines, px); return sg.offsetWidth <= bw + 0.5 && sg.offsetHeight <= bh + 0.5; };
      const maxL = +(sg.dataset.maxlines || 3);
      let best = { px: 0, lines: opts[0] };
      for (const lines of opts) {
        if (lines.length > maxL) continue;
        let lo = 20, hi = ${Math.round(Math.max(W, H) / 4.5)};
        if (!fits(lines, lo)) continue;
        while (hi - lo > 1) { const m = (lo + hi) >> 1; if (fits(lines, m)) lo = m; else hi = m; }
        if (lo > best.px * 1.08 || (lo >= best.px * 0.92 && lines.length < best.lines.length)) best = { px: lo, lines };
      }
      set(best.lines, best.px || 20);
      sg.dataset.px = best.px;
      const al = sg.dataset.align || "l";
      sg.style.left = (al === "r" ? bx + bw - sg.offsetWidth : al === "c" ? bx + (bw - sg.offsetWidth) / 2 : bx) + "px";
      const va = sg.dataset.valign || "c";
      sg.style.top = (va === "t" ? by : va === "b" ? by + bh - sg.offsetHeight : by + (bh - sg.offsetHeight) / 2) + "px";
    }
    // frames at the picture's own aspect inside their zone (whole, no bars)
    for (const f of document.querySelectorAll(".frame[data-zone]")) {
      const im = f.querySelector("img"); const [zx, zy, zw, zh] = f.dataset.zone.split(",").map(Number);
      const a = im.naturalWidth / im.naturalHeight || 1;
      let w = zw, h = w / a; if (h > zh) { h = zh; w = h * a; }
      Object.assign(f.style, { left: zx + (zw - w) / 2 + "px", top: zy + (zh - h) / 2 + "px", width: w + "px", height: h + "px" });
    }
    window.__ready = true;
  })();
  window.__seek = async () => true;
  window.__measure = () => {
    const R = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v)); };
    const capOf = (el) => { const cs = getComputedStyle(el); const cv = document.createElement("canvas").getContext("2d"); cv.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily; return cv.measureText("H").actualBoundingBoxAscent; };
    const clip = (b) => [Math.max(0, b[0]), Math.max(0, b[1]), Math.min(${W}, b[2]), Math.min(${H}, b[3])];
    const brand = document.querySelector(".brand");
    // the text's own box: the lines' ink, not the padding around the outline
    const inkBox = (s) => { const ls = [...s.querySelectorAll(".tx")].map((t) => { const sp = [...t.querySelectorAll("span")].map(R); const lr = R(t); return [Math.min(...sp.map((b) => b[0])), lr[1], Math.max(...sp.map((b) => b[2])), lr[3]]; }); return [Math.min(...ls.map((b) => b[0])), Math.min(...ls.map((b) => b[1])), Math.max(...ls.map((b) => b[2])), Math.max(...ls.map((b) => b[3]))]; };
    return {
      size: [${W}, ${H}],
      texts: [...document.querySelectorAll(".sign")].map((s) => ({ box: inkBox(s), lines: [...s.querySelectorAll(".tx")].map((t) => ({ text: t.textContent, rect: R(t), cap: Math.round(capOf(t) * 10) / 10, overflow: t.scrollWidth > t.clientWidth + 1 })), vs: false })),
      posters: [...document.querySelectorAll(".poster")].map((p) => { const im = p.querySelector("img"); return { box: R(p), img: R(im), aspect: +p.dataset.aspect, natural: im.naturalWidth / im.naturalHeight, w: im.offsetWidth, h: im.offsetHeight, file: im.dataset.pic }; }),
      frames: [...document.querySelectorAll(".frame")].map((f) => { const im = f.querySelector("img"); return { box: R(f), natural: im.naturalWidth / im.naturalHeight, w: f.offsetWidth, h: f.offsetHeight, file: im.dataset.pic }; }),
      pictures: [...document.querySelectorAll("img.pic")].map((i) => ({ file: i.dataset.pic, cut: !!i.closest(".person"), islands: +(i.dataset.islands || 0), rect: R(i), vis: i.dataset.vis ? i.dataset.vis.split(",").map(Number) : clip(R(i.closest(".frame,.poster") || i)) })),
      brand: brand ? { text: brand.textContent, box: R(brand), cap: Math.round(capOf(brand) * 10) / 10, ratio: +document.body.dataset.brandRatio } : null,
      expectChannel: document.body.dataset.channel,
      pips: [...document.querySelectorAll(".pip svg")].map((p) => ({ box: R(p) })),
      gfx: [...document.querySelectorAll(".gfx")].map((g) => ({ kind: g.dataset.kind, box: R(g), front: g.dataset.front === "1" })),
      fonts: [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family),
    };
  };
  window.__hideText = (on) => document.body.classList.toggle("hide", !!on);
  </script></body></html>`;
}

const sign = (text: string, box: { x: number; y: number; w: number; h: number }, align: "l" | "r" | "c" = "l", o: { valign?: "t" | "c" | "b"; maxLines?: number } = {}) => {
  const t = words(text).join(" ").toUpperCase();
  return `<div class="sign" style="left:${box.x}px;top:${box.y}px" data-box="${box.x},${box.y},${box.w},${box.h}" data-align="${align}" data-valign="${o.valign || "c"}" data-maxlines="${o.maxLines || 3}" data-acc="${esc(accentWord(t))}" data-opts="${esc(JSON.stringify(lineOptions(t)))}"><div class="tx">${esc(t)}</div></div>`;
};
/** Pip, the pixel owl, as the channel mark (no sticker outline or "?!" bubble: owner 2026-12-21, "AI slop") */
const pip = (x: number, y: number, size: number, tilt = -8, bubble: "l" | "r" | "" = "") => {
  bubble = "";
  tilt = Math.max(-4, Math.min(4, tilt));
  const b = Math.round(size * 0.42);
  const bub = bubble ? `<div class="bubble" style="width:${b}px;height:${b}px;line-height:${b - 6}px;font-size:${Math.round(b * 0.56)}px;top:${-Math.round(b * 0.35)}px;${bubble === "r" ? `left:${Math.round(size * 0.78)}px` : `left:${-Math.round(b * 0.75)}px`}">?!</div>` : "";
  return `<div class="pip" style="left:${Math.round(x)}px;top:${Math.round(y)}px;transform:rotate(${tilt}deg)">${owlSvg(size, true)}${bub}</div>`;
};
const brandTag = (channel: string, x: number, y: number, align: "l" | "r" | "c" = "l", px = 26) =>
  `<div class="brand" style="${align === "r" ? `right:${x}px` : align === "c" ? `left:${x}px;transform:translateX(-50%)` : `left:${x}px`};top:${y}px;font-size:${px}px">${esc(channel)}</div>`;
/** a big decorative glyph ("?", "VS", "#1") behind or beside the people, never on a face */
const glyph = (kind: string, ch: string, x: number, y: number, px: number, rot: number, color: string, front = false) =>
  `<div class="gfx" data-kind="${kind}" data-front="${front ? 1 : 0}" style="left:${Math.round(x)}px;top:${Math.round(y)}px;font-size:${px}px;color:${color};transform:rotate(${rot}deg);z-index:${front ? 5 : 0}">${esc(ch)}</div>`;
/** VS as a pixel tile: ink square, amber letters in the channel's pixel font, square amber corners */
const vsBadge = (cx: number, cy: number, d: number) =>
  `<div class="gfx" data-kind="vs" data-front="1" style="left:${Math.round(cx - d / 2)}px;top:${Math.round(cy - d / 2)}px;width:${d}px;height:${d}px;border-radius:6px;background:#1d1d1b;box-shadow:0 0 0 5px #ffd24d,0 14px 28px rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;font-size:${Math.round(d * 0.42)}px;color:#ffd24d;text-shadow:none;z-index:6"><span>VS</span></div>`;

/** the channel's dot-matrix texture (owner 2026-12-21: the ray burst read as "AI slop"; the brand is pixels and dots) */
const DOTS = "radial-gradient(circle, rgba(255,255,255,.17) 0 2px, transparent 2.6px) 0 0 / 18px 18px";
/** background: a spotlight centred behind the subject under an LED dot grid, darkened where the words sit */
function burstBg(S: Scheme, cx: number, cy: number, textSide: "top" | "left" | "right" | "none", W: number, H: number): string {
  const px = `${cx}px ${cy}px`;
  const shade = textSide === "top" ? `linear-gradient(180deg, rgba(0,0,0,.72) 0, rgba(0,0,0,.45) ${Math.round(H * 0.22)}px, transparent ${Math.round(H * 0.36)}px),` : textSide === "left" ? `linear-gradient(90deg, rgba(0,0,0,.7) 0, rgba(0,0,0,.4) 34%, transparent 52%),` : textSide === "right" ? `linear-gradient(270deg, rgba(0,0,0,.7) 0, rgba(0,0,0,.4) 34%, transparent 52%),` : "";
  return `${shade} radial-gradient(ellipse at 50% 50%, transparent 55%, rgba(0,0,0,.55) 100%), ${DOTS}, radial-gradient(circle at ${px}, ${S.core} 0, ${S.mid} ${Math.round(Math.max(W, H) * 0.32)}px, ${S.dark} ${Math.round(Math.max(W, H) * 0.7)}px)`;
}

interface Placed {
  html: string;
  face: Box;
  vis: Box;
  ok: boolean;
}

/** the person element: a cut-out with outline + glow, or (no usable cut-out) the photo whole in a glowing frame */
function personEl(f: string, cut: CutInfo | undefined, o: { cx: number; headTop: number; fh: number; W: number; H: number; rot?: number; z?: number; frameZone?: Box }): Placed {
  const g = loadGates().thumbnails;
  if (cut?.ok) {
    const p = placePerson(cut, { ...o, maxUp: g.max_upscale ?? 1.6 });
    const vis = p.vis.map((v) => Math.round(v)) as Box;
    return {
      ok: true,
      face: p.face,
      vis,
      html: `<div class="person" style="left:${p.left.toFixed(0)}px;top:${p.top.toFixed(0)}px;width:${p.dw.toFixed(0)}px;height:${p.dh.toFixed(0)}px;transform:rotate(${o.rot || 0}deg);z-index:${o.z ?? 1}"><img class="pic" data-pic="${esc(f)}" data-vis="${vis.join(",")}" data-islands="${cut.islands ?? 0}" src="${url(cut.out)}"></div>`,
    };
  }
  const z = o.frameZone || [Math.max(12, o.cx - o.fh * 1.3), Math.max(20, o.headTop), Math.min(o.W - 12, o.cx + o.fh * 1.3), o.H - 24];
  return { ok: false, face: [0, 0, 0, 0], vis: z, html: `<div class="frame" data-zone="${Math.round(z[0])},${Math.round(z[1])},${Math.round(z[2] - z[0])},${Math.round(z[3] - z[1])}" style="transform:rotate(${o.rot || 0}deg);z-index:${o.z ?? 1}"><img class="pic" data-pic="${esc(f)}" src="${url(f)}"></div>` };
}

/** topic graphic for the hero layout: "?" for a question, "#1" for a ranking/king hook, else "!" */
function topicGlyph(hook: string): string {
  if (/\?/.test(hook) || /^(who|what|why|how|which|can|will|is)\b/i.test(hook)) return "?";
  if (/\b(king|best|biggest|richest|top|rules?|#1|no\.? ?1|number one)\b/i.test(hook)) return "#1";
  return "!";
}

/**
 * Layouts (1280×720):
 *   lineup  the hook across the top, 3–5 people in a row under it, the hero biggest in the middle and in front, the
 *           others smaller behind, tilted a little; Pip reacting in the top-right corner of the hook band
 *   hero    the hero huge on one side (face ~45 % of the height), a big "?" / "#1" behind him, the hook stacked on
 *           the other side, Pip reacting under it with the channel tag
 *   versus  two people facing off on a split blue / red burst, a VS badge between them, the hook across the top,
 *           Pip at the bottom between them
 *   poster  the movie poster tilted on a burst, the hook beside it, Pip under the hook
 */
export function pageHtml(c: Concept, o: PageOpts): string {
  const W = 1280, H = 720, M = 30;
  const g = loadGates().thumbnails;
  const parts: string[] = [];
  const text = c.text[0] || "";
  // a picture whose estimated head top runs off the picture still cuts out when the mask barely touches the top edge
  // (a bald head, a tight crop above the hair)
  const cutOf = (f: string) => ((c.framed || []).includes(f) && !((o.cuts[f]?.top_touch ?? 1) <= 0.04) ? undefined : o.cuts[f]);
  const pipS = Math.round(H * (g.pip_share ?? 0.21));
  const people = (c.people || []).filter((f) => cutOf(f)?.ok);
  const layout = c.layout === "lineup" && people.length < 1 ? (c.cut ? "hero" : "versus") : c.layout;
  let scheme: Scheme = SCHEMES[(c.scheme as keyof typeof SCHEMES) || "blue"] || SCHEMES.blue;
  let bg = "";
  if (layout === "lineup") {
    // hook band on top; the row below (1–2 people: a spotlight, the topic glyph and Pip fill the sides)
    const band = 168;
    const n = Math.min(people.length, 5);
    const pipInBand = n >= 3;
    parts.push(sign(text, { x: M, y: 12, w: W - 2 * M - (pipInBand ? pipS + 40 : 0), h: band - 12 }, pipInBand ? "l" : "c", { maxLines: 1 }));
    const slots: Record<number, Array<[number, number, number, number]>> = {
      // cx share, face height share of H, head top offset, tilt
      1: [[0.5, 0.42, 0, 0]],
      2: [[0.4, 0.4, 0, -1], [0.78, 0.3, 46, 4]],
      3: [[0.5, 0.37, 0, 0], [0.8, 0.29, 40, 4], [0.2, 0.29, 40, -4]],
      4: [[0.42, 0.37, 0, 0], [0.7, 0.29, 36, 3], [0.15, 0.27, 50, -4], [0.9, 0.25, 64, 5]],
      5: [[0.5, 0.37, 0, 0], [0.74, 0.28, 34, 3], [0.26, 0.28, 34, -3], [0.92, 0.24, 66, 5], [0.08, 0.24, 66, -5]],
    };
    const row = slots[n];
    const els: Placed[] = [];
    for (let i = n - 1; i >= 0; i--) {
      const [sx, fs, dy, rot] = row[i];
      const fh = fs * H;
      // a face never closer to the side edge than half its width + 24 px
      const cx = Math.min(W - fh * 0.42 - 24, Math.max(fh * 0.42 + 24, sx * W));
      els.push(personEl(people[i], cutOf(people[i]), { cx, headTop: band + 30 + dy, fh, W, H, rot, z: 7 - i }));
    }
    parts.push(...els.map((e) => e.html));
    const heroEl = els[els.length - 1];
    if (pipInBand) parts.push(pip(W - M - pipS - 6, 22, pipS * 0.82, 8, "l"));
    else {
      parts.push(pip(W - M - pipS - 4, H - pipS - 16, pipS, 8, "l"));
      // the topic glyph on the free side of the hero
      const gl = topicGlyph(text);
      const gw = gl === "#1" ? 250 : 180;
      const gx = heroEl.face[0] - 40 - gw;
      if (heroEl.ok && gx >= 10) parts.push(glyph(gl === "?" ? "question" : gl === "#1" ? "rank" : "exclaim", gl, gx, band + 10, gl === "#1" ? 220 : 380, -10, "#ffe11a"));
    }
    parts.push(brandTag(o.channel, M, H - 58));
    bg = burstBg(scheme, heroEl.ok ? (heroEl.face[0] + heroEl.face[2]) / 2 : W / 2, heroEl.ok ? (heroEl.face[1] + heroEl.face[3]) / 2 : band + 0.3 * H, "top", W, H);
  } else if (layout === "versus") {
    const [a, b] = c.faces || [];
    const band = 160;
    parts.push(sign(text, { x: M, y: 10, w: W - 2 * M, h: band - 10 }, "c", { maxLines: 1 }));
    if (b) {
      const fh = 0.37 * H;
      const ea = personEl(a, cutOf(a), { cx: W * 0.25, headTop: band + 34, fh, W, H, rot: -2, z: 2, frameZone: [24, band + 16, W / 2 - 110, H - 20] });
      const eb = personEl(b, cutOf(b), { cx: W * 0.75, headTop: band + 34, fh, W, H, rot: 2, z: 2, frameZone: [W / 2 + 110, band + 16, W - 24, H - 20] });
      parts.push(ea.html, eb.html);
      parts.push(vsBadge(W / 2, band + 0.42 * (H - band), 176));
      parts.push(pip(W / 2 - pipS / 2, H - pipS - 14, pipS, -6, "r"));
    } else {
      parts.push(personEl(a, cutOf(a), { cx: W / 2, headTop: band + 16, fh: 0.4 * H, W, H, frameZone: [W * 0.2, band + 16, W * 0.8, H - 20] }).html);
      parts.push(pip(W - M - pipS, H - pipS - 14, pipS, -6, "l"));
    }
    parts.push(brandTag(o.channel, M, H - 58));
    const L = SCHEMES.blue, Rr = SCHEMES.red;
    bg = `linear-gradient(180deg, rgba(0,0,0,.72) 0, rgba(0,0,0,.4) 150px, transparent 250px), radial-gradient(ellipse at 50% 50%, transparent 55%, rgba(0,0,0,.5) 100%), ${DOTS}, linear-gradient(104deg, ${L.dark} 0, ${L.mid} 28%, ${L.core} 47%, #ffffff 49.6%, ${Rr.core} 52%, ${Rr.mid} 72%, ${Rr.dark} 100%)`;
    scheme = { ...SCHEMES.blue, glow: "#ffffff" };
  } else if (layout === "poster" && c.poster) {
    const pa = c.posterAspect || 0.7;
    const colW = Math.round(Math.min(700, Math.max(560, o.colW || 600)));
    const ph = H - 2 * 44, pw = Math.min(ph * pa, W - colW - 3 * M - 40);
    const ph2 = pw / pa;
    parts.push(`<div class="poster" data-aspect="${pa.toFixed(4)}" style="left:${M + 20}px;top:${Math.round((H - ph2) / 2) - 10}px;width:${pw.toFixed(0)}px;height:${ph2.toFixed(0)}px;transform:rotate(${g.poster_tilt_deg}deg)"><img class="pic" data-pic="${esc(c.poster)}" src="${url(c.poster)}"></div>`);
    const colX = W - M - colW;
    parts.push(sign(text, { x: colX, y: M, w: colW, h: H - 2 * M - pipS - 20 }, "c"));
    parts.push(pip(colX + 20, H - pipS - 18, pipS, -6, "r"));
    parts.push(brandTag(o.channel, M, H - 58, "r"));
    bg = burstBg(scheme, M + 20 + pw / 2, H / 2, "right", W, H);
  } else {
    // hero: the person huge on one side with the topic glyph beside the head, the hook stacked on the other side
    // (B: person right; A without a lineup or poster: mirrored, so A and B never look alike)
    const f = c.cut!;
    const cut = cutOf(f);
    const side: "l" | "r" = c.side || (c.id === "A" ? "l" : "r");
    const mx = (x: number) => (side === "r" ? x : W - x); // layout drawn for a right-side person, mirrored for "l"
    const fh = (g.hero_face_share ?? 0.45) * H;
    const gl = topicGlyph(text);
    const gw = gl === "#1" ? 250 : 180;
    let withGlyph = !o.colW && !!cut?.ok;
    const minCol = Math.round(Math.min(640, Math.max(430, o.colW || 430)));
    const place = (cx: number) => {
      const p = personEl(f, cut, { cx: mx(cx), headTop: 40, fh, W, H, z: 3, frameZone: side === "r" ? [minCol + 2 * M, 26, W - 22, H - 26] : [22, 26, W - minCol - 2 * M, H - 26] });
      // in right-side coordinates
      const vis: Box = side === "r" ? p.vis : [W - p.vis[2], p.vis[1], W - p.vis[0], p.vis[3]];
      const face: Box = side === "r" ? p.face : [W - p.face[2], p.face[1], W - p.face[0], p.face[3]];
      return { ...p, vis, face };
    };
    const faceW = fh * 0.8;
    let cx = withGlyph ? W - 26 - gw - faceW / 2 : W - Math.max(0.28 * W, faceW / 2 + 30);
    let placed = place(cx);
    if (placed.ok && withGlyph && placed.vis[0] - 18 - M < minCol) {
      withGlyph = false;
      cx = W - Math.max(0.28 * W, faceW / 2 + 30);
      placed = place(cx);
    }
    // the hook column never runs into the person: push the person outwards (the face stays inside) until it clears
    for (let k = 0; k < 12 && placed.ok && placed.vis[0] < M + minCol + 18; k++) {
      const room = W - 26 - (withGlyph ? gw : 0) - placed.face[2];
      if (room <= 4) break;
      cx += Math.min(room, M + minCol + 18 - placed.vis[0]);
      placed = place(cx);
    }
    const colW = placed.ok ? Math.max(380, placed.vis[0] - 18 - M) : W - (placed.vis[2] - placed.vis[0]) - 3 * M;
    parts.push(placed.html);
    if (withGlyph && placed.ok) {
      const gx = placed.face[2] + 6;
      const gpx = gl === "#1" ? 220 : 360;
      const gxx = Math.min(W - gw - 8, gx);
      parts.push(glyph(gl === "?" ? "question" : gl === "#1" ? "rank" : "exclaim", gl, side === "r" ? gxx : W - gxx - gw, Math.max(6, placed.face[1] - fh * 0.3), gpx, side === "r" ? 10 : -10, "#ffe11a"));
    }
    const colX = side === "r" ? M : W - M - colW;
    parts.push(sign(text, { x: colX, y: M - 6, w: colW, h: H - 2 * M - pipS - 14 }, side === "r" ? "l" : "r"));
    if (side === "r") {
      parts.push(pip(M + 4, H - pipS - 16, pipS, -8, "r"));
      parts.push(brandTag(o.channel, M + pipS + 70, H - 58));
    } else {
      // Pip under the hook column's inner end, the channel tag in the outer corner: no empty corner under short hooks
      parts.push(pip(Math.min(W - M - pipS - 200, Math.max(colX + 10, placed.ok ? W - placed.vis[0] + 10 : colX + 10)), H - pipS - 16, pipS, 8, "l"));
      parts.push(brandTag(o.channel, M, H - 16 - pipS / 2 - 22, "r"));
    }
    scheme = SCHEMES[(c.scheme as keyof typeof SCHEMES) || "purple"] || SCHEMES.purple;
    const fcx = placed.ok ? mx((placed.face[0] + placed.face[2]) / 2) : mx(W * 0.7);
    bg = burstBg(scheme, fcx, placed.ok ? (placed.face[1] + placed.face[3]) / 2 : H * 0.4, side === "r" ? "left" : "right", W, H);
  }
  return shell(W, H, parts, { head: o.head, fontsCss: o.fontsCss, channel: o.channel, bg, scheme });
}

/* ---------------- checks (§11.3 + owner requirements 2026-12-21), measured ---------------- */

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

/**
 * pure checks on what the page and the vision pass measured (tests feed it numbers).
 * Owner requirements for every thumbnail: (1) a real picture, big, face visible; (2) a hook in big letters that never
 * covers the picture or a face; (3) the channel name; (4) Pip at a clear size, never on a face or the words;
 * (5) no big empty area, readable at 168×94.
 */
export function thumbChecks(m: any, faces: number[][], ratios: Array<number | null>, bytes: number, videoFiles: Set<string>, W = 1280, H = 720, stats?: { sat: number; vivid: number; spread: number } | null): ThumbCheck[] {
  const g = loadGates().thumbnails;
  const out: ThumbCheck[] = [];
  // gates are set for 1280×720: letters scale with the width (a cover is seen at the same width as a thumbnail),
  // faces and Pip with the short side
  const unit = Math.min(W, H) / 720;
  const unitText = Math.min(1, W / 1280);
  const inside = (b: number[]) => b[0] >= 0 && b[1] >= 0 && b[2] <= W && b[3] <= H;
  const hit = (a: number[], b: number[]) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  const area = (b: number[]) => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
  // poster: drawn at its natural aspect, whole, inside the canvas; frames: the picture whole at its own aspect
  const pBad = (m.posters || []).filter((p: any) => Math.abs(p.w / p.h - p.natural) / p.natural > 0.01 || !inside(p.box));
  const fBad0 = (m.frames || []).filter((f: any) => Math.abs(f.w / f.h - f.natural) / f.natural > 0.02 || !inside(f.box));
  out.push({ id: "poster-whole", verdict: pBad.length || fBad0.length ? "FAIL" : "PASS", measured: [...(m.posters || []), ...(m.frames || [])].length ? [...(m.posters || []), ...(m.frames || [])].map((p: any) => `${path.basename(p.file || "")} aspect ${(p.w / p.h).toFixed(3)} vs ${p.natural.toFixed(3)}, box ${p.box.join(",")}`).join("; ") : "no poster or frame" });
  // faces (YuNet on the finished JPEG): inside, head top (face top − 35 % of the face) ≥ 20 px from the edge
  const heads = faces.map((f) => [f[0] * W, f[1] * H - 0.35 * (f[3] - f[1]) * H, f[2] * W, f[3] * H]);
  const fBad = heads.filter((h) => h[0] < 0 || h[2] > W || h[1] < g.head_margin_px || h[3] > H);
  out.push({ id: "face-whole", verdict: !faces.length || fBad.length ? "FAIL" : "PASS", measured: faces.length ? `${faces.length} face(s); topmost head at ${Math.round(Math.min(...heads.map((h) => h[1])))} px` : "no face found on the thumbnail" });
  // (1) the picture is big: its visible part fills most of the height and a good share of the canvas; the face is big
  const pics = (m.pictures || []).map((p: any) => p.vis || p.rect).filter(Boolean) as number[][];
  const mainPic = pics.reduce((a: number[] | null, b) => (!a || area(b) > area(a) ? b : a), null);
  const picArea = pics.reduce((a, b) => a + area(b), 0) / (W * H);
  const minPicH = (g.min_picture_h_share ?? 0.6) * (H > W ? 0.8 : 1);
  const picH = mainPic ? (mainPic[3] - mainPic[1]) / H : 0;
  out.push({ id: "picture-big", verdict: mainPic && picH >= minPicH && picArea >= (g.min_picture_area_share ?? 0.28) * (H > W ? 0.8 : 1) ? "PASS" : "FAIL", measured: mainPic ? `main picture ${Math.round(mainPic[2] - mainPic[0])}×${Math.round(mainPic[3] - mainPic[1])} px (${Math.round(picH * 100)} % of the height), pictures cover ${Math.round(picArea * 100)} % of the canvas` : "no picture" });
  const bigFace = Math.max(0, ...faces.map((f) => (f[3] - f[1]) * H));
  const minFace = (g.min_face_px ?? 100) * unit;
  // every picture shows a face (a back view or a faceless crop is not "a real picture with the face visible")
  const faceless = (m.pictures || []).filter((p: any) => {
    const b = p.vis || p.rect;
    return !faces.some((f) => {
      const cx = ((f[0] + f[2]) / 2) * W, cy = ((f[1] + f[3]) / 2) * H;
      return cx >= b[0] && cx <= b[2] && cy >= b[1] && cy <= b[3] && (f[3] - f[1]) * H >= 0.5 * (g.min_face_px ?? 100) * unit;
    });
  });
  out.push({ id: "face-on-picture", verdict: (m.pictures || []).length && !faceless.length ? "PASS" : "FAIL", measured: faceless.length ? `no clear face on ${faceless.map((p: any) => path.basename(p.file || "")).join(", ")}` : `${(m.pictures || []).length} picture(s), each with a face` });
  out.push({ id: "face-big", verdict: bigFace >= minFace ? "PASS" : "FAIL", measured: faces.length ? `biggest face ${Math.round(bigFace)} px high (≥ ${Math.round(minFace)})` : "no face found on the thumbnail" });
  // (2) the hook: ≤ 4 words, cap height ≥ 90 px, readable contrast
  const lines = (m.texts || []).flatMap((t: any) => t.lines.map((l: any) => ({ ...l, vs: t.vs })));
  const nWords = lines.reduce((a: number, l: any) => a + words(l.text).length, 0);
  out.push({ id: "words", verdict: nWords > g.max_words || nWords === 0 ? "FAIL" : "PASS", measured: nWords ? `${nWords} word(s): ${lines.map((l: any) => l.text).join(" / ")}` : "no hook text" });
  const small = lines.filter((l: any) => !l.vs && l.cap < g.min_cap_px * unitText);
  const over = lines.filter((l: any) => l.overflow);
  out.push({ id: "cap-height", verdict: !lines.length || small.length || over.length ? "FAIL" : "PASS", measured: `${lines.filter((l: any) => !l.vs).map((l: any) => `"${l.text}" ${l.cap} px`).join(", ") || "no text"}${over.length ? `; overflowing: ${over.map((l: any) => l.text).join(", ")}` : ""}` });
  const low = ratios.filter((r) => r == null || r < g.min_contrast);
  out.push({ id: "contrast", verdict: low.length || !ratios.length ? "FAIL" : "PASS", measured: ratios.length ? ratios.map((r) => (r == null ? "not measured" : r.toFixed(2))).join(", ") : "no text measured" });
  // text never over a face (head box), a poster, a picture, Pip or the channel tag
  const boxes = (m.texts || []).map((t: any) => t.box);
  const pipBoxes = (m.pips || []).map((p: any) => p.box);
  const brandBox = m.brand?.box;
  const onFace = boxes.some((b: number[]) => heads.some((h) => hit(b, h)));
  const onPoster = boxes.some((b: number[]) => (m.posters || []).some((p: any) => hit(b, p.box)));
  const onPic = boxes.some((b: number[]) => pics.some((p) => hit(b, p)));
  const onBrand = boxes.some((b: number[]) => pipBoxes.some((p: number[]) => hit(b, p)) || (brandBox && hit(b, brandBox)));
  out.push({ id: "text-clear", verdict: onFace || onPoster || onPic || onBrand ? "FAIL" : "PASS", measured: onFace ? "a text box covers a face" : onPoster ? "a text box covers the poster" : onPic ? "a text box covers a picture" : onBrand ? "a text box covers Pip or the channel tag" : "text clear of faces, pictures, Pip and the channel tag" });
  // (3) the channel name, readable, clear of faces
  const br = m.brand;
  const brandOk = br && String(br.text || "").trim().toLowerCase() === String(m.expectChannel || br.text || "").trim().toLowerCase() && String(br.text || "").trim() && inside(br.box) && br.cap >= (g.min_brand_cap_px ?? 18) * unitText && (br.ratio ?? 0) >= g.min_contrast && !heads.some((h) => hit(br.box, h));
  out.push({ id: "channel-name", verdict: brandOk ? "PASS" : "FAIL", measured: br ? `"${br.text}" cap ${br.cap} px, contrast ${(br.ratio ?? 0).toFixed(2)}, box ${br.box.join(",")}${heads.some((h) => hit(br.box, h)) ? " (on a face)" : ""}${inside(br.box) ? "" : " (outside the canvas)"}${m.expectChannel && String(br.text).trim().toLowerCase() !== String(m.expectChannel).trim().toLowerCase() ? ` (expected "${m.expectChannel}")` : ""}` : "no channel name" });
  // (4) Pip: clear size, inside, never on a face, the words or the channel tag
  const pipOk = pipBoxes.find((p: number[]) => Math.min(p[2] - p[0], p[3] - p[1]) >= (g.min_pip_px ?? 100) * unit && inside(p) && !heads.some((h) => hit(p, h)) && !boxes.some((b: number[]) => hit(p, b)) && !(brandBox && hit(p, brandBox)));
  out.push({ id: "mascot", verdict: pipOk ? "PASS" : "FAIL", measured: pipBoxes.length ? pipBoxes.map((p: number[]) => `Pip ${p[2] - p[0]} px at ${p[0]},${p[1]}${heads.some((h) => hit(p, h)) ? " on a face" : ""}${boxes.some((b: number[]) => hit(p, b)) ? " on the words" : ""}`).join("; ") : "no Pip" });
  // click style (owner 2026-12-21): the hero's face big (a third of the short side and more), Pip big enough to read as
  // a character, graphics never on a face, a punchy saturated picture
  const heroMin = (g.min_hero_face_share ?? 0.33) * Math.min(W, H);
  out.push({ id: "hero-face-big", verdict: bigFace >= heroMin ? "PASS" : "FAIL", measured: `biggest face ${Math.round(bigFace)} px = ${Math.round((bigFace / Math.min(W, H)) * 100)} % of the short side (≥ ${Math.round((g.min_hero_face_share ?? 0.33) * 100)} %)` });
  const pipMax = Math.max(0, ...pipBoxes.map((p: number[]) => Math.min(p[2] - p[0], p[3] - p[1])));
  const pipMin = (g.min_pip_share ?? 0.17) * Math.min(W, H);
  out.push({ id: "mascot-big", verdict: pipMax >= pipMin ? "PASS" : "FAIL", measured: `Pip ${Math.round(pipMax)} px = ${Math.round((pipMax / Math.min(W, H)) * 100)} % of the short side (≥ ${Math.round((g.min_pip_share ?? 0.17) * 100)} %)` });
  const gfxBad = (m.gfx || []).filter((x: any) => heads.some((h) => hit(x.box, h) && (x.front || area([Math.max(x.box[0], h[0]), Math.max(x.box[1], h[1]), Math.min(x.box[2], h[2]), Math.min(x.box[3], h[3])]) > 0.25 * area(h))) || boxes.some((b: number[]) => hit(x.box, b)));
  out.push({ id: "graphics-clear", verdict: gfxBad.length ? "FAIL" : "PASS", measured: (m.gfx || []).length ? `${(m.gfx || []).map((x: any) => x.kind).join(", ")}${gfxBad.length ? `; on a face or the words: ${gfxBad.map((x: any) => x.kind).join(", ")}` : ", clear of faces and words"}` : "no graphics" });
  // cut-outs hold one person only: no leftover blob of someone else (measured on the mask)
  const dirty = (m.pictures || []).filter((p: any) => p.cut && (p.islands || 0) > 0);
  out.push({ id: "cutout-clean", verdict: dirty.length ? "FAIL" : "PASS", measured: dirty.length ? `leftover pieces on ${dirty.map((p: any) => `${path.basename(p.file || "")} (${p.islands})`).join(", ")}` : `${(m.pictures || []).filter((p: any) => p.cut).length} cut-out(s), one person each` });
  if (stats) {
    const ok = stats.sat >= (g.min_saturation ?? 0.3) && stats.vivid >= (g.min_vivid_share ?? 0.15) && stats.spread >= (g.min_lum_spread ?? 0.55);
    out.push({ id: "punch", verdict: ok ? "PASS" : "FAIL", measured: `mean saturation ${stats.sat} (≥ ${g.min_saturation ?? 0.3}), vivid pixels ${Math.round(stats.vivid * 100)} % (≥ ${Math.round((g.min_vivid_share ?? 0.15) * 100)} %), luminance spread ${stats.spread} (≥ ${g.min_lum_spread ?? 0.55})` });
  }
  // (5) no big empty area: content boxes cover enough of the canvas and of every grid cell
  const content = [...pics, ...boxes, ...pipBoxes, ...(brandBox ? [brandBox] : []), ...(m.posters || []).map((p: any) => p.box), ...(m.gfx || []).map((x: any) => x.box)];
  // the largest empty rectangle on a 32×18 grid (18×32 for a cover), by the histogram method
  const [gx, gy] = H > W ? [18, 32] : [32, 18];
  const cov: boolean[][] = [];
  for (let j = 0; j < gy; j++) {
    cov.push([]);
    for (let i = 0; i < gx; i++) {
      const x = ((i + 0.5) / gx) * W, y = ((j + 0.5) / gy) * H;
      cov[j].push(content.some((b) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]));
    }
  }
  const fill = cov.flat().filter(Boolean).length / (gx * gy);
  const hist = new Array(gx).fill(0);
  let empty = { a: 0, box: [0, 0, 0, 0] };
  for (let j = 0; j < gy; j++) {
    for (let i = 0; i < gx; i++) hist[i] = cov[j][i] ? 0 : hist[i] + 1;
    for (let i = 0; i < gx; i++) {
      let hmin = Infinity;
      for (let k = i; k < gx && hist[k] > 0; k++) {
        hmin = Math.min(hmin, hist[k]);
        const a = hmin * (k - i + 1);
        if (a > empty.a) empty = { a, box: [i, j - hmin + 1, k + 1, j + 1] };
      }
    }
  }
  const emptyShare = empty.a / (gx * gy);
  const eb = [empty.box[0] * (W / gx), empty.box[1] * (H / gy), empty.box[2] * (W / gx), empty.box[3] * (H / gy)].map(Math.round);
  out.push({ id: "no-empty-area", verdict: fill >= (g.min_fill_share ?? 0.5) && emptyShare <= (g.max_empty_share ?? 0.12) ? "PASS" : "FAIL", measured: `content covers ${Math.round(fill * 100)} % of the canvas; largest empty area ${eb[2] - eb[0]}×${eb[3] - eb[1]} px at ${eb[0]},${eb[1]} (${Math.round(emptyShare * 100)} %, ≤ ${Math.round((g.max_empty_share ?? 0.12) * 100)} %)` });
  // 168×94: the scaled cap height stays ≥ 11 px (90 px × 168/1280 = 11.8)
  const scale = (H > W ? g.small[1] : g.small[0]) / W;
  const minCap = Math.min(...lines.filter((l: any) => !l.vs).map((l: any) => l.cap), Infinity);
  out.push({ id: "small-readable", verdict: isFinite(minCap) && minCap * scale >= 11 * (H > W ? 0.5 : 1) ? "PASS" : "FAIL", measured: `smallest cap ${isFinite(minCap) ? (minCap * scale).toFixed(1) : "-"} px at ${H > W ? `${g.small[1]}×${Math.round((g.small[1] * H) / W)}` : g.small.join("×")}` });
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

/** shoot a page, write the JPEG and run every check on it */
async function shootAndCheck(br: Browser, html: string, cache: string, id: string, jpg: string, videoFiles: Set<string>, W: number, H: number): Promise<ThumbCheck[]> {
  await br.open(html);
  const shot = path.join(cache, `thumb-${id}.png`);
  const notext = path.join(cache, `thumb-${id}.notext.png`);
  fs.writeFileSync(shot, await br.shot(0, "png"));
  const m = await br.eval("window.__measure()");
  await br.eval("window.__hideText(true)");
  fs.writeFileSync(notext, await br.shot(0, "png"));
  fs.mkdirSync(path.dirname(jpg), { recursive: true });
  sh(FFMPEG, ["-y", "-v", "error", "-i", shot, "-q:v", "2", jpg]);
  const px = measurePixels(jpg, notext, (m.texts || []).map((t: any) => t.box));
  let stats: any = null;
  try {
    stats = vision({ cmd: "thumbstats", files: [jpg] }).results[jpg];
    if (stats?.error) stats = null;
  } catch {
    stats = null;
  }
  fs.writeFileSync(path.join(cache, `thumb-${id}.measure.json`), JSON.stringify({ m, faces: px.faces, ratios: px.ratios, stats }, null, 1));
  return thumbChecks(m, px.faces, px.ratios, fs.statSync(jpg).size, videoFiles, W, H, stats);
}

function themeOf(b: Brief, dir: string) {
  const th: any = (b.theme as any)?.street;
  const pal = th?.palette || { accent: b.theme?.accent || "#2258e5", accent2: "#ffb703", ink: "#14161c", paper: "#f6f1e7" };
  const head = th?.fonts?.head || "Display";
  const fontsCss = fs.existsSync(path.join(dir, "fonts.css")) ? fs.readFileSync(path.join(dir, "fonts.css"), "utf-8") : "";
  return { pal, head, fontsCss };
}

/** rembg cut-outs for every person file (cached per file + model in the run's thumbs cache) */
export function makeCuts(files: string[], cacheDir: string): Record<string, CutInfo> {
  const g = loadGates().thumbnails;
  if (!files.length) return {};
  const dir = path.join(cacheDir, "..", "cuts");
  fs.mkdirSync(dir, { recursive: true });
  const name = (f: string) => path.join(dir, `${path.basename(f).replace(/\.[^.]+$/, "")}-${require("crypto").createHash("sha1").update(path.resolve(f)).digest("hex").slice(0, 8)}.png`);
  try {
    const cuts: Record<string, CutInfo> = vision({ cmd: "cutout", model: g.cutout_model, items: files.map((f) => ({ file: f, out: name(f) })) }).results;
    for (const [f, c] of Object.entries(cuts)) if (!c.ok) log("THUMB", `cut-out of ${path.basename(f)} is poor (${c.reason}): framed photo instead`);
    return cuts;
  } catch (e) {
    log("THUMB", `cut-outs unavailable (${e instanceof Error ? e.message.slice(0, 160) : e}): framed photos instead`);
    return {};
  }
}

/** every [vs: A | B] line of the long script, with its picture slots */
function scriptVs(doc: any): VsPair[] {
  const P = doc.long || {};
  const lines: any[] = [...(P.hook || []), ...(P.intro || []), ...(P.board || []), ...(P.sections || []).flatMap((x: any) => [x.title, ...(x.lines || [])]), ...(P.recap || []), ...(P.outro || [])].filter(Boolean);
  return lines.filter((l) => (l.vs || []).length >= 2).map((l) => ({ sides: l.vs, slots: (l.imgs || []).map(String) }));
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

/** buildThumbs writes into outDir (default: the edition folder; `video-maker thumbs RUN --out DIR` for a scratch try) */
export async function buildThumbs(b: Brief, dir: string, runDir: string, pk: PickResult, images: Record<string, ResolvedImage>, outDir = dir): Promise<ThumbResult[]> {
  const g = loadGates().thumbnails;
  const sf = path.join(runDir, "script.md");
  const doc = fs.existsSync(sf) ? loadScript(sf).doc : null;
  const meta = doc?.meta || {};
  const vs = doc ? scriptVs(doc) : [];
  const genre = String(meta.genre || b.theme?.category || "").toLowerCase();
  const isMovie = (loadGates().shot_list.movie_genres as string[]).includes(genre);
  const { pal, head, fontsCss } = themeOf(b, dir);
  const channel = b.channel || "The Daily Brief";
  // only pictures the video really shows on screen (the shot-list samples), not every picture the page carries
  const onScreen = await screenFiles(dir, runDir);
  const pk2: PickResult = onScreen ? { ...pk, picks: pk.picks.filter((p) => p.file && onScreen.has(path.resolve(p.file))) } : pk;
  if (onScreen) log("THUMB", `${onScreen.size} picture(s) on screen in the video; thumbnails use only those`);
  const concepts = planConcepts(pk2, meta, b.thumbText || [], isMovie, vs);
  const cache = path.join(require("./runfolder.js").cacheRoot(), path.basename(path.resolve(runDir)), "thumbs", path.basename(dir));
  fs.mkdirSync(cache, { recursive: true });
  fs.mkdirSync(outDir, { recursive: true });
  // cut-outs (one rembg run for every person on a thumbnail; a duo photo stays whole)
  const toCut = [...new Set(concepts.flatMap((c) => [c.cut, ...(c.people || []), ...((c.faces || []).length === 2 ? c.faces! : [])].filter(Boolean)) as string[])];
  const cuts = makeCuts(toCut, cache);
  // the files the video shows (thumbnail pictures must be among them)
  const at = (src: string) => [path.resolve(dir, src), path.resolve(runDir, src)].find((f) => fs.existsSync(f)) || path.resolve(dir, src);
  const videoFiles = new Set(Object.values(images).map((v) => at(v.src)));
  const results: ThumbResult[] = [];
  const br = new Browser();
  await br.start(1280, 720);
  try {
    for (const c of concepts) {
      const html = path.join(cache, `thumb-${c.id}.html`);
      const opts: PageOpts = { pal, head, cuts, channel, fontsCss };
      fs.writeFileSync(html, pageHtml(c, opts));
      // the hook column's width is estimated; when the page measures the cap height short, the column grows by the
      // missing share once (the picture side gives up the room)
      await br.open(html);
      const m0 = await br.eval("window.__measure()");
      const t0 = (m0.texts || [])[0];
      const cap0 = Math.min(...(t0?.lines || []).map((l: any) => l.cap));
      if (t0 && isFinite(cap0) && cap0 < g.min_cap_px && ["hero", "poster"].includes(c.layout || "")) {
        opts.colW = Math.ceil((t0.box[2] - t0.box[0]) * (g.min_cap_px / cap0) * 1.04 + 30);
        fs.writeFileSync(html, pageHtml(c, opts));
      }
      const name = c.id === "A" ? "thumbnail.jpg" : `thumbnail-${c.id.toLowerCase()}.jpg`;
      const checks = await shootAndCheck(br, html, cache, c.id, path.join(outDir, name), videoFiles, 1280, 720);
      results.push({ concept: `${c.id} ${c.name}`, file: name, checks, verdict: checks.some((x) => x.verdict === "FAIL") ? "FAIL" : "PASS", pictures: c.pictures.map((f) => path.relative(runDir, f)) });
    }
  } finally {
    await br.stop();
  }
  // a concept that could not be made leaves no stale file from an earlier build
  for (const [id, f] of [["A", "thumbnail.jpg"], ["B", "thumbnail-b.jpg"], ["C", "thumbnail-c.jpg"]])
    if (!concepts.some((c) => c.id === id)) fs.rmSync(path.join(outDir, f), { force: true });
  // three distinct concepts
  const ids = new Set(results.map((r) => r.concept.split(" ")[0]));
  const distinct: ThumbCheck = { id: "three-concepts", verdict: ids.size >= 3 ? "PASS" : "FAIL", measured: `${ids.size} concept(s): ${[...ids].join(", ")}${ids.size < 3 ? " (C needs a second person with a usable picture; A/B need the hero's picture)" : ""}` };
  // 168×94 readability sheet for the final vision look
  const sheet = path.join(outDir === dir ? cache : outDir, "small-sheet.jpg");
  const ins = results.flatMap((r) => ["-i", path.join(outDir, r.file)]);
  if (results.length)
    sh(FFMPEG, ["-y", "-v", "error", ...ins, "-filter_complex", results.map((_, i) => `[${i}]scale=${g.small[0]}:${g.small[1]}[s${i}]`).join(";") + ";" + results.map((_, i) => `[s${i}]`).join("") + `hstack=inputs=${results.length}`.replace("hstack=inputs=1", "null"), sheet]);
  fs.writeFileSync(path.join(outDir, "thumbnails.json"), JSON.stringify(results.map((r) => ({ file: r.file, concept: r.concept, pictures: r.pictures, verdict: r.verdict })), null, 2) + "\n");
  fs.writeFileSync(path.join(cache, "check.json"), JSON.stringify({ results, distinct, sheet }, null, 2));
  for (const r of results) log("THUMB", `${r.file} (${r.concept}): ${r.verdict}${r.verdict === "FAIL" ? " — " + r.checks.filter((x) => x.verdict === "FAIL").map((x) => `${x.id}: ${x.measured}`).join("; ") : ""}`);
  log("THUMB", `three concepts: ${distinct.verdict} (${distinct.measured}); 168×94 sheet ${sheet}`);
  return results;
}

/**
 * Shorts (and runs without picks): one cover in the same style: the hook big on top, the hero (and up to two more
 * people from the Short) as outlined cut-outs on a burst, Pip reacting, the channel tag; measured with the same
 * checks. No usable cut-out: the hero's picture whole in a glowing frame.
 */
export async function verticalCover(b: Brief, dir: string, images: Record<string, ResolvedImage>, root: string, vertical = true, outDir = dir): Promise<string[]> {
  const W = vertical ? 1080 : 1280, H = vertical ? 1920 : 720;
  const g = loadGates().thumbnails;
  const at = (src: string) => [path.resolve(dir, src), path.resolve(root, src)].find((f) => fs.existsSync(f)) || path.resolve(dir, src);
  const videoFiles = new Set(Object.values(images).map((v) => at(v.src)));
  const heroSlot = String(b.hero || "").split("|")[1]?.split(",").map((x) => x.trim()).find((s) => images[s]) || thumbSlots(images)[0];
  const heroPic = heroSlot ? at(images[heroSlot].src) : undefined;
  const t = (b.thumbText || [])[0] || { big: b.title, small: "" };
  const fitWords = (s: string) => words(s).length <= g.max_words && !words(s).some((x) => x.replace(/[^\w]/g, "").toUpperCase() === "AI");
  const hookText = [t.big, t.small, ...(b.thumbText || []).flatMap((x) => [x.big, x.small])].find((s) => s && fitWords(s)) || words(t.big || b.title).slice(0, g.max_words).join(" ");
  const { head, fontsCss } = themeOf(b, dir);
  const channel = b.channel || "The Daily Brief";
  const cache = path.join(require("./runfolder.js").cacheRoot(), path.basename(path.resolve(root)), "thumbs", path.basename(dir));
  fs.mkdirSync(cache, { recursive: true });
  fs.mkdirSync(outDir, { recursive: true });
  // the people: from the run's picks, only pictures this edition shows
  const pk = loadPicks(root);
  let people: string[] = [];
  if (pk) {
    const shown: PickResult = { ...pk, picks: pk.picks.filter((p) => p.file && videoFiles.has(path.resolve(p.file))) };
    const sf = path.join(root, "script.md");
    const meta = fs.existsSync(sf) ? loadScript(sf).doc.meta : {};
    const ranked = (pk.ranked || []).map((r) => r.name);
    const names = [...ranked, ...extraNames(shown, meta, ranked)];
    shown.picks = shown.picks.map((p) => {
      if (p.person || !p.desc) return p;
      const hits = names.filter((n) => fold(p.desc).includes(fold(n)));
      return hits.length === 1 ? { ...p, person: hits[0] } : p;
    });
    const hero = pk.hero ? bestOf(shown, pk.hero, 140, true, vertical) : undefined;
    if (hero) people = [hero.file!, ...names.filter((n) => n !== pk.hero).map((n) => bestOf(shown, n, 100, false, vertical)).filter(Boolean).slice(0, vertical ? 2 : 1).map((p) => p!.file!)];
  }
  const cuts = makeCuts(people, cache);
  const ok = people.filter((f) => cuts[f]?.ok);
  const parts: string[] = [];
  let bg = "";
  const S = SCHEMES.blue;
  if (vertical) {
    const band = 560;
    parts.push(brandTag(channel, W / 2, 46, "c", 34));
    parts.push(sign(hookText, { x: 40, y: 110, w: W - 80, h: band - 120 }, "c"));
    const pipS = Math.round(W * 0.2);
    if (ok.length >= 2) {
      // the hero lower and in front, the others higher at the sides: their faces stay above his shoulders
      const row: Array<[number, number, number, number]> = ok.length >= 3 ? [[0.5, 0.37, 190, 0], [0.82, 0.27, 0, 4], [0.18, 0.27, 0, -4]] : [[0.36, 0.34, 120, -2], [0.75, 0.28, 0, 3]];
      for (let i = ok.length - 1; i >= 0; i--) {
        const [sx, fs, dy, rot] = row[i];
        const fh = fs * W;
        const cx = Math.min(W - fh * 0.42 - 24, Math.max(fh * 0.42 + 24, sx * W));
        parts.push(personEl(ok[i], cuts[ok[i]], { cx, headTop: band + 70 + dy, fh, W, H, rot, z: 7 - i }).html);
      }
      parts.push(pip(40, H - pipS - 40, pipS, -8, "r"));
    } else if (ok.length === 1) {
      const p = personEl(ok[0], cuts[ok[0]], { cx: W * 0.55, headTop: band + 60, fh: 0.46 * W, W, H, z: 3 });
      parts.push(p.html);
      parts.push(glyph("question", topicGlyph(hookText), Math.max(20, p.face[0] - 0.62 * W), band + 20, 460, -10, "#ffe11a"));
      parts.push(pip(40, H - pipS - 40, pipS, -8, "r"));
    } else if (heroPic) {
      parts.push(`<div class="frame" data-zone="60,${band + 40},${W - 120},${H - band - 80 - pipS - 40}"><img class="pic" data-pic="${esc(heroPic)}" src="${url(heroPic)}"></div>`);
      parts.push(pip(W / 2 - pipS / 2, H - pipS - 40, pipS, -6, "r"));
    }
    bg = burstBg(S, W / 2, band + 0.4 * W, "top", W, H).replace(/180deg, rgba\(0,0,0,\.72\) 0, rgba\(0,0,0,\.45\) \d+px, transparent \d+px/, `180deg, rgba(0,0,0,.72) 0, rgba(0,0,0,.45) ${band - 60}px, transparent ${band + 120}px`);
  } else {
    // a long edition without picks: hero layout with the photo (cut-out when it works)
    const M = 30, pipS = Math.round(H * 0.21);
    const f = ok[0] || heroPic;
    const p = f ? personEl(f, cuts[f], { cx: W * 0.72, headTop: 34, fh: 0.45 * H, W, H, z: 3, frameZone: [560, 26, W - 22, H - 26] }) : null;
    if (p) parts.push(p.html);
    const colW = p ? Math.max(380, p.vis[0] - 18 - M) : W - 2 * M;
    parts.push(sign(hookText, { x: M, y: M, w: colW, h: H - 2 * M - pipS - 14 }, "l"));
    parts.push(pip(M + 4, H - pipS - 16, pipS, -8, "r"));
    parts.push(brandTag(channel, M + pipS + 70, H - 58));
    bg = burstBg(SCHEMES.purple, W * 0.72, H * 0.4, "left", W, H);
  }
  const html = path.join(cache, "thumb-cover.html");
  fs.writeFileSync(html, shell(W, H, parts, { head, fontsCss, channel, bg, scheme: S }));
  const br = new Browser();
  await br.start(W, H);
  let checks: ThumbCheck[] = [];
  try {
    checks = await shootAndCheck(br, html, cache, "cover", path.join(outDir, "thumbnail.jpg"), videoFiles, W, H);
  } finally {
    await br.stop();
  }
  const verdict = checks.some((x) => x.verdict === "FAIL") ? "FAIL" : "PASS";
  fs.writeFileSync(path.join(cache, "check.json"), JSON.stringify({ results: [{ concept: "cover", file: "thumbnail.jpg", checks, verdict }] }, null, 2));
  log("THUMB", `thumbnail.jpg (cover ${W}×${H}): ${verdict}${verdict === "FAIL" ? " — " + checks.filter((x) => x.verdict === "FAIL").map((x) => `${x.id}: ${x.measured}`).join("; ") : ""}`);
  const pics = ok.length ? ok : heroPic ? [heroPic] : [];
  fs.writeFileSync(path.join(outDir, "thumbnails.json"), JSON.stringify([{ file: "thumbnail.jpg", concept: "cover", pictures: pics.map((f) => path.relative(root, f)), verdict }], null, 2) + "\n");
  return ["thumbnail.jpg"];
}
