import * as fs from "fs";
import * as path from "path";
import { writeJsonAtomic } from "../runstate.js";
import { kidsHome, loadBank, loadPhonics } from "./bank.js";
import { JOKES } from "./build.js";
import { loadHistory } from "./checks.js";
import { Episode, EpisodeItem, HistoryEntry, REVEAL_STYLES, RevealStyle, SERIES_PREFIX, Series } from "./types.js";

/**
 * Plans episodes from the curriculum bank (the kids replacement for news topic discovery):
 * no item set, item order, reveal sequence or running joke repeats an earlier episode (_history.json + planned folders).
 */

function seeded(text: string) {
  let s = 2166136261;
  for (let i = 0; i < text.length; i++) s = Math.imul(s ^ text.charCodeAt(i), 16777619);
  s >>>= 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}
function shuffle<T>(a: T[], r: () => number): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

/** Every episode folder under $KIDS_HOME/<series>/ (planned or built). */
export function listEpisodes(series?: Series): Array<{ dir: string; ep: Episode }> {
  const home = kidsHome();
  const out: Array<{ dir: string; ep: Episode }> = [];
  for (const s of series ? [series] : (["what-is-this", "abc", "first-words"] as Series[])) {
    const sd = path.join(home, s);
    if (!fs.existsSync(sd)) continue;
    for (const id of fs.readdirSync(sd)) {
      const f = path.join(sd, id, "episode.json");
      if (fs.existsSync(f)) out.push({ dir: path.join(sd, id), ep: JSON.parse(fs.readFileSync(f, "utf-8")) });
    }
  }
  return out.sort((a, b) => (a.ep.created || "").localeCompare(b.ep.created || "") || a.ep.id.localeCompare(b.ep.id));
}

export function findRun(idOrDir: string): string {
  if (fs.existsSync(path.join(idOrDir, "episode.json"))) return path.resolve(idOrDir);
  const hit = listEpisodes().find((e) => e.ep.id === idOrDir);
  if (!hit) throw new Error(`no kids episode "${idOrDir}" under ${kidsHome()} (make one with: video-maker kids new <series> <theme>)`);
  return hit.dir;
}

function pastOf(series: Series): Array<Pick<HistoryEntry, "id" | "items" | "reveals" | "joke" | "theme">> {
  const seen = new Map<string, Pick<HistoryEntry, "id" | "items" | "reveals" | "joke" | "theme">>();
  for (const h of loadHistory().filter((h) => h.series === series)) seen.set(h.id, h);
  for (const { ep } of listEpisodes(series))
    if (!seen.has(ep.id)) seen.set(ep.id, { id: ep.id, items: ep.items.map((i) => i.key), reveals: ep.items.map((i) => i.reveal || ""), joke: ep.story?.running_joke || "", theme: ep.theme });
  return [...seen.values()];
}

/** Reveal styles in an order no earlier episode used, never the same style twice in a row; sound-clue only with a sound. */
function revealPlan(keys: string[], hasSound: (k: string) => boolean, avoid: (k: string) => RevealStyle[], r: () => number, past: string[][]): RevealStyle[] {
  for (let tries = 0; tries < 40; tries++) {
    const out: RevealStyle[] = [];
    let pool: RevealStyle[] = [];
    for (const k of keys) {
      if (!pool.length) pool = shuffle(REVEAL_STYLES, r);
      const ok = (s: RevealStyle) => s !== out[out.length - 1] && (s !== "sound-clue" || hasSound(k)) && !avoid(k).includes(s);
      const i = pool.findIndex(ok);
      const s = i >= 0 ? pool.splice(i, 1)[0] : REVEAL_STYLES.find(ok) || "silhouette";
      out.push(s);
    }
    if (!past.some((p) => p.join(",") === out.join(","))) return out;
  }
  return keys.map((_, i) => REVEAL_STYLES[i % REVEAL_STYLES.length]);
}

export interface NewOpts {
  count?: number; // items per episode (what-is-this 10, first-words 10)
  letter?: string; // abc
  seed?: string;
  languages?: string[];
  write?: boolean; // false: plan only (plan-season)
  joke?: string;
}

function nextId(series: Series, theme: string, taken: Set<string>): string {
  const pre = `${SERIES_PREFIX[series]}-${theme}`;
  for (let n = 1; ; n++) {
    const id = `${pre}-${String(n).padStart(2, "0")}`;
    if (!taken.has(id)) return id;
  }
}

/** `kids new <series> <theme|letter>`: one episode plan, written to $KIDS_HOME/<series>/<id>/episode.json */
export function newEpisode(series: Series, themeOrLetter: string, o: NewOpts = {}, extraTaken: Episode[] = []): { dir: string; ep: Episode } {
  const bank = loadBank();
  const past = pastOf(series);
  const taken = new Set([...past.map((p) => p.id), ...extraTaken.map((e) => e.id)]);
  const r = seeded(`${series}|${themeOrLetter}|${o.seed ?? taken.size}`);
  const usedJokes = [...past.map((p) => p.joke), ...extraTaken.map((e) => e.story.running_joke)];
  const jokes = Object.keys(JOKES);
  // a joke the series has not used yet; when all are used, the least recent one
  const joke = o.joke || jokes.find((j) => !usedJokes.includes(j)) || jokes.sort((a, b) => usedJokes.lastIndexOf(a) - usedJokes.lastIndexOf(b))[0];
  let ep: Episode;
  if (series === "abc") {
    const L = (o.letter || themeOrLetter).toUpperCase();
    const ph = loadPhonics()[L];
    if (!ph) throw new Error(`letter ${L} is not in the phonics bank yet (kids/bank/phonics.json has ${Object.keys(loadPhonics()).join(", ")})`);
    const id = nextId(series, L.toLowerCase(), taken);
    const words = ph.words.slice(0, 3);
    ep = {
      series,
      id,
      theme: words.map((w) => w.asset.split("/")[0])[0] || "things",
      age_band: "3-6",
      learning_goal: `Know the letter ${L} (${L} ${ph.lower}), its sound "${ph.sound_show}" and three words that start with it`,
      languages: o.languages || ["en", "hi"],
      items: words.map((w) => ({ key: w.key })),
      letter: L,
      story: { side_character: "pup", running_joke: joke },
      next: nextLetterId(L, taken),
      formats: { episode: "16:9", shorts: 3 },
      made_for_kids: true,
      created: new Date().toISOString(),
    };
  } else {
    const t = bank[themeOrLetter];
    if (!t) throw new Error(`theme "${themeOrLetter}" is not in the bank (have: ${Object.keys(bank).join(", ")}); add it with: video-maker kids bank add ${themeOrLetter}`);
    if (!t.series.includes(series)) throw new Error(`theme ${t.theme} is not marked for series ${series} (bank series: ${t.series.join(", ")})`);
    const n = Math.min(o.count || 10, t.items.length);
    const prevSets = past.filter((p) => p.theme === t.theme).map((p) => p.items);
    let keys: string[] = [];
    for (let tries = 0; tries < 60; tries++) {
      // prefer items the theme has used least, then shuffle so the order is new
      const use = new Map(t.items.map((i) => [i.key, prevSets.filter((s) => s.includes(i.key)).length]));
      const ranked = shuffle(t.items, r).sort((a, b) => use.get(a.key)! - use.get(b.key)!);
      keys = shuffle(ranked.slice(0, n).map((i) => i.key), r);
      if (!prevSets.some((s) => s.join(",") === keys.join(","))) break;
    }
    const byKey = Object.fromEntries(t.items.map((i) => [i.key, i]));
    const reveals = series === "what-is-this" ? revealPlan(keys, (k) => !!byKey[k].sound_en, (k) => byKey[k].avoid_reveal || [], r, past.map((p) => p.reveals)) : [];
    const items: EpisodeItem[] = keys.map((k, i) => ({
      key: k,
      ...(reveals[i] ? { reveal: reveals[i] } : {}),
      clue: Math.floor(r() * Math.max(1, byKey[k].clues_en.length)),
      fact: Math.floor(r() * Math.max(1, byKey[k].facts_en.length)),
    }));
    const id = nextId(series, t.theme, taken);
    // a story beat every ~3 items (never the first, so the game is clear before the joke)
    const beats = items.map((_, i) => i).filter((i) => i > 0 && i % 3 === 2);
    ep = {
      series,
      id,
      theme: t.theme,
      age_band: series === "first-words" ? "1-4" : "2-5",
      // the bank goal counts the whole theme ("Name fourteen animals"); the episode names its own count
      learning_goal: t.goal_en.replace(/\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|\d+)\b/i, ["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen"][items.length] || String(items.length)),
      languages: o.languages || ["en", "hi"],
      items,
      story: { side_character: "pup", running_joke: joke, beats },
      formats: { episode: "16:9", shorts: 3 },
      made_for_kids: true,
      created: new Date().toISOString(),
    };
  }
  const dir = path.join(kidsHome(), series, ep.id);
  if (o.write !== false) {
    fs.mkdirSync(dir, { recursive: true });
    writeJsonAtomic(path.join(dir, "episode.json"), ep);
  }
  return { dir, ep };
}

function nextLetterId(L: string, taken: Set<string>): string | undefined {
  const n = String.fromCharCode(L.charCodeAt(0) + 1);
  if (n > "Z") return undefined;
  return nextId("abc", n.toLowerCase(), taken);
}

/** `kids plan-season <series>`: propose N episodes (no repeats with history), written as season.md for review. */
export function planSeason(series: Series, count = 12, o: { write?: boolean } = {}): { file: string; episodes: Episode[] } {
  const bank = loadBank();
  const eps: Episode[] = [];
  if (series === "abc") {
    const letters = Object.keys(loadPhonics()).sort();
    const done = new Set(pastOf("abc").map((p) => p.id.split("-")[1].toUpperCase()));
    for (const L of [...letters.filter((l) => !done.has(l)), ...letters].slice(0, count)) eps.push(newEpisode("abc", L, { write: o.write }, eps).ep);
  } else {
    const themes = Object.values(bank).filter((t) => t.series.includes(series)).map((t) => t.theme);
    if (!themes.length) throw new Error(`no bank theme is marked for ${series}`);
    for (let i = 0; i < count; i++) eps.push(newEpisode(series, themes[i % themes.length], { write: o.write, seed: `season-${i}` }, eps).ep);
  }
  // chain: every episode names the next one in its goodbye
  eps.forEach((e, i) => {
    if (series !== "abc" && eps[i + 1]) e.next = eps[i + 1].id;
    if (o.write) writeJsonAtomic(path.join(kidsHome(), series, e.id, "episode.json"), e);
  });
  const md = [
    `# Season plan: ${series} (${eps.length} episodes)`,
    "",
    o.write ? "Episode folders are created; edit any episode.json before `video-maker kids build <id>`." : "Plan only. Create them with `video-maker kids plan-season " + series + " --write`.",
    "",
    "| # | id | theme | items | reveals | running joke |",
    "|---|---|---|---|---|---|",
    ...eps.map((e, i) => `| ${i + 1} | ${e.id} | ${e.letter || e.theme} | ${e.items.map((x) => x.key).join(", ")} | ${e.items.map((x) => x.reveal || "").filter(Boolean).join(", ") || "—"} | ${e.story.running_joke} |`),
    "",
  ].join("\n");
  const file = path.join(kidsHome(), series, "season.md");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, md);
  return { file, episodes: eps };
}
