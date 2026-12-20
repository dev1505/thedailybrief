# The Daily Brief Kids — build contract

The plan this implements: `/mnt/c/Users/devsh/Downloads/The Daily Brief Kids implementation plan.md`.
Types: `video-engine/src/kids/types.ts`. Read both before you touch anything.

**Rule one: reuse the Daily Brief engine.** A kids episode is turned into an ordinary `Brief`
(`src/brief.ts`) with `theme.template = "kids"` and an extra `kids` block (`KidsMeta`), then rendered by the
normal `pipeline.run({ brief })`. Voice, timeline, frame capture, stills and layout QA, resume, run-state, the
render lock and ffmpeg muxing are not rewritten.

## Who owns which files (never edit another agent's files)

| Owner | Files |
|---|---|
| lead (Opus) | `src/kids/types.ts`, `src/kids/build.ts`, `src/kids/bank.ts`, `src/kids/episode.ts`, `src/kids/cli.ts`, `src/brief.ts`, `src/schedule.ts`, `src/pipeline.ts`, `src/director.ts`, `src/audio.ts`, `src/index.ts`, `python/schema.py`, docs, skills |
| sonnet: mascot | `template/core/kit.js` (kid mascot + pup only, additive), `template/core/base.css` (additive) |
| sonnet: template | `template/themes/kids/` (theme.js, theme.css, theme.json) |
| sonnet: qa | `src/kids/checks.ts`, `src/kids/compile.ts`, `src/kids/package.ts`, `test/kids-*.test.mjs` |
| haiku: bank | `video-engine/kids/bank/*.json`, `video-engine/kids/bank/phonics.json` |
| haiku: art A | `video-engine/kids/library/fruits/`, `video-engine/kids/library/things/` |
| haiku: art B | `video-engine/kids/library/animals/`, `video-engine/kids/library/vehicles/` |

## Laptop rules

4 cores and 7.6 GB of RAM, shared by every agent at once.
- No full video renders.
- Only the template agent opens Chrome, for still images only (`--preview` / stills), with 1 worker.
- `npx tsc --noEmit -p .` is fine. Don't run `npm test` in a loop.
- Don't commit. Don't touch `~/Videos/` runs other than `~/Videos/kids/`.

## Kids brief: how an episode maps onto a Brief

- **Empty arrays:** `intro`, `workspace`, `prep`, `board` and `takeaways`.
- **`prompt`:** "".
- **`director`:** `false`. The kids template animates the mascot itself.
- **`hook`:** hello lines, with cue `hello`.
- **`sections`:** one per beat. Each section's `title` is its first spoken line. Every line carries a `cue` (a `KidsCue`).
- **`outro`:** lines with cues `recap`, `favourite` (with a pause), `next` and `bye`.
- **Pauses:** `line.pause` = seconds of silence held after the line. The interaction wait is 2.5–3 s after `ask`, and 1.2–1.5 s after `say`/`favourite`. The schedule turns these into real silence (`src/schedule.ts`).
- **Timeline (kids branch):** blocks are `hook`, `sec-0`…`sec-N` and `outro` only, in both 16:9 and 9:16. There are no boot, workspace, prep, board or recap blocks.

### Section kinds and `visual`

| series | section kind | visual | line cues in order |
|---|---|---|---|
| what-is-this | `reveal` | `{ item: i, reveal: RevealStyle, beat?: true }` | title `clue` → `ask` (pause 3) → `reveal` → `name` → `say` (pause 1.5) → `fact` → optional `joke` |
| first-words | `word` | `{ item: i }` | title `show` → `name` ×2 → `color` or `sound` → `say` (pause 1.5) |
| abc | `letter` | `{ letter: true }` | title `letter` → `sound` ×1–3 → `trace` |
| abc | `word` | `{ item: i, highlight: [0] }` | title `word` → `name` → `sound` |
| abc | `story` | `{ items: [0,1,2] }` | `story` lines (the mini-story using all three words) |

`brief.kids.items[i]` holds the picture as **inline SVG markup** (`svg`), the word, colours, sound, fact and reveal
style. The template draws pictures from `K.B.kids.items[i].svg`, never from `K.IMG`.

### Example

This is a small slice of a what-is-this episode:
```json
{
  "theme": { "template": "kids", "accent": "#ff7a59", "accentInk": "#c2410c", "category": "kids" },
  "director": false,
  "kids": { "series": "what-is-this", "episode": "wit-fruits-01", "theme": "fruits", "themeLabel": "Fruits",
            "ageBand": "3-5", "goal": "Name 10 common fruits and their colours", "mascot": "Hoot",
            "side": { "name": "Pip", "kind": "pup", "joke": "Pip thinks every fruit is a ball" },
            "items": [{ "key": "apple", "word": "apple", "wordEn": "apple", "article": "an", "reveal": "silhouette",
                        "colors": ["red", "green"], "fact": "Apples can be red, green or yellow.",
                        "svg": "<svg viewBox=\"0 0 400 400\">…</svg>", "asset": "fruits/apple.svg" }] },
  "hook": [{ "id": "h1", "text": "Hi friends! Today we're guessing fruits.", "cue": "hello" },
           { "id": "h2", "text": "Ready? Let's find out together!", "cue": "hello" }],
  "sections": [{ "id": "s-apple", "kind": "reveal", "label": "Fruit 1", "color": "#ff7a59", "summary": "apple", "meta": "",
    "visual": { "item": 0, "reveal": "silhouette" },
    "title": { "id": "s0-clue", "text": "Here's a clue. It is round, and it grows on a tree.", "cue": "clue" },
    "lines": [
      { "id": "s0-ask", "text": "What is this?", "cue": "ask", "pause": 3 },
      { "id": "s0-rev", "text": "It's an **apple**!", "cue": "reveal" },
      { "id": "s0-name", "text": "Apple!", "cue": "name" },
      { "id": "s0-say", "text": "Can you say apple?", "cue": "say", "pause": 1.5 },
      { "id": "s0-fact", "text": "Apples can be red, green or yellow.", "cue": "fact" } ] }],
  "outro": [{ "id": "o1", "text": "We found ten fruits!", "cue": "recap" },
            { "id": "o2", "text": "Which one was your favourite?", "cue": "favourite", "pause": 1.5 },
            { "id": "o3", "text": "Next time, we guess animals!", "cue": "next" },
            { "id": "o4", "text": "Bye bye, friends!", "cue": "bye" }]
}
```

## Kid mascot API (kit.js, additive; the owl stays exactly as it is for the news templates)

- `K.mascot(parent, { kid: true, size })` builds the kid owl ("owlet"). It is the same pixel owl family and colours, with a rounder head, bigger eyes, shorter body and softer pixels.
- **Base shape:** `"owlet"`, which `morph(t, "owlet")` returns to. Every existing method still works.
- **New `react(t, kind)` kinds:**

  | kind | what it does |
  |---|---|
  | `ooh` | wonder |
  | `think` | finger on chin, holds for `o.hold` |
  | `giggle` | |
  | `cheer` | arms up plus confetti |
  | `gasp` | |
  | `wave` | |
  | `clap` | |

- **New moves:**
  - `peek(t, side, dur)`: peeks out from behind the stage edge or box
  - `point(t, dx, dy)`: leans and points toward a direction
  - `jump(t)`: the big reveal jump
  - `dance(t, dur)`: a loop that lasts dur seconds
- **`K.pup(parent, { size })`:** the small side character, a pixel pup in the same style. Its API: `place`, `assemble`, `hop`, `wiggle`, `react(t, "guess" | "oops" | "yay")`, `el`.
- **Sound cues:** moves and reactions call `E.cue(t, name, gain)` with the kids sounds below.

## Kids sounds

They are added to `src/audio.ts` SFX, synthesised with ffmpeg and need no licence:
`sparkle`, `drumroll` (for about 2.5 s), `boing`, `cheer`, `clap`, `ticktock`, `trace`, plus the existing `pop`, `chime`, `whoosh`, `ding` and `swoosh`. Templates schedule them with `E.cue(t, name, gain)`.

## Illustration library (`video-engine/kids/library/<group>/<key>.svg`)

One flat 2D house style, so the channel looks like a show and not a slideshow:
- **Canvas:** `viewBox="0 0 400 400"` with a transparent background. The object is centred and fills about 70–80 %.
- **Outline:** thick, round and dark, `stroke="#2b2340"`, `stroke-width` 10–12, `stroke-linejoin="round"`, `stroke-linecap="round"`.
- **Fills:** soft, bright, flat colours, with at most 5 per object. You may add one white highlight shape at `opacity .35`. Don't use gradients, filters, `<text>`, `<image>`, external refs, scripts or CSS classes.
- **Faces:** animals get simple friendly eyes (a white circle with a dark pupil) and nothing scary. Fruits, vehicles and things have **no faces**.
- **Root element:** `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">` with one `<g id="art">` inside.
- **Size:** under 6 KB, written by hand as clean shapes.
- **Brands and characters:** no brand marks, logos or famous characters.
- **Accuracy:** the object must be recognisable to a 3-year-old and true to life (for example, a banana is yellow and curved).
- **Credits:** each group folder gets `credits.json`:
  `{ "<key>.svg": { "author": "The Daily Brief Kids (original)", "licence": "own work", "approved": false, "notes": "" } }`.
  The owner flips `approved` to true after looking at each one.

### Object list (keys = file names)

- **fruits (10):** apple, banana, mango, orange, grapes, strawberry, watermelon, pineapple, cherry, pear
- **animals (14):** cat, dog, cow, elephant, lion, duck, fish, monkey, ant, alligator, frog, sheep, horse, hen
- **vehicles (10):** car, bus, train, airplane, bicycle, boat, truck, helicopter, tractor, auto-rickshaw
- **things (7):** ball, drum, egg, elbow, envelope, fan, cake

## Curriculum bank (`video-engine/kids/bank/`)

- **Files:** `fruits.json`, `animals.json` and `vehicles.json` follow `BankTheme`. `phonics.json` holds letters A–F, keyed by letter, following `PhonicsLetter`.
- **Items:** every item uses a key from the object list above, with `asset` set to `"<group>/<key>.svg"`.
- **Clues:** at least 3 per item in each language. Clues never name the object.
- **Facts:** at least 2 per item in each language, simple and true, with 12 words at most.
- **Sounds:** animals and vehicles carry `sound_en` and `sound_hi` (moo / मू, honk / पों पों).
- **Hindi:** simple Hindi for kids, not Hinglish. `hi_checked: false` until the owner checks it.
- **Words:** every sentence uses words a 4-year-old knows. No brands and nothing scary.
- **Phonics:** each word must start with the taught **sound**, not just the letter. "Knife" is not a K-sound word and "aeroplane" is not a short-a word. List such words under `avoid` with the reason. Where you can, use library objects as the three words per letter.

## Run folder

`KIDS_HOME` is `~/Videos/kids` by default and can be overridden with that env var.

```text
$KIDS_HOME/_history.json                  # HistoryEntry[]: every built/published episode (variety QA)
$KIDS_HOME/<series>/<id>/episode.json     # the plan (Episode)
  script/en.md, script/hi.md              # readable scripts for the owner's review
  brief.json, brief.hi.json               # long 16:9 editions (Brief + kids)
  en/  hi/                                # engine output per edition: video.mp4, timeline.json, qa.json, stills/, voice/
  shorts/s1/brief.json, brief.hi.json     # each Short is its own root; renders to shorts/s1/en-short/, hi-short/
  qa/kids-qa.json, qa/kids-qa.md          # kids checks (src/kids/checks.ts)
  upload/PUBLISH.md, upload/kit.json      # upload kit (src/kids/package.ts), Made for Kids
  run-state.json                          # engine run-state (reused)
$KIDS_HOME/compilations/<id>/             # list.txt, video.mp4 (ffmpeg concat, no re-render), chapters.md, PUBLISH.md
$KIDS_HOME/live/                          # live-loop file + playlist
```

Bank and library ship in the repo (`video-engine/kids/`). A copy at `$KIDS_HOME/_bank` or `$KIDS_HOME/_library` wins if one exists.
