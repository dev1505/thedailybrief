import * as fs from "fs";
import * as path from "path";
import { factKey, normalise, readScript, type CheckItem, type ScriptLine } from "./evidence.js";
import { loadGates } from "./sourcenames.js";

/**
 * Story checks on the script (news plan §2.4, §2.5; owner decision 2026-12-20). Part of `check-facts` and its own
 * command `check-script RUN`:
 *   - KNOWN lines ≤ known_max_share of the spoken words, and never more than known_max_in_row KNOWN lines in a row;
 *   - the first NEW / UNDERREPORTED line is spoken by first_new_by_s (long 0:08, Short 0:03);
 *   - chapter numbers count up (1, 2, 3 …), never a countdown;
 *   - a Short longer than short_max_s (59 s) FAILs with its length.
 * A line's label: a NEW / UNDERREPORTED / CONTEXT / KNOWN tag written on the line (in a comment or brackets), else the
 * labels of the facts it cites (any NEW/UNDERREPORTED → that; all KNOWN → KNOWN; else CONTEXT). Times come from the
 * edition's timeline.json (voice timings) when it is newer than the script; otherwise they are estimated from the
 * words and say so.
 */

export interface StoryLine {
  line: number;
  text: string;
  words: number;
  label: "NEW" | "UNDERREPORTED" | "CONTEXT" | "KNOWN" | "UNTAGGED";
  start: number | null; // seconds
  measured: boolean;
}

export interface StoryCut {
  cut: "long" | "short";
  edition: string;
  lines: StoryLine[];
  length_s: number | null;
  length_measured: boolean;
  items: CheckItem[];
}

const LABELS = ["UNDERREPORTED", "CONTEXT", "KNOWN", "NEW"] as const;
const LABEL_RE = /\b(UNDERREPORTED|CONTEXT|KNOWN|NEW)\b/;

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const mmss = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

/** the label written on the script row itself: `<!-- F003 NEW -->` or `[KNOWN]` */
export function tagOnRow(row: string): string | null {
  for (const m of row.matchAll(/<!--([\s\S]*?)(?:-->|$)|\[([^\]]*)\]/g)) {
    const t = (m[1] ?? m[2] ?? "").match(LABEL_RE);
    if (t) return t[1];
  }
  return null;
}

export function lineLabel(row: string, ids: string[], status: Map<string, string>): StoryLine["label"] {
  const tag = tagOnRow(row);
  if (tag) return tag as StoryLine["label"];
  const st = ids.map((k) => status.get(k)).filter(Boolean) as string[];
  if (!st.length) return "UNTAGGED";
  if (st.includes("NEW")) return "NEW";
  if (st.includes("UNDERREPORTED")) return "UNDERREPORTED";
  if (st.every((s) => s === "KNOWN")) return "KNOWN";
  return "CONTEXT";
}

/** spoken timeline lines in time order: [{start, text}] from <edition>/timeline.json */
export function timelineLines(tl: any): Array<{ start: number; text: string }> {
  const out: Array<{ start: number; text: string }> = [];
  for (const b of Object.values<any>(tl?.blocks || {}))
    for (const l of b?.lines || []) out.push({ start: Number(l.start) || 0, text: norm((l.tokens || []).map((t: any) => t.w).join(" ")) });
  return out.sort((a, b) => a.start - b.start);
}

/** give each script line a start time: matched in the timeline when there is one, else words / rate */
export function timeLines(lines: Array<{ text: string; words: number }>, tl: any | null, g: any): Array<{ start: number; measured: boolean }> {
  const tll = tl ? timelineLines(tl) : [];
  const wps = g.estimate_words_per_s || 2.6;
  const pause = g.estimate_pause_s ?? 0.35;
  let est = 0;
  let cursor = 0;
  return lines.map((l) => {
    const mine = est;
    est += l.words / wps + pause;
    const key = norm(l.text).split(" ").slice(0, 3).join(" ");
    if (key && tll.length) {
      for (let k = cursor; k < tll.length; k++)
        if (tll[k].text.includes(key)) {
          cursor = k + 1;
          return { start: tll[k].start, measured: true };
        }
    }
    return { start: mine, measured: false };
  });
}

/** chapter titles of a cut, in order (section header names and title: lines) */
export function chapterTitles(scriptFile: string, cut: "long" | "short"): Array<{ line: number; title: string }> {
  const rows = fs.readFileSync(scriptFile, "utf-8").replace(/\r/g, "").split("\n");
  const out: Array<{ line: number; title: string }> = [];
  let inSec = false;
  let isShort = false;
  rows.forEach((r, i) => {
    const h = r.match(/^#{1,3}\s+(short\s+)?(\w+)\b\s*:?\s*(.*)$/i);
    if (h) {
      isShort = !!h[1];
      inSec = h[2].toLowerCase() === "section";
      if (inSec && isShort === (cut === "short")) {
        const name = (h[3].split("|")[2] || "").trim();
        if (name) out.push({ line: i + 1, title: name });
      }
      return;
    }
    const t = r.match(/^\s*title\s*:\s*(.*?)\s*(<!--.*)?$/i);
    if (t && inSec && isShort === (cut === "short")) out.push({ line: i + 1, title: t[1] });
  });
  return out;
}

/** numbers written on chapters ("1. The money", "#2", "No. 3", "Chapter 4") must go 1, 2, 3 …; never a countdown */
export function chapterCheck(titles: Array<{ line: number; title: string }>): CheckItem[] {
  const items: CheckItem[] = [];
  const nums: Array<{ line: number; n: number; title: string }> = [];
  for (const t of titles) {
    if (/\bcount\s*-?\s*down\b/i.test(t.title)) items.push({ verdict: "FAIL", check: "story.chapters", detail: `line ${t.line}: "${t.title}" is countdown numbering; chapters count up (1, 2, 3 …)`, line: t.line });
    const m = t.title.match(/^\s*(?:chapter\s+|no\.?\s*|number\s+|#\s*)?(\d{1,2})\s*(?:[.):\-–]|\s)/i);
    if (m) nums.push({ line: t.line, n: Number(m[1]), title: t.title });
  }
  // a section's header name and its title: line may both carry the number: count each number once per chapter
  const seq = nums.filter((x, i) => !(i && nums[i - 1].n === x.n && x.line - nums[i - 1].line < 4));
  seq.forEach((x, i) => {
    const want = i + 1;
    const down = i > 0 && x.n <= seq[i - 1].n;
    if (x.n !== want || down)
      items.push({
        verdict: "FAIL",
        check: "story.chapters",
        detail: `line ${x.line}: chapter "${x.title}" is numbered ${x.n}, but chapters count up from 1 (this one should be ${want}${down ? "; it counts down" : ""})`,
        line: x.line,
      });
  });
  return items;
}

/** run every story check on one cut */
export function storyCut(scriptFile: string, factsStatus: Map<string, string>, cut: "long" | "short", tl: any | null, g: any): StoryCut {
  const rows = fs.readFileSync(scriptFile, "utf-8").replace(/\r/g, "").split("\n");
  const { lines } = readScript(scriptFile);
  const mine = lines.filter((l: ScriptLine) => l.kind === "spoken" && l.block !== "facts" && l.block.startsWith("short ") === (cut === "short") && l.text.length > 1);
  const base = mine.map((l) => ({ line: l.line, text: l.text, words: l.text.split(/\s+/).filter(Boolean).length, label: lineLabel(rows[l.line - 1] || "", l.ids, factsStatus) }));
  const times = timeLines(base, tl, g);
  const out: StoryLine[] = base.map((b, i) => ({ ...b, start: times[i].start, measured: times[i].measured }));
  const edition = cut === "short" ? "en-short" : "en";
  const items: CheckItem[] = [];
  const at = (s: string): CheckItem => ({ verdict: "FAIL", check: s, detail: "" });
  if (!out.length) {
    if (cut === "long") items.push({ ...at("story.lines"), detail: "no spoken lines in the long script" });
    return { cut, edition, lines: out, length_s: null, length_measured: false, items };
  }
  // 1. KNOWN share and KNOWN in a row
  const words = out.reduce((a, l) => a + l.words, 0);
  const known = out.filter((l) => l.label === "KNOWN").reduce((a, l) => a + l.words, 0);
  const share = words ? known / words : 0;
  const untagged = out.filter((l) => l.label === "UNTAGGED").length;
  if (share > g.known_max_share)
    items.push({ verdict: "FAIL", check: "story.known-share", detail: `${cut}: KNOWN lines are ${(share * 100).toFixed(1)} % of the spoken words (${known} of ${words}); the limit is ${Math.round(g.known_max_share * 100)} %. Cut or shorten known lines.` });
  else items.push({ verdict: "PASS", check: "story.known-share", detail: `${cut}: KNOWN ${(share * 100).toFixed(1)} % of ${words} spoken words (limit ${Math.round(g.known_max_share * 100)} %)${untagged ? `; ${untagged} line(s) have no label or fact id and count as not known` : ""}` });
  let run = 0;
  for (const l of out) {
    run = l.label === "KNOWN" ? run + 1 : 0;
    if (run === g.known_max_in_row + 1) items.push({ verdict: "FAIL", check: "story.known-row", detail: `${cut} line ${l.line}: ${run} KNOWN lines in a row (at most ${g.known_max_in_row}): "${l.text.slice(0, 80)}"`, line: l.line });
  }
  // 2. first NEW / UNDERREPORTED fact
  const limit = g.first_new_by_s[cut];
  const first = out.find((l) => l.label === "NEW" || l.label === "UNDERREPORTED");
  // a script written before fact ids / labels (nothing labelled at all) cannot be measured: WARNING, like traceability
  if (!first) items.push({ verdict: untagged === out.length ? "WARNING" : "FAIL", check: "story.first-new", detail: `${cut}: no NEW or UNDERREPORTED line at all (want one by ${mmss(limit)})${untagged ? `; ${untagged} of ${out.length} spoken lines have no fact id or label: tag them <!-- F012 --> (facts.json status) or <!-- NEW -->` : ""}` });
  else {
    const how = first.measured ? "measured" : "estimated";
    const ok = (first.start ?? 0) <= limit;
    items.push({
      verdict: ok ? "PASS" : "FAIL",
      check: "story.first-new",
      detail: `${cut}: first ${first.label} line starts at ${mmss(first.start ?? 0)} (${how}; want by ${mmss(limit)}), line ${first.line}: "${first.text.slice(0, 80)}"`,
      line: first.line,
    });
  }
  // 3. chapters count up
  const ch = chapterCheck(chapterTitles(scriptFile, cut));
  items.push(...(ch.length ? ch : [{ verdict: "PASS" as const, check: "story.chapters", detail: `${cut}: chapter numbers count up (or none are numbered)` }]));
  // 4. a Short over 59 s FAILs, with its length
  let length = 0;
  let measured = false;
  if (tl && Number(tl.duration) > 0) (length = Number(tl.duration)), (measured = true);
  else {
    const last = out[out.length - 1];
    length = (last.start ?? 0) + last.words / (g.estimate_words_per_s || 2.6) + (g.estimate_pause_s ?? 0.35);
  }
  if (cut === "short") {
    const ok = length <= g.short_max_s;
    items.push({
      verdict: ok ? "PASS" : "FAIL",
      check: "story.short-length",
      detail: `short: ${length.toFixed(1)} s ${measured ? "measured (voice timeline)" : "estimated from the words"}; the limit is ${g.short_max_s} s${ok ? "" : `. Cut ${(length - g.short_max_s).toFixed(1)} s of narration.`}`,
    });
  }
  // the owner's rule (2026-12-21): a long video is at most long_max_s (4 minutes), never more
  if (cut === "long" && g.long_max_s) {
    const ok = length <= g.long_max_s;
    items.push({
      verdict: ok ? "PASS" : "FAIL",
      check: "story.long-length",
      detail: `long: ${length.toFixed(1)} s ${measured ? "measured (voice timeline)" : "estimated from the words"}; the limit is ${g.long_max_s} s${ok ? "" : `. Cut ${(length - g.long_max_s).toFixed(1)} s of narration.`}`,
    });
  }
  return { cut, edition, lines: out, length_s: length, length_measured: measured, items };
}

/** facts.json → fact key → status (NEW / KNOWN / …) */
export function factStatuses(runDir: string): Map<string, string> {
  const f = path.join(runDir, "facts.json");
  const m = new Map<string, string>();
  if (!fs.existsSync(f)) return m;
  try {
    const data = JSON.parse(fs.readFileSync(f, "utf-8"));
    const raw: any[] = Array.isArray(data) ? data : Array.isArray(data?.facts) ? data.facts : [];
    const junk: CheckItem[] = [];
    raw.forEach((r, i) => {
      const fct = normalise(r, i, junk);
      if (fct.status) m.set(factKey(fct.id), fct.status);
    });
  } catch {
    /* fact-check reports a broken facts.json */
  }
  return m;
}

/** the timeline of an edition, only when it is newer than the script (else it describes an older script) */
export function freshTimeline(runDir: string, edition: string, scriptFile: string): any | null {
  const f = path.join(runDir, edition, "timeline.json");
  if (!fs.existsSync(f)) return null;
  if (fs.statSync(f).mtimeMs < fs.statSync(scriptFile).mtimeMs) return null;
  try {
    return JSON.parse(fs.readFileSync(f, "utf-8"));
  } catch {
    return null;
  }
}

/** every story check for the run's script.md: the long cut, and the Short when the script has one */
export function storyCheck(runDir: string, scriptFile = path.join(runDir, "script.md")): { ok: boolean; cuts: StoryCut[]; items: CheckItem[] } {
  const g = loadGates().story_check;
  if (!g) throw new Error("config/design-gates.json has no story_check block");
  const status = factStatuses(runDir);
  const { lines } = readScript(scriptFile);
  const cuts: StoryCut[] = [storyCut(scriptFile, status, "long", freshTimeline(runDir, "en", scriptFile), g)];
  if (lines.some((l) => l.block.startsWith("short "))) cuts.push(storyCut(scriptFile, status, "short", freshTimeline(runDir, "en-short", scriptFile), g));
  else {
    // no Short in the script: the engine cuts one from the long brief; its length is measured once it is voiced
    const tl = freshTimeline(runDir, "en-short", scriptFile);
    if (tl && Number(tl.duration) > g.short_max_s)
      cuts.push({ cut: "short", edition: "en-short", lines: [], length_s: tl.duration, length_measured: true, items: [{ verdict: "FAIL", check: "story.short-length", detail: `short: ${Number(tl.duration).toFixed(1)} s measured (voice timeline); the limit is ${g.short_max_s} s` }] });
  }
  const items = cuts.flatMap((c) => c.items);
  return { ok: !items.some((i) => i.verdict === "FAIL"), cuts, items };
}
