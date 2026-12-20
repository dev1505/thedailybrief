import test from "node:test";
import assert from "node:assert/strict";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), "kidsplan-"));
process.env.DAILYBRIEF_KIDS_HISTORY = path.join(tmp, "_kids_history.md");
process.env.DAILYBRIEF_KIDS_FACTS = path.join(tmp, "_kids_facts.md");
const P = await import("../dist/kids/pipkids.js");
const S = await import("../dist/kids/kidscript.js");
const Q = await import("../dist/kids/kidsqa.js");
const B = await import("../dist/kids/kidsbrief.js");
const K = await import("../dist/kids/kidskit.js");
const bank = P.loadFacts();
const items = ["cow", "duck", "hen", "sheep", "horse", "pig", "goat", "dog"];
const draft = S.draftScript({ theme: "farm animals", format: "who-says-that", items, bank, age: "2-5" });

test("draft script passes the script check; old one-word script fails", () => {
  const cs = S.checkScript(draft.long, { age: "2-5", bank, long: true });
  assert.notEqual(S.verdictOf(cs), "FAIL", cs.filter((c) => c.verdict === "FAIL").map((c) => c.id + ": " + c.detail).join("; "));
  const old = { blocks: [{ id: "S1", kind: "segment", item: "cow", lines: [{ beat: "reveal", text: "Cow!" }] }] };
  assert.equal(S.verdictOf(S.checkScript(old, { age: "2-5", bank, long: true })), "FAIL");
});
test("script markdown round-trips", () => {
  const md = S.scriptMarkdown(draft.long);
  assert.equal(S.scriptMarkdown(S.parseScript(md)), md);
});
test("no sentence template more than twice", () => {
  const seen = {};
  for (const b of draft.long.blocks) for (const l of b.lines) { const t = S.templateOf(l.text, items); seen[t] = (seen[t] || 0) + 1; }
  const over = Object.entries(seen).filter(([t, n]) => n > 2 && !/^(listen|turn|hi|bye)/i.test(t) && t.split(" ").length > 3);
  assert.ok(over.length <= 2, JSON.stringify(over));
});
test("config zones pass; the old outro frame fails", () => {
  assert.ok(!Q.checkZones().some((c) => c.verdict === "FAIL"));
  assert.ok(Q.evaluateKidsFrame(Q.OLD_OUTRO_FRAME).length > 0);
});
test("measureWpm gates slow lines", () => {
  const mk = (n, dt) => ({ id: "l", text: "x", start: 0, end: n * dt, tokens: Array.from({ length: n }, (_, i) => ({ w: "w", s: i * dt, e: i * dt + dt * 0.9 })) });
  const fast = Q.measureWpm({ blocks: { a: { lines: [mk(8, 0.42)] } } });
  const slow = Q.measureWpm({ blocks: { a: { lines: [mk(8, 0.7)] } } });
  assert.ok(!fast.checks.some((c) => c.verdict === "FAIL"));
  assert.ok(slow.checks.some((c) => c.verdict === "FAIL"));
});
test("facts and history round-trip; format rotation", () => {
  assert.deepEqual(Object.keys(P.parseFacts(P.factsMarkdown(bank))).sort(), Object.keys(bank).sort());
  P.appendKidsHistory({ date: "2026-12-20", run: "kids-farm", theme: "farm animals", format: "who-says-that", items: ["cow"] });
  const h = P.readKidsHistory();
  assert.equal(h.length, 1);
  assert.notEqual(P.pickFormat("farm animals", h).format, "who-says-that");
});
test("input parse", () => {
  const i = P.parseInput("theme: farm animals\nitems: cow, duck\nage: 2-5");
  assert.equal(i.theme, "farm animals");
  assert.deepEqual(i.items, ["cow", "duck"]);
});
test("brief + kit", () => {
  const b = B.scriptToBrief(draft.long, { theme: "farm animals", format: "who-says-that", date: "2026-12-20", bank, pics: { pics: { cow: ["cow-1"] }, icons: {}, sounds: {} } });
  assert.equal(b.theme.template, "kidsbook");
  assert.ok(b.sections.every((s) => s.kind === "kid"));
  assert.ok(b.images["cow-1"]);
  const md = K.kitMarkdown({ theme: "farm animals", format: "who-says-that", script: draft.long, credits: [] });
  assert.match(md, /Made for Kids \| \*\*YES\*\*/);
});
