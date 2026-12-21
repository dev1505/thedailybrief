// News plan phase 4: the §13 run folder (work dir in the cache, owner outputs only, migrate on read, tidy),
// the §2.4/§2.5 story checks, and the owner decisions of 2026-12-20 (promo cap 5 for owner graphics, Short ≤ 59 s).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "runfolder-"));
process.env.DAILYBRIEF_CACHE = path.join(TMP, "cache");
const RF = require("../dist/runfolder.js");
const SC = require("../dist/storycheck.js");
const { promoCap } = require("../dist/imagepick.js");
const { loadGates } = require("../dist/sourcenames.js");

const w = (f, s) => (fs.mkdirSync(path.dirname(f), { recursive: true }), fs.writeFileSync(f, s));
const kit = { kit: "en-long", format: "long", language: "en", status: "READY", title: "A title", description: "Desc", tags: ["a", "b"], duration_s: 200, video: "en/video.mp4", thumbnails: { recommended: "en/thumbnail.jpg", concepts: [{ style: "b", file: "en/thumbnail-b.jpg" }] }, production: {} };

/** an old-style run folder: everything written next to the owner's files */
function legacyRun(name) {
  const run = path.join(TMP, "Videos", name);
  w(path.join(run, "script.md"), "---\ntopic: T\n---\n# HOOK\n- Hello there. [1]\n");
  w(path.join(run, "facts.json"), "[]");
  w(path.join(run, "brief.json"), JSON.stringify({ topic: "T", theme: { template: "street" } }));
  w(path.join(run, "status.json"), JSON.stringify({ topic: "T", state: "done", stages: {} }));
  w(path.join(run, "en", "data.js"), 'window.__DATA = {"images":{"1":{"src":"../images/auto/1.jpg"}}};');
  w(path.join(run, "en", "video.mp4"), "MP4");
  w(path.join(run, "en", "thumbnail.jpg"), "A");
  w(path.join(run, "en", "thumbnail-b.jpg"), "B");
  w(path.join(run, "en", "youtube.json"), "{}");
  w(path.join(run, "en", "title.txt"), "t");
  w(path.join(run, "upload", "en-long.json"), JSON.stringify(kit));
  w(path.join(run, "images", "auto", "1.jpg"), "used");
  w(path.join(run, "images", "auto", "2.jpg"), "unused");
  w(path.join(run, "images", "manifest.json"), "{}");
  w(path.join(run, "images", "mine.jpg"), "the owner's own picture");
  w(path.join(run, "index.md"), "# T\n");
  return run;
}

test("runfolder: an old run migrates on read; the run folder is not changed by opening it", () => {
  const run = legacyRun("old-run-2026-12-18");
  const before = fs.readdirSync(run).sort();
  const { work } = RF.openRun(run);
  assert.equal(work, path.join(process.env.DAILYBRIEF_CACHE, "old-run-2026-12-18"));
  for (const f of ["brief.json", "status.json", "en/data.js", "en/video.mp4", "upload/en-long.json", "images/auto/1.jpg", "script.md"]) assert.ok(fs.existsSync(path.join(work, f)), f);
  assert.deepEqual(fs.readdirSync(run).sort(), before);
  assert.equal(RF.resolveRunDir(run).dir, work);
  assert.equal(RF.resolveRunDir(work).owner, run);
  // an edition folder or a fixture page is used as given
  assert.equal(RF.resolveRunDir(path.join(run, "en")).dir, path.join(run, "en"));
});

test("runfolder: export writes only index.md, video/, images/ (used), youtube/*.md, thumbnails/", () => {
  const run = legacyRun("export-run-2026-12-18");
  const { work } = RF.openRun(run);
  w(path.join(work, "index.md"), "# T\n\n## QA\n\nnew\n");
  const done = RF.exportRun(work, run);
  assert.ok(done.length >= 5);
  assert.equal(fs.readFileSync(path.join(run, "video", "en-long.mp4"), "utf-8"), "MP4");
  assert.equal(fs.readFileSync(path.join(run, "thumbnails", "en-a.jpg"), "utf-8"), "A");
  assert.equal(fs.readFileSync(path.join(run, "thumbnails", "en-b.jpg"), "utf-8"), "B");
  const md = fs.readFileSync(path.join(run, "youtube", "en-long.md"), "utf-8");
  assert.match(md, /video\/en-long\.mp4/);
  assert.match(md, /thumbnails\/en-a\.jpg/);
  assert.match(md, /A title/);
  assert.deepEqual(fs.readdirSync(path.join(run, "youtube")), ["en-long.md"]);
  assert.match(fs.readFileSync(path.join(run, "index.md"), "utf-8"), /## QA/);
  assert.deepEqual(RF.usedPictures(work), [path.join("images", "auto", "1.jpg")]);
  // a second export with nothing new writes nothing
  assert.equal(RF.exportRun(work, run).length, 0);
});

test("runfolder: tidy moves only engine files; owner files stay; commands keep working from the work dir", () => {
  const run = legacyRun("tidy-run-2026-12-18");
  const dry = RF.tidy(run, false);
  assert.ok(dry.wouldMove.includes("brief.json") && dry.wouldMove.includes("en") && dry.wouldMove.includes("upload"));
  assert.ok(dry.kept.includes("script.md") && dry.kept.includes("facts.json"));
  assert.ok(fs.existsSync(path.join(run, "brief.json")), "dry run moves nothing");
  const r = RF.tidy(run, true);
  const left = fs.readdirSync(run).sort();
  assert.deepEqual(left, ["facts.json", "images", "index.md", "pages", "script.md", "thumbnails", "video", "youtube"]);
  // used and owner pictures stay; unused searched pictures and side files moved
  assert.ok(fs.existsSync(path.join(run, "images", "auto", "1.jpg")));
  assert.ok(fs.existsSync(path.join(run, "images", "mine.jpg")));
  assert.ok(!fs.existsSync(path.join(run, "images", "auto", "2.jpg")));
  assert.ok(!fs.existsSync(path.join(run, "images", "manifest.json")));
  for (const f of ["brief.json", "status.json", "en/video.mp4", "en/youtube.json", "images/auto/2.jpg", "images/manifest.json"]) assert.ok(fs.existsSync(path.join(r.work, f)), f);
  // no JSON / txt left for the owner
  const all = [];
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : all.push(path.relative(run, path.join(d, e.name)))));
  walk(run);
  assert.deepEqual(all.filter((f) => /\.(json|txt|js|css)$/.test(f) && f !== "facts.json"), []);
  // the owner edits script.md afterwards: the next open brings it in
  const t = Date.now() / 1000 + 10;
  fs.writeFileSync(path.join(run, "script.md"), "---\ntopic: T2\n---\n");
  fs.utimesSync(path.join(run, "script.md"), t, t);
  RF.openRun(run);
  assert.match(fs.readFileSync(path.join(r.work, "script.md"), "utf-8"), /T2/);
});

test("runfolder: a second run folder with the same name gets its own work dir; kids episodes are not news runs", () => {
  const a = legacyRun("same-2026-12-18");
  const b = path.join(TMP, "Other", "same-2026-12-18");
  fs.cpSync(a, b, { recursive: true });
  const wa = RF.openRun(a).work, wb = RF.openRun(b).work;
  assert.notEqual(wa, wb);
  assert.equal(RF.ownerOf(wb), b);
  const ep = path.join(TMP, "Videos", "kids", "show", "ep-01");
  w(path.join(ep, "episode.json"), "{}");
  w(path.join(ep, "brief.json"), "{}");
  assert.equal(RF.looksLikeRun(ep), false);
});

/* ---------------- story checks ---------------- */

const G = () => loadGates().story_check;
function storyRun(name, script, facts, timelines = {}) {
  const run = path.join(TMP, "story", name);
  w(path.join(run, "facts.json"), JSON.stringify(facts));
  w(path.join(run, "script.md"), script);
  const past = Date.now() / 1000 - 100;
  fs.utimesSync(path.join(run, "script.md"), past, past);
  for (const [ed, tl] of Object.entries(timelines)) w(path.join(run, ed, "timeline.json"), JSON.stringify(tl));
  return run;
}
const fact = (id, status) => ({ id, claim: id, status, source_url: "https://example.org/x", publication_date: "2026-12-19" });
const FACTS = [fact("F001", "NEW"), fact("F002", "KNOWN"), fact("F003", "CONTEXT"), fact("F004", "KNOWN")];

test("story: KNOWN over 20 % of the words and two KNOWN lines in a row FAIL", () => {
  const run = storyRun(
    "known",
    "---\ntopic: T\n---\n# HOOK\n- Gill made a hundred today in the decider. <!-- F001 -->\n# SECTION a | numbers | The money\n- Everyone knows India won the toss again today. <!-- F002 -->\n- And everyone knows the series was tied before. <!-- F004 -->\n- Some context about the ground follows here. <!-- F003 -->\n",
    FACTS,
  );
  const r = SC.storyCheck(run);
  const share = r.items.find((i) => i.check === "story.known-share");
  assert.equal(share.verdict, "FAIL");
  assert.match(share.detail, /% of the spoken words/);
  assert.ok(r.items.some((i) => i.check === "story.known-row" && i.verdict === "FAIL"));
  assert.equal(r.ok, false);
});

test("story: the first NEW fact must come by 0:08 (long) and 0:03 (Short); labels on the line win", () => {
  const filler = Array.from({ length: 4 }, (_, i) => `- This is a fairly long context line number ${i} with plenty of words in it. <!-- F003 -->`).join("\n");
  const run = storyRun("late", `---\ntopic: T\n---\n# HOOK\n${filler}\n- And finally the news itself arrives. <!-- F001 -->\n# SHORT HOOK\n- A context line that runs on for a good while first. <!-- CONTEXT -->\n- The new thing. <!-- NEW -->\n`, FACTS);
  const r = SC.storyCheck(run);
  const fl = r.items.find((i) => i.check === "story.first-new" && /^long/.test(i.detail));
  const fs_ = r.items.find((i) => i.check === "story.first-new" && /^short/.test(i.detail));
  assert.equal(fl.verdict, "FAIL");
  assert.match(fl.detail, /estimated; want by 0:08/);
  assert.equal(fs_.verdict, "FAIL");
  assert.match(fs_.detail, /want by 0:03/);
  const ok = storyRun("early", `---\ntopic: T\n---\n# HOOK\n- Gill made 172 today. <!-- F001 -->\n${filler}\n`, FACTS);
  assert.equal(SC.storyCheck(ok).items.find((i) => i.check === "story.first-new").verdict, "PASS");
});

test("story: chapter numbers count up; a countdown FAILs with the line", () => {
  const down = SC.chapterCheck([{ line: 10, title: "3. Third" }, { line: 20, title: "2. Second" }, { line: 30, title: "1. First" }]);
  assert.equal(down.length, 3);
  assert.match(down[1].detail, /counts down/);
  assert.deepEqual(SC.chapterCheck([{ line: 1, title: "1. A" }, { line: 2, title: "1. A" }, { line: 9, title: "2. B" }, { line: 20, title: "No number" }]), []);
  assert.equal(SC.chapterCheck([{ line: 5, title: "The countdown begins" }])[0].verdict, "FAIL");
});

test("story: a Short over 59 s FAILs with its measured length", () => {
  const tl = { duration: 61.633, blocks: { hook: { lines: [{ start: 0.31, tokens: [{ w: "Gill" }, { w: "made" }, { w: "172" }] }] } } };
  const run = storyRun("short-long", "---\ntopic: T\n---\n# HOOK\n- Gill made 172 today. <!-- F001 -->\n# SHORT HOOK\n- Gill made 172 today. <!-- F001 -->\n", FACTS, { "en-short": tl });
  const r = SC.storyCheck(run);
  const len = r.items.find((i) => i.check === "story.short-length");
  assert.equal(len.verdict, "FAIL");
  assert.match(len.detail, /61\.6 s measured/);
  assert.equal(G().short_max_s, 59);
  // the measured start of the first NEW line comes from the timeline
  assert.match(r.items.find((i) => i.check === "story.first-new" && /^short/.test(i.detail)).detail, /0:00\.3 \(measured/);
});

test("owner decision: official graphics cap is 5 when the owner supplied them, else 3", () => {
  const g = loadGates().images;
  const owner = [1, 2, 3, 4].map((i) => ({ tier: "promo-official", file: `p${i}.jpg`, source: `owner folder: p${i}.jpg` }));
  assert.deepEqual(promoCap(owner, g), { max: 5, owner: true });
  const web = [{ tier: "promo-official", file: "x.jpg", source: "https://studio.example/x" }, ...owner];
  assert.deepEqual(promoCap(web, g), { max: 3, owner: false });
});
