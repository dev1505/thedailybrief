import * as fs from "fs";
import * as path from "path";
import { ENGINE_ROOT } from "./util.js";

/**
 * The owner's rule (docs/FIX_PLAN.md "No sources in the video"): the video never names a news site, tracker or
 * outlet, in the voice or on screen. This module knows the names to look for and finds them in text:
 *   - the built-in list in config/design-gates.json (sources.names)
 *   - every outlet in the run's facts.json: source / outlet / publisher fields, "Outlet: headline" title prefixes that
 *     match their link's domain, and the domain of every news-type link (sacnilk.com → Sacnilk)
 * Names of several words match only capitalised as written ("The Week" never matches "the week").
 * A name the story itself is about (in the topic, title, hero or anchors: "Marvel", "Netflix") is never banned, and
 * config sources.allow lists exceptions. Used by check-facts (script step), the pipeline's script parse and
 * design-check (captions, page text, data.js).
 */

export function loadGates(): any {
  const f = path.join(ENGINE_ROOT, "config", "design-gates.json");
  return JSON.parse(fs.readFileSync(f, "utf-8"));
}

export interface SourceName {
  name: string;
  /** match only with this capitalisation (common words: Deadline, Variety, Mint) */
  exact?: boolean;
  from: string;
}

const PLATFORMS = /^(youtube|youtu|x|twitter|instagram|facebook|threads|reddit|wikipedia|wikimedia|commons|google|bing|duckduckgo|archive|t|bit|linkedin|tiktok|whatsapp|telegram|apple|spotify|amazon|github|medium|substack)$/i;
const SECOND_LEVEL = /^(co|com|net|org|gov|ac|edu)$/i;

const compact = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** "https://www.sacnilk.com/news/…" → "sacnilk"; "timesofindia.indiatimes.com" → "indiatimes"; "bbc.co.uk" → "bbc" */
export function domainLabel(url: string): string | null {
  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  const parts = host.replace(/^(www\d?|m|amp|mobile|edition)\./, "").split(".").filter(Boolean);
  if (parts.length < 2) return null;
  let i = parts.length - 2;
  if (SECOND_LEVEL.test(parts[i]) && i > 0) i--;
  return parts[i] || null;
}

function readable(label: string): string {
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function factsOf(data: any): any[] {
  return Array.isArray(data) ? data : Array.isArray(data?.facts) ? data.facts : [];
}

/** names the story is about (topic, hero, anchors), so they are never banned: a film called "Deadline" is not the outlet */
function subjectWords(runDir: string): string[] {
  const out: string[] = [];
  const sf = path.join(runDir, "script.md");
  if (fs.existsSync(sf)) {
    const fm = fs.readFileSync(sf, "utf-8").replace(/\r/g, "").match(/^---\n([\s\S]*?)\n---/);
    for (const ln of fm ? fm[1].split("\n") : []) {
      const m = ln.match(/^\s*(topic|hero|anchors|name)\s*:\s*(.*)$/i);
      if (m) out.push(m[2]);
    }
  }
  try {
    const b = JSON.parse(fs.readFileSync(path.join(runDir, "brief.json"), "utf-8"));
    out.push(b.topic || "", b.hero || "", b.vars?.name || ""); // not the title: a title is on screen and must not name an outlet
  } catch {}
  return out.filter(Boolean);
}

/** every source name to look for in this run (built-in list + facts.json) */
export function sourceNames(runDir: string, gates = loadGates()): SourceName[] {
  const cfg = gates.sources || {};
  const names = new Map<string, SourceName>();
  const add = (n: SourceName) => {
    const name = n.name.replace(/\s+/g, " ").trim();
    if (name.length < 3 && !n.exact) return;
    // several words ("The Week", "India Today", "Box Office India") are also ordinary phrases: match them only as
    // written, capitalised like a name; one unusual word (Sacnilk, Koimoi) matches in any case
    if (/\s/.test(name)) n = { ...n, exact: true };
    const k = n.exact ? name : compact(name);
    if (!k || names.has(k)) return;
    names.set(k, { ...n, name });
  };
  for (const x of cfg.names || []) add({ name: x.name, exact: !!x.case, from: "built-in list" });

  const ff = path.join(runDir, "facts.json");
  if (fs.existsSync(ff)) {
    let data: any = null;
    try {
      data = JSON.parse(fs.readFileSync(ff, "utf-8"));
    } catch {}
    const links: Array<{ url?: string; title?: string; name?: string; type?: string; tier?: number }> = [];
    for (const f of factsOf(data)) {
      links.push({ url: f.source_url || f.url, title: f.source_title, name: f.source || f.source_name || f.outlet || f.publisher, type: f.source_type, tier: f.source_tier });
      for (const c of [...(Array.isArray(f.independent_confirmation) ? f.independent_confirmation : []), ...(Array.isArray(f.sources) ? f.sources : [])])
        if (c && typeof c === "object") links.push({ url: c.url || c.source_url, title: c.title, name: c.source || c.outlet || c.publisher || c.name, type: c.source_type || c.type, tier: c.source_tier ?? c.tier });
    }
    for (const l of links) {
      const label = l.url ? domainLabel(l.url) : null;
      if (l.name && typeof l.name === "string") add({ name: l.name, from: "facts.json source name" });
      // "Koimoi: King Overseas…" → Koimoi, only when the prefix is the link's own site (a film title is not an outlet)
      const pre = typeof l.title === "string" ? /^([^:|–—]{2,40})\s*[:|–—]\s+\S/.exec(l.title) : null;
      if (pre && label && compact(pre[1]) === compact(label)) add({ name: pre[1], from: `facts.json (${label})` });
      // the domain of a news / tracker link (primary sources such as a studio's own site are the subject, not an outlet)
      const primary = l.tier !== undefined && l.tier !== null && Number(l.tier) <= 2 && !/news|tracker|aggregat|trade|blog/i.test(String(l.type || ""));
      if (label && !PLATFORMS.test(label) && !primary && label.length >= 3) add({ name: readable(label), from: `facts.json link ${label}` });
    }
  }
  const subject = subjectWords(runDir).join(" \n ");
  const allow = new Set<string>((cfg.allow || []).map((x: string) => compact(x)));
  return [...names.values()].filter((n) => !allow.has(compact(n.name)) && !findSourceNames(subject, [n]).length);
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** source names found in text (each name once) */
export function findSourceNames(text: string, names: SourceName[]): string[] {
  if (!text) return [];
  const found: string[] = [];
  const low = text.toLowerCase();
  for (const n of names) {
    let hit = false;
    if (n.exact) hit = new RegExp(`(^|[^A-Za-z0-9])${esc(n.name)}(?![A-Za-z0-9])`).test(text);
    else {
      const words = n.name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
      hit = new RegExp(`(^|[^a-z0-9])${words.map(esc).join("[^a-z0-9]*")}(?![a-z0-9])`).test(low);
    }
    if (hit && !found.some((f) => compact(f) === compact(n.name))) found.push(n.name);
  }
  return found;
}

/** front-matter fields that end up in the video or on its thumbnail / title (sources:, tags:, research: are not) */
export const VISIBLE_META = ["topic", "name", "title", "title_b", "title_c", "thumb", "thumb_b", "thumb_c", "short_title", "short_title_b", "short_title_c", "short_thumb", "question", "prompt", "hero"];
