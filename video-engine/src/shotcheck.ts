import * as fs from "fs";
import * as path from "path";
import { Browser } from "./capture.js";
import { loadPage } from "./designcheck.js";
import { loadPicks, PickResult } from "./imagepick.js";
import { sceneTimes } from "./layoutcheck.js";
import { loadScript } from "./script.js";
import { loadGates } from "./sourcenames.js";
import { TEMPLATE_DIR } from "./util.js";

/**
 * Shot-list check (news plan §7.1–7.3, §12 "Shot list"): deterministic, no render. The built page is sampled every
 * `shot_list.sample_s` seconds with the design probe (which pictures are on screen, how big, blurred or not), then:
 *   min-image     every main image stays ≥ 6 s (long) / 3 s (Short); the last one may be cut by the end
 *   changes       ≤ 6 (long) / 10 (Short) main-image changes in any 60 s window
 *   aba           no A→B→A between people within 30 s / 15 s (pictures of unknown subject count as people)
 *   distinct      ≤ runtime ÷ 12 s different pictures (long) / ≤ 8 (Short)
 *   visible       ≤ 2 sharp pictures at once (long) / 1 (Short); camera pans (window.__moving) are skipped
 *   hero          the hero's pictures on screen ≥ 35 % / 40 % of the runtime (any size, billboard/poster case/placard)
 *   short-first   the Short's first frame shows the hero or the poster
 *   poster        movie topics: long = first 3 s + one station + the end scene, ≥ 15 % of runtime; Short = first 2 s + last 3 s
 *   lesser        people under 10 % of the hero's pageviews: at most one station
 *   thumbnails    every picture used by a thumbnail appears in the video
 * A "main" image is the biggest sharp (blur < 8 px), opaque (≥ 0.5) picture of ≥ min_main_area of the frame that is
 * not the page background or its own blurred backdrop.
 */

export type SVerdict = "PASS" | "FAIL" | "WARNING";
export interface ShotRule {
  id: string;
  verdict: SVerdict;
  measured: string;
  threshold: string;
  where?: string[];
}
export interface ShotResult {
  edition: string;
  verdict: "PASS" | "FAIL";
  duration: number;
  runs: Array<{ id: string; start: number; end: number }>;
  rules: ShotRule[];
}
export interface ShotSample {
  t: number;
  moving?: boolean;
  pictures: Array<{ file: string; area: number; opacity: number; blur: number; backdrop?: boolean; zone?: string | null; poster?: boolean }>;
}
export interface ShotContext {
  vertical: boolean;
  duration: number;
  step: number;
  heroFiles: Set<string>;
  posterFiles: Set<string>;
  movie: boolean;
  /** file → person name; files missing here are treated as people for the A→B→A rule unless in nonPerson */
  personOf: Map<string, string>;
  nonPerson: Set<string>;
  lesserFiles: Map<string, string>;
  scenes: Array<{ scene: string; start: number; end: number }>;
  thumbFiles: string[];
  hero: string | null;
  gates?: any;
}

const short = (f: string) => path.basename(f);
const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;

function sharp(p: ShotSample["pictures"][number], minArea: number) {
  return !p.backdrop && p.blur < 8 && p.opacity >= 0.5 && p.area >= minArea && p.zone !== "bg";
}

/** the pure rules on sampled frames (tests feed it samples) */
export function analyzeShots(samples: ShotSample[], c: ShotContext): { runs: ShotResult["runs"]; rules: ShotRule[] } {
  const G = (c.gates || loadGates()).shot_list;
  const L = c.vertical ? G.short : G.long;
  const minA = G.min_main_area;
  const rules: ShotRule[] = [];
  const S = [...samples].sort((a, b) => a.t - b.t);
  const sceneAt = (t: number) => c.scenes.find((s) => t >= s.start && t < s.end)?.scene || c.scenes[c.scenes.length - 1]?.scene || "";

  // main-image runs (gaps without a picture are bridged; pans are skipped)
  const runs: Array<{ id: string; start: number; end: number }> = [];
  for (const s of S) {
    if (s.moving) continue;
    const main = s.pictures.filter((p) => sharp(p, minA)).sort((a, b) => b.area - a.area)[0];
    if (!main) continue;
    const last = runs[runs.length - 1];
    if (last && last.id === main.file) last.end = s.t + c.step;
    else runs.push({ id: main.file, start: s.t, end: s.t + c.step });
  }
  for (const r of runs) r.end = Math.min(r.end, c.duration);

  // 1. minimum time per main image
  const tooShort = runs.filter((r, i) => i < runs.length - 1 && r.end - r.start < L.min_image_s - 1e-6);
  rules.push({ id: "min-image", verdict: tooShort.length ? "FAIL" : "PASS", measured: runs.length ? `shortest ${Math.min(...runs.slice(0, -1).map((r) => r.end - r.start), Infinity).toFixed(1).replace("Infinity", "—")} s; ${tooShort.length} of ${runs.length} main images under` : "no main image", threshold: `≥ ${L.min_image_s} s`, where: tooShort.slice(0, 12).map((r) => `${fmt(r.start)} ${short(r.id)} ${(r.end - r.start).toFixed(1)} s`) });

  // 2. changes per minute (sliding 60 s window over the change times)
  const changes = runs.slice(1).map((r) => r.start);
  let worst = 0, worstAt = 0;
  for (let i = 0; i < changes.length; i++) {
    const n = changes.filter((t) => t >= changes[i] && t < changes[i] + 60).length;
    if (n > worst) (worst = n), (worstAt = changes[i]);
  }
  rules.push({ id: "changes", verdict: worst > L.max_changes_per_min ? "FAIL" : "PASS", measured: `${worst} changes in the busiest minute${worst ? ` (from ${fmt(worstAt)})` : ""}; ${changes.length} in all`, threshold: `≤ ${L.max_changes_per_min} per minute` });

  // 3. A→B→A between people
  const isPerson = (f: string) => !c.nonPerson.has(f);
  const aba: string[] = [];
  for (let i = 1; i + 1 < runs.length; i++) {
    const a = runs[i - 1], b = runs[i], a2 = runs[i + 1];
    if (a.id !== a2.id || !isPerson(a.id) || !isPerson(b.id)) continue;
    const pa = c.personOf.get(a.id), pb = c.personOf.get(b.id);
    if (pa && pb && pa === pb) continue; // two photos of the same person are not a flip
    if (a2.start - a.end < L.aba_s) aba.push(`${fmt(a.start)} ${pa || short(a.id)} → ${pb || short(b.id)} → ${pa || short(a.id)} (back after ${(a2.start - a.end).toFixed(1)} s)`);
  }
  rules.push({ id: "aba", verdict: aba.length ? "FAIL" : "PASS", measured: `${aba.length} A→B→A flip(s)`, threshold: `none within ${L.aba_s} s`, where: aba.slice(0, 12) });

  // 4. distinct pictures in the whole video
  const all = new Set<string>();
  for (const s of S) for (const p of s.pictures) if (sharp(p, minA)) all.add(p.file);
  const maxD = c.vertical ? L.max_distinct : Math.floor(c.duration / L.distinct_per_s);
  rules.push({ id: "distinct", verdict: all.size > maxD ? "FAIL" : "PASS", measured: `${all.size} different pictures`, threshold: `≤ ${maxD}${c.vertical ? "" : ` (${Math.round(c.duration)} s ÷ ${L.distinct_per_s} s)`}` });

  // 5. pictures visible at once
  let maxV = 0, maxVAt = 0;
  for (const s of S) {
    if (s.moving) continue;
    const n = new Set(s.pictures.filter((p) => sharp(p, minA)).map((p) => p.file)).size;
    if (n > maxV) (maxV = n), (maxVAt = s.t);
  }
  rules.push({ id: "visible", verdict: maxV > L.max_visible ? "FAIL" : "PASS", measured: `up to ${maxV} at once${maxV ? ` (${fmt(maxVAt)})` : ""}`, threshold: `≤ ${L.max_visible}` });

  // 6. hero time
  const onScreen = (s: ShotSample, set: Set<string>) => s.pictures.some((p) => set.has(p.file) && !p.backdrop && p.opacity >= 0.3 && p.area >= 0.005);
  if (!c.heroFiles.size) rules.push({ id: "hero", verdict: "FAIL", measured: c.hero ? `no picture of the hero (${c.hero})` : "no hero known (run pick-images, or give the script a hero: line)", threshold: `≥ ${Math.round(L.hero_share * 100)} % of the runtime` });
  else {
    const share = S.filter((s) => onScreen(s, c.heroFiles)).length / Math.max(1, S.length);
    rules.push({ id: "hero", verdict: share < L.hero_share ? "FAIL" : "PASS", measured: `${c.hero || "hero"} on screen ${Math.round(share * 100)} % of the runtime`, threshold: `≥ ${Math.round(L.hero_share * 100)} %` });
  }

  // 7. the Short opens on the hero or the poster
  if (c.vertical) {
    const first = S.filter((s) => s.t <= c.step + 1e-6);
    const ok = first.some((s) => onScreen(s, c.heroFiles) || onScreen(s, c.posterFiles) || s.pictures.some((p) => p.poster && !p.backdrop));
    rules.push({ id: "short-first", verdict: ok ? "PASS" : "FAIL", measured: ok ? "hero/poster in the first frame" : `first frame shows ${first[0]?.pictures.filter((p) => !p.backdrop).map((p) => short(p.file)).join(", ") || "no picture"}`, threshold: "hero or poster" });
  }

  // 8. poster presence (movie topics)
  if (c.movie) {
    const isPoster = (s: ShotSample) => onScreen(s, c.posterFiles) || s.pictures.some((p) => p.poster && !p.backdrop && p.opacity >= 0.3);
    const within = (a: number, b: number) => S.filter((s) => s.t >= a && s.t < b).some(isPoster);
    const miss: string[] = [];
    if (c.vertical) {
      if (!within(0, G.short.poster_first_s)) miss.push(`not in the first ${G.short.poster_first_s} s`);
      if (!within(c.duration - G.short.poster_last_s, c.duration + 1)) miss.push(`not in the last ${G.short.poster_last_s} s`);
    } else {
      const share = S.filter(isPoster).length / Math.max(1, S.length);
      if (!within(0, G.long.poster_hook_s)) miss.push(`not in the hook (first ${G.long.poster_hook_s} s)`);
      const mids = c.scenes.slice(1, -1);
      if (!mids.some((sc) => within(sc.start, sc.end))) miss.push("in no station");
      const end = c.scenes[c.scenes.length - 1];
      if (end && !within(end.start, end.end + 1)) miss.push("not in the end scene");
      if (share < G.long.poster_share) miss.push(`on screen ${Math.round(share * 100)} % (want ≥ ${Math.round(G.long.poster_share * 100)} %)`);
    }
    rules.push({ id: "poster", verdict: miss.length ? "FAIL" : "PASS", measured: miss.length ? miss.join("; ") : "poster in all required places", threshold: c.vertical ? `first ${G.short.poster_first_s} s + last ${G.short.poster_last_s} s` : `hook ${G.long.poster_hook_s} s + a station + end, ≥ ${Math.round(G.long.poster_share * 100)} %` });
  }

  // 9. lesser-known people: one station at most
  const lesserBad: string[] = [];
  const byPerson = new Map<string, Set<string>>();
  for (const s of S) for (const p of s.pictures) if (c.lesserFiles.has(p.file) && sharp(p, minA)) {
    const who = c.lesserFiles.get(p.file)!;
    if (!byPerson.has(who)) byPerson.set(who, new Set());
    byPerson.get(who)!.add(sceneAt(s.t));
  }
  const maxSt = (c.gates || loadGates()).images?.lesser_known_max_stations ?? 1;
  for (const [who, sc] of byPerson) if (sc.size > maxSt) lesserBad.push(`${who} in ${sc.size} stations (${[...sc].join(", ")})`);
  if (c.lesserFiles.size) rules.push({ id: "lesser", verdict: lesserBad.length ? "FAIL" : "PASS", measured: lesserBad.join("; ") || "lesser-known people within one station", threshold: `≤ ${maxSt} station each` });

  // 10. thumbnail pictures appear in the video
  const seen = new Set<string>();
  for (const s of S) for (const p of s.pictures) if (!p.backdrop) seen.add(p.file);
  const notIn = c.thumbFiles.filter((f) => !seen.has(f));
  if (c.thumbFiles.length) rules.push({ id: "thumbnails", verdict: notIn.length ? "FAIL" : "PASS", measured: notIn.length ? `not in the video: ${notIn.map(short).join(", ")}` : `${c.thumbFiles.length} thumbnail picture(s), all in the video`, threshold: "every thumbnail picture appears in the video" });

  return { runs, rules };
}

/** hero / poster / people / thumbnail files for an edition (absolute paths, as the probe reports them) */
export function shotContext(edDir: string, page: any, picks: PickResult | null, runDir: string): Omit<ShotContext, "duration" | "step" | "vertical" | "scenes"> {
  const imgs: Record<string, any> = page.images || {};
  const abs = (slot: string) => (imgs[slot]?.src ? path.resolve(edDir, imgs[slot].src) : null);
  const files = (slots: string[]) => new Set(slots.map(abs).filter(Boolean) as string[]);
  const heroLine = String(page.brief?.hero || "");
  let hero: string | null = picks?.hero || heroLine.split("|")[0].trim() || null;
  const heroSlots = picks?.heroSlots?.length ? picks.heroSlots : heroLine.split("|")[1]?.split(",").map((x) => x.trim()).filter(Boolean) || [];
  const personOf = new Map<string, string>();
  const nonPerson = new Set<string>();
  const lesserFiles = new Map<string, string>();
  const posterSlots = [...(picks?.posterSlots || [])];
  if (picks) {
    for (const p of picks.picks) {
      const f = abs(p.slot);
      if (!f) continue;
      if (p.person && !["poster", "promo", "place"].includes(p.role)) personOf.set(f, p.person);
      else nonPerson.add(f);
      if (p.person && picks.lesser.includes(p.person)) lesserFiles.set(f, p.person);
    }
  } else {
    // no picks yet: the script's picture lines (role/person/must) and slot labels
    const sf = path.join(runDir, "script.md");
    if (fs.existsSync(sf)) {
      const { doc } = loadScript(sf);
      for (const im of doc.images) {
        const f = abs(im.n);
        if (!f) continue;
        if (im.role === "poster" || /\bposter\b/i.test(im.desc)) posterSlots.push(im.n);
        if (im.person || im.must?.length) personOf.set(f, im.person || im.must![0]);
        else if (/stadium|ground|city|venue|theatre|theater|cinema|crowd|audience|building|skyline|sign/i.test(im.desc)) nonPerson.add(f);
      }
    }
  }
  for (const [slot, v] of Object.entries(imgs)) if (/poster/i.test(slot) || /poster/i.test(String(v?.src || ""))) posterSlots.push(slot);
  // thumbnails.json: [{file, pictures: [run-relative]}] (older: picture)
  const thumbFiles: string[] = [];
  const tj = path.join(edDir, "thumbnails.json");
  if (fs.existsSync(tj))
    for (const t of JSON.parse(fs.readFileSync(tj, "utf-8"))) for (const p of [...(t.pictures || []), ...(t.picture ? [t.picture] : [])]) thumbFiles.push(path.resolve(runDir, p));
  // movie topics by the script's genre (the brief's theme category is a template hint and can say "movie" for sport);
  // a run without a script falls back to it. Official promo graphics in a sports story do not make it a movie topic.
  const sf = path.join(runDir, "script.md");
  const genre = fs.existsSync(sf) ? String(loadScript(sf).doc.meta.genre || loadScript(sf).doc.meta.category || "") : "";
  const cat = (genre || String(page.brief?.theme?.category || page.genre || "")).toLowerCase();
  const movie = (loadGates().shot_list.movie_genres as string[]).includes(cat);
  // the hero line's own pictures are the hero's (a script without person: fields still names them there)
  const heroFiles = files(heroSlots);
  if (hero) for (const f of heroFiles) if (!personOf.has(f) && !nonPerson.has(f)) personOf.set(f, hero);
  return { heroFiles, posterFiles: files(posterSlots), movie, personOf, nonPerson, lesserFiles, thumbFiles: [...new Set(thumbFiles)], hero };
}

export async function checkShotsEdition(edDir: string, o: { edition?: string; runDir?: string } = {}): Promise<ShotResult> {
  const gates = loadGates();
  const page = loadPage(edDir);
  const fmtName = page.brief.format || "long";
  const vertical = fmtName === "short" || fmtName === "reel";
  const W = vertical ? 1080 : 1920, H = vertical ? 1920 : 1080;
  const runDir = o.runDir || path.dirname(edDir);
  const step = gates.shot_list.sample_s;
  const duration = +page.timeline.duration;
  const probe = fs.readFileSync(path.join(TEMPLATE_DIR, "core", "designprobe.js"), "utf-8");
  const samples: ShotSample[] = [];
  const br = new Browser();
  await br.start(W, H);
  try {
    await br.open(path.join(edDir, "index.html"));
    await br.eval(probe);
    await br.eval("window.__dp.init()", true);
    for (let t = 0; t < duration; t += step) {
      const s = await br.eval(`(async () => { await window.__seek(${t.toFixed(3)}); const r = window.__dp.sample(); r.moving = !!(window.__moving && window.__moving(${t.toFixed(3)})); return r; })()`, true);
      samples.push({ t, moving: !!s.moving, pictures: (s.pictures || []).map((p: any) => ({ ...p, file: path.resolve(p.file) })) });
    }
  } finally {
    await br.stop();
  }
  const scenes = sceneTimes(page.timeline, false).map((s) => ({ scene: s.scene, start: s.start, end: s.end }));
  const ctx: ShotContext = { ...shotContext(edDir, page, loadPicks(runDir), runDir), vertical, duration, step, scenes, gates };
  const { runs, rules } = analyzeShots(samples, ctx);
  return { edition: o.edition || path.basename(edDir), verdict: rules.some((r) => r.verdict === "FAIL") ? "FAIL" : "PASS", duration, runs, rules };
}

/** markdown rows for index.md ## QA */
export function shotLines(r: ShotResult): string[] {
  return r.rules.map((x) => `| ${r.edition} | shot-list: ${x.id} | ${x.verdict} | ${x.measured.replace(/\|/g, "/")} (want ${x.threshold})${x.where?.length ? "; " + x.where.slice(0, 3).join("; ").replace(/\|/g, "/") : ""} |`);
}
