# Original templates (commit 7720593)

The owner asked on 2026-12-20 to go back to the first templates: their animations, the pixel owl's (Pip's) moves,
the cursor, camera zooms and position changes, and the way each section is laid out. This folder holds `core/` and
`themes/` exactly as they were in commit 7720593. Audio, pictures and scripts still come from the current pipeline.

How it is used (`src/project.ts`, `src/pipeline.ts`, `src/schedule.ts`):

- Any template that exists here renders from here: its own `core/kit.js` and `core/base.css`, and its own theme files.
  `BRIEF_ENGINE=current` switches back to `template/themes` + `template/core`.
- Shorts follow the original rule: a theme whose `theme.js` handles `K.VERTICAL` draws its own 9:16 layout; the
  others use the original `vertical` theme in their colours.
- Sections keep their original room: 3.0 s into and 1.9 s out of each section, a 9.5 s warm-up, full typing time.

The only changes made to these files (each is commented in place):

- `core/kit.js` cold open, hook line 3: no crash when the brief has no researched "story" section (master scripts);
  no outlet ring then, and the counter shows the third hook fact with its own label.
- Every theme's prep checklist: the "Reading headlines: N outlets" step only appears when there are headlines.
- `social`, `deck`, `timeline`: no "0 outlets" / "0 headlines" text, and no "Covered by … + N outlets" line
  (the owner's rule: the video never names or counts its sources).
- `vertical`: number tiles, gallery frames, driver cards and the impact callout use `visibility: inherit`, so they
  leave with their scene (a "visible" child stayed on screen into the next beats and the outro).

Unfinished in the original commits, do not use: `arena` (no theme.css), `expo` (empty theme.css).
