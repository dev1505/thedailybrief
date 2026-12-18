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

## Genre → template (picked automatically, rotated daily; `--template <name>` forces one)

| genre / category | templates | look |
|---|---|---|
| news / general | workspace, newsroom, magazine, terminal, canvas, keynote, atlas, timeline, deck, aurora | the classic ten |
| stock, index, currency, crypto (`stock`) | broadcast, trader, arena | live markets TV, trading desk, bull-vs-bear stadium |
| movie, series, entertainment (`movie`) | premiere, streamer, comic, marquee, trailer, cover, keynote | red carpet, streaming app, comic book, film trailer (letterbox, countdown, chapter cards; its own layout, not a premiere skin), film-magazine cover, keynote stage |
| company (`company`) | dossier, expo | investigation board, launch stage |
| person, celebrity (`person`) | cover, social | magazine shoot, social feed |
| Shorts / Reels (all) | `vertical` (shared engine) in the source template's skin | see below |

**Genre themes** (skins over a base template, no own JS; see the `genre-themes` skill to make one):
`marquee` (movie), `binge` (web series), `faceoff` (comparisons, split screens), all over `premiere`. A master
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

Zones (1080×1920) — from 2026 platform safe areas (YouTube/IG/FB/TikTok UI):
| zone | y | notes |
|---|---|---|
| progress bar + chip | 204–302 | under the platform's top UI |
| visual (picture, card, number) | 342–1062 | x 60–940; the right 132 px carry the like/comment buttons |
| karaoke captions | 1088–1346 | 1–2 lines, 54–84 px, 900 weight, dark stroke, active word highlighted |
| mascot band | ~1350–1690 | the host's home; it travels left/centre/right here |
| bottom ~300 px | — | platform caption/handle: nothing important |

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
`{director: false}`, per video with `B.director = false`. In 9:16 the host also travels between three spots of its
band every beat and spins on the twist.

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
