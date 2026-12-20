---
name: kids-producer
description: Make, build, render, check, package, compile or plan a Daily Brief Kids / preschool episode, Short, compilation or live loop. Use when asked to plan a season, start or build an episode, render or check it, package its upload kit, or make a compilation or live loop for the kids channel. Written for a small watcher model (e.g. claude-haiku) or any agent.
---

# Daily Brief Kids producer (watcher runbook)

You drive `../bin/video-maker kids …` from `video-engine` and react to the files it writes. You never edit
engine code here. You never approve a script, never upload, and never decide a REVIEW item. The owner does those.

Read `docs/kids/README.md` (the owner's guide) and `docs/kids/CONTRACT.md` (the rules) once before a session.

## Every session (always)

**A. Check the PC first.** This PC has 4 cores, 7.6 GB RAM and runs WSL. It freezes under heavy load.
Before a render, and again after any crash or restart:
```bash
uptime; free -g | head -2                                   # load should be < 4; "available" > 2 GB
pgrep -af "video-maker|tts.py|ffmpeg" | grep -v pgrep       # leftovers from a crashed run?
```
- One render at a time. Never run two `kids run` jobs.
- Use `--workers 2` at most. Use `--workers 1` if the PC is busy.
- Use `--preview-only` for checks that do not need a full render.
- For long renders, log to a file so a frozen terminal does not lose the run:
  `nice -n 10 ../bin/video-maker kids run <id> > ~/Videos/kids/run-<id>.log 2>&1`

**B. Git: never commit or push unless the owner asks.** Do not run `git commit` or `git push` on your own.
If the owner asks, check first with `git status --short`, add only the files named, and never add `.env`,
keys, tokens or `settings.local.json`. Rendered videos under `~/Videos/` are never committed.

**C. Use only the `kids` commands.** Never hand-build a pipeline call. Every command below runs from `video-engine`.

## What you may run

| Task | Command |
|---|---|
| Show help | `../bin/video-maker kids help` |
| Plan a season | `../bin/video-maker kids plan-season wit --count 12 --write` |
| New episode | `../bin/video-maker kids new wit fruits` (or `kids new abc A`, `kids new fw animals`) |
| Build script and checks | `../bin/video-maker kids build <id>` |
| Check only | `../bin/video-maker kids check <id>` |
| Render draft (no approval needed) | `../bin/video-maker kids run <id> --preview-only` |
| Render (after owner approval) | `../bin/video-maker kids run <id> --workers 2` |
| Render Shorts only | `../bin/video-maker kids shorts <id>` |
| Upload kit | `../bin/video-maker kids package <id>` |
| Pictures check | `../bin/video-maker kids library check` |
| Bank list | `../bin/video-maker kids bank` |
| New bank theme | `../bin/video-maker kids bank add <theme>` |
| Compilation | `../bin/video-maker kids compile --playlist wit --minutes 30` |
| Live loop file | `../bin/video-maker kids live-loop --hours 6` |
| Episodes on disk | `../bin/video-maker kids list` and `kids history` |

**Never run:** `kids approve <id>`. Only the owner runs it, after reading `script/en.md` (and `hi.md`).
**Never run:** any upload, publish, `git commit` or `git push`.
**Never pass** `--force` on your own. It overrides a FAIL.

## The flow

1. `kids new` (or `kids plan-season` first, to pick the episodes).
2. Optional: the owner edits `episode.json`.
3. `kids build <id>`. Read the output. If a line says `pictures not drawn yet`, stop and go to Troubleshooting.
4. **Stop here.** Tell the owner to read `script/en.md` (and `hi.md`) and run `kids approve <id>`.
   Wait. Do not continue until the owner says the script is approved.
5. Once `episode.json` shows `"approved": true`, run `kids run <id> --workers 2`. The run stops early and says
   "ASSISTED mode" if the script is not approved. That is correct, not a failure.
6. Open `<run>/qa/kids-qa.md` and act on it (see the QA table).
7. `kids package <id>`, then tell the owner to open `upload/PUBLISH.md` and upload by hand as **Made for Kids**.
8. When several episodes are finished, `kids compile` or `kids live-loop`. Compile is quick; it does not re-render.

## QA levels: what to do

Read the verdict at the top of `qa/kids-qa.md`. The worst level wins.

| Level | You do |
|---|---|
| PASS | Nothing. Go on. |
| WARN | Read the detail line. Report it to the owner. A layout or pause WARN may need a re-render. |
| REVIEW | Stop. Only the owner decides (usually Hindi not checked yet). Report it and wait. |
| FAIL | Fix the cause: the bank (`kids/bank/*.json`) or `episode.json`. Then `kids build <id>` again. Do not render past a FAIL. |
| SKIPPED | Not measured. Never count it as a pass. Render the episode (or `--preview-only`), then run `kids check <id>` again. |

Report to the owner in plain words. Quote the detail line. Do not invent a fix you cannot see in the report.

## Owner-only (stop and wait)

- Approving pictures (`credits.json` `"approved": true`).
- Checking Hindi (`hi_checked: true` in the bank).
- Final channel and mascot names in `kids/channel.json` (`decided`).
- Script approval (`kids approve`).
- Uploading to YouTube.

## Adding content

- **New bank theme:** `kids bank add <theme>` makes `kids/bank/<theme>.json`. Fill in 10 or more items, each
  with 3 clues and 2 facts in English and Hindi. Remove the `_todo` line when done. Hindi stays unchecked
  until the owner checks it.
- **Pictures:** each bank item needs `kids/library/<group>/<key>.svg` in the house style (CONTRACT.md).
  Then run `kids library check`. It must report no missing pictures.
- **Phonics letter:** add the letter to `kids/bank/phonics.json`. Each word must start with the taught sound.
  Put words that break this on `avoid`, with a reason.

## Child-safety rules (hold these in every episode)

No brands, no famous characters, nothing scary or dangerous, no flashing, and Made for Kids is always on.
The quality check enforces brands, characters and scary words. Flashing is not checked automatically:
say so in your report whenever a video has a fast flicker or strobe effect, and let the owner decide.

## Troubleshooting

- **Missing picture:** run `kids library check`. Report the missing path. Do not replace it with a web picture.
- **Variety FAIL:** run `kids new <series> <theme|letter>` again. It picks other items. Do not edit `_history.json`.
- **Pace: no timeline:** the pace was not measured. Render first (`kids run <id> --preview-only`), then `kids check <id>`.
- **Build exits 1 (FAIL):** the episode does not match the bank. Read the message, fix `episode.json`, build again.
- **Crash or freeze:** run the PC health check, `pgrep` for leftovers, and then run the same `kids run` command again.
  The engine resumes from its saved state.

## Pip's kids videos (new pipeline, docs/PLAN_KIDS_VIDEOS.md, map docs/KIDS_PLAN_MAP.md)
1. Write input.md (`theme:`, `items:`, optional `format:`, `age:`), then `video-maker kids start input.md`.
2. Read script.md in the work dir; `video-maker kids check-script <run>` must not FAIL.
3. `video-maker kids pictures <run>` (open licences only; WARN lines are fine, missing pictures are not).
4. `video-maker kids make <run> --preview-only` (then `--short`), `video-maker kids wpm <run>` and `video-maker kids layout`.
5. `video-maker kids kit <run>` → youtube/long.md + short.md (Made for Kids YES). Never upload.
Respect the render lock; nice -n 10; workers ≤ 2.
