// node --test test/novelty.test.mjs   (after: npx tsc -p .)
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { scoreAngles, editorialDesk } = require("../dist/novelty.js");

const rate = (n, why = "fixture") => ({ score: n, why });
const write = (file, data) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof data === "string" ? data : JSON.stringify(data, null, 2));
};

function fixture() {
  const videos = fs.mkdtempSync(path.join(os.tmpdir(), "novelty-test-"));
  // A previous Daily Brief video on the same subject (repeat-topic memory).
  write(
    path.join(videos, "nebula-phone-2026-12-01", "script.md"),
    [
      "---",
      "topic: Nebula Phone X",
      "title: Nebula Phone X Launch — Price, Specs and Release Date",
      "original: the launch price and specs in one minute",
      "---",
      "",
      "# HOOK",
      "1. The **Nebula Phone X** launch price is $999. [1]",
      "2. Here are the specs and the release date. [2]",
      "",
    ].join("\n"),
  );
  // A test folder that must be ignored.
  write(path.join(videos, "_test-voice", "brief.json"), { topic: "Nebula Phone X", title: "Nebula Phone X battery regulator filing" });

  const run = path.join(videos, "nebula-phone-x-2026-12-18");
  write(path.join(run, "topics.json"), {
    topic: "Nebula Phone X",
    checked_at: "2026-12-18T09:00:00Z",
    angles: [
      {
        id: "a1",
        angle: "Nebula Phone X launch price, specs and release date",
        hook: "The Nebula Phone X launch price, specs and release date revealed",
        why_now: "everyone is searching the launch",
        category: "technology_ai",
        event_date: "2026-12-10",
        velocity: { interest_now: 100, interest_prev: 40, interest_source: "Google Trends", interest_range: "past 7 days vs prior 7 days", recent_videos: 40 },
        demand: [
          { signal: "fresh video 2M views", url: "https://www.youtube.com/watch?v=aaaa", seen: "2026-12-18" },
          { signal: "rising searches", url: "https://trends.google.com/trends/explore?q=nebula", seen: "2026-12-18" },
        ],
        evidence: [{ url: "https://nebula.example.com/press/launch", what: "official launch release" }],
        covered_by_others: ["launch price and specs"],
        anchor_faces: [],
        score: 9,
      },
      {
        id: "a2",
        angle: "A regulator filing shows the Nebula Phone X battery was quietly cut by 12 percent",
        hook: "A government filing shows a battery cut nobody mentioned at the launch",
        why_now: "filing published yesterday",
        category: "technology_ai",
        event_date: "2026-12-17",
        velocity: { trend: "rising", recent_videos: 1 },
        demand: [
          { signal: "busy thread", url: "https://www.reddit.com/r/gadgets/comments/xyz", seen: "2026-12-18" },
          { signal: "one fresh video", url: "https://www.youtube.com/watch?v=bbbb", seen: "2026-12-18" },
        ],
        evidence: [{ url: "https://regulator.example.gov/filings/nebula-x", what: "primary filing" }],
        anchor_faces: [],
        score: 6,
      },
    ],
  });
  write(path.join(run, "knowledge-gap.json"), {
    topic: "Nebula Phone X",
    checked_at: "2026-12-18T10:00:00Z",
    coverage_sample: {
      sampled_at: "2026-12-18",
      queries: ["nebula phone x"],
      videos: Array.from({ length: 6 }, (_, i) => ({ title: `Nebula X review ${i}`, url: `https://www.youtube.com/watch?v=v${i}`, published: "2026-12-1" + (i % 9), views: 1000 * (i + 1) })),
      articles: Array.from({ length: 4 }, (_, i) => ({ title: `Nebula X launch ${i}`, url: `https://news.example.com/${i}`, published: "2026-12-10" })),
    },
    angles: [
      {
        angle_id: "a1",
        novelty_label: "KNOWN",
        novelty_basis: "9 of 10 sampled items lead with the price and specs",
        coverage: { covering: 9, sample_size: 10 },
        central_claim: { claim: "The phone costs $999", status: "confirmed", urls: ["https://nebula.example.com/press/launch"] },
        new_info: [],
        payoff: "the price",
        fits_runtime: true,
        ratings: { audience_fit: rate(10), novelty: rate(9), timeliness: rate(10), curiosity: rate(9), evidence: rate(10), story: rate(9), visual: rate(10) },
      },
      {
        angle_id: "a2",
        novelty_label: "NEW",
        novelty_basis: "1 of 10 sampled items mentions the filing",
        coverage: { covering: 1, sample_size: 10 },
        central_claim: { claim: "Battery capacity is 12% lower than the launch claim", status: "confirmed", urls: ["https://regulator.example.gov/filings/nebula-x"] },
        new_info: [{ what: "filing lists 4,400 mAh vs 5,000 mAh at launch", label: "NEW", event_date: "2026-12-17", urls: ["https://regulator.example.gov/filings/nebula-x", "https://www.theverge.example/nebula-battery"] }],
        payoff: "what a smaller battery means for the promised two-day life",
        fits_runtime: true,
        ratings: { audience_fit: rate(8), novelty: rate(9), timeliness: rate(9), curiosity: rate(9), evidence: rate(8), story: rate(8), visual: rate(7) },
      },
    ],
  });
  return { videos, run };
}

test("overcovered popular angle is rejected; fresh angle ranks first and is chosen", () => {
  const { videos, run } = fixture();
  try {
    const res = scoreAngles(run);
    console.log(res.summary);
    assert.equal(res.file, path.join(run, "angles.json"));
    assert.equal(res.ok, true, "a fresh angle reached produce");
    const out = JSON.parse(fs.readFileSync(res.file, "utf8"));
    const [first, second] = out.angles;

    assert.equal(first.id, "a2", "the fresh angle ranks first");
    assert.equal(first.decision, "produce");
    assert.equal(out.chosen, "a2");
    assert.ok(first.score.final >= 80, `fresh angle final ${first.score.final}`);

    const a1 = out.angles.find((a) => a.id === "a1");
    assert.equal(second.id, "a1");
    assert.equal(a1.decision, "reject", "overcovered angle is rejected");
    assert.ok(a1.score.raw > first.score.raw, "even though its raw (popularity-heavy) score is higher");
    const ids = a1.hard_rejections.map((r) => r.id);
    assert.ok(ids.includes("overcovered_main_angle"), `rules: ${ids}`);
    assert.ok(ids.includes("no_new_information"), `rules: ${ids}`);
    assert.ok(a1.score.saturation_penalty >= 17, "measured saturation 9/10 → ~18 penalty");

    // Repeat-topic memory: a1 repeats the 2026-12-01 video; the _test folder is ignored.
    assert.deepEqual(out.memory.previous_videos.map((p) => p.run), ["nebula-phone-2026-12-01"]);
    const m = a1.memory.find((x) => x.run === "nebula-phone-2026-12-01");
    assert.ok(m && m.repeat, "a1 flagged as a repeat of the previous video");
    assert.ok(ids.includes("near_duplicate_of_previous_video"));
    assert.ok(!first.memory.some((x) => x.repeat), "the fresh angle is not a repeat");

    // Atomic write leaves no temp file behind.
    assert.deepEqual(fs.readdirSync(run).filter((f) => f.includes(".tmp-")), []);

    const desk = editorialDesk(videos);
    assert.match(desk, /## Ready to produce[\s\S]*regulator filing/i);
  } finally {
    fs.rmSync(videos, { recursive: true, force: true });
  }
});

test("legacy topics.json without ratings or knowledge-gap.json is never produced", () => {
  const videos = fs.mkdtempSync(path.join(os.tmpdir(), "novelty-legacy-"));
  try {
    const run = path.join(videos, "legacy-2026-12-18");
    write(path.join(run, "topics.json"), {
      topic: "Something",
      checked_at: "2026-12-18",
      angles: [{ angle: "An old-format angle", why_now: "x", demand: [{ signal: "s", url: "https://example.com/a", seen: "today" }], anchor_faces: [], score: 9 }],
    });
    const res = scoreAngles(run);
    assert.equal(res.ok, false);
    const out = JSON.parse(fs.readFileSync(res.file, "utf8"));
    assert.equal(out.angles.length, 1);
    assert.equal(out.angles[0].id, "a1");
    assert.equal(out.angles[0].decision, "research");
    assert.equal(out.angles[0].score.complete, false);
    assert.equal(out.chosen, null);
  } finally {
    fs.rmSync(videos, { recursive: true, force: true });
  }
});
