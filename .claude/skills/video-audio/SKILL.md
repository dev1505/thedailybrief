---
name: video-audio
description: How narration, reaction sounds, music and mastering work in the Daily Brief video engine (English + Hindi), and how to change or replace the voice/TTS library. Use before touching voice, TTS providers, prosody, pauses, Hindi pronunciation, sound effects, ducking or loudness, or when someone asks why the audio sounds a certain way.
---

# Daily Brief audio

Goal: a storyteller, not a screen reader. Natural phrasing and pauses, reactions that land on the exact word,
captions in sync, free to run on a 4-core laptop with no GPU and ~3 GB free RAM.

## Pipeline (files under `video-engine/`)

```
brief lines ──► src/director.ts ──► python/tts.py ──► per-line WAV + word times ──► src/schedule.ts (timeline)
 (text, mood,    moods, prosody,      speaks each        (voice/cache.json)            natural pauses kept
  say)           groups, shaping      GROUP in one                                         │
                                      request, cuts                                        ▼
                                      it per line          template page ──► interface cues (clicks, whooshes…)
                                                                                           │
                                         src/sounddesign.ts ◄── word timestamps ───────────┤
                                         reaction sounds on words                          ▼
                                                           src/audio.ts: voice chain → ducking mix → loudness → AAC
```

### 0. The Hindi script is Hinglish — `src/hinglish.ts` (+ `src/translate.ts`)
The Hindi voice can only sound as natural as the words it gets. Formal machine Hindi ("मार्वल की आगामी चलचित्र को
लेकर दर्शकों में अत्यधिक उत्साह…") sounds like a translated article whatever the voice. The target is how a young
Indian YouTuber talks: Hindi grammar in Devanagari, everyday English words in **Latin script**, short spontaneous
sentences that talk *to* the viewer ("Marvel की नई movie, Avengers: Doomsday, आ गई है दोस्तों... क्या आपने देखी?
आप सबको लग रहा होगा कि इस बार कुछ बहुत बड़ा होने वाला है। पर सच बताऊँ? पूरी कहानी अभी तक किसी को पता ही नहीं है।").
Style rules (from the owner's review, Dec 2026): curiosity gap first, trailer rhythm (short, short, one longer
line, "..." for a beat), direct questions to the viewer, light Gen Z words (literally, hype, scene, भाई — max one
per scene). **No stage-direction fillers** ("अब सुनो", "ध्यान दो", "सोचो ज़रा", "देखिए") — real people don't talk
like that. Meta/label lines ("Next: rapid fire", "Released: …") become natural bridges.
- **Hinglish writer**: an LLM rewrites every narration line and on-screen text per scene (style rules + one
  worked example in `SYSTEM` / `EXAMPLE_*`). Any OpenAI-compatible endpoint:
  - local (default, free): `./setup-hinglish.sh` (Gemma 3 4B, 8–16 GB RAM) or `./setup-hinglish.sh large`
    (Gemma 3 12B, 16–32 GB). Installed in `~/.local/share/daily-brief/llm/`; the engine starts `llama-server` only
    for the rewrite and stops it before voice/render, so RAM is free again. ~4 min per long video (4B, 8 threads).
  - or `BRIEF_LLM_URL` (+ `BRIEF_LLM_MODEL`, `BRIEF_LLM_KEY`) for Ollama, LM Studio or a cloud API.
  - `BRIEF_HINGLISH=off` → old path (Google Translate + word list). `BRIEF_DEBUG=1` logs rejected lines.
- **Fact guard** (`checkLine`): every digit and proper name of the English line must survive, narration must
  contain Hindi; a line gets 3 tries (scene → failed lines with a hint → one by one), then falls back to
  translation. Never invents facts. `polish()` replaces leftover formal words (आगामी, चलचित्र, अत्यधिक…).
- Host lines and reactions (`hostLines`, `REACTIONS_HI` in `translate.ts`) are hand-written in the same style.
- Cache: `.translate-cache.hinglish.json` in the run folder (keyed by the English text).
- Tested on Avengers: Doomsday (Dec 2026): Gemma 3 4B good with small slips, Qwen3 4B invents words (not used),
  Gemma 3 12B best. Samples and the comparison: `lab/hindi-voice/` (gitignored).

### 1. Voice director — `src/director.ts`
- **Mood per line**: `hook` (cold open), `body`, `punch` (`cue: "punch"` or ≤4-word reaction lines), `twist`
  (`cue: "twist"`), `tease` (`cue: "next"`, "Up next…"), `cta` (outro). A line can force one with `mood`.
- **Prosody per mood** (`MOODS`): rate %, pitch Hz on top of the edition's base rate. Hook slower and lower,
  twist slowest, teasers/CTA brighter. Tune here.
- **Base voice + rate per language** (`VOICE_PROFILES`): en = **`ava`** (edge Multilingual; local **`jean`** is the fallback) 0% long /
  +3% short (local voices get a further base of `BRIEF_TTS_RATE`, default `-3%`: jean is ~195 wpm natural);
  hi = `hi-IN-MadhurNeural` +2% long / +8% short. Shorts land ~170–180 words/min, long ~150–160.
  CLI overrides: `--voice-en/--voice-hi`, `--rate-en/--rate-hi/--rate-en-short/--rate-hi-short`.
- **English voices** (`EN_VOICES` in `src/voice.ts`, owner's listening round, Dec 2026):
  `ava` (default since Dec 18 2026: "most natural out of all" after even pauses for every voice), `andrew` (edge,
  "proper", runner-up), `jean` (Pocket TTS, local: the fallback), `ryan` (edge en-GB), `christopher` (edge),
  `af_heart` (Kokoro, "more on the AI side"). edge is Microsoft's unofficial read-aloud service: if it fails,
  the whole edition is re-voiced with local jean (when installed), never two voices in one video.
  `--voice-en <name>` or `BRIEF_VOICE_EN`. A full edge name (`en-US-…Neural`) also works.
  Without the local install, jean/af_heart fall back to edge Andrew with a WARN line; if the local worker fails
  mid-run, the whole edition is re-voiced with Andrew (one voice per video, never mixed).
  `<edition>/voice/provider.json` records what was used; the description gets the voice credit
  ("Voice: Kyutai Pocket TTS (CC BY 4.0)" / "Voice: Kokoro-82M (Apache-2.0)").
- **Groups**: consecutive lines of one scene with the same mood (≤6 lines, ≤650 chars) are spoken in ONE request,
  so intonation flows across sentences. This is the main fix for "sounds like reading line by line".
- **Text shaping for the ear** (punctuation only, so captions still match): dashes → commas; Hindi `.` → `।`
  (not in "...", "Dr.", "Mr." or initials — Hinglish keeps English words in Latin script),
  a comma after opening connectors (तो, लेकिन, मतलब, यानी, अब…), and a breath in long Hindi sentences before
  जो/क्योंकि/लेकिन/कि. Use the line's `say` field for a different spoken form.

### 2. Speech engine — `python/tts.py`
- Providers `pocket` / `kokoro` (English default): `python/voice_worker.py`, run in the English voice venv
  (`./setup-english-voice.sh` → `~/.local/share/daily-brief/english-voice/{venv,models}`; `BRIEF_TTS_PYTHON`,
  `BRIEF_VOICE_DIR` override). One worker per run keeps the model loaded (nice 10, `BRIEF_TTS_THREADS`=4,
  ~1.2 GB RAM). Lines are spoken **phrase by phrase** (split after . ? ! …, never after Jr./Dr./vs or "No." before a number), numbers
  spelled for the ear (131 → one hundred thirty-one, 2026 → twenty twenty-six; captions keep digits), each
  phrase trimmed to its sound, timed word by word with faster-whisper base.en, and re-spoken (up to 3 tries,
  best kept) when the heard words differ by more than 15%.
- **Delivery for every voice — `perform()`** (after the provider, all engines except Hindi `veena`): each
  sentence end gets a real breath, `PAUSES` = `.` 0.46 s, `!` 0.42, `?` 0.52, `…` 0.66, `:` 0.30, `;` 0.32
  (× 0.9 in Shorts, `pauseScale`). A pause is at least its target and at most target + `SLACK` (0.15 s):
  short gaps get silence added, longer dead air is taken out (edge leaves up to 1.4 s at a full stop). The pause
  is measured in the audio (the longest silence near the two words' gap, `gap_point`), not from word timings,
  which Whisper and edge both get wrong by a few hundred ms; joins are faded so nothing clicks. **Punch lines** (`mood: punch`): the tag after the last
  inner breath gets the "…" beat before it and is said `TAG_TEMPO` (1.1×) faster — "Doom has the armour…
  hmm, Pushpa has the swag." `schedule.ts → breath()` keeps the same minimum gap between lines.
- Provider `edge`: Microsoft neural voices through `edge-tts` — free, cloud, word timestamps, the best
  Hindi available to this machine. Requested at **96 kbps** (the library's default is 48 kbps; the module is
  patched at runtime and falls back to 48 kbps if the service refuses).
- Each group is cut back into one clip per line **in the silences between sentences** (8 ms fades), and the
  narrator's natural pause after each line is returned as `pause` (capped by `maxPause`: 0.6 s en, 0.45 s hi).
  `schedule.ts` reproduces the continuous read exactly; scene beats (title gap, the silence before a twist) are
  never shortened.
- Concurrency 3 with retries + backoff (more parallel sockets → close code 1006 rate limiting).
- If word→line matching fails for a group it falls back to one request per line.
- Cache: `<edition>/voice/cache.json`, keyed per group by engine version, provider, voice, prosody and text.
  Bump `ENGINE_VERSION` in `src/voice.ts` when synthesis changes.

### 3. Reaction sounds — `src/sounddesign.ts` (+ bank in `src/audio.ts`)
All synthesised with ffmpeg expressions (nothing to license). Placed on **word timestamps**, so they hit with
the word and the caption highlight:

| moment | sound |
|---|---|
| first word of the cold open | `bass` (deep meme-boom hit) |
| real punchline (`cue: "punch"`) | `bass`, never two within 6 s |
| before the twist line | `scratch` (record scratch), inside the beat of silence |
| "Up next" teaser | `swoosh` |
| money word (₹ $ crore lakh billion price box office…) | `cash` |
| other number | `ding` |
| `**emphasis**` | soft `pop` |
| picture/people cue | `shutter` |

Density cap: one reaction per 2.2 s, nothing within 0.3 s of an interface cue from the page (keys, clicks,
whooshes, card pops, mascot morphs/reactions). Levels in `SFX_GAIN`. `--no-sfx` turns all effects off.
The mascot's own reactions (pop, chime, blip, morph) come from the page and are synced the same way.

### 4. Mix and master — `src/audio.ts`
- Voice chain `VOICE_CHAIN`: high-pass 70 Hz, +1.5 dB @180 Hz warmth, +2 dB @3.2 kHz presence, −1 dB @9 kHz,
  de-esser, 2.5:1 compressor. Subtle on purpose.
- Music: synthesised suspense bed (chord per scene, heartbeat under the cold open, riser + silence into the
  twist) or `--music file.mp3`; `--no-music` for none. Ducked under the voice with ~50 ms attack / 300 ms release.
- Loudness: measure integrated LUFS, apply the exact gain, look-ahead limiter → **−14 LUFS, −1.5 dBTP**
  (YouTube/Shorts/Reels). Verify: `ffmpeg -i audio.m4a -af ebur128 -f null - 2>&1 | grep " I:"`.

### 2b. Hindi provider `indus` — Indus Pocket TTS (local, CPU)
- Install once: `./setup-hindi-voice.sh` → `~/.local/share/daily-brief/indus/` (venv + model, ~1.6 GB; delete to
  undo). When it exists, Hindi editions use it automatically (`providerFor` in `src/voice.ts`); force with
  `TTS_PROVIDER_HI=edge|indus` (or `TTS_PROVIDER` for every language).
- `python/indus_worker.py` keeps the model loaded (int8, `nice 10`, ≤4 threads, ~1.2 GB RAM) and speaks line by
  line; ~8× real time. One female voice ("Inaya"). No word timestamps → captions use proportional timing.
- **It cannot read Latin script well**, so `speakable_hi()` turns the Hinglish line into Devanagari *for the voice
  only* (captions keep Latin): `python/hinglish_lexicon.json` (phrases allowed) → `<run>/pronounce.json`
  (wins; put names here: `{"Downey": "डाउनी"}`) → Google Input Tools transliteration (cached in
  `~/.local/share/daily-brief/indus/translit-cache.json`). Acronyms are spelled (CEO → सी ई ओ),
  `$1 billion` → "1 billion dollar", `%` → percent. A wrong word → add it to `pronounce.json`, re-render.
- Speed: natural pace is slow; `INDUS_TEMPO` (default 1.15, ffmpeg atempo) × the director's mood rate.
  The owner listened at 1.2×, so 1.15–1.25 is the range.

### 1b. Pauses and drawn-out words (from the master script)
- `[pause 0.8]` at the end of a line → `line.pause` (seconds). `src/schedule.ts` holds that much silence after
  the line (on the last line it extends the ending). Use it for the beat before a reveal.
- `~what~` → the caption shows "whaaaat" (`line.text`), the spoken text stays "what", and `line.stretch =
  ["what"]`. In `src/voice.ts → stretchWords` that word is cut out of the clip by its word timestamps and
  slowed with ffmpeg `atempo` (≈0.45× speed, a little louder) into `<id>.stretch-<word>.wav`, and the later word
  times are shifted so captions stay in sync. On screen `K.stretchFx` stretches the word (scale 1.22×0.92) for
  as long as it's spoken. Once or twice per video.
- The voice cache is saved after each batch of 6 groups, so a crash mid-voice loses at most one batch.

## Changing the TTS library

Add a provider in `python/tts.py`:
```python
async def my_group(group, cfg, tmp_path):
    # speak " ".join(line texts) with group["rate"/"pitch"]; return (pcm16_mono_24k_bytes, per_line_words)
    # per_line_words: [[{"text","start","end"}, …] for each line in group["lines"]]  (seconds, group time)
PROVIDERS["mine"] = my_group
```
Then run with `TTS_PROVIDER=mine`. Use `assign(words, lines)` to split a word list into lines. If the engine has no
word timestamps, get them by forced alignment of the known text (e.g. `ctc-forced-aligner`, MMS model) as a
separate step after the TTS model is unloaded — never keep two models in RAM on this laptop.

What was evaluated (Dec 2026) for this machine (i5-11300H, no GPU, ~3 GB free):
- **Hindi**: owner's pick (blind listening, Dec 2026) is **Indus Pocket TTS** (provider `indus`, below); edge
  Swara was "mediocre", Madhur and everything else "worst". Kokoro Hindi is grade C; Indic Parler-TTS (0.9B),
  Veena/Maya (3B), svara need far more RAM/GPU. Gated on Hugging Face (need the owner's login, untested):
  Jugnu, Indic Parler-TTS, ai4bharat IndicF5.
- **English (Dec 2026 round, measured on the i7-12700T)**: decided — edge `ava` (en-US-AvaMultilingualNeural) is the channel voice; if edge fails the edition is re-voiced with local Pocket TTS `jean`; `andrew` is the alternative
  (see `video-engine/docs/voice-options.md` for samples, speed, word-error results). To compare voices on one
  video, copy `brief.short.json` + `images/` into `<run>/voices/<name>/` and build each with
  `--brief … --preview-only --voice-en <name>` (one at a time).
- Free cloud tiers for premium Hindi: Google Chirp 3 HD (1M chars/month free, billing account needed), Sarvam
  Bulbul v3 (small free credit). ElevenLabs free tier is non-commercial — not for a monetised channel.

## Listening checklist (do it on every voice change)
1. `--preview-only`, open `<edition>/index.html`, play the cold open, one twist, one Hindi section.
2. Pauses: comma ≈ 0.2 s, sentence ≈ 0.4–0.6 s, "…" ≈ 0.6–0.75 s, never a dead gap > 0.8 s inside a
   paragraph. Measure: words per minute and gaps from `<edition>/timeline.json` (lines → `start`/`end`).
3. No clicks at line joins, no clipped first/last syllable.
4. Captions light up with the spoken word (karaoke) — if they drift, the word matching failed for that group.
5. Reactions: bass on punchlines only, scratch before the twist, nothing on top of a sentence's key word.
6. Loudness −14 ±0.5 LUFS.
