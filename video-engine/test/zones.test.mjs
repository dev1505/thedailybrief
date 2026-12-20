// Fix plan step 3: layout zones. The numbers live in config/design-gates.json (zones), the page gets them through
// data.js (project.ts layoutZones) and kit.js exposes K.zones / K.freeRects / K.mascotSpot. These tests check the
// config numbers against the plan, that kit.js's built-in fallback matches the config, and the free-rect maths
// (the zones block of kit.js is evaluated on its own, no browser needed).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { layoutZones } = require("../dist/project.js");
const { loadGates } = require("../dist/sourcenames.js");
const HERE = path.dirname(fileURLToPath(import.meta.url));
const KIT = fs.readFileSync(path.join(HERE, "..", "template", "core", "kit.js"), "utf8");

/** the zones block of kit.js (ZONES_DEFAULT … mascotSpot) as a function of (D, FORMAT, VERTICAL) */
function kitZones(D = {}, FORMAT = "short") {
  const a = KIT.indexOf("const ZONES_DEFAULT");
  const b = KIT.indexOf("// the zones as CSS variables");
  assert.ok(a > 0 && b > a, "zones block found in kit.js");
  const src = KIT.slice(a, KIT.lastIndexOf("{", b));
  const fn = new Function("D", "FORMAT", "VERTICAL", "document", `${src}\nreturn { ZONES_DEFAULT, zones, freeRects, mascotSpot, usable };`);
  return fn(D, FORMAT, FORMAT !== "long", { getElementById: () => null });
}
const area = (r) => r.w * r.h;
const overlaps = (p, q) => p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;

test("9:16 grid numbers are the plan's (top 0-220, picture 220-1080 at 60 px sides, text 1080-1450 max 900, mascot 1450-1650)", () => {
  const z = layoutZones().short;
  assert.deepEqual(z.frame, { w: 1080, h: 1920 });
  assert.deepEqual(z.top, { x: 0, y: 0, w: 1080, h: 220 });
  assert.deepEqual(z.picture, { x: 60, y: 220, w: 960, h: 860 });
  assert.equal(z.text.y, 1080);
  assert.equal(z.text.y + z.text.h, 1450);
  assert.ok(z.text.w <= z.text_max_w && z.text_max_w === 900);
  assert.equal(z.text.x + z.text.w / 2, 540, "text zone centred");
  assert.equal(z.text_col.x + z.text_col.w / 2, 540, "text column centred");
  assert.equal(z.mascot.y, 1450);
  assert.equal(z.mascot.y + z.mascot.h, 1650);
  assert.equal(z.min_font_px, 42);
});

test("9:16 keep-clear areas agree with the safe-area gate (bottom 1650+, right 140 px from y 900)", () => {
  const z = layoutZones().short;
  const g = loadGates().safe_areas_9x16;
  assert.equal(z.bottom.y, 1650);
  assert.equal(z.bottom.y + z.bottom.h, 1920);
  assert.equal(z.right_strip.w, 140);
  assert.equal(z.right_strip.y, 900);
  assert.equal(z.right_strip.x + z.right_strip.w, 1080);
  if (g) {
    const s = JSON.stringify(g);
    assert.ok(s.includes("1650") || s.includes("270"), "safe-area gate names the bottom margin");
  }
  // the text column and the mascot zone never reach the strip or the bottom margin
  for (const k of ["text_col", "mascot"]) {
    assert.ok(z[k].x + z[k].w <= z.right_strip.x, `${k} left of the strip`);
    assert.ok(z[k].y + z[k].h <= z.bottom.y, `${k} above the bottom margin`);
  }
});

test("16:9 layout: picture zone ≥ 45 % of the frame, text beside it, nothing overlaps, all inside the safe rect", () => {
  const z = layoutZones().long;
  const share = area(z.picture) / (z.frame.w * z.frame.h);
  assert.ok(share >= z.min_picture_share && z.min_picture_share === 0.45, `picture share ${share}`);
  assert.equal(z.min_font_px, 36);
  assert.ok(!overlaps(z.picture, z.text), "picture and text zones are separate");
  assert.ok(!overlaps(z.mascot, z.text) && !overlaps(z.mascot, z.picture), "mascot zone clear of both");
  for (const k of ["picture", "text", "mascot"]) {
    const r = z[k];
    assert.ok(r.x >= z.safe.x && r.y >= z.safe.y && r.x + r.w <= z.safe.x + z.safe.w && r.y + r.h <= z.safe.y + z.safe.h, `${k} in safe`);
  }
});

test("kit.js fallback zones equal config/design-gates.json (no second copy that drifts)", () => {
  const cfg = layoutZones();
  const { ZONES_DEFAULT } = kitZones();
  for (const fmt of ["short", "long"]) for (const [k, v] of Object.entries(cfg[fmt])) assert.deepEqual(ZONES_DEFAULT[fmt][k], v, `${fmt}.${k}`);
});

test("K.zones reads data.js zones and returns copies", () => {
  const D = { zones: { short: { picture: { x: 60, y: 240, w: 960, h: 800 } } } };
  const k = kitZones(D, "short");
  const z = k.zones("short");
  assert.equal(z.picture.y, 240);
  z.picture.y = 0;
  assert.equal(k.zones("reel").picture.y, 240, "callers can't change the shared zones");
  assert.equal(k.zones("long").picture.w, 1180);
});

test("K.freeRects: 9:16 usable area skips the top, bottom and the right strip; used rects are cut out", () => {
  const k = kitZones({}, "short");
  const z = k.zones("short");
  const strip = z.right_strip;
  const all = k.freeRects([], { format: "short" });
  for (const r of all) {
    assert.ok(r.y >= 220 && r.y + r.h <= 1650, "between the margins");
    assert.ok(!overlaps(r, { ...strip, y: strip.y, h: 1650 - strip.y }), "never in the right strip");
  }
  const used = [z.picture, z.text];
  const free = k.freeRects(used, { format: "short" });
  assert.ok(free.length > 0);
  for (const r of free) for (const u of used) assert.ok(!overlaps(r, u), "free rects avoid used ones");
  for (let i = 1; i < free.length; i++) assert.ok(area(free[i - 1]) >= area(free[i]), "biggest first");
});

test("K.mascotSpot: centre of the mascot zone when free, elsewhere when it is taken", () => {
  const k = kitZones({}, "short");
  const z = k.zones("short");
  const s = k.mascotSpot([z.picture, z.text], { format: "short", size: 200 });
  assert.deepEqual([s.x, s.y], [540, 1550]);
  // a caption that spills into the left half of the mascot zone pushes the host into the free right half
  const spill = { x: 140, y: 1450, w: 420, h: 200 };
  const t = k.mascotSpot([z.picture, z.text, spill], { format: "short", size: 200 });
  const box = { x: t.x - 100, y: t.y - 100, w: 200, h: 200 };
  for (const u of [z.picture, z.text, spill]) assert.ok(!overlaps(box, u), "moved out of the used rects");
  assert.ok(box.y >= 220 && box.y + box.h <= 1650 && box.x + box.w <= 940, "still in the safe area");
  // no free room anywhere: it falls back to the mascot zone (the step-6 solver will shrink the host instead)
  const full = k.mascotSpot([{ x: 0, y: 0, w: 1080, h: 1920 }], { format: "short" });
  assert.deepEqual([full.x, full.y], [540, 1550]);
  const l = kitZones({}, "long");
  const lz = l.zones("long");
  const m = l.mascotSpot([lz.picture, lz.text], { format: "long", size: 200 });
  const mb = { x: m.x - 100, y: m.y - 100, w: 200, h: 200 };
  assert.ok(!overlaps(mb, lz.picture) && !overlaps(mb, lz.text), "16:9 host clear of picture and text");
});
