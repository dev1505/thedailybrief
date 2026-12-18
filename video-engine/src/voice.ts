import * as fs from "fs";
import * as path from "path";
import { mediaDuration, py } from "./util.js";
import { Brief, Line } from "./brief.js";
import { directVoice, VoiceGroup } from "./director.js";

export interface Token {
  w: string; // display word
  s: number; // seconds from clip start (later shifted to absolute)
  e: number;
  em: boolean;
}

export interface Clip {
  id: string;
  file: string;
  duration: number;
  tokens: Token[];
  pause?: number; // natural pause the narrator took after this line (same speech group only)
}

/** Split markup text into display tokens; **phrase** marks emphasis. */
export function tokenize(text: string): Array<{ w: string; em: boolean }> {
  const out: Array<{ w: string; em: boolean }> = [];
  let em = false;
  for (const raw of text.split(/\s+/).filter(Boolean)) {
    if (raw === "**") {
      em = !em;
      continue;
    }
    let w = raw;
    let open = false;
    let close = false;
    if (w.startsWith("**")) ((open = true), (w = w.slice(2)));
    const ci = w.indexOf("**");
    if (ci >= 0) ((close = true), (w = w.slice(0, ci) + w.slice(ci + 2)));
    if (open) em = true;
    if (w) out.push({ w, em });
    if (close) em = false;
  }
  return glue(out);
}

/* Words a viewer must read together never land in two caption frames: "17.5 crore", "$270 million", "Dune 3",
   "Part Two", "Avengers Doomsday". Glued words become one display token (timing still comes from the speech). */
const UNIT = /^(lakhs?|crores?|cr|million|billion|thousand|percent|per|minutes?|mins?|hours?|hrs?|days?|weeks?|months?|years?|dollars?|rupees?|stars?|km|kg|mm|करोड़|लाख|हज़ार|मिनट|प्रतिशत|परसेंट|डॉलर|रुपये)[.,!?;:…"”')]*$/i;
const NUM = /^[₹$€£≈~#+−-]?\d[\d,]*(\.\d+)?(%|[KMB]|Cr|x)?$/;
const SIGN = /^[₹$€£≈~#]$/;
const SEQ = /^(\d+|one|two|three|four|five|six|seven|eight|nine|ten|I{1,3}|IV|V)[.,!?;:…"”')]*$/i;
const CAP = /^[A-Z][\w'’&-]*$/;
// sentence starters and small words that are capitalised but are not part of a name
const LEAD = /^(the|a|an|its|it|it's|this|that|these|those|whereas|while|so|and|but|or|if|when|what|why|how|who|yes|no|then|also|plus|even|still|just|now|here|here's|there|i|i'm|we|you|they|he|she|my|our|your|their|his|her|in|on|at|for|from|with|as|of|to|by|after|before|one|two|three|four|five|first|next|last|today|tomorrow|yet|not|only|every|all|some|most|more|less|quick|seriously|somewhere)$/i;
const ends = (w: string) => /[.,!?;:…"”)]$/.test(w);
function glue(toks: Array<{ w: string; em: boolean }>): Array<{ w: string; em: boolean }> {
  const out: Array<{ w: string; em: boolean }> = [];
  for (const t of toks) {
    const p = out[out.length - 1];
    const join =
      p &&
      !ends(p.w) &&
      (SIGN.test(p.w) || // "₹ 17", "$ 5"
        (NUM.test(p.w) && UNIT.test(t.w)) || // "17.5 crore", "96 percent", "150 minutes"
        (CAP.test(p.w) && !p.w.includes(" ") && !LEAD.test(p.w) && SEQ.test(t.w) && /^(part|dune|season|chapter|episode|phase|vol|volume|iphone|galaxy|gta|avengers|[A-Z][a-z]+)$/i.test(p.w)) || // "Dune 3", "Part Two"
        (CAP.test(p.w.split(" ").pop()!) && !LEAD.test(p.w.split(" ").pop()!) && CAP.test(t.w.replace(/[.,!?;:…"”')]+$/, "")) &&
          p.w.length + t.w.length < 21 && p.w.split(" ").length < 3)); // "Avengers Doomsday", "Robert Pattinson", "Wall Street Journal"
    if (join) {
      p.w = `${p.w} ${t.w}`;
      p.em = p.em || t.em;
    } else out.push({ ...t });
  }
  return out;
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");

/** Map word-boundary events from the speech engine onto display tokens. */
function align(tokens: Array<{ w: string; em: boolean }>, words: Array<{ text: string; start: number; end: number }>, dur: number): Token[] {
  const res: Array<Token & { hit: boolean }> = tokens.map((t) => ({ ...t, s: -1, e: -1, hit: false }));
  let ti = 0;
  for (const b of words) {
    const parts = b.text.split(/\s+/).filter(Boolean);
    const matched: number[] = [];
    for (const part of parts) {
      const np = norm(part);
      if (!np) continue;
      for (let j = ti; j < Math.min(res.length, ti + 5); j++) {
        const nt = norm(res[j].w);
        if (!nt) continue;
        if (nt === np || nt.startsWith(np) || np.startsWith(nt) || nt.includes(np)) {
          matched.push(j);
          ti = j + 1;
          break;
        }
      }
    }
    if (!matched.length) continue;
    const span = b.end - b.start;
    const totalLen = matched.reduce((a, j) => a + Math.max(1, res[j].w.length), 0);
    let cur = b.start;
    for (const j of matched) {
      const d = (span * Math.max(1, res[j].w.length)) / totalLen;
      if (!res[j].hit) {
        res[j].s = cur;
        res[j].e = cur + d;
        res[j].hit = true;
      } else res[j].e = cur + d;
      cur += d;
    }
  }
  // Fill gaps (punctuation-only or unmatched tokens) by interpolating between neighbours.
  for (let i = 0; i < res.length; i++) {
    if (res[i].hit) continue;
    const prev = res.slice(0, i).reverse().find((r) => r.hit);
    const nextIdx = res.findIndex((r, k) => k > i && r.hit);
    const a = prev ? prev.e : 0;
    const b = nextIdx >= 0 ? res[nextIdx].s : dur;
    const gapCount = (nextIdx >= 0 ? nextIdx : res.length) - (prev ? res.indexOf(prev) + 1 : 0);
    const k = i - (prev ? res.indexOf(prev) + 1 : 0);
    const step = (b - a) / Math.max(1, gapCount);
    res[i].s = a + step * k;
    res[i].e = a + step * (k + 1);
  }
  return res.map(({ w, s, e, em }) => ({ w, s: +s.toFixed(3), e: +e.toFixed(3), em }));
}

export interface VoiceOpts {
  voice: string;
  rate: string; // base rate for the edition, e.g. "+0%"
  lang: string;
  provider?: string; // "edge" (default); see python/tts.py PROVIDERS
  maxPause?: number;
}

/**
 * Speech engine per language: TTS_PROVIDER (all) / TTS_PROVIDER_HI, else Hindi uses the local Veena voice
 * (./setup-hindi-voice.sh; owner's pick in listening tests, Dec 2026) and English uses edge-tts.
 * Hindi does not silently fall back to another voice: without Veena the run stops with the setup hint
 * (TTS_PROVIDER_HI=edge forces the old cloud voice explicitly).
 */
export function providerFor(lang: string): string {
  if (process.env.TTS_PROVIDER) return process.env.TTS_PROVIDER;
  if (lang === "hi") {
    if (process.env.TTS_PROVIDER_HI) return process.env.TTS_PROVIDER_HI;
    const dir = process.env.VEENA_DIR || path.join(process.env.HOME || "", ".local", "share", "daily-brief", "veena");
    const ok = fs.existsSync(path.join(dir, "venv", "bin", "python")) && fs.existsSync(dir) && fs.readdirSync(dir).some((f) => f.endsWith(".gguf"));
    if (!ok) throw new Error(`Hindi voice (Veena) is not installed in ${dir}: run ./setup-hindi-voice.sh (or set TTS_PROVIDER_HI=edge)`);
    return "veena";
  }
  return "edge";
}

const ENGINE_VERSION = 2; // bump when synthesis changes so cached clips are redone

/**
 * Speak the edition. Lines are grouped and prosody-directed by director.ts, spoken per group, and cut back into
 * one clip per line. Unchanged groups are reused from voice/cache.json.
 */
export function synthesize(brief: Brief, lines: Line[], outDir: string, o: VoiceOpts): Map<string, Clip> {
  fs.mkdirSync(outDir, { recursive: true });
  const provider = o.provider || providerFor(o.lang);
  const toks = new Map(lines.map((l) => [l.id, tokenize(l.text)]));
  const groups = directVoice(brief, lines, o.lang, o.rate);
  const sig = (g: VoiceGroup) => JSON.stringify([ENGINE_VERSION, provider, provider === "veena" ? `${process.env.VEENA_VOICE || "kavya"}@${process.env.VEENA_TEMPO || "1.12"}` : o.voice, g.rate, g.pitch, g.volume, g.lines]);
  const cacheFile = path.join(outDir, "cache.json");
  type Entry = { sig: string; file: string; words: Array<{ text: string; start: number; end: number }>; pause: number | null };
  let cache: Record<string, Entry> = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, "utf-8")) : {};
  const todo = groups.filter((g) => g.lines.some((l) => {
    const c = cache[l.id];
    return !(c && c.sig === sig(g) && fs.existsSync(c.file));
  }));
  if (todo.length) {
    const payload = { provider, voice: o.voice, outDir, maxPause: o.maxPause ?? 0.6, concurrency: 3, groups: todo };
    const out = py<Record<string, { file: string; words: Array<{ text: string; start: number; end: number }>; pause: number | null }>>("tts.py", payload, 20 * 60 * 1000);
    for (const g of todo) for (const l of g.lines) cache[l.id] = { sig: sig(g), ...out[l.id] };
    fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 1));
  }
  const clips = new Map<string, Clip>();
  for (const l of lines) {
    const c = cache[l.id];
    const duration = mediaDuration(c.file);
    clips.set(l.id, { id: l.id, file: c.file, duration, tokens: align(toks.get(l.id)!, c.words, duration), pause: c.pause ?? undefined });
  }
  return clips;
}
