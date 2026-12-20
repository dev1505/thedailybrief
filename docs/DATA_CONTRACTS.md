# Data contracts (what exists, who writes it, what the spec §14 target maps to)

All paths relative to `RUN = ~/Videos/<slug>-<YYYY-MM-DD>/`. "Schema" = where the shape is defined in code. Only
`brief*.json` has a machine validator (`python/schema.py`, pydantic, via `video-maker validate`). Agent files are
defined only by prose in `.claude/agents/*.md`.

## 1. Files that exist today

| File | Writer | Reader | Schema / key fields |
|---|---|---|---|
| `topics.json` | trend-scout | researcher, publisher | prose (`trend-scout.md`): `{topic, checked_at, angles[{angle, why_now, demand[{signal,url,seen}], anchor_faces[], score}]}` |
| `facts.json` | researcher | script-writer | prose (`researcher.md`): `{angle, window, facts[{id, fact, number?, source, url, date, known, confidence: confirmed\|reported\|rumour}], faces[{name, why, wikimedia_hint}]}`; `date` = first public; `fresh` flag per prompt text |
| `script.md` | script-writer / owner | `loadScript()` `src/script.ts` | `ScriptDoc {meta, long: Part, short: Part\|null, images: SceneImage[]}`; front matter keys used in code: `topic, template, genre, research, short_length, cover, end_image, logo, original, anchors, symbol, category`; line marks `[n]` pictures, `[say: …]`, `~word~`, `**emph**`, pauses. Format doc: `video-engine/docs/master-script.md` |
| `script.notes.md` | script-writer | owner, QA | free text: line → fact ids (fresh/old). Not parsed. |
| `research.json` | `research()` `src/research.ts` | `writeBrief()` | `Research {topic, fetchedAt, articles: Article[{title, source, url, published, desc?, origin, image?, lead?}], searches, quote?, indices, quarters, profile?, category?}`; news window `NEWS_WINDOW_HOURS = 72` |
| `brief.draft.json` | pipeline (script mode) | pipeline | `Brief` from research or `bareDraft()`; delete to re-research |
| `brief.json`, `brief.short.json`, `brief.reel.json`, `brief.hi.json`, `brief.hi.short.json` | `applyScript()` / `writeBrief()` / `makeShort()` / `toHindi()` | `renderEdition()`, owner edits | `Brief` interface `src/brief.ts:37` (lang, topic, date, hook[], intro[], sections[Section{id, kind, label, title, lines[Line{id, text, say?, mood?, slot?, cue?, marks?}]}], outro, theme{template, accent, skin?}, images, style, refs[{source,title,url}], titleVariants, thumbText, format, length, scripted) |
| `images/<n>.jpg`, `images/<slot>.jpg` | owner | `resolveImages()` | owner files always win (`license: "own"`) |
| `images/auto/*`, `images/auto/licenses.json`, `images/README.txt`, `images/IMAGES.md` | `resolveImages()` → `python/ingest.py`; `writeImageSheet()` | youtubeMeta credits, owner | `ResolvedImage {src, credit, license: own\|cc0\|pdm\|by\|by-sa\|web\|article, safe, w, h}` (`src/images.ts:6`) |
| `images/manifest.json` | image-puller | owner / QA | prose: `[{n, line, subject, url, file_page, licence, author, width}]` (engine does not read it) |
| `status.json`, `needs.json` | `RunState` `src/state.ts` | `video-maker status`, agents | status: `{topic, root, created, updated, state: running\|done\|needs_input\|failed, stage, stages{name:{state, at, …extra}}, outputs{ed:{html, youtube, thumbnail, duration, video}}, command, pid, error, needs}`; need: `{id, kind: image\|title\|text\|review, severity: required\|optional, lang?, file, message, suggestion?}` |
| `<ed>/voice/*.wav`, `cache.json`, `provider.json`, `report.json`, `report.sig` | `synthesize()`, `checkVoice()` | timeline, mix, QA | cache entry `{sig, file, words[{text,start,end}], pause}`; report `{ok, lines, flagged[{id, wer, missing, extra, repeated}], wpm}` |
| `<ed>/timeline.json` | `buildTimeline()` `src/schedule.ts` | `writeProject()`, mix | `Timeline {fps, duration, blocks{id:{start,end,lines[TimedLine{id,start,end,clipStart,file,tokens,marks?}],typing?}}}` |
| `<ed>/index.html`, `data.js`, theme files | `writeProject()` `src/project.ts` | Chromium | page contract: `window.__seek(t)`, `window.__cues()`, `window.__qa()` |
| `<ed>/qa.json`, `<ed>/stills/*.png` | `inspect()` | owner, qa-reviewer | `[{still, t, issues[]}]` (layout: overlap, off-frame, clipped, host covered) |
| `<ed>/sound.json`, `<ed>/audio.m4a` | `soundDesign()`, `mixAudio()` | render mux | −14 LUFS I, −1 dBTP, AAC 192k |
| `<ed>/youtube.json`, `title.txt`, `titles.txt`, `description.txt`, `tags.txt`, `thumbnail*.jpg` | `youtubeMeta()`, `makeThumbnails()` | owner, publisher | `YouTubeMeta {title, description, tags, chapters, categoryId:"25", defaultLanguage, madeForKids, thumbnail, needs, titleVariants?, pinnedComment?}` |
| `<ed>/.resume/{check,audio,thumbs,video}.json`, `frames-<key>/chunk_NNNN.mp4` | `renderEdition()` | `renderEdition()` | `{key: sha1}`; chunks of 10 s |
| `<ed>/video.mp4` | `renderEdition()` | owner | 1920×1080 or 1080×1920, 30 fps, H.264 CRF 17 + AAC; **overwritten** by every render |
| `en/upload.json` | publisher | owner | prose: `{title, thumbnail, description, tags, pinned_comment, short:{…}}` |
| `qa/report.md` | qa-reviewer | orchestrator | markdown table check \| pass/fail \| time \| fix \| step at fault |
| `agents.json` | each agent (convention) | orchestrator | `{log:[{step, agent, model, ok, reason, files, at}]}` |
| `.translate-cache.json` (+`.hinglish.json`) | `toHindi()` / `rewriteHinglish()` | same | `{source text: translation}` |

## 2. Spec §14 target ↔ today

| Target | Today | Note |
|---|---|---|
| `input.json` | CLI args in `status.json.command`; front matter of `script.md` | no single input record |
| `topics.json` | ✅ | add novelty fields (Phase 1) |
| `knowledge-gap.json` | ✗ | Phase 1 (in progress: `src/novelty.ts`, `config/scoring.json`, agent `knowledge-gap.md`) |
| `facts.json` | ✅ partial | needs event/publication/update/retrieval dates, status, corroboration |
| `fact-check.json` | ✗ | Phase 2 (in progress: `src/evidence.ts`, agent `fact-checker.md`) |
| `story.json` | ✗ | central question / payoff live only in `script.md` prose |
| `script/{en,hi}-{long,short}.md` | one `script.md` holds long + `# SHORT` parts, EN only | keep `script.md`; add `hi` variant rather than moving files |
| `brief/` | `brief*.json` at RUN root | keep paths (pipeline, docs, skills reference them) |
| `assets/images, needs.json, credits.json` | `images/`, `needs.json` at root, credits in `licenses.json`/`README.txt` | add `credits.json` as a derived view, do not move `images/` |
| `voice/{en,hi}, alignment, qa.json` | `<ed>/voice/` per edition; alignment = `words[]` in `cache.json`; `report.json` | Phase 4 (in progress: `src/audioqa.ts`, `config/pronunciation/{en,hi}.json`) |
| `timeline/` | `<ed>/timeline.json` | fine |
| `en/ en-short/ hi/ hi-short/ video.mp4` | ✅ same names | prior mp4 overwritten — needs versioning |
| `thumbnails/` | `<ed>/thumbnail*.jpg` | fine |
| `upload/{en-long,en-short,hi-long,hi-short}.json` | `<ed>/youtube.json` + `en/upload.json` | Phase 7 (in progress: packaging) |
| `qa/{editorial,factual,audio,visual,report}.md` | `qa/report.md`, `<ed>/qa.json`, `voice/report.json` | Phase 7 (in progress: `src/qagate.ts`) |
| `manual-overrides.json` | ✗ (owner files in `images/` win; hand-edited briefs survive `--brief`) | Phase 6 |
| `run-state.json` | `status.json` (no hashes, no retry count, no deps, no override flag) | Phase 6 (in progress: `src/runstate.ts`) — keep writing `status.json` for `video-maker status` |
| `run-log.md` | stdout only (`--json` for JSON lines); render-runner writes `render.log` | Phase 6 |

## 3. Compatibility rules for new contracts

1. Never move existing files; add new ones beside them and keep writing the old ones (skills, `status`, agents read them).
2. New JSON written atomically (write `*.tmp` + `rename`), as `capture.ts` already does for chunks.
3. Every new record carries `schema_version` and is validated in code (extend `python/schema.py` or a TS validator),
   not only described in an agent prompt.
4. Fact ids from `facts.json` are the join key for `fact-check.json`, script claims, Hindi parity and QA.
