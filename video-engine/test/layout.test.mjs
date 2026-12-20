// News plan §5 + §6 (docs/PLAN_NEWS_VIDEOS.md): layout recipes as data, K.recipe/K.fitText, the typography rules and
// `video-maker check-layout`. Pure tests feed evaluateFrame synthetic boxes; the last test builds the recipe fixture
// (test/fixtures/recipes) and runs the real check in headless Chrome (skipped when Chrome is missing).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, "..");
const { loadGates } = require("../dist/sourcenames.js");
const { layoutRecipes } = require("../dist/project.js");
const LC = require("../dist/layoutcheck.js");
const G = loadGates();
const KIT = fs.readFileSync(path.join(ROOT, "template", "core", "kit.js"), "utf8");

/** the pure recipes block of kit.js as K-like functions for a format */
function kitRecipes(FORMAT = "long") {
  const a = KIT.indexOf("const ZONES_DEFAULT");
  const b = KIT.indexOf("// the zones as CSS variables");
  const zsrc = KIT.slice(a, KIT.lastIndexOf("{", b));
  const r0 = KIT.indexOf("/* recipes:begin");
  const r1 = KIT.indexOf("/* recipes:end */");
  assert.ok(r0 > 0 && r1 > r0, "recipes block found in kit.js");
  const D = { layout: layoutRecipes() };
  const fn = new Function("D", "FORMAT", "VERTICAL", "document", `${zsrc}\n${KIT.slice(r0, r1)}\nreturn { recipe, recipeNames, textSize };`);
  return fn(D, FORMAT, FORMAT !== "long", { getElementById: () => null });
}
const span = (z) => [z.x[0], z.x[1], z.y[0], z.y[1]];

test("§5.2 long recipe zones are the plan's numbers", () => {
  const L = G.recipes.long.list;
  assert.deepEqual(span(L["hero-left"].image), [96, 1056, 120, 840]);
  assert.deepEqual(span(L["hero-left"].sign), [1140, 1824, 160, 560]);
  assert.deepEqual(span(L["hero-left"].pip), [1140, 1824, 600, 940]);
  assert.deepEqual(span(L["poster-case"].image), [260, 760, 100, 850]);
  assert.equal((760 - 260) / (850 - 100), 2 / 3, "poster case is 2:3");
  // face-off: the plan's zones collided (pip vs image / vs board); minimal shrink, orchestrator decision 2026-12-20
  assert.deepEqual(span(L["face-off"].image), [96, 860, 140, 820]);
  assert.deepEqual(span(L["face-off"].image2), [1060, 1824, 140, 820]);
  assert.deepEqual(span(L["face-off"].sign), [880, 1040, 200, 560]);
  assert.deepEqual(span(L["face-off"].pip), [860, 1060, 700, 940]);
  assert.deepEqual(span(L.counter.sign), [1000, 1824, 220, 620]);
  assert.deepEqual(span(L["pip-talk"].sign), [400, 1520, 200, 620]);
  assert.deepEqual(span(L["reaction-wall"].sign), [96, 1824, 160, 620]);
  assert.deepEqual(span(G.recipes.long.common.caption), [96, 1824, 960, 1040]);
  assert.deepEqual(span(G.recipes.long.common.brand), [96, 420, 40, 90]);
  // hero-right is the mirror of hero-left about x = 960
  for (const z of ["image", "sign", "pip"]) {
    const l = L["hero-left"][z], r = L["hero-right"][z];
    assert.deepEqual([1920 - l.x[1], 1920 - l.x[0]], r.x, `${z} mirrored`);
    assert.deepEqual(l.y, r.y);
  }
  // every long zone stays inside the 96 px side margin
  for (const [n, rc] of Object.entries(L)) for (const [z, v] of Object.entries(rc)) assert.ok(v.x[0] >= 96 && v.x[1] <= 1824, `${n}.${z} inside the safe margin`);
});

test("§10.2 Shorts tower zones are centred on x = 540 and §5.3 text sizes match the plan", () => {
  const S = G.recipes.short;
  // shrunk out of the right button strip and to fit a 260 px Pip (orchestrator decision 2026-12-20)
  assert.deepEqual(span(S.tower.image), [120, 960, 240, 1100]);
  assert.deepEqual(span(S.tower.sign), [120, 960, 1120, 1380]);
  assert.deepEqual(span(S.tower.pip), [340, 740, 1390, 1650]);
  assert.ok(S.tower.pip.y[1] - S.tower.pip.y[0] >= 260, "a 260 px Pip fits");
  for (const z of ["image", "sign"]) assert.ok(S.tower[z].x[1] <= S.keep_clear.right_strip.x[0], `${z} out of the button strip`);
  for (const [z, v] of Object.entries(S.tower)) assert.equal((v.x[0] + v.x[1]) / 2, 540, `${z} centred`);
  assert.deepEqual(span(S.keep_clear.bottom), [0, 1080, 1660, 1920]);
  assert.deepEqual(span(S.keep_clear.right_strip), [960, 1080, 900, 1700]);
  const T = G.text_fit;
  assert.equal(T.step_px, 4);
  assert.deepEqual([T.long.big.pref, T.long.big.min, T.long.small.pref, T.long.small.min], [88, 60, 40, 36]);
  assert.deepEqual([T.short.big.pref, T.short.big.min, T.short.small.pref, T.short.small.min], [96, 72, 44, 38]);
  assert.deepEqual([T.long.big.max_words, T.long.small.max_words, T.short.big.max_words], [5, 6, 4]);
  assert.deepEqual([T.long.big.line_height, T.long.small.line_height], [1.1, 1.3]);
  assert.equal(G.typography.space_ratio_min, 0.22);
  assert.equal(G.typography.word_gap_min_em, 0.2);
  assert.deepEqual(G.typography.reveal, { rise_px: 12, ms: 250 });
});

test("K.recipe returns {x,y,w,h} zones; Shorts use the tower, forbid face-off and drop the picture for pip-talk", () => {
  const L = kitRecipes("long");
  const hl = L.recipe("hero-left");
  assert.deepEqual(hl.zones.image, { x: 96, y: 120, w: 960, h: 720 });
  assert.deepEqual(hl.zones.brand, { x: 96, y: 40, w: 324, h: 50 });
  assert.equal(hl.centred, false);
  assert.equal(L.recipe("pip-talk").centred, true);
  assert.equal(L.recipe("poster-case").meta.image.poster, true);
  assert.equal(L.recipeNames().length, 7);
  assert.throws(() => L.recipe("nope"), /unknown recipe/);
  const S = kitRecipes("short");
  assert.throws(() => S.recipe("face-off"), /not allowed in a Short/);
  assert.ok(!S.recipeNames().includes("face-off"));
  const h = S.recipe("hero-left");
  assert.deepEqual(h.zones.image, { x: 120, y: 240, w: 840, h: 860 });
  assert.equal(h.centred, true);
  assert.equal(S.recipe("pip-talk").zones.image, undefined);
  assert.equal(S.textSize("big").pref, 96);
  assert.equal(L.textSize("small").min, 36);
  assert.equal(L.textSize("big").step, 4);
});

test("§6.1 typography: no negative letter-spacing, no word-spacing hacks, no -webkit-text-stroke in any template", () => {
  const bad = [];
  const walk = (d) => {
    for (const f of fs.readdirSync(d)) {
      const p = path.join(d, f);
      // template/classic: the original templates (commit 7720593), restored unchanged on the owner's request
      if (fs.statSync(p).isDirectory()) { if (path.relative(ROOT, p) !== path.join("template", "classic")) walk(p); }
      else if (/\.(css|js)$/.test(f) && f !== "designprobe.js") {
        const s = fs.readFileSync(p, "utf8");
        for (const [re, what] of [[/letter-spacing:\s*-\d/, "negative letter-spacing"], [/word-spacing\s*:/, "word-spacing"], [/-webkit-text-stroke/, "text-stroke"], [/letterSpacing:\s*["']-/, "negative letterSpacing"]])
          if (re.test(s)) bad.push(`${path.relative(ROOT, p)}: ${what}`);
      }
    }
  };
  walk(path.join(ROOT, "template"));
  const thumbs = fs.readFileSync(path.join(ROOT, "src", "thumbs.ts"), "utf8");
  if (/letter-spacing:\s*-|-webkit-text-stroke/.test(thumbs)) bad.push("src/thumbs.ts");
  assert.deepEqual(bad, []);
});

/* ---------- evaluateFrame on synthetic probe data ---------- */
const typoOk = { spaceRatio: 0.3, minGapEm: 0.25, gapAt: "", words: 3, letterSpacing: 0, wordSpacing: 0, stroke: 0, caps: false, family: "Display", fontOk: true };
const text = (t, rect, o = {}) => ({ text: t, rect, font: 60, opacity: 1, ticker: false, zone: "sign", desc: "div.sign", ...o, typo: { ...typoOk, ...(o.typo || {}) } });
const pic = (file, vis, o = {}) => ({ file, url: file, rect: vis, vis, box: vis, area: 0.3, opacity: 1, blur: 0, backdrop: false, zone: "image", poster: false, ...o });
const frame = (o = {}) => ({ W: 1920, H: 1080, texts: [], pictures: [], mascot: null, zones: [], fitFails: [], broken: [], fonts: { Display: true }, ...o });
const checks = (issues) => [...new Set(issues.map((i) => i.check))].sort();

test("a hero-left frame built inside its zones passes", () => {
  const f = frame({
    zones: [
      { zone: "image", recipe: "hero-left", rect: [96, 120, 1056, 840], overflow: "hidden hidden" },
      { zone: "sign", recipe: "hero-left", rect: [1140, 160, 1824, 560], overflow: "hidden hidden" },
      { zone: "pip", recipe: "hero-left", rect: [1140, 600, 1824, 940], overflow: "hidden hidden" },
    ],
    texts: [text("Did It Beat Endgame?", [1200, 300, 1760, 420])],
    pictures: [pic("rdj.jpg", [200, 120, 952, 840])],
    mascot: { rect: [1420, 700, 1540, 820] },
  });
  assert.deepEqual(LC.evaluateFrame(f, { vertical: false, gates: G, flat: 0.2 }), []);
});

test("text over a picture fails, blurred or not; text on Pip and Pip on a picture fail too", () => {
  const f = frame({ texts: [text("OVER ₹100 CRORE", [600, 400, 1300, 700], { zone: null })], pictures: [pic("1.jpg", [688, 138, 1258, 942], { zone: null })] });
  assert.ok(checks(LC.evaluateFrame(f, { vertical: false, gates: G })).includes("overlap.text-picture"));
  const g = frame({ texts: [text("₹131.5 Cr", [200, 320, 1720, 690], { zone: null })], pictures: [pic("8.jpg", [100, 138, 1800, 942], { zone: null, blur: 16 })] });
  assert.ok(checks(LC.evaluateFrame(g, { vertical: false, gates: G })).includes("overlap.text-picture"), "a blurred backdrop is still a picture");
  const h = frame({ texts: [text("Hello there", [1200, 700, 1500, 760])], pictures: [pic("a.jpg", [200, 200, 900, 800])], mascot: { rect: [850, 650, 1250, 900] } });
  const c = checks(LC.evaluateFrame(h, { vertical: false, gates: G }));
  assert.ok(c.includes("overlap.text-pip") && c.includes("overlap.pip-picture"), c.join());
});

test("typography failures: ALL CAPS sentence, negative tracking, text-stroke, tight words, unloaded font, a failed fit", () => {
  const f = frame({
    texts: [
      text("SIX THINGS FROM THE LAST FEW DAYS", [200, 200, 1200, 300], { typo: { caps: true, words: 7 } }),
      text("Cramped words here", [200, 400, 1200, 500], { typo: { letterSpacing: -2.6, stroke: 3, minGapEm: 0.12, gapAt: "Cramped words", spaceRatio: 0.18 } }),
      text("Day 1", [200, 600, 400, 660], { typo: { caps: true, words: 2 } }),
      text("Font missing", [200, 700, 700, 760], { typo: { fontOk: false } }),
    ],
    fitFails: [{ text: "A much too long sign line", reason: "does not fit" }],
  });
  const c = checks(LC.evaluateFrame(f, { vertical: false, gates: G }));
  for (const k of ["type.caps", "type.tracking", "type.stroke", "type.word-gap", "type.space", "type.font", "font.fit"]) assert.ok(c.includes(k), `${k} in ${c}`);
  const capsIssues = LC.evaluateFrame(f, { vertical: false, gates: G }).filter((i) => i.check === "type.caps");
  assert.equal(capsIssues.length, 1, "a 2-word caps label is allowed");
});

test("safe area, small text, empty image zone, clipped poster, flat frame", () => {
  const f = frame({
    zones: [{ zone: "image", recipe: "poster-case", rect: [260, 100, 760, 850], overflow: "hidden hidden", poster: true }, { zone: "image2", recipe: "x", rect: [1000, 100, 1500, 600], overflow: "hidden hidden" }],
    texts: [text("The Daily Brief", [64, 59, 302, 80], { font: 17, zone: null })],
    pictures: [pic("poster.jpg", [260, 100, 760, 850], { rect: [160, 0, 860, 950], poster: true })],
  });
  const c = checks(LC.evaluateFrame(f, { vertical: false, gates: G, flat: 0.99 }));
  for (const k of ["safe.text", "font.size", "image.empty", "poster.clipped", "image.flat"]) assert.ok(c.includes(k), `${k} in ${c}`);
});

test("Shorts: off-centre zone, button strip, bottom band and top band fail; a tower frame passes", () => {
  const ok = frame({
    W: 1080, H: 1920,
    zones: [
      { zone: "image", recipe: "hero-left", rect: [120, 240, 960, 1100], overflow: "hidden hidden" },
      { zone: "sign", recipe: "hero-left", rect: [120, 1120, 960, 1380], overflow: "hidden hidden" },
      { zone: "pip", recipe: "hero-left", rect: [340, 1390, 740, 1650], overflow: "hidden hidden" },
    ],
    texts: [text("Did it beat it?", [200, 1200, 880, 1300])],
    pictures: [pic("a.jpg", [120, 300, 960, 1000])],
    mascot: { rect: [410, 1390, 670, 1650] },
  });
  assert.deepEqual(LC.evaluateFrame(ok, { vertical: true, gates: G }), []);
  const bad = frame({
    W: 1080, H: 1920,
    zones: [{ zone: "sign", recipe: "hero-left", rect: [60, 1120, 990, 1420], overflow: "hidden hidden" }],
    texts: [text("Right side words", [600, 1200, 980, 1300]), text("Low caption", [300, 1700, 700, 1760]), text("Top line here", [300, 100, 800, 160])],
  });
  const c = checks(LC.evaluateFrame(bad, { vertical: true, gates: G }));
  for (const k of ["balance.centre", "safe.button-strip", "safe.bottom-band", "safe.top-band"]) assert.ok(c.includes(k), `${k} in ${c}`);
});

test("centred long recipes check the margins (2 % of the width)", () => {
  const f = frame({ zones: [{ zone: "sign", recipe: "pip-talk", rect: [300, 200, 1420, 620], overflow: "hidden hidden" }], texts: [text("So what next?", [500, 300, 1200, 400])] });
  assert.ok(checks(LC.evaluateFrame(f, { vertical: false, gates: G })).includes("balance.margins"));
  const g = frame({ zones: [{ zone: "sign", recipe: "pip-talk", rect: [400, 200, 1520, 620], overflow: "hidden hidden" }], texts: [text("So what next?", [600, 300, 1320, 400])] });
  assert.deepEqual(LC.evaluateFrame(g, { vertical: false, gates: G }), []);
});

test("sceneTimes: first/middle/last frame of every block (+ line middles), upsertQa replaces its own block", () => {
  const tl = { fps: 30, duration: 10, blocks: { b: { start: 4, end: 10, lines: [{ id: "b1", start: 5, end: 7 }] }, a: { start: 0, end: 4, lines: [] } } };
  const s = LC.sceneTimes(tl);
  assert.deepEqual(s.map((x) => x.scene), ["a", "b"]);
  assert.deepEqual(s[0].times.map((t) => t[0]), ["first", "middle", "last"]);
  assert.ok(Math.abs(s[0].times[0][1] - 1 / 30) < 1e-9 && s[0].times[1][1] === 2 && Math.abs(s[0].times[2][1] - (4 - 1 / 30)) < 1e-9);
  assert.deepEqual(s[1].times.map((t) => t[0]), ["first", "line:b1", "middle", "last"]);
  assert.equal(LC.sceneTimes(tl, false)[1].times.length, 3);
  const md1 = LC.upsertQa("# Run\n\n## QA\n\n| gate | x |\n", "### Layout\nA");
  assert.match(md1, /## QA\n\n<!-- layout-check:start -->\n### Layout\nA\n<!-- layout-check:end -->\n\n\| gate/);
  const md2 = LC.upsertQa(md1, "### Layout\nB");
  assert.ok(md2.includes("\nB\n") && !md2.includes("\nA\n") && md2.includes("| gate | x |"));
  assert.match(LC.upsertQa("", "X"), /^## QA\n\n<!-- layout-check:start -->\nX/);
  assert.equal(LC.flatShare(new Uint8ClampedArray([0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255, 255, 1, 2, 3, 255])), 0.75);
});

const CHROME_OK = (() => {
  try {
    const { CHROME } = require("../dist/util.js");
    if (!CHROME) return false;
    if (path.isAbsolute(CHROME)) return fs.existsSync(CHROME);
    return (process.env.PATH || "").split(path.delimiter).some((d) => d && fs.existsSync(path.join(d, CHROME)));
  } catch {
    return false;
  }
})();

test("recipe fixture passes check-layout in Chrome; the same fixture with the sign moved onto the picture fails", { skip: !CHROME_OK && "Chrome not found", timeout: 180000 }, async () => {
  const { buildFixture } = await import("./fixtures/recipes/build.mjs");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "recipes-"));
  try {
    buildFixture(path.join(tmp, "good"));
    const good = await LC.checkLayoutEdition(path.join(tmp, "good", "en"), { edition: "en" });
    const fails = good.scenes.filter((s) => s.verdict !== "PASS").map((s) => `${s.scene}: ${s.frames.flatMap((f) => f.issues.map((i) => i.detail)).slice(0, 2).join("; ")}`);
    assert.deepEqual(fails, [], "every recipe scene passes");
    assert.equal(good.scenes.length, 7);
    const short = await LC.checkLayoutEdition(path.join(tmp, "good", "en-short"), { edition: "en-short" });
    assert.equal(short.verdict, "PASS", JSON.stringify(short.scenes.flatMap((s) => s.frames.flatMap((f) => f.issues)).slice(0, 3)));
    buildFixture(path.join(tmp, "bad"), { bad: true });
    const bad = await LC.checkLayoutEdition(path.join(tmp, "bad", "en"), { edition: "en" });
    assert.equal(bad.verdict, "FAIL");
    assert.ok(bad.scenes.some((s) => s.frames.some((f) => f.issues.some((i) => i.check === "overlap.text-picture"))), "text over picture is caught");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
