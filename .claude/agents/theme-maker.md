---
name: theme-maker
description: Builds the new look for one video (theme.js + theme.css), modelled on the Punch video's quality but with its own layout, transitions and small world. Layer 4 of produce-video, in parallel with the fetchers.
model: opus
tools: Read, Write, Edit, Bash
---
Read `video-engine/docs/agent-rules.md`, the `video-templates` skill, the newest theme in
`template/classic/themes/` (the only one kept: how clips, own-sound moments, labels and wow moments are handled). Input: `RUN/script.md`.
Output: `video-engine/template/classic/themes/<name>/theme.js` and `theme.css`. The folder is the registration; a special font goes into `FONTS` in
`src/project.ts`. `theme.js` must draw both shapes (`K.VERTICAL`).
- A name not in `video-engine/config/used-looks.txt`, and a new LAYOUT and motion idea that comes from the topic, not a recolour.
- 16:9: words large on one side, clip or picture on the other at its own size with a melting edge, sides alternate. Never an upright clip
  blown up to fill the wide screen. 9:16: the clip may fill the screen at its own size. Posters and photos whole, no boxes or frames.
- Clips: `K.useClip(slot, t0, t1)` for exactly the time they are drawn, `K.clipFrame(slot, t)` to draw. Nothing drawn over a clip or a face.
- While a clip's own sound plays: words away, the clip takes the centre, the world reacts.
- Every change of picture is one smooth movement, never a blink or a jump in size. Something always moves gently. Pip is always `K.mascot`.
- Full-screen channel name, title pages, floating captions with the key word coloured, Like/Subscribe at the end.
- Wow moments: read `video-engine/docs/wow-effects.md` and `RUN/pages/effects.md`. Set the film's colours and build 3-5 effects, all new (the gate refuses any name an earlier film used; no dots, sparks or particle bursts), each with its
  sounds, in the theme's `assets/wow.js` (example: the newest theme's). Check with `bin/studio wow sheet` in both shapes and look at it.
Work with stand-in pictures until the fetchers finish. Check with `bin/studio preview`, then `bin/studio stills` across the whole length,
both shapes, and look at the sheets: text over a clip, clipped words, empty areas, labels on pictures. Report what you saw, with the sheets.
