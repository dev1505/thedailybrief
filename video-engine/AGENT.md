# Operator guide (for a person or a small model watching the pipeline)

> Agents: the full runbook is the `daily-brief-producer` skill (`.claude/skills/daily-brief-producer/SKILL.md`).

Everything here is free: news from public RSS/search feeds, pictures only under open licences
(CC0 / public domain / CC BY / CC BY-SA, credited automatically) or supplied by you, voices from the
free edge-tts service, rendering with local Chrome + ffmpeg.

## 1. One command does everything

```bash
node bin/video-maker --topic "Tesla"            # English + Hindi videos, template picked from the topic
node bin/video-maker --topic "Reliance Industries" --symbol RELIANCE.NS --template newsroom
```

Output folder: `~/Videos/<topic>-<date>/` (or `--out`).

## 2. Watch these two files

| file | meaning |
|---|---|
| `status.json` | `state`: `running` / `done` / `needs_input` / `failed`; `stage`; per-stage results; `outputs` per language; `error` |
| `needs.json` | list of things to supply or check. Each item: `id`, `kind` (image/title/text/review), `severity` (required/optional), `file`, `message`, `suggestion` |

Messages are plain and searchable: `IMAGE REQUIRED`, `IMAGE CHECK`, `IMAGE REVIEW`, `TITLE REQUIRED`, `TITLE REVIEW`,
`LAYOUT CHECK` (details in `en/qa.json`: text overlap, text off-frame, clipped text, host covered/small/off-frame).
Use `--json` to get log lines as JSON.

## 3. Fix loop

1. `IMAGE CHECK` → look at the picture in `images/auto/<slot>.jpg` (or the stills); if it does not match the story
   (e.g. a fruit for "Apple"), replace it. `IMAGE REQUIRED` / `IMAGE REVIEW` → put a picture at the `file` path
   (e.g. `images/story.jpg`, landscape, 1280px+). Your file always wins. Only use pictures you own
   or that carry an open licence; add the credit line to `images/README.txt` if it needs one.
2. Wording → edit `brief.json` (English) or `brief.hi.json` (Hindi). Only change `text`, `title.text`,
   `summary`, `label`, `title` fields. Keep every `id`. `**word**` = bold + underline when spoken.
   Do not invent facts: every sentence must come from `research.json`.
3. Check: `node bin/video-maker validate <run>/brief.json` → `{ "ok": true }` or a list of errors with paths.
4. Re-render one edition: `node bin/video-maker --brief <run>/brief.json` (or `brief.hi.json`).
   Unchanged narration lines are reused, so this is quick.

5. `LAYOUT CHECK` → try another template (`--template ...`) or shorten the offending text in `brief.json`.

Stop when `status.json.state` is `done` and `needs.json` has no `required` items.

## 4. What to upload (per folder: `en/` long video, `en-short/` YouTube Short, `en-reel/` Reel)

- Long: `video.mp4`, pick a title from `titles.txt` (A is default) and a thumbnail (`thumbnail.jpg`, `-b`, `-c`;
  swap them in YouTube's thumbnail test), paste `description.txt`, `tags.txt`; post `pinnedComment` from
  `youtube.json` and pin it.
- Short: `en-short/video.mp4` with `title.txt` (ends with #Shorts) and `description.txt`.
- Reel: `en-reel/video.mp4`, caption = `description.txt`, cover = `thumbnail.jpg`.


| file | use |
|---|---|
| `video.mp4` | the video (1080p30, AAC) |
| `thumbnail.jpg` | 1280×720 thumbnail |
| `title.txt` | title (≤100 characters) |
| `description.txt` | description with chapters, sources and picture credits (keep the credits) |
| `tags.txt` | comma-separated tags (≤500 characters) |
| `youtube.json` | all of the above in one JSON (`categoryId` 25 = News & Politics) |
| `index.html` | live preview with audio (space = play/pause, ←/→ = seek) |
| `stills/` | one frame per scene for a quick visual check |

## 5. Health check

`node bin/video-maker doctor` → JSON with tools and data sources. If a news or market source is down the
run still completes with what is available; market sections are left out when no price data is reachable.

## Rules that keep the channel safe

- Pictures: open licence or your own only. `--allow-web-images` exists for drafts; such pictures are
  marked `IMAGE REVIEW` and must be replaced before publishing.
- Text: headlines are quoted with the outlet named; summaries say "According to <outlet>". No article
  bodies are shown.
- Fonts (General Sans, Switzer, Gambetta, Clash Display, Satoshi from Fontshare; JetBrains Mono and Noto
  Devanagari from Google Fonts) are free for commercial use. Interface sounds are generated locally.
