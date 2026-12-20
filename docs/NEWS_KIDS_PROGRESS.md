# News + Kids plans: progress

## News phase 1: §15 steps 1, 3, 4 (audit, typography, zones + recipes + layout check), 2026-12-20

### Built
- **Audit (step 1).** `docs/NEWS_PLAN_MAP.md` has one line per file: templates, kit/mascotDirector, base.css, the vertical engine, images, thumbs, packaging, design-check, and every run-folder write.
- **Config.** `video-engine/config/design-gates.json` gets four new blocks, all with plan numbers:
  - `recipes`: §5.2 long table with hero-right mirrored, common `brand` and `caption`, safe 96 px; the §10.2 Short "tower" zones and keep-clear bands; face-off not allowed in Shorts.
  - `text_fit`: §5.3 sizes, 4 px step, word limits, line heights.
  - `typography`: §6.3 ratios, §6.2 reveal 12 px / 250 ms.
  - `layout_check`: overlap 0 px, balance 2 %, Short centre ±10 px, flat colour 85 %.
  
  The file was re-serialised by JSON.stringify, so arrays are now one item per line. The values are unchanged.
- **Typography (step 3).**
  - Every negative `letter-spacing` in templates and thumbs.ts was set to 0.
  - Every `word-spacing` declaration was deleted, including base.css's global `:where(...) { word-spacing: 0.14em }`.
  - Every `-webkit-text-stroke` was deleted (comic theme, thumbs.ts).
  - Uppercase was dropped from trailer/fanpulse headline classes. `style.ts` no longer picks `titleCase: "upper"`.
  - The trailer `landWords` (scale + blur growth) now uses `K.revealWords` (opacity only).
  - `K.ready` stores `window.__fonts` (`document.fonts.check` per self-hosted face). `Browser.open` refuses to capture if any face failed.
- **Recipe API (kit.js)**, documented in `.claude/skills/video-templates/SKILL.md` under "Layout recipes…":
  - `K.recipe(name, fmt)` → `{zones:{image,image2,sign,pip,brand,caption|pip_walk}, centred, meta}`;
  - `K.recipes(fmt)`, `K.textSize`;
  - `K.zoneBox(parent, rcp, zone)` → `div[data-zone][data-recipe]` with overflow hidden;
  - `K.fitText(el, zone, "big"|"small")`: pref → min in 4 px steps; fails with `data-fit-fail`, never shrinks further;
  - `K.revealLine`, `K.revealWords`, `K.fontsCheck`.
  
  `project.ts layoutRecipes()` puts the config into `data.js` as `__DATA.layout`.
- **Layout check (step 4).** `src/layoutcheck.ts` + `designprobe.js __dp.layout()`, run as `node bin/video-maker check-layout RUN|EDITION_DIR [--edition …]`.
  - Frames: first, middle and last frame of every timeline block, plus the middle of every spoken line. Old templates change shots inside a block, so three frames alone missed almost every card.
  - It checks every §5.4 item plus §6.3. The full list is in the skill.
  - It writes a PASS/FAIL line per scene into `RUN/index.md → ## QA` between `<!-- layout-check:start/end -->`. Details, failing frames and `contact-sheet.html` go in `~/.cache/dailybrief/<run>/layout-check/`.
  - Exit code is 1 on FAIL.
  - `designprobe.js` fix: a gradient with see-through stops (`.tr-vign`) no longer hides the text under it. It used to hide the trailer's numerals from design-check too.
- **Fixture.** `video-engine/test/fixtures/recipes/` (theme.js, theme.css, build.mjs `OUT [--bad] [--font Face]`) is one scene per recipe, built only from the API. It is the reference for the Pip's Street phase.
- **Tests.** `video-engine/test/layout.test.mjs` has 12 tests:
  - plan numbers and the kit recipe maths;
  - a template scan with no negative tracking, word-spacing or text-stroke;
  - evaluateFrame cases: text on a picture (blurred too), Pip, caps, tracking, word gap, font, fit, safe area, empty zone, clipped poster, flat frame, Short centre/strip/bands, margins;
  - sceneTimes and upsertQa;
  - the real Chrome run of the fixture (good passes, `--bad` fails).

### Measured
- `npm test`: **101/101 pass** (was 89). `tsc` is clean.
- **Doomsday run as rendered** (`~/Videos/avengers-doomsday-know-before-2026-12-18`, trailer + vertical): `check-layout` **FAIL**.
  - en: 0/14 scenes pass. 44 of 106 frames have text over a picture (131 hits), e.g. "OVER ₹100 CRORE IN INDIA" on 1.jpg (196,321 px²) and "₹131.5 Cr" on blurred 8.jpg. Also safe-area 218, caps 203, font size 233, flat frames 19, Pip outside the safe area 104.
  - en-short: 0/5 scenes pass. 13 of 25 frames have text over a picture (73 hits); 122 off-centre.
- **The same Doomsday pages rebuilt on today's core** (a scratch copy; the run is untouched apart from index.md):
  - Text over pictures is unchanged: 44/106 frames. That is the trailer layout, which the next phase replaces.
  - Negative tracking 6 → 0. Font-size misses 233 → 64.
  - Word-gap fails 10 → 45. Removing the word-spacing hack exposed the narrow spaces of Clash and Text, as §6.1 predicts.
- **Recipe fixture.** en 7/7 scenes PASS, en-short 5/5 PASS, at 4 frames each. With `--bad` (sign moved onto the picture): FAIL, with `overlap.text-picture` in s1–s4 and balance in s5/s6.
- **Font faces through the §6.3 check** (fixture, every sign in one face):
  - Display, Serif and Satoshi pass.
  - Mono passes once the margins count the sign boards.
  - **Text fails** (word gap 0.191 em) and **Clash fails** (0.153 em) on small signs. The §4.5 font pairs should not use them for signs.

### Not done / gaps
- I did not touch the step-2 folder change (§13). Step 2 can move the line to wherever it decides.
  - check-layout writes into `index.md` (creating it if missing) and keeps everything else in `~/.cache/dailybrief/<run>/`. It created `index.md` in the Doomsday run folder.
- Old templates still have text on pictures, uppercase labels, and search-box "typing" prompts (canvas, keynote, atlas, timeline, broadcast, magazine, social, expo). Those re-flow their own input box. The plan replaces those templates rather than repairing them.
- I did not run check-layout on the King run, because the brief allowed either run and Doomsday was used.
- "All four outputs": the command checks every built edition on disk. The Doomsday run has no hi editions.
- No contact-sheet *image*: failing frames are JPEGs plus an HTML grid in the cache, with no image library added.
- `qa`/render gating is not wired yet: check-layout does not block a render by itself. The §12 gate is step 11.

### Owner decisions needed
1. The §5.3 small-sign minimum for long videos is 32 px, but the step-3 font floor is 36 px. Fitted signs follow the plan (32) and opt out of the floor. Keep 32, or raise `text_fit.long.small.min` to 36?
2. The plan's own zones touch each other in places:
   - face-off: the pip zone 860–1060 × 700–940 overlaps the image (x ≤ 880) and the vs board (y ≥ 840);
   - Shorts: the sign and image zones (x up to 990) reach into the right button strip (x ≥ 960 from y 900).
   
   I kept the numbers. The check measures the drawn elements: Pip goes in the free part through `K.mascotSpot`, and sign text is padded 30 px in Shorts.

## Phase 2 — Pip's Street + Pip's Tower + seeded theme generator (news plan §15 steps 5, 6, 8) — 2026-12-20

**Built**
- `video-engine/template/themes/street/{theme.js,theme.css}` — one continuous street (16:9) / tower of floors (9:16). Stations = timeline blocks (boot/intro/workspace/prep/board merged into one "promise" pip-talk station). Recipes used: hero-left/right (alternating), poster-case (tall pictures), counter (stats → flip tiles), pip-talk (coming-up list), reaction-wall (3 takeaway cards). Camera pans 1.2–1.6 s ease-in-out at each block start; far/mid parallax; ≤4 % push-in inside the frame (picture always whole, contain + its own blurred copy inside the zone). Six world kits drawn as SVG: stadium (gates / fanzone; stands, floodlights, big screen on truss, scoreboard, crowd), cinema + boxoffice (façade, bulb marquees), market (awnings, string lights, arrow ticker), workshop (glass fronts, neon), square (clock tower, noticeboard). Time of day: dawn/noon/golden/dusk/night/rain-night. Sign styles wood/enamel/neon/led/chalk/paper. Ambient life by hooks (fans bob, bulbs chase, windows flicker, birds; tram/flock/rain on pan transitions). Text only on boards. In the tower the stations scroll inside a view starting at y=220 (top band = brand only); a floor's picture fades in only after the camera settles.
- `template/core/kit.js`: `K.pipActor` (the existing pixel owl: SHAPES.owl, MASCOT_COLORS, round dots r=0.43 cell, two-tone checker) with poses idle, look-l/r, blink, walk1/walk3 (4-frame cycle with idle), point-l/r, cheer, wave-a/b, surprised (+"!"), think (+"?"), hold-sign (pixel placard, no text), sit (on a plank); outfits cricketcap/popcorn/tie/headphones/scarf/none; beak opens with narration. `K.pipDirector` — deterministic §9.3 state machine (walk on pans via a front lane in 16:9, stairs in 9:16; think on questions ≤3 s; hold-sign/surprised on the emphasised number word; point when the line uses the station's picture; one hop on the first NEW line; cheer on punch lines; sit-on-sign in long quiet stretches; outro wave then walk off). Hops never leave the pip zone (`hopRoom` = zone height − Pip height; 0 today → crouch/spring in place); breathing scales downward only. Probe sees the real dot bbox + data-pose.
- `video-engine/src/streettheme.ts` + `config/street.json` — seeded generator (world alternates per genre, time, palette from hero-image k-means with ≥4.5 contrast, building, font pair, sign, outfit by genre, transition, sound pack). Re-rolls on: same combo in last 30, same palette+time in last 7, or same world/time/palette/fonts/sign as the previous video. History `~/Videos/_history.md` (env `DAILYBRIEF_HISTORY` overrides); cached per run in `~/.cache/dailybrief/<run>/street-theme.json`; writes `## Theme` into RUN/index.md.
- Fonts added (OFL, Latin+₹ subsets): bricolage, fraunces, sora, spacegrotesk, baloo2, manrope. **Measured word-gap test:** Fraunces 0.158 em and Manrope 0.199 em FAIL → not in `font_pairs`; brand mark always Satoshi (Baloo2/Serif heads measured 0.199 em on it). Pairs in use: bricolage-satoshi, sora-display, spacegrotesk-satoshi, serif-display (all PASS on the fixture).
- Wiring: `script.ts` scriptTemplate → "street" for any genre without its own pool (sports, business, tech, public, general…) and as the fallback (was premiere = the "same theme every time" cause); `brief.ts` TEMPLATES + markets/politics/tech/general pools include street; `pipeline.ts` calls themeForRun after pictures resolve (hero = script cover or first picture) and stores `brief.theme.street` for both formats, street keeps its own 9:16 (OWN_VERTICAL); `python/schema.py` accepts "street". NOTE: a re-run reuses the template already in RUN/brief.json — pass `template: street` (or --template street) for the India–SL run.
- `src/layoutcheck.ts`: pages may expose `window.__pans`/`__moving(t)`; a pan's middle frame is added to its scene; on moving frames safe-area, balance, image.empty and poster.clipped are skipped (they are about resting positions); overlaps, fonts, typography still checked. Frames are labelled "(moving)".
- Zone shrinks (orchestrator decisions 1+2, `config/design-gates.json` recipes $comment): long small-sign min 32→36; face-off image 96–860, image2 1060–1824, sign 880–1040×200–560, pip 860–1060×700–940; short tower image 120–960×240–1100, sign 120–960×1120–1380, pip 340–740×1390–1650; pip_walk 120–960×1390–1650. Pip rest heights: long 236 px, short 260 px (`config/street.json`).

**Measured**
- `npx tsc -p .` clean; `npm test` 105/105 (new `test/street.test.mjs`: 40 seeded runs no repeat within 30 / palette+time within 7 / previous look differs; determinism; history round-trip; street fixture check-layout PASS 16:9 + 9:16 with moving frames).
- Fixture `node test/fixtures/street/build.mjs OUT --pics ~/Videos/_owner-pictures/india-sl-odi-2026-12-19 [--world stadium:gates] [--time night] [--topic x]` (30 s, 3 stations, 2 pans, owner's photo + Gill "HUNDRED" poster): check-layout PASS 6/6 for stadium:gates, stadium:fanzone, cinema, market, workshop, square, boxoffice, and 4 font pairs.

**Not done / open**
- No full render, no audio for the fixture (stills only). Sound packs are names only.
- Hindi (Devanagari) on street signs not tested. Tower Pip walks past the next floor's (empty, dark) picture frame mid-pan — passes the check but could look nicer.
- Board flips use rotateX on the face; a sample frame landing inside the 0.3 s flip could measure a shrunk font (not seen).

## Phase 3 — pictures, shot list, thumbnails (news plan §7, §8, §10, §11) — 2026-12-20

**Built**
- `python/image_score.py` (YuNet faces + whole-head estimate, Laplacian blur, grey/saturation, fit to poster/billboard, face-aware crop with 15 % headroom; `cutout` = rembg u2netp with quality check). Fails loudly without the venv/model. `requirements-vision.txt` + `rembg[cpu]`, `pillow`.
- `config/design-gates.json`: new `images`, `shot_list`, `thumbnails` blocks (all thresholds live there). Promo credit is `{kind} © {studio}, shown for news commentary.` → "Graphics © BCCI…" for role promo, "Poster/stills © …" for posters.
- Picture lines accept `| owner: <file> | role: hero|promo|poster|scene | person: Full Name | credit: Holder`. Owner pictures (`~/Videos/_owner-pictures/<folder>`, or `owner_pictures:` in the script meta; match by exact name or date ±2 days + 2 shared words) win over searches; < 800 px long side → skipped with a need.
- `src/imagepick.ts` + `video-maker pick-images RUN`: Wikipedia pageviews hero ranking (30 days, cached), entity-first queries (generic nouns flagged), Openverse fill, promo count (max 3), scores, contact sheet, `index.md ## Images` table. Runs inside the pipeline after the images stage.
- `src/shotcheck.ts` + `video-maker check-shots`: min image time, changes/min, A→B→A, distinct, visible, hero share, Short first frame, poster rule (movie genres only, from the script's `genre:`), lesser-known people, thumbnail pictures in the video. Part of `check-layout`. **The full render is blocked** when check-layout or the shot list FAILs (`--preview-only` still works).
- Street template: a station without its own picture keeps the previous station's picture (else the hero's), so it adds no change and no A→B→A (hero share 28 % → 62 % on the cricket test); the promise list (head included) appears only after the camera arrives. Shot list: the hero line's pictures count as the hero's person (two hero photos are not a flip).
- `src/thumbs.ts` rewritten + `video-maker thumbs RUN`: A poster+face (hero graphic shown whole, tilted, white border; words stacked), B big number + rembg cut-out (rounded frame fallback), C versus (two pictures whole + VS, or a duo photo when the rival has no own picture on screen). Street palette/fonts, pixel-dot Pip, no text stroke. Only pictures really on screen (shot-list samples) are used. Every §11.3 item measured on the final JPEG (YuNet faces + headroom, WCAG contrast via design_check.py, canvas cap height, poster aspect, text-vs-face/poster overlap, 168×94 sheet, in-video, size, three concepts) → `~/.cache/dailybrief/<run>/thumbs/<ed>/check.json`.
- Tests: `test/shots-thumbs.test.mjs` (10 tests). `npm test` 115/115, tsc clean.

**Measured (scratch copy of the cricket run with the owner's new 18 pictures, preview only)**
- Pageviews 30 d: Kohli 305,237 · Rohit 172,255 · Gill 111,479. Script hero Gill kept with `hero_lock: yes`.
- check-layout: en 13/13 scenes PASS; en-short outro FAIL (Pip outside the safe area). Shot list en: all PASS (shortest image 15 s, 3 changes/min, 7 distinct, 1 visible, hero 62 %); en-short all PASS (hero 55 %).
- Thumbnails en: A, B, C all PASS every check.
- Doomsday run (`check-shots`): en FAIL min-image (24 of 49 under 6 s), changes 15/min, A→B→A, 3 visible, no hero, poster missing; en-short FAIL hero/first frame/poster.

**Not done / open**
- No full render. Hindi thumbnails not tried. The cricket Short is 61.6 s (over 59 s; script length).
- Street layout: en-short outro Pip outside the safe area (layout check FAIL) — not fixed here.
- C on the cricket run says "Gill or Kohli?" though they are teammates; a `thumb_a:`/`thumb_b:` meta line overrides A/B text, C has no override yet.

**Owner decisions**
- Hero rule: plan says pageviews leader (Kohli) is the hero; the story is Gill's 172*. Keep `hero_lock: yes` per script, or change the rule?
- 4 official graphics would fit this story; the cap is 3 (`promo_max_official`).

## Phase 4 — output folder (§13), story checks (§2.4/§2.5), phase-3 owner decisions, street Short outro — 2026-12-20

**Built**
- `video-engine/src/runfolder.ts` — the engine now works in a **work dir** `~/.cache/dailybrief/<run>/` (`DAILYBRIEF_CACHE` moves the root; a second run folder with the same name gets `<run>-<hash>`; `.origin` points back). Every command that takes a run folder (`status`, `resume`, `package`, `qa`, `check-layout`, `check-shots`, `check-script`, `thumbs`, `pick-images`, `design-check`, `override`, publish…) and the pipeline (`--script`, `--topic`, a `--brief` inside a run folder) open it with `openRun`: anything the run folder has that the work dir lacks or has older is copied in (old runs migrate on first use; the owner's later edits to `script.md`/`index.md`/`images/` come in the same way). Nothing in the run folder is deleted by this. On exit `exportRun` writes only: `index.md`, `video/<en-long|en-short|hi-long|hi-short>.mp4`, `images/` (pictures the built pages use), `youtube/<kit>.md` (Markdown kit per edition from `publishmd.kitSection`, paths pointing at `video/` and `thumbnails/`), `thumbnails/<en|hi>-<a|b|c>.jpg`. Edition folders, fixtures and kids episodes are used as given.
- `video-maker tidy RUN [--yes]`: lists (or moves, after a verified copy) the engine's old working files out of a run folder into its work dir: briefs, edition folders, `qa/`, `upload/`, `voice/`, status/run-state/needs/logs, and inside `images/` only side files (`*.meta`, `manifest.json`, `IMAGES.md`, `README.txt`) and unused `images/auto/*`. Owner/agent files (`script*.md`, `facts.json`, `topics.json`, a picture dropped in `images/`) are listed, never moved.
- QA in `index.md`: `qa` writes the gate result into `## QA` (`<!-- qa-gate -->`), `check-script` writes `<!-- story-check -->`; check-layout already did.
- Sibling scans (template variety, design fingerprints, novelty memory, upload-per-day count) read each sibling run from its work dir when it has one (`siblingRuns`).
- `video-engine/src/storycheck.ts` + `video-maker check-script RUN` (also inside `check-facts`): KNOWN ≤ 20 % of spoken words and ≤ 1 KNOWN line in a row; first NEW/UNDERREPORTED line by 0:08 long / 0:03 Short; chapter numbers count up from 1 (countdown FAILs with the line); **a Short over 59 s FAILs with its length**. A line's label: a `NEW|UNDERREPORTED|CONTEXT|KNOWN` tag on the line, else from its fact ids' `status` in facts.json. Times are measured from `<ed>/timeline.json` when it is newer than script.md, else estimated (2.3 words/s + 0.55 s per line, calibrated on the cricket Short: 62.5 s estimated vs 61.6 s measured) and labelled "estimated". Config: `config/design-gates.json → story_check`.
- Owner decisions: `images.promo_max_official_owner: 5` — the official-graphics cap is 5 when every official graphic came from the owner's folder, else 3 (`imagepick.promoCap`). `hero_lock` unchanged: a per-script choice, pageviews leader by default.
- Street Short outro: Pip's `sit` pose (kit.js) drew the plank two dot rows below the standing feet (bottom 1676 > safe 1660). The plank now takes the feet row and the legs fold one row up, so sitting never reaches below the standing feet.
- Tests: `test/runfolder-story.test.mjs` (9 tests: migrate on read, export contents, tidy keeps owner files and leaves no JSON/txt, same-name runs, kids excluded, KNOWN share/row, first NEW long/Short, chapters, Short 61.6 s FAIL, promo cap). Docs: daily-brief-producer skill "Where the files are", NEWS_PLAN_MAP.

**Measured** (scratch copies only, `DAILYBRIEF_CACHE` in the scratchpad)
- `npx tsc -p .` clean; `npm test` **124/124**.
- Doomsday copy: `status` → migrated + exported in 0.8 s; `package`, `qa --no-design`, `check-shots`, `check-layout --edition en-short` (49 s), `pick-images --offline`, `thumbs` (87 s), `resume --dry-run`, `check-script` all run from the work dir. After `tidy --yes` the folder holds `index.md images/ thumbnails/ video/ youtube/` + the owner's `script*.md facts.json topics.json`; `images/` = the 43 pictures the pages use; `youtube/en-long.md`, `en-short.md`; `video/en-long.mp4`, `en-short.mp4`; `thumbnails/en-a|b|c.jpg`. Commands still work after tidy.
- Doomsday `check-script`: chapters FAIL ×6 (6→1 countdown), first NEW WARNING (script has no fact ids), Short 57.5 s PASS.
- Cricket copy: full `--script … --preview-only --no-images` pipeline ran through the work dir (123 s), exported index.md/images/youtube/thumbnails. `check-script`: **Short 61.6 s measured → FAIL**, KNOWN 0 %, first NEW 0:00.7 long / 0:00.3 Short.
- check-layout on the scratch cricket run (`indsl-odi-test-2026-12-19`, kit.js refreshed): **19/19 scenes PASS**, en-short outro PASS (was FAIL: Pip 411,1405–669,1676).

**Not done / open**
- The pipeline's picture search hung > 6 min in `ingest.py` (network) on one scratch run; I stopped it and re-ran with `--no-images`. Not caused by this phase, but worth a timeout.
- A fresh street theme roll on the rebuilt cricket copy picked fonts `serif-display`; the long video then FAILs word gap after numerals ("172 not" 0.186 em, "311 for" 0.199 em) in recap/outro/sec-1. Phase 2 measured this pair as passing on the fixture; it fails on real text. Remove the pair or fix spacing (not touched here).
- My first scratch pipeline run wrote `~/Videos/_history.md` (theme history; it did not exist before, created 07:35 with only that scratch row). I deleted it. Scratch runs must set `DAILYBRIEF_HISTORY`.
- `images/` keeps the engine's sub-paths (`images/auto/7.jpg`, `images/owner/1.png`), not `<id>.jpg` names; the `## Images` table points at the same paths.
- `script.md` (and agent contracts `facts.json`, `topics.json`) stay in the run folder: the renderer still reads `script.md`, not a script inside `index.md` (§2.6). Agents still write their contracts to RUN; the engine copies them in.
- No `video clean --older-than 14d` command yet. No mp4 rendered (export of video/ was tested with the existing Doomsday mp4s).

**Owner decisions needed**
1. Run `video-maker tidy ~/Videos/<run> --yes` on the four real news runs? (Nothing in ~/Videos was changed by this phase.)
2. Should the script move into `index.md` (§2.6) so `script.md`, `facts.json`, `topics.json` leave the run folder too?

## Kids plan hand-off (2026-12-20)
- News leftovers: ingest.py picture search now has time limits (75 s per picture, 300 s total) and prints a WARN, then goes on (tested: 6.7 s with a 6 s limit). The `serif-display` font pair is out of the street roll (gaps 0.186 / 0.199 em after numbers).
- Built (map: docs/KIDS_PLAN_MAP.md): config/kids.json, pipkids.ts, kidscript.ts, kidsqa.ts, kidsbrief.ts, kidskit.ts, the kidsbook template, python/kids_pics.py, Pip's kid poses and K.kidDirector in kit.js, and the new kids CLI commands. The brown pup is deleted (the old kids template now uses a stub that makes Pip react instead). Kids voice = news voice profile (no slow-down).
- Tests: tsc is clean and npm test passes 132/132 (8 new in test/kids-plan.test.mjs).
- Not done or not measured: no kids preview, wpm number or frame layout check yet, because a cricket render held the render lock. kids_pics.py test (cow, duck, hen): 3 Fluent icons and 1 hen sound, but 0 photos. Openverse returned 429, and every Commons candidate was dropped (most likely the rembg cut-out share/edge test or the u2netp model download; ~/.u2net does not exist). This needs a debug run. Thumbnails use the pipeline default; no kids A/B design. The fact bank's `used:` is not written back yet (used-facts.json is saved in the work dir).
- Owner decisions needed: zone changes to the plan's own boxes (they overlapped or broke the safe line): kid-quiz cards and Pip zone, kid-short bands, kid-count picture 96–1824 → 96–1360 and number bottom 1000 → 984; Pip zones are exempt from the 96 px line. Script rule: a spoken sentence may repeat up to 2× (same as templates), and the drafted mistake line is now "Silly Pip! Look, a <x>!".
