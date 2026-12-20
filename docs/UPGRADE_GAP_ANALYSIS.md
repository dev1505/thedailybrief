# Upgrade gap analysis (spec vs repo at `0e76194`)

Legend: ✅ exists and works · ◐ partial · ✗ missing · ⚠ conflicts with a spec §0 constraint.

## A. §0 constraints

| # | Constraint | Status | Evidence |
|---|---|---|---|
| 1 | No GPU | ✅ (one wart) | No CUDA/torch-GPU; voice venvs install CPU torch (`setup-english-voice.sh`, `setup-hindi-voice.sh`). Chromium is launched with `--enable-gpu --ignore-gpu-blocklist` by default (`capture.ts:45`) — harmless here, but drop it for honesty/perf (`BRIEF_CHROME_FLAGS`). |
| 2 | No 3D | ✅ | All templates are 2D HTML/CSS/JS (`template/themes/*`). |
| 3 | Keep the local voice, no cloud TTS | ⚠ | **The production voice is cloud**: default EN `ava` = edge-tts (`voice.ts` `resolveVoice()`, `EN_VOICES`), Dune used edge Andrew + edge Madhur. Local engines exist in code (Pocket `jean`, Kokoro, Veena) but none is installed on this machine. Owner chose Ava by ear on 2026-12-18 (`docs/voice-options.md`). → Owner decision needed (see Plan, Phase 4). |
| 4 | No paid services | ✅/◐ | Nothing paid. Free-but-unofficial endpoints: edge read-aloud, `translate.googleapis.com` gtx (`translate.ts:90`), Yahoo chart API (`research.ts`), Google suggest. All can break without notice. |
| 5 | Prefer existing software | ✅ | Node, Python, ffmpeg, Chromium, BrowserOS neo. |
| 6 | Upload only on the owner's explicit per-run approval | ✅ | `src/publish/` uploads only after `approve` (hash-locked, 48 h); agents never upload. |
| 7 | Manual control per stage | ◐ | `--brief-only`, `--preview-only`, `--brief`, `stills`, `validate`, `status`; but no per-stage commands (voice-only, images-only, mix-only, render-only, package-only). |
| 8 | Do not lose progress | ◐ | Hash-keyed reuse in `.resume/*.json`, voice cache, 10 s chunk resume. But `status.json`/`brief*.json`/`cache.json` are non-atomic `writeFileSync`; every render **overwrites** `<ed>/video.mp4` (`README.md` §2); `renderEdition` deletes `.resume/frames-*` of older page keys (`pipeline.ts:472`) and `stills/` on a changed page. |
| 9 | One render at a time | ◐ | Engine is serial inside one process, but nothing stops two processes: no lock in code; `~/.video-maker.lock` is an agent-prompt convention only. |
| 10 | No fabricated facts/QA | ◐ | Prompt rules (`researcher.md`, `agent-rules.md`); no machine check that script claims map to fact ids; `qa/report.md` is LLM-written, not gated. |
| 11 | No private data to research | ✅ | `agent-rules.md` privacy rule; research queries are the topic only. |
| 12 | Not identical videos | ✅ | `makeStyle()`/`--variant`, genre rotation `scriptTemplate()` + `recentTemplates()`, `checkOriginality()` section-shape compare with last 3 runs. |

## B. By phase (§19)

### Phase 1 — Novelty / knowledge gap: ✗ (mostly)
- ◐ `trend-scout.md` asks for `covered_by_others` (top-5 videos) and demand signals; `score` is free-form.
- ◐ `researcher.md` `known`/`fresh` flags (7-day rule); `script-writer.md` FRESHNESS rule.
- ◐ `script-checks.ts` `checkOriginality()` only checks `original:` is filled and template/section shape vs last 3 runs (`recentBriefs()` reads sibling run folders) — that is visual repetition, not story novelty.
- ✗ previous-topic memory/search, coverage sample size, saturation penalty, configurable scoring, hard rejection, angle report.

### Phase 2 — Research and evidence: ◐
- ✅ every fact needs URL + date (prompt); `confidence: confirmed|reported|rumour`.
- ✗ event vs publication vs update vs retrieval dates (one `date`); engine `Article.published` only.
- ✗ corroboration count, contradiction handling, `disputed` status, evidence graph.
- ◐ claim → fact traceability only as prose in `script.notes.md`; not parsed or checked.

### Phase 3 — Story and script: ◐
- ✅ master script format with hook/sections/recap/outro and independent `# SHORT …` parts (`script.ts` `Part`, `applyScript(…, "short")`); `makeShort()` fallback cut.
- ◐ retention checklist exists as text (`docs/master-script.md` "Retention checklist"); no reviewer pass; no central-question/payoff field.
- ✗ Hindi on the `--script` path (pipeline script branch never calls `toHindi()`); ✗ EN/HI factual parity test. Hindi on `--topic` is MT (`translate.ts`) + optional LLM Hinglish polish (`hinglish.ts`), with no fact check of numbers/names after rewrite.

### Phase 4 — Local audio: ◐ (blocked on the §0.3 conflict)
- ✅ adapter seam already exists: `tts.py` `PROVIDERS = {edge, veena, pocket, kokoro}` with one function signature; `voice.ts` `synthesize()` picks provider.
- ✅ normalisation pieces: `script.ts` `spokenForm()` (money/percent), `[say: …]` per line (`Line.say`), `voice_worker.py` numbers→words, `hinglish_front.py` + `hinglish_lexicon.json` for Hindi.
- ✅ group chunking + per-group cache (`directVoice()`, `voice/cache.json`, `BATCH = 6` groups per call); deleting one cache entry re-voices one group.
- ✅ loudness −14 LUFS two-pass (`audio.ts` `mixAudio()`); ✅ Whisper listen-back (`voice_check.py`) — **only if the local venv is installed** (it is not here, so it is skipped with a WARN).
- ✗ pronunciation dictionaries as config (names are fixed by hand with `[say:]`); ✗ CLI to re-voice one line; ✗ audio QA file (clipping, silence gaps, per-line LUFS, duration vs text); ✗ CPU/RAM benchmark on this machine.

### Phase 5 — 2D visuals/render: ◐
- ✅ mascot + 25 themes + shared 9:16 engine; layout QA (`inspect()` → `qa.json`) with style re-roll; licence filter in `ingest.py` (`_lic()`), `ResolvedImage.license/safe`, `IMAGE CHECK/REVIEW` needs.
- ◐ preview = `--preview-only` HTML only (no low-res mp4); no original-graphic fallback when an image is missing (slot left empty + `needs.json`).
- ✗ worker-count benchmark; ✗ rights status enforced at render (unsafe web images only flagged, `--allow-web-images`).

### Phase 6 — Orchestration/overrides: ◐
- ✅ `status.json` + `video-maker status` resume command; hash-keyed idempotent check/audio/thumbs/render; chunk resume.
- ✗ stage record fields (input/output hashes, retries, deps, tool version, override flag); states lack `warning/interrupted` (a killed run stays `running` forever — Dune).
- ✗ dependency invalidation across stages beyond the hashes (e.g. fact change does not invalidate anything; `brief.draft.json` must be deleted by hand).
- ✗ run lock, atomic writes, AUTO/ASSISTED/MANUAL modes, `manual-overrides.json`, per-stage CLI.

### Phase 7 — QA/packaging: ◐
- ✅ per-edition kit (`youtube.json`, titles A/B/C, description with chapters + credits, tags, thumbnails A/B/C, pinned comment); publisher `en/upload.json`.
- ✗ separate editorial/factual/audio/visual/technical QA; ✗ PASS/WARNING/FAIL/REVIEW; ✗ gate — `RunState.finish()` marks `done` unless a `required` need exists, and layout/voice issues are only `optional`.
- ✗ four `upload/*.json` kits; Hindi kits never reviewed by publisher.

### Phase 8 — Analytics: ✗
- Nothing in code. `PENDING.md` #9 (OAuth) not started; no CSV import.

## C. Fragile scripts / risks found

1. **Stale build**: `video-engine/dist/` (2026-12-16) lacks `script.js`, `script-checks.js`, `health.js`, `hinglish.js`; `bin/video-maker` runs it. Any agent that edits `src/` must run `npx tsc -p .`.
2. **Hindi path throws without Veena** (`voice.ts` `providerFor()`): `--topic` defaults to `--lang both`, so EN renders, then the run fails at `voice:hi`.
3. **Doc drift**: Hindi "paused"/`--hindi` (skill) vs `HINDI_PAUSED=false` (code); `indus` provider documented but absent; skills describe an i7-12700T/30 GB PC.
4. **Interrupted state never cleared**: Dune `status.json` = `running`/`render:en` two days later; `status` detects dead pid, but nothing marks it `interrupted`.
5. **Overwrites**: every render replaces `<ed>/video.mp4`; QA re-roll rewrites `brief*.json` style in place (`pipeline.ts:396-399`).
6. **Unofficial free endpoints** (edge TTS, Google gtx translate, Yahoo chart) are single points of failure with no health record beyond `doctor`.
7. **No tests at all** — spec §20 test set must be built from scratch (Dune and the Doomsday runs are the obvious fixtures; the 2026-12-18 Doomsday runs are not on this machine).
8. `--enable-gpu` Chromium flag on a GPU-less WSL2 box (see CPU profile).
