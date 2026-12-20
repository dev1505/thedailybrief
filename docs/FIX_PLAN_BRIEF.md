# Fix plan: shared brief for every implementing agent

The owner's plan is `docs/FIX_PLAN.md`. Read it in full before changing anything. Implement your step **exactly as written there**. Where the plan gives a number (300 ms, 2 %, 42 px, 4.5:1, 25 %, 8 s, 35 %, 4 of 6, …), use that number and put it in one config file, `video-engine/config/design-gates.json`, so it can be tuned in one place. Don't invent different thresholds.

## House rules (all binding)

- **Machine.** i5 with 4 cores, 7.6 GB RAM, WSL2, no GPU. Never crash the owner's computer or terminal.
  - Run one render at a time. Use `--workers` 2 or fewer and run under `nice -n 10`.
  - The engine has a global render lock. Respect it.
  - Use preview or stills renders (`--preview-only`, or the stills the layout check already makes) for step tests. Run a full mp4 render only when your step says so.
  - Stop only processes you started.
- **Build and test.** Build with `cd video-engine && npx tsc -p .`. Tests run with `npm test` there and currently pass 44 of 44. Keep them passing and add tests for what you build.
- **CLI.** `node bin/video-maker …` from the repo root. Read `video-engine/src/index.ts` for the command list.
- **Python.**
  - Make a venv at `video-engine/python/.venv` and install with `uv` (`~/.local/bin/uv`).
  - Add each package to `video-engine/python/requirements-vision.txt`, or `requirements-align.txt` for alignment.
  - Allowed packages are free and run on CPU only: opencv-python-headless, numpy, faster-whisper (tiny or base int8), rembg (u2netp or u2net onnx, CPU), rapidocr-onnxruntime as the OCR (Tesseract needs sudo, which we don't have).
  - No torch or GPU, no paid service, no paid voice.
  - Every Python helper must fail with a clear message if its venv or package is missing, never silently pass.
- **Content.**
  - Never invent facts, licences or QA results. A check must measure; it must never just declare PASS.
  - No uploads. Never commit or push; the owner commits.
  - Keep the user's private data out of anything sent to outside services.
- **No sources in the video (owner's rule).** Never name a news site, tracker or outlet (Sacnilk, Deadline, Rotten Tomatoes, CinemaScore, Box Office Mojo, …) in narration, on screen or in graphics. Image licence credits go in the description.
- **Voices stay the same.** English is edge Ava (`--voice-en ava`). Hindi is edge `hi-IN-MadhurNeural` with `TTS_PROVIDER_HI=edge`.
- **Test story.** The run at `~/Videos/king-vs-hollywood-holiday-2026-12-19/` (script.md, images/, en/, en-short/) is the King vs Avengers story the plan's screenshots came from. Use it to show before and after.
  - Its en/ and en-short/ mp4s are the old design.
  - The hi/ render was interrupted on purpose. Don't resume it.
- **Second test story.** `~/Videos/doomsday-vs-dune3-fans-2026-12-18/` (template fanpulse) has a script but no pictures yet.
- **Recent engine changes are uncommitted.** That's fine; build on the working tree.

## Hand-off

When you finish, append a section to `docs/FIX_PLAN_PROGRESS.md` covering:
- which plan items you built (file paths);
- the commands added;
- the measured results on the King run (real numbers, before and after);
- what you could **not** do and why;
- anything that needs the owner's decision.

Be honest. A step without a measured result is not done.

## Owner decisions (recorded by the orchestrator)

- 2026-12-19 · **Promotional-material tier: ALLOWED, framed and logged.** Official posters, first-look stills and trailer frames from the studio's or official channel's own pages may be used for news commentary, under these limits:
  - always framed inside a scene, never the full frame for long;
  - about 5 s at most per trailer frame;
  - the source page recorded in images/manifest.json with tier `promo-official`;
  - listed in the description's credits.
  
  The owner's `images/hero.jpg` always wins. Open-licence pictures stay the first choice for people's faces.
- 2026-12-19 · **Mascot: KEEP the current pixel/dot-art owl.** The owner calls it "very beautiful".
  - Don't replace it, remove it or redraw it in another style. The sketches in template/mascot/sketches/ (Bubbo, Gyani, Tikku) are rejected; keep them only as reference.
  - Plan step 6 now means improving the existing pixel owl in place, keeping pixel/dot art: clearer eyes and brows, a mouth that moves with the voice, more pixel-art poses (≥ 8), a bigger size (≥ 15 % long / 18 % short), motion paths and the movement rules.
  - It's no longer a small icon trapped in a badge or a fixed picture-in-picture, but it's the same owl.
- 2026-12-19 · The Doomsday "know before" video stays as rendered, Sacnilk mentions included. No re-render. The no-sources rule applies to every video from now on.
- 2026-12-19 · Orchestrator call (owner may overrule): the 42/36 px text minimum has **no exemption**. Small on-screen picture-credit chips and tiny labels are removed or enlarged instead, because the plan puts picture credits in the description ("Image credits" block), which is where licence attribution lives. Step 3 (layout) does this.
