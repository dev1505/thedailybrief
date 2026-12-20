# Kids plan → code map (docs/PLAN_KIDS_VIDEOS.md)

| Plan | Where | State |
|---|---|---|
| Every number | video-engine/config/kids.json | done (zone deviations in `layout.$deviations`, originals in `layout.plan_original`) |
| Run folder ~/Videos/kids-<theme>-<date>/, cache ~/.cache/dailybrief | src/kids/pipkids.ts (runFolderFor, kidsWorkDir) | done |
| Input (§13) | pipkids.ts parseInput / inputMarkdown | done |
| Fact bank ~/Videos/_kids_facts.md (seed kids/facts-seed.md, 16 animals) | pipkids.ts loadFacts / pickFacts | done |
| History ~/Videos/_kids_history.md, format + item rotation | pipkids.ts readKidsHistory / pickFormat / pickItems | done |
| Script format §9.1, draft, checks §3.3/§12 | src/kids/kidscript.ts | done |
| Formats Who Says That? + Picture Book, chant, quiz, Pip mistakes | kidscript.ts draftScript | done |
| Voice at news speed + wpm check (≥120/line, ≥125 avg) | director.ts (kids = news profile), kidsqa.ts measureWpm | code done; not measured on a kids render yet |
| Real photos, cut-outs, sticker border, Fluent 3D icons, real sounds | python/kids_pics.py | written; first test got icons + 1 sound but 0 photos (see progress) |
| Kid recipes + layout check | template/themes/kidsbook, kidsqa.ts checkZones / evaluateKidsFrame, window.__kidsLayout | code done; frame check not run yet (render lock) |
| Pip poses + kid director (brown pup deleted) | template/core/kit.js (pipGrid poses, K.kidDirector) | done |
| Script → brief | src/kids/kidsbrief.ts | done |
| Upload kit as Markdown, Made for Kids | src/kids/kidskit.ts | done (thumbnails: pipeline default only) |
| CLI | src/kids/cli.ts: start, check-script, pictures, make, wpm, layout, kit | done |
| Tests | test/kids-plan.test.mjs | 8 tests |
