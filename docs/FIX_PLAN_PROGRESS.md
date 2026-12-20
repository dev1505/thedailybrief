# Fix plan progress

Plan: docs/FIX_PLAN.md. Brief: docs/FIX_PLAN_BRIEF.md. Each step appends its section below.

## Mascot sketches (plan: "Mascot > Redesign", the 3 sketches for the owner's approval)

Built (only new files, the engine and templates are unchanged):
- `video-engine/template/mascot/sketches/build.mjs`: the generator. `node video-engine/template/mascot/sketches/build.mjs` rewrites every pose SVG and `sheet.html`.
- `video-engine/template/mascot/sketches/{bubble,owl,bot}/<pose>.svg`: 3 concepts × 9 poses (neutral, talking, point-left, point-right, shocked, laughing, thinking, thumbs-up, facepalm), 27 files.
- `video-engine/template/mascot/sketches/sheet.html` + `sheet.png` (2000×1440): the comparison sheet. Rendered with the system `chromium --headless=new --screenshot`, one page, closed straight after.

Rig, the same in every file: `character > body, head > (head-shape, eye-l > pupil-l, eye-r > pupil-r, brow-l, brow-r, mouth > mouth-closed + mouth-open), arm-l, arm-r`.
- `-l`/`-r` mean screen left/right.
- Each group has `data-pivot="x y"` (head: neck, arm: shoulder, eye: centre). `data-look` sits on the pupils.
- Both mouth shapes are in every pose; the one that isn't shown has `visibility="hidden"`, so loudness can flip them.
- viewBox is 240×260 for all poses.

Colours: the current owl's palette from `kit.js` (MASCOT_COLORS): blue #2f62e6, yellow #ffd24d / amber #ffb020, ink #1b1916, plus white eyes. The owl also uses light blue #dbe5ff.

Checked:
- All 15 part ids are present in all 27 files, and every file parses as XML.
- I looked at the sheet PNG and fixed what read badly:
  - pointing hands were cut off at the tile edge;
  - the owl's ear tufts read as cat ears;
  - the bot's antenna and the legs of the bot and the bubble were black and vanished on the dark background;
  - the facepalm hand was too small.
- At 64 px all three still show two eyes with pupils, on light and on dark.

Not done (out of scope): building the chosen character into `kit.js`, lip-sync, the motion paths and the mascot checks. **Owner decision needed: pick A (Bubbo), B (Gyani) or C (Tikku).**

## Step 1 "Checks first" (design-check) and step 5 "No sources"

### Commands
- `node bin/video-maker design-check RUN [--edition en|en-short|hi|hi-short]` (comma list allowed). Writes `RUN/<ed>/design-check.json`, `RUN/<ed>/design.json` (fingerprint) and `RUN/qa/design-check.md` (the page to read). It takes the render lock itself and refuses while a render holds it; it waits for 2 GB free memory; Python runs under `nice -n 10`.
- `node bin/video-maker qa RUN` now runs design-check first for every edition with a `video.mp4` whose result is missing or older than its `data.js`/video (`--no-design` skips it). The QA gate adds `visual:design:<ed>`: FAIL when the result is missing, stale or has any FAIL; REVIEW when something is NOT-MEASURABLE. So a design FAIL blocks "ready".
- Python helper: `video-engine/python/.venv` (installed with `~/.local/bin/uv pip install -r video-engine/python/requirements-vision.txt`: opencv-python-headless, numpy; no torch). Face model `video-engine/python/models/face_detection_yunet_2023mar.onnx` (YuNet, MIT; OpenCV 5 has no Haar files). `design_check.py` exits 2 with a clear message if the venv, cv2, numpy or the model is missing; the check then FAILs, it never passes silently.

### Files
- New: `video-engine/src/designcheck.ts`, `video-engine/src/sourcenames.ts`, `video-engine/python/design_check.py`, `video-engine/python/requirements-vision.txt`, `video-engine/template/core/designprobe.js`, `video-engine/config/design-gates.json` (every threshold), `video-engine/test/designcheck.test.mjs`.
- Changed: `src/index.ts` (command, qa hook), `src/qagate.ts`, `src/pipeline.ts` (`stillPlan()` exported; script step stops on source names, `BRIEF_ALLOW_SOURCE_NAMES=1` skips), `src/evidence.ts` (`readScript`/`scriptSourceHits`; `check-facts` lists `source_named` FAILs), `src/thumbs.ts` (writes `thumbnails.json` = which picture each thumbnail used), `src/project.ts` (`onScreen()`), `src/brief.ts` (`hero` field; research narration no longer names outlets: "Reports say…", "N news sites ran it"), `src/script.ts` (`hero:`; no "Sources:" default description), `src/youtube.ts` + `src/packaging.ts` (description), `template/core/kit.js` + 17 themes (outlet chips, "Sources" stickies/rows, "Reporting" credit, "source · ago" lines), `docs/MASTER_SPEC.md` §11.4, `video-engine/docs/master-script.md` (`hero:` + no source names), `.claude/agents/{script-writer,publisher,researcher}.md`, `.gitignore` (`video-engine/python/.venv/`).

### How each check measures (all numbers in `config/design-gates.json`)
- Stills: the engine's own still list plus the middle of each spoken line (max 32 long / 24 Short), then a 0.5 s sweep for the mascot and hero. Each still is shot twice: as rendered and with all glyphs transparent (text-hidden).
- Overlap: DOM text boxes vs YuNet face boxes (score ≥ 0.75) and vs the centre 50% of each picture. A picture counts only when it is really visible: ≥ 25% of its 4×4 tiles correlate (NCC ≥ 0.5) with the file at the shown size; blurred backdrop copies are skipped.
- Centring / safe areas (9:16): text rows and the mascot; 2% / 20 px; nothing below y = 1650 or in the right 140 px from y = 900.
- Contrast: pixels that change between the two shots = text colour; the background is the text-hidden frame under the box at the percentile nearest the text colour; WCAG ratio ≥ 4.5.
- Brightness: mean grey ≥ 25%. Sharpness: (Laplacian var / grey var) on screen ÷ the same for the file at the shown size, over visible tiles, ≥ 0.3. Backdrop: a picture blurred ≥ 8 px covering > 50% of the frame fails. Font: rendered px (CSS × transforms) ≥ 42 (9:16) / 36 (16:9).
- Mascot: drawn parts only (no halo/rings), height share; static = centre moves < 3% of the diagonal with the same pose; position = 10% grid cell share; hard-coded = `host/pip/….place(` calls in the edition's theme.js + kit.js not going through `K.mascotSpot`/solver.
- Hero: `hero:` in script.md, else the title before " vs "/":" (marked inferred); pictures from the given numbers, `images/hero.*` or manifest subjects. Counts when a sharp, half-opaque hero picture shows ≥ 5% of the frame.
- Sources: built-in list + outlets from facts.json (names, "Outlet: …" titles, news/tracker domains; not tier 1–2 primary sources, not platforms, not words in topic/hero/anchors) searched in the script, captions, still texts and the page data.
- Fingerprint: 6 parts (kits, background, mascot motion, transitions, fonts, hook) vs the last 5 runs of the same format (their design.json, else derived from their files).

### King run (~/Videos/king-vs-hollywood-holiday-2026-12-19), measured 2026-12-19, stills only (no mp4 rendered). "Before" = this; no "after" yet: the fixes are steps 2–7 and need a re-render.
| Check | en-short | en (long) | Threshold |
|---|---|---|---|
| overlap.face | FAIL 43% of a face | FAIL 100% | ≤ 2 px |
| overlap.picture | FAIL 41% of a centre | FAIL 87% (07-slide "-45.3%") | ≤ 2 px |
| centring | FAIL 81 rows; number card "-45.3%" 18.7% off, mascot 3.2% off | n/a | 2% / 20 px |
| safe-areas | FAIL 6 boxes | n/a | y < 1650, right 140 px |
| contrast | FAIL worst 1.4:1, 18/88 | FAIL worst 1.34:1, 95/433 | 4.5:1 |
| brightness | FAIL darkest 12%, 8/21 | FAIL darkest 5%, 26/32 | ≥ 25% |
| sharpness | FAIL 0.205 (darkened 21.jpg), 2/10 | PASS lowest 0.504 | ≥ 0.3 |
| backdrop | FAIL 100% of frame, 14 stills | FAIL 1 still | ≤ 50% |
| font | FAIL 22 px, 44 boxes | FAIL 13.4 px, 349 boxes | 42 / 36 px |
| mascot.size / target | FAIL median 8.5% | FAIL median 8.7% | ≥ 12%; 18% / 15% |
| mascot.face | NOT-MEASURABLE (no face part) | NOT-MEASURABLE | — |
| mascot.static | FAIL 14.5 s | FAIL 38 s | 5 / 8 s |
| mascot.position | FAIL 57% one cell | FAIL 81% (PIP corner x 90–100%, y 80–90%) | ≤ 30% |
| mascot.hardcoded | FAIL 2 (140 in 24 template files) | FAIL 7 | 0 |
| hero (identified/first/share/thumbnail) | FAIL ×4: no King picture; thumbnail shows auto/1.jpg | FAIL ×4 | picture, ≤ 5 s, ≥ 40%, in thumbnail |
| sources | PASS 0 of 71 names | PASS | 0 |
| gaps | FAIL gaps.json missing | FAIL | — |
| fingerprint | FAIL 2 of 6 differ | PASS 4 of 6 | ≥ 4 of 6 |
| kits.count / share | FAIL 1, 100% | FAIL 1, 100% | ≥ 2 / ≥ 3, ≤ 35% |

Owner issues caught. Short: number card, caption and mascot left of centre (centring); background blurred and dark (backdrop, brightness); caption over a picture (overlap); mascot a small icon (mascot.size). Long: frame too dark (brightness); spotlight and big number over a picture (overlap.picture, contrast); grey-on-grey text (contrast); no King poster (hero); PIP mascot fixed in a corner (mascot.position/static). The spotlight cone itself is not a separate element; it shows up as darkness, low contrast and a covered picture.

### Contracts for later steps
- Step 2 (gaps): write `<ed>/voice/gaps.json` (or `RUN/voice/gaps.json`) as `{"gaps":[{"kind":"sentence","line":"<line id>","planned_ms":N,"measured_ms":N}]}`. design-check FAILs a sentence gap < 300 ms or > 80 ms off plan.
- Step 6 (mascot): the face part must carry `data-part="face"` (any element matching `[data-part~="face"]` inside `.mascot`); then mascot.face is measured (visible, unclipped, not covered). Positions must come through `K.mascotSpot(...)` or a function with "solver"/"spot(" in the call: other `.place(` calls count as hard-coded.
- Step 7 (scene kits): when `template/scenes/` exists, each timeline block's `blk.kit` names its kit; kits.count/share and the fingerprint read it.
- Thumbnails: `thumbs.ts` writes `<ed>/thumbnails.json` [{file, slot, picture}]; hero.thumbnail reads it (old runs: the same slot choice recomputed).

### Step 5 done
- The page never gets an outlet name: `onScreen()` empties every source/publisher/outlet/via field, `sources`, `refs` and the description; templates hide empty outlet chips, the "Sources" sticky/row and the "Reporting" credit, and show only "2h ago" where they showed "Outlet · 2h ago".
- The description ends with one Image credits block (picture licences, then the voice licence); no news sources. The 5000-byte limit and the credit-completeness check are unchanged; `package` adds a "description sources" FAIL when a description (e.g. the publisher's `final`) names an outlet. News sources stay in the kit's `sources[]` for the owner.
- The script step stops on a source name; `check-facts` lists them. The older Doomsday scripts would now stop (know-before names Sacnilk, Deadline, Rotten Tomatoes; doomsday-vs-dune3 names Metacritic).

### Tests
`npx tsc -p .` clean; `npm test` 70/70 (6 new in designcheck.test.mjs, 2 changed/new in packaging.test.mjs). The King data.js was built before the source strip; it is not rebuilt (no render in this step).

### Not done / owner decisions
- No King picture exists in the run, so hero fails: add `hero: King | <numbers>` to script.md and a licensed King poster/still (owner to confirm the licence; posters are usually not openly licensed).
- Thresholds not in the plan, added and marked in design-gates.json: backdrop (blur ≥ 8 px over > 50%), min_visible_tiles 0.25, sharpness floor 0.3 (calibrated: good pictures measured 0.5–1.55, the darkened one 0.2). Owner may tune.
- Font minimum 42/36 px fails small credit chips and labels everywhere (349 boxes on the long video); decide whether licence credit chips are exempt.
- The Hindi editions were not checked (the hi/ render was stopped on purpose).

## Step 2 "Voice: sentence gaps as a hard gate" (2026-12-19)

### How it works
- **Plan** (`config/design-gates.json → gaps`, documented in `video-engine/docs/master-script.md`): `.`/`।` 400 ms, `?` `!` 500, `…` 700, new scene ≥ 900, `,` 150, lone `~` pickup 75 (60–90), `[pause N]` overrides; `:` 300 / `;` 320 are the engine's old values (not plan numbers). Gate: a sentence or scene gap < 300 ms or > 80 ms off plan fails; max 2 redos. Plan logic: `src/gapplan.ts` (TS) = `python/gapcore.py` (audio).
- **Build** (`python/tts.py → perform`): edge (Ava EN, hi-IN-MadhurNeural HI, unchanged) speaks each paragraph. Every pause in it is found in the audio (`gapcore.assign_quiet`: each pause gets its own quiet stretch, edge WordBoundary only says where to look) and is cut to plan or filled with **room tone** (the voice's own quietest 120 ms, ping-ponged; a −72 dBFS noise floor when there is none). Between lines, `schedule.ts → placeMeasured` places each clip from its measured speech edges, so the line-to-line pause is exactly its plan. `audio.ts → roomBed` keeps the voice track off digital zero between placed lines.
- **Align** (`python/gaps.py align`, venv `video-engine/python/.venv`, `python/requirements-align.txt`): faster-whisper CPU int8, 2 threads, nice 10, one greedy pass, cached per clip in `voice/align-cache.json`. Models: EN `base.en` (better word edges than tiny.en, fast enough), HI `base` multilingual (the `.en` models can't hear Hindi; tiny mishears Hinglish; small+ is over the machine budget). Captions use the measured word times, moved out of pauses (`snapTokens`).
- **Measure + gate** (`src/gaps.ts → voiceWithGaps`, in `pipeline.ts` right after synthesis, before page/check/render): the voice track is put together as the timeline places it and every pause is measured → `<ed>/voice/gaps.json` (rows: key, kind, line, next, mark, planned_ms, measured_ms, at_s, confirmed-by-Whisper, gated, ok; plus `timeline_sig`), `gaps.md`, `gap-check.m4a` (3 tightest sentence joins, ~3 s around each, ~20 s). On a fail it redoes with corrections (`voice/gapfix.json`: inner pause → that paragraph is spoken again; between lines → placement), then throws "voice gaps FAILED … The render was not started."
- **Readers**: `gapStatus()` re-judges gaps.json from its numbers (never trusts its verdict) and FAILs it when it was measured for another timeline. Used by design-check (`gaps`, sentence + scene) and the QA gate (`audio:gaps:<ed>`). The step-1 contract shape still reads.
- **Command**: `video-maker voice-gaps RUN [--edition en,en-short] [--measure-only] [--voice-en ava]` = the voice step alone (holds the render lock, no page or render; it does not rewrite the edition's timeline.json). `--measure-only` measures the clips + timeline.json on disk into `voice/gaps.measured.{json,md}`.
- Script: a lone `~` → `pickups` / `pickupStart` / `pickupEnd` (`script.ts → pickupMarks`), removed from the text.

### King run, voice only (no render)
Before = the old clips + timeline.json (copied to the scratchpad and measured with `--measure-only`). After = `voice-gaps --edition en,en-short`: both passed on the first try, with no redo.

| | en before | en after | en-short before | en-short after |
|---|---|---|---|---|
| verdict | FAIL, 30 of 52 gated | PASS, 0 of 52 | FAIL, 10 of 19 | PASS, 0 of 19 |
| sentence gaps: n, min, median | 41, 20, 490 ms | 41, 380, 400 ms | 15, 410, 510 ms | 15, 390, 400 ms |
| sentence gaps under 300 / > 80 off plan | 4 / 22 | 0 / 0 | 0 / 8 | 0 / 0 |
| mean distance from plan (sentence) | 160 ms | 5 ms | 103 ms | 3 ms |
| scene gaps off plan | 8 of 11 | 0 of 11 | 2 of 4 | 0 of 4 |
| boundaries Whisper also heard | 84 / 91 | 89 / 91 | 24 / 27 | 27 / 27 |
| timeline length | 249.3 s | 240.3 s | 65.1 s | 62.0 s |

Tightest 5 sentence joins:
- en before: slide-1#5 20 ms, wave-2→wave-3 80 ms, slide-1→slide-2 90 ms, wave-p#1 ("Hmm…") 230 ms (plan 700), outro-1#7 430 ms.
- en after: slide-1#4 380 ms, then king-3#6, king-4→king-5, versus-1→versus-2 and versus-3#6 at 390 ms (all planned 400).
- en-short before: wave-t#0, king-t#0 and outro-1#6 at 410 ms, slide-t#0 430 ms, wave-1→wave-2 450 ms.
- en-short after: king-t#0 390 ms, then hook-1→hook-2, wave-t#0, wave-t→wave-1 and wave-1→wave-2 at 400 ms.

Before-plan caveat: the old timeline has no recorded per-line plan, so the title→first-line beats are planned at the mark length there.

Files: `en/voice/gaps.{json,md}`, `gap-check.m4a`, same for `en-short/`. The old voice dirs are backed up in the agent scratchpad. The run's en/ and en-short/ voice/ now hold the new clips. timeline.json, data.js and the mp4s are still the old ones, so design-check `gaps` correctly says "measured for another timeline". The next render rebuilds them from these clips.

### Not done / notes
- Commas are listed but not gated (plan). Unplanned: `:`/`;` clauses can read short (one 20–50 ms) where edge runs them on.
- Kids episodes go through the same pipeline, so they are now gated too and need the align venv.
- Hindi, measured on a scratch copy of hi/ (the run's hi/ was not touched and the interrupted render was not resumed). 41 of the joins end in "।".
  - Old clips: FAIL, 55 of 58 gated pauses fail. Sentence gaps: min 570 ms, median 670 ms, mean 353 ms off plan.
  - Re-voiced with edge Madhur through `voice-gaps`: PASS, 0 of 58. Sentence gaps: min 380 ms, median 400 ms, mean 4 ms off plan. 88 of 101 boundaries were confirmed by Whisper.
  - Whisper `base` writes Hinglish in Latin script, so only 299 of 545 words matched edge's Devanagari words. The other words keep edge's time. The pause itself is still measured in the audio.
- Tests: `npx tsc -p .` is clean. `npm test` passes 82/82 (12 new tests in test/gaps.test.mjs).

## Step 3 "Layout zones" (2026-12-19)

### What changed
- Zone numbers live in `video-engine/config/design-gates.json → zones` (short: top 0–220, picture 60–1020 × 220–1080, text 1080–1450 (max width 900, column 140–940), mascot 1450–1650, keep-clear bottom 1650+ and right strip x ≥ 940 from y 900; long: picture 80–1260 × 120–930 (≥ 45 %), text 1300–1840 × 120–730, mascot 1300–1840 × 760–1020, safe 60 px; font floors 42/36). `project.ts` puts them in data.js.
- kit.js: `K.zones(fmt)`, `K.freeRects(used,{format,area,min})`, `K.mascotSpot(used,{format,size,zone})`, `K.fontFloor()` (run by finalize; `K.fit` respects it; kids exempt), zone CSS variables `--z-*`. Credit chips are off, the dimmed cold-open background and photoScreen "back" mode are gone, the spotlight and shade layers are hidden.
- Vertical engine (all skins): a centred grid. The picture sits in the picture zone (sharp; the blur only on a second copy), and the text on a solid panel in the text zone. The chip is centred. Title cards, stamps and the CTA are solid. The owl sits at `K.mascotSpot` (540, 1550). Pops and slams are reduced to 1.08–1.15.
- Premiere and firstday 16:9:
  - The hook has the picture on the left and a solid cream text panel on the right.
  - The twist has the picture on the left (undimmed) and the text column on the right.
  - The cone, blackout, vignette, grain and beams are hidden.
  - Tickets use one row at 36 px.
  - The screen and background are lighter.
  - The outro text fades out before the curtains close.
  - The booth and owl moved from the bottom-left corner into the long mascot zone. Every `host.place` now comes from `K.mascotSpot`.
- Tests: `video-engine/test/zones.test.mjs` (7 tests). The video-templates skill documents the zones and their API.

### King run, preview-only (en, en-short), design-check before → after
| check | en before | en after | en-short before | en-short after |
|---|---|---|---|---|
| overlap.face | FAIL 100 % | PASS (14 faces) | FAIL 43 % | PASS (9) |
| overlap.picture | FAIL 87 %, 31 boxes | PASS | FAIL 41 %, 10 | PASS |
| centring | — | — | FAIL 81 rows, 26.9 % | PASS |
| safe-areas | — | — | FAIL 6 | FAIL 2 (hook caption reaches x=943, 3 px into the strip) |
| contrast | FAIL 1.34:1, 95/433 | PASS worst 4.83 | FAIL 1.4, 18/88 | PASS worst 4.68 |
| brightness | FAIL 5 %, 26/32 | FAIL 25 %, 1/32 (L-sec-2-king-3, at the line) | FAIL 12 %, 8/21 | PASS 29 % |
| sharpness | PASS | PASS 0.319 | FAIL 0.205 | PASS 0.632 |
| backdrop | FAIL 100 % | PASS 46 % | FAIL 100 % | PASS 40 % |
| font | FAIL 13.4 px | PASS 35.7 px | FAIL 22 px | PASS 41.8 px |
| mascot.hardcoded | FAIL 7 | PASS 0 | FAIL 2 | PASS 0 |
| sources | PASS | PASS | PASS | PASS |

Expected failures, left for later steps:
- mascot.size, static and position (step 6). Note that the 9:16 owl shrank to fit its 200 px zone, so the median is 6.8 %.
- hero.* (step 4).
- kits.* (step 7).
- gaps: "measured for another timeline". The timeline was rebuilt after step 2's voice, so the next voice step or render fixes it.

Stills: `~/Videos/king-vs-hollywood-holiday-2026-12-19/en/design-check/*.jpg` and `en-short/design-check/*.jpg`. The "before" stills were in the agent scratchpad, which was cleared, so they are lost.

### Not done
- en-short safe-areas: one hook caption row measures x=943. Padding and pop changes did not move it, so the element is still unidentified.
- en brightness: one still at 25 % (the dark King title-reveal picture).
- Premiere section pictures are about 30 % of the frame (the theatre screen is 1588×744). The 45 % share is reached only in the hook and twist. Kits (step 7) need to take over.
- The second-theme Short test (Doomsday copy, trailer skin) was started, but its scratch copy was lost with the scratchpad. Its "before" was FAIL on overlap, centring, backdrop and font. The "after" was not measured.
- tsc is clean. npm test passes 89/89.
