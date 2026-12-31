---
name: produce-video
description: The one process for every Daily Brief video, long and Short, from a full script or only a topic. Eight layers with parallel subagents (research, script, clips, sounds, pictures, theme, upload text), clip and sound syncing, a gate that refuses incomplete videos, capped rendering, checks and delivery. Use for ANY request to make, remake or continue a video.
---

# Produce a video: eight layers

You (the main session) direct: start each layer, read what comes back, look at the pictures yourself, decide, fix, deliver.
A layer starts when everything it needs from the layer before is there. Everything inside a layer runs at the same time.
All commands: `bin/studio` (run it alone for the list). Lost or resumed? `bin/studio status RUN` says what is done and what is next.

## First: which route?

| | **Script given** | **Only a topic given** |
| --- | --- | --- |
| Start | `studio new RUN script` | `studio new RUN topic` |
| 2 Research | `fact-checker` checks the claims in their script. No topic hunting. | `trend-scout` + `researcher` + `knowledge-gap` together, then pick the angle, then `fact-checker` |
| 3 Script | **Skip writing.** You turn their script into `script.md` format, keep their words and order, add clip, sound and pause marks. Wrong or unprovable claims: fix the least possible, tell them. No Short in it? Write one from it. | `script-writer` writes long and Short, `retention-editor` marks weak spots, you apply them |
| 4-8 | the same | the same |

- "Take the best of this and make it better" = topic route, with their text as the main input.
- Only notes or half a script: keep what is there, run only the missing steps.
- They sent footage or pictures: those come first in layer 4, whichever route.
- A feel-good film with no news: the `fact-checker` only checks real claims, if any (`facts.json` may be `{"facts": []}`); skip trend hunting.

## The layers

| Layer | What happens | Who (model) | Done when |
| --- | --- | --- | --- |
| **1 Intake** | `studio pc`; `bin/publish timesheet` + `stats` (`docs/growth-playbook.md`): topic group, free time, last lesson; route; `studio new`; look at anything supplied | you | run folder exists, posting times chosen |
| **2 Research** | facts with sources, newest first, what people already know | `trend-scout`, `knowledge-gap`, `researcher`, `fact-checker` (sonnet) | `facts.json`, nothing doubtful left unmarked |
| **3 Script** | one story, one question; every line says what is seen and heard | `script-writer` (fable), `retention-editor` (sonnet) | `script.md` with the `# IMAGES` list |
| **4 Collect + design** | four or five at once | `clip-fetcher` (sonnet), `image-puller` (sonnet), `sound-fetcher` (haiku), `theme-maker` (opus), `publisher` for title and description text (sonnet) | every number has a file; you join the three lists into `pages/media.md`; new theme |
| **5 Sync** | see below | you; `render-runner` (haiku) runs the commands | `studio gate` passes for both |
| **6 Render** | `studio render RUN short`, then `long` | `render-runner` (haiku), in the background | two files |
| **7 Check** | `studio check`; look at every sheet; thumbnails A/B and the Short's; description with chapters from `studio times` | `qa-reviewer` (opus), you decide | nothing left to fix |
| **8 Deliver** | `bin/studio deliver RUN NAME` makes the one publishing folder; `bin/youtube PATH --check` finds nothing to fix in the folder (only missing sign-ins); tell the owner `bin/youtube PATH` and `bin/drive PATH`, never run them yourself; no web pages for review; report; commit and push code; update memory with new feedback; delete the theme of the film before this one (folder, thumb tool, its fonts) | you | see the end |

### Layer 5, sync: the exact order
1. `studio preview RUN long`, then `short`: voice and timing.
2. `studio sync RUN long` / `short`: is every clip long enough? Too short: longer passage in `pages/passages.txt` + `studio cut`, or another
   clip for one of the lines. Never slow it, reverse it or repeat it.
3. `studio sync RUN long --cut` / `short --cut`: each `bN` sound is cut from the very seconds on screen. Preview again.
   One `bN` name belongs to one place: the long and the Short use different numbers.
   Every clip whose own sound is heard: check it for speech (speech recognition on `sounds/uN.wav`) and for silence. News footage nearly always has a
   reporter talking over it, sometimes saying the date.
4. `studio stills`, across the whole length, both shapes. **Open the sheets.** Text over a clip, a label on a picture, a cropped poster,
   a place label that doesn't match the footage: fix now, it is cheap here.
5. `studio score RUN long BED levels` / `short`: music that steps back while the clip is heard. Last, because it follows the timing.
6. `studio gate RUN long` / `short`. A changed script means: preview, sync, stills and score again.

## Wow moments: in every new video

The owner, 29 December 2026: trending topics don't come every day, great effects can. People should stay and come back for how a film looks and sounds.
Read `video-engine/docs/wow-effects.md` first. It touches every layer:

1. **Research:** each time, a fresh web search for the newest motion design and its sound (last few months: motion design blogs, Codrops, award sites, film
   titles). Write 3-6 ideas with links in `RUN/pages/effects.md`: what moves, what it sounds like, which line of this film it fits. Ideas only: never copy a work or its files.
2. **Script:** write towards the moments. The line sets it up, holds back the answer, then `[wow …] [pause …]`. Long 4-7, Short 2-4.
3. **Collect:** the real sound of the thing (strip, glass, crowd, engine), and pictures large enough to fill the screen.
4. **Design:** the theme-maker builds every effect new, from the real thing in the story (no dots, sparks or particle bursts, no cut-out people), in the theme's `assets/wow.js`, and sets the film's colours there.
5. **Sync:** `studio wow sheet` and `clip` for each effect, then stills in the build-up, at the hit and in the payoff.
6. **Check:** the gate's `wow`, `wownew`, `wowair`; at every hit look at the frames and at the loudness (rise, silence, hit, fade).

## Pip lives, in every video

The owner, 31 December 2026: he moves along the screen with the situation, transforms into fitting things, "something smart and more creative", in all videos,
"i do not want to repeat these things everytime". Read `video-engine/docs/live-pip.md`. Script: `[pip gift @present]` where the words alone can't tell. Design: `PIP.live(…)` in the
theme, with a part for him in two or three big moments. Check: `bin/studio pip RUN short`, stills inside his flights and changes; gate check `pip`.

**The bottom 450 px of a Short and of its thumbnail stay empty** (the app's title and buttons cover them): no caption, channel name, button or Pip. Gate check `bottom`;
`poster-thumb.mjs` refuses such a thumbnail.

**The voice** is Chatterbox Turbo (`setup-chatterbox.sh`), calm. The owner found every quicker voice "too damn fast". Credit it in `image-rights.txt` and the description.

Between the moments the calm rules stay: one clip at a time, slow changes, few colours. No topic from the owner? Offer evergreen ones that suit a big visual idea.

## Clip films (fan reactions, crowds, events)

- `clip_sound: 0.5` in the front matter: every clip is heard with its own sound for as long as it is on screen, low under Pip, full when Pip is silent.
  `[sound b7 1.1 @word +0.4 ~3]` with `[pause 3]` then only marks the big moments.
- `pages/passages.txt`: `slot source start length crowd crop=x:y:w:h` leaves out words written on a reel; the Short's 100+N slots may have a taller crop.
- `pages/cover.txt`: a tag over a user name on a borrowed reel (seconds and pixels of the source). Look at a sheet of every clip afterwards: names jump about.
- **Let people look.** One picture at a time, never two or three side by side. A clip stays 5-8 s, never under 4 (`gate` check `calm`), and a passage
  itself has a new shot at most every 1.6 s (`shots`). The owner: "2 sec video clip, i tried to focus on it and again it got replaced".
  Skip a stray flash between two shots with `then=start:length`; a good shot that is too short is joined to
  another shot of the same place, or becomes a real framed picture (`images/N.jpg`). **Never `hold=`, never a frozen clip**: the owner took it for a stuck
  video ("feels if it is just image for 3-4 secs"). Run freezedetect on every cut clip and on the finished film.
- **Few words that push, then quiet.** One line of 3-9 words per clip ("Now get ready for a blast in Ahmedabad"), then `[pause N]` until the clip ends. Don't
  describe what everybody can see. N = clip length minus the line's time from `studio times`; check with `studio sync` and preview again.
- **Who is speaking?** Another person's words: "One fan in Kolkata said …", in double quotes only if the exact wording is confirmed. No line that could be the star's or Pip's.
- **Thumbnails** show the star large and clearly in all of them, with 3-5 words that make people click. Pick a title font with character.
- Two Shorts for one film: `studio short2 RUN` makes `RUN-s2` with its own `script.md`; the two share no clip.
- Clip lengths: a line needs its spoken time + about 1 s; the LAST line of a chapter about + 2.5 s, of hook, workspace and prep about + 3.5 s. Put the longest clip last.
- Always write `# WORKSPACE`, `# PREP` and `# BOARD`: the engine fills missing ones with stock lines. **They tell the story, never explain the film**
  ("when the line moves…", "every fact was checked"): the numbers show viewers leaving there. Hook up to 16 s with a big moment in it, one short welcome
  line on the name card, first chapter by 0:32 (gate check `open`). In a Short: the strongest thing by second 8.
- **Every Short ends with "watch the full video"**, spoken, and as a button for at least 2.5 s: `short_full: Watch the full video | on our channel` in the
  front matter (gate check `full`). The owner's newest rule; only the Christmas and New Year films are excepted (`ending: open`).
- **The crowd is heard.** `clip_sound: 0.12` keeps the clip's own sound quiet under a voice; every main clip also gets 4-8 s with no voice at all, at full level.
- **Whole, relatable sentences.** "Let me show you what they did", "You will be surprised, but fans fired crackers like it was a festival". Not fragments such as
  "Boards up, everybody" or "Mind the sparks": a viewer must know at once where to look.
- **On screen:** English only (also with a Hinglish voice), times and amounts as numbers, no photo or maker credits (they go in the description), one calm
  dark background with one glow colour, few and slow changes. Joined passages get `soft` in `passages.txt`, so shots melt instead of jump.
- **A script for the owner to record:** long connected sentences, one paragraph per person or point, under 2,000 characters for the long and both Shorts.
  The Shorts reuse takes of the long and add only their own opening and a spoken "full video" ending.
- **The owner's own recording** instead of the engine's voice: cut it into one wav per line, list them in a `takes.json` (words with times), and set
  `own_voice: /path/takes.json`. The words in `script.md` must be the recorded ones. Pauses come from `[pause N]` (up to 26 s).
- **A breath between sentences.** The owner heard one sentence run into the next. The engine now leaves 0.72 s after a full stop and 0.85 s after a
  question, and the gate refuses under 0.6 s (`min_sentence_ms`). Check the tightest gap in `gaps.md` after every preview; never lower it to save time: cut words.
- Read all lines of all films aloud in one go before the voice is made: nothing said twice, no question asked and then asked again.

## Sharing the work

- **Models.** Each agent file names its model; keep it. haiku: clear, repeatable jobs (running, watching, collecting sounds). sonnet: web research,
  footage, pictures, checking, upload text. opus: design and final review. fable: only the story and script, once per video.
  An agent that fails twice on its model: do that part yourself; don't quietly swap to a bigger one.
- **How many at once.** Up to 5 agents on web and writing work. One of them at a time in the browser. One heavy job on the PC (`studio` queues
  them). While something renders, others only read, write and fetch; `studio small` for stills and cutting.
- **What to tell an agent.** RUN, the route, its input files, its output files, and any wish of the owner that touches its part. They don't see this chat.
- **No agent available or a small remake?** Do the same layers yourself, in the same order. The process stays, the helpers are optional.
- **Overlap.** The theme can start as soon as the script's shape is clear; footage hunting as soon as the topic is clear.
  If an agent comes back with holes, send it only the missing numbers.
- Don't take an agent's word for pictures: open its sheet yourself before layer 5.

## The gate (`studio gate`, run by `studio render` too)

| Check | Long | Short |
| --- | --- | --- |
| different clips / pictures | 6 / 3 | 3 / 1 |
| clips on screen | 30 % of the time | 35 % |
| real sounds, of which a clip's own | 4, 2 | 2, 1 |
| length | up to 300 s | 45-60 s |
| every clip on screen | 4 s | 4 s |
| wow moments / kinds | 4 / 3 | 2 / 2 |
| Pip: size, flights, things | 170 px, 1 per 9 s, 1 per 13 s | 200 px, the same, plus Like/Subscribe |
| nothing to read in the covered bottom | - | below y 1470 |

Plus: no effect that any earlier film had, quiet around every hit, every number has a file, licences written down, facts file, a theme no other video used, no clip that runs out, runs backwards or comes back
later, own sounds cut from the clip on screen, voice gaps, music matches the length, stills made after the last change to script, clips or theme.
Only the owner can waive a check (`skip_<name>: their reason` in the front matter); report it.

## The publishing file: `RUN/description.txt`

One file with everything the owner needs to post, in this order:
1. **When to post**: every platform with its best time in IST and US Eastern (check the conversion with `date`), the audience assumed, and what to re-check first.
   Fresh news goes out at once; the long before the Short, so the Short can link to it.
2. **One ready-to-paste block per platform**, with the file and cover to use: YouTube long, YouTube Short, Instagram Reel, Facebook, Threads.
   Written for each platform, not copied. Required credits (CC BY and the like) in every one of them.
   Start from `docs/description-template.txt`: `bin/youtube` publishes from this file, and the text between the `----` lines goes out word for word
   (so like/share/subscribe, chapters, credits and hashtags must stand in it). In a Short, `[link to the full video]` becomes the real link.
   Every YouTube and Instagram block starts with `PUBLISH AT: 30 Dec 2026, 4:30 AM IST` (or `NOW`; no line = public right away): YouTube is scheduled from it. Same times as in the plan on top.
   Files are called `long.mp4`, `short-1.mp4`, `thumbnails/long.jpg`, `thumbnails/short-1.jpg`.
3. `RUN/image-rights.txt`: every clip, picture, sound and font of all the films and thumbnails, with licence and link.

**Hashtags and tags come from `bin/publish tags "topic"`**, every time: 8-12 hashtags about the subject (best three first, `#Shorts` last), 18-25 tags close to
500 characters. **Times come from `bin/publish timesheet`.** Rules and reasons: `docs/growth-playbook.md`.

Limits, counted with a script: YouTube title 100, description 5,000, tags 500 characters. Instagram 2,200 characters and 5 hashtags; links can't be tapped.
Threads 500 characters and 1 topic; link and credits in the first reply. Facebook: short text, link in the first comment.

**News films:** search the news again just before the long render, not only after it. A line such as "no more strikes are planned" is old within hours.

## Thumbnails

Someone who knows nothing must understand the story from the thumbnail alone. The model is KING: poster + "WHY SRK REMOVED A SCENE" + what he did.
- The subject itself, big and cut out (the film's poster; without rights to it, something everybody recognises, such as a fan's costume). Name it in words too.
- A full headline: who or what, and what happened. "1 PERSON. 5 DAYS. / AI DEMON SLAYER MOVIE / SONY TOOK IT DOWN", not "THEN IT VANISHED".
- No empty areas, a heavy readable font, readable at phone size, in the film's own world. One finished design per video.
- Tool: `bin/studio small node video-engine/tools/poster-thumb.mjs RUN pages/thumbs.json` → `long.jpg`, `short-1.jpg` …
- Never the engine's plain automatic cover. `deliver` refuses a video without its own thumbnail.

## The report

Plain and short: the files, what is in it, what they should check before uploading (rights, numbers that move, quotes from one source, "not heard by
ear"), any waived check, sources. Nothing is uploaded unless they ask.
