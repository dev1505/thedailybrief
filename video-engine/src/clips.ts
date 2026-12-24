import * as crypto from "crypto";
import * as fs from "fs";
import * as path from "path";
import { FFMPEG, log, rmrf, sh } from "./util.js";

/**
 * Video clips: RUN/images/<slot>.mp4 next to its poster picture images/<slot>.jpg. The page is captured frame by
 * frame, where a <video> element cannot be trusted to show an exact frame, so a clip is cut into numbered JPEGs once
 * (at most 12 s, 30 fps, full HD) and the page draws the right one for every moment (kit.js: K.useClip, K.clipFrame).
 */
export function clipOf(root: string, slot: string, dir: string): { clip?: { dir: string; n: number; fps: number; env?: string[] } } {
  const src = path.join(root, "images", `${slot}.mp4`);
  if (!fs.existsSync(src)) return {};
  const st = fs.statSync(src);
  const key = crypto.createHash("sha1").update(`v1|${st.size}|${Math.round(st.mtimeMs)}`).digest("hex").slice(0, 10);
  const base = path.join(root, "clipframes");
  const out = path.join(base, `${slot}-${key}`);
  if (!fs.existsSync(path.join(out, "done"))) {
    fs.mkdirSync(base, { recursive: true });
    for (const f of fs.readdirSync(base)) if (f.startsWith(`${slot}-`)) rmrf(path.join(base, f));
    fs.mkdirSync(out, { recursive: true });
    sh(FFMPEG, ["-y", "-v", "error", "-threads", "2", "-t", "12", "-i", src, "-an", "-vf", "fps=30,scale='min(1920,iw)':-2:flags=lanczos", "-q:v", "3", path.join(out, "%04d.jpg")]);
    fs.writeFileSync(path.join(out, "done"), "");
  }
  const n = fs.readdirSync(out).filter((f) => f.endsWith(".jpg")).length;
  if (n < 2) throw new Error(`images/${slot}.mp4 has no usable frames`);
  log("IMAGES", `clip ${slot}: ${n} frames`);
  // optional loudness of the clip's own sound, one string of hex digits per frame (images/<slot>.env.json): a theme can draw it
  const ef = path.join(root, "images", `${slot}.env.json`);
  return { clip: { dir: path.relative(dir, out), n, fps: 30, ...(fs.existsSync(ef) ? { env: JSON.parse(fs.readFileSync(ef, "utf8")) as string[] } : {}) } };
}
