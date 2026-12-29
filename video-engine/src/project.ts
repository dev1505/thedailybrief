import { wowMoments } from "./wow.js";
import * as fs from "fs";
import * as path from "path";
import { TEMPLATE_DIR } from "./util.js";
import { Brief } from "./brief.js";
import { Timeline } from "./schedule.js";
import { ResolvedImage } from "./images.js";
import { clipOf } from "./clips.js";

const FONTS: Array<[string, string, string]> = [
  ["Display", "display.woff2", "200 700"],
  ["Text", "text.woff2", "100 900"],
  ["Serif", "serif.woff2", "300 700"],
  ["Clash", "clash.woff2", "200 700"],
  ["Satoshi", "satoshi.woff2", "300 900"],
  ["Mono", "mono.woff2", "100 800"],
  ["Deva", "deva.woff2", "100 900"],
  ["DevaSerif", "devaserif.woff2", "400"],
  // Pip's Street font pairs (config/street.json font_pairs; OFL, self-hosted, Latin subset; each passes the §6.3 word-gap test)
  ["Bricolage", "bricolage.woff2", "200 800"],
  ["Fraunces", "fraunces.woff2", "100 900"],
  ["Sora", "sora.woff2", "100 800"],
  ["SpaceGrotesk", "spacegrotesk.woff2", "300 700"],
  ["Baloo2", "baloo2.woff2", "400 800"],
  ["Manrope", "manrope.woff2", "200 800"],
  // the pixel theme's dot-matrix display face (Departure Mono, OFL, template/fonts/OFL-departuremono.txt)
  ["Departure", "departure.woff2", "400"],
  // the snowpost theme: print and handwriting (both OFL)
  ["Yeseva", "yeseva.woff2", "400"],
  ["CaveatCyr", "caveatcyr.woff2", "400 700"],
  ["Caveat", "caveat.woff2", "400 700"],
  // the knit theme (OFL)
  ["Gabarito", "gabarito.woff2", "400 900"],
  // the kundli theme: Rozha One + Anek Latin, both by Indian foundries (OFL)
  ["Rozha", "rozha.woff2", "400"],
  // the bannerlane theme: Shrikhand, after hand-painted Gujarati shop signs (OFL)
  ["Shrikhand", "shrikhand.woff2", "400"],
  // bannerlane's sound lettering and station boards in the scripts of each city (Ek Type, OFL, template/fonts/OFL-modak-baloo.txt)
  ["ModakDev", "modakdev.woff2", "400"],
  ["BalooDev", "baloodev.woff2", "800"],
  ["BalooBen", "balooben.woff2", "800"],
  ["BalooGuj", "balooguj.woff2", "800"],
  ["BalooKan", "balookan.woff2", "800"],
  ["BalooTam", "balootam.woff2", "800"],
  ["Anek", "aneklatin.woff2", "100 800"],
  // the lifeline theme (OFL)
  ["Unbounded", "unbounded.woff2", "200 900"],
  ["Figtree", "figtree.woff2", "300 900"],
  // the canopy theme (OFL)
  ["YoungSerif", "youngserif.woff2", "400"],
  ["Nunito", "nunito.woff2", "400 900"],
  // the porchlight theme (OFL)
  ["Newsreader", "newsreader.woff2", "400 700"],
  ["Outfit", "outfit.woff2", "400 900"],
  // the kingsize theme: Archivo in its widest and its narrowest cut (OFL, template/fonts/OFL-archivo.txt)
  ["ArchivoWide", "archivowide.woff2", "600 900"],
  ["ArchivoNarrow", "archivonarrow.woff2", "500 900"],
  // the nightflight theme: the whole variable Archivo, every width from 62 to 125 (OFL, template/fonts/OFL-archivo.txt)
  ["ArchivoVar", "archivovar.woff2", "100 900;font-stretch:62% 125%"],
  // the twosides theme: Recursive (OFL, template/fonts/OFL-recursive.txt), whose CASL axis goes from a machine's sans to a hand-brushed one
  ["RecTwo", "recursive.woff2", "300 1000"],
  // the goldline theme: Jost (after the 1920s German sans that also travelled on the Moon plaque) and Martian Mono for its small telemetry notes (both OFL)
  ["Jost", "jost.woff2", "100 900"],
  ["MartianMono", "martianmono.woff2", "100 800"],
];

/** The original templates (commit 7720593, restored on the owner's request 2026-12-20): their own core (kit.js:
 *  animations, the pixel owl's moves, cursor, camera/zoom, section layouts) and their own theme files, unchanged.
 *  Audio, pictures and the script still come from the current pipeline. */
export const CLASSIC_DIR = path.join(TEMPLATE_DIR, "classic");
/** true when a template exists in the original set and BRIEF_ENGINE is not "current" */
export function classicTemplate(name: string | undefined): boolean {
  return process.env.BRIEF_ENGINE !== "current" && !!name && fs.existsSync(path.join(CLASSIC_DIR, "themes", name, "theme.js"));
}
export function classicThemeJs(name: string): string {
  return path.join(CLASSIC_DIR, "themes", name, "theme.js");
}

/** Writes the self-contained page (template + data) that is both the preview and the render source. */
export function writeProject(dir: string, brief: Brief, tl: Timeline, audioName: string, images: Record<string, ResolvedImage>, imagesRoot: string) {
  fs.mkdirSync(dir, { recursive: true });
  if (brief.theme?.engine === "classic") return writeClassic(dir, brief, tl, audioName, images, imagesRoot);
  const theme = brief.theme?.template || "workspace";
  const tf = themeFiles(theme);
  for (const f of ["engine.js", "kit.js", "base.css"]) fs.copyFileSync(path.join(TEMPLATE_DIR, "core", f), path.join(dir, f));
  // a genre theme (theme.json "extends") runs its base theme's choreography with its own skin, labels and mascot
  fs.copyFileSync(tf.js, path.join(dir, "theme.js"));
  fs.writeFileSync(path.join(dir, "theme.css"), tf.css.map((f) => fs.readFileSync(f, "utf-8")).join("\n\n"));

  fs.writeFileSync(
    path.join(dir, "fonts.css"),
    FONTS.map(
      ([fam, file, w]) =>
        `@font-face{font-family:"${fam}";src:url(data:font/woff2;base64,${fs.readFileSync(path.join(TEMPLATE_DIR, "fonts", file)).toString("base64")}) format("woff2");font-weight:${w};font-display:block}`
    ).join("\n")
  );
  fs.writeFileSync(
    path.join(dir, "index.html"),
    `<!doctype html>
<html lang="${brief.lang || "en"}">
<head><meta charset="utf-8"><title>${brief.title.replace(/</g, "&lt;")}</title>
<link rel="stylesheet" href="fonts.css"><link rel="stylesheet" href="base.css"><link rel="stylesheet" href="theme.css"></head>
<body class="t-${tf.base} t-${theme}${tf.meta?.genre ? " g-" + tf.meta.genre : ""} fmt-${brief.format || "long"}${brief.theme?.skin ? " skin-" + brief.theme.skin : ""}${brief.format === "short" || brief.format === "reel" ? " v" : ""}"><div id="stage"></div>
<script src="data.js"></script><script src="engine.js"></script><script src="kit.js"></script><script src="theme.js"></script>
</body></html>
`
  );

  const rel = JSON.parse(JSON.stringify(tl)) as Timeline;
  for (const b of Object.values(rel.blocks)) for (const l of b.lines) l.file = path.relative(dir, l.file);
  const imgs: Record<string, ResolvedImage> = {};
  for (const [k, v] of Object.entries(images)) imgs[k] = { ...v, src: path.relative(dir, path.join(imagesRoot, v.src)) };

  // a 9:16 edition on the shared engine wears its source template's mascot accessory and words (theme.json "mascot", "labels")
  let genre = tf.meta || null;
  const skin = theme === "vertical" ? brief.theme?.skin : undefined;
  if (!genre && skin && skin !== "vertical") {
    try {
      const sm = themeFiles(skin).meta;
      if (sm?.mascot || sm?.labels) genre = { mascot: sm.mascot, labels: sm.labels };
    } catch {}
  }
  fs.writeFileSync(
    path.join(dir, "data.js"),
    `window.__DATA = ${JSON.stringify({ brief: onScreen(brief), timeline: rel, audio: audioName, images: imgs, genre, zones: layoutZones(), layout: layoutRecipes(), street: theme === "street" ? streetData() : undefined })};\nwindow.__DATA.capture = /[?&]capture/.test(location.search);\n`
  );
}

/** Pip's Street settings (config/street.json: camera, Pip sizes, worlds) for the street template. */
export function streetData(file = path.join(TEMPLATE_DIR, "..", "config", "street.json")): any {
  try {
    const c = JSON.parse(fs.readFileSync(file, "utf-8"));
    return { camera: c.camera, pip: c.pip, worlds: c.worlds };
  } catch {
    return null;
  }
}

/** The layout zones (config/design-gates.json → zones): the page reads them as __DATA.zones through K.zones(format),
 *  so the zone numbers live in one place (fix plan step 3). kit.js keeps the same numbers as a fallback. */
export function layoutZones(file = path.join(TEMPLATE_DIR, "..", "config", "design-gates.json")): { short: any; long: any } | null {
  try {
    const z = JSON.parse(fs.readFileSync(file, "utf-8")).zones;
    if (!z?.short || !z?.long) return null;
    const strip = (o: any) => Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith("$")));
    return { short: strip(z.short), long: strip(z.long) };
  } catch {
    return null;
  }
}

/** The news-plan layout data (config/design-gates.json → recipes, text_fit, typography; docs/PLAN_NEWS_VIDEOS.md
 *  §5, §6): the page reads it as __DATA.layout through K.recipe / K.fitText, the layout check reads the same file. */
export function layoutRecipes(file = path.join(TEMPLATE_DIR, "..", "config", "design-gates.json")): { recipes: any; text_fit: any; typography: any } | null {
  try {
    const g = JSON.parse(fs.readFileSync(file, "utf-8"));
    if (!g.recipes || !g.text_fit) return null;
    const strip = (o: any): any => (Array.isArray(o) ? o.map(strip) : o && typeof o === "object" ? Object.fromEntries(Object.entries(o).filter(([k]) => !k.startsWith("$")).map(([k, v]) => [k, strip(v)])) : o);
    return { recipes: strip(g.recipes), text_fit: strip(g.text_fit), typography: strip(g.typography || {}) };
  } catch {
    return null;
  }
}

/** Files of a template. A folder with theme.json {"extends": "premiere", ...} reuses the base theme.js and layers its
 *  own theme.css (skin) on top of the base CSS; theme.json is passed to the page as __DATA.genre. */
export function themeFiles(name: string): { js: string; css: string[]; base: string; meta: any } {
  const dir = path.join(TEMPLATE_DIR, "themes", name);
  if (!fs.existsSync(dir)) throw new Error(`unknown template "${name}"`);
  const mf = path.join(dir, "theme.json");
  const meta = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, "utf-8")) : null;
  if (meta?.extends) {
    const base = themeFiles(meta.extends);
    const own = path.join(dir, "theme.css");
    return { js: base.js, css: [...base.css, ...(fs.existsSync(own) ? [own] : [])], base: base.base, meta: { ...(base.meta || {}), ...meta, name } };
  }
  return { js: path.join(dir, "theme.js"), css: [path.join(dir, "theme.css")], base: name, meta };
}

/** The owner's rule: the video never names its sources (no outlet chips, "Sources:" bills, "Reporting" credits, feed
 *  cards with an outlet name). The page gets a copy of the brief without any outlet field: every `source`,
 *  `publisher` and `outlet` value is emptied wherever it is (prep feed, story lead/related/drivers, …), `sources`
 *  and `refs` are emptied and the upload description is left out. brief.json keeps them for the fact check. */
const SOURCE_KEYS = new Set(["source", "publisher", "outlet", "outlet_name", "outletName", "source_name", "sourceName", "via"]);
export function onScreen(brief: Brief): Brief {
  const strip = (v: any): any => {
    if (Array.isArray(v)) return v.map(strip);
    if (!v || typeof v !== "object") return v;
    const out: any = {};
    for (const [k, x] of Object.entries(v)) {
      if (SOURCE_KEYS.has(k) && typeof x === "string") out[k] = "";
      else if (k === "sources" || k === "refs") out[k] = [];
      else out[k] = strip(x);
    }
    return out;
  };
  const b = strip(brief);
  b.description = "";
  return b as Brief;
}

/** The original page (commit 7720593 writeProject), built from template/classic. The page still gets the
 *  on-screen copy of the brief (no outlet names, the owner's rule). */
function writeClassic(dir: string, brief: Brief, tl: Timeline, audioName: string, images: Record<string, ResolvedImage>, imagesRoot: string) {
  const theme = brief.theme?.template || "workspace";
  const themeDir = path.join(CLASSIC_DIR, "themes", theme);
  if (!fs.existsSync(themeDir)) throw new Error(`unknown original template "${theme}"`);
  for (const f of ["engine.js", "kit.js", "wow.js", "base.css"]) fs.copyFileSync(path.join(CLASSIC_DIR, "core", f), path.join(dir, f));
  // arena styles itself from theme.js and never had a theme.css
  for (const f of ["theme.js", "theme.css"]) {
    if (fs.existsSync(path.join(themeDir, f))) fs.copyFileSync(path.join(themeDir, f), path.join(dir, f));
    else fs.writeFileSync(path.join(dir, f), "");
  }
  // a theme may bring files of its own (a map, a small 3D engine)
  const assets = path.join(themeDir, "assets");
  fs.rmSync(path.join(dir, "assets"), { recursive: true, force: true });
  if (fs.existsSync(assets)) fs.cpSync(assets, path.join(dir, "assets"), { recursive: true });
  // extra typefaces are embedded only for the theme that names them
  const themeCss = fs.readFileSync(path.join(dir, "theme.css"), "utf-8");
  fs.writeFileSync(
    path.join(dir, "fonts.css"),
    [...FONTS.slice(0, 8), ...FONTS.slice(8).filter(([fam]) => fam === "Departure" || themeCss.includes(fam))].map(
      ([fam, file, w]) =>
        `@font-face{font-family:"${fam}";src:url(data:font/woff2;base64,${fs.readFileSync(path.join(TEMPLATE_DIR, "fonts", file)).toString("base64")}) format("woff2");font-weight:${w};font-display:block}`
    ).join("\n")
  );
  fs.writeFileSync(
    path.join(dir, "index.html"),
    `<!doctype html>
<html lang="${brief.lang || "en"}">
<head><meta charset="utf-8"><title>${brief.title.replace(/</g, "&lt;")}</title>
<link rel="stylesheet" href="fonts.css"><link rel="stylesheet" href="base.css"><link rel="stylesheet" href="theme.css"></head>
<body class="t-${theme} fmt-${brief.format || "long"}${brief.theme?.skin ? " skin-" + brief.theme.skin : ""}${brief.format === "short" || brief.format === "reel" ? " v" : ""}"><div id="stage"></div>
<script src="data.js"></script><script src="engine.js"></script><script src="kit.js"></script><script src="wow.js"></script>${fs.existsSync(path.join(assets, "wow.js")) ? '<script src="assets/wow.js"></script>' : ""}<script src="theme.js"></script>
</body></html>
`
  );
  const rel = JSON.parse(JSON.stringify(tl)) as Timeline;
  for (const b of Object.values(rel.blocks)) for (const l of b.lines) l.file = path.relative(dir, l.file);
  const imgs: Record<string, ResolvedImage> = {};
  for (const [k, v] of Object.entries(images)) imgs[k] = { ...v, src: path.relative(dir, path.join(imagesRoot, v.src)), ...clipOf(imagesRoot, k, dir) };
  fs.writeFileSync(
    path.join(dir, "data.js"),
    `window.__DATA = ${JSON.stringify({ brief: onScreen(brief), timeline: rel, audio: audioName, images: imgs, wow: wowMoments(brief, tl) })};\nwindow.__DATA.capture = /[?&]capture/.test(location.search);\n`
  );
}
