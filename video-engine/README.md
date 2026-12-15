# video-engine — The Daily Brief

Topic in → researched brief → narration → animated HTML page → 1080p MP4 + YouTube kit (title, description,
tags, chapters, thumbnail). Every frame is a pure function of time (paused Web Animations seeked frame by
frame), so the voice and the visuals always line up. Operator / watcher workflow: `AGENT.md`.

Everything is free: public news feeds, open-licence pictures (or your own), free voices, local rendering.

## Setup (once)

```bash
./setup.sh            # npm install + build + Python venv (edge-tts, ddgs, pillow, pydantic, trafilatura) + doctor
```
Needs Node 20+, Python 3.10+, Google Chrome, ffmpeg/ffprobe (on PATH or in `~/bin`).

## Run

```bash
node bin/video-maker --topic "NVIDIA"                        # everything → ~/Videos/nvidia-<date>/en/video.mp4
node bin/video-maker --topic "Reliance Industries" --symbol RELIANCE.NS --template newsroom
node bin/video-maker --topic "Apple" --brief-only            # research + pictures only, then edit / add pictures
node bin/video-maker --brief ~/Videos/apple-<date>/brief.json   # render from the (edited) brief
node bin/video-maker validate ~/Videos/apple-<date>/brief.json
node bin/video-maker doctor
```

Options: `--template <name>`, `--symbol TICKER|none`, `--out <folder>`, `--preview-only` (no video; open
`en/index.html`), `--no-images`, `--refresh-images`, `--allow-web-images` (draft only), `--no-sfx`,
`--music file.mp3`, `--workers 5`, `--json`. Hindi is paused (`--lang hi --hindi` forces it).

## Output folder

```
brief.json          all words and data (edit this)        research.json   raw feeds
images/             your pictures win; images/auto = open-licence picks (credits in README.txt)
status.json         stage / state / outputs               needs.json      what to supply or check
en/video.mp4        the video                             en/thumbnail.jpg
en/title.txt  en/description.txt  en/tags.txt  en/youtube.json
en/index.html       live preview with audio               en/stills/      one frame per scene
en/qa.json          automatic layout check (overlaps, off-frame text, clipped text, host covered/small)
```

## Templates

Picked from the topic (and rotated daily) unless `--template` is given; colour follows the brand.

| name | look | section transition |
|---|---|---|
| workspace | warm app UI, topic ticker, collapsible sidebar, dock | card grows into a full panel |
| newsroom | dark broadcast, ident, monitor wall, rundown, crawl | colour stinger wipe |
| magazine | paper, serif masthead, cover lines | 3D page turn |
| terminal | console boot, shell, log stream, tiling panes | pane maximises |
| canvas | whiteboard, stickies, polaroids, multiplayer cursor | camera flies into the frame |
| keynote | black stage, spotlight, bento tiles, huge type | tile grows into a full slide |
| atlas | navy chart map, pins and routes, paper dossiers | camera flies to the location |
| timeline | paper track, rail with milestones, parallax | camera glides along the rail |
| deck | pastel stage with a phone app, swipe cards | card flies out of the phone into a sheet |
| aurora | glass panels over drifting aurora light | card flips toward the camera |
| keynote | black stage, spotlight, bento tiles | tile morphs into a full slide |
| atlas | mission map, pins and routes | camera flies to a location, dossier unfolds |
| timeline | horizontal story rail | camera glides along the rail |
| deck | phone app + card stack | card flies out of the phone into a sheet |
| aurora | glass panels over moving aurora | card flips into a glass panel |

New templates join the automatic picker through `BRIEF_TEMPLATES` (comma list) once you are happy with them;
any template can always be chosen with `--template`.

## Pipeline

| stage | free source / tool |
|---|---|
| news | Google News RSS, Bing News RSS, DuckDuckGo news (`ddgs`); article opening via `trafilatura`; validated with Pydantic |
| market | public chart endpoints with two fallbacks (stocks, indices, crypto, NSE/BSE) |
| brief | rule-based writer: clusters stories, finds recurring names, writes every line with attribution |
| pictures | your files → Openverse / Wikimedia Commons (CC0, public domain, CC BY, CC BY-SA) with topic/context filters |
| check | Pydantic schema (`python/schema.py`) + in-page layout QA |
| voice | edge-tts with word timings (cached per line) |
| audio | narration + locally generated interface sounds, loudness normalised |
| video | headless Chrome, parallel workers, H.264/AAC |
| publish | title (≤100), description with chapters, sources and picture credits, tags (≤500 chars), thumbnail |
