import { gapStatus } from "./gaps.js";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import * as vm from "vm";
import { spawnSync } from "child_process";
import { Browser } from "./capture.js";
import { stillPlan } from "./pipeline.js";
import { waitForRoom } from "./health.js";
import { editionsOnDisk, releaseRenderLock, renderLockHolder, tryRenderLock, writeJsonAtomic, writeTextAtomic } from "./runstate.js";
import { findSourceNames, loadGates, sourceNames, SourceName } from "./sourcenames.js";
import { scriptSourceHits } from "./evidence.js";
import { thumbSlots } from "./thumbs.js";
import { ENGINE_ROOT, PYTHON_DIR, TEMPLATE_DIR, expandHome, log } from "./util.js";

/**
 * `video-maker design-check RUN [--edition ed]` (docs/FIX_PLAN.md build step 1, "Checks first").
 *
 * Loads each built edition page in headless Chrome (the same page the render uses; no video is rendered), takes
 * stills (the engine's still list + the middle of spoken lines), reads the layout from the page (designprobe.js),
 * samples the mascot and the pictures every 0.5 s of the timeline, and measures pixels with OpenCV
 * (python/design_check.py: faces, brightness, contrast, sharpness). Every check reports the measured value next to
 * its threshold (config/design-gates.json). A check that cannot measure says NOT-MEASURABLE; it never passes.
 * Writes <edition>/design-check.json, <edition>/design.json (the design fingerprint) and qa/design-check.md.
 */

export type DVerdict = "PASS" | "FAIL" | "WARNING" | "NOT-MEASURABLE";
export interface DCheck {
  id: string;
  label: string;
  verdict: DVerdict;
  measured: string;
  threshold: string;
  detail?: string;
  where?: string[];
}
type Rect = [number, number, number, number];

const VISION_PY = path.join(PYTHON_DIR, ".venv", "bin", "python");
const FACE_MODEL = path.join(PYTHON_DIR, "models", "face_detection_yunet_2023mar.onnx");

/* ------------------------------------------------------------------ small helpers */

const pct = (x: number, d = 0) => `${(x * 100).toFixed(d)}%`;
const r1 = (x: number) => Math.round(x * 10) / 10;
const inter = (a: Rect, b: Rect): Rect | null => {
  const l = Math.max(a[0], b[0]), t = Math.max(a[1], b[1]), r = Math.min(a[2], b[2]), bt = Math.min(a[3], b[3]);
  return r > l && bt > t ? [l, t, r, bt] : null;
};
const areaOf = (a: Rect) => Math.max(0, a[2] - a[0]) * Math.max(0, a[3] - a[1]);
const worst = (vs: DVerdict[]): DVerdict => (vs.includes("FAIL") ? "FAIL" : vs.includes("NOT-MEASURABLE") ? "NOT-MEASURABLE" : vs.includes("WARNING") ? "WARNING" : "PASS");

export function loadPage(edDir: string): any {
  const file = path.join(edDir, "data.js");
  if (!fs.existsSync(file)) throw new Error(`${file} missing: build the edition first (a preview or stills render builds the page)`);
  const ctx: any = { window: {}, location: { search: "" } };
  vm.runInNewContext(fs.readFileSync(file, "utf-8"), ctx, { filename: file, timeout: 5000 });
  const d = ctx.window.__DATA;
  if (!d?.brief || !d?.timeline) throw new Error(`${file} has no brief/timeline`);
  return JSON.parse(JSON.stringify(d));
}

const isVertical = (ed: string) => /-(short|reel)$/.test(ed);

/** base theme of a template (follows theme.json "extends") */
export function baseTheme(name: string): string {
  let cur = name;
  for (let i = 0; i < 6; i++) {
    const f = path.join(TEMPLATE_DIR, "themes", cur, "theme.json");
    if (!fs.existsSync(f)) break;
    let ext = "";
    try {
      ext = JSON.parse(fs.readFileSync(f, "utf-8")).extends || "";
    } catch {}
    if (!ext) break;
    cur = ext;
  }
  return cur;
}

/** front matter of script.md (lower-case keys) */
function scriptMeta(runDir: string): Record<string, string> {
  const f = path.join(runDir, "script.md");
  const meta: Record<string, string> = {};
  if (!fs.existsSync(f)) return meta;
  const m = fs.readFileSync(f, "utf-8").replace(/\r/g, "").match(/^---\n([\s\S]*?)\n---/);
  for (const ln of m ? m[1].split("\n") : []) {
    const x = ln.match(/^\s*([\w-]+)\s*:\s*(.*?)\s*(?:\s#(?:\s.*)?)?$/); // same as script.ts (a trailing "  # note" is a comment)
    if (x) meta[x[1].toLowerCase().replace(/-/g, "_")] = x[2].replace(/^["']|["']$/g, "");
  }
  return meta;
}

/* ------------------------------------------------------------------ hero */

export interface Hero {
  name: string;
  how: string; // "script hero:" | "inferred from the title"
  pictures: string[]; // picture numbers / slots
  files: string[]; // absolute paths
  why?: string;
}

/**
 * The hero is the title's subject. Named by `hero: Name | 3, 7` in script.md (picture numbers optional); without
 * it, the title text before " vs " or ":" ("King vs Doomsday: …" → King), marked inferred. The hero's pictures are
 * the numbers given, else images/hero.* , else every manifest picture whose subject names the hero (not "Original
 * graphic" cards).
 */
export function findHero(runDir: string, edDir: string, images: Record<string, any>, brief: any): Hero {
  const meta = scriptMeta(runDir);
  let name = "";
  let how = "script hero:";
  let nums: string[] = [];
  if (meta.hero || brief.hero) {
    const [n, list] = String(meta.hero || brief.hero).split("|");
    name = n.trim();
    nums = (list || "").split(/[,\s]+/).filter((x) => /^\d+$/.test(x));
  } else {
    how = "inferred from the title (add hero: to script.md to name it)";
    const t = String(meta.title || brief.title || brief.topic || "");
    name = t.split(/\s+vs\.?\s+|:|\||\?|—|–/i)[0].trim();
  }
  const fileOf = (k: string) => (images[k]?.src ? path.resolve(edDir, images[k].src) : null);
  let pictures: string[] = [];
  if (nums.length) pictures = nums.filter((k) => images[k]);
  if (!pictures.length) {
    for (const f of ["hero.jpg", "hero.png", "hero.webp"]) if (fs.existsSync(path.join(runDir, "images", f))) return { name, how, pictures: [f], files: [path.join(runDir, "images", f)] };
  }
  if (!pictures.length && name) {
    const mf = path.join(runDir, "images", "manifest.json");
    let man: any[] = [];
    try {
      const m = JSON.parse(fs.readFileSync(mf, "utf-8"));
      man = Array.isArray(m) ? m : m.images || [];
    } catch {}
    const words = name.toLowerCase().split(/\s+/).filter(Boolean);
    const re = new RegExp(`(^|[^a-z0-9])${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+")}(?![a-z0-9])`, "i");
    pictures = man.filter((x) => x && re.test(String(x.subject || "")) && !/^original graphic/i.test(String(x.subject || "")) && images[String(x.n)]).map((x) => String(x.n));
  }
  const files = pictures.map(fileOf).filter((x): x is string => !!x);
  return { name, how, pictures, files, why: files.length ? undefined : `no picture of "${name}" in this run (images/manifest.json subjects, script hero: numbers or images/hero.jpg)` };
}

/* ------------------------------------------------------------------ fingerprint */

export interface Fingerprint {
  run: string;
  edition: string;
  format: "long" | "short";
  derived: string; // "page" (this check) | "static" (rebuilt from an old run's files)
  parts: { kits: string; background: string; mascot_motion: string; transitions: string; fonts: string; hook: string };
  kits: Array<{ block: string; kit: string; s: number }>;
}

function fontPair(edDir: string): string {
  const css = (f: string) => (fs.existsSync(path.join(edDir, f)) ? fs.readFileSync(path.join(edDir, f), "utf-8") : "");
  const theme = css("theme.css");
  const all = css("base.css") + "\n" + theme;
  const count = new Map<string, number>();
  for (const m of theme.matchAll(/font-family:\s*var\((--f-[\w-]+)\)/g)) count.set(m[1], (count.get(m[1]) || 0) + 1);
  const top = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([v]) => {
    let fam = v;
    for (const m of all.matchAll(new RegExp(`${v}:\\s*"([^"]+)"`, "g"))) fam = m[1]; // last definition wins
    return fam;
  });
  return top.join(" + ") || "base fonts";
}

function hookKind(brief: any): string {
  const t = String(brief.hook?.[0]?.text || "").replace(/\*\*/g, "");
  if (/^\W*[$₹€£]?\d/.test(t) || /\*\*[^*]*\d/.test(String(brief.hook?.[0]?.text || ""))) return "number-led";
  if (/\?\s*$/.test(t)) return "question";
  return "statement";
}

/** the 6-part design fingerprint of a built edition (from what the engine used: page data, theme chain, CSS) */
export function fingerprintOf(runDir: string, ed: string, page?: any): Fingerprint {
  const edDir = path.join(runDir, ed);
  const d = page || loadPage(edDir);
  const b = d.brief;
  const vertical = isVertical(ed);
  const engine = vertical ? "vertical" : baseTheme(b.theme?.template || "premiere");
  const template = vertical ? "vertical" : b.theme?.template || engine;
  // no scene kits exist yet (template/scenes/ is build step 7): every block is drawn by the theme's own code, so
  // the whole video is one "kit"; the section layout (numbers, twist, profile, …) is listed beside it for the record
  const kits = Object.entries(d.timeline.blocks as Record<string, any>).map(([id, blk]) => {
    const m = /^sec-(\d+)$/.exec(id);
    const kind = m ? b.sections?.[Number(m[1])]?.kind : "";
    return { block: id + (kind ? ` (${kind})` : ""), kit: fs.existsSync(path.join(TEMPLATE_DIR, "scenes")) && blk.kit ? String(blk.kit) : `theme:${template}`, s: Math.max(0, blk.end - blk.start) };
  });
  const order = kits.map((k) => k.kit).filter((k, i, a) => a[i - 1] !== k);
  const st = b.style || {};
  return {
    run: path.basename(runDir),
    edition: ed,
    format: vertical ? "short" : "long",
    derived: page ? "page" : "static",
    parts: {
      kits: order.join(" > "),
      background: `${engine}|bg${st.bg ?? "?"}`,
      mascot_motion: `${engine}:template-placed`,
      transitions: [...(st.transitions || [])].sort().join(","),
      fonts: fontPair(edDir),
      hook: `${engine}|${st.reveal || "?"}|${hookKind(b)}`,
    },
    kits,
  };
}

/** the last N other runs of the same format (design.json if written, else derived from their files) */
function pastFingerprints(runDir: string, ed: string, n: number): Fingerprint[] {
  const out: Array<{ t: number; fp: Fingerprint }> = [];
  // sibling run folders, each read from its work dir when it has one (news plan §13)
  for (const dir of (require("./runfolder.js") as typeof import("./runfolder.js")).siblingRuns(runDir)) {
    const edDir = path.join(dir, isVertical(ed) ? "en-short" : "en");
    const dj = path.join(edDir, "design.json");
    try {
      if (fs.existsSync(dj)) out.push({ t: fs.statSync(dj).mtimeMs, fp: JSON.parse(fs.readFileSync(dj, "utf-8")) });
      else if (fs.existsSync(path.join(edDir, "data.js"))) {
        const t = fs.existsSync(path.join(edDir, "video.mp4")) ? fs.statSync(path.join(edDir, "video.mp4")).mtimeMs : fs.statSync(path.join(edDir, "data.js")).mtimeMs;
        out.push({ t, fp: fingerprintOf(dir, path.basename(edDir)) });
      }
    } catch {
      /* an unreadable old run is skipped */
    }
  }
  return out.sort((a, b) => b.t - a.t).slice(0, n).map((x) => x.fp);
}

/* ------------------------------------------------------------------ hard-coded mascot positions */

/** mascot placement calls with fixed numbers in the theme code this edition runs (no solver chooses the spot) */
export function hardcodedMascot(edDir: string): { calls: string[]; files: string[] } {
  const calls: string[] = [];
  const files: string[] = [];
  for (const f of ["theme.js", "kit.js"]) {
    const p = path.join(edDir, f);
    if (!fs.existsSync(p)) continue;
    files.push(f);
    fs.readFileSync(p, "utf-8").split("\n").forEach((ln, i) => {
      for (const m of ln.matchAll(/\b((?:host|vhost|H|K|pip|mascot|owl|\w+\.owl))\.place\(([^;]*)/g)) {
        if (/mascotSpot|solver|spot\(/i.test(m[2])) continue;
        calls.push(`${f}:${i + 1} ${m[1]}.place(${m[2].slice(0, 50).trim()}`);
      }
    });
  }
  return { calls, files };
}

/** the same scan over every template (for the record: how much is left to move to the solver) */
function hardcodedTemplates(): Record<string, number> {
  const out: Record<string, number> = {};
  const walk = (dir: string) => {
    for (const f of fs.readdirSync(dir)) {
      const p = path.join(dir, f);
      if (fs.statSync(p).isDirectory()) walk(p);
      else if (f.endsWith(".js")) {
        const n = (fs.readFileSync(p, "utf-8").match(/\b(?:host|vhost|H|K|pip|mascot|owl|\w+\.owl)\.place\((?![^;]*(mascotSpot|solver))/g) || []).length;
        if (n) out[path.relative(TEMPLATE_DIR, p)] = n;
      }
    }
  };
  walk(TEMPLATE_DIR);
  return out;
}

/* ------------------------------------------------------------------ browser pass */

interface StillData {
  name: string;
  t: number;
  shot: string;
  notext: string;
  info: any;
}

async function browserPass(edDir: string, page: any, vertical: boolean, gates: any, work: string): Promise<{ stills: StillData[]; samples: any[] }> {
  const W = vertical ? 1080 : 1920;
  const H = vertical ? 1920 : 1080;
  const tl = page.timeline;
  const dur = tl.duration;
  const base = stillPlan(page.brief, tl, vertical).map(([n, t]) => [n, t] as [string, number]);
  const max = vertical ? gates.stills.max_stills_short : gates.stills.max_stills_long;
  const lines: Array<[string, number]> = [];
  for (const [id, blk] of Object.entries(tl.blocks as Record<string, any>))
    (blk.lines || []).forEach((l: any) => lines.push([`L-${id}-${l.id}`, (l.start + l.end) / 2]));
  const room = Math.max(0, max - base.length);
  const extra = lines.length <= room ? lines : Array.from({ length: room }, (_, i) => lines[Math.floor(((i + 0.5) * lines.length) / room)]);
  const plan = [...base, ...extra]
    .map(([n, t]) => [n.replace(/[^\w.-]+/g, "_"), Math.min(Math.max(0, t), dur - 0.05)] as [string, number])
    .sort((a, b) => a[1] - b[1]);

  const probe = fs.readFileSync(path.join(TEMPLATE_DIR, "core", "designprobe.js"), "utf-8");
  const br = new Browser();
  await br.start(W, H);
  const stills: StillData[] = [];
  const samples: any[] = [];
  try {
    await br.open(path.join(edDir, "index.html"));
    await br.eval(probe);
    await br.eval("window.__dp.init()", true);
    for (const [name, t] of plan) {
      const shot = path.join(work, `${name}.png`);
      const notext = path.join(work, `${name}.notext.png`);
      fs.writeFileSync(shot, await br.shot(t, "png"));
      const info = await br.eval("window.__dp.still()");
      await br.eval("window.__dp.hideText(true)");
      fs.writeFileSync(notext, await br.shot(t, "png"));
      await br.eval("window.__dp.hideText(false)");
      stills.push({ name, t, shot, notext, info });
    }
    const step = gates.stills.sample_every_s;
    for (let t = 0; t < dur; t += step) {
      const s = await br.eval(`(async () => { await window.__seek(${t.toFixed(3)}); return window.__dp.sample(); })()`, true);
      samples.push({ t, ...s });
    }
  } finally {
    await br.stop();
  }
  return { stills, samples };
}

function runVision(req: any): any {
  if (!fs.existsSync(VISION_PY))
    throw new Error(`design-check needs the vision venv: ${VISION_PY} is missing. Create it: ~/.local/bin/uv venv ${path.join(PYTHON_DIR, ".venv")} && ~/.local/bin/uv pip install --python ${VISION_PY} -r ${path.join(PYTHON_DIR, "requirements-vision.txt")}`);
  if (!fs.existsSync(FACE_MODEL)) throw new Error(`design-check needs the face model ${FACE_MODEL} (face_detection_yunet_2023mar.onnx from github.com/opencv/opencv_zoo)`);
  const r = spawnSync("nice", ["-n", "10", VISION_PY, path.join(PYTHON_DIR, "design_check.py")], { input: JSON.stringify(req), maxBuffer: 256 * 1024 * 1024, encoding: "utf-8" });
  if (r.status !== 0) throw new Error(`python/design_check.py failed: ${(r.stderr || r.error?.message || "").trim().slice(0, 600)}`);
  return JSON.parse(r.stdout);
}

/* ------------------------------------------------------------------ the checks */

export interface EditionResult {
  edition: string;
  verdict: DVerdict;
  checked_at: string;
  stills: Array<{ name: string; t: number; file: string; verdict: DVerdict; notes: string[]; measured?: any }>;
  checks: DCheck[];
  hero: Hero;
  fingerprint: Fingerprint;
}

export async function checkEdition(runDir: string, ed: string, gates = loadGates()): Promise<EditionResult> {
  const edDir = path.join(runDir, ed);
  const page = loadPage(edDir);
  const vertical = isVertical(ed);
  const W = vertical ? 1080 : 1920;
  const H = vertical ? 1920 : 1080;
  const dur = page.timeline.duration;
  const images = page.images || {};
  const outDir = path.join(edDir, "design-check");
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "design-check-"));
  const checks: DCheck[] = [];
  const perStill = new Map<string, { verdicts: DVerdict[]; notes: string[] }>();
  const measures = new Map<string, any>(); // per still: the raw measurements, kept in design-check.json
  const note = (still: string, v: DVerdict, msg: string) => {
    const s = perStill.get(still) || { verdicts: [], notes: [] };
    s.verdicts.push(v);
    if (v !== "PASS") s.notes.push(`${v}: ${msg}`);
    perStill.set(still, s);
  };
  const hero = findHero(runDir, edDir, images, page.brief);

  let pass: { stills: StillData[]; samples: any[] };
  try {
    log("CHECK", `[${ed}] design-check: loading the page, taking stills and sampling every ${gates.stills.sample_every_s}s`);
    pass = await browserPass(edDir, page, vertical, gates, work);

    // ---------- pixels (python)
    // pictures that can be covered or need to be sharp: not a blurred backdrop, big enough, file known
    const cands = (st: StillData) => (st.info.pictures || []).filter((p: any) => !p.backdrop && p.blur < gates.backdrop.min_blur_px && p.area >= gates.overlap.min_picture_area && fs.existsSync(p.file));
    const faceFiles = [...new Set([...pass.stills.flatMap((s) => cands(s).map((p: any) => p.file)), ...hero.files])].filter((f) => fs.existsSync(f));
    const textBoxes = (st: StillData) => (st.info.texts || []).filter((x: any) => x.opacity >= 0.9);
    const vision = runVision({
      face_model: FACE_MODEL,
      face_score: gates.overlap.face_score_min,
      face_min_px: gates.overlap.face_min_px,
      bg_percentile: gates.contrast.background_percentile,
      jpeg_dir: outDir,
      files: faceFiles,
      stills: pass.stills.map((s) => ({
        name: s.name,
        shot: s.shot,
        notext: s.notext,
        texts: textBoxes(s).map((x: any) => x.rect),
        pictures: cands(s).map((p: any) => ({ file: p.file, rect: p.rect, vis: p.vis })),
      })),
    });
    const vById = new Map<string, any>(vision.stills.map((v: any) => [v.name, v]));
    // the pixel result of each candidate picture; a picture the frame does not really show (another layer covers
    // it: correlation with the file under min_visible_ncc) is left out of the overlap checks
    for (const st of pass.stills) {
      const v = vById.get(st.name);
      cands(st).forEach((p: any, i: number) => (p.px = v?.pictures?.[i] || null));
      measures.set(st.name, {
        brightness: v?.brightness ?? null,
        mascot_height: st.info.mascot ? Math.round(st.info.mascot.h * 1000) / 1000 : null,
        pictures: (st.info.pictures || []).map((p: any) => ({ file: path.relative(runDir, p.file), area: Math.round(p.area * 1000) / 1000, blur: p.blur, backdrop: p.backdrop, sharpness: p.px?.ratio ?? null, visible_tiles: p.px?.visible ?? null })),
        texts: (st.info.texts || []).filter((x: any) => x.opacity >= 0.5).map((x: any) => ({ text: x.text.slice(0, 40), rect: x.rect, font: x.font })),
        contrast: textBoxes(st).map((x: any, i: number) => ({ text: x.text.slice(0, 40), ratio: v?.texts?.[i]?.ratio ?? null, ...(v?.texts?.[i]?.error ? { error: v.texts[i].error } : {}) })),
      });
    }
    const pics = (st: StillData) => cands(st).filter((p: any) => !(p.px && typeof p.px.visible === "number" && p.px.visible < gates.overlap.min_visible_tiles));
    const facesOf = (file: string): number[][] => (Array.isArray(vision.faces[file]) ? vision.faces[file] : []);

    // ---------- overlap: text vs faces and picture centres
    {
      const tol = gates.overlap.tolerance_px;
      const cf = gates.overlap.centre_fraction;
      let worstFace = 0, worstCentre = 0;
      const where: string[] = [];
      let faceSeen = 0;
      for (const st of pass.stills) {
        const texts = (st.info.texts || []).filter((x: any) => x.opacity >= 0.5);
        for (const p of pics(st)) {
          const [pl, pt, pr, pb] = p.rect as Rect;
          const vis = p.vis as Rect;
          // centre area of the picture as it is visible
          const cw = (vis[2] - vis[0]) * cf, ch = (vis[3] - vis[1]) * cf;
          const centre: Rect = [vis[0] + ((vis[2] - vis[0]) - cw) / 2, vis[1] + ((vis[3] - vis[1]) - ch) / 2, vis[0] + ((vis[2] - vis[0]) + cw) / 2, vis[1] + ((vis[3] - vis[1]) + ch) / 2];
          const faces = facesOf(p.file).map((f) => inter([pl + f[0] * (pr - pl), pt + f[1] * (pb - pt), pl + f[2] * (pr - pl), pt + f[3] * (pb - pt)], vis)).filter((x): x is Rect => !!x);
          faceSeen += faces.length;
          for (const tx of texts) {
            const box = tx.rect as Rect;
            for (const f of faces) {
              const i = inter(box, f);
              if (i && i[2] - i[0] > tol && i[3] - i[1] > tol) {
                const a = areaOf(i) / areaOf(f);
                worstFace = Math.max(worstFace, a);
                where.push(`${st.name}: "${tx.text.slice(0, 30)}" covers ${pct(a)} of a face in ${path.basename(p.file)}`);
                note(st.name, "FAIL", `text "${tx.text.slice(0, 24)}" over a face (${pct(a)} of it)`);
              }
            }
            const i = inter(box, centre);
            if (i && i[2] - i[0] > tol && i[3] - i[1] > tol) {
              const a = areaOf(i) / areaOf(centre);
              worstCentre = Math.max(worstCentre, a);
              where.push(`${st.name}: "${tx.text.slice(0, 30)}" covers ${pct(a)} of the centre of ${path.basename(p.file)}`);
              note(st.name, "FAIL", `text "${tx.text.slice(0, 24)}" over the centre of picture ${path.basename(p.file)} (${pct(a)})`);
            }
          }
        }
      }
      checks.push({ id: "overlap.face", label: "Text over a face", verdict: worstFace > 0 ? "FAIL" : "PASS", measured: worstFace > 0 ? `${pct(worstFace)} of a face covered (worst)` : `no text on any of ${faceSeen} faces found`, threshold: `no overlap over ${tol} px`, where: where.filter((w) => /face/.test(w)).slice(0, 12) });
      checks.push({ id: "overlap.picture", label: "Text over the centre 50% of a picture", verdict: worstCentre > 0 ? "FAIL" : "PASS", measured: worstCentre > 0 ? `${pct(worstCentre)} of a picture's centre covered (worst); ${where.filter((w) => /centre/.test(w)).length} text boxes` : "none", threshold: `no overlap over ${tol} px`, where: where.filter((w) => /centre/.test(w)).slice(0, 12) });
    }

    // ---------- 9:16 centring and safe areas
    if (vertical) {
      const c = gates.centring_9x16;
      const sa = gates.safe_areas_9x16;
      let maxOff = 0, maxDiff = 0;
      const where: string[] = [];
      const saWhere: string[] = [];
      for (const st of pass.stills) {
        type Item = { r: Rect; what: string };
        const items: Item[] = (st.info.texts || []).filter((x: any) => x.opacity >= 0.5 && !x.ticker).map((x: any) => ({ r: x.rect as Rect, what: `"${x.text.slice(0, 24)}"` }));
        if (st.info.mascot) items.push({ r: st.info.mascot.rect, what: "mascot" });
        // rows: boxes that share at least half of the smaller height
        const rows: Item[][] = [];
        for (const it of items.filter((x) => x.r[3] > sa.top_margin_bottom).sort((a, b) => a.r[1] - b.r[1])) {
          const row = rows.find((rw) => rw.some((o) => Math.min(o.r[3], it.r[3]) - Math.max(o.r[1], it.r[1]) >= 0.5 * Math.min(o.r[3] - o.r[1], it.r[3] - it.r[1])));
          row ? row.push(it) : rows.push([it]);
        }
        for (const row of rows) {
          const l = Math.min(...row.map((x) => x.r[0])), r = Math.max(...row.map((x) => x.r[2]));
          const off = Math.abs((l + r) / 2 - W / 2) / W;
          const diff = Math.abs(l - (W - r));
          if (off > c.max_offset_frac || diff > c.max_margin_diff_px) {
            where.push(`${st.name}: ${row.map((x) => x.what).join(" + ")} off centre by ${pct(off, 1)} (margins ${Math.round(l)} / ${Math.round(W - r)} px)`);
            note(st.name, "FAIL", `${row.map((x) => x.what).join(" + ")} not centred (${pct(off, 1)}, margins ${Math.round(l)}/${Math.round(W - r)} px)`);
            maxOff = Math.max(maxOff, off);
            maxDiff = Math.max(maxDiff, diff);
          }
        }
        // safe areas: text, faces and the mascot stay out of the bottom margin and the right button strip
        const v = vById.get(st.name);
        const things: Item[] = [...items];
        for (const p of pics(st)) {
          const [pl, pt, pr, pb] = p.rect as Rect;
          for (const f of facesOf(p.file)) {
            const fr = inter([pl + f[0] * (pr - pl), pt + f[1] * (pb - pt), pl + f[2] * (pr - pl), pt + f[3] * (pb - pt)], p.vis);
            if (fr) things.push({ r: fr, what: "a face" });
          }
        }
        void v;
        for (const it of things) {
          const bottom = it.r[3] > sa.bottom_margin_top + 1;
          const right = it.r[2] > W - sa.right_strip_px + 1 && it.r[3] > sa.right_strip_from_y;
          if (bottom || right) {
            saWhere.push(`${st.name}: ${it.what} reaches ${bottom ? `y=${Math.round(it.r[3])} (bottom margin from ${sa.bottom_margin_top})` : `x=${Math.round(it.r[2])} (button strip from ${W - sa.right_strip_px})`}`);
            note(st.name, "FAIL", `${it.what} in the ${bottom ? "bottom margin" : "right button strip"}`);
          }
        }
      }
      checks.push({ id: "centring", label: "Centred in 9:16", verdict: where.length ? "FAIL" : "PASS", measured: where.length ? `${where.length} rows off centre; worst ${pct(maxOff, 1)} of width, margins differ by ${Math.round(maxDiff)} px` : "all rows centred", threshold: `centre within ${pct(c.max_offset_frac)} of width, margins equal within ${c.max_margin_diff_px} px`, where: where.slice(0, 14) });
      checks.push({ id: "safe-areas", label: "9:16 safe areas", verdict: saWhere.length ? "FAIL" : "PASS", measured: saWhere.length ? `${saWhere.length} boxes in a margin` : "nothing in the margins", threshold: `nothing below y=${sa.bottom_margin_top}; nothing in the right ${sa.right_strip_px} px from y=${sa.right_strip_from_y}`, where: saWhere.slice(0, 14) });
    }

    // ---------- contrast, brightness, sharpness, backdrop, font
    {
      const minR = gates.contrast.min_ratio;
      const lowC: string[] = [];
      let worstC = Infinity, measured = 0, unmeasured = 0;
      const dark: string[] = [];
      let minB = Infinity;
      const blurry: string[] = [];
      let minS = Infinity, sharpN = 0;
      const smallF: string[] = [];
      let minF = Infinity;
      const fontMin = vertical ? gates.font.min_px_9x16 : gates.font.min_px_16x9;
      const bd: string[] = [];
      let maxBd = 0;
      for (const st of pass.stills) {
        const v = vById.get(st.name);
        if (!v || v.error) {
          note(st.name, "NOT-MEASURABLE", v?.error || "no pixel result");
          continue;
        }
        const tb = textBoxes(st);
        v.texts.forEach((m: any, i: number) => {
          if (m.error || typeof m.ratio !== "number") return void unmeasured++;
          measured++;
          worstC = Math.min(worstC, m.ratio);
          if (m.ratio < minR) {
            lowC.push(`${st.name}: "${tb[i].text.slice(0, 28)}" ${m.ratio}:1`);
            note(st.name, "FAIL", `contrast ${m.ratio}:1 for "${tb[i].text.slice(0, 24)}"`);
          }
        });
        minB = Math.min(minB, v.brightness);
        if (v.brightness < gates.brightness.min_mean) {
          dark.push(`${st.name}: ${pct(v.brightness)}`);
          note(st.name, "FAIL", `frame brightness ${pct(v.brightness)}`);
        }
        for (const p of pics(st).filter((p: any) => p.area >= gates.hero.min_area)) {
          const m = p.px;
          if (!m || typeof m.ratio !== "number") continue;
          sharpN++;
          minS = Math.min(minS, m.ratio);
          if (m.ratio < gates.sharpness.min_ratio) {
            blurry.push(`${st.name}: ${path.basename(p.file)} ${m.ratio} (${pct(m.visible ?? 0)} of it visible, CSS brightness ${p.bright})`);
            note(st.name, "FAIL", `picture ${path.basename(p.file)} sharpness ${m.ratio}`);
          }
        }
        const bdArea = (st.info.pictures || []).filter((p: any) => p.blur >= gates.backdrop.min_blur_px).reduce((a: number, p: any) => Math.max(a, p.area), 0);
        maxBd = Math.max(maxBd, bdArea);
        if (bdArea > gates.backdrop.max_area) {
          bd.push(`${st.name}: blurred picture over ${pct(bdArea)} of the frame`);
          note(st.name, "FAIL", `blurred backdrop over ${pct(bdArea)} of the frame`);
        }
        for (const x of (st.info.texts || []).filter((x: any) => x.opacity >= 0.5)) {
          minF = Math.min(minF, x.font);
          if (x.font < fontMin - 0.5) {
            smallF.push(`${st.name}: ${x.font}px "${x.text.slice(0, 26)}"`);
            note(st.name, "FAIL", `${x.font}px text "${x.text.slice(0, 20)}"`);
          }
        }
      }
      checks.push({ id: "contrast", label: "Text contrast", verdict: !measured ? "NOT-MEASURABLE" : lowC.length ? "FAIL" : "PASS", measured: measured ? `worst ${worstC}:1; ${lowC.length} of ${measured} text boxes below${unmeasured ? `; ${unmeasured} not measurable` : ""}` : "no text measured", threshold: `${minR}:1`, where: lowC.slice(0, 14) });
      checks.push({ id: "brightness", label: "Frame brightness", verdict: dark.length ? "FAIL" : "PASS", measured: `darkest ${pct(minB)}; ${dark.length} of ${pass.stills.length} stills below`, threshold: `mean ≥ ${pct(gates.brightness.min_mean)}`, where: dark.slice(0, 14) });
      checks.push({ id: "sharpness", label: "Picture sharpness", verdict: !sharpN ? "NOT-MEASURABLE" : blurry.length ? "FAIL" : "PASS", measured: sharpN ? `lowest ${minS}; ${blurry.length} of ${sharpN} pictures below` : "no picture of 5%+ of the frame in the stills", threshold: `≥ ${gates.sharpness.min_ratio} × the file's own sharpness`, where: blurry.slice(0, 14) });
      checks.push({ id: "backdrop", label: "Blurred backdrop", verdict: bd.length ? "FAIL" : "PASS", measured: `largest blurred picture ${pct(maxBd)} of the frame; ${bd.length} stills over`, threshold: `≤ ${pct(gates.backdrop.max_area)} (blur ≥ ${gates.backdrop.min_blur_px}px)`, where: bd.slice(0, 14) });
      checks.push({ id: "font", label: "Smallest text", verdict: smallF.length ? "FAIL" : minF === Infinity ? "NOT-MEASURABLE" : "PASS", measured: minF === Infinity ? "no text" : `smallest ${minF}px; ${smallF.length} text boxes below`, threshold: `≥ ${fontMin}px`, where: smallF.slice(0, 14) });
    }

    // ---------- mascot (timeline samples)
    {
      const g = gates.mascot;
      const S = pass.samples;
      const step = gates.stills.sample_every_s;
      const seen = S.filter((s) => s.mascot);
      const target = vertical ? g.target_height_short : g.target_height_long;
      if (!seen.length) {
        checks.push({ id: "mascot.size", label: "Mascot size", verdict: "FAIL", measured: "mascot never on screen", threshold: `≥ ${pct(g.fail_min_height)} of frame height` });
      } else {
        const hs = seen.map((s) => s.mascot.h).sort((a: number, b: number) => a - b);
        const med = hs[Math.floor(hs.length / 2)];
        const under = seen.filter((s) => s.mascot.h < g.fail_min_height).length / seen.length;
        checks.push({ id: "mascot.size", label: "Mascot size (floor)", verdict: med < g.fail_min_height ? "FAIL" : "PASS", measured: `median ${pct(med, 1)} of frame height (smallest ${pct(hs[0], 1)}, largest ${pct(hs[hs.length - 1], 1)}); under the floor ${pct(under)} of its screen time`, threshold: `≥ ${pct(g.fail_min_height)}` });
        checks.push({ id: "mascot.target", label: "Mascot size (format target)", verdict: med < target ? "FAIL" : "PASS", measured: `median ${pct(med, 1)}`, threshold: `${pct(target)} (${vertical ? "Short" : "long"} target)` });
      }
      checks.push({ id: "mascot.visible", label: "Mascot on screen", verdict: seen.length ? "PASS" : "FAIL", measured: `${pct(seen.length / Math.max(1, S.length))} of the video`, threshold: "on screen" });
      const faceKnown = seen.filter((s) => s.mascot.face !== null);
      checks.push({
        id: "mascot.face",
        label: "Mascot face visible",
        verdict: faceKnown.length ? (faceKnown.every((s) => s.mascot.face) ? "PASS" : "FAIL") : "NOT-MEASURABLE",
        measured: faceKnown.length ? `face hidden in ${faceKnown.filter((s) => !s.mascot.face).length} of ${faceKnown.length} samples` : "this mascot has no face part ([data-part~=face]); the new mascot (build step 6) must expose one",
        threshold: "face always visible",
      });
      // static stretches
      const maxStatic = vertical ? g.max_static_s_short : g.max_static_s_long;
      const diag = Math.hypot(W, H);
      let longest = 0, longestAt = 0, cur = 0, anchor: any = null, start = 0;
      for (const s of S) {
        const m = s.mascot;
        if (m && anchor && Math.hypot((m.cx - anchor.cx) * W, (m.cy - anchor.cy) * H) < g.move_frac * diag && m.pose === anchor.pose) cur = s.t - start + step;
        else {
          anchor = m;
          start = s.t;
          cur = m ? step : 0;
        }
        if (cur > longest) (longest = cur), (longestAt = start);
      }
      checks.push({ id: "mascot.static", label: "Mascot static", verdict: longest > maxStatic ? "FAIL" : "PASS", measured: `longest still stretch ${r1(longest)} s (from ${r1(longestAt)} s)`, threshold: `≤ ${maxStatic} s` });
      // positions
      const cells = new Map<string, number>();
      for (const s of seen) {
        const k = `${Math.floor(s.mascot.cx / g.position_cell_frac)},${Math.floor(s.mascot.cy / g.position_cell_frac)}`;
        cells.set(k, (cells.get(k) || 0) + 1);
      }
      const top = [...cells.entries()].sort((a, b) => b[1] - a[1])[0];
      const share = top ? top[1] / Math.max(1, S.length) : 0;
      const [cx, cy] = top ? top[0].split(",").map(Number) : [0, 0];
      checks.push({ id: "mascot.position", label: "Mascot position variety", verdict: share > g.max_position_share ? "FAIL" : "PASS", measured: top ? `${pct(share)} of the video in one spot (x ${pct(cx * g.position_cell_frac)}-${pct((cx + 1) * g.position_cell_frac)}, y ${pct(cy * g.position_cell_frac)}-${pct((cy + 1) * g.position_cell_frac)})` : "never on screen", threshold: `≤ ${pct(g.max_position_share)} in any ${pct(g.position_cell_frac)} cell` });
      const hc = hardcodedMascot(edDir);
      const all = hardcodedTemplates();
      checks.push({ id: "mascot.hardcoded", label: "Hard-coded mascot positions (build check)", verdict: hc.calls.length ? "FAIL" : "PASS", measured: `${hc.calls.length} fixed placements in this edition's ${hc.files.join(" + ")}; all templates: ${Object.values(all).reduce((a, b) => a + b, 0)} in ${Object.keys(all).length} files`, threshold: "0 (positions come from the layout solver)", where: hc.calls.slice(0, 8) });
    }

    // ---------- hero
    {
      const g = gates.hero;
      const heroSet = new Set(hero.files.map((f) => path.resolve(f)));
      const isHero = (p: any) => heroSet.has(path.resolve(p.file)) && !p.backdrop && p.blur < gates.backdrop.min_blur_px && p.area >= g.min_area && p.opacity >= 0.5;
      const S = pass.samples;
      const shown = S.filter((s) => (s.pictures || []).some(isHero));
      const first = shown.length ? shown[0].t : null;
      checks.push({ id: "hero.identified", label: "Hero picture", verdict: hero.files.length ? "PASS" : "FAIL", measured: hero.files.length ? `${hero.name} (${hero.how}): pictures ${hero.pictures.join(", ")}` : `${hero.name || "?"} (${hero.how}): ${hero.why}`, threshold: "a real picture of the title's subject" });
      checks.push({ id: "hero.first", label: `Hero in the first ${g.first_s} s`, verdict: !hero.files.length ? "FAIL" : first !== null && first <= g.first_s ? "PASS" : "FAIL", measured: first === null ? "never on screen" : `first at ${r1(first)} s`, threshold: `≤ ${g.first_s} s` });
      checks.push({ id: "hero.share", label: "Hero screen time", verdict: !hero.files.length ? "FAIL" : shown.length / Math.max(1, S.length) >= g.min_screen_share ? "PASS" : "FAIL", measured: `${pct(shown.length / Math.max(1, S.length))} of the video`, threshold: `≥ ${pct(g.min_screen_share)}` });
      // thumbnail: thumbnails.json (new runs) or the engine's own slot choice from the page's pictures
      let thumbPic: string | null = null;
      let how = "";
      const tj = path.join(edDir, "thumbnails.json");
      if (fs.existsSync(tj)) {
        try {
          const t = JSON.parse(fs.readFileSync(tj, "utf-8"));
          thumbPic = t[0]?.pictures?.length ? path.resolve(runDir, t[0].pictures[t[0].pictures.length - 1]) : t[0]?.picture ? path.resolve(edDir, t[0].picture) : null;
          how = "thumbnails.json";
        } catch {}
      } else if (fs.existsSync(path.join(edDir, "thumbnail.jpg"))) {
        const slot = thumbSlots(images)[0];
        thumbPic = slot ? path.resolve(edDir, images[slot].src) : null;
        how = `the thumbnail code's slot choice (${slot || "none"})`;
      }
      checks.push({
        id: "hero.thumbnail",
        label: "Hero in the thumbnail",
        verdict: !fs.existsSync(path.join(edDir, "thumbnail.jpg")) ? "NOT-MEASURABLE" : thumbPic && heroSet.has(thumbPic) ? "PASS" : "FAIL",
        measured: thumbPic ? `thumbnail shows ${path.relative(runDir, thumbPic)} (${how})` : how ? `thumbnail has no picture (${how})` : "no thumbnail.jpg yet",
        threshold: "thumbnail picture is a hero picture",
      });
    }
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }

  // ---------- source names (script, captions, page text, page data)
  {
    const names: SourceName[] = sourceNames(runDir, gates);
    const hits: string[] = [];
    if (ed.startsWith("en")) for (const h of scriptSourceHits(runDir)) hits.push(`script.md ${h.where}: ${h.names.join(", ")}`);
    for (const [id, blk] of Object.entries(page.timeline.blocks as Record<string, any>))
      for (const l of blk.lines || []) {
        const cap = (l.tokens || []).map((t: any) => t.w).join(" ");
        const h = findSourceNames(cap, names);
        if (h.length) hits.push(`caption ${id}/${l.id}: ${h.join(", ")}`);
      }
    for (const st of pass.stills) {
      const txt = (st.info.texts || []).map((x: any) => x.text).join(" \n ");
      const h = findSourceNames(txt, names);
      if (h.length) {
        hits.push(`on screen in ${st.name}: ${h.join(", ")}`);
        note(st.name, "FAIL", `names ${h.join(", ")}`);
      }
    }
    // page data the templates can draw (not the YouTube description / tags / title ideas: those are not on screen)
    const { description, tags, titleVariants, refs, ...shown } = page.brief;
    void description, tags, titleVariants, refs;
    const walk = (v: any, at: string) => {
      if (typeof v === "string") {
        const h = findSourceNames(v, names);
        if (h.length) hits.push(`page data ${at}: ${h.join(", ")}`);
      } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${at}[${i}]`));
      else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, at ? `${at}.${k}` : k);
    };
    walk(shown, "");
    checks.push({ id: "sources", label: "No source names", verdict: hits.length ? "FAIL" : "PASS", measured: hits.length ? `${hits.length} places name a source` : `none of ${names.length} names found`, threshold: "0", where: hits.slice(0, 20) });
  }

  // ---------- sentence gaps (measured by the voice gap step, src/gaps.ts; the same gate the pipeline uses)
  {
    const g = gates.gaps;
    const st = gapStatus(path.join(runDir, ed), page?.timeline || null);
    checks.push({ id: "gaps", label: "Sentence gaps", verdict: st.verdict, measured: st.measured, threshold: `every sentence and scene gap ≥ ${g.min_sentence_ms} ms, within ${g.max_plan_diff_ms} ms of plan`, where: st.where });
  }

  // ---------- design fingerprint and scene kits
  const fp = fingerprintOf(runDir, ed, page);
  {
    const g = gates.fingerprint;
    const past = pastFingerprints(runDir, ed, g.compare_last);
    const keys = Object.keys(fp.parts) as Array<keyof Fingerprint["parts"]>;
    const rows = past.map((p) => ({ run: `${p.run}/${p.edition}${p.derived === "static" ? " (derived)" : ""}`, diff: keys.filter((k) => p.parts?.[k] !== fp.parts[k]) }));
    const bad = rows.filter((r) => r.diff.length < g.min_parts_different);
    checks.push({
      id: "fingerprint",
      label: "Design differs from recent videos",
      verdict: !rows.length ? "NOT-MEASURABLE" : bad.length ? "FAIL" : "PASS",
      measured: rows.length ? `fewest parts different: ${Math.min(...rows.map((r) => r.diff.length))} of 6 (${bad.length} of ${rows.length} recent videos too similar)` : "no earlier video of this format to compare",
      threshold: `≥ ${g.min_parts_different} of 6 differ from each of the last ${g.compare_last}`,
      where: rows.map((r) => `${r.run}: ${r.diff.length} differ (${r.diff.join(", ") || "none"})`),
    });
    const total = fp.kits.reduce((a, k) => a + k.s, 0) || dur;
    const byKit = new Map<string, number>();
    for (const k of fp.kits) byKit.set(k.kit, (byKit.get(k.kit) || 0) + k.s);
    const minKits = vertical ? g.min_kits_short : g.min_kits_long;
    const [bigKit, bigS] = [...byKit.entries()].sort((a, b) => b[1] - a[1])[0] || ["", 0];
    checks.push({ id: "kits.count", label: "Scene kits used", verdict: byKit.size >= minKits ? "PASS" : "FAIL", measured: `${byKit.size} (${[...byKit.keys()].join(", ")}; template/scenes/ ${fs.existsSync(path.join(TEMPLATE_DIR, "scenes")) ? "exists" : "does not exist yet"})`, threshold: `≥ ${minKits}` });
    checks.push({ id: "kits.share", label: "Largest kit share", verdict: bigS / total > g.max_kit_share ? "FAIL" : "PASS", measured: `${bigKit} ${pct(bigS / total)} of the length`, threshold: `≤ ${pct(g.max_kit_share)}` });
  }
  writeJsonAtomic(path.join(edDir, "design.json"), fp);

  const stills = pass.stills.map((s) => {
    const ps = perStill.get(s.name) || { verdicts: [], notes: [] };
    return { name: s.name, t: Math.round(s.t * 100) / 100, file: path.relative(runDir, path.join(outDir, s.name + ".jpg")), verdict: worst(ps.verdicts.length ? ps.verdicts : ["PASS"]), notes: [...new Set(ps.notes)], measured: measures.get(s.name) || null };
  });
  return { edition: ed, verdict: worst(checks.map((c) => c.verdict)), checked_at: new Date().toISOString(), stills, checks, hero, fingerprint: fp };
}

/* ------------------------------------------------------------------ report */

function markdown(runDir: string, results: EditionResult[]): string {
  const out: string[] = [`# Design check: ${path.basename(runDir)}`, "", `Checked ${new Date().toLocaleString("en-GB")}. Thresholds: video-engine/config/design-gates.json. NOT-MEASURABLE never counts as a pass.`, ""];
  for (const r of results) {
    out.push(`## ${r.edition}: ${r.verdict}`, "", "| Check | Result | Measured | Threshold |", "|---|---|---|---|");
    for (const c of r.checks) out.push(`| ${c.label} | **${c.verdict}** | ${c.measured.replace(/\|/g, "/")} | ${c.threshold.replace(/\|/g, "/")} |`);
    out.push("");
    for (const c of r.checks.filter((c) => c.where?.length && c.verdict !== "PASS")) {
      out.push(`**${c.label}**`, "");
      for (const w of c.where!) out.push(`- ${w}`);
      out.push("");
    }
    const fpw = r.checks.find((c) => c.id === "fingerprint");
    out.push("**Design fingerprint** (" + r.edition + "/design.json)", "");
    for (const [k, v] of Object.entries(r.fingerprint.parts)) out.push(`- ${k.replace(/_/g, " ")}: ${v}`);
    if (fpw?.verdict === "PASS" && fpw.where?.length) for (const w of fpw.where) out.push(`- vs ${w}`);
    out.push("", "**Stills**", "", "| Still | Time | Result | Notes |", "|---|---|---|---|");
    for (const s of r.stills) out.push(`| [${s.name}](../${s.file}) | ${s.t.toFixed(1)} s | ${s.verdict} | ${s.notes.slice(0, 4).join("; ").replace(/\|/g, "/")}${s.notes.length > 4 ? ` (+${s.notes.length - 4})` : ""} |`);
    out.push("");
  }
  return out.join("\n");
}

/** `video-maker design-check RUN [--edition ed]` */
export async function designCheck(runDirIn: string, o: { editions?: string[] } = {}): Promise<{ ok: boolean; file: string; summary: string; results: EditionResult[] }> {
  const runDir = path.resolve(expandHome(runDirIn));
  const gates = loadGates();
  const eds = (o.editions && o.editions.length ? o.editions : editionsOnDisk(runDir)).filter((ed) => fs.existsSync(path.join(runDir, ed, "data.js")));
  if (!eds.length) throw new Error(`no built edition (en/data.js, en-short/data.js, …) in ${runDir}`);
  const holder = renderLockHolder();
  if (holder && holder.pid !== process.pid) throw new Error(`a render is running (pid ${holder.pid}, ${holder.run || "?"} ${holder.edition || ""}): run design-check when it is done`);
  const results: EditionResult[] = [];
  const mine = !holder;
  if (mine) {
    const l = tryRenderLock({ run: runDir, edition: `design-check ${eds.join(",")}` });
    if (!l.ok) throw new Error(`a render started (pid ${l.holder?.pid}): run design-check when it is done`);
  }
  try {
    for (const ed of eds) {
      await waitForRoom("check", { minMemGB: 2 });
      const r = await checkEdition(runDir, ed, gates);
      writeJsonAtomic(path.join(runDir, ed, "design-check.json"), r);
      results.push(r);
      log("CHECK", `[${ed}] design-check ${r.verdict}: ${r.checks.filter((c) => c.verdict === "FAIL").map((c) => c.id).join(", ") || "no failures"}`);
    }
  } finally {
    if (mine) releaseRenderLock();
  }
  // keep the other editions' results in the report
  const all = editionsOnDisk(runDir)
    .map((ed) => results.find((r) => r.edition === ed) || (fs.existsSync(path.join(runDir, ed, "design-check.json")) ? (JSON.parse(fs.readFileSync(path.join(runDir, ed, "design-check.json"), "utf-8")) as EditionResult) : null))
    .filter((x): x is EditionResult => !!x);
  fs.mkdirSync(path.join(runDir, "qa"), { recursive: true });
  const md = path.join(runDir, "qa", "design-check.md");
  writeTextAtomic(md, markdown(runDir, all));
  const ok = results.every((r) => r.verdict === "PASS");
  return { ok, file: md, summary: results.map((r) => `${r.edition} ${r.verdict} (${r.checks.filter((c) => c.verdict === "FAIL").length} FAIL, ${r.checks.filter((c) => c.verdict === "NOT-MEASURABLE").length} not measurable)`).join("; "), results };
}

/** design-check.json of an edition that is missing or older than its page (qa runs the check again) */
export function designCheckStale(runDir: string, ed: string): boolean {
  const f = path.join(runDir, ed, "design-check.json");
  if (!fs.existsSync(f)) return true;
  const t = fs.statSync(f).mtimeMs;
  return ["data.js", "theme.js", "kit.js", "theme.css", "thumbnail.jpg"].some((x) => fs.existsSync(path.join(runDir, ed, x)) && fs.statSync(path.join(runDir, ed, x)).mtimeMs > t);
}

void ENGINE_ROOT;
