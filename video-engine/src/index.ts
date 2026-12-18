#!/usr/bin/env node
import * as fs from "fs";
import * as os from "os";
import { spawnSync } from "child_process";
import { run, validateBrief } from "./pipeline.js";
import { TEMPLATES } from "./brief.js";
import { CHROME, FFMPEG, FFPROBE, PYTHON } from "./util.js";

const HOME = process.env.HOME || "";
process.env.PATH = [HOME + "/bin", HOME + "/.local/bin", process.env.PATH].filter(Boolean).join(":");

const argv = process.argv.slice(2);
const cmd = argv[0] && !argv[0].startsWith("--") ? argv.shift()! : "make";
const o: Record<string, string> = {};
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith("--")) {
    o._ = argv[i];
    continue;
  }
  const k = argv[i].slice(2);
  o[k] = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : "true";
}
if (o.json === "true") process.env.BRIEF_LOG = "json";

const USAGE = `Usage:
  video-maker --topic "NVIDIA"                           research → brief → video (English)
  video-maker --topic "NVIDIA" --brief-only              stop after research + pictures; edit, then render with --brief
  video-maker --script <folder>/script.md                master script → long video + Short (re-run resumes; docs/master-script.md)
  video-maker --brief <run>/brief.json                   render one edition (brief.hi.json for Hindi)
  video-maker validate <run>/brief.json                  check a brief (JSON result, exit 1 if invalid)
  video-maker doctor                                     check tools and free data sources (JSON)
  video-maker stills <run>/<edition> 12.5 40 61           save frames at those seconds to <edition>/stills/at-<t>.png
  video-maker status <run>                                where a run stopped, what it needs, how to continue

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
  --voice-en ava (default; edge, falls back to local jean) | jean | andrew | ryan | christopher | af_heart   --voice-hi hi-IN-MadhurNeural`;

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
    const dir = path.resolve(o._ || ".");
    const f = path.join(dir, "status.json");
    if (!fs.existsSync(f)) {
      console.log(`no status.json in ${dir}`);
      process.exit(1);
    }
    const s = JSON.parse(fs.readFileSync(f, "utf-8"));
    const alive = s.pid && s.state === "running" && fs.existsSync(`/proc/${s.pid}`);
    console.log(`${s.topic}  →  ${alive ? "RUNNING (pid " + s.pid + ")" : s.state === "running" ? "STOPPED (crash/restart) during " + s.stage : s.state.toUpperCase()}`);
    for (const [k, v] of Object.entries<any>(s.stages || {})) console.log(`  ${String(v.state).padEnd(8)} ${k}${v.reason ? "  (" + v.reason + ")" : ""}${v.error ? "  ERROR: " + String(v.error).slice(0, 160) : ""}`);
    for (const [k, v] of Object.entries<any>(s.outputs || {})) if (v.video) console.log(`  video    ${k}: ${path.join(dir, v.video)}`);
    const needs = fs.existsSync(path.join(dir, "needs.json")) ? JSON.parse(fs.readFileSync(path.join(dir, "needs.json"), "utf-8")) : [];
    for (const n of needs) console.log(`  NEED     ${n.severity === "required" ? "[required] " : ""}${n.message}  → ${n.file}`);
    if (!alive && s.state !== "done") console.log(`\nContinue with (finished stages are skipped):\n  ${s.command || "video-maker --script " + path.join(dir, "script.md")}`);
    return;
  }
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
    voices: { en: o["voice-en"] || process.env.BRIEF_VOICE_EN || "ava", hi: o["voice-hi"] || "hi-IN-MadhurNeural" },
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
