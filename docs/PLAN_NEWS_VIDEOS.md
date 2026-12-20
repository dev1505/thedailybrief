# The Daily Brief: Final Plan for News Videos (long + Shorts)

**Read this whole file before touching code.** This plan replaces every earlier visual, template, image, thumbnail and output-folder instruction. Where it conflicts with `THE_DAILY_BRIEF_AI_VIDEO_STUDIO_MASTER_SPEC.md`, **this file wins**. Everything in the master spec that this file does not mention (no GPU, no 3D, local voice model, no paid services, no auto-publishing, serial renders, fact records, Hindi adaptation rules) still applies.

The mascot is **Pip**. Pip's name never changes, in any language, template or output.

---

## 0. Why the earlier plans failed, and the one rule that fixes it

Every earlier plan *told* the agent "don't let text cover images", "keep things centred", "don't overlap". Prompts are not enforcement. The agent wrote CSS by eye, never measured the result, and shipped.

**The fix: layout is decided by code, and checked by code, never by the agent's judgement.**

1. Every element on screen belongs to exactly one **zone** (a rectangle) taken from a fixed **layout recipe** (Section 5). The agent picks a recipe name; it never writes coordinates.
2. A deterministic **layout check script** loads every scene in the browser, reads the real `getBoundingClientRect()` of every zone and element, and **fails the render** if anything overlaps, leaves the safe area, is off-centre, or the text is too small or too tight.
3. A deterministic **shot-list check script** fails the render if images change too fast, flip back and forth between people, or if the poster or hero never appears.
4. Only after both scripts pass is the full render allowed to start.

If a check fails, the agent fixes the input (shorter text, different recipe, different image) and re-runs the check. It never disables the check, and never marks QA as passed when it did not run.

---

## 1. What was actually wrong (evidence from the Avengers: Doomsday run, 18 Dec 2026)

I looked at `video.mp4` (7 min 20 s), `timeline.json`, `data.js`, `theme.js`, `theme.css`, `base.css`, the three thumbnails and frames sampled every 10 seconds plus every second from 0:40 to 1:04. Claude Code must treat these as the known bugs to fix:

| # | Problem seen | Where it comes from | Fixed in |
|---|---|---|---|
| 1 | The "new" template is still a film trailer: 2.39:1 black letterbox bars, countdown leader, "presents", chapter cards, "coming soon" end card. That is the theatrical vibe. | `theme.js` header comment: "cut like a modern film trailer", `BAR = 138` letterbox | §4 (new template), §4.6 (banned elements) |
| 2 | Big text sits on top of photos (e.g. "OVER ₹100 CRORE IN INDIA" over RDJ's face, "₹131.5 Cr" over a blurred cinema, "DOWNEY SAYS" over a picture of Riga). The picture becomes meaningless. | `tr-card-tx`, `tr-big` are drawn over full-bleed pictures | §5 (zones), §5.4 |
| 3 | Uppercase headlines look cramped and unevenly spaced ("SIX THINGS, ALL FROM THE LAST FEW DAYS"). | Wide display font in uppercase with negative tracking (`letter-spacing: -2.6px`, `-3px`, `-12px` in `base.css`), plus word-by-word "typing" that re-flows the line while it grows ("6." → "6. INDIA'S" → "6. INDIA'S BIGGEST HOLLYWOOD") | §6 (typography) |
| 4 | Images change every 1–2 s and flip between people (SRK → RDJ → SRK → RDJ). People cards are three vertical slices at once. | ~43 images for 64 lines; "people are vertical split slices" | §7 (image pacing) |
| 5 | Irrelevant filler pictures: Riga old town, Big Ben clock, a trumpet, a Kerala auditorium, a random neon "DEMON" sign for "Doomsday". | Image queries were generic place nouns ("Hollywood sign", "newspapers on a stand") instead of the story's people/film | §8 (image sourcing) |
| 6 | The film's poster never appears in the video or the Short, yet the thumbnail uses a poster. | Image policy in master spec §9.1 excluded posters, but the thumbnail step ignored that | §8.2 (poster policy), §7.3 (poster must appear) |
| 7 | Thumbnails crop badly: poster cut at the chest so the face is gone; SRK thumbnail is an ear and forehead; thumbnail C is an unrelated auditorium. The "A" in stroked text shows a glitch triangle. | `object-fit: cover` crops with no face detection; `-webkit-text-stroke` on a font whose "A" has overlapping contours | §11 (thumbnails) |
| 8 | Pip is a tiny icon inside the bottom letterbox bar for the whole video. | "The host sits small in the lower letterbox bar" | §9 (Pip) |
| 9 | Shorts: content sits left of centre with a wide empty right side; images overlap each other. | Vertical skin reuses long-form absolute positions; no centring check | §10 (Shorts) |
| 10 | 42 s of intro before the first real chapter (hook, boot, intro, workspace, prep, board blocks); chapter numbers count down (Chapter 01 = "6.") which reads as a mistake. | `timeline.json` blocks: hook, boot, intro, workspace, prep, board | §3 (structure) |
| 11 | A blank white frame (~1:50) and an empty "Chapter 03" card with no content. | Missing image slot rendered as plain background | §12 (QA gates) |
| 12 | The script reports box-office numbers fans already saw on every site. It does not answer what fans are actually curious about. | Research collects headline facts, not audience questions | §2 (story) |
| 13 | One video folder produces dozens of files (index.html, data.js, engine.js, kit.js, theme.js, theme.css, base.css, fonts.css, sound.json, qa.json, youtube.json, upload.json, title.txt, titles.txt, tags.txt, description.txt, timeline.json, audio.m4a, frame PNGs, duplicate thumbnails). | Every stage writes into the run folder | §13 (folder) |

---

## 2. Story: write what the viewer is eager to know

### 2.1 Think like the viewer first

Before research, answer in `index.md` → `## Viewer` (3–6 short lines):

- Who clicks this video? (e.g. "an Indian Marvel fan who already knows the release date and the day-1 number")
- What do they **already** know? (things in every headline, trailer, and the first page of Google)
- What are they **eager** to know and can't find easily? (the questions they type in comments)
- What would make them say "I didn't know that" and share it?
- What do they want to **see**? (the poster, the hero's face, the crowd in theatres, the scene everyone talks about)

### 2.2 Collect real fan questions (cheap, mostly no AI)

Use BrowserOS / free public pages only. Record each question with its source URL.

| Source | What to take | How |
|---|---|---|
| YouTube comments on the official trailer and the top 3 recent videos on the topic | Questions and repeated complaints (sort by top) | Browser, read visible comments |
| Google search "People also ask" + autocomplete for the topic | The exact questions people type | Browser |
| Google Trends "Related queries → Rising" (last 7 days) | What is suddenly being searched | Browser |
| Reddit threads (r/boxoffice, r/marvelstudios, r/bollywood, r/IndianCinema, etc. by genre) | Top-voted questions and debates | Browser, public pages only |
| X/Instagram official accounts of the film/star | What the team itself revealed | Browser |

Then **one** Claude call clusters them into the top 5–8 viewer questions. Save under `## Viewer questions` in `index.md`.

### 2.3 Genre-specific "eager to know" checklists

The script must answer at least **3** of these for the matching genre (whichever are verifiable today):

- **Movie / entertainment:** box office vs expectations and vs the star's last film; how the audience in theatres reacted (house-full shows, cheering moments, without spoilers); post-credit scene count and whether to wait; runtime; cameos/returns confirmed by the makers; songs going viral; controversies or cuts (censor board, deleted scenes); budget and break-even; OTT date if announced; what this means for the star's career; sequel status.
- **Business / stocks:** why it moved today in one sentence; who wins and who loses; what it means for an ordinary investor or customer (no buy/sell advice); the number versus last quarter/year; what the company said vs what analysts said; next date to watch.
- **Tech / AI:** what you can actually do with it; price and availability in India; how it compares to the thing people already use; the catch nobody mentions; when it arrives.
- **Celebrity / public figure:** what changed, why it matters to their fans, the timeline of how we got here, what they said themselves.

### 2.4 Known vs new budget

Tag every script line `NEW`, `UNDERREPORTED`, `CONTEXT` or `KNOWN` (labels from master spec §2.3). Hard limits, checked by script:

- `KNOWN` lines ≤ 20 % of spoken words, and never more than one `KNOWN` line in a row.
- The first `NEW` or `UNDERREPORTED` fact must be spoken by **0:08** (long) and **0:03** (Short).
- Every viewer question listed in §2.2 that the script promises to answer is answered, with a fact ID.

### 2.5 Long-video structure (target 3:00–4:30, hard cap 5:00)

The Doomsday video ran 7:20 with 42 s before the first chapter. That is too slow. New structure:

| Part | Time | Job |
|---|---|---|
| Hook | 0:00–0:08 | Poster or hero visible in frame 1. One fresh, specific fact or question. No logo sting, no "boot", no "workspace", no countdown. |
| Promise | 0:08–0:15 | "Here are the 3 things fans are asking about…" One line, with the 3 items appearing as small signs. |
| Stations 1–4 (or 5) | 0:15–3:45 | One viewer question per station. Each station 30–50 s. Answer first, proof second, why-it-matters third. |
| Payoff | last 30 s | The most surprising answer, saved but promised in the hook. |
| Next | last 10 s | One real next date or open question. Pip waves. End. |

Chapter numbers count **up** (1, 2, 3…). No "countdown" numbering.

### 2.6 Script file format

The script is Markdown inside `index.md`, one line per spoken sentence, so both humans and the renderer can read it:

```md
## Script (en-long)

### S1 | station: "Did it really beat Endgame?" | recipe: hero-left | hero: rdj | image: poster-doomsday
- [L01] [NEW] [F003] Doomsday made **₹131.5 crore** on day one in India.  {sign: "₹131.5 Cr | Day 1"}
- [L02] [CONTEXT] [F004] Endgame made ₹53 crore in 2019.  {sign: "Endgame: ₹53 Cr"}
```

- `{sign: "big | small"}` is the only on-screen text for that line (max 5 words big, 6 words small). No other on-screen text exists unless the recipe has a caption zone.
- `hero:` names the person ID who stays in the hero zone for the whole station.
- `image:` names the main image ID for the station. A station has 1 main image and at most 1 supporting image (§7).

Shorts and Hindi scripts use the same format in their own `## Script (en-short)`, `## Script (hi-long)`, `## Script (hi-short)` sections.

---

## 3. Pipeline: steps, inputs, outputs, AI use

The whole pipeline is 12 steps. **AI is used in 5 places only** (marked 🤖). Everything else is a deterministic script, so it costs no usage limit and behaves the same every day.

| # | Step | Command (adapt to existing `node bin/video-maker`) | AI? | Output |
|---|---|---|---|---|
| 1 | Read daily input | `video new --input today.md` | no | `index.md` header filled |
| 2 | Fan questions + facts research | `video research` | 🤖 1 call to cluster questions and pick the angle; facts collected by browser | `## Viewer`, `## Viewer questions`, `## Facts` in `index.md` |
| 3 | Script (EN long + EN short) | `video write` | 🤖 1 call | `## Script (en-long)`, `## Script (en-short)` |
| 4 | Hindi adaptation | `video write --lang hi` | 🤖 1 call | `## Script (hi-long)`, `## Script (hi-short)` |
| 5 | Script checks | `video check script` | no | Known-vs-new %, hook timing estimate, sign word counts, banned phrases |
| 6 | Images: find, score, download, crop | `video images` | no (Wikipedia pageviews + OpenCV face detection) | `images/`, `## Images` table in `index.md` |
| 7 | Image sanity review | `video images --review` | 🤖 1 vision call on **one contact sheet** of all chosen images | `## Images` gets ✅/❌ per image |
| 8 | Voice (existing local model) | `video voice` | no | cache only (`~/.cache/dailybrief/<run>/voice/`) |
| 9 | Build scenes + theme | `video build` | no (theme generator is seeded, §4.5) | cache only |
| 10 | Layout check + shot-list check + 10-frame preview | `video check layout` | no | `## QA` in `index.md`; preview frames in cache |
| 11 | Render (serial, one format at a time) | `video render --format all` | no | `video/*.mp4` |
| 12 | Thumbnails + YouTube kit + final QA | `video package` | 🤖 1 vision call on a contact sheet of 12 frames per video + 3 thumbnails | `thumbnails/`, `youtube/*.md`, `## QA` final |

Total: 5 Claude calls per topic (4 languages × formats). Never spawn subagents for this pipeline.

---

## 4. The new template: **"Pip's Street"** (replaces the trailer template)

### 4.1 The idea

The video is **one continuous, side-scrolling 2D street**. Pip walks along it. Each story section is a **station** on the street: a building, billboard, shop window, screen or noticeboard that holds that section's picture and sign. The camera follows Pip from one station to the next with a smooth pan. Nothing slams, nothing flashes, there are no black bars.

Why this fixes the complaints, not just looks new:

- **Pictures change slowly by design.** A station holds one main image for 30–50 s. You physically walk to the next picture.
- **Text never covers pictures.** Pictures live inside frames (billboard, poster case, TV); text lives on separate signs, boards and Pip's placards next to them.
- **Posters have a natural home.** A cinema street has poster cases and billboards made for 2:3 posters, so posters are shown whole, uncropped.
- **Pip moves across the whole screen**, walking, hopping, pointing, so Pip is the thread that ties the video together.
- **No theatrical feel.** It feels like a walk through a lively street map, a style that news explainers on YouTube don't use today.

All of it is flat 2D (SVG/HTML/CSS transforms), rendered by the existing browser-capture + FFmpeg pipeline. No 3D, no GPU.

### 4.2 Street "worlds" by genre

Each genre has its own street kit. The kit is a set of SVG parts (buildings, props, frames) the scene builder places.

| Genre | World | Where the main picture goes | Where the sign goes |
|---|---|---|---|
| Movie / entertainment | Cinema street at evening: single-screen cinema façade, poster cases, a billboard, ticket counter, a crowd silhouette line | Poster case (2:3) or billboard (16:9) | Marquee letters board, ticket-window sign |
| Box office | Same cinema street + a big mechanical counter (flip numbers) on a tower | Billboard | Flip counter, ticket stub |
| Business / stocks | Market street: shop fronts, a ticker tape on a building band, a bank | Shop window | Ticker band, price board |
| Tech / AI | Workshop street: glass storefronts, a big phone kiosk | Kiosk screen | Glass sign with neon line |
| Sports | Stadium approach: gates, a scoreboard | Big screen | Scoreboard |
| Public interest / politics | Town square: noticeboard, a clock tower, newspaper kiosk | Noticeboard frame | Placard |

### 4.3 Station anatomy (long, 1920×1080)

A station is one screen-width of street. The camera rests on it while its lines are spoken, then pans to the next station.

```
┌───────────────────────────────────────────────────────────── 1920 ┐
│  safe margin 96px all sides                                       │
│  ┌──────────── IMAGE zone ────────────┐   ┌─── SIGN zone ───┐     │
│  │ (billboard / poster case / screen)  │   │ big: 5 words    │     │
│  │  x 96–1056, y 120–840               │   │ small: 6 words  │     │
│  │  picture fits fully inside frame    │   │ x 1140–1824     │     │
│  └─────────────────────────────────────┘   │ y 160–560       │     │
│                                             └────────────────┘     │
│                                    ┌─ PIP zone ─┐                  │
│                                    │ x 1140–1824│ y 600–940        │
│  ─────────── street / ground line y 940 ────────────────────────── │
│  CAPTION zone (optional subtitles) x 96–1824, y 960–1040           │
└───────────────────────────────────────────────────────────────────┘
```

Mirror version (`hero-right`) swaps sides. The pan between stations alternates sides so the eye moves naturally.

### 4.4 What moves (all slow and calm)

- Camera: horizontal pan between stations, 1.2–1.6 s, ease in-out. Inside a station, a very slow push-in on the picture (max 4 % scale over the whole station).
- Pip walks during pans (walk cycle), stops at the PIP zone, then reacts (§9).
- Signs: the board flips or a placard rises when its line starts, timed to the spoken word from alignment.
- Background: parallax with 2–3 layers (far skyline slower than street). Small ambient life: a light flickers, a bird crosses, rain in the "rain" variant.
- Numbers: flip-counter or odometer roll on the sign, never a giant numeral over a picture.

### 4.5 A brand-new look for every video, with zero AI

The theme generator is a seeded script. Seed = hash of topic + date. It picks one option from each list below, then checks `~/Videos/_history.md` and re-rolls if the same **combination** was used in the last 30 videos or the same **palette + time of day** in the last 7.

| Dimension | Options (start with these; add more over time) |
|---|---|
| World | by genre (§4.2) + 2 alternates per genre (e.g. movie: cinema street / film-city backlot / night-market with screens) |
| Time of day | dawn, noon, golden hour, dusk, night, rain-night |
| Palette | derived from the hero image/poster (k-means 5 colours with `sharp`/canvas), then shifted to pass contrast |
| Building style | Indian bazaar, Mumbai art-deco, modern glass, old single-screen, hill-town |
| Font pair (all free, Google Fonts / OFL) | e.g. Bricolage Grotesque + Inter; Fraunces + Manrope; Sora + Source Sans 3; Space Grotesk + IBM Plex Sans; Baloo 2 + Mukta (Hindi-friendly) |
| Sign style | wooden board, enamel plate, neon tube, LED dot, chalk board, paper poster |
| Pip outfit | by genre: popcorn bucket (movie), tie (business), headphones (tech), scarf (rain/winter), cricket cap (sports) |
| Transition | pan, pan + tram passing, pan + bird flock, pan + rain sweep |
| Sound palette | 3 interchangeable SFX packs (all licensed, local) |

Write the chosen combination into `index.md` → `## Theme` and append one line to `_history.md`.

### 4.6 Banned in this template (hard fail in QA)

Letterbox bars; countdown leaders; "presents"/"coming soon" cards; chapter title cards on black; white flashes; light leaks; hard cuts between full-bleed photos; any text drawn on top of a photo; giant numerals over blurred photos; split-slice people strips; word-by-word typing that re-flows a line; any blank or plain screen longer than 0.3 s.

---

## 5. Layout system: zones and recipes (the overlap fix)

### 5.1 Zones

Every visible element gets a `data-zone` attribute: `image`, `image2`, `sign`, `pip`, `caption`, `brand`, `credit`. Each recipe defines one rectangle per zone. Elements may only draw inside their own zone (CSS `overflow: hidden` on the zone container, `object-fit: contain` for pictures).

### 5.2 Long-form recipes (1920×1080, safe margin 96 px)

| Recipe | Use | Zones |
|---|---|---|
| `hero-left` | One main picture + sign | image 96–1056 × 120–840; sign 1140–1824 × 160–560; pip 1140–1824 × 600–940 |
| `hero-right` | Mirror of above | mirrored |
| `poster-case` | A poster shown whole | image (2:3 case) 260–760 × 100–850; sign 900–1824 × 200–560; pip 900–1300 × 600–940 |
| `face-off` | Two things compared (two posters, two stars) | image 96–880 × 140–820; image2 1040–1824 × 140–820; sign 640–1280 × 840–940 (small "vs" board); pip sits on the ground between, 860–1060 × 700–940 |
| `counter` | A number is the point | image 96–900 × 140–820 (the related picture, not blurred); sign = flip counter 1000–1824 × 220–620; pip 1000–1400 × 640–940 |
| `pip-talk` | No picture needed (a question, a rule) | sign 400–1520 × 200–620; pip 760–1160 × 640–940 |
| `reaction-wall` | What audiences said | 3 reaction cards (original graphics, §8.4) in sign zone 96–1824 × 160–620; pip 760–1160 × 660–940 |

`caption` (optional subtitles) is always 96–1824 × 960–1040 and only if the recipe leaves that strip free. The `brand` mark ("The Daily Brief", small) is top-left 96–420 × 40–90 and nothing else may enter it.

### 5.3 Fitting text into a zone

Text auto-fits by script, never by guess:

1. Render at the preferred size (sign big: 88 px long / 96 px short; small: 40 px / 44 px).
2. If it doesn't fit, step down by 4 px to the minimum (big 60 px long / 72 px short; small 32 / 38).
3. If still too long at the minimum: **fail** and send the line back to be shortened (max 5 words big, 6 words small). Never shrink further, never overflow, never ellipsis.

### 5.4 The layout check script (`video check layout`)

For every scene, at its first, middle and last frame, in all four outputs:

- [ ] No two elements from different zones intersect (allow 0 px).
- [ ] No text element intersects any `image` zone or Pip's actual bounding box.
- [ ] Every element is inside the safe area.
- [ ] Horizontal balance: for centred recipes, |left margin − right margin| ≤ 2 % of width. For Shorts, every zone is centred on x = 540 ± 10 px (§10).
- [ ] Every text box's rendered font size ≥ minimum.
- [ ] Word spacing check (§6.3) passes.
- [ ] No image zone is empty or shows a placeholder; no frame is > 85 % one flat colour.
- [ ] Poster images are fully visible (rendered image rect equals natural aspect, nothing clipped).

Output: one PASS/FAIL line per scene in `index.md` → `## QA`, plus a contact sheet of failing frames in the cache. **Full render is blocked until every line passes.**

---

## 6. Typography (the word-spacing fix)

### 6.1 Rules

- Headlines and signs in **Title Case or sentence case**, not ALL CAPS. ALL CAPS allowed only for a 1–2 word label (e.g. "DAY 1").
- **Never** negative `letter-spacing` on anything. Uppercase labels get `+0.04em`.
- `word-spacing: normal`. Delete the global `word-spacing: 0.14em` rule and all per-theme word-spacing hacks in `base.css`/`theme.css`; they hide the real problem (bad fonts and negative tracking).
- Use the chosen font pair from §4.5 only. Fonts must be self-hosted (no network at render), loaded and checked with `document.fonts.check()` before the first frame is captured.
- Line height 1.1 for big, 1.3 for small. `text-wrap: balance` on signs.
- Outlines: no `-webkit-text-stroke` (it caused the broken "A"). Use `paint-order: stroke fill` with SVG text, or a soft `text-shadow`, or put text on a solid sign background (preferred: text is always on a sign, so it never needs an outline).
- Hindi: Devanagari-capable font from the pair (e.g. Mukta, Baloo 2, Hind). Same size rules.

### 6.2 Reveal animation

Text appears as a **whole line** (fade + 12 px rise, 250 ms) or per word by **opacity only** with the full line already laid out, so nothing re-flows. The typing effect that changes line width is removed.

### 6.3 Word spacing check (automatic)

For each text element: measure the width of a space and the average glyph width with canvas `measureText` in the actual font. Fail if `space / average glyph < 0.22` or if any two adjacent words' boxes are closer than 0.2 em (use `Range.getClientRects()` per word).

---

## 7. Image pacing and the "who stays on screen" rules

### 7.1 Pacing limits (checked by `video check layout` → shot-list part)

| Rule | Long | Short |
|---|---|---|
| Minimum time a main image stays | 6 s | 3 s |
| Typical time per main image | 15–45 s (a whole station) | 5–12 s |
| Max image changes per minute | 6 | 10 |
| No A→B→A between people within | 30 s | 15 s |
| Max different images in the whole video | runtime ÷ 12 s (e.g. 4:00 → 20) | 8 |
| Max images visible at once | 2 (only in `face-off`) | 1 |

### 7.2 Hero time (the most famous person stays on screen)

- Find the **hero** with Wikipedia pageviews (free API, last 30 days) for every person linked to the topic. The highest is the hero; the second is the co-hero. Record the numbers in `## Images`.
- Hero must be on screen ≥ **35 %** of the long video and ≥ **40 %** of the Short, even when the line isn't about them (they appear on the billboard behind, on a poster case, on Pip's placard).
- Lesser-known people (pageviews < 10 % of the hero's) appear only when the line names them, at most 1 station each.
- The Short's first frame shows the hero or the poster.

### 7.3 Poster must appear (movie topics)

- Long: poster in the hook (first 3 s), in at least one station, and in the end scene. Total ≥ 15 % of runtime.
- Short: poster in the first 2 s and the last 3 s.
- If the thumbnail uses the poster, the video **must** show the same poster. The check script compares image IDs between `thumbnails/` and the timeline.

---

## 8. Image sourcing and selection

### 8.1 What to look for, by genre (in this order)

| Genre | 1st choice | 2nd | 3rd | Never |
|---|---|---|---|---|
| Movie | Official poster(s), official first-look/banner, official stills released by the makers | Hero star portrait (event/premiere photo) | Real theatre/fan scenes for that film (house-full boards, crowds) if openly licensed; else drawn crowd scene in the street kit | Random cinema interiors, city skylines, clocks, generic props |
| Box office | Poster + hero | Real theatre photo of that film's run if licensed | Flip counter on the street | Unrelated "popcorn" / "tickets" stock |
| Business | Company logo (as a sign, trademark use only for identification), CEO portrait, product photo | HQ building | Chart drawn by us | Generic "stock market" photos |
| Tech | Official product images from the press kit | Founder/CEO portrait | Drawn UI mock in the kiosk | Generic laptops, phones |
| Celebrity | Recent portraits of that person (2+ different photos, used across stations, not alternated) | Event photos | — | Look-alikes, old unrelated photos |

The image query is always **entity + specific thing** ("Avengers Doomsday poster", "Robert Downey Jr 2025 premiere"), never a generic place noun.

### 8.2 Poster and official promo art policy (decision recorded once in config)

Posters, banners and official stills are copyrighted by the studio. News/commentary channels commonly show them while discussing the film, and YouTube's Content ID matches video and audio, not still posters, so the practical risk is low but **not zero**: a rights-holder can still file a manual claim, and fair use is decided case by case. This is the user's call, recorded once in `config.md`:

```md
promo_art: allowed   # allowed | not-allowed
```

When `allowed`:

- Take posters only from official sources: the studio's or film's official site, official social accounts, official press kit, or the film's Wikipedia infobox file page (which names the copyright holder). Record the source URL and "© Studio" in `## Images`.
- Show the poster **whole**, inside a frame (poster case, billboard), with commentary on screen at the same time. Never full-screen for more than 6 s with nothing else.
- Max 3 different official images per video. Never use trailer video clips or film audio (those are matched by Content ID).
- Credit in the description: "Poster/stills © <Studio>, shown for news commentary."

When `not-allowed`, use the hero portrait on the billboard and a drawn marquee with the film title instead.

### 8.3 Free sources (no paid APIs)

- Wikimedia Commons API (check each file's licence on its page; record author + licence).
- Openverse API (CC search across Flickr etc.; free).
- Official press/media pages of studios, companies, product makers.
- Wikipedia pageviews API for fame ranking.
- Never: Google Images scraping, stock sites with watermarks, other YouTubers' frames, fan edits.

### 8.4 Audience/theatre reactions

Don't screenshot or reuse other people's reaction videos or posts. Show reactions as our own **reaction cards** in the `reaction-wall` recipe: short paraphrase (≤ 12 words), platform icon, "@handle" only if the account is public and notable, and a count if known ("1,200 house-full shows in Kerala, per Sacnilk"). Pip reacts beside them.

### 8.5 Image scoring script (no AI)

For each candidate: download the largest size ≥ 1200 px on the long side (posters ≥ 800 px tall), then score:

- Relevance: entity name in file title/description (required).
- Face check (people): OpenCV face detection (Haar or YuNet, CPU). Exactly one main face, face height 15–55 % of image height, whole head inside image. Else reject.
- Quality: not blurry (Laplacian variance threshold), no visible watermark text (skip if OCR is not installed), not black-and-white unless historic.
- Fit: aspect close to the frame it will sit in (2:3 for poster cases, 16:9 for billboards). For people, compute the crop around the face box with headroom 15 % above the hair line; if that crop would cut the head, choose a different frame or image.

Then the one 🤖 vision call (step 7) checks the contact sheet: "Is each picture clearly the named subject and relevant to its line?" Rejected images go back to the script for the next candidate.

---

## 9. Pip: moves across the whole screen

Pip is the existing 2D pixel owl. Keep the look and name. Upgrade movement only.

### 9.1 Size and presence

- Long: Pip is 220–300 px tall in the PIP zone (was a ~60 px icon in the bar). Short: 260–340 px.
- Pip is on screen in every scene except a full-frame poster moment ≤ 3 s.

### 9.2 Pip's moves (sprite poses, built from the same dot grid)

Required poses: idle (blink + breathe), walk (4-frame cycle), hop, point-left, point-right, hold-sign (Pip holds the small sign), think (wing on chin + "?" bubble), surprised (eyes wide + "!"), cheer, wave, sit-on-sign.

### 9.3 Pip director (deterministic)

The existing `mascotDirector` in `kit.js` becomes a small state machine fed by the script:

- On a pan between stations: walk across the screen (Pip may walk *in front of* the street but always in the ground band y ≥ 600, never over the image zone).
- On arrival: stand in the recipe's PIP zone, turn toward the picture, `point` at it when the line names what's in the picture.
- On a number: `hold-sign` or `surprised` on the emphasised word.
- On a question line: `think`.
- On `NEW` facts: small hop (once per station max).
- Outro: `wave`, then walk off screen.

Pip's real bounding box each frame is part of the layout check (§5.4): no text or picture may sit under Pip.

---

## 10. Shorts (1080×1920): designed vertical, centred, one image at a time

### 10.1 The vertical version of Pip's Street: **"Pip's Tower"**

The street becomes a tall building. Each station is a floor. The camera moves **down** (Pip takes the stairs/elevator). Same world kit, same theme combination as the long video, so they look like a pair.

### 10.2 Vertical zones (centred on x = 540)

```
y 0–220      top UI-safe band (nothing important; brand mark only, centred)
y 240–1100   IMAGE zone: x 90–990 (900 wide), picture fully inside its frame
y 1120–1420  SIGN zone: x 90–990, centred text, big ≤ 4 words, small ≤ 6 words
y 1430–1640  PIP zone: x 340–740 (Pip walks across 90–990 between floors)
y 1660–1920  bottom UI-safe band (YouTube/Instagram buttons and caption); no text, no faces
right 120 px of y 900–1700 also kept clear (Shorts like/comment buttons)
```

### 10.3 Rules

- Everything is positioned from the centre (`left: 50%; transform: translateX(-50%)`), never with left offsets copied from 1920-wide layouts. This kills the left-indent bug.
- Exactly **one** image visible at a time. No `face-off` with two images side by side; a comparison in a Short is two floors in a row.
- The check script fails if any zone's centre is more than 10 px from x = 540 or if any element enters the right-side button strip.
- Script: 40–59 s after actual voice generation; 5–7 lines; the hook line names the film/star and shows the poster/hero in frame 1.

---

## 11. Thumbnails: whole poster, whole face, few words

### 11.1 Three fixed concepts (all made from the same assets as the video)

| Concept | Layout (1280×720) |
|---|---|
| **A. Poster + face** | Left 45 %: official poster, **whole**, tilted −4°, white border + shadow, top of poster at y ≥ 40. Right: hero face cut-out (background removed), head fully inside frame with ≥ 6 % headroom, facing toward the poster. Top-right: 2–4 word text. Pip small at bottom-right corner, pointing at the text. |
| **B. Big number + face** | Hero cut-out on one side (head and shoulders, whole head). Big number (e.g. "₹131 Cr") on a solid sign on the other side, plus 1–2 word label ("DAY 1"). Poster mini-card in the corner if movie. |
| **C. Versus** | Two posters (or two faces) whole, side by side, "VS" badge in the middle, 2-word text on a strip below. |

### 11.2 Tools (free, CPU)

- Face box: OpenCV YuNet/Haar. Background removal: `rembg` with the small `u2netp` or `isnet-general-use` model on CPU (free, open source). If cut-out quality is poor, use the photo in a rounded frame instead of a cut-out.
- Built with the same HTML renderer, screenshot at 1280×720, JPEG < 2 MB.

### 11.3 Thumbnail checks (script)

- [ ] Poster rect = poster's natural aspect, fully inside canvas (no crop).
- [ ] Face box (detected on the final thumbnail) fully inside canvas, head top ≥ 20 px from the edge.
- [ ] Text ≤ 4 words, ≥ 90 px cap height, on a solid or high-contrast area (WCAG contrast ≥ 4.5 against what's behind it).
- [ ] Text box does not overlap the face box or the poster's title area.
- [ ] Readable when scaled to 168×94 (contact sheet goes into the final 🤖 check).
- [ ] Every image in the thumbnail also appears in the video.
- [ ] No two of the three thumbnails use the same layout concept.

---

## 12. QA gates (blocking)

`video check layout` (before render) and `video package` (after render) write one table into `index.md` → `## QA`. States: PASS / WARNING / FAIL / REVIEW (never auto-upgrade).

| Gate | Checks | Blocking? |
|---|---|---|
| Script | Known ≤ 20 %; first NEW by 0:08 / 0:03; sign word limits; answers ≥ 3 genre questions; Short < 60 s after voice | yes |
| Layout | §5.4 list for every scene in all 4 outputs | yes |
| Typography | §6.3 word spacing, min sizes, no negative tracking, fonts loaded | yes |
| Shot list | §7.1 pacing, §7.2 hero time, §7.3 poster presence, no blank frames | yes |
| Images | Licence/source recorded for every image; vision check ✅ | yes |
| Pip | On screen in every scene; never overlaps text/image zones | yes |
| Audio | Existing checks from master spec §7.5 (loudness, gaps, clipping) | yes |
| Technical | Duration, resolution, fps, streams, no black frames | yes |
| Final look | 🤖 one vision call on 12 frames + 3 thumbnails per output: "any text on a picture, any cramped text, any off-centre content, any irrelevant picture?" | REVIEW if anything flagged |

---

## 13. Output folder: only what you use

### 13.1 The run folder

```
~/Videos/<topic>-<YYYY-MM-DD>/
├── index.md            ← the ONE readable file: input, viewer, questions, facts+sources, scripts,
│                          theme, images table with credits, QA results, run log
├── video/
│   ├── en-long.mp4
│   ├── en-short.mp4
│   ├── hi-long.mp4
│   └── hi-short.mp4
├── images/             ← only the images actually used (named <id>.jpg, e.g. poster-doomsday.jpg)
├── youtube/
│   ├── en-long.md      ← title (+2 alternates), description with chapters, tags, hashtags,
│   ├── en-short.md        pinned comment, credits, made-for-kids: no, category
│   ├── hi-long.md
│   └── hi-short.md
└── thumbnails/
    ├── en-a.jpg  en-b.jpg  en-c.jpg
    └── hi-a.jpg  hi-b.jpg  hi-c.jpg
```

Nothing else in that folder. No `.json`, no `.txt`, no `.js`, no `.css`, no frame PNGs, no duplicate thumbnails.

### 13.2 Where the working files go

All intermediates (voice WAVs, alignment, scene HTML/JS/CSS, timeline, frame captures, previews) go to `~/.cache/dailybrief/<topic>-<date>/`. They make resume and partial re-render work (master spec §14 still applies there). A `video clean --older-than 14d` command lists what it would delete and asks before deleting.

The renderer reads `index.md` (the script, theme and images tables use the strict formats in §2.6 and §13.3), so humans edit one file and re-run.

### 13.3 `## Images` table format in `index.md`

```md
| id | file | role | person | source | licence / rights | credit | used in |
|---|---|---|---|---|---|---|---|
| poster-doomsday | images/poster-doomsday.jpg | poster | — | https://… | © Marvel Studios, news commentary | Poster © Marvel Studios | hook, S2, end, thumb-a |
| rdj-1 | images/rdj-1.jpg | hero | Robert Downey Jr. (pageviews 30d: 1.2M) | https://commons… | CC BY-SA 2.0 | Gage Skidmore | S1, S3, thumb-a |
```

---

## 14. Daily input (what you give each day)

Create `today.md` (or paste into the command):

```md
# Input
topic: Avengers: Doomsday vs King box office
genre: movie            # movie | box-office | business | tech | celebrity | sports | public
languages: en, hi
formats: long, short
angle hint: (optional) what fans are arguing about
must include: (optional) facts or people
avoid: (optional)
mode: assisted          # auto | assisted | manual
```

Everything else (theme, colours, fonts, world, Pip outfit) is generated and recorded so it is never repeated.

---

## 15. Implementation order for Claude Code

Do these in order. Each step ends with its test passing before the next starts. Do not render a full video until step 8.

1. **Audit (read-only, short).** Find in the repo: the trailer theme (`themes/trailer/theme.js` or equivalent), `kit.js` (`mascotDirector`), `base.css`, the vertical engine (`themes/vertical`), the image fetcher, the thumbnail builder, and where each run-folder file is written. List the files in `docs/NEWS_PLAN_MAP.md` with one line each. Do not change code yet.
2. **Folder change (§13).** Move every intermediate write to `~/.cache/dailybrief/<run>/`. Make `index.md`, `video/`, `images/`, `youtube/`, `thumbnails/` the only run-folder outputs. Replace `upload.json`, `youtube.json`, `title.txt`, `titles.txt`, `tags.txt`, `description.txt`, `qa.json` with `youtube/*.md` and `## QA` in `index.md`. Test: re-package the Doomsday run from cache and confirm the folder contains only the allowed items.
3. **Typography (§6).** Remove negative tracking and the global word-spacing rule, remove text-stroke, add whole-line reveal, add the word-spacing check. Test: render 5 still frames of sign text in all font pairs; check passes.
4. **Zones + recipes + layout check (§5).** Build the recipe table as data, the zone containers, auto-fit text, and `video check layout`. Test: feed it the current trailer theme — it must **fail** on the Doomsday frames (text over pictures). Then it must pass on the new recipes.
5. **Pip's Street template (§4) + Pip director (§9).** Build the movie world first (cinema street), then the other worlds. Build Pip's poses and walk. Test: a 30 s preview with 2 stations, Pip walking between them, layout check passing.
6. **Theme generator + history (§4.5).** Test: 40 seeded runs produce no repeated combination within 30.
7. **Images (§7, §8).** Pageviews hero ranking, entity-specific queries, poster policy, face-aware crops, scoring, contact-sheet review, shot-list check. Test: re-run images for "Avengers: Doomsday" — the poster and RDJ dominate, no Riga/Big Ben/trumpet, A→B→A check passes.
8. **Shorts: Pip's Tower (§10).** Test: preview 15 s; every zone centred on 540 ± 10 px; one image at a time.
9. **Story stage (§2).** Fan-question collection, genre checklists, known-vs-new budget, new structure with no 42 s intro, chapters counting up. Test: the script check fails on the old Doomsday script (too much KNOWN, late first NEW) and passes on a rewritten one.
10. **Thumbnails (§11).** Three concepts, cut-outs, checks. Test: posters never cropped; face never cut.
11. **QA + package (§12).** Test: deliberately put text over a picture → render is blocked.
12. **One full end-to-end run** on a fresh movie topic in ASSISTED mode. Show the user the 10-frame preview and thumbnails before the full render.

### 15.1 Things Claude Code must not do

- Do not keep any part of the trailer look (bars, countdown, flashes, chapter cards) "for brand consistency".
- Do not place text on top of a photo for any reason, including "with a dark gradient".
- Do not bypass or soften a QA check to get a render out. Report the failure instead.
- Do not choose images by generic nouns. If no relevant image exists, use a station with `pip-talk` and a drawn prop, not a random photo.
- Do not use more than the 5 AI calls in §3 for a normal run.
- Do not rename Pip or change Pip's look.
- Do not write new files into the run folder outside §13.1.

---

## 16. Definition of done

A run is done only when all of these are true, checked by script where possible:

- [ ] Run folder contains exactly `index.md`, `video/`, `images/`, `youtube/`, `thumbnails/`.
- [ ] Poster (movie topics) appears in the hook, a station and the end of the long video, and the first 2 s and last 3 s of the Short; it is never cropped.
- [ ] Hero on screen ≥ 35 % (long) / 40 % (Short).
- [ ] No image change faster than 6 s (long) / 3 s (Short); no A→B→A within 30 s / 15 s.
- [ ] Zero text-on-picture, zero overlaps, zero off-centre zones in Shorts, all checked by `video check layout`.
- [ ] Pip is large, on screen in every scene, walks between stations, reacts to lines.
- [ ] No letterbox, countdown, flashes or chapter cards anywhere.
- [ ] First NEW fact by 0:08 (long) / 0:03 (Short); KNOWN ≤ 20 %; at least 3 genre questions answered.
- [ ] Long video 3:00–4:30 (≤ 5:00); Short 40–59 s.
- [ ] Thumbnails pass §11.3; every thumbnail image appears in the video.
- [ ] Theme combination not used in the last 30 videos.
- [ ] `## QA` has no FAIL; any REVIEW item is listed at the top of `index.md` for the user.
