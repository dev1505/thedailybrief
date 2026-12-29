# The film engine

`core/` is the engine of every studio film; `themes/` holds the look of the newest film only (each film gets a new one, used ones are deleted:
see the `video-templates` skill; the old ones are in the git tag `all-old-themes`). What follows is the history of `core/`.

# Original templates (commit 7720593)

The owner asked on 2026-12-20 to go back to the first templates: their animations, the pixel owl's (Pip's) moves,
the cursor, camera zooms and position changes, and the way each section is laid out. This folder holds `core/` and
`themes/` exactly as they were in commit 7720593. Audio, pictures and scripts still come from the current pipeline.

How it is used (`src/project.ts`, `src/pipeline.ts`, `src/schedule.ts`):

- Any template that exists here renders from here: its own `core/kit.js` and `core/base.css`, and its own theme files.
  `BRIEF_ENGINE=current` switches back to `template/themes` + `template/core`.
- Shorts follow the original rule: a theme whose `theme.js` handles `K.VERTICAL` draws its own 9:16 layout; the
  others use the original `vertical` theme in their colours.
- Sections keep a little more room than the current engine: 2.6 s into and 1.5 s out of each section, a 6.5 s warm-up,
  typing capped at 3.2 s (the original 3.0 / 1.9 / 9.5 s and uncapped typing left long silences at the start).

The only changes made to these files (each is commented in place):

- `core/kit.js` cold open, hook line 3: no crash when the brief has no researched "story" section (master scripts);
  no outlet ring then, and the counter shows the third hook fact with its own label.
- Every theme's prep checklist: the "Reading headlines: N outlets" step only appears when there are headlines.
- `social`, `deck`, `timeline`: no "0 outlets" / "0 headlines" text, and no "Covered by … + N outlets" line
  (the owner's rule: the video never names or counts its sources).
- `vertical`: number tiles, gallery frames, driver cards and the impact callout use `visibility: inherit`, so they
  leave with their scene (a "visible" child stayed on screen into the next beats and the outro).

- Owner rules of 2026-12-21, in `core/kit.js` / `core/base.css` for every classic theme: a picture plan
  (`K.planShots`, `K.slideshow`: one whole picture at a time, a new one every 5–7 s, taken from the pictures the
  spoken lines name); the cold open shows its pictures whole in a frame beside the text (a blurred copy behind);
  Pip's pod flips dark/light when it would match what is behind it; person names and story captions sit under
  their photo; the layout QA reports `text-picture` when text and a picture are stacked.
- `timeline`: a screen-fixed picture dock on the right in the warm-up, every section, the recap and the end; a
  section shows its title and only the line being spoken (numbers kinds keep a compact data panel), never all
  paragraphs; the camera centres left of the dock while it is up.

Unfinished in the original commits, do not use: `arena` (no theme.css), `expo` (empty theme.css).
