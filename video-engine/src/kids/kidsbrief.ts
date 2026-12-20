/**
 * Pip's kids videos: script.md (KScript, §9.1) → brief.json for the "kidsbook" template (16:9 long, 9:16 Short).
 * The normal pipeline renders it: `brief.kids` switches on the kids schedule (line.pause = real silence), bright
 * audio, the kids still plan and no news layout gate. Pictures are own files in <work>/images/<slot>.png|jpg
 * (python/kids_pics.py), sounds are real recordings in <work>/sounds/<item>.wav played by "file:" cues.
 */
import * as fs from "fs";
import * as path from "path";
import { Brief, Line, Section } from "../brief.js";
import { KBlock, KLine, KScript } from "./kidscript.js";
import { FactEntry, kidsConfig } from "./pipkids.js";

export interface PicsInfo {
  /** item key → picture slots found (main first) */
  pics: Record<string, string[]>;
  /** item key → icon slot (Fluent 3D) */
  icons: Record<string, string>;
  /** item key → absolute path of the levelled sound + its length */
  sounds: Record<string, { file: string; seconds: number }>;
}

export function readPics(work: string): PicsInfo {
  const f = path.join(work, "pictures.json");
  const out: PicsInfo = { pics: {}, icons: {}, sounds: {} };
  if (!fs.existsSync(f)) return out;
  const j = JSON.parse(fs.readFileSync(f, "utf-8"));
  for (const [k, v] of Object.entries<any>(j.items || {})) {
    out.pics[k] = (v.pictures || []).map((p: any) => p.slot);
    if (v.icon) out.icons[k] = v.icon.slot;
    if (v.sound && v.sound.file) out.sounds[k] = { file: path.resolve(work, v.sound.file), seconds: v.sound.seconds || 1.5 };
  }
  return out;
}

const COLORS = ["#ff8fb8", "#ffb547", "#4dd2ff", "#7be495", "#b69cff", "#ff6f6f"];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function scriptToBrief(s: KScript, o: { theme: string; format: string; date: string; bank: Record<string, FactEntry>; pics: PicsInfo; short?: boolean; lang?: string }): Brief {
  const cfg = kidsConfig();
  const n = { v: 0 };
  const mk = (b: KBlock, l: KLine, k: number): Line & { pause?: number; beat?: string; [k: string]: any } => {
    // ids keep the beat word so the kids still plan finds the reveal / the question ("-reveal-", "-ask-")
    const tag = l.beat === "clue" || l.beat === "quiz" ? "ask" : l.beat;
    const line: any = { id: `${b.id.toLowerCase()}-${tag}-${k}`, text: l.text, beat: l.beat };
    if (l.pause) line.pause = l.pause;
    if (l.sound) line.sound = true;
    if (l.name) line.name = l.name;
    if (l.image) line.image = l.image;
    if (l.options) line.options = l.options;
    if (l.answer) line.answer = l.answer;
    n.v++;
    return line;
  };
  const items: Record<string, any> = {};
  const images: Brief["images"] = {};
  const want = (slot: string | undefined, label: string, q: string) => {
    if (slot && !images[slot]) images[slot] = { label, queries: [q] };
  };
  const keys = new Set<string>();
  for (const b of s.blocks) {
    if (b.item) keys.add(b.item);
    for (const l of b.lines) for (const x of l.options || []) keys.add(x);
  }
  for (const k of keys) {
    const e = o.bank[k];
    const slots = o.pics.pics[k] || [];
    const snd = o.pics.sounds[k];
    items[k] = { name: cap(k), image: slots[0], images: slots, sound: snd?.file, soundLen: snd?.seconds };
    slots.forEach((sl) => want(sl, k, e?.query || k));
    if (o.pics.icons[k]) want(o.pics.icons[k], `${k} icon`, k);
  }
  const hello = s.blocks.find((b) => b.kind === "hello");
  const helloImg = hello?.images?.[0] && images[hello.images[0]] ? hello.images[0] : Object.values(items)[0]?.image;
  const sections: Section[] = [];
  let hook: Line[] = [];
  let outro: Line[] = [];
  for (const b of s.blocks) {
    const lines = b.lines.map((l, k) => mk(b, l, k));
    if (b.kind === "hello") {
      hook = lines;
      continue;
    }
    if (b.kind === "bye") {
      outro = lines;
      continue;
    }
    // the clue's real sound plays before Pip speaks: the block's lead is long enough for it
    const first = b.lines[0];
    const snd = b.item && first?.sound ? o.pics.sounds[b.item] : undefined;
    const lead = snd ? Math.min(4, snd.seconds + 0.8) : b.kind === "chant" ? 0.6 : 1.0;
    const i = sections.length;
    sections.push({
      id: b.id.toLowerCase(),
      kind: "kid",
      label: b.item ? cap(b.item) : b.id,
      color: COLORS[i % COLORS.length],
      title: lines[0],
      summary: b.item || b.kind,
      meta: "",
      lines: lines.slice(1),
      visual: { block: b.kind, item: b.item, habitat: b.habitat, pip: b.pip || [], recipe: b.recipe || [], lead },
    });
  }
  // the bye of the Short shows the next item's picture when there is one
  const lastItem = [...keys].pop();
  const meta: any = {
    v: 2,
    template: "kidsbook",
    theme: o.theme,
    format: o.format,
    items,
    hello: { image: helloImg, habitat: s.blocks.find((b) => b.kind === "segment")?.habitat || "meadow" },
    icons: [...keys].map((k) => o.pics.icons[k]).filter(Boolean),
    byeImage: o.short && lastItem ? items[lastItem].image : undefined,
    byePose: o.short ? "listen" : "wave",
    layout: cfg.layout,
    text: cfg.text,
    pip: cfg.pip,
    // fields the older kids code reads (src/kids/types.ts KidsMeta)
    series: "what-is-this",
    episode: `kids-${o.theme.replace(/\s+/g, "-")}-${o.date}`,
    themeLabel: cap(o.theme),
    ageBand: "2-5",
    goal: `Meet ${o.theme}`,
    mascot: "Pip",
  };
  const title = o.format === "who-says-that" ? `Who Says That? ${cap(o.theme)} with Pip` : `${cap(o.theme)} Picture Book with Pip`;
  const b: Brief = {
    lang: o.lang || "en",
    vars: { name: "Pip", headlines: 0, outlets: 0, storyOutlets: 0, hasMarket: false, parts: [] },
    topic: o.theme,
    channel: "Pip's World",
    host: "Pip",
    date: o.date,
    dateShort: o.date,
    title,
    prompt: o.theme,
    stats: { headlines: 0, outlets: 0, searches: 0 },
    hook,
    facts: [],
    theme: { template: "kidsbook", accent: "#e8432e", accentInk: "#ffffff", category: "kids" },
    images,
    ticker: [],
    topics: [o.theme],
    intro: [],
    workspace: [],
    prep: [],
    board: [],
    sections,
    takeaways: [],
    outro,
    prepFeed: [],
    sources: [],
    searches: [],
    suggestions: [],
    description: "",
    tags: [],
    refs: [],
    format: o.short ? "short" : "long",
    kids: meta,
  } as Brief;
  return b;
}
