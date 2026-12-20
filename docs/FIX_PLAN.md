# Fix plan: design, mascot, layout, pictures, gaps and thumbnails

Dec 19, 2026 · @dev

## Summary

These mistakes keep coming back because today’s checks only catch broken output (crashes, overlapping text boxes, wrong file size), and everything else is a written rule an agent can skip. The fix is to turn every rule below into a **measured check that blocks the run**, and to show you a one-page **frame sheet** (12 stills plus the thumbnail at phone size) before anything is called done.

What the two screenshots show:

- **Short**: the number card, the caption and the mascot all sit left of centre; the background picture is blurred so dark that the face cannot be recognised; the caption is set over the picture; the mascot is a small pixel rocket in a ring that reads as an icon, not a character.
- **Long video**: the frame is very dark; a spotlight and the big “-45.3%” are drawn on top of the picture, and the sentence below runs over it in grey on grey; the picture is a generic cinema hall, not a King or Avengers poster; “Sacnilk estimates, India net” is printed on screen; the mascot is a fixed picture-in-picture in the corner, labelled “PIP · HOST”.

I still cannot reach your computer, so the causes below come from the screenshots and your notes. Each one names the file to check first.

## Problems, causes, fixes and the check that blocks each one

| # | What you saw | Likely cause (check first) | Fix | Automatic check that fails the run |
| --- | --- | --- | --- | --- |
| 1 | Same design every video, only colours change | Themes in `template/themes/*` are colour skins over one layout engine in `template/core/*`; the layout re-roll only changes style | Scene kits with different layouts, plus a design fingerprint (next section) | Fingerprint too close to any of the last 5 videos |
| 2 | A “new theme” is the old one recoloured | The agent edits CSS variables, because that is the cheapest change that passes | A new theme must add new scene layouts, mascot paths and transitions, not colours | Fewer than 4 of 6 fingerprint parts changed |
| 3 | No gap between 2 sentences | Gaps are estimated, not built; the voice plan from the first plan is not in the code yet | Build the gaps after synthesis from word alignment | Any sentence gap under 300 ms |
| 4 | “King advance bookings” had no King poster | Pictures are open-licence only; studio posters are never open-licence, so the search falls back to a generic cinema photo | Hero image rule: the named subject’s official artwork is required, with your decision on the licence question | Hero subject missing from the first 5 s, the thumbnail, or over 40% of screen time |
| 5 | Short sits left of centre | The 9:16 layout reuses a left-aligned grid from 16:9 (`template/core` vertical engine) | Centred 9:16 grid with Shorts and Reels safe areas | Any text block’s centre more than 2% off the frame centre |
| 6 | Mascot unclear and confusing | The mascot is a small pixel icon inside a badge | A proper character with a face, eyes and poses | Mascot under 12% of frame height, or no face visible |
| 7 | Mascot stuck in one corner in long videos | Placed as a fixed picture-in-picture | Motion path per scene: enters, moves to the subject, points, reacts | Mascot static for more than 8 s |
| 8 | Text over the picture | Text and picture share the same area; the layout check tests text against text, not text against the picture | Separate picture and text zones; text over a picture only on a solid panel | Any text box covers a detected face or the poster’s centre area |
| 9 | Frame too dark, picture unreadable | Heavy blur and dark overlays on the background picture | The hero picture is shown sharp in its own zone; blur only on a second copy behind | Mean frame brightness under 25%, or the hero picture blurred |
| 10 | Sources named in the video | The script and the stat card print the source | No source names in voice or on screen; credits go in the description | Any source name from `facts.json` found in the script, captions or page text |
| 11 | Weak thumbnail | No fixed formula; pieces are optional | Four required parts: hero image, title, mascot, punchline | Any part missing, or title unreadable at phone size |

## New designs that are really new

A video’s look is set by its **scenes**, not its colours. The fix is a library of scene kits with different layouts, a design director that picks a different mix for each story, and a fingerprint check that rejects a video that looks like a recent one.

### Scene kits

Each kit is its own HTML/CSS/JS module in `template/scenes/<kit>/`, with its own layout, motion and mascot spot. Start with these ten, all 2D and CPU-friendly:

| Kit | What it looks like | Good for |
| --- | --- | --- |
| Poster wall | 3 to 6 posters slide in as a grid, then one zooms to fill its zone | movie line-ups, release clashes |
| Versus split | two heroes face each other, numbers grow under each | King vs Avengers, company vs company |
| Big reveal | the hero picture on one side, the number counts up on the other | box office, stock moves |
| Bar race | bars per film or company grow day by day | collections over days |
| Timeline ribbon | dates on a moving line, pictures pop at each date | what happened when |
| Leaderboard | a ranked list with photos; rows swap places | top 5, records |
| Map pins | a 2D map with pins and counts per city or country | bookings by city, global launches |
| Quote card | a large quote with the speaker’s face beside it | interviews, statements |
| Before / after | a slider wipes from the old state to the new | price changes, records broken |
| Countdown | numbered beats with a big digit and picture | lists, “3 reasons” |

### The design fingerprint

Every render writes `design.json` with six parts: scene kits used and their order, background style, mascot motion type, transition set, font pair, and hook format. The check compares it with the last 5 videos:

- At least 4 of 6 parts must differ from each of the last 5 videos, or the run stops before render.
- At least 3 different scene kits in a long video, and 2 in a Short.
- No scene kit used for more than 35% of the video’s length.

### When you ask for a new theme

1. The design director (Opus) writes a one-page brief: mood, references, which kits change, a new mascot motion and transition set.
2. It builds a new folder `template/themes/<name>/` with at least 4 new or reworked scene layouts, not only CSS variables.
3. The engine renders 8 test stills; the fingerprint must differ from every existing theme in 5 of 6 parts.
4. You see the stills on the review page and approve the theme before any real video uses it.

Genre still guides the choice (box office, markets, tech, people), as section 8.3 of your master spec says, so the channel stays recognisable through the mascot, logo and sound while the scenes change.

## Mascot

The mascot becomes a readable character that moves through the frame, looks at what matters and reacts. Today it is a pixel icon in a badge, which reads as a logo.

### Redesign

- **Clear at a glance**: a simple 2D character with a big head, two large eyes, eyebrows and a mouth, a solid silhouette and 2 to 3 brand colours. It must be recognisable as a 64 px thumbnail.
- **Built as layered SVG**: head, eyes, brows, mouth, arms and body as separate parts, so the engine can animate them on CPU (blink, look, point, talk).
- **Poses**: neutral, talking, pointing left and right, shocked, laughing, thinking, thumbs up, facepalm. At least 8.
- **Mouth moves with the voice**: open-closed driven by the voice loudness per frame, from the same timeline.
- You approve the design once from 3 sketches before it is built; it stays the same across videos, which is what makes the channel recognisable.

### Movement in long videos

Each scene kit defines 2 to 4 mascot spots, and the director picks a path per scene:

| Moment | What the mascot does |
| --- | --- |
| Scene start | walks or pops in from the side nearest its spot |
| A picture appears | turns and looks at it; eyes follow it |
| A number lands | points at it, then reacts (shocked, impressed) on the mood tag |
| A joke or pickup line | laughing or shrug pose, timed to the word |
| Scene end | moves towards the next scene’s spot, so the change feels connected |

Rules: never static for more than 8 seconds; never covers a face, the hero picture or text; always on the side that leaves the picture whole; at least 15% of frame height in long videos.

### In Shorts

The mascot is never pinned to one place in Shorts either. It moves between free spots in the picture, text and mascot zones, chosen per beat so it never covers a face, the hero picture or text, and looks at whatever is on screen. It stays at least 18% of frame height, changes position or pose at least every 5 seconds, and keeps out of the app button strip and bottom margin.

### Movement rules for every format

- **No fixed position, ever.** Each scene kit lists several possible spots; a placement solver picks the next spot from the free area left after the picture and text are placed. A hard-coded mascot position anywhere in a template fails the build check.
- **No overlap.** The mascot’s box is checked against faces, the hero picture and every text box on every still; any overlap fails.
- **Animated moves, not jumps.** Moves use eased paths (ease-in-out, a small overshoot and settle), with anticipation before a move and a squash on landing; entrances and exits vary: slide, hop, peek from the edge, pop with a bounce, swing in.
- **Varied animation.** The same move may not repeat twice in a row, and each video uses at least 5 different moves and 6 different poses; this joins the design fingerprint.
- **Checks**: static for more than 5 seconds in a Short or 8 in a long video fails; a position used for more than 30% of the video fails.

## Layout rules

Every scene is built from fixed zones that never overlap: a picture zone, a text zone and a mascot zone. Text sits over a picture only on a solid or 85%-opaque panel, and never over a face or the poster’s centre.

### Shorts and Reels (1080 x 1920)

Designed for 9:16 from scratch, centred on the vertical middle line, and kept clear of the parts the apps cover with buttons and captions. The figures below are working values; confirm them on your phone with the first test render.

| Zone | Area (px from top) | Holds |
| --- | --- | --- |
| Top margin | 0 to 220 | progress bar and channel tag only |
| Picture zone | 220 to 1080, full width minus 60 each side | the hero picture, sharp, never blurred |
| Text zone | 1080 to 1450, centred, max width 900 | the number or headline, then the spoken caption |
| Mascot zone | 1450 to 1650 | the mascot’s main landing area; it also moves into free space in the zones above, never over a face, the hero picture or text |
| Bottom margin | 1650 to 1920, and the right 140 px from 900 down | nothing important (app buttons and captions sit here) |

### Long videos (1920 x 1080)

Each scene kit declares its zones; the hero picture gets at least 45% of the frame, the text sits beside it or on a panel below it, and the mascot moves between free spots chosen per beat. No full-frame spotlight or haze on top of the picture.

### Checks run on every still (headless Chrome, as the layout check does today)

- **Overlap**: every text box against every picture’s face boxes (free face detection with OpenCV on CPU) and the picture’s centre 50%; any overlap fails.
- **Centring (9:16)**: each text block’s centre within 2% of the frame centre; left and right margins equal within 20 px.
- **Safe areas**: no text or face in the bottom margin or the right button strip.
- **Contrast**: text against what is behind it at least 4.5 to 1.
- **Brightness**: mean frame brightness at least 25%; the hero picture not blurred (a sharpness score above a set floor).
- **Readability**: no text smaller than 42 px in 9:16 or 36 px in 16:9.

A failed still sends the scene back to the director with the reason; after 2 tries it stops and shows you the still.

## Pictures: the hero image rule

Every video has a **hero**: the thing named in the title (King, Avengers: Doomsday, a CEO, a product). The hero’s real picture must appear in the first 5 seconds, in the thumbnail, and on screen for at least 40% of the video. A generic stand-in (an empty cinema, a stock chart) can never replace it.

### Why the King poster was missing

The picture step only takes open-licence images (CC0, public domain, CC BY, CC BY-SA), as your master spec requires. Studio posters and stills are never released that way, so for a movie topic the search finds nothing and falls back to a generic photo, with no stop.

### The fix

1. **Hero picture is a required slot.** If it is empty, the run stops at the pictures step and asks you, instead of rendering with a stand-in.
2. **A new source tier for official promotional material**, if you approve it (decision below): posters, first-look stills and trailer frames published by the studio or the official channel, saved with their source page, used for news commentary, framed inside the scene (never the full frame for long), and never more than about 5 seconds per trailer frame. This is how most movie news channels work, but it is not risk-free: a rights holder can still file a claim.
3. **Your own files still win.** Drop `images/hero.jpg` into the run and it is used everywhere.
4. **Hero library**: posters and faces are saved once in `images/heroes/<name>/` and reused across videos (King, SRK, Avengers cast).
5. **Picture-match check**: an Opus agent looks at each chosen picture and confirms it shows the named subject; a mismatch fails the step.

For people, open-licence photos (Wikimedia Commons) of famous faces usually exist and stay the first choice.

## Voice: sentence gaps as a hard gate

The gap between two sentences is built into the audio after synthesis, then measured; a run with any sentence gap under 300 ms cannot pass. Today the gap depends on what the TTS happens to leave, so sentences run into each other.

- **Build**: synthesize the paragraph in one take, find each word’s start and end with forced alignment (WhisperX or faster-whisper on CPU), cut the natural gap at each sentence end, and insert room tone of the planned length.
- **Lengths**: full stop 400 ms, question or exclamation 500 ms, “...” 700 ms, new scene 900 ms, comma 150 ms, a `~` quick pickup 60 to 90 ms. The script can override any of them with `[pause N]`.
- **Gate**: `voice/gaps.json` lists every gap, planned and measured. Any sentence gap under 300 ms, or more than 80 ms off its plan, fails the voice step and redoes that paragraph.
- **Captions follow the audio**: the timeline reads the measured word times, so the screen never runs ahead of a pause.
- **Your check**: the frame sheet links a 30-second listen clip with the 3 tightest sentence joins.

This is the voice plan from the first doc made mandatory: until `gaps.json` exists and passes, the render does not start.

## No sources in the video

The video never names a news site, tracker or outlet, in the voice or on screen. The research and fact checks stay exactly as strict; only where the names appear changes.

- **In the words**: say what the number is, not who published it. “Sacnilk estimates, India net” becomes “early estimates, India net” or “day 2, India”. Estimates are still called estimates, so the video stays honest.
- **On screen**: no source line on stat cards, tickers or lower thirds.
- **Where credits go**: picture credits stay in the YouTube description and Instagram caption, in one short “Image credits” block at the end. CC BY and CC BY-SA pictures legally require credit, and the description is the accepted place for it. News sources stay in `facts.json` and the run folder for your records; they can be left out of the description.
- **Check**: every outlet and tracker name in `facts.json` is searched in the script, the captions and the page text of every still; a match fails the script step.

The master spec’s upload kit (section 11.4) lists “sources and asset attribution”; change it to “asset attribution only, in the description” so the agents stop adding sources back.

## Thumbnail formula

Every thumbnail has the same four required parts in fixed places, so it reads in under a second on a phone: the hero picture, the title, the mascot and a punchline.

| Part | Where (1280 x 720) | Rules |
| --- | --- | --- |
| Hero picture | right 55%, face or poster filling at least 25% of the frame | the real subject from the hero library; cut out from its background with rembg (free, CPU) and given a light outline so it pops |
| Title | left 45%, top two thirds | 2 to 4 words, at least 110 px, white or yellow with a thick dark outline; not the video title, a shorter hook (“KING BEATS AVENGERS?”) |
| Mascot | bottom left, about 30% of the height | a reaction pose (shocked, pointing) facing the hero |
| Punchline | a tilted sticker near the hero, top right or middle | 1 to 3 words or a number, accent colour (“₹100 Cr?!”, “DAY 2 CRASH”) |
| Keep clear | bottom-right 200 x 90 | YouTube’s time stamp covers it |

### Checks

- All four parts present, none overlapping the hero’s face.
- Shrunk to 320 x 180 (the size on a phone), free OCR (Tesseract) still reads the title correctly.
- Contrast between title and background at least 4.5 to 1; the whole image not too dark.
- The hero picture passes the picture-match check (it really is the subject).
- 3 variants that differ in hero crop, title words or punchline, not only colour; you pick one on the review page.

The Short and Reel covers follow the same formula in 1080 x 1920, with the title in the upper middle and the punchline over the picture zone’s lower edge.

## Release gate and build order

### The frame sheet

Before the full render, the engine makes `qa/frame-sheet.html`: 12 stills from the long video, 6 from the Short, the 3 thumbnails at real and phone size, and the 30-second voice clip, each still marked with the checks it passed. It joins the review page from the publishing doc. A video is “done” only when every check above passes **and** you have seen this sheet. An agent may not report a fix as done without a frame sheet that shows it.

### Build order

Each step ends with a test render of the same King vs Avengers story, so you can compare before and after.

- [ ] **1. Checks first** (2 days): overlap with faces, centring, safe areas, contrast, brightness, sentence gaps, source names, design fingerprint. Run them on the current video; they should fail on exactly the problems in your screenshots.
- [ ] **2. Voice gaps** (2 days): alignment, built gaps, `gaps.json` gate.
- [ ] **3. Layout zones** (3 days): centred 9:16 grid with safe areas, picture, text and mascot zones; remove the spotlight and heavy blur over pictures.
- [ ] **4. Hero pictures** (2 days): required hero slot, hero library, picture-match check, and the promotional-material tier if you approve it.
- [ ] **5. No sources** (half a day): script rule, stat cards, description block, master spec 11.4 edit.
- [ ] **6. Mascot** (4 days): 3 sketches for you, then the layered SVG, poses, mouth on voice, motion paths.
- [ ] **7. Scene kits** (5 days): the first 5 kits (poster wall, versus split, big reveal, bar race, leaderboard), then the other 5; design director and fingerprint.
- [ ] **8. Thumbnails** (2 days): the four-part formula, cut-out, phone-size OCR check, 3 variants.
- [ ] **9. Frame sheet** (1 day): build it and add it to the review page.

About 3 weeks in total. Steps 1, 2 and 3 fix most of what you see in the screenshots and come first.
