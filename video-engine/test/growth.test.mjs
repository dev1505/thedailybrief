// node --test test/growth.test.mjs   (after: npx tsc -p .)   Nothing leaves the PC.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
process.env.VIDEO_MAKER_HOME = fs.mkdtempSync(path.join(os.tmpdir(), "vm-home-"));
const require = createRequire(import.meta.url);
const { onTopic, rank, hashtagsIn, freeSlots, planned } = require("../dist/publish/growth.js");
const { laneOf } = require("../dist/publish/insights.js");
const v = (channelId, views, title, tags = [], description = "") => ({ channelId, views, title, tags, description });

test("hashtags are counted by channel, and off-topic videos are left out", () => {
  const all = [v("a", 10, "Voyager 1 news #NASA"), v("a", 90, "Voyager 1 again #NASA #mine"), v("a", 5, "Voyager 1 #mine"), v("b", 50, "Voyager 1", [], "x #nasa"), v("c", 9e6, "Cat dance #NASA #cats")];
  const on = onTopic(all, "Voyager 1");
  assert.equal(on.length, 4);
  assert.deepEqual(rank(on, hashtagsIn).map((r) => [r.text, r.channels, r.views]), [["NASA", 2, 70]]);
});
test("topic groups match whole words, the first line wins", () => {
  const l = "# note\nbollywood = srk, king\nanimals = dog\n";
  assert.equal(laneOf("SRK's KING day", l), "bollywood");
  assert.equal(laneOf("A walking dog", l), "animals");
  assert.equal(laneOf("Walking home", l), "?");
});
test("free times keep the distance before and after what is there", () => {
  const now = new Date("2026-12-30T06:00:00Z"), s = (at, short) => ({ at, short, title: "", lane: "", state: "public", views: 0, id: "" });
  const all = [s("2026-12-30T14:30:00Z", false), s("2027-01-03T15:00:00Z", false), s("2026-12-31T15:00:00Z", true)];
  assert.deepEqual(freeSlots(all, false, now, 2), ["2027-01-01T15:00:00.000Z", "2027-01-05T15:00:00.000Z"]);
  assert.deepEqual(freeSlots(all, true, now, 2), ["2026-12-30T15:00:00.000Z", "2027-01-01T15:00:00.000Z"]);
});
test("finished films count as planned until the channel has their title", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "vids-")), d = path.join(root, "_deliver", "film");
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, "description.txt"), "YOUTUBE LONG   file: long.mp4\n\nPUBLISH AT: 2 Jan 2027, 8:30 PM IST\n\nTITLE\nA Dog Story\n\nYOUTUBE SHORT 1   file: short-1.mp4\n\nTITLE\nNo time yet #Shorts\n");
  const p = planned(root, new Set(), "animals = dog");
  assert.deepEqual(p.slots.map((x) => [x.at, x.title, x.short, x.lane]), [["2027-01-02T15:00:00.000Z", "A Dog Story", false, "animals"]]);
  assert.deepEqual(p.undated, ["film: No time yet #Shorts"]);
  assert.equal(planned(root, new Set(["adogstory"]), "").slots.length, 0);
});
