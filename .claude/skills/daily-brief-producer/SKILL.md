---
name: daily-brief-producer
description: Produce a Daily Brief video end to end (topic → research → script → pictures → voice → video → upload kit) in English and Hindi, as long video, YouTube Short and Reel. Use when asked to make, render, re-render, fix or check a Daily Brief video, pick today's topic, or watch the video-maker pipeline. Written for a small watcher model (e.g. claude-haiku) or any agent.
---

# Daily Brief producer (watcher runbook)

You drive `bin/video-maker` and react to two files it writes. You never edit engine code here; for voice
changes see the `video-audio` skill, for looks see `video-templates`.

Repo root: the folder that contains `bin/video-maker`. Runs land in `~/Videos/<topic>-<date>/`.

## 0. Before the first run of the day

```bash
node bin/video-maker doctor          # ffmpeg, chromium, python packages, news + market sources
free -h                              # need ~2 GB free; close heavy apps if less
```
This laptop: 4 cores, ~7.6 GB RAM visible to WSL, no GPU. Never start two renders at once, and keep `--workers 2`
(3 at most) — more Chrome workers can exhaust RAM and freeze the terminal.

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
- Only facts from `research.json`. Never invent numbers, quotes or dates.
- Hook in the first line: the most surprising fact + a number + a promise. No greeting first.
- `**word**` marks emphasis (bold on screen, pop sound, stressed reading). One or two per line at most.
- Short lines read better. Split anything over ~22 words.
- Hindi (`brief.hi.json`): conversational Hinglish, not textbook Hindi — "मार्केट", "इन्वेस्टर्स", "रिव्यूज़",
  "हेडलाइंस", not "बाज़ार", "निवेशक", "समीक्षाएँ", "सुर्खियाँ". End sentences with "।". Commas where a person would
  breathe. Reaction lines like "उफ़्फ़, ये तो लगी।" are good; keep them short.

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

## 5. Watch these files

| file | what to do |
|---|---|
| `status.json` | `state`: `running` / `done` / `needs_input` / `failed`; `stage`; `error`. On `failed`, read `error`, fix, re-run the same command |
| `needs.json` | `required` items must be fixed before publishing; `optional` ones are worth a look |
| `<edition>/qa.json` | layout check. The engine already re-rolls the look up to 2× when it finds overlaps; if issues remain, shorten the named text in the brief or try `--template <other>` |
| `<edition>/stills/*.png` | one frame per scene. Look at them: text readable? picture matches the story? nothing covering anything? |
| `<edition>/sound.json` | reaction sounds placed on words (for debugging audio) |

Stop when `status.json.state == "done"` and `needs.json` has no `required` items.

## 6. Upload kit (per edition folder: `en/`, `en-short/`, `en-reel/`, `hi/`, `hi-short/`, `hi-reel/`)

- Long: `video.mp4`, title from `titles.txt` (A default; B/C for A/B tests), thumbnails `thumbnail.jpg`, `-b`, `-c`,
  `description.txt` (keep the credits), `tags.txt`, pin the `pinnedComment` from `youtube.json`.
- Short: `video.mp4`, `title.txt` (ends with #Shorts), `description.txt`.
- Reel: `video.mp4`, caption = `description.txt`, cover = `thumbnail.jpg`.
Do not upload anything yourself unless the user asked you to and gave access.

## Failure playbook

| symptom | fix |
|---|---|
| `tts failed … 1006/1007` | the free voice service rate-limited: wait 1–2 min, re-run (finished paragraphs are cached) |
| `spawn … chrome ENOENT` | set `CHROME_BIN=/usr/bin/chromium` (auto-detected normally) |
| render very slow / RAM < 1 GB | `--workers 1`, close other apps |
| Short longer than target | it auto-drops beats; if it still fails, shorten lines in `brief.short.json` |
| Hindi line reads oddly | edit `brief.hi.json` text (Hinglish, shorter, commas), re-render that edition only |
| news/market source down | run continues with what is available; market sections are skipped without data |
