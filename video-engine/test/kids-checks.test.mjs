// node --test test/kids-checks.test.mjs   (after: npx tsc -p .)
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), "kids-home-"));
process.env.KIDS_HOME = tmpHome;
const require = createRequire(import.meta.url);
const C = require("../dist/kids/checks.js");
const P = require("../dist/kids/compile.js");

const L = (id, text, cue, pause) => ({ id, text, cue, ...(pause ? { pause } : {}) });
const brief = (over = {}) => ({
  lang: "en",
  title: "Guess the Fruit! What Is This? | Fruit Names for Kids",
  description: "Learn fruits.",
  tags: [],
  kids: { series: "what-is-this", episode: "e1", theme: "fruits", themeLabel: "Fruits", ageBand: "3-5", goal: "Name fruits", mascot: "Hoot", side: { name: "Pip", kind: "pup", joke: "Pip loves balls" },
    items: [{ key: "apple", word: "apple", wordEn: "apple", colors: ["red", "green"], fact: "Apples can be red.", reveal: "silhouette", svg: "", asset: "fruits/apple.svg" }] },
  hook: [L("h1", "Hi friends!", "hello")],
  sections: [{ id: "s", title: L("t", "Here is a clue.", "clue"), lines: [L("a", "What is this?", "ask", 3), L("r", "It's an **apple**!", "reveal"), L("sy", "Can you say apple?", "say", 1.5)] }],
  outro: [L("o", "Bye bye friends!", "bye")],
  ...over,
});
const bank = { fruits: { theme: "fruits", items: [{ key: "apple", en: "apple", hi: "सेब", colors_en: ["green", "red"], colors_hi: ["लाल"], facts_en: ["Apples can be red."], facts_hi: ["सेब लाल होता है।"], hi_checked: false }] } };

test("kidsHome follows KIDS_HOME; history replaces the same id", () => {
  assert.equal(C.kidsHome(), tmpHome);
  C.appendHistory({ id: "a", series: "abc", theme: "t", items: [], reveals: [], joke: "", lines: [], built: "x" });
  C.appendHistory({ id: "a", series: "abc", theme: "t2", items: [], reveals: [], joke: "", lines: [], built: "y" });
  const h = C.loadHistory();
  assert.equal(h.length, 1);
  assert.equal(h[0].theme, "t2");
});

test("fact check: match passes, mismatches fail, Hindi unchecked is REVIEW", () => {
  assert.equal(C.factCheck(brief(), bank, {}).level, "PASS");
  const bad = brief();
  bad.kids.items[0].colors = ["blue"];
  bad.kids.items[0].word = "aple";
  const r = C.factCheck(bad, bank, {});
  assert.equal(r.level, "FAIL");
  assert.ok(r.details.some((d) => /colours/.test(d)) && r.details.some((d) => /word/.test(d)));
  const hi = brief({ lang: "hi" });
  hi.kids.items[0] = { ...hi.kids.items[0], word: "सेब", colors: ["लाल"], fact: "सेब लाल होता है।" };
  assert.equal(C.factCheck(hi, bank, {}).level, "REVIEW");
});

test("fact check: abc words must be in phonics and not on avoid", () => {
  const b = brief();
  b.kids.series = "abc";
  b.kids.letter = { upper: "A", lower: "a", sound: "a", say: "ah" };
  b.kids.items = [{ key: "ant", word: "ant", wordEn: "ant", svg: "", asset: "x" }, { key: "aeroplane", word: "aeroplane", wordEn: "aeroplane", svg: "", asset: "x" }];
  const ph = { A: { words: [{ word: "ant" }], avoid: [{ word: "aeroplane", why: "not short a" }] } };
  const r = C.factCheck(b, bank, ph);
  assert.equal(r.level, "FAIL");
  assert.equal(r.details.filter((d) => /phonics|avoid/.test(d)).length, 2);
});

test("variety: same items, same reveal order, shared lines and same joke FAIL; a new episode PASSES", () => {
  const h = { id: "old", series: "what-is-this", theme: "fruits", items: ["apple", "mango"], reveals: ["a", "b", "c"], joke: "Pip loves balls", lines: ["one two three", "four five six", "seven eight nine", "ten eleven twelve", "x y z"], built: "" };
  const e = { ...h, id: "new", joke: "different joke", reveals: ["c", "b", "a"], lines: ["one two three", "new line here today", "another fresh line", "more new words here", "all different words now"], items: ["mango", "apple"] };
  assert.equal(C.varietyCheck(e, [h]).level, "PASS");
  assert.equal(C.varietyCheck({ ...e, items: h.items }, [h]).level, "FAIL");
  assert.equal(C.varietyCheck({ ...e, reveals: h.reveals }, [h]).level, "FAIL");
  assert.equal(C.varietyCheck({ ...e, joke: "pip loves balls!" }, [h]).level, "FAIL");
  assert.equal(C.varietyCheck({ ...e, lines: h.lines.slice(0, 3).concat(e.lines.slice(0, 2)) }, [h]).level, "FAIL");
  assert.equal(C.varietyCheck(h, [h]).level, "PASS"); // ignores itself
});

const tl = (ends) => ({ fps: 30, duration: ends.dur, blocks: { b: { id: "b", start: 0, end: ends.dur, lines: ends.lines.map(([id, s, e]) => ({ id, start: s, end: e, clipStart: s, file: "", tokens: [] })) } } });

test("pace: 12-word rule, ask pause >= 2 s, a pause every 30 s", () => {
  const ok = C.paceCheck(brief(), tl({ dur: 20, lines: [["a", 5, 6]] }));
  assert.equal(ok.level, "PASS");
  const long = brief();
  long.sections[0].lines[1].text = "one two three four five six seven eight nine ten eleven twelve thirteen";
  assert.equal(C.paceCheck(long, tl({ dur: 20, lines: [["a", 5, 6]] })).level, "FAIL");
  const short = brief();
  short.sections[0].lines[0].pause = 1;
  short.sections[0].lines[2].pause = 0;
  assert.equal(C.paceCheck(short, tl({ dur: 20, lines: [] })).level, "FAIL");
  const gap = C.paceCheck(brief(), tl({ dur: 90, lines: [["a", 5, 6], ["sy", 8, 9]] }));
  assert.equal(gap.level, "FAIL");
  assert.ok(gap.details.some((d) => /without an interaction pause/.test(d)));
});

test("quality: brands, characters, scary words, stuffing", () => {
  assert.equal(C.qualityCheck(brief()).level, "PASS");
  for (const bad of ["Drink Coca-Cola today", "Peppa Pig loves apples", "A scary ghost!", "Lick the socket"]) {
    const b = brief();
    b.sections[0].lines[1].text = bad;
    assert.equal(C.qualityCheck(b).level, "FAIL", bad);
  }
  const s = brief({ title: "Fruits | Kids | Baby | Toddler | Learn" });
  assert.equal(C.qualityCheck(s).level, "FAIL");
  assert.equal(C.qualityCheck(brief({ title: "Fruit fruit fruit names" })).level, "FAIL");
  assert.ok(C.BLOCKLIST.brands.includes("nike"));
});

test("audio pause check is skipped without media; short pause fails", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kids-ed-"));
  assert.equal(C.audioPauseCheck(dir, brief()).level, "SKIPPED");
  fs.writeFileSync(path.join(dir, "timeline.json"), JSON.stringify(tl({ dur: 20, lines: [["a", 5, 6], ["r", 6.5, 8]] })));
  const r = C.audioPauseCheck(dir, brief());
  assert.equal(r.level, "FAIL");
  assert.equal(r.pauses[0].gap, 0.5);
});

test("screen check reads qa.json", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kids-ed-"));
  assert.equal(C.screenCheck(dir).level, "SKIPPED");
  fs.writeFileSync(path.join(dir, "qa.json"), JSON.stringify([{ still: "a.png", t: 1, issues: [{ kind: "overlap" }] }]));
  assert.equal(C.screenCheck(dir).level, "WARN");
});

test("runKidsChecks writes kids-qa.json/.md with the worst verdict", () => {
  const run = fs.mkdtempSync(path.join(os.tmpdir(), "kids-run-"));
  fs.writeFileSync(path.join(run, "brief.json"), JSON.stringify(brief()));
  const r = C.runKidsChecks(run);
  assert.ok(["FAIL", "REVIEW", "WARN", "PASS"].includes(r.verdict));
  assert.ok(fs.existsSync(path.join(run, "qa", "kids-qa.json")));
  assert.match(fs.readFileSync(path.join(run, "qa", "kids-qa.md"), "utf-8"), /Kids QA/);
});

test("compile: chapter maths, YouTube chapter rules, param mismatch", () => {
  const ch = P.computeChapters([{ title: "A", duration: 60 }, { title: "B", duration: 125.5 }, { title: "C", duration: 9 }]);
  assert.deepEqual(ch.map((c) => c.start), [0, 60, 185.5]);
  assert.equal(P.stamp(185.5), "3:05");
  assert.equal(P.stamp(3725), "1:02:05");
  assert.equal(P.chaptersMd(ch).split("\n")[1], "1:00 B");
  const probs = P.chapterProblems(ch, 194.5);
  assert.ok(probs.some((p) => /"C" is 9/.test(p)));
  assert.ok(P.chapterProblems(ch.slice(0, 2), 185).some((p) => /at least 3/.test(p)));
  assert.deepEqual(P.chapterProblems(P.computeChapters([{ title: "A", duration: 60 }, { title: "B", duration: 60 }, { title: "C", duration: 60 }]), 180), []);
  const p = { v: "h264", a: "aac", w: 1920, h: 1080, fps: "30/1", pix: "yuv420p", rate: "48000", ch: 2 };
  assert.deepEqual(P.paramMismatches([{ ...p, file: "/x/a/en/video.mp4" }, { ...p, file: "/x/b/en/video.mp4" }]), []);
  assert.equal(P.paramMismatches([{ ...p, file: "/x/a/en/video.mp4" }, { ...p, w: 1280, file: "/x/b/en/video.mp4" }]).length, 1);
  assert.equal(P.pickUntil([{ duration: 600 }, { duration: 600 }, { duration: 600 }], 15).length, 2);
});
