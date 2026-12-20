// node --test test/packaging.test.mjs   (after: npx tsc -p .)
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { packageRun, promiseCheck, titleCandidates, hookType, creditPresent, commonsName } = require("../dist/packaging.js");
const { copyBlock, reelCaption } = require("../dist/publishmd.js");
const { learn, parseCsv } = require("../dist/analytics.js");

const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const write = (f, data) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, typeof data === "string" ? data : JSON.stringify(data, null, 1));
};
const read = (f) => JSON.parse(fs.readFileSync(f, "utf-8"));

const brief = {
  lang: "en",
  topic: "Comet Atlas",
  vars: { name: "Comet Atlas" },
  title: "Comet Atlas Is Back: What the New Photos Really Show Us Tonight",
  titleVariants: ["Comet Atlas vs Halley: Which One Is Brighter", "Comet Atlas: The Photos Explained"],
  hook: [
    { id: "hook-1", text: "**Comet Atlas** and **Halley** cross the same patch of sky." },
    { id: "hook-2", text: "Astronomers counted **3 tails** in one night." },
    { id: "hook-3", text: "But there's a twist most people missed." },
  ],
  engage: { question: "Will you look up tonight? Tell me in the comments.", impact: "", twist: "Not all of it is good news." },
  takeaways: [{ id: "tk-1", text: "It is bright, but it is fading fast." }],
  sections: [{ id: "s1", label: "What happened", title: { id: "s1-t", text: "Two comets, one sky" }, summary: "Two comets, one sky", lines: [] }],
  outro: [{ id: "o1", text: "Will you look up tonight? Tell me in the comments." }],
  description: "Comet Atlas and Halley share the sky tonight.",
  tags: ["comet atlas", "space news"],
  refs: [{ source: "Example Times", title: "Comet Atlas returns", url: "https://example.org/comet" }],
  theme: { template: "news", category: "science", accent: "#2258e5", accentInk: "#2258e5" },
  images: { story: { label: "hero", queries: ["comet"] }, topic: { label: "topic", queries: ["sky"] } },
  thumbText: [{ big: "3 TAILS", small: "COMET ATLAS" }],
};

function makeRun({ topicLicence }) {
  const run = tmp("dbrief-run-");
  write(path.join(run, "brief.json"), brief);
  write(path.join(run, "images/auto/story.jpg"), "jpg");
  write(path.join(run, "images/auto/topic.jpg"), "jpg");
  write(path.join(run, "images/auto/licenses.json"), {
    story: { title: "Comet over hills", creator: "Ana Sky", license: "by-sa", license_url: "https://creativecommons.org/licenses/by-sa/4.0", page: "https://commons.wikimedia.org/wiki/File:Comet.jpg", attribution: '"Comet over hills" by Ana Sky, CC BY-SA 4.0, via Wikimedia Commons', safe: true },
    topic: topicLicence
      ? { title: "Night sky", creator: "Ben Star", license: "cc0", page: "https://commons.wikimedia.org/wiki/File:Sky.jpg", attribution: '"Night sky" by Ben Star, CC0, via Wikimedia Commons', safe: true }
      : { title: "Night sky", creator: "Ben Star", url: "", safe: true }, // no licence, no source → FAIL
  });
  write(path.join(run, "en/video.mp4"), "mp4");
  write(path.join(run, "en/thumbnail.jpg"), "jpg");
  write(path.join(run, "en/stills/00-hook-a.png"), "png");
  write(path.join(run, "en/stills/09-twist.png"), "png");
  write(path.join(run, "en/timeline.json"), { fps: 30, duration: 120, blocks: { board: { start: 20 }, "sec-0": { start: 40 }, recap: { start: 100 } } });
  return run;
}

test("an image without a licence or source fails the kit", () => {
  const run = makeRun({ topicLicence: false });
  const r = packageRun(run);
  assert.equal(r.ok, false);
  const kit = read(path.join(run, "upload/en-long.json"));
  assert.equal(kit.status, "FAIL");
  const fail = kit.checks.find((c) => c.status === "FAIL" && c.check === "credits");
  assert.match(fail.detail, /images\/auto\/topic\.jpg: no licence, no source URL/);
  assert.ok(!fs.existsSync(path.join(run, "upload/en-short.json")), "no kit for an edition without video.mp4");
  assert.match(r.summary, /FAIL en-long/);
});

test("a clean run gets a full kit: 5 draft titles, title < 60, credits with URLs, chapters, thumbnails", () => {
  const run = makeRun({ topicLicence: true });
  const r = packageRun(run);
  assert.equal(r.ok, true, r.summary);
  const kit = read(path.join(run, "upload/en-long.json"));
  assert.notEqual(kit.status, "FAIL");
  assert.deepEqual(kit.title_candidates.map((c) => c.style), ["curiosity", "revelation", "contradiction", "comparison", "question"]);
  assert.ok(kit.title_candidates.every((c) => c.draft === true));
  assert.ok(kit.title.length < 60, kit.title);
  assert.match(kit.description, /Ana Sky, CC BY-SA 4\.0 — https:\/\/commons\.wikimedia\.org\/wiki\/File:Comet\.jpg/);
  assert.match(kit.description, /Ben Star/);
  // no news sources in the description (owner's rule, MASTER_SPEC §11.4): it ends with one Image credits block
  assert.doesNotMatch(kit.description, /example\.org\/comet|Example Times|Sources:/);
  assert.equal((kit.description.match(/Image credits/g) || []).length, 1);
  assert.match(kit.description, /\nImage credits:\n(• [^\n]+\n?)+$/, "the credit block closes the description");
  assert.equal(kit.checks.find((c) => c.check === "description sources").status, "PASS");
  assert.equal(kit.sources[0].url, "https://example.org/comet", "news sources stay in the kit for the owner, not in the description");
  assert.equal(kit.chapters[0].t, "00:00");
  assert.equal(kit.credits.length, 2);
  assert.deepEqual(kit.thumbnails.concepts.map((t) => t.style), ["emotion", "comparison", "mystery"]);
  assert.equal(kit.thumbnails.concepts[0].file, "en/thumbnail.jpg");
  assert.equal(kit.thumbnails.concepts[2].still, "en/stills/09-twist.png");
  assert.equal(kit.production.hook_type, "comparison");
  assert.equal(kit.pinned_comment, "Will you look up tonight? Tell me in the comments.");
  assert.ok(fs.existsSync(path.join(run, "upload/index.json")));
  assert.ok(!fs.readdirSync(path.join(run, "upload")).some((f) => f.includes(".tmp-")), "atomic writes leave no temp files");

  // the copy-ready sheet: every field in its own block, needs listed, nothing in JSON
  const md = fs.readFileSync(path.join(run, "upload/PUBLISH.md"), "utf-8");
  assert.match(md, /^# Publish sheet: /);
  assert.ok(md.includes("```text\n" + kit.title + "\n```"), "title in its own copy block");
  assert.ok(md.includes("```text\ncomet atlas, space news\n```"), "tags comma separated");
  assert.ok(md.includes(kit.description.trim()), "full description");
  assert.match(md, /Pinned comment[\s\S]*Will you look up tonight\?/);
  assert.match(md, /QA gate: \*\*not run\*\*/);
  assert.match(md, /not made for kids/);
  assert.doesNotMatch(md, /Instagram Reel caption/, "no Reel for a long-only run");
  assert.match(r.summary, /PUBLISH\.md/);

  // the publisher's final block survives a re-run and wins
  kit.final = { title: "Comet Atlas and Halley Share the Sky" };
  write(path.join(run, "upload/en-long.json"), kit);
  packageRun(run);
  const again = read(path.join(run, "upload/en-long.json"));
  assert.equal(again.title, "Comet Atlas and Halley Share the Sky");
  assert.match(fs.readFileSync(path.join(run, "upload/PUBLISH.md"), "utf-8"), /```text\nComet Atlas and Halley Share the Sky\n```/);
  assert.equal(again.title_source, "final (publisher)");
});

test("credits already in a hand-written description (by Commons file name) are not added twice; under 5000 bytes", () => {
  const run = makeRun({ topicLicence: true });
  packageRun(run);
  const kit = read(path.join(run, "upload/en-long.json"));
  // the publisher lists credits by their Commons file names, without links; a long summary with ₹ (3 bytes each)
  const summary = "₹".repeat(1500) + " big opening day.";
  kit.final = {
    description: `${summary}\n\nImage credits (all via Wikimedia Commons):\n• "Comet" by Ana Sky, CC BY-SA 4.0\n• "Night sky" by Ben Star, CC0\n`,
  };
  write(path.join(run, "upload/en-long.json"), kit);
  packageRun(run);
  const again = read(path.join(run, "upload/en-long.json"));
  assert.equal((again.description.match(/Ana Sky/g) || []).length, 1, "Ana Sky credited once");
  assert.equal((again.description.match(/Ben Star/g) || []).length, 1, "Ben Star credited once");
  assert.ok(!again.checks.some((c) => /appended/.test(c.detail)), "nothing appended");
  assert.ok(Buffer.byteLength(again.description) <= 5000);
  assert.equal(again.description_bytes, Buffer.byteLength(again.description));

  // one credit really missing: appended once; links dropped when they would pass 5000 bytes
  kit.final = { description: "₹".repeat(1600) + "\n\nImage credits:\n• \"Night sky\" by Ben Star, CC0\n" };
  write(path.join(run, "upload/en-long.json"), kit);
  packageRun(run);
  const third = read(path.join(run, "upload/en-long.json"));
  assert.equal((third.description.match(/Ana Sky/g) || []).length, 1);
  assert.ok(Buffer.byteLength(third.description) <= 5000, `${Buffer.byteLength(third.description)} bytes`);
  assert.ok(!third.description.includes("File:Comet.jpg"), "link left out to fit");
  assert.ok(third.checks.some((c) => /without their links/.test(c.detail)));

  // over 5000 bytes is a FAIL counted in bytes, not characters (1700 × ₹ = 5100 bytes, 1700 chars)
  kit.final = { description: "₹".repeat(1700) + "\n• \"Comet\" by Ana Sky\n• \"Night sky\" by Ben Star" };
  write(path.join(run, "upload/en-long.json"), kit);
  packageRun(run);
  const fourth = read(path.join(run, "upload/en-long.json"));
  assert.ok(fourth.checks.some((c) => c.check === "description length" && c.status === "FAIL" && /bytes/.test(c.detail)));
});

test("creditPresent matches the author with the script title, the Commons file name or the source URL", () => {
  const c = { author: "Gage Skidmore", title: "Robert Downey Jr. portrait", source: "https://commons.wikimedia.org/wiki/File:Robert_Downey,_Jr._SDCC_2014_(cropped).jpg", file: "images/auto/1.jpg" };
  assert.equal(commonsName(c.source), "Robert Downey, Jr. SDCC 2014 (cropped)");
  assert.equal(creditPresent('• "Robert Downey, Jr. SDCC 2014 (cropped)" by Gage Skidmore, CC BY-SA 2.0', c), true);
  assert.equal(creditPresent("Robert Downey Jr. portrait by Gage Skidmore", c), true);
  assert.equal(creditPresent('• "Prabhas by Gage Skidmore" by Gage Skidmore', c), false, "same author, other picture");
  assert.equal(creditPresent("Robert Downey, Jr. SDCC 2014 (cropped)", c), false, "no author");
});

test("packaging promise: title words missing from the hook are reported", () => {
  const hook = brief.hook.map((l) => l.text).join(" ");
  assert.deepEqual(promiseCheck("Comet Atlas: 3 Tails in One Night", hook, "en"), { ok: true, missing: [] });
  const bad = promiseCheck("Comet Atlas Will Hit Earth", hook, "en");
  assert.equal(bad.ok, false);
  assert.deepEqual(bad.missing, ["hit", "earth"]);
  assert.equal(hookType({ hook: [{ text: "Why is everyone talking about it?" }] }), "question");
  assert.equal(titleCandidates(brief, "en").length, 5);
});

test("learn: imports a Studio CSV into a temp learning dir and stays cautious", () => {
  const runs = tmp("dbrief-runs-");
  const learnDir = path.join(runs, "_learning");
  write(path.join(runs, "demo-run/upload/en-long.json"), {
    title: "Comet Atlas: 3 Tails in One Night",
    title_candidates: [],
    engine_titles: [],
    production: { run: "demo-run", template: "news", category: "science", voice: "pocket", hook_type: "comparison", language: "en", format: "long", duration_s: 120 },
  });
  const csv = path.join(runs, "Content 2026-11-18_2026-12-15 Channel/Table data.csv");
  write(
    csv,
    [
      "Content,Video title,Video publish time,Duration,Views,Watch time (hours),Subscribers,Impressions,Impressions click-through rate (%),Average view duration,Average percentage viewed (%)",
      "Total,,,,1200,30.5,12,20000,5.1,0:01:30,40.2",
      'abcdefghijk,"Comet Atlas: 3 Tails in One Night","Dec 17, 2026",120,"1,000",25.0,10,15000,6.2,0:01:40,45.5',
      'zyxwvutsrqp,"Some other video, unmatched","Dec 10, 2026",58,200,5.5,2,5000,2.0,0:00:40,70.1',
    ].join("\n")
  );
  assert.equal(parseCsv('a,"b,""c"""\n1,2\n')[0][1], 'b,"c"');
  const r = learn(csv, learnDir, runs);
  assert.equal(r.ok, true, r.summary);
  const store = read(path.join(learnDir, "videos.json"));
  const vids = Object.values(store.videos);
  assert.equal(vids.length, 2);
  const comet = store.videos["abcdefghijk"];
  assert.equal(comet.matched, true);
  assert.equal(comet.production.template, "news");
  assert.equal(comet.metrics.views, 1000);
  assert.equal(comet.metrics.avd_s, 100);
  assert.equal(comet.metrics.ctr, 6.2);
  assert.equal(comet.date_range, "2026-11-18..2026-12-15");
  assert.equal(store.videos["zyxwvutsrqp"].format, "short");
  const md = fs.readFileSync(path.join(learnDir, "lessons.md"), "utf-8");
  assert.match(md, /Not enough data/);
  assert.match(md, /not a cause|nothing here shows that one change caused/);
  assert.doesNotMatch(md, /\bcaused (more|higher|better)/);
  // no CSV: prints where to export from, rebuilds lessons from history
  const again = learn(undefined, learnDir, runs);
  assert.equal(again.ok, true);
  const none = learn(undefined, tmp("dbrief-empty-"), runs);
  assert.equal(none.ok, false);
  assert.match(none.summary, /ADVANCED MODE/);
});

test("publish sheet: copy blocks survive backticks; Reel caption keeps credits and the hashtag limit", () => {
  assert.equal(copyBlock("a ``` b"), "````text\na ``` b\n````");
  const r = reelCaption({
    title: "Critics 39%, Fans 84% #Shorts",
    language: "en",
    pinned_comment: "Who is right?\nFull story: ...",
    tags: Array.from({ length: 40 }, (_, i) => `tag ${i}`),
    hashtags: ["#Shorts", "#Doomsday"],
    credits: [{ line: '"Poster" by Ana, CC BY 4.0, via Wikimedia Commons' }],
  });
  assert.doesNotMatch(r.caption, /#Shorts/i);
  assert.match(r.caption, /^Critics 39%, Fans 84%\n\nWho is right\?/);
  assert.match(r.caption, /• "Poster" by Ana, CC BY 4\.0\n\(via Wikimedia Commons\)/);
  assert.ok(r.hashtags <= 30);
  assert.match(r.caption, /#doomsday/);
  assert.equal(r.compactCredits, false);
  // 60 credits do not fit 2200 chars: authors only, pointing to the YouTube description
  const many = reelCaption({
    title: "T",
    language: "en",
    credits: Array.from({ length: 60 }, (_, i) => ({ line: `"Photo ${i} of a long descriptive title here" by Author ${i % 5}, CC BY-SA 4.0`, author: `Author ${i % 5}`, licence_label: "CC BY-SA 4.0" })),
  });
  assert.equal(many.compactCredits, true);
  assert.match(many.caption, /Pictures: Author 0, Author 1, Author 2, Author 3, Author 4 \(CC BY-SA\)\. Full credits in the YouTube description\./);
  assert.ok([...many.caption].length <= 2200);
});

test("a publisher description that names a news outlet fails the kit; credits are still completed", () => {
  const run = makeRun({ topicLicence: true });
  packageRun(run);
  const file = path.join(run, "upload/en-long.json");
  const kit = read(file);
  kit.final = { description: "Comet Atlas is back. Box office numbers via Sacnilk and Deadline." };
  fs.writeFileSync(file, JSON.stringify(kit));
  const r = packageRun(run);
  assert.equal(r.ok, false);
  const again = read(file);
  const chk = again.checks.find((c) => c.check === "description sources");
  assert.equal(chk.status, "FAIL");
  assert.match(chk.detail, /Sacnilk/);
  assert.match(chk.detail, /Deadline/);
  assert.match(again.description, /Ana Sky/, "missing picture credits are appended");
  assert.ok(Buffer.byteLength(again.description) <= 5000);
});
