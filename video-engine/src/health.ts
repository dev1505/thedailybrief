import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { spawnSync } from "child_process";
import { log, rmrf } from "./util.js";

/**
 * PC-health guard. This machine freezes and restarts under heavy load, so the pipeline:
 *  - runs at low CPU and disk priority (nice 10, ionice idle),
 *  - clears what a crashed run left behind (headless Chromes, temp profiles, job folders),
 *  - waits before heavy stages while memory or load is high,
 *  - uses fewer render workers when memory is short.
 * BRIEF_HEALTH=off disables the waiting (not the cleanup).
 */

export interface Health {
  load1: number;
  cpus: number;
  memAvailGB: number;
  memTotalGB: number;
  swapUsedGB: number;
}

export function health(): Health {
  const mem: Record<string, number> = {};
  try {
    for (const ln of fs.readFileSync("/proc/meminfo", "utf-8").split("\n")) {
      const m = ln.match(/^(\w+):\s+(\d+)/);
      if (m) mem[m[1]] = +m[2] / 1048576;
    }
  } catch {
    /* not Linux */
  }
  return {
    load1: os.loadavg()[0],
    cpus: os.cpus().length,
    memAvailGB: +(mem.MemAvailable ?? os.freemem() / 2 ** 30).toFixed(1),
    memTotalGB: +(mem.MemTotal ?? os.totalmem() / 2 ** 30).toFixed(1),
    swapUsedGB: +((mem.SwapTotal ?? 0) - (mem.SwapFree ?? 0)).toFixed(1),
  };
}

/** Lower this process' priority (children inherit it). */
export function beGentle(): void {
  try {
    os.setPriority(process.pid, Math.max(os.getPriority(process.pid), 10));
  } catch {
    /* ignore */
  }
  spawnSync("ionice", ["-c", "3", "-p", String(process.pid)], { stdio: "ignore" });
}

/** Kill headless Chromes and remove temp folders left by an earlier crashed run (never the user's own browser). */
export function cleanLeftovers(): void {
  const tmp = os.tmpdir();
  const ps = spawnSync("ps", ["-eo", "pid,etimes,args"], { encoding: "utf-8" });
  let killed = 0;
  for (const ln of (ps.stdout || "").split("\n")) {
    const m = ln.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/);
    if (!m) continue;
    const [, pid, age, args] = m;
    // only our renderer's main Chrome process (headless, brief-chrome-* profile, not a --type= child) whose node
    // parent is gone; killing it takes its helper processes with it
    if (!/--headless/.test(args) || !/--user-data-dir=\S*brief-chrome-/.test(args) || /--type=/.test(args) || +age < 5) continue;
    const ppid = spawnSync("ps", ["-o", "ppid=", "-p", pid], { encoding: "utf-8" }).stdout.trim();
    const parent = ppid ? spawnSync("ps", ["-o", "args=", "-p", ppid], { encoding: "utf-8" }).stdout : "";
    if (/\bnode\b|video-maker/.test(parent)) continue;
    try {
      process.kill(+pid, "SIGKILL");
      killed++;
    } catch {
      /* gone */
    }
  }
  let removed = 0;
  const hourAgo = Date.now() - 3600_000;
  for (const f of fs.readdirSync(tmp)) {
    if (!/^(brief-chrome-|brief-job-)/.test(f)) continue;
    const p = path.join(tmp, f);
    try {
      if (fs.statSync(p).mtimeMs < hourAgo) {
        rmrf(p);
        removed++;
      }
    } catch {
      /* ignore */
    }
  }
  if (killed || removed) log("HEALTH", `cleaned up after an earlier run: ${killed} stray Chrome(s), ${removed} temp folder(s)`);
}

/** Before a heavy stage: wait (up to maxWait s) while memory is short or the CPU is saturated. */
export async function waitForRoom(stage: string, o: { minMemGB?: number; maxLoad?: number; maxWait?: number } = {}): Promise<Health> {
  let h = health();
  if (process.env.BRIEF_HEALTH === "off") return h;
  const minMem = o.minMemGB ?? 3;
  const maxLoad = o.maxLoad ?? h.cpus * 0.85;
  const until = Date.now() + (o.maxWait ?? 600) * 1000;
  let said = false;
  while ((h.memAvailGB < minMem || h.load1 > maxLoad) && Date.now() < until) {
    if (!said) log("HEALTH", `${stage}: waiting for the PC to settle (free RAM ${h.memAvailGB} GB, load ${h.load1.toFixed(1)}/${h.cpus})`);
    said = true;
    await new Promise((r) => setTimeout(r, 10_000));
    h = health();
  }
  if (said) log("HEALTH", `${stage}: going on (free RAM ${h.memAvailGB} GB, load ${h.load1.toFixed(1)})`);
  return h;
}

/** Render workers the PC can take right now: each headless Chrome + encoder needs ~1.2 GB and a couple of cores. */
export function safeWorkers(asked: number): number {
  const h = health();
  const byMem = Math.max(1, Math.floor((h.memAvailGB - 3) / 1.2));
  const byCpu = Math.max(1, Math.floor(h.cpus / 3));
  const n = Math.max(1, Math.min(asked, byMem, byCpu));
  if (n < asked) log("HEALTH", `render workers ${asked} → ${n} (free RAM ${h.memAvailGB} GB, ${h.cpus} cores)`);
  return n;
}
