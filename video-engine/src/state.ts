import * as fs from "fs";
import * as path from "path";

/**
 * Machine-readable run state for a watcher (person, script or small model):
 *   status.json  current stage, per-stage state, outputs, error
 *   needs.json   everything a human/agent should supply or review (IMAGE REQUIRED, TITLE REVIEW, ...)
 */
export type StageState = "pending" | "running" | "done" | "skipped" | "failed";

export interface Need {
  id: string;
  kind: "image" | "title" | "text" | "review";
  severity: "required" | "optional";
  lang?: string;
  file: string; // what to create or edit (relative to the run folder)
  message: string;
  suggestion?: string;
}

export class RunState {
  status: any;
  needs: Need[] = [];
  constructor(private root: string, topic: string) {
    const f = path.join(root, "status.json");
    this.status = fs.existsSync(f)
      ? JSON.parse(fs.readFileSync(f, "utf-8"))
      : { topic, root, created: new Date().toISOString(), stages: {}, outputs: {} };
    this.status.state = "running";
    this.status.error = null;
    // the exact command, so "video-maker status <folder>" can tell how to continue
    this.status.command = "video-maker " + process.argv.slice(2).map((a) => (/[\s"'$]/.test(a) ? JSON.stringify(a) : a)).join(" ");
    this.status.pid = process.pid;
    this.save();
  }
  stage(name: string, state: StageState, extra: Record<string, unknown> = {}) {
    this.status.stage = name;
    this.status.stages[name] = { state, at: new Date().toISOString(), ...extra };
    this.save();
  }
  output(lang: string, data: Record<string, unknown>) {
    this.status.outputs[lang] = { ...(this.status.outputs[lang] || {}), ...data };
    this.save();
  }
  need(n: Need) {
    if (!this.needs.some((x) => x.id === n.id)) this.needs.push(n);
  }
  finish(ok: boolean, error?: string) {
    this.status.state = ok ? (this.needs.some((n) => n.severity === "required") ? "needs_input" : "done") : "failed";
    this.status.error = error || null;
    this.status.needs = this.needs.length;
    this.save();
  }
  save() {
    this.status.updated = new Date().toISOString();
    fs.writeFileSync(path.join(this.root, "status.json"), JSON.stringify(this.status, null, 2));
    fs.writeFileSync(path.join(this.root, "needs.json"), JSON.stringify(this.needs, null, 2));
  }
}
