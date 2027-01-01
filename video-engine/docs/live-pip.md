# Live Pip: he moves and transforms in every film

The owner, 31 December 2026: "The mascot should move as per the situation along the screen so that it feels live and more lovely, it should also
transform into other shapes as it used to do … so lets say if the scene comes of like then it can transform into like icon from owl etc but make
something smart and more creative out of it and **this should be reflected in all videos from now, i do not want to repeat these things everytime**."
And: "bottom portion is covered by short title and other things but still our channel name as well as mascot is seen to be present at bottom, also
the mascot's size is very small".

So: every film, long and Short. The gate checks `pip` and `bottom` refuse a film without it.

## What Pip does

- **Big.** 236 px in a Short, 196 px in a long film. Never under 200 / 170.
- **Travels.** He flies in arcs, on small wings of his own dots, when the picture changes. He looks where he is going, then at what is being shown,
  hops on the stressed words, blinks and talks.
- **Becomes the thing that is named.** 157 things, each with its own movement and sound: the bell rings, the key turns, the bulb glows, the gift opens
  and what was inside comes out. He picks them from the words by himself; the script only marks what a word can't tell.
- **Acts in the big moments.** The film's own idea: in the Doom Short he hammered two letters out of a name, dived through the gap and searched the credits
  with a magnifier until he hit the empty line. This is where a new film shows its wit. Think of two or three such things per film.
- **Presses the buttons.** On the last card he is the thumb that presses Like, the bell on Subscribe and the play button of "Watch the full video".
- **Never blocks the scene.** The owner, 1 January 2027, on the first greeting Short: "the mascot really blocks the scene and the alphabets are also too damn
  big … it is all cluttered and nothing is seen properly". So in a film of full-screen clips he sits INSIDE the line of words, beside the caption, changing
  sides with it (`seat`), and flies only across the change of clip. One block of words in the lower third, the top two thirds belong to the clip,
  and the clip fills the whole frame: no band of water, colour or pattern that makes it smaller.
- **Never in the way.** Not on a face, not on words, not in the part of a Short the app covers. `bin/studio preview` looks for the quiet places by itself.
- The same owl, dot for dot (`K.mascot`). His dots only re-arrange themselves: no sparks, no bursts.

## In the script

| Mark | What it does |
| --- | --- |
| nothing | he finds things by the words ("hotel" → key, "money" → banknote, "again" → arrows) |
| `[pip gift @present]` | turn into the gift when "present" is said (`+0.4` = later, `-0.4` = earlier) |
| `[pip gift+hockey @hockey]` | the gift opens and a hockey stick comes out |
| `[pip gift=shake @knew]` | the gift, with another movement |
| `[pip off]` | stay the owl on this line (serious or sad lines) |

The things: `grep -o '^  "[a-z0-9]*"' video-engine/template/classic/core/pip-things.js`. One missing? Add a line to the list in `tools/pip-things.py` and run it.
A thing only this film has (a mask, a car): `python3 video-engine/tools/pip-things.py --own RUN name stamp x,y,w,h cut-out.png "words"`.
Choose things that stand out from the picture behind them: a grey mask on grey armour could not be read.

## In the theme

```js
const pip = PIP.live(stage, {
  cuts: [12.3, 17.8],                          // seconds when the picture changes
  keep: (t) => [[x, y, w, h]],                 // every text on the screen at t, the channel name too
  pic: (t) => ({ slot, rect: [x, y, w, h], uv: [u0, v0, u1, v1], time }),  // the picture on the screen and which part of it is seen; time = seconds into the clip
  seat: (t) => ({ x, y, s }),                  // his fixed place beside the words, when the clip fills the frame (instead of looking for a quiet spot)
  lift: 600,                                   // px: on the way from one side to the other he flies over the words, not across them (600 in a Short, 470 in a long)
  focus: (t) => [x, y],                        // what is worth looking at
  cameo: window.MYFILM.cameo,                  // his part in the big moments
  pod: { a: "#24493e", b: "#06100c", rim: "rgba(125,255,190,.62)", dark: true },   // the glass in the film's colours
  end: { t, like: [x, y], bell: [x, y], full: [x, y], s: 0.5, fs: 0.62 },   // last: "heart" = what he becomes at the end when there is no full video         // middle of the three buttons' picture places on the last card
});
// light a button when he touches it, and leave the picture on it
lit(likeButton, t >= pip.hits.like); pip.print("like", likeButton, t, 84);
```

`cameo` belongs to the film's effects (`assets/wow.js`): `{ effectname: [{ at: "from|hush|hit|to", dt: 0.3, x, y, s, thing, act }] }`. Give every step
0.9 s for the flight. Keep him off the words of the effect. An effect without a cameo: he flies out before it and comes back.

## Check

1. `bin/studio pip RUN short`: size, flights, things, the longest time without anything new, words in the covered part, and a second-by-second plan.
2. `bin/studio stills RUN short 8x3 …` at the times where he changes, inside flights and in every big moment. Red = covered by the app.
3. The gate: at least one flight per 9 s, one thing per 13 s, never 9 s without something new, never on words, nothing below y 1470 of 1920 in a Short.

## The bottom of a Short

The app puts its title, the channel, the sound and the buttons over the bottom 450 px (of 1920) and over the right 120 px of the lower half.
Pictures may run on down there; words, the channel name, buttons and Pip may not. The same for the thumbnail: `tools/poster-thumb.mjs` refuses it, and
takes `pip: { x, y, r: 108, name: 42 }` for a big Pip with the channel name under him.

**True stories about people who died:** look at what the words turn him into (`bin/studio pip RUN long`). "Disappeared" makes a ghost by itself: give the word another thing (`[pip compass @disappeared]`).
