---
name: daily-brief-producer
description: Produce a Daily Brief video end to end (topic or master script.md → research → script → pictures → voice → video → upload kit) as long video, YouTube Short and Reel. Use when asked to make, render, re-render, resume, fix or check a Daily Brief video, write or run a master script, pick today's topic, or watch the video-maker pipeline. Also holds the every-session rules (check PC health, commit and push after every piece of work). Written for a small watcher model (e.g. claude-haiku) or any agent.
---

# Daily Brief producer (watcher runbook)

> **Making a video? Use the `produce-video` skill and `bin/studio`.** They are the process for every video and win over anything
> different below (render commands, review stops). This file stays as the reference for the engine: formats, logs, failures.

You drive `bin/video-maker` and react to two files it writes. You never edit engine code here; for voice
changes see the `video-audio` skill, for looks see `video-templates`.

Repo root: the folder that contains `bin/video-maker`. Runs land in `~/Videos/<topic>-<date>/` (or next to the
master script).

## Every session (always, no exceptions)

**A. Check the PC first.** This PC (i7-12700T, 20 threads, ~30 GB RAM, no GPU) freezes and restarts under heavy
load. Before starting anything heavy, and again after any crash or restart:
```bash
uptime; free -g | head -2                                  # load should be < 12, "available" > 4 GB
pgrep -af "brief-chrome|video-maker|tts.py" | grep -v pgrep # leftovers from a crashed run?
node bin/video-maker status ~/Videos/<run>                 # what stopped where, and the command to continue
```
- One heavy job at a time: one render, one TTS model or one browser session. Never two renders.
- Run heavy commands with `nice -n 10`. The pipeline lowers its own priority and cleans orphaned headless
  Chromes and old `/tmp/brief-*` folders on start (`src/health.ts`). It also waits before the check and render
  stages while RAM or CPU is short, and lowers `--workers` when memory is short.
- `--workers 2` is the default; use `--workers 1` when the PC is busy.
- Long commands go in the background with a log file (`> /tmp/run.log 2>&1`), so a frozen terminal doesn't lose the run.

**B. Commit and push after every piece of work.** Every change to the engine, templates, skills or docs is
committed and pushed as soon as it works, so progress is tracked and nothing is lost in a restart:
```bash
git status --short                      # look first: never commit .env, keys, tokens, settings.local.json
git add <the files you changed>         # by name, not "git add -A"
git commit -m "<what changed and why>"  # end with the attribution trailer the session asks for
git push origin main
```
- Rendered videos, `~/Videos/…` runs, models and `.venv` are not committed.
- If the push fails (offline, auth), say so to the user. Don't skip it silently.

Hindi editions are paused (owner's call, Dec 2026): runs make English only; `--hindi` turns Hindi back on.

## 0. Before the first run of the day

```bash
node bin/video-maker doctor          # ffmpeg, chromium, python packages, news + market sources
```

## Master script: the preferred way (one file makes the long video and the Short)

The user (or you) writes `script.md`: words, numbers on screen, comparisons and a picture number for every line.
The full format and a worked example are in `video-engine/docs/master-script.md`; the empty starter is
`video-engine/docs/script-template.md`.
```bash
mkdir -p ~/Videos/<slug> && cp video-engine/docs/script-template.md ~/Videos/<slug>/script.md   # write it
nice -n 10 node bin/video-maker --script ~/Videos/<slug>/script.md --preview-only    # fast check, no frames
nice -n 10 node bin/video-maker --script ~/Videos/<slug>/script.md                   # long + Short
```
- Pictures: `images/1.jpg`, `images/2.jpg`… by the numbers in the script (links in `# IMAGES` are downloaded
  once). `images/IMAGES.md` lists every number, where it shows and whether it's ready. **Never move or rename
  the user's pictures.**
- `genre: movie | series | comparison` picks the template: each genre has a list (movie: trailer, streamer, comic, cover, premiere, marquee, keynote · series: binge, streamer, trailer, cover · comparison: faceoff, comic, trailer, cover) and a script without `template:` gets the first one the last 3 videos did not use. `template:` in the front matter or `--template` overrides it.
- Edit the script and re-run the same command. Only what changed is redone.

## Resume: re-run the same command

Every run picks up where it stopped (crash, restart, Ctrl-C, killed):
- voice lines are cached per batch;
- the layout check, audio mix and thumbnails are skipped when nothing they depend on changed (`<edition>/.resume/*.json`);
- frames are rendered in 10-second chunks (`<edition>/.resume/frames-*/chunk_NNNN.mp4`), and finished chunks are kept.

`node bin/video-maker status <run>` prints RUNNING / STOPPED (crash/restart) / DONE, the stage, the finished
videos, open needs and the exact command to continue. To force a stage again, delete its `.resume/<stage>.json`.

## 1. Pick the topic

Pick something people are searching for **today**: a stock or currency that moved, a film or series release, a
person in the news, a company announcement. Good sources: Google Trends (India + US), Google News top stories,
YouTube trending. Prefer topics with real numbers (price move, box office, followers) — the script builds on
data. Avoid tragedies and unverified rumours.

| kind of topic | flags |
|---|---|
| stock (NSE/BSE/US) | `--category stock --symbol RELIANCE.NS` (or `AAPL`) |
| currency | `--category stock --symbol INR=X` (USD→INR; `EURINR=X` etc.). Check `research.json.quote` is filled |
| crypto | `--category stock --symbol BTC-USD` |
| company | `--category company` (+ `--symbol` if listed) |
| film / series | `--category movie` |
| person / celebrity | `--category person` |
| general news | `--category general` |

Category is auto-detected when omitted; pass it when you know better.

## 2. Draft first, then render

```bash
node bin/video-maker --topic "<topic>" [--category …] [--symbol …] --format all --length 45 --brief-only
```
Writes `brief.json` (English long), `brief.short.json`, `brief.reel.json`, `brief.hi*.json` (Hindi),
`research.json`, `images/`, `status.json`, `needs.json`. Nothing is voiced yet.

Review the script (`brief.json`): every line has an `id` (keep it), `text` (what is shown + spoken), optional
`say` (spoken form when different, e.g. "NVDA" → "Nvidia"), optional `mood`
(`hook|body|punch|twist|tease|cta`, normally automatic). Rules:
- **Follow [script-rules.md](script-rules.md)** (engagement playbook from the channel's analytics): only new info,
  plain words (no "outlets"/"headlines"), a punchline every few lines, open loop → payoff, a real reason to follow.
  The automatic draft is only a starting point: rewrite it to those rules before rendering.
- Only facts from `research.json`. Never invent numbers, quotes or dates.
- Hook in the first line: a surprising claim or question under 10 words. No greeting, no channel name first.
- `**word**` marks emphasis (bold on screen, pop sound, stressed reading). One or two per line at most.
- Short lines read better. Split anything over ~22 words.
- Hindi (`brief.hi.json`): spoken Hinglish, the way a young Indian YouTuber talks — Hindi grammar in Devanagari,
  English words in **Latin script**: "Marvel की नई Avengers movie को लेकर fans काफी excited हैं।", not
  "मार्वल की आगामी चलचित्र…" and not "मार्केट/इन्वेस्टर्स" in Devanagari. Names always in Latin script. Talk to
  the viewer ("दोस्तों… क्या आपने देखी?"), curiosity first, short-short-long rhythm, "..." for a beat. No
  stage-direction fillers ("अब सुनो", "ध्यान दो", "सोचो ज़रा"). End sentences with "।". The Hinglish writer
  (`./setup-hinglish.sh` once; see the `video-audio` skill) does this automatically — the log line
  `Hinglish writer: N lines rewritten, M fell back` tells you how many lines still need a manual polish.

Validate after any edit:
```bash
node bin/video-maker validate ~/Videos/<run>/brief.json     # → {"ok": true} or errors with paths
```

## 3. Pictures (must: every screen has a picture)

`needs.json` lists picture slots: `IMAGE REQUIRED` / `IMAGE CHECK` / `IMAGE REVIEW`.
- Look at `images/auto/<slot>.jpg`. Wrong subject (a fruit for "Apple")? Replace it.
- Your own picture: put it at the `file` path from `needs.json` (e.g. `images/story.jpg`, landscape 1280px+;
  portraits for people are fine). Your file always wins over auto.
- Only pictures you own or with an open licence (CC0, public domain, CC BY, CC BY-SA). Add credits to
  `images/README.txt`. `--allow-web-images` is for drafts only — those must be replaced before publishing.
- If a slot stays empty the engine reuses another picture of the run, so no screen is ever empty — but a
  dedicated picture is always better.

## 4. Render

```bash
node bin/video-maker --brief ~/Videos/<run>/brief.json --workers 2          # English long
node bin/video-maker --brief ~/Videos/<run>/brief.short.json --workers 2    # English Short
node bin/video-maker --brief ~/Videos/<run>/brief.reel.json --workers 2     # English Reel
node bin/video-maker --brief ~/Videos/<run>/brief.hi.json --workers 2       # Hindi long (same for brief.hi.short.json …)
```
Or everything in one go from the topic: `--format all` (default languages: English + Hindi; `--lang en` for
English only). Add `--preview-only` to skip the slow frame render and open `<edition>/index.html` (space =
play, ←/→ = seek) to check voice + visuals together first.

Re-renders are quick: unchanged voice paragraphs are reused from `<edition>/voice/cache.json`.

## Where the files are (news plan §13, 2026-12-20)

The run folder `~/Videos/<run>/` holds only what the owner uses: `index.md` (script notes, images table, `## QA`),
`video/<en-long|en-short|hi-long|hi-short>.mp4`, `images/` (pictures actually used), `youtube/<kit>.md` (the upload
kits, Markdown) and `thumbnails/<en|hi>-<a|b|c>.jpg`, plus the inputs you or the agents wrote there (`script.md`,
`facts.json`, …), which the engine never moves. Everything else (briefs, edition folders, voice, timelines, `qa/`,
`upload/*.json`, `status.json`, `run-state.json`) lives in the **work dir** `~/.cache/dailybrief/<run>/`. Every
command still takes the run folder (`status`, `resume`, `package`, `qa`, `check-layout`, `check-shots`, `thumbs`,
`check-script`): it opens the work dir, copies in anything newer from the run folder (old runs migrate on first use)
and writes the five outputs back at the end. The file names below are inside the work dir.
`node bin/video-maker tidy ~/Videos/<run>` lists an old run's engine files; `--yes` moves them to the work dir.
`node bin/video-maker check-script ~/Videos/<run>` runs the story checks (KNOWN ≤ 20 %, first NEW by 0:08 / 0:03,
chapters count up, Short ≤ 59 s); a FAIL means fix the script before rendering.

## 5. Watch these files

| file | what to do |
|---|---|
| `status.json` | `state`: `running` / `done` / `needs_input` / `failed`; `stage`; `error`. On `failed`, read `error`, fix, re-run the same command |
| `needs.json` | `required` items must be fixed before publishing; `optional` ones are worth a look |
| `<edition>/qa.json` | layout check. The engine already re-rolls the look up to 2× when it finds overlaps; if issues remain, shorten the named text in the brief or try `--template <other>` |
| `<edition>/stills/*.png` | one frame per scene. Look at them: text readable? picture matches the story? nothing covering anything? |
| `<edition>/sound.json` | reaction sounds placed on words (for debugging audio) |

Stop when `status.json.state == "done"` and `needs.json` has no `required` items.

## 6. Upload kit

The owner copies from `~/Videos/<run>/youtube/<en-long|en-short|hi-long|hi-short>.md` (written by `package`; the
JSON kits stay in the work dir). The older per-edition files below are in the work dir's edition folders.

- Long: `video.mp4`, title from `titles.txt` (A default; B/C for A/B tests), thumbnails `thumbnail.jpg`, `-b`, `-c`,
  `description.txt` (keep the credits), `tags.txt`, pin the `pinnedComment` from `youtube.json`.
- Short: `video.mp4`, `title.txt` (ends with #Shorts), `description.txt`.
- Reel: `video.mp4`, caption = `description.txt`, cover = `thumbnail.jpg`.
Do not upload anything yourself unless the user asked you to and gave access.

## Failure playbook

| symptom | fix |
|---|---|
| `tts failed … 1006/1007` | the free voice service rate-limited: wait 1–2 min, re-run (finished paragraphs are cached) |
| `WARN local English voice not installed` | only matters for `--voice-en jean` / `af_heart` (and for the jean fallback when edge fails): run `./setup-english-voice.sh` once. The channel voice is `ava` (edge). Others: `--voice-en andrew\|jean\|ryan\|christopher\|af_heart`. |
| `WARN edge voice failed … voiced with local jean` | Microsoft's edge service failed; the video is in jean. Re-run later with `--voice-en ava` if you want Ava back (only that edition re-voices). Owner's guide: `video-engine/docs/voice-guide.md` |
| `WARN [en] voice check: <line> …% off, not heard: "…"` | the narration was transcribed and a line doesn't match the script (dropped, garbled or doubled words). Listen to `<edition>/voice/<line>.wav`; to re-voice it, delete that line's entry in `<edition>/voice/cache.json` and re-run. Details: `<edition>/voice/report.json`. Report only, the run goes on. |
| `WARN originality: …` / `WARN anchors: …` | the script has no `original:` / `anchors:` line, the thumbnail or first 5 s show no famous face, or it repeats the template / section order of a recent video. Tell the owner; don't edit the script yourself. Rules: `video-engine/docs/master-script.md` ("original: and anchors:"). |
| a sentence runs into the next / a dead gap | check `<edition>/voice/provider.json` and the gaps in `timeline.json`; fix the script's punctuation (`.` / `…`) or `[pause 0.6]`, re-run |
| `spawn … chrome ENOENT` | set `CHROME_BIN=/usr/bin/chromium` (auto-detected normally) |
| render very slow / RAM < 1 GB | `--workers 1`, close other apps |
| PC froze or restarted mid-run | after reboot: `status <run>`, check `pgrep -af brief-chrome`, then re-run the same command (it resumes) |
| `HEALTH … waiting for the PC to settle` | something else is using RAM/CPU; it waits up to 10 min, then continues. Close heavy apps |
| Short longer than target | it auto-drops beats; if it still fails, shorten lines in `brief.short.json` |
| Hindi voice mispronounces a name/word (Indus voice) | add `{"Word": "देवनागरी spelling"}` to `<run>/pronounce.json`, re-render that edition |
| Hindi line reads oddly | edit `brief.hi.json` text (Hinglish, shorter, commas), re-render that edition only |
| news/market source down | run continues with what is available; market sections are skipped without data |
