// Pip's Street preview fixture (news plan §15 step 5/8): node test/fixtures/street/build.mjs OUT_DIR [--world stadium:gates] [--time night] [--pics DIR]
// → OUT_DIR/en (16:9 street) and OUT_DIR/en-short (9:16 tower): ~30 s, 3 stations (hook hero, a flip-counter station,
// a poster case), Pip walking between them. Pictures: --pics DIR (two files: a photo and a tall poster) else drawn SVGs.
// Then: node bin/video-maker check-layout OUT_DIR  (must PASS).
import * as fs from "node:fs";
import * as path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ENGINE = path.resolve(HERE, "../../..");
const { writeProject } = require(path.join(ENGINE, "dist/project.js"));
const { generateTheme } = require(path.join(ENGINE, "dist/streettheme.js"));

export function buildStreetFixture(out, o = {}) {
  const imgDir = path.join(out, "images");
  fs.mkdirSync(imgDir, { recursive: true });
  const images = {};
  if (o.photo && o.poster) {
    const sz = (f) => {
      const b = fs.readFileSync(f);
      if (b[0] === 0x89) return [b.readUInt32BE(16), b.readUInt32BE(20)];
      let i = 2;
      while (i < b.length) { const m = b[i + 1], l = b.readUInt16BE(i + 2); if (m >= 0xc0 && m <= 0xc2) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + l; }
      return [1000, 1000];
    };
    for (const [k, f] of [["1", o.photo], ["2", o.poster]]) {
      const ext = path.extname(f);
      fs.copyFileSync(f, path.join(imgDir, k + ext));
      const [w, h] = sz(f);
      images[k] = { src: k + ext, w, h, kind: h > w * 1.1 ? "poster" : "photo" };
    }
  } else {
    const svg = (w, h, a, b) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${a}"/><circle cx="${w / 2}" cy="${h * 0.4}" r="${Math.min(w, h) * 0.22}" fill="${b}"/></svg>`;
    fs.writeFileSync(path.join(imgDir, "1.svg"), svg(1600, 1067, "#335c81", "#f3d2b3"));
    fs.writeFileSync(path.join(imgDir, "2.svg"), svg(1000, 1500, "#7a1f2b", "#f3d2b3"));
    images["1"] = { src: "1.svg", w: 1600, h: 1067, kind: "photo" };
    images["2"] = { src: "2.svg", w: 1000, h: 1500, kind: "poster" };
  }
  const theme = generateTheme({ topic: o.topic || "india-sl-odi-street-fixture", date: "2026-12-20", genre: "sports", history: [], pixels: [], ...(o.gen || {}) });
  if (o.world) [theme.kit, theme.variant] = o.world.split(":"), (theme.world = o.world);
  if (o.time) theme.time = o.time;
  if (o.outfit) theme.outfit = o.outfit;
  const L = (id, text, slot, extra = {}) => ({ id, text, slot, ...extra });
  const brief = {
    title: "India win the ODI series", topic: "india-sl-odi", lang: "en", director: false, channel: "The Daily Brief",
    hero: "Shubman Gill|2,1",
    theme: { template: "street", accent: theme.palette.accent, street: theme },
    hook: [L("h1", "Shubman Gill hit **172*** and India took the series.", "1", { mood: "punch" }), L("h2", "Sri Lanka set **312**… it was not enough.", "1")],
    sections: [
      { id: "decider", kind: "numbers", label: "The decider", title: { id: "decider-t", text: "Nine wickets to spare" },
        lines: [L("decider-1", "India chased it down for the loss of one wicket: **9 wkts**.", "1", { cue: "stat-0" }), L("decider-2", "They made **314/1** in 47.2 overs.", "1", { cue: "stat-1" })],
        visual: { stats: [{ big: "9 wkts", small: "win, 16 balls to spare" }, { big: "314/1", small: "in 47.2 overs" }] } },
      { id: "gill", kind: "profile", label: "Gill's night", title: { id: "gill-t", text: "Gill's night" },
        lines: [L("gill-1", "Gill stayed out there till the end, **172*** not out.", "2"), L("gill-2", "Can anyone stop him this season?", "2")], visual: { image: "2" } },
    ],
  };
  // timeline: hook 0–9, sec-0 9–19, sec-1 19–30
  const plan = [["hook", 0, 9, ["h1", "h2"]], ["sec-0", 9, 19, ["decider-1", "decider-2"]], ["sec-1", 19, 30, ["gill-1", "gill-2"]]];
  const all = Object.fromEntries([...brief.hook, ...brief.sections.flatMap((s) => s.lines)].map((l) => [l.id, l]));
  for (const [ed, format] of [["en", "long"], ["en-short", "short"]]) {
    const blocks = {};
    for (const [id, t0, t1, ids] of plan) {
      const per = (t1 - t0 - 1.2) / ids.length;
      blocks[id] = { id, start: t0, end: t1, lines: ids.map((lid, k) => {
        const s0 = t0 + 1.6 + k * per;
        const ws = all[lid].text.replace(/\*\*/g, "").split(/\s+/);
        const step = Math.min(0.36, (per - 0.8) / ws.length);
        const bold = new Set((all[lid].text.match(/\*\*([^*]+)\*\*/g) || []).flatMap((b) => b.replace(/\*\*/g, "").split(/\s+/)));
        return { id: lid, start: s0, end: s0 + ws.length * step, file: path.join(out, "x.mp3"), tokens: ws.map((w, i) => ({ w, s: s0 + i * step, e: s0 + (i + 0.8) * step, em: bold.has(w) })) };
      }) };
    }
    const dir = path.join(out, ed);
    writeProject(dir, { ...brief, format }, { fps: 30, duration: 30, blocks }, "audio.m4a", images, imgDir);
  }
  return { out, theme };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv;
  const arg = (k) => (a.indexOf(k) > 0 ? a[a.indexOf(k) + 1] : undefined);
  const out = path.resolve(a[2] || "street-fixture");
  const pics = arg("--pics");
  const r = buildStreetFixture(out, { topic: arg("--topic"), world: arg("--world"), time: arg("--time"), outfit: arg("--outfit"), photo: arg("--photo") || (pics && path.join(pics, "1797743529572.png")), poster: arg("--poster") || (pics && path.join(pics, "1797743548558.png")) });
  console.log(out, JSON.stringify({ world: r.theme.world, time: r.theme.time, sign: r.theme.sign, fonts: r.theme.fonts, outfit: r.theme.outfit }));
}
