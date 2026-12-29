import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { loadConfig } from "./config.js";
import { PublishJson, destinationsOf, loadPublish } from "./build.js";
import { appendReceipt, latest, loadReceipt } from "./receipt.js";
import { youtubeSetup } from "./youtube.js";
import { instagramSetup } from "./instagram.js";
import { isFinishedFolder } from "./folder.js";
import { deliveredTo } from "./deliver.js";

/** Finished folders: where they are, which platforms are signed in, what is still to upload. */

export const videosRoot = () => path.resolve(process.env.DAILY_BRIEF_RUNS_DIR || path.join(os.homedir(), "Videos"));

export interface Finished { name: string; dir: string; changed: number }

/** finished folders in ~/Videos and ~/Videos/_deliver, plus those opened by path. A working folder makes way for its publishing folder */
export function finishedFolders(root = videosRoot(), also: string[] = []): Finished[] {
  const inside = (d: string) => (fs.existsSync(d) ? fs.readdirSync(d).filter((n) => !/^[._]/.test(n)).map((n) => path.join(d, n)) : []);
  const seen = new Set<string>();
  return [...also, ...inside(path.join(root, "_deliver")), ...inside(root)]
    .filter((d) => fs.statSync(d, { throwIfNoEntry: false })?.isDirectory() && isFinishedFolder(d) && (also.includes(d) || !deliveredTo(d)))
    .filter((d) => !seen.has(path.basename(d)) && seen.add(path.basename(d)))
    // the newest video decides, so opening an old folder does not move it to the top
    .map((d) => ({ name: path.basename(d), dir: d, changed: Math.max(...["", "video"].filter((x) => fs.existsSync(path.join(d, x))).flatMap((x) => fs.readdirSync(path.join(d, x)).filter((f) => f.endsWith(".mp4")).map((f) => fs.statSync(path.join(d, x, f)).mtimeMs)), 0) }))
    .sort((a, b) => b.changed - a.changed);
}

export function connections(now = new Date()) {
  const { config } = loadConfig();
  const yt = youtubeSetup(config);
  const gd = youtubeSetup(config, "drive");
  const ig = instagramSetup(config, now);
  const one = (s: { ok: boolean; problem?: string }) => ({ ok: s.ok, problem: s.problem || null });
  return { youtube: one(yt), drive: one(gd), instagram: one(ig) };
}

/** what a run would send now: chosen, connected and not done yet */
export function sendable(root: string, pj: PublishJson): string[] {
  const c: Record<string, { ok: boolean }> = connections();
  const rec = loadReceipt(root);
  return destinationsOf(pj).filter((d) => c[d.split(":")[0]].ok && latest(rec, d)?.status !== "done");
}

/** a video the owner uploaded in the app: recorded as done, so it is never uploaded again and Shorts can link to it */
export function markByHand(root: string, dest: string, url: string): void {
  const pj = loadPublish(root);
  const [plat, key] = dest.split(":");
  if (!pj?.outputs[key] || !["youtube", "instagram"].includes(plat)) throw new Error(`no such video: ${dest}`);
  const id = plat === "youtube" ? /(?:youtu\.be\/|[?&]v=|\/shorts\/|\/video\/)([\w-]{11})(?![\w-])/.exec(url)?.[1] : /instagram\.com\/(?:[\w.]+\/)?(?:reels?|p)\/([\w-]+)/.exec(url)?.[1];
  if (!id) throw new Error(`that is not a ${plat === "youtube" ? "YouTube video" : "Instagram Reel"} link`);
  const at = new Date().toISOString();
  const clean = plat === "instagram" ? `https://www.instagram.com/reel/${id}/` : pj.outputs[key]!.format === "short" ? `https://youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`;
  appendReceipt(root, { destination: dest, status: "done", step: "by hand", steps: ["by hand"], platformId: id, url: clean, started: at, ended: at, error: null, extra: { byHand: true } });
}
