import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { Brief, ImageSlot } from "./brief.js";
import { Browser } from "./capture.js";
import { entityQueries, imageSize, promoCreditText, resolveImages, ResolvedImage } from "./images.js";
import { upsertBlock } from "./layoutcheck.js";
import { writeJsonAtomic, writeTextAtomic } from "./runstate.js";
import { loadScript, ScriptDoc } from "./script.js";
import { loadGates } from "./sourcenames.js";
import { PYTHON_DIR, expandHome, log } from "./util.js";
import { spawnSync } from "child_process";

/**
 * News plan §7.2 / §8: which pictures a video uses and why.
 *   - owner-supplied pictures (the owner's folder) always win; under 800 px on the long side only small or not at all
 *   - hero = the most-viewed Wikipedia article among the people in the story (pageviews API, last 30 days), numbers recorded
 *   - picture queries name an entity + a specific thing, never a generic noun ("stadium", "crowd")
 *   - official posters / promo art: allowed (owner decision 2026-12-19), whole, framed, max 3, credited "© <Studio>"
 *   - every picture scored without AI (image_score.py: relevance, one main face 15–55 %, whole head, blur, b/w, fit, crop)
 *   - one contact sheet for the single vision review
 * Results: `## Images` in RUN/index.md, details in ~/.cache/dailybrief/<run>/images/picks.json (+ contact-sheet.jpg).
 */

export const VISION_PY = path.join(PYTHON_DIR, ".venv", "bin", "python");
export const FACE_MODEL = path.join(PYTHON_DIR, "models", "face_detection_yunet_2023mar.onnx");
const UA = "dailybrief-video-engine/1.0 (news commentary tool)";

export function imageGates(): any {
  return loadGates().images;
}

/** run python/image_score.py in the vision venv; fails loudly when the venv, packages or the face model are missing */
export function vision<T = any>(payload: any, timeoutMs = 15 * 60 * 1000): T {
  if (!fs.existsSync(VISION_PY))
    throw new Error(`image scoring needs the vision venv: ${VISION_PY} is missing. Create it: ~/.local/bin/uv venv ${path.join(PYTHON_DIR, ".venv")} && ~/.local/bin/uv pip install --python ${VISION_PY} -r ${path.join(PYTHON_DIR, "requirements-vision.txt")}`);
  if (!fs.existsSync(FACE_MODEL)) throw new Error(`image scoring needs the face model ${FACE_MODEL} (face_detection_yunet_2023mar.onnx from github.com/opencv/opencv_zoo)`);
  const r = spawnSync("nice", ["-n", "10", VISION_PY, "-I", path.join(PYTHON_DIR, "image_score.py")], {
    input: JSON.stringify({ face_model: FACE_MODEL, ...payload }),
    encoding: "utf-8",
    maxBuffer: 64 * 1024 * 1024,
    timeout: timeoutMs,
  });
  if (r.status !== 0) throw new Error(`image_score.py failed: ${(r.stderr || r.error?.message || "").slice(-1200)}`);
  return JSON.parse(r.stdout) as T;
}

/**
 * Official graphics cap (owner decision 2026-12-20): 3 normally (`promo_max_official`); 5 (`promo_max_official_owner`)
 * when the owner supplied the official graphics themselves (every promo-official pick comes from the owner's folder).
 */
export function promoCap(picks: Array<{ tier: string; file?: string | null; source?: string }>, g: any): { max: number; owner: boolean } {
  const promo = picks.filter((p) => p.tier === "promo-official" && p.file);
  const owner = promo.length > 0 && promo.every((p) => /^owner folder:/.test(p.source || ""));
  return { max: owner ? g.promo_max_official_owner ?? g.promo_max_official : g.promo_max_official, owner };
}

/* ---------------- owner-supplied pictures ---------------- */

const DATE_RE = /(\d{4})-(\d{2})-(\d{2})$/;
const tokens = (s: string) => s.replace(DATE_RE, "").toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 2);

/**
 * The owner's picture folder for a run: script `owner_pictures:`, else <owner_root>/<run name>, else the folder in
 * <owner_root> whose date is within 2 days of the run's and that shares ≥ 2 name words (or all of its own) with the run.
 */
export function ownerDir(runDir: string, meta: Record<string, string> = {}, root?: string): string | null {
  const ownerRoot = expandHome(root || process.env.DAILYBRIEF_OWNER_PICTURES || imageGates().owner_root);
  if (meta.owner_pictures) {
    const d = expandHome(meta.owner_pictures);
    const p = path.isAbsolute(d) ? d : path.join(ownerRoot, d);
    return fs.existsSync(p) ? p : null;
  }
  const name = path.basename(path.resolve(runDir));
  if (!fs.existsSync(ownerRoot)) return null;
  const exact = path.join(ownerRoot, name);
  if (fs.existsSync(exact)) return exact;
  const rd = DATE_RE.exec(name);
  const rt = new Set(tokens(name));
  let best: { dir: string; score: number } | null = null;
  for (const d of fs.readdirSync(ownerRoot)) {
    const full = path.join(ownerRoot, d);
    if (!fs.statSync(full).isDirectory()) continue;
    const od = DATE_RE.exec(d);
    if (rd && od && Math.abs(Date.parse(rd[0]) - Date.parse(od[0])) > 2 * 864e5) continue;
    const ot = tokens(d);
    const shared = ot.filter((t) => rt.has(t)).length;
    if (shared < Math.min(2, ot.length) || !shared) continue;
    const score = shared / ot.length;
    if (!best || score > best.score) best = { dir: full, score };
  }
  return best?.dir || null;
}

export function ownerFiles(dir: string | null): string[] {
  if (!dir || !fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
    .sort()
    .map((f) => path.join(dir, f));
}

/* ---------------- entity + specific-thing queries ---------------- */

/** a picture query is generic when it names no entity of the story and no proper noun (news plan §8.1) */
export function isGenericQuery(q: string, entities: string[], nouns: string[] = imageGates().generic_nouns): boolean {
  const ql = q.toLowerCase();
  if (entities.some((e) => e && e.toLowerCase().split(/\s+/).some((w) => w.length >= 3 && new RegExp(`\\b${w.replace(/[^\w]/g, "")}\\b`).test(ql)))) return false;
  // a proper noun that is not the first word ("Narendra Modi Stadium", "Avengers Doomsday poster") makes it specific
  const words = q.split(/\s+/).filter(Boolean);
  const proper = words.filter((w, i) => /^[A-Z][a-z]/.test(w) && !(i === 0 && nouns.includes(w.toLowerCase())) && !nouns.includes(w.toLowerCase()));
  if (proper.length) return false;
  return true;
}


/* ---------------- Wikipedia pageviews (free, no key) ---------------- */

const pvCache = () => path.join(require("./runfolder.js").cacheRoot(), "pageviews.json");

/** views of each person's English Wikipedia article over the last `days` days (redirects followed); cached per day */
export async function pageviews(names: string[], days = imageGates().pageviews_days, now = new Date()): Promise<Record<string, { title: string; views: number } | { error: string }>> {
  const cacheFile = pvCache();
  const cache: Record<string, any> = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, "utf-8")) : {};
  const end = new Date(now.getTime() - 864e5);
  const start = new Date(end.getTime() - (days - 1) * 864e5);
  const ymd = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");
  const out: Record<string, any> = {};
  for (const name of [...new Set(names.filter(Boolean))]) {
    const key = `${name}|${ymd(start)}|${ymd(end)}`;
    if (cache[key]) {
      out[name] = cache[key];
      continue;
    }
    try {
      const q = await fetch(`https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&titles=${encodeURIComponent(name)}`, { headers: { "User-Agent": UA } }).then((r) => r.json());
      const page: any = Object.values(q?.query?.pages || {})[0];
      if (!page || page.missing !== undefined) {
        out[name] = { error: "no English Wikipedia article" };
        continue;
      }
      const title = String(page.title).replace(/ /g, "_");
      const r = await fetch(`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${encodeURIComponent(title)}/daily/${ymd(start)}/${ymd(end)}`, { headers: { "User-Agent": UA } });
      if (!r.ok) {
        out[name] = { error: `pageviews API ${r.status}` };
        continue;
      }
      const j: any = await r.json();
      out[name] = cache[key] = { title: page.title, views: (j.items || []).reduce((a: number, it: any) => a + (it.views || 0), 0), from: ymd(start), to: ymd(end) };
    } catch (e) {
      out[name] = { error: `pageviews unavailable (${e instanceof Error ? e.message.slice(0, 80) : e})` };
    }
  }
  fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
  fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 1));
  return out;
}

/** hero = most views, co-hero = second; people under `lesser_known_share` of the hero's views are lesser-known */
export function rankHero(pv: Record<string, any>, share = imageGates().lesser_known_share) {
  const ranked = Object.entries(pv)
    .filter(([, v]) => typeof v?.views === "number")
    .sort((a, b) => b[1].views - a[1].views)
    .map(([name, v]) => ({ name, views: v.views as number }));
  const hero = ranked[0] || null;
  return { ranked, hero: hero?.name || null, coHero: ranked[1]?.name || null, lesser: hero ? ranked.filter((r) => r.views < hero.views * share).map((r) => r.name) : [] };
}

/* ---------------- Openverse (second free source) ---------------- */

export interface OpenverseHit {
  title: string;
  url: string;
  page: string;
  creator: string;
  license: string;
  licenseVersion: string;
  w: number;
  h: number;
  provider: string;
}
export async function openverse(query: string, n = 10, licences: string[] = imageGates().openverse_licences): Promise<OpenverseHit[]> {
  const u = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&license=${licences.join(",")}&page_size=${n}`;
  const r = await fetch(u, { headers: { "User-Agent": UA } });
  if (!r.ok) throw new Error(`Openverse ${r.status}`);
  const j: any = await r.json();
  return (j.results || []).map((x: any) => ({
    title: x.title || "",
    url: x.url,
    page: x.foreign_landing_url || x.url,
    creator: x.creator || "",
    license: String(x.license || "").toLowerCase(),
    licenseVersion: x.license_version || "",
    w: x.width || 0,
    h: x.height || 0,
    provider: x.provider || x.source || "",
  }));
}

/**
 * Fill still-missing slots from Openverse: the first openly licensed hit whose title names the slot's entity and that
 * is ≥ min_long_px on the long side. Saved like the Commons pictures (images/auto/<slot>.jpg + licenses.json).
 */
export async function fillFromOpenverse(root: string, slots: Record<string, ImageSlot>, missing: string[], entities: string[]): Promise<string[]> {
  const g = imageGates();
  const autoDir = path.join(root, "images", "auto");
  const metaFile = path.join(autoDir, "licenses.json");
  const meta: Record<string, any> = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, "utf-8")) : {};
  const got: string[] = [];
  for (const slot of missing) {
    const s = slots[slot];
    const need = [s.person, ...(s.must || [])].filter(Boolean) as string[];
    for (const q of entityQueries(s)) {
      if (isGenericQuery(q, entities)) continue; // never search by a generic noun
      let hits: OpenverseHit[] = [];
      try {
        hits = await openverse(q);
      } catch (e) {
        log("IMAGES", `Openverse unavailable (${e instanceof Error ? e.message : e})`);
        return got;
      }
      const hit = hits.find((h) => Math.max(h.w, h.h) >= g.min_long_px && (!need.length || need.some((n) => h.title.toLowerCase().includes(n.toLowerCase()))));
      if (!hit) continue;
      const file = path.join(autoDir, `${slot}.jpg`);
      try {
        const r = await fetch(hit.url, { headers: { "User-Agent": UA } });
        if (!r.ok) continue;
        fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
      } catch {
        continue;
      }
      const lic = hit.license === "by-sa" ? "by-sa" : hit.license === "by" ? "by" : hit.license === "cc0" ? "cc0" : hit.license === "pdm" ? "pdm" : hit.license;
      meta[slot] = { file, title: hit.title, url: hit.url, page: hit.page, creator: hit.creator, license: lic, safe: true, source: "openverse", attribution: `${hit.title} by ${hit.creator || "unknown"} (CC ${hit.license.toUpperCase()} ${hit.licenseVersion}) via Openverse/${hit.provider}`, want: JSON.stringify([s.files || [], s.queries || [], s.must || []]) };
      got.push(slot);
      break;
    }
  }
  if (got.length) fs.writeFileSync(metaFile, JSON.stringify(meta, null, 1));
  return got;
}

/* ---------------- scoring + the Images table ---------------- */

export interface Pick {
  slot: string;
  file: string | null; // absolute
  desc: string;
  role: string; // poster | promo | hero | person | place | scene
  person: string | null;
  tier: string; // owner-supplied | promo-official | open-licence | web | missing
  source: string;
  licence: string;
  credit: string;
  query: string;
  generic: boolean;
  pageviews: number | null;
  w?: number;
  h?: number;
  score?: any;
  verdict: "PASS" | "WARNING" | "FAIL";
  reasons: string[];
}
export interface PickResult {
  run: string;
  hero: string | null;
  coHero: string | null;
  lesser: string[];
  ranked: Array<{ name: string; views: number }>;
  pageviews: Record<string, any>;
  heroSlots: string[];
  posterSlots: string[];
  picks: Pick[];
  owner: { dir: string | null; files: Array<{ file: string; w: number; h: number; use: string; usedBy: string[] }> };
  promoCount: number;
  verdict: "PASS" | "WARNING" | "FAIL";
  problems: string[];
  contactSheet: string | null;
}

export const picksCacheDir = (runDir: string) => path.join(require("./runfolder.js").cacheRoot(), path.basename(path.resolve(runDir)), "images");
export function loadPicks(runDir: string): PickResult | null {
  const f = path.join(picksCacheDir(runDir), "picks.json");
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf-8")) : null;
}

/** people named in the script: hero line, anchors, picture `person:` and `must:` names (expanded to the full anchor name) */
export function storyPeople(doc: ScriptDoc): string[] {
  const anchors = String(doc.meta.anchors || "").split(",").map((s) => s.trim()).filter(Boolean);
  const heroName = String(doc.meta.hero || "").split("|")[0].trim();
  const full = (n: string) => anchors.find((a) => a.toLowerCase().includes(n.toLowerCase())) || n;
  const names = [heroName, ...anchors, ...doc.images.map((i) => i.person || ""), ...doc.images.flatMap((i) => (i.must || []).map(full))];
  return [...new Set(names.filter((n) => n && /\s/.test(n)).map(full))];
}

function personOf(im: ScriptDoc["images"][number], people: string[]): string | null {
  if (im.person) return people.find((p) => p.toLowerCase() === im.person!.toLowerCase()) || im.person;
  const m = (im.must || []).map((n) => people.find((p) => p.toLowerCase().includes(n.toLowerCase()))).find(Boolean);
  return m || null;
}

function roleOf(im: ScriptDoc["images"][number], person: string | null, hero: string | null): string {
  if (im.role) return im.role;
  if (/\bposter\b/i.test(im.desc)) return "poster";
  if (person && hero && person === hero) return "hero";
  if (person) return "person";
  return /stadium|ground|city|venue|theatre|cinema|hq|building/i.test(im.desc) ? "place" : "scene";
}

export async function pickImages(runDir: string, o: { offline?: boolean } = {}): Promise<PickResult> {
  const root = path.resolve(expandHome(runDir));
  const g = imageGates();
  const scriptFile = path.join(root, "script.md");
  if (!fs.existsSync(scriptFile)) throw new Error(`pick-images: ${scriptFile} missing`);
  const { doc } = loadScript(scriptFile);
  const briefFile = path.join(root, "brief.json");
  const brief: Brief = fs.existsSync(briefFile) ? JSON.parse(fs.readFileSync(briefFile, "utf-8")) : ({ images: {} } as any);
  // the script's picture lines are the truth (owner:, role:, person:, credit:)
  const slots: Record<string, ImageSlot> = { ...(brief.images || {}) };
  for (const im of doc.images) slots[im.n] = { ...(slots[im.n] || { label: `Scene ${im.n}: ${im.desc}`, queries: [im.query || im.desc] }), ...(im.owner ? { owner: im.owner } : {}), ...(im.role ? { role: im.role } : {}), ...(im.person ? { person: im.person } : {}), ...(im.credit ? { credit: im.credit } : {}) };
  const od = ownerDir(root, doc.meta);
  const res = resolveImages(root, { ...brief, images: slots }, { auto: false, refresh: false, allowWeb: false, ownerDir: od });

  const people = storyPeople(doc);
  const pv = o.offline ? {} : await pageviews(people);
  const rk = rankHero(pv);
  const problems: string[] = [];
  const scriptHero = String(doc.meta.hero || "").split("|")[0].trim() || null;
  if (rk.hero && scriptHero && rk.hero !== scriptHero)
    problems.push(`WARNING: the script's hero is ${scriptHero} but ${rk.hero} has more Wikipedia pageviews (${rk.ranked.map((r) => `${r.name} ${r.views.toLocaleString("en")}`).join(", ")}); the hero is the pageviews leader unless the script says hero_lock: yes`);
  const hero = /^(yes|true)$/i.test(doc.meta.hero_lock || "") && scriptHero ? scriptHero : rk.hero || scriptHero;

  const metaFile = path.join(root, "images", "auto", "licenses.json");
  const meta: Record<string, any> = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, "utf-8")) : {};
  const picks: Pick[] = [];
  for (const im of doc.images) {
    const person = personOf(im, people);
    const role = roleOf(im, person, hero);
    const r: ResolvedImage | undefined = res.images[im.n];
    const m = meta[im.n] || {};
    const q = (slots[im.n].queries || [im.desc])[0] || im.desc;
    const generic = !im.owner && !(im.files && im.files.length) && isGenericQuery(q, people);
    const reasons: string[] = [];
    if (generic) reasons.push(`generic query "${q}" (name the person/film/venue + the specific thing)`);
    const file = r ? path.join(root, r.src) : null;
    if (!r) reasons.push("no picture");
    const title = String(m.title || im.owner || im.desc);
    // relevance: a searched picture's title/description must name its entity (owner pictures are the owner's call)
    const ent = [person, ...(im.must || [])].filter(Boolean) as string[];
    if (r && r.tier !== "owner-supplied" && r.tier !== "promo-official" && ent.length && !ent.some((e) => e.toLowerCase().split(/\s+/).some((w) => w.length >= 3 && (title + " " + im.desc).toLowerCase().includes(w.toLowerCase()))))
      reasons.push(`relevance: the file title "${title.slice(0, 60)}" does not name ${ent[0]}`);
    picks.push({
      slot: im.n,
      file,
      desc: im.desc,
      role,
      person,
      tier: r?.tier || "missing",
      source: r ? (r.tier === "owner-supplied" || r.tier === "promo-official" ? `owner folder: ${im.owner || path.basename(r.src)}` : m.page || m.url || "") : "",
      licence: r ? (r.tier === "owner-supplied" ? "owner's own" : r.tier === "promo-official" ? `© ${im.credit || "rights holder"}, news commentary` : r.license.toUpperCase()) : "",
      credit: r ? (r.tier === "owner-supplied" ? "—" : r.tier === "promo-official" ? promoCreditText(g.promo_credit, im.credit || "", role) : String(m.creator || r.credit || "")) : "",
      query: q,
      generic,
      pageviews: person && (pv as any)[person]?.views != null ? (pv as any)[person].views : null,
      w: r?.w,
      h: r?.h,
      verdict: "PASS",
      reasons,
    });
  }
  // score every used file + every owner picture (one python call)
  const oFiles = ownerFiles(od);
  const toScore = [...new Map([...picks.filter((p) => p.file).map((p) => [p.file!, { file: p.file!, person: !!p.person && p.role !== "poster" && p.role !== "promo" && p.role !== "place", fit: p.role === "poster" || p.role === "promo" ? "poster" : "billboard" }] as const), ...oFiles.map((f) => [f, { file: f, person: false, fit: "billboard" }] as const)]).values()];
  let scores: Record<string, any> = {};
  try {
    scores = vision({ cmd: "score", face_score: g.face_score, gates: g, files: toScore }).results;
  } catch (e) {
    problems.push(`FAIL: picture scoring did not run (${e instanceof Error ? e.message.slice(0, 200) : e})`);
  }
  for (const p of picks) {
    if (!p.file) continue;
    const s = scores[p.file];
    p.score = s;
    if (!s) continue;
    const isPerson = !!p.person && !["poster", "promo", "place"].includes(p.role);
    if (isPerson && s.reasons?.length && p.tier !== "owner-supplied") p.reasons.push(...s.reasons);
    else if (s.reasons?.length) p.reasons.push(...s.reasons.filter((x: string) => /blurry|black-and-white/.test(x)).map((x: string) => (p.tier === "owner-supplied" ? `note: ${x}` : x)));
    const long = Math.max(s.w, s.h);
    if (p.tier === "owner-supplied" && long < g.owner_min_long_px) p.reasons.push(`owner picture is ${long} px on the long side (< ${g.owner_min_long_px}): small only (≤ ${g.owner_small_max_px} px) or skip`);
    else if (p.tier !== "owner-supplied" && p.tier !== "promo-official" && long < g.min_long_px && !(p.role === "poster" && s.h >= g.poster_min_h_px)) p.reasons.push(`only ${long} px on the long side (want ≥ ${g.min_long_px})`);
  }
  for (const p of picks) {
    const hard = p.reasons.filter((x) => !/^note:|small only/.test(x));
    p.verdict = !p.file ? "FAIL" : hard.length ? (p.tier === "owner-supplied" ? "WARNING" : "FAIL") : p.reasons.length ? "WARNING" : "PASS";
  }
  // official images: max 3 different files
  const promoFiles = new Set(picks.filter((p) => p.tier === "promo-official" && p.file).map((p) => p.file));
  if (g.promo_art !== "allowed" && promoFiles.size) problems.push(`FAIL: promo_art is "${g.promo_art}" but ${promoFiles.size} official picture(s) are used`);
  const cap = promoCap(picks, g);
  if (promoFiles.size > cap.max) problems.push(`FAIL: ${promoFiles.size} different official posters/stills (max ${cap.max}${cap.owner ? ", the owner supplied them" : ""})`);
  // lesser-known people: at most one picture slot... the station rule is measured by the shot-list check
  const used = new Map<string, string[]>();
  for (const im of doc.images) if (im.owner) used.set(im.owner, [...(used.get(im.owner) || []), im.n]);
  const ownerOut = oFiles.map((f) => {
    const s = scores[f] || imageSize(f) || {};
    const long = Math.max(s.w || 0, s.h || 0);
    return { file: f, w: s.w || 0, h: s.h || 0, use: long >= g.owner_min_long_px ? "full" : `small only (≤ ${g.owner_small_max_px} px) or skip`, usedBy: used.get(path.basename(f)) || [] };
  });
  const unusedBig = ownerOut.filter((x) => x.use === "full" && !x.usedBy.length);
  if (unusedBig.length) problems.push(`WARNING: owner pictures not used by any picture line (they win over searched pictures; add "| owner: <file>"): ${unusedBig.map((x) => path.basename(x.file)).join(", ")}`);
  const heroSlots = picks.filter((p) => p.person && p.person === hero && p.file).map((p) => p.slot);
  const posterSlots = picks.filter((p) => (p.role === "poster" || p.role === "promo") && p.file).map((p) => p.slot);
  const verdict = picks.some((p) => p.verdict === "FAIL") || problems.some((x) => x.startsWith("FAIL")) ? "FAIL" : picks.some((p) => p.verdict === "WARNING") || problems.length ? "WARNING" : "PASS";
  const out: PickResult = { run: root, hero, coHero: rk.coHero, lesser: rk.lesser, ranked: rk.ranked, pageviews: pv, heroSlots, posterSlots, picks, owner: { dir: od, files: ownerOut }, promoCount: promoFiles.size, verdict, problems, contactSheet: null };
  const cache = picksCacheDir(root);
  fs.mkdirSync(cache, { recursive: true });
  try {
    out.contactSheet = await contactSheet(out, path.join(cache, "contact-sheet.jpg"));
  } catch (e) {
    problems.push(`WARNING: contact sheet not made (${e instanceof Error ? e.message.slice(0, 120) : e})`);
  }
  writeJsonAtomic(path.join(cache, "picks.json"), out);
  const idx = path.join(root, "index.md");
  writeTextAtomic(idx, upsertBlock(fs.existsSync(idx) ? fs.readFileSync(idx, "utf-8") : "", "Images", "images-table", imagesTable(out)));
  return out;
}

/** the §13.3 `## Images` table (+ hero ranking and problems) */
export function imagesTable(r: PickResult): string {
  const cell = (s: any) => String(s ?? "").replace(/\|/g, "/").replace(/\n/g, " ");
  const pv = (n: string | null) => (n && typeof r.pageviews[n]?.views === "number" ? ` (pageviews 30d: ${r.pageviews[n].views.toLocaleString("en")})` : "");
  const lines = [
    `Hero (Wikipedia pageviews, last 30 days): **${r.hero || "—"}**${pv(r.hero)}; co-hero ${r.coHero || "—"}${pv(r.coHero)}.` + (r.lesser.length ? ` Lesser-known (< 10 % of the hero, one station at most, only when named): ${r.lesser.join(", ")}.` : ""),
    `Ranking: ${r.ranked.map((x) => `${x.name} ${x.views.toLocaleString("en")}`).join(" · ") || "not measured (offline)"}. Official images: ${r.promoCount} (max 3). Verdict: **${r.verdict}**.`,
    ...r.problems.map((p) => `- ${p}`),
    "",
    "| id | file | role | person | source | licence / rights | credit | tier | score | verdict |",
    "|---|---|---|---|---|---|---|---|---|---|",
    ...r.picks.map((p) => {
      const s = p.score;
      const sc = s ? `${s.w}×${s.h}, blur ${s.lapvar}${s.face_h != null ? `, face ${Math.round(s.face_h * 100)} %` : ""}${s.fit_score != null ? `, fit ${s.fit_score}` : ""}` : "";
      return `| ${p.slot} | ${p.file ? cell(path.relative(r.run, p.file)) : "—"} | ${p.role} | ${cell(p.person ? p.person + pv(p.person) : "—")} | ${cell(p.source)} | ${cell(p.licence)} | ${cell(p.credit)} | ${p.tier} | ${cell(sc)} | ${p.verdict}${p.reasons.length ? ": " + cell(p.reasons.join("; ")) : ""} |`;
    }),
    "",
    r.owner.dir ? `Owner pictures (${r.owner.dir}): ${r.owner.files.map((f) => `${path.basename(f.file)} ${f.w}×${f.h} → ${f.use}${f.usedBy.length ? ` (picture ${f.usedBy.join(", ")})` : " (unused)"}`).join("; ")}` : "Owner pictures: none for this story.",
    r.contactSheet ? `Contact sheet for the one vision review: \`${r.contactSheet}\`` : "",
  ];
  return lines.filter((l, i) => l !== "" || i > 0).join("\n");
}

/** one JPEG grid of every picked picture with its id, role and person (the single vision review looks at this) */
async function contactSheet(r: PickResult, out: string): Promise<string> {
  const items = r.picks.filter((p) => p.file);
  const cols = 5, cw = 360, chh = 300;
  const rows = Math.max(1, Math.ceil(items.length / cols));
  const W = cols * cw, H = rows * chh;
  const html = path.join(path.dirname(out), "contact-sheet.html");
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  fs.writeFileSync(
    html,
    `<!doctype html><meta charset="utf-8"><style>body{margin:0;width:${W}px;height:${H}px;background:#15161a;font:15px sans-serif;color:#eee;display:grid;grid-template-columns:repeat(${cols},${cw}px)}figure{margin:0;padding:8px;height:${chh}px;box-sizing:border-box}img{width:100%;height:220px;object-fit:contain;background:#000}figcaption{margin-top:4px;line-height:1.25}b{color:#ffd24d}.f{color:#ff7a7a}</style>` +
      items.map((p) => `<figure><img src="file://${encodeURI(p.file!)}"><figcaption><b>${esc(p.slot)}</b> ${esc(p.role)}${p.person ? " · " + esc(p.person) : ""}<br><span class="${p.verdict === "FAIL" ? "f" : ""}">${esc(p.desc.slice(0, 44))}</span></figcaption></figure>`).join("") +
      `<script>Promise.all([...document.images].map(i=>i.decode().catch(()=>0))).then(()=>{window.__ready=true});window.__seek=async()=>true;</script>`
  );
  const br = new Browser();
  await br.start(W, H);
  try {
    await br.open(html);
    fs.writeFileSync(out, await br.shot(0, "jpeg"));
  } finally {
    await br.stop();
  }
  return out;
}

/** credits line for official pictures in the description */
export function promoCredit(holder: string, role = "poster"): string {
  return promoCreditText(imageGates().promo_credit, holder, role);
}
