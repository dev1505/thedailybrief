import * as fs from "fs";
import * as path from "path";
import { spawnSync } from "child_process";
import { ENGINE_ROOT, FFMPEG, expandHome } from "./util.js";

/**
 * Pip's Street theme generator (docs/PLAN_NEWS_VIDEOS.md §4.5): a seeded pick of world, time of day, palette (from the
 * hero picture, k-means 5 colours), building style, font pair, sign style, Pip outfit, transition and sound pack, then a
 * history check against ~/Videos/_history.md: re-roll when the same combination was used in the last 30 videos or the
 * same palette + time of day in the last 7. The owner's rule on top (2026-12-20, "every video looked the same"): the
 * previous video's world, time of day, palette, font pair and sign style are never repeated in the next one either.
 * No AI, no network. Same seed + same history ⇒ same theme.
 */

export interface StreetTheme {
  seed: string;
  genre: string;
  world: string; // kit:variant, e.g. "stadium:gates"
  kit: string;
  variant: string;
  time: string;
  palette: { key: string; colors: string[]; accent: string; accent2: string; ink: string; paper: string; source: string };
  building: string;
  fonts: { id: string; head: string; body: string };
  sign: string;
  outfit: string;
  transition: string;
  sound: string;
  rerolls: number;
}

export const STREET_CONFIG = path.join(ENGINE_ROOT, "config", "street.json");
export function streetConfig(file = STREET_CONFIG): any {
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

/* ---------------- seeded random ---------------- */
export function hashStr(s: string): number {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619);
  return x >>> 0;
}
export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------- colour ---------------- */
type RGB = [number, number, number];
const hex = (c: RGB) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const fromHex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (mx + mn) / 2;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}
export function hslToHex(h: number, s: number, l: number): string {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return hex([(r + m) * 255, (g + m) * 255, (b + m) * 255]);
}
export function luminance(h: string): number {
  const c = fromHex(h).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** k-means (k colours) on RGB pixels; deterministic (seeded init), sorted by cluster size */
export function kmeans(px: RGB[], k = 5, seed = 7): Array<{ c: RGB; n: number }> {
  if (!px.length) return [];
  const r = mulberry(seed);
  let cent: RGB[] = Array.from({ length: k }, () => px[Math.floor(r() * px.length)].slice() as RGB);
  let assign = new Array(px.length).fill(0);
  for (let it = 0; it < 12; it++) {
    assign = px.map((p) => {
      let best = 0, bd = Infinity;
      cent.forEach((c, i) => {
        const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
        if (d < bd) (bd = d), (best = i);
      });
      return best;
    });
    cent = cent.map((c, i) => {
      const m = px.filter((_, j) => assign[j] === i);
      return m.length ? ([0, 1, 2].map((ch) => m.reduce((a, p) => a + p[ch], 0) / m.length) as RGB) : c;
    });
  }
  return cent.map((c, i) => ({ c, n: assign.filter((a) => a === i).length })).sort((a, b) => b.n - a.n);
}

/** the picture's pixels, 24×24, through ffmpeg (no image library in node) */
export function samplePixels(file: string): RGB[] {
  const r = spawnSync(FFMPEG, ["-v", "error", "-i", file, "-vf", "scale=24:24", "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { maxBuffer: 1 << 20 });
  if (r.status !== 0 || !r.stdout || r.stdout.length < 3) return [];
  const out: RGB[] = [];
  for (let i = 0; i + 2 < r.stdout.length; i += 3) out.push([r.stdout[i], r.stdout[i + 1], r.stdout[i + 2]]);
  return out;
}

/**
 * Palette from the hero picture: k-means 5 colours, then the `pick`-th most colourful one becomes the accent, shifted
 * until it reads (contrast ≥ 4.5 against the sign paper); accent2 is its partner. key = hue bucket (12) + pick, so the
 * history can tell two palettes apart. Without a picture the seed picks a hue.
 */
export function paletteFrom(px: RGB[], pick: number, rnd: () => number): StreetTheme["palette"] {
  const cl = kmeans(px, 5, 11);
  const sat = cl
    .map((x) => ({ ...x, hsl: rgbToHsl(x.c) }))
    .filter((x) => x.hsl[2] > 0.12 && x.hsl[2] < 0.9)
    .sort((a, b) => b.hsl[1] - a.hsl[1]);
  let h: number, s: number, source: string;
  if (sat.length && sat[0].hsl[1] > 0.12) {
    const c = sat[Math.min(pick, sat.length - 1)];
    h = c.hsl[0];
    s = Math.max(0.55, Math.min(0.85, c.hsl[1] + 0.25));
    source = "hero picture (k-means 5)";
  } else {
    h = Math.floor(rnd() * 360);
    s = 0.7;
    source = "seed (no usable picture colours)";
  }
  // a second, hue-shifted pick gives every run its own variation even with the same picture
  h = (h + [0, 28, -28, 160][pick % 4] + 360) % 360;
  const paper = hslToHex(h, 0.45, 0.95);
  const ink = hslToHex(h, 0.45, 0.12);
  let l = 0.42;
  let accent = hslToHex(h, s, l);
  while (contrast(accent, paper) < 4.5 && l > 0.15) accent = hslToHex(h, s, (l -= 0.03));
  const accent2 = hslToHex(h + 150, Math.min(0.8, s), 0.55);
  return { key: `h${Math.round(h / 30) % 12}`, colors: cl.map((x) => hex(x.c)), accent, accent2, ink, paper, source };
}

/* ---------------- history ---------------- */
export interface HistoryRow {
  date: string;
  run: string;
  world: string;
  time: string;
  palette: string;
  building: string;
  fonts: string;
  sign: string;
  outfit: string;
  transition: string;
  sound: string;
}
const COLS: Array<keyof HistoryRow> = ["date", "run", "world", "time", "palette", "building", "fonts", "sign", "outfit", "transition", "sound"];
export function historyFile(cfg = streetConfig()): string {
  return process.env.DAILYBRIEF_HISTORY || expandHome(cfg.history.file);
}
export function readHistory(file: string): HistoryRow[] {
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, "utf-8")
    .split("\n")
    .filter((l) => /^\|\s*\d{4}-\d\d-\d\d/.test(l))
    .map((l) => {
      const c = l.split("|").slice(1, -1).map((x) => x.trim());
      return Object.fromEntries(COLS.map((k, i) => [k, c[i] || ""])) as unknown as HistoryRow;
    });
}
export function historyRow(t: StreetTheme, run: string, date: string): HistoryRow {
  return { date, run, world: t.world, time: t.time, palette: t.palette.key, building: t.building, fonts: t.fonts.id, sign: t.sign, outfit: t.outfit, transition: t.transition, sound: t.sound };
}
export function appendHistory(file: string, row: HistoryRow): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (!fs.existsSync(file))
    fs.writeFileSync(
      file,
      `# Theme history (Pip's Street, news plan §4.5)\n\nOne line per video. The generator re-rolls a theme that repeats a combination of the last 30 lines, a palette + time of day of the last 7, or any of world / time / palette / fonts / sign of the line before.\n\n| ${COLS.join(" | ")} |\n|${COLS.map(() => "---").join("|")}|\n`
    );
  fs.appendFileSync(file, `| ${COLS.map((k) => String(row[k]).replace(/\|/g, "/")).join(" | ")} |\n`);
}
export const comboKey = (r: Pick<HistoryRow, "world" | "time" | "palette" | "building" | "fonts" | "sign" | "outfit" | "transition">) =>
  [r.world, r.time, r.palette, r.building, r.fonts, r.sign, r.outfit, r.transition].join("|");

/** why a candidate may not be used (empty = fine) */
export function repeatReason(row: HistoryRow, hist: HistoryRow[], cfg = streetConfig()): string {
  const H = cfg.history;
  const key = comboKey(row);
  const last30 = hist.slice(-H.combo_window);
  if (last30.some((h) => comboKey(h) === key)) return `same combination as one of the last ${H.combo_window}`;
  if (hist.slice(-H.palette_time_window).some((h) => h.palette === row.palette && h.time === row.time)) return `same palette + time of day as one of the last ${H.palette_time_window}`;
  const prev = hist[hist.length - 1];
  if (prev) for (const k of ["world", "time", "palette", "fonts", "sign"] as const) if (prev[k] === row[k]) return `same ${k} as the previous video`;
  return "";
}

export function normGenre(g: string | undefined, cfg = streetConfig()): string {
  const x = String(g || "general").toLowerCase().trim();
  if (cfg.genre_worlds[x]) return x;
  const a = cfg.genre_alias[x];
  return a && cfg.genre_worlds[a] ? a : "general";
}

export interface GenOpts {
  topic: string;
  date: string;
  genre?: string;
  heroImage?: string | null;
  history?: HistoryRow[];
  pixels?: RGB[]; // tests: skip ffmpeg
  cfg?: any;
}

/** pick a theme for one video; re-rolls (a new seed per attempt) until the history rules pass */
export function generateTheme(o: GenOpts): StreetTheme {
  const cfg = o.cfg || streetConfig();
  const genre = normGenre(o.genre, cfg);
  const hist = o.history || [];
  const px = o.pixels || (o.heroImage && fs.existsSync(o.heroImage) ? samplePixels(o.heroImage) : []);
  const worlds: string[] = cfg.genre_worlds[genre];
  // the world alternates: the genre's worlds not used last time for this genre come first
  const lastSame = [...hist].reverse().find((h) => worlds.includes(h.world));
  let best: StreetTheme | null = null;
  for (let attempt = 0; attempt < cfg.history.max_rerolls; attempt++) {
    const seed = `${o.topic}|${o.date}|${attempt}`;
    const r = mulberry(hashStr(seed));
    const P = <T>(a: T[]) => a[Math.floor(r() * a.length)];
    const wpool = lastSame && attempt < cfg.history.max_rerolls / 2 ? worlds.filter((w) => w !== lastSame.world) : worlds;
    const world = P(wpool);
    const time = P(cfg.time_of_day as string[]);
    const pick = Math.floor(r() * 4);
    const palette = paletteFrom(px, pick, r);
    const building = P(cfg.building as string[]);
    const fonts = P(cfg.font_pairs as Array<{ id: string; head: string; body: string }>);
    const sign = P(cfg.sign_style as string[]);
    const outfit = time === "rain-night" && genre !== "sports" ? cfg.outfit.rain : cfg.outfit[genre] || "none";
    const transition = time === "rain-night" ? "pan+rain" : P((cfg.transition as string[]).filter((x) => x !== "pan+rain"));
    const sound = P(cfg.sound_pack as string[]);
    const [kit, variant] = world.split(":");
    const t: StreetTheme = { seed, genre, world, kit, variant, time, palette, building, fonts, sign, outfit, transition, sound, rerolls: attempt };
    if (!best) best = t;
    if (!repeatReason(historyRow(t, "", o.date), hist, cfg)) return t;
  }
  return best!;
}

/** the `## Theme` block for index.md */
export function themeMarkdown(t: StreetTheme): string {
  return [
    "## Theme",
    "",
    `- template: Pip's Street (street), Shorts: Pip's Tower`,
    `- world: ${t.world} (genre ${t.genre})`,
    `- time of day: ${t.time}`,
    `- palette: ${t.palette.key}, accent ${t.palette.accent}, accent 2 ${t.palette.accent2}, paper ${t.palette.paper}, ink ${t.palette.ink} (from ${t.palette.source}: ${t.palette.colors.join(" ")})`,
    `- building style: ${t.building}`,
    `- fonts: ${t.fonts.head} + ${t.fonts.body}`,
    `- sign style: ${t.sign}`,
    `- Pip outfit: ${t.outfit}`,
    `- transition: ${t.transition}`,
    `- sound pack: ${t.sound}`,
    `- seed: ${t.seed} (re-rolls: ${t.rerolls})`,
    "",
  ].join("\n");
}
export function upsertSection(md: string, heading: string, body: string): string {
  const re = new RegExp(`^${heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^\\n]*\\n[\\s\\S]*?(?=^## |(?![\\s\\S]))`, "m");
  if (re.test(md)) return md.replace(re, body.endsWith("\n") ? body + "\n" : body + "\n\n");
  return (md.trimEnd() ? md.trimEnd() + "\n\n" : "") + body;
}

/**
 * The run's theme: reuse the one saved in the cache (re-renders keep their look), else generate one, write
 * `## Theme` into RUN/index.md and append a line to the history. `fresh` (--variant) forces a new one.
 */
export function themeForRun(runDir: string, o: { topic: string; date: string; genre?: string; heroImage?: string | null; fresh?: boolean }): StreetTheme {
  const cache = path.join(require("./runfolder.js").cacheRoot(), path.basename(path.resolve(runDir)));
  const saved = path.join(cache, "street-theme.json");
  if (!o.fresh && fs.existsSync(saved)) {
    try {
      return JSON.parse(fs.readFileSync(saved, "utf-8"));
    } catch {}
  }
  const cfg = streetConfig();
  const hf = historyFile(cfg);
  const t = generateTheme({ ...o, history: readHistory(hf), cfg });
  fs.mkdirSync(cache, { recursive: true });
  fs.writeFileSync(saved, JSON.stringify(t, null, 2));
  appendHistory(hf, historyRow(t, path.basename(path.resolve(runDir)), o.date));
  const idx = path.join(runDir, "index.md");
  fs.writeFileSync(idx, upsertSection(fs.existsSync(idx) ? fs.readFileSync(idx, "utf-8") : "", "## Theme", themeMarkdown(t)));
  return t;
}
