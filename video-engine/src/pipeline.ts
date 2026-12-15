import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { research, Research } from "./research.js";
import { Brief, writeBrief, allLines, TEMPLATES } from "./brief.js";
import { toHindi } from "./translate.js";
import { synthesize } from "./voice.js";
import { buildTimeline } from "./schedule.js";
import { writeProject } from "./project.js";
import { resolveImages, ResolvedImage } from "./images.js";
import { mixAudio } from "./audio.js";
import { inspect, renderFrames } from "./capture.js";
import { youtubeMeta } from "./youtube.js";
import { RunState } from "./state.js";
import { FFMPEG, expandHome, log, mediaDuration, py, rmrf, sh, slugify } from "./util.js";

export interface Options {
  topic?: string;
  symbol?: string;
  brief?: string; // re-render an existing (possibly hand-edited) brief.json / brief.hi.json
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

  try {
    if (o.brief) {
      const bf = path.resolve(expandHome(o.brief));
      const b: Brief = JSON.parse(fs.readFileSync(bf, "utf-8"));
      if (o.template) b.theme.template = o.template;
      root = path.dirname(bf);
      st = new RunState(root, b.topic);
      editions.push({ brief: b, file: bf });
      log("BRIEF", `Using ${bf} (${b.lang || "en"}, ${b.theme?.template})`);
    } else {
      if (!o.topic) throw new Error("--topic or --brief is required");
      const stamp = new Date().toISOString().slice(0, 10);
      root = path.resolve(expandHome(o.out || `~/Videos/${slugify(o.topic)}-${stamp}`));
      fs.mkdirSync(root, { recursive: true });
      st = new RunState(root, o.topic);
      st.stage("research", "running");
      log("RESEARCH", `Collecting coverage for "${o.topic}"`);
      const r: Research = await research(o.topic, o.symbol);
      fs.writeFileSync(path.join(root, "research.json"), JSON.stringify(r, null, 2));
      st.stage("research", "done", { articles: r.articles.length, market: r.quote?.symbol || null });

      st.stage("brief", "running");
      const en = writeBrief(r, { channel: o.channel, host: o.host, template: o.template });
      const enFile = path.join(root, "brief.json");
      fs.writeFileSync(enFile, JSON.stringify(en, null, 2));
      st.stage("brief", "done", { template: en.theme.template, sections: en.sections.length });
      log("BRIEF", `${en.sections.length} sections, template "${en.theme.template}", accent ${en.theme.accent} → brief.json`);
      if (o.langs.includes("en")) editions.push({ brief: en, file: enFile });
      if (o.langs.includes("hi")) {
        st.stage("translate", "running");
        const hi = await toHindi(en, path.join(root, ".translate-cache.json"));
        const hiFile = path.join(root, "brief.hi.json");
        fs.writeFileSync(hiFile, JSON.stringify(hi, null, 2));
        st.stage("translate", "done");
        log("BRIEF", "Hindi edition → brief.hi.json");
        editions.push({ brief: hi, file: hiFile });
      }
    }

    if (!editions.length) throw new Error("No edition to render (Hindi is paused; use --lang en or add --hindi)");
    st.stage("images", "running");
    const img = resolveImages(root, editions[0].brief, { auto: o.images, refresh: o.refreshImages, allowWeb: o.allowWebImages });
    img.needs.forEach((n) =>
      st!.need({ id: `image:${n.slot}`, kind: "image", severity: n.status === "review" ? "required" : "optional", file: n.file, message: n.message, suggestion: n.suggestion })
    );
    st.stage("images", "done", { filled: Object.keys(img.images).length });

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

async function renderEdition(brief: Brief, root: string, images: Record<string, ResolvedImage>, credits: string[], o: Options, st: RunState): Promise<string> {
  const lang = brief.lang || "en";
  if (!TEMPLATES.includes(brief.theme?.template)) brief.theme = { ...(brief.theme || {}), template: "workspace" } as Brief["theme"];
  const dir = path.join(root, lang);
  fs.mkdirSync(dir, { recursive: true });
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "brief-job-"));
  let ok = false;
  try {
    st.stage(`voice:${lang}`, "running");
    const voice = o.voices[lang];
    const lines = allLines(brief);
    log("VOICE", `[${lang}] ${lines.length} lines with ${voice}`);
    const clips = synthesize(lines, path.join(dir, "voice"), voice, o.rates[lang]);
    st.stage(`voice:${lang}`, "done", { lines: lines.length });

    const tl = buildTimeline(brief, clips, o.fps);
    fs.writeFileSync(path.join(dir, "timeline.json"), JSON.stringify(tl, null, 2));
    log("TIMELINE", `[${lang}] ${tl.duration.toFixed(1)}s, template "${brief.theme.template}"`);
    writeProject(dir, brief, tl, "audio.m4a", images, root);
    const html = path.join(dir, "index.html");

    st.stage(`check:${lang}`, "running");
    const stillsDir = path.join(dir, "stills");
    rmrf(stillsDir);
    fs.mkdirSync(stillsDir, { recursive: true });
    const B = tl.blocks;
    const mid = (id: string, f = 0.5) => B[id].start + (B[id].end - B[id].start) * f;
    const hook2 = B.hook.lines[1];
    const stills: Array<[string, number]> = [
      ["00-hook-a", mid("hook", 0.2)],
      ["00-hook-b", hook2 ? hook2.start + 0.9 : mid("hook", 0.55)],
      ["00-hook-c", mid("hook", 0.85)],
      ["01-start", B.boot.start + 1.6],
      ["02-host", mid("intro", 0.4)],
      ["03-typing", (B.workspace.typing || [])[Math.floor((B.workspace.typing || []).length * 0.7)] || mid("workspace")],
      ["04-prep", mid("prep")],
      ["05-board", B.board.end - 0.5],
      ...brief.sections.map((s, i) => [`${String(6 + i).padStart(2, "0")}-${s.id}`, (B[`sec-${i}`].lines[2]?.start ?? B[`sec-${i}`].start + 5) + 1.2] as [string, number]),
      ["90-recap", B.recap.end - 0.8],
      ["99-end", tl.duration - 1.5],
    ];
    log("CHECK", `[${lang}] Loading page, collecting cues and stills`);
    const probes: number[] = [];
    // sample the settled parts of every scene (camera moves and page turns at scene edges are skipped)
    const inTransition = (t: number) => Object.values(B).some((b) => (t > b.start - 0.3 && t < b.start + 1.8) || (t > b.end - 1.7 && t < b.end + 0.3));
    for (let t = B.boot.start + 0.5; t < tl.duration - 1; t += 2.5) if (!inTransition(t)) probes.push(+t.toFixed(2));
    const { cues, qa } = await inspect(html, stills.map(([n, t]) => ({ t, file: path.join(stillsDir, `${n}.png`) })), probes);
    fs.writeFileSync(path.join(dir, "qa.json"), JSON.stringify(qa, null, 2));
    const nIssues = qa.reduce((a, x) => a + x.issues.length, 0);
    if (nIssues)
      st.need({ id: `layout:${lang}`, kind: "review", severity: "optional", lang, file: `${lang}/qa.json`, message: `LAYOUT CHECK: ${nIssues} possible text overlap/clipping spots; see ${lang}/qa.json and the matching stills` });
    st.stage(`check:${lang}`, "done", { stills: stills.length, layoutIssues: nIssues });
    log("CHECK", `[${lang}] layout check: ${nIssues} issue(s)`);

    st.stage(`audio:${lang}`, "running");
    const audio = path.join(dir, "audio.m4a");
    mixAudio(tl, cues, work, audio, { sfx: o.sfx, music: o.music });
    st.stage(`audio:${lang}`, "done");

    // publishing kit: thumbnail + title/description/tags
    const thumb = path.join(dir, "thumbnail.jpg");
    sh(FFMPEG, ["-y", "-v", "error", "-i", path.join(stillsDir, "00-hook-b.png"), "-vf", "scale=1280:720", "-q:v", "3", thumb]);
    const yt = youtubeMeta(brief, tl, credits);
    fs.writeFileSync(path.join(dir, "youtube.json"), JSON.stringify(yt, null, 2));
    fs.writeFileSync(path.join(dir, "title.txt"), yt.title + "\n");
    fs.writeFileSync(path.join(dir, "description.txt"), yt.description + "\n");
    fs.writeFileSync(path.join(dir, "tags.txt"), yt.tags.join(", ") + "\n");
    yt.needs.forEach((n, k) => st.need({ id: `youtube:${lang}:${k}`, kind: "title", severity: n.startsWith("TITLE REQUIRED") ? "required" : "optional", lang, file: `${lang}/youtube.json`, message: n }));
    st.output(lang, { html: path.relative(root, html), youtube: `${lang}/youtube.json`, thumbnail: `${lang}/thumbnail.jpg`, duration: tl.duration });

    if (o.previewOnly) {
      st.stage(`render:${lang}`, "skipped");
      log("PREVIEW", `[${lang}] open ${html}`);
      ok = true;
      return "";
    }
    st.stage(`render:${lang}`, "running", { frames: Math.round(tl.duration * o.fps) });
    log("RENDER", `[${lang}] ${Math.round(tl.duration * o.fps)} frames on ${o.workers} workers`);
    const silent = await renderFrames(html, tl.duration, o.fps, work, o.workers);
    const video = path.join(dir, "video.mp4");
    sh(FFMPEG, ["-y", "-v", "error", "-i", silent, "-i", audio, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "copy", "-shortest", "-movflags", "+faststart", video]);
    const dur = mediaDuration(video);
    if (dur < tl.duration - 1) throw new Error(`video shorter than expected (${dur}s)`);
    st.stage(`render:${lang}`, "done", { seconds: +dur.toFixed(1) });
    st.output(lang, { video: `${lang}/video.mp4` });
    log("VIDEO", `[${lang}] ${video}  ${dur.toFixed(1)}s  ${(fs.statSync(video).size / 1e6).toFixed(1)} MB`);
    ok = true;
    return video;
  } catch (e) {
    st.stage(`render:${lang}`, "failed", { error: e instanceof Error ? e.message : String(e) });
    throw e;
  } finally {
    if (ok) rmrf(work);
    else log("FAILED", `work files kept at ${work}`);
  }
}
