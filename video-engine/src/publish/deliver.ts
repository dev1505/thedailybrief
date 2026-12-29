import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { writeTextAtomic } from "./config.js";
import { readTexts } from "./folder.js";

/**
 * One folder per film with everything to publish and nothing else:
 *
 *   ~/Videos/_deliver/<name>/   long.mp4  short-1.mp4 …  image-rights.txt  description.txt  thumbnails/long.jpg short-1.jpg …
 *
 * Built from the working folder (bin/studio deliver RUN NAME). Videos are hard links, so they take no extra space.
 * bin/youtube and bin/drive both take this folder as it is.
 */

export const deliverRoot = () => path.join(process.env.DAILY_BRIEF_RUNS_DIR || path.join(os.homedir(), "Videos"), "_deliver");
/** in the working folder: where its publishing folder is (bin/publish list then shows only that one, and bin/youtube uses it) */
export const DELIVERED = "pages/delivered.txt";
export const deliveredTo = (run: string): string | null => {
  const f = path.join(run, DELIVERED);
  const to = fs.existsSync(f) ? fs.readFileSync(f, "utf-8").trim() : "";
  return to && fs.existsSync(path.join(to, "description.txt")) ? to : null;
};

function place(src: string, dst: string) {
  const a = fs.statSync(src);
  const b = fs.statSync(dst, { throwIfNoEntry: false });
  if (b && b.ino === a.ino && b.dev === a.dev) return;
  const tmp = `${dst}.part`;
  fs.rmSync(tmp, { force: true });
  try {
    if (/\.mp4$/.test(src)) fs.linkSync(src, tmp);
    else fs.copyFileSync(src, tmp);
  } catch {
    fs.copyFileSync(src, tmp); // another disk
  }
  fs.renameSync(tmp, dst);
}

export function deliver(run: string, name?: string, root = deliverRoot()): { dir: string; files: string[]; notes: string[] } {
  const from = path.resolve(run);
  const slug = name || (deliveredTo(from) ? path.basename(deliveredTo(from)!) : path.basename(from).replace(/-\d{4}-\d\d-\d\d$/, ""));
  if (!/^[\w][\w .-]*$/.test(slug)) throw new Error(`"${slug}" is not a good folder name: letters, numbers and - only`);
  const dir = path.join(root, slug);
  const notes: string[] = [];
  const first = (...c: string[]) => c.map((x) => path.join(from, x)).find((x) => fs.existsSync(x)) || null;
  const want: Array<[string, string]> = [];
  const long = first("video/en-long.mp4", "video/long.mp4", "video/en.mp4");
  if (long) want.push([long, "long.mp4"]);
  for (let n = 1; n < 10; n++) {
    // Short 1 is in the film's own folder; the next ones there too, or in RUN-s2, RUN-s3
    const s = n === 1 ? first("video/en-short-1.mp4", "video/en-short.mp4") : first(`video/en-short-${n}.mp4`, `../${path.basename(from)}-s${n}/video/en-short.mp4`);
    if (s) want.push([s, `short-${n}.mp4`]);
  }
  if (!want.length) throw new Error(`no videos in ${path.join(from, "video")}`);
  const texts = first("description.txt");
  if (!texts) throw new Error(`${from} has no description.txt`);
  const missing: string[] = [];
  for (const v of want.map(([, x]) => x.replace(".mp4", ""))) {
    const t = first(`thumbnails/${v}.jpg`, ...(/^short-(\d+)/.test(v) ? [`../${path.basename(from)}-s${v.split("-")[1]}/thumbnails/${v}.jpg`] : []));
    if (t) want.push([t, `thumbnails/${v}.jpg`]);
    else missing.push(`thumbnails/${v}.jpg`);
  }
  if (missing.length) throw new Error(`every video needs its own designed thumbnail. Missing in ${from}: ${missing.join(", ")}`);
  fs.mkdirSync(path.join(dir, "thumbnails"), { recursive: true });
  // the owner may have changed the texts in the publishing folder: never overwrite newer words
  const there = path.join(dir, "description.txt");
  if (fs.existsSync(there) && fs.statSync(there).mtimeMs > fs.statSync(texts).mtimeMs + 1000 && fs.readFileSync(there, "utf-8") !== fs.readFileSync(texts, "utf-8")) {
    fs.copyFileSync(there, texts);
    notes.push("description.txt was changed in the publishing folder: those words were kept, and copied back to the working folder");
  } else {
    fs.copyFileSync(texts, there);
    fs.utimesSync(there, fs.statSync(texts).atime, fs.statSync(texts).mtime);
  }
  for (const [s, d] of want) place(s, path.join(dir, d));
  const rights = first("image-rights.txt");
  if (rights) place(rights, path.join(dir, "image-rights.txt"));
  else {
    const c = readTexts(from).credits;
    if (!c) throw new Error("no image-rights.txt and no CREDITS in description.txt");
    writeTextAtomic(path.join(dir, "image-rights.txt"), `Image, clip and sound rights: ${slug}\n\n${c}\n`);
  }
  // what was already uploaded from the working folder must not go up again
  const rec = first("publish/receipt.json");
  if (rec && !fs.existsSync(path.join(dir, "publish", "receipt.json"))) {
    fs.mkdirSync(path.join(dir, "publish"), { recursive: true });
    fs.copyFileSync(rec, path.join(dir, "publish", "receipt.json"));
  }
  writeTextAtomic(path.join(from, DELIVERED), `${dir}\n`);
  const files = ["description.txt", "image-rights.txt", ...want.map(([, d]) => d)];
  const listed = new Set([...files, "publish", "thumbnails"]);
  const extra = [...fs.readdirSync(dir), ...fs.readdirSync(path.join(dir, "thumbnails")).map((x) => `thumbnails/${x}`)].filter((x) => !listed.has(x));
  if (extra.length) notes.push(`also in there, not from this film's folder now: ${extra.join(", ")}`);
  return { dir, files, notes };
}
