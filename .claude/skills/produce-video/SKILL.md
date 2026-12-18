---
name: produce-video
description: Orchestrate a Daily Brief video with the subagent team (trend-scout → researcher → script-writer → owner review → image-puller → render-runner → qa-reviewer → publisher), each handing one contract file to the next in the run folder. Use when asked to make a new video "with subagents", "as in the plan", or "professionally" end to end.
---

# produce-video: the subagent workflow

The main session is the orchestrator (Opus). It never writes content itself when a subagent owns that step; it
starts the step, reads the contract file, checks the gate, and decides: next step, retry (max 2), or send back.
Every agent follows `video-engine/docs/agent-rules.md` (load, lock file, licences, privacy, no uploads).

## Run folder

`RUN = ~/Videos/<slug>-<YYYY-MM-DD>/`. Make it first. All contract files live there:

| Step | Agent (`.claude/agents/`) | Model | Writes | Gate before the next step |
| --- | --- | --- | --- | --- |
| 1 | trend-scout | sonnet | `topics.json` | 3–5 angles, each with ≥ 2 demand signals (URLs); uses BrowserOS neo |
| 2 | researcher | sonnet | `facts.json` | ≥ 25 dated, sourced facts, ≥ 8 `known: false`; rumours marked |
| 3 | script-writer | opus | `script.md`, `script.notes.md` | parses; hook line 1 with the famous face; `original:` + `anchors:`; no line leads with a known fact |
| — | **owner review** | — | — | **STOP. Show the script. Nothing renders until the owner says go.** |
| 4 | image-puller | sonnet | `# IMAGES` in script.md, `images/manifest.json`, `needs.json` | every picture number filled, open licence, ≥ 800 px (aim 1280) |
| 5 | (engine) voice | — | `voice/`, `voice/report.json` | voice listen-back check has no flagged line (WARN lines are reviewed) |
| 6 | render-runner | haiku | `render.log`, `en/video.mp4`, `en-short/…` | exit 0, layout check clean |
| 7 | qa-reviewer | opus | `qa/report.md` | every check passes, or send back to the step at fault |
| 8 | publisher | sonnet | `en/upload.json` | title < 60 chars naming the anchor; credits in description; never uploads |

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
