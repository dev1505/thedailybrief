// Fix plan steps 1 and 5: the pure parts of design-check (hero, fingerprint, hard-coded mascot scan), the source-name
// check and the page's source strip. The browser + OpenCV pass is exercised on a real run (docs/FIX_PLAN_PROGRESS.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { sourceNames, findSourceNames, domainLabel, loadGates } = require("../dist/sourcenames.js");
const { scriptSourceHits, checkFacts } = require("../dist/evidence.js");
const { onScreen } = require("../dist/project.js");
const { findHero, fingerprintOf, hardcodedMascot } = require("../dist/designcheck.js");

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "tdb-design-"));

test("every plan threshold is in config/design-gates.json", () => {
  const g = loadGates();
  assert.equal(g.centring_9x16.max_offset_frac, 0.02);
  assert.equal(g.centring_9x16.max_margin_diff_px, 20);
  assert.deepEqual([g.safe_areas_9x16.bottom_margin_top, g.safe_areas_9x16.right_strip_px, g.safe_areas_9x16.right_strip_from_y], [1650, 140, 900]);
  assert.equal(g.contrast.min_ratio, 4.5);
  assert.equal(g.brightness.min_mean, 0.25);
  assert.equal(g.font.min_px_9x16, 42);
  assert.equal(g.font.min_px_16x9, 36);
  assert.deepEqual([g.mascot.fail_min_height, g.mascot.target_height_long, g.mascot.target_height_short], [0.12, 0.15, 0.18]);
  assert.deepEqual([g.mascot.max_static_s_long, g.mascot.max_static_s_short, g.mascot.max_position_share], [8, 5, 0.3]);
  assert.equal(g.hero.first_s, 5);
  assert.equal(g.hero.min_screen_share, 0.4);
  assert.equal(g.fingerprint.compare_last, 5);
  assert.equal(g.fingerprint.min_parts_different, 4);
  assert.deepEqual([g.fingerprint.min_kits_long, g.fingerprint.min_kits_short], [3, 2]);
  assert.equal(g.fingerprint.max_kit_share, 0.35);
});

test("source names: built-in list, facts.json outlets and domains; ordinary phrases and the subject are not names", () => {
  const dir = tmp();
  fs.writeFileSync(
    path.join(dir, "facts.json"),
    JSON.stringify({
      facts: [
        { fact_id: "F001", claim: "x", source_url: "https://www.koimoi.com/box-office/king", source_title: "Koimoi: King day 1", source_tier: 3, source_type: "news" },
        { fact_id: "F002", claim: "y", source_url: "https://www.redchillies.com/king", source_title: "King", source_tier: 1, source_type: "company_announcement" },
        { fact_id: "F003", claim: "z", source_url: "https://www.youtube.com/watch?v=1", source_tier: 6 },
      ],
    }),
  );
  fs.writeFileSync(path.join(dir, "script.md"), "---\ntopic: King\ntitle: King vs Hollywood\n---\n");
  const names = sourceNames(dir);
  const has = (n) => names.some((x) => x.name.toLowerCase() === n.toLowerCase());
  assert.ok(has("Sacnilk") && has("Deadline"), "built-in names");
  assert.ok(has("Koimoi"), "a news link's site");
  assert.ok(!has("redchillies") && !has("Red Chillies"), "a tier-1 primary source is the subject, not an outlet");
  assert.ok(!has("youtube"), "platforms are not outlets");
  assert.deepEqual(findSourceNames("Early numbers, per sacnilk, look big", names), ["Sacnilk"]);
  assert.deepEqual(findSourceNames("The film hit its deadline. Box office estimates are up.", names), [], "ordinary words stay ordinary");
  assert.deepEqual(findSourceNames("Per Deadline and Deadline again", names), ["Deadline"], "each name once");
  assert.equal(domainLabel("https://www.boxofficemojo.com/release/x"), "boxofficemojo");
});

test("the script step finds an outlet named in a line or a visible front-matter field, not in sources:", () => {
  const dir = tmp();
  fs.writeFileSync(
    path.join(dir, "script.md"),
    ["---", "topic: Comet", "title: Comet per Variety", "sources: Deadline, Variety", "---", "# HOOK", "1. Early reports say it is bright. [F001]", "2. According to Sacnilk it made $5. [F001]", ""].join("\n"),
  );
  const hits = scriptSourceHits(dir);
  assert.equal(hits.length, 2, JSON.stringify(hits));
  assert.match(hits[0].where, /title:/);
  assert.deepEqual(hits[1].names, ["Sacnilk"]);
  fs.writeFileSync(path.join(dir, "facts.json"), JSON.stringify({ facts: [{ fact_id: "F001", claim: "x", source_url: "https://a.org", source_tier: 2, event_date: "2026-12-01", publication_date: "2026-12-01", retrieval_date: "2026-12-02", status: "NEW", importance: "low" }] }));
  checkFacts(dir);
  const fc = JSON.parse(fs.readFileSync(path.join(dir, "fact-check.json"), "utf-8"));
  assert.match(JSON.stringify([fc.script, fc.general]), /source_named[^}]*Sacnilk/, "check-facts lists it too");
  assert.equal(fc.ok, false);
});

test("onScreen strips every outlet field, the source lists and the description from the page's brief", () => {
  const b = {
    title: "T",
    description: "Sources: Deadline",
    sources: ["Deadline"],
    refs: [{ source: "Deadline", title: "x", url: "u" }],
    prepFeed: [{ source: "Variety", title: "Headline", ago: "2h" }],
    sections: [{ visual: { lead: { source: "THR", title: "Lead", ago: "1h" }, related: [{ source: "Koimoi", title: "R" }], drivers: [{ source: "X", outlets: 4 }] } }],
  };
  const s = onScreen(b);
  assert.equal(s.description, "");
  assert.deepEqual(s.sources, []);
  assert.deepEqual(s.refs, []);
  assert.equal(s.prepFeed[0].source, "");
  assert.equal(s.prepFeed[0].title, "Headline", "titles stay");
  assert.equal(s.sections[0].visual.lead.source, "");
  assert.equal(s.sections[0].visual.related[0].source, "");
  assert.equal(s.sections[0].visual.drivers[0].outlets, 4, "a count is not a name");
  assert.equal(b.sources[0], "Deadline", "the brief itself is not changed");
});

test("hero: named in script.md with picture numbers, else inferred from the title and matched by manifest subject", () => {
  const dir = tmp();
  const ed = path.join(dir, "en");
  fs.mkdirSync(path.join(dir, "images"), { recursive: true });
  fs.mkdirSync(ed);
  for (const f of ["1.jpg", "2.jpg", "3.jpg"]) fs.writeFileSync(path.join(dir, "images", f), "x");
  const images = { 1: { src: "../images/1.jpg" }, 2: { src: "../images/2.jpg" }, 3: { src: "../images/3.jpg" } };
  fs.writeFileSync(path.join(dir, "script.md"), "---\ntopic: King\ntitle: King vs Hollywood: who wins\nhero: Shah Rukh Khan | 2, 3   # the face\n---\n");
  const h = findHero(dir, ed, images, {});
  assert.equal(h.name, "Shah Rukh Khan");
  assert.match(h.how, /script hero/);
  assert.deepEqual(h.pictures, ["2", "3"]);
  assert.equal(h.files.length, 2);

  fs.writeFileSync(path.join(dir, "script.md"), "---\ntopic: King\ntitle: King vs Hollywood: who wins\n---\n");
  const g = findHero(dir, ed, images, {});
  assert.equal(g.name, "King");
  assert.match(g.how, /inferred/);
});

test("fingerprint has the six parts; the mascot scan lists hard-coded place() calls and skips the solver", () => {
  const dir = tmp();
  const ed = path.join(dir, "en");
  fs.mkdirSync(ed, { recursive: true });
  const page = {
    brief: { theme: { template: "premiere" }, style: { bg: 2, transitions: ["wipe", "cut"] }, hook: [{ text: "**$1.2B** in a week" }], sections: [{ kind: "numbers" }] },
    timeline: { blocks: { hook: { start: 0, end: 5 }, "sec-0": { start: 5, end: 40 } } },
  };
  const fp = fingerprintOf(dir, "en", page);
  assert.deepEqual(Object.keys(fp.parts).sort(), ["background", "fonts", "hook", "kits", "mascot_motion", "transitions"]);
  assert.equal(fp.format, "long");
  assert.match(fp.parts.hook, /number-led/);
  assert.equal(fp.parts.transitions, "cut,wipe");
  assert.equal(fp.kits.length, 2);

  fs.writeFileSync(path.join(ed, "theme.js"), ["host.place(1700, 900, 0.4);", "host.place(K.mascotSpot(t));", "const a = 1;", "pip.place(40, 40)"].join("\n"));
  const hc = hardcodedMascot(ed);
  assert.equal(hc.calls.length, 2, hc.calls.join("\n"));
  assert.match(hc.calls[0], /theme\.js:1 host\.place/);
  assert.match(hc.calls[1], /theme\.js:4 pip\.place/);
});
