// Fix plan step 2: voice gaps. Pause planning (marks, lengths, `~` pickups, [pause N]), the gate, the report reader the
// QA gate / design-check use, caption snapping, and the audio side on synthetic audio (gapcore in plain Python, the
// measuring helper python/gaps.py in its venv: skipped when that venv is not installed).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { markOf, kindOf, plannedMs, lineGap, endMark, gapConfig, isSentenceMark } = require("../dist/gapplan.js");
const { judge, gateGaps, gapStatus, snapTokens, planJoins, timelineSig } = require("../dist/gaps.js");
const { pickupMarks } = require("../dist/script.js");

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "tdb-gaps-"));
const L = gapConfig().lengths_ms;

test("pause lengths come from config/design-gates.json (plan numbers)", () => {
  const g = gapConfig();
  assert.equal(g.min_sentence_ms, 600);
  assert.equal(g.max_plan_diff_ms, 80);
  assert.deepEqual([L.full_stop, L.question, L.exclamation, L.ellipsis, L.scene, L.comma], [720, 850, 750, 900, 1100, 210]);
  assert.ok(L.pickup >= 60 && L.pickup <= 90);
  assert.equal(g.max_redo, 2);
  assert.ok(/^(tiny|base)/.test(g.align.model_en) && /^(tiny|base)/.test(g.align.model_hi));
  assert.equal(g.align.threads, 2);
});

test("marks: sentence ends incl. Hindi danda, ellipsis, dashes as commas, abbreviations", () => {
  assert.equal(markOf("film."), ".");
  assert.equal(markOf("really?"), "?");
  assert.equal(markOf("wow!"), "!");
  assert.equal(markOf("wait..."), "…");
  assert.equal(markOf("wait…"), "…");
  assert.equal(markOf("है।"), "।");
  assert.equal(markOf("film,"), ",");
  assert.equal(markOf("—"), ",");
  assert.equal(markOf("this:"), ":");
  assert.equal(markOf('"done."'), ".");
  assert.equal(markOf("**money.**"), ".");
  assert.equal(markOf("Jr."), null);
  assert.equal(markOf("U.S."), null);
  assert.equal(markOf("No.", "1"), null);
  assert.equal(markOf("no.", "Then"), ".");
  assert.equal(markOf("word"), null);
  assert.ok(isSentenceMark("।") && !isSentenceMark(","));
  assert.equal(kindOf("।"), "sentence");
  assert.equal(kindOf(","), "comma");
  assert.equal(kindOf(";"), "clause");
  assert.equal(plannedMs("।", L), 720);
  assert.equal(plannedMs("?", L), 850);
  assert.equal(plannedMs("…", L), 900);
  assert.equal(plannedMs(",", L), 210);
  assert.equal(endMark("Two films. One weekend ~"), null); // the lone ~ is ignored, "weekend" has no mark
  assert.equal(endMark("It opens Friday!"), "!");
});

test("the pause after a line: [pause N] wins, then a ~ pickup, else its mark (no mark = full stop), never under the scene beat", () => {
  assert.deepEqual(lineGap({ text: "It opens Friday." }, 0, L), { s: 0.72, kind: "sentence", mark: "." });
  assert.deepEqual(lineGap({ text: "Why now?" }, 0, L), { s: 0.85, kind: "sentence", mark: "?" });
  assert.deepEqual(lineGap({ text: "And then..." }, 0, L), { s: 0.9, kind: "sentence", mark: "…" });
  assert.deepEqual(lineGap({ text: "No mark at all" }, 0, L), { s: 0.72, kind: "sentence", mark: null });
  assert.equal(lineGap({ text: "It opens Friday." }, 1.0, L).s, 1.0); // a twist beat is longer
  assert.equal(lineGap({ text: "It opens Friday.", pause: 1.4 }, 0, L).s, 1.4);
  const p = lineGap({ text: "Two films", pickupEnd: true }, 0, L);
  assert.equal(p.kind, "pickup");
  assert.ok(p.s >= 0.06 && p.s <= 0.09);
});

test("script: a lone ~ asks for a quick pickup and is removed from the text", () => {
  assert.deepEqual(pickupMarks("One. ~ Two. Three."), { text: "One. Two. Three.", pickups: [0], start: false, end: false });
  assert.deepEqual(pickupMarks("One. Two. ~ Three."), { text: "One. Two. Three.", pickups: [1], start: false, end: false });
  assert.deepEqual(pickupMarks("~ Right after."), { text: "Right after.", pickups: [], start: true, end: false });
  assert.deepEqual(pickupMarks("Before this ~"), { text: "Before this", pickups: [], start: false, end: true });
  // a stretched ~word~ is not a pickup
  assert.deepEqual(pickupMarks("It is ~huge~ now."), { text: "It is ~huge~ now.", pickups: [], start: false, end: false });
});

test("gate: a sentence gap under 600 ms or more than 80 ms off plan fails; commas are listed, not gated", () => {
  const row = (kind, planned, measured) => ({ key: "x", kind, line: "l", next: null, inner: true, mark: ".", planned_ms: planned, measured_ms: measured, gated: kind === "sentence" || kind === "scene" });
  assert.deepEqual(judge(row("sentence", 720, 730)), { ok: true });
  assert.equal(judge(row("sentence", 720, 800)).ok, true); // exactly 80 off is allowed
  assert.equal(judge(row("sentence", 720, 801)).ok, false);
  assert.match(judge(row("sentence", 720, 639)).why, /off plan/);
  assert.match(judge(row("sentence", 600, 590)).why, /under 600/);
  assert.equal(judge(row("sentence", 720, null)).ok, false);
  assert.equal(judge(row("scene", 900, 700)).ok, false);
  assert.equal(judge(row("comma", 150, 20)).ok, true);
  assert.equal(judge(row("pickup", 75, 20)).ok, true);
  const rows = [row("sentence", 720, 720), row("comma", 150, 0), { ...row("sentence", 720, 250), ok: false }].map((r) => ({ ...r, ...judge(r) }));
  const g = gateGaps(rows);
  assert.equal(g.ok, false);
  assert.equal(g.gated, 2);
  assert.equal(g.fails.length, 1);
  assert.equal(gateGaps([]).ok, false); // nothing measured is not a pass
});

test("gapStatus (QA gate, design-check): missing file fails, measured rows are judged again, a stale timeline fails", () => {
  const ed = tmp();
  assert.equal(gapStatus(ed).verdict, "FAIL");
  fs.mkdirSync(path.join(ed, "voice"));
  const write = (rows, extra = {}) => fs.writeFileSync(path.join(ed, "voice", "gaps.json"), JSON.stringify({ ...extra, gaps: rows }));
  // the step-1 contract shape (no gated field) still works
  write([{ kind: "sentence", line: "a", planned_ms: 720, measured_ms: 740 }, { kind: "comma", line: "b", planned_ms: 150, measured_ms: 10 }]);
  assert.equal(gapStatus(ed).verdict, "PASS");
  // a file that says ok but measures a 250 ms gap is judged on its numbers, never on its own verdict
  write([{ kind: "sentence", line: "a", planned_ms: 400, measured_ms: 250, ok: true, gated: true }], { verdict: "PASS" });
  const s = gapStatus(ed);
  assert.equal(s.verdict, "FAIL");
  assert.match(s.where[0], /250 ms/);
  write([{ kind: "comma", line: "a", planned_ms: 150, measured_ms: 150 }]);
  assert.equal(gapStatus(ed).verdict, "NOT-MEASURABLE");
  const tl = { duration: 3, blocks: { a: { id: "a", start: 0, end: 3, lines: [{ id: "a-0", file: "/nope.wav", clipStart: 0.1, start: 0.16, end: 1, tokens: [] }] } } };
  write([{ kind: "sentence", line: "a", planned_ms: 720, measured_ms: 720 }], { timeline_sig: timelineSig(tl) });
  assert.equal(gapStatus(ed, tl).verdict, "PASS");
  const moved = JSON.parse(JSON.stringify(tl));
  moved.blocks.a.lines[0].clipStart = 0.3;
  assert.equal(gapStatus(ed, moved).verdict, "FAIL");
});

test("captions follow the audio: a word never starts or ends inside a measured pause", () => {
  const toks = [
    { w: "One.", s: 0.0, e: 0.45 },
    { w: "Two", s: 0.5, e: 0.9 },
  ];
  const out = snapTokens(toks, [[0.4, 0.8]]);
  assert.equal(out[0].e, 0.4);
  assert.equal(out[1].s, 0.8);
  // short quiet runs (stops inside words) are left alone
  assert.deepEqual(snapTokens(toks, [[0.42, 0.48]]).map((t) => [t.s, t.e]), [[0, 0.45], [0.5, 0.9]]);
});

test("planning: inner sentence/comma pauses from the caption words, between-line gaps from the timeline, scene changes ≥ 900 ms", () => {
  const tok = (w, s, e) => ({ w, s, e });
  const tl = {
    duration: 10,
    blocks: {
      hook: { id: "hook", start: 0, end: 4, lines: [
        { id: "hook-0", file: "a.wav", clipStart: 0, start: 0.06, end: 2.0, tokens: [tok("One,", 0.06, 0.4), tok("two.", 0.55, 0.9), tok("Three", 1.3, 2.0)], gapAfter: { planned_ms: 400, kind: "sentence", mark: null } },
        { id: "hook-1", file: "b.wav", clipStart: 2.3, start: 2.4, end: 3.0, tokens: [tok("Four!", 2.4, 3.0)] },
      ] },
      sec: { id: "sec", start: 4, end: 10, lines: [{ id: "sec-0", file: "c.wav", clipStart: 3.9, start: 4.0, end: 5.0, tokens: [tok("Five.", 4.0, 5.0)] }] },
    },
  };
  const brief = { hook: [{ id: "hook-0", text: "One, two. Three", pickups: [] }, { id: "hook-1", text: "Four!" }], intro: [], workspace: [], prep: [], board: [], sections: [], takeaways: [], outro: [] };
  const j = planJoins(tl, brief, "en");
  const by = Object.fromEntries(j.map((x) => [x.key, x]));
  assert.equal(by["hook-0#0"].kind, "comma");
  assert.equal(by["hook-0#0"].planned_ms, 210);
  assert.equal(by["hook-0#1"].kind, "sentence");
  assert.equal(by["hook-0#1"].ordinal, 0);
  assert.equal(by["hook-0#1"].planned_ms, 720);
  assert.equal(by["hook-0>hook-1"].planned_ms, 400);
  assert.equal(by["hook-1>sec-0"].kind, "scene");
  assert.equal(by["hook-1>sec-0"].planned_ms, 1100); // the timeline's own 1.0 s scene gap is under the scene minimum
  assert.ok(j.filter((x) => x.gated).every((x) => x.kind === "sentence" || x.kind === "scene"));
  // a ~ pickup after the first sentence is planned short and not gated
  brief.hook[0].pickups = [0];
  const p = planJoins(tl, brief, "en").find((x) => x.key === "hook-0#1");
  assert.equal(p.kind, "pickup");
  assert.equal(p.gated, false);
});

test("gapcore (audio side, plain Python): the longest quiet stretch is the pause; room tone is never digital silence", () => {
  const code = `
import sys, array, math
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, "python"))})
import gapcore as g
sr = g.SR
def tone(sec): return [int(8000*math.sin(2*math.pi*220*i/sr)) for i in range(int(sec*sr))]
def room(sec): return [int(20*math.sin(i*1.7)) for i in range(int(sec*sr))]
x = array.array("h", tone(1.0) + room(0.4) + tone(0.6) + room(0.05) + tone(0.5))
lv = g.levels(x.tobytes()); thr = g.threshold(lv)
q = g.longest_quiet(lv, thr, 0.98, 1.42)
r = g.room_tone(g.room_sample(x.tobytes(), lv, thr), 0.5)
a = array.array("h", r)
# "Jumanji? Hmm… it": a short word between two pauses; edge's hint for the second pause is early (inside the first)
y = array.array("h", tone(0.8) + room(1.2) + tone(0.2) + room(0.22) + tone(0.5))
ly = g.levels(y.tobytes())
p0, p1 = g.assign_quiet(ly, g.threshold(ly), [(0.8, 2.0), (1.95, 2.42)])
# "country, called": the timing of the comma is 0.18 s early, beside the closed "t" of "country"; the pause belongs after the word
z = array.array("h", tone(0.5) + room(0.03) + tone(0.2) + room(0.3) + tone(0.5))
lz = g.levels(z.tobytes())
c = g.assign_quiet(lz, g.threshold(lz), [(0.55, 0.55)])[0]
assert abs(c[0] - 0.73) < 0.02 and abs(c[1] - 1.03) < 0.02, c
print(round(q[0],2), round(q[1],2), len(a), sum(1 for v in a[240:-240] if v == 0) / (len(a) - 480), max(abs(v) for v in a), round(p0[1]-p0[0],2), round(p1[1]-p1[0],2))
`;
  const r = spawnSync("python3", ["-I", "-c", code], { encoding: "utf-8" });
  assert.equal(r.status, 0, r.stderr);
  const [a, b, n, zeros, peak, first, second] = r.stdout.trim().split(/\s+/).map(Number);
  assert.equal(first, 1.2);
  assert.equal(second, 0.22, "the second pause must read its own silence, not the first one's");
  assert.equal(a, 1.0);
  assert.equal(b, 1.4);
  assert.equal(n, 12000);
  assert.ok(zeros < 0.2, `room tone is mostly digital zero (${zeros})`);
  assert.ok(peak > 0 && peak < 200, `room tone level ${peak}`);
});

const VENV = path.join(ROOT, "python", ".venv", "bin", "python");
test("python/gaps.py measures planned pauses in the placed track (synthetic clips)", { skip: !fs.existsSync(VENV) && "python/.venv not installed" }, (t) => {
  const dir = tmp();
  const sr = 24000;
  const wav = (file, parts) => {
    const n = parts.reduce((a, [s]) => a + Math.round(s * sr), 0);
    const buf = Buffer.alloc(44 + n * 2);
    buf.write("RIFF", 0);
    buf.writeUInt32LE(36 + n * 2, 4);
    buf.write("WAVEfmt ", 8);
    buf.writeUInt32LE(16, 16);
    buf.writeUInt16LE(1, 20);
    buf.writeUInt16LE(1, 22);
    buf.writeUInt32LE(sr, 24);
    buf.writeUInt32LE(sr * 2, 28);
    buf.writeUInt16LE(2, 32);
    buf.writeUInt16LE(16, 34);
    buf.write("data", 36);
    buf.writeUInt32LE(n * 2, 40);
    let i = 0;
    for (const [s, loud] of parts) for (let k = 0; k < Math.round(s * sr); k++, i++) buf.writeInt16LE(Math.round((loud ? 8000 : 15) * Math.sin((2 * Math.PI * 220 * i) / sr)), 44 + i * 2);
    fs.writeFileSync(file, buf);
  };
  // clip a: speech 1 s, a 400 ms built pause, speech 0.5 s; clip b placed so the line gap is 250 ms
  wav(path.join(dir, "a.wav"), [[0.06, 0], [1.0, 1], [0.4, 0], [0.5, 1], [0.06, 0]]);
  wav(path.join(dir, "b.wav"), [[0.06, 0], [0.8, 1], [0.06, 0]]);
  const req = {
    mode: "measure",
    lang: "en",
    model: "tiny",
    threads: 1,
    cache: path.join(dir, "cache.json"),
    lines: [{ id: "a", file: path.join(dir, "a.wav"), clipStart: 0 }, { id: "b", file: path.join(dir, "b.wav"), clipStart: 1.96 + 0.25 - 0.06 }],
    joins: [{ key: "a#1", a: 1.06, b: 1.46 }, { key: "a>b", a: 1.96, b: 2.21 }],
  };
  const r = spawnSync(VENV, ["-I", path.join(ROOT, "python", "gaps.py")], { input: JSON.stringify(req), encoding: "utf-8", env: { ...process.env, HF_HUB_OFFLINE: "1", OMP_NUM_THREADS: "1" }, timeout: 300000 });
  if (r.status !== 0 && /snapshot|offline|LocalEntryNotFound|couldn't find|Cannot find/i.test(r.stderr)) return t.skip("whisper tiny not downloaded (offline)");
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  assert.ok(Math.abs(out.joins["a#1"].measured_ms - 400) <= 20, JSON.stringify(out.joins));
  // the line gap is measured speech to speech (clip a's quiet tail + the placement gap + clip b's quiet lead)
  const lg = out.joins["a>b"].measured_ms;
  assert.ok(Math.abs(lg - 250) <= 20, `line gap ${lg}`);
  const judged = judge({ kind: "sentence", gated: true, planned_ms: 400, measured_ms: lg });
  assert.equal(judged.ok, false);
});

test("the alignment helper fails loudly when its venv is missing, never passes silently", () => {
  const r = spawnSync("python3", ["-I", "-c", `import sys; sys.path.insert(0, ${JSON.stringify(path.join(ROOT, "python"))}); sys.argv=['gaps.py']; exec(open(${JSON.stringify(path.join(ROOT, "python", "gaps.py"))}).read())`], { input: "{}", encoding: "utf-8" });
  // system python normally has no faster_whisper: exit 2 with the install hint
  if (r.status === 2) assert.match(r.stderr, /requirements-align|faster.whisper|uv pip/i);
  else assert.notEqual(r.status, 0); // with the packages present, an empty request still fails
});

test("between placed lines the voice track gets a very low room bed, never digital zero; speech is untouched", () => {
  const { roomBed } = require("../dist/audio.js");
  const v = new Float32Array(48000 * 3);
  for (let i = 0; i < 48000; i++) v[i] = 0.5; // a line's speech: 0–1 s
  const tl = { duration: 3, blocks: { a: { id: "a", start: 0, end: 3, lines: [{ id: "a-0", clipStart: 0, start: 0, end: 1, tokens: [] }, { id: "a-1", clipStart: 1.6, start: 1.6, end: 2.0, tokens: [] }] } } };
  roomBed(v, tl);
  assert.equal(v[1000], 0.5);
  const gap = v.subarray(48000 + 100, 48000 * 1.6);
  assert.ok(gap.every((x) => x !== 0), "the pause between the lines is digital silence");
  assert.ok(Math.max(...gap.map(Math.abs)) < 0.0005, "the room bed is too loud");
});
