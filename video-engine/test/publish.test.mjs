// node --test test/publish.test.mjs   (after: npx tsc -p .)
// Every platform call is mocked: fetch (YouTube, Instagram) and exec (rclone) are fakes; nothing leaves the PC.
// The render lock and ~/.video-maker are moved to temp folders before anything is loaded.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
const LOCKS = tmp("vm-lock-");
const HOME = tmp("vm-home-");
process.env.BRIEF_LOCK_DIR = LOCKS;
process.env.VIDEO_MAKER_HOME = HOME;

const require = createRequire(import.meta.url);
const { buildPublish, saveEdits, loadPublish, reviewState, DRIVE_EXCLUDE } = require("../dist/publish/build.js");
const { approve, verifyApproval, ApproveError, approvalBlockers } = require("../dist/publish/approve.js");
const { publishRun, publishStatus } = require("../dist/publish/run.js");
const { preflight } = require("../dist/publish/preflight.js");
const { loadReceipt, appendReceipt } = require("../dist/publish/receipt.js");
const { redact, writeSecret, readSecret } = require("../dist/publish/config.js");
const { driveFiles } = require("../dist/publish/drive.js");
const { serveReview, prepareReview } = require("../dist/publish/review.js");
const { renderLockPath } = require("../dist/runstate.js");

const FF = process.env.FFMPEG || "ffmpeg";
const write = (f, data) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, typeof data === "string" || Buffer.isBuffer(data) ? data : JSON.stringify(data, null, 1));
};

/* ---------- fixture: a tiny finished run (made once with ffmpeg, copied per test) ---------- */
let BASE;
before(() => {
  BASE = path.join(tmp("vm-base-"), "comet-atlas-2026-12-19");
  fs.mkdirSync(path.join(BASE, "en"), { recursive: true });
  fs.mkdirSync(path.join(BASE, "en-short"), { recursive: true });
  const ff = (args) => {
    const r = spawnSync(FF, ["-hide_banner", "-loglevel", "error", "-y", ...args]);
    if (r.status !== 0) throw new Error(`ffmpeg failed: ${r.stderr}`);
  };
  const av = (w, h, out) =>
    ff(["-f", "lavfi", "-i", `color=c=navy:s=${w}x${h}:r=30:d=4`, "-f", "lavfi", "-i", "sine=f=440:d=4:sample_rate=48000", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "64k", "-shortest", "-movflags", "+faststart", out]);
  av(320, 180, path.join(BASE, "en", "video.mp4"));
  av(180, 320, path.join(BASE, "en-short", "video.mp4"));
  ff(["-f", "lavfi", "-i", "color=c=orange:s=1280x720", "-frames:v", "1", path.join(BASE, "en", "thumbnail.jpg")]);
  const kit = (k, video, extra) => ({
    kit: k,
    language: "en",
    video,
    duration_s: 4,
    title: k === "en-long" ? "Comet Atlas: what the new photos show" : "Comet Atlas in 4 seconds #shorts",
    description: "Comet Atlas, explained.\n\nPictures: Night sky by Ben Star (CC BY 4.0)",
    tags: ["comet atlas", "astronomy"],
    pinned_comment: "Which tail did you spot first?",
    thumbnails: extra?.thumbnails || {},
    checks: [{ check: "title length", status: "PASS", detail: "ok" }],
    needs_attention: [],
    production: { category: "general", template: "news" },
  });
  write(path.join(BASE, "upload", "en-long.json"), kit("en-long", "en/video.mp4", { thumbnails: { recommended: "en/thumbnail.jpg", concepts: [] } }));
  write(path.join(BASE, "upload", "en-short.json"), kit("en-short", "en-short/video.mp4"));
  write(path.join(BASE, "qa", "gate.json"), { verdict: "PASS", ready: true, counts: { FAIL: 0, WARNING: 0 }, open_reviews: 0, checks: [{ id: "frames", verdict: "PASS", message: "ok" }] });
  // platform setup in the temp ~/.video-maker
  write(path.join(HOME, "publish.config.json"), { approvedBy: "owner", youtube: { channelId: "UCright", processingWaitMin: 1 }, instagram: { userId: "17841" }, drive: { remote: "gdrive", folder: "AiVideos" } });
  writeSecret("youtube-client.json", { installed: { client_id: "cid.apps.googleusercontent.com", client_secret: "csecret" } });
  writeSecret("youtube-token.json", { refresh_token: "1//refresh-SECRET" });
  writeSecret("instagram-token.json", { access_token: "EAAG-SECRET-TOKEN", expires_at: "2027-06-01T00:00:00Z" });
});

let n = 0;
function newRun() {
  const dir = path.join(tmp(`vm-run${n++}-`), path.basename(BASE));
  fs.cpSync(BASE, dir, { recursive: true });
  return dir;
}
/** build publish.json, tick every non-FAIL item, approve */
function reviewAndApprove(dir, now) {
  const b = buildPublish(dir);
  assert.deepEqual(b.problems, []);
  const ticks = Object.fromEntries(b.publish.review.items.filter((i) => i.level !== "FAIL").map((i) => [i.id, true]));
  saveEdits(dir, {}, ticks);
  const pj = loadPublish(dir);
  assert.deepEqual(reviewState(pj).fails.map((f) => f.text), [], "fixture has no FAIL");
  return approve(dir, { typedSlug: path.basename(dir), by: "tester", now });
}

/* ---------- fake platforms ---------- */
function fakes(opts = {}) {
  const calls = [];
  const state = { inserts: 0, chunks: 0, received: 0, published: 0, size: 0, channel: opts.channel || "UCright" };
  const res = (status, body, headers = {}) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
  const deps = {
    abort: { requested: false },
    log: () => {},
    sleep: async () => {},
    now: () => new Date(),
    async fetch(url, init = {}) {
      const m = init.method || "GET";
      calls.push(`${m} ${url.split("?")[0]}`);
      if (opts.onFetch) opts.onFetch(url, init, deps, state);
      if (url.startsWith("https://oauth2.googleapis.com/token")) return res(200, { access_token: "ya29.ACCESS" });
      if (url.includes("/youtube/v3/channels")) return res(200, { items: [{ id: state.channel, snippet: { title: "The Daily Brief" } }] });
      if (url.includes("/upload/youtube/v3/videos?uploadType=resumable")) {
        state.inserts++;
        state.sessions = state.sessions || {};
        state.sessions[state.inserts] = 0;
        return res(200, {}, { location: `https://upload.test/session-${state.inserts}?upload_id=xyz` });
      }
      if (url.startsWith("https://upload.test/session-")) {
        const sid = Number(/session-(\d+)/.exec(url)[1]);
        const got = state.sessions[sid];
        const cr = init.headers["Content-Range"];
        if (/^bytes \*\//.test(cr)) return got ? res(308, "", { range: `bytes=0-${got - 1}` }) : res(308, "");
        state.chunks++;
        const [, a, b, total] = /bytes (\d+)-(\d+)\/(\d+)/.exec(cr).map(Number);
        assert.equal(a, got, "chunk starts where YouTube is");
        state.sessions[sid] = b + 1;
        return b + 1 >= total ? res(200, { id: sid === 1 ? "VID123" : `VID${sid}` }) : res(308, "", { range: `bytes=0-${b}` });
      }
      if (url.includes("/youtube/v3/videos?part=processingDetails")) return res(200, { items: [{ status: { uploadStatus: "processed" }, processingDetails: { processingStatus: "succeeded" } }] });
      if (url.includes("/thumbnails/set")) return res(200, {});
      if (url.includes("/youtube/v3/videos?part=status")) return res(200, {});
      // Instagram
      if (url.includes("/me/accounts")) return res(200, { data: [{ instagram_business_account: { id: "17841", username: "dailybrief" } }] });
      if (url.includes("/content_publishing_limit")) return res(200, { data: [{ quota_usage: 0, config: { quota_total: 100 } }] });
      if (/\/17841\/media$/.test(url.split("?")[0]) && m === "POST") return res(200, { id: "C1" });
      if (url.startsWith("https://rupload.facebook.com/")) return res(200, { success: true });
      if (/\/C1\?/.test(url)) return res(200, { status_code: state.published ? "PUBLISHED" : "FINISHED" });
      if (url.includes("/media_publish")) {
        state.published++;
        return res(200, { id: "M1" });
      }
      if (/\/M1\?/.test(url)) return res(200, { permalink: "https://www.instagram.com/reel/abc/", media_product_type: "REELS" });
      return res(404, { error: { message: `unmocked ${m} ${url}` } });
    },
    async exec(cmd, args) {
      calls.push(`exec ${cmd} ${args[0]}`);
      if (args[0] === "version") return { code: 0, stdout: "rclone v1.68", stderr: "" };
      if (args[0] === "listremotes") return { code: 0, stdout: "gdrive:\n", stderr: "" };
      if (args[0] === "about") return { code: 0, stdout: JSON.stringify({ free: 5e11 }), stderr: "" };
      if (args[0] === "copy") {
        state.copyArgs = args;
        return { code: 0, stdout: "", stderr: "" };
      }
      if (args[0] === "check") return { code: 0, stdout: "", stderr: "0 differences found" };
      if (args[0] === "lsjson") return { code: 0, stdout: JSON.stringify([{ Name: "2026-12-19-comet-atlas", ID: "FOLDER1", IsDir: true }]), stderr: "" };
      return { code: 1, stdout: "", stderr: "unmocked" };
    },
  };
  return { deps, calls, state };
}

/* ---------- tests ---------- */

test("approval: a one-byte change to an approved file refuses to publish", async () => {
  const dir = newRun();
  reviewAndApprove(dir);
  assert.equal(verifyApproval(dir).ok, true);
  fs.appendFileSync(path.join(dir, "en", "thumbnail.jpg"), Buffer.from([0]));
  const v = verifyApproval(dir);
  assert.equal(v.ok, false);
  assert.match(v.problems.join(" "), /thumbnail\.jpg/);
  const { deps, calls } = fakes();
  const r = await publishRun(dir, { deps });
  assert.equal(r.ok, false);
  assert.match(r.summary, /Pre-flight failed: nothing was uploaded/);
  assert.equal(calls.filter((c) => /upload|rupload|exec rclone copy/.test(c)).length, 0, "nothing uploaded");
});

test("approval: an edit to publish.json after approving cancels it", () => {
  const dir = newRun();
  reviewAndApprove(dir);
  saveEdits(dir, { "outputs.en.youtube.title": "A different title" });
  assert.equal(verifyApproval(dir).ok, false);
});

test("approval: expired after 48 hours", async () => {
  const dir = newRun();
  reviewAndApprove(dir, new Date(Date.now() - 49 * 3600e3));
  const v = verifyApproval(dir);
  assert.equal(v.ok, false);
  assert.match(v.problems.join(" "), /expired/i);
  const { deps } = fakes();
  const r = await publishRun(dir, { deps });
  assert.equal(r.ok, false);
});

test("approval: a FAIL keeps approve disabled; the wrong typed name is refused", () => {
  const dir = newRun();
  const kit = JSON.parse(fs.readFileSync(path.join(dir, "upload", "en-long.json"), "utf-8"));
  kit.checks.push({ check: "picture credits", status: "FAIL", detail: "3 pictures have no credit" });
  write(path.join(dir, "upload", "en-long.json"), kit);
  const b = buildPublish(dir);
  const fail = b.publish.review.items.find((i) => i.level === "FAIL");
  assert.ok(fail, "the kit FAIL is an item");
  saveEdits(dir, {}, Object.fromEntries(b.publish.review.items.map((i) => [i.id, true])));
  assert.equal(loadPublish(dir).review.ticks[fail.id], undefined, "a FAIL cannot be ticked");
  assert.ok(approvalBlockers(dir, loadPublish(dir)).some((x) => /FAIL/.test(x)));
  assert.throws(() => approve(dir, { typedSlug: path.basename(dir) }), ApproveError);
  // unticked warning also blocks; a wrong slug is refused
  const dir2 = newRun();
  buildPublish(dir2);
  assert.throws(() => approve(dir2, { typedSlug: path.basename(dir2) }), /not ticked/);
  const dir3 = newRun();
  const b3 = buildPublish(dir3);
  saveEdits(dir3, {}, Object.fromEntries(b3.publish.review.items.map((i) => [i.id, true])));
  assert.throws(() => approve(dir3, { typedSlug: "something-else" }), /typed name/);
  assert.equal(fs.existsSync(path.join(dir3, "publish", "approved.json")), false);
});

test("dry run: pre-flight only, nothing uploaded; a platform that is not set up is reported without any network call", async () => {
  const dir = newRun();
  reviewAndApprove(dir);
  const { deps, calls } = fakes();
  const r = await publishRun(dir, { deps, dryRun: true });
  assert.equal(r.ok, true, r.summary);
  assert.match(r.summary, /dry run: nothing uploaded/);
  assert.equal(calls.filter((c) => /upload|rupload|media_publish|exec rclone copy/.test(c)).length, 0);
  assert.equal(fs.existsSync(path.join(dir, "publish", "receipt.json")), false);
  // not set up: an empty ~/.video-maker
  const home = process.env.VIDEO_MAKER_HOME;
  process.env.VIDEO_MAKER_HOME = tmp("vm-empty-");
  try {
    const f = fakes();
    f.deps.exec = async (cmd, args) => (f.calls.push(`exec ${args[0]}`), { code: 127, stdout: "", stderr: "not found" });
    const pre = await preflight(dir, { deps: f.deps });
    assert.equal(pre.ok, false);
    const tok = pre.checks.filter((c) => c.check === "Tokens");
    assert.deepEqual(tok.map((c) => c.applies).sort(), ["Drive", "Instagram", "YouTube"]);
    assert.ok(tok.every((c) => /not set up|not installed/i.test(c.detail)), JSON.stringify(tok));
    assert.equal(f.calls.filter((c) => !c.startsWith("exec")).length, 0, "no HTTP call at all");
  } finally {
    process.env.VIDEO_MAKER_HOME = home;
  }
});

test("pre-flight: signed in to the wrong YouTube channel fails, nothing uploaded", async () => {
  const dir = newRun();
  reviewAndApprove(dir);
  const { deps, calls } = fakes({ channel: "UCwrong" });
  const r = await publishRun(dir, { deps });
  assert.equal(r.ok, false);
  assert.match(r.summary, /UCwrong/);
  assert.equal(calls.filter((c) => /upload\/youtube|rupload|exec rclone copy/.test(c)).length, 0);
});

test("publish: full run in order, then a rerun uploads nothing", async () => {
  const dir = newRun();
  reviewAndApprove(dir);
  const { deps, calls, state } = fakes();
  const r = await publishRun(dir, { deps });
  assert.equal(r.ok, true, r.summary);
  const rec = loadReceipt(dir);
  const done = [...new Set(rec.entries.filter((e) => e.status === "done").map((e) => e.destination))];
  assert.deepEqual(done, ["drive", "youtube:en", "youtube:en-short", "instagram:en-short"]);
  assert.equal(state.inserts, 2);
  assert.equal(state.published, 1);
  // the Drive copy leaves secrets and scratch out
  for (const p of ["**/secrets/**", "**/*token*.json", "frames/**", "publish/.sessions.json"]) assert.ok(state.copyArgs.includes(p), p);
  // the Short got the long video's link, Instagram the permalink
  assert.match(publishStatus(dir), /youtube\.com\/watch\?v=VID123/);
  assert.match(publishStatus(dir), /instagram\.com\/reel\/abc/);
  assert.match(publishStatus(dir), /Pin the comment/);
  const before = calls.length;
  const again = await publishRun(dir, { deps });
  assert.match(again.summary, /nothing to upload/);
  assert.equal(calls.length, before, "no call at all on the rerun");
  // the render lock was released
  assert.equal(fs.existsSync(renderLockPath()), false);
});

test("publish: killed mid-upload, --resume continues the same upload session (no duplicate video)", async () => {
  const dir = newRun();
  reviewAndApprove(dir);
  // stop right after the YouTube upload session for the long video is opened (like Ctrl-C)
  const f = fakes({
    onFetch: (url, init, deps, st) => {
      if (url.includes("uploadType=resumable") && st.inserts === 0) deps.abort.requested = true;
    },
  });
  const r1 = await publishRun(dir, { only: ["youtube"], deps: f.deps });
  assert.equal(r1.ok, false);
  assert.match(r1.summary, /--resume/);
  assert.equal(f.state.inserts, 1);
  assert.equal(f.state.chunks, 0);
  const last = loadReceipt(dir).entries.at(-1);
  assert.equal(last.destination, "youtube:en");
  assert.equal(last.status, "running");
  f.deps.abort.requested = false;
  const r2 = await publishRun(dir, { only: ["youtube"], resume: true, deps: f.deps });
  assert.equal(r2.ok, true, r2.summary);
  // the long video: one session (resumed), the Short: one session
  assert.equal(f.state.inserts, 2, "no second videos.insert for the long video");
  assert.ok(f.calls.some((c) => c.startsWith("PUT https://upload.test/session-1")), "the first session was resumed");
  const r3 = await publishRun(dir, { only: ["youtube"], resume: true, deps: f.deps });
  assert.match(r3.summary, /nothing to upload/);
});

test("publish: an Instagram container that was already published is not published again on --resume", async () => {
  const dir = newRun();
  reviewAndApprove(dir);
  const f = fakes();
  // a run that died right after media_publish: container C1 uploaded, receipt says "publishing"
  f.state.published = 1;
  appendReceipt(dir, { destination: "instagram:en-short", status: "running", step: "publishing", steps: ["container", "uploaded", "ready"], extra: { containerId: "C1" }, started: new Date().toISOString() });
  f.deps.fetch = ((orig) => async (url, init) => (url.includes("/17841/media?") ? new Response(JSON.stringify({ data: [{ id: "M1", caption: loadPublish(dir).outputs["en-short"].instagram.caption }] }), { status: 200 }) : orig(url, init)))(f.deps.fetch);
  const r = await publishRun(dir, { only: ["instagram"], resume: true, deps: f.deps });
  assert.equal(r.ok, true, r.summary);
  assert.equal(f.state.published, 1, "media_publish not called again");
});

test("publish: refuses while a render holds the lock", async () => {
  const dir = newRun();
  reviewAndApprove(dir);
  fs.mkdirSync(LOCKS, { recursive: true });
  fs.writeFileSync(renderLockPath(), JSON.stringify({ pid: process.ppid, run: "/x/other-run", edition: "en", started: new Date().toISOString() }));
  try {
    const { deps, calls } = fakes();
    const r = await publishRun(dir, { deps });
    assert.equal(r.ok, false);
    assert.match(r.summary, /render holds the lock/);
    assert.equal(calls.length, 0);
  } finally {
    fs.unlinkSync(renderLockPath());
  }
});

test("secrets: never printed, never in the Drive copy, refused when other users can read them", () => {
  assert.doesNotMatch(redact('{"access_token":"EAAG-SECRET-TOKEN","refresh_token":"1//refresh-SECRET"} Bearer ya29.ACCESS'), /SECRET|ya29\.ACCESS/);
  const dir = newRun();
  write(path.join(dir, "secrets", "x.json"), "{}");
  write(path.join(dir, "en", "youtube-token.json"), "{}");
  write(path.join(dir, "frames", "f1.png"), "x");
  const files = driveFiles(dir, DRIVE_EXCLUDE).files;
  assert.ok(files.includes("en/video.mp4"));
  assert.ok(!files.some((f) => /secrets|token|frames\//.test(f)), files.join(","));
  const f = path.join(HOME, "secrets", "loose.json");
  write(f, "{}");
  fs.chmodSync(f, 0o644);
  assert.match(readSecret("loose.json").problem, /chmod 600/);
  assert.equal(fs.statSync(path.join(HOME, "secrets", "youtube-token.json")).mode & 0o777, 0o600);
});

test("review page: 127.0.0.1 only, wrong Host refused, saves edits, only listed media served", async () => {
  const dir = newRun();
  assert.equal(prepareReview(dir).ok, true);
  assert.ok(fs.existsSync(path.join(dir, "publish", "review.html")));
  assert.ok(fs.existsSync(path.join(dir, "publish", "REVIEW.md")));
  assert.doesNotMatch(fs.readFileSync(path.join(dir, "publish", "review.html"), "utf-8"), /https?:\/\/(cdn|fonts|unpkg)/);
  const srv = await serveReview(dir, { port: 0, log: () => {} });
  try {
    const u = srv.url;
    assert.match(u, /^http:\/\/127\.0\.0\.1:/);
    assert.equal((await fetch(u)).status, 200);
    assert.equal((await fetch(u + "media/upload/en-long.json")).status, 404);
    assert.equal((await fetch(u + "media/en/video.mp4", { headers: { range: "bytes=0-9" } })).status, 206);
    const save = await fetch(u + "api/save", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ edits: { "outputs.en.youtube.title": "Edited title" } }) });
    assert.equal(save.status, 200);
    assert.equal(loadPublish(dir).outputs.en.youtube.title, "Edited title");
    const bad = await fetch(u + "api/save", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ edits: { "drive.exclude": [] } }) });
    assert.equal(bad.status, 400, "only editable fields");
    const ap = await fetch(u + "api/approve", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slug: path.basename(dir) }) });
    assert.equal(ap.status, 409, "unticked items keep approve off");
    // a page on another site cannot post
    const port = new URL(u).port;
    const http = await import("node:http");
    const status = await new Promise((resolve) => {
      const req = http.request({ host: "127.0.0.1", port, path: "/api/state", headers: { host: `evil.test:${port}` } }, (res) => resolve(res.statusCode));
      req.end();
    });
    assert.equal(status, 403);
  } finally {
    await srv.close();
  }
});
