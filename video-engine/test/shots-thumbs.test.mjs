// News plan phase 3: shot-list rules (§7.1–7.3), picture queries / owner folders (§7–8) and thumbnail checks (§11.3).
// Pure tests on synthetic samples and measurements; no browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { analyzeShots } = require("../dist/shotcheck.js");
const { isGenericQuery, ownerDir } = require("../dist/imagepick.js");
const { entityQueries } = require("../dist/images.js");
const { upsertBlock } = require("../dist/layoutcheck.js");
const { thumbChecks, signColours, planConcepts } = require("../dist/thumbs.js");

const pic = (file, area = 0.3) => ({ file, area, opacity: 1, blur: 0 });
/** samples every 0.5 s from [start, end, files[]] segments */
function seq(segs) {
  const out = [];
  for (const [a, b, files] of segs) for (let t = a; t < b; t += 0.5) out.push({ t, pictures: files.map((f) => pic(f)) });
  return out;
}
function ctx(over = {}) {
  return { vertical: false, duration: 120, step: 0.5, heroFiles: new Set(["H"]), posterFiles: new Set(), movie: false, personOf: new Map([["H", "Hero"], ["B", "Bee"]]), nonPerson: new Set(), lesserFiles: new Map(), scenes: [], thumbFiles: [], hero: "Hero", ...over };
}
const rule = (r, id) => r.rules.find((x) => x.id === id);

test("shots: a clean long timeline passes min-image, aba, visible and hero", () => {
  const r = analyzeShots(seq([[0, 60, ["H"]], [60, 90, ["B"]], [90, 120, ["H"]]]), ctx());
  for (const id of ["min-image", "aba", "visible", "hero"]) assert.equal(rule(r, id).verdict, "PASS", id + ": " + rule(r, id).measured);
});

test("shots: a 2 s picture fails min-image, A→B→A inside 30 s fails aba", () => {
  const r = analyzeShots(seq([[0, 50, ["H"]], [50, 52, ["B"]], [52, 120, ["H"]]]), ctx());
  assert.equal(rule(r, "min-image").verdict, "FAIL");
  assert.equal(rule(r, "aba").verdict, "FAIL");
});

test("shots: hero under 35 % fails; three sharp pictures at once fail visible", () => {
  const r = analyzeShots(seq([[0, 30, ["H"]], [30, 120, ["B", "C", "D"]]]), ctx());
  assert.equal(rule(r, "hero").verdict, "FAIL");
  assert.equal(rule(r, "visible").verdict, "FAIL");
});

test("queries: generic nouns are flagged, entity queries are not", () => {
  assert.equal(isGenericQuery("cricket stadium crowd", ["Shubman Gill"], ["stadium", "crowd", "cricket"]), true);
  assert.equal(isGenericQuery("Shubman Gill batting", ["Shubman Gill"], ["batting"]), false);
  const q = entityQueries({ query: "stadium crowd", person: "Shubman Gill" }, ["stadium", "crowd"]);
  assert.ok(q.every((x) => /Gill/.test(x)), JSON.stringify(q));
});

test("owner pictures: script folder, exact name, then date + shared words", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "owner-"));
  fs.mkdirSync(path.join(root, "india-sl-odi-2026-12-19"));
  assert.equal(ownerDir("/x/india-sl-odi-2026-12-19", {}, root), path.join(root, "india-sl-odi-2026-12-19"));
  assert.equal(ownerDir("/x/india-sl-odi-series-win-2026-12-20", {}, root), path.join(root, "india-sl-odi-2026-12-19"));
  assert.equal(ownerDir("/x/doomsday-2026-12-19", {}, root), null);
  assert.equal(ownerDir("/x/anything", { owner_pictures: "india-sl-odi-2026-12-19" }, root), path.join(root, "india-sl-odi-2026-12-19"));
});

test("upsertBlock replaces its own block and keeps the rest", () => {
  const a = upsertBlock("# Run\n\nnotes\n", "Images", "images-table", "| a |");
  const b = upsertBlock(a, "Images", "images-table", "| b |");
  assert.match(b, /\| b \|/);
  assert.doesNotMatch(b, /\| a \|/);
  assert.match(b, /notes/);
});

const goodMeasure = {
  texts: [{ box: [900, 30, 1250, 300], lines: [{ text: "172 NOT OUT", rect: [910, 40, 1240, 200], cap: 110, overflow: false }], vs: false }],
  posters: [{ box: [40, 48, 500, 700], aspect: 0.8, natural: 0.8, w: 400, h: 500, file: "/r/p.png" }],
  pictures: [{ file: "/r/p.png" }, { file: "/r/h.png" }],
};
const videoFiles = new Set(["/r/p.png", "/r/h.png"]);

test("thumb checks: a good thumbnail passes every check", () => {
  const c = thumbChecks(goodMeasure, [[0.5, 0.2, 0.62, 0.45]], [7.2], 400000, videoFiles);
  for (const x of c) assert.equal(x.verdict, "PASS", `${x.id}: ${x.measured}`);
});

test("thumb checks: squashed poster, cut head, 5 words, small caps, low contrast, text on face, foreign picture, 3 MB", () => {
  const m = structuredClone(goodMeasure);
  m.posters[0].w = 500; // aspect 1.0 vs 0.8
  m.texts[0].lines[0].text = "one two three four five";
  m.texts[0].lines[0].cap = 60;
  m.pictures.push({ file: "/r/other.png" });
  const face = [[0.75, 0.01, 0.85, 0.3]]; // head above the top edge, under the text box
  const c = thumbChecks(m, face, [3.1], 3_000_000, videoFiles);
  const bad = new Set(c.filter((x) => x.verdict === "FAIL").map((x) => x.id));
  for (const id of ["poster-whole", "face-whole", "words", "cap-height", "contrast", "text-clear", "in-video", "size"]) assert.ok(bad.has(id), id);
});

test("thumb sign colours always reach 4.5:1", () => {
  for (const pal of [{ accent: "#b62069", accent2: "#3cdd3f", ink: "#2c111e", paper: "#f8edf2" }, { accent: "#ffd400", accent2: "#00a0ff", ink: "#111", paper: "#fff" }])
    assert.ok(signColours(pal).ratio >= 4.5, JSON.stringify(signColours(pal)));
});

test("thumb concepts: A, B and C from picks (C needs a second person)", () => {
  const p = (slot, person, role = "photo", extra = {}) => ({ slot, person, role, file: `/r/${slot}.png`, verdict: "PASS", tier: "open-licence", w: 800, h: 1000, score: { head_whole: true, face_h: 0.3, lapvar: 200 }, ...extra });
  const pk = { hero: "Shubman Gill", ranked: [{ name: "Shubman Gill", views: 1 }, { name: "Virat Kohli", views: 2 }], picks: [p("1", "Shubman Gill"), p("2", "Shubman Gill", "promo"), p("3", "Virat Kohli")] };
  const cs = planConcepts(pk, {}, [{ big: "172*", small: "GILL SEALS IT" }], false);
  assert.deepEqual(cs.map((c) => c.id), ["A", "B", "C"]);
  assert.equal(cs[1].big, "172*");
  assert.equal(cs[0].poster, "/r/2.png");
  const one = planConcepts({ ...pk, picks: pk.picks.slice(0, 2) }, {}, [], false);
  assert.deepEqual(one.map((c) => c.id), ["A", "B"]);
});
