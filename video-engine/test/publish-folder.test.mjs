// Finished folders: description.txt → checks → YouTube (bin/youtube), Drive, comments, Instagram.
// Every platform is a fake in this file; nothing leaves the PC.
import { test, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), p));
process.env.BRIEF_LOCK_DIR = tmp("pf-lock-");
const HOME = (process.env.VIDEO_MAKER_HOME = tmp("pf-home-"));
const require = createRequire(import.meta.url);
const { buildPublish, saveEdits, loadPublish, filesToUpload } = require("../dist/publish/build.js");
const { parseDescription } = require("../dist/publish/folder.js");
const { approve } = require("../dist/publish/approve.js");
const { publishRun } = require("../dist/publish/run.js");
const { postComments } = require("../dist/publish/comment.js");
const { loadReceipt, latest } = require("../dist/publish/receipt.js");
const { writeSecret, loadConfig } = require("../dist/publish/config.js");
const { markByHand } = require("../dist/publish/finished.js");
const { youtubeMain } = require("../dist/publish/youtubecli.js");
const { saveInstagramToken } = require("../dist/publish/instagram.js");
const { YouTubeClient } = require("../dist/publish/youtube.js");
const { scoreTitle, chapterProblems } = require("../dist/publish/advice.js");
const { outliers, drops, seconds } = require("../dist/publish/insights.js");

const TEXT = `==================================================
LONG VIDEO
==================================================

TITLE (pick one, best first)
1. Midnight Comes 38 Times
2. 38 Midnights in One Night

DESCRIPTION
Midnight comes 38 times.

#NewYear #Midnight

CHAPTERS
0:00 Start
0:10 Samoa
0:25 End

TAGS
new year, midnight

PINNED COMMENT
Where were you?

==================================================
SHORT 1
==================================================

TITLE (pick one, best first)
1. 12 Grapes

DESCRIPTION
Eat 12 grapes. Watch the full video on our channel
[link to the full video]

#Shorts #A #B #C #D #E #F

PINNED COMMENT
How many?

==================================================
SHORT 2
==================================================

TITLE
1. 16 Midnights

DESCRIPTION
From space.

==================================================
Clips, pictures and sounds
==================================================
Bell: Haruo, CC BY-SA 4.0
Sky: Mixkit, Mixkit free licence
`;

let BASE;
const ff = (...a) => assert.equal(spawnSync("ffmpeg", ["-v", "error", "-y", ...a]).status, 0);
before(() => {
  BASE = path.join(tmp("pf-base-"), "midnight film");
  fs.mkdirSync(path.join(BASE, "thumbnails"), { recursive: true });
  const av = (s, out) => ff("-f", "lavfi", "-i", `color=c=navy:s=${s}:r=30:d=4`, "-f", "lavfi", "-i", "sine=d=4:sample_rate=48000", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", "-movflags", "+faststart", path.join(BASE, out));
  av("320x180", "en-long.mp4");
  av("180x320", "en-short-1.mp4");
  av("180x320", "en-short-2.mp4");
  for (const [s, f] of [["1280x720", "long-A"], ["1280x720", "long-B"], ["720x1280", "short-1"], ["720x1280", "short-2"]]) ff("-f", "lavfi", "-i", `color=c=orange:s=${s}`, "-frames:v", "1", path.join(BASE, "thumbnails", `${f}.jpg`));
  fs.writeFileSync(path.join(BASE, "description.txt"), TEXT);
});
beforeEach(() => {
  fs.writeFileSync(path.join(HOME, "publish.config.json"), JSON.stringify({ youtube: { channelId: "UCright", publicAllowed: true }, instagram: { userId: "17841" }, channel: { instagramHandle: "@brief" } }));
  writeSecret("youtube-client.json", { installed: { client_id: "cid", client_secret: "cs" } });
  writeSecret("youtube-token.json", { refresh_token: "r1" });
  writeSecret("drive-token.json", { refresh_token: "r2" });
  writeSecret("instagram-token.json", { access_token: "PAGE", expires_at: null, kind: "page" });
});
const newRun = () => {
  const dir = path.join(tmp("pf-run-"), "midnight film");
  fs.cpSync(BASE, dir, { recursive: true });
  return dir;
};

function world(opts = {}) {
  const w = { videos: {}, comments: [], drive: { root: { id: "root" } }, sessions: {}, thumbs: [], reels: [], containers: {}, shared: new Set(), calls: [], n: 0 };
  const res = (s, b, h = {}) => new Response([204, 304].includes(s) ? null : typeof b === "string" ? b : JSON.stringify(b ?? {}), { status: s, headers: h });
  const deps = {
    abort: { requested: false }, log: (l) => w.calls.push(`log ${l}`), sleep: async () => {}, now: () => new Date(),
    exec: async () => ({ code: 127, stdout: "", stderr: "" }),
    async fetch(url, init = {}) {
      const m = init.method || "GET", u = new URL(url), p = u.pathname, q = u.searchParams;
      w.calls.push(`${m} ${u.host}${p}`);
      const forced = opts.hook?.(m, u, init, w, deps);
      if (forced) return forced === "drop" ? Promise.reject(new TypeError("fetch failed")) : res(...forced);
      const body = typeof init.body === "string" && init.body[0] === "{" ? JSON.parse(init.body) : null;
      if (u.host === "oauth2.googleapis.com") return res(200, { access_token: "A" });
      if (p.startsWith("/session/")) {
        const s = w.sessions[p.slice(9)];
        const cr = init.headers["Content-Range"];
        if (cr.startsWith("bytes */")) return res(308, "", s.got.length ? { range: `bytes=0-${s.got.length - 1}` } : {});
        assert.equal(Number(/bytes (\d+)-/.exec(cr)[1]), s.got.length, "no byte is skipped or sent twice");
        s.got = Buffer.concat([s.got, init.body]);
        if (s.got.length < Number(cr.split("/")[1])) return res(308, "", { range: `bytes=0-${s.got.length - 1}` });
        return res(200, s.done(s.got));
      }
      const session = (done) => { const id = String(++w.n); w.sessions[id] = { got: Buffer.alloc(0), done }; return res(200, {}, { location: `https://up.test/session/${id}` }); };
      if (p === "/upload/youtube/v3/videos") return session(() => { const id = `vid${String(++w.n).padStart(8, "0")}`; w.videos[id] = { ...body, status: { ...body.status } }; return { id }; });
      if (p === "/upload/youtube/v3/thumbnails/set") return opts.noShortThumb && /Grapes|16/.test(w.videos[q.get("videoId")].snippet.title) ? res(403, "not allowed for Shorts") : (w.thumbs.push(q.get("videoId")), res(200, {}));
      if (p === "/youtube/v3/channels") return res(200, { items: [{ id: "UCright", snippet: { title: "Brief" } }] });
      if (p === "/youtube/v3/playlistItems") return res(200, { items: (opts.recent || []).map((t, i) => ({ snippet: { title: t, resourceId: { videoId: `old0000000${i}` } } })) });
      if (p === "/youtube/v3/videos" && m === "GET") { const v = w.videos[q.get("id")]; return res(200, { items: [{ status: { ...v.status, uploadStatus: "processed" }, processingDetails: { processingStatus: "succeeded" } }] }); }
      if (p === "/youtube/v3/videos" && m === "PUT") { if (!opts.locked) w.videos[body.id].status = body.status; return res(200, {}); }
      if (p === "/youtube/v3/commentThreads" && m === "GET") return res(200, { items: w.comments.filter((c) => c.video === q.get("videoId")).map((c) => ({ id: c.id, snippet: { topLevelComment: { snippet: { textDisplay: c.text } } } })) });
      if (p === "/youtube/v3/commentThreads") { const c = { id: `c${++w.n}`, video: body.snippet.videoId, text: body.snippet.topLevelComment.snippet.textOriginal }; w.comments.push(c); return res(200, { id: c.id }); }
      const fileBody = (f) => (b) => ((f.md5Checksum = crypto.createHash("md5").update(b).digest("hex")), { id: f.id });
      if (p === "/drive/v3/about") return res(200, { storageQuota: { limit: "99999999999", usage: "0" } });
      if (p === "/drive/v3/files" && m === "GET") { const [, name, parent] = /name = '(.*)' and '(.*)' in parents/.exec(q.get("q")); return res(200, { files: Object.values(w.drive).filter((f) => f.name === name && f.parents[0] === parent) }); }
      if (p === "/drive/v3/files") { const f = { id: `d${++w.n}`, ...body }; w.drive[f.id] = f; return res(200, { id: f.id }); }
      if (p === "/upload/drive/v3/files") { const f = { id: `d${++w.n}`, ...body }; return session((b) => ((w.drive[f.id] = f), fileBody(f)(b))); }
      if (p.startsWith("/upload/drive/v3/files/")) return session(fileBody(w.drive[p.split("/").pop()]));
      if (/\/permissions$/.test(p)) return w.shared.add(p.split("/")[4]), res(200, { id: "anyone" });
      if (/\/permissions\//.test(p)) return w.shared.delete(p.split("/")[4]), res(204);
      if (p.startsWith("/drive/v3/files/")) return res(200, w.drive[p.split("/").pop()]);
      if (u.host === "lh3.googleusercontent.com") return w.shared.has(p.split("/").pop()) ? res(200, "jpg", { "content-type": "image/jpeg" }) : res(403, "");
      if (u.host === "rupload.facebook.com") return res(200, { success: true });
      if (u.host === "graph.facebook.com") {
        const f = new URLSearchParams(m === "POST" ? init.body : u.search), last = p.split("/").pop();
        if (last === "17841") return res(200, { id: "17841", username: "brief" });
        if (last === "content_publishing_limit") return res(200, { data: [{ quota_usage: 0, config: { quota_total: 100 } }] });
        if (last === "media" && m === "POST") { const id = `k${++w.n}`; w.containers[id] = { ...Object.fromEntries(f), bad: opts.badCover && f.has("cover_url") }; return res(200, { id }); }
        if (last === "media_publish") { const c = w.containers[f.get("creation_id")]; c.published = true; w.reels.push(c); return res(200, { id: `m${w.reels.length}` }); }
        if (w.containers[last]) return res(200, { status_code: w.containers[last].bad ? "ERROR" : w.containers[last].published ? "PUBLISHED" : "FINISHED" });
        if (/^m\d/.test(last)) return res(200, { permalink: `https://www.instagram.com/reel/${last}/`, media_product_type: "REELS" });
      }
      throw new Error(`unexpected call ${m} ${url}`);
    },
  };
  return { w, deps };
}
const go = (dir, deps, only) => (buildPublish(dir), approve(dir, { typedSlug: path.basename(dir) }), publishRun(dir, { deps, only, noLock: true }));
const state = (dir, d) => latest(loadReceipt(dir), d);

test("description.txt: blocks and flat lists are both read", () => {
  const t = parseDescription(TEXT);
  assert.deepEqual(t.long.titles, ["Midnight Comes 38 Times", "38 Midnights in One Night"], "a title that starts with a number keeps it");
  assert.deepEqual(t.long.hashtags, ["#NewYear", "#Midnight"]);
  assert.equal(t.shorts[1].pinned, "How many?");
  assert.match(t.credits, /Haruo/);
  const f = parseDescription("TITLE (long video)\nMain\n\nOTHER TITLE IDEAS\nTwo\n\nTITLE (Short 2)\nShort two\n\nDESCRIPTION\nBody\nGOOD TO KNOW\nMore\n\nPINNED COMMENT\nHi\n\nCREDITS\nX: CC0");
  assert.deepEqual([f.long.titles, f.shorts[2].titles, f.long.pinned, f.credits], [["Main", "Two"], ["Short two"], "Hi", "X: CC0"]);
  assert.match(f.long.description, /GOOD TO KNOW/);
});

test("description.txt: posting times, Facebook and Threads are for the owner and never reach an upload", () => {
  const b = (n, t) => `${"=".repeat(50)}\n${n}\n${"=".repeat(50)}\n${t}\n`;
  const t = parseDescription(b("WHEN TO POST", "YouTube long: 18:30 IST") + b("LONG VIDEO", "TITLE\nThe long one\nDESCRIPTION\nLong words") + b("INSTAGRAM REEL", "CAPTION\nReel words") +
    b("FACEBOOK (long video)", "TITLE\nFb title\nDESCRIPTION\nFb words\nCREDITS\nFb credit") + b("THREADS (Short 1)", "Thread words\nTAGS (Long)\nx") + b("CREDITS", "Clip by A, CC BY 4.0"));
  assert.deepEqual(t.long.titles, ["The long one"]);
  assert.equal(t.long.description, "Long words");
  assert.deepEqual(t.long.tags, []);
  assert.equal(t.reels[1].description, "Reel words");
  assert.deepEqual(t.shorts, {});
  assert.equal(t.credits, "Clip by A, CC BY 4.0");
});

test("a finished folder becomes complete texts for every platform, inside the limits", () => {
  const dir = newRun();
  const { publish: p } = buildPublish(dir);
  const l = p.outputs["en-long"].youtube, s = p.outputs["en-short-1"];
  assert.match(l.description, /^Midnight comes 38 times\.[\s\S]*like[\s\S]*Share[\s\S]*Subscribe and follow[\s\S]*CHAPTERS\n0:00 Start[\s\S]*Haruo[\s\S]*#NewYear #Midnight$/);
  assert.match(s.youtube.description, /\{\{en-long\.youtube\.url\}\}/);
  assert.doesNotMatch(s.youtube.description, /\[link|Mixkit/);
  assert.equal(s.youtube.thumbnail, "thumbnails/short-1.jpg");
  assert.equal((s.instagram.caption.match(/#\w/g) || []).length, 5);
  assert.doesNotMatch(s.instagram.caption, /#Shorts|\{\{|Watch the full/);
  assert.match(s.instagram.caption, /@brief/);
  assert.deepEqual(p.drive.files.map((f) => f.remote).sort(), ["description.txt", "en-long.mp4", "en-short-1.mp4", "en-short-2.mp4", "image-rights.txt", "thumbnails/long-A.jpg", "thumbnails/long-B.jpg", "thumbnails/short-1.jpg", "thumbnails/short-2.jpg"]);
  assert.deepEqual(p.review.items.filter((i) => i.level === "FAIL"), []);
  // an edit stays when description.txt changes; everything else follows the file
  saveEdits(dir, { "outputs.en-long.youtube.title": "Mine" });
  fs.writeFileSync(path.join(dir, "description.txt"), TEXT.replace("12 Grapes", "13 Grapes"));
  const again = buildPublish(dir).publish;
  assert.deepEqual([again.outputs["en-long"].youtube.title, again.outputs["en-short-1"].youtube.title], ["Mine", "13 Grapes"]);
});

test("everything goes out once: Drive folder, long before Shorts, links, thumbnails, comments, Reels with covers", async () => {
  const dir = newRun();
  const { w, deps } = world();
  const r = await go(dir, deps);
  assert.ok(r.ok, r.summary);
  const v = Object.entries(w.videos);
  assert.equal(v.length, 3);
  assert.equal(v[0][1].snippet.title, "Midnight Comes 38 Times");
  assert.ok(v[1][1].snippet.description.includes(`https://www.youtube.com/watch?v=${v[0][0]}`));
  assert.ok(v.every(([, x]) => x.status.privacyStatus === "public"));
  assert.equal(w.thumbs.length, 3);
  assert.deepEqual(w.comments.map((c) => c.text).sort(), ["How many?", "Where were you?"]);
  assert.equal(w.reels.length, 2);
  assert.ok(w.reels.every((x) => x.cover_url && !x.thumb_offset));
  assert.equal(w.shared.size, 0, "covers are private again");
  const names = Object.values(w.drive).map((f) => f.name);
  assert.ok(names.includes("midnight film") && names.includes("image-rights.txt"));
  assert.equal(names.filter((n) => n === "thumbnails").length, 1);
  assert.ok(!fs.existsSync(path.join(dir, "run-state.json")) && !fs.existsSync(path.join(dir, "run-log.md")));
  await go(dir, deps);
  assert.deepEqual([Object.keys(w.videos).length, w.reels.length, w.comments.length], [3, 2, 2], "a second run sends nothing");
});

test("only the chosen platform is touched", async () => {
  const dir = newRun();
  const { w, deps } = world();
  assert.ok((await go(dir, deps, ["youtube"])).ok);
  assert.deepEqual([Object.keys(w.videos).length, w.reels.length, Object.keys(w.drive).length], [3, 0, 1]);
  const d2 = newRun(), b = world();
  buildPublish(d2);
  saveEdits(d2, { "drive.enabled": false, "outputs.en-short-1.youtube.enabled": false, "outputs.en-short-2.youtube.enabled": false, "outputs.en-long.youtube.enabled": false, "outputs.en-short-2.instagram.enabled": false });
  assert.ok((await go(d2, b.deps)).ok);
  assert.deepEqual([Object.keys(b.w.videos).length, b.w.reels.length], [0, 1]);
});

test("nothing leaves without approval, or after a file changed", async () => {
  const dir = newRun();
  const { w, deps } = world();
  buildPublish(dir);
  assert.equal((await publishRun(dir, { deps, noLock: true })).ok, false);
  approve(dir, { typedSlug: "midnight film" });
  fs.appendFileSync(path.join(dir, "en-short-1.mp4"), "x");
  const r = await publishRun(dir, { deps, noLock: true });
  assert.match(r.summary, /changed since the approval/);
  assert.ok(!w.calls.some((c) => /upload|media/.test(c)));
});

test("the network drops in the middle: the same upload goes on, no second video", async () => {
  const dir = newRun();
  let cut = 0;
  const { w, deps } = world({ hook: (m, u, i) => (u.pathname.startsWith("/session/") && i.body && cut++ < 2 ? "drop" : null) });
  assert.ok((await go(dir, deps)).ok);
  assert.equal(Object.keys(w.videos).length, 3);
});

test("stopped, then run again: continues, and the finished parts are not repeated", async () => {
  const dir = newRun();
  const { w, deps } = world({ hook: (m, u, i, w, d) => (u.pathname.endsWith("/thumbnails/set") && !w.stopped ? ((w.stopped = true), (d.abort.requested = true), null) : null) });
  assert.equal((await go(dir, deps, ["youtube"])).ok, false);
  deps.abort.requested = false;
  assert.ok((await go(dir, deps, ["youtube"])).ok);
  assert.equal(Object.keys(w.videos).length, 3);
});

test("the full video fails: Shorts that link to it wait, Instagram still goes", async () => {
  const dir = newRun();
  const { w, deps } = world({ hook: (m, u, i) => (u.pathname === "/upload/youtube/v3/videos" && /38 Times/.test(i.body) ? [400, "bad"] : null) });
  assert.equal((await go(dir, deps)).ok, false);
  assert.deepEqual([state(dir, "youtube:en-long").status, state(dir, "youtube:en-short-1").status, state(dir, "instagram:en-short-1").status], ["failed", "skipped", "done"]);
  assert.equal(Object.keys(w.videos).length, 0);
});

test("Google keeps the video private (project not audited): said plainly, never called done", async () => {
  const dir = newRun();
  const { w, deps } = world({ locked: true });
  const r = await go(dir, deps, ["youtube"]);
  assert.equal(r.ok, false);
  assert.match(state(dir, "youtube:en-long").error, /keeps it private.*audit/);
  assert.equal(Object.keys(w.videos).length, 1, "the Shorts are not wasted on it");
  assert.equal(w.comments.length, 0);
});

test("a Short's thumbnail that is refused does not stop the Short", async () => {
  const dir = newRun();
  const { deps } = world({ noShortThumb: true });
  assert.ok((await go(dir, deps, ["youtube"])).ok);
  assert.match(state(dir, "youtube:en-short-1").extra.note, /thumbnail/);
});

test("Instagram cannot use the cover: the Reel goes out once, with a frame", async () => {
  const dir = newRun();
  const { w, deps } = world({ badCover: true });
  const r = await go(dir, deps, ["instagram:en-short-1"]);
  assert.ok(r.ok, r.summary);
  assert.equal(w.reels.length, 1);
  assert.equal(w.reels[0].thumb_offset, "1000");
  assert.equal(w.shared.size, 0);
});

test("a video that is already on the channel is refused; marking it by hand lets the Shorts link to it", async () => {
  const dir = newRun();
  const { w, deps } = world({ recent: ["38 midnights in one night!"] });
  assert.match((await go(dir, deps, ["youtube"])).summary, /already there/);
  assert.equal(Object.keys(w.videos).length, 0);
  assert.throws(() => markByHand(dir, "youtube:en-long", "https://example.com"));
  markByHand(dir, "youtube:en-long", "https://youtu.be/abcdefghijk?si=1");
  assert.ok((await go(dir, deps, ["youtube"])).ok);
  assert.equal(Object.keys(w.videos).length, 2);
  assert.ok(Object.values(w.videos)[0].snippet.description.includes("watch?v=abcdefghijk"));
});

test("a scheduled video gets its comment later, once", async () => {
  const dir = newRun();
  const { w, deps } = world();
  buildPublish(dir);
  saveEdits(dir, { "outputs.en-long.youtube.privacy": "private", "outputs.en-long.youtube.publishAt": new Date(Date.now() + 864e5).toISOString() });
  assert.ok((await go(dir, deps, ["youtube:en-long"])).ok);
  const [id, v] = Object.entries(w.videos)[0];
  assert.ok(v.status.publishAt);
  assert.equal(state(dir, "comment:en-long").status, "skipped");
  v.status.privacyStatus = "public";
  const c = new YouTubeClient(loadConfig().config, deps);
  await postComments(dir, loadPublish(dir), c, deps);
  await postComments(dir, loadPublish(dir), c, deps);
  assert.deepEqual(w.comments.map((x) => x.video), [id]);
});

test("every file that is sent is part of the approval", () => {
  const { publish } = buildPublish(newRun());
  for (const f of publish.drive.files) assert.ok(filesToUpload(publish).includes(f.local), f.local);
});

test("Instagram login keeps the Page token, which does not expire, and stores the account", async () => {
  writeSecret("instagram-app.json", { app_id: "1", app_secret: "s" });
  const deps = { now: () => new Date(), fetch: async (u) => new Response(JSON.stringify(u.includes("oauth/access_token") ? { access_token: "LONG", expires_in: 5184000 } : { data: [{ name: "P", access_token: "PAGE2", instagram_business_account: { id: "99", username: "brief" } }] })) };
  const msg = await saveInstagramToken({}, deps, "short");
  assert.ok(!/PAGE2|LONG/.test(msg));
  const t = JSON.parse(fs.readFileSync(path.join(HOME, "secrets", "instagram-token.json")));
  assert.deepEqual([t.access_token, t.kind, t.expires_at, loadConfig().config.instagram.userId], ["PAGE2", "page", null, "99"]);
});

test("advice and research arithmetic", () => {
  assert.ok(scoreTitle("12 Grapes, 12 Bells").score > scoreTitle("This is the most AMAZING INCREDIBLE INSANE thing you will ever see in your life").score);
  assert.deepEqual(chapterProblems("0:00 a\n0:10 b\n0:30 c"), []);
  assert.equal(chapterProblems("0:05 a\n0:08 b").length, 3);
  assert.equal(seconds("PT1H2M3S"), 3723);
  const v = (views, i) => ({ id: `${i}`, channelId: "x", views, seconds: 40, published: "2026-01-01T00:00:00Z", title: "t" });
  assert.equal(outliers([10, 10, 10, 80].map(v), new Date())[0].times, 8);
  assert.equal(outliers([10, 80].map(v), new Date()).length, 0, "two videos are no norm");
  assert.equal(drops([[0, 1], [0.2, 0.9], [0.4, 0.5], [0.6, 0.48]], 100)[0].at, 40);
});

test("a paste-by-hand description.txt: copy lines, SETTINGS and other titles stay out, each Short keeps its own credits", () => {
  const B = "=".repeat(60);
  const t = parseDescription(`1. YouTube long  today\n\n${B}\nYOUTUBE LONG   file: x-long.mp4\n${B}\n\nTITLE\nMain\n\nOTHER TITLES\n2. Second\n\nDESCRIPTION\n----\nText.\n\nCREDITS\n• A clip, CC BY 3.0\n\n#One\n----\n\nSETTINGS\nNot made for kids.\n\n${B}\nTHREADS   file: x-short-1.mp4\n${B}\nPOST\nby hand\n\n${B}\nYOUTUBE SHORT 1   file: x-short-1.mp4\n${B}\n\nTITLE\nShort one\n\nDESCRIPTION\n----\nMoment.\n\nCredits:\n• B clip, CC BY 4.0\n\n#Two\n----\n`);
  assert.deepEqual(t.long.titles, ["Main", "Second"]);
  assert.equal(t.long.description, "Text.");
  assert.deepEqual(t.long.hashtags, ["#One"]);
  assert.equal(t.credits, "• A clip, CC BY 3.0");
  assert.deepEqual(t.shorts[1].titles, ["Short one"]);
  assert.match(t.shorts[1].description, /^Moment\.\n\nCredits:\n• B clip/);
  assert.equal(Object.keys(t.shorts).length, 1);
});

test("posting times: read exactly, or refused; never guessed", () => {
  const { parseWhen, sayWhen } = require("../dist/publish/when.js");
  for (const [t, iso] of [
    ["30 Dec 2026, 4:30 AM IST", "2026-12-29T23:00:00.000Z"], ["Wed 30 Dec 2026 4:30 AM IST (6:00 PM ET Tuesday)", "2026-12-29T23:00:00.000Z"], ["2026-12-30 04:30", "2026-12-29T23:00:00.000Z"],
    ["December 29, 2026 6 PM ET", "2026-12-29T23:00:00.000Z"], ["1 Jul 2027 6:00 PM ET", "2027-07-01T22:00:00.000Z"], ["2026-12-30T04:30:00+05:30", "2026-12-29T23:00:00.000Z"], ["2026-12-29T23:00:00Z", "2026-12-29T23:00:00.000Z"],
    ["30 Dec 2026 12:15 AM IST", "2026-12-29T18:45:00.000Z"], ["2026-12-29 18:00 UTC-5", "2026-12-29T23:00:00.000Z"],
  ]) assert.deepEqual(parseWhen(t), { iso, problem: null }, t);
  for (const t of ["", "NOW", "now, as soon as it is approved"]) assert.deepEqual(parseWhen(t), { iso: null, problem: null });
  for (const t of ["tomorrow 4:30 AM", "30 Dec, 4:30 AM IST", "30 Dec 2026", "31 Feb 2027 4:30 AM", "Thursday 30 Dec 2026 4:30 AM", "30 Dec 2026 16:30 PM", "30 Dec 2026 4:30 AM CEST"]) assert.ok(parseWhen(t).problem, t);
  assert.match(sayWhen("2026-12-29T23:00:00.000Z"), /^Wed 30 Dec 2026, 4:30 am IST$/i);
});

const DAY = 864e5;
const block = (n, t) => `${"=".repeat(50)}\n${n}\n${"=".repeat(50)}\n${t}\n\n`;
const planned = (long, short, reel) => block("YOUTUBE LONG   file: long.mp4", `PUBLISH AT: ${long}\n\nTITLE\nThe long one\n\nDESCRIPTION\nLong words\n\nPINNED COMMENT\nHi\n\nSETTINGS\nCategory: Education. Not made for kids.`) + block("YOUTUBE SHORT 1   file: short-1.mp4", `PUBLISH AT\n${short}\n\nTITLE\nThe short one\n\nDESCRIPTION\nShort words`) + block("INSTAGRAM REEL 1", `PUBLISH AT: ${reel}\n\nCAPTION\nReel words`) + block("YOUTUBE SHORT 2", "TITLE\nSecond short\n\nDESCRIPTION\nMore words");
/** a publishing folder as bin/studio deliver makes it */
const publishing = (text) => {
  const run = newRun(), root = tmp("pf-del-");
  fs.mkdirSync(path.join(run, "video"));
  for (const [a, b] of [["en-long.mp4", "en-long.mp4"], ["en-short-1.mp4", "en-short.mp4"], ["en-short-2.mp4", "en-short-2.mp4"]]) fs.renameSync(path.join(run, a), path.join(run, "video", b));
  fs.renameSync(path.join(run, "thumbnails", "long-A.jpg"), path.join(run, "thumbnails", "long.jpg"));
  fs.writeFileSync(path.join(run, "thumbnails", "en-short-cover.jpg"), "plain");
  fs.writeFileSync(path.join(run, "description.txt"), text);
  fs.writeFileSync(path.join(run, "image-rights.txt"), "Clip by A, CC BY 4.0\n");
  return { run, root, ...require("../dist/publish/deliver.js").deliver(run, "king", root) };
};

test("the publishing folder: long, shorts, rights, thumbnails, description and nothing else; newer words are never lost", () => {
  const { deliver } = require("../dist/publish/deliver.js");
  const { finishedFolders } = require("../dist/publish/finished.js");
  const { run, root, dir } = publishing(planned("NOW", "NOW", "NOW"));
  assert.deepEqual(fs.readdirSync(dir).sort(), ["description.txt", "image-rights.txt", "long.mp4", "short-1.mp4", "short-2.mp4", "thumbnails"]);
  assert.deepEqual(fs.readdirSync(path.join(dir, "thumbnails")).sort(), ["long.jpg", "short-1.jpg", "short-2.jpg"]);
  assert.deepEqual(finishedFolders(path.dirname(run)).map((f) => f.name), [], "the working folder makes way for it");
  fs.writeFileSync(path.join(dir, "description.txt"), "owner's words");
  fs.utimesSync(path.join(dir, "description.txt"), new Date(), new Date(Date.now() + 5000));
  assert.match(deliver(run, "king", root).notes[0], /kept/);
  assert.equal(fs.readFileSync(path.join(run, "description.txt"), "utf-8"), "owner's words");
  fs.rmSync(path.join(run, "thumbnails", "short-2.jpg"));
  assert.throws(() => deliver(run, "king", root), /short-2\.jpg/);
});

test("times in description.txt: long and Short are scheduled with their own texts; a Reel planned for later waits", async () => {
  const at = (ms) => new Date(Date.now() + ms).toISOString();
  const { dir } = publishing(planned(at(DAY), at(2 * DAY), at(2 * DAY)));
  const { w, deps } = world();
  const p = buildPublish(dir).publish;
  assert.deepEqual([p.outputs.long.youtube.categoryId, p.outputs["short-1"].youtube.privacy, p.outputs["short-1"].instagram.enabled], ["27", "private", false]);
  assert.ok(p.review.items.some((i) => /Reel is planned/.test(i.text)));
  const r = await go(dir, deps, ["youtube:long", "youtube:short-1"]);
  assert.ok(r.ok, r.summary);
  const [[id, long], [, short]] = Object.entries(w.videos);
  assert.deepEqual([long.snippet.title, long.status.privacyStatus, short.snippet.title, short.status.privacyStatus], ["The long one", "private", "The short one", "private"]);
  assert.ok(Date.parse(long.status.publishAt) < Date.parse(short.status.publishAt));
  assert.ok(short.snippet.description.includes(`watch?v=${id}`));
  assert.deepEqual([w.comments.length, w.reels.length], [0, 0]);
});

test("a time that is over or unreadable stops everything; an uploaded video's old time stops nothing", () => {
  const past = new Date(Date.now() - 3600e3).toISOString(), later = new Date(Date.now() + DAY).toISOString();
  for (const t of [past, "tomorrow evening"]) {
    const { dir } = publishing(planned(t, later, "NOW"));
    buildPublish(dir);
    assert.throws(() => approve(dir, { typedSlug: "king" }), /schedule/);
    markByHand(dir, "youtube:long", "https://youtu.be/abcdefghijk");
    buildPublish(dir);
    approve(dir, { typedSlug: "king" });
  }
});

test("scheduling needs the proof that Google lets the project publish", async () => {
  const later = new Date(Date.now() + DAY).toISOString();
  const { dir } = publishing(planned(later, later, "NOW"));
  const { w, deps } = world();
  fs.writeFileSync(path.join(HOME, "publish.config.json"), JSON.stringify({ youtube: { channelId: "UCright" } }));
  const r = await go(dir, deps, ["youtube:long"]);
  assert.match(r.summary, /bin\/publish test/);
  assert.equal(Object.keys(w.videos).length, 0);
});

test("bin/drive PATH: the whole folder with subfolders, no secrets, once, only after a yes", async () => {
  const { driveMain, planFolder } = require("../dist/publish/drivecli.js");
  const dir = path.join(tmp("pf-any-"), "king");
  fs.mkdirSync(path.join(dir, "thumbnails", "old"), { recursive: true });
  fs.mkdirSync(path.join(dir, "publish"));
  for (const f of ["long.mp4", "thumbnails/long.jpg", "thumbnails/old/a.jpg", "publish/receipt.json", ".env", "my-token.json"]) fs.writeFileSync(path.join(dir, f), f);
  fs.symlinkSync("/etc", path.join(dir, "link"));
  assert.deepEqual(planFolder(dir + "/").files.map((f) => f.rel).sort(), ["long.mp4", "thumbnails/long.jpg", "thumbnails/old/a.jpg"]);
  assert.throws(() => planFolder(os.homedir()), /too much/);
  assert.throws(() => planFolder("/"), /too much/);
  assert.throws(() => planFolder(path.join(dir, "nope")), /no folder/);
  const { w, deps } = world();
  const before = fs.readdirSync(dir).sort();
  assert.equal(await driveMain([dir], { deps, ask: async () => "" }), 1);
  assert.equal(Object.keys(w.drive).length, 1, "no answer, nothing sent");
  assert.equal(await driveMain([dir], { deps, ask: async () => "y" }), 0);
  assert.deepEqual(Object.values(w.drive).map((f) => f.name).filter(Boolean).sort(), ["AiVideos", "a.jpg", "king", "long.jpg", "long.mp4", "old", "thumbnails"]);
  fs.writeFileSync(path.join(dir, "long.mp4"), "changed");
  const n = w.calls.length;
  assert.equal(await driveMain([dir, "--yes"], { deps }), 0);
  assert.equal(w.calls.slice(n).filter((c) => /^PUT .*session/.test(c)).length, 1, "only the changed file goes again");
  assert.deepEqual(fs.readdirSync(dir).sort(), before, "nothing is left in the folder");
});

/* ---------------- bin/youtube ---------------- */

const FENCED = (o = {}) => block(o.long || "YOUTUBE LONG   file: long.mp4   thumbnail: thumbnails/long.jpg", `${o.at || ""}
TITLE
The long one

DESCRIPTION
----
Exactly   this.

TAGS are only a word here
CHAPTERS
0:00 A
CREDITS
Clip by A, CC BY 4.0

#One #Two
----

TAGS
a, b

PINNED COMMENT
Hi

SETTINGS
${o.settings || "Category: Education"}`) + block(o.short || "YOUTUBE SHORT 1   file: short-1.mp4   cover: thumbnails/short-1.jpg   (a note)", `${o.shortAt || ""}
TITLE: The short one

DESCRIPTION
----
A moment.
Full video: [link to the full video]
----

PINNED COMMENT
Here: [link to the full video]`);
const yt = async (dir, w, ...args) => {
  const said = [];
  const code = await youtubeMain([dir, ...args], { deps: w.deps, noLock: true, person: true, out: (l) => said.push(l) });
  return { code, said: said.join("\n"), videos: Object.values(w.w.videos) };
};
const film = (text) => {
  const { dir } = publishing(planned("NOW", "NOW", "NOW"));
  fs.writeFileSync(path.join(dir, "description.txt"), text);
  return dir;
};

test("bin/youtube: no time = public now; every word, file and setting comes from description.txt; twice changes nothing", async () => {
  const dir = film(FENCED()), x = world();
  let r = await yt(dir, x, "--check");
  assert.deepEqual([r.code, r.videos.length, fs.existsSync(path.join(dir, "publish"))], [0, 0, false], r.said);
  assert.match(r.said, /public right away[\s\S]*short-2\.mp4 has no block/);
  r = await yt(dir, x);
  assert.equal(r.code, 0, r.said);
  assert.equal(r.videos.length, 2, "short-2.mp4 has no block and stays here");
  const [id] = Object.keys(x.w.videos), [l, s] = r.videos;
  assert.equal(l.snippet.description, "Exactly   this.\n\nTAGS are only a word here\nCHAPTERS\n0:00 A\nCREDITS\nClip by A, CC BY 4.0\n\n#One #Two");
  assert.deepEqual([l.snippet.title, l.snippet.tags, l.snippet.categoryId, l.status.privacyStatus, l.status.publishAt], ["The long one", ["a", "b"], "27", "public", undefined]);
  assert.deepEqual([s.snippet.title, s.snippet.description, s.status.privacyStatus], ["The short one", `A moment.\nFull video: https://www.youtube.com/watch?v=${id}`, "public"]);
  assert.deepEqual(x.w.comments.map((c) => c.text), ["Hi", `Here: https://www.youtube.com/watch?v=${id}`]);
  assert.deepEqual([x.w.thumbs.length, x.w.reels.length, Object.keys(x.w.drive).length], [2, 0, 1], "YouTube only");
  r = await yt(dir, x);
  assert.deepEqual([r.code, r.videos.length, x.w.comments.length], [0, 2, 2]);
});

test("bin/youtube: with a time it is scheduled, and the next run posts the comments once they are public", async () => {
  const at = (n) => new Date(Date.now() + n * DAY).toISOString();
  const dir = film(FENCED({ at: `PUBLISH AT: ${at(1)}`, shortAt: `Publish at: ${at(2)}` })), x = world();
  let r = await yt(path.join(dir, "description.txt"), x);
  assert.equal(r.code, 0, r.said);
  assert.deepEqual(r.videos.map((v) => v.status.privacyStatus), ["private", "private"]);
  assert.ok(Math.abs(Date.parse(r.videos[0].status.publishAt) - Date.now() - DAY) < 120e3);
  assert.ok(Math.abs(Date.parse(r.videos[1].status.publishAt) - Date.now() - 2 * DAY) < 120e3);
  assert.equal(x.w.comments.length, 0);
  for (const v of r.videos) v.status.privacyStatus = "public";
  r = await yt(dir, x);
  assert.deepEqual([r.code, r.videos.length, x.w.comments.length], [0, 2, 2], r.said);
});

test("bin/youtube: anything wrong or unclear in the file stops everything before the first upload", async () => {
  const cases = [
    [FENCED({ at: "PUBLISH AT: tomorrow 5 PM" }), /no full date/],
    [FENCED({ at: "Schedule: next week" }), /no full date/],
    [FENCED({ at: `PUBLISH AT: ${new Date(Date.now() - 3600e3).toISOString()}` }), /is over/],
    [FENCED({ long: "YOUTUBE LONG   file: film.mp4" }), /film\.mp4: missing/],
    [FENCED({ long: "YOUTUBE LONG   file: ../long.mp4" }), /outside this folder/],
    [FENCED({ long: "YOUTUBE LONG   file: long.mp4   thumbnail: thumbnails/nope.jpg" }), /nope\.jpg is missing/],
    [FENCED({ short: "YOUTUBE SHORT 1   file: long.mp4" }), /named in two blocks/],
    [FENCED({ settings: "Category: Fun" }), /not one of YouTube's/],
    [FENCED({ settings: "Visibility: hidden" }), /Public, Unlisted or Private/],
    [FENCED({ settings: "Made for kids: maybe" }), /Yes or No/],
    [FENCED({ settings: "Visibility: Unlisted", at: `PUBLISH AT: ${new Date(Date.now() + DAY).toISOString()}` }), /becomes public at its time/],
    [FENCED().replace("\nHi\n", "\n[PASTE YOUR COMMENT]\n"), /still says/],
    [FENCED().replace("#One #Two\n----", "#One #Two"), /----/],
    [FENCED().replace("\n#One", "----\n#One"), /after the "----" line/],
    [FENCED() + block("YOUTUBE SHORT 1   file: short-2.mp4", "TITLE\nAnother\n\nDESCRIPTION\n----\nx\n----"), /two TITLE parts/],
    ["just a note", /no video found/],
  ];
  for (const [text, why] of cases) {
    const x = world(), r = await yt(film(text), x);
    assert.equal(r.code, 1, String(why));
    assert.match(r.said, why);
    assert.equal(r.videos.length, 0, String(why));
  }
  const x = world(), dir = film(FENCED());
  await assert.rejects(yt(dir, x, "--chekc"), /don't know --chekc/);
  assert.equal(await youtubeMain([dir], { deps: x.deps, noLock: true, person: false, out: () => {} }), 1, "a script needs --yes");
  fs.writeFileSync(path.join(HOME, "publish.config.json"), JSON.stringify({ youtube: { channelId: "UCright" } }));
  assert.match((await yt(dir, x)).said, /bin\/publish test/);
  assert.equal(Object.keys(x.w.videos).length, 0);
});

test("bin/youtube --only: other videos' problems don't matter; a Short never goes out with its link missing", async () => {
  const dir = film(FENCED({ long: "YOUTUBE LONG   file: long.mp4", short: "3. YOUTUBE SHORT   file: gone.mp4" })), x = world();
  assert.equal((await yt(dir, x)).code, 1);
  await assert.rejects(yt(dir, x, "--only", "short-7"), /long, short-1/);
  fs.writeFileSync(path.join(dir, "description.txt"), FENCED({ short: "3. YOUTUBE SHORT   file: my first short.mp4", settings: "Visibility: unlisted" }));
  fs.renameSync(path.join(dir, "short-1.mp4"), path.join(dir, "my first short.mp4"));
  assert.match((await yt(dir, x, "--only", "short-1")).said, /not uploaded yet/);
  let r = await yt(dir, x, "--only=long");
  assert.deepEqual([r.code, r.videos.length, r.videos[0].status.privacyStatus], [0, 1, "unlisted"], r.said);
  r = await yt(dir, x, "--only", "short 1");
  assert.deepEqual([r.code, r.videos.length], [0, 2], r.said);
  assert.match(r.videos[1].snippet.description, /watch\?v=/);
});

test("bin/youtube: words corrected after a broken upload are the ones that go out; old page edits count for nothing", async () => {
  const dir = film(FENCED()), x = world({ hook: (m, u, i, w) => (m === "PUT" && u.pathname.startsWith("/session/") && !w.back ? "drop" : null) });
  buildPublish(dir);
  saveEdits(dir, { "outputs.long.youtube.title": "Edited on the old page" });
  assert.equal((await yt(dir, x, "--only", "long")).code, 1);
  x.w.back = true;
  fs.writeFileSync(path.join(dir, "description.txt"), FENCED().replace("The long one", "The better one"));
  const r = await yt(dir, x, "--only", "long");
  assert.deepEqual([r.code, r.videos.map((v) => v.snippet.title)], [0, ["The better one"]], r.said);
});

test("docs/description-template.txt is a file the command accepts", async () => {
  const dir = film(fs.readFileSync(new URL("../../docs/description-template.txt", import.meta.url), "utf-8")), x = world();
  const r = await yt(dir, x);
  assert.deepEqual([r.code, r.videos.length], [0, 2], r.said);
  assert.match(r.videos[0].snippet.description, /^Everything between[\s\S]*#TheDailyBrief$/);
});
