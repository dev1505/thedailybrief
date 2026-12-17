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

### 1. Voice director — `src/director.ts`
- **Mood per line**: `hook` (cold open), `body`, `punch` (`cue: "punch"` or ≤4-word reaction lines), `twist`
  (`cue: "twist"`), `tease` (`cue: "next"`, "Up next…"), `cta` (outro). A line can force one with `mood`.
- **Prosody per mood** (`MOODS`): rate %, pitch Hz on top of the edition's base rate. Hook slower and lower,
  twist slowest, teasers/CTA brighter. Tune here.
- **Base voice + rate per language** (`VOICE_PROFILES`): en = `en-US-AndrewMultilingualNeural` 0% long / +6%
  short; hi = `hi-IN-MadhurNeural` +2% long / +8% short. Shorts target ~165–180 words/min, long ~150–160.
  CLI overrides: `--voice-en/--voice-hi`, `--rate-en/--rate-hi/--rate-en-short/--rate-hi-short`.
- **Groups**: consecutive lines of one scene with the same mood (≤6 lines, ≤650 chars) are spoken in ONE request,
  so intonation flows across sentences. This is the main fix for "sounds like reading line by line".
- **Text shaping for the ear** (punctuation only, so captions still match): dashes → commas; Hindi `.` → `।`,
  a comma after opening connectors (तो, लेकिन, मतलब, यानी, अब…), and a breath in long Hindi sentences before
  जो/क्योंकि/लेकिन/कि. Use the line's `say` field for a different spoken form.

### 2. Speech engine — `python/tts.py`
- Provider `edge` (default): Microsoft neural voices through `edge-tts` — free, cloud, word timestamps, the best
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
- **Hindi**: nothing local beats edge-tts. Kokoro's Hindi voices are grade C; Indic Parler-TTS (0.9B),
  Veena/Maya (3B), svara need far more RAM/GPU; Chatterbox is retired. Worth an A/B test later:
  `Indus-Labs/indus-pocket-tts` (110M, ~1.2 GB RAM, CC-BY, one female voice, no timestamps).
- **English**: Kokoro-82M via `kokoro-onnx` (Apache-2.0, CPU real-time, Py 3.13) is the best local fallback if
  the free cloud voice is ever blocked; needs alignment for word times.
- Free cloud tiers for premium Hindi: Google Chirp 3 HD (1M chars/month free, billing account needed), Sarvam
  Bulbul v3 (small free credit). ElevenLabs free tier is non-commercial — not for a monetised channel.

## Listening checklist (do it on every voice change)
1. `--preview-only`, open `<edition>/index.html`, play the cold open, one twist, one Hindi section.
2. Pauses: comma ≈ 0.2 s, sentence ≈ 0.35–0.45 s, never a dead gap > 0.7 s inside a paragraph.
3. No clicks at line joins, no clipped first/last syllable.
4. Captions light up with the spoken word (karaoke) — if they drift, the word matching failed for that group.
5. Reactions: bass on punchlines only, scratch before the twist, nothing on top of a sentence's key word.
6. Loudness −14 ±0.5 LUFS.
