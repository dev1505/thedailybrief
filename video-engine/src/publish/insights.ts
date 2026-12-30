import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { PublishConfig, writeTextAtomic } from "./config.js";
import { Deps, HttpError } from "./http.js";
import { YouTubeClient } from "./youtube.js";
import { learn } from "../analytics.js";

/**
 * Two reports from YouTube's own data, both written to ~/Videos/_learning/:
 *   research "topic"  what beats its own channel's usual views in this niche right now (not who is big)
 *   stats             the owner's videos: where viewers leave, and the numbers for `learn`
 * Patterns are reported as "seen together", never as a cause.
 */
/** ~/Videos/_learning/lanes.txt: "topic group = word, word, …" matched as whole words in the title; the first line that fits wins */
export function laneOf(title: string, lanes: string): string {
  const flat = (x: string) => ` ${x.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim()} `;
  for (const l of lanes.split("\n")) {
    const m = /^\s*([^#=][^=]*?)\s*=\s*(.+)$/.exec(l);
    if (m && m[2].split(",").some((w) => w.trim() && flat(title).includes(flat(w)))) return m[1];
  }
  return "?";
}
const API = "https://www.googleapis.com/youtube/v3";
const REPORTS = "https://youtubeanalytics.googleapis.com/v2/reports";

export const learningDir = () => process.env.DAILY_BRIEF_LEARNING_DIR || path.join(os.homedir(), "Videos", "_learning");
export interface Vid { id: string; title: string; channel: string; channelId: string; published: string; views: number; likes: number; comments: number; seconds: number }

export const seconds = (iso: string) => {
  const m = /P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso || "") || [];
  return Number(m[1] || 0) * 86400 + Number(m[2] || 0) * 3600 + Number(m[3] || 0) * 60 + Number(m[4] || 0);
};
export const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  return !s.length ? 0 : s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\s+/g, " ");

const get = async (c: YouTubeClient, url: string, params: Record<string, string>, what: string, okStatus: number[] = []) => {
  const r = await c.call("GET", `${url}?${new URLSearchParams(params)}`, { what, okStatus });
  return r.ok ? ((await r.json()) as any) : null;
};
async function videos(c: YouTubeClient, ids: string[]): Promise<Vid[]> {
  const out: Vid[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    const j = await get(c, `${API}/videos`, { part: "snippet,statistics,contentDetails", id: ids.slice(i, i + 50).join(","), maxResults: "50" }, "videos.list");
    for (const v of j?.items || []) out.push({ id: v.id, title: v.snippet.title, channel: v.snippet.channelTitle, channelId: v.snippet.channelId, published: v.snippet.publishedAt, views: Number(v.statistics?.viewCount || 0), likes: Number(v.statistics?.likeCount || 0), comments: Number(v.statistics?.commentCount || 0), seconds: seconds(v.contentDetails?.duration) });
  }
  return out;
}
async function uploads(c: YouTubeClient, channelId: string, max = 50): Promise<Vid[]> {
  return videos(c, (await c.recentUploads(channelId, max)).map((v) => v.id).filter(Boolean));
}

/** each video against the median of its own channel, Shorts with Shorts and long with long (4+ videos needed) */
export function outliers(pool: Vid[], now: Date): Array<Vid & { usual: number; times: number }> {
  const old = pool.filter((v) => now.getTime() - Date.parse(v.published) > 2 * 86400e3 && v.seconds > 0);
  const groups = new Map<string, Vid[]>();
  for (const v of old) {
    const k = `${v.channelId}:${v.seconds <= 180}`;
    groups.set(k, [...(groups.get(k) || []), v]);
  }
  const out: Array<Vid & { usual: number; times: number }> = [];
  for (const g of groups.values()) {
    const usual = median(g.map((v) => v.views));
    if (g.length >= 4 && usual > 0) for (const v of g) out.push({ ...v, usual, times: v.views / usual });
  }
  return out.sort((a, b) => b.times - a.times);
}

const TRAITS: Array<[string, (v: Vid) => boolean]> = [
  ["a number in the title", (v) => /\d/.test(v.title)],
  ["a question", (v) => /\?/.test(v.title)],
  ["an emoji", (v) => /\p{Extended_Pictographic}/u.test(v.title)],
  ["a word in CAPITALS", (v) => /\b[A-Z]{3,}\b/.test(v.title)],
  ["a title of 60 characters or less", (v) => [...v.title].length <= 60],
];

export async function research(topic: string, cfg: PublishConfig, deps: Deps, opts: { region?: string; days?: number; lang?: string } = {}): Promise<{ file: string; summary: string }> {
  const c = new YouTubeClient(cfg, deps);
  const now = deps.now();
  const days = opts.days || 90;
  const base: Record<string, string> = { part: "snippet", type: "video", q: topic, maxResults: "50", order: "viewCount", publishedAfter: new Date(now.getTime() - days * 86400e3).toISOString().replace(/\.\d+Z/, "Z") };
  if (opts.region) base.regionCode = opts.region;
  if (opts.lang) base.relevanceLanguage = opts.lang;
  const found: any[] = [];
  for (const extra of [{}, { videoDuration: "short" }] as Array<Record<string, string>>) found.push(...((await get(c, `${API}/search`, { ...base, ...extra }, "search.list"))?.items || []));
  const channels = [...new Set(found.map((i) => String(i.snippet.channelId)))].slice(0, 15);
  deps.log(`${found.length} results from ${new Set(found.map((i) => i.snippet.channelId)).size} channels; comparing ${channels.length} of them with their own usual views`);
  const pool = new Map<string, Vid>();
  for (const v of await videos(c, [...new Set(found.map((i) => String(i.id.videoId)))])) if (channels.includes(v.channelId)) pool.set(v.id, v);
  const hits = new Set(pool.keys());
  for (const ch of channels) for (const v of await uploads(c, ch)) pool.set(v.id, v);
  const all = outliers([...pool.values()], now);
  // the found videos are chosen for their views: they are compared with the channel's normal run, and listed only when on topic
  const best = all.filter((v) => hits.has(v.id) && v.times >= 2);
  const lines = [`# What works on YouTube: ${topic}`, "", `Made ${now.toISOString().slice(0, 10)} · last ${days} days${opts.region ? ` · region ${opts.region}` : ""} · ${channels.length} channels, ${pool.size} videos.`, "", "\"Times\" = views divided by what that channel usually gets for the same format. A small channel at 8x teaches more than a big one at 1x.", ""];
  for (const [name, short] of [["Long videos", false], ["Shorts", true]] as Array<[string, boolean]>) {
    const g = best.filter((v) => v.seconds <= 180 === short).slice(0, 15);
    lines.push(`## ${name}`, "");
    if (!g.length) {
      lines.push("Nothing on this topic beat its own channel by 2x.", "");
      continue;
    }
    lines.push("| Times | Views | Length | Title | Channel |", "|---|---|---|---|---|", ...g.map((v) => `| ${v.times.toFixed(1)}x | ${v.views.toLocaleString("en-US")} | ${clock(v.seconds)} | [${cell(v.title)}](https://youtu.be/${v.id}) | ${cell(v.channel)} |`), "");
    const rest = all.filter((v) => v.seconds <= 180 === short && v.times < 2);
    if (g.length >= 5 && rest.length >= 10) {
      const pc = (a: Vid[], f: (v: Vid) => boolean) => Math.round((100 * a.filter(f).length) / a.length);
      lines.push(`Seen together, not proven causes (${g.length} winners against ${rest.length} normal videos of the same channels):`, "", "| Trait | Winners | Normal |", "|---|---|---|", ...TRAITS.map(([n, f]) => `| ${n} | ${pc(g, f)}% | ${pc(rest, f)}% |`), `| median length | ${clock(median(g.map((v) => v.seconds)))} | ${clock(median(rest.map((v) => v.seconds)))} |`, "");
    } else lines.push("Too few videos to compare traits.", "");
  }
  const skipped = channels.length - new Set(all.map((v) => v.channelId)).size;
  if (skipped > 0) lines.push(`${skipped} channel(s) left out: fewer than 4 videos of one format, so no "usual" to compare with.`, "");
  const file = path.join(learningDir(), `research-${topic.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 50).replace(/^-|-$/g, "")}-${now.toISOString().slice(0, 10)}.md`);
  writeTextAtomic(file, lines.join("\n"));
  return { file, summary: best.slice(0, 5).map((v) => `${v.times.toFixed(1)}x  ${v.title}  (${v.channel})`).join("\n") || "nothing beat its own channel by 2x" };
}

/** the biggest losses between two points of a retention curve, away from the first seconds */
export function drops(curve: Array<[number, number]>, dur: number, n = 3): Array<{ at: number; lost: number }> {
  const out: Array<{ at: number; lost: number }> = [];
  for (let i = 1; i < curve.length; i++) out.push({ at: curve[i][0] * dur, lost: curve[i - 1][1] - curve[i][1] });
  return out.filter((d) => d.at > 5 && d.lost > 0.005).sort((a, b) => b.lost - a.lost).slice(0, n);
}

export async function stats(cfg: PublishConfig, deps: Deps, opts: { days?: number } = {}): Promise<{ file: string; summary: string }> {
  const c = new YouTubeClient(cfg, deps);
  const me = await c.me();
  const now = deps.now();
  const end = now.toISOString().slice(0, 10);
  const start = new Date(now.getTime() - (opts.days || 90) * 86400e3).toISOString().slice(0, 10);
  const list = await uploads(c, me.id, 300);
  if (!list.length) return { file: "", summary: `"${me.title}" has no videos yet` };
  const ask = async (p: Record<string, string>) => {
    try {
      return await get(c, REPORTS, { ids: "channel==MINE", startDate: start, endDate: end, ...p }, "YouTube Analytics");
    } catch (e) {
      if (e instanceof HttpError && e.status === 403) throw new Error(`YouTube Analytics said no: switch on "YouTube Analytics API" in the Google Cloud project, then run bin/publish login youtube again and tick every box`);
      throw e;
    }
  };
  const M = "views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,likes,comments,shares";
  const rep = await ask({ metrics: M, dimensions: "video", filters: `video==${list.map((v) => v.id).join(",")}`, sort: "-views", maxResults: "200" });
  const rows = new Map<string, number[]>((rep?.rows || []).map((r: any[]) => [String(r[0]), r.slice(1).map(Number)]));
  const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
  // the same columns as a Studio export, so `video-maker learn` keeps one history
  const csv = ["Content,Video title,Video publish time,Duration,Views,Watch time (hours),Average view duration,Average percentage viewed (%),Subscribers,Likes,Comments added,Shares"];
  for (const v of list) {
    const r = rows.get(v.id);
    if (r) csv.push([v.id, q(v.title), v.published.slice(0, 10), v.seconds, r[0], (r[1] / 60).toFixed(2), r[2], r[3], r[4], r[5], r[6], r[7]].join(","));
  }
  const dir = path.join(learningDir(), `Content ${start}_${end} The Daily Brief`);
  fs.mkdirSync(dir, { recursive: true });
  const csvFile = path.join(dir, "Table data.csv");
  writeTextAtomic(csvFile, csv.join("\n") + "\n");
  const lines = [`# My videos: ${me.title}`, "", `${start} to ${end}`, "", "| Video | Views | Average watched | Subscribers | Shares |", "|---|---|---|---|---|"];
  for (const v of list.filter((x) => rows.has(x.id))) {
    const r = rows.get(v.id)!;
    lines.push(`| [${cell(v.title)}](https://youtu.be/${v.id}) | ${r[0]} | ${r[3].toFixed(0)}% (${clock(r[2])} of ${clock(v.seconds)}) | ${r[4]} | ${r[7]} |`);
  }
  lines.push("", "## Where viewers leave", "", "The biggest losses between two points. Open the video there: what was on screen, what was said?", "");
  const curves: Array<{ v: Vid; curve: Array<[number, number]> }> = [];
  const seen = list.filter((x) => (rows.get(x.id)?.[0] || 0) >= 50).slice(0, 40);
  for (let i = 0; i < seen.length; i += 6)
    curves.push(...(await Promise.all(seen.slice(i, i + 6).map(async (v) => ({ v, curve: (((await ask({ metrics: "audienceWatchRatio", dimensions: "elapsedVideoTimeRatio", filters: `video==${v.id}` }))?.rows || []) as any[]).map((r) => [Number(r[0]), Number(r[1])] as [number, number]) })))));
  for (const { v, curve } of curves.slice(0, 12)) {
    if (curve.length < 10) continue;
    const at30 = v.seconds > 40 ? curve.find((p) => p[0] * v.seconds >= 30) : null;
    lines.push(`- **${v.title}**: ${at30 ? `${Math.round(at30[1] * 100)}% still there at 0:30. ` : ""}${drops(curve, v.seconds).map((d) => `[${clock(d.at)}](https://youtu.be/${v.id}?t=${Math.max(0, Math.floor(d.at) - 3)}) loses ${(d.lost * 100).toFixed(1)}%`).join(", ") || "no sharp drop"}`);
  }
  const marks = [3, 5, 10, 15, 20, 25, 30, 60];
  lines.push("", "## The opening: how many are still there", "", "The average of the videos with 50 views or more, each counted once. A Short can be over 100%: it loops.", "", `| | Videos | ${marks.map((t) => `${t} s`).join(" | ")} |`, `|---|---|${marks.map(() => "---|").join("")}`);
  for (const short of [false, true]) {
    const g = curves.filter((x) => x.curve.length >= 10 && x.v.seconds <= 90 === short);
    if (g.length) lines.push(`| ${short ? "Shorts" : "Long"} | ${g.length} | ${marks.map((t) => { const a = g.filter((x) => x.v.seconds > t).map((x) => x.curve.find((p) => p[0] * x.v.seconds >= t)?.[1] || 0); return a.length ? `${Math.round((100 * a.reduce((p, q) => p + q, 0)) / a.length)}%` : "-"; }).join(" | ")} |`);
  }
  const lf = path.join(learningDir(), "lanes.txt"), lanes = fs.existsSync(lf) ? fs.readFileSync(lf, "utf8") : "", by = new Map<string, Vid[]>();
  for (const v of list.filter((x) => rows.has(x.id))) { const k = `${laneOf(v.title, lanes)} | ${v.seconds <= 90 ? "Shorts" : "Long"}`; by.set(k, [...(by.get(k) || []), v]); }
  lines.push("", "## By topic group", "", "Under 5 videos in a row is too few to decide on.", "", "| Group | | Videos | Middle views | Middle watched | New subscribers per 1,000 views |", "|---|---|---|---|---|---|");
  for (const [k, g] of [...by].sort((a, b) => median(b[1].map((v) => rows.get(v.id)![0])) - median(a[1].map((v) => rows.get(v.id)![0])))) { const sum = (n: number) => g.reduce((a, v) => a + rows.get(v.id)![n], 0); lines.push(`| ${k} | ${g.length} | ${Math.round(median(g.map((v) => rows.get(v.id)![0])))} | ${Math.round(median(g.map((v) => rows.get(v.id)![3])))}% | ${sum(0) ? ((1000 * sum(4)) / sum(0)).toFixed(1) : "-"} |`); }
  const l = learn(csvFile, learningDir());
  lines.push("", "## Patterns across videos", "", l.ok ? `See ${l.file}` : l.summary, "", "Impressions and click-through rate are not in this API: they are in Studio → Analytics → Reach.", "");
  const file = path.join(learningDir(), "my-videos.md");
  writeTextAtomic(file, lines.join("\n"));
  return { file, summary: `${rows.size} videos with numbers, ${start} to ${end}` };
}
