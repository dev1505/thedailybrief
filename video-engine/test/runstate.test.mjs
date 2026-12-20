// node --test test/runstate.test.mjs  (after npx tsc -p .)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "runstate-test-"));
process.env.BRIEF_LOCK_DIR = path.join(tmp, "locks"); // never touch the real ~/.cache lock
const rs = require("../dist/runstate.js");

function mkRun(name) {
  const d = path.join(tmp, name);
  fs.mkdirSync(d, { recursive: true });
  const w = (f, c) => (fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }), fs.writeFileSync(path.join(d, f), c));
  w("topics.json", '{"angles":[]}');
  w("facts.json", '{"facts":[]}');
  w("script.md", "---\ntopic: T\n---\nhello");
  w("brief.json", JSON.stringify({ date: "Thursday, December 17, 2026", images: ["a.jpg"] }));
  w("brief.short.json", JSON.stringify({ date: "Thursday, December 17, 2026", format: "short" }));
  w("brief.hi.json", JSON.stringify({ date: "गुरुवार, 17 दिसंबर 2026" }));
  w("images/a.jpg", "jpg");
  w("en/voice/cache.json", "{}");
  w("en/video.mp4", "not really a video");
  return { d, w };
}

test("atomic save + load round trip, all 14 stages present", () => {
  const { d } = mkRun("roundtrip");
  const s = rs.loadRunState(d);
  assert.equal(Object.keys(s.stages).length >= 14, true);
  rs.saveRunState(d, s);
  assert.ok(fs.existsSync(path.join(d, "run-state.json")));
  assert.equal(fs.readdirSync(d).filter((f) => f.endsWith(".tmp")).length, 0, "no tmp files left behind");
});

test("markStage records hashes; detectChanges sees an edited input", () => {
  const { d, w } = mkRun("changes");
  const r = rs.markStage(d, "hindi", "completed");
  assert.match(r.input_hash, /^[0-9a-f]{40}$/);
  assert.ok(r.output_hashes["brief.hi.json"]);
  assert.deepEqual(rs.detectChanges(d), []);
  w("script.md", "---\ntopic: T\n---\nhello, edited");
  const ch = rs.detectChanges(d);
  assert.equal(ch.length, 1);
  assert.equal(ch[0].stage, "hindi");
  assert.ok(ch[0].invalidates.includes("render_hi"));
});

test("invalidation follows §14.2", () => {
  const { d } = mkRun("invalidate");
  for (const n of rs.STAGES) rs.markStage(d, n, "completed", { hashes: false });
  // thumbnail / description: nothing upstream
  assert.deepEqual(rs.affectedBy("thumbnail"), ["package"]);
  assert.deepEqual(rs.affectedBy("description"), ["package"]);
  // research change: everything downstream, nothing upstream
  const r = rs.invalidateFrom(d, "research");
  for (const n of ["research", "fact_check", "script", "hindi", "images", "voice", "render_en", "render_hi_short", "qa", "package"]) assert.ok(r.includes(n), n);
  assert.ok(!r.includes("discover") && !r.includes("knowledge_gap"));
  const s = rs.loadRunState(d);
  assert.equal(s.stages.discover.status, "completed");
  assert.equal(s.stages.voice.status, "pending");
  assert.equal(s.stages.voice.invalidated_by, "research");
  // script change: no new pictures, no new research
  const sc = rs.affectedBy("script");
  assert.ok(!sc.includes("images") && !sc.includes("research") && sc.includes("voice") && sc.includes("render_en"));
  // pronunciation for Hindi: only Hindi renders
  const pr = rs.affectedBy("pronunciation:hi");
  assert.ok(pr.includes("render_hi") && pr.includes("render_hi_short") && !pr.includes("render_en"));
  // one picture: only the renders whose brief uses it
  const im = rs.affectedBy("image:images/a.jpg", d);
  assert.deepEqual(im, ["render_en", "qa", "package"]);
});

test("render lock: exclusive, released, stale when the pid is dead", async () => {
  assert.deepEqual(rs.tryRenderLock({ run: "x", edition: "en" }), { ok: true });
  assert.equal(rs.renderLockHolder().pid, process.pid);
  assert.equal(rs.releaseRenderLock(), true);
  assert.equal(rs.renderLockHolder(), null);
  // a live other process holds it
  const child = spawn(process.execPath, ["-e", "setTimeout(()=>{}, 20000)"]);
  fs.mkdirSync(rs.lockDir(), { recursive: true });
  fs.writeFileSync(rs.renderLockPath(), JSON.stringify({ pid: child.pid, started: new Date().toISOString() }));
  const busy = rs.tryRenderLock({});
  assert.equal(busy.ok, false);
  assert.equal(busy.holder.pid, child.pid);
  assert.throws(() => rs.acquireRenderLock({}, 0), /another render is running/);
  // it dies: the lock is stale and can be taken
  child.kill("SIGKILL");
  await new Promise((r) => child.on("exit", r));
  assert.equal(rs.renderLockHolder(), null, "stale lock cleared");
  assert.deepEqual(rs.tryRenderLock({}), { ok: true });
  rs.releaseRenderLock();
});

test("pipeline mirror: render running → lock + running; done → completed + unlocked; crash → interrupted", () => {
  const { d } = mkRun("mirror");
  rs.mirrorPipelineStage(d, "voice:en", "running");
  rs.mirrorPipelineStage(d, "voice:en", "done");
  rs.mirrorPipelineStage(d, "render:en", "running");
  assert.equal(rs.renderLockHolder().pid, process.pid);
  assert.equal(rs.loadRunState(d).stages.render_en.status, "running");
  rs.mirrorPipelineStage(d, "render:en", "done", { seconds: 1 });
  assert.equal(rs.renderLockHolder(), null);
  const s = rs.loadRunState(d);
  assert.equal(s.stages.render_en.status, "completed");
  assert.equal(s.stages.voice.status, "completed");
  // a "running" stage of a process that is gone reads as interrupted
  s.stages.render_hi = { ...s.stages.render_en, status: "running", pid: 999999 };
  rs.saveRunState(d, s);
  assert.equal(rs.loadRunState(d).stages.render_hi.status, "interrupted");
});

test("statusFromDisk back-fills an old run; dead 'running' in status.json → interrupted", () => {
  const { d } = mkRun("legacy");
  fs.writeFileSync(path.join(d, "status.json"), JSON.stringify({ topic: "T", pid: 999999, state: "running", stages: { "render:en": { state: "running", at: "2026-12-16T19:10:58.893Z" } }, command: "video-maker --brief x/brief.json" }));
  const s = rs.statusFromDisk(d);
  assert.equal(s.stages.discover.status, "completed");
  assert.equal(s.stages.research.status, "completed");
  assert.equal(s.stages.script.status, "completed");
  assert.equal(s.stages.hindi.status, "completed");
  assert.equal(s.stages.images.status, "completed");
  assert.equal(s.stages.voice.status, "completed");
  assert.equal(s.stages.fact_check.status, "pending");
  assert.equal(s.stages.render_en.status, "interrupted");
  assert.match(s.stages.render_en.note, /earlier render/);
  assert.equal(s.stages.render_en_short.status, "pending");
  assert.equal(s.command, "video-maker --brief x/brief.json");
});

test("manual overrides: recorded, marked on the stage, restored after a rerun overwrites them", () => {
  const { d, w } = mkRun("override");
  const o = rs.recordOverride(d, "images/a.jpg", "picked the poster by hand");
  assert.equal(o.stage, "images");
  assert.equal(rs.loadRunState(d).stages.images.manual_override, true);
  assert.equal(rs.safeWrite(d, "images/a.jpg", "generated"), false, "safeWrite refuses");
  w("images/a.jpg", "overwritten by a rerun");
  assert.deepEqual(rs.restoreOverrides(d), ["images/a.jpg"]);
  assert.equal(fs.readFileSync(path.join(d, "images/a.jpg"), "utf-8"), "jpg");
  assert.equal(rs.stageOfFile("en/thumbnail.jpg"), "package");
  assert.equal(rs.stageOfFile("brief.hi.short.json"), "hindi");
  assert.equal(rs.clearOverride(d, "images/a.jpg"), true);
  assert.equal(rs.safeWrite(d, "images/a.jpg", "generated"), true);
});

test("qa gate: date mismatch between brief and rendered page is a FAIL; missing fact check is REVIEW", () => {
  const { d, w } = mkRun("gate");
  w("en/data.js", 'window.DATA={"date":"Wednesday, December 16, 2026"}');
  w("en/qa.json", "[]");
  const { qaGate } = require("../dist/qagate.js");
  const g = qaGate(d);
  const date = g.checks.find((c) => c.id === "factual:date:en");
  assert.equal(date.verdict, "FAIL");
  assert.equal(g.checks.find((c) => c.id === "factual:fact-check").verdict, "REVIEW");
  assert.equal(g.checks.find((c) => c.id === "technical:video:en-short").verdict, "FAIL"); // brief.short.json but no video
  assert.equal(g.ready, false);
  assert.ok(fs.existsSync(path.join(d, "qa/gate.json")) && fs.existsSync(path.join(d, "qa/gate.md")));
});

test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
