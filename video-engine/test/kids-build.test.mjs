import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

process.env.KIDS_HOME = fs.mkdtempSync(path.join(os.tmpdir(), "kids-build-"));
const { newEpisode, planSeason } = await import("../dist/kids/episode.js");
const { buildEpisode } = await import("../dist/kids/build.js");
const { appendHistory, runKidsChecks } = await import("../dist/kids/checks.js");

const allLines = (b) => [...b.hook, ...b.sections.flatMap((s) => [s.title, ...s.lines]), ...b.outro];

test("what-is-this: every item gets clue → ask (3 s wait) → reveal, from the bank, in both languages", () => {
  const { dir, ep } = newEpisode("what-is-this", "animals");
  const r = buildEpisode(dir);
  appendHistory(r.history);
  const en = JSON.parse(fs.readFileSync(path.join(dir, "brief.json"), "utf-8"));
  const hi = JSON.parse(fs.readFileSync(path.join(dir, "brief.hi.json"), "utf-8"));
  assert.equal(en.sections.length, ep.items.length);
  for (const s of en.sections) {
    const cues = s.lines.map((l) => l.cue);
    assert.equal(s.kind, "reveal");
    assert.ok(cues.indexOf("ask") < cues.indexOf("reveal"));
    assert.equal(s.lines.find((l) => l.cue === "ask").pause, 3);
  }
  assert.ok(en.kids.items.every((i) => i.svg.startsWith("<svg")), "every picture is inline");
  assert.ok(hi.sections.every((s) => /[\u0900-\u097F]/.test(s.title.text)), "Hindi lines are in Devanagari");
  assert.equal(en.theme.template, "kids");
  assert.equal(en.director, false);
  // no two items in a row share a reveal style
  const rv = ep.items.map((i) => i.reveal);
  assert.ok(rv.every((x, i) => i === 0 || x !== rv[i - 1]));
  // Shorts: 9:16, ≤ 3 items, an ask pause each
  const sb = JSON.parse(fs.readFileSync(path.join(dir, "shorts", "s1", "brief.json"), "utf-8"));
  assert.equal(sb.format, "short");
  assert.ok(sb.sections.length <= 3 && sb.sections.every((s) => s.lines.some((l) => l.pause)));
});

test("a second episode of the same theme does not repeat the item order, reveal order or joke", () => {
  const a = newEpisode("what-is-this", "fruits");
  appendHistory(buildEpisode(a.dir).history);
  const b = newEpisode("what-is-this", "fruits");
  assert.notEqual(a.ep.id, b.ep.id);
  assert.notDeepEqual(a.ep.items.map((i) => i.key), b.ep.items.map((i) => i.key));
  assert.notDeepEqual(a.ep.items.map((i) => i.reveal), b.ep.items.map((i) => i.reveal));
  assert.notEqual(a.ep.story.running_joke, b.ep.story.running_joke);
  // a line pool never gives the same "show/ask" line twice in a row
  const en = JSON.parse(fs.readFileSync(path.join(a.dir, "brief.json"), "utf-8"));
  const asks = en.sections.map((s) => s.lines.find((l) => l.cue === "ask").text);
  assert.ok(asks.every((x, i) => i === 0 || x !== asks[i - 1]));
});

test("abc: letter → trace → three words with the letter highlighted; Hindi teaches the English word", () => {
  const { dir } = newEpisode("abc", "A");
  buildEpisode(dir);
  const en = JSON.parse(fs.readFileSync(path.join(dir, "brief.json"), "utf-8"));
  const hi = JSON.parse(fs.readFileSync(path.join(dir, "brief.hi.json"), "utf-8"));
  assert.deepEqual(en.sections.map((s) => s.kind), ["letter", "word", "word", "word", "story"]);
  assert.ok(en.sections[0].lines.some((l) => l.cue === "trace"));
  assert.ok(en.kids.items.every((i) => i.wordEn.toLowerCase().startsWith("a")));
  assert.ok(hi.sections[1].title.text.includes("Apple") || hi.sections[1].title.text.includes("A"));
  const qa = runKidsChecks(dir);
  const factFails = qa.checks.filter((c) => c.id === "facts" && c.level === "FAIL");
  assert.deepEqual(factFails, [], "built scripts match the bank");
});

test("first words: no ask; the 'say it' line keeps its wait, in Shorts too", () => {
  const { dir } = newEpisode("first-words", "vehicles", { count: 6 });
  buildEpisode(dir);
  const en = JSON.parse(fs.readFileSync(path.join(dir, "brief.json"), "utf-8"));
  assert.ok(en.sections.every((s) => s.kind === "word" && s.lines.some((l) => l.cue === "say" && l.pause)));
  const sb = JSON.parse(fs.readFileSync(path.join(dir, "shorts", "s1", "brief.json"), "utf-8"));
  assert.ok(sb.sections.every((s) => s.lines.some((l) => l.cue === "say" && l.pause)));
  assert.ok(!allLines(sb).some((l) => /Daily Brief/.test(l.text)), "the news channel name is never spoken");
});

test("plan-season proposes unique ids and chains 'next time'", () => {
  const { episodes } = planSeason("what-is-this", 4);
  assert.equal(new Set(episodes.map((e) => e.id)).size, 4);
  assert.ok(episodes.slice(0, -1).every((e, i) => e.next === episodes[i + 1].id));
});
