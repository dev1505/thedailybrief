import * as fs from "fs";
import * as path from "path";
import { PublishConfig, writeTextAtomic } from "./config.js";
import { Deps } from "./http.js";
import { YouTubeClient } from "./youtube.js";
import { laneOf, learningDir, median, seconds } from "./insights.js";
import { videosRoot } from "./finished.js";
import { homeZone, parseWhen, sayWhen } from "./when.js";

/**
 * Two helpers for reach, both only reading YouTube and writing to ~/Videos/_learning/:
 *   tags "topic"   the hashtags, tags and search phrases that well-watched videos on this topic really carry
 *   timesheet      what went out when, what is planned, and the next free times
 */
const API = "https://www.googleapis.com/youtube/v3";

/** say nothing about the video: YouTube asks for hashtags that are directly about it, and spends one of three places above the title on them */
const GENERIC = /^(shorts?|ytshorts?|youtubeshorts?|shortsfeed|shortsvideo|viral\w*|trend\w*|fyp|foryou\w*|explore\w*|reels?|instagram\w*|youtube\w*|subscribe|like|video|videos|love|new|status|tiktok)$/i;
const STOP = new Set("about after again before could every from have into just more that their them then they this what when where which while will with would your movie video explained".split(" "));
export interface Tagged { channelId: string; views: number; title: string; description: string; tags: string[] }
export interface Ranked { text: string; channels: number; views: number }

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "");
/** videos that are really about the topic: at least one of its own words stands in the title, tags or hashtags */
export function onTopic(all: Tagged[], topic: string): Tagged[] {
  const w = topic.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter((x) => x.length > 2 && !STOP.has(x));
  return all.filter((v) => { const t = plain([v.title, ...v.tags].join(" ")); return w.filter((x) => t.includes(x)).length >= Math.min(2, w.length); });
}
/** counted by channel, not by video: one channel that repeats itself proves nothing */
export function rank(all: Tagged[], of: (v: Tagged) => string[]): Ranked[] {
  const m = new Map<string, { text: string; by: Map<string, number> }>();
  for (const v of all)
    for (const t of of(v)) {
      const k = plain(t);
      if (k.length < 2) continue;
      const e = m.get(k) || { text: t, by: new Map() };
      e.by.set(v.channelId, Math.max(e.by.get(v.channelId) || 0, v.views));
      m.set(k, e);
    }
  return [...m.values()].map((e) => ({ text: e.text, channels: e.by.size, views: median([...e.by.values()]) })).filter((e) => e.channels >= 2).sort((a, b) => b.channels - a.channels || b.views - a.views);
}
export const hashtagsIn = (v: Tagged): string[] => (`${v.title} ${v.description}`.match(/#[\p{L}\p{M}\p{N}_]+/gu) || []).map((h) => h.slice(1));

export async function tags(topic: string, cfg: PublishConfig, deps: Deps, opts: { days?: number; region?: string } = {}): Promise<{ file: string; summary: string }> {
  const c = new YouTubeClient(cfg, deps);
  const now = deps.now();
  const ask = async (what: string, p: Record<string, string>) => (await (await c.call("GET", `${API}/${what}?${new URLSearchParams(p)}`, { what })).json()) as any;
  const base = { part: "snippet", type: "video", q: topic, maxResults: "50", order: "viewCount", publishedAfter: new Date(now.getTime() - (opts.days || 120) * 86400e3).toISOString().replace(/\.\d+Z/, "Z"), ...(opts.region ? { regionCode: opts.region } : {}) };
  const found = (await Promise.all(["short", "medium"].map((d) => ask("search", { ...base, videoDuration: d })))).flatMap((j) => j.items || []);
  const ids = [...new Set(found.map((i: any) => String(i.id.videoId)))];
  const pool: Tagged[] = [];
  for (let i = 0; i < ids.length; i += 50)
    for (const v of (await ask("videos", { part: "snippet,statistics", id: ids.slice(i, i + 50).join(",") })).items || []) pool.push({ channelId: v.snippet.channelId, views: Number(v.statistics?.viewCount || 0), title: v.snippet.title, description: v.snippet.description || "", tags: v.snippet.tags || [] });
  const on = onTopic(pool, topic);
  // what people type: YouTube's own search box suggestions (no sign-in is sent). Nice to have, so a failure is only noted
  let typed: string[] = [];
  try {
    const r = await deps.fetch(`https://suggestqueries.google.com/complete/search?${new URLSearchParams({ client: "firefox", ds: "yt", q: topic })}`, {});
    if (r.ok) typed = ((JSON.parse(await r.text()) as any)[1] || []).map(String);
  } catch { /* noted below */ }
  const hash = rank(on, hashtagsIn), good = hash.filter((h) => !GENERIC.test(h.text)), general = hash.filter((h) => GENERIC.test(h.text)), words = rank(on, (v) => v.tags).filter((t) => !GENERIC.test(t.text));
  const table = (a: Ranked[], pre: string, n: number) => (a.length ? ["| | Channels | Their usual views with it |", "|---|---|---|", ...a.slice(0, n).map((t) => `| ${pre}${t.text.replace(/\|/g, " ")} | ${t.channels} | ${Math.round(t.views).toLocaleString("en-US")} |`)] : ["Nothing used by 2 channels or more."]);
  const lines = [`# Hashtags and tags: ${topic}`, "", `${now.toISOString().slice(0, 10)} · ${on.length} on-topic videos out of ${pool.length} · last ${opts.days || 120} days`, "", "Take only what is TRUE for the film: names, place, subject. YouTube can remove a video for hashtags that are not about it, and ignores all of them above 60.", "",
    "## Hashtags about the subject", "", ...table(good, "#", 25), "", "## General ones (at most one or two, last in the row)", "", ...table(general, "#", 8), "", "## Tags", "", ...table(words, "", 40), "", "## What people type in YouTube's search", "", ...(typed.length ? typed.map((t) => `- ${t}`) : ["No suggestions came back."]), ""];
  const file = path.join(learningDir(), `tags-${topic.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 50).replace(/^-|-$/g, "")}.md`);
  writeTextAtomic(file, lines.join("\n"));
  return { file, summary: `hashtags: ${good.slice(0, 15).map((h) => `#${h.text}`).join(" ") || "none"}\ntags: ${words.slice(0, 20).map((t) => t.text).join(", ") || "none"}\nsearched: ${typed.join(", ") || "nothing came back"}` };
}

/* ---------- timesheet ---------- */
/** Choices, not laws. Why: docs/growth-playbook.md */
export const RULES = { hour: 20, minute: 30, longGapH: 48, shortGapH: 24, otherLaneH: 48 };
export interface Slot { at: string; title: string; short: boolean; lane: string; state: "public" | "scheduled" | "premiere" | "planned" | "private"; views: number; id: string }

/** the next evenings that keep the distance to everything posted, scheduled and planned (before AND after them) */
export function freeSlots(all: Slot[], short: boolean, now: Date, n = 3): string[] {
  const gap = (short ? RULES.shortGapH : RULES.longGapH) * 3600e3, same = all.filter((s) => s.short === short && s.state !== "private").map((s) => Date.parse(s.at)), out: string[] = [];
  const day = (i: number) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: homeZone() }).formatToParts(new Date(now.getTime() + i * 86400e3)).map((x) => [x.type, x.value])); return Date.parse(parseWhen(`${p.year}-${p.month}-${p.day} ${RULES.hour}:${RULES.minute}`).iso!); };
  for (let i = 0; i < 60 && out.length < n; i++) {
    const t = day(i);
    if (t < now.getTime() + 1800e3 || same.some((s) => Math.abs(s - t) < gap - 3 * 3600e3)) continue; // 3 h of play: 8 PM and 8:30 PM are the same evening
    out.push(new Date(t).toISOString());
    same.push(t);
  }
  return out;
}

/** films that are finished here but not on the channel yet, from their description.txt */
export function planned(root: string, known: Set<string>, lanes: string): { slots: Slot[]; undated: string[] } {
  const slots: Slot[] = [], undated: string[] = [], dir = path.join(root, "_deliver");
  for (const name of fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []) {
    const f = path.join(dir, name, "description.txt");
    if (!fs.existsSync(f)) continue;
    const text = fs.readFileSync(f, "utf8"), heads = [...text.matchAll(/^(YOUTUBE (?:LONG|SHORT(?: \d+)?))\b.*$/gm)];
    heads.forEach((h, i) => {
      const rest = text.slice(h.index!, heads[i + 1]?.index), title = (/^TITLE[^\n]*\n+(?:1\.\s*)?(.+)$/m.exec(rest)?.[1] || "").trim(), when = /^PUBLISH AT:\s*(.+)$/m.exec(rest)?.[1] || "";
      if (!title || known.has(plain(title))) return;
      const at = when ? parseWhen(when).iso : null, short = /SHORT/.test(h[1]);
      if (at) slots.push({ at, title, short, lane: laneOf(title, lanes), state: "planned", views: 0, id: name });
      else undated.push(`${name}: ${title}`);
    });
  }
  return { slots, undated };
}

export async function timesheet(cfg: PublishConfig, deps: Deps): Promise<{ file: string; summary: string }> {
  const c = new YouTubeClient(cfg, deps), now = deps.now(), me = await c.me();
  const lf = path.join(learningDir(), "lanes.txt"), lanes = fs.existsSync(lf) ? fs.readFileSync(lf, "utf8") : "";
  const ids: string[] = [];
  let page = "";
  do {
    const j: any = await (await c.call("GET", `${API}/playlistItems?${new URLSearchParams({ part: "contentDetails", maxResults: "50", playlistId: `UU${me.id.slice(2)}`, ...(page ? { pageToken: page } : {}) })}`, { what: "my uploads" })).json();
    ids.push(...(j.items || []).map((i: any) => String(i.contentDetails.videoId)));
    page = j.nextPageToken || "";
  } while (page);
  const all: Slot[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    const j: any = await (await c.call("GET", `${API}/videos?${new URLSearchParams({ part: "snippet,status,statistics,contentDetails,liveStreamingDetails", id: ids.slice(i, i + 50).join(",") })}`, { what: "my videos" })).json();
    for (const v of j.items || []) {
      // a premiere counts as public from the moment it is set up, with no length: its real time stands in liveStreamingDetails
      const live = v.snippet.liveBroadcastContent === "upcoming" ? v.liveStreamingDetails?.scheduledStartTime : null, n = seconds(v.contentDetails?.duration), title = String(v.snippet.title);
      all.push({ id: v.id, title, at: live || v.status.publishAt || v.snippet.publishedAt, short: /#shorts?\b/i.test(title) || (n > 0 && n <= 90), lane: laneOf(title, lanes), state: live ? "premiere" : v.status.publishAt ? "scheduled" : v.status.privacyStatus === "public" ? "public" : "private", views: Number(v.statistics?.viewCount || 0) });
    }
  }
  const p = planned(videosRoot(), new Set(all.map((s) => plain(s.title))), lanes);
  const rows = [...all, ...p.slots].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)), t = now.getTime();
  const out = rows.filter((s) => s.state === "public" && Date.parse(s.at) <= t), next = rows.filter((s) => s.state !== "private" && !out.includes(s)).reverse();
  const say = (s?: Slot) => (s ? `${sayWhen(s.at)}: ${s.title} (${s.lane})` : "none"), lastAt = rows.find((s) => s.state !== "private");
  const L = freeSlots(rows, false, now), S = freeSlots(rows, true, now), week = out.filter((s) => t - Date.parse(s.at) < 7 * 86400e3);
  const late = p.slots.filter((s) => Date.parse(s.at) < t);
  const lines = [`# Timesheet: ${me.title}`, "", `Made ${sayWhen(now.toISOString())} from YouTube itself. Make it again: bin/publish timesheet`, "",
    "## Now", "", `- Last long video: ${say(out.find((s) => !s.short))}`, `- Last Short: ${say(out.find((s) => s.short))}`, `- In the last 7 days: ${week.filter((s) => !s.short).length} long, ${week.filter((s) => s.short).length} Shorts`, "",
    "## Coming", "", ...(next.length ? ["| When | | Video | Topic group | State |", "|---|---|---|---|---|", ...next.map((s) => `| ${sayWhen(s.at)} | ${s.short ? "Short" : "Long"} | ${s.title.replace(/\|/g, "/")} | ${s.lane} | ${s.state === "planned" ? `planned in _deliver/${s.id}, NOT on YouTube yet${late.includes(s) ? ", time has passed" : ""}` : s.state} |`)] : ["Nothing."]), "",
    ...(p.undated.length ? ["Finished, no time set:", "", ...p.undated.map((u) => `- ${u}`), ""] : []),
    "## Next free times", "", `- Long: ${L.map(sayWhen).join(" · ")}`, `- Short: ${S.map(sayWhen).join(" · ")}`, `- Another topic group than "${lastAt?.lane}": from ${lastAt ? sayWhen(new Date(Date.parse(lastAt.at) + RULES.otherLaneH * 3600e3).toISOString()) : "now"}`, "",
    `Our rules: ${RULES.longGapH} h between long videos, ${RULES.shortGapH} h between Shorts, ${RULES.otherLaneH} h before another topic group. Reasons: docs/growth-playbook.md`, "",
    "## Everything so far", "", "| When | | Views | Topic group | Video |", "|---|---|---|---|---|", ...out.map((s) => `| ${sayWhen(s.at)} | ${s.short ? "Short" : "Long"} | ${s.views.toLocaleString("en-US")} | ${s.lane} | [${s.title.replace(/\|/g, "/")}](https://youtu.be/${s.id}) |`), ""];
  const file = path.join(learningDir(), "timesheet.md");
  writeTextAtomic(file, lines.join("\n"));
  return { file, summary: lines.slice(4, lines.indexOf("## Everything so far")).join("\n") };
}
