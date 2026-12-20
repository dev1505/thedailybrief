/**
 * Pip's kids videos: the script (plan §3, §4, §9.1), its draft from the fact bank, its parser and its checks.
 *
 * Script format inside RUN/index.md (`## Script (long)` / `## Script (short)`):
 *   ### S3 | item: cow | recipe: kid-reveal → kid-learn | sound: cow | images: cow-1, cow-2 | pip: listen → cheer → imitate-moo
 *   - [clue] (sound) Listen! Who says that?
 *   - [pause 3s]
 *   - [reveal] It's a cow! {name: "Cow"}
 *   - [learn] Cows live on farms. {text}
 *   - [learn] A baby cow is a calf. {text} {image: cow-2}
 *   - [do] Can you moo like a cow? {text}
 *   - [pause 1.5s]
 *   - [do] Moooo! Great job!
 * Other blocks: `### Hello`, `### Chant 1..3`, `### Quiz`, `### Bye`. A `[pause Ns]` line is silence after the line
 * before it (kids need pauses, not slow speech: §6).
 *
 * The draft is written from the fact bank with rotating wordings so no template repeats more than twice (§3.3). The
 * plan's one Claude call may rewrite it (the prompt is saved in the cache); the checks below gate either way.
 */
import { FactEntry, kidsConfig, pickFacts } from "./pipkids.js";

export interface KLine {
  beat: string; // hello | chant | clue | page | reveal | learn | do | mistake | quiz | answer | bye
  text: string;
  sound?: boolean; // "(sound)": the item's real sound plays before the line
  pause?: number; // silence after the line, seconds
  name?: string; // {name: "Cow"}
  showText?: boolean; // {text}
  image?: string; // {image: cow-2}
  options?: string[]; // quiz: {options: cow, duck, pig}
  answer?: string; // quiz: {answer: cow}
}
export interface KBlock {
  id: string; // Hello | Chant1 | S1 | Quiz | Bye
  kind: "hello" | "chant" | "segment" | "quiz" | "bye";
  item?: string;
  recipe?: string[];
  sound?: string;
  images?: string[];
  pip?: string[];
  habitat?: string;
  lines: KLine[];
}
export interface KScript {
  blocks: KBlock[];
}

/* ---------------- parse / write ---------------- */
export function parseScript(md: string): KScript {
  const blocks: KBlock[] = [];
  let cur: KBlock | null = null;
  for (const raw of md.split("\n")) {
    const ln = raw.trim();
    const hd = ln.match(/^###\s+(.+)$/);
    if (hd) {
      const parts = hd[1].split("|").map((x) => x.trim());
      const id = parts[0].replace(/\s+/g, "");
      const kind: KBlock["kind"] = /^hello/i.test(id) ? "hello" : /^chant/i.test(id) ? "chant" : /^quiz/i.test(id) ? "quiz" : /^bye/i.test(id) ? "bye" : "segment";
      cur = { id, kind, lines: [] };
      for (const p of parts.slice(1)) {
        const m = p.match(/^([a-z]+):\s*(.*)$/i);
        if (!m) continue;
        const v = m[2].trim();
        const list = (s: string) => s.split(/\s*(?:→|->|,)\s*/).filter(Boolean);
        if (m[1] === "item") cur.item = v.toLowerCase();
        else if (m[1] === "recipe") cur.recipe = list(v);
        else if (m[1] === "sound") cur.sound = v;
        else if (m[1] === "images") cur.images = list(v);
        else if (m[1] === "pip") cur.pip = list(v);
        else if (m[1] === "habitat") cur.habitat = v;
      }
      blocks.push(cur);
      continue;
    }
    if (!cur) continue;
    const pm = ln.match(/^-\s*\[pause\s+([\d.]+)\s*s?\]\s*$/i);
    if (pm) {
      const prev = cur.lines[cur.lines.length - 1];
      if (prev) prev.pause = (prev.pause || 0) + parseFloat(pm[1]);
      continue;
    }
    const lm = ln.match(/^-\s*\[([a-z-]+)\]\s*(.*)$/i);
    if (!lm) continue;
    let text = lm[2];
    const l: KLine = { beat: lm[1].toLowerCase(), text: "" };
    text = text.replace(/^\(sound\)\s*/i, () => ((l.sound = true), ""));
    text = text.replace(/\{([a-z]+)(?::\s*([^}]*))?\}/gi, (_m, k: string, v?: string) => {
      const val = (v || "").trim().replace(/^"|"$/g, "");
      if (k === "name") l.name = val;
      else if (k === "text") l.showText = true;
      else if (k === "image") l.image = val;
      else if (k === "options") l.options = val.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
      else if (k === "answer") l.answer = val.toLowerCase();
      return "";
    });
    l.text = text.replace(/\s+/g, " ").trim();
    if (l.text) cur.lines.push(l);
  }
  return { blocks };
}

export function scriptMarkdown(s: KScript): string {
  const out: string[] = [];
  for (const b of s.blocks) {
    const head = [b.kind === "segment" ? b.id : b.id.replace(/(\D)(\d)/, "$1 $2")];
    if (b.item) head.push(`item: ${b.item}`);
    if (b.recipe?.length) head.push(`recipe: ${b.recipe.join(" → ")}`);
    if (b.sound) head.push(`sound: ${b.sound}`);
    if (b.images?.length) head.push(`images: ${b.images.join(", ")}`);
    if (b.pip?.length) head.push(`pip: ${b.pip.join(" → ")}`);
    if (b.habitat) head.push(`habitat: ${b.habitat}`);
    out.push(`### ${head.join(" | ")}`);
    for (const l of b.lines) {
      const tags = [l.name ? `{name: "${l.name}"}` : "", l.showText ? "{text}" : "", l.image ? `{image: ${l.image}}` : "", l.options ? `{options: ${l.options.join(", ")}}` : "", l.answer ? `{answer: ${l.answer}}` : ""].filter(Boolean);
      out.push(`- [${l.beat}] ${l.sound ? "(sound) " : ""}${l.text}${tags.length ? " " + tags.join(" ") : ""}`);
      if (l.pause) out.push(`- [pause ${+l.pause.toFixed(2)}s]`);
    }
    out.push("");
  }
  return out.join("\n").trimEnd() + "\n";
}

/* ---------------- the draft (no AI) ---------------- */
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const art = (w: string) => (/^[aeiou]/i.test(w) ? "an" : "a");
/** "moo" → "Moooo!" (said long), "hee-haw" → "Hee-haw!" */
export const soundWord = (s: string) => cap(s.includes("-") ? s : s.replace(/([aeiou])\1*(?!.*[aeiou])/i, (m) => m[0].repeat(Math.max(4, m.length + 2)))) + "!";
const HABITATS: Record<string, string> = { farm: "meadow", pond: "pond", house: "home", burrow: "meadow", jungle: "jungle", grassland: "savanna", sea: "sea", sky: "sky" };
const HAB_ORDER = ["meadow", "sky", "pond", "home", "jungle", "savanna", "sea", "barn"];
const SILLY = ["banana", "teapot", "cupcake", "sock", "pineapple", "bicycle"];

export interface DraftInput {
  theme: string;
  format: string;
  items: string[];
  bank: Record<string, FactEntry>;
  age: "2-5" | "5-7";
  next?: string;
  /** picture slots per item from the picture step (main, extra) */
  pics?: Record<string, string[]>;
}

/** the theme's chant word: "farm animals" → "farm" */
function chantWord(theme: string): string {
  const w = theme.toLowerCase().split(/\s+/);
  return w.length > 1 && /animals|things|friends/.test(w[w.length - 1]) ? w[0] : w[w.length - 1];
}

/** a deterministic rotation: the k-th pick from a list, never the same entry more than `max` times */
function rotator<T>(list: T[], max: number) {
  const used = new Map<number, number>();
  let k = 0;
  return () => {
    for (let n = 0; n < list.length * 2; n++) {
      const i = k++ % list.length;
      if ((used.get(i) || 0) < max) {
        used.set(i, (used.get(i) || 0) + 1);
        return list[i];
      }
    }
    return list[k++ % list.length];
  };
}

export function draftScript(d: DraftInput): { long: KScript; short: KScript; usedFacts: Record<string, number[]> } {
  const cfg = kidsConfig();
  const nf = cfg.script.facts_per_item[d.age] || 2;
  const T = d.theme.toLowerCase();
  const W = chantWord(d.theme);
  const usedFacts: Record<string, number[]> = {};
  const usedVerbs = new Set<string>();
  const verbOf = (e: FactEntry) => {
    const v = e.action.find((a) => !usedVerbs.has(a)) || e.action[0] || "dance";
    usedVerbs.add(v);
    return v;
  };
  const openers = rotator<string>(cfg.script.openers, cfg.script.max_template_uses);
  const clues = rotator(["Listen! Who says that?", "Shh! What is that sound?", "Hear that? Who could it be?", "Listen closely. Who is hiding?", "What a noise! Who is it?"], 2);
  const pages = rotator(["Turn the page! Who is next?", "Next page! What will we find?", "Let's open the next page!", "Ooh, a new page! Look!", "One more page! Ready?"], 2);
  const praise = rotator([cfg.script.catchphrase, "Well done, friend!", "Wow, you are so good!", "Brilliant! You did it!", "Yay! That was super!", "Fantastic job, friend!", "So good! High five!", "Hooray! Lovely work!", "You are a star!", "Amazing, well done!"], 1);
  const asks = rotator(["Can you {v} like {a} {x}?", "Let's {v} like {a} {x}!", "Your turn! {V} like {a} {x}!", "Can you {v} too?", "Show me how you {v}!"], 2);
  let habPrev = "";
  const habitatFor = (e: FactEntry, i: number) => {
    let h = HABITATS[(e.home || "").toLowerCase()] || HAB_ORDER[i % HAB_ORDER.length];
    if (h === habPrev) h = HAB_ORDER.find((x) => x !== habPrev && x !== h) || h;
    habPrev = h;
    return h;
  };
  const segs: KBlock[] = d.items.map((key, i) => {
    const e = d.bank[key];
    const fi = pickFacts(e, nf);
    usedFacts[key] = fi;
    const name = cap(key);
    const pics = d.pics?.[key] || [`${key}-1`, `${key}-2`];
    const verb = verbOf(e);
    const ask = asks().replace(/\{v\}/g, verb).replace(/\{V\}/g, cap(verb)).replace(/\{a\}/g, art(key)).replace(/\{x\}/g, key);
    const lines: KLine[] = [];
    const mistake = (i === 2 || i === 6) && cfg.script.max_mistakes > 0;
    if (d.format === "who-says-that") {
      lines.push({ beat: "clue", text: clues(), sound: !!e.sound, pause: cfg.episode.think_pause_s });
    } else {
      lines.push({ beat: "page", text: pages() });
    }
    if (mistake) {
      lines.push({ beat: "mistake", text: `Is this a ${SILLY[i % SILLY.length]}?` });
      lines.push({ beat: "reveal", text: `Silly Pip! Look, ${art(key)} ${key}!`, name, sound: d.format === "who-says-that" && !!e.sound });
    } else {
      lines.push({ beat: "reveal", text: openers().replace(/\{x\}/g, key).replace(/^This is a (?=[aeiou])/i, "This is an ").replace(/Here comes a (?=[aeiou])/i, "Here comes an ").replace(/It's a (?=[aeiou])/i, "It's an ").replace(/Hooray, a (?=[aeiou])/i, "Hooray, an "), name, sound: d.format === "who-says-that" && !!e.sound });
    }
    fi.forEach((k, j) => lines.push({ beat: "learn", text: e.facts[k], showText: true, image: j === 1 ? pics[1] : undefined }));
    lines.push({ beat: "do", text: ask, showText: true, pause: cfg.episode.do_pause_s });
    const doIt = e.sound && (verb === e.sound || d.format === "who-says-that") ? soundWord(e.sound) : `${cap(verb)}, ${verb}!`;
    lines.push({ beat: "do", text: `${doIt} ${praise()}` });
    const pip = d.format === "who-says-that" ? ["listen", "think", "cheer", `imitate-${verb}`] : ["point", "cheer", `imitate-${verb}`];
    if (mistake) pip.splice(1, 0, "confused");
    return { id: `S${i + 1}`, kind: "segment", item: key, recipe: ["kid-reveal", "kid-learn"], sound: e.sound ? key : undefined, images: pics, pip, habitat: habitatFor(e, i), lines } as KBlock;
  });
  const sounds = (ks: string[]) => ks.map((k) => d.bank[k].sound).filter(Boolean) as string[];
  const chantLine = (ks: string[]) => {
    const s = sounds(ks);
    if (s.length >= 2) return `${cap(s.slice(0, -1).join(" and "))} and ${s[s.length - 1]}-${s[s.length - 1]}!`;
    return `${ks.map(cap).join(" and ")}, hooray!`;
  };
  const chantHead = `${cap(W)}, ${W}, who's on the ${W}?`;
  const chant = (n: number, ks: string[], first: boolean): KBlock => ({
    id: `Chant${n}`,
    kind: "chant",
    pip: ["dance"],
    lines: [
      { beat: "chant", text: chantHead },
      { beat: "chant", text: first ? `Let's go and meet them all!` : chantLine(ks) },
    ],
  });
  const blocks: KBlock[] = [
    {
      id: "Hello",
      kind: "hello",
      images: [d.pics?.[d.items[0]]?.[0] || `${d.items[0]}-1`],
      pip: ["wave"],
      lines: [
        { beat: "hello", text: "Hi friends! It's me, Pip!" },
        { beat: "hello", text: `Today we're meeting ${T}!` },
      ],
    },
    chant(1, [], true),
  ];
  const after = cfg.episode.chant_after as number[];
  segs.forEach((s, i) => {
    blocks.push(s);
    const k = after.indexOf(i + 1);
    if (k >= 0) blocks.push(chant(k + 2, d.items.slice(Math.max(0, i + 1 - 3), i + 1), false));
  });
  // quiz: 3 questions, 3 real photos each
  const qn = Math.min(cfg.episode.quiz_questions, d.items.length);
  const qItems = [d.items[1], d.items[Math.floor(d.items.length / 2)], d.items[d.items.length - 1]].filter(Boolean).slice(0, qn);
  const qWords = rotator(["Which one is the {x}?", "Can you find the {x}?", "Where is the {x}?"], 1);
  const aWords = rotator(["Yes! That's the {x}!", "You found the {x}! Hooray!", "Right! There is the {x}!"], 1);
  const quiz: KBlock = { id: "Quiz", kind: "quiz", recipe: ["kid-quiz"], pip: ["walk", "think", "cheer"], lines: [{ beat: "quiz", text: "Quiz time! Let's play a game!" }] };
  qItems.forEach((k, j) => {
    const others = d.items.filter((x) => x !== k);
    const opts = [k, others[(j * 2) % others.length], others[(j * 2 + 1) % others.length]];
    const rot = opts.slice(j % 3).concat(opts.slice(0, j % 3));
    quiz.lines.push({ beat: "quiz", text: qWords().replace("{x}", k), options: rot, answer: k, pause: cfg.episode.quiz_pause_s });
    quiz.lines.push({ beat: "answer", text: aWords().replace("{x}", k) });
  });
  blocks.push(quiz);
  blocks.push({
    id: "Bye",
    kind: "bye",
    pip: ["wave"],
    lines: [{ beat: "bye", text: "Bye bye, friends! See you soon!" }, ...(d.next ? [{ beat: "bye", text: `Tomorrow: ${d.next}!` }] : [])],
  });

  // Short (§3.2): one star item with 2 facts + the action, or 3 quick Who Says That?
  const star = segs[0];
  const short: KScript = {
    blocks:
      d.format === "who-says-that"
        ? [
            ...segs.slice(0, 3).map((s, i) => ({
              ...s,
              id: `S${i + 1}`,
              recipe: ["kid-short"],
              lines: [{ ...s.lines[0], text: i === 0 ? "Listen! Who says that?" : i === 1 ? "Ooh! What is that sound?" : "One more! Who is it?", pause: 2 }, ...s.lines.filter((l) => l.beat === "reveal")],
            })),
            { id: "Bye", kind: "bye", pip: ["listen"], lines: [{ beat: "bye", text: `Who says ${d.bank[d.items[3] || d.items[0]].sound || "hello"}? Tell me!` }] },
          ]
        : [
            { ...star, recipe: ["kid-short"], lines: star.lines.filter((l) => l.beat !== "page") },
            { id: "Bye", kind: "bye", pip: ["wave"], lines: [{ beat: "bye", text: `Who will we meet next? Tell me!` }] },
          ],
  };
  return { long: { blocks }, short, usedFacts };
}

/* ---------------- checks (§3.3, §4.1, §12) ---------------- */
export interface Check {
  id: string;
  verdict: "PASS" | "FAIL" | "WARN";
  detail: string;
}
const words = (s: string) => s.replace(/[^\p{L}\p{N}' -]/gu, " ").split(/\s+/).filter(Boolean);
/** a sentence template: the line with the item word(s) blanked, case- and punctuation-free */
export function templateOf(text: string, items: string[]): string {
  let t = " " + text.toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, " ") + " ";
  for (const it of items.sort((a, b) => b.length - a.length)) t = t.replace(new RegExp(`\\b(an? |the )?${it}s?\\b`, "g"), " ___ ");
  return t.replace(/\s+/g, " ").trim();
}
const sentences = (s: string) => s.match(/[^.!?]+[.!?]*/g)?.map((x) => x.trim()).filter(Boolean) || [];

export function checkScript(s: KScript, o: { age?: "2-5" | "5-7"; bank?: Record<string, FactEntry>; long?: boolean } = {}): Check[] {
  const cfg = kidsConfig().script;
  const age = o.age || "2-5";
  const [minW, maxW] = cfg.sentence_words[age];
  const out: Check[] = [];
  const add = (id: string, bad: string[], ok: string, failAs: "FAIL" | "WARN" = "FAIL") => out.push({ id, verdict: bad.length ? failAs : "PASS", detail: bad.length ? bad.slice(0, 8).join("; ") + (bad.length > 8 ? ` … (+${bad.length - 8})` : "") : ok });
  const segs = s.blocks.filter((b) => b.kind === "segment");
  const items = segs.map((b) => b.item || "").filter(Boolean);
  const all = s.blocks.flatMap((b) => b.lines.map((l) => ({ b, l })));

  // real content: every segment has a reveal, ≥2 learn sentences (facts) and an action (§14.1: never one word on a card)
  const thin = segs.filter((b) => {
    const learn = b.lines.filter((l) => l.beat === "learn");
    return !b.lines.some((l) => l.beat === "reveal") || learn.length < (o.long === false ? 1 : 2) || (o.long !== false && !b.lines.some((l) => l.beat === "do"));
  });
  if (o.long !== false) add("content.segment", thin.map((b) => `${b.id}${b.item ? ` (${b.item})` : ""}: needs a reveal, 2 fact sentences and an action`), `${segs.length} segments each have a reveal, 2 facts and an action`);
  if (o.long !== false) {
    const [a, z] = kidsConfig().episode.segments;
    add("content.count", segs.length < a || segs.length > z ? [`${segs.length} segments (plan: ${a}–${z})`] : [], `${segs.length} segments`);
  }

  // sentence length (clue / learn / do-question / quiz sentences; sound words, names and praise are exempt)
  const long: string[] = [];
  for (const { b, l } of all) {
    if (!["learn", "clue", "page", "quiz", "hello"].includes(l.beat) && !(l.beat === "do" && l.showText)) continue;
    for (const se of sentences(l.text)) {
      const n = words(se).length;
      if (l.beat === "learn" ? n < minW || n > maxW : n > maxW) long.push(`${b.id} "${se}" ${n} words`);
    }
  }
  add("sentence.length", long, `every sentence ${minW}–${maxW} words (learn) / ≤ ${maxW} (others)`);

  // repeated sentences (chant + catchphrase exempt; catchphrase ≤ 3)
  const seen = new Map<string, number>();
  let catchN = 0;
  const catchK = cfg.catchphrase.toLowerCase().replace(/[^a-z ]/g, "");
  for (const { b, l } of all) {
    if (b.kind === "chant") continue;
    for (const se of sentences(l.text)) {
      const k = se.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "").trim();
      if (!k) continue;
      if (k === catchK) {
        catchN++;
        continue;
      }
      seen.set(k, (seen.get(k) || 0) + 1);
    }
  }
  add("sentence.repeat", [...seen].filter(([, n]) => n > cfg.max_template_uses).map(([k, n]) => `"${k}" ×${n}`), `no spoken sentence more than ${cfg.max_template_uses}× (chant and catchphrase exempt)`);
  add("catchphrase", catchN > cfg.max_catchphrase ? [`"${cfg.catchphrase}" ×${catchN} (max ${cfg.max_catchphrase})`] : [], `"${cfg.catchphrase}" ×${catchN}`);

  // sentence templates ≤ 2 per episode (reveal / clue / do / page / quiz / answer lines: the repeating frames)
  const tpl = new Map<string, number>();
  for (const { b, l } of all) {
    if (b.kind === "chant" || l.beat === "learn") continue;
    for (const se of sentences(l.text)) {
      const t = templateOf(se, items);
      if (!t.includes("___") && words(se).length < 3) continue;
      tpl.set(t, (tpl.get(t) || 0) + 1);
    }
  }
  add("template.repeat", [...tpl].filter(([, n]) => n > cfg.max_template_uses).map(([t, n]) => `"${t}" ×${n}`), `no sentence template more than ${cfg.max_template_uses}×`);

  // action verbs unique per segment
  const verbs = segs.map((b) => (b.pip || []).find((p) => p.startsWith("imitate-"))?.slice(8) || "");
  const dupV = verbs.filter((v, i) => v && verbs.indexOf(v) !== i);
  const noV = segs.filter((_b, i) => !verbs[i]).map((b) => b.id);
  if (o.long !== false) add("verbs.unique", [...dupV.map((v) => `"${v}" twice`), ...noV.map((id) => `${id}: no imitate-<verb> in pip:`)], `${verbs.length} different action verbs`);

  // habitats: no two segments in a row on the same background colour
  const hab = segs.map((b) => b.habitat || "");
  add("habitat.row", hab.flatMap((h, i) => (i && h && h === hab[i - 1] ? [`${segs[i - 1].id}+${segs[i].id} both ${h}`] : [])), "no two segments in a row on the same habitat");

  // child safety: scary words, brands, asks
  const text = all.map(({ b, l }) => ({ id: b.id, t: " " + l.text.toLowerCase() + " " }));
  const hits = (list: string[]) => text.flatMap(({ id, t }) => list.filter((w) => new RegExp(`[^a-z]${w.replace(/[-]/g, "\\-")}[^a-z]`).test(t)).map((w) => `${id}: "${w}"`));
  add("safe.scary", hits(cfg.scary_words), "no scary words");
  add("safe.brands", hits(cfg.brand_words), "no brand names");
  add("safe.asks", hits(cfg.forbidden_asks), "no subscribe / like / comment asks (Made for Kids)");
  add("caps", all.filter(({ l }) => words(l.text).some((w) => w.length > 2 && w === w.toUpperCase() && /[A-Z]/.test(w) && !/^[A-Z]+[OAEIU]{3,}/.test(w))).map(({ b, l }) => `${b.id} "${l.text}"`), "sentence case (no ALL CAPS words)");

  // facts from the bank (§4.1: never invented)
  if (o.bank) {
    const bad: string[] = [];
    for (const b of segs) {
      const e = b.item ? o.bank[b.item] : undefined;
      if (!e) {
        bad.push(`${b.id}: item "${b.item}" is not in the fact bank`);
        continue;
      }
      for (const l of b.lines) if (l.beat === "learn" && !e.facts.some((f) => f.toLowerCase().replace(/[^a-z ]/g, "") === l.text.toLowerCase().replace(/[^a-z ]/g, ""))) bad.push(`${b.id}: "${l.text}" is not a ${b.item} fact in the bank`);
    }
    add("facts.bank", bad, "every fact sentence is in the fact bank");
  }
  // Pip gets it wrong on purpose once or twice (§4.1)
  if (o.long !== false) {
    const m = all.filter(({ l }) => l.beat === "mistake").length;
    out.push({ id: "pip.mistake", verdict: m >= 1 && m <= cfg.max_mistakes ? "PASS" : "WARN", detail: `${m} mistake moment(s) (plan: 1–${cfg.max_mistakes})` });
  }
  return out;
}
export const verdictOf = (cs: Check[]) => (cs.some((c) => c.verdict === "FAIL") ? "FAIL" : cs.some((c) => c.verdict === "WARN") ? "WARN" : "PASS");
export function checksMarkdown(title: string, cs: Check[]): string {
  return [`**${title}: ${verdictOf(cs)}**`, "", "| check | verdict | measured |", "|---|---|---|", ...cs.map((c) => `| ${c.id} | ${c.verdict} | ${c.detail.replace(/\|/g, "/")} |`)].join("\n");
}
