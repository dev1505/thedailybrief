import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
const req = createRequire(import.meta.url);
const { parseSound, sceneSounds } = req("../dist/scenesound.js");
const { clipOf } = req("../dist/clips.js");

test("a sound mark: name, word, volume and shift in any order", () => {
  assert.deepEqual(parseSound("wind"), { name: "wind", gain: 0.6, at: 0 });
  assert.deepEqual(parseSound("van-door @silver 0.7 +0.2"), { name: "van-door", gain: 0.7, at: 0.2, word: "silver" });
  assert.throws(() => parseSound("wind loud"), /loud/);
});

test("sounds land on their word, and a missing file stops the run", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "snd-"));
  fs.mkdirSync(path.join(root, "sounds"));
  fs.writeFileSync(path.join(root, "sounds", "door.wav"), "x");
  const line = (sounds) => ({ hook: [{ id: "hook-1", text: "One silver door.", sounds }], sections: [] });
  const tl = { blocks: { hook: { lines: [{ id: "hook-1", start: 2, end: 4, tokens: [{ w: "One", s: 2 }, { w: "silver", s: 2.5 }, { w: "door.", s: 3 }] }] } } };
  const c = sceneSounds(line([{ name: "door", gain: 0.5, at: 0.1, word: "silver" }]), tl, root);
  assert.equal(c[0].t, 2.6);
  assert.equal(c[0].len, 2.4); // to the end of its line, plus a second
  assert.ok(c[0].type.endsWith("sounds/door.wav"));
  assert.throws(() => sceneSounds(line([{ name: "nope", gain: 1, at: 0 }]), tl, root), /nope/);
  fs.rmSync(root, { recursive: true });
});

test("a clip is cut into numbered frames once", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "clip-"));
  fs.mkdirSync(path.join(root, "images"));
  spawnSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "testsrc=d=1:s=320x180:r=25", "-pix_fmt", "yuv420p", path.join(root, "images", "4.mp4")]);
  const a = clipOf(root, "4", path.join(root, "en"));
  assert.ok(Math.abs(a.clip.n - 30) <= 1);
  assert.ok(fs.existsSync(path.join(root, "en", a.clip.dir, "0001.jpg")));
  assert.deepEqual(clipOf(root, "4", path.join(root, "en")), a);
  assert.deepEqual(clipOf(root, "5", root), {});
  fs.rmSync(root, { recursive: true });
});
