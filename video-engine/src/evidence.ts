import * as fs from "fs";
import * as path from "path";
import { findSourceNames, sourceNames, VISIBLE_META } from "./sourcenames.js";

/**
 * Deterministic fact validator (spec §4, §16.2): reads RUN/facts.json (and RUN/script.md when it exists) and writes
 * RUN/fact-check.json with PASS / WARNING / FAIL / REVIEW per item and overall. No network, no model: it only checks
 * what the researcher and fact-checker recorded. Old facts.json files (id/fact/url/date/known/confidence) still load;
 * the newer fields are optional and their absence is a WARNING, never a crash.
 *
 * Script traceability: a script line names its facts in an HTML comment at the end, `<!-- F003, F007 -->` (the
 * script parser drops comments, so the ids are never spoken or shown). See docs/master-script.md "Fact ids".
 */

export type Verdict = "PASS" | "WARNING" | "FAIL" | "REVIEW";
export interface CheckItem {
  verdict: Verdict;
  check: string;
  detail: string;
  fact?: string;
  line?: number;
}

export const STATUSES = ["NEW", "UNDERREPORTED", "CONTEXT", "KNOWN", "RUMOUR", "CONTRADICTED", "OUTDATED", "OPINION"] as const;
export const RELATIONS = ["supports", "contradicts", "explains", "caused_by", "happened_after", "changes_previous_understanding", "provides_context_for"];
/** statuses that may never carry the story (hook, central question, central answer) */
const NOT_CENTRAL = ["RUMOUR", "CONTRADICTED", "OUTDATED", "OPINION"];
const RANK: Record<Verdict, number> = { PASS: 0, WARNING: 1, REVIEW: 2, FAIL: 3 };
const worst = (vs: Verdict[]): Verdict => vs.reduce<Verdict>((a, b) => (RANK[b] > RANK[a] ? b : a), "PASS");

/** source_type → tier (spec §4.4) when the researcher gave a type but no tier */
const TYPE_TIER: Array<[RegExp, number]> = [
  [/official|filing|regulat|court|government|company|press.?release|announcement|primary|document|exchange|studio/i, 1],
  [/interview|transcript|earnings|statement|direct/i, 2],
  [/specialist|trade|industry|journal/i, 3],
  [/news|newspaper|wire|broadcaster|magazine/i, 4],
  [/secondary|aggregat|blog|wiki/i, 5],
  [/social|forum|reddit|community|post|tweet|x\.com|youtube.?comment/i, 6],
];

export interface Fact {
  id: string;
  key: string;
  claim: string;
  status: string;
  url: string;
  eventDate?: string;
  pubDate?: string;
  retrieved?: string;
  tier?: number;
  importance: string;
  central: boolean;
  approved: boolean;
  independent: number;
  raw: any;
}

/** canonical id for comparing: "F001" = "F1" = "f1" = 1 */
export function factKey(id: unknown): string {
  const s = String(id ?? "").trim();
  const m = s.match(/^F?0*(\d+)$/i);
  return m ? `F${m[1] || "0"}` : s.toUpperCase();
}

const DATE = /^(\d{4})(?:-(\d{2})(?:-(\d{2})(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?)?)?$/;
function dateCheck(v: unknown): "ok" | "missing" | "unknown" | "bad" {
  if (v === undefined || v === null || v === "") return "missing";
  const s = String(v).trim();
  if (/^unknown$/i.test(s)) return "unknown";
  const m = s.match(DATE);
  if (!m) return "bad";
  const mo = m[2] ? +m[2] : 1;
  const d = m[3] ? +m[3] : 1;
  return mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? "ok" : "bad";
}
/** day number (UTC days since epoch) of a full or partial date, for ordering checks; NaN when unknown */
function dayOf(v: unknown): number {
  if (dateCheck(v) !== "ok") return NaN;
  const m = String(v).trim().match(DATE)!;
  return Date.UTC(+m[1], (m[2] ? +m[2] : 1) - 1, m[3] ? +m[3] : 1) / 86400000;
}
function host(u: unknown): string {
  try {
    return new URL(String(u)).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

export function normalise(raw: any, i: number, items: CheckItem[]): Fact {
  const id = String(raw?.fact_id ?? raw?.id ?? `#${i + 1}`);
  const add = (verdict: Verdict, check: string, detail: string) => items.push({ verdict, check, detail, fact: id });
  const claim = String(raw?.claim ?? raw?.fact ?? "").trim();
  if (!claim) add("FAIL", "claim", "no claim text");
  const url = String(raw?.source_url ?? raw?.url ?? "").trim();
  if (!url) add("FAIL", "source_url", "no source URL");
  else if (!/^https?:\/\/[^\s/]+\.[^\s]+/i.test(url)) add("FAIL", "source_url", `not a web address: ${url}`);

  // status: the spec's novelty label. Old files had known/fresh/confidence; derive from those with a WARNING.
  let status = String(raw?.status ?? "").toUpperCase();
  if (!(STATUSES as readonly string[]).includes(status)) status = String(raw?.novelty_label ?? "").toUpperCase();
  if (!(STATUSES as readonly string[]).includes(status)) {
    const conf = String(raw?.confidence ?? "").toLowerCase();
    const derived = conf === "rumour" || conf === "rumor" ? "RUMOUR" : raw?.known === true ? "KNOWN" : raw?.fresh === true ? "NEW" : raw?.known === false ? "UNDERREPORTED" : "";
    if (derived) add("WARNING", "status", `no status; ${derived} derived from the old known/fresh/confidence fields`);
    else add("FAIL", "status", `status must be one of ${STATUSES.join("/")} (got ${JSON.stringify(raw?.status ?? null)})`);
    status = derived;
  }
  const conf = String(raw?.confidence ?? "").toLowerCase();
  if ((conf === "rumour" || conf === "rumor") && status !== "RUMOUR") add("FAIL", "status", `confidence says rumour but status is ${status}`);

  // dates: event and publication kept apart, plus retrieval
  const legacyDate = raw?.date;
  const pubDate = raw?.publication_date ?? raw?.published_at ?? raw?.published ?? legacyDate;
  const eventDate = raw?.event_date;
  const retrieved = raw?.retrieved_at ?? raw?.retrieved;
  const pc = dateCheck(pubDate);
  if (pc === "missing") add("FAIL", "publication_date", "no publication date");
  else if (pc === "bad") add("FAIL", "publication_date", `not a date: ${pubDate}`);
  else if (pc === "unknown") add("WARNING", "publication_date", "publication date unknown");
  else if (raw?.publication_date === undefined && legacyDate !== undefined) add("WARNING", "publication_date", "only the old `date` field: read as the first-public date");
  const ec = dateCheck(eventDate);
  if (ec === "missing") add("WARNING", "event_date", "no event date (when it happened, not when it was reported): write the date or \"unknown\"");
  else if (ec === "bad") add("FAIL", "event_date", `not a date: ${eventDate}`);
  else if (ec === "unknown") add("WARNING", "event_date", "event date unknown: do not present it as new");
  const rc = dateCheck(retrieved);
  if (rc === "missing") add("WARNING", "retrieved_at", "no retrieval time");
  else if (rc === "bad") add("FAIL", "retrieved_at", `not a date: ${retrieved}`);
  const pd = dayOf(pubDate), ed = dayOf(eventDate), rd = dayOf(retrieved);
  if (pd - rd > 1) add("FAIL", "dates", `published ${pubDate} after it was retrieved ${retrieved}`);
  if (ed - pd > 1 && !raw?.scheduled) add("WARNING", "dates", `event ${eventDate} is after publication ${pubDate}: say it as scheduled/expected (set "scheduled": true)`);
  if (status === "NEW") {
    const first = Number.isFinite(ed) ? ed : pd;
    const now = Number.isFinite(rd) ? rd : Date.now() / 86400000;
    if (Number.isFinite(first) && now - first > 7) add("WARNING", "status", `NEW but it happened/was first public ${Math.round(now - first)} days before retrieval`);
    if (ec !== "ok") add("WARNING", "status", "NEW needs an identifiable event date");
  }

  // source tier 1-6
  let tier: number | undefined;
  const rawTier = raw?.source_tier ?? raw?.tier;
  if (rawTier !== undefined && rawTier !== null && rawTier !== "") {
    tier = Number(rawTier);
    if (!Number.isInteger(tier) || tier < 1 || tier > 6) add("FAIL", "source_tier", `source tier must be 1-6 (got ${rawTier})`), (tier = undefined);
  } else {
    const st = String(raw?.source_type ?? "");
    const hit = st ? TYPE_TIER.find(([re]) => re.test(st)) : undefined;
    if (hit) tier = hit[1], add("WARNING", "source_tier", `no tier; ${tier} inferred from source_type "${st}"`);
    else add("WARNING", "source_tier", "no source tier (1 original document … 6 social post)");
  }

  // corroboration: independent sources only (same site or "derived_from"/"independent": false does not count)
  const own = host(url);
  const seen = new Set<string>(own ? [own] : []);
  let independent = 0;
  const conf2 = Array.isArray(raw?.independent_confirmation) ? raw.independent_confirmation : [];
  for (const c of conf2) {
    const u = typeof c === "string" ? c : c?.url ?? c?.source_url;
    if (typeof c === "object" && c && (c.independent === false || c.derived_from || c.same_origin)) continue;
    const h = host(u);
    if (!h) {
      add("WARNING", "corroboration", `confirmation without a URL: ${JSON.stringify(c).slice(0, 80)}`);
      continue;
    }
    if (seen.has(h)) continue;
    seen.add(h);
    independent++;
  }
  const sources = (url ? 1 : 0) + independent;
  if (raw?.corroboration !== undefined && Number(raw.corroboration) > sources)
    add("WARNING", "corroboration", `says ${raw.corroboration} sources but lists ${sources} independent one(s)`);
  if (tier === 6 && independent === 0 && status !== "RUMOUR" && raw?.approved_for_script !== false)
    add("FAIL", "source_tier", "only a social/community post (tier 6, a lead): mark it RUMOUR, confirm it, or do not approve it");

  // contradictions are kept, never silently resolved
  const contra = Array.isArray(raw?.contradicting_sources) ? raw.contradicting_sources : [];
  for (const c of contra) {
    const ok = typeof c === "object" && c && (c.url || c.source_url) && (c.claim || c.disagreement || c.says);
    if (!ok) add("WARNING", "contradiction", `contradicting source should record url + what it says + its date: ${JSON.stringify(c).slice(0, 80)}`);
  }
  const resolution = raw?.resolution ?? raw?.contradiction_resolution;
  if (contra.length && status !== "CONTRADICTED" && !resolution)
    add("REVIEW", "contradiction", `${contra.length} source(s) disagree but it is marked ${status || "?"} with no recorded resolution: mark CONTRADICTED or record why one side wins`);
  if (status === "CONTRADICTED" && !contra.length && !raw?.disagreement) add("WARNING", "contradiction", "CONTRADICTED but the other side is not recorded (contradicting_sources)");
  if (status === "OPINION" && !(raw?.attributed_to || raw?.who || raw?.source_title || raw?.source))
    add("WARNING", "opinion", "OPINION without saying whose opinion (attributed_to)");

  const importance = String(raw?.importance ?? "").toLowerCase();
  return {
    id,
    key: factKey(id),
    claim,
    status,
    url,
    eventDate: eventDate === undefined ? undefined : String(eventDate),
    pubDate: pubDate === undefined ? undefined : String(pubDate),
    retrieved: retrieved === undefined ? undefined : String(retrieved),
    tier,
    importance,
    central: raw?.central === true,
    approved: raw?.approved_for_script !== false,
    independent: sources,
    raw,
  };
}

/* ---------------- script traceability ---------------- */

export interface ScriptLine {
  line: number;
  raw?: string; // the line as written (comments removed), [say: …] and marks included
  block: string; // "hook", "short hook", "section money", "facts", …
  kind: "spoken" | "card" | "screen";
  text: string; // tags and marks removed
  ids: string[]; // canonical fact keys
  hook: boolean;
  punch: boolean;
}
const HEAD = /^#{1,3}\s+(short\s+)?(hook|intro|workspace|prep|board|section|recap|takeaways|outro|facts|images|notes)\b\s*:?\s*(.*)$/i;
const LIST = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/;
const ID_IN_COMMENT = /\bF\d{1,4}\b/gi;
const BRACKET_IDS = /\[(?:facts?\s*:?\s*)?(F\d{1,4}(?:\s*[,; ]\s*F\d{1,4})*)\]/gi;

export function readScript(file: string): { lines: ScriptLine[]; meta: Record<string, string> } {
  const src = fs.readFileSync(file, "utf-8").replace(/\r/g, "");
  const rows = src.split("\n");
  const meta: Record<string, string> = {};
  let i = 0;
  if (rows[0]?.trim() === "---") {
    for (i = 1; i < rows.length && rows[i].trim() !== "---"; i++) {
      const m = rows[i].match(/^\s*([\w-]+)\s*:\s*(.*?)\s*(?:\s#(?:\s.*)?)?$/);
      if (m) meta[m[1].toLowerCase().replace(/-/g, "_")] = m[2].replace(/^["']|["']$/g, "");
    }
    i++;
  }
  const out: ScriptLine[] = [];
  let block = "";
  let secKind = "";
  let short = false;
  let inComment = false;
  for (; i < rows.length; i++) {
    let ln = rows[i];
    // fact ids live in comments: collect them, then drop the comments (a comment may span lines)
    const ids: string[] = [];
    let visible = "";
    let rest = ln;
    while (rest.length) {
      if (inComment) {
        const end = rest.indexOf("-->");
        const body = end < 0 ? rest : rest.slice(0, end);
        (body.match(ID_IN_COMMENT) || []).forEach((x) => ids.push(factKey(x)));
        if (end < 0) rest = "";
        else (rest = rest.slice(end + 3)), (inComment = false);
      } else {
        const start = rest.indexOf("<!--");
        if (start < 0) (visible += rest), (rest = "");
        else (visible += rest.slice(0, start)), (rest = rest.slice(start + 4)), (inComment = true);
      }
    }
    ln = visible.trimEnd();
    if (!ln.trim() || /^\s*\/\//.test(ln)) continue;
    const h = ln.match(HEAD);
    if (h) {
      short = !!h[1];
      block = (short ? "short " : "") + h[2].toLowerCase() + (h[2].toLowerCase() === "section" ? " " + (h[3].split("|")[0] || "").trim() : "");
      secKind = (h[3].split("|")[1] || "").trim().toLowerCase();
      continue;
    }
    if (/^#/.test(ln)) {
      block = "notes";
      continue;
    }
    const b = block.replace(/^short /, "");
    if (!b || b === "images" || b === "notes") continue;
    let m: RegExpMatchArray | null;
    let raw = "";
    let kind: ScriptLine["kind"] = "spoken";
    if (b === "facts") {
      if (!(m = ln.match(LIST))) continue;
      raw = m[1];
      kind = "screen";
    } else if ((m = ln.match(/^\s*>\s*(.*)$/))) {
      // people rows end in a picture number, gallery rows start with one: those are not claims
      const cols = m[1].split("|").map((x) => x.trim());
      if (secKind === "people" && /^\d+$/.test(cols[2] || "")) cols.splice(2, 1);
      if (secKind === "gallery" && /^\d+$/.test(cols[0] || "")) cols.splice(0, 1);
      raw = cols.join(" | ");
      kind = "card";
    } else if ((m = ln.match(/^\s*(title|summary|detail|kicker|description)\s*:\s*(.*)$/i)) && b.startsWith("section")) {
      raw = m[2].replace(/^\d+[.)]\s+/, ""); // Short section numbering "1. The money"
      kind = m[1].toLowerCase() === "title" ? "spoken" : "screen";
    } else if ((m = ln.match(LIST))) raw = m[1];
    else continue;
    let bm: RegExpExecArray | null;
    BRACKET_IDS.lastIndex = 0;
    while ((bm = BRACKET_IDS.exec(raw))) bm[1].split(/[,; ]+/).filter(Boolean).forEach((x) => ids.push(factKey(x)));
    const punch = /^\s*🎯/.test(raw) || /\[punch\]/i.test(raw);
    const text = raw
      .replace(/\[[^\]]*\]/g, " ")
      .replace(/🎯/g, "")
      .replace(/\*\*|~/g, "")
      .replace(/\s{2,}/g, " ")
      .trim();
    out.push({ line: i + 1, raw, block, kind, text, ids: [...new Set(ids)], hook: b === "hook", punch });
  }
  return { lines: out, meta };
}

const MONTH = "January|February|March|April|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec";
const HAS_NUMBER = /\d|[$₹€£¥%]|\b(million|billion|trillion|crore|lakh|thousand|hundred|percent|per cent|dozen)\b/i;
const HAS_DATE = new RegExp(
  `\\b(${MONTH})\\b|\\b\\d{1,2}\\s+May\\b|\\bMay\\s+\\d{1,2}\\b|\\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|today|yesterday|tomorrow|tonight)\\b|\\b(last|next|this)\\s+(week|month|year|weekend|night)\\b|\\bago\\b`,
  "i"
);
const HAS_CLAIM = /\b(announc\w*|confirm\w*|reveal\w*|report\w*|leak\w*|releas\w*|launch\w*|cast|signed|earn\w*|gross\w*|beat|broke|record\w*|filed|sued|banned|approv\w*|according to|official\w*|acquir\w*|denied|denies|resign\w*|fired|hired|arrested|won|lost|replac\w*|delay\w*|cancel\w*)\b/i;
const NOT_A_CLAIM = /\b(subscribe|comment|like|share|follow|tell me|let me know|stay with me|stick around)\b/i;
const HEDGE = /\b(rumou?r\w*|reported(ly)?|reports?|alleg\w*|unconfirmed|not confirmed|could|may|might|claim\w*|according to|sources?|leak\w*|apparently|supposedly|said to|if true|not officially|unverified)\b/i;
const DISPUTE = /\b(but|however|disput\w*|disagree\w*|conflict\w*|contradict\w*|den(y|ies|ied)|other reports?|unclear|not clear)\b/i;
const ATTRIBUTION = /\b(says?|said|thinks?|believes?|according to|calls?|called|argues?|critics?|fans|reviewers?|analysts?|expects?|predicts?|per|in (his|her|their) view|opinion)\b/i;

/* ---------------- main ---------------- */

function writeAtomic(file: string, data: unknown) {
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n");
  fs.renameSync(tmp, file);
}

export function checkFacts(runDir: string): { ok: boolean; file: string; summary: string } {
  const dir = path.resolve(runDir);
  const file = path.join(dir, "fact-check.json");
  const items: CheckItem[] = [];
  const factsFile = path.join(dir, "facts.json");
  let data: any = null;
  if (!fs.existsSync(factsFile)) items.push({ verdict: "FAIL", check: "facts.json", detail: `missing: ${factsFile}` });
  else {
    try {
      data = JSON.parse(fs.readFileSync(factsFile, "utf-8"));
    } catch (e) {
      items.push({ verdict: "FAIL", check: "facts.json", detail: `not valid JSON: ${e instanceof Error ? e.message : e}` });
    }
  }
  const rawFacts: any[] = Array.isArray(data) ? data : Array.isArray(data?.facts) ? data.facts : [];
  if (data && !rawFacts.length) items.push({ verdict: "FAIL", check: "facts.json", detail: "no facts" });

  const facts = rawFacts.map((r, i) => normalise(r, i, items));
  const byKey = new Map<string, Fact>();
  for (const f of facts) {
    if (byKey.has(f.key)) items.push({ verdict: "FAIL", check: "fact_id", detail: `duplicate fact id ${f.id}`, fact: f.id });
    else byKey.set(f.key, f);
  }
  if (facts.length && facts.length < 5) items.push({ verdict: "WARNING", check: "evidence", detail: `only ${facts.length} facts: is that enough verified evidence for one story (usually 12-40)?` });

  // central claims: marked in facts.json (central: true, story.central_fact_ids) or the script (central_facts:, hook lines)
  const central = new Set<string>();
  const mark = (ids: unknown) => (Array.isArray(ids) ? ids : typeof ids === "string" ? ids.split(/[,\s]+/) : []).filter(Boolean).forEach((x) => central.add(factKey(x)));
  facts.filter((f) => f.central).forEach((f) => central.add(f.key));
  mark(data?.central_fact_ids);
  mark(data?.story?.central_fact_ids);

  // evidence graph: top-level edges [{from, rel, to}] and/or per-fact links {supports: [...], contradicts: [...]}
  const edges: Array<{ from: string; rel: string; to: string; evidence?: unknown }> = [];
  const graph = Array.isArray(data?.evidence_graph) ? data.evidence_graph : Array.isArray(data?.graph) ? data.graph : [];
  for (const e of graph) edges.push({ from: String(e?.from ?? ""), rel: String(e?.rel ?? e?.relation ?? e?.type ?? ""), to: String(e?.to ?? ""), evidence: e?.evidence ?? e?.why ?? e?.source_url });
  for (const f of facts) {
    const links = f.raw?.links && typeof f.raw.links === "object" ? f.raw.links : f.raw;
    for (const rel of RELATIONS) {
      const v = links?.[rel];
      if (Array.isArray(v)) v.forEach((to: unknown) => edges.push({ from: f.id, rel, to: String(to), evidence: f.raw?.links ? "per-fact link" : undefined }));
    }
  }
  if (facts.length && !edges.length) items.push({ verdict: "WARNING", check: "evidence_graph", detail: "no evidence graph: link facts with supports/contradicts/explains/… so the story is not a fact dump" });
  for (const e of edges) {
    const where = `${e.from} -${e.rel}-> ${e.to}`;
    if (!RELATIONS.includes(e.rel)) items.push({ verdict: "WARNING", check: "evidence_graph", detail: `unknown relation in ${where} (use ${RELATIONS.join(", ")})` });
    for (const end of [e.from, e.to]) if (!byKey.has(factKey(end))) items.push({ verdict: "FAIL", check: "evidence_graph", detail: `${where}: no fact ${end || "(empty)"}` });
    if (factKey(e.from) === factKey(e.to)) items.push({ verdict: "WARNING", check: "evidence_graph", detail: `${where}: links a fact to itself` });
    if (e.rel === "caused_by" && !e.evidence) items.push({ verdict: "WARNING", check: "evidence_graph", detail: `${where}: caused_by needs evidence of causation (not just sequence)` });
    if (e.rel === "contradicts") {
      const a = byKey.get(factKey(e.from)), b = byKey.get(factKey(e.to));
      if (a && b && a.status !== "CONTRADICTED" && b.status !== "CONTRADICTED" && !a.raw?.resolution && !b.raw?.resolution)
        items.push({ verdict: "REVIEW", check: "contradiction", detail: `${where}: neither side is marked CONTRADICTED or resolved; keep both positions`, fact: a.id });
    }
  }

  // the owner's rule: the video never names a news site, tracker or outlet (voice, screen, titles, thumbnails)
  const scriptFile = path.join(dir, "script.md");
  if (fs.existsSync(scriptFile)) for (const h of scriptSourceHits(dir)) items.push({ verdict: "FAIL", check: "source_named", detail: `${h.where} names ${h.names.join(", ")}: never name a news site, tracker or outlet in the video (say "early estimates", "reports say"); keep sources in facts.json`, line: h.line });

  // script traceability
  const script = { checked: false, file: scriptFile, lines: 0, with_ids: 0, untraced: [] as Array<{ line: number; block: string; text: string; why: string; verdict: Verdict }> };
  const used = new Map<string, number[]>();
  if (fs.existsSync(scriptFile) && facts.length) {
    const { lines, meta } = readScript(scriptFile);
    script.checked = true;
    mark(meta.central_facts);
    const claimLines = lines.filter((l) => !(l.kind !== "spoken" && !HAS_NUMBER.test(l.text) && !HAS_DATE.test(l.text)));
    script.lines = claimLines.length;
    const adopted = lines.some((l) => l.ids.length);
    for (const l of lines) {
      if (l.ids.length) script.with_ids++;
      for (const k of l.ids) {
        used.set(k, [...(used.get(k) || []), l.line]);
        if (l.hook) central.add(k);
        const f = byKey.get(k);
        if (!f) {
          items.push({ verdict: "FAIL", check: "script", detail: `line ${l.line} cites ${k}, which is not in facts.json`, line: l.line });
          continue;
        }
        const at = { line: l.line, fact: f.id };
        if (!f.approved) items.push({ verdict: "FAIL", check: "script", detail: `line ${l.line} uses ${f.id}, which is not approved_for_script`, ...at });
        if (f.status === "RUMOUR" && !HEDGE.test(l.text)) items.push({ verdict: "FAIL", check: "script", detail: `line ${l.line} says rumour ${f.id} as fact: "${l.text}"`, ...at });
        if (f.status === "CONTRADICTED" && !HEDGE.test(l.text) && !DISPUTE.test(l.text)) items.push({ verdict: "REVIEW", check: "script", detail: `line ${l.line} uses disputed ${f.id} without saying it is disputed: "${l.text}"`, ...at });
        if (f.status === "OPINION" && !ATTRIBUTION.test(l.text)) items.push({ verdict: "WARNING", check: "script", detail: `line ${l.line} states opinion ${f.id} without saying whose`, ...at });
        if (f.status === "OUTDATED") items.push({ verdict: "WARNING", check: "script", detail: `line ${l.line} uses outdated ${f.id}: frame it as the past`, ...at });
        if (f.status === "KNOWN" && l.hook) items.push({ verdict: "WARNING", check: "script", detail: `hook line ${l.line} leads with known fact ${f.id}`, ...at });
      }
      if (l.ids.length || l.text.length < 3) continue;
      const num = HAS_NUMBER.test(l.text), date = HAS_DATE.test(l.text);
      const claim = l.kind === "spoken" && !l.punch && !/\?\s*$/.test(l.text) && !NOT_A_CLAIM.test(l.text) && HAS_CLAIM.test(l.text);
      if (!num && !date && !claim) continue;
      const why = [num && "number", date && "date", claim && "claim"].filter(Boolean).join(" + ");
      // before the convention is used anywhere: a WARNING per line (old scripts); after: numbers/dates in spoken lines FAIL
      const verdict: Verdict = !adopted ? "WARNING" : (num || date) && l.kind === "spoken" ? "FAIL" : "WARNING";
      script.untraced.push({ line: l.line, block: l.block, text: l.text, why, verdict });
      items.push({ verdict, check: "traceability", detail: `line ${l.line} (${l.block}) has a ${why} but no fact id: "${l.text}"`, line: l.line });
    }
    if (!adopted && script.untraced.length)
      items.push({ verdict: "WARNING", check: "traceability", detail: `script.md has no fact ids yet: tag claim lines with <!-- F001 --> (docs/master-script.md "Fact ids")` });
  }

  // story checks (news plan §2.4/§2.5): KNOWN share, first NEW fact, chapters count up, Short ≤ 59 s
  if (fs.existsSync(scriptFile)) {
    try {
      const sc = (require("./storycheck.js") as typeof import("./storycheck.js")).storyCheck(dir, scriptFile);
      items.push(...sc.items.filter((x) => x.verdict !== "PASS"));
    } catch (e) {
      items.push({ verdict: "FAIL", check: "story", detail: `story check could not run: ${e instanceof Error ? e.message : e}` });
    }
  }

  // central / important claims need strong evidence and a status that can carry a story
  for (const f of facts) {
    const isCentral = central.has(f.key);
    if (isCentral && NOT_CENTRAL.includes(f.status))
      items.push({ verdict: "FAIL", check: "central_claim", detail: `${f.status} fact ${f.id} is used as a central claim (hook / central question / answer)`, fact: f.id });
    const important = isCentral || f.importance === "high";
    if (important && f.approved && !(f.tier !== undefined && f.tier <= 2) && f.independent < 2) {
      const verdict: Verdict = f.tier === undefined && f.raw?.independent_confirmation === undefined ? "WARNING" : "FAIL";
      items.push({ verdict, check: "corroboration", detail: `important claim ${f.id} needs a tier 1-2 source or 2+ independent sources (tier ${f.tier ?? "?"}, ${f.independent} source(s))`, fact: f.id });
    }
  }
  for (const k of central) if (!byKey.has(k)) items.push({ verdict: "FAIL", check: "central_claim", detail: `central fact ${k} is not in facts.json` });

  // per-fact verdicts, overall
  const perFact = facts.map((f) => {
    const own = items.filter((it) => it.fact === f.id);
    return {
      id: f.id,
      verdict: worst(own.map((x) => x.verdict)),
      status: f.status || null,
      tier: f.tier ?? null,
      independent_sources: f.independent,
      event_date: f.eventDate ?? null,
      publication_date: f.pubDate ?? null,
      retrieved_at: f.retrieved ?? null,
      central: central.has(f.key),
      used_on_lines: used.get(f.key) || [],
      issues: own.map(({ verdict, check, detail }) => ({ verdict, check, detail })),
    };
  });
  const overall = worst(items.map((x) => x.verdict));
  const counts: Record<Verdict, number> = { PASS: 0, WARNING: 0, FAIL: 0, REVIEW: 0 };
  perFact.forEach((p) => counts[p.verdict]++);
  const general = items.filter((it) => !it.fact);
  const summary =
    `fact-check ${overall}: ${facts.length} facts (${counts.PASS} pass, ${counts.WARNING} warning, ${counts.REVIEW} review, ${counts.FAIL} fail), ` +
    `${edges.length} graph links` +
    (script.checked ? `, script ${script.with_ids} lines with fact ids, ${script.untraced.length} untraced` : ", no script.md") +
    ` → ${file}`;
  const report = {
    checked_at: new Date().toISOString(),
    run: dir,
    overall,
    ok: overall === "PASS" || overall === "WARNING",
    summary,
    counts,
    central_fact_ids: [...central],
    facts: perFact,
    graph: { links: edges.length },
    script,
    general: general.map(({ verdict, check, detail, line }) => ({ verdict, check, detail, ...(line ? { line } : {}) })),
  };
  fs.mkdirSync(dir, { recursive: true });
  writeAtomic(file, report);
  return { ok: report.ok, file, summary };
}

/** script lines (voice, screen text, cards, visible front matter) that name a news site, tracker or outlet */
export function scriptSourceHits(runDir: string, scriptFile = path.join(runDir, "script.md")): Array<{ line?: number; where: string; text: string; names: string[] }> {
  if (!fs.existsSync(scriptFile)) return [];
  const names = sourceNames(runDir);
  const { lines, meta } = readScript(scriptFile);
  const out: Array<{ line?: number; where: string; text: string; names: string[] }> = [];
  for (const k of VISIBLE_META) {
    const v = meta[k];
    const hit = v ? findSourceNames(v, names) : [];
    if (hit.length) out.push({ where: `front matter ${k}:`, text: v, names: hit });
  }
  for (const l of lines) {
    const hit = findSourceNames(l.raw || l.text, names);
    if (hit.length) out.push({ line: l.line, where: `line ${l.line} (${l.block})`, text: l.text, names: hit });
  }
  return out;
}
