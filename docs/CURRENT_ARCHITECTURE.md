# Current architecture (Phase 0 audit, 2026-12-18)

Audited at commit `0e76194` on `main` (35 commits; only remote branch `origin/main`). Working tree was clean except
`.claude/skills/produce-video/SKILL.md`, which a parallel agent is editing this session. Everything below is read from
the code; where docs disagree with the code, the code wins and the disagreement is listed in §8.

## 1. Entry points

| Entry | What it does |
|---|---|
| `bin/video-maker` | 2-line shim: `require("../video-engine/dist/index.js")`. Runs the **built** copy. |
| `video-engine/src/index.ts` | Hand-rolled argv parser. Subcommands: `make` (default), `doctor`, `status <run>`, `stills <ed> t…`, `validate <brief>`. Calls `run()` in `pipeline.ts`. |
| `setup.sh` | `npm install`, `npx tsc`, engine venv `video-engine/.venv` from `python/requirements.txt`, `doctor`. |
| `setup-english-voice.sh` / `setup-hindi-voice.sh` / `setup-hinglish.sh` | Optional local models into `~/.local/share/daily-brief/{english-voice,veena,llm}`. |
| `.claude/agents/*.md` + `.claude/skills/produce-video` | Agent team that writes the contract files (`topics.json`, `facts.json`, `script.md`, …) then calls the CLI. |

Three input modes in `run()` (`video-engine/src/pipeline.ts`):

1. `--script RUN/script.md` (preferred): `loadScript()` → optional `research()` once (cached as `research.json`,
   `brief.draft.json`) → `applyScript(script, draft, "long"|"short")` → `brief.json`, `brief.short.json`. **English only;
   this path never calls `toHindi()`.**
2. `--brief RUN/brief*.json`: re-render a (hand-edited) brief; `makeShort()` cuts Shorts/Reels from a long brief.
3. `--topic "X"`: `research()` → `writeBrief()` → `toHindi()` (default `--lang both`) → editions for long/short/reel.

## 2. Stage flow (one `video-maker` process, strictly serial)

```
beGentle() + cleanLeftovers()                      src/health.ts (nice 10, ionice idle, kill orphan brief-chrome-*)
research()            → research.json              src/research.ts (Google News RSS, Bing RSS, Yahoo, DDG, Wikidata via profile.ts)
writeBrief()/applyScript() → brief*.json           src/brief.ts, src/script.ts, src/category.ts, src/style.ts
toHindi()             → brief.hi*.json             src/translate.ts (translate.googleapis.com gtx) + src/hinglish.ts (local llama-server, optional)
checkOriginality()/checkAnchors()  (script only)   src/script-checks.ts — WARN unless BRIEF_STRICT_ORIGINAL=1
resolveImages()       → images/auto/, licenses.json, README.txt   src/images.ts → python/ingest.py (Openverse, Wikimedia Commons)
validateBrief()       → python/schema.py (pydantic)
per edition: renderEdition()                       src/pipeline.ts
  synthesize()        → <ed>/voice/*.wav, cache.json, provider.json   src/voice.ts → python/tts.py (director.ts groups/prosody)
  checkVoice()        → <ed>/voice/report.json     python/voice_check.py (faster-whisper; skipped if not installed)
  buildTimeline()     → <ed>/timeline.json         src/schedule.ts (audio-led: clip durations drive the timeline)
  writeProject()      → <ed>/index.html, data.js, theme.*, kit.js, engine.js   src/project.ts + template/
  inspect()           → <ed>/stills/*.png, qa.json (window.__qa layout check), cues   src/capture.ts (headless Chromium via CDP)
     re-roll style up to BRIEF_QA_RETRIES (2) times when layout issues are found (makeStyle)
  soundDesign() + mixAudio() → <ed>/sound.json, audio.m4a (two-pass loudnorm −14 LUFS / −1 dBTP, AAC 192k)   src/sounddesign.ts, src/audio.ts
  makeThumbnails()    → thumbnail.jpg, -b, -c      src/thumbs.ts (fallback: ffmpeg still)
  youtubeMeta()       → youtube.json, title.txt, titles.txt, description.txt, tags.txt   src/youtube.ts
  renderFrames()      → .resume/frames-<hash>/chunk_NNNN.mp4 → concat → mux → <ed>/video.mp4   src/capture.ts
```

Editions/folders: `en/`, `en-short/`, `en-reel/`, `hi/`, `hi-short/`, `hi-reel/` (name = `lang` or `lang-format`).
Vertical editions use the shared `template/themes/vertical` engine in the source template's skin unless the template is
in `OWN_VERTICAL` (`premiere, streamer, trader, broadcast, cover`; `pipeline.ts:262`, override `BRIEF_OWN_VERTICAL`).

## 3. Rendering

- Templates: 25 folders in `video-engine/template/themes/` (each `theme.json/css/js`) + `template/core/{base.css,engine.js,kit.js}`.
  Lists in `src/brief.ts` (`LEGACY_TEMPLATES`, `CATEGORY_TEMPLATES`, `GENRE_TEMPLATES`, `TEMPLATES`, `READY_TEMPLATES`);
  genre rotation in `src/script.ts` `GENRE_TEMPLATES` + `scriptTemplate()` skipping the last 3 runs' templates (`recentTemplates()`).
- All motion is 2D HTML/CSS/JS seeked per frame (`window.__seek`), mascot host "Pip" (`index.ts` `host: o.host || "Pip"`). No 3D/GPU code.
- `renderFrames()` (`capture.ts:224`): N headless Chromium workers, each pipes JPEG screenshots into its own
  `ffmpeg -c:v libx264 -preset medium -crf 17` per **10-second chunk**; chunks are written `.part.mp4` then `renameSync`'d,
  so a crash only loses in-flight chunks. Final `concat` + mux with `audio.m4a` (`-c copy`).
- Default Chromium flags include `--enable-gpu --ignore-gpu-blocklist` (`capture.ts:45`, override `BRIEF_CHROME_FLAGS`).
- Workers: CLI default 2 (`index.ts`), clamped by `safeWorkers()` = min(asked, ⌊(memAvail−3)/1.2⌋, ⌊cpus/3⌋).

## 4. Voice: what actually runs (honest answer)

| Lang | Code default | Engine | Where it runs | Installed on this machine? |
|---|---|---|---|---|
| EN | `ava` = `en-US-AvaMultilingualNeural` (`voice.ts` `EN_VOICES`, `resolveVoice()`, `index.ts` default) | edge-tts 7.4.2 (`tts.py` `edge_group`, 96 kbps hack `_hq_module()`) | **Microsoft cloud** (unofficial Edge read-aloud endpoint) | yes (system `python3`) |
| EN fallback | `jean` (Kyutai Pocket TTS, CC BY 4.0) when edge fails (`synthesize()` catch) | `python/voice_worker.py` in `~/.local/share/daily-brief/english-voice/venv` | local CPU, ~1.2 GB RAM | **no** (`~/.local/share/daily-brief` absent) |
| EN option | `af_heart` (Kokoro-82M ONNX) | `voice_worker.py kokoro` | local CPU | **no** |
| HI | `veena` (maya-research/Veena 3B GGUF via llama-server, voice `kavya`) — `providerFor("hi")` | `python/veena_worker.py` | local CPU, ~3 GB RAM | **no → `providerFor` throws** unless `TTS_PROVIDER_HI=edge` |
| HI forced | `hi-IN-MadhurNeural` (edge) via `TTS_PROVIDER_HI=edge` | edge-tts | cloud | yes |

So **the voice that works today is the cloud edge-tts voice**, not a local model. The only local voices the code supports
(Pocket TTS, Kokoro, Veena) are not installed here; `checkVoice()` is also skipped (no faster-whisper). The Dune run's
`voice/cache.json` sigs confirm it was voiced with edge `en-US-AndrewMultilingualNeural` and `hi-IN-MadhurNeural`
(engine version 2). Voice caching: `voice/cache.json` keyed by `[ENGINE_VERSION(7), provider, voice, rate, pitch, volume,
pauseScale, group lines]`; a changed line re-voices only its group; deleting one entry re-voices that line's group.

## 5. Durable state that exists today

- `RUN/status.json` + `RUN/needs.json` (`src/state.ts` `RunState`): stage states `pending|running|done|skipped|failed`,
  per-edition `outputs`, the exact `command`, `pid`; `video-maker status <run>` reads it and prints the resume command.
- `RUN/<ed>/.resume/{check,audio,thumbs,video}.json`: SHA-1 keys (`projectKey()`, `hashOf()`, `voiceSig()`) that make
  check/audio/thumbnail/render idempotent; `frames-<key>/chunk_*.mp4` for crash resume.
- Translation cache `RUN/.translate-cache.json` (+ `.hinglish.json`), image licences `RUN/images/auto/licenses.json`.
- Agent log `RUN/agents.json` (convention in `video-engine/docs/agent-rules.md`, not written by the engine).

## 6. Tests

None. No test directory, no `*.test.*`, `package.json` has only `build`/`create` scripts. Validation is runtime only:
`python/schema.py` (brief), `inspect()` layout QA, `voice_check.py`, `qa-reviewer` agent. `tsc` is the only static check.

## 7. Run folders on this machine (`~/Videos/`)

`avengers-doomsday-2026-12-16`, `avengers-v2-demo`, `dune-part-three-2026-12-16`, `king-avengers-audience-2026-12-16`,
`king-movie`, `_test-voice`, `_test-voice-hi`. **`avengers-doomsday-know-before-2026-12-18` and
`avengers-doomsday-2026-12-18` referenced in `PENDING.md` (7a, 1, 14) are not on this machine**, and the skills describe
a different PC (i7-12700T) — recent work was done on another clone.

**Dune (`~/Videos/dune-part-three-2026-12-16/`)**: `status.json` still says `state: running`, `stage: render:en` (5 599
frames, started 2026-12-16T19:10:58Z) — the EN Dec-17 re-render was interrupted. `en/video.mp4` (186.6 s) is the
18:22 Dec-16 render and is older than `en/audio.m4a` (19:10), so it does not match the redated `brief.json`. `en-short`,
`hi`, `hi-short` mp4s exist (58.97 s / 227.43 s / 53.77 s). No `.resume/` folders (run predates chunk resume), so the EN
re-render restarts from frame 0. Re-running with current code will **re-voice everything** (cache sig engine version
2 → 7, and the default voice changed Andrew → Ava) and **Hindi will throw** (no Veena) unless `TTS_PROVIDER_HI=edge`.
18 `IMAGE CHECK` items remain in `needs.json`. Hand tools: `tools/derive.js`, `tools/redate.py`.

## 8. Drift between docs and code (fragile spots)

1. `video-engine/dist/` was built 2026-12-16 18:01 and lacks `script.js`, `script-checks.js`, `health.js`, `hinglish.js`
   → the CLI on this machine runs pre-master-script code until `cd video-engine && npx tsc -p .`.
2. `.claude/skills/daily-brief-producer/SKILL.md` says Hindi is paused and `--hindi` re-enables it; code has
   `HINDI_PAUSED = false`, default `--lang both`, and no `--hindi` flag is parsed (`index.ts`).
3. `.claude/skills/video-audio/SKILL.md` §2b documents a Hindi provider `indus` + `python/indus_worker.py`; neither
   exists. `tts.py` `PROVIDERS = {edge, veena, pocket, kokoro}`; `setup-hindi-voice.sh` installs Veena.
4. Skills state the PC is an i7-12700T / 20 threads / ~30 GB; this machine is an i5-11300H / 8 threads / 7.6 GB.
5. `video-engine/AGENT.md` (intro) says voices come "from the free edge-tts service"; the `providerFor()` comment in
   `voice.ts` says English uses local Pocket TTS by default; the code default is edge `ava` (`resolveVoice()`).
6. `README.md` "Every render writes `en/video.mp4`, so a remake overwrites the last one" — prior outputs are overwritten.
7. Lock `~/.video-maker.lock` exists only as an agent convention (`agent-rules.md`, `render-runner.md`); the engine
   never takes or checks it.
