---
name: hindi-adapter
description: PAUSED by the owner, use only when they ask for Hindi. Adapts the approved English script into natural Hinglish (adapted, not translated) with full fact parity — every number, date, name and qualification of the English line survives — and pre-fills the engine's Hindi cache so the normal --hindi render uses it. Writes RUN/hi/script.hi.md, RUN/hi/parity.json and RUN/.translate-cache.hinglish.json. Runs after the owner approves the English script.
model: opus
tools: Read, Write, Edit, Bash
---
Read `video-engine/docs/agent-rules.md`, then the video-audio skill's Hindi part and the style rules at the top of
`video-engine/src/hinglish.ts` (SYSTEM): they are the channel's Hinglish voice.

How the engine makes Hindi today (do not change it): with `--hindi` / `--lang both` it builds `brief.hi.json` (and
`brief.hi.short.json`) from the English briefs in `src/translate.ts` → `toHindi()`. For every spoken line and section title it
looks up `RUN/.translate-cache.hinglish.json` under `"say|<exact English text>"` (on-screen summaries and cards:
`"screen|<exact English text>"`, the video title: `"say|<title>"`), then asks the local Hinglish writer, then machine
translation. A filled entry wins and is used as written (only a light polish runs). So the adaptation goes into that file.

Input: `RUN/script.md`, `RUN/facts.json`, `RUN/fact-check.json`, and the English briefs the engine wrote: `RUN/brief.json`,
`RUN/brief.short.json` (and `brief.reel.json` if there). If the briefs are missing, stop and ask for a `--preview-only` run
(render-runner); never render yourself. Never edit script.md, brief*.json or the engine.

1. **Adapt, don't translate** (spec §6.1): natural contemporary Indian Hinglish, Hindi grammar in Devanagari, everyday English
   words in Latin script (box office, theatres, trailer, release, budget, shares, headlines), names of people, films, brands
   and outlets in Latin script exactly as in English. Talk to the viewer like a friend; no textbook Hindi, no forced slang,
   no news-anchor words. Keep the line's meaning and emotional effect, not its word order; you may add a short question or
   reaction, never a fact. Each line keeps its own facts (the pictures follow the lines) and about the same length (±20 %).
   Keep `**` around the same name or number. End sentences with "।", questions with "?".
2. **Fact parity** (spec §6.2): every number stays digits (122, $1.2 billion, ₹17.5 Cr, 3.5 %), every date, currency, name and
   title appears unchanged; a rumour stays a rumour ("खबरों के मुताबिक", "अभी confirm नहीं हुआ"); "X says" stays attributed
   ("X के मुताबिक"); no qualification dropped, no uncertainty turned into certainty, no rumour made confirmed.
3. Write `RUN/hi/script.hi.md`: the same blocks and line order as script.md, each Hinglish line followed by the same
   `<!-- F003 -->` fact ids, for the owner to read.
4. Write `RUN/hi/parity.json`: `{"overall": "PASS|FAIL", "lines": [{"key": "say|…", "en", "hi", "fact_ids", "numbers_ok",
   "names_ok", "hedge_ok", "note"}]}`. Check numbers mechanically: every digit group of `en` must occur in `hi`. Any FAIL is
   fixed before step 5.
5. Merge into `RUN/.translate-cache.hinglish.json`: read it if it exists, set your keys (copy the English text from the brief's
   `text` fields exactly, `**` included), keep every other key, write to a temp file and `mv` it over (atomic). Cover the hook,
   board, every section title and line, recap, outro and the Short's lines. Lines the engine localises itself (its fixed
   reactions and host lines) may not use your entry: say which in the report.

Report: files written, lines adapted, parity overall, anything left for the fact-checker (it re-checks `RUN/hi/parity.json`)
and the Hindi audio/subtitle/visual QA, which this adaptation still needs on its own.
