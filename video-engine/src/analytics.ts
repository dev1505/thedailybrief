import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { Brief } from "./brief.js";
import { KITS, clean, hookType, normTitle, readJson, voiceOf, writeAtomic } from "./packaging.js";

/**
 * Performance learning without paid services (spec §17, Phase 8): import a YouTube Studio CSV export, join each row to
 * the local run that made it (by title), keep per-video production metadata and metrics in _learning/videos.json and
 * write _learning/lessons.md: like-with-like (format + language), medians and ranges, "not enough data" under 5 videos,
 * patterns to test — never claims that one change caused a result.
 *
 * Folders: learning dir = 2nd argument, else $DAILY_BRIEF_LEARNING_DIR, else ~/Videos/_learning;
 * runs = 3rd argument, else $DAILY_BRIEF_RUNS_DIR, else the learning dir's parent (~/Videos).
 */

const MIN_GROUP = 5; // fewer videos than this in a format+language group: no conclusions
const MIN_LEVEL = 2; // videos per level before a pattern is even mentioned

export const EXPORT_HELP = [
  "Export the numbers from YouTube Studio (free, no API keys):",
  "  1. studio.youtube.com → Analytics → ADVANCED MODE (top right).",
  "  2. Content tab, grouped by video. Pick a date range (use the same one every time, e.g. Last 28 days).",
  "  3. Add the metrics (the column picker): Impressions, Impressions click-through rate, Views, Average view duration,",
  "     Average percentage viewed, Subscribers, Watch time (for Shorts also Engaged views / Stayed to watch if shown).",
  "  4. Export current view (download icon, top right) → Comma-separated values (.csv). Unzip it.",
  '  5. node bin/video-maker learn "<folder>/Table data.csv"   (keep the zip\'s folder name: it holds the date range)',
].join("\n");

type Metrics = Partial<Record<"views" | "impressions" | "ctr" | "avd_s" | "apv" | "subscribers" | "watch_hours" | "likes" | "comments" | "shares" | "engaged_views" | "stayed_pct", number>>;
interface Production {
  run: string;
  kit: string;
  template: string | null;
  category: string | null;
  voice: string;
  hook_type: string;
  language: string;
  format: string;
  duration_s: number | null;
}
interface VideoRec {
  key: string;
  video_id: string | null;
  title: string;
  matched: boolean;
  production: Production | null;
  format: string;
  language: string;
  published: string | null;
  duration_s: number | null;
  metrics: Metrics;
  date_range: string | null;
  imported_at: string;
  history: Array<{ imported_at: string; date_range: string | null; csv: string; metrics: Metrics }>;
}
interface Store {
  version: 1;
  updated: string;
  imports: Array<{ csv: string; imported_at: string; date_range: string | null; rows: number; matched: number; columns: string[] }>;
  videos: Record<string, VideoRec>;
}

/* ---------------- CSV ---------------- */

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  const s = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"' && s[i + 1] === '"') (cell += '"'), i++;
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") row.push(cell), (cell = "");
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(cell), rows.push(row), (row = []), (cell = "");
    } else cell += ch;
  }
  if (cell || row.length) row.push(cell), rows.push(row);
  return rows.filter((r) => r.some((c) => c.trim()));
}

const H = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
const COLS: Record<string, string[]> = {
  id: ["content", "video id", "video"],
  title: ["video title", "title"],
  published: ["video publish time", "publish time", "published", "video published"],
  duration: ["duration", "video length"],
  views: ["views"],
  impressions: ["impressions"],
  ctr: ["impressions click-through rate (%)", "impressions click-through rate", "impressions ctr (%)", "click-through rate (%)"],
  avd: ["average view duration"],
  apv: ["average percentage viewed (%)", "average percentage viewed"],
  subscribers: ["subscribers", "subscribers gained", "net subscribers"],
  watch: ["watch time (hours)", "watch time"],
  likes: ["likes"],
  comments: ["comments added", "comments"],
  shares: ["shares"],
  engaged: ["engaged views"],
  stayed: ["stayed to watch (%)", "viewed (vs. swiped away) (%)", "stayed to watch"],
};

function num(v: string | undefined): number | undefined {
  if (v == null) return undefined;
  const s = v.trim();
  if (!s || s === "—" || s === "-") return undefined;
  if (/^\d+(:\d{1,2}){1,2}$/.test(s)) return s.split(":").reduce((a, x) => a * 60 + Number(x), 0); // 0:01:23 → 83
  const n = Number(s.replace(/[,%\s]/g, ""));
  return Number.isFinite(n) ? n : undefined;
}

/* ---------------- local runs ---------------- */

interface Local {
  titles: Set<string>;
  production: Production;
}

function localRuns(runsRoot: string): Local[] {
  const out: Local[] = [];
  if (!fs.existsSync(runsRoot)) return out;
  for (const run of fs.readdirSync(runsRoot)) {
    const R = path.join(runsRoot, run);
    if (run.startsWith("_") || run.startsWith(".") || !fs.statSync(R).isDirectory()) continue;
    for (const k of KITS) {
      const kit = readJson<any>(path.join(R, "upload", `${k.kit}.json`));
      const ed = [path.join(R, k.dir), path.join(R, "short", k.dir)].find((d) => fs.existsSync(d));
      const yt = ed ? readJson<any>(path.join(ed, "youtube.json")) : undefined;
      const legacy = ed ? readJson<any>(path.join(ed, "upload.json")) : undefined;
      if (!kit && !yt && !legacy) continue;
      const titles = new Set<string>(
        [kit?.final?.title, kit?.title, ...(kit?.engine_titles || []), ...(kit?.title_candidates || []).map((c: any) => c.title), legacy?.title, yt?.title, ...(yt?.titleVariants || [])]
          .filter(Boolean)
          .map((t: string) => normTitle(t))
          .filter(Boolean)
      );
      let production: Production | undefined = kit?.production ? { kit: k.kit, ...kit.production } : undefined;
      if (!production) {
        const bf = k.briefs.map((n) => path.join(R, n)).find((f) => fs.existsSync(f));
        const b: Partial<Brief> = (bf && readJson<Brief>(bf)) || {};
        const v = ed ? voiceOf(ed) : { provider: "unknown", voice: "" };
        production = {
          run,
          kit: k.kit,
          template: b.theme?.template || null,
          category: b.theme?.category || null,
          voice: v.voice ? `${v.provider}:${v.voice}` : v.provider,
          hook_type: hookType(b),
          language: b.lang || k.lang,
          format: k.format,
          duration_s: (ed && Number(readJson<any>(path.join(ed, "timeline.json"))?.duration)) || null,
        };
      }
      out.push({ titles, production: production! });
    }
  }
  return out;
}

function match(title: string, guessFormat: string, locals: Local[]): Local | undefined {
  const t = normTitle(title.replace(/(…|\.\.\.)\s*$/, ""));
  if (!t) return undefined;
  let hits = locals.filter((l) => l.titles.has(t));
  if (!hits.length && t.length >= 20) hits = locals.filter((l) => [...l.titles].some((x) => x.startsWith(t) || t.startsWith(x)));
  return hits.find((h) => h.production.format === guessFormat) || hits[0];
}

/* ---------------- stats ---------------- */

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const fmt = (k: string, v: number) => (k === "avd_s" ? `${Math.floor(v / 60)}:${String(Math.round(v % 60)).padStart(2, "0")}` : k === "ctr" || k === "apv" || k === "stayed_pct" ? `${v.toFixed(1)}%` : Math.round(v).toLocaleString("en-US"));
const LABEL: Record<string, string> = { views: "Views", impressions: "Impressions", ctr: "Impressions CTR", avd_s: "Avg view duration", apv: "Avg % viewed", subscribers: "Subscribers", engaged_views: "Engaged views", stayed_pct: "Stayed to watch" };
const FACTORS: Array<[keyof Production, string]> = [
  ["hook_type", "Hook type"],
  ["template", "Template"],
  ["voice", "Voice"],
  ["category", "Story category"],
];

function lessons(store: Store): string {
  const vids = Object.values(store.videos);
  const groups = new Map<string, VideoRec[]>();
  for (const v of vids) {
    const g = `${v.format} · ${v.language}`;
    groups.set(g, [...(groups.get(g) || []), v]);
  }
  const last = store.imports[store.imports.length - 1];
  const ranges = [...new Set(vids.map((v) => v.date_range || "unknown"))];
  const md: string[] = [
    `# What the channel numbers say — ${new Date().toISOString().slice(0, 10)}`,
    "",
    `Data: ${vids.length} videos from ${store.imports.length} YouTube Studio export(s); ${vids.filter((v) => v.matched).length} matched to a local run. Latest: \`${last ? path.basename(path.dirname(last.csv)) + "/" + path.basename(last.csv) : "none"}\` (date range: ${last?.date_range || "unknown"}).`,
    "",
    "How to read this: only like-with-like (same format and language) is compared; medians and ranges, not one winner;",
    `under ${MIN_GROUP} videos in a group means **not enough data**. Every pattern below is a hypothesis to test with one change at a time — topic, date, length and title all differ between videos, so nothing here shows that one change caused a result.`,
    "",
  ];
  if (ranges.length > 1) md.push(`> ⚠ Mixed time windows (${ranges.join(", ")}): a video measured over 7 days is not comparable with one measured over 28. Re-export all videos with the same date range.`, "");
  if (!vids.length) md.push("No videos yet.", "", "```", EXPORT_HELP, "```");
  for (const [g, list] of [...groups.entries()].sort()) {
    md.push(`## ${g} — ${list.length} video${list.length === 1 ? "" : "s"}`, "");
    const keys = (Object.keys(LABEL) as Array<keyof Metrics>).filter((k) => list.some((v) => v.metrics[k] != null));
    if (keys.length) {
      md.push("| metric | median | range | videos |", "|---|---|---|---|");
      for (const k of keys) {
        const xs = list.map((v) => v.metrics[k]).filter((x): x is number => x != null);
        md.push(`| ${LABEL[k]} | ${fmt(k, median(xs))} | ${fmt(k, Math.min(...xs))} – ${fmt(k, Math.max(...xs))} | ${xs.length} |`);
      }
      md.push("");
    }
    if (list.length < MIN_GROUP) {
      md.push(`**Not enough data** (${list.length} of ${MIN_GROUP} videos): no conclusions for ${g} yet. Keep publishing, keep each video's production notes, re-import with the same date range.`, "");
      continue;
    }
    const matched = list.filter((v) => v.production);
    const notes: string[] = [];
    for (const [f, label] of FACTORS) {
      const by = new Map<string, VideoRec[]>();
      for (const v of matched) {
        const val = String(v.production![f] ?? "unknown");
        by.set(val, [...(by.get(val) || []), v]);
      }
      const levels = [...by.entries()].filter(([, vs]) => vs.length >= MIN_LEVEL);
      if (levels.length < 2) continue;
      for (const metric of ["ctr", "apv"] as const) {
        const rows = levels
          .map(([lvl, vs]) => ({ lvl, n: vs.length, xs: vs.map((v) => v.metrics[metric]).filter((x): x is number => x != null) }))
          .filter((r) => r.xs.length >= MIN_LEVEL)
          .map((r) => ({ ...r, med: median(r.xs) }))
          .sort((a, b) => b.med - a.med);
        if (rows.length < 2) continue;
        const [hi, lo] = [rows[0], rows[rows.length - 1]];
        if (lo.med <= 0 || (hi.med - lo.med) / lo.med < 0.1) continue; // under 10% apart: noise at this size
        notes.push(
          `- ${label}: "${hi.lvl}" videos had a higher median ${LABEL[metric]} (${fmt(metric, hi.med)}, n=${hi.xs.length}) than "${lo.lvl}" (${fmt(metric, lo.med)}, n=${lo.xs.length}). Small groups, and other things changed too — a pattern, not a cause. Test: make the next ${MIN_LEVEL * 2} ${g} videos alternate ${label.toLowerCase()} while keeping the rest as similar as possible, then re-import.`
        );
      }
    }
    md.push("### Patterns worth testing (not proof)", "", ...(notes.length ? notes : ["- No difference of 10% or more between groups of at least 2 videos. Nothing to act on yet."]), "");
  }
  const loose = vids.filter((v) => !v.matched);
  if (loose.length) {
    md.push("## Not matched to a local run", "", "These rows have no production notes, so they only count in the group tables. Make the YouTube title equal to the kit's `title` (RUN/upload/*.json) or add it to the kit's `final.title`.", "");
    md.push(...loose.slice(0, 30).map((v) => `- "${v.title}" (${v.format} · ${v.language})`), "");
  }
  return md.join("\n") + "\n";
}

/* ---------------- entry ---------------- */

/** Import a YouTube Studio CSV (Table data.csv) and rewrite _learning/videos.json + lessons.md. */
export function learn(csvPath?: string, learnDir?: string, runsRoot?: string): { ok: boolean; file: string; summary: string } {
  const dir = path.resolve(learnDir || process.env.DAILY_BRIEF_LEARNING_DIR || path.join(os.homedir(), "Videos", "_learning"));
  const runs = path.resolve(runsRoot || process.env.DAILY_BRIEF_RUNS_DIR || path.dirname(dir));
  const storeFile = path.join(dir, "videos.json");
  const lessonsFile = path.join(dir, "lessons.md");
  const store: Store = readJson<Store>(storeFile) || { version: 1, updated: "", imports: [], videos: {} };

  if (!csvPath) {
    // the CLI prints `summary`, so the export steps go there once (not also through console.log)
    if (!Object.keys(store.videos).length) return { ok: false, file: "", summary: `no CSV given and no history in ${storeFile}\n${EXPORT_HELP}` };
    writeAtomic(lessonsFile, lessons(store));
    return { ok: true, file: lessonsFile, summary: `no CSV given: rewrote ${lessonsFile} from ${Object.keys(store.videos).length} stored videos\n${EXPORT_HELP}` };
  }
  const csv = path.resolve(csvPath);
  if (!fs.existsSync(csv)) return { ok: false, file: lessonsFile, summary: `CSV not found: ${csv}\n${EXPORT_HELP}` };
  const rows = parseCsv(fs.readFileSync(csv, "utf-8"));
  if (rows.length < 2) return { ok: false, file: lessonsFile, summary: `${csv} has no data rows` };
  const head = rows[0].map(H);
  const col = (k: string) => {
    for (const name of COLS[k]) {
      const i = head.indexOf(name);
      if (i >= 0) return i;
    }
    return -1;
  };
  const c = Object.fromEntries(Object.keys(COLS).map((k) => [k, col(k)])) as Record<string, number>;
  // older/other exports: no "Video title" column, the title is in "Content"
  const idLooksLikeId = c.id >= 0 && rows.slice(1, 6).every((r) => !r[c.id] || /^[\w-]{11}$/.test(r[c.id].trim()) || /^total$/i.test(r[c.id].trim()));
  const titleCol = c.title >= 0 ? c.title : c.id >= 0 && !idLooksLikeId ? c.id : -1;
  if (titleCol < 0) return { ok: false, file: lessonsFile, summary: `${csv}: no "Video title" column (found: ${rows[0].join(", ")})\n${EXPORT_HELP}` };
  const missingCols = ["views", "impressions", "ctr", "avd", "apv", "subscribers"].filter((k) => c[k] < 0);
  const range = (csv.match(/(\d{4}-\d{2}-\d{2})[ _]+(\d{4}-\d{2}-\d{2})/) || []).slice(1, 3).join("..") || null;
  const now = new Date().toISOString();
  const locals = localRuns(runs);

  let n = 0;
  let matched = 0;
  for (const r of rows.slice(1)) {
    const title = clean(r[titleCol]);
    const id = c.id >= 0 && idLooksLikeId ? (r[c.id] || "").trim() : "";
    if (!title || /^total$/i.test(title) || /^total$/i.test(id)) continue;
    n++;
    const get = (k: string) => (c[k] >= 0 ? num(r[c[k]]) : undefined);
    const metrics: Metrics = {};
    const put = (k: keyof Metrics, v: number | undefined) => v != null && (metrics[k] = v);
    put("views", get("views"));
    put("impressions", get("impressions"));
    put("ctr", get("ctr"));
    put("avd_s", get("avd"));
    put("apv", get("apv"));
    put("subscribers", get("subscribers"));
    put("watch_hours", get("watch"));
    put("likes", get("likes"));
    put("comments", get("comments"));
    put("shares", get("shares"));
    put("engaged_views", get("engaged"));
    put("stayed_pct", get("stayed"));
    const duration = get("duration") ?? null;
    const guessFormat = /#shorts?\b/i.test(title) || (duration != null && duration <= 180 && duration > 0) ? "short" : "long";
    const loc = match(title, guessFormat, locals);
    if (loc) matched++;
    const key = id || normTitle(title);
    const old = store.videos[key];
    const history = [...(old?.history || [])].filter((h) => !(h.csv === csv && h.date_range === range));
    history.push({ imported_at: now, date_range: range, csv, metrics });
    store.videos[key] = {
      key,
      video_id: id || null,
      title,
      matched: !!loc,
      production: loc?.production || old?.production || null,
      format: loc?.production.format || old?.format || guessFormat,
      language: loc?.production.language || old?.language || (/[\u0900-\u097F]/.test(title) ? "hi" : "en"),
      published: (c.published >= 0 && clean(r[c.published])) || old?.published || null,
      duration_s: duration ?? loc?.production.duration_s ?? null,
      metrics,
      date_range: range,
      imported_at: now,
      history,
    };
    if (old?.matched && !loc) store.videos[key].matched = true;
  }
  store.imports.push({ csv, imported_at: now, date_range: range, rows: n, matched, columns: rows[0] });
  store.updated = now;
  writeAtomic(storeFile, JSON.stringify(store, null, 2) + "\n");
  writeAtomic(lessonsFile, lessons(store));
  const summary = [
    `learned from ${n} videos in ${path.basename(csv)} (${matched} matched to local runs in ${runs}); history: ${Object.keys(store.videos).length} videos`,
    ...(missingCols.length ? [`  columns not in this export (left empty): ${missingCols.join(", ")} — add them in Advanced mode before exporting`] : []),
    ...(range ? [] : ["  date range unknown: keep the export's folder name (it holds the dates) so 7-day and 28-day numbers are never mixed"]),
    `  → ${lessonsFile}`,
  ].join("\n");
  return { ok: true, file: lessonsFile, summary };
}
