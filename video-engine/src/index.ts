#!/usr/bin/env node
import * as fs from "fs";
import * as os from "os";
import { spawnSync } from "child_process";
import { run, validateBrief } from "./pipeline.js";
import { TEMPLATES } from "./brief.js";
import { CHROME, FFMPEG, FFPROBE, PYTHON } from "./util.js";
import { DEFAULT_EN } from "./voice.js";

const HOME = process.env.HOME || "";
process.env.PATH = [HOME + "/bin", HOME + "/.local/bin", process.env.PATH].filter(Boolean).join(":");

const argv = process.argv.slice(2);
const cmd = argv[0] && !argv[0].startsWith("--") ? argv.shift()! : "make";
const o: Record<string, string> = {};
const pos: string[] = []; // every positional argument, in order (o._ keeps the last one, as before)
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith("--")) {
    o._ = argv[i];
    pos.push(argv[i]);
    continue;
  }
  const k = argv[i].slice(2);
  o[k] = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : "true";
}
if (o.json === "true") process.env.BRIEF_LOG = "json";
// --mode auto|assisted|manual (spec §12), recorded in RUN/run-state.json; assisted is the default
if (o.mode && !["auto", "assisted", "manual"].includes(o.mode)) {
  console.error(`Unknown --mode "${o.mode}". Use auto, assisted or manual.`);
  process.exit(2);
}
if (o.mode) process.env.BRIEF_MODE = o.mode;

const USAGE = `Usage:
  video-maker --topic "NVIDIA"                           research → brief → video (English)
  video-maker --topic "NVIDIA" --brief-only              stop after research + pictures; edit, then render with --brief
  video-maker --script <folder>/script.md                master script → long video + Short (re-run resumes; docs/master-script.md)
  video-maker --brief <run>/brief.json                   render one edition (brief.hi.json for Hindi)
  video-maker validate <run>/brief.json                  check a brief (JSON result, exit 1 if invalid)
  video-maker doctor                                     check tools and free data sources (JSON)
  video-maker stills <run>/<edition> 12.5 40 61           save frames at those seconds to <edition>/stills/at-<t>.png
  video-maker status <run>                                where a run stopped, what it needs, how to continue (+ run-state.json stages)
  video-maker resume <run> [--dry-run]                    run the recorded command again (finished stages are skipped); only prints it while another render holds the lock
  video-maker score-angles <run>                          novelty score of the candidate angles → angles.json
  video-maker check-facts <run>                           fact check (facts.json + script.md) → fact-check.json (exit 1 unless it passes)
  video-maker audio-check <run>                           audio QA of the voice tracks → voice/qa.json
  video-maker audio-preview <run> --lang en|hi            listen before the full render
  video-maker voice-gaps <run> [--edition en,en-short] [--measure-only]   the voice step alone: speak, build and measure
                                                          every pause → <ed>/voice/gaps.json, gaps.md, gap-check.m4a (no render)
  video-maker design-check <run> [--edition en|en-short|hi|hi-short]   measured layout/mascot/hero/source/gap/fingerprint checks
                                                          on fresh stills (no video render) → <ed>/design-check.json + qa/design-check.md
  video-maker check-layout <run|edition dir> [--edition en,en-short]   news plan §5.4 layout + §6.3 typography check at the
                                                          first/middle/last frame of every scene (no render) → PASS/FAIL per scene in index.md ## QA
  video-maker check-script <run>                          news plan §2.4/§2.5 story checks on script.md: KNOWN ≤ 20 %, first NEW
                                                          fact by 0:08 / 0:03 (Short), chapters count up, Short ≤ 59 s (check-facts runs it too)
  video-maker tidy <run> [--yes]                          news plan §13: list (or with --yes move) the engine's old working files
                                                          out of the run folder into ~/.cache/dailybrief/<run>/ (owner files stay)
  video-maker check-shots <run|edition dir> [--edition …]  news plan §7 shot list alone (pacing, A→B→A, hero/poster time,
                                                          thumbnail pictures in the video); check-layout runs it too
  video-maker pick-images <run> [--offline]               news plan §7.2/§8: owner pictures, pageviews hero, scoring (no AI),
                                                          contact sheet → index.md ## Images
  video-maker thumbs <run> [--edition en] [--out DIR]     news plan §11: 3 thumbnail concepts (A lineup, B hero huge + "?",
                                                          C versus) + the Short's 9:16 cover, with their checks, no render;
                                                          --out writes a scratch try to DIR/<edition>/
  video-maker qa <run> [--accept <check id> "<reason>"]   release gate (runs design-check first where it is missing or stale) → qa/gate.json + qa/gate.md (PASS/WARNING/FAIL/REVIEW)
  video-maker override <run> <file> "<reason>" [--clear]  keep a hand-chosen file (reruns put it back if they change it)
  video-maker invalidate <run> <stage|thumbnail|description|image:<file>|pronunciation:<lang>|script:<lang>>
  video-maker editorial-desk [~/Videos]                   best candidate angles across recent runs (produce / research / reject)
  video-maker package <run>                               upload kit + upload/PUBLISH.md (uploads nothing)
  video-maker review-publish <run> [--port 8765] [--no-serve]   review page on 127.0.0.1 → publish/publish.json, publish/REVIEW.md
  video-maker approve <run> [--by name]                   summary, then type the run name: approval for 48 h (any change cancels it)
  video-maker publish <run> [--dry-run] [--only drive,youtube,instagram|youtube:en-short] [--resume] [--offline]
                                                          pre-flight, then Drive → YouTube → Instagram (only after approve)
  video-maker publish-status <run>                        links / failures from publish/receipt.json (Markdown)
  video-maker publish-auth youtube|instagram              one-time sign-in (docs/publishing-setup.md)
  video-maker learn [export.csv]                          learn from YouTube Studio exports
  video-maker kids …                                      The Daily Brief Kids channel (video-maker kids help)

Options:
  --lang en|hi|both            default both (English + Hindi editions)
  --template ${TEMPLATES.join("|")}   default: picked from the topic
  --category movie|stock|company|person|general   default: detected (Wikidata + market data)
  --format long|short|reel|all  long (or "video") = 16:9 video (default); short = YouTube Short, reel = Instagram/Facebook Reel (9:16)
  --variant <any>               re-roll the look and section order (same template, different video)
  --length 30|45|60|90          target seconds for short/reel (default 45, never over 90)
  --symbol NVDA | RELIANCE.NS | none
  --out <folder>               default ~/Videos/<topic>-<date>
  --preview-only               skip frame rendering (open <lang>/index.html to review)
  --no-images  --refresh-images  --allow-web-images (licence unknown, flagged for review)
  --no-sfx  --no-music (built-in score off)  --music file.mp3  --workers 5  --fps 30  --json (JSON log lines)
  --mode auto|assisted|manual   recorded in run-state.json; manual runs one stage (with --script/--topic: brief + pictures only, like --brief-only)
  --voice-en turbo (default; local, falls back to ava) | ava | jean | andrew | ryan | christopher | af_heart   --voice-hi hi-IN-MadhurNeural`;

async function doctor() {
  const checks: Record<string, { ok: boolean; detail: string }> = {};
  const bin = (name: string, b: string, args: string[]) => {
    const r = spawnSync(b, args, { encoding: "utf-8" });
    checks[name] = { ok: r.status === 0, detail: (r.stdout || r.stderr || String(r.error || "")).split("\n")[0].slice(0, 100) };
  };
  bin("ffmpeg", FFMPEG, ["-version"]);
  bin("ffprobe", FFPROBE, ["-version"]);
  bin("chrome", CHROME, ["--version"]);
  bin("python", PYTHON, ["-c", "import edge_tts, ddgs, PIL, pydantic, trafilatura; print('python packages ok')"]);
  const net = async (name: string, url: string) => {
    try {
      const ua = url.includes("openverse") ? "video-maker/1.0 (open-licence picture fetcher)" : "Mozilla/5.0";
      const r = await fetch(url, { signal: AbortSignal.timeout(10000), headers: { "User-Agent": ua } });
      checks[name] = { ok: r.ok, detail: `HTTP ${r.status}` };
    } catch (e) {
      checks[name] = { ok: false, detail: String(e).slice(0, 100) };
    }
  };
  await Promise.all([
    net("news:google-rss", "https://news.google.com/rss/search?q=markets&hl=en-US&gl=US&ceid=US:en"),
    net("news:bing-rss", "https://www.bing.com/news/search?q=markets&format=rss"),
    net("images:openverse", "https://api.openverse.org/v1/images/?q=city&page_size=1"),
    net("market:chart", "https://query1.finance.yahoo.com/v8/finance/chart/%5EGSPC?range=5d&interval=1d"),
    net("translate", "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=hi&dt=t&q=hello"),
  ]);
  const ok = ["ffmpeg", "ffprobe", "chrome", "python"].every((k) => checks[k].ok);
  console.log(JSON.stringify({ ok, checks }, null, 2));
  process.exit(ok ? 0 : 1);
}

(async () => {
  if (cmd === "doctor") return doctor();
  if (cmd === "status") {
    const path = await import("path");
    const dir = workIn(path.resolve(o._ || "."));
    const f = path.join(dir, "status.json");
    if (!fs.existsSync(f)) {
      if (!fs.existsSync(dir) || !rs().editionsOnDisk(dir).length) {
        console.log(`no status.json in ${dir}`);
        process.exit(1);
      }
      printRunState(dir);
      return;
    }
    const s = JSON.parse(fs.readFileSync(f, "utf-8"));
    const alive = s.pid && s.state === "running" && fs.existsSync(`/proc/${s.pid}`);
    console.log(`${s.topic}  →  ${alive ? "RUNNING (pid " + s.pid + ")" : s.state === "running" ? "STOPPED (crash/restart) during " + s.stage : s.state.toUpperCase()}`);
    for (const [k, v] of Object.entries<any>(s.stages || {})) console.log(`  ${String(v.state).padEnd(8)} ${k}${v.reason ? "  (" + v.reason + ")" : ""}${v.error ? "  ERROR: " + String(v.error).slice(0, 160) : ""}`);
    for (const [k, v] of Object.entries<any>(s.outputs || {})) if (v.video) console.log(`  video    ${k}: ${path.join(dir, v.video)}`);
    const needs = fs.existsSync(path.join(dir, "needs.json")) ? JSON.parse(fs.readFileSync(path.join(dir, "needs.json"), "utf-8")) : [];
    for (const n of needs) console.log(`  NEED     ${n.severity === "required" ? "[required] " : ""}${n.message}  → ${n.file}`);
    if (!alive && s.state !== "done") console.log(`\nContinue with (finished stages are skipped):\n  ${s.command || "video-maker --script " + path.join(dir, "script.md")}`);
    printRunState(dir);
    return;
  }
  const sub = await subcommand();
  if (sub) return;
  if (cmd === "stills") {
    // quick look at any moment of a built edition (index.html), without re-running the pipeline
    const { inspect } = await import("./capture.js");
    const path = await import("path");
    const pos = process.argv.slice(3).filter((a) => !a.startsWith("--"));
    const dir = pos[0];
    const times = pos.slice(1).map(Number).filter((n) => Number.isFinite(n));
    if (!dir || !fs.existsSync(path.join(dir, "index.html")) || !times.length) {
      console.log("usage: video-maker stills <run>/en-short 3 12.5 40");
      process.exit(1);
    }
    const vertical = /-(short|reel)$/.test(path.basename(path.resolve(dir)));
    const files = times.map((t) => ({ t, file: path.join(dir, "stills", `at-${t}.png`) }));
    fs.mkdirSync(path.join(dir, "stills"), { recursive: true });
    await inspect(path.join(dir, "index.html"), files, [], vertical ? { w: 1080, h: 1920 } : { w: 1920, h: 1080 });
    files.forEach((f) => console.log(f.file));
    return;
  }
  if (cmd === "validate") {
    if (!o._ || !fs.existsSync(o._)) {
      console.log(JSON.stringify({ ok: false, errors: [{ path: "", msg: "give a brief.json path" }], warnings: [] }));
      process.exit(1);
    }
    const v = validateBrief(o._);
    console.log(JSON.stringify(v, null, 2));
    process.exit(v.ok ? 0 : 1);
  }
  if (o.help || (!o.topic && !o.brief && !o.script)) {
    console.log(USAGE);
    process.exit(o.help ? 0 : 1);
  }
  // English and Hindi by default (Hindi uses the voice director + Hinglish pass); --lang en for English only
  const lang = (o.lang || "both").toLowerCase();
  // "video" is what people naturally type for the 16:9 long video; anything else unknown is a mistake, not a silent default
  const formats = (o.format || (o.script ? "long,short" : "long")).toLowerCase().replace("all", "long,short,reel").replace(/\bvideo\b/g, "long").split(",").map((x: string) => x.trim()).filter(Boolean);
  const badFormat = formats.find((f: string) => !["long", "short", "reel"].includes(f));
  if (badFormat) {
    console.error(`Unknown --format "${badFormat}". Use long (the 16:9 video), short, reel or all, comma separated.`);
    process.exit(2);
  }
  // MANUAL mode runs one stage: a --script/--topic run stops after the brief + pictures; --brief renders just that brief
  if (o.mode === "manual" && !o.brief && o["brief-only"] !== "true") {
    console.log("MANUAL mode: building the brief + pictures only. Render one edition with: video-maker --brief <run>/brief.json --mode manual");
    o["brief-only"] = "true";
  }
  const HINDI_PAUSED = false;
  await run({
    topic: o.topic,
    symbol: o.symbol,
    category: o.category,
    research: o.research,
    variant: o.variant,
    formats,
    length: o.length ? Number(o.length) : undefined,
    brief: o.brief,
    script: o.script,
    channel: "The Daily Brief",
    host: o.host || "Pip",
    langs: (lang === "both" ? ["en", "hi"] : lang.split(",")).filter((l) => {
      if (l === "hi" && HINDI_PAUSED) {
        console.error("Hindi edition is paused (add --hindi to run it anyway).");
        return false;
      }
      return true;
    }),
    template: o.template,
    voices: { en: o["voice-en"] || DEFAULT_EN, hi: o["voice-hi"] || "hi-IN-MadhurNeural" },
    // base rates come from director.ts VOICE_PROFILES unless given here
    rates: Object.fromEntries(Object.entries({ en: o["rate-en"], hi: o["rate-hi"], "en-short": o["rate-en-short"], "hi-short": o["rate-hi-short"] }).filter(([, v]) => v)) as Record<string, string>,
    out: o.out,
    fps: Number(o.fps) || 30,
    workers: Number(o.workers) || 2, // this PC freezes under load: 2 browsers by default (health.ts may lower it)
    previewOnly: o["preview-only"] === "true",
    briefOnly: o["brief-only"] === "true",
    sfx: o["no-sfx"] !== "true",
    bed: o["no-music"] !== "true",
    music: o.music,
    images: o["no-images"] !== "true",
    refreshImages: o["refresh-images"] === "true",
    allowWebImages: o["allow-web-images"] === "true",
  });
  process.exit(0);
})().catch((e) => {
  console.error("FAILED:", e instanceof Error ? e.message : e);
  process.exit(1);
});

// ---------------------------------------------------------------- run-state subcommands (spec §12, §14, §15, §16)

function rs(): typeof import("./runstate.js") {
  return require("./runstate.js");
}

/** load a sibling module another part of the engine provides; null when it is not built yet */
function lazy(name: string): any | null {
  try {
    return require(`./${name}.js`);
  } catch (e: any) {
    if (e?.code === "MODULE_NOT_FOUND" && String(e.message).includes(`${name}.js'`)) return null;
    throw e;
  }
}

function runDirArg(cmdName: string): string {
  const pathm = require("path") as typeof import("path");
  const d = pos[0] ? pathm.resolve(pos[0].replace(/^~(?=\/|$)/, HOME)) : "";
  if (!d || !fs.existsSync(d)) {
    console.error(`usage: video-maker ${cmdName} <run folder>${d ? `  (${d} does not exist)` : ""}`);
    process.exit(2);
  }
  const w = workIn(d);
  if (o.mode) rs().recordRun(w, { mode: o.mode as "auto" | "assisted" | "manual" });
  return w;
}

/**
 * news plan §13: a run folder (~/Videos/<run>) maps to its work dir (~/.cache/dailybrief/<run>), migrated on read;
 * when the command ends the five owner outputs (index.md, video/, images/, youtube/, thumbnails/) are written back.
 */
function workIn(d: string): string {
  const RF = require("./runfolder.js") as typeof import("./runfolder.js");
  const r = RF.resolveRunDir(d);
  if (r.owner) RF.exportOnExit(r.dir, r.owner);
  return r.dir;
}

function printRunState(dir: string) {
  const r = rs();
  const s = r.statusFromDisk(dir);
  const pathm = require("path") as typeof import("path");
  console.log(`\nrun-state (${fs.existsSync(r.runStatePath(dir)) ? "run-state.json" : "inferred from files"}${s.mode ? ", mode " + s.mode : ""}):`);
  const names = [...r.STAGES, ...Object.keys(s.stages).filter((n) => !(r.STAGES as readonly string[]).includes(n))];
  for (const n of names) {
    const x = s.stages[n];
    if (!x) continue;
    const when = x.completed || x.started;
    console.log(
      `  ${x.status.padEnd(11)} ${n.padEnd(16)}${when ? " " + when.slice(0, 16).replace("T", " ") : ""}${x.manual_override ? "  [manual override]" : ""}${x.invalidated_by ? `  (invalidated by ${x.invalidated_by})` : ""}${x.note ? "  " + x.note : ""}${x.error ? "  ERROR: " + x.error.slice(0, 140) : ""}`,
    );
  }
  const lock = r.renderLockHolder();
  console.log(`  render lock: ${lock ? `held by pid ${lock.pid} (${pathm.basename(lock.run || "?")} ${lock.edition || ""})` : "free"}`);
  try {
    const ch = r.detectChanges(dir);
    for (const c of ch) console.log(`  CHANGED   ${c.stage}: inputs changed since it completed → stale: ${c.invalidates.join(", ")}`);
  } catch {}
  const gate = fs.existsSync(pathm.join(dir, "qa", "gate.json")) ? JSON.parse(fs.readFileSync(pathm.join(dir, "qa", "gate.json"), "utf-8")) : null;
  if (gate) console.log(`  QA gate:  ${gate.verdict}  ready: ${gate.ready ? "yes" : "no"}  (FAIL ${gate.counts.FAIL}, open REVIEW ${gate.open_reviews}, WARNING ${gate.counts.WARNING}) → ${pathm.join(dir, "qa", "gate.md")}`);
}

/** split a recorded command line ("video-maker --script \"/a b/script.md\"") back into arguments */
function splitCommand(cmd: string): string[] {
  const out: string[] = [];
  const re = /"((?:[^"\\]|\\.)*)"|'([^']*)'|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(cmd))) out.push(m[1] !== undefined ? JSON.parse(`"${m[1]}"`) : m[2] !== undefined ? m[2] : m[3]);
  return out;
}

async function callStage(cmdName: string, mod: string, fn: string, args: unknown[], stage?: string) {
  const m = lazy(mod);
  if (!m || typeof m[fn] !== "function") {
    console.log(`${cmdName}: not built yet (video-engine/src/${mod}.ts with ${fn}() is missing)`);
    process.exit(3);
  }
  const dir = typeof args[0] === "string" && fs.existsSync(args[0] as string) && fs.statSync(args[0] as string).isDirectory() ? (args[0] as string) : null;
  if (dir && stage) rs().markStage(dir, stage, "running");
  try {
    const res = await m[fn](...args);
    if (res !== undefined) {
      // checks return {ok, file, summary}: print the (often multi-line) summary as text, not as an escaped JSON string
      if (res && typeof res === "object" && typeof res.summary === "string") {
        console.log(res.summary);
        if (res.file) console.log(`→ ${res.file}`);
      } else console.log(typeof res === "string" ? res : JSON.stringify(res, null, 2));
      // a check that did not pass must not look like success to scripts and agents (exit 1, not 0)
      if (res && typeof res === "object" && res.ok === false) process.exitCode = 1;
    }
    if (dir && stage) {
      const bad = res && typeof res === "object" && (res.ok === false || /FAIL/.test(String(res.overall ?? res.verdict ?? "")));
      rs().markStage(dir, stage, bad ? "warning" : "completed", bad ? { error: String(res.summary ?? res.overall ?? "check reported problems").slice(0, 300) } : {});
    }
    if (dir) rs().appendRunLog(dir, `${cmdName}: done${res && typeof res === "object" && "ok" in res ? ` (ok: ${res.ok})` : ""}`);
    return res;
  } catch (e) {
    if (dir && stage) rs().markStage(dir, stage, "failed", { error: e instanceof Error ? e.message : String(e) });
    if (dir) rs().appendRunLog(dir, `${cmdName}: FAILED ${e instanceof Error ? e.message : e}`);
    throw e;
  }
}

/** returns true when cmd was one of the run-state subcommands */
async function subcommand(): Promise<boolean> {
  const pathm = require("path") as typeof import("path");
  switch (cmd) {
    case "kids": {
      // The Daily Brief Kids (src/kids, docs/kids/README.md)
      const k = await import("./kids/cli.js");
      process.exit(await k.kidsCli(process.argv.slice(3)));
    }
    case "resume": {
      const dir = runDirArg("resume");
      const r = rs();
      const st = r.loadRunState(dir);
      const legacy = fs.existsSync(pathm.join(dir, "status.json")) ? JSON.parse(fs.readFileSync(pathm.join(dir, "status.json"), "utf-8")) : {};
      const command: string | undefined = st.command || legacy.command;
      const args = st.argv?.length ? st.argv : command ? splitCommand(command).slice(1) : fs.existsSync(pathm.join(dir, "script.md")) ? ["--script", pathm.join(dir, "script.md")] : [];
      if (!args.length) {
        console.log(`nothing recorded to resume in ${dir} (no run-state.json/status.json command)`);
        process.exit(1);
      }
      const shown = "video-maker " + args.map((a) => (/[\s"'$]/.test(a) ? JSON.stringify(a) : a)).join(" ");
      if (legacy.pid && legacy.state === "running" && r.pidAlive(legacy.pid)) {
        console.log(`still running (pid ${legacy.pid}); not starting it twice.\n  ${shown}`);
        return true;
      }
      const lock = r.renderLockHolder();
      if (lock || o["dry-run"] === "true") {
        console.log(`${lock ? `a render holds the lock (pid ${lock.pid}, ${pathm.basename(lock.run || "?")} ${lock.edition || ""}); not starting. Run this when it is free:` : "would run:"}\n  ${shown}`);
        return true;
      }
      console.log(`resuming (finished stages are skipped):\n  ${shown}`);
      r.appendRunLog(dir, `resume: ${shown}`);
      const { spawnSync: spawn } = require("child_process") as typeof import("child_process");
      const res = spawn(process.execPath, [pathm.resolve(__dirname, "..", "..", "bin", "video-maker"), ...args], { stdio: "inherit", env: process.env });
      process.exit(res.status ?? 1);
    }
    case "score-angles":
      await callStage("score-angles", "novelty", "scoreAngles", [runDirArg("score-angles")], "knowledge_gap");
      return true;
    case "check-facts":
      await callStage("check-facts", "evidence", "checkFacts", [runDirArg("check-facts")], "fact_check");
      return true;
    case "audio-check":
      await callStage("audio-check", "audioqa", "audioCheck", [runDirArg("audio-check")]);
      return true;
    case "audio-preview": {
      const lang = (o.lang || "en").toLowerCase();
      if (!["en", "hi"].includes(lang)) {
        console.error("audio-preview: --lang en|hi");
        process.exit(2);
      }
      await callStage("audio-preview", "preview", "audioPreview", [runDirArg("audio-preview"), lang]);
      return true;
    }
    case "voice-gaps": {
      const dir = runDirArg("voice-gaps");
      const eds = o.edition && o.edition !== "true" ? o.edition.split(",").map((x) => x.trim()) : undefined;
      const voices: Record<string, string> = {};
      if (o["voice-en"]) voices.en = o["voice-en"];
      if (o["voice-hi"]) voices.hi = o["voice-hi"];
      await callStage("voice-gaps", "gaps", "voiceGapsCommand", [dir, { editions: eds, measureOnly: o["measure-only"] === "true", voices }]);
      return true;
    }
    case "design-check": {
      const dir = runDirArg("design-check");
      const eds = o.edition && o.edition !== "true" ? o.edition.split(",").map((x) => x.trim()) : undefined;
      await callStage("design-check", "designcheck", "designCheck", [dir, { editions: eds }]);
      return true;
    }
    case "check-layout": {
      // news plan §5.4: run folder (every built edition) or one edition folder (fixtures)
      const dir = runDirArg("check-layout");
      const eds = o.edition && o.edition !== "true" ? o.edition.split(",").map((x) => x.trim()) : undefined;
      const { checkLayout } = require("./layoutcheck.js") as typeof import("./layoutcheck.js");
      const r = await checkLayout(dir, { editions: eds });
      for (const ed of r.results) for (const line of require("./layoutcheck.js").sceneLines(ed)) console.log(line);
      for (const sr of r.shots) for (const line of require("./shotcheck.js").shotLines(sr)) console.log(line);
      console.log(`check-layout ${r.summary}\n→ ${r.index || r.cache}\n→ failing frames: ${r.cache}/contact-sheet.html`);
      if (!r.ok) process.exitCode = 1;
      return true;
    }
    case "tidy": {
      // news plan §13: the engine's old working files leave the run folder (owner files are only listed)
      const d = pos[0] ? pathm.resolve(pos[0].replace(/^~(?=\/|$)/, HOME)) : "";
      if (!d || !fs.existsSync(d)) {
        console.error("usage: video-maker tidy <run folder> [--yes]");
        process.exit(2);
      }
      const { tidy } = require("./runfolder.js") as typeof import("./runfolder.js");
      const r = tidy(d, o.yes === "true");
      console.log(`work dir: ${r.work}`);
      if (r.moved.length) console.log(`moved out of the run folder (kept in the work dir): ${r.moved.join(", ")}`);
      if (r.wouldMove.length) console.log(`engine files still in the run folder (run again with --yes to move them to the work dir): ${r.wouldMove.join(", ")}`);
      if (r.kept.length) console.log(`your own files, left where they are: ${r.kept.join(", ")}`);
      return true;
    }
    case "check-script": {
      // news plan §2.4/§2.5 story checks: KNOWN share, first NEW fact by 0:08 / 0:03, chapters count up, Short ≤ 59 s
      const dir = runDirArg("check-script");
      const { storyCheck } = require("./storycheck.js") as typeof import("./storycheck.js");
      const r = storyCheck(dir);
      for (const c of r.cuts) console.log(`${c.cut}: ${c.lines.length} spoken lines, ${c.length_s !== null ? `${c.length_s.toFixed(1)} s ${c.length_measured ? "measured" : "estimated"}` : "length unknown"}`);
      for (const i of r.items) console.log(`  ${i.verdict.padEnd(4)} ${i.check.padEnd(20)} ${i.detail}`);
      console.log(`check-script ${r.ok ? "PASS" : "FAIL"}`);
      (require("./runfolder.js") as typeof import("./runfolder.js")).upsertIndexQa(
        dir,
        "story-check",
        [`### Story check (script): ${r.ok ? "PASS" : "FAIL"}`, "", "| verdict | check | measured |", "|---|---|---|", ...r.items.map((i) => `| ${i.verdict} | ${i.check} | ${i.detail.replace(/\|/g, "/")} |`)].join("\n"),
      );
      if (!r.ok) process.exitCode = 1;
      return true;
    }
    case "check-shots": {
      // news plan §7.1–7.3 alone (check-layout runs it too)
      const dir = runDirArg("check-shots");
      const pathm = require("path") as typeof import("path");
      const { editionsOnDisk } = require("./runstate.js");
      const { checkShotsEdition, shotLines } = require("./shotcheck.js") as typeof import("./shotcheck.js");
      const single = fs.existsSync(pathm.join(dir, "data.js"));
      const eds: string[] = single ? [""] : o.edition && o.edition !== "true" ? o.edition.split(",").map((x) => x.trim()) : editionsOnDisk(dir).filter((e: string) => fs.existsSync(pathm.join(dir, e, "data.js")));
      let bad = false;
      for (const ed of eds) {
        const r = await checkShotsEdition(single ? dir : pathm.join(dir, ed), { edition: ed || pathm.basename(dir), runDir: single ? pathm.dirname(dir) : dir });
        for (const line of shotLines(r)) console.log(line);
        console.log(`check-shots ${r.edition}: ${r.verdict}`);
        bad ||= r.verdict === "FAIL";
      }
      if (bad) process.exitCode = 1;
      return true;
    }
    case "thumbs": {
      // news plan §11: three thumbnail concepts for each long edition, checked by script
      const dir = runDirArg("thumbs");
      const pathm = require("path") as typeof import("path");
      const { editionsOnDisk } = require("./runstate.js");
      const { loadPage } = require("./designcheck.js");
      const { loadPicks } = require("./imagepick.js") as typeof import("./imagepick.js");
      const { buildThumbs, verticalCover } = require("./thumbs.js") as typeof import("./thumbs.js");
      const pk = loadPicks(dir);
      if (!pk) throw new Error(`thumbs: run \`video-maker pick-images ${dir}\` first`);
      const eds: string[] = o.edition && o.edition !== "true" ? o.edition.split(",").map((x) => x.trim()) : editionsOnDisk(dir).filter((e: string) => fs.existsSync(pathm.join(dir, e, "data.js")));
      // --out DIR: a scratch try (DIR/<edition>/…), the edition folders stay as they are
      const outRoot = o.out && o.out !== "true" ? pathm.resolve(o.out.replace(/^~(?=\/|$)/, HOME)) : "";
      let bad = false;
      for (const ed of eds) {
        const page = loadPage(pathm.join(dir, ed));
        const out = outRoot ? pathm.join(outRoot, ed) : pathm.join(dir, ed);
        if (["short", "reel"].includes(page.brief.format)) {
          // the Short's 9:16 cover, same style
          await verticalCover(page.brief, pathm.join(dir, ed), page.images || {}, dir, true, out);
          const ck = JSON.parse(fs.readFileSync(pathm.join(require("./runfolder.js").cacheRoot(), pathm.basename(dir), "thumbs", ed, "check.json"), "utf-8"));
          for (const r of ck.results) {
            console.log(`${ed}/${r.file}  cover: ${r.verdict}`);
            for (const c of r.checks) console.log(`   ${c.verdict.padEnd(4)} ${c.id.padEnd(15)} ${c.measured}`);
            bad ||= r.verdict === "FAIL";
          }
          continue;
        }
        const rs = await buildThumbs(page.brief, pathm.join(dir, ed), dir, pk, page.images || {}, out);
        for (const r of rs) {
          console.log(`${ed}/${r.file}  ${r.concept}: ${r.verdict}`);
          for (const c of r.checks) console.log(`   ${c.verdict.padEnd(4)} ${c.id.padEnd(15)} ${c.measured}`);
          bad ||= r.verdict === "FAIL";
        }
        bad ||= rs.length < 3;
      }
      if (bad) process.exitCode = 1;
      return true;
    }
    case "pick-images": {
      // news plan §7.2/§8: owner pictures, pageviews hero, entity queries, promo policy, scoring, contact sheet
      const dir = runDirArg("pick-images");
      const { pickImages } = require("./imagepick.js") as typeof import("./imagepick.js");
      const r = await pickImages(dir, { offline: o.offline === "true" });
      console.log(`hero: ${r.hero || "—"} · co-hero: ${r.coHero || "—"} · ${r.ranked.map((x) => `${x.name} ${x.views}`).join(", ")}`);
      for (const p of r.picks) console.log(`${p.slot.padEnd(4)} ${p.verdict.padEnd(7)} ${p.tier.padEnd(15)} ${p.role.padEnd(7)} ${(p.person || "").padEnd(16)} ${p.reasons.join("; ")}`);
      for (const p of r.problems) console.log(p);
      console.log(`pick-images ${r.verdict} → ${dir}/index.md ## Images; contact sheet ${r.contactSheet}`);
      if (r.verdict === "FAIL") process.exitCode = 1;
      return true;
    }
    case "qa": {
      const dir = runDirArg("qa");
      const { qaGate, acceptReview } = require("./qagate.js") as typeof import("./qagate.js");
      // the design check is part of the gate: run it for finished editions whose result is missing or older than the page
      {
        const dc = require("./designcheck.js") as typeof import("./designcheck.js");
        const todo = rs().editionsOnDisk(dir).filter((ed) => fs.existsSync(pathm.join(dir, ed, "video.mp4")) && fs.existsSync(pathm.join(dir, ed, "data.js")) && dc.designCheckStale(dir, ed));
        if (todo.length && o["no-design"] !== "true") {
          try {
            const r = await dc.designCheck(dir, { editions: todo });
            console.log(`design-check: ${r.summary}\n→ ${r.file}`);
          } catch (e) {
            console.log(`design-check could not run (${e instanceof Error ? e.message : e}); the gate reports it as missing`);
          }
        }
      }
      if (o.accept) {
        const reason = pos[1];
        if (!reason || o.accept === "true") {
          console.error('usage: video-maker qa <run> --accept <check id> "what you checked"');
          process.exit(2);
        }
        acceptReview(dir, o.accept, reason);
        rs().appendRunLog(dir, `qa: REVIEW ${o.accept} accepted by the user: ${reason}`);
      }
      const g = qaGate(dir);
      for (const c of [...g.checks].sort((a, b) => ["PASS", "WARNING", "REVIEW", "FAIL"].indexOf(b.verdict) - ["PASS", "WARNING", "REVIEW", "FAIL"].indexOf(a.verdict)))
        console.log(`  ${(c.verdict + (c.verdict === "REVIEW" && !c.open ? "*" : "")).padEnd(8)} ${c.id.padEnd(30)} ${c.message.slice(0, 220)}`);
      console.log(`\n${g.verdict}  ready: ${g.ready ? "yes" : "no"}  (FAIL ${g.counts.FAIL}, REVIEW ${g.counts.REVIEW} with ${g.open_reviews} open, WARNING ${g.counts.WARNING}, PASS ${g.counts.PASS})`);
      console.log(`→ ${pathm.join(dir, "qa", "gate.json")}\n→ ${pathm.join(dir, "qa", "gate.md")}`);
      rs().appendRunLog(dir, `qa: gate ${g.verdict}, ready ${g.ready}`);
      // news plan §13: the gate's result also goes into index.md → ## QA (qa/gate.* stay in the work dir)
      (require("./runfolder.js") as typeof import("./runfolder.js")).upsertIndexQa(
        dir,
        "qa-gate",
        [`### QA gate: ${g.verdict} (ready: ${g.ready ? "yes" : "no"})`, "", "| verdict | check | message |", "|---|---|---|", ...g.checks.filter((c) => c.verdict !== "PASS").map((c) => `| ${c.verdict} | ${c.id} | ${String(c.message).replace(/\|/g, "/").replace(/\n/g, " ").slice(0, 300)} |`), `| PASS | ${g.counts.PASS} other check(s) | |`].join("\n"),
      );
      process.exit(g.verdict === "FAIL" ? 1 : 0);
    }
    case "override": {
      const dir = runDirArg("override");
      const file = pos[1];
      const r = rs();
      if (!file) {
        const list = r.loadOverrides(dir);
        console.log(list.length ? list.map((x) => `${x.file}  (${x.stage || "?"}) ${x.at.slice(0, 16)}  ${x.reason}`).join("\n") : "no manual overrides");
        return true;
      }
      if (o.clear === "true") {
        console.log(r.clearOverride(dir, file) ? `${file}: override cleared (runs may replace it again)` : `${file} was not overridden`);
        r.appendRunLog(dir, `override cleared: ${file}`);
        return true;
      }
      const reason = pos[2];
      if (!reason) {
        console.error('usage: video-maker override <run> <file> "<reason>"   (or --clear)');
        process.exit(2);
      }
      const rec = r.recordOverride(dir, file, reason);
      console.log(`${rec.file}: manual override recorded (stage ${rec.stage || "?"}, sha1 ${rec.hash?.slice(0, 12)}); reruns keep this version`);
      if (rec.stage) console.log(`  now stale (rebuild these): ${r.affectedBy(rec.stage === "package" ? "thumbnail" : rec.stage === "images" ? `image:${rec.file}` : rec.stage, dir).filter((x) => x !== rec.stage).join(", ") || "nothing"}`);
      r.appendRunLog(dir, `override: ${rec.file} — ${reason}`);
      return true;
    }
    case "invalidate": {
      const dir = runDirArg("invalidate");
      if (!pos[1]) {
        console.error("usage: video-maker invalidate <run> <stage|thumbnail|description|image:<file>|pronunciation:<lang>|script:<lang>>");
        process.exit(2);
      }
      const hit = rs().invalidateFrom(dir, pos[1]);
      console.log(`pending again: ${hit.join(", ")}`);
      rs().appendRunLog(dir, `invalidate ${pos[1]}: ${hit.join(", ")}`);
      return true;
    }
    case "editorial-desk": {
      // the morning list: best candidate angles across recent runs (reads angles.json files; writes nothing)
      const m = lazy("novelty");
      if (!m || typeof m.editorialDesk !== "function") {
        console.log("editorial-desk: not built yet (video-engine/src/novelty.ts with editorialDesk() is missing)");
        process.exit(3);
      }
      const videos = pos[0] ? pathm.resolve(pos[0]) : pathm.join((require("os") as typeof import("os")).homedir(), "Videos");
      console.log(m.editorialDesk(videos));
      return true;
    }
    case "package":
      await callStage("package", "packaging", "packageRun", [runDirArg("package")], "package");
      return true;
    case "learn":
      await callStage("learn", "analytics", "learn", pos[0] ? [pathm.resolve(pos[0])] : []);
      return true;
    case "review-publish":
    case "approve":
    case "publish":
    case "publish-status":
    case "publish-auth":
      await publishCommand(cmd);
      return true;
  }
  return false;
}

// ---------------------------------------------------------------- publishing (review gate, approval, uploads)

/** a boolean flag written before the run folder ("publish --dry-run RUN") took the folder as its value: give it back */
function boolFlags(names: string[]) {
  for (const n of names)
    if (o[n] !== undefined && o[n] !== "true" && o[n] !== "false") {
      pos.unshift(o[n]);
      o[n] = "true";
    }
}

function readLine(prompt: string): Promise<string> {
  const rl = (require("readline") as typeof import("readline")).createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
  return new Promise((resolve) => {
    let done = false;
    rl.question(prompt, (a) => {
      done = true;
      rl.close();
      resolve(a);
    });
    rl.on("close", () => !done && resolve(""));
  });
}

async function publishCommand(name: string) {
  boolFlags(["dry-run", "resume", "offline", "no-serve"]);
  const P = {
    review: require("./publish/review.js") as typeof import("./publish/review.js"),
    approve: require("./publish/approve.js") as typeof import("./publish/approve.js"),
    run: require("./publish/run.js") as typeof import("./publish/run.js"),
    http: require("./publish/http.js") as typeof import("./publish/http.js"),
    config: require("./publish/config.js") as typeof import("./publish/config.js"),
  };
  if (name === "publish-auth") {
    const which = pos[0];
    const deps = P.http.realDeps();
    const { config, error } = P.config.loadConfig();
    if (error) {
      console.error(error);
      process.exit(1);
    }
    if (which === "youtube") {
      console.log(await (require("./publish/youtube.js") as typeof import("./publish/youtube.js")).authorizeYouTube(config, deps));
      return;
    }
    if (which === "instagram") {
      const t = await readLine("Paste the Instagram (Facebook Login) access token, then Enter (it is not shown again or logged): ");
      console.log(await (require("./publish/instagram.js") as typeof import("./publish/instagram.js")).saveInstagramToken(config, deps, t));
      return;
    }
    console.error("usage: video-maker publish-auth youtube|instagram   (see docs/publishing-setup.md)");
    process.exit(2);
  }
  const dir = runDirArg(name);
  if (name === "review-publish") {
    const r = P.review.prepareReview(dir);
    console.log(r.summary);
    if (!r.ok) {
      process.exitCode = 1;
      return;
    }
    console.log(`page (read-only when opened as a file): ${r.file}`);
    if (o["no-serve"] === "true") return;
    const srv = await P.review.serveReview(dir, { port: o.port ? Number(o.port) : P.review.REVIEW_PORT });
    console.log(`\nReview page: ${srv.url}  (this PC only; Ctrl-C to stop)`);
    await new Promise<void>((resolve) =>
      process.once("SIGINT", () => {
        srv.close().then(resolve);
      }),
    );
    console.log("review server stopped");
    return;
  }
  if (name === "approve") {
    const pj = (require("./publish/build.js") as typeof import("./publish/build.js")).loadPublish(dir);
    if (!pj) P.review.prepareReview(dir);
    console.log(P.approve.approvalSummary(dir));
    const blockers = P.approve.approvalBlockers(dir, (require("./publish/build.js") as typeof import("./publish/build.js")).loadPublish(dir));
    if (blockers.length) {
      console.log(`\nCannot approve yet:\n${blockers.map((b) => `- ${b}`).join("\n")}\n\nFix FAIL items, tick the others on the review page (video-maker review-publish ${dir}), then approve again.`);
      process.exitCode = 1;
      return;
    }
    const slug = pathmOf().basename(dir);
    const typed = await readLine(`\nType the run name (${slug}) to approve these exact files and texts for 48 hours: `);
    try {
      const a = P.approve.approve(dir, { typedSlug: typed, by: o.by });
      console.log(`\nApproved by ${a.approvedBy}; expires ${a.expiresAt}.\nNext: node bin/video-maker publish ${dir} --dry-run   then   node bin/video-maker publish ${dir}`);
    } catch (e) {
      console.log(`\nNot approved:\n${(e instanceof P.approve.ApproveError ? e.reasons : [String(e)]).map((x) => `- ${x}`).join("\n")}`);
      process.exitCode = 1;
    }
    return;
  }
  if (name === "publish-status") {
    console.log(P.run.publishStatus(dir));
    return;
  }
  // publish
  const r = await P.run.publishRun(dir, {
    only: o.only ? o.only.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
    dryRun: o["dry-run"] === "true",
    resume: o.resume === "true",
    offline: o.offline === "true",
    deps: P.http.realDeps(),
  });
  console.log(r.summary);
  if (!r.ok) process.exitCode = 1;
}

function pathmOf(): typeof import("path") {
  return require("path");
}
