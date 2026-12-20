/**
 * The Daily Brief Kids: shared types (contract: docs/kids/CONTRACT.md).
 *
 * A kids episode (episode.json) is compiled by src/kids/build.ts into an ordinary Brief (brief.json) with
 * theme.template "kids" and a `kids` block, so voice, timeline, render, stills/QA, resume and run-state are the
 * Daily Brief engine unchanged. Only the template (template/themes/kids), the timeline layout (schedule.ts kids
 * branch) and the voice preset (director.ts VOICE_PROFILES "<lang>-kids") differ.
 */

export type Series = "what-is-this" | "abc" | "first-words";
export const SERIES: Series[] = ["what-is-this", "abc", "first-words"];
export const SERIES_PREFIX: Record<Series, string> = { "what-is-this": "wit", abc: "abc", "first-words": "fw" };

export type RevealStyle = "silhouette" | "zoom-out" | "puzzle" | "peekaboo-box" | "curtain" | "spotlight" | "sound-clue" | "half-hidden";
export const REVEAL_STYLES: RevealStyle[] = ["silhouette", "zoom-out", "puzzle", "peekaboo-box", "curtain", "spotlight", "sound-clue", "half-hidden"];

/** Role of a spoken line inside a kids section; the template choreographs by it (Line.cue). */
export type KidsCue =
  | "hello" // hook: mascot waves, episode title
  | "clue" // reveal section title: the hidden picture appears in its reveal style
  | "ask" // "What is this?" followed by an interaction pause (Line.pause, 2–3 s): think-and-wait
  | "reveal" // pop + sparkles, the full picture, the word in big letters
  | "name" // the word said alone ("Apple!")
  | "say" // "Can you say apple?" + short pause
  | "fact" // one fun fact
  | "joke" // side character's wrong guess / running joke beat
  | "show" // first-words: the picture comes in
  | "color" // first-words: colour word, colour splash
  | "sound" // animal/vehicle sound, or a letter's sound ("a, a, a")
  | "letter" // abc: the letter appears
  | "trace" // abc: the letter traces itself
  | "word" // abc: a word with its first sound highlighted
  | "story" // mini-story line (abc story section, or a what-is-this story beat)
  | "recap" // outro: grid of every item
  | "favourite" // outro: "Which one was your favourite?" + pause
  | "next" // outro: names the next episode
  | "bye"; // outro: wave goodbye

export interface KidsItem {
  key: string; // "apple"
  word: string; // shown + spoken in the edition's language ("apple" / "सेब")
  wordEn: string; // English word (for files, QA, compilations)
  article?: string; // "an" / "a" (English only)
  reveal?: RevealStyle;
  colors?: string[]; // colour words of the object, in the edition's language
  sound?: string; // animal / vehicle sound word ("moo"), in the edition's language
  fact?: string;
  svg: string; // inline SVG markup from the illustration library (no external files)
  asset: string; // library path, e.g. "fruits/apple.svg"
  /** abc: index of the first-sound letters to highlight in `word` ([0, 1] for "ch") */
  highlight?: number[];
}

export interface KidsLetter {
  upper: string; // "A"
  lower: string; // "a"
  sound: string; // shown sound, e.g. "a"
  say: string; // spoken sound, e.g. "ah"
}

export interface KidsMeta {
  series: Series;
  episode: string; // "wit-fruits-01"
  theme: string; // "fruits"
  themeLabel: string; // "Fruits" / "फल"
  ageBand: string; // "3-5"
  goal: string; // learning goal (edition's language)
  mascot: string; // mascot name shown on the hello card
  side?: { name: string; kind: string; joke: string }; // side character ("pup") and the running joke
  items: KidsItem[];
  letter?: KidsLetter; // abc only
  next?: string; // next episode title, said in the goodbye
  shortIndex?: number; // Shorts: which Short of the episode (1-based)
}

/** episode.json: the plan a human approves (written by `kids new`, editable by hand). */
export interface EpisodeItem {
  key: string;
  reveal?: RevealStyle;
  clue?: number; // which clue of the bank item to use (index), default 0
  fact?: number; // which fact (index), default 0
}

export interface Episode {
  series: Series;
  id: string;
  theme: string;
  age_band: string;
  learning_goal: string;
  languages: string[]; // ["en", "hi"]
  items: EpisodeItem[];
  letter?: string; // abc: "A"
  story: { side_character: string; running_joke: string; beats?: number[]; ending?: string };
  next?: string; // id of the next episode (named in the goodbye)
  formats: { episode: "16:9"; shorts: number };
  made_for_kids: true;
  created: string;
  approved?: boolean; // the owner approved the script (ASSISTED mode gate)
}

/** One curriculum bank theme file: video-engine/kids/bank/<theme>.json */
export interface BankItem {
  key: string;
  en: string;
  hi: string;
  hi_roman?: string;
  article_en?: "a" | "an";
  colors_en?: string[];
  colors_hi?: string[];
  sound_en?: string | null;
  sound_hi?: string | null;
  clues_en: string[];
  clues_hi: string[];
  facts_en: string[];
  facts_hi: string[];
  asset: string; // "fruits/apple.svg"
  hi_checked?: boolean; // the owner checked the Hindi
  avoid_reveal?: RevealStyle[];
}

export interface BankTheme {
  theme: string;
  label_en: string;
  label_hi: string;
  series: Series[];
  age_band: string;
  goal_en: string;
  goal_hi: string;
  items: BankItem[];
}

export interface PhonicsLetter {
  upper: string;
  lower: string;
  sound_show: string;
  sound_say_en: string;
  sound_say_hi?: string;
  sound: string; // "short-a"
  words: Array<{ word: string; key: string; asset: string; sound: string; regions: string[]; highlight?: number[] }>;
  avoid: Array<{ word: string; why: string }>;
  story_en?: string[]; // ready-made mini-stories using three words
}

export interface HistoryEntry {
  id: string;
  series: Series;
  theme: string;
  items: string[];
  reveals: string[];
  joke: string;
  lines: string[]; // normalised English lines (variety QA)
  published?: string;
  built: string;
}
