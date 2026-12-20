# Agent map (spec §13 roles ↔ real agents)

Source: `.claude/agents/*.md` at `0e76194` (7 agents, 9–19 lines each), shared rules `video-engine/docs/agent-rules.md`,
workflow `.claude/skills/produce-video/SKILL.md` (baseline from `git show HEAD:`; being extended this session).
All agents hand off through one contract file in `RUN/`; heavy work holds `~/.video-maker.lock` (convention only).

## Existing agents

| Agent | Model | Tools (notable) | Reads → writes | Spec role |
|---|---|---|---|---|
| `trend-scout` | sonnet | BrowserOS neo MCP (`mcp__browseros-neo__*`) | topic → `topics.json` `{topic, checked_at, angles[{angle, why_now, demand[{signal,url,seen}], anchor_faces, score}]}` + `covered_by_others` | 1 Editorial scout |
| `researcher` | sonnet | WebSearch/WebFetch + BrowserOS | `topics.json` → `facts.json` `{angle, window, facts[{id, fact, number?, source, url, date, known, confidence}], faces[]}` (+ `fresh` per prompt; ≥25 facts, ≥8 `known:false`) | 2 Knowledge-gap (partly: `known`/`fresh`) + 3 Research |
| `script-writer` | opus | Read/Write/Edit/Bash | `facts.json`,`topics.json` → `script.md` + `script.notes.md` (line → fact ids, fresh/old) | 4 Story/script editor |
| `image-puller` | sonnet | WebSearch/WebFetch + BrowserOS download | `script.md` → `# IMAGES` lines + `images/manifest.json` `[{n,line,subject,url,file_page,licence,author,width}]` | 6 Production director (assets part) |
| `render-runner` | haiku | Read, Bash | command → `render.log`, mp4s; resumes once on crash | deterministic runner (spec: should be a script, not an AI role) |
| `qa-reviewer` | opus | Read, Write, Bash | stills, `qa.json`, `voice/report.json`, mp4 → `qa/report.md` (check \| pass/fail \| time \| fix \| step at fault), ebur128 −14±1 LUFS | 7 QA (editorial+visual+audio in one file) |
| `publisher` | sonnet | Read, Write, Edit | engine kit + `topics.json` → `en/upload.json` `{title, thumbnail, description, tags, pinned_comment, short}`; never uploads (owner-approved `video-maker publish` does) | 6/7 packaging |

## Gaps against §13

| Spec role | Status | Evidence |
|---|---|---|
| 2 Knowledge-gap researcher (coverage sample, saturation, known/new/underreported) | **Missing as a role.** Only `covered_by_others` in trend-scout and `known`/`fresh` flags in researcher; no sample size, no saturation score, no rejection. | `trend-scout.md` step 4, `researcher.md` rules |
| 3 Fact-check (corroboration, contradictions) | **Missing.** `confidence` is a single label; no second-source count, no `disputed`; nothing re-checks facts before render. | `researcher.md` schema |
| 4 Retention review | **Missing as an agent.** Checklist lives in `video-engine/docs/master-script.md` "Retention checklist"; script-writer self-checks. | `script-writer.md` |
| 5 Hindi adapter | **Missing.** Hindi exists only on the `--topic` path as machine translation (`translate.ts` `toHindi()`) + optional local LLM Hinglish rewrite (`hinglish.ts` `rewriteHinglish()`); no agent, no parity check; the `--script` path has no Hindi. | `pipeline.ts` script branch |
| 6 Production director | Split between engine code (`director.ts` voice, `style.ts`/`category.ts` look) and image-puller. Acceptable: spec wants deterministic code here. | — |
| 7 Performance reviewer | **Missing** (PENDING #9: needs OAuth, not started). | `PENDING.md` |

## Duplicates / overlaps / fragile points

- `render-runner` duplicates logic the engine already has (`health.ts` `waitForRoom()`/`safeWorkers()`, `status.json`
  resume command). Its value is the lock + crash retry; keep it thin (Haiku) or replace with a `video-maker` subcommand.
- `qa-reviewer` overlaps engine QA (`inspect()` `window.__qa`, `voice_check.py`) and re-derives loudness by hand;
  it should consume an engine-written QA JSON instead (Phase 7).
- `publisher` rewrites what `youtubeMeta()` already writes (`youtube.json`, `description.txt`, …) into a second file
  `en/upload.json`; two sources of truth for title/description. Hindi and Short kits are not covered (`short: {...}` only).
- `researcher` prompt contains the `known` definition twice with different wording (7-day rule vs "in most top videos").
- Agents depend on BrowserOS neo at `http://127.0.0.1:9010/mcp`; `PENDING.md` #8 says a wrong `browseros` entry
  (port 9239) is still configured and YouTube/Reddit need a manual certificate/captcha step. Fallback to WebSearch is
  only allowed if the orchestrator says so (`agent-rules.md`).
- `script-writer.md` refers to `--check` validation "if it exists"; no such flag exists in `index.ts`.

## Being added this session (other agents)

`knowledge-gap.md` (role 2), `fact-checker.md` (role 3), `retention-editor.md` (role 4 review), `hindi-adapter.md`
(role 5); the produce-video skill is being rewired to trend-scout → knowledge-gap → angle scoring → researcher →
fact-checker → script-writer → retention-editor → hindi-adapter → owner review → image-puller → render-runner →
qa-reviewer + QA gate → publisher → performance-analyst. Keep the total small: render-runner and the QA gate should be
code, not extra AI agents (spec §13 last paragraph).
