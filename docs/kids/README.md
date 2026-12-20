# The Daily Brief Kids: owner's guide

The Daily Brief Kids is a preschool channel made by the same engine as the Daily Brief. It makes short
learning videos for ages 2 to 5: guess what it is, first words, and the ABC. The names ("Hoot & Friends",
"Hoot", "Biscuit") are placeholders. Design rules are in `docs/kids/CONTRACT.md`.

## The flow

Run these from `video-engine`, as `../bin/video-maker kids …`.

1. **Plan or start an episode.**
   ```bash
   ../bin/video-maker kids plan-season wit --count 12 --write    # proposes 12 episodes, writes season.md
   ../bin/video-maker kids new wit fruits                         # one episode folder
   ```
   Series short names: `wit` (what-is-this), `abc`, `fw` (first-words).
2. **Optional: edit `episode.json`** in the new folder (items, reveal styles, the running joke).
3. **Build the script.**
   ```bash
   ../bin/video-maker kids build <id>
   ```
   This writes `script/en.md` and `script/hi.md`, the briefs, and the Shorts, then runs the pre-render checks.
4. **You read the script and approve it.** Open `script/en.md` (and `hi.md`). If it is right:
   ```bash
   ../bin/video-maker kids approve <id>
   ```
   Only you run `approve`. The watcher never does. This is ASSISTED mode.
5. **Render.**
   ```bash
   ../bin/video-maker kids run <id>
   ```
   This renders the 16:9 video and the Shorts, runs the checks again, and writes the upload kit.
6. **Read `qa/kids-qa.md`** (see the QA levels below).
7. **Package and upload by hand.**
   ```bash
   ../bin/video-maker kids package <id>        # writes upload/PUBLISH.md
   ```
   Open `upload/PUBLISH.md`. Copy each block into YouTube Studio. Set the audience to **Made for Kids**.
   **Nothing is uploaded automatically.**
8. **Compile when several episodes are done.**
   ```bash
   ../bin/video-maker kids compile --playlist wit --minutes 30
   ../bin/video-maker kids live-loop --hours 6          # one long file for a 24/7 stream; never streams
   ```

## Where things live

`KIDS_HOME` is `~/Videos/kids` by default. Set the env var to move it.

```text
~/Videos/kids/_history.json              every built episode (variety check)
~/Videos/kids/<series>/<id>/
  episode.json                           the plan
  script/en.md, hi.md                    read before approving
  brief.json, brief.hi.json              16:9 editions; en/, hi/ hold the renders
  shorts/s1/…                            each Short, its own brief and output
  qa/kids-qa.md                          the QA report (read this)
  upload/PUBLISH.md                      copy-paste upload kit
~/Videos/kids/compilations/<id>/         joined videos and chapters
```

The bank and pictures ship in `video-engine/kids/`. A copy in `$KIDS_HOME/_bank` or `_library` overrides them.

## QA levels

The report lists each check per edition. The verdict is the worst level found.

| Level | Meaning | What to do |
|---|---|---|
| PASS | Fine | Nothing |
| WARN | Look at it | Check the detail line. Fix it if it is real. |
| REVIEW | Only you can decide | Usually Hindi not yet checked. Check it, then set `hi_checked` in the bank. |
| FAIL | Must be fixed | Fix the bank or `episode.json`, then `kids build <id>` again. `kids run` stops on FAIL unless you add `--force`. |
| SKIPPED | Not measured | Not a pass. Usually no render yet. Render, then check again. |

The checks: **facts** (match the bank), **variety** (no repeat of an earlier episode), **pace** (short lines,
pauses, nothing over 30 s without one), **quality** (no brands, characters, scary or dangerous words),
**audio-pauses** (the wait after each question is really silent), and **screen** (layout issues).

## Owner-only decisions

Nobody else decides these. The watcher must stop and wait for you.

- **Pictures:** look at each one, then set `"approved": true` in its group's `credits.json`.
  `kids library check` lists the ones not yet approved. Note: an unapproved picture does not block a render.
- **Hindi:** read it, then set `"hi_checked": true` on the item in the bank.
- **Names:** pick the final channel and mascot names in `kids/channel.json`, then set `"decided": true`.
- **Script:** approve with `kids approve` after reading `script/en.md`.
- **Upload:** you copy from `upload/PUBLISH.md` and press publish yourself.
- **Watch the whole video** on a phone, start to end, with sound, before you upload.

## Adding content

- **New bank theme:** `../bin/video-maker kids bank add sea-animals` creates `kids/bank/sea-animals.json`.
  Fill in at least 10 items, with 3 clues and 2 facts each, in English and Hindi.
- **Pictures:** draw each object as `kids/library/<group>/<key>.svg` in the house style (see CONTRACT.md:
  viewBox 0 0 400 400, thick dark outline, flat fills, under 6 KB, no brands). Add it to that group's
  `credits.json`.
- **Check the pictures:** `../bin/video-maker kids library check`. It must say every bank object has a picture.
- **New phonics letter:** add the letter to `kids/bank/phonics.json`. Each word must start with the taught
  sound, not just the letter. Put words that break this on `avoid`, with a reason.

## Laptop limits

This PC has 4 cores, 7.6 GB of RAM and runs WSL. Keep it light.

- Use `--workers 2` at most (the default).
- Run one render at a time.
- Use `--preview-only` to check a draft without a full render.
- Always use `kids run` (or `kids shorts`). Never build a pipeline call by hand.

## Troubleshooting

- **Missing picture:** run `kids library check`, draw the file, build again.
- **Variety FAIL:** run `kids new` again. It picks other items.
- **Pace says "no timeline":** render first, then check again.
- **Build FAIL on facts:** the episode does not match the bank. Fix `episode.json`, then build again.

## Child-safety rules

- **No brands and no famous characters.** Checked automatically.
- **Nothing scary or dangerous.** Checked automatically for a word list.
- **No flashing.** Not checked automatically. Watch for it when you review.
- **Made for Kids is always on.** No end screens, cards or comments.
