import * as fs from "fs";
import { readJson, receiptPath, sessionsPath, writeJsonAtomic } from "./config.js";

/**
 * publish/receipt.json, append-only: every step of every destination adds an entry; nothing is ever changed or
 * removed. The newest entry of a destination is its state. A destination whose newest entry is `done` is never
 * uploaded again, which makes `publish` safe to rerun and `publish --resume` continue where it stopped.
 */

export type ReceiptStatus = "running" | "done" | "failed" | "warning" | "skipped";
export interface ReceiptEntry {
  destination: string; // drive | youtube:<output> | instagram:<output>
  status: ReceiptStatus;
  step?: string; // the last step finished (uploaded, processed, thumbnail, captions, playlist, live, container, published …)
  steps?: string[]; // all steps finished so far
  platformId?: string | null; // YouTube video id, Instagram container/media id, Drive folder id
  url?: string | null;
  started: string;
  ended?: string | null;
  bytesSent?: number;
  retries?: number;
  error?: string | null;
  retryAfter?: string | null;
  approvedAt?: string;
  extra?: Record<string, unknown>;
}
export interface Receipt {
  run: string;
  entries: ReceiptEntry[];
}

export function loadReceipt(runDir: string): Receipt {
  const r = readJson<Receipt>(receiptPath(runDir));
  return r && Array.isArray(r.entries) ? r : { run: runDir, entries: [] };
}

/** add one entry (never edits an earlier one) */
export function appendReceipt(runDir: string, entry: ReceiptEntry): Receipt {
  const r = loadReceipt(runDir);
  const before = JSON.stringify(r.entries);
  r.entries.push(JSON.parse(JSON.stringify(entry)));
  if (JSON.stringify(r.entries.slice(0, -1)) !== before) throw new Error("receipt.json must only grow");
  writeJsonAtomic(receiptPath(runDir), r);
  return r;
}

export function latest(r: Receipt, destination: string): ReceiptEntry | null {
  for (let i = r.entries.length - 1; i >= 0; i--) if (r.entries[i].destination === destination) return r.entries[i];
  return null;
}
export function isDone(r: Receipt, destination: string): boolean {
  return latest(r, destination)?.status === "done";
}
/** steps already finished for a destination (from its newest entry) */
export function stepsDone(r: Receipt, destination: string): Set<string> {
  return new Set(latest(r, destination)?.steps || []);
}

/** the destination's URL once done (used to fill {{en.youtube.url}} in a Short's description) */
export function urlOf(r: Receipt, destination: string): string | null {
  const l = latest(r, destination);
  return l?.status === "done" ? l.url || null : null;
}

/* resumable-upload sessions (YouTube session URIs): kept out of receipt.json and out of the Drive copy */
export function loadSessions(runDir: string): Record<string, any> {
  return readJson<Record<string, any>>(sessionsPath(runDir)) || {};
}
export function saveSession(runDir: string, destination: string, value: any) {
  const s = loadSessions(runDir);
  if (value === null) delete s[destination];
  else s[destination] = value;
  writeJsonAtomic(sessionsPath(runDir), s);
  try {
    fs.chmodSync(sessionsPath(runDir), 0o600);
  } catch {}
}

/** Markdown summary for publish-status */
export function receiptMarkdown(r: Receipt, destinations: string[]): string {
  const rows = destinations.map((d) => {
    const l = latest(r, d);
    if (!l) return `| ${d} | not started | | |`;
    const when = (l.ended || l.started || "").slice(0, 16).replace("T", " ");
    const what = l.status === "done" ? l.url || l.platformId || "done" : l.error ? l.error.replace(/\s+/g, " ").replace(/\|/g, "\\|").slice(0, 200) : l.step ? `stopped after: ${l.step}` : "";
    return `| ${d} | **${l.status}**${l.step && l.status !== "done" ? ` (${l.step})` : ""} | ${what}${l.retryAfter ? ` — retry after ${l.retryAfter}` : ""} | ${when} |`;
  });
  return ["| Destination | Status | Link or reason | When (UTC) |", "|---|---|---|---|", ...rows].join("\n");
}
