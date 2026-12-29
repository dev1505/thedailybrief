# Master script (script.md)

One file makes the whole video: the long video (16:9) and the YouTube Short (9:16). It holds:

- the words;
- the numbers on screen;
- the comparison pairs;
- the picture for every line.

Pictures are numbered, so you only drop `1.jpg`, `2.jpg`… in the `images/` folder.

## Run it

```bash
mkdir -p ~/Videos/avengers-doomsday && cd ~/Videos/avengers-doomsday
cp ~/Desktop/Projects/latestvids/video-engine/docs/script-template.md script.md   # then write it
node ~/Desktop/Projects/latestvids/bin/video-maker --script script.md --preview-only   # fast look (no frames)
node ~/Desktop/Projects/latestvids/bin/video-maker --script script.md                  # long video + Short
```

- **Output.** It goes next to the script: `brief.json`, `brief.short.json`, `images/IMAGES.md` (which picture is missing), `en/video.mp4` and `en-short/video.mp4`.
- **Re-running.** Run the same command again after a crash, a restart, a fixed line or a new picture. Finished work is reused:
  - unchanged voice lines;
  - the layout check;
  - the audio mix;
  - every finished 10-second chunk of frames.
- **Options:**
  - `--format long` or `--format short` makes only one of the two;
  - `--variant 2` gives a different look;
  - `--workers 2` sets the number of parallel browsers (use 1 on a busy PC).

## The file

```markdown
---
topic: Avengers: Doomsday          # required
genre: movie
# template: premiere               # no template: line → "pixel", the channel's signature look (LED channel logo, big lit
                                   # captions, a picture card on every name said, like + subscribe); name one to override
                                   # (BRIEF_ROTATE_TEMPLATES=1: the old per-genre rotation)
                                   # "altitude" = pixel in an in-flight skin (altimeter, boarding passes, plane-window
                                   # pictures) for incredible true stories; `series:` names the series on screen
accent: "#c8872e"                  # main colour (optional)
title: Avengers Doomsday Box Office: …        # long video title (A)
title_b: …                                     # B / C title variants (optional)
thumb: $1.2B | WORTH THE HYPE?                 # thumbnail text: big | small (thumb_b, thumb_c)
short_title: Doctor Doom Broke Marvel's Record?! #Shorts
short_thumb: DOOM IS HERE | AVENGERS: DOOMSDAY
short_length: 60                   # seconds, 15–90
question: Doomsday or Dune, which one first?   # the comment question
original: Box office vs reviews: the first Avengers that broke records AND went Rotten   # what this video adds
anchors: Robert Downey Jr., Chris Evans        # the famous faces viewers search for (thumbnail + first 5 s)
hero: Doctor Doom | 1, 4                       # the title's subject; optional picture numbers of it (design-check: on screen in the first 5 s, ≥40% of the time, in the thumbnail)
sources: Box Office Mojo, Variety, Deadline   # for the record only: never on screen, never said, never in the description
tags: Avengers Doomsday, Doomsday box office, Doctor Doom, Marvel
research: on                       # off = don't fetch headlines (works offline)
cover: 1                           # picture used as the cover / cold-open background
---

# FACTS
- $1.2B | worldwide opening | up
- 3 | Avengers films beaten | up

# HOOK
1. Doctor Doom just did something Thanos **never** could. [1]
2. **$1.2 billion**, in five days. [2]
3. But the number everyone's quoting is wrong. Stay with me. [3]

# INTRO
- Welcome to The Daily Brief. I'm Pip, and I skip everything you already know.   ← always say the channel name here (the LED logo holds until it is said)

# BOARD
- Four things. The last one changes the next Avengers.

# SECTION money | numbers | The money
title: The opening weekend
meta: Box Office Mojo · 18 Dec
> $1.2B | worldwide, 5 days | up
> $520M | North America | up
- It made **$1.2 billion** worldwide in five days. [4]
- North America alone: **$520 million**. [5]
- 🎯 Thanos is filing a complaint.

# SECTION rdj | people | The return
title: The face you came for
> Robert Downey Jr. | Doctor Doom | 6
> Chris Evans | returns | 7
- Robert Downey Jr. is back, as **Doctor Doom**. [6]
- And yes, Chris Evans is in it too. [7]

# SECTION vs | profile | Endgame vs Doomsday
title: Is it bigger than Endgame?
> Endgame opening | $1.2B
> Doomsday opening | $1.2B
- Endgame or Doomsday? Same number, **six years apart**. [8, 9] [vs: Endgame | Doomsday]
- So what? ~What~ comes next is wilder. [pause 0.8]

# SECTION catch | twist | The catch
title: The catch
> 71% | Rotten Tomatoes | down
detail: Lowest Avengers score yet
image: 10
- Critics gave it **71%**, the lowest Avengers score yet. [10]

# RECAP
- **$1.2 billion** in five days.
- Downey is Doom.
- And the lowest reviews of the four.

# OUTRO
- Doomsday or Dune, which one did you watch first? Comment below.
- I'm tracking the second weekend. **Subscribe**, so you see if it holds.

# SHORT HOOK
1. Robert Downey Jr. is a villain now. And he just broke a record. [6]
2. Three things nobody's telling you. [1]

# SHORT SECTION money | numbers | Money
title: 1. **$1.2 billion**
> $1.2B | in five days | up
- In **five days**. Faster than Endgame. [4]

# SHORT SECTION faces | people | Faces
title: 2. The old faces
> Robert Downey Jr. | Doctor Doom | 6
> Chris Evans | Captain America | 7
- Downey is Doom, and Captain America is back. [6, 7]

# SHORT SECTION catch | twist | The catch
title: 3. The catch?
> 71% | Rotten Tomatoes | down
- The **lowest** reviews of any Avengers. [10]

# SHORT OUTRO
- Doomsday or Dune, which first? Tell me below.
- Second-weekend numbers soon. **Subscribe**, so you see if it holds.

# IMAGES
1. Avengers: Doomsday poster | wide
2. Packed IMAX hall, opening night | wide | https://example.com/imax.jpg
3. Doctor Doom mask close-up | tall
4. Box office chart / cinema queue | wide
5. North American cinema marquee | wide
6. Robert Downey Jr. portrait | tall | query: Robert Downey Jr. | must: Downey
7. Chris Evans portrait | tall | must: Evans
8. Avengers: Endgame poster | tall
9. Avengers: Doomsday poster | tall
10. Rotten Tomatoes style score graphic | wide
```

## Rules

**Front matter.** It has `key: value` lines between `---` lines. `topic` is required. Everything else is optional.

**`original:` and `anchors:` (checked on every run).** YouTube does not pay for repetitive, mass-produced template
videos, so every script says in one line what it adds that the top videos on the topic don't: your take, a
comparison nobody made, a viewer question answered. `anchors:` names the 1–3 famous people, characters or products
viewers already search for. The run prints `WARN originality: …` / `WARN anchors: …` when:

- `original:` or `anchors:` is missing;
- the cover picture (thumbnail) or the pictures of the first two hook lines show none of the anchors (the picture's
  description, `query:`, `must:` or `file:` must name one);
- the video repeats the section order or the template of one of your last 3 videos.

`BRIEF_STRICT_ORIGINAL=1` stops the run on these instead of warning. The result is in `status.json` ("originality").

**`hero:` (checked by `video-maker design-check`).** The one person, character or product the title is about, then
optionally `|` and the picture numbers that show it: `hero: Shah Rukh Khan | 1, 6`. Without numbers, the hero's
pictures are `images/hero.jpg` or the `# IMAGES` lines whose description names the hero. Without `hero:`, design-check
guesses it from the title (the text before " vs " or ":") and says so. The check fails when no picture of the hero is
on screen in the first 5 s, is on screen less than 40% of the time, or is not in the thumbnail.

**No source names (checked in the script step).** Never name a news site, tracker or outlet (Sacnilk, Deadline,
Rotten Tomatoes, CinemaScore, Box Office Mojo, …) in a line, a `[say:]`, a fact card, a title or a thumbnail. Say
"early reports", "trade estimates", "critics' scores" instead. The script step stops with the names it found
(`BRIEF_ALLOW_SOURCE_NAMES=1` skips it). Picture licence credits go in the description's Image credits block only.

**Blocks.** Each block starts with a heading: `# HOOK`, `# INTRO`, `# BOARD`, `# SECTION …`, `# RECAP`, `# OUTRO`, `# FACTS` and `# IMAGES`.

- Put `SHORT` in front of a heading for the Short's own words, e.g. `# SHORT HOOK` or `# SHORT SECTION …`.
- No `SHORT` blocks at all means the Short is cut from the long video automatically.
- Any other heading, and any line that is not a list item, is a note and is ignored.

**Spoken lines.** These are list items (`- …`, `1. …`), one sentence or two.

- `**bold**` lines get underlined when spoken.
- Each line is shown and spoken. Numbers stay digits on screen, and the voice gets the words:
  - `$270M` is spoken as "270 million dollars";
  - `₹17.5 Cr` as "seventeen and a half crore rupees";
  - `96%` as "96 percent";
  - `C+` as "C plus".

**Line tags.** They go at the end of a line in square brackets, and you can use several:

| Tag | What it does |
|---|---|
| `[3]`, `[3, 4]` | Picture 3 (then 4) fills the screen while the line is spoken. |
| `[vs: Endgame \| Doomsday]` | With two pictures `[8, 9]`: a split screen with names and a VS badge. |
| `[pause 0.8]` | Holds 0.8 s of room tone after the line (a beat before a reveal); overrides the mark's pause. |
| `[say: …]` | Exactly what the voice says, when it should differ from the text. |
| `[cue 2]` | Highlights the 2nd card of the section (`[cue -]` = none). By default cards follow the lines in order. |
| `🎯` at the start, or `[punch]` | A joke or reaction line: a beat before the last part (the tag), which is said a little faster. |

**Pauses and beats.** Every pause is built to a set length after the voice is made, then measured in the audio (see "Voice gaps" below). The lengths live in `config/design-gates.json` → `gaps.lengths_ms`:

| Where | Pause |
|---|---|
| after `.` (and the Hindi `।`) | 400 ms |
| after `?` or `!` | 500 ms |
| after `…` (or `...`) | 700 ms |
| at a new scene (between sections or blocks) | at least 900 ms |
| after `,` (and a dash, said as a comma) | 150 ms |
| after `:` / `;` | 300 / 320 ms |
| `~` between two sentences: a quick pickup | 60–90 ms (75) |
| `[pause N]` at the end of a line | exactly N seconds after the line (overrides all of the above) |

Write the pause into the line:

- `₹131 crore on day one… and it's still not number one.` gives a beat before the turn.
- In a 🎯 line, put the setup, a `…` or "hmm," and then the tag: `🎯 Doom has the armour… hmm, Pushpa has the swag.` The setup is said normally, then comes a beat (at least the `…` length), then the tag a little quicker ("it's fresh… hmm, just a little less fresh").
- A lone `~` (with spaces around it) asks for a quick pickup instead of the full stop: `One film. ~ One weekend.`. At the end of a line it joins the next line quickly, at the start of a line it joins the line before. It is not shown on screen. Use it rarely: two sentences that are one thought.

**Voice gaps (a hard gate).** After the voice is made, every word is timed again with faster-whisper on the CPU and every pause is measured in the voice track as the video places it. `<edition>/voice/gaps.json` lists every pause (kind, planned and measured ms), `voice/gaps.md` sums it up and `voice/gap-check.m4a` (about 30 s) plays the 3 tightest sentence joins with ~3 s around each, to check by ear. A sentence or scene gap under 300 ms, or more than 80 ms off its plan, fails: that paragraph is made again with a correction (at most 2 times), then the run stops with the list of failing lines, before any render. Captions follow the measured word times, so a caption never runs on through a pause.

**Drawn-out words.** Put a word between tildes: `~what~` or `~No~`. The caption shows "whaaaat" or "Nooooo", the word visibly stretches on screen, and the voice draws it out. Use it once or twice per video, on a reaction ("So is it a flop? ~No~.").

**Write full sentences.** Each line is one thought of 8–15 words, which is about 3–5 seconds. Lines of 2–4 words make the pictures and captions change too fast and are hard to follow. Each line names the one picture that matches what is said (the person, the place, the poster); the picture stays up for the whole line.

**Sections.** The heading is `# SECTION <id> | <kind> | <label>`. A section has:

- `title:`, the spoken headline;
- optional `summary:` and `meta:` (a footer, e.g. the source);
- `>` rows, the cards;
- spoken lines.

The kinds and their `>` rows:

| Kind | `>` row | Extra keys |
|---|---|---|
| `numbers` | `big \| small \| up/down/flat` | |
| `people` | `name \| role \| picture number` | |
| `profile` | `label \| value` | `description:`, `image: <n>` |
| `twist` | `big \| small \| up/down/flat` | `kicker:`, `detail:`, `image: <n>` |
| `watch` | `title \| body \| icon` (bolt, check, star, film, heart, bell) | |
| `gallery` | `picture number \| caption` | |

**Shorts.** Number the Short's section titles (`1. The money`). The voice says "One. The money". Give every Short line its own picture numbers (`[3]`, two for a long line: `[3, 7]`), different from the line before: the Short shows a new picture every ~3 s (each spoken line, long lines cut to a second picture). A line without numbers borrows the run's best-matching picture (by its `# IMAGES` description), so a Short with few numbers repeats pictures.

**Pictures (`# IMAGES`).** Each entry is `n. description | wide/tall | link | file: … | query: … | must: word, word`.

- **Your own file.** `images/<n>.jpg`, `.png` or `.webp` always wins.
- **A link.** It is downloaded once to `images/<n>.jpg` (no licence is recorded: only links to pictures you may use).
- **`file: <Commons file name>`.** That exact Wikimedia Commons picture is used, and its licence and credit are recorded for the description. Best for people: pick a solo portrait on Commons and paste its name (`file: Patrick Stewart Photo Call Logan Berlinale 2017 (cropped).jpg`).
- **Neither.** An openly licensed picture is searched for using `query:` (or the description). `must:` words must appear in the found picture's title (use it for people).
- **Changing a line re-picks it.** Edit a picture's `query:`, `must:` or `file:` and re-run: only that picture is searched again.
- **`images/IMAGES.md`.** It shows every number, where it appears and whether it is ready.

## Fact ids (traceability)

Every claim in the script points to its evidence in `facts.json`. Put the fact ids in an HTML comment at the end of the line, after the other tags:

```markdown
- It made **$1.2 billion** worldwide in five days. [4] <!-- F001 -->
- Endgame or Doomsday? Same number, **six years apart**. [8, 9] [vs: Endgame | Doomsday] <!-- F001, F007 -->
> $1.2B | worldwide, 5 days | up <!-- F001 -->
```

- **Not spoken, not shown.** The parser drops comments, so the ids never reach the voice or the screen. Do not write them as `[F001]`: an unknown `[…]` tag stays in the spoken text.
- **What needs ids.** Every spoken line, `title:`, `>` card and `# FACTS` row with a number, a date or a factual claim. Jokes (🎯) and calls to action need none. Keep the comment on the same line.
- **The story's spine (optional).** Use `central_question:` and `central_facts: F001, F004` in the front matter. The render ignores both. The fact check treats these facts, and every fact cited in a HOOK, as central claims, so a rumour, opinion, disputed or outdated fact there fails.
- **Check.** Run `node bin/video-maker check-facts RUN`, which writes `RUN/fact-check.json` (code: `src/evidence.ts`):
  - once a script uses ids, a spoken line with a number or date but no id is a FAIL;
  - an id that is not in `facts.json` is a FAIL;
  - a rumour said as fact is a FAIL.

## Retention checklist (read before writing)

1. **Hook.** Show the face people know and the biggest number in the first 2 seconds, with a reason to stay ("the number everyone's quoting is wrong").
2. **Payoff.** Every promise is paid off later, and the last section is the one teased in the hook.
3. **Pace.** A new picture with every line (about every 3–5 seconds), and the picture must match the line: the person named, the place, the number's subject. Never a generic crowd photo for a line about a person.
4. **Jokes.** A 🎯 punch line every 3–4 lines, and one `~stretched~` word.
5. **Popular faces.** Even when the news is about someone new, show the big famous face too (the star, the classic character). People search for the faces they already know. A new face never appears alone: put the anchor with it, `[6, 12]` (anchor first) or `[vs: Downey | Newcomer]`, and name the link in the words ("Downey's new rival").
6. **Only new facts.** Skip what everyone already knows.
7. **Ending.** End on a question and a reason to subscribe (what comes next).
8. **The Short leads to the long video.** The Short's last section leaves one question open that the long video answers ("the catch is in the full video"). The Short's upload kit lists the long video as its Related video (`youtube.json` → needs).
9. **One original thing.** The `original:` line is in the video, said out loud, not only in the front matter.

## Clips and real sounds (every video has them)

| Mark | What it does |
| --- | --- |
| `[7]` | Shows `images/7.mp4` if there is one (a clip, its first frame in `7.jpg`), else the picture `images/7.jpg`. |
| `[sound rain @roof 0.6]` | Plays `sounds/rain.wav` at 0.6 loudness when the word "roof" is said. |
| `[sound b3 1.1 @one +0.4 ~3]` | `bN` = the clip's own sound, cut by `studio sync RUN long --cut`: starts 0.4 s after the word "one", lasts 3 s. |
| `[wow count ~3 hold=2 \| $2,000] [pause 2.6]` | A wow moment: 3 s of build-up under the voice, silence after the last word, the hit, and the result stays 2 s. At the end of a line, always with a `[pause]`. All effects and rules: `docs/wow-effects.md`. |
| `[pause 2.5]` | Pip is silent for 2.5 s; put it on the same line as a `bN` sound so the clip is heard alone. |

- A `bN` line needs its clip on screen then. Loudness 0.9 or more makes the music step aside.
- `skip_<check>: reason` in the front matter waives one gate check. Only when the owner said so, in their words.
