import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const req = createRequire(import.meta.url);
const { parseWow, wowMoments, HUSH } = req("../dist/wow.js"), { wowSound, WOW_SOUNDS } = req("../dist/wowsound.js");

test("a wow mark: name, times and words", () => {
  assert.deepEqual(parseWow("Count ~3.5 hold=2 +0.3 | $2,000 | what it cost"), { name: "count", args: ["$2,000", "what it cost"], build: 3.5, hold: 2, at: 0.3 });
  assert.throws(() => parseWow("| 5"), /name the effect/);
  assert.throws(() => parseWow("count fast | 5"), /"fast" is not/);
});
test("the hit falls into the silence after the line, and a voice that comes back too soon is noticed", () => {
  const wows = [parseWow("count ~3 hold=2 | 5")], line = (id, start, end) => ({ id, start, end, tokens: [] });
  const go = (next) => wowMoments({ hook: [{ id: "a", wows }, { id: "b" }], sections: [] }, { duration: 20, blocks: { hook: { start: 0, end: 20, lines: [line("a", 1, 6), line("b", next, next + 2)] } } })[0];
  const w = go(9.5); assert.equal(w.hit, 6 + HUSH); assert.ok(w.hush >= 6 && w.hush < w.hit); assert.ok(Math.abs(w.from - (w.hit - 3)) < 0.01); assert.ok(w.to <= 9.2); assert.equal(w.clear, true);
  assert.equal(go(6.9).clear, false);
});
test("every wow sound is audible, never clips and ends quietly", () => {
  for (const n of Object.keys(WOW_SOUNDS)) { const b = wowSound(`wow:${n}:1.5`), ch = b.l ? [b.l, b.r] : b.L ? [b.L, b.R] : Array.isArray(b) ? b : [b]; let p = 0; for (const c of ch) for (const v of c) { assert.ok(Number.isFinite(v), n); p = Math.max(p, Math.abs(v)); } assert.ok(p > 0.05 && p <= 1.0, `${n} peak ${p}`); assert.ok(Math.abs(ch[0][ch[0].length - 1]) < 0.12, `${n} ends with a click`); }
  assert.equal(wowSound("wow:nothing:1"), null);
});
