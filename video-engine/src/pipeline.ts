import { themeForRun } from "./streettheme.js";
import { voiceWithGaps } from "./gaps.js";
import * as crypto from "crypto";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { research, Research } from "./research.js";
import { Brief, writeBrief, allLines, TEMPLATES } from "./brief.js";
import { toHindi } from "./translate.js";
import { checkVoice, ownVoice, synthesize, voiceCredit } from "./voice.js";
import { VOICE_PROFILES } from "./director.js";
import { buildTimeline, Timeline } from "./schedule.js";
import { themeFiles, writeProject, classicTemplate, classicThemeJs } from "./project.js";
import { drawnSlot, resolveImages, ResolvedImage } from "./images.js";
import { fillFromOpenverse, ownerDir, pickImages, storyPeople } from "./imagepick.js";
import { cacheDirFor, checkLayoutEdition } from "./layoutcheck.js";
import { checkShotsEdition } from "./shotcheck.js";
import { assignShortPictures } from "./shortpics.js";
import { makeShort, trimShort, MAX_SHORT } from "./short.js";
import { makeThumbnails } from "./thumbs.js";
import { restyle } from "./category.js";
import { makeStyle } from "./style.js";
import { checkAnchors, checkOriginality, recentTemplates } from "./script-checks.js";
import { enterRun } from "./runfolder.js";
import { TEMPLATE_DIR } from "./util.js";
import { mixAudio } from "./audio.js";
import { soundDesign } from "./sounddesign.js";
import { clipSounds, sceneSounds, QUIET_THEMES } from "./scenesound.js";
import { inspect, renderFrames } from "./capture.js";
import { youtubeMeta } from "./youtube.js";
import { RunState } from "./state.js";
import { beGentle, cleanLeftovers, safeWorkers, waitForRoom } from "./health.js";
import { scriptSourceHits } from "./evidence.js";
import { applyScript, bareDraft, fetchSceneLinks, loadScript, ScriptDoc, scriptTemplate, writeImageSheet } from "./script.js";
import { FFMPEG, PYTHON, expandHome, log, mediaDuration, py, rmrf, sh, slugify } from "./util.js";

export interface Options {
  topic?: string;
  symbol?: string;
  category?: string;
  formats?: string[]; // long, short, reel
  research?: string; // saved research.json to reuse
  variant?: string; // re-roll the per-video look and section order (any text/number)
  bed?: boolean; // synthesised background score (default on)
  length?: number; // short/reel target seconds
  brief?: string; // re-render an existing (possibly hand-edited) brief.json / brief.hi.json
  script?: string; // master script (script.md): the words, numbers and scene pictures of the long video and the Short
  channel: string;
  host: string;
  langs: string[]; // en, hi
  template?: string;
  voices: Record<string, string>;
  rates: Record<string, string>;
  out?: string;
  fps: number;
  workers: number;
  previewOnly: boolean;
  briefOnly: boolean;
  sfx: boolean;
  music?: string;
  images: boolean;
  refreshImages: boolean;
  allowWebImages: boolean;
}

export function validateBrief(file: string): { ok: boolean; errors: Array<{ path: string; msg: string }>; warnings: string[] } {
  return py("schema.py", { file }, 60000);
}

export async function run(o: Options) {
  const t0 = Date.now();
  let root: string;
  const editions: Array<{ brief: Brief; file: string }> = [];
  let st: RunState | null = null;

  let script: ScriptDoc | null = null;
  // this PC freezes under heavy load: low priority, clear what a crashed run left behind
  beGentle();
  cleanLeftovers();
  try {
    if (o.script) {
      // master script: script.md → brief.json + brief.short.json (research only adds headlines/feed metadata, once)
      const sf = path.resolve(expandHome(o.script));
      script = loadScript(sf).doc;
      const m = script.meta;
      if (!m.topic) throw new Error(`${sf}: the front matter needs "topic: …"`);
      // news plan §13: the engine works in ~/.cache/dailybrief/<run>; the run folder gets only the owner outputs
      fs.mkdirSync(path.resolve(expandHome(o.out || path.dirname(sf))), { recursive: true });
      root = enterRun(path.resolve(expandHome(o.out || path.dirname(sf))));
      // the owner's rule: never name a news site, tracker or outlet in the video (BRIEF_ALLOW_SOURCE_NAMES=1 skips this)
      const named = process.env.BRIEF_ALLOW_SOURCE_NAMES === "1" ? [] : scriptSourceHits(root, sf);
      if (named.length)
        throw new Error(`${sf} names a news site or tracker, which the video must never do:\n${named.slice(0, 12).map((h) => `  ${h.where}: ${h.names.join(", ")}`).join("\n")}\nSay "early estimates" / "reports say" instead; the sources stay in facts.json.`);
      // no "template:" in the script: take the genre's first template the last 3 videos did not use (fixed once chosen)
      if (!m.template && !o.template) {
        const prev = fs.existsSync(path.join(root, "brief.json")) ? JSON.parse(fs.readFileSync(path.join(root, "brief.json"), "utf-8")).theme?.template : undefined;
        const pick = prev || scriptTemplate(m, recentTemplates(root));
        if (pick) {
          m.template = pick;
          log("BRIEF", `template "${pick}" (genre ${m.genre || "?"}; the last videos used ${recentTemplates(root).join(", ") || "nothing yet"})`);
        }
      }
      st = new RunState(root, m.topic);
      const draftFile = path.join(root, "brief.draft.json");
      let draft: Brief;
      if (fs.existsSync(draftFile)) {
        draft = JSON.parse(fs.readFileSync(draftFile, "utf-8"));
        st.stage("research", "skipped", { reason: "brief.draft.json exists (delete it to research again)" });
      } else if (/^(off|no|false)$/i.test(m.research || "")) {
        draft = bareDraft(script, o.channel, o.host);
        st.stage("research", "skipped", { reason: "research: off" });
      } else {
        st.stage("research", "running");
        log("RESEARCH", `Collecting coverage for "${m.topic}" (headlines, feed, extra pictures)`);
        try {
          const r: Research = fs.existsSync(path.join(root, "research.json")) ? JSON.parse(fs.readFileSync(path.join(root, "research.json"), "utf-8")) : await research(m.topic, m.symbol, m.category || "movie");
          fs.writeFileSync(path.join(root, "research.json"), JSON.stringify(r, null, 2));
          draft = writeBrief(r, { channel: o.channel, host: o.host, template: undefined, variant: o.variant });
          st.stage("research", "done", { articles: r.articles.length });
        } catch (e) {
          log("RESEARCH", `research failed (${e instanceof Error ? e.message.slice(0, 80) : e}); going on with the script alone`);
          draft = bareDraft(script, o.channel, o.host);
          st.stage("research", "failed", { error: String(e).slice(0, 200), fallback: "script only" });
        }
      }
      fs.writeFileSync(draftFile, JSON.stringify(draft, null, 2));
      st.stage("brief", "running");
      const formats = o.formats && o.formats.length ? o.formats : ["long", "short"];
      const keepStyle = (f: string, b: Brief) => {
        // the look stays the same across re-runs (so finished render chunks are reused) unless --variant is given
        const old = fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, "utf-8")) as Brief) : null;
        b.style = !o.variant && old?.style ? old.style : makeStyle(`${b.topic}|${b.format}|${o.variant ?? ""}`, b.theme.accent);
      };
      const long = applyScript(script, draft, "long");
      const lf = path.join(root, "brief.json");
      keepStyle(lf, long);
      fs.writeFileSync(lf, JSON.stringify(long, null, 2));
      if (formats.includes("long")) editions.push({ brief: long, file: lf });
      if (formats.includes("short")) {
        const sb = script.short ? applyScript(script, draft, "short") : makeShort(long, "short", Number(m.short_length) || 60);
        const sf2 = path.join(root, "brief.short.json");
        keepStyle(sf2, sb);
        fs.writeFileSync(sf2, JSON.stringify(sb, null, 2));
        editions.push({ brief: sb, file: sf2 });
      }
      if (!o.langs.includes("en")) editions.length = 0;
      if (o.langs.includes("hi")) {
        // Hindi editions of a master script: the hindi-adapter's Hinglish cache (.translate-cache.hinglish.json) is used first
        st.stage("translate", "running");
        const cf = path.join(root, ".translate-cache.json");
        const hi = await toHindi(long, cf);
        const hf = path.join(root, "brief.hi.json");
        keepStyle(hf, hi);
        fs.writeFileSync(hf, JSON.stringify(hi, null, 2));
        if (formats.includes("long")) editions.push({ brief: hi, file: hf });
        if (formats.includes("short")) {
          const en = JSON.parse(fs.readFileSync(path.join(root, "brief.short.json"), "utf-8")) as Brief;
          const hs = await toHindi(en, cf);
          const hsf = path.join(root, "brief.hi.short.json");
          keepStyle(hsf, hs);
          fs.writeFileSync(hsf, JSON.stringify(hs, null, 2));
          editions.push({ brief: hs, file: hsf });
        }
        st.stage("translate", "done");
        log("BRIEF", `Hindi edition(s) → brief.hi.json${formats.includes("short") ? " + brief.hi.short.json" : ""}`);
      }
      st.stage("brief", "done", { template: long.theme.template, sections: long.sections.length, short: !!script.short });
      log("BRIEF", `script → brief.json (${long.sections.length} sections)${formats.includes("short") ? " + brief.short.json" : ""}, template "${long.theme.template}"`);
      fetchSceneLinks(script, root, PYTHON);
    } else if (o.brief) {
      let bf = path.resolve(expandHome(o.brief));
      {
        // a brief in a run folder (old runs) is read from the run's work dir (news plan §13)
        const RF = require("./runfolder.js") as typeof import("./runfolder.js");
        if (RF.isWorkDir(path.dirname(bf))) enterRun(path.dirname(bf));
        else if (RF.looksLikeRun(path.dirname(bf))) bf = path.join(enterRun(path.dirname(bf)), path.basename(bf));
      }
      const b: Brief = JSON.parse(fs.readFileSync(bf, "utf-8"));
      if (o.variant || !b.style) {
        restyle(b, `${b.topic}|${b.date}|${b.theme.template}|${o.variant ?? ""}`);
        if (b.format === undefined || b.format === "long") fs.writeFileSync(bf, JSON.stringify(b, null, 2));
      }
      root = path.dirname(bf);
      st = new RunState(root, b.topic);
      const want = (o.formats || []).filter((f) => f === "short" || f === "reel") as Array<"short" | "reel">;
      if ((b.format || "long") === "long" && want.length) {
        // cut Shorts / Reels from an existing long brief
        if (o.formats!.includes("long")) editions.push({ brief: b, file: bf });
        for (const f of want) {
          const sb = makeShort(b, f, o.length || 45);
          const sf = path.join(root, `brief.${f}.json`);
          fs.writeFileSync(sf, JSON.stringify(sb, null, 2));
          editions.push({ brief: sb, file: sf });
        }
      } else editions.push({ brief: b, file: bf });
      log("BRIEF", `Using ${bf} (${b.lang || "en"}, template "${o.template || b.theme?.template}"${o.template && o.template !== b.theme?.template ? `, not the brief's "${b.theme?.template}"` : ""})`);
    } else {
      if (!o.topic) throw new Error("--topic or --brief is required");
      const stamp = new Date().toISOString().slice(0, 10);
      fs.mkdirSync(path.resolve(expandHome(o.out || `~/Videos/${slugify(o.topic)}-${stamp}`)), { recursive: true });
      root = enterRun(path.resolve(expandHome(o.out || `~/Videos/${slugify(o.topic)}-${stamp}`)));
      st = new RunState(root, o.topic);
      st.stage("research", "running");
      log("RESEARCH", `Collecting coverage for "${o.topic}"`);
      // --research <file> re-writes the brief from saved research (no network)
      const r: Research = o.research ? JSON.parse(fs.readFileSync(path.resolve(expandHome(o.research)), "utf-8")) : await research(o.topic, o.symbol, o.category);
      fs.writeFileSync(path.join(root, "research.json"), JSON.stringify(r, null, 2));
      st.stage("research", "done", { articles: r.articles.length, market: r.quote?.symbol || null, category: r.category || "general", profile: r.profile?.label || null });

      st.stage("brief", "running");
      const en = writeBrief(r, { channel: o.channel, host: o.host, template: o.template, variant: o.variant });
      const enFile = path.join(root, "brief.json");
      fs.writeFileSync(enFile, JSON.stringify(en, null, 2));
      st.stage("brief", "done", { template: en.theme.template, sections: en.sections.length });
      log("BRIEF", `${en.sections.length} sections, template "${en.theme.template}", accent ${en.theme.accent} → brief.json`);
      const formats = o.formats && o.formats.length ? o.formats : ["long"];
      if (o.langs.includes("en") && formats.includes("long")) editions.push({ brief: en, file: enFile });
      for (const f of ["short", "reel"] as const) {
        if (!o.langs.includes("en") || !formats.includes(f)) continue;
        const sb = makeShort(en, f, o.length || 45);
        const sf = path.join(root, `brief.${f}.json`);
        fs.writeFileSync(sf, JSON.stringify(sb, null, 2));
        log("BRIEF", `${f === "short" ? "YouTube Short" : "Reel"} (${sb.length}s target, ${sb.sections.length} beats) → brief.${f}.json`);
        editions.push({ brief: sb, file: sf });
      }
      if (o.langs.includes("hi")) {
        st.stage("translate", "running");
        const hi = await toHindi(en, path.join(root, ".translate-cache.json"));
        const hiFile = path.join(root, "brief.hi.json");
        fs.writeFileSync(hiFile, JSON.stringify(hi, null, 2));
        st.stage("translate", "done");
        log("BRIEF", "Hindi edition → brief.hi.json");
        if (formats.includes("long")) editions.push({ brief: hi, file: hiFile });
        // Hindi Shorts / Reels: the same beats as the English cut, translated (translation cache is shared)
        for (const f of ["short", "reel"] as const) {
          if (!formats.includes(f)) continue;
          const shb = await toHindi(makeShort(en, f, o.length || 45), path.join(root, ".translate-cache.json"));
          const shf = path.join(root, `brief.hi.${f}.json`);
          fs.writeFileSync(shf, JSON.stringify(shb, null, 2));
          log("BRIEF", `Hindi ${f} → brief.hi.${f}.json`);
          editions.push({ brief: shb, file: shf });
        }
      }
    }

    // --template <t> on a brief made for another template: that template gets a look (style) of its own instead of
    // reusing the saved one, so premiere / marquee / binge / faceoff renders of one brief don't come out the same
    for (const e of editions) {
      if (!o.template || !e.brief.theme || e.brief.theme.template === o.template) continue;
      e.brief.theme.template = o.template;
      if (!o.variant) e.brief.style = makeStyle(`${e.brief.topic}|${e.brief.format || "long"}|${o.template}`, e.brief.theme.accent);
    }
    if (!editions.length) throw new Error("No edition to render (Hindi is paused; use --lang en or add --hindi)");
    if (script) {
      const lb = (editions.find((e) => (e.brief.format || "long") === "long") || editions[0]).brief;
      const issues = [...checkOriginality(lb, script.meta, root), ...checkAnchors(script)];
      st.stage("originality", "done", { ok: !issues.length, issues });
    }
    st.stage("images", "running");
    const od = script ? ownerDir(root, script.meta) : null;
    if (od) log("IMAGES", `owner pictures: ${od} (they win over searched pictures)`);
    let img = resolveImages(root, editions[0].brief, { auto: o.images, refresh: o.refreshImages, allowWeb: o.allowWebImages, ownerDir: od });
    // news plan §8.3: Openverse is the second free source for what Commons did not give
    const still = Object.keys(editions[0].brief.images || {}).filter((k) => !img.images[k] && !editions[0].brief.images[k].owner && !drawnSlot(editions[0].brief.images[k]));
    if (o.images && still.length) {
      const got = await fillFromOpenverse(root, editions[0].brief.images, still, script ? storyPeople(script) : []).catch(() => [] as string[]);
      if (got.length) {
        log("IMAGES", `Openverse filled picture(s) ${got.join(", ")}`);
        img = resolveImages(root, editions[0].brief, { auto: false, refresh: false, allowWeb: o.allowWebImages, ownerDir: od });
      }
    }
    img.needs.forEach((n) =>
      st!.need({ id: `image:${n.slot}`, kind: "image", severity: n.status === "review" ? "required" : "optional", file: n.file, message: n.message, suggestion: n.suggestion })
    );
    if (script) {
      // generic picture slots of the theme (cover, end card) fall back to the script's pictures
      const sc = script.images.map((i) => i.n).filter((n) => img.images[n]);
      const alias: Record<string, string | undefined> = { story: script.meta.cover || sc[0], topic: script.meta.end_image || sc[1] || sc[0], logo: script.meta.logo };
      for (const [k, n] of Object.entries(alias)) if (n && img.images[n] && !img.images[k]) img.images[k] = img.images[n];
      const md = writeImageSheet(script, root, editions.map((e) => e.brief), img.images);
      const missing = (md.match(/❌/g) || []).length;
      log("IMAGES", `scene pictures: ${script.images.length - missing}/${script.images.length} ready → images/IMAGES.md`);
      if (missing) st.need({ id: "images:scenes", kind: "image", severity: "optional", file: "images/IMAGES.md", message: `${missing} scene picture(s) missing; drop them in images/ as <number>.jpg and re-run` });
    }
    st.stage("images", "done", { filled: Object.keys(img.images).length });
    // news plan §7.2/§8.5: pageviews hero, scoring, contact sheet → index.md ## Images; the hero line follows it
    if (script && script.images.length) {
      try {
        const pk = await pickImages(root);
        log("IMAGES", `pick-images ${pk.verdict}: hero ${pk.hero || "—"} (${pk.ranked.map((r) => `${r.name} ${r.views}`).join(", ") || "no pageviews"}); ${pk.problems.length} note(s) → index.md ## Images`);
        if (pk.hero && pk.heroSlots.length) for (const e of editions) e.brief.hero = `${pk.hero} | ${pk.heroSlots.join(", ")}`;
      } catch (e) {
        log("WARN", `pick-images did not run (${e instanceof Error ? e.message.slice(0, 160) : e})`);
      }
    }
    // Pip's Street: one seeded, history-checked look per video (world, time of day, palette from the hero picture,
    // fonts, signs, Pip's outfit), shared by the long video and the Short, logged in ~/Videos/_history.md
    if (editions.some((e) => e.brief.theme?.template === "street")) {
      const heroKey = (script && (script.meta.cover || script.images.map((i) => i.n).find((n) => img.images[n]))) || "story";
      const hero = img.images[heroKey] ? path.join(root, img.images[heroKey].src) : null;
      const b0 = editions[0].brief;
      const sth = themeForRun(root, { topic: b0.topic, date: (script && script.meta.date) || new Date().toISOString().slice(0, 10), genre: (script && (script.meta.genre || script.meta.category)) || b0.theme?.category, heroImage: hero, fresh: !!o.variant });
      for (const e of editions) if (e.brief.theme?.template === "street") e.brief.theme = { ...e.brief.theme, street: sth, accent: sth.palette.accent } as Brief["theme"];
      log("THEME", `street: ${sth.world}, ${sth.time}, ${sth.fonts.head}/${sth.fonts.body}, ${sth.sign} signs, Pip in ${sth.outfit}`);
    }

    for (const e of editions) {
      const v = validateBrief(e.file);
      if (!v.ok) {
        st.stage(`validate:${e.brief.lang}`, "failed", { errors: v.errors });
        throw new Error(`brief invalid (${path.basename(e.file)}): ${v.errors.map((x) => `${x.path}: ${x.msg}`).join("; ")}`);
      }
      st.stage(`validate:${e.brief.lang}`, "done", { warnings: v.warnings });
    }

    if (o.briefOnly) {
      st.finish(true);
      log("DONE", `Brief ready in ${root}. Edit brief.json / drop pictures in images/, then run with --brief.`);
      return { root, videos: [] as string[] };
    }

    const videos: string[] = [];
    for (const e of editions) videos.push(await renderEdition(e.brief, root, img.images, img.credits, o, st));
    st.finish(true);
    log("DONE", `${videos.filter(Boolean).length} video(s) in ${Math.round((Date.now() - t0) / 1000)}s → ${root}`);
    return { root, videos };
  } catch (e) {
    st?.finish(false, e instanceof Error ? e.message : String(e));
    throw e;
  }
}

/** Templates whose own 9:16 layout is kept for Shorts/Reels (QA-passed). Override with BRIEF_OWN_VERTICAL=a,b. */
const OWN_VERTICAL = ["premiere", "streamer", "trader", "broadcast", "cover", "kids", "kidsbook", "street"];

async function renderEdition(brief: Brief, root: string, images: Record<string, ResolvedImage>, credits: string[], o: Options, st: RunState): Promise<string> {
  const fmt = brief.format || "long";
  const vertical = fmt === "short" || fmt === "reel";
  const lang = brief.lang || "en";
  const ed = vertical ? `${lang}-${fmt}` : lang;
  // an old script whose theme was deleted must not quietly come out in another look
  if (brief.theme?.template && !TEMPLATES.includes(brief.theme.template)) throw new Error(`no theme "${brief.theme.template}". Used themes are deleted; to bring one back: git checkout all-old-themes -- video-engine/template/classic/themes/${brief.theme.template} (some also need their font from the same tag)`);
  if (!brief.theme?.template) brief.theme = { ...(brief.theme || {}), template: "workspace" } as Brief["theme"];
  // the original templates (template/classic, commit 7720593) run on their own core, exactly as they were
  const classic = brief.theme.engine === "classic" || classicTemplate(brief.theme.template);
  if (classic) brief.theme = { ...brief.theme, engine: "classic" };
  // a genre skin may pin parts of the look (theme.json "style": frames, emphasis, motion…) so it reads as its own theme
  const preset = classic ? null : themeFiles(brief.theme.template).meta?.style;
  if (preset && brief.style) brief.style = { ...brief.style, ...preset };
  const dir = path.join(root, ed);
  const size = vertical ? { w: 1080, h: 1920 } : { w: 1920, h: 1080 };
  if (vertical && classic) {
    // every film theme draws its own 9:16
    if (!fs.readFileSync(classicThemeJs(brief.theme.template), "utf-8").includes("K.VERTICAL")) throw new Error(`theme "${brief.theme.template}" has no upright layout: its theme.js must handle K.VERTICAL`);
  } else if (vertical) {
    // Shorts / Reels run on the shared 9:16 engine ("vertical": safe zones, karaoke captions, mascot pod), dressed
    // in the source template's skin. Only templates whose own 9:16 layout passed QA keep it (OWN_VERTICAL).
    const own = (process.env.BRIEF_OWN_VERTICAL || OWN_VERTICAL.join(",")).split(",").map((x) => x.trim());
    const tfs = themeFiles(brief.theme.template);
    const hasOwn = fs.readFileSync(tfs.js, "utf-8").includes("K.VERTICAL");
    // a genre theme may ask for the shared engine in its own skin (theme.json "vertical": "shared") over its base's 9:16
    const shared = tfs.meta?.vertical === "shared";
    if (brief.theme.template !== "vertical" && (shared || !(hasOwn && (own.includes(brief.theme.template) || own.includes(tfs.base))))) {
      log("TEMPLATE", `9:16 on the shared vertical engine in the "${brief.theme.template}" skin`);
      brief.theme = { ...brief.theme, skin: brief.theme.template, template: "vertical" };
    }
  }
  fs.mkdirSync(dir, { recursive: true });
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "brief-job-"));
  let ok = false;
  try {
    st.stage(`voice:${ed}`, "running");
    const voice = o.voices[lang];
    const lines = allLines(brief);
    const own = ownVoice(root);
    if (own) for (const l of lines) delete (l as any).say; // a real recording: looked up by the caption's own words, no "rupees" / "percent" spelling
    log("VOICE", `[${ed}] ${lines.length} lines with ${own ? `the owner's recording ${own}` : voice}`);
    // kids channel: its own slower, warmer preset (director.ts "<lang>-kids")
    const prof = (brief.kids && VOICE_PROFILES[`${lang}-kids`]) || VOICE_PROFILES[lang] || VOICE_PROFILES.en;
    const pct = (n: number) => `${n >= 0 ? "+" : ""}${n}%`;
    const base = vertical ? o.rates[`${lang}-short`] || pct(prof.short) : o.rates[lang] || pct(prof.long);
    // fix plan step 2: speak, build every pause to plan with room tone, align the words (faster-whisper), place the
    // lines, MEASURE every pause in the placed voice track and gate it (redo max 2 times, then stop: no render
    // without a passing <ed>/voice/gaps.json). The Short's trimming happens inside, so the gate sees the final timeline.
    const limit = Math.min(MAX_SHORT, (brief.length || 45) + 4);
    const placed = voiceWithGaps({
      brief,
      lines,
      voiceDir: path.join(dir, "voice"),
      edition: ed,
      lang,
      synth: (gapFix) => synthesize(brief, lines, path.join(dir, "voice"), { voice, rate: base, lang, maxPause: prof.maxPause, gapFix, own }),
      build: (cl) => {
        let t = buildTimeline(brief, cl, o.fps);
        if (vertical && !brief.scripted) while (t.duration > limit && trimShort(brief)) t = buildTimeline(brief, cl, o.fps);
        return t;
      },
    });
    const clips = placed.clips;
    // listen back: every line transcribed and compared with the script (report only)
    const heard = own ? null : checkVoice(lines, clips, path.join(dir, "voice"));
    if (heard) {
      if (heard.ok) log("VOICE", `[${ed}] check: every line heard as written, ${heard.wpm} words/min`);
      else for (const f of heard.flagged) log("WARN", `[${ed}] voice check: ${f.id} ${Math.round(f.wer * 100)}% off${f.missing.length ? `, not heard: "${f.missing.join(" ")}"` : ""}${f.repeated.length ? `, said twice: "${f.repeated.join(" ")}"` : ""} (see ${ed}/voice/report.json; delete that line's entry in voice/cache.json to re-voice it)`);
    }
    st.stage(`voice:${ed}`, "done", { lines: lines.length, ...(heard ? { check: heard.ok ? "ok" : `${heard.flagged.length} flagged`, wpm: heard.wpm } : {}) });

    const tl = placed.tl;
    if (vertical) {
      // never longer than the target (+ a little air), and never over 90 s (trimmed inside voiceWithGaps)
      const bfile = lang === "en" ? `brief.${fmt}.json` : `brief.${lang}.${fmt}.json`;
      // a master script's sections are the author's promise (the hook sets up the last one): keep them all and only warn
      if (brief.scripted) {
        if (tl.duration > limit) log("WARN", `[${ed}] ${tl.duration.toFixed(0)}s, over short_length ${brief.length}s; kept every section (raise short_length or cut lines in script.md)`);
      }
      if (tl.duration > MAX_SHORT) throw new Error(`${fmt} is ${tl.duration.toFixed(0)}s, over the ${MAX_SHORT}s limit; shorten the lines in ${bfile}`);
      // a picture for every spoken line, a new one every ~3 s on long lines (src/shortpics.ts → line.pics)
      const shots = assignShortPictures(brief, tl, images);
      log("IMAGES", `[${ed}] ${shots} picture shots over ${new Set(allLines(brief).flatMap((l: any) => l.pics || [])).size} different pictures`);
      fs.writeFileSync(path.join(root, bfile), JSON.stringify(brief, null, 2));
    }
    fs.writeFileSync(path.join(dir, "timeline.json"), JSON.stringify(tl, null, 2));
    log("TIMELINE", `[${ed}] ${tl.duration.toFixed(1)}s, template "${brief.theme.template}"`);
    writeProject(dir, brief, tl, "audio.m4a", images, root);
    const html = path.join(dir, "index.html");

    // resume: every stage below is keyed by what it was made from; unchanged work is reused on a re-run
    const resume = path.join(dir, ".resume");
    fs.mkdirSync(resume, { recursive: true });
    const saved = (name: string) => (fs.existsSync(path.join(resume, name)) ? JSON.parse(fs.readFileSync(path.join(resume, name), "utf-8")) : null);
    const save = (name: string, v: unknown) => fs.writeFileSync(path.join(resume, name), JSON.stringify(v));
    const stillsDir = path.join(dir, "stills");
    const prevCheck = saved("check.json");
    let pageKey = projectKey(dir, size);
    const checkDone = !!(prevCheck && prevCheck.key === pageKey && fs.existsSync(path.join(stillsDir, "00-hook-a.png")));
    st.stage(`check:${ed}`, checkDone ? "skipped" : "running", checkDone ? { reason: "page unchanged since the last check" } : undefined);
    if (!checkDone) {
      rmrf(stillsDir);
      fs.mkdirSync(stillsDir, { recursive: true });
    }
    const B = tl.blocks;
    const mid = (id: string, f = 0.5) => B[id].start + (B[id].end - B[id].start) * f;
    const stills = stillPlan(brief, tl, vertical);
    if (!checkDone) {
      await waitForRoom("check", { minMemGB: 2 });
      log("CHECK", `[${ed}] Loading page, collecting cues and stills`);
    }
    const probes: number[] = [];
    // sample the settled parts of every scene (camera moves and page turns at scene edges are skipped)
    const inTransition = (t: number) => Object.values(B).some((b) => (t > b.start - 0.3 && t < b.start + 1.8) || (t > b.end - 1.7 && t < b.end + 0.3));
    for (let t = (B.boot ? B.boot.start : B.hook.end) + 0.5; t < tl.duration - 1; t += vertical ? 1.5 : 2.5) if (!inTransition(t)) probes.push(+t.toFixed(2));
    // the moment the prompt is fully typed and the button gets pressed (long prompts used to run under the button)
    const typed = (B.workspace?.typing || []).slice(-1)[0];
    if (typed) probes.push(+(typed + 0.05).toFixed(2), +(typed + 0.6).toFixed(2));
    let { cues, qa } = checkDone ? { cues: prevCheck.cues, qa: prevCheck.qa } : await inspect(html, stills.map(([n, t]) => ({ t, file: path.join(stillsDir, `${n}.png`) })), probes, size);
    let nIssues = qa.reduce((a: number, x: { issues: unknown[] }) => a + x.issues.length, 0);
    // No overlaps, no clipped text: when the layout check finds problems, re-roll the visual style of this video
    // (positions, grid, frames, density, type scale; never the words, order or voice) and keep the cleanest look.
    const retries = Number(process.env.BRIEF_QA_RETRIES ?? 2);
    if (!checkDone && nIssues && brief.style && retries > 0) {
      const original = brief.style;
      let best = { style: original, n: nIssues, cues, qa };
      for (let k = 1; k <= retries && best.n > 0; k++) {
        brief.style = makeStyle(`${original.seed}|qa${k}`, brief.theme?.accent || "#2258e5");
        // keep the section transitions of the story; only the look is re-rolled
        writeProject(dir, brief, tl, "audio.m4a", images, root);
        const r = await inspect(html, stills.map(([n, t]) => ({ t, file: path.join(stillsDir, `${n}.png`) })), probes, size);
        const n = r.qa.reduce((a, x) => a + x.issues.length, 0);
        log("CHECK", `[${ed}] re-rolled look ${brief.style.variant}: ${n} issue(s) (was ${best.n})`);
        if (n < best.n) best = { style: brief.style, n, cues: r.cues, qa: r.qa };
      }
      if (brief.style !== best.style) {
        brief.style = best.style;
        writeProject(dir, brief, tl, "audio.m4a", images, root);
        // stills belong to the kept look
        const r = await inspect(html, stills.map(([n, t]) => ({ t, file: path.join(stillsDir, `${n}.png`) })), probes, size);
        best = { ...best, cues: r.cues, qa: r.qa, n: r.qa.reduce((a, x) => a + x.issues.length, 0) };
      }
      ({ cues, qa } = best);
      nIssues = best.n;
      if (brief.style !== original) {
        const bf = !vertical ? (lang === "en" ? "brief.json" : `brief.${lang}.json`) : lang === "en" ? `brief.${fmt}.json` : `brief.${lang}.${fmt}.json`;
        fs.writeFileSync(path.join(root, bf), JSON.stringify(brief, null, 2));
      }
    }
    fs.writeFileSync(path.join(dir, "qa.json"), JSON.stringify(qa, null, 2));
    if (nIssues)
      st.need({ id: `layout:${ed}`, kind: "review", severity: "optional", lang, file: `${ed}/qa.json`, message: `LAYOUT CHECK: ${nIssues} possible text overlap/clipping spots; see ${ed}/qa.json and the matching stills` });
    pageKey = projectKey(dir, size);
    if (!checkDone) {
      save("check.json", { key: pageKey, cues, qa });
      st.stage(`check:${ed}`, "done", { stills: stills.length, layoutIssues: nIssues });
    }
    log("CHECK", `[${ed}] layout check: ${nIssues} issue(s)${checkDone ? " (unchanged, reused)" : ""}`);

    const audio = path.join(dir, "audio.m4a");
    const cs = clipSounds(cues, root), sceneHeard = (o.sfx ? sceneSounds(brief, tl, root) : []).filter((c) => !cs.level || !/\/b\d+\.wav$/.test(c.type));
    const song = /^music_first:\s*1/m.test(fs.existsSync(path.join(root, "script.md")) ? fs.readFileSync(path.join(root, "script.md"), "utf-8") : ""); // a film without a voice: the song leads
    const audioKey = hashOf([pageKey, song && o.music ? `song2|${fs.statSync(o.music).mtimeMs}` : "", JSON.stringify(cs), ...cs.cues.filter((c) => c.low).map((c) => String(fs.statSync(c.type.slice(5)).mtimeMs)), String(o.sfx), String(o.music || ""), String(o.bed !== false), voiceSig(path.join(dir, "voice")), ...sceneHeard.map((c) => `${c.t}|${c.type}|${c.gain}|${c.len}|${fs.existsSync(c.type.slice(5)) ? fs.statSync(c.type.slice(5)).mtimeMs : 0}`)]);
    const audioDone = fs.existsSync(audio) && saved("audio.json")?.key === audioKey;
    st.stage(`audio:${ed}`, audioDone ? "skipped" : "running");
    const ti = brief.sections.findIndex((s) => s.kind === "twist");
    const twistAt = ti >= 0 ? B[`sec-${ti}`].lines[1]?.start ?? B[`sec-${ti}`].start : undefined;
    // kids: the template schedules every sound itself (pop, sparkle, drumroll…); the news reaction layer stays off
    // film themes have their own soft or recorded sounds: no bass hits, cash tills or pops, only the theme's own soft sounds
    const reactions = soundDesign(brief, tl, cues, { level: o.sfx && !brief.kids && !QUIET_THEMES.includes(brief.theme?.template ?? "") ? "full" : "off", music: !!o.music });
    // real recordings the script asks for ([sound wind 0.5]), from RUN/sounds/
    const scene = o.sfx ? sceneSounds(brief, tl, root) : [];
    if (scene.length) log("AUDIO", `[${ed}] ${scene.length} scene sound(s): ${[...new Set(scene.map((c) => path.basename(c.type, ".wav")))].join(", ")}`);
    fs.writeFileSync(path.join(dir, "sound.json"), JSON.stringify({ page: cues.length, reactions, scene }, null, 1));
    if (!audioDone) {
      mixAudio(tl, [...cs.cues, ...reactions, ...sceneHeard], work, audio, { sfx: o.sfx, music: o.music, bed: o.bed !== false, twistAt: brief.kids ? undefined : twistAt, bright: !!brief.kids, song });
      save("audio.json", { key: audioKey });
      st.stage(`audio:${ed}`, "done");
    } else log("AUDIO", `[${ed}] mix unchanged, reused`);

    // publishing kit: thumbnail + title/description/tags
    // click-first thumbnails (A/B/C); fall back to a still if the browser step fails
    let thumbs: string[] = [];
    const thumbKey = hashOf([pageKey, JSON.stringify(brief.thumbText || []), JSON.stringify(brief.titleVariants || [])]);
    const prevThumb = saved("thumbs.json");
    try {
      if (prevThumb?.key === thumbKey && prevThumb.files.every((f: string) => fs.existsSync(path.join(dir, f)))) thumbs = prevThumb.files;
      else {
        thumbs = await makeThumbnails(brief, dir, images, root, vertical);
        save("thumbs.json", { key: thumbKey, files: thumbs });
      }
    } catch (e) {
      log("THUMB", `designed thumbnail failed (${e instanceof Error ? e.message.slice(0, 80) : e}); using a still`);
      sh(FFMPEG, ["-y", "-v", "error", "-i", path.join(stillsDir, "00-hook-b.png"), "-vf", vertical ? "scale=720:1280" : "scale=1280:720", "-q:v", "3", path.join(dir, "thumbnail.jpg")]);
      thumbs = ["thumbnail.jpg"];
    }
    const longBrief = vertical && fs.existsSync(path.join(root, lang === "en" ? "brief.json" : `brief.${lang}.json`)) ? (JSON.parse(fs.readFileSync(path.join(root, lang === "en" ? "brief.json" : `brief.${lang}.json`), "utf-8")) as Brief) : null;
    const yt = youtubeMeta(brief, tl, credits, voiceCredit(path.join(dir, "voice")), longBrief && (longBrief.format || "long") === "long" ? longBrief.title : null);
    fs.writeFileSync(path.join(dir, "youtube.json"), JSON.stringify(yt, null, 2));
    fs.writeFileSync(path.join(dir, "title.txt"), yt.title + "\n");
    if (yt.titleVariants?.length) fs.writeFileSync(path.join(dir, "titles.txt"), yt.titleVariants.map((t, k) => `${"ABC"[k]}: ${t}`).join("\n") + `\n\nThumbnails: ${thumbs.join(", ")}\n`);
    fs.writeFileSync(path.join(dir, "description.txt"), yt.description + "\n");
    fs.writeFileSync(path.join(dir, "tags.txt"), yt.tags.join(", ") + "\n");
    yt.needs.forEach((n, k) => st.need({ id: `youtube:${ed}:${k}`, kind: "title", severity: n.startsWith("TITLE REQUIRED") ? "required" : "optional", lang, file: `${ed}/youtube.json`, message: n }));
    st.output(ed, { html: path.relative(root, html), youtube: `${ed}/youtube.json`, thumbnail: `${ed}/thumbnail.jpg`, duration: tl.duration });

    if (o.previewOnly) {
      st.stage(`render:${ed}`, "skipped");
      log("PREVIEW", `[${ed}] open ${html}`);
      ok = true;
      return "";
    }
    // news plan §0/§12: the full render starts only after the layout check and the shot-list check both PASS
    if (!brief.kids) {
      const lay = await checkLayoutEdition(dir, { edition: ed, framesDir: path.join(cacheDirFor(root), "frames") });
      const shots = await checkShotsEdition(dir, { edition: ed, runDir: root });
      const bad = [
        ...lay.scenes.filter((x) => x.verdict === "FAIL").map((x) => `layout ${x.scene}`),
        ...shots.rules.filter((x) => x.verdict === "FAIL").map((x) => `shot list ${x.id}: ${x.measured}`),
      ];
      st.stage(`gate:${ed}`, bad.length ? "failed" : "done", { layout: lay.verdict, shots: shots.verdict, fails: bad.slice(0, 20) });
      // BRIEF_SKIP_GATE=1: the owner's per-run override; the failures are logged as WARN and the render goes on
      if (bad.length && process.env.BRIEF_SKIP_GATE === "1") log("WARN", `[${ed}] check-layout / shot list FAIL (${bad.length}) skipped (BRIEF_SKIP_GATE=1): ${bad.slice(0, 6).join("; ")}${bad.length > 6 ? " …" : ""}`);
      else if (bad.length)
        throw new Error(`[${ed}] full render blocked: check-layout / shot list FAIL (${bad.length}): ${bad.slice(0, 6).join("; ")}${bad.length > 6 ? " …" : ""}. Fix the input and run \`video-maker check-layout ${root}\`; --preview-only still works.`);
      if (!bad.length) log("CHECK", `[${ed}] layout + shot list PASS: full render allowed`);
    }
    const video = path.join(dir, "video.mp4");
    const videoKey = hashOf([pageKey, audioKey, String(o.fps)]);
    if (fs.existsSync(video) && saved("video.json")?.key === videoKey) {
      st.stage(`render:${ed}`, "skipped", { reason: "video.mp4 is up to date" });
      st.output(ed, { video: `${ed}/video.mp4` });
      log("VIDEO", `[${ed}] ${video} is up to date (nothing changed); delete ${ed}/.resume to force a render`);
      ok = true;
      return video;
    }
    await waitForRoom("render", { minMemGB: 3 });
    const workers = safeWorkers(o.workers);
    st.stage(`render:${ed}`, "running", { frames: Math.round(tl.duration * o.fps), workers });
    log("RENDER", `[${ed}] ${Math.round(tl.duration * o.fps)} frames on ${workers} worker(s)`);
    // finished 10 s chunks survive a crash/restart in .resume/frames-<page>; older pages' chunks are dropped
    const frameDir = path.join(resume, `frames-${hashOf([pageKey, String(o.fps)]).slice(0, 12)}`);
    for (const f of fs.readdirSync(resume)) if (f.startsWith("frames-") && path.join(resume, f) !== frameDir) rmrf(path.join(resume, f));
    const silent = await renderFrames(html, tl.duration, o.fps, work, workers, size, frameDir);
    sh(FFMPEG, ["-y", "-v", "error", "-i", silent, "-i", audio, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "copy", "-shortest", "-movflags", "+faststart", video]);
    const dur = mediaDuration(video);
    if (dur < tl.duration - 1) throw new Error(`video shorter than expected (${dur}s)`);
    st.stage(`render:${ed}`, "done", { seconds: +dur.toFixed(1) });
    save("video.json", { key: videoKey });
    rmrf(frameDir);
    st.output(ed, { video: `${ed}/video.mp4` });
    log("VIDEO", `[${ed}] ${video}  ${dur.toFixed(1)}s  ${(fs.statSync(video).size / 1e6).toFixed(1)} MB`);
    ok = true;
    return video;
  } catch (e) {
    st.stage(`render:${ed}`, "failed", { error: e instanceof Error ? e.message : String(e) });
    throw e;
  } finally {
    if (ok) rmrf(work);
    else log("FAILED", `work files kept at ${work}`);
  }
}

/** Fingerprint of a built page: everything the browser loads (markup, data, scripts, styles) + the frame size. */
function projectKey(dir: string, size: { w: number; h: number }): string {
  const h = crypto.createHash("sha1");
  // every script and style beside the page and in assets/ (pip.js, wow.js, three.js …): a change in one of them that is not seen here
  // would bring back old frames (1 Jan 2027: Pip was fixed, the finished Short still showed the old one)
  const list = (d: string) => (fs.existsSync(path.join(dir, d)) ? fs.readdirSync(path.join(dir, d)).filter((f) => /\.(js|css|html)$/.test(f)).sort().map((f) => path.join(d, f)) : []);
  for (const f of [...list("."), ...list("assets")]) h.update(f).update(fs.readFileSync(path.join(dir, f)));
  return h.update(`${size.w}x${size.h}`).digest("hex");
}
function hashOf(parts: string[]): string {
  return crypto.createHash("sha1").update(parts.join("\u0000")).digest("hex");
}
/** the narration as recorded (voice/cache.json), so a re-voiced line re-mixes the audio */
function voiceSig(dir: string): string {
  const f = path.join(dir, "cache.json");
  return fs.existsSync(f) ? crypto.createHash("sha1").update(fs.readFileSync(f)).digest("hex") : "";
}

/** The stills the layout check saves (and design-check measures): name and time in seconds, per format. */
export function stillPlan(brief: Brief, tl: Timeline, vertical: boolean): Array<[string, number]> {
  const B = tl.blocks;
  const mid = (id: string, f = 0.5) => B[id].start + (B[id].end - B[id].start) * f;
  const hook2 = B.hook.lines[1];
  if (brief.kids) {
    // kids: hello, every beat at its reveal (or its middle), the goodbye
    const at = (i: number) => {
      const b = B[`sec-${i}`];
      const rev = (b.lines.find((l) => /(^|-)reveal-\d+$/.test(l.id)) || b.lines.find((l) => /(^|-)name-\d+$/.test(l.id))) || b.lines[2] || b.lines[1];
      return rev ? Math.min(b.end - 0.2, rev.end + 0.3) : mid(`sec-${i}`, 0.6);
    };
    return [
      ["00-hook-a", mid("hook", 0.35)],
      ["00-hook-b", mid("hook", 0.8)],
      ...brief.sections.flatMap((s, i) => {
        const b = B[`sec-${i}`];
        const ask = b.lines.find((l) => /(^|-)ask-\d+$/.test(l.id));
        const out: Array<[string, number]> = [];
        if (ask) out.push([`${String(1 + i).padStart(2, "0")}-${s.id}-wait`, ask.end + 1.2]);
        else out.push([`${String(1 + i).padStart(2, "0")}-${s.id}-in`, b.start + 1.0]);
        out.push([`${String(1 + i).padStart(2, "0")}-${s.id}`, at(i)]);
        return out;
      }),
      ...B.outro.lines.map((l, k) => [`9${k}-outro`, l.end - 0.2] as [string, number]),
      ["99-end", tl.duration - 0.6],
    ];
  }
  return vertical ? [
    ["00-hook-a", mid("hook", 0.3)],
    ["00-hook-b", hook2 ? hook2.start + 0.6 : mid("hook", 0.75)],
    ...brief.sections.map((s, i) => [`${String(1 + i).padStart(2, "0")}-${s.id}`, (B[`sec-${i}`].lines[1]?.start ?? B[`sec-${i}`].start + 1.5) + 0.8] as [string, number]),
    ...B.outro.lines.map((l, k) => [`9${k}-cta`, l.end - 0.2] as [string, number]),
    ["99-end", tl.duration - 0.6],
  ] : [
    ["00-hook-a", mid("hook", 0.2)],
    ["00-hook-b", hook2 ? hook2.start + 0.9 : mid("hook", 0.55)],
    ["00-hook-c", mid("hook", 0.85)],
    ["01-start", B.boot.start + 1.6],
    ["02-host", mid("intro", 0.4)],
    ["03-typing", (B.workspace.typing || [])[Math.floor((B.workspace.typing || []).length * 0.7)] || mid("workspace")],
    ["03b-typed", ((B.workspace.typing || []).slice(-1)[0] ?? mid("workspace")) + 0.3],
    ["04-prep", mid("prep")],
    ["05-board", B.board.end - 0.5],
    ...brief.sections.map((s, i) => [`${String(6 + i).padStart(2, "0")}-${s.id}`, (B[`sec-${i}`].lines[2]?.start ?? B[`sec-${i}`].start + 5) + 1.2] as [string, number]),
    ["90-recap", B.recap.end - 0.8],
    ["99-end", tl.duration - 1.5],
  ];
}
