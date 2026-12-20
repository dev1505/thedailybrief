// node --test test/pronounce.test.mjs  (after `npx tsc -p .`)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { applyPronunciation } = require("../dist/pronounce.js");

// a private dictionary so the test does not depend on what the real en.json / hi.json hold today
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pron-"));
const e = (display, spoken, lang) => ({ display, spoken, lang, context: "test", test_phrase: display });
fs.writeFileSync(path.join(dir, "en.json"), JSON.stringify({ entries: [e("Pugh", "Pew", "en"), e("Florence Pugh", "Florence Pew", "en"), e("Anya Taylor-Joy", "Ahn-ya Taylor-Joy", "en"), e("Villeneuve", "Veel-nuhv", "en"), e("gif", "jif", "en"), e("Pew", "WRONG", "en")] }));
fs.writeFileSync(path.join(dir, "hi.json"), JSON.stringify({ entries: [e("Arrakis", "अराकिस", "hi"), e("डून", "ड्यून", "hi")] }));
const en = (t) => applyPronunciation(t, "en", dir);
const hi = (t) => applyPronunciation(t, "hi", dir);

test("whole words only, longest phrase first, one pass", () => {
  assert.equal(en("Florence Pugh returns."), "Florence Pew returns."); // the phrase, and "Pew" is not respelled again
  assert.equal(en("Pughsley and Pugh."), "Pughsley and Pew.");
  assert.equal(en("Villeneuve's Dune"), "Veel-nuhv's Dune");
  assert.equal(en("Anya Taylor-Joy plays Alia."), "Ahn-ya Taylor-Joy plays Alia.");
  assert.equal(en("Florence   Pugh"), "Florence Pew"); // any run of spaces
});

test("case-aware: names match their case or ALL CAPS, common words any case", () => {
  assert.equal(en("a pugh"), "a pugh"); // a name in the wrong case is left alone
  assert.equal(en("PUGH!"), "Pew!");
  assert.equal(en("Gif or gif?"), "Jif or jif?");
  assert.equal(en("**Villeneuve** said"), "**Veel-nuhv** said");
});

test("Devanagari-safe boundaries", () => {
  assert.equal(hi("कहानी Arrakis पर लौटती है।"), "कहानी अराकिस पर लौटती है।");
  assert.equal(hi("डून फिर से"), "ड्यून फिर से");
  assert.equal(hi("डूना फिर से"), "डूना फिर से"); // a vowel sign after the word: not the same word
  assert.equal(hi("Arrakisमें"), "Arrakisमें"); // glued to Devanagari letters: not a whole word
});

test("no dictionary, no change", () => {
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), "pron-empty-"));
  assert.equal(applyPronunciation("Florence Pugh", "en", empty), "Florence Pugh");
});

test("unconfirmed (seed) entries change nothing by default", () => {
  delete process.env.BRIEF_PRONUNCIATION_SEEDS;
  assert.equal(applyPronunciation("Denis Villeneuve on Arrakis.", "en"), "Denis Villeneuve on Arrakis.");
});

test("the shipped dictionaries load and respell the Dune names", () => {
  process.env.BRIEF_PRONUNCIATION_SEEDS = "1"; // seeds are opt-in until confirmed by ear
  assert.equal(applyPronunciation("Denis Villeneuve and Timothée Chalamet on Arrakis.", "en"), "Duh-nee Veel-nuhv and Timo-tay Shala-may on Uh-rah-kis.");
  assert.match(applyPronunciation("Paul Atreides पर है।", "hi"), /^पॉल अट्रेडीज़ पर है।$/);
  delete process.env.BRIEF_PRONUNCIATION_SEEDS;
});
