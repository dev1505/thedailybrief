import * as fs from "fs";
import * as path from "path";
import * as rs from "./runstate.js";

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
    // run-state.json (runstate.ts): how this run was started and in which mode, for resume; never breaks the run
    quiet(() => rs.recordRun(root, { topic, mode: (process.env.BRIEF_MODE as rs.Mode) || undefined, command: this.status.command, argv: process.argv.slice(2) }));
  }
  stage(name: string, state: StageState, extra: Record<string, unknown> = {}) {
    this.status.stage = name;
    this.status.stages[name] = { state, at: new Date().toISOString(), ...extra };
    this.save();
    // a rerun must not replace files the user chose by hand (manual-overrides.json): put them back
    quiet(() => rs.restoreOverrides(this.root).forEach((f) => console.log(`kept manual override ${f} (video-maker override RUN ${f} --clear to let runs replace it)`)));
    // mirror into run-state.json; "render:<ed> running" waits for the one-render-at-a-time lock (that error must stop the render)
    if (name.startsWith("render:") && state === "running") rs.mirrorPipelineStage(this.root, name, state, extra);
    else quiet(() => rs.mirrorPipelineStage(this.root, name, state, extra));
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
    quiet(() => rs.restoreOverrides(this.root));
    quiet(() => rs.finishPipeline(this.root, ok, error));
  }
  save() {
    this.status.updated = new Date().toISOString();
    fs.writeFileSync(path.join(this.root, "status.json"), JSON.stringify(this.status, null, 2));
    fs.writeFileSync(path.join(this.root, "needs.json"), JSON.stringify(this.needs, null, 2));
  }
}

function quiet(f: () => unknown) {
  try {
    f();
  } catch (e) {
    console.error(`run-state: ${e instanceof Error ? e.message : e}`);
  }
}
