import * as fs from "fs";
import * as path from "path";
import { spawnSync } from "child_process";
import { FFMPEG, PYTHON_DIR, log, mediaDuration, py, sh } from "./util.js";
import { Brief, Line } from "./brief.js";
import { directVoice, VoiceGroup } from "./director.js";
import { gapConfig } from "./gapplan.js";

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
  words?: Array<{ text: string; start: number; end: number }>; // the engine's word times (clip time)
  // measured by src/gaps.ts (faster-whisper + the audio's quiet stretches), clip time:
  speechStart?: number;
  speechEnd?: number;
  quiet?: Array<[number, number]>;
  gapFix?: number; // seconds added to the pause after this line (a gap-gate redo's correction)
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
export function alignTokens(tokens: Array<{ w: string; em: boolean }>, words: Array<{ text: string; start: number; end: number }>, dur: number): Token[] {
  const res: Array<Token & { hit: boolean }> = tokens.map((t) => ({ ...t, s: -1, e: -1, hit: false }));
  let ti = 0;
  for (const b of words) {
    const parts = b.text.split(/\s+/).filter(Boolean);
    const matched: number[] = [];
    for (const part of parts) {
      const np = norm(part);
      if (!np) continue;
      // the rest of a multi-word token ("₹131 crore", "Robert Downey Jr."): its later words extend it, so the
      // highlight lasts until the last one is said (it used to end with the first word)
      const pv = ti - 1;
      const nextExact = ti < res.length && norm(res[ti].w) === np;
      if (!nextExact && pv >= 0 && res[pv].hit && /\s/.test(res[pv].w) && norm(res[pv].w) !== np && norm(res[pv].w).includes(np)) {
        if (!matched.includes(pv)) matched.push(pv);
        continue;
      }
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
  voice: string; // a short name (jean, ryan, andrew, ava, christopher, af_heart) or an engine voice id
  rate: string; // base rate for the edition, e.g. "+0%"
  lang: string;
  provider?: string; // "pocket" | "kokoro" | "edge" | "veena"; see python/tts.py PROVIDERS
  maxPause?: number;
  pauseScale?: number; // no longer used: the pause lengths come from config/design-gates.json gaps (same for Shorts)
  own?: string; // takes.json of the owner's own recording (script.md "own_voice:"): no voice engine speaks at all
  gapFix?: Record<string, Record<string, number>>; // line id → {"s<k>": ms added to sentence end k's built pause}
}

/** Chatterbox Turbo (MIT) with an open speaker: setup-chatterbox.sh puts everything here. It needs no other voice install. */
const CHATTERBOX_DIR = process.env.BRIEF_CHATTERBOX_DIR || path.join(process.env.HOME || "", ".local", "share", "daily-brief", "chatterbox");
export function chatterboxReady(voice = "vctk-p339"): boolean {
  return ["bin/llama-tts", "chatterbox-turbo-BF16.gguf", "mmproj-chatterbox-turbo-F16.gguf", `${voice}.wav`].every((f) => fs.existsSync(path.join(CHATTERBOX_DIR, f)));
}

/**
 * English voices the owner shortlisted (Dec 2026, by ear). `--voice-en <name>` picks engine + voice in one go.
 * turbo (Chatterbox, local) is the channel voice since Dec 31 2026: of five samples the only one that wasn't "too damn fast".
 * ava (edge, Multilingual) was it from Dec 18 2026 and is the fallback when turbo isn't installed or fails. edge is
 * Microsoft's unofficial read-aloud service, so a failed edge run is re-voiced with local jean (Pocket TTS, CC BY 4.0).
 */
export const EN_VOICES: Record<string, { provider: string; voice: string; note: string }> = {
  turbo: { provider: "chatterbox", voice: "vctk-p339", note: "Chatterbox Turbo, local: the channel voice, speaks whole paragraphs" },
  jean: { provider: "pocket", voice: "jean", note: "Pocket TTS, local: the fallback when edge fails" },
  marius: { provider: "pocket", voice: "marius", note: "Pocket TTS, local" },
  af_heart: { provider: "kokoro", voice: "af_heart", note: "Kokoro, local, female" },
  heart: { provider: "kokoro", voice: "af_heart", note: "Kokoro, local, female" },
  ryan: { provider: "edge", voice: "en-GB-RyanNeural", note: "edge, British" },
  andrew: { provider: "edge", voice: "en-US-AndrewMultilingualNeural", note: "edge (the old default)" },
  ava: { provider: "edge", voice: "en-US-AvaMultilingualNeural", note: "edge, female: the fallback when turbo is not installed" },
  christopher: { provider: "edge", voice: "en-US-ChristopherNeural", note: "edge" },
};
const LOCAL_VOICE_DIR = process.env.BRIEF_VOICE_DIR || path.join(process.env.HOME || "", ".local", "share", "daily-brief", "english-voice");
/** The python of the local voice venv: BRIEF_TTS_PYTHON, the setup-english-voice.sh venv, or the older tts-eval venv. */
export function localVoicePython(): string | undefined {
  return [process.env.BRIEF_TTS_PYTHON, path.join(LOCAL_VOICE_DIR, "venv", "bin", "python"), path.join(process.env.HOME || "", ".cache", "tts-eval", "venv", "bin", "python")].find((p) => !!p && fs.existsSync(p));
}
/** Is a local English voice installed (./setup-english-voice.sh, or BRIEF_TTS_PYTHON)? */
export function localVoiceReady(): boolean {
  return !!localVoicePython();
}

export const DEFAULT_EN = process.env.BRIEF_VOICE_EN || "turbo";

/** Engine + voice for a language. TTS_PROVIDER / TTS_PROVIDER_HI force an engine. */
export function resolveVoice(lang: string, asked?: string): { provider: string; voice: string } {
  if (lang === "hi") return { provider: providerFor("hi"), voice: asked || "hi-IN-MadhurNeural" };
  // the channel voice: turbo (owner's pick by ear, Dec 31 2026); BRIEF_VOICE_EN changes it for every run
  const name = (asked || DEFAULT_EN).trim();
  const known = EN_VOICES[name.toLowerCase()];
  let r = known ? { provider: known.provider, voice: known.voice } : { provider: /Neural$/.test(name) ? "edge" : "pocket", voice: name };
  if (process.env.TTS_PROVIDER) r = { provider: process.env.TTS_PROVIDER, voice: process.env.TTS_PROVIDER === r.provider ? r.voice : process.env.TTS_PROVIDER === "edge" ? EN_VOICES.andrew.voice : process.env.TTS_PROVIDER === "kokoro" ? "af_heart" : "jean" };
  if ((r.provider === "pocket" || r.provider === "kokoro") && !localVoiceReady()) {
    log("WARN", `local English voice not installed (./setup-english-voice.sh): using edge Andrew instead of ${name}`);
    r = { provider: "edge", voice: EN_VOICES.andrew.voice };
  }
  if (r.provider === "chatterbox" && !chatterboxReady(r.voice)) {
    log("WARN", `the Chatterbox voice is not installed (./setup-chatterbox.sh): using edge Ava instead of ${name}`);
    r = { provider: "edge", voice: EN_VOICES.ava.voice };
  }
  return r;
}

/** The line for the description credits, when the voice licence asks for one. */
export function voiceCredit(dir: string): string | null {
  const file = path.join(dir, "provider.json");
  if (!fs.existsSync(file)) return null;
  try {
    const v = JSON.parse(fs.readFileSync(file, "utf-8"));
    if (v.provider === "pocket") return "Voice: Kyutai Pocket TTS (CC BY 4.0)";
    if (v.provider === "chatterbox") return "Voice: Chatterbox Turbo by Resemble AI (MIT), speaker p339 of the VCTK Corpus, CSTR, University of Edinburgh (CC BY 4.0)";
    if (v.provider === "kokoro") return "Voice: Kokoro-82M (Apache-2.0)";
  } catch (e) {
    log("WARN", `voice credit: cannot read ${file} (${String((e as Error).message).slice(0, 120)}): no voice credit line`);
  }
  return null;
}

/**
 * Speech engine per language: TTS_PROVIDER (all) / TTS_PROVIDER_HI, else Hindi uses the local Veena voice
 * (./setup-hindi-voice.sh; owner's pick in listening tests, Dec 2026) and English uses the local Pocket TTS voice
 * (edge when it isn't installed). Hindi does not silently fall back to another voice: without Veena the run stops
 * with the setup hint (TTS_PROVIDER_HI=edge forces the old cloud voice explicitly).
 */
function providerFor(lang: string): string {
  if (process.env.TTS_PROVIDER) return process.env.TTS_PROVIDER;
  if (lang === "hi") {
    if (process.env.TTS_PROVIDER_HI) return process.env.TTS_PROVIDER_HI;
    const dir = process.env.VEENA_DIR || path.join(process.env.HOME || "", ".local", "share", "daily-brief", "veena");
    const ok = fs.existsSync(path.join(dir, "venv", "bin", "python")) && fs.existsSync(dir) && fs.readdirSync(dir).some((f) => f.endsWith(".gguf"));
    if (!ok) throw new Error(`Hindi voice (Veena) is not installed in ${dir}: run ./setup-hindi-voice.sh (or set TTS_PROVIDER_HI=edge)`);
    return "veena";
  }
  return localVoiceReady() ? "pocket" : "edge";
}

const ENGINE_VERSION = 8; // 8: pauses built to the config lengths with room tone (gap gate); bump when synthesis changes so cached clips are redone (3: phrase-by-phrase + breaths, 4: tighter trims, 5: dead air over a pause's target taken out, 6: pauses measured from the real silence, 7: "No." ends a sentence, pause = longest silence near the gap)

/** script.md "own_voice: path/to/takes.json" (from the run folder): the owner recorded the lines. takes.json is a list of
 *  { text, file, words: [{ text, start, end }] }, one per line of the script, texts equal but for punctuation and marks. */
export function ownVoice(root: string): string | undefined {
  const md = path.join(root, "script.md"), m = fs.existsSync(md) ? /^own_voice:\s*(\S+)/m.exec(fs.readFileSync(md, "utf-8")) : null;
  if (!m) return undefined;
  const f = path.resolve(root, m[1]);
  if (!fs.existsSync(f)) throw new Error(`own_voice: no file ${f}`);
  return f;
}

/**
 * Speak the edition. Lines are grouped and prosody-directed by director.ts, spoken per group, and cut back into
 * one clip per line. Unchanged groups are reused from voice/cache.json.
 */
export function synthesize(brief: Brief, lines: Line[], outDir: string, o: VoiceOpts): Map<string, Clip> {
  fs.mkdirSync(outDir, { recursive: true });
  const picked = o.own ? { provider: "own", voice: `${o.own}@${fs.statSync(o.own).mtimeMs}` } : o.provider ? { provider: o.provider, voice: o.voice } : resolveVoice(o.lang, o.voice);
  const provider = picked.provider;
  o = { ...o, voice: picked.voice };
  const toks = new Map(lines.map((l) => [l.id, tokenize(l.text)]));
  // jean reads at ~195 wpm on her own (edge Andrew ~180): local voices get a slightly slower base on every format
  const local = provider === "pocket" || provider === "kokoro";
  const byId = new Map(lines.map((l) => [l.id, l as any]));
  const nextOf = new Map(lines.map((l, i) => [l.id, lines[i + 1] as any]));
  // what the pause builder (tts.py perform) needs per line: [pause N], `~` pickups, and a redo's corrections
  const groups = directVoice(brief, lines, o.lang, local ? process.env.BRIEF_TTS_RATE || "-3%" : o.rate, provider).map((g) => ({
    ...g,
    ...(o.own ? { mood: "body" as typeof g.mood, rate: "+0%" } : {}), // a real recording is never sped up
    lines: g.lines.map((gl) => {
      const l = byId.get(gl.id) || {};
      const fx = Object.fromEntries(Object.entries(o.gapFix?.[gl.id] || {}).filter(([k, v]) => /^s\d+$/.test(k) && v).map(([k, v]) => [k.slice(1), Math.round(v)]));
      return { ...gl, pause: l.pause, pickups: l.pickups?.length ? l.pickups : undefined, pickupEnd: l.pickupEnd || nextOf.get(gl.id)?.pickupStart || undefined, fix: Object.keys(fx).length ? fx : undefined };
    }),
  }));
  const sig = (g: VoiceGroup | (typeof groups)[number]) => JSON.stringify([ENGINE_VERSION, provider, provider === "veena" ? `${process.env.VEENA_VOICE || "kavya"}@${process.env.VEENA_TEMPO || "1.12"}` : o.voice, g.rate, g.pitch, g.volume, gapConfig().lengths_ms, g.lines]);
  const cacheFile = path.join(outDir, "cache.json");
  type Entry = { sig: string; file: string; words: Array<{ text: string; start: number; end: number }>; pause: number | null };
  let cache: Record<string, Entry> = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, "utf-8")) : {};
  const todo = groups.filter((g) => g.lines.some((l) => {
    const c = cache[l.id];
    return !(c && c.sig === sig(g) && fs.existsSync(c.file));
  }));
  // a few groups per call, cache saved after each: a crash or restart only loses the batch in flight
  const BATCH = 6;
  for (let i = 0; i < todo.length; i += BATCH) {
    const part = todo.slice(i, i + BATCH);
    if (todo.length > BATCH) log("VOICE", `groups ${i + 1}–${i + part.length} of ${todo.length}`);
    const payload = { provider, voice: o.voice, outDir, maxPause: o.maxPause ?? 0.8, gapTable: gapConfig().lengths_ms, concurrency: 3, groups: part };
    let out: Record<string, { file: string; words: Array<{ text: string; start: number; end: number }>; pause: number | null }>;
    try {
      out = py("tts.py", payload, 30 * 60 * 1000);
    } catch (e) {
      // a local voice that fails redoes the WHOLE edition with edge (never two voices in one video)
      // edge (Ava, Andrew…) is Microsoft's unofficial read-aloud service and can stop working any day: redo the whole
      // edition with the local jean voice when it is installed
      if (provider === "edge" && o.lang !== "hi" && localVoiceReady() && !process.env.TTS_PROVIDER) {
        log("WARN", `edge voice failed (${String((e as Error).message).split("\n")[0].slice(0, 160)}): the edition is voiced with local jean instead`);
        return synthesize(brief, lines, outDir, { ...o, provider: "pocket", voice: "jean" });
      }
      if (provider === "chatterbox") {
        log("WARN", `Chatterbox voice failed (${String((e as Error).message).split("\n")[0].slice(0, 160)}): the edition is voiced with edge Ava instead`);
        return synthesize(brief, lines, outDir, { ...o, provider: "edge", voice: EN_VOICES.ava.voice });
      }
      if (provider !== "pocket" && provider !== "kokoro") throw e; // "own" too: never another voice instead of the owner's
      log("WARN", `${provider} voice failed (${String((e as Error).message).split("\n")[0].slice(0, 160)}): the edition is voiced with edge Andrew instead`);
      return synthesize(brief, lines, outDir, { ...o, provider: "edge", voice: EN_VOICES.andrew.voice });
    }
    for (const g of part) for (const l of g.lines) cache[l.id] = { sig: sig(g), ...out[l.id] };
    fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 1));
  }
  fs.writeFileSync(path.join(outDir, "provider.json"), JSON.stringify({ provider, voice: o.voice }));
  const clips = new Map<string, Clip>();
  for (const l of lines) {
    let c = cache[l.id];
    // "~what~" in the script: draw the word out ("whaaaat") by slowing just that word
    const st = (l as any).stretch as string[] | undefined;
    if (st?.length) c = stretchWords(c, st);
    const duration = mediaDuration(c.file);
    const extra = (l as any).pause as number | undefined;
    const pause = extra ? Math.max(c.pause ?? 0, extra) : c.pause ?? undefined;
    clips.set(l.id, { id: l.id, file: c.file, duration, tokens: alignTokens(toks.get(l.id)!, c.words, duration), pause, words: c.words });
  }
  return clips;
}

/** Slow the named words of a clip down (atempo ≈ 0.45 → "whaaaat") and shift the word timings after them. */
function stretchWords<T extends { file: string; words: Array<{ text: string; start: number; end: number }> }>(c: T, targets: string[], factor = 0.45): T {
  const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9\u0900-\u097f']/g, "");
  const want = new Set(targets.map(norm));
  const hits = c.words.map((w, i) => (want.has(norm(w.text)) ? i : -1)).filter((i) => i >= 0);
  if (!hits.length) return c;
  const i = hits[0];
  const w = c.words[i];
  const a = Math.max(0, w.start - 0.01);
  const b = w.end + 0.03;
  const out = c.file.replace(/\.wav$/, `.stretch-${norm(w.text)}.wav`);
  if (!fs.existsSync(out) || fs.statSync(out).mtimeMs < fs.statSync(c.file).mtimeMs) {
    const tempo = factor >= 0.5 ? `atempo=${factor}` : `atempo=0.5,atempo=${(factor / 0.5).toFixed(3)}`;
    const fc = `[0]atrim=0:${a.toFixed(3)},asetpts=N/SR/TB[x];[0]atrim=${a.toFixed(3)}:${b.toFixed(3)},asetpts=N/SR/TB,${tempo},volume=1.12[y];[0]atrim=${b.toFixed(3)},asetpts=N/SR/TB[z];[x][y][z]concat=n=3:v=0:a=1`;
    sh(FFMPEG, ["-y", "-v", "error", "-i", c.file, "-filter_complex", fc, "-ar", "24000", "-ac", "1", out]);
  }
  const grow = (b - a) * (1 / factor - 1);
  const words = c.words.map((x, k) => (k < i ? x : k === i ? { ...x, end: +(x.end + grow).toFixed(3) } : { ...x, start: +(x.start + grow).toFixed(3), end: +(x.end + grow).toFixed(3) }));
  return { ...c, file: out, words };
}

/**
 * Listen back (python/voice_check.py): transcribe every line's clip with faster-whisper and compare it with the
 * script; dropped, garbled or doubled words are written to <edition>/voice/report.json and logged as WARN. Report
 * only, never fails the run. Reused while the clips and words are unchanged. Skipped (WARN) without the local voice
 * venv, which has faster-whisper. BRIEF_VOICE_CHECK=0 turns it off.
 */
export function checkVoice(lines: Line[], clips: Map<string, Clip>, outDir: string): { ok: boolean; flagged: Array<{ id: string; wer: number; missing: string[]; extra: string[]; repeated: string[] }>; wpm: number } | null {
  if (process.env.BRIEF_VOICE_CHECK === "0") return null;
  const pyBin = localVoicePython() || [path.join(PYTHON_DIR, ".venv", "bin", "python")].find((p) => fs.existsSync(p)); // the word-timing venv listens as well
  if (!pyBin) {
    log("WARN", "voice check skipped: no local voice venv with faster-whisper (./setup-english-voice.sh)");
    return null;
  }
  const items = lines
    .filter((l) => clips.has(l.id))
    .map((l) => ({ id: l.id, text: String((l as any).say || l.text).replace(/\*\*/g, "").replace(/~([^~\s]+)~/g, "$1"), file: clips.get(l.id)!.file }));
  const sig = JSON.stringify(items.map((i) => [i.id, i.text, fs.existsSync(i.file) ? fs.statSync(i.file).mtimeMs : 0]));
  const out = path.join(outDir, "report.json");
  const sigFile = path.join(outDir, "report.sig");
  if (fs.existsSync(out) && fs.existsSync(sigFile) && fs.readFileSync(sigFile, "utf-8") === sig) return JSON.parse(fs.readFileSync(out, "utf-8"));
  const r = spawnSync(pyBin, ["-I", path.join(PYTHON_DIR, "voice_check.py")], { input: JSON.stringify({ lines: items, out }), encoding: "utf-8", maxBuffer: 64 * 1024 * 1024, timeout: 20 * 60 * 1000 });
  if (r.status !== 0) {
    log("WARN", `voice check failed: ${(r.stderr || r.error?.message || "").trim().split("\n").pop()?.slice(0, 200)}`);
    return null;
  }
  fs.writeFileSync(sigFile, sig);
  return JSON.parse(r.stdout);
}
