import * as fs from "fs";
import * as path from "path";
import { writeJsonAtomic } from "../runstate.js";
import { KIDS_REPO, bankDir, kidsHome, libraryCheck, loadBank, loadChannel, loadPhonics } from "./bank.js";
import { buildEpisode } from "./build.js";
import { appendHistory, loadHistory, runKidsChecks } from "./checks.js";
import { compile, liveLoop } from "./compile.js";
import { findRun, listEpisodes, newEpisode, planSeason } from "./episode.js";
import { packageKids } from "./package.js";
import { Episode, SERIES, Series } from "./types.js";

export const KIDS_USAGE = `The Daily Brief Kids (docs/kids/README.md):
  video-maker kids bank [list]                         themes, items and letters in the curriculum bank
  video-maker kids bank add <theme>                    new bank theme file to fill in (kids/bank/<theme>.json)
  video-maker kids library check                       objects with no picture / pictures not approved yet
  video-maker kids plan-season <series> [--count 12] [--write]   propose N episodes, no repeats with history → season.md
  video-maker kids new <series> <theme|letter> [--items 10] [--lang en,hi]   one episode folder (episode.json)
  video-maker kids build <id>                          episode.json → script/en.md, hi.md, briefs, Shorts + pre-render checks
  video-maker kids approve <id>                        the owner approves the script (ASSISTED mode gate)
  video-maker kids run <id> [--mode assisted|auto] [--lang en,hi] [--no-shorts] [--preview-only] [--workers 2]
                                                       build → checks → (approved?) → render 16:9 + Shorts → checks → upload kit
  video-maker kids shorts <id> [--lang en]             render only the 9:16 Shorts
  video-maker kids check <id>                          kids QA → qa/kids-qa.md (facts, variety, pace, quality, pauses, screen)
  video-maker kids package <id>                        upload/PUBLISH.md (Made for Kids, titles, chapters, words, credits)
  video-maker kids compile --playlist <theme|series> --minutes 30 [--lang en] [--ids a,b]   join finished episodes (no re-render)
  video-maker kids live-loop --hours 6 [--lang en]     one long file of compilations for a 24/7 stream (never streams)
  video-maker kids list | history                      episodes on disk / episodes in _history.json
Pip's kids videos (docs/PLAN_KIDS_VIDEOS.md, run folder ~/Videos/kids-<theme>-<date>/):
  video-maker kids start <input.md> [--date YYYY-MM-DD]   pick format + items, draft script.md, run the script check
  video-maker kids check-script <run>                  script check (§3.3/§12) → index.md ## QA
  video-maker kids pictures <run>                      real photos, cut-outs, Fluent icons, real sounds (open licences)
  video-maker kids make <run> [--short] [--preview-only]   script → brief → pipeline (kidsbook template)
  video-maker kids wpm <run> [--short]                 voice speed check (≥120 wpm per line, ≥125 average)
  video-maker kids layout                              zone check of config/kids.json recipes
  video-maker kids kit <run>                           youtube/long.md + short.md (Made for Kids) + history
series: ${SERIES.join(", ")}    home: $KIDS_HOME (default ~/Videos/kids)`;

function parse(args: string[]): { pos: string[]; o: Record<string, string> } {
  const pos: string[] = [];
  const o: Record<string, string> = {};
  for (let i = 0; i < args.length; i++) {
    if (!args[i].startsWith("--")) pos.push(args[i]);
    else {
      const k = args[i].slice(2);
      o[k] = args[i + 1] && !args[i + 1].startsWith("--") ? args[++i] : "true";
    }
  }
  return { pos, o };
}

function series(s: string | undefined): Series {
  const m: Record<string, Series> = { wit: "what-is-this", "what-is-this": "what-is-this", abc: "abc", fw: "first-words", "first-words": "first-words" };
  if (!s || !m[s]) throw new Error(`series must be one of ${SERIES.join(", ")} (got "${s ?? ""}")`);
  return m[s];
}

const say = (s: string) => console.log(s);

/** Build + record history + pre-render checks; returns the check verdict. */
function build(dir: string) {
  const r = buildEpisode(dir);
  appendHistory(r.history);
  say(`built ${path.basename(dir)}: ${r.briefs.length} edition(s) → ${path.relative(dir, path.join(dir, "script"))}/ for review`);
  if (r.missingArt.length) say(`  ❌ pictures not drawn yet: ${r.missingArt.join(", ")} (kids/library/; see: video-maker kids library check)`);
  const qa = runKidsChecks(dir);
  for (const c of qa.checks as any[]) if (c.level !== "PASS" && c.level !== "SKIPPED") say(`  ${c.level} ${c.edition ? `[${c.edition}] ` : ""}${c.id}: ${c.message}`);
  say(`  kids QA: ${qa.verdict} → qa/kids-qa.md`);
  return { r, qa };
}

async function render(dir: string, files: string[], o: Record<string, string>) {
  const { run } = await import("../pipeline.js");
  const ch = loadChannel();
  for (const f of files) {
    say(`\n=== render ${path.relative(kidsHome(), f)} ===`);
    await run({
      brief: f,
      channel: "The Daily Brief",
      host: ch.mascot,
      langs: [JSON.parse(fs.readFileSync(f, "utf-8")).lang || "en"],
      voices: { en: o["voice-en"] || process.env.KIDS_VOICE_EN || process.env.BRIEF_VOICE_EN || "ava", hi: o["voice-hi"] || process.env.KIDS_VOICE_HI || "hi-IN-MadhurNeural" },
      rates: {},
      fps: Number(o.fps) || 30,
      workers: Number(o.workers) || 2,
      previewOnly: o["preview-only"] === "true",
      briefOnly: false,
      sfx: o["no-sfx"] !== "true",
      bed: o["no-music"] !== "true",
      music: o.music,
      images: false, // pictures come from the illustration library, inline in the brief
      refreshImages: false,
      allowWebImages: false,
    });
  }
}

function editionFiles(dir: string, langs: string[], shorts: boolean, longs = true): string[] {
  const out: string[] = [];
  const name = (l: string) => (l === "en" ? "brief.json" : `brief.${l}.json`);
  if (longs) for (const l of langs) if (fs.existsSync(path.join(dir, name(l)))) out.push(path.join(dir, name(l)));
  if (shorts) {
    const sd = path.join(dir, "shorts");
    if (fs.existsSync(sd))
      for (const s of fs.readdirSync(sd).sort()) for (const l of langs) if (fs.existsSync(path.join(sd, s, name(l)))) out.push(path.join(sd, s, name(l)));
  }
  return out;
}

export async function kidsCli(args: string[]): Promise<number> {
  const { pos, o } = parse(args);
  const sub = pos.shift();
  const mode = o.mode || process.env.BRIEF_MODE || "assisted";
  const pip = await pipCli(sub, pos, o);
  if (pip !== null) return pip;
  switch (sub) {
    case "bank": {
      if (pos[0] === "add") {
        const t = pos[1];
        if (!t || !/^[a-z][a-z-]*$/.test(t)) throw new Error("usage: video-maker kids bank add <theme> (lower-case, e.g. sea-animals)");
        const f = path.join(KIDS_REPO, "bank", `${t}.json`);
        if (fs.existsSync(f)) throw new Error(`${f} exists already`);
        const example = loadBank().fruits?.items[0];
        writeJsonAtomic(f, {
          _todo: "Fill items (10+), each with an approved picture at kids/library/<group>/<key>.svg. Rules: docs/kids/CONTRACT.md 'Curriculum bank'. Remove this _todo line when done.",
          theme: t,
          label_en: t.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
          label_hi: "",
          series: ["what-is-this", "first-words"],
          age_band: "2-5",
          goal_en: "",
          goal_hi: "",
          items: example ? [{ ...example, key: "example", en: "example", asset: `${t}/example.svg` }] : [],
        });
        say(`new bank theme → ${f} (fill it in, then draw the pictures and run: video-maker kids library check)`);
        return 0;
      }
      const bank = loadBank();
      say(`bank: ${bankDir()}`);
      for (const t of Object.values(bank)) say(`  ${t.theme.padEnd(10)} ${t.items.length} items  [${t.series.join(", ")}]  ${t.items.filter((i) => !i.hi_checked).length} Hindi unchecked`);
      say(`  letters: ${Object.keys(loadPhonics()).join(" ")}`);
      return 0;
    }
    case "library": {
      const r = libraryCheck();
      say(`library: ${r.total} pictures`);
      say(r.missing.length ? `❌ missing (${r.missing.length}):\n${r.missing.map((m) => `  ${m.asset}  ← ${m.usedBy.join(", ")}`).join("\n")}` : "✅ every bank object has a picture");
      if (r.unapproved.length) say(`⚠ not approved yet (${r.unapproved.length}): look at each, then set "approved": true in its folder's credits.json\n  ${r.unapproved.join("\n  ")}`);
      if (r.unused.length) say(`unused: ${r.unused.join(", ")}`);
      return r.missing.length ? 1 : 0;
    }
    case "plan-season": {
      const s = series(pos[0]);
      const r = planSeason(s, Number(o.count) || 12, { write: o.write === "true" });
      say(fs.readFileSync(r.file, "utf-8"));
      say(`→ ${r.file}`);
      return 0;
    }
    case "new": {
      const s = series(pos[0]);
      const { dir, ep } = newEpisode(s, pos[1] || "", { count: Number(o.items) || undefined, languages: o.lang ? o.lang.split(",") : undefined, joke: o.joke });
      say(`new episode ${ep.id} → ${dir}/episode.json`);
      say(`  items: ${ep.items.map((i) => i.key + (i.reveal ? ` (${i.reveal})` : "")).join(", ")}`);
      say(`  running joke: ${ep.story.running_joke}`);
      say(`next: edit episode.json if you like, then: video-maker kids build ${ep.id}`);
      return 0;
    }
    case "build": {
      const dir = findRun(pos[0] || "");
      const { qa } = build(dir);
      return qa.verdict === "FAIL" ? 1 : 0;
    }
    case "approve": {
      const dir = findRun(pos[0] || "");
      const f = path.join(dir, "episode.json");
      const ep: Episode = JSON.parse(fs.readFileSync(f, "utf-8"));
      ep.approved = true;
      (ep as any).approved_at = new Date().toISOString();
      writeJsonAtomic(f, ep);
      say(`approved ${ep.id}; render with: video-maker kids run ${ep.id}`);
      return 0;
    }
    case "run":
    case "shorts": {
      const dir = findRun(pos[0] || "");
      const ep: Episode = JSON.parse(fs.readFileSync(path.join(dir, "episode.json"), "utf-8"));
      const langs = (o.lang || ep.languages.join(",")).split(",").map((x) => x.trim());
      const { qa } = build(dir);
      if (qa.verdict === "FAIL" && o.force !== "true") {
        say(`stopped: kids QA FAIL before rendering (fix episode.json / the bank, or --force). See ${path.join(dir, "qa", "kids-qa.md")}`);
        return 1;
      }
      if (mode !== "auto" && !ep.approved && o["preview-only"] !== "true") {
        say(`\nASSISTED mode: read ${path.join(dir, "script", "en.md")}${langs.includes("hi") ? " and hi.md" : ""}, then:\n  video-maker kids approve ${ep.id}\n  video-maker kids run ${ep.id}\n(--preview-only renders stills without approval)`);
        return 0;
      }
      const files = editionFiles(dir, langs, sub === "shorts" || o["no-shorts"] !== "true", sub !== "shorts");
      await render(dir, files, o);
      const after = runKidsChecks(dir);
      say(`kids QA after render: ${after.verdict} → qa/kids-qa.md`);
      if (o["preview-only"] !== "true") {
        const p = packageKids(dir);
        say(`upload kit → ${p.file}\n${p.summary}`);
      }
      return after.verdict === "FAIL" ? 1 : 0;
    }
    case "check": {
      const dir = findRun(pos[0] || "");
      const r = runKidsChecks(dir);
      say(fs.readFileSync(path.join(dir, "qa", "kids-qa.md"), "utf-8"));
      return r.verdict === "FAIL" ? 1 : 0;
    }
    case "package": {
      const dir = findRun(pos[0] || "");
      const p = packageKids(dir);
      say(`${p.summary}\n→ ${p.file}`);
      return 0;
    }
    case "compile": {
      const r = compile({ playlist: o.playlist, ids: o.ids ? o.ids.split(",") : undefined, minutes: Number(o.minutes) || 30, lang: (o.lang as any) || "en", out: o.out });
      say(`compilation ${r.id}: ${r.episodes.length} episodes, ${(r.total / 60).toFixed(1)} min → ${r.file}`);
      if (r.skipped.length) say(`skipped: ${r.skipped.join("; ")}`);
      return 0;
    }
    case "live-loop": {
      const r = liveLoop({ hours: Number(o.hours) || 6, lang: o.lang });
      say(`live loop ${(r.duration / 3600).toFixed(1)} h → ${r.file}\nstream it yourself with:\n  ${r.command}`);
      return 0;
    }
    case "list": {
      for (const { dir, ep } of listEpisodes()) {
        const done = fs.existsSync(path.join(dir, "en", "video.mp4")) ? "rendered" : fs.existsSync(path.join(dir, "brief.json")) ? "built" : "planned";
        say(`${ep.id.padEnd(22)} ${ep.series.padEnd(13)} ${done.padEnd(9)} ${ep.approved ? "approved" : ""}`);
      }
      return 0;
    }
    case "history": {
      for (const h of loadHistory()) say(`${h.id.padEnd(22)} ${h.items.join(", ")}  [${h.joke}]${h.published ? "  published " + h.published : ""}`);
      return 0;
    }
    default:
      say(KIDS_USAGE);
      return sub ? 2 : 0;
  }
}

/* ---------------- Pip's kids videos (docs/PLAN_KIDS_VIDEOS.md) ---------------- */
async function pipCli(sub: string | undefined, pos: string[], o: Record<string, string>): Promise<number | null> {
  const P = await import("./pipkids.js");
  const S = await import("./kidscript.js");
  const Q = await import("./kidsqa.js");
  const work = (run: string) => P.kidsWorkDir(path.resolve(run));
  const loadScript = (run: string, short = false) => S.parseScript(fs.readFileSync(path.join(work(run), short ? "script.short.md" : "script.md"), "utf-8"));
  switch (sub) {
    case "start": {
      const inp = P.parseInput(fs.readFileSync(pos[0], "utf-8"));
      const date = o.date || new Date().toISOString().slice(0, 10);
      const run = P.runFolderFor(inp.theme, date, o.out);
      const w = P.kidsWorkDir(run);
      const bank = P.loadFacts();
      const hist = P.readKidsHistory();
      const f = P.pickFormat(inp.theme, hist, inp.format);
      const n = P.kidsConfig().episode.segments[0];
      const it = P.pickItems(inp.theme, f.format, bank, hist, inp.items, n);
      if (it.missing.length) say(`  items not in the fact bank (add them to ${P.kidsFactsFile()}): ${it.missing.join(", ")}`);
      const d = S.draftScript({ theme: inp.theme, format: f.format, items: it.items, bank, age: inp.age, next: inp.next });
      fs.writeFileSync(path.join(w, "input.md"), P.inputMarkdown({ ...inp, format: f.format, items: it.items }) + "\n");
      fs.writeFileSync(path.join(w, "script.md"), S.scriptMarkdown(d.long));
      fs.writeFileSync(path.join(w, "script.short.md"), S.scriptMarkdown(d.short));
      fs.writeFileSync(path.join(w, "used-facts.json"), JSON.stringify(d.usedFacts, null, 1));
      const cs = S.checkScript(d.long, { age: inp.age, bank, long: true });
      P.writeQa(run, "script", S.checksMarkdown("Script check", cs));
      say(`run ${run}\n  format ${f.format} (${f.why}); items ${it.items.join(", ")}\n  script check: ${S.verdictOf(cs)}`);
      return S.verdictOf(cs) === "FAIL" ? 1 : 0;
    }
    case "check-script": {
      const cs = S.checkScript(loadScript(pos[0]), { bank: P.loadFacts(), long: true });
      P.writeQa(path.resolve(pos[0]), "script", S.checksMarkdown("Script check", cs));
      for (const c of cs) if (c.verdict !== "PASS") say(`  ${c.verdict} ${c.id}: ${c.detail}`);
      say(`script check: ${S.verdictOf(cs)}`);
      return S.verdictOf(cs) === "FAIL" ? 1 : 0;
    }
    case "pictures": {
      const { ENGINE_ROOT } = await import("../util.js");
      const { spawnSync } = await import("child_process");
      const s = loadScript(pos[0]);
      const bank = P.loadFacts();
      const keys = [...new Set(s.blocks.flatMap((b) => [b.item, ...b.lines.flatMap((l) => l.options || [])]).filter(Boolean) as string[])];
      const job = { out: work(pos[0]), config: P.kidsConfig().pictures, items: keys.map((k) => ({ key: k, query: bank[k]?.query || k, icon: bank[k]?.icon, sound: bank[k]?.sound, sound_file: bank[k]?.sound_file })) };
      const jf = path.join(work(pos[0]), "pictures-job.json");
      fs.writeFileSync(jf, JSON.stringify(job));
      const venv = path.join(ENGINE_ROOT, "python", ".venv", "bin", "python");
      const r = spawnSync("nice", ["-n", "10", fs.existsSync(venv) ? venv : "python3", path.join(ENGINE_ROOT, "python", "kids_pics.py"), jf], { stdio: "inherit" });
      return r.status ?? 1;
    }
    case "make": {
      const B = await import("./kidsbrief.js");
      const short = o.short === "true";
      const w = work(pos[0]);
      const inp = P.parseInput(fs.readFileSync(path.join(w, "input.md"), "utf-8"));
      const brief = B.scriptToBrief(loadScript(pos[0], short), { theme: inp.theme, format: inp.format || "picture-book", date: new Date().toISOString().slice(0, 10), bank: P.loadFacts(), pics: B.readPics(w), short });
      const dir = path.join(w, short ? "short" : "long");
      fs.mkdirSync(dir, { recursive: true });
      if (fs.existsSync(path.join(w, "images")) && !fs.existsSync(path.join(dir, "images"))) fs.symlinkSync(path.join(w, "images"), path.join(dir, "images"));
      const f = path.join(dir, "brief.json");
      writeJsonAtomic(f, brief);
      await render(dir, [f], { ...o, "preview-only": o["preview-only"] || "true" });
      return 0;
    }
    case "wpm": {
      const w = work(pos[0]);
      const tf = [path.join(w, o.short === "true" ? "short" : "long", "en", "timeline.json")].find((x) => fs.existsSync(x));
      if (!tf) throw new Error("no timeline yet: run `video-maker kids make <run> --preview-only` first");
      const m = Q.measureWpm(JSON.parse(fs.readFileSync(tf, "utf-8")));
      for (const c of m.checks) say(`  ${c.verdict} ${c.id}: ${c.detail}`);
      return m.checks.some((c) => c.verdict === "FAIL") ? 1 : 0;
    }
    case "layout": {
      const cs = Q.checkZones();
      for (const c of cs) say(`  ${c.verdict} ${c.id}: ${c.detail}`);
      return cs.some((c) => c.verdict === "FAIL") ? 1 : 0;
    }
    case "kit": {
      const K = await import("./kidskit.js");
      const run = path.resolve(pos[0]);
      const w = work(run);
      const inp = P.parseInput(fs.readFileSync(path.join(w, "input.md"), "utf-8"));
      const credits = K.creditsFromPictures(w);
      const a = K.writeKit(run, { theme: inp.theme, format: inp.format || "picture-book", script: loadScript(run), credits });
      const b = K.writeKit(run, { theme: inp.theme, format: inp.format || "picture-book", script: loadScript(run, true), credits, short: true });
      P.appendKidsHistory({ date: new Date().toISOString().slice(0, 10), run: path.basename(run), theme: inp.theme, format: inp.format || "", items: inp.items });
      say(`kit: ${a}\n     ${b}`);
      return 0;
    }
  }
  return null;
}
