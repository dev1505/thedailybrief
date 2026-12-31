import * as fs from "fs";
import * as path from "path";
import { ENGINE_ROOT, log } from "./util.js";

/**
 * Pronunciation dictionaries (config/pronunciation/en.json, hi.json): a display word or phrase → what the voice is
 * given instead ("Florence Pugh" → "Florence Pew", "Arrakis" → "अराकिस" for the Hindi voice). Applied by director.ts
 * to the SPOKEN text right before the speech engine, so captions, titles and the description never change.
 *
 * Matching: whole words only (Latin and Devanagari: a letter, vowel sign or digit next to the match blocks it), the
 * longest phrase wins, spaces in a phrase match any run of spaces. A display with a capital letter is a name and
 * matches that exact case or ALL CAPS ("Pugh", "PUGH", not "pugh"); a lower-case display matches any case and keeps a
 * capital first letter at the start of a sentence. One pass, so a spoken form is never respelled again.
 *
 * The voice cache keys on the spoken text (voice.ts sig), so editing an entry re-speaks only the lines that use it.
 */

export interface PronEntry {
  display: string;
  spoken: string;
  lang: string;
  context?: string;
  test_phrase?: string;
  status?: string;
  /** only this provider says the word wrong ("chatterbox"): the other voices get the word as it is written */
  only?: string;
}

export const PRONUNCIATION_DIR = process.env.BRIEF_PRONUNCIATION_DIR || path.join(ENGINE_ROOT, "config", "pronunciation");

type Compiled = { re: RegExp | null; byKey: Map<string, PronEntry & { exact: boolean }> };
const memo = new Map<string, { mtime: number; c: Compiled }>();

const WORD = "\\p{L}\\p{M}\\p{N}_"; // letters, Devanagari vowel signs (matras) and digits are all part of a word
const nfc = (s: string) => s.normalize("NFC");
const keyOf = (s: string) => nfc(s).replace(/\s+/g, " ").trim().toLowerCase();
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The entries of one language's dictionary ([] when the file is missing or unreadable: a WARN, never a stop). */
export function loadPronunciation(lang: "en" | "hi", dir = PRONUNCIATION_DIR): PronEntry[] {
  const file = path.join(dir, `${lang}.json`);
  if (!fs.existsSync(file)) return [];
  try {
    const raw = JSON.parse(fs.readFileSync(file, "utf-8"));
    const list: unknown[] = Array.isArray(raw) ? raw : Array.isArray(raw?.entries) ? raw.entries : [];
    return list.filter((e: any): e is PronEntry => !!e && typeof e.display === "string" && typeof e.spoken === "string" && !!e.display.trim() && !!e.spoken.trim());
  } catch (e) {
    log("WARN", `pronunciation: cannot read ${file} (${String((e as Error).message).slice(0, 120)}): no respellings for ${lang}`);
    return [];
  }
}

function compile(lang: "en" | "hi", dir: string): Compiled {
  const file = path.join(dir, `${lang}.json`);
  const mtime = (fs.existsSync(file) ? fs.statSync(file).mtimeMs : 0) + (process.env.BRIEF_PRONUNCIATION_SEEDS === "1" ? 0.5 : 0);
  const hit = memo.get(file);
  if (hit && hit.mtime === mtime) return hit.c;
  const byKey = new Map<string, PronEntry & { exact: boolean }>();
  // "seed" entries are guesses nobody has heard yet (spec §7.4: add a word only after hearing it said wrong).
  // They stay off until set to "ok"; BRIEF_PRONUNCIATION_SEEDS=1 turns them on to try them in a test render.
  const useSeeds = process.env.BRIEF_PRONUNCIATION_SEEDS === "1";
  for (const e of loadPronunciation(lang, dir)) {
    if (e.status === "seed" && !useSeeds) continue;
    const display = nfc(e.display).replace(/\s+/g, " ").trim();
    byKey.set(keyOf(display), { ...e, display, spoken: nfc(e.spoken).trim(), exact: /\p{Lu}/u.test(display) });
  }
  const alts = [...byKey.values()]
    .map((e) => e.display)
    .sort((a, b) => b.length - a.length)
    .map((d) => d.split(" ").map(esc).join("\\s+"));
  const re = alts.length ? new RegExp(`(?<![${WORD}])(?:${alts.join("|")})(?![${WORD}])`, "giu") : null;
  const c = { re, byKey };
  memo.set(file, { mtime, c });
  return c;
}

/** The text the voice should read: dictionary respellings applied to whole words. Display text never goes through this. */
export function applyPronunciation(text: string, lang: "en" | "hi", dir = PRONUNCIATION_DIR, provider?: string): string {
  if (!text) return text;
  const { re, byKey } = compile(lang, dir);
  if (!re) return text;
  return nfc(text).replace(re, (m) => {
    const e = byKey.get(keyOf(m));
    if (!e || (e.only && provider && e.only !== provider)) return m;
    const flat = m.replace(/\s+/g, " ");
    if (e.exact) return flat === e.display || flat === e.display.toUpperCase() ? e.spoken : m;
    // a common word: keep the capital of a sentence start
    return /^\p{Lu}/u.test(m) ? e.spoken.charAt(0).toUpperCase() + e.spoken.slice(1) : e.spoken;
  });
}
