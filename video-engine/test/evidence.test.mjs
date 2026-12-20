// node --test test/evidence.test.mjs  (after `npx tsc -p .`): the fact validator in src/evidence.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { checkFacts } = require("../dist/evidence.js");

function run(facts, script) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tdb-evidence-"));
  if (facts !== undefined) fs.writeFileSync(path.join(dir, "facts.json"), typeof facts === "string" ? facts : JSON.stringify(facts, null, 2));
  if (script) fs.writeFileSync(path.join(dir, "script.md"), script);
  const res = checkFacts(dir);
  const report = JSON.parse(fs.readFileSync(res.file, "utf-8"));
  const leftovers = fs.readdirSync(dir).filter((f) => f.includes(".tmp-"));
  fs.rmSync(dir, { recursive: true, force: true });
  return { res, report, leftovers };
}

const R = "2026-12-18T09:00:00+05:30";
const fact = (o) => ({
  claim: "placeholder",
  status: "CONTEXT",
  event_date: "2026-12-10",
  publication_date: "2026-12-10",
  retrieved_at: R,
  source_title: "Example source",
  source_url: "https://studio.example.org/news/1",
  source_type: "company_announcement",
  source_tier: 1,
  independent_confirmation: [],
  contradicting_sources: [],
  confidence: "high",
  importance: "medium",
  approved_for_script: true,
  ...o,
});

const goodFacts = {
  angle: "Did Test Film really beat the record?",
  window: "2026-12-11..2026-12-18",
  facts: [
    fact({ fact_id: "F001", claim: "Test Film made $500 million worldwide in its first five days", status: "NEW", event_date: "2026-12-14", publication_date: "2026-12-15", importance: "high",
      independent_confirmation: [{ url: "https://boxoffice.example.com/weekend", title: "Weekend chart", source_tier: 3 }] }),
    fact({ fact_id: "F002", claim: "The studio dated the sequel for 2028", status: "NEW", event_date: "2026-12-16", publication_date: "2026-12-16" }),
    fact({ fact_id: "F003", claim: "North America brought in $200 million", status: "UNDERREPORTED", source_url: "https://boxoffice.example.com/na", source_type: "specialist", source_tier: 3,
      independent_confirmation: ["https://trade.example.net/na-weekend"] }),
    fact({ fact_id: "F004", claim: "Jane Star calls the sequel her favourite script", status: "OPINION", attributed_to: "Jane Star", source_type: "interview", source_tier: 2, source_url: "https://magazine.example.com/interview" }),
    fact({ fact_id: "F005", claim: "The first film was announced in July 2024", status: "CONTEXT", event_date: "2024-07-27", publication_date: "2024-07-27", source_tier: 4, source_type: "news", source_url: "https://news.example.com/2024" }),
  ],
  evidence_graph: [
    { from: "F003", rel: "supports", to: "F001" },
    { from: "F005", rel: "provides_context_for", to: "F002" },
    { from: "F004", rel: "explains", to: "F002" },
  ],
  faces: [{ name: "Jane Star", why: "lead", wikimedia_hint: "Jane Star 2025" }],
};

const goodScript = `---
topic: Test Film
central_question: Did Test Film really beat the record?
central_facts: F001
---

# HOOK
1. Test Film made **$500 million** in its first five days. [1] <!-- F001 -->
2. And the studio just dated the sequel. [2] <!-- F002 -->

# SECTION money | numbers | The money
title: The opening
> $500M | worldwide, 5 days | up <!-- F001 -->
- North America alone brought in **$200 million**. [3] <!-- F003 -->
- 🎯 The accountants need a nap.

# SECTION faces | people | The faces
> Jane Star | lead | 4
- Jane Star says the sequel is her favourite script yet. [4] <!-- F004 -->

# OUTRO
- Would you watch the sequel? Comment below.

# IMAGES
1. Test Film poster | wide
`;

test("good facts and a fully tagged script pass", () => {
  const { res, report, leftovers } = run(goodFacts, goodScript);
  assert.equal(report.overall, "PASS", JSON.stringify(report, null, 1));
  assert.equal(res.ok, true);
  assert.ok(res.file.endsWith("fact-check.json"));
  assert.match(res.summary, /fact-check PASS/);
  assert.equal(report.script.untraced.length, 0);
  assert.deepEqual(report.facts.find((f) => f.id === "F001").used_on_lines.length > 0, true);
  assert.deepEqual(leftovers, []);
});

test("a rumour used as the central claim fails; a missing event date warns", () => {
  const facts = {
    facts: [
      fact({ fact_id: "F010", claim: "A leaked post says the lead is leaving", status: "RUMOUR", central: true, source_url: "https://reddit.example.com/r/films/1", source_type: "social", source_tier: 6, confidence: "low" }),
      fact({ fact_id: "F011", claim: "The trailer passed 100 million views", status: "UNDERREPORTED", event_date: undefined }),
      fact({ fact_id: "F012", claim: "Studio statement", status: "CONTEXT" }),
      fact({ fact_id: "F013", claim: "Another statement", status: "CONTEXT" }),
      fact({ fact_id: "F014", claim: "A third statement", status: "CONTEXT" }),
    ],
    evidence_graph: [{ from: "F011", rel: "supports", to: "F012" }],
  };
  const { res, report } = run(facts);
  assert.equal(report.overall, "FAIL");
  assert.equal(res.ok, false);
  const f10 = report.facts.find((f) => f.id === "F010");
  assert.equal(f10.verdict, "FAIL");
  assert.ok(f10.issues.some((i) => i.check === "central_claim" && i.verdict === "FAIL"), JSON.stringify(f10.issues));
  const f11 = report.facts.find((f) => f.id === "F011");
  assert.equal(f11.verdict, "WARNING");
  assert.ok(f11.issues.some((i) => i.check === "event_date" && i.verdict === "WARNING"));
});

test("a rumour in the hook said as fact, an untagged number and a broken graph link fail", () => {
  const facts = JSON.parse(JSON.stringify(goodFacts));
  facts.facts.push(fact({ fact_id: "F006", claim: "The lead may return", status: "RUMOUR", source_tier: 6, source_type: "social", source_url: "https://social.example.com/p/9" }));
  facts.evidence_graph.push({ from: "F006", rel: "contradicts", to: "F099" });
  const script = goodScript
    .replace("2. And the studio just dated the sequel. [2] <!-- F002 -->", "2. The lead is coming back for the sequel. [2] <!-- F006 -->")
    .replace("- 🎯 The accountants need a nap.", "- Overseas it added another $90 million. [3]");
  const { report } = run(facts, script);
  assert.equal(report.overall, "FAIL");
  const f6 = report.facts.find((f) => f.id === "F006");
  assert.ok(f6.issues.some((i) => i.check === "script" && /as fact/.test(i.detail)));
  assert.ok(f6.issues.some((i) => i.check === "central_claim"));
  assert.ok(report.script.untraced.some((u) => /\$90 million/.test(u.text) && u.verdict === "FAIL"));
  assert.ok(report.general.some((g) => g.check === "evidence_graph" && /F099/.test(g.detail) && g.verdict === "FAIL"));
});

test("disagreeing sources that are silently resolved go to REVIEW", () => {
  const facts = JSON.parse(JSON.stringify(goodFacts));
  facts.facts[2].contradicting_sources = [{ url: "https://other.example.com/na", claim: "$180 million", date: "2026-12-16" }];
  const { res, report } = run(facts, goodScript);
  assert.equal(report.overall, "REVIEW");
  assert.equal(res.ok, false);
  facts.facts[2].status = "CONTRADICTED";
  const again = run(facts);
  assert.notEqual(again.report.overall, "REVIEW");
});

test("an old facts.json (id/fact/url/date/known/confidence) still loads, with warnings", () => {
  const old = {
    angle: "x",
    window: "2026-12-11..2026-12-18",
    facts: [1, 2, 3, 4, 5].map((n) => ({ id: n, fact: `Fact ${n}`, source: "Variety", url: `https://variety.example.com/${n}`, date: "2026-12-1" + n, known: n > 3, confidence: "confirmed", fresh: n <= 3 })),
    faces: [],
  };
  const { res, report } = run(old, "# HOOK\n1. Something with 5 numbers happened today. [1]\n");
  assert.equal(report.overall, "WARNING", JSON.stringify(report.general));
  assert.equal(res.ok, true);
  assert.ok(report.facts.every((f) => f.issues.some((i) => i.check === "status" && /derived/.test(i.detail))));
  assert.ok(report.script.untraced.length === 1 && report.script.untraced[0].verdict === "WARNING");
});

test("missing or broken facts.json fails without throwing", () => {
  assert.equal(run(undefined).report.overall, "FAIL");
  assert.equal(run("{not json").report.overall, "FAIL");
});
