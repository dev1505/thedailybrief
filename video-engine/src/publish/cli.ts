import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { spawn, spawnSync } from "child_process";
import { loadConfig, publishJsonPath, redact, sha256File, updateConfig } from "./config.js";
import { Deps, realDeps } from "./http.js";
import { buildPublish, loadPublish } from "./build.js";
import { ApproveError, approvalSummary, approve } from "./approve.js";
import { preflight, preflightMarkdown } from "./preflight.js";
import { filterOnly, publishRun, publishStatus } from "./run.js";
import { DESK_PORT, connections, finishedFolders, markByHand, sendable, serveDesk, videosRoot } from "./desk.js";
import { postComments } from "./comment.js";
import { ask } from "./ask.js";
import { isFinishedFolder } from "./folder.js";
import { deliver } from "./deliver.js";
import { DriveClient } from "./gdrive.js";
import { YouTubeClient, authorizeYouTube, youtubeSetup } from "./youtube.js";
import { InstagramClient, instagramSetup, saveInstagramToken } from "./instagram.js";
import { research, stats } from "./insights.js";

const HELP = `bin/publish                        open the publishing page: review, choose platforms, "Approve and upload"
bin/publish NAME|PATH              the same, with that folder open (everywhere below NAME may be a path too)
bin/publish list                   the finished folders and what is uploaded
bin/publish check NAME             every check, nothing uploaded
bin/publish run NAME [--only drive,youtube,instagram,youtube:en-short-1]
                                   without the page: shows what goes out, then you type the name to approve
bin/publish drive [NAME …]         copy these folders (none named: all finished ones) to Google Drive only, after one "yes"
bin/publish status NAME            links, or what failed and why
bin/publish comments NAME          post the comments of videos that were scheduled and are public now
bin/publish byhand NAME youtube:en-long LINK   you uploaded this one yourself: never upload it again
bin/publish deliver RUN [NAME]     make the publishing folder of a film: ~/Videos/_deliver/NAME
bin/publish login youtube|drive|instagram      one time (docs/publishing-setup.md)
bin/publish test                   a tiny private upload to prove the sign-ins work, removed again
bin/publish research "topic" [--region IN] [--days 90]   what beats its own channel in a niche → ~/Videos/_learning
bin/publish stats [--days 90]      your own videos: where viewers leave → ~/Videos/_learning/my-videos.md`;

/** a name from the list (~/Videos and ~/Videos/_deliver), or the path of any finished folder */
function folder(name?: string): string {
  const all = finishedFolders();
  if (!name) throw new Error(`which folder? ${all.map((f) => f.name).join(", ") || `none finished in ${videosRoot()}`}`);
  const hit = !/[\\/]/.test(name) && all.find((f) => f.name === name);
  if (hit) return hit.dir;
  const dir = path.resolve(name.replace(/^~(?=\/|$)/, os.homedir()));
  if (fs.statSync(dir, { throwIfNoEntry: false })?.isDirectory()) {
    if (isFinishedFolder(dir)) return dir;
    throw new Error(`${dir} is not ready to publish: it needs description.txt and long.mp4 or short-1.mp4`);
  }
  throw new Error(`there is no finished folder "${name}". Give a path, or one of: ${all.map((f) => f.name).join(", ")}`);
}

function openBrowser(url: string) {
  if (process.env.PUBLISH_NO_OPEN) return;
  const cmd = os.release().toLowerCase().includes("microsoft") ? "explorer.exe" : process.platform === "darwin" ? "open" : "xdg-open";
  spawn(cmd, [url], { stdio: "ignore", detached: true }).on("error", () => {}).unref();
}

/** a 5-second film, uploaded, switched to unlisted, read back and deleted: proves the login and finds the audit lock */
export async function selfTest(deps: Deps): Promise<{ ok: boolean; lines: string[] }> {
  const { config } = loadConfig();
  const out: string[] = [];
  let ok = true;
  const say = (good: boolean | null, what: string) => (good === false && (ok = false), out.push(`${good === null ? "SKIP" : good ? "PASS" : "FAIL"}  ${what}`));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "publish-test-"));
  try {
    if (!youtubeSetup(config, "drive").ok) say(null, "Google Drive: not signed in");
    else
      try {
        fs.writeFileSync(path.join(dir, "test.txt"), `publish test ${deps.now().toISOString()}\n`);
        const d = new DriveClient(config, deps);
        const f = await d.folder((config.drive?.folder || "AiVideos").replace(/^\/+|\/+$/g, ""));
        const p = await d.put(dir, "test.txt", "publish-test.txt", f.id);
        await d.remove(p.id);
        say(true, "Google Drive: a small file went up, matched and was removed");
      } catch (e) {
        say(false, `Google Drive: ${redact((e as any)?.message || e)}`);
      }
    if (!youtubeSetup(config).ok) say(null, "YouTube: not signed in");
    else {
      const c = new YouTubeClient(config, deps);
      const API = "https://www.googleapis.com/youtube/v3";
      let id: string | null = null;
      try {
        const me = await c.me();
        const f = path.join(dir, "test.mp4");
        const r = spawnSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=c=navy:s=640x360:r=30:d=5", "-f", "lavfi", "-i", "sine=f=330:d=5", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", f]);
        if (r.status !== 0) throw new Error(`ffmpeg: ${r.stderr}`);
        const body = fs.readFileSync(f);
        const s = await c.call("POST", "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", { json: { snippet: { title: "Upload test (deleted right away)", categoryId: "22" }, status: { privacyStatus: "private", selfDeclaredMadeForKids: false } }, headers: { "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": String(body.length) }, what: "test upload" });
        const v: any = await (await c.call("PUT", s.headers.get("location")!, { body, headers: { "Content-Type": "video/mp4", "Content-Length": String(body.length) }, what: "test upload" })).json();
        id = v.id;
        say(true, `YouTube: uploaded to "${me.title}"`);
        const status = async () => ((await (await c.call("GET", `${API}/videos?part=status&id=${id}`, { what: "test status" })).json()) as any).items?.[0]?.status;
        for (let i = 0; i < 20 && (await status())?.uploadStatus !== "processed"; i++) await deps.sleep(10_000);
        await c.call("PUT", `${API}/videos?part=status`, { json: { id, status: { privacyStatus: "unlisted", selfDeclaredMadeForKids: false } }, what: "test visibility" });
        await deps.sleep(20_000);
        const got = (await status())?.privacyStatus;
        updateConfig({ youtube: { publicAllowed: got === "unlisted" } });
        say(got === "unlisted", got === "unlisted" ? "YouTube: this project may publish (the test left private)" : "YouTube: Google keeps this project's uploads private. Ask for the free audit (docs/publishing-setup.md, step 5) and upload by hand until it is granted");
      } catch (e) {
        say(false, `YouTube: ${redact((e as any)?.message || e)}`);
      } finally {
        if (id)
          try {
            await c.call("DELETE", `${API}/videos?id=${id}`, { what: "delete test video", okStatus: [204] });
          } catch (e) {
            say(false, `YouTube: the test video https://youtu.be/${id} is still there, delete it in Studio (${redact((e as any)?.message || e).slice(0, 120)})`);
          }
      }
    }
    if (!instagramSetup(config, deps.now()).ok) say(null, "Instagram: not signed in");
    else
      try {
        const c = new InstagramClient(config, deps);
        const a = (await c.accounts()).find((x) => x.id === c.userId);
        const l = await c.publishingLimit();
        say(!!a, a ? `Instagram: signed in as @${a.username}; ${l ? `${l.used} of ${l.total} posts used today` : "limit not reported"} (no test post: Instagram's API cannot delete one)` : "Instagram: the token belongs to another account");
      } catch (e) {
        say(false, `Instagram: ${redact((e as any)?.message || e)}`);
      }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  return { ok, lines: out };
}

async function main(argv: string[]): Promise<number> {
  const o: Record<string, string> = {};
  const pos: string[] = [];
  for (let i = 0; i < argv.length; i++) argv[i].startsWith("--") ? (o[argv[i].slice(2)] = argv[++i] ?? "") : pos.push(argv[i]);
  const deps = realDeps();
  const [cmd, a, b, c] = pos;
  const { config, error } = loadConfig();
  if (error) throw new Error(error);
  switch (cmd) {
    case "help":
      console.log(HELP);
      return 0;
    case "list":
      for (const f of finishedFolders()) {
        const dir = f.dir;
        buildPublish(dir);
        const pj = loadPublish(dir)!;
        const left = sendable(dir, pj);
        console.log(`${f.name}\n   ${Object.keys(pj.outputs).join(", ")}${left.length ? ` · still to upload: ${left.join(", ")}` : ""}`);
      }
      return 0;
    case "check": {
      const dir = folder(a);
      const r = buildPublish(dir);
      const p = await preflight(dir, { deps });
      console.log(preflightMarkdown(p.checks.filter((x) => x.check !== "Approval")));
      for (const i of r.publish.review.items) console.log(`${i.level}  ${i.source}: ${i.text}`);
      return p.checks.some((x) => x.status === "FAIL" && x.check !== "Approval") ? 1 : 0;
    }
    case "run": {
      const dir = folder(a);
      buildPublish(dir);
      const only = filterOnly(sendable(dir, loadPublish(dir)!), o.only?.split(",").map((s) => s.trim()).filter(Boolean));
      if (!only.length) throw new Error(`nothing to upload: everything chosen is done or not signed in (bin/publish status ${a})`);
      console.log(`${approvalSummary(dir)}\nThis run uploads: ${only.join(", ")}`);
      const typed = await ask(`\nType ${path.basename(dir)} to approve and upload: `);
      approve(dir, { typedSlug: typed });
      const r = await publishRun(dir, { only, deps });
      console.log(r.summary);
      return r.ok ? 0 : 1;
    }
    case "drive": {
      const dirs = pos.length > 1 ? pos.slice(1).map(folder) : finishedFolders().map((f) => f.dir);
      const todo: Array<{ dir: string; sha: string | null }> = [];
      for (const dir of dirs) {
        buildPublish(dir);
        const pj = loadPublish(dir)!;
        const files = pj.drive.files || [];
        const mb = files.reduce((n, x) => n + fs.statSync(path.join(dir, x.local)).size, 0) / 1048576;
        const go = sendable(dir, pj).includes("drive");
        console.log(`${path.basename(dir)}: ${go ? `${files.length} files, ${mb.toFixed(0)} MB → ${pj.drive.remote}` : "left out (already on Drive, switched off, or Drive is not signed in)"}`);
        if (go) todo.push({ dir, sha: sha256File(publishJsonPath(dir)) });
      }
      if (!todo.length) return 0;
      if ((await ask("\nType yes to copy these to your private Google Drive: ")).trim().toLowerCase() !== "yes") {
        console.log("nothing uploaded");
        return 1;
      }
      const failed: string[] = [];
      for (const { dir, sha } of todo) {
        const name = path.basename(dir);
        console.log(`\n== ${name}`);
        try {
          if (sha256File(publishJsonPath(dir)) !== sha) throw new Error("something changed since the list was shown: run it again");
          approve(dir, { typedSlug: name });
          const r = await publishRun(dir, { only: ["drive"], deps });
          if (!r.ok) (failed.push(name), console.log(r.summary));
        } catch (e) {
          failed.push(name);
          console.log(e instanceof ApproveError ? e.reasons.join("\n") : redact(e instanceof Error ? e.message : e));
        }
        if (deps.abort.requested) break;
      }
      console.log(failed.length ? `\nnot finished: ${failed.join(", ")}. Run the same command again: it continues where it stopped.` : "\nall on Drive, checksums match");
      return failed.length ? 1 : 0;
    }
    case "deliver": {
      if (!a) throw new Error("bin/publish deliver RUN [NAME]");
      const r = deliver(a.includes("/") || fs.existsSync(a) ? a : path.join(videosRoot(), a), b);
      console.log([r.dir, ...r.files.map((f) => `   ${f}`), ...r.notes.map((n) => `note: ${n}`)].join("\n"));
      return 0;
    }
    case "status":
      console.log(publishStatus(folder(a)));
      return 0;
    case "comments": {
      const dir = folder(a);
      const r = await postComments(dir, loadPublish(dir) || buildPublish(dir).publish, new YouTubeClient(config, deps), deps);
      console.log(Object.entries(r).map(([k, v]) => `${k}: ${v}`).join("\n") || "no comment left to post");
      return Object.values(r).includes("failed") ? 1 : 0;
    }
    case "byhand": {
      const dir = folder(a);
      buildPublish(dir);
      markByHand(dir, b || "", c || "");
      console.log(`noted: ${b} is done`);
      return 0;
    }
    case "login":
      if (a === "youtube" || a === "drive") {
        console.log(await authorizeYouTube(config, deps, a, () => ask("")));
        return 0;
      }
      if (a === "instagram") {
        console.log(await saveInstagramToken(config, deps, await ask("Paste the token from Graph API Explorer, then Enter: ")));
        return 0;
      }
      throw new Error("bin/publish login youtube|drive|instagram");
    case "test": {
      const r = await selfTest(deps);
      console.log(r.lines.join("\n"));
      return r.ok ? 0 : 1;
    }
    case "research": {
      if (!a) throw new Error('bin/publish research "topic"');
      const r = await research(a, config, deps, { region: o.region, days: Number(o.days) || undefined, lang: o.lang });
      console.log(`${r.summary}\n\nreport: ${r.file}`);
      return 0;
    }
    case "stats": {
      const r = await stats(config, deps, { days: Number(o.days) || undefined });
      console.log(`${r.summary}${r.file ? `\nreport: ${r.file}` : ""}`);
      return 0;
    }
  }
  const dir = cmd ? folder(cmd) : null;
  const name = dir ? path.basename(dir) : "";
  const srv = await serveDesk({ also: dir ? [dir] : [], port: Number(o.port) || DESK_PORT, log: (l) => console.log(l) }).catch((e) => {
    throw e?.code === "EADDRINUSE" ? new Error(`the page is already open in another terminal: http://127.0.0.1:${Number(o.port) || DESK_PORT}/`) : e;
  });
  const url = srv.url + (name ? `#${encodeURIComponent(name)}` : "");
  for (const [k, v] of Object.entries(connections())) if (!v.ok) console.log(`${k}: ${v.problem}`);
  console.log(`\nPublishing page: ${url}\nLeave this terminal open while it uploads. Ctrl-C closes it.`);
  openBrowser(url);
  await new Promise<void>((resolve) => process.on("SIGINT", () => !srv.busy() && srv.close().then(resolve)));
  return 0;
}

if (require.main === module)
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (e) => {
      console.error(e instanceof ApproveError ? `not approved:\n${e.reasons.map((r) => `- ${r}`).join("\n")}` : redact(e instanceof Error ? e.message : e));
      process.exit(1);
    },
  );
