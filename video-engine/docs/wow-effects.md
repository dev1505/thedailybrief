# Wow moments

One big designed effect with its own sound, a few times per film. The owner, 29 December 2026: "check for latest and craziest animations effect,
check best suitable and fitting sounds"; people should come back for how the films look and sound, whatever the topic.
Code: `template/classic/core/wow.js` (pictures), `src/wowsound.ts` (sounds), `src/wow.ts` (timing).

## The grammar (every effect has it)

1. **Build-up** under the voice, 2.5-4 s: it grows faster, brighter, denser. A rising sound does the same.
2. **Silence** right after the last word, 0.42 s: the light goes down, music and effects are muted. This is what makes the hit big.
3. **Hit**: deep impact, short flash, shock wave, camera kick. The answer is on screen in the same frame.
4. **Payoff**, 1.5-3 s, calm and sharp, nobody speaks. Then it lets go of the screen.

In the script, at the end of a line, always with a pause:

    - The main tool alone cost about this much, they reportedly said. [161] [wow count ~3 hold=1.6 | $2,000] [pause 2.4]

`~3` build-up seconds, `hold=1.6` payoff seconds, `+0.3` a longer silence. After `|`: the effect's words, or `pic 31` for a picture of the script.
Pause = hold + about 0.8. The line's own words stay readable as a caption.

## When

- Long film 4-7 moments of 3 kinds or more, Short 2-4. Between them the film is calm: clips breathe, few slow changes. All big = nothing big.
- Only on something worth it: the number, the name, the turn, the answer. The effect must SAY the line: a thing that vanished shatters,
  a cost spins up, many small things become one, a journey is a dive. If any other effect would do as well, it is the wrong one.
- The voice sets it up without giving the answer ("cost about this much"), the hit gives it. Never the same effect twice in a row.
- One colour world from the film's theme, never a rainbow. Never over a clip that is meant to be watched, never two things at once.

## Never the same effect in two films

The owner, 30 December 2026: "effects used in video are same as that of voyager, that fire and dot blast effect, I have also told you not to use same things
repeatedly". So:

- **Every** effect of a film is new, not only one of them. `studio gate` (`wownew`) refuses any name in `config/used-wows.txt`. A new name for an old
  picture is the same thing again.
- Used up for good: anything where dots, sparks, embers or particles fly together or burst apart (`morph`, `assemble`, `slam` with sparks). Two films had it; to
  a viewer it is one effect. The ready-made ones in `core/wow.js` are there to learn from, not to use.
- Best source: the real thing in the story, moved in a way that says the line. The balcony film: a real pane slides across his balcony and the
  bulletproof one stands behind it; letters climb over the real railing and fall asleep; the lamps in the photo go on one by one and he stands there; the
  crowd plays inside the words; the camera rises through the ceiling to his parents. Real footage and real photos, full screen, sharp.
- More than an editor can do (the owner on the balcony film, 31 December 2026: "so simple that it could have even been made with the simple video editor"): real depth, a camera that
  moves through the scene, a subject that leaves its frame, a picture that is physically cut (the KING cards film), a mask that opens in pieces, letters of stone pulled out of a word. A pane, a fade or a slide alone is not a wow moment.
- Never a cut-out person on a drawn background, never fake glass on a photo: "looking like if we photoshopped it in a cheap manner".

`bin/studio wow list` shows the effects and in how many films each was used. See and hear one without a film:
`bin/studio wow sheet /tmp/a.jpg --short --theme THEME --run RUN "name | WORDS"`, `… wow clip /tmp/a.mp4 "…"`.

## Building them

The theme-maker builds them in the theme's own
`assets/wow.js`; the newest theme is the example. The file starts with the film's colours: `WOW.look({bg, lo, mid, hi, ink, accent, font, weight, light})`,
light = `pool`, `halo`, `beams` or `none`. Then:

    WOW.add("name", { build: 3.6,
      sound(w, S) { S(w.from + 0.2, "riser", w.hush - w.from - 0.2, 0.7); S(w.hit, "impact", 1.3); },   // time, sound, seconds, loudness
      async make(w, G) { …prepare once…; return { draw(t, x) { … }, camera: (t) => [x, y, z, roll], blur: 16 }; } });

- `w`: `args, from, hush, hit, to`. `t` = film time, `x = t - w.hit`. Everything is a pure function of `t`: no clock, no `Math.random` (use `G.hash`).
- `G`: `thing` (word or picture), `text`, `plane`, `cut` + `pieces` (particles), `pane` + `shards`, `glass`, `flow`, `sparks`, `program` + `use` (own shaders), `V` (upright).
- `blur` = pictures mixed into one frame for true motion blur: 16-18 for fast things, else a ghost row appears.
- `clip N` / `pic N` as arguments: the newest theme's `source()` turns a clip of the film or a photo into a live full-screen texture; ask for the clip frame at `G.lightU().T`.
- Start from the film's own world (film strips for a film about film, tickets, waves, thread, ink), not from "a cool effect".

Sounds: `riser swarm reel spin whoosh zip click thud impact drop shimmer crack glass scatter`. All synthesised, so no licence. A real recorded
sound of the thing itself on top (`[sound …]`) is even better.

## Numbers that work

Silence 0.15-0.5 s before a hit; the riser ends within 20 ms of it. Hit about 8 dB over the music, mostly under 150 Hz. A whoosh peaks within
150 ms of the cut. Small clicks 20-60 ms, dry. Quiet for 1.1 s or more after the hit before anybody speaks.

## Check

Sheet with frames in the build-up, 0.05 s, 0.4 s and 1 s after the hit, both shapes. Look for: grey wash instead of a flash, ghost rows, a word cut at
the edge, dark boxes round words, light stripes through a face, two texts on top of each other, captions crossed by flying things.
Sound: the loudness must rise, drop to nothing, jump, fade. Say in the report that nobody heard it by ear.

## A film without a voice, cut to a song (theme `twelve`, the New Year greeting)
- `own_voice: /full/path/takes.json` with silent takes (a soft hiss, one wav per line, its length = the beats it covers) and `music_first: 1`: the song plays in stereo at full level, the takes are not heard.
- Only a song whose licence allows it on YouTube (NoCopyrightSounds: free with its credit text). `pages/song.json` says which bars play and where it is silent; `tools/song-bed.mjs` cuts it on the beat.
- Count in bars: at 128 beats a minute two bars are 3.75 s, one place each. Silence 0.35 s, then the hit exactly on the first beat of the drop.
- A `[sound bN …]` starts at least 0.3 s after its clip appears, or the studio cuts it from the clip before.
