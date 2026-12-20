# News plan map (docs/PLAN_NEWS_VIDEOS.md §15 step 1, audit)

One line per file that the news plan touches. Paths are relative to `video-engine/`.

## Templates, mascot, typography
- `template/themes/trailer/theme.js` + `theme.css`: the trailer template (letterbox `BAR = 138`, countdown, "presents", chapter cards, "coming soon", host in the lower bar, cards and numbers drawn over full-bleed pictures). Plan §1 rows 1–3 and 8; replaced by Pip's Street (§4).
- `template/themes/fanpulse/`: a trailer-style genre skin (big uppercase cards over pictures). Same fate as trailer.
- `template/themes/*/theme.js|css`: 20+ other templates. Typography fixed in place (§6). Their layouts predate the zones.
- `template/core/kit.js`: shared kit.
  - Data access, `K.image` (contain + blurred copy), `K.fit`, `K.fontFloor`.
  - Step-3 zones: `K.zones`, `K.freeRects`, `K.mascotSpot`.
  - News-plan recipes: `K.recipe`, `K.zoneBox`, `K.fitText`, `K.revealLine`, `K.revealWords`, `K.fontsCheck`.
  - The pixel owl: `K.mascot`, `mascotDirector` (~line 1900), `SHAPES`.
  - `K.ready` (font + picture preload, `window.__fonts`), `K.finalize`.
- `template/core/base.css`: shared CSS. The global `word-spacing: 0.14em` rule is gone, along with the mascot styles `.m-*`, `.tok` and `.w`.
- `template/core/engine.js`: the timeline engine (`E.anim/set/hook/seek`, `window.__seek`).
- `template/core/designprobe.js`: page probe used by design-check and check-layout. It reads text, pictures, the mascot, zones and per-text typography (`__dp.layout()`).
- `template/fonts/*.woff2` + `src/project.ts FONTS`: self-hosted faces, embedded as base64 in each edition's `fonts.css`. There are no network fonts.
- `template/themes/vertical/`: the shared 9:16 engine for Shorts and Reels (step-3 centred grid). Pip's Tower (§10) replaces it.
- `template/themes/kids/`: the kids template (out of scope here).
- `template/mascot/`: mascot sketches. They were rejected; the pixel owl stays.

## Engine (src/)
- `src/project.ts`: writes an edition page (`index.html`, `data.js` with zones and `layout` = recipes/text_fit/typography, `fonts.css`, the theme files).
- `src/capture.ts`: the headless Chrome driver (`Browser.open` now refuses to capture when a self-hosted font failed `document.fonts.check`; `smallShot`).
- `src/pipeline.ts`: render orchestration.
  - Run-folder writes: `brief*.json`, `<ed>/timeline.json`, `<ed>/qa.json`, `<ed>/sound.json`, `<ed>/youtube.json`, `title.txt`, `titles.txt`, `description.txt`, `tags.txt`, `<ed>/stills/`, `research.json`, the resume cache.
  - `stillPlan` lives here.
- `src/designcheck.ts`: `design-check`. It writes `<ed>/design-check.json`, `<ed>/design.json` and `qa/design-check.md`.
- `src/layoutcheck.ts`: `check-layout` (new, §5.4). It writes `index.md ## QA` plus `~/.cache/dailybrief/<run>/layout-check/`.
- `src/images.ts`: the image fetcher and resolver. It writes `images/auto/`, the `images/*.meta` files and the manifest. §7/§8 rework is a later step.
- `src/shortpics.ts`: picks the Short's pictures.
- `src/thumbs.ts`: the thumbnail builder (HTML page, then a screenshot). It writes `<ed>/thumbnail*.jpg`. Its text-stroke and negative tracking are removed; §11 is a later step.
- `src/packaging.ts`: upload kits. It writes `upload/*.json` and reads `youtube.json`, `upload.json`, `timeline.json` and `needs.json`.
- `src/publishmd.ts`: writes `upload/PUBLISH.md`.
- `src/qagate.ts`: writes `qa/gate.json` and `qa/gate.md`.
- `src/audioqa.ts`: writes `qa/audio*.json` and `.md`.
- `src/voice.ts`, `src/gaps.ts`, `src/audio.ts`: write `<ed>/voice/` (cache.json, provider.json, align.json, gaps.json/md), plus the audio mix.
- `src/translate.ts`, `src/hinglish.ts`: write `.translate-cache*.json`.
- `src/script.ts`: writes `IMAGES.md` (picture needs).
- `src/state.ts`: writes `status.json` and `needs.json`.
- `src/runstate.ts`: writes `run-state.json`, `run-log.md` and `.overrides/`. It also holds the render lock.
- `src/evidence.ts`: writes `fact-check.json` and reads `facts.json` and `script.md`.
- `src/novelty.ts`, `src/gapplan.ts`, `src/research.ts`: angle, novelty and research files (`angles.json`, `knowledge-gap.json`, …).
- `src/preview.ts`: writes `preview/audio-<lang>.json`.
- `src/publish/*`: writes `publish/approved.json`, `receipt.json`, `sessions.json` and `publish/*.md`.
- `src/analytics.ts`: writes `~/Videos/_learning/videos.json` and `lessons.md`.
- `src/kids/*`: writes the kids channel's own folders (`episode.json`, `qa/kids-qa.*`, compilations).
- `src/index.ts`: the CLI (`check-layout`, `check-script`, `tidy` added; every run-folder command goes through `runfolder.ts`).
- `src/runfolder.ts` (phase 4): §13 work dir `~/.cache/dailybrief/<run>/` (`DAILYBRIEF_CACHE`), migrate on read, export of index.md/video/images/youtube/thumbnails, `tidy`.
- `src/storycheck.ts` (phase 4): §2.4/§2.5 story checks (KNOWN share, first NEW, chapters up, Short ≤ 59 s).

## Config and tests
- `config/design-gates.json`: every threshold. New blocks: `recipes` (§5.2, §10.2), `text_fit` (§5.3), `typography` (§6) and `layout_check` (§5.4). It also holds the step-3 `zones`.
- `test/layout.test.mjs` and `test/fixtures/recipes/`: the recipe and layout-check tests, plus the fixture that must pass.
