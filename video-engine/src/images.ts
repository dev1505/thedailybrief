import * as fs from "fs";
import * as path from "path";
import { Brief, ImageSlot } from "./brief.js";
import { ENGINE_ROOT, log, py } from "./util.js";

export interface ResolvedImage {
  src: string; // relative to the output root (rewritten per project)
  credit: string; // short on-screen credit
  license: string; // own | cc0 | pdm | by | by-sa | web | article
  safe: boolean; // true = you may publish it (own file or open licence)
  attribution?: string; // full attribution line for the description
  w?: number; // pixel size, so templates can lay out tall and wide pictures differently
  h?: number;
  /** owner-supplied | promo-official | open-licence | web (news plan §8, owner decisions 2026-12-19/20) */
  tier?: string;
  /** an owner picture under owner_min_long_px: may only be shown small (≤ owner_small_max_px) */
  smallOnly?: boolean;
}

/** Width/height from a JPEG, PNG or WebP header (no decoding). */
export function imageSize(file: string): { w: number; h: number } | undefined {
  try {
    const b = fs.readFileSync(file);
    if (b[0] === 0x89 && b.toString("ascii", 1, 4) === "PNG") return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
      const kind = b.toString("ascii", 12, 16);
      if (kind === "VP8X") return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
      if (kind === "VP8L") {
        const n = b.readUInt32LE(21);
        return { w: 1 + (n & 0x3fff), h: 1 + ((n >> 14) & 0x3fff) };
      }
      return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    }
    if (b[0] === 0xff && b[1] === 0xd8) {
      let i = 2;
      while (i < b.length) {
        if (b[i] !== 0xff) return undefined;
        const m = b[i + 1];
        const len = b.readUInt16BE(i + 2);
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
        i += 2 + len;
      }
    }
  } catch {
    /* unreadable */
  }
  return undefined;
}

export interface ImageNeed {
  slot: string;
  file: string;
  status: "missing" | "review" | "check";
  message: string;
  suggestion: string;
}

/** news plan §8.1: a query that names no person/film/venue gets the slot's entity in front ("crowd" → "Shubman Gill crowd") */
export function entityQueries(slot: ImageSlot, nouns?: string[]): string[] {
  const g = gatesImages();
  const generic = new Set<string>(nouns || g.generic_nouns || []);
  const who = slot.person || slot.must?.[0] || "";
  return (slot.queries || []).map((q) => {
    const words = q.split(/\s+/).filter(Boolean);
    const proper = words.some((w) => /^[A-Z][a-z]/.test(w) && !generic.has(w.toLowerCase()));
    const named = who && who.toLowerCase().split(/\s+/).some((w) => w.length >= 3 && q.toLowerCase().includes(w));
    return who && !proper && !named ? `${who} ${q}` : q;
  });
}

const EXT = [".jpg", ".jpeg", ".png", ".webp"];

/**
 * Image slots. Priority:
 *   1. your own file: images/<slot>.jpg|png|webp   (always wins)
 *   2. openly licensed picture found automatically (CC0 / public domain / CC BY / CC BY-SA, with attribution)
 *   3. web / article pictures — only with --allow-web-images, flagged for review (licence unknown)
 * Anything still missing is reported as "IMAGE REQUIRED" in needs.json; the video renders fine without it.
 */
/** what a slot asks for; when the script's picture line changes, the saved pick is redone */
const wish = (s: ImageSlot) => JSON.stringify([s.files || [], s.queries || [], s.must || []]);
const plain = (s: string) => decodeURIComponent(s || "").replace(/^File:/i, "").replace(/\.\w+$/, "").replace(/_/g, " ").trim().toLowerCase();
function staleWish(s: ImageSlot, m: any): boolean {
  // an exact file was asked for but a search result was saved (e.g. the download was throttled): try the file again
  if (s.files?.length && !s.files.some((f) => plain(f) === plain(m.title))) return true;
  return !!m.want && m.want !== wish(s);
}

/** "House (state: dark)" or "Line (state: flat)": a scene the theme draws itself. There is no picture to look for */
export const drawnSlot = (s: { label?: string }) => /^(?:scene \d+: *)?(?:line|house)\b[^.]*\((?:state|then|big):/i.test(String(s.label || ""));

export function resolveImages(root: string, brief: Brief, opts: { auto: boolean; refresh: boolean; allowWeb: boolean; ownerDir?: string | null }) {
  const imgDir = path.join(root, "images");
  const autoDir = path.join(imgDir, "auto");
  fs.mkdirSync(autoDir, { recursive: true });
  const slots = brief.images || {};
  const metaFile = path.join(autoDir, "licenses.json");
  const meta: Record<string, any> = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, "utf-8")) : {};

  const out: Record<string, ResolvedImage> = {};
  const missing: string[] = [];
  const small: string[] = [];
  for (const slot of Object.keys(slots)) {
    const own = EXT.map((e) => path.join(imgDir, slot + e)).find((f) => fs.existsSync(f));
    if (own) {
      out[slot] = { src: path.relative(root, own), credit: "", license: "own", safe: true, tier: "owner-supplied", ...imageSize(own) };
      continue;
    }
    // the owner's picture folder (news plan owner decision 2026-12-20): a picture line `| owner: <file>` always wins
    const ow = ownerPicture(root, slot, slots[slot], opts.ownerDir);
    if (ow) {
      // under owner_min_long_px: the templates have no small-only place yet, so it is skipped (never blown up)
      if (ow.smallOnly) small.push(slot);
      else out[slot] = ow;
      continue;
    }
    if (drawnSlot(slots[slot])) continue;
    const auto = path.join(autoDir, `${slot}.jpg`);
    const m = meta[slot];
    if (fs.existsSync(auto) && m && !opts.refresh && (m.safe || opts.allowWeb) && !staleWish(slots[slot], m)) out[slot] = fromMeta(root, auto, m);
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
          slots: missing.map((s) => ({
            slot: s,
            queries: entityQueries(slots[s]),
            must: slots[s].must || [],
            ctx: slots[s].ctx || [],
            urls: slots[s].urls || [],
            files: slots[s].files || [],
            depicts: ([] as string[]).concat(slots[s].depicts || []),
            trust: slots[s].trust || [],
            categories: slots[s].categories || [],
            prefer: slots[s].prefer || "",
          })),
        },
        12 * 60 * 1000
      );
      for (const [slot, r] of Object.entries(res)) {
        meta[slot] = { ...r, want: wish(slots[slot]) };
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
    if (!out[slot] && !small.includes(slot)) needs.push({ slot, file, status: "missing", message: `IMAGE REQUIRED: ${def.label}`, suggestion: def.queries[0] || "" });
    if (small.includes(slot))
      needs.push({ slot, file, status: "check", message: `IMAGE CHECK: owner picture ${def.owner} is under ${gatesImages().owner_min_long_px || 800} px on the long side: skipped (only small use allowed)`, suggestion: "" } as any);
    else if (!out[slot]) {}
    else if (!["own", "promo"].includes(out[slot].license) && out[slot].safe)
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
      "(jpg/png/webp, 1280px+ on the long side; wide or tall both fit). Your own files always win. Then re-run with --brief.",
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
  const nMiss = needs.filter((n) => n.status === "missing").length, nAuto = needs.filter((n) => n.status === "check").length, nRev = needs.length - nMiss - nAuto;
  log("IMAGES", `${Object.keys(out).length}/${Object.keys(slots).length} pictures ready${nAuto ? `, ${nAuto} auto-picked (look them over: images/README.txt)` : ""}${nRev ? `, ${nRev} with an unknown licence` : ""}${nMiss ? `, ${nMiss} MISSING` : ""}`);
  return { images: out, needs, credits };
}

/** gates.images (owner_min_long_px etc.) without a hard dependency on the config loader here */
function gatesImages(): any {
  try {
    return JSON.parse(fs.readFileSync(path.join(ENGINE_ROOT, "config", "design-gates.json"), "utf-8")).images || {};
  } catch {
    return {};
  }
}

/**
 * An owner picture named by the slot (`owner: <file>`), copied into images/owner/<slot>.<ext> so the run folder keeps
 * what it shows. Tier owner-supplied, or promo-official when the line names a rights holder (`credit: BCCI`) or a
 * poster/promo role. Under owner_min_long_px on the long side: smallOnly (the templates skip it as a main picture).
 */
export function ownerPicture(root: string, slot: string, def: ImageSlot, dir?: string | null): ResolvedImage | null {
  if (!def?.owner || !dir) return null;
  const src = path.join(dir, def.owner);
  if (!fs.existsSync(src)) {
    log("WARN", `picture ${slot}: owner picture ${def.owner} not found in ${dir}`);
    return null;
  }
  const ext = path.extname(src).toLowerCase() || ".jpg";
  const destDir = path.join(root, "images", "owner");
  fs.mkdirSync(destDir, { recursive: true });
  const dest = path.join(destDir, `${slot}${ext}`);
  if (!fs.existsSync(dest) || fs.statSync(dest).size !== fs.statSync(src).size) fs.copyFileSync(src, dest);
  const size = imageSize(dest) || { w: 0, h: 0 };
  const g = gatesImages();
  const promo = !!def.credit || def.role === "poster" || def.role === "promo";
  const holder = def.credit || "rights holder";
  return {
    src: path.relative(root, dest),
    credit: "",
    license: promo ? "promo" : "own",
    safe: true,
    tier: promo ? "promo-official" : "owner-supplied",
    attribution: promo ? promoCreditText(g.promo_credit, holder, def.role) : undefined,
    smallOnly: Math.max(size.w, size.h) < (g.owner_min_long_px || 800),
    ...size,
  };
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
    tier: open ? "open-licence" : "web",
    ...(imageSize(file) || {}),
  };
}

/** "Poster/stills © X" for posters, "Graphics © X" for official team/brand graphics (role promo) */
export function promoCreditText(tpl: string | undefined, holder: string, role?: string): string {
  return String(tpl || "{kind} © {studio}, shown for news commentary.").replace("{kind}", role === "poster" ? "Poster/stills" : "Graphics").replace("{studio}", holder || "rights holder");
}
