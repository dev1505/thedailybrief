# Implementation plan (incremental; existing pipeline must keep working after every phase)

Principles: reuse the engine's existing seams (`tts.py` `PROVIDERS`, `RunState`, `.resume` hash keys, `needs.json`,
agent contract files); add files beside existing ones, never move them; new JSON written atomically and validated in
code; run `cd video-engine && npx tsc -p .` after every `src/` change (the checked-in `dist/` is stale); no renders in
tests except one controlled smoke test per phase; do not commit unless the owner asks.

## Phase 0 — Audit (this document set) ✅
`docs/CURRENT_ARCHITECTURE.md`, `UPGRADE_GAP_ANALYSIS.md`, `AGENT_MAP.md`, `DATA_CONTRACTS.md`, `CPU_RESOURCE_PROFILE.md`.
Open items: (a) owner decision on the voice conflict (Phase 4); (b) rebuild `dist/`; (c) 1-vs-2 worker benchmark;
(d) mark Dune `status.json` interrupted only via the new run-state code, never by hand.

## Phase 1 — Novelty and knowledge gap
- **Built 2026-12-18 (uncommitted, tests pass — `npm test` in video-engine):** `video-engine/src/novelty.ts`, `video-engine/config/scoring.json`, agent `.claude/agents/knowledge-gap.md`.
- Inputs: `topics.json` (+ `covered_by_others`), sibling runs (reuse `script-checks.ts` `recentBriefs()` to build
  previous-topic memory from `~/Videos/*/brief.json` + `facts.json`).
- Output `knowledge-gap.json` (known / new / underreported per claim, sample size, saturation) + angle score with hard
  rejections from `config/scoring.json`. Keep `checkOriginality()` as the visual-repetition check.
- Tests: an overcovered angle is rejected with a reason; a new verified development passes (§20 cases 1–2).
- Risk: small coverage samples → must report sample size, never claim "unique".

## Phase 2 — Research and evidence
- **Built 2026-12-18 (uncommitted, tests pass — `npm test` in video-engine):** `video-engine/src/evidence.ts`, agent `.claude/agents/fact-checker.md`.
- Extend `facts.json` (backward-compatible: keep `date`, add `event_date`, `published_at`, `updated_at`, `retrieved_at`,
  `status`, `sources[]`, `corroboration`); write `fact-check.json`; parse `script.notes.md` or `[f:id]` marks so every
  claim line maps to fact ids; disputed facts stay disputed in script text.
- Tests: §20 cases 3–6 (conflict, old event date, rumour-only, exact finance figures).

## Phase 3 — Story and script
- **Built 2026-12-18 (uncommitted, tests pass — `npm test` in video-engine):** agents `.claude/agents/retention-editor.md`, `.claude/agents/hindi-adapter.md`.
- Add `story.json` (central question, new value, payoff, next step) written with the script; retention pass edits
  `script.md` only through the owner-review gate.
- Hindi for the `--script` path: a `script.hi.md` (same section ids, same fact ids) parsed by the existing
  `loadScript()`/`applyScript()` → `brief.hi.json`, `brief.hi.short.json`. Keep `toHindi()` for `--topic`.
- Parity check (numbers, names, currency, uncertainty words) EN vs HI by fact id. Test: §20 case 7.

## Phase 4 — Existing audio improvement
- **Built 2026-12-18 (uncommitted, tests pass — `npm test` in video-engine):** `video-engine/config/pronunciation/{en,hi}.json`, `video-engine/src/audioqa.ts`, `src/pronounce.ts` (seed entries off until confirmed by ear), `src/preview.ts`.
- **Owner decision first (§0.3 conflict):** the current channel voice is cloud edge `ava`. Compliant options:
  (1) install the already-integrated local Pocket TTS `jean` (`./setup-english-voice.sh`, ~1.2 GB RAM) and make it the
  default with edge as an explicit opt-in; or (2) keep Ava by owner choice and record the exception. Hindi: Veena
  (local, ~3 GB, slow on 4 cores) vs edge Madhur — benchmark Veena on this CPU before choosing.
- Pronunciation dictionaries applied where `[say:]`/`spokenForm()` apply today (before `directVoice()`), and their
  hash added to the `synthesize()` cache sig so only affected groups re-voice.
- `video-maker voice <run> --line <id>` (selective regen = drop that entry from `voice/cache.json`, re-run voice → mix).
- `audioqa.ts`: per line duration vs words, silence gaps, clipping, LUFS; reuse `voice_check.py` when faster-whisper
  exists, else WARN. Benchmark CPU time/RAM per provider. Tests: §20 case 8.

## Phase 5 — 2D visuals and rendering
- Keep mascot and all 25 themes. Low-res preview mp4 (e.g. 640×360, 15 fps, one 30 s slice) via `renderFrames()`
  with a smaller `size`/`fps`; asset caching already keyed by `projectKey()`.
- Enforce rights at render: refuse `safe: false` images unless `--allow-web-images` and record `credits.json`.
- Original 2D fallback card (title/number/quote card from the theme) for a missing picture instead of an empty slot.
- 1-vs-2 worker + Chromium flag + x264 preset benchmark (see `CPU_RESOURCE_PROFILE.md` §5). Tests: §20 cases 9–10.

## Phase 6 — Orchestration and manual overrides
- **Built 2026-12-18 (uncommitted, tests pass — `npm test` in video-engine):** `video-engine/src/runstate.ts`, CLI subcommands (stage parity).
- `run-state.json` beside `status.json` (keep `status.json` for `video-maker status`): per stage status incl.
  `warning|interrupted`, input/output hashes (reuse `hashOf()`/`projectKey()`), retries, deps, tool+version, override flag.
- Engine-level lock (`~/.video-maker.lock` with pid; stale-pid detection like `status` already does) for capture+ffmpeg.
- Atomic writes for `status.json`, `brief*.json`, `voice/cache.json`.
- Versioned outputs: move a previous `video.mp4` to `video.<date-time>.mp4` instead of overwriting.
- `manual-overrides.json` (images, lines, titles, thumbnail) applied after generation on every rerun.
- Dependency invalidation table from spec §14.2 implemented on top of the existing hash keys.
- Tests: §20 cases 11–14 (interrupted render, image swap, script edit, thumbnail-only change).

## Phase 7 — QA and packaging
- **Built 2026-12-18 (uncommitted, tests pass — `npm test` in video-engine):** `video-engine/src/qagate.ts`; packaging (four upload kits).
- Separate QA files (`qa/{editorial,factual,audio,visual,technical}.md` + JSON), states PASS/WARNING/FAIL/REVIEW,
  and a gate: run state cannot become ready while any FAIL/REVIEW is open (today `RunState.finish()` only looks at
  `required` needs). `qa-reviewer` writes into this structure instead of free markdown.
- `upload/{en-long,en-short,hi-long,hi-short}.json` generated from `youtubeMeta()`; publisher edits, never uploads; uploads only via `video-maker publish` after the owner's per-run approval.

## Phase 8 — Analytics learning
- **Built 2026-12-18 (uncommitted, tests pass — `npm test` in video-engine):** `video-engine/src/analytics.ts`.
- Start with YouTube Studio CSV import → `~/Videos/_analytics/` + like-for-like comparisons; OAuth API only after the
  owner sets it up (`PENDING.md` #9). No paid analytics.

## Cross-cutting
- Docs to fix when the matching phase lands: `daily-brief-producer` (machine specs, Hindi-paused text),
  `video-audio` (`indus` section), `README.md` (overwrite warning), `script-writer.md` (`--check` flag).
- Test harness: none exists; add a `npm test` (node:test over `dist/`) with fixtures copied from Dune (read-only source).
- Parallel agents this session must not edit the same files: `pipeline.ts`, `index.ts`, `state.ts` are shared hot spots —
  integrate new modules through small, separate call sites.
