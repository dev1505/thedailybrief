---
name: produce-video
description: Orchestrate a Daily Brief video with the subagent team (trend-scout → knowledge-gap → angle scoring → researcher → fact-checker → script-writer → retention-editor → hindi-adapter → owner review → image-puller → render-runner → qa-reviewer + QA gate → publisher → performance-analyst), each handing one contract file to the next in the run folder. Use when asked to make a new video "with subagents", "as in the plan", or "professionally" end to end.
---

# produce-video: the subagent workflow

The main session is the orchestrator (Opus). It never writes content itself when a subagent owns that step; it
starts the step, reads the contract file, checks the gate, and decides: next step, retry (max 2), or send back.
Every agent follows `video-engine/docs/agent-rules.md` (load, lock file, licences, privacy, no uploads).

## Run folder

`RUN = ~/Videos/<slug>-<YYYY-MM-DD>/`. Make it first. All contract files live there:

| Step | Agent (`.claude/agents/`) | Model | Writes | Gate before the next step |
| --- | --- | --- | --- | --- |
| 1 | trend-scout | sonnet | `topics.json` | 3–5 angles, each with category, event date, velocity signals and ≥ 2 evidence URLs; uses BrowserOS neo |
| 1b | knowledge-gap | sonnet | `knowledge-gap.json` | coverage sample (videos + news) recorded; overcovered facts and open questions listed with evidence |
| 1c | (engine) `video-maker score-angles RUN` | — | `angles.json` | the chosen angle scores "produce" in `config/scoring.json`; overcovered, rumour-only or no-payoff angles are rejected even when popular |
| 2 | researcher | sonnet | `facts.json` | enough verified evidence for one story (typically 12–40 facts), event date ≠ publication date, status labels, evidence graph |
| 2b | fact-checker + `video-maker check-facts RUN` | sonnet | `fact-check.json` | overall not FAIL; contradictions kept and flagged, never silently resolved |
| 3 | script-writer | opus | `script.md`, `script.notes.md` | central question, hook line 1, a fresh reason to watch every 10–15 s, real payoff, fact-id tag on every claim; Short written on its own |
| 3b | retention-editor | sonnet | `retention.md` | cuts applied; no new facts added (new facts go back to step 2) |
| 3c | hindi-adapter | opus | Hindi script | adapted Hinglish, not literal; every number, date and name matches English |
| — | **owner review** | — | — | **STOP. Show the angle score, the script and the retention notes. Nothing renders until the owner says go.** |
| 4 | image-puller | sonnet | `# IMAGES` in script.md, `images/manifest.json`, `needs.json` | every picture number filled, open licence recorded, ≥ 800 px (aim 1280); no fit → original graphic, never an unrelated photo |
| 5 | (engine) voice + `video-maker audio-preview RUN --lang en/hi` | — | `voice/`, `preview/` | listen to hook, a body line and the twist; pronunciation fixes go in `config/pronunciation/*.json` |
| 6 | render-runner | haiku | `render.log`, `en/video.mp4`, `en-short/…`, `hi/…`, `hi-short/…` | exit 0, layout check clean; one render at a time (global render lock) |
| 7 | qa-reviewer + `video-maker audio-check RUN` + `video-maker qa RUN` | opus | `qa/report.md`, `voice/qa.json`, `qa/gate.json` | gate is ready: no FAIL and no open REVIEW (PASS / WARNING / FAIL / REVIEW) |
| 8 | publisher + `video-maker package RUN` | sonnet | `upload/{en-long,en-short,hi-long,hi-short}.json` + `upload/PUBLISH.md` (copy-ready sheet for the owner) | title < 60 chars that the hook delivers; every picture credit present; agents never upload (the owner runs `review-publish` → `approve` → `publish`) |
| later | performance-analyst + `video-maker learn <studio.csv>` | sonnet | `~/Videos/_learning/lessons.md` | like-for-like comparisons only; "not enough data" under 5 videos per group |

Modes (`--mode`, recorded in `run-state.json`): **assisted** (default; stops for owner review above), **auto** (no routine stops; still never uploads: publishing needs the owner's per-run approval), **manual** (run one named stage). `video-maker status RUN` shows each stage; `video-maker resume RUN` continues from the last good checkpoint; `video-maker override RUN <file> "<reason>"` protects a hand edit from reruns.

Steps 4 and 5 run inside one `video-maker` call (images then voice), which render-runner starts:
`node bin/video-maker --script RUN/script.md --format long,short --workers 2` (add `--preview-only` for a quick look first).

## How to start a subagent

If the session started after the agent files existed, use `subagent_type: "<name>"`. Otherwise start a
`general-purpose` agent with `model:` set from the table and the agent file's body pasted in as the prompt,
plus RUN and the input. Steps 1 and 2 may overlap (researcher can start on the topic while the scout ranks angles);
render steps never overlap with anything heavy.

## Logging

Append each step's result to `RUN/agents.json` `{"log": [{"step", "agent", "model", "ok", "reason", "files", "at"}]}`
so a stuck run can be picked up by any later session. Commit and push repo changes after each piece of work.
