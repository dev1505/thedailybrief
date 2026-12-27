# The Daily Brief: video maker

You write (or let the agents write) one `script.md`. The engine turns it into a 16:9 YouTube video, a 9:16 Short, and an upload kit:
- title
- description with picture credits
- tags
- chapters
- thumbnail

Everything runs on this PC. Engine details are in `video-engine/README.md`. The script format is in `video-engine/docs/master-script.md`.

All commands below run from **this folder** (`latestvids/`), not from `video-engine/`.

---

## Publish a finished video

`bin/publish` opens a page to review, choose platforms, approve and upload (Google Drive, YouTube, Shorts, Instagram). Setup and format: [docs/publishing-setup.md](docs/publishing-setup.md).

## 0. Before every run (the PC restarts when overloaded)

```bash
uptime                                            # 1-minute load over 5? wait
pgrep -af "chrome --headless|ffmpeg|tts.py|video-maker"   # leftovers from an old run? stop them
```

Run one render at a time and keep `--workers 2`. Use 1 if the PC is busy.

Once, after pulling new code, run `cd video-engine && npm run build && cd ..`. The CLI runs the built copy in `video-engine/dist`, so old code keeps running until you rebuild.

## 1. Make a new video from a script (the normal way)

1. **Make the run folder and the script.**
   ```bash
   mkdir -p ~/Videos/my-topic-2026-12-18
   cp video-engine/docs/script-template.md ~/Videos/my-topic-2026-12-18/script.md
   ```
   Fill it in. The rules are in `video-engine/docs/master-script.md`. Every line needs a picture number `[n]`. Fill in `original:` (what this video adds) and `anchors:` (the famous faces people search for).
   Or let the agent team write it (section 5).

2. **Pictures.** You can supply them three ways:
   - Put your own files in `~/Videos/my-topic-2026-12-18/images/` as `1.jpg`, `2.jpg`, and so on.
   - List links or search terms under `# IMAGES` in the script.
   - Let the engine auto-pick open-licence pictures.

   Your own files always win. Auto picks go to `images/auto/`, and each one's credit goes in `images/README.txt` and the description. Credits are **never** shown on screen.

3. **Quick look first (no mp4, a few minutes):**
   ```bash
   nice -n 10 node bin/video-maker --script ~/Videos/my-topic-2026-12-18/script.md --preview-only --workers 2
   ```
   Open `~/Videos/my-topic-2026-12-18/en/index.html` in a browser and scrub through. Fix the script or pictures and run again.

4. **Render the long video and the Short:**
   ```bash
   nice -n 10 node bin/video-maker --script ~/Videos/my-topic-2026-12-18/script.md --format long,short --workers 2
   ```
   This writes:
   - the long video to `en/video.mp4` and its upload kit to `en/upload/`;
   - the Short to `en-short/video.mp4`.

   Before uploading, read the WARN lines at the end, and `needs.json`.

   The voice is **Ava** by default. If the online voice fails, the edition is re-voiced with the local **jean** voice. Use `--voice-en andrew` for the other good one.

## 2. Same pictures, new look (remake a video)

A run folder keeps everything it made: `brief.json`, `images/`, the voice, and finished chunks in `.resume/`. A re-run reuses what didn't change, so a remake costs only the render.

| You want | Command |
| --- | --- |
| Another template, same pictures and words | `node bin/video-maker --brief ~/Videos/<run>/brief.json --template trailer --format long` |
| Same template, different layout, order and motion | add `--variant 2` (any word or number; each one is a different look) |
| New voice, same everything else | `--voice-en andrew` |
| Fetch the auto pictures again | `--refresh-images` (your own `images/1.jpg` … are never touched) |
| Change words | edit `script.md` and run with `--script` again (only the changed parts are redone) |

Movie templates differ in **layout**, not just colour:
- `trailer`: letterboxed trailer, countdown, chapter cards
- `premiere`: cinema stage
- `streamer`: streaming app
- `comic`: comic panels

`marquee`, `binge` and `faceoff` are premiere's set re-dressed. `node bin/video-maker --help` lists every template.

**Every render writes `en/video.mp4`, so a remake overwrites the last one.** Rename the old one first, for example:
```bash
mv ~/Videos/<run>/en/video.mp4 ~/Videos/<run>/en/video_premiere.mp4
```

## 3. If it is stuck or crashed

1. **See where it stopped:** `node bin/video-maker status ~/Videos/<run>`. It reads `status.json` and tells you the stage, what it needs, and the command to continue.
2. **Just run the same command again.** Every stage is keyed by its inputs. Pictures, voice and finished 10-second video chunks (`.resume/`) are reused, so it picks up near where it died.
3. **The PC froze or restarted:**
   - check for leftovers with `pgrep -af "chrome --headless|ffmpeg"` and stop them (`pkill -f "chrome --headless"`);
   - run again with `--workers 1`.
4. **No progress for more than 10 minutes:**
   - look at the last lines of the log you started it with, or `status.json` → `stage`;
   - a stuck voice step usually means the internet or the edge voice is down. Run with `--voice-en jean`, which is local.
5. **The video looks right but won't re-render** ("is up to date"): delete `en/.resume` to force it.
6. **A picture is wrong:** put the right one in `images/<n>.jpg` and run again. Only the frames that use it change.
7. **Check the setup:** `node bin/video-maker doctor`.

## 4. Check before uploading

Nothing uploads automatically. The checks below run during every render.

| Check | What it looks for | If it fails |
| --- | --- | --- |
| Layout check | overlaps and clipped text | re-rolls the style up to 2 times, then WARNs |
| Voice listen-back (`voice/report.json`) | Whisper hears each line against the script and flags dropped, extra or doubled words | WARN |
| Originality and famous-face checks | — | WARN (set `BRIEF_STRICT_ORIGINAL=1` to make them stop the run) |

Watch the video once. Then run `node bin/video-maker package ~/Videos/<run>` and open **`upload/PUBLISH.md`**: one page for publishing by hand, with every title, description, tag list, pinned comment and Instagram caption in its own copy block, the files to upload, the YouTube Studio settings to pick, and every item that needs your attention. It is rewritten each time `package` runs, so make final edits where you paste.

To publish without copy-pasting (after the one-time setup in [docs/publishing-setup.md](docs/publishing-setup.md)):

```bash
node bin/video-maker review-publish ~/Videos/<run>     # review page on http://127.0.0.1:8765: edit, tick every warning, approve
node bin/video-maker approve ~/Videos/<run>            # or approve in the terminal (type the run name)
node bin/video-maker publish ~/Videos/<run> --dry-run  # all checks, nothing uploaded
node bin/video-maker publish ~/Videos/<run>            # Drive backup → YouTube long → YouTube Short → Instagram Reel
node bin/video-maker publish-status ~/Videos/<run>     # links, failures, what is left to do by hand
```

Nothing uploads without your approval of that exact run. Approval lasts 48 hours and any change to a file or text cancels it. A rerun never uploads a destination twice (`publish/receipt.json`); `--resume` continues a stopped run; `--only youtube` limits it to one platform.

## 5. The agent team (how a video is made professionally)

The main Claude session runs a team of subagents (`.claude/agents/`; the workflow is the `produce-video` skill). Each agent writes one file in the run folder, and the next agent reads only that file:

| Step | Agent | Model | Writes |
| --- | --- | --- | --- |
| 1 | trend-scout (browses with BrowserOS neo) | Sonnet | `topics.json`: what people search and watch now |
| 2 | researcher | Sonnet | `facts.json`: dated, sourced facts; `known` marks what everyone already knows |
| 3 | script-writer | Opus | `script.md` → **you review it; nothing renders until you say go** |
| 4 | image-puller | Sonnet | `# IMAGES` + `images/manifest.json` (open licences only) |
| 5–6 | render-runner | Haiku | runs the command above, watches load and logs, resumes once on a crash |
| 7 | qa-reviewer | Opus | `qa/report.md`: stills checked for credits on screen, empty boxes, overlaps, cramped words |
| 8 | publisher | Sonnet | `upload/*.json` + `upload/PUBLISH.md`: final title, description and tags (uploads nothing; publishing is the owner's step below) |

Shared rules for all agents are in `video-engine/docs/agent-rules.md`. Progress is logged in `<run>/agents.json`.

BrowserOS neo must be running. Its MCP server is at `http://127.0.0.1:9010/mcp`.

## 6. Where things are

```
bin/video-maker                 the CLI
video-engine/src/               pipeline (TypeScript → dist/)
video-engine/template/themes/   one folder per template (theme.json / theme.css / theme.js)
video-engine/python/            voice workers, voice check, research helpers
video-engine/docs/              script format, voice guide, agent rules
.claude/skills/ .claude/agents/ instructions for Claude sessions and subagents
PENDING.md                      what is waiting on your review or decision
```
