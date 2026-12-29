import * as crypto from "crypto";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { loadConfig, redact } from "./config.js";
import { Deps, checkAbort, realDeps } from "./http.js";
import { DriveClient } from "./gdrive.js";
import { youtubeSetup } from "./youtube.js";
import { ask } from "./ask.js";

/**
 * bin/drive PATH: any folder on this PC → Google Drive, <parent>/<folder name>/, with its subfolders.
 * Compared by checksum: run it again and only new or changed files are sent; an interrupted file goes on where it stopped.
 * Nothing on Drive is ever deleted.
 */

const HELP = `bin/drive FOLDER [FOLDER …]   copy these folders to your private Google Drive (AiVideos/<folder name>/)
   e.g. bin/drive ~/Videos/king/
   --yes    don't ask first
   --list   only show what would be sent
The first time: bin/publish login drive (docs/publishing-setup.md, steps 1 and 3)`;

/** never sent: hidden files, the tool's own notes, half-written files, anything that looks like a password or key */
const SKIP = /^(\.|publish$|node_modules$|secrets?$)|\.(tmp|part|pem|key)$|token.*\.json$|^client_secret/i;

export interface Plan { dir: string; name: string; files: Array<{ rel: string; bytes: number }>; skipped: string[]; bytes: number }

export function planFolder(p: string): Plan {
  const dir = path.resolve(p.replace(/^~(?=\/|$)/, os.homedir()));
  if (!fs.statSync(dir, { throwIfNoEntry: false })?.isDirectory()) throw new Error(`there is no folder ${dir}`);
  const real = fs.realpathSync(dir);
  const home = fs.realpathSync(os.homedir());
  if (home === real || home.startsWith(real === "/" ? "/" : `${real}/`)) throw new Error(`${dir} is far too much: name one video's folder`);
  if (/^\.[^.]/.test(path.relative(home, real))) throw new Error(`${dir} is a hidden settings folder: not copied`);
  const files: Plan["files"] = [];
  const skipped: string[] = [];
  const walk = (rel: string) => {
    for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }))) {
      const r = path.posix.join(rel, e.name);
      if (SKIP.test(e.name) || !(e.isDirectory() || e.isFile())) skipped.push(e.isSymbolicLink() ? `${r} (a link)` : r);
      else if (e.isDirectory()) walk(r);
      else files.push({ rel: r, bytes: fs.statSync(path.join(dir, r)).size });
    }
  };
  walk("");
  if (!files.length) throw new Error(`${dir} is empty`);
  return { dir, name: path.basename(dir), files, skipped, bytes: files.reduce((n, f) => n + f.bytes, 0) };
}

export async function pushFolder(plan: Plan, client: DriveClient, deps: Deps, parent: string): Promise<{ url: string; sent: number }> {
  const base = `${parent}/${plan.name}`;
  const top = await client.folder(base);
  const dirs = new Map<string, string>([[".", top.id]]);
  // the notes about unfinished uploads stay out of the owner's folder
  const state = path.join(process.env.VIDEO_MAKER_HOME || path.join(os.homedir(), ".video-maker"), "drive", crypto.createHash("sha1").update(plan.dir).digest("hex").slice(0, 16));
  let sent = 0;
  for (const [i, f] of plan.files.entries()) {
    checkAbort(deps);
    const d = path.posix.dirname(f.rel);
    if (!dirs.has(d)) dirs.set(d, (await client.folder(`${base}/${d}`)).id);
    deps.log(`  ${i + 1}/${plan.files.length}  ${f.rel} (${mb(f.bytes)})`);
    const r = await client.put(plan.dir, f.rel, path.posix.basename(f.rel), dirs.get(d)!, state);
    if (r.sent) sent++;
    else deps.log("       already there, unchanged");
  }
  fs.rmSync(state, { recursive: true, force: true });
  return { url: top.url, sent };
}

const mb = (n: number) => (n > 1048576 ? `${Math.round(n / 1048576)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export async function driveMain(argv: string[], over: { deps?: Deps; ask?: (q: string) => Promise<string> } = {}): Promise<number> {
  const flags = argv.filter((a) => a.startsWith("-"));
  const dirs = argv.filter((a) => !a.startsWith("-"));
  const odd = flags.find((f) => !["--yes", "--list", "--help", "-h"].includes(f));
  if (odd) throw new Error(`unknown option ${odd}\n${HELP}`);
  const deps = over.deps || realDeps();
  if (!dirs.length || flags.includes("--help") || flags.includes("-h")) return deps.log(HELP), dirs.length || flags.length ? 0 : 2;
  const { config, error } = loadConfig();
  if (error) throw new Error(error);
  const parent = (config.drive?.folder || "AiVideos").replace(/^\/+|\/+$/g, "");
  const plans = dirs.map(planFolder);
  const twice = plans.find((p, i) => plans.some((q, j) => j < i && q.name === p.name));
  if (twice) throw new Error(`two folders are called ${twice.name}: they would mix on Drive`);
  for (const p of plans) {
    deps.log(`${p.dir} → Google Drive: ${parent}/${p.name}/   (${p.files.length} files, ${mb(p.bytes)})`);
    for (const f of p.files.slice(0, 30)) deps.log(`   ${f.rel}  ${mb(f.bytes)}`);
    if (p.files.length > 30) deps.log(`   … and ${p.files.length - 30} more`);
    if (p.skipped.length) deps.log(`   left out: ${p.skipped.slice(0, 8).join(", ")}${p.skipped.length > 8 ? " …" : ""}`);
  }
  if (flags.includes("--list")) return 0;
  const s = youtubeSetup(config, "drive");
  if (!s.ok) throw new Error(`Google Drive is not signed in yet: ${s.problem}\nOne time only: docs/publishing-setup.md, steps 1 and 3, then bin/publish login drive`);
  const client = new DriveClient(config, deps);
  const free = await client.free();
  const need = plans.reduce((n, p) => n + p.bytes, 0);
  if (free !== null && free < need) deps.log(`note: ${mb(need)} in these folders, only ${mb(free)} free on Drive. It works only if most of it is there already.`);
  if (!flags.includes("--yes") && !/^y(es)?$/i.test((await (over.ask || ask)("\nCopy to your private Google Drive? (y/n) ")).trim())) return deps.log("nothing uploaded"), 1;
  const stop = () => {
    if (deps.abort.requested) process.exit(130);
    deps.abort.requested = true;
    deps.log("\nstopping at a safe point; run the same command to go on (Ctrl-C again to quit now)");
  };
  process.on("SIGINT", stop);
  try {
    for (const p of plans) {
      const r = await pushFolder(p, client, deps, parent);
      deps.log(`done: ${r.url}\n   ${r.sent} sent, ${p.files.length - r.sent} already there, checksums match`);
    }
  } finally {
    process.removeListener("SIGINT", stop);
  }
  return 0;
}

if (require.main === module)
  driveMain(process.argv.slice(2)).then(
    (c) => process.exit(c),
    (e) => {
      console.error(redact(e instanceof Error ? e.message : e));
      process.exit(1);
    },
  );
