import * as fs from "fs";
import * as path from "path";
import { Brief } from "./brief.js";
import { log, py } from "./util.js";

export interface ResolvedImage {
  src: string; // relative to the output root (rewritten per project)
  credit: string; // short on-screen credit
  license: string; // own | cc0 | pdm | by | by-sa | web | article
  safe: boolean; // true = you may publish it (own file or open licence)
  attribution?: string; // full attribution line for the description
}

export interface ImageNeed {
  slot: string;
  file: string;
  status: "missing" | "review" | "check";
  message: string;
  suggestion: string;
}

const EXT = [".jpg", ".jpeg", ".png", ".webp"];

/**
 * Image slots. Priority:
 *   1. your own file: images/<slot>.jpg|png|webp   (always wins)
 *   2. openly licensed picture found automatically (CC0 / public domain / CC BY / CC BY-SA, with attribution)
 *   3. web / article pictures — only with --allow-web-images, flagged for review (licence unknown)
 * Anything still missing is reported as "IMAGE REQUIRED" in needs.json; the video renders fine without it.
 */
export function resolveImages(root: string, brief: Brief, opts: { auto: boolean; refresh: boolean; allowWeb: boolean }) {
  const imgDir = path.join(root, "images");
  const autoDir = path.join(imgDir, "auto");
  fs.mkdirSync(autoDir, { recursive: true });
  const slots = brief.images || {};
  const metaFile = path.join(autoDir, "licenses.json");
  const meta: Record<string, any> = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, "utf-8")) : {};

  const out: Record<string, ResolvedImage> = {};
  const missing: string[] = [];
  for (const slot of Object.keys(slots)) {
    const own = EXT.map((e) => path.join(imgDir, slot + e)).find((f) => fs.existsSync(f));
    if (own) {
      out[slot] = { src: path.relative(root, own), credit: "", license: "own", safe: true };
      continue;
    }
    const auto = path.join(autoDir, `${slot}.jpg`);
    const m = meta[slot];
    if (fs.existsSync(auto) && m && !opts.refresh && (m.safe || opts.allowWeb)) out[slot] = fromMeta(root, auto, m);
    else missing.push(slot);
  }

  if (opts.auto && missing.length) {
    log("IMAGES", `Looking for openly licensed pictures: ${missing.join(", ")}`);
    try {
      const res = py<Record<string, any>>(
        "ingest.py",
        {
          cmd: "images",
          outDir: autoDir,
          allowWeb: opts.allowWeb,
          slots: missing.map((s) => ({ slot: s, queries: slots[s].queries, must: slots[s].must || [], ctx: slots[s].ctx || [], urls: slots[s].urls || [] })),
        },
        6 * 60 * 1000
      );
      for (const [slot, r] of Object.entries(res)) {
        meta[slot] = r;
        out[slot] = fromMeta(root, r.file, r);
      }
      fs.writeFileSync(metaFile, JSON.stringify(meta, null, 1));
    } catch (e) {
      log("IMAGES", `picture search unavailable (${e instanceof Error ? e.message.slice(0, 120) : e})`);
    }
  }

  const needs: ImageNeed[] = [];
  for (const [slot, def] of Object.entries(slots)) {
    const file = `images/${slot}.jpg`;
    if (!out[slot]) needs.push({ slot, file, status: "missing", message: `IMAGE REQUIRED: ${def.label}`, suggestion: def.queries[0] || "" });
    else if (out[slot].license !== "own" && out[slot].safe)
      needs.push({ slot, file, status: "check", message: `IMAGE CHECK: auto-picked open-licence picture "${(meta[slot]?.title || "").slice(0, 60)}"; replace it if it does not fit the story`, suggestion: def.queries[0] || "" } as any);
    if (out[slot] && !out[slot].safe) needs.push({ slot, file, status: "review", message: `IMAGE REVIEW: licence unknown (${out[slot].credit}); replace with your own or an open-licence picture`, suggestion: def.queries[0] || "" });
  }

  const credits = Object.entries(out)
    .filter(([, v]) => v.attribution)
    .map(([k, v]) => `${k}: ${v.attribution}`);
  fs.writeFileSync(
    path.join(imgDir, "README.txt"),
    [
      "Pictures used in the video. Drop your own file here to replace any slot, e.g. story.jpg",
      "(jpg/png/webp, landscape, 1280px+ wide). Your own files always win. Then re-run with --brief.",
      "",
      ...Object.entries(slots).map(([k, v]) => {
        const st = out[k] ? (out[k].license === "own" ? "your file" : `auto, ${out[k].license}`) : "IMAGE REQUIRED";
        return `${k.padEnd(10)} [${st}] ${v.label}\n${"".padEnd(10)} idea: ${v.queries[0] || ""}`;
      }),
      "",
      "Credits (must stay in the video description):",
      ...credits,
      "",
    ].join("\n")
  );
  log("IMAGES", `${Object.keys(out).length}/${Object.keys(slots).length} slots filled, ${needs.length} need attention`);
  return { images: out, needs, credits };
}

function fromMeta(root: string, file: string, m: any): ResolvedImage {
  const lic = String(m.license || "web").toLowerCase();
  const open = ["cc0", "pdm", "by", "by-sa"].includes(lic);
  const host = (() => {
    try {
      return new URL(m.page || m.url).hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  })();
  const licLabel = lic === "cc0" ? "CC0" : lic === "pdm" ? "Public domain" : lic === "by" ? "CC BY" : lic === "by-sa" ? "CC BY-SA" : host;
  const creator = String(m.creator || "").slice(0, 40);
  return {
    src: path.relative(root, file),
    credit: open ? `${creator ? creator + " · " : ""}${licLabel}` : host,
    license: lic,
    safe: !!m.safe && open,
    attribution: open ? m.attribution || `${m.title} by ${m.creator} (${licLabel})` : `${m.url} (licence unknown)`,
  };
}
