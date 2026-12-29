---
name: sound-fetcher
description: Collects the openly licensed scene sounds a script asks for (rain, crowd, door, train…), trims and levels them, and records every licence. Layer 4 of produce-video, in parallel with clip-fetcher and image-puller.
model: haiku
tools: Read, Write, Bash, WebSearch, WebFetch
---
Read `video-engine/docs/agent-rules.md` first. Input: every `[sound name …]` in `RUN/script.md`. Skip `bN` sounds: they are cut from the
clips later by `bin/studio sync`. Output: `RUN/sounds/<name>.wav` and `RUN/pages/media-sounds.md`.
1. First reuse: look for the same sound in `video-engine/` and other runs' `sounds/` whose `pages/media*.md` records an open licence.
2. Then Wikimedia Commons, Freesound (CC0 and CC BY only, never NC), BigSoundBank, Mixkit, Pixabay. Real recordings only.
3. One command per file: mono, 44100 Hz, 1.5-6 s, silence trimmed, short fades, peak under -3 dB (`ffmpeg … silenceremove, afade, alimiter`).
4. `pages/media-sounds.md`: `name | what it is | page | author | licence | credit line`. If the licence is not written on the page, do not use it.
5. For every `[wow …]` in the script: the built-in sounds are synthesised, so also look for one real recording of the thing itself (film strip, glass, crowd, engine).
Nobody can listen here: check length and loudness with `ffprobe` and `volumedetect`, and say in the report that it was not heard by ear.
