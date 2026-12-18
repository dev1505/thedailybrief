import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { spawn, ChildProcess } from "child_process";
import { log, ENGINE_ROOT } from "./util.js";

/**
 * Hinglish writer: rewrites the English script the way a young Indian YouTuber would *say* it — Hindi grammar in
 * Devanagari, everyday English words left in English (Latin script), short spontaneous sentences — instead of a
 * machine translation into formal Hindi ("मार्वल की आगामी चलचित्र…").
 *
 * Any OpenAI-compatible chat endpoint works:
 *   - local, free: llama.cpp `llama-server` (spawned automatically when a GGUF model is installed, see below),
 *     Ollama (`BRIEF_LLM_URL=http://127.0.0.1:11434/v1 BRIEF_LLM_MODEL=gemma3:4b`), LM Studio
 *   - cloud: any provider with an OpenAI-compatible API (`BRIEF_LLM_URL`, `BRIEF_LLM_MODEL`, `BRIEF_LLM_KEY`)
 *
 * Auto-spawn: if no BRIEF_LLM_URL is set and `~/.local/share/daily-brief/llm/` (or BRIEF_LLM_DIR) holds
 * `llama-server` and a `.gguf` (`./setup-hinglish.sh` installs both; `model.txt` names the model to use), the server is started for the rewrite and stopped right after, so the RAM is free
 * again before voice and rendering.
 *
 * Safety: every line is checked — all digits and proper names of the English line must survive. A line that fails
 * twice falls back to the old translation path, so facts are never invented.
 */

export interface HItem {
  id: string;
  en: string;
  kind: "say" | "screen"; // spoken narration vs on-screen text (headline card, label)
}

const SYSTEM = `You are the voice of a Hindi YouTube channel loved by Gen Z and young Indians (16-30). You turn an English news script into what a popular Hindi creator would actually SAY on camera: warm, curious, a little dramatic, talking straight to the viewer like a friend. It must never sound like a translated article or a news anchor.

HOW IT SHOULD SOUND (this is the target):
"Marvel की नई movie, Avengers: Doomsday, आ गई है दोस्तों... क्या आपने देखी? आप सबको लग रहा होगा कि इस बार कुछ बहुत बड़ा होने वाला है। पर सच बताऊँ? पूरी कहानी अभी तक किसी को पता ही नहीं है।"

STYLE
1. Talk TO the viewer: "दोस्तों", "आप", "आप लोग", "क्या आपको पता है...?", "आपने notice किया?". Ask questions, create curiosity, then answer.
2. Rhythm like a trailer: short line, short line, then one longer line. One emotion per sentence (surprise, doubt, excitement, shock). Use "..." for a dramatic beat (max one per line).
3. Hinglish: Hindi grammar in Devanagari; everyday English words stay English in Latin script (movie, fans, critics, box office, hype, plan, twist, market, shares, profit, deal, launch, update, record). Names of people, films, brands, outlets: Latin script exactly as given.
4. Natural spoken connectors (vary them): "पर सच बताऊँ?", "और यहीं पे कहानी में twist आता है", "लेकिन बात यहीं खत्म नहीं होती", "सीधी सी बात है", "मतलब", "ऊपर से", "अब सवाल ये है कि...", "चलो, एक-एक करके समझते हैं".
5. NEVER: stage directions or lecture fillers ("अब सुनो", "ध्यान दो", "सोचो ज़रा", "देखिए", "जानिये"), news-anchor or bookish Hindi (आगामी, चलचित्र, अत्यधिक, दर्शकगण, समीक्षक, प्रकाशित, विभाजित, निवेशक, घोषणा, उत्साह, प्रतिक्रिया, वर्तमान, नवीनतम, अनुसार), and label-style lines ("Next: rapid fire", "Genre: action") — turn those into a natural sentence or bridge ("चलो, अब fast-fast कुछ और headlines देखते हैं").
6. Gen Z flavour, lightly (max one per scene, only where it fits): literally, hype, scene, vibe, full on, "भाई", "crazy". No cringe slang.
7. Facts: same facts only, never add facts, numbers, opinions or names. Keep every number as digits (122, 15, $1 billion, 3.5%) and make numbers feel big ("पूरे 122 headlines, सिर्फ़ तीन दिन में"). "According to X" → "X के मुताबिक" or "X बता रहा है कि".
8. Keep **double asterisks** around the same name or number as in the English line.
9. Each id keeps its own facts (the visuals follow the lines), about the same length; you may change the order of words and add a short question or reaction. End Hindi sentences with "।", questions with "?".
10. kind "screen" = text shown on screen (headline, title): short and punchy, no fillers, no questions to the viewer.

Reply with ONLY a JSON object mapping every id to its Hinglish line.`;

const EXAMPLE_IN = [
  { id: "a", kind: "say", en: "‘Avengers: Doomsday’ Reviews: Here’s what critics are saying." },
  { id: "b", kind: "say", en: "**122 headlines** in three days." },
  { id: "c", kind: "say", en: "**15 outlets** are on it. But there's a twist most people missed." },
  { id: "d", kind: "say", en: "Next: rapid fire." },
  { id: "e", kind: "say", en: "Critics brand Avengers: Doomsday ‘worst film in Marvel history’." },
  { id: "f", kind: "say", en: "According to Reuters, the company's profit rose **12%** to $3.4 billion." },
  { id: "g", kind: "say", en: "Released: **December 14, 2026**." },
  { id: "i", kind: "say", en: "Directed by **Joe Russo and Anthony Russo**." },
  { id: "j", kind: "say", en: "Starring **Chris Hemsworth**, **Sebastian Stan** and **Letitia Wright**." },
  { id: "h", kind: "screen", en: "Critics are divided over the latest Marvel film" },
];
const EXAMPLE_OUT = {
  a: "Avengers: Doomsday आ गई है दोस्तों... और critics इसके बारे में जो बोल रहे हैं, वो आप सुनोगे तो चौंक जाओगे।",
  b: "पूरे **122 headlines**, वो भी सिर्फ़ तीन दिन में!",
  c: "**15 outlets** इसी के पीछे पड़े हैं। पर सच बताऊँ? एक twist है, जो ज़्यादातर लोगों ने miss कर दिया।",
  d: "चलो, अब fast-fast कुछ और headlines देखते हैं।",
  e: "कुछ critics तो Avengers: Doomsday को सीधा Marvel history की सबसे खराब film बोल रहे हैं। सबसे खराब!",
  f: "Reuters बता रहा है कि company का profit **12%** बढ़कर $3.4 billion पहुँच गया।",
  g: "और ये release हुई थी **December 14, 2026** को।",
  i: "इसे direct किया है **Joe Russo and Anthony Russo** ने, यानी वही Russo brothers।",
  j: "और cast में हैं **Chris Hemsworth**, **Sebastian Stan** और **Letitia Wright**।",
  h: "नई Marvel film पर critics बँटे",
};

/* Words that start sentences or are common English, not names — not required to survive. */
const NOT_NAMES = new Set(
  "a an the and but or so if then next and finally according critics fans people why what who how when where this that these those it its it's here there now today stay rapid fire big not all more one two three four five six seven eight nine ten up down green red read let wait think plot ouch everyone momentum genre released released: directed starring part keep and don't didn't".split(" ")
);

/* Everyday English words (the voice lexicon) are not names either: "Reviews", "Deals" in Title Case headlines. */
let COMMON: Set<string> | null = null;
function isCommon(w: string): boolean {
  if (!COMMON) {
    COMMON = new Set(["here", "here's", "what", "says", "saying", "review", "reviews", "explained", "everything", "know"]);
    try {
      const lex = JSON.parse(fs.readFileSync(path.join(ENGINE_ROOT, "python", "hinglish_lexicon.json"), "utf-8"));
      for (const k of Object.keys(lex)) if (!k.startsWith("_") && !/^(marvel|avengers|doomsday|dune|thor|russo|google|netflix|instagram|youtube|iphone|india|hollywood|sensex|nifty|mcu)$/.test(k)) COMMON.add(k);
    } catch (e) {
      log("WARN", `Hinglish lexicon unreadable (${String((e as Error).message).slice(0, 120)}): common-word check is reduced`);
    }
  }
  return COMMON.has(w.toLowerCase());
}

function digitsOf(s: string): string[] {
  return (s.replace(/\*\*/g, "").match(/\d+(?:[.,]\d+)*/g) || []).map((d) => d.replace(/,/g, ""));
}
function namesOf(s: string): string[] {
  const out: string[] = [];
  // Headline Title Case ("Sets A Record Score"): only the quoted titles count as names
  const words = s.replace(/\*\*/g, "").split(/\s+/).filter((w) => /[A-Za-z]/.test(w));
  const FN = /^(A|An|The|Of|In|On|At|To|For|With|And|But|Or|Not|Is|Are|Was|Has|Have|Will|Its|Their|From|By|As|Into|Over|After)$/;
  if (words.slice(1).some((w) => FN.test(w.replace(/[^A-Za-z]/g, "")))) {
    for (const m of s.matchAll(/[‘'"“]([^’'"”]{2,60})[’'"”]/g))
      m[1].split(/\s+/).forEach((w) => {
        const t = w.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "");
        if (/^[A-Z][A-Za-z0-9.&-]+$/.test(t) && !NOT_NAMES.has(t.toLowerCase()) && !isCommon(t)) out.push(t);
      });
    return out;
  }
  const clean = s.replace(/\*\*/g, "").replace(/[‘’“”"]/g, " ");
  for (const sent of clean.split(/(?<=[.!?:])\s+/)) {
    sent
      .split(/\s+/)
      .slice(1) // the first word of a sentence is capitalised anyway
      .forEach((w) => {
        const t = w.replace(/^[^A-Za-z]+|[^A-Za-z0-9]+$/g, "").replace(/'s$/, "");
        if (/^[A-Z][A-Za-z0-9.&-]{1,}$/.test(t) && !NOT_NAMES.has(t.toLowerCase()) && !isCommon(t)) out.push(t);
      });
  }
  return out;
}

/** Why a rewrite is not acceptable (empty = fine). */
function checkLine(en: string, hi: string, kind: "say" | "screen" = "say"): string[] {
  const problems: string[] = [];
  if (!hi || !hi.trim()) return ["empty"];
  const hd = digitsOf(hi).join(" ");
  for (const d of digitsOf(en)) if (!hd.includes(d)) problems.push(`number ${d} missing`);
  const low = hi.toLowerCase();
  for (const n of namesOf(en)) if (!low.includes(n.toLowerCase())) problems.push(`name ${n} missing`);
  if ((hi.match(/\*\*/g) || []).length % 2) problems.push("unbalanced **");
  // narration must be Hinglish; an on-screen headline may stay in its original English (it is a quote)
  if (kind === "say" && !/[ऀ-ॿ]/.test(hi) && /[a-z]{3,}\s+[a-z]{3,}\s+[a-z]{3,}/i.test(en) && en.split(/\s+/).length > 5) problems.push("not Hinglish (no Hindi)");
  return problems;
}

/* Formal words a small model may still produce → what people say. Applied after the LLM as a safety net. */
const POLISH: Array<[RegExp, string]> = [
  [/आगामी/g, "आने वाली"], [/चलचित्र/g, "film"], [/अत्यधिक/g, "बहुत"], [/समीक्षकों/g, "critics"], [/समीक्षक/g, "critics"],
  [/दर्शकों/g, "लोगों"], [/प्रकाशित (किया|की|किए)/g, "छापी"], [/निवेशकों/g, "investors"], [/निवेशक/g, "investors"],
  [/घोषणा की/g, "announce किया"], [/प्रतिक्रियाएँ/g, "reactions"], [/प्रतिक्रिया/g, "reaction"], [/वर्तमान में/g, "अभी"], [/सिनेमाघरों/g, "theatres"], [/सिनेमाघर/g, "theatre"],
];
export function polish(s: string): string {
  for (const [a, b] of POLISH) s = s.replace(a, b);
  // *word* (single asterisks) → **word**, the emphasis markup the engine uses
  s = s.replace(/(?<!\*)\*(?!\*)([^*\n]{1,60}?)(?<!\*)\*(?!\*)/g, "**$1**");
  // a stray, unbalanced double quote at either end (small models add them)
  if ((s.match(/[“”"]/g) || []).length % 2) s = s.trim().replace(/[“”"]$/, "").replace(/^[“”"]/, "");
  // stage-direction fillers real people don't say ("अब सुनो", "ध्यान दो", "सुन लो भाई", "देखिए")
  s = s
    .replace(/(^|[।?!.]\s*)(?:अब\s+|और\s+)?(?:सुनो|सुनिए|सुन लो|देखिए|देखो|ध्यान दो|ज़रा ध्यान दो|सोचो ज़रा|सोचिए)(?:\s+(?:भाई|दोस्तों|यार))?(?:\s*[,!।]\s*|\s+(?=[A-Z]))/g, "$1")
    .replace(/,?\s*सुन लो(?:\s+(?:भाई|दोस्तों))?\s*([!।])/g, "$1");
  // more formal words (machine-translation fallback): नवीनतम → नई, अनुसार → मुताबिक
  s = s.replace(/नवीनतम/g, "नई").replace(/के अनुसार/g, "के मुताबिक");
  return s.replace(/\s+([,।?!])/g, "$1").replace(/\s{2,}/g, " ").trim();
}

// ---------------------------------------------------------------------------------------------------------------
// endpoint: configured URL, or a llama-server we start and stop ourselves

interface Endpoint {
  url: string;
  model: string;
  key?: string;
  stop: () => void;
}

const LLM_DIR = process.env.BRIEF_LLM_DIR || path.join(os.homedir(), ".local", "share", "daily-brief", "llm");

function findLocal(): { bin: string; gguf: string } | null {
  if (!fs.existsSync(LLM_DIR)) return null;
  const bin = [path.join(LLM_DIR, "llama-server"), ...fs.readdirSync(LLM_DIR).map((d) => path.join(LLM_DIR, d, "llama-server"))].find((p) => fs.existsSync(p));
  const pick = path.join(LLM_DIR, "model.txt");
  const want = process.env.BRIEF_LLM_GGUF || (fs.existsSync(pick) ? fs.readFileSync(pick, "utf-8").trim() : "");
  const ggufs = fs.readdirSync(LLM_DIR).filter((f) => f.endsWith(".gguf"));
  const gguf = want ? (path.isAbsolute(want) ? want : path.join(LLM_DIR, want)) : ggufs.length ? path.join(LLM_DIR, ggufs.sort()[0]) : "";
  return bin && gguf && fs.existsSync(gguf) ? { bin, gguf } : null;
}

async function up(url: string, key?: string): Promise<boolean> {
  try {
    const r = await fetch(url.replace(/\/v1\/?$/, "") + "/v1/models", { headers: key ? { Authorization: `Bearer ${key}` } : {}, signal: AbortSignal.timeout(3000) });
    return r.ok;
  } catch {
    return false;
  }
}

async function openEndpoint(): Promise<Endpoint | null> {
  const url = process.env.BRIEF_LLM_URL;
  if (url) {
    const key = process.env.BRIEF_LLM_KEY;
    if (await up(url, key)) return { url: url.replace(/\/$/, ""), model: process.env.BRIEF_LLM_MODEL || "default", key, stop: () => {} };
    log("HINDI", `Hinglish writer at ${url} is not reachable`);
    return null;
  }
  const local = findLocal();
  if (!local) return null;
  const port = 8000 + Math.floor(Math.random() * 900);
  // gentle on a laptop: half the cores (max 6) at low priority, so the desktop stays usable while it writes
  const threads = String(Math.max(2, Math.min(6, Math.floor(os.cpus().length / 2))));
  log("HINDI", `Starting local Hinglish writer (${path.basename(local.gguf)}, ${threads} threads)`);
  const args = [local.bin, "-m", local.gguf, "--port", String(port), "--host", "127.0.0.1", "-c", "8192", "-t", threads, "--no-webui"];
  const child: ChildProcess = spawn(fs.existsSync("/usr/bin/nice") ? "/usr/bin/nice" : args[0], fs.existsSync("/usr/bin/nice") ? ["-n", "15", ...args] : args.slice(1), {
    stdio: "ignore",
    env: { ...process.env, LD_LIBRARY_PATH: `${path.dirname(local.bin)}:${process.env.LD_LIBRARY_PATH || ""}` },
  });
  const stop = () => {
    if (!child.killed) child.kill("SIGTERM");
  };
  process.once("exit", stop);
  const base = `http://127.0.0.1:${port}/v1`;
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) break;
    try {
      const r = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(2000) });
      if (r.ok) return { url: base, model: path.basename(local.gguf), stop };
    } catch {} // optional: the server is not up yet, poll again
    await new Promise((r) => setTimeout(r, 1000));
  }
  stop();
  log("HINDI", "Local Hinglish writer did not start");
  return null;
}

async function chat(ep: Endpoint, user: string): Promise<string> {
  const body = {
    model: ep.model,
    temperature: 0.6,
    top_p: 0.9,
    max_tokens: 3000,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: JSON.stringify(EXAMPLE_IN) },
      { role: "assistant", content: JSON.stringify(EXAMPLE_OUT) },
      { role: "user", content: user },
    ],
  };
  const r = await fetch(`${ep.url}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(ep.key ? { Authorization: `Bearer ${ep.key}` } : {}) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10 * 60 * 1000),
  });
  if (!r.ok) throw new Error(`LLM HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = (await r.json()) as any;
  return j.choices?.[0]?.message?.content || "";
}

function parseJson(s: string): Record<string, string> {
  const a = s.indexOf("{");
  const b = s.lastIndexOf("}");
  if (a < 0 || b < a) return {};
  try {
    return JSON.parse(s.slice(a, b + 1));
  } catch {
    return {};
  }
}

/**
 * Address words are spice: "दोस्तों" at most 3× per video and once per scene, "भाई"/"यार" at most 2× per video.
 * Extra ones are removed with their comma, so "क्या सीन है, दोस्तों?" → "क्या सीन है?".
 */
export function tidyAddress(order: string[][], out: Map<string, string>): void {
  const limits: Array<[string, number]> = [["दोस्तों", 3], ["भाई", 2], ["यार", 2]];
  const used: Record<string, number> = {};
  const D = "[\\u0900-\\u097F]";
  for (const ids of order) {
    const inScene: Record<string, number> = {};
    for (const id of ids) {
      let s = out.get(id);
      if (!s) continue;
      for (const [w, max] of limits) {
        const re = new RegExp(`(?<!${D})${w}(?!${D})`, "g");
        s = s.replace(re, (m) => {
          if ((used[w] || 0) < max && !inScene.any) {
            used[w] = (used[w] || 0) + 1;
            inScene.any = 1;
            return m;
          }
          return "\u0000";
        });
        s = s.replace(/,?\s*\u0000\s*,?\s*/g, " ").replace(/\s+([,।?!.])/g, "$1").replace(/^[,\s]+/, "").replace(/\s{2,}/g, " ").trim();
      }
      out.set(id, s);
    }
  }
}

/**
 * Rewrite batches of lines (one batch = one scene, so the model sees the flow). Returns id → Hinglish for every
 * line that passed the checks; missing ids are left to the caller's fallback. Results are cached by English text.
 */
export async function rewriteHinglish(batches: Array<{ context: string; items: HItem[] }>, cacheFile: string): Promise<Map<string, string>> {
  const cache: Record<string, string> = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, "utf-8")) : {};
  const key = (it: HItem) => `${it.kind}|${it.en}`;
  const out = new Map<string, string>();
  const todo = batches
    .map((b) => ({ ...b, items: b.items.filter((it) => (cache[key(it)] ? (out.set(it.id, polish(cache[key(it)])), false) : true)) }))
    .filter((b) => b.items.length);
  const order = batches.map((b) => b.items.filter((it) => it.kind === "say").map((it) => it.id));
  if (!todo.length) return tidyAddress(order, out), out;

  const ep = await openEndpoint();
  if (!ep) {
    log("HINDI", "No Hinglish writer available — using the formal translation (see the video-audio skill to set one up)");
    return tidyAddress(order, out), out;
  }
  const t0 = Date.now();
  let ok = 0;
  let failed = 0;
  try {
    for (const b of todo) {
      let pending = b.items;
      // 1st try: the whole scene; 2nd: the failed lines with a hint; 3rd: each remaining line on its own
      for (let attempt = 0; attempt < 3 && pending.length; attempt++) {
        const hint = attempt ? "\nKeep every number as digits and every name in Latin script exactly as in the English line." : "";
        const reqs = attempt < 2 ? [pending] : pending.map((it) => [it]);
        let res: Record<string, string> = {};
        for (const part of reqs) {
          try {
            Object.assign(res, parseJson(await chat(ep, `Scene: ${b.context}${hint}\n${JSON.stringify(part.map((it) => ({ id: it.id, kind: it.kind, en: it.en })))}`)));
          } catch (e) {
            log("HINDI", `writer error: ${e instanceof Error ? e.message : e}`);
          }
        }
        const next: HItem[] = [];
        for (const it of pending) {
          const hi = typeof res[it.id] === "string" ? polish(res[it.id]) : "";
          const problems = checkLine(it.en, hi, it.kind);
          if (problems.length && process.env.BRIEF_DEBUG) log("HINDI", `retry ${it.id} (${problems.join(", ")}): ${hi}`);
          if (problems.length) next.push(it);
          else {
            out.set(it.id, hi);
            cache[key(it)] = hi;
            ok++;
          }
        }
        pending = next;
      }
      failed += pending.length;
      fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 1));
    }
  } finally {
    ep.stop();
  }
  tidyAddress(order, out);
  log("HINDI", `Hinglish writer: ${ok} lines rewritten, ${failed} fell back to translation (${Math.round((Date.now() - t0) / 1000)}s)`);
  return out;
}
