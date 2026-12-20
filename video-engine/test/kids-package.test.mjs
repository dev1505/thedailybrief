// node --test test/kids-package.test.mjs   (after: npx tsc -p .)
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

process.env.KIDS_HOME = fs.mkdtempSync(path.join(os.tmpdir(), "kids-home-"));
const require = createRequire(import.meta.url);
const K = require("../dist/kids/package.js");

const write = (f, d) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, typeof d === "string" ? d : JSON.stringify(d));
};
const L = (id, text, cue) => ({ id, text, cue });
const brief = (lang, over = {}) => ({
  lang, title: "x", tags: ["kids"],
  kids: { series: "what-is-this", episode: "wit-fruits-01", theme: "fruits", themeLabel: lang === "hi" ? "फल" : "Fruits", ageBand: "3-5", goal: "Name 3 fruits and their colours", mascot: "Hoot", shortIndex: undefined,
    items: ["apple", "mango", "pear"].map((w) => ({ key: w, word: w, wordEn: w, svg: "", asset: `fruits/${w}.svg` })) },
  hook: [L("h", "Hi!", "hello")],
  sections: [0, 1, 2].map((i) => ({ id: `s${i}`, title: L(`t${i}`, "A clue", "clue"), lines: [], visual: { item: i } })),
  outro: [L("o", "Bye!", "bye")], ...over,
});
const timeline = { fps: 30, duration: 120, blocks: { hook: { id: "hook", start: 0, end: 10, lines: [] }, "sec-0": { id: "sec-0", start: 10, end: 40, lines: [] }, "sec-1": { id: "sec-1", start: 40, end: 70, lines: [] }, "sec-2": { id: "sec-2", start: 70, end: 100, lines: [] }, outro: { id: "outro", start: 100, end: 120, lines: [] } } };

function run() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "kids-pkg-"));
  write(path.join(d, "episode.json"), { id: "wit-fruits-01", series: "what-is-this" });
  write(path.join(d, "brief.json"), brief("en"));
  write(path.join(d, "brief.hi.json"), brief("hi"));
  write(path.join(d, "en", "timeline.json"), timeline);
  write(path.join(d, "hi", "timeline.json"), timeline);
  write(path.join(d, "shorts", "s1", "brief.json"), brief("en"));
  write(path.join(d, "qa", "kids-qa.json"), { verdict: "WARN", at: "now", checks: [{ level: "WARN", edition: "en", id: "screen", message: "1 layout issue" }] });
  return d;
}

test("fitTitle never exceeds 100 characters and keeps the search phrase first", () => {
  const t = K.fitTitle(["Guess the Fruit! What Is This?", "x".repeat(60), "Hoot & Friends"]);
  assert.ok([...t].length <= 100);
  assert.ok(t.startsWith("Guess the Fruit!"));
  assert.ok([...K.fitTitle(["y".repeat(150)])].length <= 100);
});

test("packageKids writes kit.json + PUBLISH.md with titles <= 100, chapters and Made for Kids", () => {
  const d = run();
  const r = K.packageKids(d);
  const kit = JSON.parse(fs.readFileSync(path.join(d, "upload", "kit.json"), "utf-8"));
  const md = fs.readFileSync(r.file, "utf-8");
  assert.equal(kit.madeForKids, true);
  for (const lang of ["en", "hi"]) {
    assert.equal(kit.editions[lang].titles.length, 3);
    for (const t of kit.editions[lang].titles) assert.ok([...t].length <= 100, t);
    assert.ok(kit.editions[lang].descriptionBytes <= 5000);
  }
  assert.match(kit.editions.en.titles[0], /^Guess the Fruits! What Is This\?/);
  assert.match(kit.editions.en.titles[0], /Hoot & Friends/);
  assert.match(kit.editions.en.description, /^Your child learns: Name 3 fruits/);
  assert.match(kit.editions.en.description, /0:00 Hello!\n0:10 Apple\n0:40 Mango\n1:10 Pear\n1:40 Goodbye!/);
  assert.match(md, /Yes, it's made for kids/);
  assert.match(md, /Kids QA verdict: \*\*WARN\*\*/);
  assert.match(md, /Watch the whole video/);
  assert.match(md, /#Shorts/);
  assert.match(md, /```text/);
});

test("Short titles end with #Shorts", () => {
  const d = run();
  K.packageKids(d);
  const kit = JSON.parse(fs.readFileSync(path.join(d, "upload", "kit.json"), "utf-8"));
  assert.equal(kit.shorts.length, 1);
  assert.match(kit.shorts[0].title, / #Shorts$/);
  assert.ok([...kit.shorts[0].title].length <= 100);
});

test("chapters merge a chapter shorter than 10 s", () => {
  const tl = JSON.parse(JSON.stringify(timeline));
  tl.blocks["sec-1"].start = 15;
  const ch = K.chaptersFromTimeline(brief("en"), tl);
  assert.ok(!ch.some((c) => c.label === "Mango") || ch.find((c) => c.label === "Mango").at - ch[ch.findIndex((c) => c.label === "Mango") - 1].at >= 10);
});
