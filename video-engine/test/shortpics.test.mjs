// node --test test/shortpics.test.mjs  (after `npx tsc -p .`)
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { planShortPictures, shotsFor } = require("../dist/shortpics.js");

const meta = {
  1: { label: "Scene 1: Robert Downey Jr. portrait" },
  2: { label: "Scene 2: Packed Indian cinema audience" },
  3: { label: "Scene 3: Cinema in China, Beijing" },
  4: { label: "Scene 4: Rotten tomatoes" },
  5: { label: "Scene 5: Indian newspapers on a stand" },
  6: { label: "Scene 6: Letitia Wright portrait" },
};
const avail = ["1", "2", "3", "4", "5", "6"];

test("a long line gets a new picture every ~3 s", () => {
  assert.equal(shotsFor(2.5), 1);
  assert.equal(shotsFor(6.4), 2);
  assert.equal(shotsFor(9.6), 3);
});

test("own picture numbers first, then matching pictures, never the same picture back to back", () => {
  const lines = [
    { id: "h1", text: "Downey's Doomsday made 100 crore in India", slot: "1", dur: 4, group: "hook" },
    { id: "h2", text: "No Hollywood film ever did that.", slot: "2", dur: 3, group: "hook" },
    { id: "s1", text: "China refunded a million tickets in Beijing", dur: 6.5, group: "a" },
    { id: "s2", text: "Letitia Wright says fight scenes were cut", dur: 3, group: "a" },
    { id: "s3", text: "And it keeps going.", dur: 7, group: "b" },
  ];
  const p = planShortPictures(lines, avail, meta);
  assert.deepEqual(p.h1, ["1"]);
  assert.deepEqual(p.h2, ["2"]);
  assert.equal(p.s1[0], "3"); // "China", "Beijing" match picture 3's description
  assert.equal(p.s1.length, 2);
  assert.equal(p.s2[0], "6"); // Letitia Wright
  const seq = lines.flatMap((l) => p[l.id]);
  for (let i = 1; i < seq.length; i++) assert.notEqual(seq[i], seq[i - 1], `repeat at ${i}: ${seq}`);
  // many different pictures, every line has one
  assert.ok(new Set(seq).size >= 6, `only ${new Set(seq).size} different: ${seq}`);
  lines.forEach((l) => assert.ok(p[l.id].length >= 1));
  // deterministic
  assert.deepEqual(planShortPictures(lines, avail, meta), p);
});

test("a tiny pool still never repeats a picture back to back", () => {
  const lines = [
    { id: "a", text: "x", slot: "1", dur: 7 },
    { id: "b", text: "y", dur: 7 },
  ];
  const p = planShortPictures(lines, ["1", "2"], {});
  const seq = [...p.a, ...p.b];
  for (let i = 1; i < seq.length; i++) assert.notEqual(seq[i], seq[i - 1]);
  assert.equal(planShortPictures(lines, [], {}).a, undefined);
});
