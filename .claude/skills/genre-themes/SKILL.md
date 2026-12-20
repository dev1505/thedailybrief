---
name: genre-themes
description: Make a new genre theme for the Daily Brief video engine (a fresh look for a genre such as anime, sports, cricket, music, gaming, true crime, tech launches) by extending an existing template with its own colours, label words, picture frames and a new mascot accessory, without writing new layout code. Use when asked for a new genre, a new theme or look, a mascot outfit or accessory, or when marquee / binge / faceoff need changing.
---

# Genre themes (a new look in about an hour, no layout code)

A genre theme is a **skin over a finished template**. It reuses the base template's layout, choreography, 9:16 layout and QA-passed rules. It changes only:

- the colours and backgrounds (CSS);
- the **set** (CSS): what the stage is dressed as. A skin that only recolours premiere looks like premiere (Dec 2026 lesson: marquee / binge / faceoff renders of one brief were "same to same"). Re-dress the set pieces: binge is a streaming app (TV bezel, app bar, "continue watching" tiles), faceoff a boxing ring (ropes, corner panels, hazard-tape banner), marquee an art-deco cinema (chrome, film strip, letterboard);
- the cold open (`.pr-hook`, `.pr-hk-rays`, `.pr-hk-cur`, `.pr-hk-num`);
- a style preset (`theme.json` `"style"`): pins parts of the per-video look so the skin always reads the same way;
- the words on screen ("Reel" → "Episode", "Plot twist" → "Knockout");
- the picture frame style;
- what the mascot wears (an accessory over the owl: beret, headphones, gloves…).

The mascot stays the same owl. A genre only adds "a fresh change that feels different", never a new character.

## What exists

| theme | genre (script `genre:`) | extends | look | mascot wears |
|---|---|---|---|---|
| `marquee` | `movie` | premiere | midnight blue + amber, cinema marquee | beret (gold band) |
| `binge` | `series` | premiere | violet + teal streaming app, progress bars on pictures | headphones (white/magenta) |
| `faceoff` | `comparison` | premiere | blue corner vs red corner, yellow VS | headband + boxing gloves |
| `firstday` | `bollywood` (aliases `desi`, `hindi film`, `box office clash`) | premiere | desi single screen on release day: hot pink / saffron / turquoise / gold, chalk HOUSEFULL board, marigold toran, ticket stubs, confetti flash; labels Housefull / Climax / Interval; Short on the shared vertical engine (`"vertical": "shared"`, skin `firstday`) | aviators pushed up on the head + filmy muffler (`filmy`) |

They live in `video-engine/template/themes/<name>/` and contain only `theme.json` and `theme.css` (no theme.js).

## How inheritance works (`src/project.ts → themeFiles`)

- `theme.json` with `"extends": "<base>"`:
  - the page uses the base's `theme.js`;
  - the CSS is base CSS + your CSS;
  - `meta` is merged (`extends` can chain).
- `<body>` gets the classes `t-<base> t-<name> g-<genre>`, so CSS can target either.
- `theme.json` is passed to the page as `__DATA.genre`, so kit.js reads it as `K.GENRE`:
  - `labels`: every on-screen word that goes through `tr("…")` / `K.tr` is swapped (English only; Hindi keeps its own map);
  - `mascot.acc`: the accessory name from `ACCESSORIES` in `template/core/kit.js`;
  - `mascot.accColors`: colour pairs per pixel letter for the accessory, e.g. `{"G": ["#eef0f8", "#ffffff"]}`;
  - `mascot.colors`: optional tint for the owl's own pixel letters (keep it subtle; it must still read as our owl);
  - `frame`: a class `ps-<frame>` added to full-screen pictures (style it in your CSS), or `null`;
  - `style`: optional preset merged over the brief's per-video style (fields of `Style` in `src/style.ts`: `frame`, `emphasis`, `motion`, `reveal`, `titleCase`, `titleWeight`, `titleAlign`, `grid`, `layout`…). E.g. faceoff pins sharp frames, boxed emphasis, upper-case 900 titles.
- `--template <name>` on a brief made for another template rolls a fresh style for that template (seeded by topic + format + template) instead of reusing the one saved in brief.json.
- 9:16: the base's own vertical layout is kept when the base is in `OWN_VERTICAL` (`src/pipeline.ts`). Otherwise the Short runs on the shared vertical engine. `"vertical": "shared"` in theme.json forces the shared engine; give it a skin (`SKIN_OF` in `themes/vertical/theme.js` + `.skin-<name>` in its theme.css). On the shared engine the page still gets the skin theme's `mascot` and `labels` (`src/project.ts`), so the accessory and words carry over.

## Make a new one (step by step)

1. **Pick the base.** Use `premiere` for anything film/TV/celebrity. Use `broadcast` or `trader` for numbers-heavy topics (sports scores, markets). Use `cover` for a person. Use `streamer` for app-like content. `ls video-engine/template/themes/` lists them all.
2. **Create `template/themes/<name>/theme.json`.** Copy `faceoff/theme.json` and change:
   - `genre` (one word, used in `g-<genre>`);
   - `about` (one line: who it's for and the look);
   - `labels` (find the words with `grep -o 'tr("[^"]*")' template/themes/<base>/theme.js | sort -u`; map only the ones that should change);
   - `mascot`;
   - `frame`.
3. **Create `theme.css`.** Start with a comment saying what it looks like.
   - Put the palette in `:root:root:root { … }`. The triple selector is required: the per-video `html.bg-N` classes set the same variables and would win otherwise.
   - Override the base's variables (premiere: `--v0…--v7`, `--b1`, `--b2`, `--bg`, `--ink`, `--muted`, `--line`, `--card`, `--gold*`, `--crimson*`, `--velvet`, `--mark`, `--accent-ink`).
   - Then re-dress the set (not just recolour it): premiere's `.pr-bg`, `.pr-proscenium`, `.pr-screen`, `.pr-curtain.left/.right`, `.pr-valance` (+ `::after`), `.pr-fringe`, `.pr-marquee` / `.pr-mq-text` / `.pr-bulbs`, `.pr-seats` (hide its `svg` and draw your own row), `.pr-lamp`, `.pr-frame`, `.pr-leak.l0/l1/l2`, `.pr-beam`, `.pv-drape.l/.r` (9:16 curtains), and the cold open `.pr-hook`, `.pr-hk-*`. See `binge/theme.css` for a full example.
   - For pictures: `.ps-layer`, `.ps-img`, `.ps-<frame>`, `.vs-half.vs-a/.vs-b`, `.vs-badge`, `.vs-name`.
   - Keep contrast: text on cards needs about 4.5:1.
4. **A new mascot accessory (optional).** Add an entry to `ACCESSORIES` in `template/core/kit.js`:
   - The grid is 16 columns wide, drawn over the owl; row 0 sits at the owl's top plus `dy`. Use `dy` negative to sit above the head.
   - `.` is empty; letters are colours from `ACC_COLORS` (`R` red, `D` dark red, `G` grey) or new letters you add to `ACC_COLORS`. Each colour is a pair so the pixels checker slightly, like the owl.
   - The accessory only shows while the mascot is an owl. It fades in 0.45 s after a morph back to the owl.
   - Keep it small (a hat, ears, props at the wing tips). Never cover the eyes or the beak.
   - Ideas: cap + whistle (sports), crown (royalty/finance), visor + controller (gaming), detective hat + magnifier (true crime), headset mic (podcast), cricket helmet + bat (cricket).
5. **Register the name** (all four, or the brief validator rejects it):
   - `GENRE_TEMPLATES` in `src/brief.ts`;
   - the `TEMPLATES` tuple in `python/schema.py`;
   - the category list in `src/category.ts` (e.g. `movie: [..., "<name>"]`), only if the automatic picker should use it;
   - `GENRE_TEMPLATE` in `src/script.ts` (`<genre word>: "<name>"`), so `genre: <word>` in a master script picks it.
6. **Build:** `cd video-engine && npx tsc -p .`
7. **Preview** (no frame render; fast and light):
   - copy a finished run, e.g. `cp -r ~/Videos/<any-run> ~/Videos/_themetest`;
   - set `"template": "<name>"` in its `brief.json` `theme`;
   - `node bin/video-maker --brief ~/Videos/_themetest/brief.json --preview-only --variant 1`;
   - check the frames: `node bin/video-maker stills ~/Videos/_themetest/en 1 6 15 40 90` writes `en/stills/at-<t>.png`. Look at every one:
     - palette applied?
     - labels swapped?
     - accessory visible and not covering the face?
     - pictures framed and nothing clipped?
   - Do the same for the Short (`brief.short.json`, edition `en-short`).
   - `qa.json` in the edition must be `[]`.
   - Try `--variant 2` too: per-video variation must not break the palette.
8. **Write it down:**
   - add a row to the table above and to the `video-templates` skill;
   - add the genre word to `docs/master-script.md` (front matter `genre:` comment).
9. **Clean up, commit and push:**
   - `rm -rf ~/Videos/_themetest`;
   - then commit and push (see the producer skill, "Every session").

## Rules

- Never copy a real show's, studio's or app's logo, typeface or trade dress (no Netflix red "N", no Marvel bar). Evoke the genre, don't imitate a brand.
- No new layout code in a genre theme. If the layout itself must change, that's a new template (see `video-templates`).
- Picture screens come from the base (`K.photoScreen` with 11 entry effects, `K.versusScreen` for `[vs: A | B]` lines). Style them, don't replace them.
- Keep the system light while testing: one preview at a time, `nice`, no full renders until the stills look right.
