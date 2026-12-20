# Pending: needs your review or a decision

Updated 2026-12-18. Everything not listed here is done and pushed. Each item says what is waiting on you.

## Studio upgrade (2026-12-18): built, tested, NOT committed — waiting on you

New: angle scoring + rejection (`score-angles`, `editorial-desk`), fact checks (`check-facts`), audio QA + preview
(`audio-check`, `audio-preview`), run state / resume / render lock / overrides (`status`, `resume`, `override`,
`invalidate`), release gate (`qa`, PASS/WARNING/FAIL/REVIEW), four upload kits (`package`), YouTube Studio CSV
learning (`learn`), and agents knowledge-gap, fact-checker, retention-editor, hindi-adapter, performance-analyst.
Audit docs in `docs/`. `cd video-engine && npm test` → 26/26 pass. A full render has NOT been run since these changes.

A. **Voice decision.** The spec says "keep the local voice, no cloud TTS", but the voice in use is the free Microsoft
   Edge voice (online). Keep Edge as a recorded exception (recommended), or move to a local voice (Kokoro, CPU)?
B. **Listen to the name respellings** in `video-engine/config/pronunciation/*.json`. All are `status: "seed"` and
   OFF; try them with `BRIEF_PRONUNCIATION_SEEDS=1`, then set `"ok"` or delete.
C. **Dune English re-render.** `video-maker qa ~/Videos/dune-part-three-2026-12-16` FAILs: en-short still shows
   Dec 16 and the en re-render was interrupted. Re-render en, then en-short (about 1 hour, voices again).
D. **Dune titles.** `upload/*.json` titles are drafts (no engine title fit < 60 chars with its promise in the hook).
E. **Commit?** Nothing from this upgrade is committed (the spec says commit only when you ask).
F. Your own pictures now need an `images/manifest.json` entry with `"licence": "own"` and an author, or `package` FAILs.

## Your review (look / listen, then tell me)

1. **Theme looks.** marquee, binge and faceoff now have their own sets (art-deco cinema, streaming app, boxing ring)
   and their own style. Watch the new renders and say if each one feels different enough. comic has not been tried
   on Doomsday yet. Re-render one: `node bin/video-maker --brief ~/Videos/avengers-doomsday-2026-12-18/brief.json --template faceoff --format video`
   (it writes `en/video.mp4`; rename it before the next one). The theme previews were checked; the Shorts versions of the new looks were not.
2. **Doomsday long video intro (0:18–0:43).** 3–7 s of music-only animation between lines (host, workspace,
   rundown board). Cut it shorter? It's a template change.
3. **Doomsday Short is 66.5 s** (short_length 60). Keep it, or `--rate-en-short +10%` / cut a line?
4. **Picture 2 in Doomsday** (the "$72 million" hook line) is an auto-picked Flickr photo of Star Wars fans in a
   cinema queue, only 600 px wide. Replace it with `images/2.jpg` (your own) or a `file:` / `query:` in script.md?
5. **Write `original:` and `anchors:` in your scripts.** New front-matter lines (rules in
   `video-engine/docs/master-script.md`). What's original about a video is your take, so it has to come from you.
   Without these lines the run prints a WARN.
6. **Stop or warn?** The originality / famous-face checks only WARN. Set `BRIEF_STRICT_ORIGINAL=1` if you want them
   to stop the run instead (make it the default? tell me).
7. **The monetization rule.** The plan cites TechCrunch (July 2026) for YouTube not paying for mass-produced template
   videos. I have not checked the source; read it once and confirm before we tighten the rules more.

7a. **"Know before Doomsday" video: ready to watch** (`~/Videos/avengers-doomsday-know-before-2026-12-18/`):
   `en/video.mp4` (7:20, new `trailer` template) and `en-short/video.mp4` (57.5 s); the upload kit is in `en/upload.json`; the QA report is `qa/report.md`.
   - Listen to the Indian names (Sacnilk, Prabhas, Baahubali, Allu Arjun, Pushpa, Maoyan, Navbharat). They are respelled
     for Ava with `[say: …]`, and Whisper cannot judge them.
   - The chapter cards say "CHAPTER 03" above a countdown title "4. A big day in China". Keep both numbers, or drop one?
   - Picture 12 is "Yash promoting KGF 2" (search result; the file named in the script was throttled). It is a good fit.
   - The Short uses the vertical engine with the trailer skin, not a full trailer layout.
   - Rotten Tomatoes was 41% / 84% on 18 Dec at 21:00. Re-check before upload, and edit the description if it moved.
   - Load peaked at 9.6 during this render with 2 workers. Should the default be `--workers 1`?

## Needs you to do something first

8. **BrowserOS MCP entry.** BrowserOS neo works on `http://127.0.0.1:9010/mcp` (the trend scout and researcher used it).
   The `browseros` entry you added points at port 9239, where nothing answers. Remove it:
   `claude mcp remove browseros --scope user`. Inside BrowserOS, youtube.com shows a certificate error and reddit.com
   shows a captcha: open each once in BrowserOS and accept/solve it so the scout can read them next time.
9. **Learning from your channel** (weekly click rate and retention → lessons for the next script). Needs a Google
   Cloud project and your YouTube login (OAuth). Say go and I'll write the setup steps; I won't touch your account
   without you.
10. **Your own brand voice (optional).** Record 30 s of yourself (or someone who agrees) reading naturally; the local
    voice can clone it so the channel sounds like no one else. Never a real person's voice without consent.

## Waiting for your go-ahead (not started)

11. **"duo" layout**: famous face large, the new person inset with their name. Until then use `[6, 12]` (anchor
    first) or `[vs: A | B]` in the script.
12. **Agent team**: done. The plan's 8 roles are in `.claude/agents/` (the voice step stays inside the engine). They run one at a time, so the PC copes.
13. **Hindi** (on hold).

## Cleanup waiting on you

14. `~/Videos/avengers-doomsday-2026-12-18/voices/` (190 MB, the six-voice comparison) and `~/Videos/_voicesamples/`
    (18 MB): delete once you no longer need to re-listen?
15. The extra `en/video_*.mp4` copies (about 130 MB each) once you've picked a theme.
