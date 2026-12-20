import * as fs from "fs";
import * as path from "path";
import { ENGINE_ROOT, expandHome } from "../util.js";
import { BankItem, BankTheme, PhonicsLetter } from "./types.js";

/**
 * Curriculum bank, illustration library and channel settings of The Daily Brief Kids.
 * They ship in the repo (video-engine/kids/); a copy at $KIDS_HOME/_bank or $KIDS_HOME/_library wins.
 */

export const KIDS_REPO = path.join(ENGINE_ROOT, "kids");

export function kidsHome(): string {
  return path.resolve(expandHome(process.env.KIDS_HOME || "~/Videos/kids"));
}

function pick(own: string, repo: string): string {
  const p = path.join(kidsHome(), own);
  return fs.existsSync(p) ? p : path.join(KIDS_REPO, repo);
}
export const bankDir = () => pick("_bank", "bank");
export const libraryDir = () => pick("_library", "library");

export interface Channel {
  channel: string; // "<Mascot> & Friends"
  mascot: string;
  side: { name: string; kind: string };
  decided: boolean; // false while the owner has not picked the names (plan §4)
  accent: Record<string, string>;
}

export function loadChannel(): Channel {
  const f = path.join(KIDS_REPO, "channel.json");
  return JSON.parse(fs.readFileSync(f, "utf-8"));
}

export function loadBank(): Record<string, BankTheme> {
  const dir = bankDir();
  const out: Record<string, BankTheme> = {};
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json") && x !== "phonics.json" && !x.startsWith("_"))) {
    const t = JSON.parse(fs.readFileSync(path.join(dir, f), "utf-8")) as BankTheme;
    if (t && t.theme && Array.isArray(t.items)) out[t.theme] = t;
  }
  return out;
}

export function loadPhonics(): Record<string, PhonicsLetter> {
  const f = path.join(bankDir(), "phonics.json");
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf-8")) : {};
}

/** Every bank item by key (first theme wins), for ABC words that live in other themes. */
export function itemIndex(bank = loadBank()): Record<string, BankItem & { theme: string }> {
  const out: Record<string, BankItem & { theme: string }> = {};
  for (const t of Object.values(bank)) for (const it of t.items) if (!out[it.key]) out[it.key] = { ...it, theme: t.theme };
  return out;
}

export function svgPath(asset: string): string {
  return path.join(libraryDir(), asset);
}

/** The library picture as inline markup (one line), or null when it is not drawn yet. */
export function readSvg(asset: string): string | null {
  const f = svgPath(asset);
  if (!fs.existsSync(f)) return null;
  return fs
    .readFileSync(f, "utf-8")
    .replace(/<\?xml[^>]*>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export interface LibraryReport {
  total: number;
  missing: Array<{ asset: string; usedBy: string[] }>;
  unapproved: string[];
  unused: string[];
}

/** `kids library check`: objects with no picture, pictures the owner has not approved, pictures nothing uses. */
export function libraryCheck(): LibraryReport {
  const used = new Map<string, Set<string>>();
  const use = (asset: string, by: string) => (used.get(asset) || used.set(asset, new Set()).get(asset)!).add(by);
  for (const t of Object.values(loadBank())) for (const it of t.items) use(it.asset, `${t.theme}/${it.key}`);
  for (const [L, p] of Object.entries(loadPhonics())) for (const w of p.words || []) use(w.asset, `phonics/${L}`);
  const lib = libraryDir();
  const onDisk = new Set<string>();
  const approved = new Set<string>();
  if (fs.existsSync(lib))
    for (const g of fs.readdirSync(lib)) {
      const gd = path.join(lib, g);
      if (!fs.statSync(gd).isDirectory()) continue;
      for (const f of fs.readdirSync(gd)) if (f.endsWith(".svg")) onDisk.add(`${g}/${f}`);
      const cf = path.join(gd, "credits.json");
      if (fs.existsSync(cf)) {
        const c = JSON.parse(fs.readFileSync(cf, "utf-8"));
        for (const [f, v] of Object.entries<any>(c)) if (v && v.approved) approved.add(`${g}/${f}`);
      }
    }
  const missing = [...used.entries()].filter(([a]) => !onDisk.has(a)).map(([asset, by]) => ({ asset, usedBy: [...by] }));
  return {
    total: onDisk.size,
    missing,
    unapproved: [...onDisk].filter((a) => !approved.has(a)).sort(),
    unused: [...onDisk].filter((a) => !used.has(a)).sort(),
  };
}

/** Library credit lines for the upload description (own work unless credits.json says otherwise). */
export function libraryCredits(assets: string[]): Array<{ asset: string; author: string; licence: string; source?: string }> {
  const out: Array<{ asset: string; author: string; licence: string; source?: string }> = [];
  const cache: Record<string, any> = {};
  for (const a of [...new Set(assets)]) {
    const [g, f] = a.split("/");
    const cf = path.join(libraryDir(), g, "credits.json");
    if (!(g in cache)) cache[g] = fs.existsSync(cf) ? JSON.parse(fs.readFileSync(cf, "utf-8")) : {};
    const c = cache[g][f] || {};
    out.push({ asset: a, author: c.author || "The Daily Brief Kids (original)", licence: c.licence || "own work", source: c.source });
  }
  return out;
}
