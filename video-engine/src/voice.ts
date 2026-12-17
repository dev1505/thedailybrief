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

const ENGINE_VERSION = 2; // bump when synthesis changes so cached clips are redone

/**
 * Speak the edition. Lines are grouped and prosody-directed by director.ts, spoken per group, and cut back into
 * one clip per line. Unchanged groups are reused from voice/cache.json.
 */
export function synthesize(brief: Brief, lines: Line[], outDir: string, o: VoiceOpts): Map<string, Clip> {
  fs.mkdirSync(outDir, { recursive: true });
  const provider = o.provider || process.env.TTS_PROVIDER || "edge";
  const toks = new Map(lines.map((l) => [l.id, tokenize(l.text)]));
  const groups = directVoice(brief, lines, o.lang, o.rate);
  const sig = (g: VoiceGroup) => JSON.stringify([ENGINE_VERSION, provider, o.voice, g.rate, g.pitch, g.volume, g.lines]);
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
