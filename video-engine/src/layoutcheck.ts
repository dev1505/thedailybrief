import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { Browser } from "./capture.js";
import { loadPage } from "./designcheck.js";
import { editionsOnDisk, writeJsonAtomic, writeTextAtomic } from "./runstate.js";
import { loadGates } from "./sourcenames.js";
import { TEMPLATE_DIR, expandHome, log } from "./util.js";
import { checkShotsEdition, shotLines, ShotResult } from "./shotcheck.js";

/**
 * `video-maker check-layout RUN|EDITION_DIR [--edition en]` (docs/PLAN_NEWS_VIDEOS.md §5.4, §6.3, §12 Layout +
 * Typography gates).
 *
 * Loads each built edition page in headless Chrome (no video render), and for every scene (timeline block) at its
 * first, middle and last frame reads the real boxes of every zone, text, picture and Pip (template/core/designprobe.js
 * __dp.layout()) and checks the plan's list:
 *   overlap     no two elements from different zones intersect; no text on any picture or on Pip; Pip off pictures
 *   zone        an element inside a [data-zone] box stays inside it
 *   safe        every element inside the safe area (16:9: 96 px sides; 9:16: x 90-990, nothing in the bottom band,
 *               text and Pip out of the right button strip)
 *   balance     centred recipes: |left − right margin| ≤ 2 % of the width; 9:16: every zone (or, on a page without
 *               zones, every text and picture) centred on x = 540 ± 10 px
 *   font        rendered size ≥ the plan's minimum (§5.3 small minimum) and every K.fitText fit passed
 *   typography  space/glyph ≥ 0.22, adjacent words ≥ 0.2 em apart, no negative letter-spacing, no text-stroke,
 *               ALL CAPS only for ≤ 2-word labels, fonts loaded (document.fonts.check)
 *   image       no empty image zone, no broken picture, no frame > 85 % one flat colour
 *   poster      posters and zone pictures fully visible (nothing clipped)
 * Every number is in config/design-gates.json (recipes, text_fit, typography, layout_check).
 * Writes one PASS/FAIL line per scene into RUN/index.md → ## QA (between layout-check markers), and the details plus
 * the failing frames and a contact sheet into ~/.cache/dailybrief/<run>/layout-check/ (plan §13.2).
 */

export type Verdict = "PASS" | "FAIL";
type Rect = [number, number, number, number];

export interface FrameIssue {
  check: string;
  detail: string;
}
export interface FrameResult {
  scene: string;
  /** first / middle / last frame of the scene, or line:<id> = the middle of a spoken line inside it */
  at: string;
  t: number;
  verdict: Verdict;
  issues: FrameIssue[];
  file?: string;
}
export interface SceneResult {
  scene: string;
  start: number;
  end: number;
  verdict: Verdict;
  frames: FrameResult[];
}
export interface EditionLayout {
  edition: string;
  verdict: Verdict;
  checked_at: string;
  scenes: SceneResult[];
}

const inter = (a: Rect, b: Rect, tol = 0): Rect | null => {
  const l = Math.max(a[0], b[0]), t = Math.max(a[1], b[1]), r = Math.min(a[2], b[2]), bt = Math.min(a[3], b[3]);
  return r - l > tol && bt - t > tol ? [l, t, r, bt] : null;
};
const areaOf = (a: Rect) => Math.max(0, a[2] - a[0]) * Math.max(0, a[3] - a[1]);
const inside = (a: Rect, b: Rect, tol = 1) => a[0] >= b[0] - tol && a[1] >= b[1] - tol && a[2] <= b[2] + tol && a[3] <= b[3] + tol;
const zr = (z: { x: number[]; y: number[] }): Rect => [z.x[0], z.y[0], z.x[1], z.y[1]];
const fmtR = (r: Rect) => `${Math.round(r[0])},${Math.round(r[1])}–${Math.round(r[2])},${Math.round(r[3])}`;
const short = (s: string, n = 40) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

export interface FrameContext {
  vertical: boolean;
  gates: any;
  /** share of the frame in its most common flat colour (null = not measured) */
  flat?: number | null;
  /** the camera is moving (a street pan, window.__moving(t)): the frame is mid-pan, so the safe-area, balance,
   *  empty-zone and fully-visible checks (which are about where things REST) are skipped; overlaps, fonts and
   *  typography are still checked on every moving frame */
  moving?: boolean;
}

/**
 * The §5.4 checks on one frame's probe data (designprobe __dp.layout()). Pure, so the tests can feed it boxes.
 * Pictures: blurred backdrop copies (a sharp copy of the same file on screen) still count for "text over picture"
 * (the plan: no text on a photo for any reason, including with a dark gradient) but not for picture-vs-picture,
 * safe-area or poster checks. Elements in a zone named "bg" (drawn scenery) are exempt from everything.
 */
export function evaluateFrame(info: any, ctx: FrameContext): FrameIssue[] {
  const g = ctx.gates;
  const R = g.recipes;
  const lc = g.layout_check || {};
  const ty = g.typography || {};
  const tf = g.text_fit || {};
  const fmt = ctx.vertical ? "short" : "long";
  const W = info.W, H = info.H;
  const tol = lc.intersect_px ?? 0;
  const issues: FrameIssue[] = [];
  const add = (check: string, detail: string) => issues.push({ check, detail });

  const texts = (info.texts || []).filter((t: any) => t.zone !== "bg" && !t.ticker);
  const pics = (info.pictures || []).filter((p: any) => p.zone !== "bg" && p.opacity >= 0.1);
  const sharp = pics.filter((p: any) => !p.backdrop);
  const pip: Rect | null = info.mascot ? info.mascot.rect : null;
  const zones: any[] = info.zones || [];

  // overlap: text vs pictures (any picture, blurred or not), text vs Pip, Pip vs pictures, pictures vs pictures
  for (const t of texts) {
    for (const p of pics) {
      const x = inter(t.rect, p.vis, tol);
      if (x) {
        add("overlap.text-picture", `"${short(t.text)}" (${t.zone || t.desc}) on picture ${path.basename(p.file || p.url || "")}${p.blur ? ` (blurred ${p.blur}px)` : ""}: ${Math.round(areaOf(x))} px² at ${fmtR(x)}`);
        break;
      }
    }
    if (pip) {
      const x = inter(t.rect, pip, tol);
      if (x) add("overlap.text-pip", `"${short(t.text)}" on Pip at ${fmtR(x)}`);
    }
  }
  if (pip)
    for (const p of sharp) {
      const x = inter(pip, p.vis, tol);
      if (x) {
        add("overlap.pip-picture", `Pip on picture ${path.basename(p.file || "")} at ${fmtR(x)}`);
        break;
      }
    }
  for (let i = 0; i < sharp.length; i++)
    for (let j = i + 1; j < sharp.length; j++) {
      const a = sharp[i], b = sharp[j];
      if (a.file === b.file) continue;
      // with zones: different zones may not touch; without zones: two different sharp, solid pictures may not stack
      const differ = a.zone && b.zone ? a.zone !== b.zone : a.opacity >= 0.5 && b.opacity >= 0.5 && a.blur < 8 && b.blur < 8;
      if (!differ) continue;
      const x = inter(a.vis, b.vis, tol);
      if (x) add("overlap.picture-picture", `${path.basename(a.file)} and ${path.basename(b.file)} overlap at ${fmtR(x)}`);
    }
  // texts of different zones
  for (let i = 0; i < texts.length; i++)
    for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i], b = texts[j];
      if (!a.zone || !b.zone || a.zone === b.zone) continue;
      const x = inter(a.rect, b.rect, tol);
      if (x) add("overlap.zones", `"${short(a.text, 24)}" (${a.zone}) and "${short(b.text, 24)}" (${b.zone}) at ${fmtR(x)}`);
    }

  // zone: elements stay inside their own zone box
  const zoneRect = new Map<string, Rect>();
  for (const z of zones) if (!zoneRect.has(z.zone)) zoneRect.set(z.zone, z.rect);
  for (const t of texts) {
    const zrect = t.zone ? zoneRect.get(t.zone) : null;
    if (zrect && !inside(t.rect, zrect)) add("zone.escape", `"${short(t.text)}" leaves zone ${t.zone} (${fmtR(t.rect)} vs ${fmtR(zrect)})`);
  }
  for (const z of zones) if (z.zone !== "bg" && !/hidden|clip/.test(z.overflow)) add("zone.overflow", `zone ${z.zone} is not overflow: hidden`);

  const mv = !!ctx.moving;
  // safe area
  const safe = zr(R[fmt].safe);
  const outside = (r: Rect) => !inside(r, safe, 0.5);
  if (!mv) for (const t of texts) {
    if (t.zone === "brand" && ctx.vertical) continue; // the brand mark lives in the 9:16 top band
    if (outside(t.rect)) add("safe.text", `"${short(t.text)}" at ${fmtR(t.rect)} outside the safe area ${fmtR(safe)}`);
  }
  if (!mv) for (const p of sharp) if (outside(p.vis)) add("safe.picture", `picture ${path.basename(p.file || "")} at ${fmtR(p.vis)} outside the safe area ${fmtR(safe)}`);
  if (!mv && pip && outside(pip)) add("safe.pip", `Pip at ${fmtR(pip)} outside the safe area ${fmtR(safe)}`);
  if (ctx.vertical && !mv) {
    const kc = R.short.keep_clear;
    const strip = zr(kc.right_strip), bottom = zr(kc.bottom), top = zr(kc.top);
    for (const t of texts) {
      if (inter(t.rect, strip)) add("safe.button-strip", `"${short(t.text)}" enters the right button strip (${fmtR(t.rect)})`);
      if (inter(t.rect, bottom)) add("safe.bottom-band", `"${short(t.text)}" in the bottom band (${fmtR(t.rect)})`);
      if (t.zone !== "brand" && inter(t.rect, top)) add("safe.top-band", `"${short(t.text)}" in the top band, which is for the brand mark only`);
    }
    if (pip && inter(pip, strip)) add("safe.button-strip", `Pip enters the right button strip (${fmtR(pip)})`);
  }

  // balance
  if (mv) {
    // where things rest is checked on the settled frames
  } else if (ctx.vertical) {
    const cx = R.short.centre_x ?? W / 2;
    const tolc = lc.short_centre_tol_px ?? 10;
    const off = (r: Rect) => (r[0] + r[2]) / 2 - cx;
    const named = zones.filter((z) => z.zone !== "bg" && z.zone !== "pip_walk");
    if (named.length) {
      for (const z of named) if (Math.abs(off(z.rect)) > tolc) add("balance.centre", `zone ${z.zone} centre ${Math.round((z.rect[0] + z.rect[2]) / 2)} px, not ${cx} ± ${tolc}`);
    } else {
      for (const t of texts) if (Math.abs(off(t.rect)) > tolc) add("balance.centre", `"${short(t.text)}" centre ${Math.round((t.rect[0] + t.rect[2]) / 2)} px, not ${cx} ± ${tolc}`);
      for (const p of sharp) if (Math.abs(off(p.vis)) > tolc) add("balance.centre", `picture ${path.basename(p.file || "")} centre ${Math.round((p.vis[0] + p.vis[2]) / 2)} px, not ${cx} ± ${tolc}`);
    }
  } else {
    const rcp = zones.find((z) => z.recipe)?.recipe;
    if (rcp && (R.long.centred || []).includes(rcp)) {
      // the drawn zone boxes (sign boards, picture frames) and everything in them; the brand mark and caption strip are not content
      const boxes: Rect[] = [...zones.filter((z) => !["brand", "caption", "bg", "pip_walk"].includes(z.zone)).map((z) => z.rect), ...texts.filter((t: any) => t.zone !== "brand" && t.zone !== "caption").map((t: any) => t.rect), ...sharp.map((p: any) => p.vis), ...(pip ? [pip] : [])];
      if (boxes.length) {
        const l = Math.min(...boxes.map((b) => b[0])), r = Math.max(...boxes.map((b) => b[2]));
        const diff = Math.abs(l - (W - r));
        if (diff > (lc.balance_max_frac ?? 0.02) * W) add("balance.margins", `${rcp}: left margin ${Math.round(l)} px vs right ${Math.round(W - r)} px (diff ${Math.round(diff)} > ${Math.round((lc.balance_max_frac ?? 0.02) * W)})`);
      }
    }
  }

  // font sizes and fits
  const minPx = tf[fmt]?.small?.min ?? (ctx.vertical ? 38 : 32);
  for (const t of texts) if (t.font < minPx - 0.5) add("font.size", `"${short(t.text)}" ${t.font} px < ${minPx} px`);
  for (const f of info.fitFails || []) add("font.fit", `"${short(f.text)}": ${f.reason}`);

  // typography (§6)
  const sr = ty.space_ratio_min ?? 0.22, gap = ty.word_gap_min_em ?? 0.2, capsMax = ty.caps_max_words ?? 2;
  for (const t of texts) {
    const y = t.typo;
    if (!y) continue;
    if (y.spaceRatio != null && y.words > 1 && y.spaceRatio < sr) add("type.space", `"${short(t.text)}" space/glyph ${y.spaceRatio} < ${sr} (${y.family})`);
    if (y.minGapEm != null && y.minGapEm < gap) add("type.word-gap", `"${short(t.text)}" words "${y.gapAt}" ${y.minGapEm} em apart < ${gap} em`);
    if (y.letterSpacing < 0) add("type.tracking", `"${short(t.text)}" letter-spacing ${y.letterSpacing} px (never negative)`);
    if (y.stroke > 0) add("type.stroke", `"${short(t.text)}" uses -webkit-text-stroke ${y.stroke} px`);
    if (y.caps && y.words > capsMax) add("type.caps", `"${short(t.text)}" is ALL CAPS with ${y.words} words (caps only for ≤ ${capsMax}-word labels)`);
    if (y.fontOk === false) add("type.font", `"${short(t.text)}" font ${y.family} not loaded`);
  }
  if (info.fonts) for (const [f, ok] of Object.entries(info.fonts)) if (!ok) add("type.font", `self-hosted font ${f} not loaded`);

  // pictures: empty image zones, broken pictures, flat frame
  if (!mv) for (const z of zones.filter((z) => /^image\d*$/.test(z.zone))) {
    const has = sharp.some((p: any) => inter(p.vis, z.rect) && areaOf(inter(p.vis, z.rect) as Rect) >= areaOf(z.rect) * 0.1);
    if (!has) add("image.empty", `zone ${z.zone} (${fmtR(z.rect)}) shows no picture`);
  }
  for (const b of info.broken || []) add("image.broken", `picture ${b.src} did not load (placeholder)`);
  if (ctx.flat != null && ctx.flat > (lc.flat_colour_max ?? 0.85)) add("image.flat", `${Math.round(ctx.flat * 100)} % of the frame is one flat colour (> ${Math.round((lc.flat_colour_max ?? 0.85) * 100)} %)`);

  // posters (and every picture placed in an image zone) fully visible
  const need = lc.poster_visible_min ?? 0.995;
  if (!mv) for (const p of sharp) {
    if (!(p.poster || (p.zone && /^image\d*$/.test(p.zone)))) continue;
    let vis = inter(p.rect, p.vis) as Rect | null;
    if (vis && p.box) vis = inter(vis, p.box);
    const share = vis ? areaOf(vis) / Math.max(1, areaOf(p.rect)) : 0;
    if (share < need) add("poster.clipped", `${p.poster ? "poster" : "picture"} ${path.basename(p.file || "")} shows ${Math.round(share * 1000) / 10} % of itself (cropped or cut)`);
  }
  return issues;
}

/** most common colour's share of a small RGB(A) buffer, 16 levels per channel */
export function flatShare(px: Uint8ClampedArray | number[], channels = 4): number {
  const counts = new Map<number, number>();
  let n = 0, best = 0;
  for (let i = 0; i + 2 < px.length; i += channels) {
    const k = ((px[i] >> 4) << 8) | ((px[i + 1] >> 4) << 4) | (px[i + 2] >> 4);
    const c = (counts.get(k) || 0) + 1;
    counts.set(k, c);
    if (c > best) best = c;
    n++;
  }
  return n ? best / n : 0;
}

/** scene times: first, middle and last frame of every timeline block, in time order; with lines, also the middle
 *  of every spoken line (an old template changes shots inside a block, so three frames would miss most of them) */
export function sceneTimes(tl: any, lines = true): Array<{ scene: string; start: number; end: number; times: Array<[string, number]> }> {
  const fps = tl.fps || 30;
  const f = 1 / fps;
  return Object.entries(tl.blocks as Record<string, any>)
    .map(([id, b]) => ({ id, start: +b.start, end: +b.end, lines: (b.lines || []) as any[] }))
    .filter((b) => b.end > b.start)
    .sort((a, b) => a.start - b.start)
    .map((b) => {
      const last = Math.max(b.start, Math.min(b.end, tl.duration) - f);
      const times: Array<[string, number]> = [["first", Math.min(b.start + f, last)], ["middle", (b.start + b.end) / 2], ["last", last]];
      if (lines) for (const l of b.lines) if (l.end > l.start) times.push([`line:${l.id}`, Math.min(last, Math.max(b.start + f, (l.start + l.end) / 2))]);
      times.sort((p, q) => p[1] - q[1]);
      return { scene: b.id, start: b.start, end: b.end, times };
    });
}

export function cacheDirFor(runDir: string): string {
  return path.join(require("./runfolder.js").cacheRoot(), path.basename(path.resolve(runDir)), "layout-check");
}

/** the flat-colour share of a small JPEG, measured in the page (no image library in node) */
async function flatInPage(br: Browser, jpg: Buffer): Promise<number | null> {
  const src = "data:image/jpeg;base64," + jpg.toString("base64");
  return br.eval(
    `(async () => { const im = new Image(); im.src = ${JSON.stringify(src)}; await im.decode(); const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext("2d"); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; const m = new Map(); let n = 0, b = 0; for (let i = 0; i < d.length; i += 4) { const k = ((d[i] >> 4) << 8) | ((d[i+1] >> 4) << 4) | (d[i+2] >> 4); const v = (m.get(k) || 0) + 1; m.set(k, v); if (v > b) b = v; n++; } return n ? b / n : null; })()`,
    true
  );
}

export async function checkLayoutEdition(edDir: string, o: { edition?: string; gates?: any; framesDir?: string; lines?: boolean } = {}): Promise<EditionLayout> {
  const gates = o.gates || loadGates();
  const page = loadPage(edDir);
  const fmt = page.brief.format || "long";
  const vertical = fmt === "short" || fmt === "reel";
  const W = vertical ? 1080 : 1920, H = vertical ? 1920 : 1080;
  const probe = fs.readFileSync(path.join(TEMPLATE_DIR, "core", "designprobe.js"), "utf-8");
  const scenes: SceneResult[] = [];
  const br = new Browser();
  await br.start(W, H);
  try {
    await br.open(path.join(edDir, "index.html"));
    await br.eval(probe);
    await br.eval("window.__dp.init()", true);
    // a street theme pans the camera between stations: add the middle of every pan to its scene's frames
    const pans: Array<[number, number]> = (await br.eval("window.__pans || []")) || [];
    for (const s of sceneTimes(page.timeline, o.lines !== false)) {
      const frames: FrameResult[] = [];
      for (const [a, b] of pans) if (a >= s.start - 1e-3 && a < s.end) s.times.push([`pan`, (a + b) / 2]);
      s.times.sort((p, q) => p[1] - q[1]);
      for (const [at, t] of s.times) {
        const small = await br.smallShot(t, 0.1);
        const flat = await flatInPage(br, small).catch(() => null);
        const info = await br.eval("window.__dp.layout()");
        const moving = !!(await br.eval(`window.__moving ? window.__moving(${t}) : false`));
        const issues = evaluateFrame(info, { vertical, gates, flat, moving });
        const fr: FrameResult = { scene: s.scene, at: moving ? at + " (moving)" : at, t: Math.round(t * 1000) / 1000, verdict: issues.length ? "FAIL" : "PASS", issues };
        if (issues.length && o.framesDir) {
          fs.mkdirSync(o.framesDir, { recursive: true });
          const f = path.join(o.framesDir, `${o.edition || path.basename(edDir)}-${s.scene}-${at}.jpg`.replace(/[^\w.-]+/g, "_"));
          fs.writeFileSync(f, await br.shot(t, "jpeg"));
          fr.file = f;
        }
        frames.push(fr);
      }
      scenes.push({ scene: s.scene, start: s.start, end: s.end, verdict: frames.some((f) => f.verdict === "FAIL") ? "FAIL" : "PASS", frames });
    }
  } finally {
    await br.stop();
  }
  return { edition: o.edition || path.basename(edDir), verdict: scenes.some((s) => s.verdict === "FAIL") || !scenes.length ? "FAIL" : "PASS", checked_at: new Date().toISOString(), scenes };
}

/** one line per scene: `en · hook · FAIL · overlap.text-picture ×3, type.caps ×1 (first: "…")` */
export function sceneLines(r: EditionLayout): string[] {
  return r.scenes.map((s) => {
    if (s.verdict === "PASS") return `| ${r.edition} | ${s.scene} | PASS | ${s.frames.length} frames |`;
    const counts = new Map<string, number>();
    for (const f of s.frames) for (const i of f.issues) counts.set(i.check, (counts.get(i.check) || 0) + 1);
    const first = s.frames.flatMap((f) => f.issues.map((i) => `${f.at}: ${i.detail}`))[0] || "";
    const what = [...counts].map(([k, n]) => `${k} ×${n}`).join(", ");
    return `| ${r.edition} | ${s.scene} | FAIL | ${what}; ${first.replace(/\|/g, "/")} |`;
  });
}

/** put a marked block under `## <section>` in index.md (creates the section, replaces an older copy, keeps the rest) */
export function upsertBlock(md: string, section: string, marker: string, block: string): string {
  const S = `<!-- ${marker}:start -->`, E = `<!-- ${marker}:end -->`;
  const body = `${S}\n${block.trim()}\n${E}`;
  if (md.includes(S) && md.includes(E)) return md.slice(0, md.indexOf(S)) + body + md.slice(md.indexOf(E) + E.length);
  const m = new RegExp(`^## ${section}[^\\n]*\\n`, "m").exec(md);
  if (m) return md.slice(0, m.index + m[0].length) + "\n" + body + "\n" + md.slice(m.index + m[0].length);
  return (md.trimEnd() ? md.trimEnd() + "\n\n" : "") + `## ${section}\n\n` + body + "\n";
}

const START = "<!-- layout-check:start -->";
const END = "<!-- layout-check:end -->";
/** put the layout block under `## QA` in index.md (creates the section, keeps everything else) */
export function upsertQa(md: string, block: string): string {
  const body = `${START}\n${block.trim()}\n${END}`;
  if (md.includes(START) && md.includes(END)) return md.slice(0, md.indexOf(START)) + body + md.slice(md.indexOf(END) + END.length);
  const m = /^## QA[^\n]*\n/m.exec(md);
  if (m) return md.slice(0, m.index + m[0].length) + "\n" + body + "\n" + md.slice(m.index + m[0].length);
  return (md.trimEnd() ? md.trimEnd() + "\n\n" : "") + "## QA\n\n" + body + "\n";
}

export async function checkLayout(target: string, o: { editions?: string[]; shots?: boolean } = {}): Promise<{ ok: boolean; results: EditionLayout[]; shots: ShotResult[]; index: string | null; cache: string; summary: string }> {
  const dir = path.resolve(expandHome(target));
  const single = fs.existsSync(path.join(dir, "data.js")) && fs.existsSync(path.join(dir, "index.html"));
  const runDir = single ? path.dirname(dir) : dir;
  const cache = cacheDirFor(single ? dir : runDir);
  const eds = single ? [path.basename(dir)] : (o.editions?.length ? o.editions : editionsOnDisk(runDir)).filter((ed) => fs.existsSync(path.join(runDir, ed, "data.js")));
  if (!eds.length) throw new Error(`check-layout: no built edition (data.js + index.html) in ${dir}; build one with a preview or stills render`);
  fs.mkdirSync(cache, { recursive: true });
  const results: EditionLayout[] = [];
  const shots: ShotResult[] = [];
  for (const ed of eds) {
    const edDir = single ? dir : path.join(runDir, ed);
    log("check-layout", `${ed} …`);
    const r = await checkLayoutEdition(edDir, { edition: ed, framesDir: path.join(cache, "frames") });
    writeJsonAtomic(path.join(cache, `${ed}.json`), r);
    results.push(r);
    // news plan §7: the shot-list part of the same check
    if (o.shots !== false) {
      log("check-layout", `${ed} shot list …`);
      const sr = await checkShotsEdition(edDir, { edition: ed, runDir });
      writeJsonAtomic(path.join(cache, `${ed}.shots.json`), sr);
      shots.push(sr);
    }
  }
  // contact sheet of failing frames (plain HTML next to the frames)
  const fails = results.flatMap((r) => r.scenes.flatMap((s) => s.frames.filter((f) => f.file).map((f) => ({ ed: r.edition, f }))));
  writeTextAtomic(
    path.join(cache, "contact-sheet.html"),
    `<!doctype html><meta charset="utf-8"><title>layout check: failing frames</title><style>body{font:14px sans-serif;background:#111;color:#eee}figure{display:inline-block;width:480px;margin:6px;vertical-align:top}img{width:100%}figcaption{font-size:12px}</style>\n` +
      fails.map(({ ed, f }) => `<figure><img src="frames/${path.basename(f.file!)}"><figcaption>${ed} · ${f.scene} · ${f.at} (${f.t}s)<br>${f.issues.slice(0, 4).map((i) => i.detail.replace(/</g, "&lt;")).join("<br>")}</figcaption></figure>`).join("\n")
  );
  const layoutOk = results.every((r) => r.verdict === "PASS");
  const shotsOk = shots.every((r) => r.verdict === "PASS");
  const ok = layoutOk && shotsOk;
  const nScenes = results.reduce((a, r) => a + r.scenes.length, 0);
  const nFail = results.reduce((a, r) => a + r.scenes.filter((s) => s.verdict === "FAIL").length, 0);
  const summary =
    `${ok ? "PASS" : "FAIL"}: layout ${nScenes - nFail}/${nScenes} scenes pass (${results.map((r) => `${r.edition} ${r.verdict}`).join(", ")})` +
    (shots.length ? `; shot list ${shots.map((r) => `${r.edition} ${r.verdict}${r.verdict === "FAIL" ? ` (${r.rules.filter((x) => x.verdict === "FAIL").map((x) => x.id).join(", ")})` : ""}`).join(", ")}` : "");
  const block = [
    `### Layout check (\`video-maker check-layout\`, ${new Date().toISOString().slice(0, 16).replace("T", " ")})`,
    "",
    `**${summary}.** Failing frames: \`${path.join(cache, "contact-sheet.html")}\`. A full render is blocked until every line passes.`,
    "",
    "| edition | scene | verdict | what |",
    "|---|---|---|---|",
    ...results.flatMap(sceneLines),
    ...shots.flatMap(shotLines),
  ].join("\n");
  let index: string | null = null;
  if (!single) {
    index = path.join(runDir, "index.md");
    writeTextAtomic(index, upsertQa(fs.existsSync(index) ? fs.readFileSync(index, "utf-8") : "", block));
  } else writeTextAtomic(path.join(cache, "qa.md"), block + "\n");
  return { ok, results, shots, index, cache, summary };
}
