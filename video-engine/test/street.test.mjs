// News plan §4 / §9 / §10 / §15 steps 5, 6, 8: Pip's Street theme generator (seeded, history rules), the Pip pose
// grids, and the street fixture (16:9 street + 9:16 tower) passing check-layout in headless Chrome.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const S = require("../dist/streettheme.js");

const px = (seed) => { const r = S.mulberry(seed); return Array.from({ length: 200 }, () => [Math.floor(r() * 255), Math.floor(r() * 255), Math.floor(r() * 255)]); };

test("40 seeded runs: no combination repeats within 30, no palette+time within 7, the previous look always differs", () => {
  const hist = [];
  for (let i = 0; i < 40; i++) {
    const genre = ["sports", "movie", "business", "tech", "general"][i % 5];
    const t = S.generateTheme({ topic: `topic-${i}`, date: `2026-12-${String((i % 28) + 1).padStart(2, "0")}`, genre, history: hist, pixels: px(i + 1) });
    const row = S.historyRow(t, `run-${i}`, "2026-12-20");
    assert.equal(S.repeatReason(row, hist), "", `run ${i}: ${S.repeatReason(row, hist)}`);
    const last30 = hist.slice(-30).map(S.comboKey);
    assert.ok(!last30.includes(S.comboKey(row)), `run ${i} repeats a combination`);
    const prev = hist[hist.length - 1];
    if (prev) for (const k of ["world", "time", "palette", "fonts", "sign"]) assert.notEqual(row[k], prev[k], `run ${i}: same ${k} as before`);
    hist.push(row);
  }
});

test("same topic + date + history gives the same theme (deterministic); sports gets the cricket cap and a sports world", () => {
  const a = S.generateTheme({ topic: "india-sl", date: "2026-12-20", genre: "sports", history: [], pixels: px(7) });
  const b = S.generateTheme({ topic: "india-sl", date: "2026-12-20", genre: "sports", history: [], pixels: px(7) });
  assert.deepEqual(a, b);
  assert.equal(a.outfit, "cricketcap");
  assert.ok(S.streetConfig().genre_worlds.sports.includes(a.world));
  assert.ok(S.contrast(a.palette.accent, a.palette.paper) >= 4.5);
});

test("history file round-trips as a markdown table", () => {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "hist-")), "_history.md");
  const t = S.generateTheme({ topic: "x", date: "2026-12-20", genre: "movie", history: [], pixels: px(3) });
  S.appendHistory(f, S.historyRow(t, "run-x", "2026-12-20"));
  const rows = S.readHistory(f);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].world, t.world);
  assert.equal(S.repeatReason(S.historyRow(t, "run-y", "2026-12-21"), rows) !== "", true);
});

let CHROME_OK = false;
try { CHROME_OK = !!require("../dist/util.js").CHROME; } catch {}

test("street fixture (2 pans, Pip walking) passes check-layout in 16:9 and 9:16", { skip: !CHROME_OK && "Chrome not found", timeout: 300000 }, async () => {
  const { buildStreetFixture } = await import("./fixtures/street/build.mjs");
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "street-fx-"));
  buildStreetFixture(out, { world: "stadium:gates" });
  const { checkLayout } = require("../dist/layoutcheck.js");
  const r = await checkLayout(out);
  assert.ok(r.ok, r.summary + "\n" + JSON.stringify(r.results.flatMap((e) => e.scenes.flatMap((s) => s.frames.flatMap((f) => f.issues)))).slice(0, 1500));
  // the pans were sampled while moving
  assert.ok(r.results.every((e) => e.scenes.some((s) => s.frames.some((f) => /moving/.test(f.at)))));
});
