import * as fs from "fs";
import * as path from "path";
import { TEMPLATE_DIR } from "./util.js";
import { Brief } from "./brief.js";
import { Timeline } from "./schedule.js";
import { ResolvedImage } from "./images.js";

const FONTS: Array<[string, string, string]> = [
  ["Display", "display.woff2", "200 700"],
  ["Text", "text.woff2", "100 900"],
  ["Serif", "serif.woff2", "300 700"],
  ["Clash", "clash.woff2", "200 700"],
  ["Satoshi", "satoshi.woff2", "300 900"],
  ["Mono", "mono.woff2", "100 800"],
  ["Deva", "deva.woff2", "100 900"],
  ["DevaSerif", "devaserif.woff2", "400"],
];

/** Writes the self-contained page (template + data) that is both the preview and the render source. */
export function writeProject(dir: string, brief: Brief, tl: Timeline, audioName: string, images: Record<string, ResolvedImage>, imagesRoot: string) {
  fs.mkdirSync(dir, { recursive: true });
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
<body class="t-${tf.base} t-${theme}${tf.meta?.genre ? " g-" + tf.meta.genre : ""} fmt-${brief.format || "long"}${brief.format === "short" || brief.format === "reel" ? " v" : ""}"><div id="stage"></div>
<script src="data.js"></script><script src="engine.js"></script><script src="kit.js"></script><script src="theme.js"></script>
</body></html>
`
  );

  const rel = JSON.parse(JSON.stringify(tl)) as Timeline;
  for (const b of Object.values(rel.blocks)) for (const l of b.lines) l.file = path.relative(dir, l.file);
  const imgs: Record<string, ResolvedImage> = {};
  for (const [k, v] of Object.entries(images)) imgs[k] = { ...v, src: path.relative(dir, path.join(imagesRoot, v.src)) };

  fs.writeFileSync(
    path.join(dir, "data.js"),
    `window.__DATA = ${JSON.stringify({ brief, timeline: rel, audio: audioName, images: imgs, genre: tf.meta || null })};\nwindow.__DATA.capture = /[?&]capture/.test(location.search);\n`
  );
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
