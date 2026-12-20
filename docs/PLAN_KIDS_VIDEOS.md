# Pip's Kids Videos: Final Plan (long + Short)

**Read this whole file before touching code.** It replaces every earlier kids-video instruction. The mascot is **Pip** (the same pixel owl as The Daily Brief). Pip's name and look never change. No other mascot or side character is added.

Shared rules from the news plan that also apply here: layout zones + automatic layout check (news plan §5), typography rules (news plan §6), the output folder shape (news plan §13), no GPU, no 3D, the existing local voice model, no paid services, no auto-upload, serial renders.

---

## 0. Why the last kids video didn't work (evidence from the "Animals" run)

I looked at all frames: `00-hook-a/b`, `01-s-fish` … `10-s-sheep` (+ `-wait` frames), `90`–`93-outro`, `99-end`.

| # | Problem | What I saw | Fixed in |
|---|---|---|---|
| 1 | Voice too slow | The news voice speaks at about **135 words per minute** (measured from the Doomsday `timeline.json`). The kids track was slowed down instead of reusing those settings. | §6 |
| 2 | No real content | Each item is one word on a card ("lion") after "What is this?". There are no sentences, no facts, nothing to learn or follow. | §3, §4 |
| 3 | Too repetitive | 10 items, same 2 screens each (`-wait` puzzle → word). Same question, same layout, 10 times. | §3.3, §4.4 |
| 4 | Characters a kid won't care about | Flat home-made SVG animals; the ant is three brown circles; the puzzle-tile "wait" frames show mostly empty white tiles. A brown pixel creature appears next to Pip in the outro for no reason. | §5 |
| 5 | Layout problems | Pip's ring overlaps the sheep card in the outro grid; the hook has Pip in a big circle but the rest of the time Pip is a static badge in the corner. | §7, §8 |
| 6 | Text a kid can't use | Single lowercase word only. No read-along, no highlighted words, no sentence to follow with a parent. | §4.3 |

---

## 1. Who we are making this for

**Main audience: children aged 2–5 (preschool), watched with or near a parent.** Secondary: 5–7.

What a 3-year-old actually wants from a video:

- **Real, bright, close things**: a real lion's face, a real duckling, a real fire truck. Big, sharp, colourful, filling the screen. Cute, never scary.
- **Sounds**: the real roar, the real quack, the real siren. Sound is the biggest hook for this age.
- **A friend who talks to them**: Pip asks, waits, cheers, gets things wrong on purpose so the kid can shout the answer.
- **Joining in**: "Can you roar like a lion? ROAR!" with a real pause to do it.
- **Repetition with a pattern, not the same screen**: the same *rhythm* every segment (so they can predict it), but new animal, new action, new joke, new fact each time.
- **Songs and chants**: a short catchy chant they hear 3–4 times per video.
- **Short sentences they can learn from**: 4–8 words, one idea each.

What a parent wants: something educational they don't mind hearing, no weird or creepy content, no clickbait, correct facts.

---

## 2. Formats (rotate so no two days look the same)

The daily input gives the **theme** (e.g. "farm animals", "vehicles", "fruits", "colours", "jungle animals", "bugs", "ocean"). The pipeline picks a **format** for that theme, never repeating the same theme + format in the last 20 episodes (`~/Videos/_kids_history.md`).

| Format | Idea | Example segment |
|---|---|---|
| **Who Says That?** | Hear a sound, guess, reveal the real animal/vehicle | 🔊 "Moooo!" → "Who says moo?" → real cow photo pops in |
| **Pip's Picture Book** | Pip "opens a book" page by page: real photo + 2 simple facts + 1 action | "This is a zebra. Zebras have black and white stripes. Can you gallop like a zebra?" |
| **Baby and Mummy** | Find the baby animal's mummy | duckling → duck; calf → cow; cub → lion |
| **Big or Small?** | Compare two real things, kids shout the answer | elephant vs mouse |
| **Count with Pip** | Count real things on screen, 1 to 10 | 3 ducks in a pond, numbers pop over each one |
| **Where Do I Live?** | Sort animals into homes (farm, jungle, sea, sky) | fish → sea, cow → farm |
| **Colour Hunt** | Find all the red things | red apple, red fire truck, red ladybird |
| **What Am I?** | 3 clues, then reveal | "I am big. I am grey. I have a long trunk." → elephant |

Each format has its own segment recipe (§4) but shares the same world, Pip and look rules.

---

## 3. Episode structure

### 3.1 Long video: 4–6 minutes

| Part | Time | What happens |
|---|---|---|
| Hello | 0:00–0:10 | Pip pops in, waves, says the theme in one line: "Today we're meeting farm animals!" The **first real animal photo is on screen by 0:03**. No logo intro. |
| Theme chant | 0:10–0:25 | The episode chant (§4.5), 2 lines, with bouncing words. |
| Segments × 8–10 | ~25–30 s each | One item per segment, using the format's recipe (§4). |
| Chant again | after segments 3 and 6 | Same tune, new line about items just seen. |
| Quiz | last 45 s | 3 questions with 3 real photos each: "Which one is the cow?" 3 s pause, then answer with cheer. |
| Bye | last 10 s | Pip waves, names tomorrow's theme if known ("Tomorrow: things that go!"). |

### 3.2 Short: 30–50 s

One of:
- **3 quick "Who Says That?"** (sound → 2 s pause → reveal), or
- **One star item** (the cutest one from the long video) with 2 facts + the action.

First real photo or first sound in the first second. Ends on Pip's question ("Who says moo? Tell me!").

### 3.3 No-repetition rules (checked by script)

- No spoken sentence repeated in an episode except the chant and Pip's fixed catchphrase (max 3 times).
- No sentence **template** used more than twice per episode (e.g. "This is a ___" at most twice; others: "Look who's here!", "Ooh, who's this?", "Meet the ___!", "Here comes a ___!").
- Each segment has a different action verb (roar, hop, flap, swim, waddle, stomp, buzz, gallop…).
- No item repeated from the same theme in the last 5 episodes unless the format is different.
- No two segments in a row use the same background habitat colour.

---

## 4. Segment recipes (example: "Who Says That?")

Every segment has **5 beats**. Timing is from the real voice alignment, not guessed.

| Beat | Time | Screen | Voice |
|---|---|---|---|
| 1. Clue | 0–4 s | Habitat background, a big "?" bush/door/box wobbling. Pip leans in, hand to ear. | Real animal sound plays, then Pip: "Listen! Who says that?" |
| 2. Think pause | 4–7 s | 3-dot countdown on the box, Pip "thinking". | Silence + soft music (kids answer). |
| 3. Reveal | 7–11 s | Real photo cut-out jumps out of the box with a bounce; **name** appears big under it, letter by letter with a sound for each letter. | "It's a COW!" + the sound again |
| 4. Learn | 11–22 s | Photo stays (slow zoom), 2 fact sentences appear one at a time as **read-along text** (§4.3). Optional 2nd photo of the same animal (baby, or doing the action). | "Cows live on farms. Cows give us milk." |
| 5. Do it | 22–28 s | Pip does the action (waddles, roars, flaps). Text: "Can you moo like a cow?" | "Can you moo like a cow? Moooo! Great job!" (1.5 s pause before "Great job") |

Other formats swap beats 1–2 (e.g. "What Am I?" uses 3 clue lines; "Count with Pip" counts objects in beat 4) but keep the Reveal → Learn → Do rhythm.

### 4.1 Script content rules

- Sentences of 4–8 words. Simple present tense. One idea each.
- Facts must be **true and simple** ("Ducks can swim", "A baby cow is a calf"). Take them from the fact bank (§4.2), never invent.
- No scary content (no hunting, eating other animals, blood, danger). No brand names. No "subscribe" or "like" requests to kids (YouTube Made-for-Kids rules).
- Pip's personality: curious, a bit silly, kind. Once or twice per episode Pip gets something wrong on purpose ("Is this a… banana? No! It's a duck!") so kids can correct Pip.

### 4.2 Fact bank (cuts AI use to almost zero)

Keep `~/Videos/_kids_facts.md`: per item, 4–8 simple verified facts, the sound word, the action verb, the baby name, the home. Example:

```md
## cow
- sound: moo
- action: moo, chew
- baby: calf
- home: farm
- facts:
  - Cows live on farms.
  - Cows eat grass all day.
  - Cows give us milk.
  - A baby cow is called a calf.
- used: 2026-12-18 (Who Says That?)
```

The first time an item is used, **one** Claude call writes its entry (batched: all new items of the episode in one call), checked against a simple source (Wikipedia/Britannica Kids pages). After that the bank is reused for free, rotating facts so the same fact isn't used two episodes in a row.

### 4.3 On-screen text (real text, readable, read-along)

- Every spoken sentence in beats 3–5 is on screen as a full sentence, in the TEXT zone (§7), in a rounded, friendly font (e.g. Baloo 2, Fredoka or Nunito — free, self-hosted), **64–80 px** on long, **72–88 px** on Shorts, high contrast (dark text on a solid light card).
- Read-along: the word being spoken turns colour and grows 6 % (timed from alignment). Layout is fixed first; only colour/scale changes, so nothing re-flows.
- The item name is shown huge (140–180 px) under the picture at the reveal, with the first letter in a different colour ("**C**ow"). This also teaches letters.
- Sentence case, never ALL CAPS except the sound word ("MOO!"). No negative letter-spacing.

### 4.4 The chant (fun repetition that kids like)

One short chant per episode, written in the same Claude call as the script (§9), 2–4 lines, with a fixed beat over a CC0 music loop: "Farm, farm, who's on the farm? / Moo and quack and cluck-cluck!" It is spoken rhythmically by the same voice (TTS can't sing well; a rhythmic chant over a beat sounds fine). Words bounce on screen in time. It appears 3 times; each time with a new line about the animals just seen.

---

## 5. Pictures: real things from the web, cute and clear

Stop drawing our own SVG animals. Use real, high-quality pictures from free sources, and one cute consistent cartoon style from an open icon set.

### 5.1 Two kinds of pictures per item

1. **Real photo** (main): the actual animal/vehicle/fruit, cut out and placed in a colourful scene. This is the "wow, a real lion!" moment.
2. **Cute 3D-style icon** (support, optional): a polished cartoon version for the quiz, the chant and the item name card. Use **Microsoft Fluent Emoji 3D** (MIT licence, free on GitHub) or **Google Noto Emoji** (Apache 2.0). They are consistent, professional and kids recognise them. Never mix several cartoon styles.

### 5.2 Free photo sources (in this order)

| Source | Licence | Notes |
|---|---|---|
| Wikimedia Commons API | per-file (CC0 / CC BY / CC BY-SA / PD) | Check each file's licence; record author + licence |
| Openverse API | CC licences | Searches Flickr and others; filter `license_type=commercial` |
| Pixabay API (free key) | Pixabay Content License | Commercial use allowed, no attribution required; still record the URL |
| Pexels API (free key) | Pexels License | Same as above |

Background scenes: **Kenney.nl** game asset packs (CC0) or simple gradient + shapes we draw (sky, grass, sea, farm fence). Sounds: real animal/vehicle recordings from Wikimedia Commons or Freesound (CC0 or CC BY only; record credit). Music: CC0 kids loops.

### 5.3 Picture selection script (no AI)

For each item, fetch up to 15 candidates and score:

- Query = item + "single", "close up", "cute", "baby" variants (e.g. "cow close up", "calf").
- Size ≥ 1200 px on the long side.
- One main subject: background removal (`rembg`, CPU, free) leaves one big blob covering 25–70 % of the image; reject if the subject is cut by the image edge.
- Not blurry (Laplacian variance), bright (mean luminance), colourful (saturation).
- No text/watermark (skip if OCR not installed).
- Friendly: prefer frontal faces (OpenCV animal-face detection isn't reliable, so this part is left to the vision check).

Keep the best 2: one main (adult), one extra (baby or action).

### 5.4 One vision check per episode (🤖)

Make **one contact sheet** of all chosen pictures with their labels and ask Claude once: "For each picture: is it clearly a <item>, friendly and not scary, single subject, nothing inappropriate, no text/watermark? Reply ✅/❌ per number." Replace ❌ with the next candidate and re-check only those.

### 5.5 Cut-out style

Cut-outs get a thick white sticker border (12 px) + soft shadow, sit on the habitat background, and bounce in. This makes a real photo look playful and on-brand without drawing anything.

---

## 6. Voice: same voice and speed as the news videos

- Use the **exact same voice model, voice and speed setting** as the English news videos. Import the settings from the news config; do not keep a separate kids speed value.
- Speech target: **130–150 words per minute while talking** (news measured ≈ 135). Kids need **pauses**, not slow speech: the think-pause and "do it" pause are silence inserted between lines.
- QA measures words per minute from alignment for every line. **Fail** if any line is under 120 wpm or the episode average is under 125.
- Write numbers and sounds the way they should be said ("Moooo!", "two ducks") so the model reads them well. Add any mispronounced word to the pronunciation dictionary.
- Pip's voice lines can be a little more excited by punctuation ("Wow!", "Great job!"), not by slowing down.
- Mix: real animal sound at −16 LUFS short-term, voice on top, music ducked under voice by 12 dB.

---

## 7. Layout (16:9 long, 9:16 Short)

Same zone system and automatic layout check as the news plan §5. Kids recipes:

### 7.1 Long (1920×1080, safe margin 96 px)

| Recipe | Zones |
|---|---|
| `kid-reveal` | picture 160–1060 × 120–760 (cut-out, sticker border); name 160–1060 × 780–960; pip 1180–1760 × 520–960; text card 1140–1824 × 140–480 |
| `kid-learn` | picture 96–1000 × 120–820; text card 1080–1824 × 160–640 (2 sentences max, read-along); pip 1240–1700 × 660–960 |
| `kid-quiz` | 3 pictures in cards at 160–700 / 690–1230 / 1220–1760 × 200–700; question card 360–1560 × 760–940; pip walks along the bottom, 0–1920 × 760–1040, never over cards |
| `kid-chant` | text 260–1660 × 240–700 (bouncing words); pip 760–1160 × 700–1000 dancing; small icons orbit outside the text box |
| `kid-count` | picture scene 96–1824 × 100–760 with number badges placed on detected object boxes; big number 760–1160 × 780–1000; pip 1400–1800 × 700–1000 |

### 7.2 Short (1080×1920)

Same as the news Shorts zones (news plan §10.2): one picture at a time, everything centred on x = 540, top 220 px and bottom 260 px kept free, right 120 px kept clear of the like/comment buttons. Picture 90–990 × 240–1100; text card 90–990 × 1120–1420; Pip 340–740 × 1430–1640.

### 7.3 Checks (blocking, by script)

- No overlap between any zones, and nothing under Pip's real bounding box (this would have caught Pip covering the sheep card).
- Text ≥ 64 px long / 72 px Short; contrast ≥ 4.5.
- Shorts zones centred within 10 px.
- No frame with an empty or half-empty picture area (the white puzzle-tile frames fail this).

---

## 8. Pip in kids videos

Same pixel owl, same name, bigger and more alive than in news:

- Size: 300–420 px tall on long, 300–380 px on Short.
- Moves every segment: walks in from the side, hops onto the picture card's edge (never over the picture itself), peeks from behind the "?" box, dances in the chant, walks under the quiz cards.
- Poses: idle-blink, wave, walk, hop, think (hand to chin + "?"), listen (wing to ear), surprised, laugh (shake), cheer (jump + sparkles), and **imitate** poses for actions (flap, waddle, roar = mouth open + shake, swim = side wobble, gallop = bounce).
- Pip's "mistake" moments: a confused tilt + "?" bubble.
- **No other characters.** Delete the brown pixel character that appears in the outro.

---

## 9. Pipeline steps and AI use

AI is used in **3 places** per episode (🤖). Everything else is scripted.

| # | Step | AI? | Output |
|---|---|---|---|
| 1 | Read `today-kids.md` (theme, optional items, format) | no | `index.md` header |
| 2 | Pick format (rotation vs history) + 8–10 items (from fact bank / theme list, avoiding recent ones) | no | `## Episode` |
| 3 | Write new fact-bank entries (only for items never used before) + script + chant | 🤖 1 call | `## Script (long)`, `## Script (short)`, fact bank updated |
| 4 | Script checks: sentence length, template repetition, verbs unique, no scary words, sentence count | no | `## QA` |
| 5 | Pictures + sounds: search, score, download, cut out | no | `images/`, sounds in cache |
| 6 | Picture vision check (one contact sheet) | 🤖 1 call | ✅/❌ per picture |
| 7 | Voice (same settings as news) + alignment + wpm check | no | cache |
| 8 | Build scenes, layout check, 8-frame preview | no | cache, `## QA` |
| 9 | Render long, then Short (serial) | no | `video/` |
| 10 | Thumbnails + YouTube kit + final frame check | 🤖 1 vision call on 12 frames + thumbnails | `thumbnails/`, `youtube/`, `## QA` |

### 9.1 Script format (in `index.md`)

```md
## Script (long)

### S3 | item: cow | recipe: kid-reveal → kid-learn | sound: cow-moo.ogg | images: cow-1, calf-1 | pip: listen → cheer → imitate-moo
- [clue] (sound) Listen! Who says that?
- [pause 3s]
- [reveal] It's a cow! {name: "Cow"}
- [learn] Cows live on farms. {text}
- [learn] A baby cow is a calf. {text} {image: calf-1}
- [do] Can you moo like a cow? {text}
- [pause 1.5s]
- [do] Moooo! Great job!
```

---

## 10. Thumbnails (kids)

Two concepts, built from the same assets:

- **A.** The cutest real animal cut-out big (whole animal or whole head, never cropped), Pip next to it with a surprised face, 1–3 words ("Who Says Moo?"), bright solid background.
- **B.** 3–4 cut-outs of the episode's animals in a row, Pip in the middle, theme word ("Farm Animals!").

Checks: no subject cut by the edge; text ≤ 3 words, ≥ 110 px, on solid colour; no scary face; every picture appears in the video.

---

## 11. Output folder

Same shape as news:

```
~/Videos/kids-<theme>-<YYYY-MM-DD>/
├── index.md         ← input, format, items, script, chant, images+sounds credits, QA
├── video/
│   ├── long.mp4
│   └── short.mp4
├── images/          ← only pictures used
├── youtube/
│   ├── long.md      ← title, description (credits), tags, made-for-kids: YES, category: Education
│   └── short.md
└── thumbnails/
    ├── a.jpg
    └── b.jpg
```

Everything else goes to `~/.cache/dailybrief/<run>/`. No frame PNGs (`01-s-fish.png`, `-wait` frames, " 2" duplicates) in the run folder.

---

## 12. YouTube kids rules to respect

- Mark every upload **Made for Kids** (set in `youtube/*.md`, uploaded manually). Comments and some features are off for these videos; don't ask kids to comment, like or subscribe.
- Keep it educational and original. YouTube limits monetisation of mass-produced, repetitive or low-effort content, and its kids quality guidelines reward learning, play and real-world exploration, and penalise clickbait and odd or overly commercial content. The rotation of formats, fact bank, real sounds and Pip's interaction are what make each episode genuinely different.
- Re-check the current YouTube Made-for-Kids and monetisation policy pages before the first upload; they change.

---

## 13. Daily input

```md
# Kids input
theme: farm animals          # anything: farm animals, vehicles, fruits, colours, ocean, bugs, shapes…
items: (optional) cow, duck, hen, sheep, horse, pig, goat, dog
format: (optional) who-says-that | picture-book | baby-and-mummy | big-or-small | count | where-do-i-live | colour-hunt | what-am-i
age: 2-5                      # 2-5 | 5-7 (5-7 gets 3 facts per item and longer sentences up to 10 words)
formats: long, short
```

---

## 14. Implementation order for Claude Code

1. **Audit (read-only).** Find the kids theme files, the kids voice settings, the item SVG library, and where frame PNGs are written. Write `docs/KIDS_PLAN_MAP.md`.
2. **Voice fix (§6).** Point kids voice settings at the news config; add the wpm check. Test: re-voice the old Animals script; average ≥ 125 wpm while talking; pauses are silences.
3. **Folder (§11).** Move all intermediates to cache. Test: folder holds only the 5 allowed items.
4. **Picture fetcher (§5).** Sources, scoring, cut-outs, sticker style, Fluent/Noto icons. Remove the SVG animal library from the kids pipeline. Test: farm animals → 8 clean, real, friendly cut-outs.
5. **Recipes + layout check (§7)** using the shared zone system from the news plan. Test: the old outro (Pip over the sheep card) fails; new recipes pass.
6. **Pip poses + kid director (§8).** Test: 30 s preview of one segment with listen → cheer → imitate.
7. **Fact bank + script stage + checks (§3, §4, §9).** Test: script check fails on the old one-word script and passes on a new one; no template used more than twice.
8. **Formats (§2).** Build Who Says That? and Picture Book first, then the rest one at a time.
9. **Chant + music + sounds.**
10. **Thumbnails + YouTube kit (§10, §12).**
11. **One full episode** ("farm animals", Who Says That?) in ASSISTED mode; show the 8-frame preview and the picture contact sheet before the full render.

### 14.1 Must not do

- Don't draw animals/vehicles as home-made SVGs. Use real photos (and Fluent/Noto icons as the cartoon style).
- Don't slow the voice. Use pauses.
- Don't show one word on a card as the whole content of a segment.
- Don't add any character other than Pip, and don't rename Pip.
- Don't let Pip or text sit on top of a picture.
- Don't put frame PNGs or JSON/TXT files in the run folder.

---

## 15. Definition of done

- [ ] Voice uses the news settings; every line ≥ 120 wpm; average ≥ 125.
- [ ] First real picture or sound by 0:03 (long) and 0:01 (Short).
- [ ] Every segment has a real photo, its real sound (if it makes one), 2 true fact sentences on screen with read-along, and an action for the kid.
- [ ] No sentence template used more than twice; every action verb unique; no repeated item from the last 5 episodes of the theme.
- [ ] One cartoon style only (Fluent or Noto), no home-made SVG creatures, no extra characters.
- [ ] Layout check passes: no overlaps, nothing under Pip, Shorts centred.
- [ ] Every picture passed the vision check and has its source/licence in `index.md`.
- [ ] Run folder contains only `index.md`, `video/`, `images/`, `youtube/`, `thumbnails/`.
- [ ] `youtube/*.md` marked Made for Kids.
