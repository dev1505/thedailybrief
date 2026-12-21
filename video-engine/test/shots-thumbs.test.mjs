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
const { thumbChecks, signColours, planConcepts, lineOptions, accentWord } = require("../dist/thumbs.js");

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

// a 1280×720 hero + hook layout: hook top-left, Pip + channel tag bottom-left, the person filling the right side
const goodMeasure = {
  texts: [{ box: [36, 60, 640, 480], lines: [{ text: "172 NOT OUT", rect: [60, 80, 620, 300], cap: 110, overflow: false }], vs: false }],
  posters: [],
  frames: [],
  pictures: [{ file: "/r/h.png", vis: [660, 48, 1280, 720] }],
  brand: { text: "The Daily Brief", box: [190, 590, 520, 644], cap: 24, ratio: 7.1 },
  expectChannel: "The Daily Brief",
  pips: [{ box: [36, 544, 176, 684] }],
};
const videoFiles = new Set(["/r/p.png", "/r/h.png"]);
const goodFace = [[0.62, 0.2, 0.82, 0.55]]; // 252 px high, head top 56 px, on the picture

test("thumb checks: a good thumbnail passes every check", () => {
  const c = thumbChecks(goodMeasure, goodFace, [7.2], 400000, videoFiles);
  for (const x of c) assert.equal(x.verdict, "PASS", `${x.id}: ${x.measured}`);
});

test("thumb checks: squashed poster, cut head, 5 words, small caps, low contrast, text on face, foreign picture, 3 MB", () => {
  const m = structuredClone(goodMeasure);
  m.posters.push({ box: [700, 48, 1100, 548], aspect: 0.8, natural: 0.8, w: 500, h: 500, file: "/r/p.png" }); // aspect 1.0 vs 0.8
  m.texts[0].lines[0].text = "one two three four five";
  m.texts[0].lines[0].cap = 60;
  m.texts[0].box = [36, 0, 900, 480];
  m.pictures.push({ file: "/r/other.png", vis: [700, 48, 1100, 548] });
  const face = [[0.65, 0.01, 0.75, 0.3]]; // head above the top edge, under the text box
  const c = thumbChecks(m, face, [3.1], 3_000_000, videoFiles);
  const bad = new Set(c.filter((x) => x.verdict === "FAIL").map((x) => x.id));
  for (const id of ["poster-whole", "face-whole", "words", "cap-height", "contrast", "text-clear", "in-video", "size"]) assert.ok(bad.has(id), id);
});

test("thumb checks (owner 2026-12-21): tiny picture, small face, no channel name, no Pip, empty canvas all fail", () => {
  const m = structuredClone(goodMeasure);
  m.pictures = [{ file: "/r/h.png", vis: [1040, 380, 1260, 720] }]; // a small cut-out in the corner
  m.brand = null;
  m.pips = [];
  m.texts[0].box = [800, 24, 1250, 200];
  const c = thumbChecks(m, [[0.85, 0.55, 0.92, 0.66]], [7.2], 400000, videoFiles);
  const bad = new Set(c.filter((x) => x.verdict === "FAIL").map((x) => x.id));
  for (const id of ["picture-big", "face-big", "channel-name", "mascot", "no-empty-area"]) assert.ok(bad.has(id), id);
});

test("thumb checks: words over the picture, Pip on the face, wrong channel name and a faceless picture fail", () => {
  const m = structuredClone(goodMeasure);
  m.texts[0].box = [36, 60, 700, 480]; // runs into the picture
  m.pips = [{ box: [800, 120, 940, 260] }]; // on the face
  m.brand.text = "Other Channel";
  m.pictures.push({ file: "/r/p.png", vis: [36, 500, 180, 700] }); // no face on it
  const c = thumbChecks(m, goodFace, [7.2], 400000, videoFiles);
  const bad = new Set(c.filter((x) => x.verdict === "FAIL").map((x) => x.id));
  for (const id of ["text-clear", "mascot", "channel-name", "face-on-picture"]) assert.ok(bad.has(id), id);
});

test("thumb sign colours always reach 4.5:1", () => {
  for (const pal of [{ accent: "#b62069", accent2: "#3cdd3f", ink: "#2c111e", paper: "#f8edf2" }, { accent: "#ffd400", accent2: "#00a0ff", ink: "#111", paper: "#fff" }])
    assert.ok(signColours(pal).ratio >= 4.5, JSON.stringify(signColours(pal)));
});

test("thumb concepts: A, B and C from picks (C needs a second person), hooks from the thumb lines, never repeated", () => {
  const p = (slot, person, role = "photo", extra = {}) => ({ slot, person, role, file: `/r/${slot}.png`, desc: "", verdict: "PASS", tier: "open-licence", w: 800, h: 1000, score: { head_whole: true, face_h: 0.3, lapvar: 200, faces: [[0.3, 0.1, 0.6, 0.4, 0.93]] }, ...extra });
  const pk = { hero: "Shubman Gill", ranked: [{ name: "Shubman Gill", views: 1 }, { name: "Virat Kohli", views: 2 }], picks: [p("1", "Shubman Gill"), p("2", "Shubman Gill", "promo"), p("3", "Virat Kohli")] };
  const cs = planConcepts(pk, {}, [{ big: "172*", small: "GILL SEALS IT" }], false, [{ sides: ["Gill", "Kohli"], slots: ["1", "3"] }]);
  assert.deepEqual(cs.map((c) => c.id), ["A", "B", "C"]);
  assert.equal(cs[0].big, "172*");
  assert.equal(cs[1].big, "GILL SEALS IT");
  assert.equal(cs[0].poster, "/r/2.png"); // the promo shows a face
  const one = planConcepts({ ...pk, picks: pk.picks.slice(0, 2) }, {}, [{ big: "172*", small: "GILL SEALS IT" }], false);
  assert.deepEqual(one.map((c) => c.id), ["A", "B"]);
});

test("thumb concepts: a picture line without person: is matched by the name in its description", () => {
  const p = (slot, desc, extra = {}) => ({ slot, person: null, role: "scene", file: `/r/${slot}.png`, desc, verdict: "PASS", tier: "owner-supplied", w: 800, h: 1000, score: { head_whole: true, face_h: 0.3, lapvar: 200, faces: [[0.3, 0.1, 0.6, 0.4, 0.93]] }, ...extra });
  const pk = { hero: "Dwayne Johnson", ranked: [{ name: "Dwayne Johnson", views: 2 }, { name: "Shah Rukh Khan", views: 1 }], picks: [p("1", "Dwayne Johnson portrait, Venice 2025"), p("13", "Shah Rukh Khan portrait"), p("3", "Kevin Hart portrait")] };
  const tt = [{ big: "JUMANJI DUCKED KING", small: "" }, { big: "INDIA DATES CHANGED", small: "" }, { big: "0 RIVALS LEFT", small: "" }];
  const cs = planConcepts(pk, { short_thumb: "KING vs JUMANJI" }, tt, true, [{ sides: ["Jumanji", "King"], slots: ["1", "13"] }]);
  assert.deepEqual(cs.map((c) => c.id), ["A", "B", "C"]);
  assert.deepEqual(cs[2].faces, ["/r/1.png", "/r/13.png"]); // the people of the [vs:] line's pictures
  assert.equal(cs[2].big, "KING vs JUMANJI"); // a hook naming both sides, never the unrelated "0 RIVALS LEFT"
  // no [vs:] line and no thumb line naming two people: no face-off, the hero mirrored instead
  const solo = planConcepts(pk, {}, tt, true, []);
  assert.equal(solo[2].layout, "hero");
  assert.equal(solo[2].big, "0 RIVALS LEFT");
});

test("thumb hook line breaks never leave a joining word alone or at a line end", () => {
  for (const ls of lineOptions("172* + 107*")) assert.ok(ls.every((l) => l !== "+" && !/\+$/.test(l)), JSON.stringify(ls));
  assert.ok(lineOptions("172* + 107*").some((ls) => ls.join("|") === "172*|+ 107*"));
});

test("thumb checks (click style 2026-12-21): small hero face, tiny Pip, a VS badge on a face and a dull picture fail", () => {
  const m = structuredClone(goodMeasure);
  m.pips = [{ box: [36, 600, 136, 700] }]; // 100 px: under 17 % of 720
  m.gfx = [{ kind: "vs", box: [700, 100, 900, 300], front: true }]; // on the face
  const face = [[0.62, 0.3, 0.78, 0.6]]; // 216 px: under a third of the height
  const c = thumbChecks(m, face, [7.2], 400000, videoFiles, 1280, 720, { sat: 0.12, vivid: 0.03, spread: 0.4 });
  const bad = new Set(c.filter((x) => x.verdict === "FAIL").map((x) => x.id));
  for (const id of ["hero-face-big", "mascot-big", "graphics-clear", "punch"]) assert.ok(bad.has(id), id);
  const good = thumbChecks(goodMeasure, goodFace, [7.2], 400000, videoFiles, 1280, 720, { sat: 0.45, vivid: 0.3, spread: 0.8 });
  for (const x of good) assert.equal(x.verdict, "PASS", `${x.id}: ${x.measured}`);
});

test("thumb concepts: 3+ people with sharp pictures make a lineup; a hook with AI is never used", () => {
  const p = (slot, person, extra = {}) => ({ slot, person, role: "photo", file: `/r/${slot}.png`, desc: "", verdict: "PASS", tier: "open-licence", w: 1000, h: 1400, score: { head_whole: true, face_h: 0.3, lapvar: 400, faces: [[0.3, 0.1, 0.6, 0.4, 0.93]] }, ...extra });
  const names = ["Shah Rukh Khan", "Tom Cruise", "Dwayne Johnson", "Brad Pitt", "Jackie Chan", "Zoe Saldana"];
  const pk = { hero: names[0], ranked: names.map((name, i) => ({ name, views: 10 - i })), picks: [...names.map((n, i) => p(String(i + 1), n)), p("9", "Brad Pitt", { score: { head_whole: true, face_h: 0.05, lapvar: 40, faces: [[0.3, 0.1, 0.4, 0.15, 0.9]] } })] };
  const cs = planConcepts(pk, {}, [{ big: "AI TOOK OVER", small: "WHO RULES THE WORLD?" }, { big: "16 BILLION", small: "" }, { big: "SRK OR CRUISE?", small: "" }], true, [{ sides: ["Shah Rukh Khan", "Tom Cruise"], slots: [] }]);
  assert.equal(cs[0].layout, "lineup");
  assert.equal(cs[0].people.length, 5); // the hero and four more
  assert.equal(cs[0].people[0], "/r/1.png");
  assert.equal(cs[0].big, "WHO RULES THE WORLD?");
  assert.equal(cs[1].layout, "hero");
  assert.equal(cs[2].layout, "versus");
  assert.equal(accentWord("WHO RULES THE WORLD?"), "WORLD?");
  assert.equal(accentWord("0 RIVALS LEFT"), "0");
});

test("run folder: the Short's cover is exported as thumbnails/<edition>-cover.jpg", () => {
  const { thumbName } = require("../dist/runfolder.js");
  assert.equal(thumbName("en-short", "thumbnail.jpg"), "en-short-cover.jpg");
  assert.equal(thumbName("en", "thumbnail-b.jpg"), "en-b.jpg");
  assert.equal(thumbName("en-short", "thumbnail-b.jpg"), null);
});

test("thumb concepts: lineup adds people the title / tags name (beyond the pageviews ranking)", () => {
  const p = (slot, desc) => ({ slot, person: null, role: "scene", file: `/r/${slot}.png`, desc, verdict: "PASS", tier: "open-licence", w: 1000, h: 1400, score: { head_whole: true, face_h: 0.3, lapvar: 400, faces: [[0.3, 0.1, 0.6, 0.4, 0.93]] } });
  const pk = { hero: "Dwayne Johnson", ranked: [{ name: "Dwayne Johnson", views: 3 }, { name: "Tom Cruise", views: 2 }], picks: [p("1", "Tom Cruise portrait, 2026"), p("2", "Dwayne Johnson portrait"), p("3", "Brad Pitt portrait, Venice 2024"), p("4", "Zoe Saldaña close-up, Toronto"), p("5", "Lionel Messi, July 2026")] };
  const cs = planConcepts(pk, { tags: "Tom Cruise, Brad Pitt, Zoe Saldana" }, [{ big: "WHO RULES THE WORLD?", small: "" }], false);
  assert.deepEqual(cs[0].people, ["/r/2.png", "/r/1.png", "/r/3.png", "/r/4.png"]); // no Messi: the script never names him
});
