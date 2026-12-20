// Builds the layout-recipe fixture editions (news plan §15 step 4): node test/fixtures/recipes/build.mjs OUT_DIR
// → OUT_DIR/en (16:9, all 7 recipes) and OUT_DIR/en-short (9:16, the 5 recipes a Short allows), each a normal
// edition page (project.ts writeProject + this folder's theme.js/theme.css), plus OUT_DIR/images/*.svg.
// Then: node bin/video-maker check-layout OUT_DIR  (must PASS).  Pass --bad to put a sign on the picture (must FAIL).
import * as fs from "node:fs";
import * as path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const { writeProject } = require("../../../dist/project.js");

export function buildFixture(out, o = {}) {
  const imgDir = path.join(out, "images");
  fs.mkdirSync(imgDir, { recursive: true });
  const svg = (w, hgt, a, b, label) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${hgt}" viewBox="0 0 ${w} ${hgt}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="${w}" height="${hgt}" fill="url(#g)"/><circle cx="${w / 2}" cy="${hgt * 0.4}" r="${Math.min(w, hgt) * 0.22}" fill="#f3d2b3"/><rect x="${w * 0.25}" y="${hgt * 0.62}" width="${w * 0.5}" height="${hgt * 0.3}" rx="30" fill="#22304f"/><text x="${w / 2}" y="${hgt * 0.95}" font-size="${hgt * 0.04}" text-anchor="middle" fill="#fff">${label}</text></svg>`;
  const pics = { poster: [1000, 1500, "#7a1f2b", "#1d1d3b"], photo: [1600, 1067, "#335c81", "#9cc5a1"], photo2: [1600, 1067, "#8e5572", "#f2c57c"] };
  const images = {};
  for (const [k, [w, hgt, a, b]] of Object.entries(pics)) {
    fs.writeFileSync(path.join(imgDir, `${k}.svg`), svg(w, hgt, a, b, k));
    images[k] = { src: `${k}.svg`, w, h: hgt, kind: k === "poster" ? "poster" : "photo" };
  }
  const long = [
    { id: "s1", recipe: "hero-left", image: "photo", sign: "Did It Beat Endgame?" },
    { id: "s2", recipe: "poster-case", image: "poster", sign: "The Poster Is Out" },
    { id: "s3", recipe: "face-off", image: "photo", image2: "photo2", sign: "vs" },
    { id: "s4", recipe: "counter", image: "photo2", sign: "₹131 crore" },
    { id: "s5", recipe: "pip-talk", sign: "So What Happens Next?" },
    { id: "s6", recipe: "reaction-wall", sign: "What fans said", cards: ["Loud cheers at the end", "Mixed on the runtime", "Wants a sequel soon"] },
    { id: "s7", recipe: "hero-right", image: "photo", sign: "Day One Record" },
  ];
  const short = long.filter((s) => s.recipe !== "face-off" && s.recipe !== "hero-right");
  for (const [ed, scenes, format] of [["en", long, "long"], ["en-short", short, "short"]]) {
    const dir = path.join(out, ed);
    let t = 0;
    const blocks = {};
    for (const s of scenes) {
      const words = s.sign.split(/\s+/);
      const tokens = words.map((w, i) => ({ w, s: t + 0.4 + i * 0.35, e: t + 0.7 + i * 0.35 }));
      blocks[s.id] = { id: s.id, start: t, end: t + 3, lines: [{ id: s.id + "-1", start: t + 0.4, end: t + 0.4 + words.length * 0.35, file: path.join(out, "x.mp3"), tokens }] };
      t += 3;
    }
    const tl = { fps: 30, duration: t, blocks };
    const brief = { title: "Layout recipe fixture", lang: "en", format, director: false, theme: { template: "workspace", accent: "#c0392b" }, fixture: { scenes } };
    writeProject(dir, brief, tl, "audio.m4a", images, imgDir);
    fs.copyFileSync(path.join(HERE, "theme.js"), path.join(dir, "theme.js"));
    let css = fs.readFileSync(path.join(HERE, "theme.css"), "utf8");
    if (o.font) css += `\n/* --font: every sign in one face */\n.fx-sign-tx, .fx-card-tx { font-family: "${o.font}", sans-serif !important; }\n`;
    if (o.bad) css += "\n/* --bad: the sign moved onto the picture */\n.zone-sign { left: 300px !important; top: 300px !important; }\n";
    fs.writeFileSync(path.join(dir, "theme.css"), css);
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = path.resolve(process.argv[2] || "recipe-fixture");
  const fi = process.argv.indexOf("--font");
  buildFixture(out, { bad: process.argv.includes("--bad"), font: fi > 0 ? process.argv[fi + 1] : undefined });
  console.log(out);
}
