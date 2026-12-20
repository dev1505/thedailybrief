# News + Kids plans: shared brief for every implementing agent

The owner's two plans are `docs/PLAN_NEWS_VIDEOS.md` and `docs/PLAN_KIDS_VIDEOS.md`. They replace every earlier visual, template, image, thumbnail and output-folder instruction (they win over `docs/FIX_PLAN.md`). Read the plan sections your phase names in full, and implement them **exactly as written**: every number in the plan goes into config (`video-engine/config/design-gates.json` or a new `config/street.json` / `config/kids.json`), never invented.

All house rules from `docs/FIX_PLAN_BRIEF.md` (machine limits, build/test, Python venv, honesty, no uploads, no commits, no sources, voices) still bind. Read that file too.

Key reminders:
- Laptop: 4 cores, 7.6 GB, no GPU. One render at a time, `--workers` ≤ 2, `nice -n 10`, respect the render lock. Test with stills / `--preview-only` / short previews; no full mp4 renders unless your phase says so. Stop only processes you started.
- Build: `cd video-engine && npx tsc -p .`; tests: `npm test` (currently 89/89). Keep green; add tests for what you build.
- A check must measure. Never mark PASS without measuring; never soften a gate to get a render out.

## Owner decisions that override the plans

- **No sources in the video (2026-12-19).** Never name Sacnilk, Deadline, any outlet or tracker on screen or in narration. News plan §8.4's example "per Sacnilk" is overridden: reaction cards give counts without a source name. Sources may appear only in the description's source list if the publisher already does so; image credits go in the description.
- **Pip = the existing pixel/dot owl.** Improve in place (poses, walk, size, lip-sync); never redraw in another style, never rename. No other characters anywhere (kids plan §8: delete the brown pixel creature in the kids outro).
- **Promo tier allowed, framed + logged** (`promo-official`): official posters/banners/stills shown whole inside a frame, credited in the description. Never trailer video clips or film audio. Matches news plan §8.2 `promo_art: allowed`.
- **Owner-supplied pictures (2026-12-20).** The owner gave pictures for a story (e.g. `~/Videos/_owner-pictures/<story>/`). They always win over searched pictures, get tier `owner-supplied` in the manifest/images table, and are credited as the owner specifies (default: no credit line needed for the owner's own screenshots; official team graphics like a BCCI poster count as `promo-official`). Pictures under 800 px on the long side may be used only small (≤ 384 px on screen) or not at all.
- **Theme variety (2026-12-20, owner was angry).** Never pick the same template/world/palette combination as the last runs; the history check (news plan §4.5) is mandatory and blocks a repeat.
- The plan's "never spawn subagents for this pipeline" applies to producing a normal video, not to these implementation phases.

## Hand-off

Append a section for your phase to `docs/NEWS_KIDS_PROGRESS.md`: what you built (paths), commands added, real measured test results, what you could **not** do and why, and owner decisions needed. Be honest; a step without a measured result is not done.
