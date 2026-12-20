import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import * as crypto from "crypto";

/**
 * Durable per-run stage state (master spec §14): RUN/run-state.json.
 *
 *  - every stage records status, timestamps, input/output hashes, tool version, retries, error, dependencies and
 *    whether a manual override is involved (§14.1)
 *  - invalidateFrom() follows the dependency rules of §14.2 (a thumbnail- or description-only change touches only
 *    packaging; a pronunciation change only that language's voice + renders; one image only the renders using it)
 *  - one render at a time on this PC: a global lock file with the holder's pid (stale when that pid is dead) (§0.9)
 *  - manual-overrides.json: files the user chose by hand; a rerun restores them if it overwrote them (§12.4)
 *  - statusFromDisk() back-fills the state of runs made before run-state.json existed
 *
 * status.json (state.ts) stays as it is for the existing watcher; this file is the richer, stage-level view.
 */

export type Status = "pending" | "running" | "completed" | "warning" | "failed" | "interrupted" | "skipped";
export type Mode = "auto" | "assisted" | "manual";

export interface StageRecord {
  status: Status;
  started: string | null;
  completed: string | null;
  input_hash: string | null;
  output_hashes: Record<string, string>;
  tool_version: string | null;
  retries: number;
  error: string | null;
  depends_on: string[];
  manual_override: boolean;
  /** where the status came from: "run" (recorded live) or "disk" (inferred by statusFromDisk) */
  source?: "run" | "disk";
  note?: string;
  pid?: number;
  /** per-edition detail for stages shared by editions (voice) */
  editions?: Record<string, string>;
  invalidated_by?: string;
  invalidated_at?: string;
}

export interface RunStateFile {
  version: 1;
  run: string;
  topic?: string;
  mode?: Mode;
  command?: string;
  argv?: string[];
  pid?: number;
  created: string;
  updated: string;
  stages: Record<string, StageRecord>;
}

export const STAGES = [
  "discover",
  "knowledge_gap",
  "research",
  "fact_check",
  "script",
  "hindi",
  "images",
  "voice",
  "render_en",
  "render_en_short",
  "render_hi",
  "render_hi_short",
  "qa",
  "package",
  "review",
  "publish",
] as const;
export type StageName = (typeof STAGES)[number] | string;

const RENDERS = ["render_en", "render_en_short", "render_hi", "render_hi_short"];

/** what each stage needs (inputs, hashed into input_hash) and makes (outputs); paths relative to the run folder */
interface StageDef {
  depends_on: string[];
  inputs: string[];
  outputs: string[];
}
const DEFS: Record<string, StageDef> = {
  discover: { depends_on: [], inputs: ["input.json"], outputs: ["topics.json"] },
  knowledge_gap: { depends_on: ["discover"], inputs: ["topics.json"], outputs: ["knowledge-gap.json", "angles.json"] },
  research: { depends_on: ["discover", "knowledge_gap"], inputs: ["topics.json", "angles.json", "knowledge-gap.json"], outputs: ["facts.json", "research.json"] },
  fact_check: { depends_on: ["research"], inputs: ["facts.json"], outputs: ["fact-check.json"] },
  script: { depends_on: ["research", "fact_check"], inputs: ["facts.json", "fact-check.json"], outputs: ["script.md", "story.json", "brief.json", "brief.short.json"] },
  hindi: { depends_on: ["script"], inputs: ["script.md", "brief.json", "brief.short.json"], outputs: ["brief.hi.json", "brief.hi.short.json", "script/hi-long.md", "script/hi-short.md"] },
  // pictures come from the picture numbers of the story; a wording change in the script does not re-pull them (§14.2)
  images: { depends_on: ["research"], inputs: ["needs.json"], outputs: ["images"] },
  voice: {
    depends_on: ["script", "hindi"],
    inputs: ["brief.json", "brief.short.json", "brief.hi.json", "brief.hi.short.json", "pronunciation.json", "pronunciation.en.json", "pronunciation.hi.json"],
    outputs: ["en/voice/cache.json", "en-short/voice/cache.json", "hi/voice/cache.json", "hi-short/voice/cache.json", "voice/qa.json"],
  },
  render_en: { depends_on: ["script", "voice", "images"], inputs: ["brief.json", "images", "en/voice/cache.json"], outputs: ["en/video.mp4"] },
  render_en_short: { depends_on: ["script", "voice", "images"], inputs: ["brief.short.json", "images", "en-short/voice/cache.json"], outputs: ["en-short/video.mp4"] },
  render_hi: { depends_on: ["hindi", "voice", "images"], inputs: ["brief.hi.json", "images", "hi/voice/cache.json"], outputs: ["hi/video.mp4"] },
  render_hi_short: { depends_on: ["hindi", "voice", "images"], inputs: ["brief.hi.short.json", "images", "hi-short/voice/cache.json"], outputs: ["hi-short/video.mp4"] },
  qa: { depends_on: [...RENDERS, "fact_check"], inputs: ["fact-check.json", "voice/qa.json", "en/qa.json", "en-short/qa.json", "hi/qa.json", "hi-short/qa.json"], outputs: ["qa/gate.json"] },
  package: { depends_on: ["qa"], inputs: ["qa/gate.json"], outputs: ["upload", "en/upload.json"] },
  // the owner checks everything on the review page and approves (publish/approved.json holds the file hashes)
  review: { depends_on: ["package"], inputs: ["upload", "qa/gate.json", "qa/report.md"], outputs: ["publish/publish.json", "publish/approved.json"] },
  // uploads to Drive, YouTube, Instagram after the approval; receipt.json is append-only
  publish: { depends_on: ["review"], inputs: ["publish/publish.json", "publish/approved.json"], outputs: ["publish/receipt.json"] },
};

/** edition folder ("en", "en-short", "hi-reel") → its render stage ("render_en_short") */
export function renderStage(ed: string): string {
  return "render_" + ed.replace(/-/g, "_");
}
/** render stage → edition folder */
export function stageEdition(stage: string): string | null {
  return stage.startsWith("render_") ? stage.slice(7).replace(/_/g, "-") : null;
}
/** brief file of an edition folder: en → brief.json, en-short → brief.short.json, hi-short → brief.hi.short.json */
export function briefFile(ed: string): string {
  const [lang, fmt] = ed.split("-");
  return `brief${lang === "en" ? "" : "." + lang}${fmt ? "." + fmt : ""}.json`;
}
function def(stage: string): StageDef {
  if (DEFS[stage]) return DEFS[stage];
  const ed = stageEdition(stage);
  if (ed) {
    const hi = !ed.startsWith("en");
    return { depends_on: [hi ? "hindi" : "script", "voice", "images"], inputs: [briefFile(ed), "images", `${ed}/voice/cache.json`], outputs: [`${ed}/video.mp4`] };
  }
  return { depends_on: [], inputs: [], outputs: [] };
}

// ---------------------------------------------------------------- files

export function runStatePath(runDir: string): string {
  return path.join(runDir, "run-state.json");
}

/** write JSON atomically: tmp file in the same folder, fsync, rename (a crash never leaves half a file) */
export function writeJsonAtomic(file: string, data: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  const fd = fs.openSync(tmp, "w");
  try {
    fs.writeSync(fd, JSON.stringify(data, null, 2) + "\n");
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmp, file);
}
export function writeTextAtomic(file: string, text: string) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

function readJson(file: string): any {
  try {
    return JSON.parse(fs.readFileSync(file, "utf-8"));
  } catch {
    return null;
  }
}

function blank(stage: string): StageRecord {
  return {
    status: "pending",
    started: null,
    completed: null,
    input_hash: null,
    output_hashes: {},
    tool_version: null,
    retries: 0,
    error: null,
    depends_on: def(stage).depends_on.slice(),
    manual_override: false,
  };
}

export function pidAlive(pid: number | undefined | null): boolean {
  if (!pid || !Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e: any) {
    return e?.code === "EPERM";
  }
}

/** load RUN/run-state.json (or a fresh one); a "running" stage whose process is gone reads as "interrupted" */
export function loadRunState(runDir: string): RunStateFile {
  const now = new Date().toISOString();
  const s: RunStateFile = readJson(runStatePath(runDir)) || { version: 1, run: path.resolve(runDir), created: now, updated: now, stages: {} };
  s.stages = s.stages || {};
  for (const name of STAGES) if (!s.stages[name]) s.stages[name] = blank(name);
  for (const r of Object.values(s.stages)) if (r.status === "running" && !pidAlive(r.pid ?? s.pid)) r.status = "interrupted";
  return s;
}

export function saveRunState(runDir: string, s: RunStateFile) {
  s.updated = new Date().toISOString();
  writeJsonAtomic(runStatePath(runDir), s);
}

let toolVersionCache: string | null = null;
/** "video-engine@1.0.0+<git sha>" read from files (no git process) */
export function toolVersion(): string {
  if (toolVersionCache) return toolVersionCache;
  const engine = path.resolve(__dirname, "..");
  let v = "video-engine@" + (readJson(path.join(engine, "package.json"))?.version || "?");
  try {
    const git = path.resolve(engine, "..", ".git");
    const head = fs.readFileSync(path.join(git, "HEAD"), "utf-8").trim();
    const sha = head.startsWith("ref: ") ? fs.readFileSync(path.join(git, head.slice(5)), "utf-8").trim() : head;
    v += "+" + sha.slice(0, 7);
  } catch {}
  return (toolVersionCache = v);
}

// ---------------------------------------------------------------- hashing

function walk(p: string, out: string[]) {
  const st = fs.statSync(p);
  if (st.isDirectory()) {
    for (const f of fs.readdirSync(p).sort()) if (!f.startsWith(".")) walk(path.join(p, f), out);
  } else out.push(p);
}

/** sha1 over the files (folders are walked; dot-files skipped); a missing path is part of the hash too */
export function hashFiles(files: string[], base = ""): string {
  const h = crypto.createHash("sha1");
  for (const f of files) {
    const abs = base ? path.resolve(base, f) : path.resolve(f);
    if (!fs.existsSync(abs)) {
      h.update(`missing:${f}\u0000`);
      continue;
    }
    const all: string[] = [];
    walk(abs, all);
    for (const a of all) h.update(path.relative(base || path.dirname(abs), a) + "\u0000").update(fs.readFileSync(a)).update("\u0000");
  }
  return h.digest("hex");
}

export function hashFile(file: string): string | null {
  return fs.existsSync(file) ? hashFiles([file]) : null;
}

export function stageInputHash(runDir: string, stage: string): string {
  return hashFiles(def(stage).inputs, runDir);
}
function stageOutputHashes(runDir: string, stage: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of def(stage).outputs) if (fs.existsSync(path.join(runDir, f))) out[f] = hashFiles([f], runDir);
  return out;
}

// ---------------------------------------------------------------- stages

/** set a stage's status; completing it records input/output hashes and the tool version */
export function markStage(runDir: string, stage: string, status: Status, extra: Partial<StageRecord> & { hashes?: boolean } = {}): StageRecord {
  const s = loadRunState(runDir);
  const r = s.stages[stage] || (s.stages[stage] = blank(stage));
  const now = new Date().toISOString();
  const { hashes, ...rest } = extra;
  if (status === "running" && !(r.status === "running" && r.pid === process.pid)) {
    if (r.status === "failed" || r.status === "interrupted") r.retries = (r.retries || 0) + 1;
    r.started = now;
    r.completed = null;
    r.error = null;
    r.pid = process.pid;
  }
  if (status === "completed" || status === "warning") {
    r.completed = now;
    if (!r.started) r.started = now;
    if (hashes !== false) {
      r.input_hash = stageInputHash(runDir, stage);
      r.output_hashes = stageOutputHashes(runDir, stage);
    }
    delete r.invalidated_by;
    delete r.invalidated_at;
  }
  if (status === "completed" || status === "skipped" || status === "pending") r.error = null;
  r.status = status;
  r.tool_version = toolVersion();
  r.source = "run";
  Object.assign(r, rest);
  if (overriddenStages(runDir).has(stage)) r.manual_override = true;
  saveRunState(runDir, s);
  return r;
}

/** every stage downstream of `stage` (not including it), in pipeline order */
export function downstream(stage: string, s?: RunStateFile): string[] {
  const names = new Set<string>([...STAGES, ...Object.keys(s?.stages || {})]);
  const out = new Set<string>();
  let grew = true;
  while (grew) {
    grew = false;
    for (const n of names) {
      if (out.has(n) || n === stage) continue;
      const deps = s?.stages[n]?.depends_on?.length ? s.stages[n].depends_on : def(n).depends_on;
      if (deps.some((d) => d === stage || out.has(d))) {
        out.add(n);
        grew = true;
      }
    }
  }
  return [...names].filter((n) => out.has(n));
}

/**
 * What a change makes stale (§14.2). `change` is a stage name ("research", "script", …) or one of:
 *   thumbnail | description | title  → package only (never narration or video)
 *   pronunciation:en | pronunciation:hi → that language's voice + its renders + qa + package
 *   image[:<file>]                     → the renders whose brief uses that picture (all renders if unknown) + qa + package
 *   script:en | script:hi              → that language's renders (and Hindi adaptation for en) + qa + package
 */
export function affectedBy(change: string, runDir?: string, s?: RunStateFile): string[] {
  const [kind, arg] = [change.split(":")[0], change.split(":").slice(1).join(":")];
  const renders = (lang?: string) => {
    const all = Object.keys(s?.stages || {}).filter((n) => n.startsWith("render_"));
    const list = all.length ? all : RENDERS;
    return list.filter((n) => !lang || (stageEdition(n) || "").split("-")[0] === lang);
  };
  if (kind === "thumbnail" || kind === "description" || kind === "title" || kind === "upload") return ["package"];
  if (kind === "pronunciation") return ["voice", ...renders(arg || undefined), "qa", "package"];
  if (kind === "image") {
    let hit = renders();
    if (arg && runDir) {
      const base = path.basename(arg);
      const using = hit.filter((n) => {
        const bf = path.join(runDir, briefFile(stageEdition(n)!));
        return fs.existsSync(bf) && fs.readFileSync(bf, "utf-8").includes(base);
      });
      if (using.length) hit = using;
    }
    return [...hit, "qa", "package"];
  }
  if (kind === "script" && arg) return [...(arg === "en" ? ["hindi"] : []), "voice", ...renders(arg === "en" ? undefined : arg), "qa", "package"];
  return [change, ...downstream(change, s)];
}

/** mark the change's stage and everything downstream of it pending (their last outputs stay on disk, untouched) */
export function invalidateFrom(runDir: string, change: string): string[] {
  const s = loadRunState(runDir);
  const hit = affectedBy(change, runDir, s);
  const now = new Date().toISOString();
  for (const n of hit) {
    const r = s.stages[n] || (s.stages[n] = blank(n));
    if (r.status === "running") continue; // never yank a live stage
    if (r.status === "pending" && !r.completed) continue;
    r.status = "pending";
    r.invalidated_by = change;
    r.invalidated_at = now;
  }
  saveRunState(runDir, s);
  return hit;
}

export interface Change {
  stage: string;
  recorded: string;
  current: string;
  invalidates: string[];
}
/** stages whose inputs changed since they completed (hash recorded then vs now) and what each change makes stale */
export function detectChanges(runDir: string): Change[] {
  const s = loadRunState(runDir);
  const out: Change[] = [];
  for (const [name, r] of Object.entries(s.stages)) {
    if (!r.input_hash || !["completed", "warning"].includes(r.status)) continue;
    const current = stageInputHash(runDir, name);
    if (current !== r.input_hash) out.push({ stage: name, recorded: r.input_hash, current, invalidates: affectedBy(name, runDir, s) });
  }
  return out;
}

// ---------------------------------------------------------------- render lock (one render at a time, §0.9)

export function lockDir(): string {
  return process.env.BRIEF_LOCK_DIR || path.join(os.homedir(), ".cache", "daily-brief");
}
export function renderLockPath(): string {
  return path.join(lockDir(), "render.lock");
}
export interface LockInfo {
  pid: number;
  run?: string;
  edition?: string;
  started: string;
  host?: string;
}

/** the current holder, or null; a lock whose pid is dead is stale and is removed */
export function renderLockHolder(): LockInfo | null {
  const f = renderLockPath();
  if (!fs.existsSync(f)) return null;
  const info = readJson(f) as LockInfo | null;
  if (info && pidAlive(info.pid)) return info;
  try {
    fs.unlinkSync(f); // stale (dead pid or unreadable)
  } catch {}
  return null;
}

/** take the lock (atomic create); returns the other holder instead if a live process has it */
export function tryRenderLock(meta: { run?: string; edition?: string } = {}): { ok: boolean; holder?: LockInfo } {
  fs.mkdirSync(lockDir(), { recursive: true });
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const fd = fs.openSync(renderLockPath(), "wx");
      const info: LockInfo = { pid: process.pid, ...meta, started: new Date().toISOString(), host: os.hostname() };
      fs.writeSync(fd, JSON.stringify(info, null, 2));
      fs.closeSync(fd);
      return { ok: true };
    } catch (e: any) {
      if (e?.code !== "EEXIST") throw e;
      const holder = renderLockHolder(); // clears a stale lock
      if (holder) return holder.pid === process.pid ? { ok: true } : { ok: false, holder };
    }
  }
  return { ok: false };
}

/** wait (synchronously, the render is the only thing going on) until the lock is free; throws after maxWaitS */
export function acquireRenderLock(meta: { run?: string; edition?: string } = {}, maxWaitS = Number(process.env.BRIEF_RENDER_LOCK_WAIT ?? 6 * 3600)): void {
  const t0 = Date.now();
  let lastSay = 0;
  const sleeper = new Int32Array(new SharedArrayBuffer(4));
  for (;;) {
    const r = tryRenderLock(meta);
    if (r.ok) return;
    const waited = (Date.now() - t0) / 1000;
    const who = r.holder ? `pid ${r.holder.pid}${r.holder.run ? ", " + path.basename(r.holder.run) : ""}${r.holder.edition ? " " + r.holder.edition : ""}` : "another process";
    if (waited >= maxWaitS) throw new Error(`another render is running (${who}); only one render at a time. Lock: ${renderLockPath()}`);
    if (Date.now() - lastSay > 60000) {
      console.log(`${new Date().toISOString().slice(11, 19)} [LOCK    ] waiting for the render lock (held by ${who})`);
      lastSay = Date.now();
    }
    Atomics.wait(sleeper, 0, 0, 5000);
  }
}

export function releaseRenderLock(): boolean {
  const f = renderLockPath();
  const info = readJson(f) as LockInfo | null;
  if (info && info.pid === process.pid) {
    try {
      fs.unlinkSync(f);
      return true;
    } catch {}
  }
  return false;
}

// ---------------------------------------------------------------- manual overrides (§12.4)

export interface Override {
  file: string;
  reason: string;
  at: string;
  hash: string | null;
  stage: string | null;
}
function overridesPath(runDir: string) {
  return path.join(runDir, "manual-overrides.json");
}
export function loadOverrides(runDir: string): Override[] {
  const d = readJson(overridesPath(runDir));
  return Array.isArray(d?.overrides) ? d.overrides : [];
}
/** which stage produced a file, so its record shows manual_override */
export function stageOfFile(rel: string): string | null {
  const f = rel.replace(/\\/g, "/");
  if (/(^|\/)(thumbnail[^/]*\.(jpg|png)|youtube\.json|title\.txt|titles\.txt|description\.txt|tags\.txt|upload(\.json|\/))/.test(f)) return "package";
  if (f.startsWith("images/") || f.startsWith("assets/images/")) return "images";
  if (/^brief\.hi(\.[a-z]+)?\.json$/.test(f) || /^script\/hi-/.test(f)) return "hindi";
  if (/^(script\.md|story\.json|brief(\.[a-z]+)?\.json|script\/)/.test(f)) return "script";
  if (f === "topics.json" || f === "angles.json") return "knowledge_gap";
  if (f === "facts.json") return "research";
  if (f === "fact-check.json") return "fact_check";
  if (/\/voice\/|^voice\//.test(f) || /pronunciation/.test(f)) return "voice";
  for (const n of Object.keys(DEFS)) if (DEFS[n].outputs.includes(f)) return n;
  return null;
}
function overriddenStages(runDir: string): Set<string> {
  return new Set(loadOverrides(runDir).map((o) => o.stage).filter(Boolean) as string[]);
}

/** record that the user chose this file by hand; reruns will keep it (restoreOverrides) */
export function recordOverride(runDir: string, file: string, reason: string): Override {
  const rel = path.isAbsolute(file) ? path.relative(runDir, file) : file;
  const abs = path.join(runDir, rel);
  if (!fs.existsSync(abs)) throw new Error(`${abs} does not exist`);
  const list = loadOverrides(runDir).filter((o) => o.file !== rel);
  const hash = hashFile(abs);
  const o: Override = { file: rel, reason, at: new Date().toISOString(), hash, stage: stageOfFile(rel) };
  list.push(o);
  // a copy, so a rerun that overwrote the file can put the user's version back
  if (hash && fs.statSync(abs).isFile()) {
    fs.mkdirSync(path.join(runDir, ".overrides"), { recursive: true });
    fs.copyFileSync(abs, path.join(runDir, ".overrides", hash));
  }
  writeJsonAtomic(overridesPath(runDir), { overrides: list });
  if (o.stage) {
    const s = loadRunState(runDir);
    s.stages[o.stage] = s.stages[o.stage] || blank(o.stage);
    s.stages[o.stage].manual_override = true;
    saveRunState(runDir, s);
  }
  return o;
}
export function clearOverride(runDir: string, file: string): boolean {
  const rel = path.isAbsolute(file) ? path.relative(runDir, file) : file;
  const list = loadOverrides(runDir);
  const keep = list.filter((o) => o.file !== rel);
  writeJsonAtomic(overridesPath(runDir), { overrides: keep });
  return keep.length !== list.length;
}
export function isOverridden(runDir: string, file: string): boolean {
  const rel = path.isAbsolute(file) ? path.relative(runDir, file) : file;
  return loadOverrides(runDir).some((o) => o.file === rel);
}
/** write a generated file unless the user overrode it; returns false (and leaves the file alone) if overridden */
export function safeWrite(runDir: string, file: string, content: string | Buffer): boolean {
  if (isOverridden(runDir, file)) return false;
  const abs = path.isAbsolute(file) ? file : path.join(runDir, file);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const tmp = `${abs}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, content);
  fs.renameSync(tmp, abs);
  return true;
}
/** put back every overridden file a rerun changed (from the copy taken by recordOverride); returns those restored */
export function restoreOverrides(runDir: string): string[] {
  const back: string[] = [];
  for (const o of loadOverrides(runDir)) {
    if (!o.hash) continue;
    const abs = path.join(runDir, o.file);
    const copy = path.join(runDir, ".overrides", o.hash);
    if (!fs.existsSync(copy) || (fs.existsSync(abs) && hashFile(abs) === o.hash)) continue;
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.copyFileSync(copy, abs);
    back.push(o.file);
  }
  return back;
}

// ---------------------------------------------------------------- run log + run record

export function appendRunLog(runDir: string, line: string) {
  try {
    fs.appendFileSync(path.join(runDir, "run-log.md"), `- ${new Date().toISOString()} ${line}\n`);
  } catch {}
}

/** remember how this run was started (for resume) and in which mode */
export function recordRun(runDir: string, r: { topic?: string; mode?: Mode; command?: string; argv?: string[] }) {
  const s = loadRunState(runDir);
  if (r.topic) s.topic = r.topic;
  if (r.mode) s.mode = r.mode;
  if (r.command) s.command = r.command;
  if (r.argv) s.argv = r.argv;
  s.pid = process.pid;
  saveRunState(runDir, s);
}

// ---------------------------------------------------------------- mirror of status.json stages (state.ts calls this)

/**
 * The pipeline reports stages as "research", "brief", "translate", "images", "voice:<ed>", "check:<ed>",
 * "audio:<ed>", "render:<ed>" with states running|done|skipped|failed. Map them onto run-state stages; a
 * "render:<ed> running" takes the global render lock (waits for it) and its end releases it.
 */
export function mirrorPipelineStage(runDir: string, name: string, state: string, extra: Record<string, unknown> = {}) {
  const [kind, ed] = name.split(":");
  const err = extra.error ? String(extra.error).slice(0, 300) : null;
  if (kind === "render" && ed) {
    const stage = renderStage(ed);
    if (state === "running") {
      acquireRenderLock({ run: runDir, edition: ed }); // may throw: a second render must not start
      try {
        markStage(runDir, stage, "running");
      } catch (e) {
        console.error(`run-state: ${e instanceof Error ? e.message : e}`);
      }
      return;
    }
    try {
      if (state === "done") markStage(runDir, stage, "completed");
      else if (state === "skipped") {
        const upToDate = /up to date/.test(String(extra.reason || ""));
        markStage(runDir, stage, upToDate ? "completed" : "skipped", upToDate ? { note: "video.mp4 up to date" } : { hashes: false });
      } else if (state === "failed") {
        const s = loadRunState(runDir);
        // the edition failed before its render (voice, check, mix): blame the step that was running
        if (s.stages.voice?.editions?.[ed] === "running") markStage(runDir, "voice", "failed", { error: err, editions: { ...s.stages.voice.editions, [ed]: "failed" } });
        markStage(runDir, stage, "failed", { error: err });
      }
    } finally {
      releaseRenderLock();
    }
    return;
  }
  if (kind === "voice" && ed) {
    const s = loadRunState(runDir);
    const editions = { ...(s.stages.voice?.editions || {}), [ed]: state };
    const vals = Object.values(editions);
    const status: Status = vals.includes("failed") ? "failed" : vals.includes("running") ? "running" : "completed";
    markStage(runDir, "voice", status, { editions, ...(err ? { error: err } : {}) });
    return;
  }
  if ((kind === "check" || kind === "audio") && ed) {
    if (state === "running") markStage(runDir, renderStage(ed), "running", { note: `${kind} (layout stills / audio mix) before the frames` });
    if (state === "failed") markStage(runDir, renderStage(ed), "failed", { error: err });
    return;
  }
  const map: Record<string, string> = { research: "research", brief: "script", translate: "hindi", images: "images" };
  const stage = map[kind];
  if (!stage) return;
  const st: Status = state === "running" ? "running" : state === "done" ? "completed" : state === "skipped" ? "skipped" : "failed";
  // a skipped stage whose result is already there stays completed
  if (st === "skipped" && ["completed", "warning"].includes(loadRunState(runDir).stages[stage]?.status)) return;
  markStage(runDir, stage, st, err ? { error: err } : {});
}

/** the pipeline ended: anything this process left "running" is failed (ok=false) or interrupted */
export function finishPipeline(runDir: string, ok: boolean, error?: string) {
  const s = loadRunState(runDir);
  for (const [, r] of Object.entries(s.stages))
    if (r.status === "running" && r.pid === process.pid) {
      r.status = ok ? "interrupted" : "failed";
      r.error = error ? error.slice(0, 300) : r.error;
    }
  saveRunState(runDir, s);
  releaseRenderLock();
}

// ---------------------------------------------------------------- back-fill from disk

function exists(runDir: string, rel: string) {
  return fs.existsSync(path.join(runDir, rel));
}
function nonEmptyDir(dir: string, ignore: RegExp = /^(README|\.)/): boolean {
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return false;
  return fs.readdirSync(dir).some((f) => !ignore.test(f) && (fs.statSync(path.join(dir, f)).isFile() ? true : nonEmptyDir(path.join(dir, f), ignore)));
}
function mtime(p: string): string | null {
  try {
    return fs.statSync(p).mtime.toISOString();
  } catch {
    return null;
  }
}

/** editions that exist in this run (folders with a page or a video, or a brief for them) */
export function editionsOnDisk(runDir: string): string[] {
  const eds = new Set<string>();
  for (const f of fs.existsSync(runDir) ? fs.readdirSync(runDir) : []) {
    if (/^(en|hi)(-(short|reel))?$/.test(f) && fs.statSync(path.join(runDir, f)).isDirectory()) eds.add(f);
    const m = /^brief(?:\.(hi))?(?:\.(short|reel))?\.json$/.exec(f);
    if (m) eds.add(`${m[1] || "en"}${m[2] ? "-" + m[2] : ""}`);
  }
  return [...eds].sort();
}

/**
 * Infer stage status from the files a run has (for runs made before run-state.json): completed when the stage's
 * output is there; status.json's "running" stage with a dead pid becomes "interrupted". Recorded stages win.
 */
export function statusFromDisk(runDir: string): RunStateFile {
  const s = loadRunState(runDir);
  const legacy = readJson(path.join(runDir, "status.json"));
  const legacyAlive = legacy?.pid && legacy.state === "running" && pidAlive(legacy.pid);
  const found: Record<string, string | null> = {
    discover: exists(runDir, "topics.json") ? "topics.json" : null,
    knowledge_gap: ["knowledge-gap.json", "angles.json"].find((f) => exists(runDir, f)) || null,
    research: ["facts.json", "research.json"].find((f) => exists(runDir, f)) || null,
    fact_check: exists(runDir, "fact-check.json") ? "fact-check.json" : null,
    script: ["script.md", "brief.json"].find((f) => exists(runDir, f)) || null,
    hindi: ["brief.hi.json", "brief.hi.short.json"].find((f) => exists(runDir, f)) || null,
    images: nonEmptyDir(path.join(runDir, "images")) ? "images/" : nonEmptyDir(path.join(runDir, "assets", "images")) ? "assets/images/" : null,
    voice: editionsOnDisk(runDir).map((e) => `${e}/voice/cache.json`).find((f) => exists(runDir, f)) || null,
    qa: ["qa/gate.json", "qa/report.md"].find((f) => exists(runDir, f)) || null,
    package: ["upload", "en/upload.json"].find((f) => exists(runDir, f)) || null,
    review: exists(runDir, "publish/approved.json") ? "publish/approved.json" : null,
    publish: exists(runDir, "publish/receipt.json") ? "publish/receipt.json" : null,
  };
  for (const ed of editionsOnDisk(runDir)) found[renderStage(ed)] = exists(runDir, `${ed}/video.mp4`) ? `${ed}/video.mp4` : null;
  for (const [stage, file] of Object.entries(found)) {
    const r = s.stages[stage] || (s.stages[stage] = blank(stage));
    if (r.source === "run" && r.status !== "pending") continue; // recorded live: keep
    if (r.invalidated_by) continue;
    if (file) {
      r.status = "completed";
      r.completed = mtime(path.join(runDir, file));
      r.source = "disk";
      r.note = `inferred from ${file}`;
    } else if (r.source === "disk") {
      r.status = "pending";
      r.note = undefined;
    }
  }
  // the legacy watcher file knows which stage was running when the process died, and which failed
  if (legacy?.stages) {
    for (const [name, v] of Object.entries<any>(legacy.stages)) {
      const [kind, ed] = name.split(":");
      const stage = kind === "render" || kind === "check" || kind === "audio" ? (ed ? renderStage(ed) : null) : kind === "voice" ? "voice" : ({ research: "research", brief: "script", translate: "hindi", images: "images" } as Record<string, string>)[kind];
      if (!stage) continue;
      const r = s.stages[stage] || (s.stages[stage] = blank(stage));
      if (r.source === "run") continue;
      if (v.state === "running" && !legacyAlive) {
        r.status = "interrupted";
        r.started = v.at || r.started;
        r.completed = null;
        r.source = "disk";
        r.note = `status.json: ${name} was running (${legacy.pid ? "pid " + legacy.pid : "its process"} is gone)${exists(runDir, `${ed}/video.mp4`) ? `; ${ed}/video.mp4 is from an earlier render` : ""}`;
      } else if (v.state === "running" && legacyAlive) {
        r.status = "running";
        r.pid = legacy.pid;
        r.source = "disk";
      } else if (v.state === "failed") {
        r.status = "failed";
        r.error = String(v.error || "").slice(0, 300) || null;
        r.source = "disk";
      }
    }
    if (legacy.command && !s.command) s.command = legacy.command;
    if (legacy.topic && !s.topic) s.topic = legacy.topic;
  }
  for (const o of loadOverrides(runDir)) if (o.stage && s.stages[o.stage]) s.stages[o.stage].manual_override = true;
  return s;
}
