/**
 * Pip's kids videos: upload kit as Markdown (plan §10) — youtube/long.md and youtube/short.md, Made for Kids: YES,
 * category Education, picture/sound credits, chapters from the timeline. Never names a news source; never uploads.
 */
import * as fs from "fs";
import * as path from "path";
import { KScript } from "./kidscript.js";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

export interface KitInput {
  theme: string;
  format: string;
  script: KScript;
  credits: Array<{ what: string; author: string; licence: string; page: string }>;
  chapters?: Array<{ t: number; label: string }>;
  short?: boolean;
}

export function kitMarkdown(k: KitInput): string {
  const items = [...new Set(k.script.blocks.map((b) => b.item).filter(Boolean) as string[])];
  const title = k.short
    ? `Who Says That? ${cap(k.theme)} with Pip #shorts`
    : k.format === "who-says-that"
      ? `Who Says That? ${cap(k.theme)} Sounds for Kids | Learn with Pip`
      : `${cap(k.theme)} Picture Book for Toddlers | Learn with Pip`;
  const desc = [
    `Hi friends! Pip the owl meets ${items.slice(0, 6).join(", ")}${items.length > 6 ? " and more" : ""}. Listen, guess, move and sing along!`,
    "",
    ...(k.chapters?.length ? ["Chapters", ...k.chapters.map((c) => `${mmss(c.t)} ${c.label}`), ""] : []),
    "Pictures and sounds (open licences)",
    ...k.credits.map((c) => `- ${c.what}: ${c.author || "unknown"}, ${c.licence}${c.page ? ` (${c.page})` : ""}`),
  ].join("\n");
  const tags = ["kids", "toddlers", "preschool", k.theme, ...items, "learn with pip", "animal sounds"].slice(0, 15);
  return [
    `# ${k.short ? "Short" : "Long video"}: upload kit`,
    "",
    "| Field | Value |",
    "|---|---|",
    "| Made for Kids | **YES** |",
    "| Category | Education |",
    "| Language | English |",
    "| Comments | off (Made for Kids) |",
    "",
    "## Title",
    "",
    title,
    "",
    "## Description",
    "",
    desc,
    "",
    "## Tags",
    "",
    tags.join(", "),
    "",
    "Not uploaded: the owner uploads by hand.",
    "",
  ].join("\n");
}

export function creditsFromPictures(work: string): KitInput["credits"] {
  const f = path.join(work, "pictures.json");
  if (!fs.existsSync(f)) return [];
  const j = JSON.parse(fs.readFileSync(f, "utf-8"));
  const out: KitInput["credits"] = [];
  for (const [k, v] of Object.entries<any>(j.items || {})) {
    for (const p of v.pictures || []) out.push({ what: `${k} photo`, author: p.author, licence: p.licence, page: p.page });
    if (v.icon) out.push({ what: `${k} icon`, author: v.icon.author, licence: v.icon.licence, page: v.icon.page });
    if (v.sound) out.push({ what: `${k} sound`, author: v.sound.author, licence: v.sound.licence, page: v.sound.page });
  }
  return out;
}

/** youtube/long.md (+ short.md) into the run folder */
export function writeKit(run: string, k: KitInput) {
  const dir = path.join(run, "youtube");
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, k.short ? "short.md" : "long.md");
  fs.writeFileSync(f, kitMarkdown(k));
  return f;
}
