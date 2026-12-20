import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { spawn, spawnSync, ChildProcess } from "child_process";
import * as net from "net";

/** Ask the OS for a free TCP port so several runs can work side by side. */
function freePort(): Promise<number> {
  return new Promise((res, rej) => {
    const srv = net.createServer();
    srv.listen(0, "127.0.0.1", () => {
      const p = (srv.address() as net.AddressInfo).port;
      srv.close(() => res(p));
    });
    srv.on("error", rej);
  });
}
import { CHROME, FFMPEG, log, rmrf } from "./util.js";

/** Minimal Chrome DevTools client: one headless browser, one page. */
export class Browser {
  private proc: ChildProcess | null = null;
  private ws: any = null;
  private id = 0;
  private pending = new Map<number, { res: (v: any) => void; rej: (e: any) => void }>();
  private session = "";
  private profile = "";
  private size = { w: 0, h: 0 };
  private page = "";

  constructor(private port: number = 0) {}

  async start(width: number, height: number) {
    this.size = { w: width, h: height };
    if (!this.port) this.port = await freePort();
    this.profile = fs.mkdtempSync(path.join(os.tmpdir(), "brief-chrome-"));
    this.proc = spawn(
      CHROME,
      [
        "--headless=new",
        `--remote-debugging-port=${this.port}`,
        `--user-data-dir=${this.profile}`,
        "--no-first-run",
        "--no-default-browser-check",
        ...(process.env.BRIEF_CHROME_FLAGS ? process.env.BRIEF_CHROME_FLAGS.split(" ") : ["--enable-gpu", "--ignore-gpu-blocklist"]),
        "--hide-scrollbars",
        "--mute-audio",
        "--allow-file-access-from-files",
        "--disable-background-timer-throttling",
        "--disable-renderer-backgrounding",
        "--disable-backgrounding-occluded-windows",
        "--force-device-scale-factor=1",
        "--font-render-hinting=none",
        `--window-size=${width},${height}`,
        "about:blank",
      ],
      // BRIEF_CHROME_LOG=/path/file keeps Chrome's own stderr (why it crashed / closed the connection)
      { stdio: process.env.BRIEF_CHROME_LOG ? ["ignore", "ignore", fs.openSync(process.env.BRIEF_CHROME_LOG, "a")] : "ignore" }
    );
    let url = "";
    for (let i = 0; i < 150 && !url; i++) {
      try {
        const r = await fetch(`http://127.0.0.1:${this.port}/json/version`);
        url = (await r.json()).webSocketDebuggerUrl;
      } catch {
        await new Promise((r) => setTimeout(r, 100));
      }
    }
    if (!url) throw new Error("headless browser did not start");
    await new Promise<void>((resolve, reject) => {
      const ws = new (globalThis as any).WebSocket(url);
      ws.onopen = () => resolve();
      ws.onerror = (e: any) => reject(e);
      ws.onclose = () => {
        if (this.ws && this.ws !== ws) return; // an old socket closing late must not fail the restarted browser
        for (const p of this.pending.values()) p.rej(new Error("browser connection closed"));
        this.pending.clear();
      };
      ws.onmessage = (ev: any) => {
        const m = JSON.parse(ev.data);
        if (m.id && this.pending.has(m.id)) {
          const p = this.pending.get(m.id)!;
          this.pending.delete(m.id);
          m.error ? p.rej(new Error(m.error.message)) : p.res(m.result);
        }
      };
      this.ws = ws;
    });
    const { targetInfos } = await this.send("Target.getTargets", {}, false);
    let page = targetInfos.find((t: any) => t.type === "page");
    if (!page) page = { targetId: (await this.send("Target.createTarget", { url: "about:blank" }, false)).targetId };
    this.session = (await this.send("Target.attachToTarget", { targetId: page.targetId, flatten: true }, false)).sessionId;
    await this.send("Page.enable", {});
    await this.send("Runtime.enable", {});
    await this.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  }

  send(method: string, params: any, scoped = true): Promise<any> {
    const id = ++this.id;
    return new Promise((res, rej) => {
      // a crashed or stalled browser must fail the step, not hang the whole run
      const timer = setTimeout(() => {
        if (this.pending.delete(id)) rej(new Error(`browser did not answer ${method} within 90s`));
      }, 90000);
      this.pending.set(id, {
        res: (v) => (clearTimeout(timer), res(v)),
        rej: (e) => (clearTimeout(timer), rej(e)),
      });
      // a closed socket silently drops messages: fail now instead of waiting 90 s
      if (this.ws?.readyState !== 1) return this.pending.get(id)!.rej(new Error("browser connection closed")), void this.pending.delete(id);
      this.ws.send(JSON.stringify({ id, method, params, ...(scoped && this.session ? { sessionId: this.session } : {}) }));
    });
  }

  async eval(expr: string, awaitPromise = false): Promise<any> {
    const r = await this.send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result?.value;
  }

  async open(file: string) {
    this.page = file;
    await this.send("Page.navigate", { url: `file://${file}?capture=1` });
    const deadline = Date.now() + 60000;
    while (Date.now() < deadline) {
      const st = await this.eval(`JSON.stringify({ready: !!window.__ready, err: window.__error || null})`).catch(() => null);
      if (st) {
        const s = JSON.parse(st);
        if (s.err) throw new Error(`page error: ${s.err}`);
        if (s.ready) {
          // news plan §6.1: the self-hosted fonts must be loaded before the first frame (pages built before the
          // check have no __fonts and pass through)
          const bad = await this.eval(`JSON.stringify(Object.entries(window.__fonts || {}).filter(([, ok]) => !ok).map(([f]) => f))`).catch(() => "[]");
          const miss = JSON.parse(bad || "[]");
          if (miss.length) throw new Error(`fonts not loaded before capture: ${miss.join(", ")}`);
          return;
        }
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error("page did not become ready");
  }

  async shot(t: number, format: "jpeg" | "png" = "jpeg"): Promise<Buffer> {
    try {
      return await this.rawShot(t, format);
    } catch (e) {
      // Node's built-in WebSocket (undici) closes the connection when one compressed message unpacks to more than
      // 4 MB, and a detailed 1080p PNG (sand, crowds, grain) can. Restart and take that frame as a quality-95 JPEG,
      // converted to PNG, so stills and thumbnails never fail on a busy picture. (Video frames are JPEG: no issue.)
      if (format !== "png" || !/browser connection closed/i.test(String((e as Error)?.message))) throw e;
      await this.restart();
      return jpegToPng(await this.rawShot(t, "jpeg", 95));
    }
  }

  private async rawShot(t: number, format: "jpeg" | "png", quality = 93): Promise<Buffer> {
    await this.eval(`window.__seek(${t.toFixed(4)})`, true);
    // PNGs compress harder (smaller message), JPEG video frames stay fast
    const r = await this.send("Page.captureScreenshot", { format, quality: format === "jpeg" ? quality : undefined, optimizeForSpeed: format === "jpeg" });
    return Buffer.from(r.data, "base64");
  }

  /** a small JPEG of the frame at t (scale of the full frame), for pixel statistics such as the flat-colour check */
  async smallShot(t: number, scale = 0.1): Promise<Buffer> {
    await this.eval(`window.__seek(${t.toFixed(4)})`, true);
    const r = await this.send("Page.captureScreenshot", { format: "jpeg", quality: 90, clip: { x: 0, y: 0, width: this.size.w, height: this.size.h, scale } });
    return Buffer.from(r.data, "base64");
  }

  /** a fresh browser (new port and profile) on the same page */
  async restart() {
    const page = this.page;
    await this.stop();
    this.port = 0;
    this.session = "";
    this.pending.clear();
    await this.start(this.size.w, this.size.h);
    if (page) await this.open(page);
  }

  async stop() {
    try {
      this.ws?.close();
    } catch {
      /* ignore */
    }
    this.proc?.kill("SIGKILL");
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => setTimeout(r, 200));
      try {
        rmrf(this.profile);
        if (!fs.existsSync(this.profile)) break;
      } catch {
        /* still in use */
      }
    }
  }
}

export type Size = { w: number; h: number };
const LANDSCAPE: Size = { w: 1920, h: 1080 };

/** Load the page once: surface script errors early, collect sound cues, grab still frames for review. */
function jpegToPng(jpg: Buffer): Buffer {
  const r = spawnSync(FFMPEG, ["-v", "error", "-f", "jpeg_pipe", "-i", "-", "-f", "image2pipe", "-c:v", "png", "-"], { input: jpg, maxBuffer: 128 * 1024 * 1024 });
  if (r.status !== 0 || !r.stdout?.length) throw new Error(`could not convert the still: ${String(r.stderr || "").slice(0, 120)}`);
  return r.stdout;
}

export async function inspect(htmlFile: string, stills: Array<{ t: number; file: string }>, probes: number[] = [], size: Size = LANDSCAPE) {
  const b = new Browser();
  await b.start(size.w, size.h);
  try {
    await b.open(htmlFile);
    const cues = JSON.parse(await b.eval("JSON.stringify(window.__cues())"));
    const qa: Array<{ still: string; t: number; issues: any[] }> = [];
    for (const s of stills) {
      fs.writeFileSync(s.file, await b.shot(s.t, "png"));
      const issues = JSON.parse(await b.eval("JSON.stringify(window.__qa ? window.__qa() : [])"));
      if (issues.length) qa.push({ still: path.basename(s.file), t: s.t, issues });
    }
    for (const t of probes) {
      await b.eval(`window.__seek(${t.toFixed(3)})`, true);
      const issues = JSON.parse(await b.eval("JSON.stringify(window.__qa ? window.__qa() : [])"));
      if (issues.length) qa.push({ still: `t=${t.toFixed(1)}s`, t, issues });
    }
    return { cues: cues as Array<{ t: number; type: string; gain: number }>, qa };
  } finally {
    await b.stop();
  }
}

/**
 * Render every frame by seeking the timeline, across several browsers in parallel. Frames are encoded in 10-second
 * chunks kept in cacheDir: if the run stops (crash, restart), the next run renders only the missing chunks.
 */
export async function renderFrames(htmlFile: string, duration: number, fps: number, workDir: string, workers: number, size: Size = LANDSCAPE, cacheDir?: string): Promise<string> {
  const total = Math.round(duration * fps);
  const CH = fps * 10;
  const nCh = Math.ceil(total / CH);
  const dir = cacheDir || workDir;
  fs.mkdirSync(dir, { recursive: true });
  const chunk = (c: number) => path.join(dir, `chunk_${String(c).padStart(4, "0")}.mp4`);
  const todo = Array.from({ length: nCh }, (_, c) => c).filter((c) => !fs.existsSync(chunk(c)));
  const framesOf = (c: number) => Math.min(total, (c + 1) * CH) - c * CH;
  if (todo.length < nCh) log("RENDER", `resuming: ${nCh - todo.length}/${nCh} chunks already rendered`);
  let done = 0;
  const need = todo.reduce((a, c) => a + framesOf(c), 0);
  const started = Date.now();
  const progress = setInterval(() => {
    const el = (Date.now() - started) / 1000;
    const rate = done / Math.max(1, el);
    log("RENDER", `${done}/${need} frames  ${rate.toFixed(1)} fps  eta ${Math.round((need - done) / Math.max(0.1, rate))}s`);
  }, 15000);
  const queue = [...todo];
  try {
    await Promise.all(
      Array.from({ length: Math.min(workers, queue.length) }, async () => {
        const b = new Browser();
        await b.start(size.w, size.h);
        try {
          await b.open(htmlFile);
          for (let c = queue.shift(); c !== undefined; c = queue.shift()) {
            const part = chunk(c).replace(/\.mp4$/, ".part.mp4");
            const ff = spawn(FFMPEG, [
              "-y", "-v", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(fps), "-i", "-",
              "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", "-r", String(fps), part,
            ], { stdio: ["pipe", "ignore", "pipe"] });
            let ffErr = "";
            ff.stderr!.on("data", (d) => (ffErr += d));
            const closed = new Promise<void>((res, rej) => ff.on("close", (code) => (code === 0 ? res() : rej(new Error(`encoder failed: ${ffErr}`)))));
            try {
              for (let f = c * CH; f < c * CH + framesOf(c); f++) {
                const img = await b.shot(f / fps);
                if (!ff.stdin!.write(img)) await new Promise((r) => ff.stdin!.once("drain", r));
                done++;
              }
            } finally {
              ff.stdin!.end();
            }
            await closed;
            fs.renameSync(part, chunk(c));
          }
        } finally {
          await b.stop();
        }
      })
    );
  } finally {
    clearInterval(progress);
  }
  const list = path.join(workDir, "parts.txt");
  fs.writeFileSync(list, Array.from({ length: nCh }, (_, c) => `file '${chunk(c)}'`).join("\n"));
  const silent = path.join(workDir, "silent.mp4");
  const r = spawn(FFMPEG, ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", silent]);
  await new Promise<void>((res, rej) => r.on("close", (c) => (c === 0 ? res() : rej(new Error("concat failed")))));
  log("RENDER", `${need} frames in ${Math.round((Date.now() - started) / 1000)}s (${nCh} chunks)`);
  return silent;
}
