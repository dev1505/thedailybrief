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

## Effects

| Name | Good for |
| --- | --- |
| `assemble` | many small things become one word or picture |
| `morph` | A turns into B turns into C |
| `shatter` | something ends, breaks, is taken away; the second word stands behind it |
| `glass` | one thing with several states |
| `count` | an amount, a price, a score |
| `orbit` | one picture chosen from many |
| `dive` | through years, places, names |
| `slam` | a short hard sentence, one word per beat |
| `filmstrip` (theme twosides) | pictures, films, archives |

`bin/studio wow list` shows them and in how many films each was used. See and hear one without a film:
`bin/studio wow sheet /tmp/a.jpg --short --theme twosides --run RUN "filmstrip | pic 31 | pic 30"`, `… wow clip /tmp/a.mp4 "count | $2,000"`.

## A new one for every film

`studio gate` refuses a film without an effect no earlier film had (`config/used-wows.txt`). The theme-maker builds it in the theme's own
`assets/wow.js`; `twosides` is the example. The file starts with the film's colours: `WOW.look({bg, lo, mid, hi, ink, accent, font, weight, light})`,
light = `pool`, `halo`, `beams` or `none`. Then:

    WOW.add("name", { build: 3.6,
      sound(w, S) { S(w.from + 0.2, "riser", w.hush - w.from - 0.2, 0.7); S(w.hit, "impact", 1.3); },   // time, sound, seconds, loudness
      async make(w, G) { …prepare once…; return { draw(t, x) { … }, camera: (t) => [x, y, z, roll], blur: 16 }; } });

- `w`: `args, from, hush, hit, to`. `t` = film time, `x = t - w.hit`. Everything is a pure function of `t`: no clock, no `Math.random` (use `G.hash`).
- `G`: `thing` (word or picture), `text`, `plane`, `cut` + `pieces` (particles), `pane` + `shards`, `glass`, `flow`, `sparks`, `program` + `use` (own shaders), `V` (upright).
- `blur` = pictures mixed into one frame for true motion blur: 16-18 for fast things, else a ghost row appears.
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
