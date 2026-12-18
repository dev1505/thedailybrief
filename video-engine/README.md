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
node bin/video-maker --topic "Avengers: Doomsday" --format all --length 45   # long video + YouTube Short + Reel
node bin/video-maker --topic "Taylor Swift" --format short --length 30       # just a 30 s Short
node bin/video-maker --topic "Reliance Industries" --symbol RELIANCE.NS --template newsroom
node bin/video-maker --topic "Apple" --brief-only            # research + pictures only, then edit / add pictures
node bin/video-maker --brief ~/Videos/apple-<date>/brief.json   # render from the (edited) brief
node bin/video-maker validate ~/Videos/apple-<date>/brief.json
node bin/video-maker doctor
```

Options: `--format long|short|reel|all` (default long), `--length 30|45|60|90` (Shorts/Reels, never over 90 s),
`--category movie|stock|company|person|general` (default: detected from Wikidata + market data),
`--template <name>`, `--symbol TICKER|none`, `--research research.json` (rewrite the brief without fetching), `--no-music`, `--out <folder>`, `--preview-only` (no video; open
`en/index.html`), `--no-images`, `--refresh-images`, `--allow-web-images` (draft only), `--no-sfx`,
`--music file.mp3`, `--workers 5`, `--json`, `--lang en|hi|both` (default both: English + Hindi editions).

## Output folder

```
brief.json          all words and data (edit this)        research.json   raw feeds
images/             your pictures win; images/auto = open-licence picks (credits in README.txt)
status.json         stage / state / outputs               needs.json      what to supply or check
en/video.mp4        the video                             en/thumbnail.jpg
en/title.txt  en/description.txt  en/tags.txt  en/youtube.json
en/index.html       live preview with audio               en/stills/      one frame per scene
en/qa.json          automatic layout check (overlaps, off-frame text, clipped/spilling text, host covered/crowded/small)
en/titles.txt       three title variants (A/B/C) + three thumbnails (thumbnail.jpg, thumbnail-b.jpg, thumbnail-c.jpg)
brief.short.json    en-short/  YouTube Short (1080×1920): video.mp4, thumbnail*.jpg (cover), title.txt (#Shorts)…
brief.reel.json     en-reel/   Instagram / Facebook Reel (1080×1920): same files; caption in description.txt
```

## Storytelling (every edition)

Hook → context → tension → evidence → twist → impact → payoff → engagement, all built from real data:
- **Cold open** with the most surprising fact, a number and a promise ("there's a twist most people missed"); no greeting first.
- **Micro-hooks**: every section ends with an "Up next" teaser; short **punchlines** ("Ouch.", "Read that again.").
- **Plot twist** section: one fact that flips the picture (news vs price, 52-week low/high, volume spike, opposite-tone
  story, countdown…), with a beat of silence before it in the score.
- **Why it matters to you** line, then what's next, then a **comment question** (also saved as `pinnedComment`).
- **Score**: a synthesised suspense bed (no licences) whose chord changes per scene, heartbeat under the cold open,
  riser + silence into the twist; impact sounds on reveals.
- **Click**: three title variants and three thumbnails (big 3–5 words, strong picture, the host reacting) for A/B tests.
- **Shorts/Reels**: hook in the first second → 2–6 fast beats → twist → payoff → CTA (Short: like, share, subscribe ·
  Reel: follow, then go to the channel and subscribe), with animated buttons. Beats are dropped until it fits the length.

## Categories

Wikidata (free) tells what the topic is and adds facts, people and openly licensed pictures:
| category | extra sections | pictures |
|---|---|---|
| movie (films + series) | the lowdown, meet the cast, numbers, rapid fire | cast portraits, premieres, events |
| stock | market move, numbers, what's moving it | company, products, people |
| company | snapshot, who's in charge, market, numbers | HQ, logo, leaders, products |
| person | who is X, numbers, rapid fire | portrait + many Commons photos |
Pictures are always shown whole (tall or wide) over a blurred copy of themselves — never cropped.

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
| premiere | movie | red-carpet cinema, marquee, trailer cold open, film strips |
| trailer | movie | 2.39:1 letterbox film trailer: countdown leader, chapter cards, giant numerals, face slices, coming-soon end card (own layout) |
| streamer | movie | streaming-app UI, episodes, cast row, "next episode" teasers |
| comic | movie | comic-book panels, halftone, sound-effect bursts |
| broadcast | stock | live markets TV, BREAKING stingers, ticker crawl, anchor desk |
| trader | stock | pro trading desk, live candles, order book, alerts |
| arena | stock | bull-vs-bear stadium show, jumbotron, confetti |
| dossier | company | investigation board, case files, stamps, red string |
| expo | company | product-launch stage, LED walls, exhibits |
| cover | person | magazine cover shoot, flashes, contact sheets |
| social | person | social profile & feed wall, stories, reactions |
| vertical | Shorts/Reels | shared 9:16 layout for templates without their own |

Category templates are picked for their category; the classic ten serve general topics. Every category template
also has a 9:16 layout for Shorts and Reels.
By default the automatic picker (all templates in `TEMPLATES`, narrowed by `BRIEF_TEMPLATES`) chooses from: the classic ten (workspace, newsroom, magazine, terminal, canvas, keynote, atlas, timeline, deck, aurora) for general, markets, politics and tech topics; premiere, streamer, comic, marquee, trailer, cover and keynote for movies; broadcast, trader and arena for stocks; dossier and expo for companies; cover and social for people. `binge`, `faceoff` and `vertical` are not in any picker pool: use `--template`.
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
| voice | voice director (moods, prosody, paragraph groups, ear punctuation) → edge-tts 96 kbps with word timings (default voice `ava`, en-US-AvaMultilingualNeural; if edge fails the whole edition is re-voiced with local Pocket TTS `jean`; `andrew` is the alternative), cut per line in the pauses (cached per paragraph) |
| audio | broadcast voice chain, reaction sounds on word timestamps, ducked score, −14 LUFS |
| video | headless Chrome, parallel workers, H.264/AAC |
| publish | title (≤100), description with chapters, sources and picture credits, tags (≤500 chars), thumbnail |

## Skills (for Claude Code and other agents)

`.claude/skills/` at the repo root:
- `daily-brief-producer` — watcher runbook: topic → draft → pictures → render → QA → upload kit (EN + HI, long/Short/Reel).
- `video-audio` — voice director, TTS providers (how to swap the library), reaction sounds, mastering, Hindi rules.
- `video-templates` — genre templates, per-video variation, the shared 9:16 engine and skins, the mascot director, layout rules.

## Shorts / Reels

All 9:16 editions run on the shared `vertical` engine (2026 safe zones, karaoke captions, the host's band) in the
skin of the source template (paper, broadcast, terminal, glass, neon); `premiere`, `streamer`, `trader`,
`broadcast` and `cover` keep their own QA-passed 9:16 layouts (`BRIEF_OWN_VERTICAL` to change). Hindi Shorts/Reels
are made from the same beats (`brief.hi.short.json`, `brief.hi.reel.json`).

When the layout check finds overlapping or clipped text, the look of the video is re-rolled (up to
`BRIEF_QA_RETRIES`, default 2) and the cleanest version is kept.
