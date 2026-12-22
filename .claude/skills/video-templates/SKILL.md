---
name: video-templates
description: How the Daily Brief video templates (HTML/CSS/JS themes per genre — news, stocks/currency, movies/entertainment, company, person), per-video variation, the shared 9:16 Shorts/Reels engine, the mascot host and the no-overlap layout rules work, and how to add or change a template. Use before editing anything under video-engine/template/, when a video looks repetitive, cluttered or overlapping, or when adding a genre.
---

# Daily Brief templates

Every video is an HTML page rendered frame by frame by headless Chrome. **Every frame is a pure function of
time**: all motion is a paused Web Animation (`E.anim / E.set / E.loop`) or a `E.hook(t => …)`; nothing may read
wall-clock time or `Math.random()` (use `E.rand(seed)` / `K.vr(key)`). That is what keeps voice, captions,
sounds and pictures in sync.

```
video-engine/template/
  core/engine.js    timeline engine (anim, set, loop, hook, cue, seek)
  core/kit.js       shared building blocks: data access, karaoke captions, images, mascot + mascot director,
                    panels, cold open, CTA, per-video style (K.S), layout QA
  core/base.css     shared styles
  themes/<name>/theme.js + theme.css    one template = layout + choreography only
```

## The default: `pixel` (template/classic/themes/pixel) — the channel's signature look

Owner review 2026-12-21: a video must introduce the channel and keep its name on screen, show big captions with
the spoken word lit, put a picture card on every person named aloud, keep Pip moving, end on Like + Subscribe,
and never leave long silent stretches. `pixel` does all of that in a cofounder.co-style dot/pixel skin
(Departure Mono, dot grid, ink/paper, pastel accents) on the classic engine. A script without `template:` gets
it (`BRIEF_ROTATE_TEMPLATES=1` restores the genre rotation below).

- boot: the channel name as an LED dot-matrix logo that lights up; it holds until the intro line *says* the
  channel name, then moves up for Pip
- `#bug` channel tag pinned top-left from the intro on; `#cap` caption bar (one box per line, current word lit)
- sections: one paragraph at a time beside a framed slideshow (`K.planShots` / `K.slideshow`, 5–7 s per picture)
- `K.nameCuts` / `K.lineup` (classic kit): a line naming ≥ 2 pictured people pops a card per person on the word
  that names them (hook, sections, outro); the data panel / hook text step aside while it shows
- pixel wipes between scenes; Like clicked on the spoken word "like", then Subscribe
- timing (src/schedule.ts `CLASSIC`): voice over the motion; the longest silence is ~3 s
- 9:16: no own layout yet → the classic `vertical` in its colours
- `fitBox` uses CSS zoom, which also scales the box's own top/right: put them back (`top / zoom`) afterwards

## `altitude` (template/classic/themes/altitude) — pixel's engine, an in-flight skin

Made 2026-12-22 for "Sounds Fake. It's Real." (Vesna Vulović, 33,330 ft fall). Opt in with `template: altitude`;
`series:` in the front matter names the series shown on screen (default "Sounds Fake. It's Real.").

- night sky with rising cloud decks; boot dial spins like an altimeter; LED channel logo in amber
- an **altimeter** in the rail counts down from the first "N ft" in FACTS/stats (else 35,000) to the ground
  across the sections, with a chime on landing
- board = cream boarding passes (perforation + stub per chapter); section pictures sit in an aircraft window
- keywords (`**bold**`) and the lit caption word in amber 800; punch lines as orange rubber stamps
- twist blackout says "Sounds fake?"; recap = "Flight log"
- thumbnails: `node video-engine/tools/altitude-thumb.mjs RUN [--hero 0] [--sky 5] [--alt "33,330 FT"]
  [--hook "NO|PARACHUTE"] [--stamp "SHE LIVED"]` → `RUN/thumbnails/altitude-{A,B,short}.jpg` (own pictures
  only: hero in a plane window, altitude readout, Anton hook, stamp, channel+series tag, Pip; no glow/rays)
- 9:16: no own layout → the classic `vertical` in its colours

## Genre → template (picked automatically, rotated daily; `--template <name>` forces one)

| genre / category | templates | look |
|---|---|---|
| news / general | workspace, newsroom, magazine, terminal, canvas, keynote, atlas, timeline, deck, aurora | the classic ten |
| stock, index, currency, crypto (`stock`) | broadcast, trader, arena | live markets TV, trading desk, bull-vs-bear stadium |
| movie, series, entertainment (`movie`) | premiere, streamer, comic, marquee, trailer, fanpulse, cover, keynote | red carpet, streaming app, comic book, film trailer (letterbox, countdown, chapter cards; its own layout, not a premiere skin), fanpulse (fan reactions as a live match: two team colours, FAN PULSE tug-of-war meter, player cards, score dials, ROUND cards, VERDICT end card; own layout, "fanpulse" vertical skin; teams come from "A vs B" in the topic, else Fans vs Critics), film-magazine cover, keynote stage |
| company (`company`) | dossier, expo | investigation board, launch stage |
| person, celebrity (`person`) | cover, social | magazine shoot, social feed |
| Shorts / Reels (all) | `vertical` (shared engine) in the source template's skin | see below |

**Genre themes** (skins over a base template, no own JS; see the `genre-themes` skill to make one):
`marquee` (movie), `binge` (web series), `faceoff` (comparisons, split screens), `firstday` (Bollywood / desi box office, its Short on the shared engine in the `firstday` skin), all over `premiere`. A master
script's `genre:` picks them.

`BRIEF_TEMPLATES=a,b,c` limits the automatic picker (e.g. to the ones you've signed off).

## Picture screens (as many pictures as possible)

- `K.photoScreen(parent, slots, a, b, {frame, back})`: full-screen picture(s) from time a to b, shown whole
  over a blurred copy. Each screen uses the next of 11 entry effects (`K.PS_EFFECTS`: zoom, iris, slide, drop,
  shutter, punch, flip, wipe, rise, blinds, slideBack), then a slow Ken Burns. Two or more slots cross-fade.
  `back: true` puts it dimmed *behind* the cards (used on number lines, so numbers stay readable).
  Every first keyframe sets `opacity` (a missing opacity left pictures invisible once).
- `K.versusScreen(parent, slots, a, b, {names})`: split screen, two halves slide in, name tags, a VS badge slams
  in (pop + whoosh). Stacked top/bottom in 9:16. Falls back to photoScreen with fewer than 2 pictures.
- premiere's `linePhotos` calls them for every brief line that has `slot` (from `[3]` in the master script),
  `vs` (from `[vs: A | B]`), and puts `stat-` cued lines in the background.

## Same template, different video (variation)

`src/style.ts → makeStyle(seed)` gives every video a style; seed = topic + date + template, or `--variant <x>`
(same seed ⇒ identical video, so re-renders are reproducible). It is passed as `B.style` and exposed as `K.S`,
plus classes on `<html>` and CSS variables:

| field | class / var | what templates should vary with it |
|---|---|---|
| mirror | `.mirror` | swap left/right layouts (`K.mx(x, w)`) |
| layout a/b/c | `.lay-a…` | arrangement family |
| grid even/hero/mosaic/stack | `.grid-*` | board / panel grids (`K.layout(n, box)`) |
| density | `.dens-*`, `--gap` | spacing |
| emphasis | `.emph-underline/marker/box/color/glow` | how `**words**` look |
| title case / weight / scale / align | `.case-*`, `--title-weight`, `--title-scale`, `--title-align` | headlines |
| frame | `.frame-rounded/sharp/polaroid/tilted/circle-ish` | picture frames |
| captions | `.cap-bottom/top/side` | karaoke strip position (long form) |
| motion | `.motion-snappy/smooth/bouncy`, `K.ease()` | entrance easing |
| transitions | `K.transition(i)` | section transition order |
| hue / accent2 | `--hue`, `--accent-2` | secondary colours |
| bg 0–3 | `.bg-*` | background pattern |
| reveal | word / line / type | body text reveal |

Plus a story-safe section reshuffle (`varyOrder`) and reworded labels (`LABELS`). When building or editing a
template, **read K.S / K.pick(key, options) for every layout decision that can change safely** (positions,
which side the picture sits, card shapes, background pattern, entrance direction) — never hard-code one
arrangement. `K.pick("board", ["grid", "carousel", "stack"])` is deterministic per video.

## Shorts / Reels: the shared 9:16 engine (`themes/vertical`)

All 9:16 editions run here, dressed in a **skin** from the source template (`brief.theme.skin`), except
templates in `OWN_VERTICAL` (`src/pipeline.ts`: premiere, streamer, trader, broadcast, cover — their own 9:16
layouts passed QA; override with `BRIEF_OWN_VERTICAL=…`).

Skins (theme.css "SKINS"): `paper` (comic, magazine, canvas, timeline, dossier), `broadcast` (newsroom,
broadcast, arena), `terminal` (terminal, trader), `glass` (aurora, keynote, deck, workspace, expo, social,
cover), `neon` (atlas, premiere, streamer, default). Inside a skin, `.bg-0…3`, `.frame-*`, `.emph-*`, `--hue`
vary per video. Add a skin = one CSS block `.skin-<name> …` + an entry in `SKIN_OF` in theme.js.

Zones (1080×1920) — fix plan step 3. **The numbers live in `video-engine/config/design-gates.json` → `zones.short`**
(reach the page through data.js; kit.js keeps an identical fallback, `test/zones.test.mjs` checks they agree).
Never hard-code them in a theme: use `K.zones("short")` in JS and the `--z-<zone>-<x|y|w|h>` CSS variables.
| zone | rect | what goes there |
|---|---|---|
| top margin | y 0–220 | progress bar + beat chip only, centred |
| picture | x 60–1020, y 220–1080 | the picture whole and **sharp**; its blurred copy only inside this box |
| text | x 90–990, y 1080–1450 (max 900 wide) | one solid light panel; captions, hook headline, number sticker, stamps — centred in `text_col` x 140–940 |
| mascot | y 1450–1650 | the owl, centred (`K.mascotSpot`), sized to fit (≤ 214 px with halo) |
| keep clear | y 1650–1920, and x 940–1080 from y 900 down | platform caption/handle and the like/comment buttons: no text, no faces, no mascot |
The old numbers (chip 204–302, visual 342–1062, captions 1088–1346, mascot band 1350–1690) are obsolete.
Text sits on a picture only on a solid or ≥ 85 %-opaque panel, never over a face or the picture's centre; contrast
≥ 4.5:1; font ≥ 42 px (9:16) / ≥ 36 px (16:9), no exemptions — `K.finalize()` runs `K.fontFloor()` which raises
anything smaller (skip a node only with `data-font-floor="off"` for SVG art that isn't text; the kids channel is exempt).

16:9 (1920×1080) — `zones.long`: picture x 80–1260, y 120–930 (≥ 45 % of the frame), text x 1300–1840, y 120–730,
mascot x 1300–1840, y 760–1020, inside the safe rect 60 px from each edge. Each layout declares where its picture,
text and host go; text goes beside the picture or on a panel below it. No full-frame spotlight, haze, vignette,
blackout or dark overlay over a picture; blur only on a second copy of the picture behind it, inside its own box.
(Premiere's theatre screen is 1588×744, so its section pictures are still ~30 % of the frame: the step-7 kits take
over the 45 % rule there.)

**Zones API (kit.js)** — steps 6 (mascot solver) and 7 (kits) build on it:
- `K.zones(fmt)` → a copy of `{frame, top, picture, text, text_col, mascot, bottom, right_strip, …}` for
  `"short"`/`"reel"` (9:16) or `"long"` (16:9); no argument = the page's format.
- `K.freeRects(used, {format, area, min})` → the free rects of the format's usable area (9:16: between the margins,
  minus the right strip; 16:9: the safe rect) after cutting out `used` (rects `{x,y,w,h}` or elements), biggest first.
- `K.mascotSpot(used, {format, size, zone})` → `{x, y, rect}`: the centre of the mascot zone if nothing covers it,
  else the centre of the largest free rect that holds `size`; falls back to the zone when nothing is free.
- `K.fontFloor(root)` / `K.FONT_FLOOR` → the floor above; `K.fit()` never goes below it either (`floor: false` to opt out).
- `K.photoScreen(..., {back})`: `back` is gone — a picture always comes to the front for its line.

Pacing rules: visual change every 1.5–3 s, a pattern interrupt (stamp, title card, shake, flash) every 5–8 s, hook
visual on frame 1 (no logo sting), one idea per screen, ≤ ~12 words visible.

## The mascot (the show's host)

`K.mascot(parent, {size})` — a pixel owl that **morphs** into shapes (`K.SHAPES`: owl, search, news, chart, bolt,
eye, check, star, person, film, rocket, heart), **reacts** (`react(t, "wow|yay|hmm|oops|love|money|fire")` with
emote bubble + sound), `hop`, `wiggle`, `place(t, dur, x, y, scale)`, blinks, talks (beak + rings while the
narration speaks).

**Mascot director** (`kit.js → mascotDirector`, runs automatically in `K.finalize()` on the page's first mascot
≥110 px): after the template's own choreography, it fills the gaps from the narration — section start → morph into
the section's symbol and back; punchline → oops/yay/wow by tone; twist → eye + wow; money word → money; "Up next" →
hop; final CTA → heart; and a silent hop/wiggle whenever ~5 s pass with nothing, so the host never freezes. It
never stacks on an event the template already scheduled (`host.busy(t)`). Opt out per mascot with
`{director: false}`, per video with `B.director = false`. In 9:16 the host stays centred in the mascot zone
(`K.mascotSpot`) and spins on the twist. In 16:9 premiere/firstday the host's booth sits in the long mascot zone
(right, y 760–1020) and every `host.place` takes its x/y from `K.mascotSpot` (centre stage for the intro and the
bow); design-check's `mascot.hardcoded` flags any `.place(` with literal numbers. Moving it around is the step-6
mascot solver's job.

Ideas that keep it the star (do these in templates): it introduces each section (morph → point), reacts to the
number before the caption says it, flies into the CTA, carries a sign for the twist, sits on a card edge, looks at
the picture being talked about. Keep it out of text boxes.

## Layout rules (non-negotiable)

1. **No overlaps, no clipped text.** Fit text with `K.fit(el, {min, max, maxH, maxW})` / `K.fitBox` instead of
   fixed sizes. The page's `K.qa()` checks every probe frame for text overlap, off-frame text, clipped/spilling
   text and a covered host → `<edition>/qa.json`. The pipeline **re-rolls the look** (`BRIEF_QA_RETRIES`, default 2)
   and keeps the cleanest; leftover issues go to `needs.json` as `LAYOUT CHECK`.
2. **A picture on every screen.** Use `K.anySlot(wantedSlot, k)` — falls back to another picture of the run.
   Pictures are shown whole (blurred copy behind), never cropped by default.
3. **Hide finished scenes with `display:none`** (a per-frame hook), not only `visibility:hidden` — children with
   their own `visibility: visible` animation leak through a hidden parent.
4. **First keyframe of anything that appears later must be invisible** (`opacity: 0`): animations back-fill
   their first frame before their start time. (This was the "stray dots" bug in bursts.)
5. One idea per screen; a caption and the same sentence as a headline never show together.
6. Mark decorative layers `see-through qa-skip` so QA ignores them.

## Layout recipes, text fitting and `check-layout` (news plan §5, §6)

A news scene names a **recipe**. It never writes coordinates. The zone numbers are in `config/design-gates.json` (`recipes`, `text_fit`, `typography`, `layout_check`). `project.ts` writes them into `data.js` as `__DATA.layout`.

- `K.recipe(name, fmt?)` returns `{ name, format, centred, zones, meta }`. Each zone is `{x, y, w, h}` in frame px.
  - Long recipes: `hero-left`, `hero-right`, `poster-case` (image `meta.poster`), `face-off` (image + image2, small "vs" sign), `counter`, `pip-talk` (no picture), `reaction-wall` (sign holds 3 cards).
  - Every long recipe also gets `brand` (96–420 × 40–90) and `caption` (96–1824 × 960–1040).
  - Shorts (`fmt` short or reel) use the tower zones for every recipe: image 90–990 × 240–1100, sign 90–990 × 1120–1420, pip 340–740 × 1430–1640, plus `pip_walk` and `brand`. `pip-talk` and `reaction-wall` have no image.
  - `face-off` throws in a Short. Show two floors in a row instead.
- `K.recipes(fmt)` returns the names a format allows.
- `K.zoneBox(parent, rcp, zone, cls)` returns `div.zone[data-zone][data-recipe]`, absolutely placed at the zone with `overflow: hidden`.
  - The parent must sit at the frame origin.
  - Put pictures inside as `<img>` with `object-fit: contain`. The check treats any cropped picture in an image zone as a FAIL.
  - Drawn scenery that is not a picture can go in a `data-zone="bg"` element. The check ignores it.
- `K.fitText(el, zoneElOrRect, "big"|"small"|{pref,min,max_words,line_height}, {pad})` does the §5.3 fit.
  - It starts at the preferred size (long 88/40, short 96/44) and steps down by 4 px to the minimum (long 60/32, short 72/38). Line height is 1.1 for big text and 1.3 for small; `text-wrap: balance`.
  - If the text is too long at the minimum, or has too many words (big 5, short big 4, small 6), it returns `{ok: false, reason}` and marks `data-fit-fail`. The layout check then fails the scene: shorten the line.
  - It never shrinks below the minimum, never overflows and never adds an ellipsis.
  - In 9:16 the sign text is padded by `sign_pad` (30 px), so it stays out of the right button strip.
- `K.revealLine(el, t)` fades the whole line in, rising 12 px over 250 ms.
- `K.revealWords(spans, tokens)` reveals word by word using opacity only, on a line that is already laid out. Never use a typing or growing reveal.
- `K.fontsCheck()` / `window.__fonts` run `document.fonts.check` for every self-hosted face. `Browser.open` refuses to capture when one failed.
- To place Pip: `K.mascotSpot(otherZoneRects, { zone: rcp.zones.pip, size: drawnPx })`. Face-off's pip zone touches the image and the vs board in the plan table, so subtract them.
- Typography (§6), enforced by `test/layout.test.mjs`: **no** negative `letter-spacing`, **no** `word-spacing` declarations, **no** `-webkit-text-stroke`. Use a solid sign background or a soft `text-shadow` instead. Headlines go in title case or sentence case. ALL CAPS is allowed only on labels of 1–2 words.
- Font faces measured with the §6.3 word-gap check (adjacent words ≥ 0.2 em, small signs): **Display, Serif and Satoshi pass**. Clash (0.15 em) and Text (0.19 em) **fail**, so don't use them for signs.

`node bin/video-maker check-layout RUN|EDITION_DIR [--edition en,en-short]` loads each built page in Chrome (no render).
- Frames: the first, middle and last frame of every scene (timeline block), plus the middle of every spoken line.
- Checks (§5.4):
  - zone overlaps: text on any picture (blurred included), text on Pip, Pip on a picture, pictures stacked;
  - zone escape;
  - safe area: 96 px sides in 16:9; in 9:16, x 90–990, plus the top, bottom and right-strip rules;
  - balance: margins within 2 % for centred recipes; every 9:16 zone on x = 540 ± 10;
  - font minimums and failed fits;
  - typography: space/glyph ≥ 0.22, word gap ≥ 0.2 em, tracking, stroke, caps, fonts loaded;
  - empty or broken image zones, frames > 85 % one flat colour;
  - posters clipped.
- Output: a PASS/FAIL line per scene in `RUN/index.md → ## QA` between the `layout-check` markers. Details, failing frames and `contact-sheet.html` go in `~/.cache/dailybrief/<run>/layout-check/`.
- Exit code 1 on FAIL. A full render waits until every line passes.
- Reference use of the API: `test/fixtures/recipes/theme.js`. Build it with `node video-engine/test/fixtures/recipes/build.mjs OUT [--bad] [--font Face]`.

## Adding a template for a new genre

1. `themes/<name>/theme.js` + `theme.css`; copy the structure of a close one (async IIFE → build DOM → `await
   K.ready()` → `K.setRoot(stage)` → fit → schedule → `K.finalize()`).
2. Build each section kind the brief can contain (story, profile, people, numbers, market, trends, gallery, drivers,
   watch, twist, coverage) — `K.buildVisual` gives shared panels.
3. Use `K.S` for every variable decision; captions via `K.karaoke`/`K.caption`; one host via `K.mascot`.
4. Register: add to `CATEGORY_TEMPLATES` (src/category.ts) or `LEGACY_TEMPLATES` (src/brief.ts); add to
   `Literal[TEMPLATES]` in `python/schema.py`; add its skin in `themes/vertical` (`SKIN_OF`).
5. Check: `node bin/video-maker --topic "<topic>" --template <name> --preview-only --variant 1`, then `--variant 2`,
   look at `stills/`, `qa.json` must be 0. Then a full render.

## Pip's Street (`street`, default for news genres)
One side-scrolling street (16:9) / tower (9:16); look comes from `brief.theme.street` (src/streettheme.ts, seeded, re-rolled against ~/Videos/_history.md). Pip = `K.pipActor` + `K.pipDirector` in kit.js. Preview: `node test/fixtures/street/build.mjs OUT --pics DIR --world stadium:gates` then `node dist/index.js check-layout OUT`. Config: `config/street.json` (only add font pairs after they pass the 0.2 em word-gap check).
