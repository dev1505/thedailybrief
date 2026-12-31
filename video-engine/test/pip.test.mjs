import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
const req = createRequire(import.meta.url), { parsePip, pipMoments } = req("../dist/pip.js"), ENG = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const load = (f, w = {}) => { new Function("window", fs.readFileSync(path.join(ENG, f), "utf8"))(w); return w; };

test("a pip mark: thing, what is inside, movement, word, shift", () => {
  assert.deepEqual(parsePip("gift @present"), { thing: "gift", at: 0, word: "present" });
  assert.deepEqual(parsePip("Gift+Hockey=open @hockey -0.5"), { thing: "gift", inside: "hockey", act: "open", at: -0.5, word: "hockey" });
  assert.equal(parsePip("off").off, true);
  assert.throws(() => parsePip("@present"), /name a thing/); assert.throws(() => parsePip("gift present"), /"present" is neither/);
});
test("a mark falls on its word, and a word nobody says is an error", () => {
  const tl = { duration: 9, blocks: { hook: { start: 0, end: 9, lines: [{ id: "a", start: 1, end: 4, tokens: [{ w: "a", s: 1 }, { w: "present.", s: 2.5 }] }] } } }, go = (m) => pipMoments({ hook: [{ id: "a", pips: [parsePip(m)] }], sections: [] }, tl);
  assert.deepEqual(go("gift @present +0.4"), [{ thing: "gift", t: 2.9, line: "a" }]); assert.equal(go("gift")[0].t, 1); assert.throws(() => go("gift @jersey"), /not spoken/);
});
test("everything Pip can turn into is whole, has a movement and a word list that works", () => {
  const T = load("template/classic/core/pip-things.js").PIP_THINGS, src = fs.readFileSync(path.join(ENG, "template/classic/core/pip.js"), "utf8"), names = Object.keys(T); assert.ok(names.length >= 150);
  for (const n of ["like", "bell", "play", "gift", "key"]) assert.ok(T[n], n);
  for (const n of names) { const rows = T[n].g.split("/"); assert.equal(rows.length, 24, n); assert.ok(rows.every((r) => r.length === 24), n); assert.ok(rows.join("").replace(/\./g, "").length > 40, `${n} is nearly empty`); assert.match(src, new RegExp(`\\b${T[n].a}\\b`), `${n}: movement ${T[n].a}`); if (T[n].w) new RegExp(`(?:^|[^\\p{L}])(${T[n].w})(?![\\p{L}])`, "iu"); }
  // words that nearly always mean something else must not transform him
  for (const s of ["he is not alone", "nobody knew who", "it never works", "picture a hotel"]) for (const n of names) if (T[n].w && n !== "key") assert.doesNotMatch(s, new RegExp(`(?:^|[^\\p{L}])(${T[n].w})(?![\\p{L}])`, "iu"), `${n} for "${s}"`);
});
test("an upright thumbnail with something in the part the app covers is refused", () => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), "pip-")), f = path.join(D, "t.json"), go = (s) => { fs.writeFileSync(f, JSON.stringify([{ out: "a.jpg", w: 1080, h: 1920, bg: [], text: [], ...s }])); return spawnSync("node", [path.join(ENG, "tools/poster-thumb.mjs"), D, f], { encoding: "utf8", env: { ...process.env, CHROME: "true" } }); };
  const low = go({ name: [330, 1800, 44], text: [{ x: 0, y: 1400, size: 200, lines: ["WORKER"] }] }); assert.equal(low.status, 1); assert.match(low.stdout, /"WORKER" reaches/); assert.match(low.stdout, /The Daily Brief/);
  assert.match(go({ pip: { x: 100, y: 200, r: 40 } }).stdout, /too small/); assert.doesNotMatch(go({ pip: { x: 140, y: 205, r: 108, name: 42 } }).stdout, /REFUSED/); fs.rmSync(D, { recursive: true, force: true });
});
