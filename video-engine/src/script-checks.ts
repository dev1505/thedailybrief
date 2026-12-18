import * as fs from "fs";
import * as path from "path";
import type { Brief } from "./brief.js";
import type { ScriptDoc } from "./script.js";
import { log } from "./util.js";

/**
 * Originality check (YouTube does not monetize repetitive, template-made videos). Two rules, report only:
 * 1. A master script says what this video adds that the others on the topic don't: front matter
 *    `original: …` (your take, a comparison nobody made, a viewer question answered). Missing → WARN.
 * 2. The video must not repeat the structure of the last runs: same template, or the same order of section
 *    kinds, as any of the last 3 videos in ~/Videos → WARN with what to change.
 * BRIEF_STRICT_ORIGINAL=1 turns both warnings into a stop.
 */
/** brief.json of the last `n` other videos next to `root` (newest first; "_x" and ".x" folders are scratch) */
export function recentBriefs(root: string, n = 3): string[] {
  const videos = path.dirname(root);
  if (!fs.existsSync(videos)) return [];
  return fs
    .readdirSync(videos)
    .filter((d) => !d.startsWith("_") && !d.startsWith(".") && path.join(videos, d) !== root)
    .map((d) => path.join(videos, d, "brief.json"))
    .filter((f) => fs.existsSync(f))
    .map((f) => ({ f, t: fs.statSync(f).mtimeMs }))
    .sort((a, b) => b.t - a.t)
    .slice(0, n)
    .map((x) => x.f);
}

/** templates the last `n` other videos used */
export function recentTemplates(root: string, n = 3): string[] {
  return recentBriefs(root, n).flatMap((f) => {
    try {
      const t = JSON.parse(fs.readFileSync(f, "utf-8")).theme?.template;
      return t ? [t] : [];
    } catch {
      return [];
    }
  });
}

export function checkOriginality(brief: Brief, meta: Record<string, string>, root: string): string[] {
  const issues: string[] = [];
  const own = (meta.original || "").trim();
  if (!own || own === "…") issues.push('no "original:" line in the front matter: say what this video adds that the top videos on the topic do not (your take, a comparison nobody made, a viewer question answered)');

  const shape = (b: Brief) => b.sections.map((s) => s.kind).join(">");
  const mine = shape(brief);
  const tpl = brief.theme?.template;
  for (const f of recentBriefs(root)) {
    let b: Brief;
    try {
      b = JSON.parse(fs.readFileSync(f, "utf-8"));
    } catch {
      continue;
    }
    const name = path.basename(path.dirname(f));
    if (b.sections?.length && shape(b) === mine) issues.push(`same section order as "${name}" (${mine.replace(/>/g, " → ")}): reorder, merge or add a section`);
    if (tpl && b.theme?.template === tpl) issues.push(`same template "${tpl}" as "${name}": try --template ${tpl === "trailer" ? "streamer" : "trailer"} (or another from the genre's list)`);
  }
  for (const i of issues) log("WARN", `originality: ${i}`);
  if (issues.length && process.env.BRIEF_STRICT_ORIGINAL === "1") throw new Error(`originality check failed (BRIEF_STRICT_ORIGINAL=1): ${issues[0]}`);
  return issues;
}

/**
 * Famous faces ("anchors"): front matter `anchors: Robert Downey Jr., Chris Evans` names the 1–3 people, characters
 * or products viewers already search for. The cover (thumbnail) and the pictures of the first two hook lines (the
 * first ~5 seconds) must show one of them, in the long video and the Short. Report only (WARN), like the above.
 */
export function checkAnchors(doc: ScriptDoc): string[] {
  const issues: string[] = [];
  const anchors = (doc.meta.anchors || "").split(/[,;]/).map((a) => a.trim()).filter(Boolean);
  if (!anchors.length) issues.push('no "anchors:" line in the front matter: name the 1–3 famous faces viewers search for (they go on the thumbnail and in the first 5 seconds)');
  else {
    const said = (n: string) => {
      const im = doc.images.find((i) => i.n === n);
      return im ? [im.desc, im.query || "", ...(im.must || []), ...(im.files || [])].join(" ").toLowerCase() : "";
    };
    const names = anchors.map((a) => a.toLowerCase());
    // "Robert Downey Jr." also matches a picture that only says "Downey"
    const hit = (txt: string) => names.some((a) => txt.includes(a) || a.split(/\s+/).filter((w) => w.length > 3 && !/^(the|jr\.?)$/.test(w)).some((w) => txt.includes(w)));
    const cover = doc.meta.cover || "1";
    if (!hit(said(cover))) issues.push(`the cover picture ${cover} (thumbnail) shows none of the anchors (${anchors.join(", ")})`);
    for (const [name, part] of [["long video", doc.long], ["Short", doc.short]] as const) {
      if (!part || !part.hook.length) continue;
      const pics = part.hook.slice(0, 2).flatMap((l) => l.imgs);
      if (pics.length && !pics.some((n) => hit(said(n)))) issues.push(`the ${name}'s first two hook lines (pictures ${pics.join(", ")}) show none of the anchors (${anchors.join(", ")})`);
    }
  }
  for (const i of issues) log("WARN", `anchors: ${i}`);
  if (issues.length && process.env.BRIEF_STRICT_ORIGINAL === "1") throw new Error(`anchor check failed (BRIEF_STRICT_ORIGINAL=1): ${issues[0]}`);
  return issues;
}
