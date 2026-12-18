# English voice: options and switch plan (18 Dec 2026)

**Decision (18 Dec 2026, owner's listening round, updated).** The channel voice is **edge `ava`**
(`en-US-AvaMultilingualNeural`), the owner's pick by ear and the code default. If edge fails (offline, rate-limited,
blocked), the whole edition is re-voiced with local **Kyutai Pocket TTS `jean`** (`./setup-english-voice.sh`; "most
natural with proper breaks, continuity and pauses"), never two voices in one video. `andrew` is the runner-up and the
alternative. Also kept as options: `ryan` (edge en-GB, "good British accent"), `christopher` (edge) and `af_heart`
(Kokoro, "more on the AI side"). Pick one per video with `--voice-en <name>`, or for every run with `BRIEF_VOICE_EN`.
How it works: `.claude/skills/video-audio/SKILL.md`. Chatterbox was not chosen; its test model is deleted by the setup script.

**Voice before the switch.** It was edge-tts `en-US-AndrewMultilingualNeural` (Microsoft's free cloud voice).

**Samples.** Every voice reads the same passage (hook, number, joke, twist, question). They are in `~/Videos/_voicesamples/`; open `index.html` there to listen.

**How they were measured.** On this PC (i7-12700T), each model got 4 threads at nice 10, one model at a time.

- **Word error (WER).** Whisper base.en transcribed each sample and the text was compared with the script. Around 3–5% is scoring noise ("$120 million" written as digits, "Dune" heard as "June").
- **Speed.** It is given as × real time: 5× faster means a 25 s line takes 5 s to make.

| engine | voices sampled | runs where | speed | WER | notes |
|---|---|---|---|---|---|
| **edge-tts** (current) | Andrew, Brian, Christopher, Steffan, Ryan (UK), Prabhat (India), Ava | Microsoft cloud, free | instant | 3–5% (Ryan 8%: "Dune"→"June") | word timings included; needs internet; can be rate-limited or blocked at any time; "unofficial" use of the Edge read-aloud service |
| **Kokoro-82M** | michael, puck, fenrir, eric, george (UK), fable (UK), heart (F) | local CPU, Apache-2.0, 350 MB | ~5× faster | 5–7% | best local quality per CPU second; **must be fed one sentence at a time** (the whole passage silently dropped words); no word timings (needs alignment); little emotion control |
| **Kyutai Pocket TTS** | marius, javert, jean, george, michael, alba (F) | local CPU, 100M, CC BY 4.0 (credit Kyutai) | ~3× faster | 0–3% | most accurate; can clone a voice from a short clip; no emotion tags; javert is slow (117 wpm) |
| **Chatterbox Turbo** (ONNX int8) | cloned from Kokoro michael and puck | local CPU, 350M, MIT, 1.1 GB | **~4× slower** (a 4-min video ≈ 16 min of voice) | 5–8%, and **it skipped "bring water"** after `[chuckle]` | the most expressive; native `[laugh]` `[chuckle]` `[sigh]` tags; clones any voice clip; needs a check that every word was said, with a redo when not |

## Recommendation

1. **Listen first.** Your ear decides, as it did for Hindi.
   - Shortlist: edge Brian / Andrew (now), Kokoro michael / puck, Pocket marius / michael, Chatterbox puck.
2. **Most likely pick: Pocket TTS or Kokoro as the main voice, with edge as the automatic fallback.**
   - Both run locally, so there is no cloud dependence and no rate limits.
   - Both are fast enough on this PC.
   - Both are licensed for a monetised channel (Pocket: put "Voice: Kyutai Pocket TTS (CC BY 4.0)" in the description credits).
3. **Chatterbox Turbo is for punch lines only (optional, later).**
   - Speak 🎯 lines with `[chuckle]` / `[laugh]`.
   - Re-check every line with Whisper and redo any line with missing words.
   - It's too slow and too risky for the whole script on this CPU.
4. **Your own channel voice (strongest option).**
   - Record 10–20 s of yourself (or someone who agrees) reading naturally. Pocket TTS or Chatterbox clones it, so the channel gets a voice no one else has.
   - Never clone a real person without their consent.

## Switch plan (after you pick)

1. **A separate voice environment.** `~/.cache/tts-eval/venv` (Python 3.12) holds the model, so the engine's Python 3.14 venv stays small. tts.py runs a provider in that Python when `BRIEF_TTS_PYTHON` is set.
2. **A provider** in `python/tts.py` (`PROVIDERS["kokoro"]` / `["pocket"]`). It speaks each group sentence by sentence, joins them with the engine's normal pauses and returns 24 kHz PCM.
3. **Word timings** (needed for karaoke captions, reaction sounds and `~stretched~` words):
   - faster-whisper `base.en` with `word_timestamps=True` runs on each clip after the voice model is unloaded (never two models in RAM);
   - the known script words are mapped onto the heard words with the existing `assign()`;
   - lines with WER > 10% are re-spoken once and then fall back to edge.
4. **Settings:** `TTS_PROVIDER=pocket --voice-en marius`. The mood prosody (rate/pitch per hook/punch/twist) maps onto speed for Kokoro. Pocket and Chatterbox take a different reference clip per mood.
5. **Check:**
   - re-voice the Dune 3 Short;
   - follow the listening checklist in the `video-audio` skill;
   - compare captions against the voice in `--preview-only`;
   - loudness −14 LUFS.
6. **Clean up.** Delete the engines and models not chosen from `~/.cache/tts-eval` (about 2.5 GB in total now).
